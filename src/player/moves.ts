import * as THREE from 'three';

/**
 * The skills' animations, made here from key poses rather than delivered with the models: every
 * hero has the same joints, all unturned in the rest pose (arms hanging, facing +Z, right hand on
 * −X), so one set of poses fits them all.
 *
 * A pose gives joints a turn in degrees [x, y, z], applied y first: x swings a hanging arm forward
 * when negative (and bends the body forward when positive), y turns left when positive, z spreads
 * (negative for the right arm, positive for the left). A joint keeps its last turn until a later
 * key changes it.
 */
type Turn = readonly [number, number?, number?];
interface Key {
  at: number;
  /** How far the hips sink (negative) or rise, in model units (a hero is about 1.8 tall). */
  hips?: number;
  pose: Record<string, Turn>;
}

interface MoveDef {
  /** Length, seconds. */
  time: number;
  /** all: the whole body, moving or not; stand: the legs too, but only standing still; upper: never the legs. */
  body: 'all' | 'stand' | 'upper';
  /** From this moment on, walking or attacking cuts it short. */
  free: number;
  /** The shield is held up, square to the front. */
  shield?: boolean;
  keys: Key[];
}

export const MOVES = ['Roll', 'Nock', 'Volley', 'Sweep', 'Spin', 'Bash', 'Block', 'Charge', 'Slam', 'Leap', 'Roar', 'Quake', 'Build', 'Vent', 'Gather', 'Cast', 'Falter', 'Hurdle', 'Drop', 'Plunge'] as const; // index = wire code: append only
export type Move = (typeof MOVES)[number];

const LUNGE = { hipL: [-42], kneeL: [48], ankleL: [-6], hipR: [24], kneeR: [22], ankleR: [-40] } satisfies Record<string, Turn>;
const WIDE = { hipL: [-14, 0, 14], kneeL: [26], ankleL: [-12], hipR: [-14, 0, -14], kneeR: [26], ankleR: [-12] } satisfies Record<string, Turn>;
const TUCK = { hipL: [-112], kneeL: [125], ankleL: [-10], hipR: [-104], kneeR: [118], ankleR: [-10] } satisfies Record<string, Turn>;
const STAND = { hipL: [0], kneeL: [0], ankleL: [0], hipR: [0], kneeR: [0], ankleR: [0] } satisfies Record<string, Turn>;
/** The shield arm up in front, and the sword held back out of the way. */
const SHIELD_UP = { shL: [-62, -8, -12], elL: [-62, 0, -28] } satisfies Record<string, Turn>;
const SWORD_BACK = { shR: [28, 0, -24], elR: [-52], wrR: [70] } satisfies Record<string, Turn>;

