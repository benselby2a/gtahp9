// The Old Town's pubs and restaurants: what each is painted, built of and known by. The Royal
// Saracens Head is from photographs and the Greyhound's timbers from its listing; where nothing
// says, the colours are ours. Only pictures on the signs, never anybody's logo. No drawing here.
const inn = (symbol, paint, stripes, more = {}) => ({ symbol, paint, stripes, ...more });
const CREAM = 0xf6efd8, WHITE = 0xf4f2ec, INK = 0x25232a, TEAL = 0x1f4a52, BROWN = 0x6e4a38;

/**
 * paint: the shopfront. stripes: awning and parasols. tables: stands some outside.
 * house: the whole building is theirs, and looks like this:
 *   wall, roof, brick; dado: the painted band along the foot of the wall;
 *   timber 'close': studs close together upstairs; dormers: timbered gables along the roof.
 */
export const INNS = {
  'Royal Saracens Head': inn('👑', TEAL, [TEAL, CREAM], { tables: true, house: { wall: WHITE, roof: BROWN, dado: TEAL, timber: 'close', dormers: true, door: INK, frame: INK, baskets: true } }),
  'The Greyhound': inn('🐕', 0x2c3a34, [0x2c3a34, CREAM], { tables: true, house: { wall: CREAM, roof: 0x7d4a3a, dado: 0x2c3a34, timber: 'close', door: 0x2c3a34, baskets: true } }),
  'The White Hart': inn('🦌', 0x5c1f2a, [0x5c1f2a, CREAM], { tables: true, house: { wall: WHITE, roof: 0x84503c, dado: 0x3a3640, door: 0x5c1f2a, bays: true, baskets: true } }),
  'The Old Swan': inn('🦢', 0x1f3558, [0x1f3558, WHITE], { tables: true, house: { wall: WHITE, roof: 0x8a5440, dado: 0x1f3558, door: 0x1f3558, timber: 'wide', baskets: true } }),
  'The White Horse': inn('🐎', 0x3d5a45, [0x3d5a45, CREAM], { tables: true, house: { wall: 0xa8503c, brick: true, roof: 0x74463a, door: 0x3d5a45, dormers: true, baskets: true } }),
  'Charles Dickens': inn('🎩', 0x4a1c22, [0x4a1c22, 0xe0b85a], { tables: true, house: { wall: 0xf0e2bd, roof: 0x6e4a42, dado: 0x4a1c22, door: 0x4a1c22, baskets: true } }),
  'The Old Bengal': inn('🐅', 0xc7651e, [0xc7651e, CREAM], { house: { wall: WHITE, roof: BROWN, timber: 'wide', dado: INK, door: 0xc7651e } }),
  'Crazy Bear': inn('🐻', INK, [0x8a1420, INK], { tables: true }),
  'Zizzi': inn('🍝', 0x3a4a3c, [0xd8483c, WHITE]),
  'Riwaz by Atul Kochhar': inn('🍛', 0x1d3b4f, [0xd49a2c, 0x1d3b4f]),
  'Basmati': inn('🍚', 0x7a2230, [0x7a2230, 0xe8c46a]),
  'Melody Mint': inn('🌿', 0x5fae8c, [0x5fae8c, WHITE]),
  'Brasserie Blanc': inn('🍷', 0x26304a, [0x26304a, CREAM], { tables: true }),
  'Spice Merchant': inn('🌶️', 0xa8321f, [0xa8321f, 0xf2b13c]),
  'Browns': inn('🍽️', 0x5a3c28, [0x5a3c28, CREAM], { tables: true }),
  'Old Town Friar': inn('🐟', 0x2368a0, [0x2368a0, WHITE]),
  'No 5 London End': inn('🍴', 0x3c4148, [0x3c4148, WHITE]),
  'Tao Restaurant Old Town': inn('🥢', 0xb01e28, [0xb01e28, INK]),
  'Chilli & Grill': inn('🔥', 0xd2571c, [0xd2571c, INK]),
  'Old Town Bistro': inn('🥐', 0x6b7f92, [0x6b7f92, WHITE], { tables: true }),
  'Koko\'S': inn('☕', 0xd98a96, [0xd98a96, WHITE]),
  'Chez Pain': inn('🥖', 0x2f5f8f, [0x2f5f8f, WHITE], { tables: true }),
  'Giggling Squid': inn('🦑', 0x0f5b66, [0xf08a6c, 0x0f5b66], { tables: true }),
  'PizzaExpress': inn('🍕', 0x1c1c22, [0x2f6fb0, WHITE]),
  'Prelibato': inn('🍨', 0xe8a7b4, [0x5fae8c, WHITE]),
  'Tapori Curry Bar': inn('🍛', 0xd8860f, [0xd8860f, 0x8a1a5a]),
  'Tapori': inn('🍛', 0xd8860f, [0xd8860f, 0x8a1a5a]),
  'Leigh House': inn('🫖', 0x8a9a7a, [0x8a9a7a, WHITE]),
  'La Lanterna': inn('🏮', 0x2f6b3f, [0x2f8a4f, 0xd8483c], { tables: true }),
  'The Thai Restaurant': inn('🍜', 0x6a2f7a, [0x6a2f7a, 0xe8c46a]),
  'Achimi': inn('🍱', 0x3a5a7a, [0x3a5a7a, WHITE]),
  // named only on hanging signs
  'Chozen Noodle': inn('🍜', 0xc22f2f, [0xc22f2f, WHITE]),
  'Cha Cha Cha Restaurant & Tapas Bar': inn('💃', 0xb8303c, [0xb8303c, 0xf2c13c]),
  'Loch Fyne Seafood & Grill Restaurant': inn('🦞', 0x1f4f6b, [0x1f4f6b, WHITE]),
  'The English Restaurant': inn('🍖', 0x4a1c22, [0x4a1c22, CREAM]),
  // the New Town's, whose fronts are drawn in js/keyplaces.js
  'The Chiltern': inn('🎬', 0x1d2b4a, [0x1d2b4a, 0xe0b85a], { tables: true }),
  'The Beech House': inn('🌳', 0x4c5b4a, [0x4c5b4a, CREAM], { tables: true }),
  "GAIL's Bakery": inn('🥐', 0x232226, [0xb3222c, CREAM], { tables: true }),
  'Vinny & Ted': inn('🥪', 0x1f5a41, [0x1f5a41, CREAM]),
};

export const innOf = name => (Object.hasOwn(INNS, name) ? INNS[name] : null);
/** The pub that has the whole of a building to itself, or null. */
export const houseOf = b => (innOf(b.s?.[0] || b.n)?.house ? innOf(b.s?.[0] || b.n) : null);
/** A name as it is written on its sign: with its picture, if it has one. */
export const signed = name => (innOf(name) ? innOf(name).symbol + '\u00a0' + name : name);
