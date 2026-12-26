/**
 * Writes docs/enemies.csv and docs/levels.csv straight from the game's numbers, so the tables never
 * drift from the code. Run: npm run stats
 */
import fs from 'node:fs';
import { BEASTS, BEETLE, QUEEN, SNAKE, BOAR, BEAR, DIREWOLF } from '../src/game/beasts';
import { CASTERS, DIVE, DOUSED, ELEMENTALS, FLARE, GOLEM, SHELL, STOMP, WHIRL, GRAB, ROOTED, TREANT, VINE } from '../src/game/elementals';
import { MONSTERS, type Attack } from '../src/game/monsters';
import { ELEMENTAL_ATTACKS, HERO, HEALING, MONSTER_SHOTS, POISON } from '../src/game/balance';
import { ROOMS } from '../src/world/rooms';
import type { EnemyKind } from '../src/game/enemies';

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Which room each kind fights in (as a regular or as the boss). */
const roomOf = (k: string) =>
  ROOMS.filter((r) => r.boss === k || k in r.pool || k in r.escort)
    .map((r) => r.name.replace('The ', ''))
    .join('; ');
const nameOf = (k: EnemyKind) => (BEASTS as Record<string, { name: string }>)[k]?.name ?? (ELEMENTALS as Record<string, { name: string }>)[k]?.name ?? MONSTERS[k as keyof typeof MONSTERS].name;

const enemies: (string | number)[][] = [
  ['enemy', 'room', 'type', 'tier', 'hp', 'speed_mps', 'radius_m', 'touch_damage', 'special_attack', 'special_damage', 'special_details', 'score', 'drop_chance'],
];
const special: Record<string, [string, string | number, string]> = {
  beetle: ['', '', `comes in swarms; pushed ${BEETLE.push} m or more it lies on its back for ${BEETLE.seconds} s (no armour, ${BEETLE.hurt}x damage)`],
  snake: ['coil + lunge', SNAKE.damage, `strikes within ${SNAKE.range} m after a ${SNAKE.coil} s coil; every ${SNAKE.cooldown} s; poisons for ${SNAKE.poison.dps}/s over ${SNAKE.poison.seconds} s`],
  direwolf: ['leap + howl', BEASTS.direwolf.touch, `leaps from ${DIREWOLF.leapMin}-${DIREWOLF.leapMax} m; a pack howls and runs ${DIREWOLF.haste}x as fast for ${DIREWOLF.hasteSeconds} s; backs off for ${DIREWOLF.retreat} s after each bite (harmless while retreating)`],
  boar: ['paw + charge', BOAR.chargeDamage, `charges at ${BOAR.chargeSpeed} m/s from ${BOAR.minRange}-${BOAR.maxRange} m after a ${BOAR.paw} s paw; dazed ${BOAR.daze} s if it hits a wall or tree, which breaks its thorns; until then hitting it up close pricks for ${BOAR.prick}`],
  beetlequeen: ['bite / horn charge / shriek', `${QUEEN.biteDamage} / ${QUEEN.chargeDamage}`, `bites within ${QUEEN.biteRange} m; charges from ${QUEEN.chargeMin}-${QUEEN.chargeMax} m every ${QUEEN.chargeEvery} s (dazed ${QUEEN.chargeDaze} s if she hits a wall); shrieks and gets ${QUEEN.enragedSpeed}x faster at half HP`],
  bear: ['swipe / ground pound + shards / charge / roar', `${BEAR.swipeDamage} / ${BEAR.poundDamage} / ${BEAR.chargeDamage}`, `pound radius ${BEAR.poundRadius} m every ${BEAR.poundEvery} s with warning ring, flinging ${BEAR.shards} crystal shards; charges at ${BEAR.chargeSpeed} m/s from ${BEAR.chargeMin}-${BEAR.chargeMax} m every ${BEAR.chargeEvery} s (dazed ${BEAR.chargeDaze} s if it hits a tree or wall); its crystals halve weapon and earth damage until they have taken ${pct(BEAR.crystals)} of its health in blows; roars ${BEAR.roarBeetles} beetles in at half HP and enrages (${BEAR.enragedSpeed}x speed, attacks ${Math.round(1 / BEAR.enragedCooldown * 100 - 100)}% more often)`],
};
for (const [k, d] of Object.entries(BEASTS)) {
  const [name, dmg, details] = special[k];
  const under = k === 'beetlequeen'; // (she's in a place off the way, not a level's own boss)
  enemies.push([d.name, under ? 'Woodland (under the Great Oak)' : roomOf(k), 'melee', under ? 'side boss' : d.tier, d.hp, d.speed, d.radius, d.touch, name, dmg, details, d.score, pct(d.drop)]);
}

