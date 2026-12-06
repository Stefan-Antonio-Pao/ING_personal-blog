import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const publicRoot = join(root, 'public');
const galleryContentRoot = join(root, 'src', 'content', 'gallery');
const musicLibraryPath = join(root, 'src', 'data', 'music.json');
const registerPath = join(root, 'src/data/rights-register.json');
const register = JSON.parse(await readFile(registerPath, 'utf8'));
const failures = [];
const allowedRights = new Set(['self-created', 'generated-for-site', 'licensed']);

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(path));
    else if (entry.name !== '.DS_Store') files.push(path);
  }
  return files;
}

function fail(message) {
  failures.push(message);
}

if (register.schemaVersion !== 1) fail('rights-register.json must use schemaVersion 1');
if (!/^\d{4}-\d{2}-\d{2}$/u.test(register.updatedAt ?? '')) fail('rights-register.json needs an ISO updatedAt date');
if (!Array.isArray(register.publicAssets) || register.publicAssets.length === 0) fail('publicAssets must contain every public file');

const registeredPaths = new Set();
for (const [index, asset] of (register.publicAssets ?? []).entries()) {
  const label = `publicAssets[${index}]`;
  if (typeof asset.path !== 'string' || !asset.path.startsWith('/') || asset.path.includes('..')) {
    fail(`${label} has an invalid public path`);
    continue;
  }
  if (registeredPaths.has(asset.path)) fail(`${label} duplicates ${asset.path}`);
  registeredPaths.add(asset.path);
  if (!allowedRights.has(asset.rights)) fail(`${label} has unsupported rights: ${asset.rights}`);
  if (!asset.title?.zh || !asset.title?.en || !asset.use?.zh || !asset.use?.en || !asset.creator) {
    fail(`${label} needs bilingual title/use and a creator`);
  }
  if (!/^[a-f0-9]{64}$/u.test(asset.sha256 ?? '')) fail(`${label} needs a SHA-256 checksum`);

  const resolved = resolve(publicRoot, `.${asset.path}`);
  if (!resolved.startsWith(`${publicRoot}${sep}`)) {
    fail(`${label} resolves outside public/`);
    continue;
  }
  try {
    const bytes = await readFile(resolved);
    const checksum = createHash('sha256').update(bytes).digest('hex');
    if (checksum !== asset.sha256) fail(`${asset.path} changed without a rights-register checksum update`);
  } catch {
    fail(`${asset.path} is registered but missing from public/`);
  }
}

const publicFiles = await collectFiles(publicRoot);
for (const file of publicFiles) {
  const publicPath = `/${relative(publicRoot, file).split(sep).join('/')}`;
  if (!registeredPaths.has(publicPath)) fail(`${publicPath} exists in public/ without a rights-register entry`);
}

for (const assetPath of registeredPaths) {
  if (!publicFiles.some((file) => `/${relative(publicRoot, file).split(sep).join('/')}` === assetPath)) {
    fail(`${assetPath} is registered but no public file was found`);
  }
}

const galleryReferences = new Set();
for (const file of await collectFiles(galleryContentRoot)) {
  if (!file.endsWith('.md')) continue;
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/\/gallery\/[a-z0-9/_-]+\.(?:avif|jpe?g|m4a|mp3|ogg|png|wav|webp)/giu)) {
    galleryReferences.add(match[0]);
  }
}
for (const reference of galleryReferences) {
  if (!registeredPaths.has(reference)) fail(`${reference} is referenced by Gallery content without a rights-register entry`);
}
for (const assetPath of registeredPaths) {
  if (assetPath.startsWith('/gallery/') && !galleryReferences.has(assetPath)) {
    fail(`${assetPath} is registered as a Gallery asset but no Gallery content references it`);
  }
}

const musicLibrary = JSON.parse(await readFile(musicLibraryPath, 'utf8'));
const musicReferences = new Set((musicLibrary.tracks ?? []).map((track) => track.src).filter((path) => typeof path === 'string'));
for (const reference of musicReferences) {
  if (!registeredPaths.has(reference)) fail(`${reference} is referenced by the music library without a rights-register entry`);
}
for (const assetPath of registeredPaths) {
  if (assetPath.startsWith('/music/') && !musicReferences.has(assetPath)) {
    fail(`${assetPath} is registered as music but no music-library track references it`);
  }
}

for (const [index, dependency] of (register.thirdParty ?? []).entries()) {
  const label = `thirdParty[${index}]`;
  if (!dependency.name || !dependency.version || !dependency.license || !dependency.url) fail(`${label} is incomplete`);
  if (!dependency.role?.zh || !dependency.role?.en) fail(`${label} needs a bilingual role`);
  try {
    const url = new URL(dependency.url);
    if (url.protocol !== 'https:') fail(`${label} must use an HTTPS source URL`);
  } catch {
    fail(`${label} has an invalid source URL`);
  }
}

if (failures.length) {
  console.error('Public asset rights check failed:\n');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Public asset rights check passed (${publicFiles.length} files, ${register.thirdParty.length} dependencies).`);
}
