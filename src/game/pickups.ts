import { iconIndex } from '../icons';
import { drawIcon } from '../ui/icon';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './combat';
import { POWER_UPS, type PowerUpType } from './powerups';
import { PICKUP_CODES, q, type PickupTuple } from '../net/snapshot';
import { glowTexture } from '../util/glow';
import type { BagEntry, Item, Rarity } from './items';
import { gearCode, gearFromCode, gearModel, gearName, lookOf, potionModel, type GearLook } from './gearModels';
import { PARTS, PART_KINDS, type PartKind } from './spoils';
import { ELEMENT_COLOR, SPELLBOOK, SPELL_KEYS, type SpellKey } from './spells';

const LIFETIME = 14; // power-ups; loot stays until picked up
const BLINK_AT = 3; // seconds left when it starts blinking
const PICKUP_RADIUS = 1.4;
/** Coins fly to whoever comes within this many metres. */
const MAGNET_RADIUS = 3.5;
const MAGNET_SPEED = 14;

/** Anything lying on the floor to pick up: a power-up, or loot (gold, a monster's part, a spell scroll or book). */
export type LootKind = 'gold' | 'book' | `scroll_${SpellKey}` | 'item_common' | 'item_rare' | 'item_epic' | 'potion_health' | 'potion_mana' | 'scrap' | `part_${PartKind}`;
export type PickupKind = PowerUpType | LootKind;

export interface Collected {
  type: PickupKind;
  /** Which collector picked it up (0 the elf, 1 the familiar). */
  by: number;
  /** Gold in a coin pile. */
  amount: number;
  /** The gear or potion itself (host side). */
  payload?: BagEntry;
  x: number;
  z: number;
}

const LOOT_COLORS: Record<LootKind, number> = {
  gold: 0xffc93d,
  book: 0xb78aff,
  item_common: 0xf2ecdc,
  item_rare: 0x5ea8ff,
  item_epic: 0xc77dff,
  potion_health: 0xff2436,
  potion_mana: 0x2a62ff,
  scrap: 0xffb347,
  ...(Object.fromEntries(PART_KINDS.map((k) => [`part_${k}`, PARTS[k].color])) as Record<`part_${PartKind}`, number>),
  ...(Object.fromEntries(SPELL_KEYS.map((k) => [`scroll_${k}`, ELEMENT_COLOR[SPELLBOOK[k].element]])) as Record<`scroll_${SpellKey}`, number>),
};
/** The spell on a scroll. */
export const scrollSpell = (k: PickupKind): SpellKey | null => (k.startsWith('scroll_') ? (k.slice(7) as SpellKey) : null);
/** Which monster's part it is. */
export const partOf = (k: PickupKind): PartKind | null => (k.startsWith('part_') ? (k.slice(5) as PartKind) : null);
/** Little things, which fly to whoever's near. */
const flies = (k: PickupKind) => k === 'gold' || k === 'scrap' || k.startsWith('part_');
const isLoot = (k: PickupKind): k is LootKind => k in LOOT_COLORS;
const colorOf = (k: PickupKind) => (isLoot(k) ? LOOT_COLORS[k] : POWER_UPS[k].color);
const FLOAT_HEIGHT = 1.1;
/** Gear tumbles out of the monster in a hop this long (s) and high (m), and can be taken once it has landed. */
const HOP = { seconds: 0.7, height: 2.3 };
/** Its light, by rarity: how tall the beam is, and how strong. */
const BEAM: Record<Rarity, [height: number, strength: number]> = { common: [1.6, 0.14], rare: [4, 0.3], epic: [6.5, 0.42] };
const rarityOf = (t: PickupKind) => (t.startsWith('item_') ? (t.slice(5) as Rarity) : null);
/** Coins hover lower (they're small). */
const COIN_HEIGHT = 0.45;
const PART_HEIGHT = 0.7;

