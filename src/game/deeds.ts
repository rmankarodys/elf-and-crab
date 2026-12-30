import type { FamiliarKind } from './familiars';
import type { HeroClass } from './heroes';
import type { EnemyKind } from './enemies';
import type { School } from './spells';

/**
 * What the hero did for others in this run: a few big facts, kept with the run (saves.ts), for people to speak of later.
 * And the words that depend on them: the closing pictures, and what a friend says after a loss. (Placeholders until the
 * user has corrected them: docs/requirements/story.md.)
 */
export const DEEDS = ['fox', 'fawn', 'glow', 'aldric', 'captives', 'golem', 'embers'] as const;
export type Deed = (typeof DEEDS)[number];
export const isDeed = (k: unknown): k is Deed => (DEEDS as readonly unknown[]).includes(k);

/** A picture and its words. `art`: a file in public/art; `look`: how the camera moves over it (menu.css). */
export interface EndPage {
  look: 'flies' | 'heals' | 'friend' | 'home';
  art: string;
  words: string;
}

const FRIENDS: Record<Deed, { art: string; words: string }> = {
  fox: { art: 'scene-woodland.jpg', words: 'In the Woodland, the little fox has a lantern tail as bright as his mother’s. He shows lost travellers the way.' },
  fawn: { art: 'scene-woodland.jpg', words: 'The fawn runs with the herd now. No wolf can catch her.' },
  glow: { art: 'scene-crystal-cave.jpg', words: 'The shy light isn’t so shy any more. On quiet nights it comes to the mouth of the cave, to look at the stars.' },
  aldric: { art: 'scene-crypt.jpg', words: 'Sir Aldric kept his word. Now the old knight sleeps, and nobody will wake him again.' },
  captives: { art: 'scene-throne-room.jpg', words: 'The caravan folk are home. They tell their children who opened the cages.' },
  golem: { art: 'scene-lava-chamber.jpg', words: 'The golem stands at the workshop door. The birds have built a nest on his shoulder, so he keeps very still.' },
  embers: { art: 'scene-lava-chamber.jpg', words: 'Five little fires sit in their hearth, warm and well behaved. Nearly always.' },
};
/** No more than this many friends: it's read aloud. */
const MOST = 4;

const HOME: Partial<Record<HeroClass, string>> = { elf: 'And Triphonus went back to Udech. He wasn’t born there. But it was home.' };

/** The closing pictures: the dragon, the land, those who were helped, and the way home. */
export function endPages(deeds: ReadonlySet<Deed>, hero: HeroClass, familiar: FamiliarKind | null): EndPage[] {
  return [
    { look: 'flies', art: 'scene-ash-king.jpg', words: `The Ash King was tired. He looked at Triphonus for a long time. Then he spread his wings and flew away, over the mountains.` },
    { look: 'heals', art: 'world-map.webp', words: 'And the ash stopped falling. In Udech the rain washed the wheat clean, and the apple trees were green again.' },
    ...DEEDS.filter((d) => deeds.has(d)).slice(0, MOST).map((d) => ({ look: 'friend' as const, ...FRIENDS[d] })),
    { look: 'home', art: 'world-map.webp', words: `${HOME[hero] ?? 'And Triphonus went back to Udech, where the door stood open.'}${familiar ? ' Not alone, of course.' : ''}` },
  ];
}

