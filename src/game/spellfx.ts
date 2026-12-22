import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPELL_VALUES } from './spells';
import { TidalWave } from './teamfx';
import { glowTexture } from '../util/glow';

const FIRE = 0xff6a2a;
/** Where a meteor comes in from, relative to where it lands. */
const FROM = new THREE.Vector3(-15, 11.5, -9);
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
  private readonly m = new THREE.Matrix4();
  private readonly aimMats: THREE.MeshBasicMaterial[] = [];
  private readonly waves: TidalWave[] = [];
  private readonly storms: Storm[] = [];
  private readonly ices: { mesh: THREE.Mesh; t: number }[] = [];
  private readonly iceGeo: THREE.BufferGeometry;
  private readonly iceMat = new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x3a90b8, emissiveIntensity: 0.45, transparent: true, opacity: 0.62, roughness: 0.1, flatShading: true });
  private readonly puffGeo = new THREE.IcosahedronGeometry(1, 1);
  private readonly falls: Fall[] = [];
  private readonly bolts: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number }[] = [];
  private readonly disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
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
    add(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2).translate(x, 0.08, z), light, 0.4);
  }

  clear(): void {
    for (const b of this.bolts) b.t = b.life;
    while (this.waves.length) this.endWave(0);
    while (this.storms.length) this.endStorm(0);
    for (const f of this.ices.splice(0)) this.group.remove(f.mesh);
    this.setAim(null);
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
