import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

const projectRoot = process.cwd();
const roots = ['src', 'public', 'server', 'scripts', 'studio', 'deploy', 'dist'];
const topLevel = ['astro.config.mjs', 'package.json', '.env.example'];
const textExtensions = new Set(['.astro', '.css', '.env', '.example', '.html', '.js', '.json', '.md', '.mjs', '.py', '.ts', '.tsx', '.txt', '.xml', '.yml', '.yaml']);
const secretPatterns = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u],
  ['OpenAI-style secret', /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/u],
  ['GitHub token', /\bgh[oprsu]_[A-Za-z0-9]{30,}\b/u],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/u],
  ['Tencent secret id', /\bAKID[A-Za-z0-9]{32}\b/u],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}\b/u],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/u],
];

async function collect(directory) {
  let entries;
  try { entries = await readdir(join(projectRoot, directory), { withFileTypes: true }); }
  catch (error) { if (error?.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    const relativePath = join(directory, entry.name);
    if (entry.isDirectory() && !['node_modules', 'dist'].includes(entry.name)) files.push(...await collect(relativePath));
    else if (textExtensions.has(extname(entry.name)) || entry.name.endsWith('.example.env')) files.push(join(projectRoot, relativePath));
  }
  return files;
}

const files = [...(await Promise.all(roots.map(collect))).flat(), ...topLevel.map((path) => join(projectRoot, path))];
const failures = [];
for (const file of files) {
  const content = await readFile(file, 'utf8');
  for (const [label, pattern] of secretPatterns) {
    pattern.lastIndex = 0;
    if (pattern.test(content)) failures.push(`${relative(projectRoot, file)} [${label}]`);
  }
}

if (failures.length) {
  console.error('Public-secret check failed:\n');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Public-secret check passed (${files.length} text files).`);
}
