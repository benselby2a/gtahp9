# Tidy-up, 2026-12-24 (second run, same day)

- `PROGRESS.md` cut to what the code and `CLAUDE.md` don't say; the user's wishes and open items kept.
- Six unused imports removed (`js/game.js`, `js/highstreet.js`, `js/policestyle.js`, `js/render.js`, two tests).
- Tried reordering the test queue in `tests/run.js`: no measurable gain, so left alone.
- `js/main.js` is 501 lines: not worth splitting yet.

| | Before | After |
|---|---|---|
| `node tests/run.js` (4 processors) | 43-50s | 44-49s (no real change) |
| js/ lines, characters | 19,972, 1,073,737 | 19,971, 1,073,672 |
| tests/ lines, characters | 3,800, 179,089 | 3,799, 179,034 |
| CLAUDE.md lines, characters | 136, 14,105 | 136, 14,105 |
| PROGRESS.md lines, characters | 39, 11,082 | 36, 5,261 |

Slowest files, run one at a time: trouble 25s, party 21s, modes 17s, traffic 13s, folk 10s, town 9s. The time is mostly the game itself being stepped.