interface Pickup {
  id: number;
  type: PickupKind;
  amount: number;
  payload?: BagEntry;
  /** Gear: which model. */
  look?: GearLook;
  group: THREE.Group;
  icon: THREE.Object3D;
  /** The parts with a material of their own. */
  own: (THREE.Sprite | THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>)[];
  life: number;
  age: number;
  /** It beats what the hero wears. */
  better?: boolean;
}

/** Power-ups and loot lying about: glowing, spinning icons you walk over to collect. */
export class Pickups {
  readonly group = new THREE.Group();
  private readonly items: Pickup[] = [];
  private nextId = 1;
  private readonly icons: Record<PickupKind, () => THREE.Object3D>;
  /** One of each kind, built when first needed; the ones on the floor are copies sharing its shapes. */
  private readonly made = new Map<PickupKind, THREE.Object3D>();
  /** A beam 1 m tall, fading out to the top. */
  private readonly beamGeo = beamGeometry();
  private readonly sparkGeo = mergeGeometries(Array.from({ length: 5 }, (_, i) => new THREE.OctahedronGeometry(i % 2 ? 0.05 : 0.075, 0).translate(Math.sin(i * 1.257) * 0.95, Math.sin(i * 2.4) * 0.35, Math.cos(i * 1.257) * 0.95)));
  private readonly ringGeo = new THREE.RingGeometry(0.85, 1.2, 32).rotateX(-Math.PI / 2);

  constructor() {
    const mat = (type: PowerUpType) =>
      new THREE.MeshStandardMaterial({
        color: POWER_UPS[type].color,
        emissive: POWER_UPS[type].color,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        flatShading: true,
      });
    const extrude = (shape: THREE.Shape, depth = 0.18) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
      return g.center();
    };

