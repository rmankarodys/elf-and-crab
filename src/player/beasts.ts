import * as THREE from 'three';
import { solid } from '../world/hills';
import type { FamiliarKind } from '../game/familiars';
import { Crab } from './crab';
import { magicLeft, magicSize } from './familiarMagic';
import { attachAtPivot, bounds, loadParts } from './rig';
import { mergeParts, toonify } from './toon';

/** Anything that can be a familiar's body: the crab, the capybara, the wolf, the goldfish, the iguana. */
export interface FamiliarBody {
  readonly group: THREE.Group;
  onStep?: (strength: number) => void;
  /** `speed` m/s drives the gait; `airborne` for leaps. */
  update(dt: number, speed: number, airborne: boolean): void;
  /** Attack animation (pinch / bite). */
  pinch(): void;
  /** Knocked out: its magic goes out, and comes back once it wakes. */
  knockedOut: boolean;
}

/** Small or thin parts that shouldn't get an outline (and the fishbowl's water, pebbles and bubbles). */
const NO_OUTLINE = /pupil|catchlight|iris|claw|toe|crest|leaf|emerald|cheek|shine|nostril|mouth|smile|gem|clasp|circlet|magic_|brow|lid_|rune|rivet|bowl_(glass|water|surface|glint|pebble|weed|bubble)/;

/**
 * A capybara, wolf, goldfish or iguana (public/models/<kind>.glb, from Blender: art/familiars-new-look),
 * rigged in code by part name: four legs swing from hip and shoulder in a diagonal gait, the head
 * lunges to bite, the tail wags, the cape flutters with speed; the body bobs. Front faces +Z;
 * origin at the feet; model units are metres.
 */
class Quadruped implements FamiliarBody {
  readonly group = solid(new THREE.Group());
  onStep?: (strength: number) => void;
  private readonly body = new THREE.Group();
  private readonly head: THREE.Group;
  private readonly legs: { pivot: THREE.Group; phase: number; front: boolean }[] = [];
  private readonly cape: THREE.Group | null;
  private readonly tail: THREE.Group | null;
  /** Its magic: `charm_<i>_…` parts move on their own, `trail_…` parts only with the ring they all hang on. */
  private readonly ring = new THREE.Group();
  private readonly charms: THREE.Group[] = [];
  /** Flames on its paws and the tip of its tail: they go where the limb goes. */
  private readonly limbFires: THREE.Group[] = [];
  knockedOut = false;
  private magic = 1;
  private phase = 0;
  private time = 0;
  private bite = 0;

  /** `scale`: model units → metres (the imported iguana is modelled big). */
  /** How it attacks: wolf lunges, capybara headbutts, goldfish hops, iguana whips its tail. */
  private readonly attack: AttackStyle;

