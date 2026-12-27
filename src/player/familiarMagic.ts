/**
 * The magic round a familiar is its own: it holds it up, and it goes out while it's knocked out.
 */

/** Seconds its magic takes to go out, and to come back. */
const MAGIC_OUT = 0.45;
const MAGIC_BACK = 0.8;
/** How much of its magic is there after `dt`: 0 out … 1 all of it. */
export function magicLeft(now: number, out: boolean, dt: number): number {
  return out ? Math.max(0, now - dt / MAGIC_OUT) : Math.min(1, now + dt / MAGIC_BACK);
}
/** Its size at that: it swells a little past itself as it comes back. */
export function magicSize(left: number): number {
  return left <= 0 ? 0 : left >= 1 ? 1 : left * left * (3 - 2 * left) + 0.35 * left * Math.sin(left * Math.PI);
}