    // Frenzy (multishot): three curved blades in a whirl.
    const frenzyBlade = new THREE.Shape();
    frenzyBlade.moveTo(0, 0);
    frenzyBlade.quadraticCurveTo(0.35, 0.15, 0.55, 0.55);
    frenzyBlade.quadraticCurveTo(0.2, 0.35, -0.08, 0.12);
    frenzyBlade.closePath();
    const frenzyGeo = extrude(frenzyBlade, 0.12);
    const multishot = () => {
      const g = new THREE.Group();
      const m = mat('multishot');
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(frenzyGeo, m);
        b.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.12, Math.sin((i / 3) * Math.PI * 2) * 0.12, 0);
        b.rotation.z = (i / 3) * Math.PI * 2;
        g.add(b);
      }
      return g;
    };

    // Rapid fire: a lightning bolt.
    const bolt = new THREE.Shape();
    bolt.moveTo(0.12, 0.6);
    bolt.lineTo(-0.28, -0.02);
    bolt.lineTo(-0.02, -0.02);
    bolt.lineTo(-0.14, -0.6);
    bolt.lineTo(0.3, 0.1);
    bolt.lineTo(0.04, 0.1);
    bolt.closePath();
    const rapidGeo = extrude(bolt);
    const rapid = () => new THREE.Mesh(rapidGeo, mat('rapid'));

    // Might (pierce): an eight-pointed burst.
    const burst = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 0.22 : 0.55;
      if (i === 0) burst.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else burst.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    burst.closePath();
    const burstGeo = extrude(burst, 0.16);
    const pierce = () => new THREE.Mesh(burstGeo, mat('pierce'));

    // Swiftness: two chevrons, pointing on.
    const chevron = new THREE.Shape();
    chevron.moveTo(-0.3, 0.35);
    chevron.lineTo(0.05, 0);
    chevron.lineTo(-0.3, -0.35);
    chevron.lineTo(-0.12, -0.35);
    chevron.lineTo(0.23, 0);
    chevron.lineTo(-0.12, 0.35);
    chevron.closePath();
    const chevronGeo = extrude(chevron, 0.14);
    const swift = () => {
      const g = new THREE.Group();
      for (const x of [-0.2, 0.2]) {
        const c = new THREE.Mesh(chevronGeo, mat('swift'));
        c.position.x = x;
        g.add(c);
      }
      return g;
    };

    // Shield: a hexagonal plate with a boss.
    const shieldGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 6).rotateX(Math.PI / 2);
    const bossGeo = new THREE.SphereGeometry(0.14, 8, 6).translate(0, 0, 0.08);
    const shield = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(shieldGeo, mat('shield')), new THREE.Mesh(bossGeo, mat('shield')));
      return g;
    };

    // Heart.
    const h = new THREE.Shape();
    h.moveTo(0, -0.45);
    h.bezierCurveTo(-0.1, -0.35, -0.5, -0.1, -0.5, 0.15);
    h.bezierCurveTo(-0.5, 0.4, -0.2, 0.5, 0, 0.28);
    h.bezierCurveTo(0.2, 0.5, 0.5, 0.4, 0.5, 0.15);
    h.bezierCurveTo(0.5, -0.1, 0.1, -0.35, 0, -0.45);
    const heartGeo = extrude(h, 0.22);
    const heart = () => new THREE.Mesh(heartGeo, mat('heart'));

    // Gold: a little pile of coins.
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc93d, emissive: 0x8a5a00, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.3, flatShading: true });
    const coinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12);
    const gold = () => {
      const g = new THREE.Group();
      [[0, 0, 0, 0], [0.18, 0.07, 0.05, 0.4], [-0.12, 0.13, -0.08, -0.3], [0.02, 0.19, 0.12, 0.8]].forEach(([x, y, z, tilt]) => {
        const c = new THREE.Mesh(coinGeo, goldMat);
        c.position.set(x, y - 0.25, z);
        c.rotation.set(tilt, 0, tilt * 0.5);
        g.add(c);
      });
      return g;
    };
    // Spell book: a purple tome with a glowing rune.
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x5a2e8f, roughness: 0.6, flatShading: true });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf6ead0, flatShading: true });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xe8d4ff });
    const book = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.16), coverMat));
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.12), pageMat);
      pages.position.x = 0.04;
      g.add(pages);
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), runeMat);
      rune.position.z = 0.1;
      rune.scale.z = 0.3;
      g.add(rune);
      return g;
    };

    // Scroll: rolled parchment, tied with a ribbon in its spell's colour.
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xeedcb0, roughness: 0.8, flatShading: true });
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.6, flatShading: true });
    const scroll = (color: number) => () => {
      const g = new THREE.Group();
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.66, 10), paperMat);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), rodMat);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 }));
      g.add(roll, rod, ribbon);
      for (const y of [-0.45, 0.45]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), rodMat);
        knob.position.y = y;
        g.add(knob);
      }
      g.rotation.z = 0.5;
      const turn = new THREE.Group();
      turn.add(g);
      return turn;
    };

    // Scrap: a cogwheel and a bolt.
    const cog = new THREE.Shape();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = i % 4 < 2 ? 0.44 : 0.32;
      if (i) cog.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else cog.moveTo(r, 0);
    }
    cog.closePath();
    cog.holes.push(new THREE.Path().absarc(0, 0, 0.13, 0, Math.PI * 2, true));
    const cogGeo = extrude(cog, 0.1);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0a437, emissive: 0x6a4408, emissiveIntensity: 0.6, roughness: 0.4, flatShading: true });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xa9a7b4, emissive: 0x2c2b33, roughness: 0.4, flatShading: true });
    const scrap = () => {
      const g = new THREE.Group();
      const bolt = new THREE.Group();
      bolt.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), steelMat));
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 6), steelMat);
      nut.position.y = 0.2;
      bolt.add(nut);
      bolt.position.set(0.26, -0.16, 0.18);
      bolt.rotation.z = 0.7;
      g.add(new THREE.Mesh(cogGeo, brassMat), bolt);
      return g;
    };

    this.icons = {
      multishot,
      rapid,
      pierce,
      shield,
      heart,
      swift,
      gold,
      book,
      // (Gear has a model for every piece: gearModels.ts.)
      item_common: () => new THREE.Group(),
      item_rare: () => new THREE.Group(),
      item_epic: () => new THREE.Group(),
      potion_health: () => potionModel('health'),
      potion_mana: () => potionModel('mana'),
      scrap,
      ...(Object.fromEntries(PART_KINDS.map((k) => [`part_${k}`, () => partSprite(k)])) as Record<`part_${PartKind}`, () => THREE.Sprite>),
      ...(Object.fromEntries(SPELL_KEYS.map((k) => [`scroll_${k}`, scroll(LOOT_COLORS[`scroll_${k}`])])) as Record<`scroll_${SpellKey}`, () => THREE.Group>),
    };
  }

  /** Is there gear or a potion lying within `r` m of `p`? */
  bagLootNear(p: Point, r: number): boolean {
    return this.items.some((it) => (it.type.startsWith('item_') || it.type.startsWith('potion_')) && Math.hypot(it.group.position.x - p.x, it.group.position.z - p.z) < r);
  }

  /** What lies about, for a save (not what vanishes by itself). */
  encode(): { type: PickupKind; x: number; z: number; amount: number; what?: BagEntry }[] {
    return this.items.filter((p) => p.life === Infinity).map((p) => ({ type: p.type, x: p.group.position.x, z: p.group.position.z, amount: p.amount, ...(p.payload ? { what: p.payload } : {}) }));
  }

  /** Power-ups on the floor (loot doesn't count). */
  get count(): number {
    return this.items.filter((p) => !isLoot(p.type)).length;
  }

  /** Puts a pickup on the floor; loot (gold, books) never expires. Returns its id. */
  spawn(type: PickupKind, x: number, z: number, id = this.nextId++, amount = 0, payload?: BagEntry, look: GearLook | null = payload?.kind === 'item' ? lookOf(payload) : null): number {
    const color = colorOf(type);
    const rarity = rarityOf(type);
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    let model = this.made.get(type);
    if (!model) {
      model = this.icons[type]();
      model.scale.setScalar(type === 'gold' ? 0.48 : type === 'scrap' ? 0.8 : type.startsWith('part_') ? 0.95 : type.startsWith('potion_') ? 1 : 1.35); // readable from the default camera distance (coins: small)
      model.traverse((o) => (o.castShadow = true));
      this.made.set(type, model);
    }
    const icon = rarity && look ? gearModel(look, rarity) : model.clone();
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }),
    );
    glow.scale.setScalar(3);
    glow.position.y = FLOAT_HEIGHT;
    const ring = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    ring.position.y = 0.03;
    group.add(icon, glow, ring);
    const own: Pickup['own'] = [glow, ring];
    if (rarity) {
      // (Its own colours show: the light stands behind it and over it.)
      glow.material.opacity = 0.32;
      glow.scale.setScalar(2.4);
      const [height, strength] = BEAM[rarity];
      const beam = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: strength, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }));
      beam.scale.set(rarity === 'epic' ? 1.3 : 1, height, rarity === 'epic' ? 1.3 : 1);
      beam.position.y = 1.75; // (over the piece, so it doesn't wash out its colours)
      group.add(beam);
      own.push(beam);
      if (rarity === 'epic') {
        // Sparks going round it.
        const spark = new THREE.MeshBasicMaterial({ color: 0xf0d8ff });
        const sparks = new THREE.Mesh(this.sparkGeo, spark);
        sparks.name = 'sparks';
        sparks.position.y = FLOAT_HEIGHT;
        group.add(sparks);
        own.push(sparks);
      }
    }
    const spell = scrollSpell(type);
    const text = spell ? `${SPELLBOOK[spell].icon} ${SPELLBOOK[spell].name}` : payload?.kind === 'item' ? payload.name : look ? gearName(look) : '';
    const name = text ? label(text, color) : null;
    if (name) group.add(name);
    group.scale.setScalar(0.01);
    this.group.add(group);
    if (flies(type)) {
      const k = type === 'gold' ? 1 : 1.6;
      if (partOf(type)) glow.material.opacity = 0.3; // (its picture shows)
      glow.scale.setScalar(0.9 * k);
      glow.position.y = COIN_HEIGHT;
      ring.scale.setScalar(0.3 * k);
    }
    if (name) own.push(name);
    this.items.push({ id, type, amount, payload, look: look ?? undefined, group, icon, own, life: isLoot(type) && type !== 'scrap' ? Infinity : LIFETIME, age: 0 });
    return id;
  }

  snapshot(): PickupTuple[] {
    return this.items.map((p) => [p.id, PICKUP_CODES.indexOf(p.type), q(p.group.position.x), q(p.group.position.z), p.group.visible ? (p.better ? 2 : 1) : 0, ...(p.look ? [gearCode(p.look)] : [])] as PickupTuple);
  }

  /** Shows exactly these pickups (familiar's view): creates new ones, removes gone ones, animates. */
  sync(list: readonly PickupTuple[], dt: number, time: number): void {
    const wanted = new Map(list.map((t) => [t[0], t]));
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (wanted.has(this.items[i].id)) continue;
      this.remove(this.items[i]);
      this.items.splice(i, 1);
    }
    for (const [id, code, x, z, visible, look] of list) {
      if (!this.items.some((p) => p.id === id)) this.spawn(PICKUP_CODES[code] ?? 'multishot', x, z, id, 0, undefined, look ? gearFromCode(look) : null);
      const p = this.items.find((it) => it.id === id)!;
      p.group.position.x = x;
      p.group.position.z = z;
      p.age += dt;
      p.group.scale.setScalar(Math.min(1, p.age / 0.25));
      this.float(p, time);
      p.group.visible = visible > 0;
      this.mark(p, visible === 2);
    }
  }

  /** Marks the gear on the ground that beats what's worn: `better` says which. */
  judge(better: (it: Item) => boolean): void {
    for (const p of this.items) if (p.payload?.kind === 'item') this.mark(p, better(p.payload));
  }

  /** ▲ over its name, or not. */
  private mark(p: Pickup, better: boolean): void {
    if (p.better === better) return;
    p.better = better;
    const old = p.own.findIndex((o) => o.name === 'better');
    if (old >= 0) {
      p.group.remove(p.own[old]);
      this.discard(p.own[old]);
      p.own.splice(old, 1);
    }
    const sign = better ? label('▲ Better', 0x87f0be) : null;
    if (!sign) return;
    sign.name = 'better';
    sign.position.y = 3.05;
    sign.visible = false; // (until it has landed: float)
    p.group.add(sign);
    p.own.push(sign);
  }

  /** Bobs and turns; gear first hops out of whatever dropped it, tumbling, and lands with a ring of light. */
  private float(p: Pickup, time: number): void {
    const rest = (p.type.startsWith('part_') ? PART_HEIGHT : flies(p.type) ? COIN_HEIGHT : FLOAT_HEIGHT) + Math.sin(time * 2.4 + p.group.position.x) * 0.15;
    p.icon.position.y = rest;
    p.icon.rotation.y = time * (p.look ? 1.3 : 2);
    if (!p.look) return;
    const t = Math.min(1, p.age / HOP.seconds);
    p.icon.position.y = rest * Math.min(1, t * 2) + Math.sin(t * Math.PI) * HOP.height;
    p.icon.rotation.x = (1 - t) * Math.PI * 2;
    const [glow, ring, beam] = p.own;
    // The light comes on as it lands: the ring runs out from it, the beam shoots up.
    const since = Math.max(0, p.age - HOP.seconds);
    const flare = t < 1 ? 0 : Math.max(0, 1 - since / 0.5);
    ring.scale.setScalar(t < 1 ? 0.01 : 1 + flare * (1 - flare) * 4);
    glow.visible = t >= 1;
    beam.visible = t >= 1;
    beam.scale.y = BEAM[rarityOf(p.type)!][0] * Math.min(1, since / 0.25);
    for (const o of p.own) {
      if (o.name === 'sparks') o.rotation.set(0.25, time * 2.2, 0);
      if (o.name === 'name' || o.name === 'better') o.visible = t >= 1;
    }
  }

  private remove(p: Pickup): void {
    this.group.remove(p.group);
    for (const o of p.own) this.discard(o);
  }

  private discard(o: Pickup['own'][number]): void {
    if (o.material.map !== glowTexture()) o.material.map?.dispose(); // (its name; the glow is everyone's)
    o.material.dispose();
  }

  clear(): void {
    for (const p of this.items) this.remove(p);
    this.items.length = 0;
  }

  /**
   * Animates, expires, and returns what was collected this step: the type, and which of
   * `collectors` (the elf first, then the familiar) touched it.
   */
  /** `canTake`: whether a pickup can be taken now (gear and potions wait while the bag is full). */
  update(dt: number, time: number, collectors: readonly Point[], canTake: (type: PickupKind) => boolean = () => true): Collected[] {
    const collected: Collected[] = [];
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      p.life -= dt;
      const gp = p.group.position;
      if (flies(p.type) && p.age > 0.4) {
        // Coins, parts and scrap fly to whoever's near.
        let best: Point | null = null;
        let bestD = MAGNET_RADIUS;
        for (const c of collectors) {
          const d = Math.hypot(gp.x - c.x, gp.z - c.z);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (best && bestD > 0.01) {
          const step = Math.min(bestD, MAGNET_SPEED * dt);
          gp.x += ((best.x - gp.x) / bestD) * step;
          gp.z += ((best.z - gp.z) / bestD) * step;
        }
      }
      const by = p.age > (p.look ? HOP.seconds : 0.25) && canTake(p.type) ? collectors.findIndex((c) => Math.hypot(gp.x - c.x, gp.z - c.z) < PICKUP_RADIUS) : -1;
      if (by >= 0) {
        collected.push({ type: p.type, by, amount: p.amount, payload: p.payload, x: gp.x, z: gp.z });
        this.remove(p);
        this.items.splice(i, 1);
        continue;
      }
      if (p.life <= 0) {
        this.remove(p);
        this.items.splice(i, 1);
        continue;
      }
      // Pop in, bob and spin; blink faster and faster before vanishing.
      p.group.scale.setScalar(Math.min(1, p.age / 0.25) * (1 + Math.max(0, 0.3 - p.age) * 0.8));
      this.float(p, time);
      p.group.visible = p.life > BLINK_AT || Math.sin(p.life * (22 - p.life * 4)) > -0.3;
    }
    return collected;
  }
}