  constructor(parts: Map<string, THREE.Mesh>, attack: AttackStyle, scale = 1) {
    this.attack = attack;
    this.group.add(this.body);
    this.body.scale.setScalar(scale);
    const grab = (test: (name: string) => boolean) => {
      const out: THREE.Mesh[] = [];
      for (const [name, mesh] of parts) if (test(name)) out.push(mesh);
      for (const mesh of out) parts.delete(mesh.name);
      return out;
    };
    const box = (meshes: THREE.Mesh[]) => meshes.reduce((b, m) => b.union(bounds(m)), new THREE.Box3());

    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const meshes = grab((n) => n.startsWith(`leg_${sx}_${sz}`));
        if (!meshes.length) continue;
        const b = bounds(meshes.find((m) => m.name === `leg_${sx}_${sz}`) ?? meshes[0]);
        const hip = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - 0.04, (b.min.z + b.max.z) / 2);
        // Diagonal pairs move together (front-left with back-right).
        const flames = pick(meshes, /fire/);
        const pivot = attachAtPivot(this.body, ORIGIN, hip, meshes);
        this.kindle(pivot, hip, flames, true);
        this.legs.push({ pivot, phase: sx * sz > 0 ? 0 : Math.PI, front: sz > 0 });
      }

    const headMeshes = grab((n) => n.startsWith('head'));
    const hb = box(headMeshes);
    this.head = attachAtPivot(this.body, ORIGIN, new THREE.Vector3(0, hb.min.y + (hb.max.y - hb.min.y) * 0.3, hb.min.z), headMeshes);

    const tailMeshes = grab((n) => n.startsWith('tail'));
    const tb = box(tailMeshes);
    const root = new THREE.Vector3(0, tb.min.y + 0.06, tb.max.z);
    const tailFlames = pick(tailMeshes, /fire/);
    this.tail = tailMeshes.length ? attachAtPivot(this.body, ORIGIN, root, tailMeshes) : null;
    if (this.tail) this.kindle(this.tail, root, tailFlames, false);

    const capeMeshes = grab((n) => n.startsWith('cape'));
    const cb = box(capeMeshes);
    this.cape = capeMeshes.length ? attachAtPivot(this.body, ORIGIN, new THREE.Vector3(0, cb.max.y, cb.max.z), capeMeshes) : null;

    const magic = grab((n) => /^(charm|trail)_/.test(n));
    if (magic.length) {
      // Everything turns about the middle of the magic, on the animal's own centre line.
      const hub = box(magic).getCenter(new THREE.Vector3()).setX(0).setZ(0);
      this.ring.position.copy(hub);
      this.ring.userData.y = hub.y;
      this.ring.rotation.x = MAGIC[attack].tilt;
      this.body.add(this.ring);
      for (const m of magic) m.castShadow = false;
      const still = magic.filter((m) => m.name.startsWith('trail'));
      if (still.length) attachAtPivot(this.ring, hub, hub, still);
      for (let i = 0; ; i++) {
        const own = magic.filter((m) => m.name.startsWith(`charm_${i}_`));
        if (!own.length) break;
        const around = box(own);
        const charm = attachAtPivot(this.ring, hub, around.getCenter(new THREE.Vector3()), own);
        charm.userData = { y: charm.position.y, half: (around.max.y - around.min.y) / 2 };
        this.charms.push(charm);
      }
    }

    for (const mesh of parts.values()) this.body.add(mesh);
    toonify(this.group, NO_OUTLINE);
    // See-through layers draw after what's inside them: the fish, then the water, then the glass.
    this.group.traverse((o) => {
      if (/bowl_(water|surface|waterline)/.test(o.name)) o.renderOrder = 1;
      else if (/bowl_(glass|rim|glint)/.test(o.name)) o.renderOrder = 2;
    });
    mergeParts(this.group);
  }

  /** Flames on a limb, on a joint of their own where they grow out of it: behind a paw, or at the tail's tip. */
  private kindle(limb: THREE.Group, at: THREE.Vector3, flames: THREE.Mesh[], paw: boolean): void {
    if (!flames.length) return;
    const b = flames.reduce((u, m) => u.union(bounds(m)), new THREE.Box3());
    for (const m of flames) m.castShadow = false;
    this.limbFires.push(attachAtPivot(limb, at, new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, paw ? b.max.z : (b.min.z + b.max.z) / 2), flames));
  }

  pinch(): void {
    this.bite = 1;
  }

  update(dt: number, speed: number, airborne: boolean): void {
    this.time += dt;
    const move = Math.min(1, speed / 8);
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * (3 + speed * 2.2);
    if (move > 0.15 && !airborne && Math.floor(this.phase / Math.PI) !== before) this.onStep?.(move);
    this.bite = Math.max(0, this.bite - dt / ATTACK_TIME);

    // Attack curve: a quick wind-up (0 → 0.3), the strike (peaks at ~0.5), then recovery.
    const t = 1 - this.bite; // 0 at the start of the attack … 1 at the end (and at rest)
    const active = this.bite > 0;
    const strike = active ? Math.sin(Math.min(1, t * 1.6) * Math.PI) : 0; // 0 → 1 → 0, early peak
    const windup = active && t < 0.3 ? Math.sin((t / 0.3) * Math.PI) : 0;
    const style = this.attack;

    for (const leg of this.legs) {
      // Airborne: front legs reach forward, back legs stretch back.
      let x = airborne ? (leg.front ? -0.9 : 0.8) : Math.sin(this.phase + leg.phase) * 0.6 * move;
      if (style === 'lunge') x += leg.front ? -0.9 * strike : 0.5 * strike; // paws reach out
      if (style === 'hop') x += (leg.front ? -0.4 : 0.4) * strike; // legs spread for the jump
      leg.pivot.rotation.x = x;
    }
    const bob = airborne ? 0 : Math.abs(Math.sin(this.phase)) * 0.04 * move;
    this.body.position.y = bob + Math.sin(this.time * 2) * 0.008 + (style === 'hop' ? strike * 0.35 : style === 'lunge' ? strike * 0.08 : 0);
    this.body.position.z = (style === 'lunge' ? 0.3 : style === 'headbutt' ? 0.18 : style === 'hop' ? 0.15 : 0.06) * strike - 0.05 * windup;
    this.body.rotation.x = (airborne ? -0.25 : 0.03 * move) + (style === 'headbutt' ? 0.22 * strike - 0.12 * windup : style === 'lunge' ? -0.12 * strike : 0);
    this.body.rotation.y = style === 'whip' ? Math.sin(t * Math.PI * 2) * 0.35 * (active ? 1 : 0) : 0;

    // Head: bites / butts / darts forward and down; idle, it bobs and glances.
    const headReach = style === 'headbutt' ? 0.12 : style === 'hop' ? 0.18 : 0.2;
    const headDip = style === 'headbutt' ? 0.6 : style === 'lunge' ? 0.45 : 0.3;
    this.head.position.z = (this.head.userData.baseZ ??= this.head.position.z) + strike * headReach;
    this.head.rotation.set(strike * headDip - windup * 0.25 + Math.sin(this.time * 1.5) * 0.04, Math.sin(this.time * 0.7) * 0.12 * (1 - move), 0);
    this.stirMagic(dt, strike, move);
    if (this.cape) this.cape.rotation.x = -(0.18 * move + Math.sin(this.time * 6) * 0.03 * move + (airborne ? 0.3 : 0) + 0.25 * strike);
    if (this.tail) {
      const sway = Math.sin(this.time * (4 + speed)) * (0.15 + 0.25 * move);
      // The iguana's tail whips round; the others flick theirs up as they strike.
      this.tail.rotation.y = sway + (style === 'whip' && active ? Math.sin(t * Math.PI * 2) * 1.1 : 0);
      this.tail.rotation.x = -0.35 * strike * (style === 'whip' ? 0 : 1);
    }
  }

  /** Moves the magic round it; a strike stirs it up. */
  private stirMagic(dt: number, strike: number, move: number): void {
    const { axis, turn } = MAGIC[this.attack];
    this.magic = magicLeft(this.magic, this.knockedOut, dt);
    const size = magicSize(this.magic);
    this.ring.visible = size > 0.01;
    for (const f of this.limbFires) {
      f.visible = size > 0.01;
      f.scale.setScalar(Math.max(0.01, size));
    }
    if (this.attack !== 'lunge') {
      // It draws in to the animal and sinks as it goes out.
      this.ring.scale.setScalar(Math.max(0.01, size));
      this.ring.position.y = this.ring.userData.y * (0.55 + 0.45 * Math.min(1, size));
    }
    this.ring.rotation[axis] += dt * turn * (1 + strike * 4);
    this.charms.forEach((c, i) => {
      if (this.attack === 'lunge') {
        // Ghost fire: every tongue flickers, streams back at a run and flares as it bites.
        const s = Math.max(0.01, size);
        c.scale.set(s, s * (1 + Math.sin(this.time * 9 + i * 1.9) * 0.1 + Math.sin(this.time * 5.3 + i) * 0.08 + strike * 0.7), s);
        c.position.y = c.userData.y - c.userData.half * (1 - Math.min(1, size)); // (it burns down into the coat)
        c.rotation.x = Math.sin(this.time * 4 + i * 1.3) * 0.12 - 0.35 * move;
      } else if (this.attack === 'headbutt') c.rotation.z = Math.sin(this.time * 2 + i * 2) * 0.25 - this.ring.rotation.z; // acorns stay upright
      else if (this.attack === 'hop') c.rotation.y = Math.sin(this.time * 7 + i * 2) * 0.12; // a swimming wriggle
      else c.rotation.x = Math.sin(this.time * 1.9 + i * 1.3) * 0.6; // leaves tumble
    });
  }
}