const g = ELEMENTAL_ATTACKS;
const elemSpecial: Record<string, [string, string | number, string]> = {
  vine: ['vine lash', VINE.damage, `lashes within ${VINE.range} m after a ${VINE.windup} s rear-back; every ${VINE.cooldown} s; from ${GRAB.min}-${GRAB.max} m grabs (${GRAB.damage} damage) and drags the hero in, every ${GRAB.every} s`],
  wind: ['gust bolt', g.gust.damage, `keeps ${CASTERS.wind.min}-${CASTERS.wind.max} m away; every ${CASTERS.wind.interval} s; big shove (knock ${g.gust.knock}); whirls for ${WHIRL.seconds} s every ${WHIRL.every} s, shrugging off ${pct(WHIRL.shrugs)} of weapon damage until earth magic hits it`],
  water: ['water bolt', g.water.damage, `keeps ${CASTERS.water.min}-${CASTERS.water.max} m away; every ${CASTERS.water.interval} s; slows the hero to ${pct(g.water.slowFactor)} speed for ${g.water.slowSeconds} s; melts away within ${DIVE.near} m and comes up ${DIVE.away} m off, every ${DIVE.every} s`],
  fire: ['fireball', g.fire.damage, `keeps ${CASTERS.fire.min}-${CASTERS.fire.max} m away; every ${CASTERS.fire.interval} s; leaves burning ground (r ${g.fire.burnRadius} m, ${g.fire.burnSeconds} s, ${g.fire.burnDps} HP/s); flares up ${FLARE.fuse} s after it dies (${FLARE.damage} damage, r ${FLARE.radius} m); cold puts it out for ${DOUSED.seconds} s`],
  treant: ['erupting roots', TREANT.damage, `targets the hero's spot within ${TREANT.range} m with a ${TREANT.windup} s warning ring (r ${TREANT.radius} m); slows to ${pct(TREANT.slowFactor)} for ${TREANT.slowSeconds} s; every ${TREANT.cooldown} s; below ${pct(ROOTED.under)} health takes root and heals ${pct(ROOTED.heal * ROOTED.seconds)}, ${ROOTED.times} times at most (fire stops it)`],
  golem: ['heavy punch', GOLEM.damage, `punches within ${GOLEM.range} m after a ${GOLEM.windup} s wind-up; huge knockback (${GOLEM.knock}); every ${GOLEM.cooldown} s; stomps within ${STOMP.range} m (${STOMP.damage} damage, r ${STOMP.radius} m, slows) every ${STOMP.every} s; below ${pct(SHELL.under)} HP its shell falls off: no armour, ${SHELL.speed}x speed`],
};
for (const [k, d] of Object.entries(ELEMENTALS)) {
  const [name, dmg, details] = elemSpecial[k];
  enemies.push([d.name, roomOf(k), d.style, d.tier, d.hp, d.speed, d.radius, d.touch, name, dmg, details, d.score, pct(d.drop)]);
}

