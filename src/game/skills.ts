/**
 * The heroes' skill kits: which skills each hero has, what every level of each does, and the
 * cooldowns. A hero starts knowing none; each level gives a point to learn or raise one
 * (progression.ts has the rules). Pure data and rules, unit tested; Game applies the effects.
 *
 * Damage is a share of a normal hit with the weapon in hand (1.5 = 150%), so skills keep up with gear.
 */
import { ico } from '../icons';
import type { HeroClass } from './heroes';

export type SkillId =
  | 'roll' | 'doubleshot' | 'headshot' | 'bagskytt'
  | 'sweep' | 'bash' | 'block' | 'shieldcharge'
  | 'leap' | 'roar' | 'wildblood' | 'rampage'
  | 'blink' | 'reserve' | 'manablast'
  | 'bear' | 'wildroar' | 'wolfpack' | 'werebear'
  | 'quake' | 'thickarmour' | 'mountainking'
  | 'turret' | 'steamblast' | 'spareparts' | 'steamrobot';

export const SKILL_IDS: SkillId[] = ['roll', 'doubleshot', 'headshot', 'bagskytt', 'sweep', 'bash', 'block', 'shieldcharge', 'leap', 'roar', 'wildblood', 'rampage', 'blink', 'reserve', 'manablast', 'bear', 'wildroar', 'wolfpack', 'werebear', 'quake', 'thickarmour', 'mountainking', 'turret', 'steamblast', 'spareparts', 'steamrobot']; // index = wire code: append only

export interface HeroSkill {
  id: SkillId;
  name: string;
  icon: string;
  /** active: a button · passive: always on · ultimate: a button, from ULTIMATE_LEVEL. */
  kind: 'active' | 'passive' | 'ultimate';
  /** Stamina charges per use (0 for passives). */
  cost: number;
  /** Seconds before it can be used again, per level (empty for passives). */
  cooldown: readonly number[];
  description: string;
  /** What each level does. */
  levels: readonly string[];
}

/** The hero level an ultimate opens at. */
export const ULTIMATE_LEVEL = 8;