export const MOVE_DEFS: Record<Move, MoveDef> = {
  // Dash: a dive, over the shoulder, and up on the feet.
  Roll: {
    time: 0.46, body: 'all', free: 0.32,
    keys: [
      { at: 0, hips: -0.12, pose: { pelvis: [20], spine: [22], chest: [10], head: [10], shL: [-70, 0, 14], elL: [-30], shR: [-60, 0, -14], elR: [-40], wrR: [70], hipL: [-50], kneeL: [70], hipR: [16], kneeR: [30], cape: [10] } },
      { at: 0.09, hips: -0.42, pose: { pelvis: [95], spine: [42], chest: [28], head: [34], shL: [-80, 0, 8], elL: [-95], shR: [-74, 0, -8], elR: [-95], wrR: [80], ...TUCK } },
      { at: 0.17, hips: -0.56, pose: { pelvis: [185] } },
      { at: 0.25, hips: -0.6, pose: { pelvis: [275], spine: [36] } },
      { at: 0.33, hips: -0.34, pose: { pelvis: [352], spine: [26], chest: [12], head: [-14], shL: [-30, 0, 18], elL: [-50], shR: [-24, 0, -18], elR: [-50], wrR: [75], hipL: [-86], kneeL: [92], hipR: [-22], kneeR: [84], ankleR: [-46] } },
      { at: 0.46, hips: -0.06, pose: { pelvis: [360], spine: [8], chest: [2], head: [0], hipL: [-14], kneeL: [20], hipR: [6], kneeR: [14], ankleR: [-12] } },
    ],
  },
  // Double Shot: a hand to the quiver, and the arrows brought to the string.
  Nock: {
    time: 0.5, body: 'upper', free: 0.2,
    keys: [
      { at: 0, pose: { spine: [0], chest: [0, 0], head: [0], shL: [-90, 0, 20], elL: [-90], shR: [-40, 0, -10], elR: [-30], wrR: [68] } },
      { at: 0.16, pose: { spine: [-6], chest: [-4, 16], head: [0, -14], shL: [-168, 0, 6], elL: [-118], shR: [-58, 0, -12] } },
      { at: 0.34, pose: { spine: [2], chest: [0, -12], head: [0, 8], shL: [-72, -28, 0], elL: [-72], shR: [-74, 8, -4], elR: [-10], wrR: [84] } },
      { at: 0.5, pose: { chest: [0, 0] } },
    ],
  },
  // Bågskytt: feet planted wide under the volley (the arms shoot on their own).
  Volley: {
    time: 0.85, body: 'stand', free: 0.65,
    keys: [
      { at: 0, hips: 0, pose: STAND },
      { at: 0.1, hips: -0.1, pose: { hipL: [-30, 0, 8], kneeL: [36], ankleL: [-6], hipR: [20, 0, -10], kneeR: [10], ankleR: [-28] } },
      { at: 0.7, hips: -0.1, pose: {} },
      { at: 0.85, hips: 0, pose: STAND },
    ],
  },
  // Sword Sweep: wound up to the right, then flat across everything in front.
  Sweep: {
    time: 0.62, body: 'stand', free: 0.36,
    keys: [
      { at: 0, hips: -0.04, pose: { pelvis: [0, -24], spine: [4, -26], chest: [0, -18], head: [0, 40], shR: [-72, -62], elR: [-24], wrR: [172], shL: [-30, 0, 24], elL: [-70], ...STAND } },
      { at: 0.09, hips: -0.08, pose: { pelvis: [0, -32], spine: [6, -34], chest: [0, -24], head: [0, 54], shR: [-78, -74], elR: [-30], hipL: [-20], kneeL: [26], hipR: [12], kneeR: [20] } },
      { at: 0.17, hips: -0.16, pose: { pelvis: [0, 8], spine: [14, 10], chest: [4, 10], head: [0, -10], shR: [-84, 0], elR: [-4], wrR: [178], ...LUNGE } },
      { at: 0.25, hips: -0.18, pose: { pelvis: [0, 34], spine: [16, 36], chest: [4, 26], head: [0, -52], shR: [-80, 48], elR: [-8], wrR: [172], shL: [24, 0, 40], elL: [-60] } },
      { at: 0.42, hips: -0.14, pose: { pelvis: [0, 36], spine: [12, 34], shR: [-62, 54], elR: [-24] } },
      { at: 0.62, hips: 0, pose: { pelvis: [0, 0], spine: [2, 0], chest: [0, 0], head: [0, 0], shR: [-20, 0, -8], elR: [-30], wrR: [85], shL: [-6, 0, 10], elL: [-30], ...STAND } },
    ],
  },
  // Its last level: all the way round.
  Spin: {
    time: 0.72, body: 'all', free: 0.44,
    keys: [
      { at: 0, hips: -0.06, pose: { pelvis: [0, -20], spine: [4, -26], chest: [0, -14], head: [0, 30], shR: [-74, -60, 0], elR: [-20], wrR: [174], shL: [-20, 0, 40], elL: [-50], hipL: [-18], kneeL: [26], hipR: [10], kneeR: [22] } },
      { at: 0.1, hips: -0.16, pose: { pelvis: [0, -40], hipL: [-24, 0, 12], kneeL: [40], hipR: [-6, 0, -12], kneeR: [34], ankleR: [-20] } },
      { at: 0.17, hips: -0.18, pose: { pelvis: [0, 60], spine: [8, 14], chest: [2, 12], head: [0, 10], shR: [-84, -20], elR: [-4], wrR: [178], shL: [10, 0, 64], elL: [-24] } },
      { at: 0.24, pose: { pelvis: [0, 160] } },
      { at: 0.31, pose: { pelvis: [0, 260] } },
      { at: 0.38, hips: -0.18, pose: { pelvis: [0, 352], spine: [10, 24], chest: [2, 18], head: [0, -20], shR: [-80, 30] } },
      { at: 0.5, hips: -0.14, pose: { pelvis: [0, 376], shR: [-66, 44], elR: [-20] } },
      { at: 0.72, hips: 0, pose: { pelvis: [0, 360], spine: [2, 0], chest: [0, 0], head: [0, 0], shR: [-20, 0, -8], elR: [-30], wrR: [85], shL: [-6, 0, 10], elL: [-30], ...STAND } },
    ],
  },
  // Shield Bash: the shoulder drawn back, then the shield driven out with the weight behind it.
  Bash: {
    time: 0.52, body: 'stand', free: 0.3, shield: true,
    keys: [
      { at: 0, hips: -0.04, pose: { pelvis: [0, 14], spine: [2, 18], chest: [0, 14], head: [0, -36], shL: [-30, 0, -6], elL: [-105, 0, -20], ...SWORD_BACK, ...STAND } },
      { at: 0.07, hips: -0.08, pose: { spine: [0, 26], chest: [0, 18], head: [0, -44], shL: [-14, 0, -6], elL: [-118, 0, -20], hipL: [-24], kneeL: [38] } },
      { at: 0.14, hips: -0.18, pose: { pelvis: [4, -22], spine: [16, -24], chest: [6, -20], head: [-10, 52], shL: [-88, 6, -8], elL: [-14], ...LUNGE } },
      { at: 0.26, hips: -0.18, pose: { spine: [18, -26], shL: [-90, 6, -8], elL: [-8] } },
      { at: 0.52, hips: 0, pose: { pelvis: [0, 0], spine: [2, 0], chest: [0, 0], head: [0, 0], shL: [-20, 0, 4], elL: [-60, 0, -10], shR: [-14, 0, -8], elR: [-30], wrR: [85], ...STAND } },
    ],
  },
  // Shield Block: up it comes, and the blow is taken on it.
  Block: {
    time: 0.42, body: 'upper', free: 0.12, shield: true,
    keys: [
      { at: 0, pose: { spine: [6, -10], chest: [4, -8], head: [6, 14], ...SHIELD_UP, ...SWORD_BACK } },
      { at: 0.07, pose: { spine: [-8, -16], chest: [-4, -10], head: [10, 20], shL: [-46, -8, -12], elL: [-88, 0, -28] } },
      { at: 0.22, pose: { spine: [6, -8], chest: [2, -6], head: [4, 12], ...SHIELD_UP } },
      { at: 0.42, pose: { spine: [2, 0], chest: [0, 0], head: [0, 0], shL: [-24, 0, 2], elL: [-60, 0, -12], shR: [-14, 0, -8], elR: [-30], wrR: [85] } },
    ],
  },
  // Shield Charge: head down behind the shield (the legs run)…
  Charge: {
    time: 0.8, body: 'upper', free: 0.8, shield: true,
    keys: [
      { at: 0, pose: { spine: [24, -12], chest: [12, -14], head: [-24, 24], shL: [-70, 0, -14], elL: [-58, 0, -24], ...SWORD_BACK, cape: [40] } },
      { at: 0.12, pose: { spine: [32, -18], chest: [16, -18], head: [-34, 32], cape: [62] } },
      { at: 0.4, pose: { spine: [28, -14], cape: [54] } },
      { at: 0.8, pose: { spine: [32, -18], cape: [62] } },
    ],
  },
  // …and the stop: planted, everything thrown off the shield.
  Slam: {
    time: 0.6, body: 'all', free: 0.26, shield: true,
    keys: [
      { at: 0, hips: -0.16, pose: { pelvis: [4, -10], spine: [26, -14], chest: [12, -14], head: [-22, 26], shL: [-70, 0, -14], elL: [-58, 0, -24], ...SWORD_BACK, ...LUNGE, cape: [40] } },
      { at: 0.1, hips: -0.24, pose: { pelvis: [8, -26], spine: [20, -26], chest: [8, -20], head: [-16, 50], shL: [-100, 6, -4], elL: [-6], hipL: [-62], kneeL: [70], hipR: [32], kneeR: [16], ankleR: [-42], cape: [-14] } },
      { at: 0.28, hips: -0.22, pose: { cape: [16] } },
      { at: 0.6, hips: 0, pose: { pelvis: [0, 0], spine: [2, 0], chest: [0, 0], head: [0, 0], shL: [-20, 0, 4], elL: [-60, 0, -10], shR: [-14, 0, -8], elR: [-30], wrR: [85], ...STAND, cape: [4] } },
    ],
  },
  // Leaping Chop: up with the axe behind the head, down with everything.
  Leap: {
    time: 0.86, body: 'all', free: 0.6,
    keys: [
      { at: 0, hips: -0.22, pose: { spine: [22], chest: [8], head: [-18], shR: [-60, 10, -10], elR: [-50], wrR: [110], shL: [-60, -10, 10], elL: [-50], hipL: [-62], kneeL: [84], ankleL: [-22], hipR: [-30], kneeR: [70], ankleR: [-38], cape: [10] } },
      { at: 0.13, hips: 0, pose: { spine: [-16], chest: [-14], head: [16], shR: [-166, 16, 0], elR: [-52], wrR: [166], shL: [-166, -26, 0], elL: [-48], hipL: [-72], kneeL: [92], ankleL: [10], hipR: [16], kneeR: [82], ankleR: [24], cape: [-10] } },
      { at: 0.29, hips: 0.02, pose: { spine: [-20], chest: [-18], head: [22], shR: [-174, 16, 0], elR: [-66], wrR: [170], elL: [-60], hipL: [-86], hipR: [4], cape: [50] } },
      { at: 0.42, hips: -0.34, pose: { spine: [36], chest: [20], head: [-26], shR: [-62, 14, 0], elR: [-10], wrR: [134], shL: [-66, -30, 0], elL: [-14], hipL: [-78], kneeL: [86], ankleL: [-8], hipR: [18], kneeR: [52], ankleR: [-56], cape: [42] } },
      { at: 0.58, hips: -0.36, pose: { spine: [40], cape: [14] } },
      { at: 0.86, hips: 0, pose: { spine: [4], chest: [2], head: [0], shR: [-24, 0, -8], elR: [-30], wrR: [85], shL: [-10, 0, 10], elL: [-30], ...STAND, cape: [4] } },
    ],
  },
  // Ground Slam: the axe heaved up over the head, and down into the ground ahead.
  Quake: {
    time: 0.86, body: 'all', free: 0.55,
    keys: [
      { at: 0, hips: -0.08, pose: { spine: [10], chest: [6], head: [-6], shR: [-50, 0, -16], elR: [-50], wrR: [110], shL: [-20, 0, 26], elL: [-60], ...STAND } },
      { at: 0.14, hips: 0.04, pose: { spine: [-16], chest: [-14], head: [14], shR: [-168, 10, 0], elR: [-40], wrR: [150], shL: [-40, 0, 46], elL: [-50], hipL: [-22], kneeL: [26], hipR: [14], kneeR: [16], cape: [-6] } },
      { at: 0.2, pose: { shR: [-176, 10, 0], elR: [-52], wrR: [156] } },
      { at: 0.28, hips: -0.3, pose: { spine: [34], chest: [20], head: [-34], shR: [-56, 8, 0], elR: [-6], wrR: [118], shL: [24, 0, 48], elL: [-40], hipL: [-66], kneeL: [80], ankleL: [-12], hipR: [20], kneeR: [50], ankleR: [-50], cape: [40] } },
      { at: 0.52, hips: -0.3, pose: { spine: [36], cape: [14] } },
      { at: 0.86, hips: 0, pose: { spine: [2], chest: [0], head: [0], shR: [-14, 0, -8], elR: [-30], wrR: [60], shL: [-6, 0, 10], elL: [-30], ...STAND, cape: [4] } },
    ],
  },
  // Turret: down on one knee, and two knocks of the wrench.
  Build: {
    time: 0.7, body: 'stand', free: 0.4,
    keys: [
      { at: 0, hips: -0.1, pose: { spine: [14], chest: [8], head: [6], shR: [-70, 0, -14], elR: [-70], wrR: [90], shL: [-40, 0, 12], elL: [-40], ...STAND } },
      { at: 0.12, hips: -0.36, pose: { spine: [26], chest: [16], head: [2], shR: [-130, 0, -10], elR: [-70], wrR: [90], shL: [-54, 0, 8], elL: [-26], hipL: [-80], kneeL: [88], ankleL: [-10], hipR: [10], kneeR: [84], ankleR: [-50] } },
      { at: 0.22, pose: { spine: [34], shR: [-52], elR: [-16], wrR: [100] } },
      { at: 0.32, pose: { spine: [26], shR: [-120], elR: [-70], wrR: [90] } },
      { at: 0.42, hips: -0.36, pose: { spine: [36], shR: [-52], elR: [-16], wrR: [100] } },
      { at: 0.7, hips: 0, pose: { spine: [2], chest: [0], head: [0], shR: [-14, 0, -8], elR: [-30], wrR: [85], shL: [-6, 0, 10], elL: [-30], ...STAND } },
    ],
  },
  // Steam Blast: the lamp thrust out ahead, leaning into the push of it.
  Vent: {
    time: 0.75, body: 'stand', free: 0.45,
    keys: [
      { at: 0, hips: -0.04, pose: { spine: [4, 16], chest: [0, 12], head: [0, -24], shL: [-30, 0, 6], elL: [-95], wrL: [60], shR: [20, 0, -26], elR: [-50], wrR: [70], ...STAND } },
      { at: 0.1, hips: -0.16, pose: { spine: [16, -14], chest: [8, -14], head: [-14, 26], shL: [-88, 6, -6], elL: [-6], wrL: [92], ...LUNGE } },
      { at: 0.22, pose: { spine: [8, -14], shL: [-84, 6, -6], elL: [-18], wrL: [100] } },
      { at: 0.32, pose: { spine: [14, -14], shL: [-88, 6, -6], elL: [-8], wrL: [94] } },
      { at: 0.46, hips: -0.16, pose: { spine: [10, -12] } },
      { at: 0.75, hips: 0, pose: { spine: [2, 0], chest: [0, 0], head: [0, 0], shL: [-6, 0, 10], elL: [-40], wrL: [46], shR: [-14, 0, -8], elR: [-30], wrR: [85], ...STAND } },
    ],
  },
  // Charging a big spell: both hands rise, and hold it overhead, trembling.
  Gather: {
    time: 2.3, body: 'upper', free: 2.3,
    keys: [
      { at: 0, pose: { spine: [4], chest: [2, 0], head: [0, 0], shL: [-30, 0, 16], elL: [-50], shR: [-30, 0, -16], elR: [-50], wrR: [60] } },
      { at: 0.3, pose: { spine: [-6], chest: [-6], head: [-10], shL: [-138, 0, 22], elL: [-34], shR: [-138, 0, -22], elR: [-34], wrR: [30] } },
      { at: 0.75, pose: { shL: [-146, 0, 26], elL: [-28], shR: [-146, 0, -26], elR: [-28] } },
      { at: 1.2, pose: { shL: [-140, 0, 20], elL: [-34], shR: [-140, 0, -20], elR: [-34] } },
      { at: 1.65, pose: { shL: [-148, 0, 26], elL: [-26], shR: [-148, 0, -26], elR: [-26] } },
      { at: 2.3, pose: { shL: [-142, 0, 22], elL: [-32], shR: [-142, 0, -22], elR: [-32] } },
    ],
  },
  // … and it's let go: both hands thrown forward.
  Cast: {
    time: 0.5, body: 'upper', free: 0.3,
    keys: [
      { at: 0, pose: { spine: [-10], chest: [-8, 0], head: [-6, 0], shL: [-150, 0, 20], elL: [-40], shR: [-150, 0, -20], elR: [-40], wrR: [30] } },
      { at: 0.12, pose: { spine: [16], chest: [10], head: [-12], shL: [-84, 0, 6], elL: [-6], shR: [-84, 0, -6], elR: [-6], wrR: [70] } },
      { at: 0.28, pose: { spine: [14], shL: [-80, 0, 8], elL: [-10], shR: [-80, 0, -8], elR: [-10] } },
      { at: 0.5, pose: { spine: [2], chest: [0], head: [0], shL: [-14, 0, 8], elL: [-34], shR: [-14, 0, -8], elR: [-30], wrR: [80] } },
    ],
  },
  // … or it's knocked out of them: thrown back, arms falling.
  Falter: {
    time: 0.45, body: 'upper', free: 0.25,
    keys: [
      { at: 0, pose: { spine: [-8], chest: [-6, 0], head: [-8, 0], shL: [-120, 0, 30], elL: [-40], shR: [-120, 0, -30], elR: [-40], wrR: [40] } },
      { at: 0.12, pose: { spine: [-20], chest: [-12, 14], head: [-18, -10], shL: [-46, 0, 62], elL: [-30], shR: [-46, 0, -62], elR: [-30] } },
      { at: 0.45, pose: { spine: [2], chest: [0, 0], head: [0, 0], shL: [-8, 0, 10], elL: [-24], shR: [-8, 0, -10], elR: [-26], wrR: [80] } },
    ],
  },
  // Over a log on the run: off one foot, the other leg thrown out ahead, the back one folded and pulled through.
  Hurdle: {
    time: 0.72, body: 'all', free: 0.56,
    keys: [
      { at: 0, hips: -0.1, pose: { pelvis: [8], spine: [12, 8], chest: [6, 8], head: [-12, -12], shL: [-46, 0, 14], elL: [-70], shR: [34, 0, -22], elR: [-46], wrR: [70], hipL: [-44], kneeL: [72], ankleL: [4], hipR: [8], kneeR: [34], ankleR: [-34], cape: [14] } },
      { at: 0.09, hips: 0.02, pose: { pelvis: [2], spine: [4, 14], chest: [0, 10], head: [-6, -20], shL: [40, 0, 26], elL: [-50], shR: [-88, 0, -14], elR: [-44], wrR: [80], hipL: [-92], kneeL: [84], ankleL: [-6], hipR: [30], kneeR: [6], ankleR: [40], cape: [8] } },
      { at: 0.26, hips: 0.03, pose: { pelvis: [14], spine: [20, 12], chest: [10, 8], head: [-26, -16], shL: [24, 0, 58], elL: [-34], shR: [-98, 0, -26], elR: [-22], hipL: [-104], kneeL: [16], ankleL: [-14], hipR: [6, 0, -52], kneeR: [108], ankleR: [20], cape: [38] } },
      { at: 0.4, hips: 0, pose: { pelvis: [10], spine: [12, -2], chest: [6, -2], head: [-16, 4], shL: [-26, 0, 50], elL: [-50], shR: [-30, 0, -40], elR: [-40], hipL: [-58], kneeL: [8], ankleL: [14], hipR: [-62, 0, -30], kneeR: [112], ankleR: [6], cape: [56] } },
      { at: 0.5, hips: -0.13, pose: { pelvis: [8], spine: [14, -8], chest: [8, -6], head: [-14, 12], shL: [-50, 0, 26], elL: [-70], shR: [26, 0, -30], elR: [-50], hipL: [-28], kneeL: [40], ankleL: [-18], hipR: [-74], kneeR: [88], ankleR: [-4], cape: [40] } },
      { at: 0.72, hips: -0.03, pose: { pelvis: [2], spine: [6, 0], chest: [2, 0], head: [-6, 0], shL: [-6, 0, 12], elL: [-36], shR: [-10, 0, -12], elR: [-34], wrR: [76], hipL: [22], kneeL: [16], ankleL: [-20], hipR: [-26], kneeR: [24], ankleR: [-2], cape: [12] } },
    ],
  },
  // Off a ledge: out into the air with the arms flung up, down on both feet, and deep into the knees.
  Drop: {
    time: 0.95, body: 'all', free: 0.64,
    keys: [
      { at: 0, hips: -0.12, pose: { pelvis: [8], spine: [18], chest: [8], head: [-10], shL: [30, 0, 22], elL: [-40], shR: [26, 0, -22], elR: [-40], wrR: [72], hipL: [-60], kneeL: [80], ankleL: [-16], hipR: [6], kneeR: [30], ankleR: [-30], cape: [10] } },
      { at: 0.12, hips: 0.02, pose: { pelvis: [0], spine: [-8], chest: [-8], head: [4], shL: [-46, 0, 96], elL: [-30], shR: [-40, 0, -96], elR: [-30], wrR: [80], hipL: [-66], kneeL: [74], ankleL: [20], hipR: [26], kneeR: [28], ankleR: [40], cape: [-4] } },
      { at: 0.34, hips: 0, pose: { spine: [4], chest: [0], head: [18], shL: [-26, 0, 122], elL: [-26], shR: [-20, 0, -122], elR: [-26], hipL: [-54, 0, 8], kneeL: [62], ankleL: [12], hipR: [-34, 0, -8], kneeR: [72], ankleR: [26], cape: [70] } },
      { at: 0.53, hips: 0, pose: { pelvis: [2], spine: [8], chest: [4], head: [14], shL: [-34, 0, 88], elL: [-30], shR: [-28, 0, -88], elR: [-30], hipL: [-26, 0, 8], kneeL: [24], ankleL: [2], hipR: [-20, 0, -8], kneeR: [22], ankleR: [2], cape: [84] } },
      { at: 0.64, hips: -0.42, pose: { pelvis: [14], spine: [30], chest: [14], head: [-28], shL: [-44, 0, 34], elL: [-40], shR: [-10, 0, -56], elR: [-30], hipL: [-94, 0, 12], kneeL: [112], ankleL: [-32], hipR: [-88, 0, -12], kneeR: [112], ankleR: [-38], cape: [52] } },
      { at: 0.72, hips: -0.4, pose: { cape: [20] } },
      { at: 0.95, hips: 0, pose: { pelvis: [0], spine: [4], chest: [2], head: [0], shL: [-6, 0, 12], elL: [-28], shR: [-8, 0, -12], elR: [-28], wrR: [76], ...STAND, cape: [4] } },
    ],
  },
  // Off the bridge: he teeters on the edge, arms whirling, tips over, and falls kicking and grabbing at the air. (The whole body tips with the depth: controls.ts.)
  Plunge: {
    time: 1.35, body: 'all', free: 1.35,
    keys: [
      { at: 0, hips: 0, pose: { pelvis: [-8], spine: [-14], chest: [-10], head: [-6], shL: [-70, 0, 60], elL: [-20], shR: [40, 0, -60], elR: [-20], wrR: [72], hipL: [-24], kneeL: [30], ankleL: [-6], hipR: [8], kneeR: [14], ankleR: [-20], cape: [6] } },
      { at: 0.12, hips: -0.04, pose: { pelvis: [6], spine: [12], chest: [8], head: [16], shL: [-150, 0, 50], elL: [-14], shR: [-60, 0, -70], elR: [-14], hipL: [-50], kneeL: [40], hipR: [18], kneeR: [20], ankleR: [10] } },
      { at: 0.26, hips: 0, pose: { pelvis: [4], spine: [-8], chest: [-12], head: [-18], shL: [-60, 0, 100], elL: [-24], shR: [-150, 0, -50], elR: [-20], hipL: [-20, 0, 14], kneeL: [70], ankleL: [30], hipR: [-50, 0, -12], kneeR: [36], ankleR: [30], cape: [60] } },
      { at: 0.46, pose: { spine: [-14, 10], chest: [-14, 8], head: [-24, -10], shL: [-150, 0, 60], elL: [-34], shR: [-70, 0, -104], elR: [-30], hipL: [-64, 0, 12], kneeL: [40], hipR: [14, 0, -14], kneeR: [74], cape: [84] } },
      { at: 0.66, pose: { spine: [-14, -10], chest: [-14, -8], head: [-24, 10], shL: [-70, 0, 108], elL: [-24], shR: [-152, 0, -56], elR: [-36], hipL: [12, 0, 14], kneeL: [76], hipR: [-62, 0, -12], kneeR: [38], cape: [70] } },
      { at: 0.86, pose: { spine: [-14, 10], chest: [-14, 8], head: [-24, -10], shL: [-150, 0, 60], elL: [-34], shR: [-70, 0, -104], elR: [-30], hipL: [-64, 0, 12], kneeL: [40], hipR: [14, 0, -14], kneeR: [74], cape: [86] } },
      { at: 1.06, pose: { spine: [-14, -10], chest: [-14, -8], head: [-24, 10], shL: [-70, 0, 108], elL: [-24], shR: [-152, 0, -56], elR: [-36], hipL: [12, 0, 14], kneeL: [76], hipR: [-62, 0, -12], kneeR: [38], cape: [72] } },
      { at: 1.35, pose: { spine: [-14, 0], chest: [-14, 0], head: [-24, 0], shL: [-120, 0, 80], shR: [-110, 0, -80], hipL: [-30, 0, 12], kneeL: [56], hipR: [-24, 0, -12], kneeR: [56], cape: [80] } },
    ],
  },
  // Battle Roar: a breath in, arms flung wide, chest and voice out.
  Roar: {
    time: 1.05, body: 'stand', free: 0.5,
    keys: [
      { at: 0, hips: -0.04, pose: { spine: [16], chest: [10], head: [14], shR: [-40, 30, 0], elR: [-90], wrR: [100], shL: [-40, -30, 0], elL: [-95], ...STAND } },
      { at: 0.14, hips: -0.14, pose: { spine: [24], chest: [16], head: [22], ...WIDE } },
      { at: 0.28, hips: -0.1, pose: { spine: [-12], chest: [-20], head: [-24], shR: [18, -20, -74], elR: [-46], wrR: [46, 0, 66], shL: [18, 20, 74], elL: [-46] } },
      { at: 0.4, pose: { head: [-20, 7], chest: [-17, 3] } },
      { at: 0.5, pose: { head: [-25, -7], chest: [-21, -3] } },
      { at: 0.6, pose: { head: [-20, 6], chest: [-17, 2] } },
      { at: 0.72, hips: -0.1, pose: { spine: [-10], chest: [-18, 0], head: [-22, 0] } },
      { at: 1.05, hips: 0, pose: { spine: [2], chest: [0], head: [0], shR: [-14, 0, -8], elR: [-30], wrR: [85], shL: [-6, 0, 10], elL: [-30], ...STAND } },
    ],
  },
};

