import { Sculpt, ball, block, drum, limb } from '../game/sculpt';
import { DOOR_SIZE } from '../player/doors';
import type { DoorFrame } from './annexDoors';

const BEAMS = [0x4a3324, 0x553b29, 0x3f2b1e];
const WOOD = [0x8a5a30, 0x7b4e29, 0x94643a, 0x835530], IRON = 0x4a4d57, BRASS = 0xc79a45, STONE = [0x8d8a86, 0x7c7976, 0x99958e], DARK = 0x0b0806;

/** The handle. */
function pull(s: Sculpt, x: number, y: number, tone: number, half: number) {
  for (const e of [-1, 1]) s.put('leaf', limb([[x, y + e * half, -0.03, 0.022], [x, y + e * half, -0.09, 0.02]], { radial: 6, steps: 1 }), tone);
  s.put('leaf', limb([[x, y - half - 0.02, -0.095, 0.02], [x, y, -0.102, 0.022], [x, y + half + 0.02, -0.095, 0.02]], { radial: 7, steps: 2 }), tone);
}

/**
 * The doors of the level's places: a tall plank door in a stone arch or a timber frame, and a small round one in a
 * grassy burrow. Bones: frame (still), leaf (swings; its origin is the hinge), latch (lifts). Whoever opens it stands
 * on the -Z side; +X is to his left, where the hinge is. `wide`: the opening it stands in (half, m), filled up round it.
 */