/** The numbers behind each level (index = level − 1). */
export const SKILL_VALUES = {
  /** Dash: metres; at the last level the next shot comes `quick` × sooner. */
  roll: { distance: [4, 5.5, 5.5, 5.5], time: 0.3, quick: 0.5 },
  /** Double Shot: the next `shots` shots loose this many arrows, each this strong, fanned out by `spread` radians. */
  doubleshot: { shots: 3, arrows: [2, 2, 3, 3], power: [1, 1.2, 1.2, 1.2], spread: [0, 0, 0, 0.06] },
  /** Headshot: chance per arrow to kill outright (bosses: `boss` × damage). */
  headshot: { chance: [0.03, 0.06, 0.09, 0.13], boss: 2 },
  /** Bågskytt: arrows, seconds between them, and × Headshot's chance. */
  bagskytt: { arrows: 5, every: 0.13, chance: 2, range: 30 },
  sweep: { damage: [1.5, 1.75, 2, 2.25], arc: [Math.PI / 2, Math.PI / 2, Math.PI / 2, Math.PI], reach: 1 },
  bash: { damage: 1, stun: [1, 1.5, 2, 2.5], reach: 3.4, shove: [0, 0, 0, 3] },
  /** Chance to stop a hit from the front completely. */
  block: { chance: [0.3, 0.4, 0.5, 0.65] },
  shieldcharge: { distance: 10, time: 0.65, reach: 1.9, damage: 2, stun: 2, buff: 0.3, buffSeconds: 6 },
  leap: { distance: [5, 5, 7, 7], time: 0.42, height: 1.7, radius: 3, damage: [1.5, 1.75, 2, 2.25], stagger: [0, 0, 0, 0.7] },
  /** Battle Roar: radius, seconds scared; bosses instead deal `weaken` less for `weakSeconds`. */
  roar: { radius: [4, 5, 6, 7], seconds: [1.5, 2, 2.5, 3], push: 3, weaken: 0.3, weakSeconds: 6 },
  /** Wild Blood: share of max health back each second, at the brink of death (none at full health). */
  wildblood: { regen: [0.01, 0.02, 0.03, 0.05] },
  /** Rampage: how long; against a boss the leap is never more than `bossLeap` s away. */
  rampage: { seconds: 8, bossLeap: 2 },
  /** Blink: metres; seconds nothing can hurt the hero after it. */
  blink: { distance: [5, 6, 7, 8], safe: [0, 0, 0, 0.5] },
  /** Spell in Reserve: share of the mana saved, and how many spells it holds. */
  reserve: { saves: [0, 0.15, 0.3, 0.3], holds: [1, 1, 1, 2] },
  /** Mana Blast: damage for each point of mana; the least mana it takes; its reach: `radius` metres and one more for every `per` mana, `most` at most. */
  manablast: { damage: [1, 1.5, 2, 2.5], least: 25, radius: 4, per: 25, most: 10, push: 3 },
  /** Wolf Pack: how many, the health of each, a bite's share of a normal hit, seconds until a fallen one is back. */
  wolfpack: { wolves: [1, 2, 3, 4], health: [40, 50, 60, 70], bite: 0.25, back: 15 },
  /** Summon Bear: its health, a paw's share of a normal hit, how wide the paw reaches either side (0: one foe), seconds it stays, and how near monsters turn on it. */
  bear: { health: [150, 200, 250, 300], damage: [1, 1.25, 1.5, 1.75], arc: [0, 0, 1, Math.PI / 2], seconds: 20, lure: 9 },
  /** Wild Roar: how much faster the animals attack for `seconds`, and the share of their health they get back. */
  wildroar: { faster: [0.2, 0.3, 0.4, 0.5], heal: [0.2, 0.3, 0.4, 0.5], seconds: 6 },
  /** Werebear: seconds, the claws' share of a normal hit, their reach and sweep, seconds between swipes, and the share of damage it shrugs off. */
  werebear: { seconds: 12, damage: 2, reach: 3.8, arc: 1.2, every: 0.62, tough: 0.4 },
  /** Ground Slam: how far the crack runs, how wide it is either side, its speed (m/s), seconds until the axe lands, and seconds the tripped lie there. */
  quake: { length: [6, 7, 8, 10], damage: [1.25, 1.5, 1.75, 2], trip: [0.8, 1, 1.3, 1.6], half: 1.1, speed: 22, windup: 0.28 },
  /** Thick Armour: each hit taken takes this share off the next ones, up to `most` times over, until `seconds` pass without one. */
  thickarmour: { each: [0.04, 0.05, 0.06, 0.07], most: 5, seconds: 5 },
  /** Turret: seconds it stands, its health, a shot's share of a normal hit, seconds between shots, how far it shoots, how many may stand at once, and how near monsters turn on it. */
  turret: { seconds: 20, health: [60, 80, 100, 120], damage: [0.35, 0.45, 0.55, 0.6], every: 0.6, range: 12, most: [1, 1, 1, 2], lure: 5 },
  /** Steam Blast: how far it reaches, how wide either side, metres it pushes, and the burn after it (share of a normal hit each second). */
  steamblast: { reach: [5, 5.5, 6, 7], arc: 0.6, damage: [1, 1.25, 1.5, 1.75], push: [2, 2.5, 3, 3.5], burn: 0.2, seconds: 3 },
  /** Spare Parts: the chance a kill leaves scrap; it gives machines this share of their health, turrets `seconds` more, and the hero stamina. */
  spareparts: { chance: [0.2, 0.25, 0.3, 0.4], mend: [0.2, 0.25, 0.3, 0.4], seconds: 3, stamina: 1 },
  /** Steam Robot: seconds, its own health, a punch's share of a normal hit, its reach and sweep, and seconds between punches. */
  steamrobot: { seconds: 12, health: 250, damage: 2, reach: 4, arc: 1.1, every: 0.65 },
  /** Mountain King: seconds, a swing's share of a normal hit, its reach and sweep, how far it throws foes, the share of damage shrugged off, and how many times the size. */
  mountainking: { seconds: 10, damage: [1.5, 1.75, 2, 2.25], reach: 4.8, arc: 1.4, shove: 1.5, tough: 0.3, size: 1.9 },
} as const;

const V = SKILL_VALUES;
const pct = (v: number) => `${Math.round(v * 100)}%`;