const RAD = Math.PI / 180;

/** Makes the clip for `move`, for a model whose hips rest at `hips`; `size`: how long its legs are, next to a human's. */
export function moveClip(move: Move, hips: THREE.Vector3Like, size = 1): THREE.AnimationClip {
  return keyClip(move, MOVE_DEFS[move], hips, size);
}

/** The Elf's own ways: what he does with nothing to do, how he falls, and how he cheers. */
const EASE = { pelvis: [0], spine: [0], chest: [0], head: [0, 6], shR: [-6, 0, -12], elR: [-22], wrR: [72], shL: [0, 0, 8], elL: [-12], ...STAND } satisfies Record<string, Turn>;
export const FIDGETS: Record<string, { time: number; keys: Key[] }> = {
  // The string tried: bow up, two fingers pull it and let it go, and he listens.
  Pluck: {
    time: 2.4,
    keys: [
      { at: 0, pose: EASE },
      { at: 0.45, pose: { chest: [4, -10], head: [16, 8], shR: [-58, 8, -4], elR: [-22], wrR: [82], shL: [-64, -30, 0], elL: [-74] } },
      { at: 0.95, pose: { chest: [2, 6], head: [14, 2, 6], shL: [-58, -4, 10], elL: [-100] } },
      { at: 1.1, pose: { shL: [-50, 6, 18], elL: [-96] } },
      { at: 1.7, pose: { head: [8, 4, 14] } },
      { at: 2.4, pose: EASE },
    ],
  },
  // A hand over the shoulder: how many arrows left?
  Count: {
    time: 2,
    keys: [
      { at: 0, pose: EASE },
      { at: 0.45, pose: { spine: [-4], chest: [-4, 14], head: [4, 42], shL: [-164, 0, 8], elL: [-112] } },
      { at: 0.8, pose: { shL: [-168, 0, 2], elL: [-122] } },
      { at: 1.1, pose: { shL: [-162, 0, 10], elL: [-114] } },
      { at: 1.4, pose: { shL: [-168, 0, 4], elL: [-120] } },
      { at: 2, pose: EASE },
    ],
  },
  // Down on one knee to read the ground.
  Track: {
    time: 3.4,
    keys: [
      { at: 0, hips: 0, pose: EASE },
      { at: 0.6, hips: -0.4, pose: { spine: [26], chest: [16], head: [14], shR: [-24, 0, -26], elR: [-50], wrR: [96], shL: [-46, 0, 6], elL: [-14], hipL: [-86], kneeL: [94], ankleL: [-8], hipR: [6], kneeR: [88], ankleR: [-40] } },
      { at: 1.2, hips: -0.42, pose: { shL: [-40, 0, -10], head: [18, -10] } },
      { at: 1.7, pose: { shL: [-50, 0, 12], head: [12, 14] } },
      { at: 2.2, hips: -0.4, pose: { spine: [12], chest: [4], head: [-14, 24], shL: [-40, 0, 6], elL: [-60] } },
      { at: 2.7, pose: { head: [-12, -20] } },
      { at: 3.4, hips: 0, pose: EASE },
    ],
  },
};

