import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Start Tutango with npm run dev.');
const port = String(process.env.WEB_PORT || 5180);
const env = { ...process.env, ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN || `http://127.0.0.1:${port}` };
const children = [
  spawn(process.execPath, [npm, 'run', 'dev:api'], { cwd: root, env, stdio: 'inherit', windowsHide: true }),
  spawn(process.execPath, [npm, 'run', 'dev', '--workspace', '@tutango/web', '--', '--host', '127.0.0.1', '--port', port], { cwd: root, env, stdio: 'inherit', windowsHide: true }),
];
let closing = false;
const stop = (code = 0) => { if (closing) return; closing = true; for (const child of children) child.kill(); process.exitCode = code; };
for (const child of children) { child.once('error', () => stop(1)); child.once('exit', code => stop(code ?? 1)); }
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
