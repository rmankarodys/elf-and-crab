import * as THREE from 'three';
import { BeastVisual } from '../src/game/beastVisual';
import { ElementalVisual } from '../src/game/elementalVisual';
import { createMonsterVisual } from '../src/game/monsters';
import { BEAST_KIND_LIST, ELEMENTAL_KIND_LIST } from '../src/game/enemies';
const q = new URLSearchParams(location.search);
const kinds = q.get('k')!.split(',');
const W = +(q.get('w') ?? 190), H = +(q.get('h') ?? 210), yaw = +(q.get('yaw') ?? 0.7);
type P = Record<string, number>;
/** column: pose over seconds up to t */
const COLS: [string, (t: number) => P, number][] = [
  ['idle', () => ({}), 1],
  ['walk', () => ({ speed: 3 }), 1.1],
  ['walk+', () => ({ speed: 3 }), 1.35],
  ['run', () => ({ speed: 7 }), 1.2],
  ['wind.5', (t) => ({ mode: 1, act: t }), 0.5],
  ['wind1', (t) => ({ mode: 1, act: t }), 1],
  ['hit', (t) => (t < 0.5 ? { mode: 1, act: t * 2 } : { mode: 2, act: 1 }), 0.58],
  ['hit+', (t) => (t < 0.5 ? { mode: 1, act: t * 2 } : { mode: 2, act: 1 }), 0.8],
  ['hurt', (t) => ({ flash: t > 0.5 ? 0.6 : 0 }), 0.52],
  ...[0.12, 0.3, 0.5, 0.7, 0.9].map((d): [string, (t: number) => P, number] => ['die' + d, (t) => ({ death: Math.max(0.001, t) }), d]),
];
COLS.push(['trait', (t) => ({ trait: 1, mode: t > 0.4 && kindNow === 'vine' ? 2 : kindNow === 'direwolf' ? 1 : 0, act: 1 }), 0.8]);
let kindNow = '';
const cols = q.get('c') ? COLS.filter((c) => q.get('c')!.split(',').includes(c[0])) : COLS;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true;
const cv = document.createElement('canvas'); cv.width = W * cols.length; cv.height = H * kinds.length; document.body.append(cv);
const g = cv.getContext('2d')!;
g.font = '12px sans-serif'; g.fillStyle = '#fff';
let s = 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
Math.random = rnd;
for (const [row, kind] of kinds.entries())
  for (const [col, [name, pose, T]] of cols.entries()) {
    s = 7; kindNow = kind;
    const v: any = (BEAST_KIND_LIST as string[]).includes(kind) ? new BeastVisual(kind as any) : (ELEMENTAL_KIND_LIST as string[]).includes(kind) ? new ElementalVisual(kind as any) : createMonsterVisual(kind as any);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6c7c62);
    const sun = new THREE.DirectionalLight(0xffedcf, 2.5); sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.camera.left = sun.shadow.camera.bottom = -8; sun.shadow.camera.right = sun.shadow.camera.top = 8;
    scene.add(sun, new THREE.HemisphereLight(0xe2f3ff, 0x8a7a69, 1.5));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x71805f })); floor.receiveShadow = true; scene.add(floor); scene.add(v.group);
    const base = { x: 0, z: 0, yaw, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };
    v.apply(base, 0, 0);
    const box = new THREE.Box3(); v.group.updateMatrixWorld(true); v.group.traverse((o: any) => o.isMesh && box.expandByObject(o));
    const h = Math.max(box.max.y, (box.max.x - box.min.x) * 0.8, 1);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(0, h * 1.15, h * 3.1); cam.lookAt(0, h * 0.5, 0);
    for (let t = 0; t <= T + 1e-6; t += 1 / 60) v.apply({ ...base, ...pose(t) }, 1 / 60, t + 1);
    r.render(scene, cam); g.drawImage(r.domElement, col * W, row * H, W, H); g.fillText(`${kind} ${name}`, col * W + 4, row * H + 13);
  }
document.title = 'done';
