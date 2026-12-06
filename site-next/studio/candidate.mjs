import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  cp, mkdir, readFile, readdir, rm, symlink, writeFile,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { defaultPageLayout, pageLayoutPublicationIssue } from '../src/content/page-layout.mjs';
import { createResumeFiles } from './resumes.mjs';
import { assetPattern, languages, optionalJson, readJson, sha256, StudioError, writeJson } from './workspace.mjs';

const exec = promisify(execFile);
const require = createRequire(import.meta.url);
const dependencies = dirname(dirname(require.resolve('astro/package.json')));

const published = record => record?.publicationStatus === 'published' && record.disclosure === 'public';

export async function readSeedNotes(root) {
  const notes = { zh: {}, en: {} };
  for (const lang of languages) {
    const directory = join(root, 'src/content/notes', lang);
    const entries = await readdir(directory).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const entry of entries.filter(name => name.endsWith('.md'))) {
      notes[lang][entry.slice(0, -3)] = await readFile(join(directory, entry), 'utf8');
    }
  }
  return notes;
}

function noteIsPublished(markdown, slug, lang) {
  const header = markdown.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!header) return false;
  try {
    return published(parse(header[1], { maxAliasCount: 20 }));
  } catch (error) {
    throw new StudioError(`Markdown 文案头有误（${lang}/${slug}）：${error.message}`);
  }
}

export function createCandidates({
  root, directory, uploads, resumeFiles = createResumeFiles({ root, directory: join(dirname(directory), 'resumes') }),
}) {
  const currentPath = join(directory, 'current.json');
  const idPattern = /^[0-9a-f-]{36}$/;

  async function get(id) {
    return idPattern.test(id ?? '') ? optionalJson(join(directory, id, 'candidate.json')) : null;
  }

  async function selected() {
    const pointer = await optionalJson(currentPath);
    return pointer ? get(pointer.id) : null;
  }

  function distPath(id) {
    return join(directory, id, 'work', 'dist');
  }

  function packagePath(candidate) {
    return join(directory, candidate.id, 'work', 'output', candidate.packageName);
  }

  async function verified(id, digest, revision) {
    const candidate = await get(id);
    const current = await selected();
    if (!candidate || candidate.id !== current?.id || candidate.revision !== revision ||
        candidate.sha256 !== digest) {
      throw new StudioError('候选已变化。请重新生成并检查预览。', 409);
    }
    const catalogue = await readJson(join(packagePath(candidate), 'release-manifest.json'));
    const archive = await readFile(join(packagePath(candidate), 'release.tar.gz'));
    if (catalogue.releaseSha256 !== digest || sha256(archive) !== digest) {
      throw new StudioError('候选包的 SHA-256 已变化。请重建预览。', 409);
    }
    return candidate;
  }

  return {
    selected,
    distPath,
    packagePath,
    async build(workspace) {
      const pageLayout = workspace.pageLayout ?? defaultPageLayout(workspace.copy);
      const layoutIssue = pageLayoutPublicationIssue(pageLayout);
      if (layoutIssue) throw new StudioError(layoutIssue, 422);

      const id = randomUUID();
      const parent = join(directory, id);
      const work = join(parent, 'work');
      await mkdir(work, { recursive: true, mode: 0o700 });
      try {
        await Promise.all(['src', 'public', 'scripts', 'deploy', 'astro.config.mjs', 'tsconfig.json', 'package.json', 'package-lock.json']
          .map(name => cp(join(root, name), join(work, name), { recursive: true })));
        await symlink(dependencies, join(work, 'node_modules'), 'dir');
        const content = join(work, 'src/content');
        await writeJson(join(content, 'page-copy.json'), workspace.copy);
        await writeJson(join(content, 'studio-projects.json'), workspace.projects);
        await writeJson(join(content, 'studio-project-options.json'), workspace.projectOptions);
        await writeJson(join(content, 'studio-page-layout.json'), pageLayout);
        await resumeFiles.applySelections(workspace.resumes, join(work, 'public/downloads/resume'));
        await rm(join(content, 'notes'), { recursive: true, force: true });

        const assets = new Set();
        const addAssets = value => {
          for (const path of value.match(assetPattern) ?? []) assets.add(path);
        };
        for (const lang of languages) {
          for (const record of workspace.projects[lang].filter(published)) addAssets(JSON.stringify(record));
          const notesPath = join(content, 'notes', lang);
          await mkdir(notesPath, { recursive: true });
          for (const [slug, markdown] of Object.entries(workspace.notes[lang])) {
            if (!noteIsPublished(markdown, slug, lang)) continue;
            await writeFile(join(notesPath, slug + '.md'), markdown);
            addAssets(markdown);
          }
        }
        if (assets.size) {
          const destination = join(work, 'public/media/uploads');
          await mkdir(destination, { recursive: true });
          for (const assetPath of assets) {
            const file = assetPath.split('/').at(-1);
            await cp(join(uploads, file), join(destination, file)).catch(error => {
              if (error.code === 'ENOENT') throw new StudioError(`缺少待发布素材 ${assetPath}。请重新上传。`);
              throw error;
            });
          }
        }

        await exec('npm', ['run', 'release'], {
          cwd: work, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, timeout: 120_000, maxBuffer: 3 * 1024 * 1024,
          encoding: 'utf8',
        });
        const [packageName] = (await readdir(join(work, 'output'))).filter(name => /^candidate-[a-f0-9]+$/.test(name));
        const manifest = await readJson(join(work, 'output', packageName, 'release-manifest.json'));
        const candidate = {
          id, packageName, revision: workspace.revision, sha256: manifest.releaseSha256,
          approved: false, createdAt: new Date().toISOString(), projects: manifest.projects, notes: manifest.notes,
        };
        await writeJson(join(parent, 'candidate.json'), candidate);
        await writeJson(currentPath, { id });
        return candidate;
      } catch (error) {
        await rm(parent, { recursive: true, force: true });
        if (error instanceof StudioError) throw error;
        if (error.stderr || error.stdout) {
          const output = (error.stderr?.trim() || error.stdout || '').replace(/\x1b\[[\d;]*m/g, '').trim();
          throw new StudioError('生成预览失败。\n' + output.split('\n').slice(-28).join('\n'), 422);
        }
        throw error;
      }
    },
    async approve(id, digest, revision) {
      const candidate = await verified(id, digest, revision);
      const record = { ...candidate, approved: true, approvedAt: new Date().toISOString() };
      await writeJson(join(directory, id, 'candidate.json'), record);
      return record;
    },
    async forSync(id, digest, revision) {
      const candidate = await verified(id, digest, revision);
      if (!candidate.approved) throw new StudioError('请先检查并确认候选。', 409);
      return candidate;
    },
    async markSync(candidate, result) {
      const record = { ...candidate, syncedAt: new Date().toISOString(), sync: result };
      await writeJson(join(directory, candidate.id, 'candidate.json'), record);
      return record;
    },
  };
}