export function doorModel(frame: DoorFrame, wide = 0): Sculpt {
  const kind = frame === 'burrow' ? 'hatch' : 'door';
  const s = new Sculpt(), { hinge, grip, high } = DOOR_SIZE[kind], x0 = hinge;
  s.bone('frame', [0, 0, 0]).bone('leaf', [hinge, 0, 0]).bone('latch', kind === 'door' ? [hinge - grip, high + 0.2, 0] : [hinge - grip, high + 0.17, 0], 'leaf');
  const W = hinge * 2 - 0.02;
  if (kind === 'door') {
    // Six planks under an arched top, three iron straps.
    const n = 6, w = W / n, arch = (x: number) => 2.12 + 0.36 * Math.sqrt(Math.max(0, 1 - (x / (W / 2 + 0.02)) ** 2));
    for (let i = 0; i < n; i++) { const x = x0 - 0.01 - w * (i + 0.5), h = Math.min(arch(x - w * 0.4), arch(x + w * 0.4)); s.put('leaf', block([x, 0.03 + h / 2, 0.02], [w - 0.012, h - 0.03, 0.075]), WOOD[i % 4]); }
    for (const y of [0.45, 1.36, 2.02]) { s.put('leaf', block([x0 - W * 0.45, y, -0.028], [W * 0.86, 0.085, 0.03]), IRON); for (const t of [0.12, 0.36, 0.6, 0.82]) s.put('leaf', ball([x0 - W * t, y, -0.045], 0.021, [0, 0, 0], 7), 0x6b6f7c, { ink: false }); }
    for (const y of [0.45, 2.02]) s.put('leaf', drum([x0 - 0.01, y - 0.075, -0.03], [x0 - 0.01, y + 0.075, -0.03], 0.034), IRON);
    s.put('leaf', block([x0 - grip, high, -0.024], [0.11, 0.4, 0.02]), IRON); pull(s, x0 - grip, high, BRASS, 0.12);
    s.put('latch', block([x0 - grip + 0.045, high + 0.2, -0.05], [0.15, 0.035, 0.03]), BRASS);
    // What the frame leaves of the opening.
    const fill = (from: number, to: number, low: number, top: number) => {
      if (to - from < 0.05) return;
      const n = Math.max(1, Math.round((to - from) / 0.24)), w = (to - from) / n;
      for (const e of [-1, 1]) for (let i = 0; i < n; i++) s.put('frame', block([e * (from + w * (i + 0.5)), (low + top) / 2, 0.14 + 0.02 * (i % 2)], [w - 0.012, top - low, 0.1]), frame === 'timber' ? WOOD[(i + 1) % 4] : STONE[i % 3], { ink: false });
    };
    if (frame === 'timber') {
      // Two posts and a beam, and boards beside them and over the arch of the door.
      for (const e of [-1, 1]) s.put('frame', block([e * 0.69, 1.3, 0.08], [0.24, 2.6, 0.3]), BEAMS[0]).put('frame', block([e * 0.44, 2.4, 0.12], [0.3, 0.3, 0.1], [0, 0, e * 0.75]), WOOD[1], { ink: false });
      s.put('frame', block([0, 2.67, 0.07], [Math.max(1.9, wide * 2), 0.26, 0.34]), BEAMS[1]).put('frame', block([0, 0.012, 0.1], [1.2, 0.024, 0.34]), BEAMS[2]);
      fill(0.81, wide, 0, 2.56);
      if (wide > 1.5) for (const e of [-1, 1]) s.put('frame', block([e * (wide - 0.08), 1.3, 0.1], [0.2, 2.6, 0.26]), BEAMS[2]);
      return s;
    }
    fill(0.88, wide, 0, 2.8);
    // Stones up both sides and over the top.
    let c = 0; for (const e of [-1, 1]) for (let y = 0; y < 2.1; y += 0.36) { const deep = 0.42 + 0.05 * (c % 2); s.put('frame', block([e * (0.56 + 0.17 + 0.02 * (c % 3)), y + 0.175, 0.09], [0.32, 0.34, deep], [0, e * 0.03 * (c % 3), 0]), STONE[c++ % 3]); }
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.04 + 0.92 * (i / 8)); s.put('frame', block([Math.cos(a) * 0.75, 2.16 + Math.sin(a) * 0.55, 0.09], [0.34, i === 4 ? 0.36 : 0.26, i === 4 ? 0.52 : 0.44], [0, 0, a]), STONE[(i + 1) % 3]); }
    s.put('frame', block([0, 0.012, 0.1], [1.12, 0.024, 0.46]), STONE[1]);
    return s;
  }
  // A round lid of planks inside an iron-and-wood rim.
  const R = W / 2, cy = high, n = 8, w = (2 * R) / n;
  for (let i = 0; i < n; i++) { const x = -R + w * (i + 0.5), h = Math.sqrt(R * R - (Math.abs(x) + w * 0.3) ** 2); s.put('leaf', block([x, cy, 0.02], [w - 0.01, 2 * h, 0.06]), [0xa8733d, 0x9a6733, 0xb07b45][i % 3]); }
  const ring = (r: number, z: number, t: number, m = 24) => Array.from({ length: m + 1 }, (_, i) => { const a = (i / m) * Math.PI * 2; return [Math.cos(a) * r, cy + Math.sin(a) * r, z, t] as [number, number, number, number]; });
  s.put('leaf', limb(ring(R - 0.025, 0.01, 0.042), { radial: 6, steps: 1 }), 0xc08a4c);
  for (const y of [-0.24, 0.24]) s.put('leaf', block([0.09, cy + y, -0.018], [0.76, 0.065, 0.025]), IRON);
  for (const y of [-0.24, 0.24]) s.put('leaf', drum([x0 - 0.02, cy + y - 0.06, -0.03], [x0 - 0.02, cy + y + 0.06, -0.03], 0.03), IRON);
  pull(s, x0 - grip, cy, BRASS, 0.09); s.put('latch', block([x0 - grip + 0.04, high + 0.17, -0.04], [0.12, 0.03, 0.028]), BRASS);
  // The hole, the roots round it, and the earth and moss over it.
  s.put('frame', drum([0, cy, 0.09], [0, cy, 0.13], R + 0.05, R + 0.05, 24), DARK, { ink: false });
  s.put('frame', limb(ring(R + 0.085, 0.06, 0.085, 20).map(([x, y, z, r], i) => [x, y, z, r * (i % 5 === 2 ? 1.22 : 1)] as [number, number, number, number]), { radial: 7, steps: 1 }), 0x573519);
  s.put('frame', limb([[-1.35, 0.0, 0.2, 0.13], [-0.88, 0.75, 0.16, 0.12], [-0.1, 1.27, 0.1, 0.12], [0.7, 0.98, 0.12, 0.11], [1.02, 0.35, 0.12, 0.1], [1.4, -0.05, -0.05, 0.08]], { radial: 7, steps: 3 }), 0x7a5230);
  s.put('frame', ball([0, 0.1, 1.15], [1.5, 1.42, 1.0], [0, 0, 0], 16), 0x6f4d2f);
  for (const e of [-1, 1]) s.put('frame', ball([e * 1.12, 0.05, 0.72], [0.62, 0.85, 0.6], [0, 0, 0], 12), 0x5e4128);
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.25 + 0.85 * ((i * 0.37) % 1); s.put('frame', ball([Math.sin(a) * r * 1.15, 1.5 - r * r * 0.42, 1.1 + Math.cos(a) * r * 0.6], [0.34, 0.16, 0.3], [0, a, 0], 8), i % 3 ? 0x5d8a35 : 0x86a840); }
  for (const [x, z, r] of [[-1.0, 0.0, 0.17], [-1.4, 0.1, 0.24], [1.12, 0.0, 0.2]]) s.put('frame', ball([x, r * 0.45, z], [r, r * 0.75, r * 0.9], [0, x, 0], 7), STONE[1]);
  return s;
}
