import { patchGeometry } from '../world/hills';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPELL_VALUES } from './spells';
import { SKILL_VALUES } from './skills';
import { TidalWave } from './teamfx';
import { glowTexture } from '../util/glow';

const FIRE = 0xff6a2a;
/** Where a meteor comes in from, relative to where it lands. */
const FROM = new THREE.Vector3(-15, 11.5, -9);
const ARC = 72; // pieces the charging circle fills up in
const SCORCH = 2.5; // seconds the burnt patch stays

interface Fall {
  group: THREE.Group;
  rock: THREE.Object3D;
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  t: number;
  time: number;
  r: number;
}

const CLOUD = 7; // m up

interface Storm {
  group: THREE.Group;
  rain: THREE.InstancedMesh;
  /** Lights up from inside now and then. */
  dark: THREE.MeshStandardMaterial;
  flash: number;
  clouds: THREE.Group;
  /** Each drop's place, and how fast it falls. */
  drops: { x: number; y: number; z: number; v: number }[];
  mats: { mat: THREE.Material; opacity: number }[];
  t: number;
  time: number;
  /** Who it moves with. */
  around: { x: number; z: number };
  r: number;
}

/** Spells in the world, on both screens: the circle one is aimed with, meteors coming down, waves, storms and ice. */
export class SpellFx {
  readonly group = new THREE.Group();
  private readonly aim = new THREE.Group();
  private readonly marks: THREE.Mesh;
  /** The magic circle filling up around the hero while a big spell is charged. */
  private readonly circle = new THREE.Group();
  private readonly sigil: THREE.Mesh;
  private readonly arc: THREE.Mesh;
  private readonly circleMats: { mat: THREE.MeshBasicMaterial; opacity: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly aimMats: THREE.MeshBasicMaterial[] = [];
  private readonly waves: TidalWave[] = [];
  private readonly storms: Storm[] = [];
  private readonly ices: { mesh: THREE.Mesh; t: number }[] = [];
  private readonly iceGeo: THREE.BufferGeometry;
  private readonly iceMat = new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x3a90b8, emissiveIntensity: 0.45, transparent: true, opacity: 0.62, roughness: 0.1, flatShading: true });
  private readonly puffGeo = new THREE.IcosahedronGeometry(1, 1);
  private readonly winds: { group: THREE.Group; t: number; life: number; move: (t: number) => void }[] = [];
  /** Rock Walls standing (each is in `winds` too, which moves them all). */
  private readonly walls = new Map<number, (typeof this.winds)[number]>();
  private readonly slabGeo = new THREE.DodecahedronGeometry(1, 0);
  private readonly slabMat = new THREE.MeshStandardMaterial({ color: 0x9c8a70, roughness: 0.95, flatShading: true });
  private readonly slabDark = new THREE.MeshStandardMaterial({ color: 0x6f6252, roughness: 0.95, flatShading: true });
  private readonly falls: Fall[] = [];
  private readonly bolts: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number }[] = [];
  private readonly disc = patchGeometry(1);
  private readonly ring = new THREE.RingGeometry(0.94, 1.02, 64).rotateX(-Math.PI / 2);
  private readonly rockGeo: THREE.BufferGeometry;
  private readonly rockMat = new THREE.MeshStandardMaterial({ color: 0x5a4034, emissive: 0x8a2200, emissiveIntensity: 0.6, roughness: 0.9, flatShading: true });

  constructor() {
    const flat = (geo: THREE.BufferGeometry, opacity: number) => {
      const mat = this.paint(FIRE, opacity);
      this.aimMats.push(mat);
      return new THREE.Mesh(geo, mat);
    };
    // Three arrowheads turning inside the circle.
    const heads: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const at = (r: number, off: number) => [Math.cos(a + off) * r, 0, Math.sin(a + off) * r];
      heads.push(...at(0.58, 0), ...at(0.86, 0.13), ...at(0.86, -0.13));
    }
    const headGeo = new THREE.BufferGeometry();
    headGeo.setAttribute('position', new THREE.Float32BufferAttribute(heads, 3));
    this.marks = flat(headGeo, 0.85);
    this.aim.add(flat(this.disc, 0.2), flat(this.ring, 0.95), this.marks);
    this.aim.position.y = 0.07;
    this.aim.visible = false;
    this.group.add(this.aim);

    // The magic circle: two thin rings, a seven-pointed star turning in between, and the bright band that fills up.
    const drawn = (geo: THREE.BufferGeometry, opacity: number) => {
      const mat = this.paint(FIRE, opacity);
      this.circleMats.push({ mat, opacity });
      return new THREE.Mesh(geo, mat);
    };
    const star: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const [a, b] = [i, i + 3].map((k) => new THREE.Vector2(Math.cos((k / 7) * Math.PI * 2), Math.sin((k / 7) * Math.PI * 2)).multiplyScalar(1.24));
      const long = a.distanceTo(b);
      star.push(new THREE.PlaneGeometry(long, 0.045, 10, 1).rotateX(-Math.PI / 2).rotateY(-Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, 0, (a.y + b.y) / 2));
      const c = ((i + 0.5) / 7) * Math.PI * 2;
      star.push(new THREE.CircleGeometry(0.085, 4).rotateX(-Math.PI / 2).translate(Math.cos(c) * 1.06, 0, Math.sin(c) * 1.06));
    }
    this.sigil = drawn(mergeGeometries(star.map((g) => g.toNonIndexed())), 0.85);
    this.arc = drawn(new THREE.RingGeometry(1.3, 1.56, ARC, 1, Math.PI / 2, Math.PI * 2).rotateX(-Math.PI / 2), 0.95);
    const ground = new THREE.Mesh(patchGeometry(1.63), this.paint(0x0c0a16, 0.5)); // dark, so the lines show on bright grass
    this.circle.add(ground, drawn(new THREE.RingGeometry(1.24, 1.28, 64).rotateX(-Math.PI / 2), 0.9), drawn(new THREE.RingGeometry(1.58, 1.63, 64).rotateX(-Math.PI / 2), 0.9), this.sigil, this.arc);
    this.circle.children.forEach((m, i) => (m.position.y = i * 0.006)); // (never two in one plane)
    this.circle.visible = false;
    this.group.add(this.circle);

    // A lumpy rock.
    this.rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const p = this.rockGeo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.16 * Math.sin(p.getX(i) * 7.1 + p.getY(i) * 5.3 + p.getZ(i) * 9.7);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    this.rockGeo.computeVertexNormals();

    // Ice: a ring of shards leaning out around whoever is in it.
    const shards: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const h = 0.9 + 0.5 * Math.abs(Math.sin(i * 2.3));
      shards.push(new THREE.ConeGeometry(0.3, h, 5).translate(0, h / 2 - 0.05, 0).rotateX(0.32).rotateY(a).translate(Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75));
    }
    this.iceGeo = mergeGeometries(shards);
  }

  private glow(color: number, opacity: number): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }

  /** Flat colour on the ground (added light would wash out on bright grass). */
  private paint(color: number, opacity: number): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  }

  /** Shows the aiming circle (null: puts it away). */
  setAim(at: { x: number; z: number; r: number; color: number } | null): void {
    this.aim.visible = !!at;
    if (!at) return;
    for (const m of this.aimMats) m.color.setHex(at.color);
    this.aim.position.set(at.x, 0.07, at.z);
    this.aim.scale.set(at.r, 1, at.r);
  }

  /** The circle under a hero charging a spell, filled up to `share` (null: puts it away). */
  setCharge(at: { x: number; z: number; share: number; color: number } | null): void {
    this.circle.visible = !!at;
    if (!at) return;
    const grown = Math.min(1, at.share * 6);
    this.circle.position.set(at.x, 0.08, at.z);
    this.circle.scale.set(0.8 + 0.45 * grown, 1, 0.8 + 0.45 * grown);
    this.sigil.rotation.y = at.share * 2.4;
    this.arc.geometry.setDrawRange(0, Math.round(ARC * at.share) * 6);
    for (const { mat, opacity } of this.circleMats) {
      mat.color.setHex(at.color);
      mat.opacity = opacity * grown;
    }
  }

  /** A meteor on its way down to (x, z): there in `time` seconds. */
  meteor(x: number, z: number, r: number, time: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const rock = new THREE.Group();
    const stone = new THREE.Mesh(this.rockGeo, this.rockMat);
    stone.scale.setScalar(0.35 + r * 0.24);
    stone.castShadow = true;
    rock.add(stone);
    // The fire it drags behind it, back the way it came.
    const back = FROM.clone().normalize();
    [0xffd070, 0xff9a3a, 0xff6a1e, 0xe0400f, 0x8a2408].forEach((color, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.scale.setScalar(r * (1.7 - i * 0.22));
      s.position.copy(back).multiplyScalar(i * r * 0.4);
      rock.add(s);
    });
    const fill = new THREE.Mesh(this.disc, this.paint(FIRE, 0.35));
    const rim = new THREE.Mesh(this.ring, this.paint(FIRE, 0.95));
    fill.position.y = 0.06;
    rim.position.y = 0.07;
    rim.scale.set(r, 1, r);
    group.add(rock, fill, rim);
    this.group.add(group);
    const f = { group, rock, fill, rim, t: 0, time, r };
    this.falls.push(f);
    this.place(f);
  }

  private place(f: Fall): void {
    const k = Math.min(1, f.t / f.time);
    f.rock.position.copy(FROM).multiplyScalar(1 - k * (0.8 + 0.2 * k)); // gathering speed
    f.rock.children[0].rotation.set(f.t * 4, f.t * 3, 0);
    f.fill.scale.set(f.r * k, 1, f.r * k);
  }

  /** The hero's Tidal Wave. */
  wave(x: number, z: number, heading: number, width: number, length: number, icy: boolean): TidalWave {
    const w = new TidalWave(x, z, heading, (SPELL_VALUES.tidalWave.seconds * length) / SPELL_VALUES.tidalWave.length, { width, length, height: 1, icy });
    this.group.add(w.group);
    this.waves.push(w);
    return w;
  }

  /** A storm around someone, moving with them, for `time` seconds: clouds, and rain (or hail). A new one takes over from the last. */
  storm(around: { x: number; z: number }, r: number, time: number, icy: boolean): void {
    while (this.storms.length) this.endStorm(0);
    const group = new THREE.Group();
    const mats: Storm['mats'] = [];
    const keep = <M extends THREE.Material>(mat: M, opacity: number): M => {
      mats.push({ mat, opacity });
      return mat;
    };
    const color = icy ? 0xbfeaff : 0x4f9fe0;
    const fill = new THREE.Mesh(this.disc, keep(this.paint(icy ? 0xd8f4ff : 0x12355f, 0), icy ? 0.3 : 0.34));
    const rim = new THREE.Mesh(this.ring, keep(this.paint(color, 0), 0.3));
    fill.position.y = 0.06;
    rim.position.y = 0.07;
    fill.scale.set(r, 1, r);
    rim.scale.set(r, 1, r);
    const clouds = new THREE.Group();
    const dark = keep(new THREE.MeshStandardMaterial({ color: icy ? 0x8b9db4 : 0x465068, emissive: icy ? 0xcfeaff : 0x9fc4ff, emissiveIntensity: 0, transparent: true, opacity: 0, roughness: 1, flatShading: true, depthWrite: false }), 0.72);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const d = r * 1.05 * Math.sqrt((i + 2) / 28);
      const puff = new THREE.Mesh(this.puffGeo, dark);
      const s = r * (0.3 - 0.004 * i);
      puff.position.set(Math.cos(a) * d, CLOUD + (i % 3) * 0.4, Math.sin(a) * d);
      puff.scale.set(s, s * 0.38, s);
      puff.userData.size = s;
      clouds.add(puff);
    }
    // Rain leans with the wind; hail is lumps of ice.
    const count = Math.round(r * r * 4);
    const drops: Storm['drops'] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = r * Math.sqrt(Math.random());
      drops.push({ x: Math.cos(a) * d, y: Math.random() * CLOUD, z: Math.sin(a) * d, v: (icy ? 10 : 16) * (0.8 + Math.random() * 0.4) });
    }
    const geo = icy ? new THREE.IcosahedronGeometry(0.11, 0) : new THREE.BoxGeometry(0.045, 0.95, 0.045).rotateZ(0.16);
    const rain = new THREE.InstancedMesh(geo, keep(new THREE.MeshBasicMaterial({ color: icy ? 0xffffff : 0xb4defc, transparent: true, opacity: 0, depthWrite: false }), icy ? 0.95 : 0.7), count);
    rain.frustumCulled = false;
    group.add(fill, rim, clouds, rain);
    this.group.add(group);
    this.storms.push({ group, rain, dark, flash: 0.4, clouds, drops, mats, t: 0, time, around, r });
  }

  /** Ice around someone of radius `r`, for `time` seconds. */
  freeze(x: number, z: number, r: number, time: number): void {
    const mesh = new THREE.Mesh(this.iceGeo, this.iceMat);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = x + z;
    mesh.scale.setScalar(Math.max(0.7, r * 1.15));
    this.group.add(mesh);
    this.ices.push({ mesh, t: time });
  }

  private updateWater(dt: number, eye: THREE.Vector3): void {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.update(dt);
      if (w.done) this.endWave(i);
    }
    for (let i = this.ices.length - 1; i >= 0; i--) {
      const f = this.ices[i];
      if ((f.t -= dt) > 0) continue;
      this.group.remove(f.mesh);
      this.ices.splice(i, 1);
    }
    for (let i = this.storms.length - 1; i >= 0; i--) {
      const s = this.storms[i];
      s.t += dt;
      const show = Math.min(1, s.t * 3, Math.max(0, (s.time + 0.5 - s.t) * 2));
      for (const m of s.mats) m.mat.opacity = m.opacity * show;
      s.group.position.set(s.around.x, 0, s.around.z);
      // Only the clouds beyond the hero: the near ones would hide everything from the camera.
      const [ex, ez] = [eye.x - s.around.x, eye.z - s.around.z];
      const el = Math.hypot(ex, ez) || 1;
      for (const puff of s.clouds.children) {
        const near = (puff.position.x * ex + puff.position.z * ez) / el / s.r; // -1 far side … 1 the camera's
        const k = Math.max(0, Math.min(1, (-0.15 - near) * 4)) * (1 + 0.06 * Math.sin(s.t * 2.2 + puff.position.x * 3));
        puff.visible = k > 0.01;
        puff.scale.set(puff.userData.size * k, puff.userData.size * 0.38 * k, puff.userData.size * k);
      }
      if ((s.flash -= dt) < 0) s.flash = 0.7 + Math.random();
      s.dark.emissiveIntensity = s.flash < 0.12 ? 0.9 : 0;
      s.rain.rotation.y += dt * 0.5;
      s.drops.forEach((d, j) => {
        d.y -= d.v * dt;
        if (d.y < 0) d.y += CLOUD;
        s.rain.setMatrixAt(j, this.m.makeTranslation(d.x, d.y, d.z));
      });
      s.rain.instanceMatrix.needsUpdate = true;
      if (s.t > s.time + 0.5) this.endStorm(i);
    }
  }

  private endWave(i: number): void {
    const [w] = this.waves.splice(i, 1);
    this.group.remove(w.group);
    w.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.InstancedMesh) o.dispose();
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }

  private endStorm(i: number): void {
    const [s] = this.storms.splice(i, 1);
    this.group.remove(s.group);
    s.rain.geometry.dispose();
    s.rain.dispose();
    for (const m of s.mats) m.mat.dispose();
  }

  /** A ribbon of wind through `points`, `width` tall, fading out at both ends. */
  private ribbon(points: THREE.Vector3[], width: number, mat: THREE.Material): THREE.Mesh {
    const at: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    points.forEach((p, i) => {
      const k = Math.sin((Math.PI * i) / (points.length - 1));
      at.push(p.x, p.y - (width * k) / 2, p.z, p.x, p.y + (width * k) / 2, p.z);
      colors.push(1, 1, 1, k, 1, 1, 1, k * 0.35);
      const o = i * 2;
      if (i) index.push(o - 2, o - 1, o, o - 1, o + 1, o);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geo.setIndex(index);
    return new THREE.Mesh(geo, mat);
  }

  private wind(opacity: number): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({ color: 0xe9fff6, vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  }

  private blow(group: THREE.Group, life: number, move: (t: number) => void): void {
    this.group.add(group);
    this.winds.push({ group, t: 0, life, move });
    move(0);
  }

  /** A blast of wind from (x, z) towards `heading`, `reach` long: crescents rushing outwards, and dust along the ground. */
  gust(x: number, z: number, heading: number, reach: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = heading;
    const arc = SPELL_VALUES.gust.arc;
    const parts = Array.from({ length: 12 }, (_, i) => {
      const mat = this.wind(0);
      const wide = i % 3 === 0; // the fronts; the others are shorter wisps between them
      const mid = wide ? 0 : (Math.random() - 0.5) * arc * 1.2;
      const half = wide ? arc : arc * 0.35;
      const mesh = this.ribbon(Array.from({ length: 21 }, (_, j) => new THREE.Vector3(Math.sin(mid + ((j / 10) - 1) * half), 0, Math.cos(mid + ((j / 10) - 1) * half))), wide ? 1.9 : 0.6, mat);
      mesh.position.y = wide ? 0.95 : 0.3 + Math.random() * 1.6;
      group.add(mesh);
      return { mesh, mat, wait: i * 0.028, peak: wide ? 0.95 : 0.75 };
    });
    // Streaks racing out over the ground, lying flat (from behind, an upright one would be a hair).
    const streaks = Array.from({ length: 13 }, (_, i) => {
      const mat = this.wind(0);
      const mesh = this.ribbon(Array.from({ length: 9 }, (_, j) => new THREE.Vector3(0, 0, j / 8)), 0.34, mat);
      mesh.geometry.rotateZ(Math.PI / 2);
      mesh.rotation.y = arc * (i / 6 - 1) * 0.92;
      mesh.position.y = 0.15 + (i % 3) * 0.45;
      group.add(mesh);
      return { mesh, mat, wait: (i % 4) * 0.035, long: reach * (0.35 + 0.2 * Math.random()) };
    });
    this.blow(group, 0.62, (t) => {
      for (const p of parts) {
        const k = Math.max(0, Math.min(1, (t - p.wait) / 0.36));
        const r = 0.5 + (reach - 0.5) * (1 - (1 - k) ** 2);
        p.mesh.scale.set(r, 1, r);
        p.mat.opacity = p.peak * Math.min(1, k * 6) * (1 - k ** 5);
      }
      for (const s of streaks) {
        const k = Math.max(0, Math.min(1, (t - s.wait) / 0.4));
        const from = 0.6 + (reach - s.long - 0.2) * (1 - (1 - k) ** 2);
        s.mesh.scale.z = s.long;
        const a = s.mesh.rotation.y;
        s.mesh.position.x = Math.sin(a) * from;
        s.mesh.position.z = Math.cos(a) * from;
        s.mat.opacity = Math.min(1, k * 8) * (1 - k ** 4);
      }
    });
  }

  /** Steam bursts from (x, z) towards `heading`, `reach` long, `arc` either side: white clouds that swell and thin out. */
  steam(x: number, z: number, heading: number, reach: number, arc: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = heading;
    const puffs = Array.from({ length: 46 }, (_, i) => {
      const mat = new THREE.SpriteMaterial({ map: glowTexture(), color: i % 4 ? 0xf6f3ee : 0xffd9a8, transparent: true, depthWrite: false, opacity: 0 });
      const m = new THREE.Sprite(mat);
      const a = (Math.random() * 2 - 1) * arc;
      group.add(m);
      return { m, mat, a, far: reach * (0.35 + 0.65 * Math.random()), wait: (i % 10) * 0.022, y: 0.5 + Math.random() * 0.9, size: 1.7 + Math.random() * 1.5 };
    });
    this.blow(group, 1.05, (t) => {
      for (const p of puffs) {
        const k = Math.max(0, Math.min(1, (t - p.wait) / 0.8));
        const r = 0.7 + (p.far - 0.7) * (1 - (1 - k) ** 3);
        p.m.position.set(Math.sin(p.a) * r, p.y + k * 0.9, Math.cos(p.a) * r);
        p.m.scale.setScalar(p.size * (0.35 + 1.1 * k));
        p.mat.opacity = 0.7 * Math.min(1, k * 9) * (1 - k) ** 0.8;
      }
    });
  }

  /** Rock Wall `id`: jagged rocks bursting up at these spots, standing for `time` seconds. */
  rockWall(id: number, at: readonly { x: number; z: number }[], time: number): void {
    const group = new THREE.Group();
    const rocks = at.map((p, i) => {
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      const tall = 1.9 + 0.5 * Math.abs(Math.sin(i * 2.7 + p.x));
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(this.slabGeo, k ? this.slabDark : this.slabMat);
        const s = k ? 0.42 : 0.62;
        m.scale.set(s, tall * (k === 0 ? 0.62 : k === 1 ? 0.42 : 0.3), s);
        m.position.set(k ? (k === 1 ? 0.35 : -0.3) : 0, tall * (k ? 0.22 : 0.42), k ? (k === 1 ? 0.3 : -0.36) : 0);
        m.rotation.set(k * 0.16, i * 1.7 + k * 2.1, (k - 0.5) * 0.2 + Math.sin(i * 3.1) * 0.08);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      group.add(g);
      return g;
    });
    const mid = (at.length - 1) / 2;
    const wall = { group, t: 0, life: time + 0.4, move: (t: number) => {
      rocks.forEach((g, i) => {
        const k = Math.max(0, Math.min(1, (t - Math.abs(i - mid) * 0.018) / 0.16));
        const sink = Math.max(0, (t - time) / 0.4);
        g.position.y = -2.6 * (1 - k) ** 2 + 0.18 * Math.sin(k * Math.PI) - 2.6 * sink * sink;
      });
    } };
    this.group.add(group);
    this.winds.push(wall);
    this.walls.set(id, wall);
    wall.move(0);
    for (const p of at) this.debris(p.x, p.z, 3, 3.2);
  }

  /** The ground breaks open from (x, z) towards `heading`, for `length` metres: slabs tip up along it, then sink back. */
  crack(x: number, z: number, heading: number, length: number): void {
    const group = new THREE.Group();
    const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
    const slabs: { m: THREE.Mesh; at: number; tall: number }[] = [];
    const n = Math.round(length * 2.2);
    for (let i = 0; i < n; i++) {
      const at = 0.7 + (i / n) * (length - 0.7);
      const k = i % 2 ? 1 : -1;
      const wave = Math.sin(i * 2.3 + x) * 0.16;
      const out = k * (0.26 + 0.16 * Math.abs(Math.sin(i * 1.7))) + wave;
      const s = 0.3 + 0.16 * Math.abs(Math.sin(i * 3.1 + z));
      const m = new THREE.Mesh(this.slabGeo, i % 3 ? this.slabMat : this.slabDark);
      m.position.set(x + dx * at + dz * out, -1, z + dz * at - dx * out);
      // Turned along the crack, tipped away from it.
      m.rotation.set(0.25 * Math.sin(i * 4.1), heading, -k * (0.45 + 0.2 * Math.sin(i * 1.3)), 'YXZ');
      m.scale.set(s * 0.6, s * 1.35, s * 1.1);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      slabs.push({ m, at: at / SKILL_VALUES.quake.speed, tall: s });
    }
    this.group.add(group);
    const time = 1.5;
    const wind = { group, t: 0, life: time + 0.6, move: (t: number) => {
      for (const { m, at, tall } of slabs) {
        const up = Math.max(0, Math.min(1, (t - at) / 0.1));
        const sink = Math.max(0, Math.min(1, (t - time) / 0.5));
        m.visible = up > 0;
        m.position.y = tall * (0.25 + 0.35 * Math.sin(up * Math.PI)) - 1.4 * (1 - up) - 1.6 * sink * sink;
      }
    } };
    this.winds.push(wind);
    wind.move(0);
    for (let d = 1; d < length; d += 1.6) this.debris(x + dx * d, z + dz * d, 3, 3.4);
  }

  /** A wall broken by a boss. */
  smashWall(id: number): void {
    const wall = this.walls.get(id);
    const i = wall ? this.winds.indexOf(wall) : -1;
    if (i < 0) return;
    for (const g of wall!.group.children) this.debris(g.position.x, g.position.z, 6, 5.5);
    this.endWind(i);
  }

  /** Chunks of rock flying up from (x, z), landing and gone. */
  private debris(x: number, z: number, n: number, speed: number): void {
    const group = new THREE.Group();
    const bits = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(this.slabGeo, Math.random() < 0.5 ? this.slabMat : this.slabDark);
      const a = Math.random() * Math.PI * 2;
      const size = 0.09 + Math.random() * 0.17;
      group.add(m);
      return { m, size, vx: Math.cos(a) * speed * (0.3 + Math.random() * 0.6), vz: Math.sin(a) * speed * (0.3 + Math.random() * 0.6), vy: speed * (0.7 + Math.random() * 0.6), spin: Math.random() * 9 };
    });
    group.position.set(x, 0, z);
    this.blow(group, 0.95, (t) => {
      for (const b of bits) {
        b.m.position.set(b.vx * t, Math.max(0.06, 0.8 + b.vy * t - 11 * t * t), b.vz * t);
        b.m.rotation.set(b.spin * t, b.spin * t * 0.7, 0);
        b.m.scale.setScalar(b.size * Math.min(1, (0.95 - t) * 5));
      }
    });
  }

  /** Stone of size `r` goes to pieces. */
  shatter(x: number, z: number, r: number): void {
    this.debris(x, z, Math.round(9 + r * 6), 4.5 + r);
  }

  /** A grey wave over the ground, and all it passes turns to stone. */
  petrify(x: number, z: number, r: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const [fillMat, rimMat, backMat] = [this.paint(0x8f887c, 0), this.paint(0xe6d9bd, 0), this.paint(0xb49c74, 0)];
    const fill = new THREE.Mesh(this.disc, fillMat);
    const rim = new THREE.Mesh(this.ring, rimMat);
    const back = new THREE.Mesh(this.ring, backMat);
    fill.position.y = 0.06;
    rim.position.y = 0.09;
    back.position.y = 0.08;
    group.add(fill, rim, back);
    this.blow(group, 1.1, (t) => {
      const k = Math.min(1, t / 0.35);
      const now = Math.max(0.01, r * (1 - (1 - k) ** 2));
      fill.scale.set(now, 1, now);
      rim.scale.set(now, 1, now);
      back.scale.set(now * 0.86, 1, now * 0.86);
      const out = 1 - Math.max(0, (t - 0.35) / 0.75);
      fillMat.opacity = 0.5 * out;
      rimMat.opacity = 0.95 * out;
      backMat.opacity = 0.7 * out;
    });
  }

  /** Light bursts out of (x, z), `r` metres all round. */
  flash(x: number, z: number, r: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const [fillMat, rimMat, rayMat] = [this.paint(0xffdc5a, 0), this.paint(0xffc93a, 0), this.paint(0xfff0a0, 0)];
    const fill = new THREE.Mesh(this.disc, fillMat);
    const rim = new THREE.Mesh(this.ring, rimMat);
    fill.position.y = 0.07;
    rim.position.y = 0.1;
    const rays = this.rays(16, rayMat);
    rays.position.y = 1.1;
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff6c8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    orb.position.y = 1.2;
    group.add(fill, rim, rays, orb);
    this.blow(group, 0.7, (t) => {
      const k = Math.min(1, t / 0.16);
      const now = Math.max(0.01, r * (1 - (1 - k) ** 2));
      const out = 1 - Math.max(0, (t - 0.12) / 0.58);
      fill.scale.set(now, 1, now);
      rim.scale.set(now, 1, now);
      rays.scale.set(now, now * 0.5, now);
      rays.rotation.y = t * 0.6;
      orb.scale.setScalar(r * 1.3 * (0.4 + 0.6 * k));
      fillMat.opacity = 0.5 * out ** 2;
      rimMat.opacity = 0.95 * out;
      rayMat.opacity = 0.75 * out ** 1.5;
      orb.material.opacity = out ** 2;
    });
  }

  /** Back from the dead at (x, z): a pillar of light, and a wave of it `r` metres out. */
  revive(x: number, z: number, r: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const [coreMat, haloMat, fillMat, rimMat, rayMat] = [this.glow(0xfff6cc, 0), this.glow(0xffcf5a, 0), this.paint(0xffd450, 0), this.paint(0xffcf3a, 0), this.paint(0xfff0a0, 0)];
    const tube = (wide: number, mat: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(wide, wide * 1.25, 12, 20, 1, true).translate(0, 6, 0), mat);
    const [core, halo] = [tube(0.55, coreMat), tube(1.15, haloMat)];
    const fill = new THREE.Mesh(this.disc, fillMat);
    const rim = new THREE.Mesh(this.ring, rimMat);
    fill.position.y = 0.07;
    rim.position.y = 0.1;
    const rays = this.rays(12, rayMat);
    rays.position.y = 0.5;
    group.add(core, halo, fill, rim, rays);
    this.blow(group, 1.5, (t) => {
      const k = Math.min(1, t / 0.3);
      const now = Math.max(0.01, r * (1 - (1 - k) ** 2));
      const out = 1 - Math.max(0, (t - 0.3) / 1.2);
      for (const m of [core, halo]) m.scale.set(out, Math.min(1, t * 8), out);
      coreMat.opacity = 0.75 * out;
      haloMat.opacity = 0.4 * out;
      fill.scale.set(now, 1, now);
      rim.scale.set(now, 1, now);
      rays.scale.set(now, now * 0.35, now);
      rays.rotation.y = t * 0.8;
      fillMat.opacity = 0.45 * out ** 2;
      rimMat.opacity = 0.95 * out;
      rayMat.opacity = 0.7 * out ** 2;
    });
  }

  /** A dome of raw mana swells out of (x, z) to `r` metres and bursts. */
  manaBlast(x: number, z: number, r: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const [domeMat, netMat, fillMat, rimMat, backMat, rayMat] = [this.paint(0x3f7dff, 0), this.glow(0x9fd0ff, 0), this.paint(0x3a5cff, 0), this.paint(0xbfe2ff, 0), this.paint(0x8a5cff, 0), this.paint(0x9fd4ff, 0)];
    netMat.wireframe = true;
    const half = new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2);
    const dome = new THREE.Mesh(half, domeMat);
    const net = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), netMat);
    const fill = new THREE.Mesh(this.disc, fillMat);
    const rim = new THREE.Mesh(this.ring, rimMat);
    const back = new THREE.Mesh(this.ring, backMat);
    const rays = this.rays(18, rayMat);
    fill.position.y = 0.07;
    rim.position.y = 0.11;
    back.position.y = 0.09;
    rays.position.y = 0.8;
    group.add(dome, net, fill, rim, back, rays);
    this.blow(group, 0.95, (t) => {
      const k = Math.min(1, t / 0.28);
      const now = Math.max(0.01, r * (1 - (1 - k) ** 3));
      const out = 1 - Math.max(0, (t - 0.2) / 0.75);
      dome.scale.set(now, now * 0.62, now);
      net.scale.set(now * 1.01, now * 0.63, now * 1.01);
      net.rotation.y = t * 1.5;
      fill.scale.set(now, 1, now);
      rim.scale.set(now, 1, now);
      const inner = now * (0.55 + 0.35 * k);
      back.scale.set(inner, 1, inner);
      rays.scale.set(now * 1.05, now * 0.4, now * 1.05);
      rays.rotation.y = -t * 0.7;
      domeMat.opacity = 0.34 * out ** 2;
      netMat.opacity = 0.5 * out ** 2;
      fillMat.opacity = 0.42 * out ** 2;
      rimMat.opacity = 0.95 * out;
      backMat.opacity = 0.85 * out;
      rayMat.opacity = 0.7 * out ** 1.5;
    });
  }

  /** Claws tear across the front of (x, z), facing `yaw`: three curved gashes, `reach` metres out, `arc` radians either side. */
  claws(x: number, z: number, yaw: number, reach: number, arc: number, side: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    const parts = [0, 1, 2].map((i) => {
      const mat = this.paint(i === 1 ? 0xfff6e0 : 0xffc27a, 0);
      const r = reach * (0.62 + i * 0.17);
      const n = 26;
      const at: number[] = [];
      const index: number[] = [];
      for (let k = 0; k <= n; k++) {
        const a = (k / n - 0.5) * 2 * arc * side;
        const w = 0.16 * Math.sin((k / n) * Math.PI) ** 0.7;
        for (const q of [r - w, r + w]) at.push(Math.sin(a) * q, 0, Math.cos(a) * q);
        if (k < n) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geo.setIndex(index);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 1.35 - i * 0.22;
      group.add(mesh);
      return { mat, geo, all: index.length };
    });
    this.blow(group, 0.42, (t) => {
      const k = Math.min(1, t / 0.13);
      const out = 1 - Math.max(0, (t - 0.13) / 0.29);
      for (const p of parts) {
        p.geo.setDrawRange(0, Math.floor((p.all * k) / 6) * 6);
        p.mat.opacity = 0.95 * out;
      }
    });
  }

  /** A beast's roar rolls out of (x, z) in three rings, r metres. */
  roar(x: number, z: number, r: number, color: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const rings = [0, 1, 2].map((i) => {
      const mat = this.paint(color, 0);
      const mesh = new THREE.Mesh(this.ring, mat);
      mesh.position.y = 0.1 + i * 0.03;
      group.add(mesh);
      return { mat, mesh, at: i * 0.13 };
    });
    const fillMat = this.paint(color, 0);
    const fill = new THREE.Mesh(this.disc, fillMat);
    fill.position.y = 0.07;
    group.add(fill);
    this.blow(group, 0.95, (t) => {
      for (const w of rings) {
        const k = Math.max(0, Math.min(1, (t - w.at) / 0.6));
        const now = Math.max(0.01, r * (1 - (1 - k) ** 2));
        w.mesh.scale.set(now, 1, now);
        w.mat.opacity = k > 0 ? 0.95 * (1 - k ** 3) : 0;
      }
      const k = Math.min(1, t / 0.6);
      const now = Math.max(0.01, r * (1 - (1 - k) ** 2));
      fill.scale.set(now, 1, now);
      fillMat.opacity = 0.28 * (1 - t / 0.95);
    });
  }

  /** The Mage is gone from (x, z), and there at (x2, z2): a violet streak, a ring closing and one opening. */
  blink(x: number, z: number, x2: number, z2: number): void {
    const group = new THREE.Group();
    const [streakMat, inMat, outMat] = [this.paint(0x9a4dff, 0), this.paint(0x9a5cff, 0), this.paint(0xc79bff, 0)];
    const long = Math.hypot(x2 - x, z2 - z);
    // Five thin wisps at different heights, pointed at the end they started from.
    const wisp = new THREE.BufferGeometry();
    wisp.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, 0, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
    const wisps = [[0, 0, 0.3], [0.32, 0.35, 0.14], [-0.3, 0.55, 0.12], [-0.28, -0.4, 0.16], [0.26, -0.65, 0.1]].map(([wx, wy, wide]) => {
      const m = new THREE.Mesh(wisp, streakMat);
      m.position.set(wx, wy, 0);
      return { m, wide };
    });
    const path = new THREE.Group();
    path.add(...wisps.map((w) => w.m));
    path.position.set(x, 1.1, z);
    path.rotation.y = Math.atan2(x2 - x, z2 - z);
    const [closing, opening] = [new THREE.Mesh(this.ring, inMat), new THREE.Mesh(this.ring, outMat)];
    closing.position.set(x, 0.09, z);
    opening.position.set(x2, 0.09, z2);
    const puffs = [x, x2].map((px, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xb880ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.position.set(px, 1.1, i ? z2 : z);
      group.add(s);
      return s;
    });
    group.add(path, closing, opening);
    this.blow(group, 0.45, (t) => {
      const k = t / 0.45;
      // The streak runs after the hero: its tail catches up.
      const tail = Math.min(1, k * 1.6);
      for (const { m, wide } of wisps) {
        m.position.z = long * tail;
        m.scale.set(wide, wide, Math.max(0.01, long * (1 - tail)));
      }
      streakMat.opacity = 0.75 * (1 - k);
      const shut = 1.5 * (1 - k) + 0.01;
      closing.scale.set(shut, 1, shut);
      inMat.opacity = 0.9 * (1 - k);
      const wide = 0.3 + 1.3 * Math.sqrt(k);
      opening.scale.set(wide, 1, wide);
      outMat.opacity = 0.95 * (1 - k);
      puffs.forEach((s, i) => {
        s.scale.setScalar(i ? 1.9 * (1 - k * 0.5) : 1.9 * (1 - k));
        s.material.opacity = 1 - k;
      });
    });
  }

  /** `n` thin rays from the middle, 1 long, some leaning up. */
  private rays(n: number, mat: THREE.Material): THREE.Mesh {
    const at: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const long = i % 2 ? 0.98 : 0.7;
      const up = i % 2 ? 0 : 0.7;
      for (const [r, off, y] of [[0.12, 0, 0.05], [long, 0.045, up], [long, -0.045, up]]) at.push(Math.cos(a + off) * r, y, Math.sin(a + off) * r);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    return new THREE.Mesh(geo, mat);
  }

  /** The wind goes up in spirals all round (x, z) for `time` seconds, then comes down in one blow. */
  skyDrop(x: number, z: number, r: number, time: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const mat = this.wind(0);
    const spin = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const from = (i / 12) * Math.PI * 2;
      const out = r * (i % 3 === 0 ? 0.96 : i % 3 === 1 ? 0.7 : 0.45);
      const low = (i % 4) * 0.45;
      spin.add(this.ribbon(Array.from({ length: 25 }, (_, j) => new THREE.Vector3(Math.cos(from + (j / 24) * 2.1) * out, 0.15 + low + (j / 24) * 3.6, Math.sin(from + (j / 24) * 2.1) * out)), 0.5, mat));
    }
    const floor = this.paint(0xdff7ec, 0);
    const fill = new THREE.Mesh(this.disc, floor);
    fill.position.y = 0.06;
    fill.scale.set(r, 1, r);
    const rimMat = this.paint(0xeafff6, 0);
    const rim = new THREE.Mesh(this.ring, rimMat);
    rim.position.y = 0.08;
    group.add(spin, fill, rim);
    this.blow(group, time + 0.5, (t) => {
      const down = Math.max(0, t - (time - 0.14)); // the blow itself
      spin.rotation.y = -t * 5;
      spin.scale.y = Math.max(0.02, Math.min(1, t * 3) * (1 - down / 0.14));
      mat.opacity = 0.85 * Math.min(1, t * 5) * (down > 0.14 ? 0 : 1);
      const after = Math.max(0, t - time) / 0.5;
      floor.opacity = t < time ? 0.16 * Math.min(1, t * 4) : 0.4 * (1 - after);
      const wide = r * (t < time ? 1 : 0.35 + 0.8 * Math.sqrt(after));
      rim.scale.set(wide, 1, wide);
      rimMat.opacity = t < time ? 0.6 * Math.min(1, t * 4) : 0.95 * (1 - after);
    });
  }

  private endWind(i: number): void {
    const [w] = this.winds.splice(i, 1);
    for (const [id, wall] of this.walls) if (wall === w) this.walls.delete(id);
    this.group.remove(w.group);
    w.group.traverse((o) => {
      if (o instanceof THREE.Sprite) o.material.dispose();
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry !== this.disc && o.geometry !== this.ring && o.geometry !== this.slabGeo) o.geometry.dispose();
      if (o.material !== this.slabMat && o.material !== this.slabDark) (o.material as THREE.Material).dispose();
    });
  }

  /** A bolt of lightning from one foe to another. */
  zap(x: number, z: number, x2: number, z2: number): void {
    const len = Math.hypot(x2 - x, z2 - z) || 1;
    const sx = -(z2 - z) / len;
    const sz = (x2 - x) / len;
    const n = Math.max(4, Math.round(len * 2));
    const at: number[] = [];
    const strip: number[] = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const off = i && i < n ? (Math.random() - 0.5) * 0.9 : 0;
      const y = 1.2 + (i && i < n ? (Math.random() - 0.5) * 0.7 : 0);
      const w = 0.09;
      const cx = x + (x2 - x) * k + sx * off;
      const cz = z + (z2 - z) * k + sz * off;
      at.push(cx + sx * w, y + w, cz + sz * w, cx - sx * w, y - w, cz - sz * w);
      if (i) strip.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setIndex(strip);
    const mesh = new THREE.Mesh(geo, this.glow(0xfff6a0, 1));
    this.group.add(mesh);
    this.bolts.push({ mesh, t: 0, life: 0.25 });
  }

  /** Lightning from the sky on (x, z); `big`: a thick bolt with branches, its light on the ground. */
  strike(x: number, z: number, big: boolean): void {
    const at: number[] = [];
    const index: number[] = [];
    // A jagged ribbon from one point to another, seen from every side (two crossed strips).
    const ribbon = (from: THREE.Vector3, to: THREE.Vector3, width: number, jag: number): THREE.Vector3[] => {
      const n = Math.max(3, Math.round(from.distanceTo(to) * 1.1));
      const points = Array.from({ length: n + 1 }, (_, i) => {
        const p = from.clone().lerp(to, i / n);
        if (i && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag * 0.4, (Math.random() - 0.5) * jag));
        return p;
      });
      for (const [ax, az] of [[1, 0], [0, 1]]) {
        const first = at.length / 3;
        points.forEach((p, i) => {
          const w = width * (1 - (0.55 * i) / n);
          at.push(p.x - ax * w, p.y, p.z - az * w, p.x + ax * w, p.y, p.z + az * w);
          const o = first + i * 2;
          if (i) index.push(o - 2, o - 1, o, o - 1, o + 1, o);
        });
      }
      return points;
    };
    const top = new THREE.Vector3(x + (big ? 2.5 : 0.8) * (Math.random() - 0.5) * 2, big ? 17 : 5.5, z - (big ? 2 : 0.4));
    const trunk = ribbon(top, new THREE.Vector3(x, 0.1, z), big ? 0.34 : 0.08, big ? 1.5 : 0.7);
    if (big)
      for (let i = 0; i < 5; i++) {
        const p = trunk[2 + Math.floor(Math.random() * (trunk.length - 5))];
        ribbon(p, p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, -2 - Math.random() * 2.5, (Math.random() - 0.5) * 7)), 0.1, 0.8);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setIndex(index);
    const add = (g: THREE.BufferGeometry, mat: THREE.MeshBasicMaterial, life: number) => {
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.bolts.push({ mesh, t: 0, life });
    };
    add(geo, this.glow(big ? 0xfffbe0 : 0xfff6a0, 1), big ? 0.45 : 0.2);
    if (!big) return;
    const light = this.glow(0xffe97a, 1);
    light.map = glowTexture();
    add(new THREE.PlaneGeometry(12, 12, 8, 8).rotateX(-Math.PI / 2).translate(x, 0.08, z), light, 0.4);
  }

  clear(): void {
    for (const b of this.bolts) b.t = b.life;
    while (this.waves.length) this.endWave(0);
    while (this.winds.length) this.endWind(0);
    while (this.storms.length) this.endStorm(0);
    for (const f of this.ices.splice(0)) this.group.remove(f.mesh);
    this.setAim(null);
    this.setCharge(null);
    while (this.falls.length) this.drop(0);
  }

  private drop(i: number): void {
    const f = this.falls[i];
    this.group.remove(f.group);
    f.group.traverse((o) => {
      if (o instanceof THREE.Sprite || (o instanceof THREE.Mesh && o.material !== this.rockMat)) (o.material as THREE.Material).dispose();
    });
    this.falls.splice(i, 1);
  }

  /** `eye`: where the camera is. */
  update(dt: number, eye: THREE.Vector3): void {
    this.marks.rotation.y += dt * 1.6;
    this.updateWater(dt, eye);
    for (let i = this.winds.length - 1; i >= 0; i--) {
      const w = this.winds[i];
      w.t += dt;
      if (w.t < w.life) w.move(w.t);
      else this.endWind(i);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt;
      b.mesh.material.opacity = Math.max(0, 1 - b.t / b.life) * (Math.floor(b.t * 40) % 2 ? 0.6 : 1);
      if (b.t < b.life) continue;
      this.group.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      this.bolts.splice(i, 1);
    }
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      const before = f.t;
      f.t += dt;
      if (f.t < f.time) this.place(f);
      else {
        if (before < f.time) {
          // Down: only the burnt patch is left, cooling.
          f.rock.visible = f.rim.visible = false;
          f.fill.scale.set(f.r, 1, f.r);
          f.fill.material.color.setHex(0x1a0c08);
        }
        f.fill.material.opacity = 0.65 * (1 - (f.t - f.time) / SCORCH);
        if (f.t > f.time + SCORCH) this.drop(i);
      }
    }
  }
}