/** A monster's part: its picture, always facing you. */
function partSprite(k: PartKind): THREE.Sprite {
  const map = typeof document === 'undefined' ? null : new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}art/items/part-${k}.webp`);
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.4 }));
}

function beamGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.2, 0.38, 1, 12, 4, true).translate(0, 0.5, 0);
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill((1 - p.getY(i)) ** 1.4, i * 3, i * 3 + 3);
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** A name floating over a pickup (null without a DOM, in tests). */
function label(full: string, color: number): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  // (A painted icon goes before the words.)
  const icon = iconIndex(full) >= 0 ? full[0] : '';
  const text = icon ? full.slice(1).trim() : full;
  const room = icon ? 58 : 0;
  ctx.font = '800 38px system-ui, sans-serif';
  // (A long name is written smaller.)
  const wide = ctx.measureText(text).width;
  if (wide > 610 - room) ctx.font = `800 ${Math.floor((38 * (610 - room)) / wide)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(12, 8, 16, 0.92)';
  const x = 320 + room / 2;
  ctx.strokeText(text, x, 34);
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillText(text, x, 34);
  const map = new THREE.CanvasTexture(canvas);
  if (icon) drawIcon(ctx, icon, x - Math.min(wide, 610 - room) / 2 - 34, 32, 56, () => (map.needsUpdate = true));
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  s.scale.set(6, 0.6, 1);
  s.position.y = 2.5;
  s.name = 'name';
  s.renderOrder = 9;
  return s;
}
