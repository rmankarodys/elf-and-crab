/**
 * Photographs the 3D gear (src/game/gearModels.ts) for the bag, so a sword's picture is the very sword in the hero's
 * hand: weapons, off-hand things, collars and charms, each in its three rarities (or in one, if it's one of a kind), the pants, the Copper Helm and all
 * that is one of a kind. (The rest, numbers 1 to 10 of what's worn, are painted.)
 * Run it again whenever one of those models changes.
 *
 *   npm run dev, then: node scripts/weapon-pictures.mjs [http://localhost:5173]
 *   → public/art/items/<kind>-<number>[-<rarity>].webp (needs Chrome)
 */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const at = process.argv[2] ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`${at}/?tour=1.1&seed=9`);
await page.waitForFunction(() => window.__game?.level, null, { timeout: 60_000 });
const made = await page.evaluate(async () => {
  window.__game.renderer.setAnimationLoop(null);
  // (The very modules the game has loaded: a second copy would have its own land.)
  const urls = performance.getEntriesByType('resource').map((e) => e.name);
  const load = (path) => import(urls.find((u) => new URL(u).pathname.endsWith(path)) ?? path);
  const [T, gear, hills] = [await load('/deps/three.js'), await load('/src/game/gearModels.ts'), await load('/src/world/hills.ts')];
  hills.setHills(null);
  hills.standAt(0, 0);
  const SIZE = 640;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE);
  renderer.setClearColor(0, 0);
  const canvas = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size });
  const PAINTED = ['bow', 'helmet', 'armor', 'cape', 'belt', 'gloves', 'boots', 'amulet', 'ring'];
  const done = {};
  for (const key of ['onehand', 'twohand', 'staff', 'offhand', 'collar', 'charm', 'pants', ...PAINTED]) for (let n = PAINTED.includes(key) ? 11 : 1; n <= gear.gearCount(key); n++) for (const rarity of !gear.tiered({ key, n }) ? ['common'] : ['common', 'rare', 'epic']) {
    const scene = new T.Scene().add(new T.HemisphereLight(0xffffff, 0x8a8094, 2.2));
    const sun = new T.DirectionalLight(0xfff4e0, 2.4);
    sun.position.set(-3, 5, 6);
    // Long things go from the bottom left to the top right, like the painted bows; all are turned a little to show their thickness.
    const model = gear.gearModel({ key, n }, rarity);
    const long = ['onehand', 'twohand', 'staff', 'bow'].includes(key) || (key === 'offhand' && [1, 2, 5, 6].includes(n));
    model.children[0].rotation.set({ collar: 0.5, belt: 0.4, ring: 0.7 }[key] ?? 0, ['collar', 'pants', 'helmet', 'armor', 'boots'].includes(key) ? -0.3 : key === 'belt' ? 0 : 0.25, 0);
    const slant = new T.Group().add(model);
    if (long) slant.rotation.z = -Math.PI / 4;
    scene.add(sun, slant);
    scene.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(slant, true);
    const [mid, size] = [box.getCenter(new T.Vector3()), box.getSize(new T.Vector3())];
    const h = Math.max(size.x, size.y) * 0.54;
    const camera = new T.OrthographicCamera(-h, h, h, -h, 0.1, 50);
    camera.position.set(mid.x, mid.y, 10);
    renderer.render(scene, camera);
    // A thick dark line all round.
    const line = canvas(SIZE);
    const l = line.getContext('2d');
    l.drawImage(renderer.domElement, 0, 0);
    l.globalCompositeOperation = 'source-in';
    l.fillStyle = '#2a1d14';
    l.fillRect(0, 0, SIZE, SIZE);
    const big = canvas(SIZE);
    const b = big.getContext('2d');
    for (let i = 0; i < 32; i++) b.drawImage(line, Math.cos((i * Math.PI) / 16) * 8, Math.sin((i * Math.PI) / 16) * 8);
    b.drawImage(renderer.domElement, 0, 0);
    const c = canvas(160);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 0, 0, 160, 160);
    done[`${key}-${n}${gear.tiered({ key, n }) ? `-${rarity}` : ''}`] = c.toDataURL('image/webp', 0.9).split(',')[1];
  }
  return done;
});
for (const [name, data] of Object.entries(made)) writeFileSync(`public/art/items/${name}.webp`, Buffer.from(data, 'base64'));
console.log(`${Object.keys(made).length} pictures`);
await browser.close();
