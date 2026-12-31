import { ROOMS, type RoomFeature } from '../world/rooms';
import { BLOCKING, type Level, type Prop, type PropKind } from '../world/levelgen';
import { raised, SIDES } from '../world/storey';
import { postOf, type Hanging } from '../world/hangings';
import { ANNEX_NAMES } from '../world/annexes';
import { OUTPOST_NAMES } from '../world/outposts';
import { QUESTS } from '../quests';
import { TILE } from './walkmap';

/**
 * The test run (development only): /?tour walks through every environment as the game builds it, from one
 * place worth a look to the next, with nobody about and nothing to lose. /?tour=2.5&seed=9 is the second
 * level's fifth place in layout 9.
 */
export interface Stop {
  name: string;
  x: number;
  z: number;
  /** Which way to look (0: north). */
  yaw: number;
  /** Beyond the exit gate. */
  outpost?: boolean;
}

const looking = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** The places to see in a level: the start, both sides of each high ground, and the rest from south to north. */
export function tourStops(level: Level): Stop[] {
  const { map, storey: s } = level;
  const at = (name: string, x: number, z: number, yaw = 0): Stop => ({ name, ...spot(x, z), yaw });
  const spot = (x: number, z: number) => {
    const p = map.nearestFloor(x, z);
    return { x: p.x, z: p.z };
  };
  const stops: Stop[] = [];
  if (s) {
    const seen = new Uint8Array(s.at.length);
    const high = (i: number) => s.at[i] === 1 && map.tiles[i] === 1;
    let n = 0;
    for (let first = 0; first < s.at.length; first++) {
      if (seen[first] || !high(first)) continue;
      const tiles = [first];
      const ramps = new Set<number>();
      seen[first] = 1;
      for (let k = 0; k < tiles.length; k++) {
        const [c, r] = [tiles[k] % s.cols, Math.floor(tiles[k] / s.cols)];
        for (const [dc, dr] of SIDES) {
          if (c + dc < 0 || c + dc >= s.cols || r + dr < 0 || r + dr >= s.rows) continue;
          const i = (r + dr) * s.cols + c + dc;
          if (s.at[i] > 1) ramps.add(s.at[i] - 2);
          else if (!seen[i] && high(i)) {
            seen[i] = 1;
            tiles.push(i);
          }
        }
      }
      if (!ramps.size) continue;
      n++;
      const ramp = s.stairs[Math.min(...ramps)];
      const { up } = ramp;
      const mid = { x: (ramp.x0 + ramp.x1) / 2, z: (ramp.z0 + ramp.z1) / 2 };
      const half = (up.x ? ramp.x1 - ramp.x0 : ramp.z1 - ramp.z0) / 2;
      stops.push(at(`High ground ${n}, from below`, mid.x - up.x * (half + 5), mid.z - up.z * (half + 5), looking(up.x, up.z)));
      // Up there: a few steps in from the top of the ramp, looking back over the edge.
      const top = { x: mid.x + up.x * (half + 4), z: mid.z + up.z * (half + 4) };
      const near = tiles
        .map((i) => ({ x: s.originX + ((i % s.cols) + 0.5) * TILE, z: s.originZ + (Math.floor(i / s.cols) + 0.5) * TILE }))
        .sort((a, b) => Math.hypot(a.x - top.x, a.z - top.z) - Math.hypot(b.x - top.x, b.z - top.z))[0];
      stops.push({ name: `High ground ${n}, on top`, ...near, yaw: looking(-up.x, -up.z) });
    }
  }
  for (const l of level.landmarks) stops.push(at(l.name[0].toUpperCase() + l.name.slice(1), l.x, l.z + 9));
  level.logs?.forEach((l, i) => stops.push(at(`Fallen tree ${i + 1}`, l.x + Math.sin(l.yaw) * 5, l.z + Math.cos(l.yaw) * 5, looking(-Math.sin(l.yaw), -Math.cos(l.yaw)))));
  for (const q of level.quests ?? []) stops.push(at(QUESTS[q.kind].name, q.x, q.z + q.r + 1.5));
  for (const a of level.annexes ?? []) stops.push(at(`${ANNEX_NAMES[a.kind]}, the way in`, a.doors[0].outTo.x, a.doors[0].outTo.z + 3));
  const lair = level.halls.find((h) => h.kind === 'boss');
  if (lair) stops.push(at('The boss’s area', lair.x, lair.z + lair.r * 0.8));
  stops.sort((a, b) => b.z - a.z);
  // (The two sides of a high ground stay together.)
  for (const top of stops.filter((p) => p.name.endsWith(', on top'))) {
    stops.splice(stops.indexOf(top), 1);
    stops.splice(stops.findIndex((p) => p.name === top.name.replace('on top', 'from below')) + 1, 0, top);
  }
  let count = 0;
  for (const p of stops) if (/^High ground/.test(p.name)) p.name = p.name.replace(/\d+/, String(p.name.endsWith('below') ? ++count : count));
  stops.unshift({ name: 'The start', x: level.start.x, z: level.start.z, yaw: 0 });
  const o = level.outpost;
  if (o) stops.push({ name: OUTPOST_NAMES[o.kind], x: o.x, z: o.z + 6, yaw: 0, outpost: true });
  return stops;
}

