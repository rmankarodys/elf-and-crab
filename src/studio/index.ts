import { moods } from '../player/archerPortrait';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { actor, isHero, preferred, release, roster, step, type Actor } from './actors';
import type { WeaponType } from '../game/items';

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const select = (id: string) => el(id) as HTMLSelectElement;
const cast = select('cast'),
  clip = select('clip'),
  weapon = select('weapon'),
  variant = select('variant');
const stage = el('stage'),
  seek = input('seek');
function status(message = '') {
  el('notice').textContent = message;
  el('notice').hidden = !message;
}
for (const [label, items] of Object.entries(roster)) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const [id, name] of items) group.append(new Option(name, id));
  cast.append(group);
}

const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(input('bg').value);
const camera = new T.PerspectiveCamera(36, 1, 0.02, 150);
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxDistance = 48;
controls.minDistance = 0.25;
const light = new T.DirectionalLight(0xffedcf, 2.5);
light.position.set(4, 7, 5);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
light.shadow.normalBias = 0.015;
Object.assign(light.shadow.camera, { left: -6, right: 6, bottom: -6, top: 6 });
light.shadow.camera.updateProjectionMatrix();
scene.add(light, light.target, new T.HemisphereLight(0xe2f3ff, 0xc6ad99, 1.65));
const floor = new T.Mesh(new T.PlaneGeometry(100, 100), new T.MeshStandardMaterial({ color: 0x435663 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.012;
floor.receiveShadow = true;
const grid = new T.GridHelper(100, 100, 0x93b3b6, 0x66818b);
grid.material.transparent = true;
grid.material.opacity = 0.38;
const team = new T.Group();
scene.add(floor, grid, team);

// The game uses ordinary transform nodes as joints. SkeletonHelper alone
// would show nothing for these rigid rigs.
const lines = new T.LineSegments(
  new T.BufferGeometry(),
  new T.LineBasicMaterial({ color: 0xffbd53, depthTest: false, transparent: true }),
);
const dots = new T.Points(
  lines.geometry,
  new T.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xffffff, depthTest: false, transparent: true }),
);
lines.renderOrder = 100;
dots.renderOrder = 101;
lines.frustumCulled = dots.frustumCulled = false;
scene.add(lines, dots);
function updateRig() {
  lines.visible = dots.visible = input('rig').checked;
  if (!lines.visible) return;
  const points: number[] = [];
  team.updateMatrixWorld(true);
  team.traverseVisible((o) => {
    if (!o.parent || o === team || o.parent === team || o instanceof T.Mesh || o instanceof T.Sprite) return;
    for (const n of [o.parent, o]) points.push(...n.matrixWorld.elements.slice(12, 15));
  });
  let pos = lines.geometry.getAttribute('position');
  if (!pos || pos.array.length !== points.length) {
    lines.geometry.dispose();
    lines.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  } else {
    pos.array.set(points);
    pos.needsUpdate = true;
  }
}

let actors: Actor[] = [],
  moving = false,
  playing = true,
  frame = 0,
  total = 1,
  generation = 0;
let height = 2,
  width = 2,
  view = 'Perspective',
  elapsed = 0,
  accumulator = 0;
const files = new Map<string, { name: string; url: string }>();
const builtIn = { name: 'Original: the Elf before. Experimental: his new look.', url: 'portrait' };
const closeup = input('closeup');
const mood = select('mood');
for (const name of moods) mood.add(new Option(name));
const query = new URLSearchParams(location.search);
const preview = query.get('face') || query.get('elf');
if (preview) {
  variant.selectedIndex = preview === 'compare' ? 1 : 2;
  closeup.checked = query.has('face');
}
let gap = 0;
const tracked = new T.Vector3();
closeup.onchange = () => orient(view);
el('restore').onclick = async () => {
  const old = files.get('elf');
  files.delete('elf');
  variant.selectedIndex = 2;
  await load();
  if (old) release(old.url);
};
function orient(name: string) {
  const portrait = cast.value === 'elf' && closeup.checked && !moving;
  team.children.forEach(
    (slot, i) => (slot.position.x = (i - (team.children.length - 1) / 2) * (portrait ? 0.63 : gap)),
  );
  view = name;
  const size = Math.max(height, width / camera.aspect);
  const overhead = ['Jump', 'Victory', 'Skill', 'AttackBow', 'Attack2H', 'AttackStaff'].includes(clip.value);
  const distance = portrait
    ? Math.max(0.94, (actors.length * 0.99) / camera.aspect)
    : size * (moving ? 3 : overhead ? 3.06 : 2.03);
  controls.target.copy(team.position).y += portrait ? 1.89 : height * (overhead && !moving ? 0.72 : 0.49);
  tracked.copy(controls.target);
  camera.position
    .set(
      name === 'Side' ? 1 : name === 'Perspective' ? (portrait ? -0.42 : 0.44) : 0,
      name === 'Perspective' ? (portrait ? 0.025 : 0.12) : 0,
      name === 'Side' ? 0 : name === 'Back' ? -1 : 1,
    )
    .setLength(distance)
    .add(controls.target);
  controls.update();
  document
    .querySelectorAll<HTMLElement>('[data-view]')
    .forEach((b) => b.classList.toggle('on', b.dataset.view === name));
}
document.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => (b.onclick = () => orient(b.dataset.view!)));
new ResizeObserver(() => {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  orient(view);
}).observe(stage);

