import type { ItemSlot, WeaponType } from './items';

/**
 * What things are made of: whether a magic circle holds on it, and why (docs/requirements/magic.md). Every model of
 * every kind of gear has one, going by its picture: where a circle would be drawn, not every buckle.
 */
export type Material = 'wool' | 'silk' | 'cloth' | 'leather' | 'fur' | 'plant' | 'wood' | 'bone' | 'scale' | 'stone' | 'glass' | 'gem' | 'copper' | 'bronze' | 'iron' | 'steel' | 'blacksteel' | 'silver' | 'gold' | 'star';

export const MATERIALS: Record<Material, { name: string; /** It keeps its shape, so a circle on it does too. */ hard: boolean; color: number; about: string; circle: string }> = {
  wool: { name: 'Wool and felt', hard: false, color: 0xb98d5d, about: 'Spun or pressed from fleece. Warm even when wet, and slow to catch fire.', circle: 'It stretches with every step, and the circle stretches with it.' },
  cloth: { name: 'Linen and cloth', hard: false, color: 0xd9c9a3, about: 'Woven from flax. Light, cheap and easily mended.', circle: 'It folds, and a folded circle is a broken one.' },
  silk: { name: 'Silk', hard: false, color: 0xe6e0f2, about: 'Thread from silkworms: very strong for its weight, and smooth.', circle: 'Ink runs along the threads, and the cloth never lies still.' },
  leather: { name: 'Leather', hard: false, color: 0x8a5a34, about: 'Tanned hide. Tough, but it has to bend, or nobody could walk in it.', circle: 'It creases where the body bends, right through the lines.' },
  fur: { name: 'Fur', hard: false, color: 0x8c7a66, about: 'Hide with the hair left on. The air caught in it keeps the cold out.', circle: 'There is no surface to draw on under the hair.' },
  plant: { name: 'Leaf, petal and feather', hard: false, color: 0x5ea84a, about: 'Things that grew and fell. Light, and gone in a season.', circle: 'Too thin and too soft: it tears along the lines.' },
  wood: { name: 'Wood', hard: true, color: 0x94683f, about: 'It carries heat and lightning badly, so a staff stays safe to hold.', circle: 'Burnt or carved into the grain, a circle stays for good.' },
  bone: { name: 'Bone, horn and shell', hard: true, color: 0xe6dcc2, about: 'Grown by animals, hard and light. Heat and lightning hardly pass through it: the orc shaman wears a disc of it for that.', circle: 'It scratches cleanly and keeps every line.' },
  scale: { name: 'Dragon scale', hard: true, color: 0xb8322a, about: 'Shed by dragons. It grew in fire, so fire does nothing to it.', circle: 'Each scale is hard, and they overlap into one firm face.' },
  stone: { name: 'Stone', hard: true, color: 0x827d74, about: 'Pebble, jade and cooled lava. Heavy, and slow to warm or cool.', circle: 'Slow to cut, but the line outlasts whoever cut it.' },
  glass: { name: 'Glass and obsidian', hard: true, color: 0x6fd0c0, about: 'Sand or lava that melted and cooled too fast to form crystals. The sharpest edge there is, but it chips.', circle: 'Smooth and stiff: a clean circle, as long as nobody drops it.' },
  gem: { name: 'Gemstone', hard: true, color: 0x3f8cff, about: 'Crystals from deep in the ground, harder than any steel.', circle: 'Only a jeweller’s tools bite into it.' },
  copper: { name: 'Copper', hard: true, color: 0xcc642d, about: 'Soft for a metal, and easy to hammer thin. Lightning and heat run through it faster than through almost anything.', circle: 'Quick to engrave: the metal most smiths learn on.' },
  bronze: { name: 'Bronze', hard: true, color: 0xbf7f30, about: 'Copper with a little tin in it: harder than either. Made long before anyone could melt iron.', circle: 'It casts well: the circle can be in the mould already.' },
  iron: { name: 'Iron', hard: true, color: 0x6b758a, about: 'Heavy and common, and it rusts if nobody looks after it.', circle: 'It holds a deep line. Keep it oiled, or rust eats the edges.' },
  steel: { name: 'Steel', hard: true, color: 0xb0bbcd, about: 'Iron with a trace of coal in it. It springs back where iron would stay bent.', circle: 'The best plain surface: flat, stiff, and it stays that way.' },
  blacksteel: { name: 'Black steel and gold', hard: true, color: 0x322f3a, about: 'Steel blackened with oil and heat so it can’t rust, with gold laid into the cuts.', circle: 'Gold in the lines keeps them clean for ever. Masters’ work.' },
  silver: { name: 'Silver', hard: true, color: 0xc6cedb, about: 'Too soft for blades, just right for rings. No metal carries lightning better.', circle: 'Fine lines come out sharp, even very small ones.' },
  gold: { name: 'Gold', hard: true, color: 0xe8a92f, about: 'Never rusts, never fades. A single grain can be drawn into a thread longer than a man.', circle: 'As thread it is stitched into the finest cloth, and gives even that a circle that holds.' },
  star: { name: 'Star metal', hard: true, color: 0x5a4fb0, about: 'Iron and nickel that fell from the sky, and rarely more than a handful.', circle: 'It was shaped by a greater heat than any forge has.' },
};
export const MATERIAL_LIST = Object.keys(MATERIALS) as Material[];

const list = (words: string) => words.split(' ') as Material[];
/** For each kind of gear, what its models are made of, in their order (`modelNames` in items.ts). */
export const MADE_OF: Record<Exclude<ItemSlot, 'weapon'> | WeaponType, readonly Material[]> = {
  armor: list('steel bronze iron steel steel copper leather steel steel blacksteel scale wood bone cloth leather leather leather wool leather leather leather leather'),
  helmet: list('wool cloth iron wool cloth leather cloth steel gold blacksteel copper iron iron iron steel silver'),
  gloves: list('leather silk leather leather leather leather cloth copper steel blacksteel wool glass wool stone leather'),
  boots: list('leather leather leather leather leather leather leather copper steel blacksteel cloth silk wool leather leather'),
  pants: list('cloth leather cloth cloth cloth leather cloth cloth cloth cloth silk cloth cloth fur cloth cloth cloth cloth cloth cloth cloth cloth'),
  cape: list('wool wool wool silk wool wool wool wool silk silk silk leather plant fur wool'),
  belt: list('leather cloth leather leather leather leather leather bronze steel blacksteel plant cloth gold leather leather'),
  amulet: list('stone copper silver gold stone gem gem gem gem gem wood bone bone gold gem'),
  ring: list('silver copper iron gold silver silver silver bronze silver blacksteel wood stone plant star silver'),
  bow: list('wood wood wood bone steel wood wood wood wood blacksteel bone scale wood wood'),
  onehand: list('steel iron iron steel iron steel wood bronze steel iron'),
  twohand: list('iron steel iron steel wood wood iron bronze bone iron'),
  staff: list('wood wood wood wood wood wood wood wood bone wood'),
  offhand: list('steel steel leather wood steel glass steel leather leather'),
  collar: list('leather leather leather leather'),
  charm: list('iron wood stone plant gold'),
};
