import { drawIcon } from './icon';
import { ribbon } from './frame';
import { TILE, type WalkMap } from '../game/walkmap';

/** Tiles within this many metres of the hero or the familiar get revealed. */
const SIGHT = 16;
const PX = 2; // canvas pixels per tile
const REDRAW = 0.2; // seconds between redraws
/** The map shows this many tiles across around the elf (a level is much bigger). */
const VIEW = 70;
/** The big map shows everything explored, but never less than this many tiles across, and this many round its edge. */
const BIG_VIEW = 60;
const BIG_MARGIN = 5;

/** What the map knows of a tile. Once someone has been near it, it's in colour; only seen from a tower, in black and white; else it isn't there at all. */
const FLOOR = 1;
const WALL = 2;
const FAR_FLOOR = 3;
const FAR_WALL = 4;
type Known = typeof FLOOR | typeof WALL | typeof FAR_FLOOR | typeof FAR_WALL;

const floorSeen = (s: number): boolean => s === FLOOR || s === FAR_FLOOR;

/** An `rgba()` colour without its colour. */
export function grey(color: string): string {
  const [r, g, b, a = 1] = color.match(/[\d.]+/g)!.map(Number);
  const y = Math.round(r * 0.3 + g * 0.59 + b * 0.11);
  return `rgba(${y}, ${y}, ${y}, ${a})`;
}

/** Each mark on the map: its shape (in a box of 20, its middle at 10, 10), colour and name. Told apart by shape too. */
const MARKS = {
  hero: ['M10 1L17 18L10 14L3 18Z', '#ffffff', 'You'],
  familiar: ['M10 18L2 9A4.6 4.6 0 0 1 10 5A4.6 4.6 0 0 1 18 9Z', '#7dffcf', 'Familiar'],
  boss: ['M10 0L13 6L20 4L16 10L20 16L13 14L10 20L7 14L0 16L4 10L0 4L7 6Z', '#ff4d5e', 'Guardian'],
  exit: ['M3 19V9A7 7 0 0 1 17 9V19Z', '#fff1c0', 'Exit'],
  chest: ['M2 5H18V17H2Z', '#ffd34d', 'Chest'],
  landmark: ['M10 1L18 10L10 19L2 10Z', '#9fe0ff', 'Landmark'],
  quest: ['M10 1A9 9 0 1 0 10 19A9 9 0 1 0 10 1Z', '#ffae2e', 'Quest'],
  merchant: ['M10 1L20 18H0Z', '#ffc24a', 'Merchant'],
  shrine: ['M10 0L12.6 7H20L14 11.6L16.2 19L10 14.6L3.8 19L6 11.6L0 7H7.4Z', '#c58bff', 'God of magic'],
  jeweller: ['M5 3H15L19 8L10 18L1 8Z', '#ff9ecb', 'Jeweller'],
} as const;
type Mark = keyof typeof MARKS;
const PATHS = new Map<Mark, Path2D>();

/** A window onto the level map: its size on the canvas, the tile at its corner, the scale (px a tile), and the size of the marks. */
interface View {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  c0: number;
  r0: number;
  px: number;
  mark: number;
  round?: boolean;
}

export interface MinimapMarks {
  hero: { x: number; z: number; facing?: number };
  familiar?: { x: number; z: number } | null;
  /** The exit doorway, and whether it's open. */
  exit?: { x: number; z: number; open: boolean } | null;
  /** Chests (not yet opened). */
  chests?: readonly { x: number; z: number }[];
  /** The guardian, when its hall has been seen. */
  boss?: { x: number; z: number } | null;
  /** The merchant's tent, once he's there. */
  tent?: { x: number; z: number } | null;
  /** The god of magic's statue, once it has risen. */
  shrine?: { x: number; z: number } | null;
  /** The jeweller, once the party is in his outpost. */
  jeweller?: { x: number; z: number } | null;
  /** Landmarks (shown once seen). */
  landmarks?: readonly { x: number; z: number }[];
  /** Where to head (the guardian, then the exit): an arrow on the map's edge while it's off the map. */
  goal?: { x: number; z: number } | null;
  /** Quests under way; the tracked one is ringed, and has an arrow of its own while it's off the map. */
  quests?: readonly { x: number; z: number; tracked: boolean }[];
  /** The familiar's pings: a pulsing ring in their colour, with their icon. */
  pings?: readonly { x: number; z: number; color: string; icon: string }[];
}

