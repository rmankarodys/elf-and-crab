import { pastBank, RIVER_WIDTH, wading, hammerSpot } from './river';
import { MOUTH } from './lostMine';
import { inRavine, type Bridge } from './bridge';
import { ropeSpot } from './rope';
import { MIST, MIST_DEEP } from './greatBridge';
import { landAt, makeHills, partOf, riverAt, setHills, type Hills } from './hills';
import * as THREE from 'three';
import { setWalkMap, type Circle } from '../game/combat';
import { TILE, type WalkMap } from '../game/walkmap';
import { glowTexture } from '../util/glow';
import { mulberry32 } from '../util/rng';
import { grown } from './natural';
import { Forest, fernGeometry, fernMaterial, someTree, type Tree } from './forest';
import type { Hall, Level, Prop } from './levelgen';
import { MerchantTent, TENT_RADIUS } from './merchant';
import { Kit } from './works';
import { LOOKS } from './merchantLooks';
import { huntersCamp } from './huntersCamp';
import { minersPost } from './minersPost';
import { oldChapel } from './oldChapel';
import { kingsHammer } from './fallenKing';
import { Horizon, type View } from './horizon';
import { riverDock } from './riverDock';
import { dwarfForge } from './dwarfForge';
import { lastWatch } from './lastWatch';
import { ANNEX_LOOKS, annexWorks } from './annexWorks';
import { chestShape, isWild } from './chestShapes';
import { ANNEX_HOMES, annexAt, hasChest, type Annex, type AnnexKind } from './annexes';
import { ForestLife } from './forestLife';
import { magicTrail } from './magicTrail';
import { INSECTS, insectMaterial } from './insects';
import { scatter, type Copy } from './scatter';
import type { OutpostWorks } from './outpostKit';
import { ASH, inWater, onStair, setFloor, type Outpost, type OutpostKind } from './outposts';
import { Folk } from '../player/folk';
import { freeze, refreeze } from '../util/matrices';
import { SHRINE_RADIUS, Shrine } from './shrine';
import { ROOMS, type RoomDef, type RoomFeature } from './rooms';
import { bankGround, bankWork, onBank } from './banks';
import { logBlocks, type Log } from './logs';
import { Hangings } from './hangingVisual';
import { postOf } from './hangings';
import { isReacting } from './reacting';
import { Reacting } from './reactVisual';
import { logGeometry } from './logShapes';
import { byEdge, raised } from './storey';
import { storeyFloor, storeyWork } from './storeyWork';
import { gatehouse, keepTower, planFort, seenFromAfar, watchtower, type FortWork } from './fort';
import { bannerGeometry, boardwalkGeometry, boilerGeometry, carpetGeometry, gantryGeometry, pipesGeometry, throneGeometry, wheelGeometry, worksMaterial } from './works';
import { bankMaterial, basaltMaterial, clearTo, fallingLeaves, groundMaterial, keepFoot, lavaFallMaterial, level, riverMaterial, masonryMaterial, meadowGrass, surfaceUniforms, waterMaterial, type SurfaceUniforms } from './surface';

export const GATE_HALF_WIDTH = 2.2;
const GATE_HEIGHT = 4;
/** What stands in each outpost. */
const OUTPOST_WORKS: Record<OutpostKind, (o: Outpost, seed: number) => OutpostWorks> = {
  hunters: huntersCamp, miners: minersPost, chapel: oldChapel, dock: riverDock, forge: dwarfForge, watch: lastWatch,
};

interface Air { fog: number; near: number; far: number; sun: number; sunColor: number; sky: number }
/** The later outposts have ground, walls and air of their own (the first two are of a piece with their levels). */
const OUTPOST_LAND: Partial<Record<OutpostKind, {
  ground?: { of: 'grass' | 'earth' | 'flagstone'; h: number; s: number; l: number; beyond: number };
  walls?: { style: 'rock' | 'brick' | 'basalt'; h: number; s: number; l: number; high: number };
  air: Air;
}>> = {
  chapel: { ground: { of: 'grass', h: 0.25, s: 0.14, l: 0.25, beyond: 0x1e2836 }, walls: { style: 'rock', h: 0.24, s: 0.07, l: 0.32, high: 3.6 }, air: { fog: 0x33435a, near: 34, far: 98, sun: 2.3, sunColor: 0xc4d6ff, sky: 2.1 } },
  dock: { ground: { of: 'earth', h: 0.09, s: 0.24, l: 0.34, beyond: 0x3f4a50 }, walls: { style: 'rock', h: 0.1, s: 0.1, l: 0.34, high: 4.4 }, air: { fog: 0x5f6678, near: 36, far: 104, sun: 2.4, sunColor: 0xffc9a0, sky: 1.9 } },
  forge: { ground: { of: 'flagstone', h: 0.07, s: 0.12, l: 0.32, beyond: 0x16100e }, walls: { style: 'brick', h: 0.07, s: 0.12, l: 0.34, high: 6 }, air: { fog: 0x2a1c18, near: 30, far: 84, sun: 1.9, sunColor: 0xffc890, sky: 1.7 } },
  watch: { air: { fog: 0x4a2a24, near: 30, far: 92, sun: 1.8, sunColor: 0xffb48a, sky: 1.9 } },
};

/** How deep the gate home lies buried until the Ash King falls (m). */
const GATE_BURIED = 9;
const PILLAR_RADIUS = 1.3;
/** Walls are drawn (and faded) in square chunks of this many tiles. */
const CHUNK = 8;
/** Point lights shared out to the flames nearest the camera's focus. */
const LIGHT_POOL = 8;
/** (In the Flooded Hall, whose water makes everything cost twice.) */
const LIGHT_POOL_WET = 6;
/** …and on a tablet or phone, where every lamp costs on every pixel. */
const LIGHT_POOL_LIGHT = 4;
/** The sun / moon's shadow covers this far around the focus (m). */
const SHADOW_REACH = 34;
/** Where the light comes from, seen from the focus. */
const SUN_FROM = new THREE.Vector3(-24, 31, 14);
const MOON_FROM = new THREE.Vector3(12, 40, 18);
const [sunSide, sunUp, sunAt] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Height of the orc chieftain's stone hall (m). */
const KEEP_HEIGHT = 8;

interface Flame {
  /** Not lit (a cold lamp). */
  off?: boolean;
  sprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  /** Light it gives when it has one of the pooled lights. */
  intensity: number;
  distance: number;
  color: number;
  seed: number;
  flicker: number;
}

/** A chunk of wall (and the woods / rock behind it), faded as one when it hides what you follow. */
interface WallChunk {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  mats: THREE.Material[];
  /** Shown while it fades (`frontOf`). */
  fronts?: THREE.Mesh[];
  opacity: number;
}

interface Fadeable {
  obj: THREE.Object3D;
  mats: THREE.Material[];
  opacity: number;
}

/**
 * One level of the dungeon, drawn from its generated Level and its theme (RoomDef): one painted ground
 * (surface.ts), walls (brick, or hedges and woods outdoors) round the halls and corridors, the props (trees,
 * pillars, crystals, braziers, lava…), the exit door, torches and lights. The sun / moon's shadow
 * and a small pool of point lights follow the camera's focus, so a big level stays fast.
 * dispose() frees it all.
 */
interface ForestLists {
  trees: Tree[];
  trunks: THREE.Matrix4[];
  trunkColors: THREE.Color[];
  bushes: THREE.Matrix4[];
  bushColors: THREE.Color[];
  flowers: THREE.Matrix4[];
  flowerColors: THREE.Color[];
  rocks: THREE.Matrix4[];
  rockColors: THREE.Color[];
}

/** A lump of packed earth and stone, broken off rough: for the walls of caves. */
function crag(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // (The same for every copy of a corner, so it stays closed.) Ledges, and a rough face.
    const k = 1 + 0.13 * Math.sin(x * 5.3 + z * 2.1) + 0.11 * Math.sin(z * 6.1 - y * 3.7) + 0.09 * Math.sin(y * 11 + x * 3) + 0.05 * Math.sin(x * 17 + y * 13 + z * 19);
    p.setXYZ(i, x * k, y * (0.92 + 0.08 * k), z * k);
  }
  return g;
}

const fq = new THREE.Quaternion();
const fe = new THREE.Euler();
const fv = new THREE.Vector3();
const fs = new THREE.Vector3();
const hsl = (h: number, s: number, l: number) => new THREE.Color().setHSL(h, s, l);

/**
 * One tile of a thicket or the Woodland's edge, `d` tiles from open ground: trees (forest.ts) over
 * undergrowth — bushes (some flowering, some turning), mossy boulders and fallen logs — thick at
 * the edge, trees further in.
 */
function forestTile(rng: () => number, d: number, x: number, z: number, o: ForestLists): void {
  const at = (spread: number) => [x + (rng() - 0.5) * spread, z + (rng() - 0.5) * spread] as const;
  // Trees: now and then right at the edge, mostly further in.
  if (rng() < (d === 1 ? 0.3 : d === 2 ? 0.5 : 0.4)) {
    const [tx, tz] = at(1.4);
    o.trees.push(someTree(rng, tx, tz));
  }
  // Undergrowth: thick along the edge, thinning further in.
  const bushes = d === 1 ? 2 + Math.floor(rng() * 2) : d === 2 ? (rng() < 0.6 ? 1 : 0) : rng() < 0.25 ? 1 : 0;
  for (let b = 0; b < bushes; b++) {
    const [bx, bz] = at(1.8);
    const look = rng();
    const color =
      look < 0.16 ? hsl(0.07 + rng() * 0.05, 0.6, 0.38) // turning
      : look < 0.3 ? hsl(0.17 + rng() * 0.03, 0.5, 0.36) // yellow-green
      : look < 0.42 ? hsl(0.42, 0.3, 0.22) // blue-green
      : hsl(0.27 + (rng() - 0.5) * 0.06, 0.45, 0.22 + rng() * 0.1);
    const k = 0.75 + rng() * 0.6;
    const h = (0.65 + rng() * 0.45) * k;
    for (let i = 0; i < 2; i++) {
      const ox = bx + (rng() - 0.5) * 0.9;
      const oz = bz + (rng() - 0.5) * 0.9;
      const kk = k * (1 - i * 0.25);
      o.bushes.push(new THREE.Matrix4().compose(fv.set(ox, h * 0.7, oz), fq.setFromEuler(fe.set(rng() * 3, rng() * 3, rng() * 3)), fs.set(kk, h, kk)));
      o.bushColors.push(color.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.06));
    }
    // Some flower: pink, white or yellow blossoms dotted over it.
    if (rng() < 0.22) {
      const petal = [hsl(0.93, 0.6, 0.75), hsl(0.15, 0.2, 0.92), hsl(0.13, 0.85, 0.6), hsl(0.75, 0.45, 0.7)][Math.floor(rng() * 4)];
      for (let f = 0; f < 6; f++) {
        const a = rng() * Math.PI * 2;
        const up = 0.3 + rng() * 0.6;
        o.flowers.push(new THREE.Matrix4().compose(fv.set(bx + Math.sin(a) * k * 0.85, h * (0.7 + up * 0.8), bz + Math.cos(a) * k * 0.85), fq.setFromEuler(fe.set(rng(), rng(), rng())), fs.set(1, 1, 1)));
        o.flowerColors.push(petal);
      }
    }
  }
  // Mossy boulders and the odd fallen log.
  if (rng() < (d <= 2 ? 0.14 : 0.06)) {
    const [rx, rz] = at(1.2);
    const k = 0.7 + rng() * 0.8;
    o.rocks.push(new THREE.Matrix4().compose(fv.set(rx, k * 0.35, rz), fq.setFromEuler(fe.set(rng() * 3, rng() * 3, rng() * 3)), fs.set(k * 1.2, k * 0.8, k)));
    o.rockColors.push(rng() < 0.5 ? hsl(0.1, 0.05, 0.42 + rng() * 0.1) : hsl(0.22, 0.3, 0.32));
  } else if (d <= 2 && rng() < 0.06) {
    const [lx, lz] = at(0.8);
    const len = 2.5 + rng() * 2;
    fq.setFromEuler(fe.set(0, rng() * Math.PI, Math.PI / 2));
    // The trunk geometry stands on its base: tipped over, it lies along the ground from (lx, lz).
    o.trunks.push(new THREE.Matrix4().compose(fv.set(lx, 0.4, lz), fq, fs.set(0.75, len, 0.75)));
    o.trunkColors.push(hsl(0.07, 0.35, 0.24));
  }
}

/** The three landmark oaks: white, gold and ember-red. */
const OAKS: Record<string, { leaves: number[]; glow: number; light: number }> = {
  'the Great Oak': { leaves: [0xf4f0e6, 0xe6e2da, 0xf6dfe2], glow: 0xfff4e0, light: 0.42 },
  'the Hollow Oak': { leaves: [0xf0b428, 0xe0982a, 0xf6cc4a], glow: 0xffd060, light: 0.22 },
  'the Ember Oak': { leaves: [0xc8321e, 0xa82418, 0xe0522a], glow: 0xff7a48, light: 0.16 },
};

/** Nothing of `sheet` (level ground) is left over the ravine. */
function cutAway(sheet: THREE.Mesh, b: Bridge): void {
  const [p, index] = [sheet.geometry.getAttribute('position'), sheet.geometry.index!];
  const left: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!inRavine(b, sheet.position.z + tri.reduce((sum, v) => sum + p.getZ(v), 0) / 3)) left.push(...tri);
  }
  sheet.geometry.setIndex(left);
}

/** A big sheet in squares, so that only those in view are drawn; they share its points. */
function inSquares(sheet: THREE.Mesh, size = 40): THREE.Group {
  const whole = sheet.geometry;
  const [p, index] = [whole.getAttribute('position'), whole.index!];
  const squares = new Map<string, { index: number[]; box: THREE.Box3 }>();
  const at = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const k = `${Math.floor(p.getX(index.getX(i)) / size)}:${Math.floor(p.getZ(index.getX(i)) / size)}`;
    let s = squares.get(k);
    if (!s) squares.set(k, (s = { index: [], box: new THREE.Box3() }));
    for (let j = i; j < i + 3; j++) {
      s.index.push(index.getX(j));
      s.box.expandByPoint(at.fromBufferAttribute(p, index.getX(j)));
    }
  }
  const group = new THREE.Group();
  for (const s of squares.values()) {
    const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(whole.attributes)) geo.setAttribute(name, a);
    geo.setIndex(s.index);
    geo.boundingBox = s.box;
    geo.boundingSphere = s.box.getBoundingSphere(new THREE.Sphere());
    const one = new THREE.Mesh(geo, sheet.material);
    one.renderOrder = sheet.renderOrder;
    one.receiveShadow = sheet.receiveShadow;
    group.add(one);
  }
  group.position.copy(sheet.position);
  return group;
}

/** On a tablet only what reaches this high throws a shadow (m), besides whoever walks about. */
const SHADOW_HIGH = 1.8;

export class Dungeon {
  readonly group = new THREE.Group();
  readonly room: RoomDef;
  readonly level: Level;
  readonly map: WalkMap;
  readonly wallHeight: number;
  readonly obstacles: Circle[] = [];
  /** The fallen trees that still lie whole. */
  readonly logs: Log[] = [];
  private readonly logMeshes = new Map<Log, THREE.Mesh>();
  /** Tall things (pillars, trees, crystal clusters) a camera may need to see through. */
  readonly occluders: THREE.Object3D[] = [];
  /** Where the elf arrives (looking north). */
  readonly entry = new THREE.Vector3();
  /** Centre of the exit doorway on the floor (null in the final lair). */
  readonly exit: THREE.Vector3 | null;
  /** Fire positions and loudness, for positional ambience. */
  readonly fireSources: { position: THREE.Vector3; strength: number }[] = [];
  /** 0 closed → 1 open (the door animates toward it). */
  exitTarget = 0;
  private readonly flames: Flame[] = [];
  /** Fires low enough to shoot through: an arrow catches fire there. */
  readonly openFires: Circle[] = [];
  /** What answers a shot (hangings.ts). */
  hangings!: Hangings;
  /** Braziers, boilers, tents… that answer a blow (reacting.ts). */
  readonly reacting = new Reacting({
    flame: (x, y, z, size) => {
      this.flame(x, y, z, size, 26, 20, 0xff8a30, 0xff8a30, 0);
      return this.flames[this.flames.length - 1];
    },
    out: (f) => {
      f.off = true;
      f.sprite.material.opacity = 0;
      const k = this.fireSources.findIndex((s) => s.position === f.sprite.position);
      if (k >= 0) this.fireSources.splice(k, 1);
      this.lightTimer = 0;
    },
    relight: () => (this.lightTimer = 0),
    clear: (i) => {
      const rest = this.obstacles.filter((o) => o.prop !== i);
      this.obstacles.splice(0, this.obstacles.length, ...rest); // (others hold on to the list)
    },
    cool: (i) => {
      for (const s of this.steam) if (s.prop === i) s.sprite.material.opacity = 0;
      const rest = this.steam.filter((s) => s.prop !== i);
      this.steam.splice(0, this.steam.length, ...rest);
    },
  });
  private readonly lights: THREE.PointLight[] = [];
  private lightTimer = 0;
  private moon!: THREE.DirectionalLight;
  private readonly surface: SurfaceUniforms;
  /** A lighter level for tablets and phones. */
  private readonly light: boolean;
  private readonly glowing: THREE.MeshStandardMaterial[] = [];
  private readonly chunks: WallChunk[] = [];
  /** The upper storey, by chunk (row * 1000 + column). */
  private readonly storeys = new Map<number, { mats: THREE.Material[]; fronts: THREE.Mesh[]; opacity: number }>();
  /** The Woodland's trees: gathered while building, then drawn together. */
  private readonly trees: Tree[] = [];
  private forest: Forest | null = null;
  private fadeables: Fadeable[] = [];
  private exitBars: THREE.Group | null = null;
  private exitVeil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  /** The gate home in the lair (buried until the Ash King falls), and its pillars once they stand. */
  private gateHome: THREE.Group | null = null;
  private gatePosts: Circle[] | null = null;
  /** The merchant's tent (null where there is no level to go on to), and where it stands once he's come. */
  private tent: MerchantTent | null = null;
  tentAt: { x: number; z: number } | null = null;
  /** Where one stands to look at the painted map. */
  mapAt: { x: number; z: number } | null = null;
  /** The jeweller's place at his bench, in the outposts that have one. */
  jewellerAt: { x: number; z: number } | null = null;
  /** The god of magic's statue (where the tent is, too), and where it stands once it has risen. */
  private shrine: Shrine | null = null;
  shrineAt: { x: number; z: number } | null = null;
  private exitPortal: THREE.Mesh | null = null;
  private exitLight: THREE.PointLight | null = null;
  /** The light column showing where to go (over the guardian's hall, then the exit door). */
  private beacon: THREE.Group | null = null;
  private exitOpen = 0;
  /** How far up the bars of the exit gate are (they fall again once the party is in the outpost). */
  private barsUp = 0;
  /** The party is in the outpost beyond the exit gate: it has shut behind them. */
  inOutpost = false;
  private readonly folk: Folk[] = [];
  /** The cave or building the focus is in (null: out in the level). */
  inside: Annex | null = null;
  /** What isn't drawn from in there. */
  private readonly outdoors: THREE.Object3D[] = [];
  private scene: THREE.Scene | null = null;
  private sky!: THREE.HemisphereLight;
  private readonly hills: Hills | null;
  /** What's seen far off: from the level, and from its outpost (those under open sky). */
  private readonly horizons: { from: 'level' | 'outpost'; far: Horizon }[] = [];
  /** Chest lids (in the level's chest order): how open (0 → 1), and where they're heading. */
  /** Sarcophagus lids by the prop's index (they slide off when the dead inside wake). */
  private readonly sarcophagi = new Map<number, THREE.Object3D>();
  private readonly chestLids: { lid: THREE.Object3D; swing: number; open: number; target: number; glow: THREE.Sprite }[] = [];
  private readonly fireflies: { sprite: THREE.Sprite; base: THREE.Vector3; seed: number }[] = [];
  private readonly embers: { sprite: THREE.Sprite; x: number; z: number; speed: number; seed: number }[] = [];
  /** The Ash King is gone: what floats in the air thins out (`ashLeft`: 1 … 0). */
  ashStops = false;
  private ashLeft = 1;
  private ashfall: { cloud: THREE.Points; flakes: { x: number; z: number; speed: number; seed: number }[]; x: number; z: number; far: number } | null = null;
  /** How far the air has turned from the level's to its outpost's (0 … 1). */
  private turned = 0;
  private waterSheet: THREE.Mesh | null = null;
  private life: ForestLife | null = null;
  private readonly ripples: { mesh: THREE.Mesh; age: number; life: number }[] = [];
  private readonly glints: { sprite: THREE.Sprite; seed: number }[] = [];
  private readonly bobbers: { obj: THREE.Object3D; base: number; seed: number; amp: number }[] = [];
  /** Water wheels, turning about their own Z. */
  private readonly wheels: { obj: THREE.Object3D; speed: number; mill?: true }[] = [];
  /** The Old Mill runs (its wheel and gear stand still until then). */
  millRuns = false;
  /** Steam from the boilers' chimneys. */
  private readonly steam: { prop: number; sprite: THREE.Sprite; x: number; y: number; z: number; seed: number }[] = [];
  /** The orc chieftain's stone hall in the camp (null in other levels). */
  private readonly keep: Hall | null;
  /** Wall already taken by banners, pipes and gantries: no torches there. */
  private readonly taken: { x: number; z: number; r: number }[] = [];
  private readonly focus = new THREE.Vector3();
  /** Things only drawn near the focus (fog hides them further off anyway): [object, range m]. */
  private readonly nearOnly: [THREE.Object3D, number][] = [];
  private cullTimer = 0;
  /** Floor tiles next to a wall: [floor col, floor row, wall dc, wall dr]. */
  private readonly edges: [number, number, number, number][] = [];

