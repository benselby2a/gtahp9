// The character you make: ten each of hairstyle, hair colour, skin, top and trousers, and one trait. Kept as
// numbers, so that a save, a code and a friend's game all need only a few.

export const HAIR = ['short', 'spiky', 'curly', 'mohawk', 'bob', 'long', 'bun', 'ponytail', 'pigtails', 'bald'];
// the first is what everybody had before there was a choice
export const DYE = [0x5a3b22, 0x1f1a1a, 0x8a5a34, 0xb0522c, 0xd9a85a, 0xf0dca0, 0x9a9aa0, 0xeeeae2, 0xe05a9c, 0x2f7fd0];
export const SKIN = [0xffe0c8, 0xf9cfae, 0xf2c39a, 0xe3ae80, 0xcf9566, 0xb57a4e, 0x9a633f, 0x7d4e33, 0x5f3a28, 0x45291d];
export const TOPS = [0xe8603c, 0xd63a3a, 0xf2c13c, 0x39a06a, 0x2aa7a0, 0x2f6fd0, 0x8a52b8, 0xe676a8, 0xf3f1ea, 0x3a3a46];
export const TROUSERS = [0x34405c, 0x4f78b0, 0x2a2a30, 0x74747e, 0x6b5a44, 0xc8b088, 0x3f6148, 0x8c3038, 0x6a4a8a, 0xe4e0d6];
/** The parts of a look, in the order they are sent: each is a place in its list. */
export const PARTS = { hair: HAIR, dye: DYE, skin: SKIN, top: TOPS, legs: TROUSERS };

// one each, in the order of TRAITS in storytext.js
const PERKS = [{ pace: 1.2 }, { fade: 1.6 }, { grip: 1.25 }, { tough: 0.6 }];
const PLAIN = { pace: 1, fade: 1, grip: 1, tough: 1 };
export const TRAIT_COUNT = PERKS.length;
/** What a trait is worth. Off in races and cops and robbers, so that those are fair. */
export const perkOf = (trait, off = false) => ({ ...PLAIN, ...(off ? null : PERKS[trait]) });

/** What a character looks like to figures.js. Sent by others too, so anything odd is the first choice. */
export function lookOf(c) {
  const [hair, dye, skin, top, legs] = Object.entries(PARTS).map(([k, list]) => list[c?.[k]] ?? list[0]);
  return { skin, hair: dye, shirt: top, trousers: legs, style: hair, hat: 'none', clothes: 'jacket', build: 1 };
}
export const partsOf = c => Object.fromEntries(Object.keys(PARTS).map(k => [k, c[k]]));
/** The same for the same look. */
export const lookKey = c => Object.keys(PARTS).map(k => c?.[k] | 0).join();