/**
 * The level map in a corner of the screen, centred on the elf: halls and corridors appear as you
 * explore them, with the elf, the familiar, the exit door and anything worth finding marked on it.
 * What was only seen from a tower is black and white until someone goes there.
 * M (or a tap on it) lays out everything explored so far, large, over the game, which goes on.
 */
export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private map: WalkMap | null = null;
  private seen = new Uint8Array(0);
  private tint: ((c: number, r: number, wall?: boolean) => string | null) | null = null;
  private timer = 0;
  private readonly base: HTMLCanvasElement;
  private readonly big: HTMLElement;
  private readonly bigCanvas: HTMLCanvasElement;
  /** What's been explored, in tiles: [left, top, right, bottom]. */
  private bounds: [number, number, number, number] = [0, 0, 0, 0];

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', `<canvas class="minimap" hidden></canvas>
      <div class="big-map ec ec-panel" hidden>${ribbon('Map')}<canvas></canvas><div class="big-map-key">${Object.entries(MARKS).map(([k, [d, c, name]]) => `<span><svg viewBox="0 0 20 20" fill="${c}" aria-hidden="true"><path d="${d}"/>${k === 'quest' ? '<path d="M10 5V11M10 14.5V15" stroke-width="2.6" stroke-linecap="round"/>' : ''}</svg>${name}</span>`).join('')}</div></div>`);
    this.canvas = root.querySelector<HTMLCanvasElement>('canvas.minimap')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.base = document.createElement('canvas');
    this.big = root.querySelector<HTMLElement>('.big-map')!;
    this.bigCanvas = this.big.querySelector('canvas')!;
    for (const el of [this.canvas, this.big])
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.toggle();
      });
  }

  setVisible(v: boolean): void {
    this.canvas.hidden = !v;
    if (!v) this.big.hidden = true;
  }

  /** Opens or closes the big map. */
  toggle(): void {
    if (this.canvas.hidden) return;
    this.big.hidden = !this.big.hidden;
    this.timer = 0;
  }

  get open(): boolean {
    return !this.big.hidden;
  }

  /** A new level: everything unexplored again. `tint`: the colour of a floor tile, where it isn't plain. */
  setLevel(map: WalkMap, tint: ((c: number, r: number, wall?: boolean) => string | null) | null = null): void {
    if (map === this.map) return;
    this.tint = tint;
    this.map = map;
    this.seen = new Uint8Array(map.cols * map.rows);
    this.base.width = map.cols * PX;
    this.base.height = map.rows * PX;
    this.canvas.width = this.canvas.height = VIEW * PX;
    this.base.getContext('2d')!.clearRect(0, 0, this.base.width, this.base.height);
    this.bounds = [map.cols, map.rows, 0, 0];
    this.part = [0, 0, map.cols, map.rows];
    this.timer = 0;
  }

  /** Where the party has been, for a save. */
  encode(): number[] {
    return pack(this.seen.map((s) => (s > WALL ? 0 : s)));
  }

  /** What it has only seen from a tower, for a save. */
  encodeFar(): number[] {
    return pack(this.seen.map((s) => (s > WALL ? s - WALL : 0)));
  }

  decode(runs: readonly number[], far: readonly number[] = []): void {
    const m = this.map;
    if (!m) return;
    const g = this.base.getContext('2d')!;
    const distant = unpack(far, m.cols * m.rows);
    unpack(runs, m.cols * m.rows).forEach((s, i) => {
      const known = s || (distant[i] && distant[i] + WALL);
      if (known) this.paint(g, m, i % m.cols, Math.floor(i / m.cols), known as Known);
    });
  }

  /** Everything from row `from` to row `to` is known from now on (seen from a high window), in black and white where nobody has been. */
  showAll(from: number, to: number): void {
    const m = this.map;
    if (!m) return;
    const g = this.base.getContext('2d')!;
    for (let r = Math.max(0, from); r < Math.min(m.rows, to); r++)
      for (let c = 0; c < m.cols; c++) {
        if (this.seen[r * m.cols + c] || !m.isFloor(c, r)) continue;
        this.paint(g, m, c, r, FAR_FLOOR);
      }
    for (let r = Math.max(0, from); r < Math.min(m.rows, to); r++)
      for (let c = 0; c < m.cols; c++) if (!this.seen[r * m.cols + c] && !m.isFloor(c, r) && this.nextToSeenFloor(c, r)) this.paint(g, m, c, r, FAR_WALL);
  }

  /** The maps show only what lies in `box` (m): one cave or building, or the level without them. */
  setPart(box: { x0: number; x1: number; z0: number; z1: number }): void {
    const m = this.map;
    if (!m) return;
    const part = [Math.max(0, m.col(box.x0)), Math.max(0, m.row(box.z0)), Math.min(m.cols, m.col(box.x1)), Math.min(m.rows, m.row(box.z1))] as const;
    if (part.every((v, i) => v === this.part[i])) return;
    this.part = part;
    this.bounds = [m.cols, m.rows, 0, 0];
    const [c0, r0, c1, r1] = part;
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (this.seen[r * m.cols + c]) this.grow(c, r);
    this.timer = 0;
  }
  /** In tiles: left, top, and up to right and bottom. */
  private part: readonly [number, number, number, number] = [0, 0, 0, 0];

  private grow(c: number, r: number): void {
    const [c0, r0, c1, r1] = this.part;
    if (c < c0 || r < r0 || c >= c1 || r >= r1) return;
    const b = this.bounds;
    this.bounds = [Math.min(b[0], c), Math.min(b[1], r), Math.max(b[2], c), Math.max(b[3], r)];
  }

  private paint(g: CanvasRenderingContext2D, m: WalkMap, c: number, r: number, seen: Known): void {
    this.seen[r * m.cols + c] = seen;
    const color = seen === FLOOR || seen === FAR_FLOOR ? (this.tint?.(c, r) ?? 'rgba(214, 200, 168, 0.85)') : (this.tint?.(c, r, true) ?? 'rgba(70, 62, 52, 0.9)');
    g.fillStyle = seen > WALL ? grey(color) : color;
    g.clearRect(c * PX, r * PX, PX, PX); // (the colours let some light through: not over the grey)
    g.fillRect(c * PX, r * PX, PX, PX);
    this.grow(c, r);
  }

  /** `tiles` changed: they're painted afresh when next seen. */
  forget(tiles: readonly number[]): void {
    for (const i of tiles) this.seen[i] = 0;
  }

  /** Has the tile at (x, z) been seen? */
  explored(x: number, z: number): boolean {
    const m = this.map;
    if (!m) return false;
    const c = m.col(x);
    const r = m.row(z);
    return c >= 0 && r >= 0 && c < m.cols && r < m.rows && floorSeen(this.seen[r * m.cols + c]);
  }

  update(dt: number, marks: MinimapMarks): void {
    const m = this.map;
    if (!m || this.canvas.hidden) return;
    this.reveal(marks.hero.x, marks.hero.z);
    if (marks.familiar) this.reveal(marks.familiar.x, marks.familiar.z);
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = REDRAW;
    // The window of the map round the elf, who's always in the middle: the map is round, its corners don't show.
    const c0 = (marks.hero.x - m.originX) / TILE - VIEW / 2;
    const r0 = (marks.hero.z - m.originZ) / TILE - VIEW / 2;
    this.draw({ ctx: this.ctx, w: this.canvas.width, h: this.canvas.height, c0, r0, px: PX, mark: 1, round: true }, m, marks);
    if (this.open) this.drawBig(m, marks);
  }

  /** Everything explored, as large as it fits. */
  private drawBig(m: WalkMap, marks: MinimapMarks): void {
    const canvas = this.bigCanvas;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const [left, top, right, bottom] = this.bounds;
    const px = Math.min(w / Math.max(BIG_VIEW, right - left + 1 + BIG_MARGIN * 2), h / Math.max(BIG_VIEW * 0.6, bottom - top + 1 + BIG_MARGIN * 2));
    this.draw({ ctx: canvas.getContext('2d')!, w, h, c0: (left + right + 1 - w / px) / 2, r0: (top + bottom + 1 - h / px) / 2, px, mark: 1.5 * dpr }, m, marks);
  }

  private draw({ ctx, w, h: high, c0, r0, px, mark, round }: View, m: WalkMap, marks: MinimapMarks): void {
    ctx.clearRect(0, 0, w, high);
    ctx.imageSmoothingEnabled = false;
    const [left, top, right, bottom] = this.part;
    const [cols, rows] = [right - left, bottom - top];
    ctx.drawImage(this.base, left * PX, top * PX, cols * PX, rows * PX, (left - c0) * px, (top - r0) * px, cols * px, rows * px);
    const sx = (x: number) => ((x - m.originX) / TILE - c0) * px;
    const sz = (z: number) => ((z - m.originZ) / TILE - r0) * px;
    /** A mark, `r` from its middle to its edge. */
    const put = (what: Mark, x: number, z: number, r: number, fill: string = MARKS[what][1]) => {
      const k = (r * mark) / 10;
      const path = PATHS.get(what) ?? PATHS.set(what, new Path2D(MARKS[what][0])).get(what)!;
      ctx.save();
      ctx.translate(sx(x), sz(z));
      ctx.scale(k, k);
      ctx.translate(-10, -10);
      ctx.fillStyle = fill;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3 / k;
      ctx.stroke(path);
      ctx.fill(path);
      ctx.restore();
    };
    for (const c of marks.chests ?? []) if (this.explored(c.x, c.z)) put('chest', c.x, c.z, 3.8);
    for (const l of marks.landmarks ?? []) {
      if (!this.explored(l.x, l.z)) continue;
      put('landmark', l.x, l.z, 5.5);
    }
    const arrow = (goal: { x: number; z: number }, color: string) => {
      const gx = sx(goal.x);
      const gy = sz(goal.z);
      if (round ? Math.hypot(gx - w / 2, gy - high / 2) > w / 2 - 4 : gx < 0 || gy < 0 || gx > w || gy > high) {
        // Off the map: an arrow on the edge, pointing the way.
        const a = Math.atan2(gy - sz(marks.hero.z), gx - sx(marks.hero.x));
        const k = round ? w / 2 - 11 : Math.min((w / 2 - 9 * mark) / Math.max(1e-6, Math.abs(Math.cos(a))), (high / 2 - 9 * mark) / Math.max(1e-6, Math.abs(Math.sin(a))));
        ctx.save();
        ctx.translate(w / 2 + Math.cos(a) * k, high / 2 + Math.sin(a) * k);
        ctx.rotate(a);
        ctx.scale(mark, mark);
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-5, -6);
        ctx.lineTo(-5, 6);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.stroke();
        ctx.restore();
      }
    };
    if (marks.goal) arrow(marks.goal, '#ff6a5a');
    for (const t of marks.quests ?? []) {
      put('quest', t.x, t.z, 5.8);
      ctx.fillStyle = '#2a1c08';
      ctx.font = `900 ${9 * mark}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', sx(t.x), sz(t.z) + 0.5 * mark);
      if (!t.tracked) continue;
      ctx.beginPath();
      ctx.arc(sx(t.x), sz(t.z), 9 * mark, 0, Math.PI * 2);
      ctx.lineWidth = 2 * mark;
      ctx.strokeStyle = '#ffe2a0';
      ctx.stroke();
      arrow(t, '#ffae2e');
    }
    if (marks.exit && (marks.exit.open || this.explored(marks.exit.x, marks.exit.z + 2))) put('exit', marks.exit.x, marks.exit.z, 5, marks.exit.open ? undefined : '#8a7a5a');
    if (marks.tent) put('merchant', marks.tent.x, marks.tent.z, 5);
    if (marks.shrine) put('shrine', marks.shrine.x, marks.shrine.z, 5.5);
    if (marks.jeweller) put('jeweller', marks.jeweller.x, marks.jeweller.z, 5);
    if (marks.boss && this.explored(marks.boss.x, marks.boss.z)) put('boss', marks.boss.x, marks.boss.z, 6);
    if (marks.familiar) put('familiar', marks.familiar.x, marks.familiar.z, 4.4);
    for (const ping of marks.pings ?? []) {
      const pulse = (performance.now() / 600) % 1;
      ctx.beginPath();
      ctx.arc(sx(ping.x), sz(ping.z), (5 + pulse * 9) * mark, 0, Math.PI * 2);
      ctx.lineWidth = 2.5 * mark;
      ctx.strokeStyle = ping.color;
      ctx.globalAlpha = 1 - pulse;
      ctx.stroke();
      ctx.globalAlpha = 1;
      drawIcon(ctx, ping.icon, sx(ping.x), sz(ping.z), 18 * mark);
    }
    const h = marks.hero;
    if (h.facing !== undefined) {
      // A little arrow for the elf, pointing where it faces.
      const cx = sx(h.x);
      const cz = sz(h.z);
      ctx.save();
      ctx.translate(cx, cz);
      ctx.rotate(-h.facing + Math.PI);
      ctx.scale(mark * (mark > 1 ? 1.3 : 1), mark * (mark > 1 ? 1.3 : 1));
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 4);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.stroke();
      ctx.restore();
    } else put('hero', h.x, h.z, 5);
  }

  /** Marks the floor within sight of (x, z) as explored, and paints it on the base layer. */
  private reveal(x: number, z: number): void {
    const m = this.map!;
    const n = Math.ceil(SIGHT / TILE);
    const c0 = m.col(x);
    const r0 = m.row(z);
    const g = this.base.getContext('2d')!;
    for (let r = r0 - n; r <= r0 + n; r++)
      for (let c = c0 - n; c <= c0 + n; c++) {
        if (c < 0 || r < 0 || c >= m.cols || r >= m.rows) continue;
        const i = r * m.cols + c;
        if (this.seen[i] === FLOOR || this.seen[i] === WALL) continue;
        const p = m.centre(c, r);
        if (Math.hypot(p.x - x, p.z - z) > SIGHT) continue;
        // Floor is seen if a straight line reaches it; walls next to seen floor show as walls.
        if (m.isFloor(c, r)) {
          if (!m.lineOfSight({ x, z }, p)) continue;
          this.paint(g, m, c, r, FLOOR);
        } else {
          if (!this.nextToSeenFloor(c, r, true)) continue;
          this.paint(g, m, c, r, WALL);
        }
      }
  }

  /** `near`: seen from close by, not from a tower. */
  private nextToSeenFloor(c: number, r: number, near = false): boolean {
    const m = this.map!;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc;
        const nr = r + dr;
        const s = m.isFloor(nc, nr) ? this.seen[nr * m.cols + nc] : 0;
        if (near ? s === FLOOR : floorSeen(s)) return true;
      }
    return false;
  }
}
import { pack, unpack } from '../game/saves';