const shotDamage = (shot: string) => {
  const s = (MONSTER_SHOTS as Record<string, number | { damage: number }>)[shot] ?? (ELEMENTAL_ATTACKS as Record<string, { damage: number }>)[shot];
  return typeof s === 'number' ? s : s.damage;
};
const chain = (a: Attack) => (a.repeat ? `; ${a.repeat + 1} in a row` : '');
const describe = (a: Attack): [string, string | number, string] => {
  const [name, dmg, how] = describeOne(a);
  return [name, dmg, how + chain(a)];
};
const describeOne = (a: Attack): [string, string | number, string] => {
  switch (a.type) {
    case 'melee':
      return ['melee hit', a.damage, `within ${a.range} m after a ${a.windup} s wind-up; every ${a.cooldown} s`];
    case 'shoot': {
      const n = a.count ?? 1;
      return [a.ring ? `${n}-bolt ${a.shot} ring` : n > 1 ? `${n}-bolt ${a.shot} fan` : `${a.shot} bolt`, shotDamage(a.shot), `up to ${a.range} m; every ${a.cooldown} s${a.speed ? `; flies ${a.speed}x faster` : ''}${a.lead ? '; aimed where the hero is heading' : ''}${a.shot === 'acid' ? `; slows the hero to ${pct(MONSTER_SHOTS.acid.slowFactor)} for ${MONSTER_SHOTS.acid.slowSeconds} s` : ''}`];
    }
    case 'area':
      return [
        a.at === 'self' ? 'area blast around itself' : 'blast at the hero\'s spot',
        a.damage,
        `${a.windup} s warning ring, r ${a.radius} m; every ${a.cooldown} s${a.zone ? `; leaves ${a.zone} ground (${a.zone === 'web' ? 'slows' : a.zone === 'poison' ? `${POISON.dps} HP/s, ${POISON.seconds} s` : `${g.fire.burnDps} HP/s`})` : ''}`,
      ];
    case 'lunge':
      return ['leap / charge', a.damage, `from ${a.minRange ?? 0}-${a.range} m at ${a.speed} m/s after a ${a.windup} s wind-up; every ${a.cooldown} s`];
    case 'burrow':
      return ['burrow + erupt', a.damage, `sinks out of reach, bursts up under the hero after a ${a.windup} s warning ring (r ${a.radius} m)${a.spray ? `, spraying ${a.spray.count} ${a.spray.shot} bolts all round` : ''}; every ${a.cooldown} s`];
    case 'blink':
      return ['blink away', a.shot ? shotDamage(a.shot) : 0, `when the hero is within ${a.range} m: reappears ~${a.distance} m away${a.shot ? ` in a ring of ${a.count ?? 8} ${a.shot} bolts` : ''}; every ${a.cooldown} s`];
  }
};
for (const [k, d] of Object.entries(MONSTERS)) {
  const parts = d.attacks.map(describe);
  const extra = [
    d.keepAway && `keeps ${d.keepAway[0]}-${d.keepAway[1]} m away`,
    d.hitAndRun && `backs off ${d.hitAndRun} s after each hit`,
    d.heal && `heals allies within ${d.heal.radius} m for ${d.heal.amount} every ${d.heal.every} s`,
    d.regen && `regrows ${d.regen.rate} HP/s after ${d.regen.delay} s unhurt`,
    d.guard !== undefined && `shield: takes ${pct(d.guard)} damage from the front`,
    d.phasing && 'floats through pillars',
    d.split && `splits into ${d.split} small ones when killed (not if frozen or stunned)`,
    d.burst && `bursts when it dies${d.burst.fuse ? `, ${d.burst.fuse} s later` : ''} (${d.burst.damage} damage, r ${d.burst.radius} m)${d.burst.zone ? `, leaving ${d.burst.zone}` : ''}${d.burst.both ? `; ${d.burst.both} damage to other monsters` : ''}`,
    d.short && `${d.short.type} magic stops it for ${d.short.seconds} s, at most every ${d.short.every} s`,
    d.crash && 'dazed when it charges into a wall',
    d.avenge && `when another falls within ${d.avenge.radius} m: ${d.avenge.speed}x speed for ${d.avenge.seconds} s`,
    d.opens && `a push of ${d.opens.push} m or more opens its shield for ${d.opens.seconds} s`,
    d.duck && `shot from over ${d.duck.beyond} m it hides under its cap for ${d.duck.seconds} s: takes ${pct(d.duck.front)} from the front`,
    d.scorched && `fire stops the regrowing for ${d.scorched} s`,
    d.stuck && `stuck for ${d.stuck.seconds} s when worn out: no armour, ${d.stuck.hurt}x damage`,
    d.rise && `falls to a heap of bones (${pct(d.rise.heap)} HP) and rises once after ${d.rise.seconds} s with ${pct(d.rise.back)} HP, unless finished off or killed by fire or light`,
    d.hop && `springs back when the hero is within ${d.hop.range} m, every ${d.hop.every} s`,
    d.fade && `faded beyond ${d.fade.near} m: weapons do ${pct(1 - d.fade.shrugs)}`,
    d.chill && `its touch slows to ${pct(d.chill.factor)} for ${d.chill.seconds} s`,
    d.frenzy && `below ${pct(d.frenzy.at)} HP ${d.frenzy.speed}x speed`,
    d.ward && `takes half damage while a ${nameOf(d.ward.kind)} stands within ${d.ward.radius} m`,
    d.summonAt && `calls ${d.summonAt.count} ${nameOf(d.summonAt.kind)}s at ${d.summonAt.at.map(pct).join(' and ')} HP`,
    d.enrage && `at ${pct(d.enrage.at)} HP roars and enrages: ${d.enrage.speed}x speed, ${d.enrage.cooldown}x cooldowns, adds ${d.enrage.attacks.map((a) => describe(a)[0]).join(' / ')}`,
    d.summonEvery && `raises ${d.summonEvery.count} ${nameOf(d.summonEvery.kind)}s every ${d.summonEvery.every} s (max ${d.summonEvery.max})`,
  ].filter(Boolean);
  enemies.push([
    d.name, roomOf(k), d.style, d.tier, d.hp, d.speed, d.radius, d.touch,
    parts.map((p) => p[0]).join(' / '), parts.map((p) => p[1]).join(' / '), [...parts.map((p) => `${p[0]}: ${p[2]}`), ...extra].join('; '),
    d.score, pct(d.drop),
  ]);
}
enemies.push([]);
enemies.push(['HERO (elf)', '', '', '', HERO.maxHp, 7.5, 0.5, '', 'arrow', HERO.arrowDamage, `invulnerable ${HERO.hurtInvulnerable} s after a hit; heals +${HEALING.rest}/s out of a fight, +${HEALING.waveClear} per guardian, full per level, +${HEALING.heartPickup} heart pickup, +${HEALING.spring} spring`, '', '']);

// Levels are generated afresh each run: the monster mix (relative numbers), how many in packs, and the guardian.
const levels: (string | number)[][] = [['level', 'level_name', 'layout', 'monster_mix', 'foes_in_packs', 'guardian', 'escort']];
ROOMS.forEach((room, r) => {
  const mix = (m: Partial<Record<EnemyKind, number>>) => (Object.entries(m) as [EnemyKind, number][]).map(([k, n]) => `${n} ${nameOf(k)}`).join(' + ');
  levels.push([r + 1, room.name, room.layout, mix(room.pool), room.foes, room.boss ? nameOf(room.boss) : '', mix(room.escort)]);
});

fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/enemies.csv', csv(enemies));
fs.writeFileSync('docs/levels.csv', csv(levels));
console.log(`wrote docs/enemies.csv (${enemies.length - 1} rows) and docs/levels.csv (${levels.length - 1} rows)`);
