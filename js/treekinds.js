// The kinds of tree there are, and what time of year it is for them. No drawing here.

export const [BEECH, OAK, BIRCH, PINE, CONIFER, GARDEN] = [0, 1, 2, 3, 4, 5];
/** slim: how wide its branches reach beside the average. The order is tools/build_trees.py's. */
export const KINDS = [
  { name: 'beech', slim: 1 }, { name: 'oak', slim: 1.05 }, { name: 'birch', slim: 0.82 },
  { name: 'pine', slim: 0.88, ever: true }, { name: 'conifer', slim: 0.7, ever: true }, { name: 'garden', slim: 0.92 },
];
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
/** By the calendar: the leaves are off from December to the middle of March. */
export function seasonOn(date) {
  const m = date.getMonth() + (date.getDate() > 15 ? 0.5 : 0);
  return m < 2.5 || m >= 11 ? 'winter' : m < 5 ? 'spring' : m < 9 ? 'summer' : 'autumn';
}
/** choice: the setting, 'date' or one of the seasons. */
export const seasonFor = (choice, date) => SEASONS.includes(choice) ? choice : seasonOn(date);

/** For a tree nobody has measured. chance: 0 to 1; where: 'verge', 'town' or 'garden'. */
const LIKELY = {
  verge: [[0.3, OAK], [0.58, BEECH], [0.8, BIRCH], [0.9, GARDEN], [0.96, CONIFER], [1, PINE]],
  town: [[0.5, GARDEN], [0.8, BIRCH], [1, OAK]],
  garden: [[0.45, GARDEN], [0.65, BIRCH], [0.8, CONIFER], [0.92, OAK], [1, BEECH]],
};
export const likely = (where, chance) => LIKELY[where].find(([to]) => chance < to)[1];
