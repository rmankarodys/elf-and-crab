import { landAt } from '../world/hills';

/**
 * How a shot flies over hills and valleys. Everyone fights on a flat map and the land is only drawn
 * under them (world/hills.ts), but a shot must not ride up and down with it: it leaves the bow at its
 * height above the land there and goes straight for its mark, up or down, whatever the ground does
 * underneath. If a rise lies between, it is shot over it in a shallow arc.
 */
export interface Flight {
  /** Where it was let fly, and which way. */
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  /** Its height there (above the level's own zero), how it climbs (m per m), and how far its arc rises over `len` m. */
  y: number;
  climb: number;
  arc: number;
  len: number;
}

export interface Mark {
  x: number;
  z: number;
  radius: number;
}

/** No shot climbs or falls more steeply than this without a mark. */
const STEEP = 0.4;
/** An arc clears the ground by this much (m), and rises at most this share of the way. */
const CLEAR = 0.45;
const MAX_ARC = 0.22;

/**
 * Lets fly from (x, z), `height` above the land. The mark is the first of `marks` on the way (give or
 * take `near` m beside it) within `range`; with none, the shot heads for that height above the land `ahead` m on.
 */
export function letFly(x: number, z: number, dirX: number, dirZ: number, height: number, marks: Iterable<Mark>, { range = 60, near = 1, ahead = 24 } = {}): Flight {
  const y = landAt(x, z) + height;
  let len = Infinity;
  let to = 0;
  for (const m of marks) {
    const [dx, dz] = [m.x - x, m.z - z];
    const along = dx * dirX + dz * dirZ;
    if (along <= 0 || along > range || along >= len || Math.abs(dx * dirZ - dz * dirX) > m.radius + near) continue;
    len = along;
    to = landAt(m.x, m.z) + height;
  }
  if (len === Infinity) {
    const climb = (landAt(x + dirX * ahead, z + dirZ * ahead) + height - y) / ahead;
    return { x, z, dirX, dirZ, y, climb: Math.max(-STEEP, Math.min(STEEP, climb)), arc: 0, len: ahead };
  }
  len = Math.max(len, 1);
  const climb = (to - y) / len;
  let arc = 0;
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const short = landAt(x + dirX * len * t, z + dirZ * len * t) + CLEAR - (y + climb * len * t);
    if (short > 0) arc = Math.max(arc, short / (4 * t * (1 - t)));
  }
  return { x, z, dirX, dirZ, y, climb, arc: Math.min(arc, len * MAX_ARC), len };
}

const far = (f: Flight, x: number, z: number) => (x - f.x) * f.dirX + (z - f.z) * f.dirZ;

/** How high above the land under it the shot is over (x, z): below 0, it has hit the ground. */
export function above(f: Flight, x: number, z: number): number {
  const d = far(f, x, z);
  const t = d / f.len;
  return f.y + f.climb * d + 4 * f.arc * t * (1 - t) - landAt(x, z);
}

/** Its nose up (or down) over (x, z), in radians. */
export function pitch(f: Flight, x: number, z: number): number {
  return Math.atan(f.climb + (4 * f.arc * (1 - (2 * far(f, x, z)) / f.len)) / f.len);
}

/** A shot this high above the land where someone stands hits them (not: over their head, or into the ground before their feet). */
export function atBody(height: number, radius: number): boolean {
  return height > -1.2 && height < 2.8 + radius;
}