export const SKILLS: Record<SkillId, HeroSkill> = {
  roll: {
    id: 'roll', name: 'Dash', icon: ico('skills/roll'), kind: 'active', cost: 1, cooldown: [5, 4, 3, 2],
    description: 'Roll out of trouble; nothing hits you on the way.',
    levels: ['A 4 m roll that nothing can hit, every 5 s', 'A 5.5 m roll, every 4 s', 'Every 3 s', 'Every 2 s, and your next shot comes at once'],
  },
  doubleshot: {
    id: 'doubleshot', name: 'Double Shot', icon: ico('skills/doubleshot'), kind: 'active', cost: 1, cooldown: [10, 9, 8, 7],
    description: 'Your next 3 shots loose several arrows at once.',
    levels: ['2 arrows a shot', '2 arrows, 20% stronger', '3 arrows a shot', '3 arrows, fanned out to hit more foes'],
  },
  headshot: {
    id: 'headshot', name: 'Headshot', icon: ico('skills/headshot'), kind: 'passive', cost: 0, cooldown: [],
    description: 'Any arrow may kill a monster outright. Bosses take double damage instead.',
    levels: V.headshot.chance.map((c) => `${pct(c)} chance per arrow`),
  },
  bagskytt: {
    id: 'bagskytt', name: 'Bågskytt', icon: ico('skills/bagskytt'), kind: 'ultimate', cost: 3, cooldown: [30],
    description: 'Five arrows in a blink at one foe, moving on if it falls. Twice the chance of a headshot; Double Shot multiplies the arrows.',
    levels: ['5 arrows, double headshot chance'],
  },
  sweep: {
    id: 'sweep', name: 'Sword Sweep', icon: ico('skills/sweep'), kind: 'active', cost: 2, cooldown: [10, 9, 8, 7],
    description: 'One great swing through every foe before you.',
    levels: ['Half circle, 150% damage', '175% damage', '200% damage', 'Full circle, 225% damage'],
  },
  bash: {
    id: 'bash', name: 'Shield Bash', icon: ico('skills/bash'), kind: 'active', cost: 1, cooldown: [8, 7, 6, 5],
    description: 'Slam the nearest foe in front and stun it.',
    levels: ['Stunned for 1 s', 'Stunned for 1.5 s', 'Stunned for 2 s', 'Stunned for 2.5 s and knocked back'],
  },
  block: {
    id: 'block', name: 'Shield Block', icon: ico('skills/block'), kind: 'passive', cost: 0, cooldown: [],
    description: 'Your shield may stop a hit from the front completely. Mind your back.',
    levels: V.block.chance.map((c) => `${pct(c)} chance to block`),
  },
  shieldcharge: {
    id: 'shieldcharge', name: 'Shield Charge', icon: ico('skills/shieldcharge'), kind: 'ultimate', cost: 3, cooldown: [35],
    description: 'Charge 10 m behind the shield, carrying every foe along: 200% damage and a 2 s stun at the end, then you hit 30% harder for 6 s.',
    levels: ['Carry them all, stun them all'],
  },
  leap: {
    id: 'leap', name: 'Leaping Chop', icon: ico('skills/leap'), kind: 'active', cost: 1, cooldown: [9, 8, 7, 6],
    description: 'Leap in and bring the axe down on everyone where you land.',
    levels: ['5 m leap, 150% damage', '175% damage', '7 m leap, 200% damage', '225% damage, and they stagger'],
  },
  roar: {
    id: 'roar', name: 'Battle Roar', icon: ico('skills/roar'), kind: 'active', cost: 2, cooldown: [14, 13, 12, 10],
    description: 'Throw the foes around you back and scare them off. Bosses stand, but hit 30% weaker.',
    levels: ['4 m, scared for 1.5 s', '5 m, scared for 2 s', '6 m, scared for 2.5 s', '7 m, scared for 3 s'],
  },
  wildblood: {
    id: 'wildblood', name: 'Wild Blood', icon: ico('skills/wildblood'), kind: 'passive', cost: 0, cooldown: [],
    description: 'The closer to death, the faster you heal.',
    levels: V.wildblood.regen.map((r) => `Up to ${pct(r)} of your health each second`),
  },
  rampage: {
    id: 'rampage', name: 'Rampage', icon: ico('skills/rampage'), kind: 'ultimate', cost: 3, cooldown: [40],
    description: 'For 8 s, leaps are free and every kill readies the next one. Against a boss it is ready every 2 s.',
    levels: ['8 s of leaping from kill to kill'],
  },
  blink: {
    id: 'blink', name: 'Blink', icon: ico('skills/blink'), kind: 'active', cost: 1, cooldown: [8, 7, 6, 5],
    description: 'Vanish, and appear further on the way you’re walking (or aiming), past monsters and Rock Walls.',
    levels: ['5 m, every 8 s', '6 m, every 7 s', '7 m, every 6 s', '8 m, every 5 s, and nothing hurts you for 0.5 s'],
  },
  reserve: {
    id: 'reserve', name: 'Spell in Reserve', icon: ico('skills/reserve'), kind: 'active', cost: 1, cooldown: [12, 10, 8, 6],
    description: 'Type a spell, then press this: it’s paid for now and kept. Press again, with no letters typed, to cast it.',
    levels: ['Keeps one spell', '15% less mana', '30% less mana', 'Keeps two spells'],
  },
  manablast: {
    id: 'manablast', name: 'Mana Blast', icon: ico('skills/manablast'), kind: 'ultimate', cost: 3, cooldown: [35, 35, 35, 35],
    description: 'All your mana bursts out and hits everyone around you: the more you had, the harder and the further. Nothing resists it. Kept spells stay.',
    levels: V.manablast.damage.map((d) => `${d} damage for each point of mana`),
  },
  bear: {
    id: 'bear', name: 'Summon Bear', icon: ico('skills/bear'), kind: 'active', cost: 2, cooldown: [40, 36, 32, 28],
    description: 'A big bear fights for you for 20 s, or until it falls. Monsters near it go for the bear; bosses still come for you.',
    levels: ['150 health, 100% damage', '200 health, 125% damage', '250 health, 150% damage, slashes everyone in front', '300 health, 175% damage, slashes a half circle'],
  },
  wildroar: {
    id: 'wildroar', name: 'Wild Roar', icon: ico('skills/wildroar'), kind: 'active', cost: 1, cooldown: [20, 18, 16, 14],
    description: 'Your animals attack faster for 6 s and get health back. So do you, as a werebear.',
    levels: V.wildroar.faster.map((f) => `${pct(f)} faster, ${pct(f)} of their health back`),
  },
  wolfpack: {
    id: 'wolfpack', name: 'Wolf Pack', icon: ico('skills/wolfpack'), kind: 'passive', cost: 0, cooldown: [],
    description: 'Wolves hunt beside you. A fallen wolf is back after 15 s.',
    levels: V.wolfpack.wolves.map((n, i) => `${n} ${n > 1 ? 'wolves' : 'wolf'}, ${V.wolfpack.health[i]} health${n > 1 ? ' each' : ''}`),
  },
  werebear: {
    id: 'werebear', name: 'Werebear', icon: ico('skills/werebear'), kind: 'ultimate', cost: 3, cooldown: [45],
    description: 'Turn into a bear for 12 s: claws for 200% damage at everyone in front, and 40% less damage taken. Paws can’t cast spells.',
    levels: ['12 s as a bear'],
  },
  quake: {
    id: 'quake', name: 'Ground Slam', icon: ico('skills/quake'), kind: 'active', cost: 2, cooldown: [10, 9, 8, 7],
    description: 'Bring the axe down on the ground: a crack runs ahead and trips everyone on it.',
    levels: V.quake.length.map((m, i) => `${m} m, ${pct(V.quake.damage[i])} damage, down for ${V.quake.trip[i]} s`),
  },
  thickarmour: {
    id: 'thickarmour', name: 'Thick Armour', icon: ico('skills/thickarmour'), kind: 'passive', cost: 0, cooldown: [],
    description: 'Every hit you take makes the next ones weaker, up to 5 times over. Wears off after 5 s without a hit.',
    levels: V.thickarmour.each.map((e) => `${pct(e)} less damage for each hit, up to ${pct(e * V.thickarmour.most)}`),
  },
  mountainking: {
    id: 'mountainking', name: 'Mountain King', icon: ico('skills/mountainking'), kind: 'ultimate', cost: 3, cooldown: [45, 45, 45, 45],
    description: 'Grow into a giant for 10 s: huge swings that throw foes back, 30% less damage taken, and nothing pushes you.',
    levels: V.mountainking.damage.map((d) => `Swings for ${pct(d)} damage`),
  },
  turret: {
    id: 'turret', name: 'Turret', icon: ico('skills/turret'), kind: 'active', cost: 2, cooldown: [14, 12, 10, 8],
    description: 'Put up a small brass gun that shoots the nearest monster by itself for 20 s. Monsters near it go for the turret.',
    levels: V.turret.damage.map((d, i) => `${pct(d)} damage a shot, ${V.turret.health[i]} health${V.turret.most[i] > 1 ? `, ${V.turret.most[i]} at once` : ''}`),
  },
  steamblast: {
    id: 'steamblast', name: 'Steam Blast', icon: ico('skills/steamblast'), kind: 'active', cost: 1, cooldown: [9, 8, 7, 6],
    description: 'Hot steam bursts out ahead: it throws monsters back and burns them for 3 s.',
    levels: V.steamblast.reach.map((m, i) => `${m} m, ${pct(V.steamblast.damage[i])} damage, thrown back ${V.steamblast.push[i]} m`),
  },
  spareparts: {
    id: 'spareparts', name: 'Spare Parts', icon: ico('skills/spareparts'), kind: 'passive', cost: 0, cooldown: [],
    description: 'Monsters may drop scrap. It gives back 1 stamina, mends your turrets and robot, and keeps turrets going 3 s longer.',
    levels: V.spareparts.chance.map((c, i) => `${pct(c)} of monsters drop it, mends ${pct(V.spareparts.mend[i])}`),
  },
  steamrobot: {
    id: 'steamrobot', name: 'Steam Robot', icon: ico('skills/steamrobot'), kind: 'ultimate', cost: 3, cooldown: [45],
    description: 'Climb into a walking machine for 12 s: fists for 200% damage at everyone in front, and its own 250 health takes the hits. No spells at the levers.',
    levels: ['12 s in the robot'],
  },
};