  /** What's left to build (null: it stands). */
  private left: Generator<void> | null;

  /** `later`: only begun; `buildOn` does the rest, a piece at a time. */
  constructor(scene: THREE.Scene, room: RoomDef, level: Level, shadowMapSize = 2048, later = false) {
    this.room = room;
    this.level = level;
    this.map = level.map;
    // (The practice clearing borrows the Woodland's look, but it's flat.)
    this.hills = makeHills(level, !level.exit && room.layout !== 'lair' ? 'practice' : room.layout);
    // (The outpost is built with its ground open; then it's closed until the gate is.)
    if (level.outpost) setFloor(level.map, level.outpost.floor, true);
    this.wallHeight = room.wallHeight;
    // (Nothing of the level grows in its caves.)
    const start = level.annexes?.length ? this.map.row(level.annexes[0].box.z0) * this.map.cols : Infinity;
    const caves: number[] = [];
    this.map.tiles.forEach((t, i) => { if (t && i >= start) caves.push(i); });
    // (Nor, with torches, falls and all, in an outpost that has a land of its own.)
    if (level.outpost && OUTPOST_LAND[level.outpost.kind]) caves.push(...level.outpost.floor);
    this.enter(scene);
    const rng = mulberry32(level.seed ^ 0x5eed);
    this.entry.set(level.start.x, 0, level.start.z);
    this.exit = level.exit ? new THREE.Vector3(level.exit.x, 0, level.exit.z + 0.6) : null;
    setFloor(this.map, caves, false);
    this.findEdges();
    setFloor(this.map, caves, true);
    this.surface = surfaceUniforms(level.map, level.trails, level.brook, level.river);
    this.keep = room.feature === 'throne' ? (level.halls.find((h) => h.kind === 'boss') ?? null) : null;
    if (this.keep) this.surface.uKeep.value.set(this.keep.x, this.keep.z, this.keep.r);
    this.light = shadowMapSize <= 1024;
    this.left = this.pieces(rng, caves, shadowMapSize);
    while (!later && this.buildOn());
  }

  /** Builds the next piece; false once it all stands. (The land must be the one in use meanwhile: `enter`.) */
  buildOn(): boolean {
    if (this.left && this.left.next().done) this.left = null;
    return !!this.left;
  }

