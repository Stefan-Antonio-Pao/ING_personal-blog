import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';

const packageNames = ['release.tar.gz', 'release.tar.gz.sha256', 'release-files.sha256', 'release-manifest.json'];
const shaPattern = /^[a-f0-9]{64}$/;
const stagingPattern = /^\/tmp\/nocturnal-studio-[a-z0-9_]{8}$/;
const sshOptions = [
  '-o', 'BatchMode=yes',
  '-o', 'StrictHostKeyChecking=yes',
  '-o', 'PreferredAuthentications=publickey',
  '-o', 'ConnectTimeout=10',
  '-o', 'ServerAliveInterval=15',
  '-o', 'ServerAliveCountMax=2',
];

function syncConfig() {
  const ssh = process.env.STUDIO_SYNC_SSH?.trim();
  const root = process.env.STUDIO_SYNC_ROOT?.trim();
  const origin = process.env.STUDIO_SYNC_ORIGIN?.trim();
  const sudo = process.env.STUDIO_SYNC_SUDO === '1';
  if (!ssh || !root || !origin) {
    throw new Error('请设置 STUDIO_SYNC_SSH、STUDIO_SYNC_ROOT 和 STUDIO_SYNC_ORIGIN 后重启 Studio。');
  }
  if (!/^(?:[a-zA-Z0-9_][\w.-]*@)?[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(ssh)) {
    throw new Error('STUDIO_SYNC_SSH 应为 user@host 或 SSH 主机别名。');
  }
  if (!/^\/(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_-]+$/.test(root) ||
      root.split('/').some(part => part === '.' || part === '..')) {
    throw new Error('STUDIO_SYNC_ROOT 应为现有站点目录的绝对路径。');
  }
  let site;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error();
    }
    site = url.origin;
  } catch {
    throw new Error('STUDIO_SYNC_ORIGIN 应为网站的 HTTPS 源地址。');
  }
  return { ssh, root, site, sudo };
}

const quote = text => "'" + text.replaceAll("'", "'\\''") + "'";

function command(program, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(program, args, { encoding: 'utf8', maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const output = stderr.trim() || stdout.trim() || error.code || error.message;
        reject(new Error(String(output).slice(0, 700), { cause: error }));
      } else {
        resolve(stdout.trim());
      }
    });
    child.stdin.on('error', error => {
      if (error.code !== 'EPIPE') reject(error);
    });
    child.stdin.end(input);
  });
}

async function remote(config, operation, args, privileged = false) {
  const script = await readFile(new URL('./remote-release.py', import.meta.url));
  const words = [...(privileged && config.sudo ? ['sudo', '-n'] : []), 'python3', '-', operation, ...args];
  const output = await command('ssh', [...sshOptions, '--', config.ssh, words.map(quote).join(' ')], script);
  let result;
  try {
    result = JSON.parse(output);
  } catch {
    throw new Error('服务器未返回有效的发布结果。');
  }
  if (result.error) throw new Error(result.error);
  return result;
}

async function verifyPackage(packageDir, site, expectedSha256) {
  const folder = await realpath(packageDir);
  const [archive, sums, contents, manifestPath] = packageNames.map(name => join(folder, name));
  const [manifestText, recordedArchive, recordedContents] = await Promise.all([
    readFile(manifestPath, 'utf8'), readFile(sums, 'utf8'), readFile(contents),
  ]);
  const manifest = JSON.parse(manifestText);
  if (manifest.site !== site) throw new Error('候选包的网址与同步目标不一致。');
  const sha256 = manifest.releaseSha256;
  if (!shaPattern.test(sha256) || (expectedSha256 !== undefined && sha256 !== expectedSha256) ||
      recordedArchive.trimEnd() !== sha256 + '  release.tar.gz') {
    throw new Error('候选包摘要与待发布版本不一致。');
  }
  const checksum = createHash('sha256');
  for await (const part of createReadStream(archive)) checksum.update(part);
  const treeSha256 = createHash('sha256').update(recordedContents).digest('hex');
  if (checksum.digest('hex') !== sha256 || treeSha256 !== manifest.treeSha256) {
    throw new Error('候选包文件校验失败，请重新生成候选。');
  }
  return { files: [archive, sums, contents, manifestPath], sha256, treeSha256 };
}

function preflight(config) {
  return remote(config, 'preflight', [config.root, config.site], true);
}

export async function checkSyncTarget() {
  let config;
  try {
    config = syncConfig();
    const status = await preflight(config);
    return { configured: true, ready: true, ...config, ...status };
  } catch (error) {
    return { ...config, configured: Boolean(config), ready: false, error: error.message };
  }
}

export async function syncRelease({ packageDir, stageOnly = false, expectedSha256 }) {
  const config = syncConfig();
  const { files, sha256, treeSha256 } = await verifyPackage(packageDir, config.site, expectedSha256);
  const { current } = await preflight(config);
  const { uploadPath } = await remote(config, 'allocate', []);
  if (!stagingPattern.test(uploadPath)) throw new Error('服务器返回了无效的上传路径。');
  let result;
  try {
    await command('scp', [...sshOptions, ...files, config.ssh + ':' + uploadPath + '/']);
    result = await remote(config, stageOnly ? 'stage' : 'publish', [
      config.root, config.site, uploadPath, sha256, treeSha256, current,
    ], true);
  } finally {
    try {
      await remote(config, 'cleanup', [uploadPath]);
    } catch {
      if (result) result.temporaryUpload = uploadPath;
    }
  }
  return result;
}