/** Each hero's kit, in slot order: actives, then the passive, the ultimate last. The Mage and the Gnome Warrior have two skills and an ultimate that grows. */
export const KITS: Record<HeroClass, readonly SkillId[]> = {
  elf: ['roll', 'doubleshot', 'headshot', 'bagskytt'],
  knight: ['sweep', 'bash', 'block', 'shieldcharge'],
  barbarian: ['leap', 'roar', 'wildblood', 'rampage'],
  mage: ['blink', 'reserve', 'manablast'],
  beastmaster: ['bear', 'wildroar', 'wolfpack', 'werebear'],
  gnomewarrior: ['quake', 'thickarmour', 'mountainking'],
  gnomemechanic: ['turret', 'steamblast', 'spareparts', 'steamrobot'],
};

/** Those that carry the hero off: out of the way of a blow at the last moment, they bring on adrenaline (adrenaline.ts). */
export const CARRIES: readonly SkillId[] = ['roll', 'leap', 'blink', 'shieldcharge'];

/** Wild Blood: health back per second at `health` of `max`. */
export function wildBloodRegen(level: number, health: number, max: number): number {
  if (!level) return 0;
  return V.wildblood.regen[level - 1] * max * Math.max(0, 1 - health / max);
}

/** How far a Mana Blast of `mana` reaches. */
export function blastRadius(mana: number): number {
  return Math.min(V.manablast.most, V.manablast.radius + mana / V.manablast.per);
}

