import * as THREE from 'three';
import { PLAYED, type HeroClass } from '../game/heroes';
import { Elf } from '../player/elf';
import { glowTexture } from '../util/glow';
import { mulberry32 } from '../util/rng';
import { Forest, fernGeometry, fernMaterial, someTree, type Tree } from '../world/forest';
import { standAt } from '../world/hills';

/**
 * The hero picker's stage: a camp in the woods at dusk. The heroes wait round the fire; the
 * chosen one walks up to the front. Its own scene, drawn with the game's renderer instead of the level.
 */

/** Far from any level, where the land (see world/hills.ts) is flat. */
const AWAY = 5000;
const FRONT = new THREE.Vector3(0, 0, 2.3);
const FIRE = new THREE.Vector3(-3.1, 0, 0.9);
/** Where the others wait, left to right; fewer of them take the middle places. */
const LINE = [[-4.1, -1.7], [-2.75, -2.6], [-1.45, -3], [1.35, -3], [2.65, -2.5], [3.9, -1.6]].map(([x, z]) => new THREE.Vector3(x, 0, z));
const WALK = 3.4;
const DUSK = 0x2a3350;

interface Waiting {
  elf: Elf;
  /** Where it waits. */
  spot: THREE.Vector3;
  yaw: number;
  /** Seconds it has stood at the front (−1: it isn't there). */
  front: number;
}

