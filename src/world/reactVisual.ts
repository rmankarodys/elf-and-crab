import * as THREE from 'three';
import { refreeze } from '../util/matrices';
import { BLAZES, FUSE, TENT_BURNS, readStrike, type ReactingKind } from './reacting';

/** A flame the dungeon looks after (it gets one of its few lights when it's near). */
export interface Blaze {
  off?: boolean;
  sprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
}

interface Thing {
  kind: ReactingKind;
  obj: THREE.Object3D;
  /** How it stood. */
  turn: THREE.Quaternion;
  flames: Blaze[];
}

/** What it needs of the level it stands in. */
interface Host {
  /** A new flame at (x, y, z), `size` m wide. */
  flame(x: number, y: number, z: number, size: number): Blaze;
  /** Fire `f` is out: no light and no crackle. */
  out(f: Blaze): void;
  /** Lights may have moved. */
  relight(): void;
  /** The way is clear where prop `i` stood. */
  clear(i: number): void;
  /** The steam over prop `i` stops. */
  cool(i: number): void;
}

const char = () => new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 1, flatShading: true });
const side = new THREE.Vector3();
const lean = new THREE.Quaternion();
/** How long each takes to come down (s). */
const TAKES: Partial<Record<ReactingKind, number>> = { brazier: 0.4, rack: 0.45, stalagmite: 0.35, boiler: FUSE + 0.25, tent: TENT_BURNS };

/** Braziers tip, racks fall, stalagmites crumble, boilers burst and tents burn down: the same on both screens. */
export class Reacting {
  private readonly things = new Map<number, Thing>();
  private readonly struck = new Set<number>();
  private readonly moving: { i: number; thing: Thing; t: number; x: number; z: number; blaze: Blaze[] }[] = [];
  /** Flames for burning tents, used over and over. */
  private readonly spare: Blaze[] = [];
  private burnt: THREE.Material | null = null;

  private readonly host: Host;

  constructor(host: Host) {
    this.host = host;
  }

  add(i: number, kind: ReactingKind, obj: THREE.Object3D, flames: Blaze[]): void {
    this.things.set(i, { kind, obj, turn: obj.quaternion.clone(), flames });
  }

  /** Struck just now (`at once`: long ago, for a tablet that joins later). */
  strike(code: number, atOnce = false): void {
    const { i, x, z } = readStrike(code);
    const thing = this.things.get(i);
    if (!thing || this.struck.has(i) || !TAKES[thing.kind]) return;
    this.struck.add(i);
    const m = { i, thing, t: atOnce ? TAKES[thing.kind]! : 0, x, z, blaze: [] as Blaze[] };
    if (thing.kind === 'brazier') for (const f of thing.flames) this.host.out(f);
    if (thing.kind === 'tent' && !atOnce) {
      const old = this.moving.filter((o) => o.thing.kind === 'tent');
      if (old.length >= BLAZES) old[0].t = TENT_BURNS;
      m.blaze = [this.light(thing.obj.position, 0, 3.3, 0, 5), this.light(thing.obj.position, 1.5, 1.4, 1.9, 3.4), this.light(thing.obj.position, -1.9, 1.2, 1.3, 3)];
    }
    this.moving.push(m);
    if (atOnce) this.update(0);
  }

  /** All that has been struck in this level so far. */
  show(codes: readonly number[]): void {
    for (const c of codes) if (!this.struck.has(c >> 3)) this.strike(c, true);
  }

  private light(at: THREE.Vector3, dx: number, y: number, dz: number, size: number): Blaze {
    const f = this.spare.pop() ?? this.host.flame(at.x, y, at.z, size);
    f.sprite.position.set((f.x = at.x + dx), (f.y = y), (f.z = at.z + dz));
    f.sprite.userData.size = size;
    f.sprite.material.opacity = 1;
    f.off = false;
    this.host.relight();
    return f;
  }

  update(dt: number): void {
    for (let n = 0; n < this.moving.length; n++) {
      const m = this.moving[n];
      const { obj, kind, turn } = m.thing;
      m.t += dt;
      const over = m.t >= TAKES[kind]!;
      const k = Math.min(1, m.t / TAKES[kind]!);
      switch (kind) {
        case 'brazier':
          this.tip(obj, turn, m.x, m.z, 1.45 * k * k);
          obj.position.y = 0.45 * k * k;
          break;
        case 'rack': {
          // (It falls forwards or backwards, whichever is nearer to the way it was pushed.)
          side.set(0, 0, 1).applyQuaternion(turn);
          const way = side.x * m.x + side.z * m.z < 0 ? -1 : 1;
          this.tip(obj, turn, side.x * way, side.z * way, 1.5 * k * k);
          break;
        }
        case 'stalagmite':
          obj.scale.set(1 + 0.5 * k, 1 - 0.88 * k * k, 1 + 0.5 * k);
          break;
        case 'boiler': {
          if (m.t < FUSE) this.tip(obj, turn, Math.sin(m.t * 60), Math.cos(m.t * 47), 0.035 * (m.t / FUSE + 0.3));
          else {
            const p = Math.min(1, (m.t - FUSE) / 0.25);
            this.tip(obj, turn, m.x, m.z, 0.24 * p);
            obj.scale.y = 1 - 0.14 * p;
          }
          break;
        }
        case 'tent': {
          const cone = obj.children[0] as THREE.Mesh;
          if (m.t > TENT_BURNS * 0.35 || over) cone.material = this.burnt ??= char();
          cone.scale.set(1 - 0.25 * k, 1 - 0.82 * k * k, 1 - 0.25 * k);
          // (Its pole comes down with it, and the flames with the hide.)
          if (obj.children[1]) obj.children[1].position.y = -3.2 * k * k;
          m.blaze.forEach((f, n) => {
            f.sprite.material.opacity = Math.min(1, (1 - k) * 4);
            f.sprite.position.y = f.y - (n ? 0.4 : 2.2) * k * k;
          });
          break;
        }
      }
      refreeze(obj);
      if (!over) continue;
      for (const f of m.blaze) {
        this.host.out(f);
        this.spare.push(f);
      }
      if (kind === 'boiler') this.host.cool(m.i);
      if (kind === 'tent' || kind === 'rack' || kind === 'stalagmite') this.host.clear(m.i);
      this.moving.splice(n--, 1);
    }
  }

  /** Leans `obj` over towards (x, z) by `angle`. */
  private tip(obj: THREE.Object3D, turn: THREE.Quaternion, x: number, z: number, angle: number): void {
    side.set(z, 0, -x).normalize();
    obj.quaternion.copy(lean.setFromAxisAngle(side, angle)).multiply(turn);
  }
}
