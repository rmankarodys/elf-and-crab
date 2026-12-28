import type { Point } from '../game/combat';
import { mulberry32 } from '../util/rng';
import type { Level } from './levelgen';
import type { Log } from './logs';
import { pastBank } from './river';
import { byEdge, raised } from './storey';

/** Where the Woodland's fallen trees lie (logs.ts). (Apart from their rules: the server's build must not reach the level.) */

/** Open ground all round it (m), so there's always a way past; and from one to the next. */
const [ROOM, APART] = [6, 34];

const toLine = (p: Point, x: number, z: number, dx: number, dz: number, half: number) => {
  const s = Math.min(half, Math.max(-half, (p.x - x) * dx + (p.z - z) * dz));
  return Math.hypot(p.x - x - dx * s, p.z - z - dz * s);
};

/** Three to five of them in a wood, most of them across its footpaths. */
export function withLogs(level: Level): Level {
  const rng = mulberry32(level.seed ^ 0x10650f);
  const { map, storey } = level;
  const want = 3 + Math.floor(rng() * 3);
  const logs: Log[] = [];
  const keepOff: { x: number; z: number; r: number }[] = [
    { ...level.start, r: 20 },
    ...(level.exit ? [{ ...level.exit, r: 20 }] : []),
    ...level.halls.filter((h) => h.kind === 'boss').map((h) => ({ x: h.x, z: h.z, r: h.r + 8 })),
    ...level.chests.map((c) => ({ x: c.x, z: c.z, r: 6 })),
    ...level.landmarks.map((l) => ({ x: l.x, z: l.z, r: 11 })),
    ...level.packs.map((p) => ({ x: p.x, z: p.z, r: 6 })),
    ...(level.quests ?? []).flatMap((q) => [{ x: q.x, z: q.z, r: q.r + 6 }, ...[...(q.spots ?? []), ...(q.path ?? [])].map((s) => ({ x: s.x, z: s.z, r: 6 }))]),
    ...(level.annexes ?? []).flatMap((a) => a.doors.map((d) => ({ x: d.out.x, z: d.out.z, r: 10 }))),
    ...(level.brook ?? []).map((b) => ({ x: b.x, z: b.z, r: 7 })),
  ];
  const trails = level.trails ?? [];
  for (let tries = 0; tries < 4000 && logs.length < want; tries++) {
    let [spot, way] = [map.randomFloor(rng, 3), rng() * Math.PI * 2];
    if (trails.length && tries < 3000) {
      const trail = trails[Math.floor(rng() * trails.length)];
      const i = 2 + Math.floor(rng() * (trail.length - 4));
      spot = trail[i];
      way = Math.atan2(trail[i + 1].x - trail[i - 1].x, trail[i + 1].z - trail[i - 1].z) + (rng() - 0.5) * 0.7;
    }
    const log: Log = { x: spot.x, z: spot.z, yaw: way, long: 3.6 + rng() * 1.1, high: 0.54 + rng() * 0.08, birch: rng() < 0.4 };
    const { x, z } = log;
    if (logs.some((l) => Math.hypot(l.x - x, l.z - z) < APART) || keepOff.some((k) => Math.hypot(k.x - x, k.z - z) < k.r)) continue;
    if (!map.clear(x, z, ROOM) || raised(storey, x, z) || byEdge(storey, x, z, ROOM) || pastBank(level.river, x, z) > -ROOM) continue;
    // Nothing right beside it, or where he comes down.
    const [ux, uz] = [Math.cos(way), -Math.sin(way)];
    if (level.props.some((p) => toLine(p, x, z, ux, uz, log.long / 2) < p.r + 1.7 || toLine(p, x, z, -uz, ux, 5) < p.r + 1)) continue;
    logs.push(log);
  }
  return { ...level, logs };
}
