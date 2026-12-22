// From the repository root, with npm run dev running:
// node scripts/check-studio.mjs [optional screenshot directory]
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const out = process.argv[2];
const BASE = process.env.GAME_URL ?? 'http://localhost:5173/';
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  page.setDefaultTimeout(15000);
  async function capture(name) {
    if (out) await page.screenshot({ path: join(out, name + '.png') });
  }
  const ready = () => page.waitForFunction(() => document.querySelector('#notice')?.hidden);
  await page.goto(BASE + 'studio.html');
  await ready();
  await page.waitForFunction(() => document.querySelector('#metrics').textContent.includes('triangles'));
  console.log('Studio', await page.innerText('#metrics'));
  await capture('Elf');
  await page.click('#play');
  const ids = await page.locator('#cast option').evaluateAll((nodes) => nodes.map((o) => o.value));
  assert(ids.includes('elf') && ids.includes('crab') && ids.some((id) => id.startsWith('enemy/')));
  for (const id of ids) {
    await page.selectOption('#cast', id);
    await ready();
    assert(await page.evaluate(() => !document.querySelector('canvas').getContext('webgl2').isContextLost()));
    if (id === 'crab') {
      await page.waitForTimeout(700);
      await capture('Crab');
    }
    await page.selectOption('#clip', 'Run');
    await page.click('#next');
    assert.equal(await page.inputValue('#seek'), '1');
    await page.click('#prev');
    assert.equal(await page.inputValue('#seek'), '0');
  }
  console.log(ids.length, 'characters checked');
  await page.selectOption('#cast', 'elf');
  await ready();
  await page.selectOption('#clip', 'AttackStaff');
  assert.equal(await page.inputValue('#weapon'), 'staff');
  await page.check('#rig');
  await page.check('#wire');
  await page.uncheck('#shadow');
  await page.click('[data-view=Side]');
  await page.click('#next');
  await page.uncheck('#wire');
  await page.uncheck('#rig');
  await page.check('#shadow');
  await page.click('[data-view=Front]');
  await page.click('#move');
  await page.keyboard.down('w');
  await page.keyboard.press('Space');
  await page.keyboard.press('f');
  await page.waitForTimeout(350);
  await page.keyboard.up('w');
  await page.click('#inspect');
  await page.setInputFiles('#file', 'public/models/heroes/knight.glb');
  await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('Experimental'));
  const download = page.waitForEvent('download');
  await page.click('#shot');
  assert((await download).suggestedFilename().endsWith('.png'));
  await page.setInputFiles('#art', 'public/icons/emblem.jpg');
  await page.waitForFunction(() => document.querySelector('#ref img').naturalWidth > 0);
  await page.click('#close');
  await page.click('#restore');
  await ready();
  await page.selectOption('#weapon', 'bow');
  await page.selectOption('#clip', 'Idle');
  await capture('Archer-front');
  for (const name of ['Run', 'Walk', 'AttackBow', 'Jump', 'Victory']) {
    await page.selectOption('#clip', name);
    await page.locator('#seek').evaluate((s) => {
      s.value = String(Math.floor(+s.max * 0.33));
      s.dispatchEvent(new Event('input'));
    });
    await capture('Archer-' + name);
  }
  await page.click('#move');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.keyboard.press('f');
  await page.waitForTimeout(250);
  await capture('Archer-motion');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await page.click('#inspect');
  await page.check('#closeup');
  await page.click('[data-view=Perspective]');
  await page.selectOption('#clip', 'Idle');
  await page.click('#reset');
  const faces = new Set();
  for (const mood of ['Confident', 'Focused', 'Determined', 'Surprised', 'Happy', 'Exhausted']) {
    await page.selectOption('#mood', mood);
    const download = page.waitForEvent('download');
    await page.click('#shot');
    const file = await download;
    const bytes = await readFile(await file.path());
    faces.add(createHash('sha256').update(bytes).digest('hex'));
    if (out) await file.saveAs(join(out, mood + '.png'));
  }
  assert.equal(faces.size, 6);
  await page.selectOption('#mood', 'Automatic');
  await page.selectOption('#variant', 'Side by side');
  await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('Experimental'));
  await capture('Elf-both');
  await page.selectOption('#variant', 'Experimental');
  await ready();
  for (const action of ['AttackBow', 'Jump', 'Hit', 'Victory', 'Death']) {
    await page.selectOption('#clip', action);
    await page.locator('#seek').evaluate((s) => {
      s.value = String(Math.floor(+s.max * 0.5));
      s.dispatchEvent(new Event('input'));
    });
    await capture('Elf-' + action);
  }
  console.log('Six distinct expressions and five automatic animation previews checked');
  await page.goto(BASE);
  await page.waitForFunction(() => window.__game?.renderer.info.render.frame > 5);
  await page.getByText('Begin the hunt', { exact: false }).first().click();
  await page.waitForFunction(() => window.__game.state === 'playing');
  await page.waitForTimeout(800);
  if (await page.locator('.room-card.on').count()) await page.mouse.click(640, 400);
  await page.waitForSelector('.fade.on', { state: 'hidden' });
  await page.waitForTimeout(900);
  await capture('Woodland');
  console.log('Game', await page.evaluate(() => window.__game.renderer.info.render));
  assert.deepEqual(errors, []);
  console.log('Studio checks passed');
} finally {
  await browser.close();
}