export class HeroStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  private readonly heroes = new Map<HeroClass, Waiting>();
  private readonly world = new THREE.Group();
  private readonly fire = new THREE.PointLight(0xff9038, 42, 20, 1.6);
  private readonly flames: { sprite: THREE.Sprite; seed: number }[] = [];
  private readonly flies: { sprite: THREE.Sprite; x: number; y: number; z: number; seed: number }[] = [];
  private chosen: HeroClass;
  private time = 0;
  private loading: Promise<void> | null = null;

  private readonly base: string;

  private readonly wind = { uTime: { value: 0 } };

  constructor(base: string, chosen: HeroClass) {
    this.chosen = chosen;
    this.base = base;
    this.scene.background = new THREE.Color(DUSK);
    this.scene.fog = new THREE.Fog(DUSK, 13, 46);
    this.world.position.set(AWAY, 0, AWAY);
    this.scene.add(this.world);
    this.build();
  }

  /** Brings the heroes in (once). */
  load(): Promise<void> {
    return (this.loading ??= Promise.all(
      PLAYED.map(async (h) => {
        const elf = await Elf.loadAs(this.base, h);
        const w: Waiting = { elf, spot: new THREE.Vector3(), yaw: 0, front: -1 };
        this.world.add(elf.group);
        this.heroes.set(h, w);
      }),
    ).then(() => {
      this.line();
      for (const [h, w] of this.heroes) w.elf.group.position.copy(h === this.chosen ? FRONT : w.spot);
    }));
  }

  get ready(): boolean {
    return this.heroes.size === PLAYED.length;
  }

  choose(h: HeroClass): void {
    if (h === this.chosen) return;
    this.chosen = h;
    this.line();
  }

  /** The others stand to either side, with room between for the chosen one to be seen. */
  private line(): void {
    const others = PLAYED.filter((h) => h !== this.chosen);
    const first = Math.floor((LINE.length - others.length) / 2);
    others.forEach((h, i) => {
      const w = this.heroes.get(h);
      if (!w) return;
      w.spot.copy(LINE[first + i]);
      w.yaw = -w.spot.x * 0.07;
    });
  }

  /** The hero drawn at this place on the screen (both −1 … 1, y up). */
  at(x: number, y: number): HeroClass | null {
    let [best, most]: [HeroClass | null, number] = [null, 0.17];
    const v = new THREE.Vector3();
    for (const [h, w] of this.heroes) {
      v.copy(w.elf.group.position).add(this.world.position).setY(1.1).project(this.camera);
      const d = Math.hypot((v.x - x) * this.camera.aspect * 0.8, (v.y - y) * 0.45);
      if (d < most) [best, most] = [h, d];
    }
    return best;
  }

  /** `right`, `below`: how much of the screen the panels cover there (0 … 1); the heroes stand in what's left. */
  resize(w: number, h: number, right: number, below: number): void {
    const cam = this.camera;
    cam.aspect = w / h;
    // Narrow screens stand further back, so that the row still fits.
    const room = (cam.aspect * (1 - right)) / (1 - below * 0.6);
    const back = THREE.MathUtils.clamp(1.15 / room, 1, 2.1);
    cam.position.set(AWAY, 1.5 + 1.1 * back, AWAY + 2 + 7.4 * back);
    cam.lookAt(AWAY, 1.15, AWAY);
    cam.setViewOffset(w, h, (w * right) / 2, (h * below) / 2, w, h);
    cam.updateProjectionMatrix();
  }

  update(dt: number): void {
    this.time += dt;
    const t = (this.wind.uTime.value = this.time);
    for (const [h, w] of this.heroes) {
      const at = w.elf.group.position;
      const goal = h === this.chosen ? FRONT : w.spot;
      const [dx, dz] = [goal.x - at.x, goal.z - at.z];
      const far = Math.hypot(dx, dz);
      const speed = far > 0.03 ? Math.min(WALK, 0.6 + far * 3) : 0;
      let face = h === this.chosen ? 0 : w.yaw;
      if (speed) {
        const step = Math.min(far, speed * dt);
        at.x += (dx / far) * step;
        at.z += (dz / far) * step;
        if (far > 0.4) face = Math.atan2(dx, dz);
        w.front = -1;
      } else if (h === this.chosen) {
        const before = w.front;
        w.front = Math.max(0, w.front) + dt;
        if (before < 0.35 && w.front >= 0.35) w.elf.shoot(); // shows what they can do
      }
      const turn = THREE.MathUtils.euclideanModulo(face - w.elf.group.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      const facing = w.elf.group.rotation.y + turn * (1 - Math.exp(-9 * dt));
      w.elf.update(dt, { speed, moveYaw: speed ? Math.atan2(dx, dz) : facing, facing, aiming: w.front > 0.1 && w.front < 0.8, dashing: false });
    }
    this.fire.intensity = 42 + Math.sin(t * 11) * 6 + Math.sin(t * 17.3) * 6;
    for (const f of this.flames) {
      const k = (t * 0.9 + f.seed) % 1;
      f.sprite.position.set(FIRE.x + Math.sin(f.seed * 40 + t * 3) * 0.16 * (1 - k), 0.25 + k * 1.15, FIRE.z + Math.cos(f.seed * 31 + t * 2.6) * 0.14);
      f.sprite.scale.setScalar((1 - k) * 0.95 + 0.12);
      f.sprite.material.opacity = Math.min(1, k * 6) * (1 - k);
    }
    for (const f of this.flies) {
      f.sprite.position.set(f.x + Math.sin(t * 0.5 + f.seed) * 0.8, f.y + Math.sin(t * 0.9 + f.seed * 2) * 0.3, f.z + Math.cos(t * 0.4 + f.seed) * 0.6);
      f.sprite.material.opacity = 0.2 + 0.7 * Math.max(0, Math.sin(t * 1.4 + f.seed * 5));
    }
  }

  render(renderer: THREE.WebGLRenderer): void {
    standAt(AWAY, AWAY);
    renderer.render(this.scene, this.camera);
  }

  private build(): void {
    const rng = mulberry32(12);
    // The clearing: grass, trodden to earth round the fire.
    const lawn = new THREE.PlaneGeometry(92, 92, 120, 120).rotateX(-Math.PI / 2);
    const p = lawn.getAttribute('position');
    const color = new Float32Array(p.count * 3);
    const [grass, dark, earth, c] = [new THREE.Color(0x3f6a35), new THREE.Color(0x2c5030), new THREE.Color(0x6b5237), new THREE.Color()];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const wave = 0.5 + 0.25 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2) + 0.25 * Math.sin(z * 1.3 + x * 0.4);
      c.lerpColors(dark, grass, wave);
      const worn = 1 - THREE.MathUtils.smoothstep(Math.hypot(x * 0.62, z + 0.2) + wave * 1.1, 2.6, 4.6);
      c.lerp(earth, worn * 0.85).toArray(color, i * 3);
    }
    lawn.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const floor = new THREE.Mesh(lawn, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    floor.receiveShadow = true;
    this.world.add(floor);

    // Woods all round, open toward the camera.
    const trees: Tree[] = [];
    for (let i = 0; i < 400 && trees.length < 95; i++) {
      const a = rng() * Math.PI * 2;
      const r = 8.5 + rng() * 26;
      const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
      if (z > 3 && Math.abs(x) < 4 + z * 0.75) continue;
      if (z > 14 || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.9)) continue;
      trees.push(someTree(rng, x, z));
    }
    trees.push(someTree(rng, -9.5, -11, true));
    this.world.add(new Forest(trees, this.wind).group);

    const m = new THREE.Object3D();
    const scatter = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, from: number, to: number, size: () => number) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      for (let i = 0; i < n; i++) {
        let [x, z] = [0, 0];
        do {
          const a = rng() * Math.PI * 2;
          const r = from + Math.sqrt(rng()) * (to - from);
          [x, z] = [Math.sin(a) * r * 1.35, Math.cos(a) * r - 0.6];
        } while (z > 3.4);
        m.position.set(x, 0, z);
        m.rotation.y = rng() * Math.PI * 2;
        m.scale.setScalar(size());
        m.updateMatrix();
        mesh.setMatrixAt(i, m.matrix);
      }
      mesh.receiveShadow = true;
      this.world.add(mesh);
      return mesh;
    };
    scatter(fernGeometry(), fernMaterial(this.wind), 46, 6.6, 15, () => 0.8 + rng() * 0.7);
    scatter(tuft(), fernMaterial(this.wind), 1500, 4.4, 15, () => 0.7 + rng() * 0.8);
    const stone = new THREE.MeshStandardMaterial({ color: 0x6d6a70, roughness: 0.95, flatShading: true });
    scatter(new THREE.DodecahedronGeometry(0.32, 0).scale(1.2, 0.7, 1), stone, 16, 5.6, 12, () => 0.6 + rng() * 1.6).castShadow = true;

    // The fire, a ring of stones and logs to sit on.
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9, flatShading: true });
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, turn = 0, tilt = 0) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(FIRE.x + x, y, FIRE.z + z);
      mesh.rotation.set(0, turn, tilt);
      mesh.castShadow = mesh.receiveShadow = true;
      this.world.add(mesh);
    };
    const log = new THREE.CylinderGeometry(0.09, 0.1, 1, 7).rotateZ(Math.PI / 2);
    for (let i = 0; i < 5; i++) put(log, wood, 0, 0.2, 0, (i / 5) * Math.PI, 0.42);
    const pebble = new THREE.DodecahedronGeometry(0.17, 0);
    for (let i = 0; i < 11; i++) put(pebble, stone, Math.sin((i / 11) * 6.283) * 0.72, 0.08, Math.cos((i / 11) * 6.283) * 0.72, i);
    put(new THREE.CylinderGeometry(0.26, 0.28, 1.9, 9).rotateZ(Math.PI / 2), wood, -1.7, 0.24, -0.7, 1.05);
    const glow = glowTexture();
    for (let i = 0; i < 9; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: i % 3 ? 0xff8a2a : 0xffc860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      this.flames.push({ sprite, seed: i / 9 });
      this.world.add(sprite);
    }
    for (let i = 0; i < 26; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xe8ff9a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sprite.scale.setScalar(0.14);
      this.flies.push({ sprite, x: (rng() - 0.5) * 18, y: 0.6 + rng() * 2.6, z: -7 + rng() * 9, seed: rng() * 10 });
      this.world.add(sprite);
    }

    // The last of the evening from behind the trees, a soft light on whoever stands in front, and the fire.
    this.fire.position.set(FIRE.x, 1.1, FIRE.z);
    this.world.add(this.fire);
    this.scene.add(new THREE.HemisphereLight(0x9fb4e8, 0x4a4030, 1.25));
    const key = new THREE.DirectionalLight(0xffe2b8, 1.9);
    key.position.set(AWAY + 5, 9, AWAY + 9);
    key.target.position.set(AWAY, 0.5, AWAY);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    [sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far] = [-9, 9, 9, -9, 1, 32];
    key.shadow.bias = -0.0006;
    const rim = new THREE.DirectionalLight(0x8fa8ff, 1.5);
    rim.position.set(AWAY - 6, 7, AWAY - 10);
    rim.target.position.set(AWAY, 0.5, AWAY);
    this.scene.add(key, key.target, rim, rim.target);
  }
}

/** A few blades of grass. */
function tuft(): THREE.BufferGeometry {
  const [at, color] = [[] as number[], [] as number[]];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const [x, z] = [Math.sin(a) * 0.07, Math.cos(a) * 0.07];
    const [sx, sz] = [Math.cos(a) * 0.028, -Math.sin(a) * 0.028];
    const tall = 0.2 + (i % 3) * 0.06;
    at.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x * 2.4, tall, z * 2.4);
    color.push(0.05, 0.13, 0.045, 0.05, 0.13, 0.045, 0.16, 0.3, 0.08);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
