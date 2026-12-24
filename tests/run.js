// The quick checks, one file to a processor, the slow ones first. The browser one is separate: tests/e2e-rooms.mjs
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const here = new URL('.', import.meta.url).pathname;
const SLOW = ['traffic', 'party', 'modes', 'trouble', 'town', 'story'].map(n => n + '.test.js');
const rank = f => (SLOW.indexOf(f) + 1) || SLOW.length + 1;
const todo = readdirSync(here).filter(f => f.endsWith('.test.js')).sort((a, b) => rank(a) - rank(b));
function next() {
  const f = todo.shift();
  if (!f) return;
  spawn(process.execPath, [here + f], { stdio: 'inherit' }).on('exit', code => { if (code !== 0) process.exitCode = 1; next(); });
}
for (let i = availableParallelism(); i > 0; i--) next();