/** Struck, he staggers, goes down on his knees, and falls forward. */
export const ELF_FALL: { time: number; keys: Key[] } = {
  time: 1.5,
  keys: [
    { at: 0, hips: 0, pose: { ...EASE, wrR: [72] } },
    { at: 0.12, hips: -0.05, pose: { pelvis: [-6], spine: [-16], chest: [-16, 10], head: [-26, 10], shR: [-30, 0, -58], elR: [-30], shL: [-40, 0, 64], elL: [-40], hipL: [-20], kneeL: [24], hipR: [14], kneeR: [16], ankleR: [-16], cape: [16] } },
    { at: 0.4, hips: -0.2, pose: { pelvis: [2], spine: [14], chest: [12], head: [18, -6], shR: [-6, 0, -24], elR: [-16], shL: [-24, -20, 10], elL: [-80], hipL: [-40], kneeL: [72], ankleL: [-28], hipR: [-6], kneeR: [66], ankleR: [-34], cape: [2] } },
    { at: 0.6, hips: -0.46, pose: { pelvis: [4], spine: [18], chest: [16], head: [30], shR: [-4, 0, -14], hipL: [-4], kneeL: [92], ankleL: [30], hipR: [-2], kneeR: [92], ankleR: [30] } },
    { at: 0.95, hips: -0.48, pose: { pelvis: [6], spine: [10], chest: [6, 8], head: [8, 14, 6], shL: [-6, 0, 10], elL: [-30] } },
    { at: 1.25, hips: -0.74, pose: { pelvis: [66], spine: [8], chest: [4], head: [-4, 40], shR: [-96, 0, -40], elR: [-30], shL: [-40, 0, 40], elL: [-60], hipL: [-2], kneeL: [44], hipR: [4], kneeR: [30], ankleL: [40], ankleR: [40], cape: [-6] } },
    { at: 1.38, hips: -0.8, pose: { pelvis: [88], spine: [2], chest: [-2], head: [0, 62], shR: [-140, 0, -46], elR: [-24], wrR: [20], shL: [-30, 0, 54], elL: [-84], hipL: [0, 0, 8], kneeL: [16], hipR: [0, 0, -8], kneeR: [6] } },
    { at: 1.5, hips: -0.8, pose: { pelvis: [87] } },
  ],
};

