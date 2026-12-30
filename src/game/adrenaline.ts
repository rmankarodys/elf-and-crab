/** Adrenaline: a blow or a shot rolled away from at the last moment makes the next shot a strong one, and it gives stamina back. */
export const RUSH = {
  /** A blow landing this soon after a roll began, where it began, was a close one (s). */
  window: 0.45,
  /** A bolt going by this near counts too (m, from the hero's edge). */
  graze: 0.8,
  /** How long there is to use it (s). */
  seconds: 3,
  /** (Enough to land as a heavy blow: HEAVY_HIT in reactions.ts.) */
  power: 1.75,
  stamina: 1,
};

export class Adrenaline {
  private from = { x: 0, z: 0 };
  private since = Infinity;
  /** How much longer the next shot is a strong one (s; 0: it isn't). */
  left = 0;
  /** How many strong blows a close dodge gives (the Dragon-Tooth Necklace: two), and how many are left. */
  blows = 1;
  private more = 0;

  /** A roll or a dash begins here. */
  dodge(x: number, z: number): void {
    this.from = { x, z };
    this.since = 0;
  }

  tick(dt: number): void {
    this.since += dt;
    this.left = Math.max(0, this.left - dt);
  }

  /** A blow missed the hero: was that close? (Once a roll.) */
  missed(x: number, z: number, r: number): boolean {
    if (this.since > RUSH.window || Math.hypot(x - this.from.x, z - this.from.z) > r) return false;
    return this.start();
  }

  /** A bolt goes by, `d` from the hero. */
  passed(d: number, r: number): boolean {
    return this.since <= RUSH.window && d <= r + RUSH.graze && this.start();
  }

  private start(): boolean {
    this.since = Infinity;
    this.left = RUSH.seconds;
    this.more = this.blows;
    return true;
  }

  /** The next shot takes it: whether there was any. */
  use(): boolean {
    const had = this.left > 0;
    if (had && --this.more <= 0) this.left = 0;
    return had;
  }

  reset(): void {
    this.left = 0;
    this.since = Infinity;
  }
}