/** Both chests of every environment, to look at by the start: this level's own come first. */
export function tourChests(level: Level, room: number, blocks: readonly { x: number; z: number; radius: number }[]): { x: number; z: number; feature: RoomFeature; wild: boolean }[] {
  const { map, start, storey } = level;
  const kinds = [room, ...ROOMS.keys()].filter((r, i, all) => ROOMS[r].hasExit && all.indexOf(r) === i).flatMap((r) => [false, true].map((wild) => ({ feature: ROOMS[r].feature, wild })));
  // The nearest spots with room around them, clear of the way ahead.
  const spots: { x: number; z: number }[] = [];
  const field = map.distanceField(start.x, start.z);
  const free: { x: number; z: number; far: number }[] = [];
  field.forEach((d, i) => {
    if (d < 0) return;
    const p = map.centre(i % map.cols, Math.floor(i / map.cols));
    const far = Math.hypot(p.x - start.x, p.z - start.z);
    // (Before him as he starts, if there's room.)
    if (far < 45) free.push({ ...p, far: far + (p.z > start.z - 3 ? 12 : 0) });
  });
  for (const p of free.sort((a, b) => a.far - b.far)) {
    if (spots.length === kinds.length) break;
    if (Math.abs(p.x - start.x) < 2.4 || !map.clear(p.x, p.z, 1.6) || raised(storey, p.x, p.z) > 0) continue;
    if (spots.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.9) || blocks.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + 1.9)) continue;
    spots.push({ x: p.x, z: p.z });
  }
  return spots.map((p, i) => ({ ...p, ...kinds[i] }));
}

/** The things that stand there to be struck (world/reacting.ts), and a fire to light an arrow at. */
const TRIALS: readonly PropKind[] = ['campfire', 'boiler', 'tent', 'crystal', 'brazier', 'rack', 'stalagmite', 'candles', 'sarcophagus'];

/**
 * Of the hanging things and TRIALS, one of each that the level has of its own, by the start among the chests (no tombs in the woods); and with
 * monsters on, one of the level's own asleep by each that hurts. (They come after the level's own, so its numbers stay.)
 */
