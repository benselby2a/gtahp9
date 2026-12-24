// Which line comes next. Each set is used up before any line in it comes round again,
// counting what we hear others' villagers say. No words here: see folktext.js.
import { LINES } from './folktext.js';

export const SET = { passing: 1, chat: 2, dog: 3, excuse: 4, blocked: 5, provoked: 6, goose: 7, splashed: 8, remark: 9, attacked: 10, witness: 11, helped: 12, rozzers: 13, copter: 14 };
export const TRIGGERS = ['bumped', 'honked', 'followed', 'nearly'];

/** Lines in a set are either a flat list, or grouped (by temperament and cause). */
const groups = set => LINES[set].grouped ? LINES[set].list : [LINES[set].list];
const start = (set, group) => groups(set).slice(0, group).reduce((n, g) => n + g.length, 0);

/** The words for a line; part is for conversations. */
export function wordsFor(set, line, part = 0) {
  if (!LINES[set]) return '';
  const item = groups(set).flat()[line];
  return Array.isArray(item) ? item[part] || '' : item || '';
}

export function createDecks(random) {
  const used = new Map();
  const seen = set => used.get(set) || used.set(set, new Set()).get(set);
  return {
    /** A line nobody has had lately from a set (or from one group of it). */
    draw(set, group = 0) {
      const from = start(set, group), size = groups(set)[group].length, gone = seen(set);
      let left = [...Array(size).keys()].map(i => from + i).filter(i => !gone.has(i));
      if (!left.length) {
        for (let i = from; i < from + size; i++) gone.delete(i);
        left = [...Array(size).keys()].map(i => from + i);
      }
      const line = left[Math.floor(random() * left.length)];
      gone.add(line);
      return line;
    },
    /** Somebody else's villager has just used it. */
    mark(set, line) { if (LINES[set]) seen(set).add(line); },
  };
}
