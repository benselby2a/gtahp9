// Works out which of the town's trees there is room for, into js/treeroom.js, so that phones needn't.
// Run it again when tests/town.test.js says so: after a change to the map, plots, signs or trees.
import { writeFileSync } from 'node:fs';
import { MAP } from '../tests/helpers.js';
import { createWorld, mapMark } from '../js/world.js';

const room = createWorld(MAP, true).room;
writeFileSync(new URL('../js/treeroom.js', import.meta.url), `// Written by tools/build_treeroom.mjs. Don't open or edit.\nexport const ROOM = { of: '${mapMark(MAP)}', for: '${room}' };\n`);
console.log(room.length, 'trees asked about');