export function withTrials(level: Level): Level {
  const { map, start, storey } = level;
  const taken = [...level.props.map((p) => ({ x: p.x, z: p.z, r: p.r + 2.4 })), ...(level.logs ?? []).map((l) => ({ x: l.x, z: l.z, r: 5 })), ...level.landmarks.map((l) => ({ x: l.x, z: l.z, r: 6 }))];
  const free: { x: number; z: number; far: number }[] = [];
  map.distanceField(start.x, start.z).forEach((d, i) => {
    if (d < 0) return;
    const p = map.centre(i % map.cols, Math.floor(i / map.cols));
    const far = Math.hypot(p.x - start.x, p.z - start.z);
    // (Before him as he starts, if there's room.)
    if (far > 5 && far < 45 && Math.abs(p.x - start.x) > 2.4 && map.clear(p.x, p.z, 2.4) && raised(storey, p.x, p.z) <= 0) free.push({ ...p, far: far + (p.z > start.z - 3 ? 12 : 0) });
  });
  free.sort((a, b) => a.far - b.far);
  const next = (from = 0) => {
    const at = free.find((p) => p.far > from && !taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r));
    if (at) taken.push({ x: at.x, z: at.z, r: 5.6 });
    return at;
  };
  const hangings: Hanging[] = [];
  for (const kind of ['lamp', 'stones', 'bell'] as const) {
    if (!level.hangings?.some((h) => h.kind === kind && !h.tree)) continue;
    const at = next();
    // (The post on the far side of it.)
    if (at) hangings.push({ kind, x: at.x, z: at.z, yaw: Math.atan2(at.x - start.x, at.z - start.z) });
  }
  // (The tomb isn't so near that he wakes the dead by standing there.)
  const native = new Set(level.props.map((p) => p.kind));
  const props = TRIALS.filter((k) => native.has(k)).flatMap((kind): Prop[] => {
    const at = next(kind === 'sarcophagus' ? 9 : 0);
    return at ? [{ kind, x: at.x, z: at.z, r: BLOCKING[kind], ...(kind === 'sarcophagus' ? { angle: Math.PI / 2 } : {}) }] : [];
  });
  const tomb = props.findIndex((p) => p.kind === 'sarcophagus');
  const beside = props.filter((p) => ['boiler', 'tent', 'crystal', 'rack', 'stalagmite'].includes(p.kind)).map((p) => ({ x: p.x, z: p.z - p.r - 1.2 }));
  // (Whoever is commonest there.)
  const all = level.packs.filter((p) => !p.boss).flatMap((p) => p.kinds);
  const count = (k: string) => all.filter((o) => o === k).length;
  const who = all.reduce((best, k) => (count(k) > count(best) ? k : best), all[0] ?? 'beetle');
  const targets = [...hangings.filter((h) => h.kind !== 'bell'), ...beside.filter((p) => map.clear(p.x, p.z, 1))].map(({ x, z }) => ({ x, z, kinds: [who], boss: false, deep: true }));
  return {
    ...level,
    hangings: [...(level.hangings ?? []), ...hangings],
    packs: [...level.packs, ...targets],
    props: [...level.props, ...props],
    ambushes: tomb < 0 ? level.ambushes : [...level.ambushes, level.props.length + tomb],
  };
}

/** What the test run needs of the game (much of it nobody else's business). */
interface Host {
  trying: { seed: number; pace: number } | null;
  room: number;
  level: Level;
  phase: string;
  state: string;
  health: number;
  maxHealth: number;
  doorT: number;
  doorSwitched: boolean;
  onward: boolean;
  wave: number;
  offerSkill: boolean;
  makeLevel(index: number): Level;
  dungeon: { inOutpost: boolean; obstacles: readonly { x: number; z: number; radius: number }[]; showChests(at: ReturnType<typeof tourChests>): void };
  enemies: { all: readonly unknown[]; clear(): void };
  player: { position: { x: number; z: number }; spawn(x: number, z: number, yaw: number): void };
  companion: { kind: string | null; appear(kind: string, x: number, z: number): void };
  pack: { arrive(p: { x: number; z: number }): void };
  hud: { setPaused(paused: boolean, playing: boolean): void; setHealth(v: number): void; fade: { set(on: boolean): void } };
  newGame(room: number): void;
  loadRoom(room: number): void;
  resetWorld(): void;
  reachOutpost(): void;
}

const FAST = 2;

