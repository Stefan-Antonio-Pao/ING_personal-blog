import { execFile } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { languages, optionalJson, resumeFileLimit, sha256, StudioError, validatedResumeContent, writeJson } from './workspace.mjs';

const exec = promisify(execFile);
const documentId = /^[a-f0-9]{64}$/;
const sectionLabels = { education: '教育背景', projects: '项目', experience: '经历', awards: '获奖与实践', skills: '技能' };
const recordSections = ['education', 'projects', 'experience'];
const localeLabel = lang => lang === 'zh' ? '中文简历' : '英文简历';

export function resumeFilename(lang) {
  if (!languages.includes(lang)) throw new StudioError('请选择中文或英文简历。');
  return 'stefan-pao-resume-' + lang + '.pdf';
}

function uploadLeaf(name) {
  return (name ?? '').split(/[\\/]/).at(-1).replace(/[\x00-\x1f\x7f]/g, '').trim();
}

function uploadedFilename(name) {
  const stem = uploadLeaf(name).replace(/\.pdf$/i, '');
  return (Array.from(stem).slice(0, 100).join('') || 'resume') + '.pdf';
}

async function preparePortrait(input) {
  try {
    const image = sharp(input, { limitInputPixels: 35_000_000 });
    const { format, compression } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format) && !(format === 'heif' && compression === 'av1')) {
      throw new StudioError('请选择 JPG、PNG、WebP 或 AVIF 照片。', 415);
    }
    return await image.rotate()
      .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .toColourspace('srgb')
      .jpeg({ quality: 87 })
      .toBuffer();
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError('无法读取这张简历照片。请检查文件后重新上传。', 422);
  }
}

function readyContent(lang, input) {
  const content = validatedResumeContent(input);
  const label = localeLabel(lang);
  if (!content.name.trim()) throw new StudioError(`请填写${label}的姓名。`, 422);
  for (const [key, section] of Object.entries(sectionLabels)) {
    if (content[key].length && !content.sections[key].trim()) {
      throw new StudioError(`请填写${label}“${section}”栏目的标题。`, 422);
    }
  }
  for (const key of recordSections) {
    const incomplete = content[key].findIndex(record => !record.title.trim());
    if (incomplete !== -1) throw new StudioError(`请填写${label}“${sectionLabels[key]}”中第 ${incomplete + 1} 项的标题。`, 422);
  }
  const incompleteSkill = content.skills.findIndex(skill => !skill.group.trim() || !skill.items.trim());
  if (incompleteSkill !== -1) throw new StudioError(`请补齐${label}第 ${incompleteSkill + 1} 组技能的名称和内容。`, 422);
  return content;
}