/** How far a Blink of `metres` goes: `open(d)`: no wall of the level on the way to `d`; `free(d)`: nothing to stand in there. A metre further rather than inside a rock, else shorter (0: nowhere). */
export function blinkDistance(metres: number, open: (d: number) => boolean, free: (d: number) => boolean): number {
  const tries = [0, 0.5, 1];
  for (let back = 0.5; metres - back >= 1; back += 0.5) tries.push(-back);
  for (const t of tries) if (open(metres + t) && free(metres + t)) return metres + t;
  return 0;
}

/** Does a hit travelling along (dirX, dirZ) come at the front of a hero facing `yaw`? */
export function fromTheFront(yaw: number, dirX: number, dirZ: number): boolean {
  return Math.sin(yaw) * dirX + Math.cos(yaw) * dirZ < 0;
}

/** Seconds until each skill can be used again. */
export class Cooldowns {
  private readonly left = new Map<string, { t: number; of: number }>();

  start(id: string, seconds: number): void {
    if (seconds > 0) this.left.set(id, { t: seconds, of: seconds });
  }

  /** Seconds left (0: ready). */
  of(id: string): number {
    return this.left.get(id)?.t ?? 0;
  }

  /** Share left, 1 → 0. */
  share(id: string): number {
    const c = this.left.get(id);
    return c ? c.t / c.of : 0;
  }

  /** Ready within `seconds` at the latest (0: now). */
  cut(id: string, seconds = 0): void {
    const c = this.left.get(id);
    if (!c) return;
    if (seconds <= 0) this.left.delete(id);
    else c.t = Math.min(c.t, seconds);
  }

  tick(dt: number): void {
    for (const [id, c] of this.left) if ((c.t -= dt) <= 0) this.left.delete(id);
  }

  clear(): void {
    this.left.clear();
  }
}