export function startTour(game: unknown): void {
  const g = game as Host;
  const params = new URLSearchParams(location.search);
  const [room, first] = (params.get('tour') ?? '').split('.').map((n) => Math.max(0, (Number(n) || 1) - 1));
  const tour = { room: Math.min(room, ROOMS.length - 1), stop: first ?? 0, foes: params.has('foes'), busy: false };
  g.trying = { seed: Number(params.get('seed')) || 1, pace: FAST };
  let stops: Stop[] = [];
  const make = g.makeLevel.bind(g);
  g.makeLevel = (index) => withTrials(make(index));

  const box = document.createElement('div');
  box.className = 'tour';
  box.style.cssText = 'position:fixed;left:330px;right:240px;margin:0 auto;width:fit-content;top:6px;z-index:60;padding:5px 8px;border-radius:12px;background:#10141cc8;color:#f2ead8;font:600 12px/1.3 system-ui,sans-serif;text-align:center';
  document.body.append(box);
  const draw = () => {
    const css = (on: boolean) => `margin:1px;padding:3px 7px;border:0;border-radius:8px;cursor:pointer;font:inherit;background:${on ? '#e8b64c' : '#2b3342'};color:${on ? '#1a1408' : '#f2ead8'}`;
    box.innerHTML =
      `<div>${ROOMS.map((r, i) => `<button style="${css(i === tour.room)}" data-room="${i}">${r.name.replace('The ', '')}</button>`).join('')}</div>` +
      `<div style="margin:3px 0;font-size:15px">${tour.busy ? `Building ${ROOMS[tour.room].name}…` : `${tour.stop + 1} of ${stops.length} · ${stops[tour.stop]?.name ?? ''}`}</div>` +
      `<div style="font-weight:500;opacity:.85"><b>[ ]</b> place · <b>, .</b> environment · <b>;</b> monsters ${tour.foes ? 'on' : 'off'} · <b>'</b> ${g.trying!.pace > 1 ? 'double' : 'normal'} speed · <b>\\</b> new layout (now ${g.trying!.seed}) · <b>H</b> hide</div>`;
  };

  /** To place `n` of the level it's in. */
  const visit = (n: number) => {
    tour.stop = Math.max(0, Math.min(n, stops.length - 1));
    const s = stops[tour.stop];
    if (g.dungeon.inOutpost && !s.outpost) return enter(tour.room, tour.stop); // (its gate has shut: the level again)
    g.player.spawn(s.x, s.z, s.yaw);
    if (s.outpost && !g.dungeon.inOutpost) g.reachOutpost();
    g.pack.arrive(g.player.position);
    if (g.companion.kind) g.companion.appear(g.companion.kind, s.x + 1.6, s.z + 1.4);
    const q = new URLSearchParams(location.search);
    q.set('tour', `${tour.room + 1}.${tour.stop + 1}`);
    q.set('seed', String(g.trying!.seed));
    history.replaceState(null, '', `?${q}`);
    draw();
  };
  const enter = (to: number, stop = 0) => {
    if (tour.busy) return;
    tour.room = (to + ROOMS.length) % ROOMS.length;
    tour.busy = true;
    draw();
    // (A moment for the panel to say so: building it takes a second.)
    setTimeout(() => {
      g.loadRoom(tour.room);
      settle(stop);
    }, 40);
  };
  const settle = (stop: number) => {
    g.resetWorld();
    g.phase = 'transition';
    g.doorSwitched = true;
    g.onward = false;
    g.doorT = 1e3; // (no card, no wait)
    g.wave = tour.room + 1;
    g.hud.fade.set(false);
    tour.busy = false;
    stops = tourStops(g.level);
    g.dungeon.showChests(tourChests(g.level, tour.room, [...g.dungeon.obstacles, ...(g.level.hangings ?? []).flatMap((h) => [postOf(h), { x: h.x, z: h.z, radius: 0.6 }])]));
    visit(stop);
  };

  box.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-room]');
    if (b) enter(Number(b.dataset.room));
  });
  const keys: Record<string, () => void> = {
    BracketLeft: () => visit(tour.stop - 1),
    BracketRight: () => (tour.stop + 1 < stops.length ? visit(tour.stop + 1) : enter(tour.room + 1)),
    Comma: () => enter(tour.room - 1),
    Period: () => enter(tour.room + 1),
    Semicolon: () => {
      tour.foes = !tour.foes;
      enter(tour.room, tour.stop);
    },
    Quote: () => {
      g.trying!.pace = g.trying!.pace > 1 ? 1 : FAST;
      draw();
    },
    Backslash: () => {
      g.trying!.seed++;
      enter(tour.room);
    },
    KeyH: () => (box.hidden = !box.hidden),
  };
  addEventListener(
    'keydown',
    (e) => {
      const act = keys[e.code];
      if (!act || e.repeat || e.metaKey || e.ctrlKey || tour.busy || (e.target as HTMLElement).tagName === 'INPUT') return;
      e.stopImmediatePropagation();
      act();
    },
    true,
  );
  setInterval(() => {
    if (g.state !== 'playing' || tour.busy) return;
    if (!tour.foes && g.enemies.all.length) g.enemies.clear();
    if (g.health < g.maxHealth) g.hud.setHealth((g.health = g.maxHealth));
    // Walked on into the next level.
    if (g.room !== tour.room) {
      tour.room = g.room;
      tour.stop = 0;
      stops = tourStops(g.level);
      draw();
    }
  }, 50);

  g.newGame(tour.room);
  g.offerSkill = false;
  settle(tour.stop);
  g.hud.setPaused(true, true);
}