  private *pieces(rng: () => number, caves: readonly number[], shadowMapSize: number): Generator<void> {
    const { level, room } = this;
    this.buildFloor();
    yield;
    this.buildWalls(rng);
    yield;
    this.buildExit();
    this.buildGateHome();
    if (level.exit && ROOMS.includes(room)) {
      this.tent = new MerchantTent(room.feature);
      this.shrine = new Shrine(room.feature);
      this.group.add(this.tent.group, this.shrine.group);
    }
    this.buildOutpost();
    yield;
    this.buildAnnexes();
    yield;
    this.buildChests();
    this.buildBeacon();
    level.props.forEach((p, i) => this.buildProp(p, rng, i));
    this.hangings = this.buildHangings();
    yield;
    setFloor(this.map, caves, false);
    yield* this.buildStorey();
    yield;
    this.buildFeature(rng);
    yield;
    this.buildRubble(rng);
    this.buildInsects();
    setFloor(this.map, caves, true);
    if (this.trees.length) {
      this.forest = new Forest(this.trees, this.surface, this.light);
      this.group.add(this.forest.group);
    }
    yield;
    this.moon = this.buildLights(shadowMapSize, rng);
    this.fadeables = this.occluders.map((obj) => ({ obj, mats: ownMaterials(obj), opacity: 1 }));
    for (const f of this.fadeables) for (const m of f.mats) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) keepFoot(m, 0.9, 1.6);
    if (level.annexes?.length) {
      const near = new Set(this.nearOnly.map(([o]) => o));
      for (const o of this.group.children) if (!near.has(o) && !(o as THREE.Light).isLight && o !== this.moon.target && o.userData.annex === undefined) this.outdoors.push(o);
    }
    this.buildHorizons();
    yield;
    this.focus.copy(this.entry);
    this.update(0, 0, this.entry);
    this.freezeStatic();
    if (this.light) this.fewerShadows();
    if (level.outpost) setFloor(level.map, level.outpost.floor, false);
  }

  /** The party is here now: its land, its walls and its air. */
  enter(scene: THREE.Scene): void {
    setHills(this.hills);
    setWalkMap(this.map); // every walkability check (movement, arrows, bolts, camera) follows this level
    this.scene = scene;
    this.air();
    scene.add(this.group);
  }

  /** The air and the light where the focus is: the level's, or a cave's. */
  private air(): void {
    const { room, scene } = this;
    if (!scene) return;
    const look = this.inside && ANNEX_LOOKS[this.inside.kind];
    const fog = look ? look.fog : room.fog;
    scene.background = new THREE.Color(fog);
    scene.fog = look ? new THREE.Fog(fog, look.near, look.far) : room.outdoor ? new THREE.Fog(fog, 45, 110) : new THREE.Fog(fog, 28, 78);
    if (!this.moon) return; // (still being built)
    this.moon.color.setHex(look ? look.sunColor : room.moon);
    this.moon.intensity = look ? look.sun : room.moonIntensity;
    this.sky.intensity = look ? look.sky : room.outdoor ? 1.25 : 1.5;
    for (const o of this.outdoors) o.visible = !look;
    if (this.turned) this.turnAir();
  }

  /** The air of the outpost, as much of it as has blown in. */
  private turnAir(): void {
    const { room, scene, turned: k } = this;
    const air = this.level.outpost && OUTPOST_LAND[this.level.outpost.kind]?.air;
    if (!air || !scene) return;
    const mix = THREE.MathUtils.lerp;
    const fog = scene.fog as THREE.Fog;
    fog.color.setHex(room.fog).lerp(new THREE.Color(air.fog), k);
    fog.near = mix(28, air.near, k);
    fog.far = mix(78, air.far, k);
    (scene.background as THREE.Color).copy(fog.color);
    this.moon.color.setHex(room.moon).lerp(new THREE.Color(air.sunColor), k);
    this.moon.intensity = mix(room.moonIntensity, air.sun, k);
    this.sky.intensity = mix(1.5, air.sky, k);
  }

  /** What's seen far off, round the level and round its outpost. */
  private buildHorizons(): void {
    const { level, room, map } = this;
    if (!level.exit) return; // (the practice clearing, the last lair)
    const o = level.outpost;
    const [x0, x1] = [map.originX, map.originX + map.cols * TILE];
    const add = (from: 'level' | 'outpost', view: View, z0: number, z1: number) => {
      const far = new Horizon({ x0, x1, z0, z1 }, view, this.light);
      this.horizons.push({ from, far });
      this.group.add(...far.parts);
    };
    const north = o ? o.gate.z - 10 : map.originZ;
    const south = level.start.z + 30;
    if (room.layout === 'forest') add('level', 'forest', north, south);
    if (room.layout === 'fortress') add('level', 'fort', level.exit.z - 30, south);
    if (o && (o.kind === 'chapel' || o.kind === 'dock' || o.kind === 'watch')) add('outpost', o.kind, north - 20, o.z + 60);
  }

  /** The view goes with the air: the level's gives way to its outpost's, and indoors there's none. */
  private showHorizons(time: number): void {
    const air = this.scene?.background as THREE.Color | undefined;
    if (!air) return;
    const [here, there] = this.horizons.some((h) => h.from === 'outpost') ? [1 - this.turned * 2, this.turned * 2 - 1] : [1, 0];
    // (Nor under the roof of the chieftain's keep.)
    const k = this.keep;
    const open = this.inside ? 0 : k && !this.inOutpost ? THREE.MathUtils.smoothstep(Math.max(Math.abs(this.focus.x - k.x), Math.abs(this.focus.z - k.z)), k.r, k.r + 5) : 1;
    for (const h of this.horizons) h.far.update(time, open * Math.max(0, h.from === 'level' ? here : there), air);
  }

  /** Built ahead of time: kept aside until the party gets here. */
  leave(scene: THREE.Scene): void {
    scene.remove(this.group);
  }

  /** A tablet: small plants and props throw no shadows. */
  private fewerShadows(): void {
    const box = new THREE.Box3();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.castShadow || o.parent === this.forest?.group) return;
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
      if (box.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).max.y < SHADOW_HIGH) o.castShadow = false;
    });
  }

  /**
   * Thousands of walls, props and bits of dressing never move: work out their positions once and
   * let the renderer skip them every frame (only the things that animate stay live).
   */
  private freezeStatic(): void {
    const live = new Set<THREE.Object3D>();
    const top = (o: THREE.Object3D | null) => {
      while (o && o.parent && o.parent !== this.group) o = o.parent;
      if (o && o.parent === this.group) live.add(o);
    };
    for (const f of this.flames) top(f.sprite);
    for (const f of this.fireflies) top(f.sprite);
    for (const e of this.embers) top(e.sprite);
    for (const b of this.bobbers) top(b.obj);
    for (const r of this.ripples) top(r.mesh);
    for (const w of this.wheels) top(w.obj);
    for (const p of this.steam) top(p.sprite);
    for (const g of this.glints) top(g.sprite);
    for (const c of this.chestLids) top(c.lid);
    for (const f of this.folk) live.add(f.group);
    for (const h of this.hangings.all) live.add(h.group);
    for (const a of this.life?.animals ?? []) live.add(a);
    for (const l of this.lights) top(l);
    top(this.waterSheet);
    for (const { far } of this.horizons) top(far.clouds);
    top(this.exitBars);
    top(this.exitPortal);
    top(this.cover);
    top(this.gateHome);
    top(this.tent?.group ?? null);
    top(this.shrine?.group ?? null);
    top(this.beacon);
    top(this.moon);
    top(this.moon.target);
    this.group.updateMatrixWorld(true);
    for (const child of this.group.children) {
      if (live.has(child)) continue;
      freeze(child);
    }
  }

  /** How high the walls stand in the camera's way (m): in the woods it looks over the brush and through the trees. */
  get cameraWall(): number {
    // (In a cave the rock between clears away instead: with a wall at your back the view would jump up close.)
    if (this.inside) return -1;
    return this.room.outdoor ? 1.5 : this.wallHeight;
  }

  /** Is (x, z) in the open exit doorway? */
  inExit(x: number, z: number): boolean {
    const e = this.level.exit;
    const home = this.gateHome?.position;
    const o = this.level.outpost;
    if (o) return this.inOutpost && !o.bridge && Math.abs(x - o.gate.x) < 3 && z < o.gate.z + 1.7;
    if (home) return this.exitOpen > 0.95 && Math.abs(x - home.x) < GATE_HALF_WIDTH && Math.abs(z - home.z) < 0.9;
    return !!e && this.exitTarget === 1 && Math.abs(x - e.x) < GATE_HALF_WIDTH && z < e.z + 1.6;
  }

  /** The way out of the level: its exit door, or in the lair the gate home. */
  get way(): { x: number; z: number } | null {
    const o = this.inOutpost ? this.level.outpost : null;
    if (o?.bridge) return this.ropeShown ? ropeSpot(o.bridge) : { x: o.bridge.x, z: o.bridge.broken.z1 + 2 };
    if (o) return o.gate;
    if (this.hidden) return null;
    return this.level.exit ?? this.gateHome?.position ?? null;
  }

  setExitOpen(open: boolean): void {
    const o = this.level.outpost;
    if (o && !this.inOutpost && (this.exitTarget === 1) !== open) setFloor(this.map, o.floor, open);
    this.exitTarget = open ? 1 : 0;
    // The gate home's pillars get in the way only once it stands.
    if (open && this.gateHome && !this.gatePosts) {
      const { x, z } = this.gateHome.position;
      this.gatePosts = [-1, 1].map((k) => ({ x: x + k * (GATE_HALF_WIDTH + 0.7), z, radius: 0.8 }));
      this.obstacles.push(...this.gatePosts);
    }
  }

  /** The Orc Fort's way on is a secret passage: false masonry stands before its gate until somebody pushes it in. */
  private cover: THREE.Group | null = null;
  private coverDown = 0;
  hidden = false;

  /** The loose stones give way. */
  showPassage(): void {
    if (!this.hidden) return;
    this.hidden = false;
    this.beaconToExit();
  }

  /** The Great Bridge is broken, and the party has seen it: the way on is the rope. */
  ropeShown = false;

  showRope(): void {
    if (this.ropeShown) return;
    this.ropeShown = true;
    this.beaconToExit();
  }

  /** Has whoever stands at (x, z) come through the open gate into the outpost? */
  reachedOutpost(x: number, z: number): boolean {
    const o = this.level.outpost;
    return !!o && !this.inOutpost && this.exitTarget === 1 && Math.hypot(x - o.x, z - o.z) < o.r - 5;
  }

  /** The gate falls shut behind the party: there's only the outpost now, and the way on. */
  enterOutpost(): void {
    const o = this.level.outpost;
    if (!o || this.inOutpost) return;
    this.showPassage();
    this.setExitOpen(true);
    this.inOutpost = true;
    this.map.tiles.fill(0);
    setFloor(this.map, o.floor, true);
    setFloor(this.map, o.passage, false);
    this.beaconToExit();
  }

  /** The merchant pitches his tent at (x, z). */
  pitchTent(x: number, z: number): void {
    if (!this.tent || this.tentAt) return;
    this.tentAt = { x, z };
    this.tent.pitch(x, z);
    this.obstacles.push({ x, z: z + 0.2, radius: TENT_RADIUS });
    const { glow } = LOOKS[this.room.feature];
    this.flame(x - 1.7, 2.3, z + 1.3, 1.1, 22, 16, glow, glow, 0);
  }

  /** The god of magic's statue rises at (x, z). */
  raiseShrine(x: number, z: number): void {
    if (!this.shrine || this.shrineAt) return;
    this.shrineAt = { x, z };
    this.shrine.raise(x, z);
    this.obstacles.push({ x, z, radius: SHRINE_RADIUS });
    this.flame(x, 3.2, z + 1.6, 0, 26, 15, 0xb090ff, 0xb090ff, 0);
  }

  /** The guardian is beaten: the light column moves to the way out. */
  beaconToExit(): void {
    const e = this.way;
    if (!this.beacon || !e) return;
    this.beacon.position.set(e.x, 0, e.z + (this.gateHome || this.ropeShown ? 0 : 2));
    for (const c of this.beacon.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xfff1c0);
  }

  /** The lid of sarcophagus prop `i` slides off. */
  openSarcophagus(i: number): void {
    const lid = this.sarcophagi.get(i);
    if (!lid || lid.userData.open) return;
    lid.userData.open = true;
    lid.position.set(0.9, 0.5, 0.4);
    lid.rotation.set(0.2, 0.3, -0.5);
    refreeze(lid.parent!);
  }

  /** The caves with a chest at the end. */
  private get prizes(): Annex[] {
    return (this.level.annexes ?? []).filter((a) => hasChest(a.kind));
  }

  /** Opens the chest at the end of a cave. */
  openPrize(kind: AnnexKind): void {
    this.openChest(this.level.chests.length + this.prizes.findIndex((a) => a.kind === kind));
  }

  /** How bright what you carry burns in there, 0–1. */
  private carried = 1;
  private lamps = '';
  /** In the catacombs: the flame in hand (0–1), which lamps burn, and whether all is lit again. */
  lamplight(flame: number, lit: boolean[], over: boolean): void {
    this.carried += (flame - this.carried) * 0.15;
    const key = `${lit.map(Number)}${over}`;
    if (key === this.lamps || this.inside?.kind !== 'catacombs') return;
    this.lamps = key;
    this.lightTimer = 0;
    for (const f of this.flames) {
      const k = this.inside.quest!.spots.findIndex((p) => Math.hypot(p.x - f.x, p.z - f.z) < 0.6);
      if (k >= 0) f.off = !lit[k];
    }
    this.sky.intensity = ANNEX_LOOKS.catacombs.sky + (over ? 0.6 : 0);
    this.moon.intensity = ANNEX_LOOKS.catacombs.sun + (over ? 0.5 : 0);
  }

  /** Swings chest `i`'s lid open. */
  openChest(i: number): void {
    const c = this.chestLids[i];
    if (c) c.target = 1;
  }

  /** Torch flicker, the lights and shadow following `focus`, glowing things, water, the exit door. */
  /** How high (m) the hero is up a ladder: the lantern goes up with him, or he'd climb through its light and burn white. */
  heroUp = 0;

  update(time: number, dt: number, focus: THREE.Vector3): void {
    this.focus.copy(focus);
    this.surface.uTime.value = time;
    this.surface.uFocus.value.copy(focus);
    const inside = annexAt(this.level, focus.x, focus.z);
    if (inside !== this.inside) {
      this.inside = inside;
      this.carried = 1;
      this.lamps = '';
      this.air();
      this.lightTimer = this.cullTimer = 0;
    }
    if (this.inOutpost && this.turned < 1) {
      this.turned = Math.min(1, this.turned + dt / 2.5);
      this.turnAir();
    }
    this.showHorizons(time);
    this.hangings.update(time, dt);
    this.reacting.update(dt);
    for (const f of this.flames) {
      f.flicker = 0.82 + Math.sin(time * 11 + f.seed) * 0.08 + Math.sin(time * 23.7 + f.seed * 3) * 0.06 + Math.sin(time * 5.3 + f.seed * 7) * 0.06;
      f.sprite.scale.setScalar(f.sprite.userData.size * (0.9 + f.flicker * 0.15));
    }
    // Hand the point lights to the flames nearest the focus (re-sorted a few times a second).
    this.lightTimer -= dt;
    if (this.lightTimer <= 0 || dt === 0) {
      this.lightTimer = 0.25;
      const near = this.flames
        .filter((f) => !f.off)
        .map((f) => ({ f, d: (f.x - focus.x) ** 2 + (f.z - focus.z) ** 2 }))
        .filter((n) => n.d < 45 * 45)
        .sort((a, b) => a.d - b.d)
        .slice(0, this.lights.length);
      // (In a cave, the first of them is the lantern you carry.)
      this.lights.forEach((l, i) => {
        const n = inside ? near[i - 1] : near[i];
        l.userData.flame = n?.f ?? null;
        if (!n) {
          l.intensity = 0;
          return;
        }
        l.position.set(n.f.x, n.f.y + 0.3, n.f.z);
        l.color.setHex(n.f.color);
        l.distance = n.f.distance;
      });
    }
    for (const l of this.lights) {
      const f = l.userData.flame as Flame | null;
      if (f) l.intensity = f.intensity * f.flicker;
    }
    if (inside) {
      const [l, look] = [this.lights[0], ANNEX_LOOKS[inside.kind]];
      l.position.set(focus.x + 0.5, 2.5 + Math.max(0, this.heroUp), focus.z + 0.6);
      l.color.setHex(look.lantern);
      l.distance = 17;
      l.intensity = look.lamp * this.carried * (0.94 + Math.sin(time * 9) * 0.03 + Math.sin(time * 21.3) * 0.03);
    }
    this.cullTimer -= dt;
    if (this.cullTimer <= 0 || dt === 0) {
      this.cullTimer = 0.2;
      this.forest?.cull(focus.x, focus.z);
      for (const [obj, range] of this.nearOnly) {
        const c = (obj.userData.centre as { x: number; z: number } | undefined) ?? obj.position;
        obj.visible = Math.abs(c.x - focus.x) < range && Math.abs(c.z - focus.z) < range;
      }
    }
    // The shadow-casting sun / moon keeps the focus in the middle of its shadow, moving a whole
    // shadow pixel at a time (else every edge crawls as you walk).
    // (Low and golden in the Woodland, so the trees throw long shadows.)
    const from = this.room.outdoor ? SUN_FROM : MOON_FROM;
    sunSide.set(from.z, 0, -from.x).normalize();
    sunUp.crossVectors(from, sunSide).normalize();
    const pixel = (2 * SHADOW_REACH) / this.moon.shadow.mapSize.x;
    sunAt.set(focus.x, landAt(focus.x, focus.z), focus.z);
    const [u, v] = [sunAt.dot(sunSide), sunAt.dot(sunUp)];
    this.moon.target.position.set(focus.x, 0, focus.z).addScaledVector(sunSide, Math.round(u / pixel) * pixel - u).addScaledVector(sunUp, Math.round(v / pixel) * pixel - v);
    this.moon.position.copy(this.moon.target.position).add(from);

    for (const [i, m] of this.glowing.entries()) m.emissiveIntensity = (m.userData.base as number) * (0.85 + Math.sin(time * 1.7 + i) * 0.15);
    for (const f of this.fireflies) {
      const t = time * 0.6 + f.seed;
      f.sprite.position.set(f.base.x + Math.sin(t * 1.3) * 1.5, f.base.y + Math.sin(t * 2.1) * 0.5, f.base.z + Math.cos(t * 0.9) * 1.5);
      f.sprite.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 + f.seed * 5));
    }
    this.life?.update(focus, time, dt);
    this.wake(focus, dt);
    if (this.waterSheet) this.waterSheet.position.y = 0.22 + Math.sin(time * 0.8) * 0.015;
    for (const g of this.glints) g.sprite.material.opacity = Math.max(0, Math.sin(time * 1.3 + g.seed * 3)) ** 3 * 0.8;
    for (const w of this.wheels) if (!w.mill) w.obj.rotation.z = time * w.speed;
    else if (this.millRuns) w.obj.rotation.z += dt * w.speed * 1.8;
    for (const p of this.steam) {
      const t = (time * 0.32 + p.seed) % 1;
      p.sprite.position.set(p.x + Math.sin(time * 0.7 + p.seed * 9) * 0.3 * t, p.y + t * 3.4, p.z);
      p.sprite.scale.setScalar(0.9 + t * 2.6);
      p.sprite.material.opacity = 0.32 * Math.min(1, t * 6) * (1 - t);
    }
    for (const b of this.bobbers) {
      b.obj.position.y = b.base + Math.sin(time * 1.6 + b.seed) * b.amp;
      b.obj.rotation.x = Math.sin(time * 1.1 + b.seed) * 0.08;
    }
    for (const r of this.ripples) {
      r.age += dt;
      if (r.age >= r.life) {
        // Ripples pop up around wherever we're looking.
        r.age = 0;
        const p = this.map.randomFloor(Math.random, 1, focus, 0, 26);
        r.mesh.position.x = p.x;
        r.mesh.position.z = p.z;
        r.mesh.visible = landAt(p.x, p.z) < 0.1; // (not on the dry mounds)
      }
      const k = r.age / r.life;
      r.mesh.scale.setScalar(0.3 + k * 2.2);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k) * Math.min(1, k * 6);
    }
    if (this.ashStops) this.ashLeft = Math.max(0, this.ashLeft - dt / 7);
    if (this.ashfall) {
      const { cloud, flakes, x, z, far } = this.ashfall;
      cloud.visible = !inside && Math.hypot(focus.x - x, focus.z - z) < far;
      if (cloud.visible) {
        const [p, c] = [cloud.geometry.getAttribute('position'), cloud.geometry.getAttribute('color')];
        flakes.forEach((f, i) => {
          const y = 13 - ((time * f.speed + f.seed * 7) % 13);
          p.setXYZ(i, f.x + Math.sin(time * 0.8 + f.seed) * 0.8, y, f.z + Math.cos(time * 0.6 + f.seed) * 0.8);
          c.setW(i, Math.min(1, y, (13 - y) / 3));
        });
        p.needsUpdate = c.needsUpdate = true;
      }
    }
    for (const e of this.embers) {
      const y = (time * e.speed + e.seed * 7) % 16;
      e.sprite.position.set(e.x + Math.sin(time * 0.8 + e.seed) * 0.8, y, e.z + Math.cos(time * 0.6 + e.seed) * 0.8);
      e.sprite.material.opacity = Math.min(1, y / 2) * Math.max(0, 1 - y / 16) * this.ashLeft;
    }

    if (this.beacon) {
      // It shows the way from afar, and fades as you get there.
      const away = THREE.MathUtils.smoothstep(Math.hypot(this.beacon.position.x - focus.x, this.beacon.position.z - focus.z), 22, 48);
      const pulse = (0.85 + Math.sin(time * 2.2) * 0.15) * away;
      this.beacon.visible = away > 0 && !inside;
      this.beacon.children.forEach((c, i) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (i === 0 ? 0.22 : 0.9) * pulse);
      this.beacon.rotation.y = time * 0.3;
    }
    for (const c of this.shown) c.chest.target = Number(Math.hypot(c.x - focus.x, c.z - focus.z) < 2.4);
    for (const c of this.chestLids) {
      c.open += (c.target - c.open) * (1 - Math.exp(-6 * dt));
      c.lid.rotation.x = -c.open * c.swing;
      c.glow.material.opacity = c.target ? Math.max(0, 0.9 - c.open * 0.9) : 0.35 + Math.sin(time * 3) * 0.15;
    }
    if (this.cover && !this.hidden && this.coverDown < 1) {
      // It grinds down into the floor.
      this.coverDown = Math.min(1, this.coverDown + dt / 2.2);
      this.cover.position.y = -(GATE_HEIGHT + 3.4) * this.coverDown * this.coverDown;
      this.cover.visible = this.coverDown < 1;
    }
    this.exitOpen += (this.exitTarget - this.exitOpen) * (1 - Math.exp(-3 * dt));
    this.barsUp += ((this.inOutpost ? 0 : this.exitTarget) - this.barsUp) * (1 - Math.exp(-(this.inOutpost ? 7 : 3) * dt));
    for (const f of this.folk) if (f.group.visible) f.update(time, dt, focus);
    this.tent?.update(dt, time, focus);
    this.shrine?.update(dt, time);
    if (this.gateHome) {
      // (Never hidden, only buried: a light coming into view would make every material rebuild.)
      this.gateHome.position.y = -GATE_BURIED * (1 - Math.min(1, this.exitOpen * 1.03));
    }
    if (this.exitBars) this.exitBars.position.y = this.level.outpost ? -this.barsUp * (GATE_HEIGHT + 0.3) : this.barsUp * (GATE_HEIGHT - 0.3); // (there's no wall over it to go up into: it sinks)
    if (this.exitVeil) this.exitVeil.material.opacity = this.exitOpen * 0.75;
    if (this.exitPortal) (this.exitPortal.material as THREE.MeshBasicMaterial).opacity = this.exitOpen * (0.75 + Math.sin(time * 4) * 0.1);
    if (this.exitLight) {
      // (A draught from behind the false wall: a light that comes and goes.)
      this.exitLight.intensity = this.hidden ? 5 + Math.sin(time * 2.1) * 2.5 : this.exitOpen * (this.gateHome ? 70 : 26);
    }
  }

  /**
   * Fades walls and tall props standing between the camera and `focus` (what it follows), so the
   * hero / creature never vanishes behind them.
   */
  fadeBetween(camera: THREE.Vector3, focus: THREE.Vector3, dt: number, from: { x: number; z: number } | null = null): void {
    const fy = focus.y + 1;
    this.forest?.clearView(camera, focus, dt);
    clearTo.value = Math.hypot(camera.x - focus.x, camera.y - fy, camera.z - focus.z);
    // Only the part of the sight line below the wall tops can be blocked.
    const rise = camera.y - fy;
    const top = (this.inside ? ANNEX_LOOKS[this.inside.kind].high * (ANNEX_LOOKS[this.inside.kind].made ? 1 : 2.3) : this.keep && Math.max(Math.abs(focus.x - this.keep.x), Math.abs(focus.z - this.keep.z)) < this.keep.r + 6 ? KEEP_HEIGHT : this.wallHeight) + 0.5; // (crags stand higher further back)
    const tTop = rise > 0.01 ? Math.min(1, (top - fy) / rise) : 1;
    const ex = focus.x + (camera.x - focus.x) * tTop;
    const ez = focus.z + (camera.z - focus.z) * tTop;
    for (const c of this.chunks) {
      const hit = segmentHitsBox(focus.x, focus.z, ex, ez, c.minX - 1, c.maxX + 1, c.minZ - 1, c.maxZ + 1);
      fade(c, hit ? (this.inside ? 0.05 : 0.14) : 1, dt);
    }
    this.fadeStorey(camera, focus, rise, fy, dt);
    const lx = camera.x - focus.x;
    const lz = camera.z - focus.z;
    const len2 = lx * lx + lz * lz || 1;
    for (const item of this.fadeables) {
      const p = item.obj.position;
      // (The tower one looks out of stays whole round him.)
      if (from && Math.hypot(p.x - from.x, p.z - from.z) < 0.5) {
        fade(item, 1, 9);
        continue;
      }
      const t = ((p.x - focus.x) * lx + (p.z - focus.z) * lz) / len2;
      const cx = focus.x + lx * Math.max(0, Math.min(1, t));
      const cz = focus.z + lz * Math.max(0, Math.min(1, t));
      const near = Math.hypot(p.x - cx, p.z - cz) < ((item.obj.userData.wide as number | undefined) ?? 3) && t > -0.05 && t < (item.obj.userData.wide ? 1.05 : 0.6); // (the fort's works are tall enough to hide the hero right in front of the camera)
      // (Its foot stays: keepFoot.)
      // (What's there to be looked at stays whole for whoever steps up to it.)
      fade(item, near || (!item.obj.userData.read && Math.hypot(p.x - focus.x, p.z - focus.z) < 2.5) ? 0.22 : 1, dt);
    }
  }

  /** Removes the level from the scene and frees its GPU resources. */
  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.surface.uEdge.value.dispose();
    const seen = new Set<unknown>();
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      (o.userData.picture as THREE.Texture | null | undefined)?.dispose();
      if (mesh.geometry && !seen.has(mesh.geometry)) {
        seen.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
      for (const m of mats) {
        if (seen.has(m)) continue;
        seen.add(m);
        m.dispose();
      }
      if ((o as THREE.Light).isLight) (o as THREE.DirectionalLight).shadow?.map?.dispose();
    });
  }

  // ── Building ──────────────────────────────────────────────────────────────────────────────────

  private findEdges(): void {
    const m = this.map;
    for (let r = 0; r < m.rows; r++)
      for (let c = 0; c < m.cols; c++) {
        if (!m.isFloor(c, r)) continue;
        for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (!m.isFloor(c + dc, r + dr) && !byEdge(this.level.storey, m.centre(c, r).x, m.centre(c, r).z, 1.5)) this.edges.push([c, r, dc, dr]);
      }
  }

  /** Stone for this level's walls (each chunk of wall fades on its own, so each has its own material). */
  private masonry(): THREE.MeshStandardMaterial {
    const { feature } = this.room;
    if (feature === 'brazier') return masonryMaterial([1.9, 0.95], new THREE.Color(0x24452e), 0.9, 0, this.surface);
    if (feature === 'puddles') return masonryMaterial([1.3, 0.62], new THREE.Color(0x1c4038), 1.3, 0, this.surface);
    if (feature === 'throne') return masonryMaterial([1.8, 0.9], new THREE.Color(0x2c1c16), 0.8, 0, this.surface);
    return masonryMaterial([1.5, 0.72], new THREE.Color(0x120c0c), 1.1, 0, this.surface);
  }

  /** The river along the Woodland, in lengths drawn when near, and the rings round whoever wades in it. */
  private buildRiver(): void {
    const { river } = this.level;
    if (!river) return;
    const mat = riverMaterial(this.surface);
    const [across, along] = [8, 20];
    for (let from = 0; from + 1 < river.bank.length; from += along) {
      const part = river.bank.slice(from, from + along + 1);
      const [at, color, index]: number[][] = [[], [], []];
      const mid = part[Math.floor(part.length / 2)];
      part.forEach((p, j) => {
        for (let i = 0; i <= across; i++) {
          at.push(p.x + (i / across) * RIVER_WIDTH - mid.x, 0, p.z - mid.z);
          color.push(i / across, 0, 0);
          const k = j * (across + 1) + i;
          if (j + 1 < part.length && i < across) index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      geo.setIndex(index);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(mid.x, riverAt(), mid.z);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.group.add(mesh);
      this.nearOnly.push([mesh, 100]);
    }
    const fell = hammerSpot(river);
    if (fell) {
      // (Held level with the water, not with the bed under it.)
      const hammer = new THREE.Mesh(kingsHammer(this.level.seed), level(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide })));
      hammer.position.set(fell.x, riverAt(), fell.z);
      hammer.rotation.y = -0.7;
      hammer.receiveShadow = true;
      this.group.add(hammer);
      this.nearOnly.push([hammer, 100]);
    }
    const ring = new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(ring, level(new THREE.MeshBasicMaterial({ color: 0xdcf6f4, transparent: true, opacity: 0, depthWrite: false })));
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.wakes.push({ mesh, age: 9 });
    }
  }
  private readonly wakes: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number }[] = [];
  private lastWake = { x: 0, z: 0, t: 0 };

  /** Rings spread from someone wading at `at`: often while they move, now and then while they stand. */
  private wake(at: { x: number; z: number }, dt: number): void {
    if (!this.wakes.length) return;
    const w = this.lastWake;
    w.t += dt;
    if (wading(this.level.river, at.x, at.z) > 0 && (w.t > 1.6 || Math.hypot(at.x - w.x, at.z - w.z) > 0.8)) {
      const ring = this.wakes.reduce((a, b) => (b.age > a.age ? b : a));
      ring.age = 0;
      ring.mesh.position.set(at.x, riverAt() + 0.03, at.z);
      Object.assign(w, { x: at.x, z: at.z, t: 0 });
    }
    for (const r of this.wakes) {
      const { mesh } = r;
      const k = Math.min(1, (r.age += dt) / 1.1);
      mesh.visible = k < 1;
      mesh.scale.setScalar(0.35 + k * 1.3);
      mesh.material.opacity = 0.55 * (1 - k);
    }
  }

  /** How many tiles from wall tile (c, r) to the nearest floor (1 = right next to it), up to 3. */
  private depth(c: number, r: number): number {
    for (let d = 1; d <= 3; d++)
      for (let dr = -d; dr <= d; dr++)
        for (let dc = -d; dc <= d; dc++) if (Math.max(Math.abs(dr), Math.abs(dc)) === d && this.map.isFloor(c + dc, r + dr)) return d;
    return 99;
  }

  /** One sheet of ground under the whole level, painted to suit the place (surface.ts). */
  private buildFloor(): void {
    const m = this.map;
    const { floor, ground, outdoor } = this.room;
    const bridge = this.level.outpost?.bridge;
    const [w, d] = [m.cols * TILE + 80, m.rows * TILE + 80];
    const beyond = outdoor ? new THREE.Color(0x1c2f12) : new THREE.Color(0x0e0c10);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, d, w / TILE, d / TILE).rotateX(-Math.PI / 2), groundMaterial(ground, hsl(floor.h, floor.s, floor.l), beyond, this.surface));
    sheet.position.set(m.originX + (m.cols * TILE) / 2, 0, m.originZ + (m.rows * TILE) / 2);
    if (bridge) cutAway(sheet, bridge);
    // (Under the upper storey the ground stays down: what's above it fades when it's in the camera's way.)
    if (this.level.storey) {
      const at = sheet.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) - raised(this.level.storey, at.getX(i) + sheet.position.x, at.getZ(i) + sheet.position.z));
    }
    sheet.renderOrder = 1; // (painted last of the solid things: what they hide needn't be worked out)
    sheet.receiveShadow = true;
    this.group.add(inSquares(sheet));
    // An outpost's own ground lies over it, and under the road to it.
    const o = this.level.outpost;
    const own = o && OUTPOST_LAND[o.kind]?.ground;
    if (!own) return;
    const mat = groundMaterial(own.of, hsl(own.h, own.s, own.l), new THREE.Color(own.beyond), this.surface);
    const south = o.z + 30; // (where the level begins)
    const lands = bridge ? [[o.x - 100, o.x + 100, bridge.from, south], [o.x - 100, o.x + 100, o.gate.z - 8, bridge.to]] : [[o.x - 48, o.x + 48, o.gate.z - 8, south]];
    for (const [x0, x1, z0, z1] of [...lands, [o.x - 3, o.x + 3, south, this.level.exit!.z - 0.4]]) {
      if (z1 <= z0) continue;
      const own = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round((x1 - x0) / TILE), Math.max(1, Math.round((z1 - z0) / TILE))).rotateX(-Math.PI / 2), mat);
      own.position.set((x0 + x1) / 2, 0.025, (z0 + z1) / 2);
      own.receiveShadow = true;
      this.group.add(own);
    }
  }

  /**
   * The walls: stacked blocks on every wall tile touching the floor, rock caps (or, outdoors, a
   * wood of trees) a couple of tiles deeper, all in chunks that can fade out separately.
   */
  private buildWalls(rng: () => number): void {
    const m = this.map;
    const { wall: levelWall } = this.room;
    const outdoor = !!this.room.outdoor;
    // How the walls are made: the forest's edge, rough cave rock, pale cut stone, a palisade, columns of cooled lava, or brick.
    const levelStyle = outdoor ? 'forest' : this.room.feature === 'crystals' ? 'rock' : this.room.feature === 'throne' ? 'palisade' : this.room.feature === 'lava' || this.room.feature === 'dragonlair' ? 'basalt' : 'brick';
    const crisp = this.room.feature === 'brazier'; // the crypt: even, pale cut stone
    const up = this.level.storey;
    const upBeside = (col: number, r: number) => {
      if (!up || up.at[r * m.cols + col]) return false;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (m.isFloor(col + dc, r + dr) && up.at[(r + dr) * m.cols + col + dc]) return true;
      return false;
    };
    const outpost = this.level.outpost;
    const land = outpost && OUTPOST_LAND[outpost.kind]?.walls;
    const mines = (this.level.annexes ?? []).filter((a) => ANNEX_HOMES[a.kind] !== 'woodland').flatMap((a) => a.doors.map((d) => d.out));
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const stakeGeo = new THREE.CylinderGeometry(0.3, 0.34, 1, 6).translate(0, 0.5, 0);
    const tipGeo = new THREE.ConeGeometry(0.32, 0.9, 6).translate(0, 0.45, 0);
    const columnGeo = new THREE.CylinderGeometry(0.94, 1, 1, 6).translate(0, 0.5, 0);
    const blockGeo = new THREE.BoxGeometry(TILE, 1, TILE);
    const capGeo = new THREE.BoxGeometry(TILE, 0.5, TILE);
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 1, 6).translate(0, 0.5, 0);
    const bushGeo = new THREE.DodecahedronGeometry(1, 0);
    const flowerGeo = new THREE.OctahedronGeometry(0.13, 0);
    const mat4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    // (The river's far bank lies beyond the map.)
    const { river } = this.level;
    const cols = m.cols + (river ? 26 : 0);
    for (let cr = 0; cr < m.rows; cr += CHUNK)
      for (let cc = 0; cc < cols; cc += CHUNK) {
        const blocks: THREE.Matrix4[] = [];
        const blockColors: THREE.Color[] = [];
        const caps: THREE.Matrix4[] = [];
        const trunks: THREE.Matrix4[] = [];
        const trunkColors: THREE.Color[] = [];
        const bushes: THREE.Matrix4[] = [];
        const bushColors: THREE.Color[] = [];
        const flowers: THREE.Matrix4[] = [];
        const flowerColors: THREE.Color[] = [];
        const rocks: THREE.Matrix4[] = [];
        const rockColors: THREE.Color[] = [];
        const forest = { trees: this.trees, trunks, trunkColors, bushes, bushColors, flowers, flowerColors, rocks, rockColors };
        const stakes: THREE.Matrix4[] = [];
        const tips: THREE.Matrix4[] = [];
        const columns: THREE.Matrix4[] = [];
        const columnColors: THREE.Color[] = [];
        for (let r = cr; r < Math.min(cr + CHUNK, m.rows); r++)
          for (let col = cc; col < Math.min(cc + CHUNK, cols); col++) {
            if (m.isFloor(col, r)) continue;
            const p = m.centre(col, r);
            if (annexAt(this.level, p.x, p.z)) continue; // (buildAnnexes)
            if (mines.some((o) => Math.abs(p.x - o.x) < MOUTH.wide && p.z < o.z && p.z > o.z - MOUTH.deep)) continue; // (a mouth brings its own rock)
            const off = pastBank(river, p.x, p.z);
            if (off > -0.5 && off < RIVER_WIDTH + 0.5) continue;
            const d = off > 0 ? 1 + Math.floor((off - RIVER_WIDTH) / TILE) : col < m.cols ? this.depth(col, r) : 99;
            // (The way on, at an outpost's far end, brings its own rock.)
            const o = outpost;
            if (inWater(o, p.x, p.z) || inRavine(o?.bridge, p.z)) continue;
            // (The secret passage is cut through the mountain, all the way from behind the throne room.)
            const own = land && o && p.z < (o.kind === 'dock' ? this.level.exit!.z - 4 : o.z + o.r + 1) && Math.abs(p.x - o.x) < o.r + 12 ? land : null;
            const [wall, style, H] = own ? [own, own.style, onStair(o, p.x, p.z, 8) ? Math.min(own.high, 3.4) : own.high] : [levelWall, levelStyle, this.wallHeight];
            if (o && ((Math.abs(p.x - o.gate.x) < 13 && p.z < o.gate.z + 5) || (Math.abs(p.x - o.gate.x) < 7 && p.z < o.gate.z + 11))) continue;
            if (style === 'forest') {
              if (d <= 4) forestTile(rng, d, p.x, p.z, forest);
              continue;
            }
            if (style === 'rock' && d <= 3) {
              // Cave rock: big, rough boulders of every height (no bricks, no straight tops).
              if (d === 1 || rng() < 0.55) {
                const k = 1.15 + rng() * 0.45;
                const h = H * (d === 1 ? 0.55 + rng() * 0.45 : 0.35 + rng() * 0.6);
                q.setFromEuler(e.set(rng() * 3, rng() * 3, rng() * 3));
                rocks.push(new THREE.Matrix4().compose(v.set(p.x + (rng() - 0.5) * 0.6, h * 0.55, p.z + (rng() - 0.5) * 0.6), q, s.set(k, h * 0.65, k)));
                rockColors.push(new THREE.Color().setHSL(wall.h + (rng() - 0.5) * 0.06, wall.s + (rng() - 0.5) * 0.06, wall.l + (rng() - 0.5) * 0.08));
              }
              continue;
            }
            if (style === 'basalt') {
              // Cooled lava: six-sided columns packed together, broken off at every height, taller further back.
              const column = (x: number, z: number, k: number, h: number) => {
                q.setFromEuler(e.set((rng() - 0.5) * 0.05, rng() * 3, (rng() - 0.5) * 0.05));
                columns.push(new THREE.Matrix4().compose(v.set(x, -0.1, z), q, s.set(k, h, k)));
                columnColors.push(new THREE.Color().setHSL(wall.h + (rng() - 0.5) * 0.05, wall.s * (0.6 + rng() * 0.8), wall.l * (0.4 + rng() * 0.4)));
              };
              if (d === 1) for (const [ox, oz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) column(p.x + ox + (rng() - 0.5) * 0.12, p.z + oz + (rng() - 0.5) * 0.12, 0.6 + rng() * 0.1, H * (0.55 + rng() * 0.4));
              else if (d <= 3) column(p.x + (rng() - 0.5) * 0.4, p.z + (rng() - 0.5) * 0.4, 1.2 + rng() * 0.25, H * (d === 2 ? 0.75 + rng() * 0.4 : 0.9 + rng() * 0.6));
              continue;
            }
            // (The chieftain's hall is stone, and taller than the camp's stakes.)
            const keep = this.keep && Math.max(Math.abs(p.x - this.keep.x), Math.abs(p.z - this.keep.z)) < this.keep.r + 6 ? KEEP_HEIGHT : 0;
            if (style === 'palisade' && !keep) {
              // Sharpened log stakes along the edge; beyond, the trodden ground of the camp.
              if (d === 1)
                for (const [ox, oz] of [[-0.68, -0.5], [0, -0.62], [0.68, -0.5], [-0.62, 0.5], [0, 0.62], [0.62, 0.5]]) {
                  const h = H + (rng() - 0.5) * 1.2;
                  const jx = p.x + ox + (rng() - 0.5) * 0.16;
                  const jz = p.z + oz + (rng() - 0.5) * 0.2;
                  q.setFromEuler(e.set((rng() - 0.5) * 0.08, rng() * 3, (rng() - 0.5) * 0.08));
                  stakes.push(new THREE.Matrix4().compose(v.set(jx, 0, jz), q, s.set(1, h, 1)));
                  tips.push(new THREE.Matrix4().compose(v.set(jx, h, jz), q, s.set(1, 1, 1)));
                }
              continue;
            }
            // (In the crypt the walls round a flight of stairs are as high as those at its top.)
            const lift = crisp && !own && d <= 3 && upBeside(col, r) ? this.level.storey!.high : 0;
            if (d === 1) {
              const tall = (keep || H) + lift;
              for (let row = 0; row < Math.ceil(tall); row++) {
                const h = Math.min(1, tall - row);
                mat4.compose(v.set(p.x, row + h / 2, p.z), q.identity(), s.set(1, h, 1));
                blocks.push(mat4.clone());
                const vary = 0.25; // the stones themselves are painted (masonryMaterial)
                blockColors.push(new THREE.Color().setHSL(wall.h + (rng() - 0.5) * 0.08 * vary, wall.s + (rng() - 0.5) * 0.05 * vary, wall.l + (rng() - 0.5) * 0.08 * vary - (row === 0 ? 0.03 : 0) + (crisp && row === Math.ceil(tall) - 1 ? 0.05 : 0)));
              }
            } else if (d <= 3) {
              const jitter = (rng() - 0.5) * 0.4;
              caps.push(new THREE.Matrix4().compose(v.set(p.x, (keep || H) + lift - 0.25 + jitter, p.z), q.identity(), s.set(1, 1, 1)));
            }
          }
        if (!blocks.length && !caps.length && !trunks.length && !rocks.length && !stakes.length && !columns.length && !bushes.length) continue;
        const chunk = new THREE.Group();
        const mats: THREE.Material[] = [];
        const fronts: THREE.Mesh[] = [];
        const add = (geo: THREE.BufferGeometry, list: THREE.Matrix4[], material: THREE.MeshStandardMaterial, colors?: THREE.Color[]) => {
          if (!list.length) return;
          if (!outdoor) keepFoot(material, 0.6, 1.2);
          const mesh = new THREE.InstancedMesh(geo, material, list.length);
          list.forEach((mm, i) => {
            mesh.setMatrixAt(i, mm);
            if (colors) mesh.setColorAt(i, colors[i]);
          });
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          const front = frontOf(mesh);
          fronts.push(front);
          chunk.add(front, mesh);
          mats.push(material);
        };
        const wall = levelWall;
        const capColor = c.setHSL(wall.h, wall.s * 0.8, wall.l * 0.75).clone();
        add(blockGeo, blocks, this.masonry(), blockColors);
        add(capGeo, caps, this.masonry(), caps.map(() => capColor));
        add(trunkGeo, trunks, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), trunkColors);
        add(bushGeo, bushes, grown(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), 'leaf', this.surface), bushColors);
        add(flowerGeo, flowers, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, flatShading: true }), flowerColors);
        add(rockGeo, rocks, outdoor ? grown(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 'mossy') : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), rockColors);
        add(columnGeo, columns, basaltMaterial(this.room.feature === 'dragonlair' ? 1 : 0.8, this.surface), columnColors);
        add(stakeGeo, stakes, new THREE.MeshStandardMaterial({ color: c.setHSL(wall.h, wall.s, wall.l).getHex(), roughness: 0.9, flatShading: true }));
        add(tipGeo, tips, new THREE.MeshStandardMaterial({ color: c.setHSL(wall.h, wall.s * 0.8, wall.l * 1.3).getHex(), roughness: 0.9, flatShading: true }));
        this.group.add(chunk);
        const x0 = m.originX + cc * TILE;
        // Only chunks near the camera are drawn (a level is 400 m long; fog hides the rest).
        chunk.userData.centre = { x: x0 + (CHUNK * TILE) / 2, z: m.originZ + cr * TILE + (CHUNK * TILE) / 2 };
        this.nearOnly.push([chunk, 75]);
        const z0 = m.originZ + cr * TILE;
        // (Undergrowth is too low to hide anyone; the trees see to themselves.)
        if (!outdoor) this.chunks.push({ minX: x0, maxX: x0 + CHUNK * TILE, minZ: z0, maxZ: z0 + CHUNK * TILE, mats, fronts, opacity: 1 });
      }
  }

  /** The safe place beyond the exit gate: its buildings, fires and people. */
  private buildOutpost(): void {
    const o = this.level.outpost;
    if (!o) return;
    const works = OUTPOST_WORKS[o.kind](o, this.level.seed);
    this.raise(works);
    this.ashOver(o, works.blocks);
  }

  /** Ash in the air of an outpost, and lying on its ground. */
  private ashOver(o: Outpost, blocks: readonly Circle[]): void {
    const { falls, lies } = ASH[o.kind];
    const dice = mulberry32(this.level.seed ^ 0xa54);
    const count = Math.round(falls * (this.light ? 260 : 700));
    if (count) {
      const flakes = Array.from({ length: count }, () => {
        const [a, d] = [dice() * 6.283, Math.sqrt(dice()) * (o.r + 4)];
        return { x: o.x + Math.sin(a) * d, z: o.z + Math.cos(a) * d, speed: 0.7 + dice() * 0.9, seed: dice() * 10 };
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 4).fill(1), 4));
      const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), color: 0xf4ebe4, size: 0.42, vertexColors: true, transparent: true, depthWrite: false }));
      cloud.frustumCulled = false;
      cloud.visible = false;
      this.group.add(cloud);
      this.ashfall = { cloud, flakes, x: o.x, z: o.z, far: o.r + 40 };
    }
    // Drifts: low pale mounds, against whatever stands there as often as not. (All one shape to draw.)
    const at = new THREE.Object3D();
    const mound = new THREE.CircleGeometry(0.5, 13).rotateX(-Math.PI / 2).toNonIndexed();
    const p = mound.getAttribute('position');
    const tone = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const [px, pz] = [p.getX(i), p.getZ(i)];
      const rim = Math.hypot(px, pz) > 0.1;
      const ragged = rim ? 1 + 0.2 * Math.sin(Math.atan2(pz, px) * 3 + 1) + 0.12 * Math.sin(Math.atan2(pz, px) * 5) : 1;
      p.setXYZ(i, px * ragged, rim ? 0 : 0.09, pz * ragged);
      tone.set([1, 1, 1, rim ? 0.12 : 1], i * 4);
    }
    mound.setAttribute('color', new THREE.BufferAttribute(tone, 4));
    mound.computeVertexNormals();
    const drifts = new THREE.InstancedMesh(mound, new THREE.MeshLambertMaterial({ color: 0xcfc6c0, vertexColors: true, transparent: true, opacity: 0.6 + 0.4 * lies, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Math.round(170 * lies));
    let n = 0;
    for (let tries = 0; n < drifts.count && tries < 900; tries++) {
      const by = dice() < 0.5 ? blocks[Math.floor(dice() * blocks.length)] : null;
      const [a, d] = [dice() * 6.283, by ? by.radius + 0.5 + dice() : Math.sqrt(dice()) * (o.r - 1)];
      const [x, z] = [(by ?? o).x + Math.sin(a) * d, (by ?? o).z + Math.cos(a) * d];
      const wide = (1.4 + dice() * 2.6) * (0.7 + 0.5 * lies);
      if (Math.hypot(x - o.x, z - o.z) < 3.2 + wide / 2 || !this.map.clear(x, z, wide * 0.35) || inWater(o, x, z)) continue; // (the fire keeps its place clear)
      at.position.set(x, 0.08 + n * 0.0002, z);
      at.rotation.y = dice() * 6.283;
      at.scale.set(wide, 1, wide * (0.5 + dice() * 0.5));
      at.updateMatrix();
      drifts.setMatrixAt(n++, at.matrix);
    }
    drifts.count = n;
    drifts.receiveShadow = true;
    drifts.renderOrder = 1;
    drifts.computeBoundingSphere();
    this.group.add(drifts);
  }

  /** The level's caves and buildings: their floors and walls, what stands in them, and their doors. */
  private buildAnnexes(): void {
    const m = this.map;
    for (const a of this.level.annexes ?? []) {
      const look = ANNEX_LOOKS[a.kind];
      const { x0, x1, z0, z1 } = a.box;
      const mark = (o: THREE.Object3D) => {
        o.userData.annex = a.kind;
        this.group.add(o);
      };
      const [w, d] = [x1 - x0, z1 - z0];
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 8, 12).rotateX(-Math.PI / 2), groundMaterial(look.ground ?? 'earth', new THREE.Color(look.floor), new THREE.Color(look.fog), this.surface));
      sheet.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
      sheet.receiveShadow = true;
      mark(sheet);
      this.nearOnly.push([sheet, 90]);
      const rng = mulberry32(this.level.seed ^ 0xca7e ^ a.kind.charCodeAt(1));
      const rock = crag();
      const board = new THREE.BoxGeometry(1, 1, 1);
      const [q, e, v, s] = [new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()];
      const wood = look.made === 'boards';
      const cut = look.made === 'blocks';
      for (let r0 = m.row(z0 + 1); r0 < m.row(z1 - 1); r0 += CHUNK / 2)
        for (let c0 = m.col(x0 + 1); c0 < m.col(x1 - 1); c0 += CHUNK / 2) {
          const list: { at: THREE.Matrix4; color: THREE.Color }[] = [];
          const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tint: number) =>
            list.push({ at: new THREE.Matrix4().compose(v.set(x, y, z), q, s.set(sx, sy, sz)), color: new THREE.Color().setHSL(look.wall[0] + (rng() - 0.5) * 0.03, look.wall[1] + (rng() - 0.5) * 0.08, look.wall[2] * tint) });
          for (let r = r0; r < r0 + CHUNK / 2; r++)
            for (let c = c0; c < c0 + CHUNK / 2; c++) {
              if (m.isFloor(c, r)) continue;
              const deep = this.depth(c, r);
              const p = m.centre(c, r);
              if (wood) {
                // Upright boards with a rail along them, and nothing behind.
                if (deep > 1) continue;
                q.identity();
                for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
                  if (!m.isFloor(c + dx, r + dz)) continue;
                  for (let i = 0; i < 5; i++) {
                    const u = (i - 2) * 0.4;
                    put(p.x + dx * 0.92 + (dz ? u : 0), look.high / 2, p.z + dz * 0.92 + (dx ? u : 0), dz ? 0.385 : 0.14, look.high + (rng() - 0.5) * 0.12, dx ? 0.385 : 0.14, 0.75 + rng() * 0.45);
                  }
                  for (const y of [0.22, look.high - 0.35]) put(p.x + dx * 0.98, y, p.z + dz * 0.98, dz ? 2.02 : 0.2, 0.24, dx ? 2.02 : 0.2, 0.5);
                }
                continue;
              }
              if (cut) {
                // Courses of cut stone on a core that is dark on top.
                if (deep > 1) continue;
                q.identity();
                put(p.x, look.high / 2 - 0.1, p.z, 1.98, look.high - 0.2, 1.98, 0.5);
                for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
                  if (!m.isFloor(c + dx, r + dz)) continue;
                  const tall = look.high / 5;
                  for (let y = 0; y < 5; y++)
                    for (const [u, long] of y % 2 ? [[-0.5, 0.97], [0.5, 0.97]] : [[-0.76, 0.46], [0, 0.98], [0.76, 0.46]]) {
                      const out = 0.99 + rng() * 0.05;
                      put(p.x + dx * out + (dz ? u : 0), (y + 0.5) * tall, p.z + dz * out + (dx ? u : 0), dz ? long : 0.16, tall - 0.04, dx ? long : 0.16, 0.8 + rng() * 0.4);
                    }
                }
                continue;
              }
              // Packed earth and stones, bulging inwards, higher further back.
              if (deep > 3 || (deep > 1 && rng() < 0.3)) continue;
              const h = look.high * (deep === 1 ? 0.75 + rng() * 0.55 : 1.05 + deep * 0.2 + rng() * 0.4);
              for (let i = 0; i < (deep === 1 ? 2 : 1); i++) {
                q.setFromEuler(e.set((rng() - 0.5) * 0.4, rng() * 6, (rng() - 0.5) * 0.4));
                const k = i ? 0.6 : 1;
                put(p.x + (rng() - 0.5) * (i ? 1.5 : 0.5), h * k * 0.42, p.z + (rng() - 0.5) * (i ? 1.5 : 0.5), (1.3 + rng() * 0.4) * k, h * k * 0.62, (1.3 + rng() * 0.4) * k, (0.65 + rng() * 0.5) * (deep === 1 ? 1 : 0.7));
              }
            }
          if (!list.length) continue;
          const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
          keepFoot(mat, 0.5, 1.1);
          const mesh = new THREE.InstancedMesh(wood || cut ? board : rock, mat, list.length);
          list.forEach((l, i) => {
            mesh.setMatrixAt(i, l.at);
            mesh.setColorAt(i, l.color);
          });
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          const [bx, bz] = [m.originX + c0 * TILE, m.originZ + r0 * TILE];
          mesh.userData.centre = { x: bx + (CHUNK * TILE) / 4, z: bz + (CHUNK * TILE) / 4 };
          const front = frontOf(mesh);
          mesh.add(front);
          mark(mesh);
          this.nearOnly.push([mesh, look.far + 6]);
          this.chunks.push({ minX: bx, maxX: bx + (CHUNK * TILE) / 2, minZ: bz, maxZ: bz + (CHUNK * TILE) / 2, mats: [mat], fronts: [front], opacity: 1 });
        }
      this.raise(annexWorks(a, m, this.level.seed), 56);
    }
  }

  /** Puts up what an outpost or a cave is given: buildings, fires, people. Drawn within `range` m. */
  private raise(w: OutpostWorks, range = 80): void {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide });
    const place = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, z: number, turn: number, far = range) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = turn;
      const b = w.building;
      if (b && Math.hypot(x - b.x, z - b.z) < b.r) partOf(mesh, b.x, b.z);
      this.group.add(mesh);
      this.nearOnly.push([mesh, far]);
      return mesh;
    };
    for (const s of w.still) {
      const mesh = place(s.geo, mat, s.x, s.z, s.turn);
      mesh.castShadow = mesh.receiveShadow = true;
      if (!s.wide) continue;
      mesh.userData.wide = s.wide;
      mesh.userData.read = w.picture?.x === s.x && w.picture.z === s.z;
      this.occluders.push(mesh);
    }
    for (const s of w.lit) place(s.geo, this.glow(s.color, s.color, 0.9), s.x, s.z, s.turn);
    if (w.picture) {
      const { file, x, y, z, out, turn, w: across, h, wide } = w.picture;
      this.mapAt = { x: x + Math.sin(turn) * 1.5, z: z + Math.cos(turn) * 1.5 };
      const map = typeof document === 'undefined' ? null : new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}art/${file}`);
      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8; // (sharp from the side as well)
      }
      const paint = new THREE.MeshStandardMaterial({ map, roughness: 0.95, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 }); // (can be read in the shade)
      const mesh = place(new THREE.PlaneGeometry(across, h).translate(0, y, out), paint, x, z, turn);
      mesh.receiveShadow = true;
      mesh.userData.wide = wide;
      mesh.userData.read = true;
      mesh.userData.picture = map; // (this level's own: freed with it)
      this.occluders.push(mesh);
    }
    if (w.dark) place(w.dark.geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), w.dark.x, w.dark.z, 0);
    this.obstacles.push(...w.blocks);
    // (Not over whoever sits there.)
    this.logs.push(...w.logs.filter((l) => !w.folk.some((f) => f.task === 'sit' && Math.hypot(f.x - l.x, f.z - l.z) < 1.2)));
    for (const f of w.fires) this.flame(f.x, f.y, f.z, f.size, f.intensity, f.reach, f.color ?? 0xffa048, 0xffa040, f.loud);
    for (const s of w.wheels) {
      const mesh = place(s.geo, mat, s.x, s.z, s.turn);
      mesh.position.y = s.y;
      mesh.castShadow = true;
      this.wheels.push({ obj: mesh, speed: s.speed, ...(s.mill ? { mill: true } : {}) });
    }
    if (w.water) {
      const { x0, x1, z0, z1 } = w.water;
      const sheet = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
      // (Red: how far across, from this bank to the other.)
      sheet.setAttribute('color', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0], 3));
      const river = new THREE.Mesh(sheet, riverMaterial(this.surface, x1 - x0));
      river.position.set((x0 + x1) / 2, landAt((x0 + x1) / 2, (z0 + z1) / 2) + 0.07, (z0 + z1) / 2);
      river.receiveShadow = true;
      river.renderOrder = 1;
      this.group.add(river);
      this.nearOnly.push([river, 95]);
    }
    if (w.mist) {
      // Layers of it, thicker the deeper; nothing shows through the last.
      const { x0, x1, z0, z1 } = w.mist;
      const flat = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
      for (const [y, opacity] of [[-MIST_DEEP, 1], [-MIST_DEEP * 0.72, 0.5], [-MIST_DEEP * 0.45, 0.28]]) {
        const sheet = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: MIST, transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false }));
        sheet.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
        this.group.add(sheet);
        this.nearOnly.push([sheet, (z1 - z0) / 2 + 45]);
      }
    }
    for (const s of w.smoke)
      for (let i = 0; i < 3; i++) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd8d4cc, transparent: true, opacity: 0, depthWrite: false }));
        this.group.add(sprite);
        this.nearOnly.push([sprite, 70]);
        this.steam.push({ prop: -1, sprite, x: s.x, y: s.y, z: s.z, seed: i / 3 });
      }
    if (w.jeweller) this.jewellerAt = w.jeweller;
    for (const f of w.folk) {
      const one = new Folk(f);
      this.folk.push(one);
      this.group.add(one.group);
      this.nearOnly.push([one.group, 45]);
    }
  }

  /** The exit door: a stone frame and portcullis set in the north wall, a glowing portal behind. */
  private buildExit(): void {
    const e = this.level.exit;
    if (!e) return;
    const trimMat = new THREE.MeshStandardMaterial({ color: this.room.stone, roughness: 0.9, flatShading: true });
    const ironMat = this.room.outdoor
      ? new THREE.MeshStandardMaterial({ color: 0x5a3c22, roughness: 0.9, flatShading: true }) // wooden gate
      : new THREE.MeshStandardMaterial({ color: 0x26221f, metalness: 0.6, roughness: 0.5, flatShading: true });
    const gate = new THREE.Group();
    gate.position.set(e.x, 0, e.z);
    const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(GATE_HALF_WIDTH * 2, GATE_HEIGHT), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    voidPlane.position.set(0, GATE_HEIGHT / 2, 0.04);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(GATE_HALF_WIDTH * 2 + 1.6, 0.8, 0.9), trimMat);
    lintel.position.set(0, GATE_HEIGHT + 0.4, 0.4);
    const postGeo = new THREE.BoxGeometry(0.8, GATE_HEIGHT, 0.9);
    const postL = new THREE.Mesh(postGeo, trimMat);
    postL.position.set(-GATE_HALF_WIDTH - 0.4, GATE_HEIGHT / 2, 0.4);
    const postR = postL.clone();
    postR.position.x = GATE_HALF_WIDTH + 0.4;
    for (const o of [lintel, postL, postR]) o.castShadow = o.receiveShadow = true;
    const bars = portcullis(ironMat);
    bars.position.z = 0.35;
    this.exitBars = bars;
    const portal = new THREE.Mesh(
      new THREE.PlaneGeometry(GATE_HALF_WIDTH * 2, GATE_HEIGHT),
      new THREE.MeshBasicMaterial({ color: 0xfff1c0, map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    portal.position.set(0, GATE_HEIGHT / 2, 0.08);
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(GATE_HALF_WIDTH * 2, GATE_HEIGHT), new THREE.MeshBasicMaterial({ color: 0xffb53c, transparent: true, opacity: 0, depthWrite: false }));
    veil.position.set(0, GATE_HEIGHT / 2, 0.06);
    this.exitVeil = veil;
    this.exitPortal = portal;
    const light = new THREE.PointLight(0xffe0a0, 0, 16, 1.5);
    light.position.set(0, 2.2, 2);
    this.exitLight = light;
    if (this.level.outpost) {
      // Nothing but the road behind it.
      this.exitVeil = this.exitPortal = null;
      gate.add(lintel, postL, postR, bars, light);
    } else gate.add(voidPlane, veil, lintel, postL, postR, bars, portal, light);
    this.group.add(gate);
    if (this.room.feature === 'throne' && this.level.outpost) this.hideExit(e);
  }

  /** False masonry before the exit at `e`, the chieftain's banner over it. It doesn't quite fit: light shows at its edges. */
  private hideExit(e: { x: number; z: number }): void {
    this.hidden = true;
    const [w, h] = [GATE_HALF_WIDTH * 2 + 1.7, GATE_HEIGHT + 1];
    const k = new Kit();
    const dice = mulberry32(this.level.seed ^ 0x5ec2e7);
    const rows = 6;
    for (let y = 0; y < rows; y++) for (let i = -1; i < 4; i++) {
      const long = w / 4;
      const [x0, x1] = [Math.max(-w / 2, -w / 2 + (i + (y % 2) / 2) * long), Math.min(w / 2, -w / 2 + (i + 1 + (y % 2) / 2) * long)];
      if (x1 - x0 < 0.2) continue;
      k.box(x1 - x0 - 0.05, h / rows - 0.05, 0.4 + dice() * 0.14, [0x6f6a66, 0x625d5a, 0x7a746e, 0x5a5552][Math.floor(dice() * 4)], (x0 + x1) / 2, (y + 0.5) * (h / rows), 0);
    }
    // The banner hangs crooked, and a few stones have scraped the floor.
    k.box(2.5, 0.14, 0.14, 0x4a3222, 0, h - 0.5, 0.42, 0, 0, 0.05);
    for (let i = 0; i < 4; i++) k.box(0.5, 2.7 - [0.1, 0.5, 0.2, 0.7][i], 0.05, i % 2 ? 0xa31c22 : 0xc8282c, -0.78 + i * 0.52, h - 0.55 - (2.7 - [0.1, 0.5, 0.2, 0.7][i]) / 2, 0.44, 0, 0, 0.05);
    for (let i = 0; i < 5; i++) k.box(0.07, 0.03, 1.1 + dice() * 0.6, 0xb0a898, -1.4 + i * 0.7, 0.05, 1.2, 0, 0.5 + dice() * 0.2);
    const wall = new THREE.Mesh(k.build(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
    wall.castShadow = wall.receiveShadow = true;
    const slit = new Kit();
    for (const s of [-1, 1]) slit.box(0.07, h - 0.3, 0.05, 0xffffff, s * (w / 2 + 0.01), h / 2, 0.1);
    slit.box(w, 0.06, 0.05, 0xffffff, 0, h + 0.01, 0.1);
    // The mountain over the passage: nobody sees the steps from above before they're found.
    const rock = new Kit();
    let last: { x: number; z: number } | null = null;
    for (const p of this.level.outpost?.stair ?? []) {
      if (p.z > e.z - 1.2 || (last && Math.hypot(p.x - last.x, p.z - last.z) < 2)) continue;
      last = p;
      for (const x of [-1.5, 1.5]) rock.add(new THREE.IcosahedronGeometry(2.3 + dice() * 0.6, 0), [0x5c5348, 0x4f473e, 0x675d50][Math.floor(dice() * 3)], p.x - e.x + x + dice() * 0.6 - 0.3, 3 + dice() * 0.8, p.z - e.z - 1.15, dice() * 3, dice() * 3, 0);
    }
    const over = new THREE.Mesh(rock.build(), wall.material);
    const g = (this.cover = new THREE.Group());
    g.add(over, wall, new THREE.Mesh(slit.build(), this.glow(0xffd890, 0xffd890, 1.2)));
    g.position.set(e.x, 0, e.z + 1.15);
    this.group.add(g);
  }

  /**
   * The gate home, in the lair: two dragon-horned basalt pillars round a golden light. It lies buried
   * until the Ash King falls, then rises north of the middle; walking through it ends the run.
   */
  private buildGateHome(): void {
    const lair = this.level.halls.find((h) => h.kind === 'boss');
    if (this.level.exit || !lair) return;
    const stone = new THREE.MeshStandardMaterial({ color: 0x9a8a80, roughness: 0.85, flatShading: true });
    const gold = this.glow(0x5a3a08, 0xffb030, 1.5);
    const g = new THREE.Group();
    g.position.set(lair.x, 0, lair.z - lair.r * 0.42);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0, turn = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.z = turn;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    const W = GATE_HALF_WIDTH + 0.7;
    for (const k of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.62, 0.82, 5.4, 6), stone, k * W, 2.7);
      add(new THREE.CylinderGeometry(1.0, 1.15, 0.6, 6), stone, k * W, 0.3);
      for (const y of [1.3, 4.6]) add(new THREE.CylinderGeometry(0.76 - y * 0.02, 0.78 - y * 0.02, 0.16, 6), gold, k * W, y);
      // Great horns curving up and in.
      add(new THREE.CylinderGeometry(0.34, 0.6, 1.5, 6), stone, k * (W + 0.18), 5.9, 0, -k * 0.25);
      add(new THREE.ConeGeometry(0.34, 1.8, 6), stone, k * (W + 0.02), 7.3, 0, k * 0.38);
    }
    add(new THREE.BoxGeometry(W * 2 + 0.6, 0.7, 0.9), stone, 0, 5.1);
    add(new THREE.OctahedronGeometry(0.55, 0).scale(1, 1.3, 0.8), gold, 0, 5.3, 0.2);
    const portal = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 2 - 1, 4.8),
      new THREE.MeshBasicMaterial({ color: 0xffd070, map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    portal.position.y = 2.4;
    // The light itself, thick enough to read as a doorway from across the hall.
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 1.2, 4.75), new THREE.MeshBasicMaterial({ color: 0xffb53c, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    veil.position.set(0, 2.38, -0.05);
    g.add(veil);
    const light = new THREE.PointLight(0xffc860, 0, 18, 1.5);
    light.position.set(0, 2.4, 1.5);
    g.add(portal, light);
    this.exitPortal = portal;
    this.exitLight = light;
    this.gateHome = g;
    this.group.add(g);
  }

  /**
   * A tall column of light over the guardian's hall, seen through the fog from anywhere, so "north"
   * always has a goal in it.
   */
  private buildBeacon(): void {
    const boss = this.level.halls.find((h) => h.kind === 'boss');
    if (!boss || this.level.halls.length < 3) return;
    const color = this.room.outdoor ? 0xffd27a : this.room.torchFlame;
    const g = new THREE.Group();
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 3.2, 70, 16, 1, true).translate(0, 35, 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    const top = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    top.position.y = 40;
    top.scale.setScalar(16);
    g.add(column, top);
    g.position.set(boss.x, 0, boss.z);
    this.beacon = g;
    this.group.add(g);
  }

  /**
   * A landmark: unique, tall and lit, in the level's look (a giant oak, a geode, an obelisk, a war
   * banner, a lamp tower, a forge stack), with a glow on top seen from afar.
   */
  private buildLandmark(obj: THREE.Group, rng: () => number, name?: string): void {
    const room = this.room;
    const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });
    let glowColor = 0xffe0a0;
    let top = 14;
    switch (room.feature) {
      case 'woodland': {
        // A giant oak, standing out from the green woods: each of the three has a crown of its own colour.
        const look = OAKS[name ?? ''] ?? OAKS['the Ember Oak'];
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 11, 9).translate(0, 5.5, 0), grown(mat(0x6a3e1e), 'bark'));
        obj.add(trunk);
        const leaves = look.leaves.map((c) => grown(mat(c, { emissive: c, emissiveIntensity: look.light }), 'leaf', this.surface)); // (bright from below, too)
        for (let i = 0; i < 6; i++) {
          const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), leaves[i % 3]);
          blob.scale.setScalar(3.4 + rng() * 1.6);
          const a = (i / 6) * Math.PI * 2;
          blob.position.set(Math.cos(a) * 2.6, 12 + (i % 2) * 2.2, Math.sin(a) * 2.6);
          blob.rotation.set(rng() * 3, rng() * 3, rng() * 3);
          obj.add(blob);
        }
        glowColor = look.glow;
        top = 17;
        break;
      }
      case 'crystals': {
        // A huge geode: tall magenta shards round a glowing heart.
        const shard = this.glow(0xff5fd8, 0xff3fc8, 0.9, { roughness: 0.2 });
        for (let i = 0; i < 7; i++) {
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), shard);
          const a = (i / 7) * Math.PI * 2;
          m.position.set(Math.cos(a) * 1.4, 3 + rng() * 2, Math.sin(a) * 1.4);
          m.scale.set(1.2, 5 + rng() * 4, 1.2);
          m.rotation.set((rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
          obj.add(m);
        }
        this.flame(obj.position.x, 4, obj.position.z, 0, 40, 30, 0xff6ae0, 0xff6ae0, 0);
        glowColor = 0xff7ae8;
        top = 12;
        break;
      }
      case 'brazier': {
        // A rune obelisk with a ghostly green flame.
        const stone = mat(0x3a3640);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 13, 4).translate(0, 6.5, 0), stone);
        shaft.rotation.y = Math.PI / 4;
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1, 4.2), stone);
        base.position.y = 0.5;
        const rune = this.glow(0x0a2a14, 0x5dff8a, 1.4);
        for (let i = 0; i < 4; i++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 8, 0.25), rune);
          const a = (i / 4) * Math.PI * 2;
          strip.position.set(Math.cos(a) * 1.15, 6, Math.sin(a) * 1.15);
          obj.add(strip);
        }
        obj.add(shaft, base);
        this.flame(obj.position.x, 13.5, obj.position.z, 3.5, 30, 30, 0x6dff9a, 0x8dffb0, 0);
        glowColor = 0x6dff9a;
        top = 15;
        break;
      }
      case 'throne': {
        // A towering war banner of the orc horde.
        const wood = mat(0x4a3020);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 15, 8).translate(0, 7.5, 0), wood);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.35, 0.35), wood);
        bar.position.y = 13.5;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 8, 1, 4), mat(0x9a1a24, { side: THREE.DoubleSide }));
        cloth.position.set(0, 9.4, 0.1);
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), mat(0xe8dcc0));
        skull.position.set(0, 11, 0.4);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 5), mat(0xd8a83a, { metalness: 0.7, roughness: 0.3 }));
        finial.position.y = 15.6;
        obj.add(pole, bar, cloth, skull, finial);
        this.flame(obj.position.x + 2, 1.5, obj.position.z + 2, 2.4, 24, 24, room.torchLight, room.torchFlame, 0);
        glowColor = 0xff6a4a;
        top = 16.5;
        break;
      }
      case 'puddles': {
        // An old lamp tower rising out of the water.
        const stone = mat(0x5a6070);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 12, 10).translate(0, 6, 0), stone);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), this.glow(0x2a8aa8, 0x7fe8ff, 1.6));
        lamp.position.y = 13;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.6, 10), mat(0x3a3f4a));
        roof.position.y = 14.6;
        obj.add(tower, lamp, roof);
        this.flame(obj.position.x, 13, obj.position.z, 0, 34, 34, 0x7fe8ff, 0x7fe8ff, 0);
        glowColor = 0x8fefff;
        top = 15.5;
        break;
      }
      case 'lava': {
        // A great forge stack, glowing at the top, embers rising.
        const stone = mat(0x2a2224);
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.8, 15, 8).translate(0, 7.5, 0), stone);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.35, 6, 16).rotateX(Math.PI / 2), this.glow(0x4a1004, 0xff6a1a, 1.8));
        rim.position.y = 15;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 0.6, 8, 1, true), this.glow(0x4a1004, 0xff5010, 1.2, { side: THREE.DoubleSide }));
        band.position.y = 5;
        obj.add(stack, rim, band);
        this.flame(obj.position.x, 15.5, obj.position.z, 4, 30, 34, 0xff6a20, 0xff8a30, 0);
        glowColor = 0xff7a30;
        top = 17;
        break;
      }
    }
    // A glow on top, seen through the fog from far away.
    const crown = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: glowColor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.85 }));
    crown.position.y = top;
    crown.scale.setScalar(7);
    obj.add(crown);
  }

  /** What treasure lies in (chestShapes.ts): some of it made, some not. */
  private buildChests(): void {
    // (After the level's own come those in its caves, which people left there.)
    const own = this.level.chests.length;
    [...this.level.chests, ...this.prizes.map((a) => a.prize)].forEach((c, i) => this.putChest(this.room.feature, i < own && isWild(this.level.seed, i), c));
  }

  /** The test run's: one of each to look at, with nothing to take. They open for whoever steps up, and shut again. */
  showChests(at: readonly { x: number; z: number; feature: RoomFeature; wild: boolean }[]): void {
    for (const c of at) this.shown.push({ x: c.x, z: c.z, chest: this.putChest(c.feature, c.wild, c) });
  }

  private readonly shown: { x: number; z: number; chest: { target: number } }[] = [];

  private putChest(feature: RoomFeature, wild: boolean, c: { x: number; z: number }): { target: number } {
    const mat = this.once('chest', worksMaterial);
    const shape = chestShape(feature, wild);
    const chest = new THREE.Group();
    chest.position.set(c.x, 0, c.z);
    const home = annexAt(this.level, c.x, c.z);
    if (home) chest.userData.annex = home.kind; // (else it's hidden with the rest of the level from in there)
    const lid = new THREE.Group();
    lid.position.set(0, ...shape.hinge);
    lid.add(new THREE.Mesh(shape.lid, mat));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: shape.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 }));
    glow.position.y = 1.2;
    glow.scale.setScalar(3.2);
    chest.add(new THREE.Mesh(shape.body, mat), new THREE.Mesh(shape.lit, new THREE.MeshBasicMaterial({ vertexColors: true })), lid, glow);
    chest.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.group.add(chest);
    this.obstacles.push({ x: c.x, z: c.z, radius: 0.9 });
    const moving = { lid, swing: shape.swing, open: 0, target: 0, glow };
    this.chestLids.push(moving);
    return moving;
  }

  private glow(color: number, emissive: number, intensity: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, flatShading: true, ...extra });
    m.userData.base = intensity;
    this.glowing.push(m);
    return m;
  }

  private shared = new Map<string, THREE.BufferGeometry | THREE.Material>();
  /** One geometry / material per key, shared by every prop that uses it. */
  private once<T extends THREE.BufferGeometry | THREE.Material>(key: string, make: () => T): T {
    let v = this.shared.get(key);
    if (!v) this.shared.set(key, (v = make()));
    return v as T;
  }

  private buildProp(p: Prop, rng: () => number, index = -1): void {
    const room = this.room;
    const obj = new THREE.Group();
    obj.position.set(p.x, 0, p.z);
    let blocks: Circle | null = { x: p.x, z: p.z, radius: p.r };
    let tall = true;
    const lit = this.flames.length;
    switch (p.kind) {
      case 'tree':
      case 'ancient':
        this.trees.push(someTree(rng, p.x, p.z, p.kind === 'ancient'));
        this.obstacles.push(blocks);
        return;
      case 'boulder': {
        // A mossy boulder with a smaller one leaning on it.
        const stone = this.once('boulder', () => grown(new THREE.MeshStandardMaterial({ color: 0x77786e, roughness: 1, flatShading: true }), 'stone'));
        const moss = this.once('moss', () => grown(new THREE.MeshStandardMaterial({ color: 0x5c7a2c, roughness: 1, flatShading: true }), 'leaf'));
        const rock = this.once('rock', () => new THREE.DodecahedronGeometry(1, 0));
        const k = 1.05 + rng() * 0.25;
        for (const [x, y, z, w, h, m] of [[0, 0.45, 0, 1, 0.85, stone], [0.05, 0.75, 0, 0.86, 0.62, moss], [0.95, 0.2, 0.35, 0.5, 0.45, stone]] as const) {
          const lump = new THREE.Mesh(rock, m);
          lump.position.set(x * k, y * k, z * k);
          lump.scale.set(w * k, h * k, w * k * 0.9);
          lump.rotation.set(0.2, rng() * 6, 0.1);
          obj.add(lump);
        }
        obj.rotation.y = rng() * Math.PI * 2;
        // (About half the hero's height, to vault.)
        obj.scale.y = 0.64;
        blocks.vault = { high: 0.84 * k };
        tall = false;
        break;
      }
      case 'pillar': {
        const stone = this.once('stone', () => new THREE.MeshStandardMaterial({ color: room.stone, roughness: 0.9, flatShading: true }));
        const H = this.keep ? KEEP_HEIGHT : this.wallHeight;
        const shaft = new THREE.Mesh(this.once('shaft', () => new THREE.CylinderGeometry(PILLAR_RADIUS - 0.2, PILLAR_RADIUS - 0.1, H - 1.2, 8)), stone);
        shaft.position.y = H / 2;
        const blockGeo = this.once('pblock', () => new THREE.BoxGeometry(PILLAR_RADIUS * 2.1, 0.6, PILLAR_RADIUS * 2.1));
        const base = new THREE.Mesh(blockGeo, stone);
        base.position.y = 0.3;
        const cap = new THREE.Mesh(blockGeo, stone);
        cap.position.y = H - 0.3;
        obj.add(shaft, base, cap);
        break;
      }
      case 'crystal': {
        const colors = [0x8fe8ff, 0xc89bff, 0x9ffff0];
        const color = colors[Math.floor(rng() * colors.length)];
        const mat = this.once(`crystal${color}`, () => this.glow(color, color, 0.7, { roughness: 0.2, metalness: 0.1 }));
        for (let i = 0; i < 4; i++) {
          const shard = new THREE.Mesh(this.once('shard', () => new THREE.OctahedronGeometry(0.6, 0)), mat);
          const a = (i / 4) * Math.PI * 2 + rng();
          shard.position.set(Math.cos(a) * 0.5, 1 + rng(), Math.sin(a) * 0.5);
          shard.scale.set(0.8, 2.2 + rng() * 1.5, 0.8);
          shard.rotation.set((rng() - 0.5) * 0.6, rng() * Math.PI, (rng() - 0.5) * 0.6);
          obj.add(shard);
        }
        // Crystals glow: a soft light (one of the pooled ones when close).
        this.flame(p.x, 2.5, p.z, 0, 14, 20, 0xb08aff, color, 0);
        break;
      }
      case 'brazier': {
        tall = false;
        const iron = this.once('iron', () => new THREE.MeshStandardMaterial({ color: 0x2a2626, roughness: 0.6, metalness: 0.5, flatShading: true, side: THREE.DoubleSide }));
        const bowl = new THREE.Mesh(this.once('bowl', () => new THREE.CylinderGeometry(1.2, 0.7, 0.7, 10, 1, true)), iron);
        bowl.position.y = 1.35;
        const stand = new THREE.Mesh(this.once('stand', () => new THREE.CylinderGeometry(0.25, 0.5, 1.1, 8)), iron);
        stand.position.y = 0.55;
        const coals = new THREE.Mesh(this.once('coals', () => new THREE.CircleGeometry(1.1, 10).rotateX(-Math.PI / 2)), this.once('coalsMat', () => this.glow(0x3a1206, 0xff4a10, 1.2, { side: THREE.DoubleSide })));
        coals.position.y = 1.5;
        obj.add(bowl, stand, coals);
        this.flame(p.x, 2.1, p.z, 3.2, 30, 30, room.torchLight, room.torchFlame, 2);
        blocks.low = true; // (shots fly through the flames)
        this.openFires.push(blocks);
        break;
      }
      case 'lavapit':
      case 'pool': {
        // A glowing pool of lava: blocks walking (arrows fly over it).
        tall = false;
        const big = p.kind === 'lavapit';
        const R = big ? 3.2 : 2.9;
        const lava = new THREE.Mesh(this.once(`lava${R}`, () => new THREE.CircleGeometry(R, 24).rotateX(-Math.PI / 2)), this.once('lavaMat', () => this.glow(0x4a1004, 0xff5010, 1.6)));
        lava.position.y = 0.03;
        const rim = new THREE.Mesh(
          this.once(`rim${R}`, () => new THREE.TorusGeometry(R + 0.15, 0.35, 5, 24).rotateX(Math.PI / 2)),
          this.once('rimMat', () => new THREE.MeshStandardMaterial({ color: 0x2a1a16, flatShading: true })),
        );
        rim.position.y = 0.1;
        obj.add(lava, rim);
        blocks = { x: p.x, z: p.z, radius: p.r, low: true };
        this.openFires.push(blocks);
        this.flame(p.x, 1.1, p.z, big ? 4.5 : 3.5, big ? 34 : 22, big ? 30 : 22, 0xff5a20, 0xff6a20, big ? 2 : 1.5);
        break;
      }
      case 'spire': {
        // Obsidian spires: tall jagged black shards veined with lava.
        const obsidian = this.once('obsidian', () => new THREE.MeshStandardMaterial({ color: 0x1f1719, roughness: 0.35, metalness: 0.2, flatShading: true }));
        const vein = this.once('vein', () => this.glow(0x3a0a02, 0xff5a10, 1.4));
        for (let i = 0; i < 3; i++) {
          const height = 9 + rng() * 6 - i * 3;
          const shard = new THREE.Mesh(new THREE.ConeGeometry(1.4 - i * 0.35, height, 5).translate(0, height / 2, 0), obsidian);
          shard.position.set((rng() - 0.5) * 1.2 * i, 0, (rng() - 0.5) * 1.2 * i);
          shard.rotation.set((rng() - 0.5) * 0.15, rng() * Math.PI, (rng() - 0.5) * 0.15);
          const crack = new THREE.Mesh(new THREE.BoxGeometry(0.12, height * 0.7, 0.12).translate(0, height * 0.35, 0), vein);
          crack.position.copy(shard.position).add(new THREE.Vector3(0.7 - i * 0.2, 0.3, 0.55));
          crack.rotation.copy(shard.rotation);
          obj.add(shard, crack);
        }
        break;
      }
      case 'boiler':
        obj.add(new THREE.Mesh(this.once('boiler', boilerGeometry), this.once('works', worksMaterial)));
        for (let i = 0; i < 3; i++) {
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdfe8ec, transparent: true, opacity: 0, depthWrite: false }));
          this.group.add(sprite);
          this.nearOnly.push([sprite, 45]);
          this.steam.push({ prop: index, sprite, x: p.x + 0.35, y: 6.2, z: p.z - 0.2, seed: i / 3 + rng() * 0.2 });
        }
        break;
      case 'landmark':
        this.buildLandmark(obj, rng, p.name);
        break;
      case 'stalagmite': {
        const rock = this.once('stalagRock', () => new THREE.MeshStandardMaterial({ color: room.stone, roughness: 1, flatShading: true }));
        for (let i = 0; i < 3; i++) {
          const h = 2.2 + rng() * 3 - i * 0.8;
          const cone = new THREE.Mesh(this.once('stalag', () => new THREE.ConeGeometry(0.7, 1, 6).translate(0, 0.5, 0)), rock);
          cone.scale.set(1 - i * 0.25, h, 1 - i * 0.25);
          cone.position.set((rng() - 0.5) * 0.9 * i, 0, (rng() - 0.5) * 0.9 * i);
          obj.add(cone);
        }
        tall = false;
        break;
      }
      case 'sarcophagus': {
        const stone = this.once('sarcStone', () => new THREE.MeshStandardMaterial({ color: 0xb8ad98, roughness: 0.85, flatShading: true }));
        const body = new THREE.Mesh(this.once('sarcBody', () => new THREE.BoxGeometry(1.2, 0.9, 2.4).translate(0, 0.45, 0)), stone);
        const lid = new THREE.Mesh(this.once('sarcLid', () => new THREE.BoxGeometry(1.35, 0.25, 2.55)), this.once('sarcLidMat', () => new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 0.8, flatShading: true })));
        lid.position.y = 1.02;
        const effigy = new THREE.Mesh(this.once('sarcEffigy', () => new THREE.CapsuleGeometry(0.28, 1.3, 3, 6).rotateX(Math.PI / 2)), stone);
        effigy.position.y = 0.06;
        lid.add(effigy);
        obj.add(body, lid);
        obj.rotation.y = p.angle ?? 0;
        if (index >= 0) this.sarcophagi.set(index, lid);
        // (About half the hero's height, to vault from either side.)
        obj.scale.y = 0.8;
        blocks.vault = { high: 0.94, along: { x: Math.sin(obj.rotation.y), z: Math.cos(obj.rotation.y) } };
        tall = false;
        break;
      }
      case 'candles': {
        blocks = null;
        tall = false;
        const wax = this.once('wax', () => new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.7 }));
        for (let i = 0; i < 4; i++) {
          const h = 0.3 + rng() * 0.5;
          const c = new THREE.Mesh(this.once('candle', () => new THREE.CylinderGeometry(0.07, 0.08, 1, 6).translate(0, 0.5, 0)), wax);
          c.scale.y = h;
          c.position.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7);
          obj.add(c);
        }
        this.flame(p.x, 0.9, p.z, 0.9, 8, 10, room.torchLight, room.torchFlame, 0);
        this.openFires.push({ x: p.x, z: p.z, radius: 0.6, low: true });
        break;
      }
      case 'tent': {
        const hide = this.once(`tent${Math.floor(rng() * 3)}`, () => new THREE.MeshStandardMaterial({ color: [0x8a6a4a, 0x7a3a2a, 0x6a5a3a][Math.floor(rng() * 3)], roughness: 0.95, flatShading: true }));
        const cone = new THREE.Mesh(this.once('tentGeo', () => new THREE.ConeGeometry(2.5, 3.4, 6).translate(0, 1.7, 0)), hide);
        const pole = new THREE.Mesh(this.once('tentPole', () => new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5).translate(0, 3.6, 0)), this.once('wood', () => new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 })));
        obj.add(cone, pole);
        obj.rotation.y = rng() * Math.PI;
        tall = false;
        break;
      }
      case 'campfire': {
        tall = false;
        const wood = this.once('wood', () => new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
        for (let i = 0; i < 4; i++) {
          const log = new THREE.Mesh(this.once('log', () => new THREE.CylinderGeometry(0.15, 0.15, 1.6, 6).rotateZ(Math.PI / 2)), wood);
          log.rotation.y = (i / 4) * Math.PI;
          log.position.y = 0.15;
          obj.add(log);
        }
        const stones = this.once('fireStones', () => new THREE.TorusGeometry(0.95, 0.22, 4, 9).rotateX(Math.PI / 2));
        obj.add(new THREE.Mesh(stones, this.once('stoneMat', () => new THREE.MeshStandardMaterial({ color: 0x555050, flatShading: true }))));
        blocks = { x: p.x, z: p.z, radius: p.r, low: true }; // (shots fly through the flames)
        this.openFires.push(blocks);
        this.flame(p.x, 0.9, p.z, 2.6, 26, 22, 0xff9a40, 0xffa040, 1);
        break;
      }
      case 'rack': {
        tall = false;
        const wood = this.once('wood', () => new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
        const iron = this.once('iron2', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.6, roughness: 0.4, flatShading: true }));
        const bar = new THREE.Mesh(this.once('rackBar', () => new THREE.BoxGeometry(2, 0.15, 0.15)), wood);
        bar.position.y = 1.4;
        obj.add(bar);
        for (const x of [-0.9, 0.9]) {
          const post = new THREE.Mesh(this.once('rackPost', () => new THREE.BoxGeometry(0.15, 1.6, 0.15).translate(0, 0.8, 0)), wood);
          post.position.x = x;
          obj.add(post);
        }
        for (let i = 0; i < 4; i++) {
          const spear = new THREE.Mesh(this.once('spear', () => new THREE.CylinderGeometry(0.04, 0.04, 2.4, 4).translate(0, 1.2, 0)), iron);
          spear.position.set(-0.6 + i * 0.4, 0, 0.12);
          spear.rotation.x = -0.15;
          obj.add(spear);
        }
        obj.rotation.y = rng() * Math.PI;
        break;
      }
      case 'throne': {
        obj.add(new THREE.Mesh(throneGeometry(), this.once('works', worksMaterial)));
        obj.rotation.y = p.angle ?? 0;
        // The carpet, from the steps to the gate.
        const length = (this.keep?.r ?? 14) * 2 - 8;
        const carpet = new THREE.Mesh(carpetGeometry(length), this.once('works', worksMaterial));
        carpet.position.set(p.x + Math.sin(obj.rotation.y) * (length / 2 + 2.6), 0, p.z + Math.cos(obj.rotation.y) * (length / 2 + 2.6));
        carpet.rotation.y = obj.rotation.y;
        carpet.receiveShadow = true;
        this.group.add(carpet);
        tall = false;
        break;
      }
    }
    obj.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.group.add(obj);
    if (index >= 0 && isReacting(p.kind)) {
      this.reacting.add(index, p.kind, obj, this.flames.slice(lit));
      if (blocks) blocks.prop = index;
      if (blocks && p.kind === 'crystal') blocks.leaps = true;
    }
    if (p.kind !== 'landmark') this.nearOnly.push([obj, 58]); // landmarks are seen from afar
    if (tall) this.occluders.push(obj);
    if (blocks) this.obstacles.push(blocks);
  }

  /** Moths round the lamps, and dragonflies where the floor is under water. (The woods have their own: forestLife.ts.) */
  private buildInsects(): void {
    const { feature } = this.room;
    if (feature === 'lava' || feature === 'dragonlair') return; // (nothing so small lives there)
    const rng = mulberry32(this.level.seed ^ 0x307);
    const share = this.light ? 0.5 : 1;
    const lay = (kind: keyof typeof INSECTS, way: Parameters<typeof insectMaterial>[0], copies: Copy[], far: number) => {
      for (const mesh of scatter(INSECTS[kind](), insectMaterial(way, this.surface), copies)) {
        mesh.receiveShadow = false;
        mesh.boundingSphere!.radius += 3; // (they stray)
        this.group.add(mesh);
        this.nearOnly.push([mesh, far]);
      }
    };
    const white = new THREE.Color(0xffffff);
    const moths = this.flames.flatMap((f) => Array.from({ length: rng() < 0.7 * share ? 1 + Math.floor(rng() * 3) : 0 }, (): Copy => ({ x: f.x + (rng() - 0.5) * 0.3, y: f.y + 0.35, z: f.z + (rng() - 0.5) * 0.3, size: 1.1 + rng() * 0.4, turn: 0, color: white })));
    lay('moth', 'moth', moths, 38);
    if (feature !== 'puddles') return;
    const flies: Copy[] = [];
    for (let i = 0; i < 420 * share; i++) {
      const p = this.map.randomFloor(rng, 1);
      if (landAt(p.x, p.z) < 0.1) flies.push({ x: p.x, y: 0.9 + rng() * 0.6, z: p.z, size: 1.2 + rng() * 0.3, turn: 0, color: new THREE.Color([0x2fb8e8, 0x38d08a, 0xe8543a][i % 3]) });
    }
    lay('dragonfly', 'dragonfly', flies, 42);
  }

  /** Scattered floor dressing and the level's special touches (water, lava, fireflies…). */
  private buildFeature(rng: () => number): void {
    const room = this.room;
    const m = this.map;
    const spot = (margin: number) => m.randomFloor(rng, margin);
    switch (room.feature) {
      case 'woodland': {
        this.buildRiver();
        // Long grass and drifting leaves round wherever we're looking; mushrooms and flowers.
        this.group.add(meadowGrass(this.light ? 3500 : 9000, this.surface), fallingLeaves(110, this.surface));
        this.life = new ForestLife(this.level, this.light, this.surface);
        this.group.add(...this.life.around, ...this.life.animals, ...this.life.near.map(([o]) => o));
        this.nearOnly.push(...this.life.near);
        const trail = magicTrail(this.level, this.surface.uTime);
        if (trail) this.group.add(trail);
        const capMat = new THREE.MeshStandardMaterial({ color: 0xd8483a, flatShading: true });
        const stemMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cc, flatShading: true });
        const petal = [0xffd34d, 0xffffff, 0xd98cff].map((col) => new THREE.MeshStandardMaterial({ color: col, flatShading: true }));
        const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.3, 5).translate(0, 0.15, 0);
        const capGeo = new THREE.SphereGeometry(0.22, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
        const flowerGeo = new THREE.OctahedronGeometry(0.12, 0);
        for (let i = 0; i < 260; i++) {
          const p = spot(1.5);
          if (pastBank(this.level.river, p.x, p.z) > -1) continue; // (not in the river)
          const bit = new THREE.Group();
          if (i % 2 === 0) {
            const cap = new THREE.Mesh(capGeo, capMat);
            cap.position.y = 0.28;
            bit.add(new THREE.Mesh(stemGeo, stemMat), cap);
          } else {
            const flower = new THREE.Mesh(flowerGeo, petal[i % 3]);
            flower.position.y = 0.3;
            bit.add(flower);
          }
          bit.position.set(p.x, 0, p.z);
          this.decor(bit);
        }
        this.ferns(rng);
        for (const l of this.level.logs ?? []) {
          this.logs.push(l);
          this.obstacles.push(...logBlocks(l));
          this.logMeshes.set(l, this.work(logGeometry(l), l.x, 0, l.z, l.yaw));
        }
        // Fireflies drifting about.
        const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xf4ff9a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
        for (let i = 0; i < 160; i++) {
          const sprite = new THREE.Sprite(glowMat.clone());
          sprite.scale.setScalar(0.35);
          const p = spot(2);
          this.fireflies.push({ sprite, base: new THREE.Vector3(p.x, 0.8 + rng() * 2.5, p.z), seed: rng() * 10 });
          this.decor(sprite);
        }
        break;
      }
      case 'puddles': {
        // Flooded: a sheet of water over the whole floor (everyone wades ankle-deep), deeper dark
        // pools, ripples, waterfalls pouring down the walls into foaming water, and floating debris.
        const sizeX = m.cols * TILE;
        const sizeZ = m.rows * TILE;
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ).rotateX(-Math.PI / 2), waterMaterial(this.surface));
        sheet.position.set(m.originX + sizeX / 2, 0.22, m.originZ + sizeZ / 2);
        sheet.receiveShadow = true;
        sheet.renderOrder = 1;
        this.group.add(sheet);
        this.waterSheet = sheet;
        const rippleGeo = new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2);
        for (let i = 0; i < 26; i++) {
          const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xcff4ff, transparent: true, opacity: 0, depthWrite: false }));
          ring.position.y = 0.24;
          ring.renderOrder = 2;
          this.group.add(ring);
          this.ripples.push({ mesh: ring, age: rng() * 2.5, life: 1.8 + rng() * 1.2 });
        }
        const glintMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdff8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
        for (let i = 0; i < 50; i++) {
          const glint = new THREE.Sprite(glintMat.clone());
          const p = spot(1);
          glint.position.set(p.x, 0.3, p.z);
          glint.scale.set(0.9, 0.25, 1);
          if (landAt(p.x, p.z) > 0.1) continue;
          this.decor(glint);
          this.glints.push({ sprite: glint, seed: rng() * 10 });
        }
        // Waterfalls down north walls (facing the camera), foaming where they land.
        const fallMat = new THREE.MeshStandardMaterial({ color: 0x9fdcf5, emissive: 0x2a6f8f, emissiveIntensity: 0.5, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
        const foamMat = new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.8, depthWrite: false });
        for (const [x, z] of this.wallSpots(rng, 0, -1, 12, 18)) {
          const fallGroup = new THREE.Group();
          fallGroup.position.set(x, 0, z);
          for (let k = 0; k < 3; k++) {
            const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.3 - k * 0.3, this.wallHeight), fallMat);
            strip.position.set((k - 1) * 1.0, this.wallHeight / 2, 0.4 + k * 0.06);
            fallGroup.add(strip);
          }
          for (let k = 0; k < 4; k++) {
            const foam = new THREE.Mesh(new THREE.SphereGeometry(0.35 + rng() * 0.3, 8, 6), foamMat);
            foam.position.set((rng() - 0.5) * 2.4, 0.2, 0.9 + rng() * 1.2);
            foam.scale.y = 0.45;
            fallGroup.add(foam);
            this.bobbers.push({ obj: foam, base: 0.2, seed: rng() * 10, amp: 0.06 });
          }
          this.decor(fallGroup);
          this.taken.push({ x, z, r: 3 });
        }
        this.waterworks(rng);
        // Floating debris: barrels, planks and crates, bobbing.
        const wood = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.85, flatShading: true });
        const band = new THREE.MeshStandardMaterial({ color: 0x3a3532, metalness: 0.5, roughness: 0.5, flatShading: true });
        for (let i = 0; i < 18; i++) {
          const p = spot(3);
          const bit = new THREE.Group();
          if (i % 3 === 0) {
            const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 10), wood);
            barrel.rotation.z = Math.PI / 2;
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 4, 14), band);
            hoop.rotation.y = Math.PI / 2;
            bit.add(barrel, hoop);
          } else if (i % 3 === 1) bit.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.4), wood));
          else bit.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), wood));
          bit.position.set(p.x, 0.26, p.z);
          bit.rotation.y = rng() * Math.PI;
          bit.traverse((o) => (o.castShadow = true));
          this.decor(bit);
          this.bobbers.push({ obj: bit, base: 0.26, seed: rng() * 10, amp: 0.05 });
        }
        break;
      }
      case 'throne':
        this.throneHall();
        this.buildFort();
        break;
      case 'lava':
        this.lavaFalls(rng);
        break;
      case 'crystals':
        this.caveGrowth(mulberry32(this.level.seed ^ 0xca7e)); // (its own dice: tablets grow fewer, and the rest must still match)
        break;
      case 'dragonlair': {
        const lair = this.level.halls.find((h) => h.kind === 'boss')!;
        // Lavafalls pouring down the lair's walls into glowing basins.
        const fall = lavaFallMaterial(this.surface);
        for (const a of [Math.PI * 0.2, -Math.PI * 0.2, Math.PI * 0.45, -Math.PI * 0.45, Math.PI * 0.8, -Math.PI * 0.8]) {
          const nx = -Math.sin(a);
          const nz = -Math.cos(a);
          const d = lair.r - 1.3;
          for (let k = 0; k < 3; k++) {
            const strip = new THREE.Mesh(new THREE.PlaneGeometry([1.1, 1.7, 0.9][k], (this.wallHeight + 1.5) * [0.8, 1, 0.7][k]).translate(0, ((this.wallHeight + 1.5) * [0.8, 1, 0.7][k]) / 2, 0), fall);
            strip.position.set(lair.x + nx * (d - k * 0.05) + Math.cos(a) * (k - 1) * 1.15, 0, lair.z + nz * (d - k * 0.05) - Math.sin(a) * (k - 1) * 1.15);
            strip.rotation.y = a;
            this.group.add(strip);
          }
          const basin = new THREE.Mesh(new THREE.CircleGeometry(2.2, 18).rotateX(-Math.PI / 2), this.glow(0x4a1004, 0xff5010, 1.5));
          basin.position.set(lair.x + nx * (d - 1.6), 0.03, lair.z + nz * (d - 1.6));
          this.group.add(basin);
          this.flame(lair.x + nx * (d - 1.5), 2.5, lair.z + nz * (d - 1.5), 3, 20, 24, 0xff5a20, 0xff7a30, 1);
        }
        // A great rune circle in the middle of the floor.
        const rune = this.glow(0x2a0a04, 0xff7a2a, 1.1);
        for (const r of [7, 8.2]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 4, 64).rotateX(Math.PI / 2), rune);
          ring.position.set(lair.x, 0.04, lair.z);
          this.group.add(ring);
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), rune);
          mark.scale.set(1, 0.08, 1.8);
          mark.position.set(lair.x + Math.sin(a) * 7.6, 0.05, lair.z + Math.cos(a) * 7.6);
          mark.rotation.y = a;
          this.group.add(mark);
        }
        const emberMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
        for (let i = 0; i < 90; i++) {
          const sprite = new THREE.Sprite(emberMat.clone());
          sprite.scale.setScalar(0.25 + rng() * 0.3);
          const a = rng() * Math.PI * 2;
          const d = Math.sqrt(rng()) * (lair.r - 2);
          this.embers.push({ sprite, x: lair.x + Math.cos(a) * d, z: lair.z + Math.sin(a) * d, speed: 0.6 + rng() * 1.2, seed: rng() * 10 });
          this.group.add(sprite);
        }
        this.flame(lair.x, 3, lair.z, 4, 26, 40, 0xff6a30, 0xff7a30, 2);
        break;
      }
    }
  }

  /** Ferns in the shade of the trees, in clusters, off the paths and out of the brook. */
  private ferns(rng: () => number): void {
    const { trails, brook } = this.level;
    if (!trails) return;
    const lines = [...trails, brook ?? []];
    const near = (x: number, z: number, r: number) => lines.some((l) => l.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r));
    const shade = this.level.props.filter((p) => p.kind === 'tree' || p.kind === 'ancient' || p.kind === 'boulder');
    const squares = new Map<string, THREE.Matrix4[]>();
    for (const p of shade) {
      if (rng() > (p.kind === 'tree' ? 0.4 : 0.9)) continue;
      for (let i = 0, n = 2 + Math.floor(rng() * 3); i < n; i++) {
        const a = rng() * 6.3;
        const d = p.r + 0.5 + rng() * 1.6;
        const [x, z, k] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.75 + rng() * 0.6];
        if (near(x, z, 2.4) || !this.map.floorAt(x, z) || pastBank(this.level.river, x, z) > -1) continue;
        const key = `${Math.floor(x / 24)}:${Math.floor(z / 24)}`;
        const m = new THREE.Matrix4().compose(fv.set(x, 0, z), fq.setFromEuler(fe.set(0, rng() * 6, 0)), fs.set(k, k, k));
        squares.set(key, [...(squares.get(key) ?? []), m]);
      }
    }
    // More of them along the foot of the banks.
    if (this.level.storey) for (const { x, z } of bankWork(this.level.storey, this.map, 0, 0, Math.max(this.map.cols, this.map.rows)).ferns) {
      if (near(x, z, 1.4) || !this.map.floorAt(x, z)) continue;
      const k = 0.6 + rng() * 0.45;
      const key = `${Math.floor(x / 24)}:${Math.floor(z / 24)}`;
      squares.set(key, [...(squares.get(key) ?? []), new THREE.Matrix4().compose(fv.set(x, 0, z), fq.setFromEuler(fe.set(0, rng() * 6, 0)), fs.set(k, k, k))]);
    }
    const [geo, mat] = [fernGeometry(), fernMaterial(this.surface)];
    for (const list of squares.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, hsl(0.26 + (rng() - 0.5) * 0.06, 0.55, 0.26 + rng() * 0.08));
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.userData.centre = { x: mesh.boundingSphere!.center.x, z: mesh.boundingSphere!.center.z };
      this.group.add(mesh);
      this.nearOnly.push([mesh, 55]);
    }
  }

  /** Something big went through a fallen tree: splinters are left, to walk over. False if it was broken already. */
  breakLog(log: Log): boolean {
    const i = this.logs.indexOf(log);
    if (i < 0 || !this.logMeshes.has(log)) return false; // (nor a seat by an outpost's fire)
    this.logs.splice(i, 1);
    const rest = this.obstacles.filter((o) => o.log !== log);
    this.obstacles.splice(0, this.obstacles.length, ...rest); // (others hold on to the list)
    const mesh = this.logMeshes.get(log)!;
    mesh.geometry.dispose();
    mesh.geometry = logGeometry(log, true);
    return true;
  }

  /** The works' shared material: one mesh per thing, drawn only near the focus. */
  private work(geo: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, this.once('works', worksMaterial));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    this.nearOnly.push([mesh, 55]);
    return mesh;
  }

  /** The fort's watchtowers, gatehouses and the keep's towers (fort.ts): behind the walls, so in nobody's way. */
  private buildFort(): void {
    if (!this.keep) return;
    const plan = planFort(this.level);
    const glow = this.once('fortFire', () => new THREE.MeshBasicMaterial({ color: 0xffa040 }));
    const made = new Map<string, FortWork>();
    const put = (key: string, make: () => FortWork, x: number, z: number, turn: number, wide: number, far: number, stuff: THREE.Material, light: THREE.Material) => {
      let work = made.get(key);
      if (!work) made.set(key, (work = make()));
      const obj = new THREE.Group();
      const still = new THREE.Mesh(work.still, stuff);
      still.castShadow = !this.light; // (tablets: enough to draw as it is)
      still.receiveShadow = true;
      obj.add(still, new THREE.Mesh(work.lit, light));
      obj.position.set(x, 0, z);
      obj.rotation.y = turn;
      obj.userData.wide = wide;
      this.group.add(obj);
      this.occluders.push(obj);
      if (far) this.nearOnly.push([obj, far]);
    };
    const wood = this.once('works', worksMaterial);
    for (const t of plan.towers) put('tower', watchtower, t.x, t.z, t.turn, 3, 70, wood, glow);
    const { watch } = this.level;
    if (watch) {
      // (The one to climb faces north, its ladder to the south.)
      put('climb', () => watchtower(true), watch.x, watch.z, Math.PI, 3, 90, wood, glow);
      this.obstacles.push({ ...watch, radius: 1.35 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.obstacles.push({ x: watch.x + sx * 1.5, z: watch.z + sz * 1.5, radius: 0.35 });
      this.taken.push({ ...watch, r: 4.5 });
      this.flame(watch.x + 2.35, 7.1, watch.z - 1.2, 1, 16, 16, this.room.torchLight, this.room.torchFlame, 0);
    }
    for (const g of plan.gates) {
      put(`gate${g.span}${g.great}`, () => gatehouse(g.span, g.great), g.x, g.z, g.turn, g.span / 2 + 1.5, g.great ? 85 : 70, wood, glow);
      // (No torches on its walls: it has its own.)
      this.taken.push({ x: g.x, z: g.z, r: g.span / 2 + 4 });
      const [ax, az] = [Math.cos(g.turn), -Math.sin(g.turn)];
      for (const e of [-1, 1]) this.flame(g.x + ax * e * (g.span / 2 + 0.5) + Math.sin(g.turn) * 2.2, g.great ? 4.6 : 4.3, g.z + az * e * (g.span / 2 + 0.5) + Math.cos(g.turn) * 2.2, g.great ? 2 : 1.4, 20, 22, this.room.torchLight, this.room.torchFlame, 0);
    }
    const stone = this.once('keepStone', () => seenFromAfar(worksMaterial(), 0.45));
    const windows = this.once('keepWindows', () => seenFromAfar(new THREE.MeshBasicMaterial({ color: 0xffb040 }), 0.1));
    for (const t of plan.keep) put(`keep${t.great}`, () => keepTower(t.great), t.x, t.z, 0, t.great ? 4.5 : 3.5, 0, stone, windows);
  }

  /** The upper storey, in chunks: its floors and stairs, painted like the ground below, and what holds them up. */
  private *buildStorey(): Generator<void> {
    const up = this.level.storey;
    if (!up) return;
    const m = this.map;
    const { floor, ground, outdoor, feature, wall } = this.room;
    const paint = new THREE.Color().setHSL(wall.h, wall.s, wall.l);
    for (let r0 = 0; r0 < m.rows; r0 += CHUNK, yield)
      for (let c0 = 0; c0 < m.cols; c0 += CHUNK) {
        // (The Woodland has grassy banks instead of cliffs.)
        const grassy = feature === 'woodland';
        const top = storeyFloor(up, m, c0, r0, CHUNK, grassy ? (c, r) => onBank(up, c, r) : undefined);
        const bank = grassy ? bankGround(up, m, c0, r0, CHUNK) : null;
        if (!top && !bank) continue;
        const work = grassy ? { still: bankWork(up, m, c0, r0, CHUNK).works, lit: null } : storeyWork(up, m, c0, r0, CHUNK, feature, paint);
        const chunk = new THREE.Group();
        const mats: THREE.Material[] = [];
        const fronts: THREE.Mesh[] = [];
        const add = (geo: THREE.BufferGeometry | null, mat: THREE.Material, casts: boolean) => {
          if (!geo) return;
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = casts && !this.light;
          mesh.receiveShadow = casts;
          mesh.geometry.computeBoundingSphere();
          mesh.geometry.boundingSphere!.radius += up.high; // (its corners are drawn up to that much higher than they're built)
          const front = frontOf(mesh);
          fronts.push(front);
          chunk.add(front, mesh);
          mats.push(mat);
        };
        const sheet = groundMaterial(ground, new THREE.Color().setHSL(floor.h, floor.s, floor.l), outdoor ? new THREE.Color(0x1c2f12) : new THREE.Color(0x0e0c10), this.surface);
        add(top, sheet, true);
        add(bank, bankMaterial(this.surface), true);
        add(work.still, worksMaterial(), true);
        add(work.lit, new THREE.MeshBasicMaterial({ color: 0xffa040 }), false);
        this.group.add(chunk);
        chunk.userData.centre = { x: m.originX + (c0 + CHUNK / 2) * TILE, z: m.originZ + (r0 + CHUNK / 2) * TILE };
        this.nearOnly.push([chunk, this.room.outdoor ? 125 : 90]);
        this.storeys.set(Math.floor(r0 / CHUNK) * 1000 + Math.floor(c0 / CHUNK), { mats, fronts, opacity: 1 });
      }
    const flame = feature === 'crystals' ? [0x9a7aff, 0x8a6aff] : [0xffb060, 0xffa040];
    for (const g of up.gaps) this.flame(g.x + g.dx * 0.3 + g.dz * (g.half + 0.25), up.high + 2.6, g.z + g.dz * 0.3 + g.dx * (g.half + 0.25), 1.2, 12, 12, 0xffb060, 0xffa040, 0.4);
    for (const l of up.lamps) this.flame(l.x, 2.7, l.z, 0, 16, 15, flame[0], flame[1], 0);
  }

  /** What's above whoever is below fades where it's in the camera's way. */
  private fadeStorey(camera: THREE.Vector3, focus: THREE.Vector3, rise: number, fy: number, dt: number): void {
    const up = this.level.storey;
    if (!up) return;
    const hides = new Set<number>();
    if (!raised(up, focus.x, focus.z)) {
      const k = rise > 0.01 ? Math.min(1, (up.high + 1.2 - fy) / rise) : 1;
      const [dx, dz] = [(camera.x - focus.x) * k, (camera.z - focus.z) * k];
      const n = Math.ceil(Math.hypot(dx, dz));
      for (let i = 0; i <= n; i++) {
        const [x, z] = [focus.x + (dx * i) / (n || 1), focus.z + (dz * i) / (n || 1)];
        if (raised(up, x, z)) hides.add(Math.floor(this.map.row(z) / CHUNK) * 1000 + Math.floor(this.map.col(x) / CHUNK));
      }
    }
    for (const [key, s] of this.storeys) fade(s, hides.has(key) ? 0.16 : 1, dt);
  }

  /** How far there's something to see (m): the Orc Fort's keep stands over all of it. */
  get viewFar(): number {
    return this.keep ? 520 : 300;
  }

  /** The chieftain's hall: banners between the pillars (the throne brings its own carpet). */
  private throneHall(): void {
    const k = this.keep;
    if (!k) return;
    this.taken.push({ x: k.x, z: k.z - k.r, r: 7 }); // the throne and its tusks
    const banner = bannerGeometry();
    const m = this.map;
    const hang = (x: number, z: number, dx: number, dz: number) => {
      // Only on solid wall: not over a gate or the exit door.
      for (const off of [-1.4, 1.4]) if (m.floorAt(x + dx + (dz ? off : 0), z + dz + (dx ? off : 0))) return;
      if (this.level.exit && Math.hypot(x - this.level.exit.x, z - this.level.exit.z) < 7) return;
      this.work(banner, x - dx * 0.05, KEEP_HEIGHT - 0.7, z - dz * 0.05, Math.atan2(-dx, -dz));
      this.taken.push({ x, z, r: 2.4 });
    };
    // The walls stand on the tile grid: find them from the hall's middle.
    const wall = (dx: number, dz: number, across: number) => {
      let [x, z] = [k.x + 1 + (dz ? across : 0), k.z + 1 + (dx ? across : 0)];
      while (m.floorAt(x, z) && Math.max(Math.abs(x - k.x), Math.abs(z - k.z)) < k.r + 4) [x, z] = [x + dx * 0.25, z + dz * 0.25];
      return [dx ? Math.round((x - m.originX) / TILE) * TILE + m.originX : x, dz ? Math.round((z - m.originZ) / TILE) * TILE + m.originZ : z] as const;
    };
    for (const at of [-14, -9.5, 9, 14]) hang(...wall(0, -1, at), 0, -1);
    for (const dx of [-1, 1]) for (const at of [-14, -9, -4, 1, 18]) hang(...wall(dx, 0, at), dx, 0);
  }

  /** Straight stretches of wall facing (dx, dz) from the floor: their middle and length (m). */
  private wallRuns(dx: number, dz: number, min: number): { x: number; z: number; length: number }[] {
    const tiles = this.edges.filter(([, , dc, dr]) => dc === dx && dr === dz).sort((a, b) => (dz ? a[1] - b[1] || a[0] - b[0] : a[0] - b[0] || a[1] - b[1]));
    const out: { x: number; z: number; length: number }[] = [];
    let run: typeof tiles = [];
    const close = () => {
      if (run.length * TILE >= min) {
        const [a, b] = [this.map.centre(run[0][0], run[0][1]), this.map.centre(run[run.length - 1][0], run[run.length - 1][1])];
        const x = (a.x + b.x) / 2 + (dx * TILE) / 2;
        const z = (a.z + b.z) / 2 + (dz * TILE) / 2;
        const exit = this.level.exit;
        if (!exit || Math.hypot(exit.x - x, exit.z - z) > run.length + 5) out.push({ x, z, length: run.length * TILE });
      }
      run = [];
    };
    for (const t of tiles) {
      const last = run[run.length - 1];
      if (last && !(dz ? t[1] === last[1] && t[0] === last[0] + 1 : t[0] === last[0] && t[1] === last[1] + 1)) close();
      run.push(t);
    }
    close();
    return out;
  }

  /** The goblins' works in the Flooded Hall: pipes and gantries on the walls, water wheels, boardwalks. */
  private waterworks(rng: () => number): void {
    const m = this.map;
    const free = (x: number, z: number, r: number) => !this.taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r);
    // (Nothing on a quest's ground, or on the way it runs.)
    const kept = (x: number, z: number, r: number) => !!this.level.quests?.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r || [...q.spots, ...q.path].some((s) => Math.hypot(s.x - x, s.z - z) < 1.8 + r));
    let built = 0;
    for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0]] as const)
      for (const run of this.wallRuns(dx, dz, 4)) {
        const length = Math.min(run.length - 0.4, 11);
        if (!free(run.x, run.z, length / 2)) continue;
        const turn = Math.atan2(-dx, -dz);
        const kind = built++ % 3;
        if (kind === 2 && length >= 5) {
          // A wheel in its frame, half in the water; it's solid.
          const [x, z] = [run.x - dx * 1.1, run.z - dz * 1.1];
          // Only where there's plenty of room to pass it.
          if (![3, 5, 7].every((d) => m.clear(run.x - dx * d, run.z - dz * d, 1.8))) continue;
          if (kept(x, z, 1.3) || this.level.chests.some((c) => Math.hypot(c.x - x, c.z - z) < 4) || this.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 3.5)) continue;
          const holder = new THREE.Group();
          holder.position.set(x, 1.75, z);
          holder.rotation.y = turn;
          const wheel = new THREE.Mesh(this.once('wheel', () => wheelGeometry(2.1)), this.once('works', worksMaterial));
          wheel.castShadow = wheel.receiveShadow = true;
          holder.add(wheel);
          this.wheels.push({ obj: wheel, speed: 0.5 + rng() * 0.3 });
          this.group.add(holder);
          this.nearOnly.push([holder, 55]);
          this.obstacles.push({ x, z, radius: 1.3, low: true });
        } else if (kind === 1) {
          this.work(gantryGeometry(length, rng), run.x, 0, run.z, turn);
          this.flame(run.x - dx * 2.4, 3.5, run.z - dz * 2.4, 1.5, 20, 20, this.room.torchLight, this.room.torchFlame, 0);
        } else this.work(pipesGeometry(length, rng), run.x, 0, run.z, turn);
        this.taken.push({ x: run.x, z: run.z, r: length / 2 + 0.5 });
      }
    // Boardwalks out in the open water (none upstairs), clear of anything solid.
    for (let i = 0, tries = 0; i < 22 && tries < 400; tries++) {
      const p = m.randomFloor(rng, 3);
      const length = 8 + Math.floor(rng() * 5) * 2;
      const across = rng() < 0.5;
      let clear = true;
      for (let s = -length / 2; s <= length / 2; s += 2) {
        const [x, z] = [p.x + (across ? s : 0), p.z + (across ? 0 : s)];
        if (kept(x, z, 1) || raised(this.level.storey, x, z) || byEdge(this.level.storey, x, z, 1.8) || !m.clear(x, z, 1.8) || this.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 1.9)) clear = false;
      }
      if (!clear || !free(p.x, p.z, length / 2)) continue;
      this.work(boardwalkGeometry(length, rng), p.x, 0, p.z, across ? Math.PI / 2 : 0);
      this.taken.push({ x: p.x, z: p.z, r: length / 2 });
      i++;
    }
  }

  /** Lava pouring down north walls (facing the camera) into small glowing pools. */
  private lavaFalls(rng: () => number): void {
    const fall = lavaFallMaterial(this.surface);
    const pool = this.glow(0x4a1004, 0xff5010, 1.5);
    for (const [x, z] of this.wallSpots(rng, 0, -1, 20, 13)) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      for (let k = 0; k < 3; k++) {
        const h = this.wallHeight * [0.78, 0.95, 0.68][k];
        const strip = new THREE.Mesh(new THREE.PlaneGeometry([0.8, 1.2, 0.7][k], h), fall);
        strip.position.set((k - 1) * 0.85, h / 2, 0.24 + (k === 1 ? 0.06 : 0));
        g.add(strip);
      }
      const basin = new THREE.Mesh(new THREE.CircleGeometry(1.4, 9).rotateX(-Math.PI / 2), pool);
      basin.position.set(0, 0.03, 0.6);
      basin.scale.z = 0.7;
      g.add(basin);
      this.decor(g);
      this.flame(x, 1.6, z + 1, 2.2, 22, 20, 0xff5a20, 0xff7a30, 0.6);
    }
  }

  /** Glowing toadstools and small crystals along the cave's walls. */
  private caveGrowth(rng: () => number): void {
    const count = this.light ? 260 : 420;
    const make = (geo: THREE.BufferGeometry, color: number, glow: number) => new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, flatShading: true, roughness: 0.4 }), count);
    const caps = make(new THREE.SphereGeometry(0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x49e6e0, 0.75);
    const stems = make(new THREE.CylinderGeometry(0.06, 0.09, 1, 5).translate(0, 0.5, 0), 0xb8d8e8, 0.15);
    const shards = [0x5f9dff, 0xb06aff].map((color) => make(new THREE.OctahedronGeometry(0.3, 0), color, 0.6));
    const at = (spread: number): [number, number] => {
      const [col, row, dc, dr] = this.edges[Math.floor(rng() * this.edges.length)];
      const p = this.map.centre(col, row);
      const along = (rng() - 0.5) * TILE;
      const out = 0.75 - rng() * spread;
      return [p.x + dc * out + (dr ? along : 0), p.z + dr * out + (dc ? along : 0)];
    };
    let spot = at(0.5);
    for (let i = 0; i < count; i++) {
      if (i % 4 === 0) spot = at(0.5); // toadstools grow in fours
      const [x, z] = [spot[0] + (rng() - 0.5) * 0.9, spot[1] + (rng() - 0.5) * 0.9];
      const h = 0.25 + rng() * 0.7;
      const k = 0.6 + rng() * 0.9;
      stems.setMatrixAt(i, new THREE.Matrix4().compose(fv.set(x, 0, z), fq.identity(), fs.set(k, h, k)));
      caps.setMatrixAt(i, new THREE.Matrix4().compose(fv.set(x, h - 0.03, z), fq.identity(), fs.set(k, k * 0.8, k)));
      for (const shard of shards) {
        const [sx, sz] = at(0.3);
        const s = 0.5 + rng() * 1.2;
        shard.setMatrixAt(i, new THREE.Matrix4().compose(fv.set(sx, s * 0.35, sz), fq.setFromEuler(fe.set((rng() - 0.5) * 0.9, rng() * 3, (rng() - 0.5) * 0.9)), fs.set(s * 0.7, s * 2, s * 0.7)));
      }
    }
    for (const mesh of [caps, stems, ...shards]) {
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
  }

  /**
   * Spots along walls facing (dx, dz) from the floor (e.g. 0, −1: the wall to the north of a
   * floor tile), at least `spacing` m apart, up to `max`. Returns the wall face's centre.
   */
  private wallSpots(rng: () => number, dx: number, dz: number, max: number, spacing: number): [number, number][] {
    const out: [number, number][] = [];
    const list = this.edges.filter(([, , dc, dr]) => dc === dx && dr === dz);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    for (const [c, r] of list) {
      if (out.length >= max) break;
      const p = this.map.centre(c, r);
      const x = p.x + (dx * TILE) / 2;
      const z = p.z + (dz * TILE) / 2;
      if (this.level.exit && Math.hypot(x - this.level.exit.x, z - this.level.exit.z) < 5) continue;
      if (out.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < spacing)) continue;
      out.push([x, z]);
    }
    return out;
  }

  private buildRubble(rng: () => number): void {
    const [shape, stuff] = [new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true })];
    const squares = new Map<string, { m: THREE.Matrix4; color: THREE.Color }[]>(); // (drawn a square at a time)
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const { wall } = this.room;
    for (let i = 0; i < 1200; i++) {
      // Hug the walls, where rubble would collect.
      const [col, r, dc, dr] = this.edges[Math.floor(rng() * this.edges.length)];
      const p = this.map.centre(col, r);
      const along = (rng() - 0.5) * TILE;
      const x = p.x + dc * (0.6 - rng() * 0.6) + (dr ? along : 0);
      const z = p.z + dr * (0.6 - rng() * 0.6) + (dc ? along : 0);
      const s = 0.1 + rng() * rng() * 0.45;
      q.setFromEuler(e.set(rng() * 3, rng() * 3, rng() * 3));
      m4.compose(new THREE.Vector3(x, s * 0.3, z), q, new THREE.Vector3(s, s * 0.7, s));
      const stone = { m: m4.clone(), color: c.setHSL(wall.h, wall.s * 0.6, 0.18 + rng() * 0.1).clone() };
      const k = `${Math.floor(x / 48)}:${Math.floor(z / 48)}`;
      const list = squares.get(k);
      if (list) list.push(stone);
      else squares.set(k, [stone]);
    }
    for (const list of squares.values()) {
      const rocks = new THREE.InstancedMesh(shape, stuff, list.length);
      list.forEach((s, i) => {
        rocks.setMatrixAt(i, s.m);
        rocks.setColorAt(i, s.color);
      });
      rocks.receiveShadow = true;
      rocks.castShadow = !this.light;
      rocks.computeBoundingSphere();
      this.group.add(rocks);
    }
  }

  /** Small floor dressing: drawn only near the focus. */
  private decor(obj: THREE.Object3D): void {
    this.group.add(obj);
    this.nearOnly.push([obj, 40]);
  }

  private buildHangings(): Hangings {
    const list = this.level.hangings ?? [];
    const { torchLight, torchFlame } = this.room;
    const hangings = new Hangings(list, torchFlame);
    const lit = new Map<number, Flame>();
    list.forEach((h, i) => {
      const { group } = hangings.all[i];
      this.group.add(group);
      this.nearOnly.push([group, 58]);
      if (!h.tree) this.obstacles.push(postOf(h));
      if (h.kind !== 'lamp') return;
      this.flame(h.x, 1.65, h.z, 1.5, 20, 18, torchLight, torchFlame, 0);
      lit.set(i, this.flames[this.flames.length - 1]);
    });
    hangings.out = (i) => {
      const f = lit.get(i);
      if (!f) return;
      f.off = true;
      f.sprite.material.opacity = 0;
      this.lightTimer = 0;
    };
    return hangings;
  }

  /** A flame sprite (size 0: none) that gets one of the pooled lights when it's near the focus. */
  private flame(x: number, y: number, z: number, size: number, intensity: number, distance: number, light: number, flame: number, strength: number): void {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: flame, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sprite.position.set(x, y, z);
    sprite.userData.size = size;
    sprite.scale.setScalar(size);
    sprite.visible = size > 0;
    this.group.add(sprite);
    if (size > 0) this.nearOnly.push([sprite, 60]);
    this.flames.push({ sprite, x, y, z, intensity, distance, color: light, seed: this.flames.length * 1.7, flicker: 1 });
    if (strength > 0) this.fireSources.push({ position: sprite.position, strength });
  }

  private buildLights(shadowMapSize: number, rng: () => number): THREE.DirectionalLight {
    const room = this.room;
    // Light falling from high above (the only shadow caster; it follows the focus), plus fill.
    const moon = new THREE.DirectionalLight(room.moon, room.moonIntensity);
    moon.castShadow = true;
    moon.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    const sc = moon.shadow.camera;
    sc.left = sc.bottom = -SHADOW_REACH;
    sc.right = sc.top = SHADOW_REACH;
    sc.near = 1;
    sc.far = 100;
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.04;
    this.sky = new THREE.HemisphereLight(room.hemiSky, room.hemiGround, room.outdoor ? 1.25 : 1.5);
    this.group.add(moon, moon.target, this.sky);
    for (let i = 0; i < (this.light ? LIGHT_POOL_LIGHT : room.feature === 'puddles' ? LIGHT_POOL_WET : LIGHT_POOL); i++) {
      const l = new THREE.PointLight(0xffffff, 0, 20, 1.6);
      l.userData.flame = null;
      this.lights.push(l);
      this.group.add(l);
    }

    if (room.outdoor || room.feature === 'crystals') return moon; // daylight / the cave: its crystals are the light
    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x2a2626, metalness: 0.5, roughness: 0.6 });
    const bracketGeo = new THREE.BoxGeometry(0.25, 0.7, 0.5);
    // Torches along the walls, every dozen metres or so, on walls of every side.
    const spots: [number, number, number, number][] = [];
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) for (const [x, z] of this.wallSpots(rng, dx, dz, 40, 13)) spots.push([x, z, dx, dz]);
    for (const [x, z, dx, dz] of spots) {
      if (this.taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r)) continue;
      if (spots.some(([ox, oz]) => ox !== x && oz !== z && Math.hypot(ox - x, oz - z) < 6)) {
        if (rng() < 0.5) continue; // thin out torches crowding a corner
      }
      const bracket = new THREE.Mesh(bracketGeo, bracketMat);
      bracket.position.set(x - dx * 0.15, Math.min(3.2, this.wallHeight - 1.6), z - dz * 0.15);
      bracket.rotation.y = Math.atan2(dx, dz);
      this.group.add(bracket);
      this.flame(x - dx * 0.4, bracket.position.y + 0.55, z - dz * 0.4, 1.3, 20, 24, room.torchLight, room.torchFlame, 0); // wall torches are silent (there are dozens); braziers and lava crackle
    }
    return moon;
  }
}

/** The materials an object owns, made fadeable (cloned so other objects don't fade with it). */
function ownMaterials(obj: THREE.Object3D): THREE.Material[] {
  const mats: THREE.Material[] = [];
  const clones = new Map<THREE.Material, THREE.Material>();
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const own = list.map((m) => {
      let c = clones.get(m);
      if (!c) {
        c = m.clone();
        // (A copy leaves out what's drawn on it.)
        c.onBeforeCompile = m.onBeforeCompile;
        c.customProgramCacheKey = m.customProgramCacheKey;
        clones.set(m, c);
        mats.push(c);
      }
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? own : own[0];
  });
  return mats;
}

/** Never seen itself: drawn just before `mesh` while that fades, it leaves only its front to show, not every stone within. */
function frontOf(mesh: THREE.Mesh): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4, side: (mesh.material as THREE.Material).side });
  let front: THREE.Mesh;
  if (mesh instanceof THREE.InstancedMesh) {
    const all = new THREE.InstancedMesh(mesh.geometry, mat, 0);
    all.instanceMatrix = mesh.instanceMatrix;
    all.count = mesh.count;
    all.boundingSphere = mesh.boundingSphere;
    front = all;
  } else front = new THREE.Mesh(mesh.geometry, mat);
  front.position.copy(mesh.position);
  front.visible = false;
  front.renderOrder = 5.5;
  front.userData.of = mesh;
  return front;
}

/** Eases a fadeable's opacity toward `target`; it only turns transparent while faded. */
function fade(item: { mats: THREE.Material[]; fronts?: THREE.Mesh[]; opacity: number }, target: number, dt: number): void {
  if (Math.abs(item.opacity - target) < 0.005) return;
  const was = item.opacity < 0.995;
  item.opacity += (target - item.opacity) * (1 - Math.exp(-10 * dt));
  if (Math.abs(item.opacity - target) < 0.01) item.opacity = target;
  const now = item.opacity < 0.995;
  if (was !== now) item.fronts?.forEach((f) => {
    f.visible = now;
    (f.userData.of as THREE.Mesh).renderOrder = now ? 6 : 0; // (after the glows behind it, or they'd be hidden)
  });
  for (const m of item.mats) {
    m.opacity = item.opacity;
    if (was !== now) {
      m.transparent = now;
      m.needsUpdate = true;
    }
  }
}

/** Does the 2D segment (ax, az)→(bx, bz) cross the box? (Slab test.) */
function segmentHitsBox(ax: number, az: number, bx: number, bz: number, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [a, d, lo, hi] of [[ax, bx - ax, minX, maxX], [az, bz - az, minZ, maxZ]]) {
    if (Math.abs(d) < 1e-9) {
      if (a < lo || a > hi) return false;
      continue;
    }
    let u = (lo - a) / d;
    let w = (hi - a) / d;
    if (u > w) [u, w] = [w, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, w);
    if (t0 > t1) return false;
  }
  return true;
}

/** Iron portcullis bars filling a gate opening. */
function portcullis(mat: THREE.Material): THREE.Group {
  const bars = new THREE.Group();
  const vGeo = new THREE.BoxGeometry(0.14, GATE_HEIGHT, 0.14);
  const hGeo = new THREE.BoxGeometry(GATE_HALF_WIDTH * 2, 0.14, 0.14);
  for (let i = 0; i <= 6; i++) {
    const v = new THREE.Mesh(vGeo, mat);
    v.position.set(-GATE_HALF_WIDTH + (i / 6) * GATE_HALF_WIDTH * 2, GATE_HEIGHT / 2, 0);
    bars.add(v);
  }
  for (const y of [0.9, 2.1, 3.3]) {
    const hbar = new THREE.Mesh(hGeo, mat);
    hbar.position.set(0, y, 0);
    bars.add(hbar);
  }
  bars.traverse((o) => (o.castShadow = true));
  return bars;
}
