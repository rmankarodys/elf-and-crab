import type { DoorKind } from '../player/doors';
import type { Annex, AnnexDoor, AnnexKind } from './annexes';

/** What a door hangs in: a stone arch, a frame of timber, or a grassy burrow (the small round ones). */
export type DoorFrame = 'stone' | 'timber' | 'burrow';

/** The doors of each place: what they hang in, and how wide the opening round them is outside (half, m): what the frame leaves of it is boarded or walled up. */
const LOOKS: Record<AnnexKind, { frame: DoorFrame; wide: number; /** Rough rock round it inside, which would bury a door in the wall. */ cave?: true }> = {
  oak: { frame: 'burrow', wide: 0, cave: true }, den: { frame: 'burrow', wide: 0, cave: true },
  mill: { frame: 'timber', wide: 0 }, kitchen: { frame: 'timber', wide: 1.25 },
  mine: { frame: 'timber', wide: 2.2, cave: true }, workshop: { frame: 'timber', wide: 2.2, cave: true },
  catacombs: { frame: 'stone', wide: 1.25 }, pumps: { frame: 'stone', wide: 1.25 }, vault: { frame: 'stone', wide: 1.25 },
};

/** One side of a doorway, shut by a door of its own. */
export interface DoorPlan {
  annex: Annex;
  door: AnnexDoor;
  /** Seen from in there. */
  inside: boolean;
  kind: DoorKind;
  frame: DoorFrame;
  wide: number;
  /** Where it hangs, and which way one looks who goes through. */
  x: number;
  z: number;
  yaw: number;
}

/** Every door of the level's places: one outside and one inside each doorway. */
export function doorPlans(annexes: readonly Annex[] | undefined): DoorPlan[] {
  return (annexes ?? []).flatMap((annex) => annex.doors.flatMap((door) => [false, true].map((inside): DoorPlan => {
    const { frame, wide, cave } = LOOKS[annex.kind];
    const [at, to] = inside ? [door.in, door.inTo] : [door.out, door.outTo];
    const yaw = Math.atan2(at.x - to.x, at.z - to.z);
    // (How far beyond the spot where one steps in it hangs: in the face of the wall.)
    const on = inside ? (cave ? -0.7 : 0.2) : annex.kind === 'mill' ? 0.5 : annex.kind === 'oak' ? -0.35 : 0.3;
    return { annex, door, inside, frame, wide: inside ? Math.min(1.25, wide || 1.25) * (frame === 'burrow' ? 0 : 1) : wide, kind: frame === 'burrow' ? 'hatch' : 'door', x: at.x + Math.sin(yaw) * on, z: at.z + Math.cos(yaw) * on, yaw };
  })));
}

/** Nobody walks into a shut door. */
export const doorBlocks = (p: DoorPlan): { x: number; z: number; radius: number }[] =>
  [-0.55, 0, 0.55].map((u) => ({ x: p.x + Math.sin(p.yaw) * 0.35 + Math.cos(p.yaw) * u, z: p.z + Math.cos(p.yaw) * 0.35 - Math.sin(p.yaw) * u, radius: 0.35 }));
