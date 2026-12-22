// The quick checks, all files at once. The browser one is separate: tests/e2e-rooms.mjs
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const here = new URL('.', import.meta.url).pathname;
for (const f of readdirSync(here).filter(f => f.endsWith('.test.js'))) {
  spawn(process.execPath, [here + f], { stdio: 'inherit' }).on('exit', code => { if (code) process.exitCode = 1; });
}
