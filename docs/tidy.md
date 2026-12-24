# Tidy-up, 2026-12-24 (first run)

- `tests/run.js` runs one file per processor, slowest first: about 117s to 100-108s (4 processors, same code).
- Unused imports removed (`js/ground.js`, `tests/trouble.test.js`).
- A faster map build was tried and dropped: `js/treeroom.js`, added meanwhile, had already done most of it.
- Nothing needed splitting: no file over about 500 lines.

| | At the start | After (with others' work pushed during the run) |
|---|---|---|
| `node tests/run.js` | 146s | 108s |
| js/ lines, characters | 18,274, 971,308 | 19,688, 1,057,884 |
| tests/ lines, characters | 3,370, 154,860 | 3,657, 170,940 |
| CLAUDE.md lines, characters | 127, 11,703 | 136, 13,558 |
| PROGRESS.md lines, characters | 39, 7,637 | 39, 9,701 |

To watch: `tests/e2e-rooms.mjs` failed once on "three along for the ride" (2 of 3), and passed on the next, newer code.
