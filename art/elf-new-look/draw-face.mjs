// Draws the elf's face (canvas code, so it can move into archerPortrait.ts). Millimetres; y = 0 at eye level, positive down.
//   node art/elf-new-look/draw-face.mjs   → faces/face-<Mood>.png (all six moods, and Blink)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const HERE = new URL('./faces/', import.meta.url).pathname;
fs.mkdirSync(HERE, { recursive: true });

// `blink` 0..1 closes the eyes; `gaze` moves the irises (mm). This function is all the game needs.
function paint(mood, blink, gaze) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  const k = 1536 / 600; // the sheet is 600 x 400 mm, eye level half way down
  c.setTransform(k, 0, 0, k, 768, 512);
  c.lineJoin = c.lineCap = 'round';
  const INK = '#24161a', SKIN = '#ffd6a4', SHADE = '#f3b985', BROW = '#3b2417';
  const path = (d, fill, stroke, w = 2) => {
    const p = new Path2D(d);
    if (fill) (c.fillStyle = fill), c.fill(p);
    if (stroke) (c.strokeStyle = stroke), (c.lineWidth = w), c.stroke(p);
    return p;
  };
  const oval = (x, y, w, h, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 7); c.fill(); };
  const focus = mood === 'Focused', strong = mood === 'Determined', wow = mood === 'Surprised', happy = mood === 'Happy', tired = mood === 'Exhausted';
  c.fillStyle = SKIN;
  c.fillRect(-300, -200, 600, 400);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    // Planes: the hollow under the cheekbone, the eye socket, the side of the forehead.
    path('M122 34 L84 62 L66 104 L92 92 L130 50Z', SHADE);
    path('M13 -20 Q20 -36 40 -40 L30 -24 L18 -4Z', SHADE);
    const open = Math.max(0.03, (1 - blink) * (focus ? 0.74 : strong ? 0.84 : wow ? 1.2 : tired ? 0.56 : happy ? 0.9 : 1));
    c.save();
    c.translate(0, 4);
    c.scale(1, open);
    if (blink < 0.9) {
      const eye = path('M21 6 Q30 -20 54 -24 Q74 -25 85 -13 Q84 8 70 16 Q52 22 36 17 Q25 13 21 6Z', '#fffdf6');
      c.save();
      c.clip(eye);
      const x = 53 + s * gaze;
      oval(x, -3, 15.5, 20.5, '#1d3f2c');
      oval(x, -2, 13.2, 18.2, '#3f8f58');
      oval(x, 7, 9.5, 8.5, '#7cc276');
      oval(x, -3, wow ? 5.6 : 7.6, wow ? 8.5 : 11.5, INK);
      oval(x - s * 5.2, -11, 4.3, 5.2, '#ffffff');
      oval(x + s * 5, 6, 2, 2.4, '#ffffff');
      path('M16 -30 H92 V-12 Q60 -22 20 4Z', 'rgba(70,45,60,.22)'); // the lid's shadow
      c.restore();
      path('M36 18.5 Q53 23.5 70 17.5', '', '#b9774f', 1.6);
    }
    c.restore();
    c.save();
    c.translate(0, 4);
    if (blink >= 0.9) path('M20 8 Q52 20 88 2 Q56 29 20 8Z', INK);
    else {
      c.scale(1, open);
      path('M19 7 L30 -19 Q42 -27 58 -27 Q76 -26 89 -14 L85 -7 Q72 -19 56 -19.5 Q36 -18 23 5Z', INK); // the upper lid, winged
    }
    c.restore();
    // Brows: strong and straight, thick inside, tapering past the arch.
    c.save();
    c.translate(0, focus ? 8 : strong ? 6 : wow ? -13 : happy ? -7 : tired ? 2 : s === 1 ? -5 : 0);
    path(wow || happy ? 'M17 -36 L22 -50 Q56 -72 103 -40 Q66 -58 23 -34Z' : tired ? 'M15 -45 L23 -57 L72 -48 L104 -29 L70 -37 L20 -42Z' : focus || strong ? 'M11 -24 L19 -40 L76 -57 L103 -42 L75 -43 L20 -21Z' : 'M13 -30 L20 -46 L72 -62 L103 -42 L73 -48 L20 -28Z', BROW, BROW, 2);
    c.restore();
    if (tired) path('M30 31 Q50 38 70 29', '', '#d99a6c', 2.6); // bags under the eyes
    if (happy) path('M34 27 Q54 21 76 25', '', '#d99a6c', 2.4); // cheeks pushed up
    if (strong) path('M5 -24 L8 -38', '', '#c98a5c', 2.4); // a frown between the brows
    c.restore();
  }
  // Nose: one shaded side and the line under the tip (its shape is modelled).
  path('M4 -14 L15 34 L11 46 L2 49 L5 30Z', SHADE);
  path('M-9 47 Q-3 52 3 50.5 L12 45', '', INK, 2.6);
  // Mouth: a crooked half smile, with the lower lip's shadow.
  if (focus) path('M-27 86 Q0 81 28 84 Q2 87.5 -27 86Z', INK, INK, 2);
  else if (strong) {
    path('M-32 80 Q0 73 33 79 L28 93 Q0 89 -28 93Z', '#fffdf6', INK, 3); // teeth set
    path('M-28 86.5 Q0 81.5 29 86.5', '', '#b9aeb0', 1.5);
  } else if (wow) {
    path('M-13 86 Q-12 73 1 73 Q14 73 14 87 Q13 102 0 102 Q-13 101 -13 86Z', '#5a1f24', INK, 2.6);
    path('M-8 97 Q0 90 9 97 Q0 103 -8 97Z', '#d9706a');
  } else if (happy) {
    const open = path('M-38 75 Q0 84 40 73 Q30 106 1 106 Q-28 106 -38 75Z', '#5a1f24', INK, 3);
    c.save();
    c.clip(open);
    path('M-40 70 H42 V84 Q0 92 -36 85Z', '#fffdf6');
    oval(2, 107, 17, 9, '#d9706a');
    c.restore();
  } else if (tired) {
    path('M-24 91 Q0 80 26 89 Q2 86 -24 91Z', INK, INK, 2);
  } else {
    path('M-31 80 Q0 95 37 74 Q8 101 -31 80Z', INK, INK, 1.8);
    path('M36 70.5 L41 77', '', INK, 2.4);
  }
  if (!happy && !wow) path('M-13 103 Q2 107 16 101', '', SHADE, 3.4);
  return canvas.toDataURL('image/png');
}

const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage();
for (const [name, mood, blink, gaze] of [['Confident', 'Confident', 0, 5], ['Focused', 'Focused', 0, 0], ['Determined', 'Determined', 0, 0], ['Surprised', 'Surprised', 0, 0], ['Happy', 'Happy', 0, 3], ['Exhausted', 'Exhausted', 0, 0], ['Blink', 'Confident', 1, 0]]) {
  const url = await p.evaluate(`(${paint})(${JSON.stringify(mood)}, ${blink}, ${gaze})`);
  fs.writeFileSync(`${HERE}face-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
