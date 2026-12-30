import * as THREE from 'three';
import { BeastVisual } from '../game/beastVisual';
import { ElementalVisual } from '../game/elementalVisual';
import { BEAST_KIND_LIST, ELEMENTAL_KIND_LIST, type BeastKind, type ElementalKind, type EnemyKind, type MonsterKind } from '../game/enemies';
import { createMonsterVisual } from '../game/monsters';

/** Photographs of the monsters' own models, one at a time as they scroll into sight. */
const [W, H] = [440, 380];
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

function open(): NonNullable<typeof studio> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffedcf, 2.6);
  sun.position.set(4, 9, 7);
  scene.add(sun, new THREE.HemisphereLight(0xe2f3ff, 0x8a7a69, 1.6));
  return { renderer, scene, camera: new THREE.PerspectiveCamera(28, W / H, 0.1, 200) };
}

const visualOf = (kind: EnemyKind) =>
  (BEAST_KIND_LIST as EnemyKind[]).includes(kind) ? new BeastVisual(kind as BeastKind) : (ELEMENTAL_KIND_LIST as EnemyKind[]).includes(kind) ? new ElementalVisual(kind as ElementalKind) : createMonsterVisual(kind as MonsterKind);

function photograph(kind: EnemyKind, to: HTMLCanvasElement): void {
  const { renderer, scene, camera } = (studio ??= open());
  const v = visualOf(kind);
  const pose = { x: 0, z: 0, yaw: 0.5, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };
  for (let t = 0; t < 1; t += 1 / 30) v.apply(pose, 1 / 30, t + 1);
  scene.add(v.group);
  v.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  v.group.traverse((o) => void (o instanceof THREE.Mesh && o.visible && box.expandByObject(o)));
  const [mid, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
  const far = (Math.max(size.y, (Math.hypot(size.x, size.z) * H) / W) / 2 / Math.tan(THREE.MathUtils.degToRad(14))) * 1.12;
  camera.position.set(mid.x, mid.y + far * 0.22, mid.z + far);
  camera.lookAt(mid);
  renderer.render(scene, camera);
  [to.width, to.height] = [W, H];
  to.getContext('2d')!.drawImage(renderer.domElement, 0, 0, W, H);
  scene.remove(v.group);
}

/** Takes the pictures for every `canvas[data-monster]` in `root` once it's about to be seen. */
export function takePictures(root: HTMLElement): void {
  const eye = new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) {
      eye.unobserve(s.target);
      const c = s.target as HTMLCanvasElement;
      photograph(c.dataset.monster as EnemyKind, c);
    }
  }, { rootMargin: '200px' });
  for (const c of root.querySelectorAll('canvas[data-monster]')) eye.observe(c);
}
