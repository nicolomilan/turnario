import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const quale = process.argv[2] === 'chrome' ? 'chrome-computer' : 'webkit-iphone15';
const cli = path.join(DIR, 'node_modules/@playwright/mcp/cli.js');
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const quiet ={ cwd: DIR, stdio: ['ignore', 'ignore', 'inherit'] };

if (!fs.existsSync(cli)) spawnSync('npm', ['install', '--no-audit', '--no-fund', '--silent'], quiet);
if (quale === 'webkit-iphone15') {
  const pw = (await import(path.join(DIR, 'node_modules/playwright/index.js'))).default;
  if (!fs.existsSync(pw.webkit.executablePath())) spawnSync('npx', ['playwright', 'install', '--with-deps', 'webkit'], quiet);
}

const out = path.join(DIR, 'out');
fs.mkdirSync(out, { recursive: true });
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const rete = proxy ? ['--proxy-server', proxy, '--proxy-bypass', 'localhost,127.0.0.1,::1'] : [];
const p = spawn(process.execPath, [cli, '--config', path.join(DIR, quale + '.json'), '--output-dir', out, ...rete, ...process.argv.slice(3)], { stdio: 'inherit' });
p.on('exit', (c) => process.exit(c ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => p.kill(s));
