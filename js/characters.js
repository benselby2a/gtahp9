// The four you can be. One perk each, and how they look.

const YOU_LOOK = { skin: 0xf2c39a, hair: 0x5a3b22, shirt: 0xe8603c, trousers: 0x34405c, style: 'short', hat: 'none', clothes: 'jacket', build: 1 };

export const CHARACTERS = [
  { id: 'nigel', perk: { pace: 1.2 }, look: { ...YOU_LOOK, shirt: 0x4a4a58, trousers: 0x2a2a30 } },
  { id: 'barbara', perk: { fade: 1.6 }, look: { ...YOU_LOOK, hair: 0x9a9aa0, shirt: 0x8a52b8, style: 'bun', clothes: 'dress' } },
  { id: 'tarquin', perk: { grip: 1.25 }, look: { ...YOU_LOOK, hair: 0xd9a85a, shirt: 0xd8433b, clothes: 'jumper' } },
  { id: 'dot', perk: { tough: 0.6 }, look: { ...YOU_LOOK, hair: 0xeeeae2, shirt: 0x39a06a, hat: 'flatcap', style: 'short', clothes: 'jumper' } },
];
const PLAIN = { pace: 1, fade: 1, grip: 1, tough: 1 };
export const perkOf = i => ({ ...PLAIN, ...(CHARACTERS[i] || CHARACTERS[0]).perk });