function appearance() {
  team.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.userData.outline) o.visible = !input('wire').checked;
    else o.material.wireframe = input('wire').checked;
  });
}
input('wire').onchange = appearance;
input('ground').onchange = () => (floor.visible = grid.visible = input('ground').checked);
input('bg').oninput = () => (scene.background as T.Color).set(input('bg').value);
input('light').oninput = () => (light.intensity = +input('light').value);
input('shadow').onchange = () => {
  renderer.shadowMap.enabled = input('shadow').checked;
  light.castShadow = renderer.shadowMap.enabled;
};

function pause(value: boolean) {
  playing = !value;
  el('play').textContent = playing ? 'Pause' : 'Play';
  accumulator = 0;
}
function show(n: number) {
  frame = T.MathUtils.clamp(n, 0, total);
  faceTime = frame * step;
  for (const a of actors) a.inspect(clip.value, frame);
  seek.value = String(frame);
  el('time').textContent = (frame * step).toFixed(2) + ' s · ' + frame + ' / ' + total;
}
function restart() {
  total = Math.max(1, ...actors.map((a) => Math.ceil((a.clips.get(clip.value) ?? 0) / step)));
  seek.max = String(total);
  accumulator = 0;
  show(0);
}
function equip() {
  for (const a of actors) a.equip?.((weapon.value as WeaponType) || null);
  appearance();
}
weapon.onchange = () => {
  equip();
  const attack: Record<string, string> = {
    onehand: 'Attack1H',
    twohand: 'Attack2H',
    bow: 'AttackBow',
    staff: 'AttackStaff',
  };
  if (clip.value.startsWith('Attack') && actors.every((a) => a.clips.has(attack[weapon.value]))) {
    clip.value = attack[weapon.value];
    restart();
  }
};
clip.onchange = () => {
  const weapons: Record<string, string> = {
    AttackBow: 'bow',
    Attack1H: 'onehand',
    Attack2H: 'twohand',
    AttackStaff: 'staff',
  };
  if (weapons[clip.value]) {
    weapon.value = weapons[clip.value];
    equip();
  }
  restart();
  if (!closeup.checked) orient(view);
};
el('play').onclick = () => pause(playing);
el('reset').onclick = restart;
el('next').onclick = () => {
  pause(true);
  show(frame + 1);
};
el('prev').onclick = () => {
  pause(true);
  show(frame - 1);
};
seek.oninput = () => {
  pause(true);
  show(+seek.value);
};