/** Won: a leap with the bow flung up, and then he waves it over his head (over and over). */
export const ELF_CHEER: { time: number; keys: Key[] } = {
  time: 2.6,
  keys: [
    { at: 0, hips: 0, pose: { ...EASE, shR: [-150, 0, -16], elR: [-24], wrR: [90], shL: [0, 0, 34], elL: [-100, 0, 0] } },
    { at: 0.22, hips: -0.2, pose: { spine: [16], chest: [8], head: [-6], shR: [-70, 0, -14], elR: [-60], shL: [-30, 0, 20], elL: [-90], hipL: [-44], kneeL: [74], ankleL: [-30], hipR: [-44], kneeR: [74], ankleR: [-30] } },
    { at: 0.42, hips: 0.3, pose: { spine: [-10], chest: [-12], head: [-16], shR: [-176, 0, -8], elR: [-6], shL: [-166, 0, 24], elL: [-30], hipL: [-50], kneeL: [84], ankleL: [30], hipR: [14], kneeR: [30], ankleR: [34], cape: [30] } },
    { at: 0.62, hips: -0.12, pose: { spine: [8], chest: [0], head: [-6], hipL: [-30], kneeL: [52], ankleL: [-22], hipR: [-30], kneeR: [52], ankleR: [-22], cape: [4] } },
    { at: 0.85, hips: 0, pose: { spine: [-4], chest: [-6, 0, -6], head: [-12, 0, -8], shR: [-168, 0, -28], shL: [0, 0, 34], elL: [-100], ...STAND } },
    { at: 1.25, pose: { chest: [-6, 0, 8], head: [-12, 0, 8], shR: [-172, 0, 14] } },
    { at: 1.65, pose: { chest: [-6, 0, -6], head: [-12, 0, -8], shR: [-168, 0, -28] } },
    { at: 2.05, pose: { chest: [-6, 0, 8], head: [-12, 0, 8], shR: [-172, 0, 14] } },
    { at: 2.6, hips: 0, pose: { spine: [0], chest: [0], head: [0, 6], shR: [-150, 0, -16], elR: [-24] } },
  ],
};

/** A clip from key poses. */
export function keyClip(name: string, { keys, time }: { time: number; keys: readonly Key[] }, hips: THREE.Vector3Like, size = 1): THREE.AnimationClip {
  const times = keys.map((k) => k.at);
  const joints = new Set(keys.flatMap((k) => Object.keys(k.pose)));
  const tracks: THREE.KeyframeTrack[] = [];
  for (const j of joints) {
    let turn: Turn = [0];
    const values = keys.flatMap((k) => {
      turn = k.pose[j] ?? turn;
      return new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0] * RAD, (turn[1] ?? 0) * RAD, (turn[2] ?? 0) * RAD, 'YXZ')).toArray();
    });
    tracks.push(new THREE.QuaternionKeyframeTrack(`${j}.quaternion`, times, values));
  }
  if (keys.some((k) => k.hips !== undefined)) {
    let y = 0;
    tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, keys.flatMap((k) => [hips.x, hips.y + (y = k.hips ?? y) * size, hips.z])));
  }
  return new THREE.AnimationClip(name, time, tracks);
}
