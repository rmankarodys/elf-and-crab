import * as THREE from 'three';
import { Elf } from '../src/player/elf';
const q = new URLSearchParams(location.search);
const W = +(q.get('w') ?? 300), H = +(q.get('h') ?? 330), hero = (q.get('k') ?? 'elf') as any;
type Ev = (e: any, m: any, t: number, frame: number) => void;
const at = (T: number, f: (e: any) => void): Ev => (e, _m, _t, i) => { if (i === Math.round(T * 60)) f(e); };
/** name, seconds, what happens, yaw, closeness, height looked at */
const COLS: [string, number, Ev, number?, number?, number?][] = [
  ['front', 1, () => {}, 0.35], ['back', 1, () => {}, 3.6], ['close', 1, () => {}, 0.45, 2.3, 1.55],
  ...[0.7, 0.85, 1].map((t): any => ['run' + t, t, (_e: any, m: any) => { m.speed = 7.5; }, 1.1]),
  ['walk', 1, (_e, m) => { m.speed = 3; }, 0.8],
  ...[0.03, 0.12, 0.3, 0.6].map((d): any => ['shot' + d, 0.6 + d, at(0.6, (e) => e.shoot()), 0.9]),
  ...[0.05, 0.12, 0.25].map((d): any => ['hurt' + d, 0.6 + d, at(0.6, (e) => e.flinch()), 0.8]),
  ...[0.15, 0.45, 0.7, 1.2, 1.7].map((d): any => ['die' + d, d, at(0, (e) => e.setPose('dead')), 0.8]),
  ...[0.4, 0.8, 1.2].map((d): any => ['win' + d, d, at(0, (e) => e.setPose('victory')), 0.5]),
  ...['Roll', 'Nock', 'Volley', 'Cast', 'Gather'].flatMap((n) => [0.15, 0.35].map((d): any => [n + d, 0.6 + d, at(0.6, (e) => e.act(n)), 0.9])),
  ...['Pluck', 'Count', 'Track'].flatMap((n) => [0.8, 1.5].map((d): any => [n + d, 0.6 + d, at(0.6, (e) => { const a = e.active; a.lastFidget = ''; const r = Math.random; Math.random = () => ['Pluck', 'Count', 'Track'].indexOf(n) / 3 + 0.01; a.bored = 99; a.passTime(0, { speed: 0 }); Math.random = r; }), 0.6])),
  ['hitside', 0.7, at(0.6, (e) => e.flinch(1, 0)), 0.4],
  ['low', 1.2, (_e, m) => { m.ail = 4; }, 0.5], ['poison', 1.2, (_e, m) => { m.ail = 1; }, 0.5], ['slow', 1.2, (_e, m) => { m.speed = 3; m.ail = 2; }, 0.7],
  ['turn', 0.75, (_e, m, t) => { m.speed = 7.5; m.facing = m.moveYaw = t > 0.6 ? 1.6 : 0; }, 0.2], ['stop', 1.08, (_e, m, t) => { m.speed = t < 0.95 ? 7.5 : 0; }, 1.2], ['dash', 0.75, (_e, m, t) => { m.speed = t > 0.6 ? 18 : 5; m.dashing = t > 0.6; }, 1.1],
  ['strafe', 1, (_e, m) => { m.speed = 6; m.moveYaw = 1.57; m.aiming = true; }, 0.2], ['backpedal', 1, (_e, m) => { m.speed = 5; m.moveYaw = Math.PI; m.aiming = true; }, 1],
];
const cols = q.get('c') ? q.get('c')!.split(',').map((n) => COLS.find((c) => c[0] === n)!).filter(Boolean) : COLS;
const per = +(q.get('per') ?? 8);
const cv = document.createElement('canvas'); cv.width = W * Math.min(per, cols.length); cv.height = H * Math.ceil(cols.length / per); document.body.append(cv);
const g = cv.getContext('2d')!; g.font = '12px sans-serif'; g.fillStyle = '#fff';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true;
for (const [i, [name, T, ev, yaw = 0.6, d = 5.2, look = 1.08]] of cols.entries()) {
  let s = 7; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const e: any = await Elf.loadAs('/', hero);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6c7c62);
  const sun = new THREE.DirectionalLight(0xffedcf, 2.5); sun.position.set(4, 9, 6); sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight(0xe2f3ff, 0x8a7a69, 1.5));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x71805f })); floor.receiveShadow = true; scene.add(floor, e.group);
  const m = { speed: 0, moveYaw: 0, facing: 0, aiming: false, dashing: false };
  for (let f = 0; f <= T * 60; f++) { ev(e, m, f / 60, f); e.update(1 / 60, m); }
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(Math.sin(yaw) * d, look + d * 0.16, Math.cos(yaw) * d); cam.lookAt(0, look, 0);
  r.render(scene, cam); const [x, y] = [(i % per) * W, Math.floor(i / per) * H]; g.drawImage(r.domElement, x, y, W, H); g.fillText(name, x + 4, y + 13);
}
document.title = 'done';