async function load() {
  const token = ++generation;
  const id = cast.value,
    file = files.get(id) ?? (id === 'elf' ? builtIn : undefined);
  el('portraitPanel').hidden = id !== 'elf';
  el('restore').hidden = !files.has('elf');
  el('moodLabel').hidden = file !== builtIn || !variant.selectedIndex;
  el('gear').hidden = !isHero(id);
  for (const option of Array.from(variant.options)) option.disabled = option.index > 0 && !file;
  if (!file) variant.selectedIndex = 0;
  el('filename').textContent = file?.name ?? 'Choose a hero GLB to compare.';
  status('Loading models…');
  try {
    const group = variant.selectedIndex === 2 ? [] : [actor(id, id === 'elf' ? 'before' : '')];
    if (file && variant.selectedIndex) group.push(actor(id, file.url));
    const loaded = await Promise.all(group);
    if (generation !== token) return;
    team.clear();
    actors = loaded;
    const old = clip.value || (query.get('clip') ?? 'Idle');
    clip.replaceChildren();
    for (const name of actors[0].clips.keys()) {
      if (actors.every((a) => a.clips.has(name))) clip.add(new Option(name, name));
    }
    clip.value = Array.from(clip.options).some((o) => o.value === old) ? old : 'Idle';
    const bounds = new T.Box3(),
      v = new T.Box3();
    for (const a of actors) {
      a.root.position.set(0, 0, 0);
      a.inspect('Idle', 0);
      a.root.updateMatrixWorld(true);
      a.root.traverseVisible((o) => {
        if (!(o instanceof T.Mesh) || o.userData.outline) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        bounds.union(v.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
      });
      const slot = new T.Group();
      slot.add(a.root);
      team.add(slot);
    }
    height = Math.max(0.5, bounds.max.y);
    const spacing = Math.max(height * 1.16, bounds.max.x - bounds.min.x + 0.15);
    gap = spacing;
    width = spacing * actors.length;
    team.children.forEach((s, i) => (s.position.x = (i - (actors.length - 1) / 2) * spacing));
    equip();
    restart();
    mode(moving);
    status(actors.length === 2 ? 'Original  /  Experimental' : '');
  } catch (error) {
    if (token === generation) status(String(error));
  }
}
cast.onchange = () => {
  variant.selectedIndex = 0;
  if (isHero(cast.value)) weapon.value = preferred(cast.value);
  clip.value = 'Idle';
  void load();
};
variant.onchange = () => void load();
input('file').onchange = async () => {
  const file = input('file').files?.[0],
    id = cast.value;
  if (!file) return;
  input('file').value = '';
  const url = URL.createObjectURL(file);
  try {
    await actor(id, url);
    const old = files.get(id);
    files.set(id, { name: file.name, url });
    if (cast.value === id) {
      variant.selectedIndex = 1;
      await load();
    }
    if (old) release(old.url);
  } catch (error) {
    release(url);
    status(String(error));
  }
};
const img = document.querySelector('img')!;
el('close').onclick = () => {
  URL.revokeObjectURL(img.src);
  el('ref').hidden = true;
};
input('art').onchange = () => {
  const file = input('art').files?.[0];
  if (!file) return;
  URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(file);
  el('ref').hidden = false;
  input('art').value = '';
};

const keys = new Set<string>();
let dash = 0,
  attack = false,
  yaw = 0;
function mode(active: boolean) {
  moving = active;
  keys.clear();
  dash = yaw = elapsed = 0;
  attack = false;
  team.position.set(0, 0, 0);
  team.rotation.y = 0;
  el('inspect').classList.toggle('on', !active);
  el('move').classList.toggle('on', active);
  el('pad').hidden = !active;
  el('transport').hidden = el('timeline').hidden = active;
  el('hint').textContent = active
    ? 'WASD move · Shift run · Space dash · F attack'
    : 'Drag to orbit · Scroll to zoom · Right-drag to pan';
  if (!moving) show(frame);
  orient(view);
}
el('inspect').onclick = () => mode(false);
el('move').onclick = () => mode(true);
function press(code: string) {
  keys.add(code);
  if (code === 'Space') dash = 0.18;
  if (code === 'KeyF') attack = true;
}
window.addEventListener('keydown', (e) => {
  if (!moving || e.ctrlKey || e.metaKey || e.altKey || !/^(Key[WASDF]|Space|ShiftLeft|ShiftRight)$/.test(e.code))
    return;
  e.preventDefault();
  if (!e.repeat) press(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.onblur = () => keys.clear();
document.querySelectorAll<HTMLElement>('[data-key]').forEach((b) => {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key!);
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.key!);
});
function walk() {
  elapsed += step;
  combat = attack ? 0.72 : Math.max(0, combat - step);
  const x = +keys.has('KeyD') - +keys.has('KeyA'),
    z = +keys.has('KeyS') - +keys.has('KeyW');
  const speed = dash > 0 ? 14 : x || z ? (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7 : 2.6) : 0;
  if (x || z) yaw = Math.atan2(x, z) + controls.getAzimuthalAngle();
  team.rotation.y = yaw;
  const delta = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(speed * step);
  if (team.position.clone().add(delta).length() > 20) delta.copy(team.position).negate();
  team.position.add(delta);
  controls.target.add(delta);
  camera.position.add(delta);
  for (const a of actors) a.move(speed, dash > 0, attack, elapsed);
  attack = false;
  dash = Math.max(0, dash - step);
}
let faceTime = 0,
  combat = 0;
function render() {
  if (!moving && closeup.checked && cast.value === 'elf' && actors.length) {
    // Follow the animated head in jump and combat clips without losing orbit or pan.
    const head = actors[0].head;
    if (head) {
      const target = head.localToWorld(new T.Vector3(0, 0.15, 0));
      target.x -= team.children[0].position.x;
      const delta = target.clone().sub(tracked);
      camera.position.add(delta);
      controls.target.add(delta);
      tracked.copy(target);
    }
  }
  const t = faceTime % 5.8;
  const blink = Math.max(0, 1 - Math.abs(t - 2.34) / 0.09, 1 - Math.abs(t - 5.21) / 0.08);
  const gaze = t < 1.6 ? 12 : t < 2.36 ? 15 : t < 2.84 ? -6 : 12;
  const automatic = moving
    ? combat > 0
      ? weapon.value === 'bow'
        ? 'Focused'
        : 'Determined'
      : 'Confident'
    : clip.value === 'AttackBow'
      ? 'Focused'
      : clip.value.startsWith('Attack')
        ? 'Determined'
        : clip.value === 'Victory'
          ? 'Happy'
          : clip.value === 'Hit'
            ? 'Surprised'
            : clip.value === 'Death'
              ? 'Exhausted'
              : 'Confident';
  for (const a of actors)
    a.portrait?.(mood.value === 'Automatic' ? automatic : mood.value, Math.round(blink * 10) / 10, gaze);
  light.position.copy(team.position).add(new T.Vector3(4, 7, 5));
  light.target.position.copy(team.position);
  updateRig();
  renderer.render(scene, camera);
}
el('shot').onclick = () => {
  render();
  const a = document.createElement('a');
  a.download = cast.value.replace('/', '-') + '-' + (moving ? 'movement' : clip.value + '-' + frame) + '.png';
  a.href = renderer.domElement.toDataURL();
  a.click();
};
let last = performance.now(),
  sample = last,
  count = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if (actors.length && (moving || playing)) {
    accumulator += dt * (moving ? 1 : +select('rate').value);
    while (accumulator >= step) {
      if (moving) {
        faceTime += step;
        walk();
      } else show(frame >= total ? 0 : frame + 1);
      accumulator -= step;
    }
  }
  render();
  count++;
  if (now - sample > 500) {
    const { calls, triangles } = renderer.info.render;
    el('metrics').textContent =
      Math.round((count * 1000) / (now - sample)) +
      ' fps  ·  ' +
      triangles.toLocaleString() +
      ' triangles  ·  ' +
      calls +
      ' calls';
    count = 0;
    sample = now;
  }
});
void load();
