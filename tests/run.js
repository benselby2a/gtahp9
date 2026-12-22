import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const here = new URL('.', import.meta.url).pathname;
for (const f of readdirSync(here).filter(f => f.endsWith('.test.js'))) {
  const r = spawnSync(process.execPath, [here + f], { stdio: 'inherit' });
  if (r.status) process.exitCode = 1;
}
