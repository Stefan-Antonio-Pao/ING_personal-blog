import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const studioRoot = dirname(fileURLToPath(import.meta.url));
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [
  spawn(process.execPath, ['server.mjs', '--api-only'], { cwd: studioRoot, stdio: 'inherit' }),
  spawn(npmCommand, ['run', 'dev:ui'], { cwd: studioRoot, stdio: 'inherit' }),
];

let closing = false;
function close(code = 0) {
  if (closing) return;
  closing = true;
  children.forEach((child) => child.kill('SIGTERM'));
  setTimeout(() => process.exit(code), 150).unref();
}

children.forEach((child) => child.on('exit', (code, signal) => {
  if (!closing) close(code ?? (signal ? 1 : 0));
}));
children.forEach((child) => child.on('error', () => close(1)));

process.on('SIGINT', () => close(0));
process.on('SIGTERM', () => close(0));