export function createResumeFiles({ root, directory }) {
  const repo = resolve(root, '..');
  const generator = join(repo, 'scripts/generate_public_resumes.py');
  const localPython = join(repo, '.venv/bin/python');
  const python = process.env.STUDIO_PYTHON || (existsSync(localPython) ? localPython : 'python3');
  const originals = join(root, 'public/downloads/resume');
  const uploads = join(directory, 'uploaded');
  const portraits = join(directory, 'portraits');
  const previews = new Map();
  let previewDirectory;

  async function runPython(args, failure) {
    try {
      await exec(python, [generator, ...args], {
        cwd: repo, encoding: 'utf8', timeout: 25_000, maxBuffer: 128 * 1024,
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
    } catch (error) {
      if (['ENOENT', 'EACCES'].includes(error.code) || /ModuleNotFoundError|can't open file/.test(error.stderr ?? '')) {
        throw new StudioError('简历工具暂不可用。请检查 Python、ReportLab 和 pypdf。', 503);
      }
      if (error.killed) throw new StudioError('PDF 处理超时，请检查文件或缩短简历内容后重试。', 422);
      throw new StudioError(failure, 422);
    }
  }

  async function getUpload(id) {
    if (typeof id !== 'string' || !documentId.test(id)) return null;
    const path = join(uploads, id);
    const metadata = await optionalJson(join(path, 'metadata.json'));
    if (!metadata) return null;
    const pdf = await readFile(join(path, 'resume.pdf')).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!pdf || sha256(pdf) !== id || pdf.length !== metadata.bytes) return null;
    return { filename: metadata.filename, pdf };
  }

  async function readPortrait(id) {
    if (typeof id !== 'string' || !documentId.test(id)) return null;
    const photo = await readFile(join(portraits, id + '.jpg')).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    return photo && sha256(photo) === id ? photo : null;
  }

  async function renderBytes(lang, input, portraitId) {
    resumeFilename(lang);
    const content = readyContent(lang, input);
    const photo = portraitId == null ? null : await readPortrait(portraitId);
    if (portraitId != null && !photo) throw new StudioError('找不到所选简历照片。请从照片库重新选择。', 422);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const temporary = await mkdtemp(join(directory, '.render-'));
    try {
      const source = join(temporary, 'content.json');
      const output = join(temporary, 'resume.pdf');
      await writeJson(source, content);
      const args = ['--studio-render', lang, source, output];
      if (photo) {
        const portraitPath = resolve(temporary, 'portrait.jpg');
        await writeFile(portraitPath, photo, { mode: 0o600 });
        args.push('--studio-portrait', portraitPath);
      }
      await runPython(args,
        `${localeLabel(lang)}生成失败。请检查内容和字体设置后再试。`);
      return await readFile(output);
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  }

  return {
    async uploadPortrait(input, name) {
      if (input.length > resumeFileLimit) throw new StudioError('简历照片超过 15 MiB 上传限制。', 413);
      const photo = await preparePortrait(input);
      const id = sha256(photo);
      const filename = Array.from(uploadLeaf(name)).slice(0, 104).join('') || 'portrait.jpg';
      await mkdir(portraits, { recursive: true, mode: 0o700 });
      const temporary = await mkdtemp(join(portraits, '.upload-'));
      try {
        const file = join(temporary, 'portrait.jpg');
        await writeFile(file, photo, { mode: 0o600 });
        await rename(file, join(portraits, id + '.jpg'));
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
      return { id, filename, bytes: photo.length };
    },
    async portrait(id) {
      const photo = await readPortrait(id);
      if (!photo) throw new StudioError('找不到这张简历照片。', 404);
      return photo;
    },
    async original(lang) {
      const filename = resumeFilename(lang);
      return { filename, pdf: await readFile(join(originals, filename)) };
    },
    async byId(id) {
      const upload = await getUpload(id);
      if (upload) return upload;
      const preview = previews.get(id);
      if (!preview) throw new StudioError('找不到该简历 PDF。', 404);
      return { filename: preview.filename, pdf: await readFile(join(previewDirectory, id + '.pdf')) };
    },
    async upload(pdf, name) {
      if (pdf.length > resumeFileLimit) throw new StudioError('简历 PDF 超过 15 MiB 上传限制。', 413);
      if (pdf.subarray(0, 5).toString() !== '%PDF-') throw new StudioError('请选择 PDF 文件。', 415);
      const id = sha256(pdf);
      const destination = join(uploads, id);
      const existing = await optionalJson(join(destination, 'metadata.json'));
      if (existing) return existing;

      await mkdir(uploads, { recursive: true, mode: 0o700 });
      const temporary = await mkdtemp(join(uploads, '.upload-'));
      try {
        const source = join(temporary, 'resume.pdf');
        await writeFile(source, pdf, { mode: 0o600 });
        await runPython(['--studio-validate', source], '无法读取 PDF。请选择能正常打开且未加密的简历。');
        const metadata = { id, filename: uploadedFilename(name), bytes: pdf.length };
        await writeJson(join(temporary, 'metadata.json'), metadata);
        await rename(temporary, destination).catch(error => {
          if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
        });
        return await optionalJson(join(destination, 'metadata.json')) ?? metadata;
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    },
    async render(lang, content, portraitId) {
      const pdf = await renderBytes(lang, content, portraitId);
      const id = sha256(pdf);
      const existing = previews.get(id);
      if (existing) return existing;
      const metadata = { id, filename: resumeFilename(lang), bytes: pdf.length };
      if (!previewDirectory) {
        previewDirectory = await mkdtemp(join(directory, 'preview-'));
        process.once('exit', () => rmSync(previewDirectory, { recursive: true, force: true }));
      }
      await writeFile(join(previewDirectory, id + '.pdf'), pdf, { mode: 0o600 });
      previews.set(id, metadata);
      return metadata;
    },
    async applySelections(resumes, destination) {
      for (const lang of languages) {
        const selection = resumes?.[lang];
        if (!selection || selection.mode === 'original') continue;
        const target = join(destination, resumeFilename(lang));
        if (selection.mode === 'edited') {
          await writeFile(target, await renderBytes(lang, selection.content, selection.portraitId));
          continue;
        }
        if (!selection.upload) throw new StudioError(`请上传要发布的${localeLabel(lang)} PDF。`, 422);
        const upload = await getUpload(selection.upload.id);
        if (!upload || upload.pdf.length !== selection.upload.bytes) {
          throw new StudioError(`无法读取要发布的${localeLabel(lang)} PDF。请重新上传。`, 422);
        }
        await writeFile(target, upload.pdf);
      }
    },
  };
}