/** How each one's magic moves: turning about the upright axis (y) or like a wheel (z), rad/s, and how far the ring leans. */
const MAGIC: Record<AttackStyle, { axis: 'y' | 'z'; turn: number; tilt: number }> = {
  lunge: { axis: 'y', turn: 0, tilt: 0 }, // the wolf's ghost fire stays in its coat
  headbutt: { axis: 'z', turn: -1.1, tilt: 0 }, // the capybara juggles
  hop: { axis: 'y', turn: 1.5, tilt: 0.3 }, // the light fish race, low in front and high behind
  whip: { axis: 'y', turn: 1.2, tilt: 0 }, // leaves whirl round the iguana's feet
};
/** Takes the meshes whose name matches out of `from`. */
function pick(from: THREE.Mesh[], name: RegExp): THREE.Mesh[] {
  const out = from.filter((m) => name.test(m.name));
  for (const m of out) from.splice(from.indexOf(m), 1);
  return out;
}

/** How each four-legged familiar attacks. */
type AttackStyle = 'lunge' | 'headbutt' | 'hop' | 'whip';
/** Seconds an attack animation takes. */
const ATTACK_TIME = 0.42;
const ORIGIN = new THREE.Vector3();
/** The iguana model (public/models/iguana.glb) is ~3.8 units nose to tail; ~1.7 m in the game. */
const IGUANA_SCALE = 0.45;

/** Loads a body for every familiar kind. */
export async function loadFamiliarBodies(base: string, crabScale: number): Promise<Record<FamiliarKind, FamiliarBody>> {
  const [crab, capy, wolf, fish, iguana] = await Promise.all([
    Crab.load(`${base}models/crab.glb`, crabScale),
    loadParts(`${base}models/capybara.glb`),
    loadParts(`${base}models/wolf.glb`),
    loadParts(`${base}models/fishbowl.glb`),
    loadParts(`${base}models/iguana.glb`),
  ]);
  return { crab, capybara: new Quadruped(capy, 'headbutt'), wolf: new Quadruped(wolf, 'lunge'), goldfish: new Quadruped(fish, 'hop'), iguana: new Quadruped(iguana, 'whip', IGUANA_SCALE) };
}