/** After a loss, what a friend has seen of whoever did it. One thing to try, in words for a child. */
const TIPS: Partial<Record<Culprit, string>> = {
  ownfire: 'Fire burns you too. Shoot the lamp first, then stay out of the flames.',
  beetle: 'Push a beetle hard and it lands on its back. Its tummy is soft!', snake: 'When a snake coils up, step aside. It only strikes straight ahead.',
  vine: 'That vine can’t walk. Stay far away and shoot it.', direwolf: 'The ring shows where a wolf will land. Don’t be there!',
  boar: 'Stand in front of a tree when a boar charges. Then jump away. Bonk!', treant: 'Tree men are afraid of fire.',
  bear: 'Get a tree between you and the big bear when he charges.', beetlequeen: 'Tread on her eggs first. Then she’s all alone.',
  spider: 'Webs burn. Bring fire!', ooze: 'Freeze a slime and it can’t become two.', sporecrawler: 'Pop the spore crawlers from far away. They stink!',
  mushroom: 'It hides under its cap when you shoot. Go round behind it.', mold: 'Don’t give the mold time to rest. It grows back!', caveworm: 'When the ground shakes, run. The worm comes up right under you.',
  skeleton: 'When a skeleton falls down, break the heap of bones quickly!', skelarcher: 'Hide behind a pillar. Arrows can’t turn corners.', ghost: 'Let the ghost come close. Then you can hit it.',
  zombie: 'He’s slow. Hit him and step back, hit him and step back.', knight: 'His shield is only in front. Go round!', necromancer: 'Knock his skeletons down first. Then he’s only an old man in a robe.',
  orcscout: 'Scouts throw ropes at your legs. Jump about!', orcwarrior: 'He gets angry when his friend falls. Wait until he’s calm.', orcarcher: 'Go close to the archers. They don’t like that.',
  shaman: 'Hit the one with the staff first. He makes the others well.', shieldguard: 'Push the shield away, or go round it.', chieftain: 'Let him run into the wall. It’s funny, and he sees stars.',
  brawler: 'His big fist flies. Step to the side.', rotor: 'Shoot the flying one, and don’t stand under it.', riveter: 'He shoots three times, then he has to load. Now!',
  lobber: 'His bombs hurt his friends too. Let them stand close.', tinkerer: 'When the steam hisses, get away from the boiler.', water: 'Lightning goes right through water.', scrapboss: 'Machines hate lightning.',
  wind: 'Throw stones at the wind. It has to come down.', fire: 'Water! Lots of water!', golem: 'He’s slow. When his stone coat comes off, he isn’t.', inferno: 'After all that fire it has to catch its breath. That’s when.',
  ashking: 'He gets tired when he has flown three times. Then he puts his head on the floor.',
};

/** Who or what beat him: a foe, or a fire he lit himself. */
export type Culprit = EnemyKind | 'ownfire';

/** Tips that need magic of a school (or a hard push): for a hero who has none, something he can do. */
const WITHOUT: Partial<Record<Culprit, { needs: School; words: string }>> = {
  beetle: { needs: 'air', words: 'Don’t let the beetles get all round you. Walk backwards, and keep them in front.' },
  treant: { needs: 'fire', words: 'Tree men are slow. When the ring shows, step out of it.' },
  spider: { needs: 'fire', words: 'Keep out of the webs, and keep moving.' },
  ooze: { needs: 'water', words: 'A big slime becomes two small ones. Leave yourself some room!' },
  water: { needs: 'lightning', words: 'Its water makes you slow. Step aside when it throws.' },
  scrapboss: { needs: 'lightning', words: 'After all those bombs his machine has to rest. Now!' },
  wind: { needs: 'earth', words: 'When the wind whirls itself up, wait. Then hit it.' },
  fire: { needs: 'water', words: 'Don’t stand where it burns. Step back, then come again.' },
};

export interface Comfort {
  who: 'fox' | 'merchant';
  words: string;
}
/** Who speaks after a loss: the little fox, if he was brought home; if not, the merchant. `schools`: the magic he knows. */
export function comfort(deeds: ReadonlySet<Deed>, by: Culprit | null, schools: readonly School[] = []): Comfort {
  const other = by && WITHOUT[by];
  const tip = (other && !schools.includes(other.needs) ? other.words : by && TIPS[by]) ?? 'Sit by the fire for a while. It makes you well again.';
  return deeds.has('fox') ? { who: 'fox', words: `You brought me home, so I looked for you. ${tip}` } : { who: 'merchant', words: `There you are! I’ve seen worse. ${tip}` };
}
