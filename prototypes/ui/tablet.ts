/** The familiar's screen (often a child's): join, choose, help. The hero's game decides what really happens. */
import { FAMILIARS, FAMILIAR_KINDS, SPELLS, type FamiliarKind, type SpellId } from '../../src/game/familiars';
import { PINGS, PING_KINDS, ULTIMATES } from '../../src/game/teamplay';
import { btn, CODE, g, line, pics, ribbon, send, type Told } from './kit';

const q = new URLSearchParams(location.search);
const S = { step: (q.get('step') ?? 'code') as 'code' | 'pick' | 'play', kind: 'crab' as FamiliarKind, mode: 'little' as 'little' | 'grown', typed: '', error: '', cut: false };
let told: Told | null = null;
let heard = 0;
let casts = 0;
let shape = '';
if (q.has('bare')) document.body.classList.add('bare');
document.body.insertAdjacentHTML('beforeend', `<div class="proto"><b>Familiar’s screen · prototype</b><button data-step="code">Join</button><button data-step="pick">Choose</button><button data-step="play">Play</button><button data-cut>Cut the connection</button><i></i><button data-hero>Hero’s screen</button><button data-both>Both screens</button></div><div class="stage"></div>`);
const stage = document.querySelector<HTMLElement>('.stage')!;

const fam = () => FAMILIARS[S.kind];
const online = () => !!told && !S.cut && performance.now() - heard < 3500;
/** Practising alone: nobody hosts, so the tablet keeps its own time. */
const solo = { cd: {} as Partial<Record<SpellId, number>>, ult: 0.7, warn: false };

function draw(): void {
  document.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => b.classList.toggle('on', b.dataset.step === S.step));
  shape = '';
  if (S.step === 'code') {
    stage.innerHTML = `<div class="scene dim" style="background-image:url(/art/landing.jpg)"></div><div class="wrap"><form class="panel compact">${ribbon('Join a friend')}
      <div class="body rows"><p class="lede">Type the four letters on the hero’s screen.</p><label class="sr" for="code">Code</label><input class="field" id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${S.typed}">
      <p class="why ${S.error ? 'bad' : ''}" role="status">${S.error || (online() ? `${g('link')} A game is open near you` : 'Prototype: the code is ' + CODE)}</p></div><div class="acts"><button class="btn primary">Join</button></div></form></div>`;
    const input = stage.querySelector('input')!;
    input.oninput = () => (S.typed = input.value);
    stage.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      if (S.typed.replace(/\s/g, '').toUpperCase() === CODE) Object.assign(S, { step: 'pick', error: '' });
      else S.error = S.typed.trim() ? 'No game has that code. Look at the letters again.' : 'Type the four letters first.';
      draw();
    };
  } else if (S.step === 'pick') {
    stage.innerHTML = `<div class="scene dim" style="background-image:url(/art/landing.jpg)"></div><div class="wrap"><div class="panel">${ribbon('Who are you?')}<div class="body">
      <div class="tabs">${btn('mode:little', 'Little · 4–5 years', 'small', `aria-pressed="${S.mode === 'little'}"`)}${btn('mode:grown', 'Grown · 6–7 years', 'small', `aria-pressed="${S.mode === 'grown'}"`)}</div>
      <div class="kinds">${FAMILIAR_KINDS.map((k) => `<button class="kind ${S.kind === k ? 'sel' : ''}" data-do="kind:${k}" aria-pressed="${S.kind === k}"><span class="pic" style="background-image:url(/${FAMILIARS[k].art})"></span>${S.kind === k ? g('check') : ''} ${FAMILIARS[k].name}<span class="ic">${FAMILIARS[k].spells.map((s) => pics(SPELLS[s].icon)).join(' ')}</span></button>`).join('')}</div></div>
      <div class="acts">${btn('ready', `${g('check')} Ready`, 'primary')}</div></div></div>`;
  } else play();
}

function play(): void {
  const little = S.mode === 'little';
  const tile = (id: SpellId | 'ult', icon: string, name: string) => `<button class="tb ${id === 'ult' ? 'ult' : ''}" data-cast="${id}" aria-label="${name}">${pics(icon)}<span class="wipe"></span>${little ? '' : `<b>${name}</b>`}</button>`;
  const [a, b] = fam().spells;
  stage.innerHTML = `<div class="scene" style="background-image:url(./art/fight-tablet.webp)"></div><div class="fx"></div>
    <div class="tab ${little ? '' : 'named'}" style="--s:${little ? 'clamp(72px,21vmin,150px)' : 'clamp(72px,17vmin,112px)'}">
      <div class="tabtop"><div class="cap" aria-label="The hero’s health"><span style="font-size:26px">${heart}</span><div class="hb"></div></div><div class="cap"><b style="font:400 18px var(--title)">${fam().name}</b><div class="fam" style="background-image:url(/${fam().art})"><span class="ln">${g('link')}</span></div></div></div><span></span>
      <div class="pad"><div class="abils">${tile(a, SPELLS[a].icon, SPELLS[a].name)}${tile(b, SPELLS[b].icon, SPELLS[b].name)}${tile('ult', ULTIMATES[S.kind].icon, ULTIMATES[S.kind].name)}</div>
      <div class="sig" role="group" aria-label="Signals">${PING_KINDS.map((k) => `<button data-ping="${k}" aria-label="${PINGS[k].label}">${pics(PINGS[k].icon)}</button>`).join('')}</div></div></div><div class="cover"></div>`;
  tick();
}
const heart = '<svg viewBox="0 0 24 24" width="28" height="28" style="vertical-align:-6px"><path d="M12 22C4 16 1 12 1 7.500 1 1.500 9 0 12 5.500 15 0 23 1.500 23 7.500 23 12 20 16 12 22z" fill="#e23b41" stroke="#160f0a" stroke-width="2"/></svg>';

const now = () => ({ cd: online() ? told!.cd : solo.cd, ult: online() ? told!.ult : solo.ult, warn: online() ? told!.warn && !told!.shield : solo.warn, hp: online() ? told!.hp / told!.max : 0.8 });
const everMet = () => heard > 0;

function tick(): void {
  if (S.step !== 'play') return;
  const n = now();
  const shieldish: SpellId[] = ['shell', 'bubble', 'ward', 'spring', 'calm', 'howl'];
  stage.querySelector<HTMLElement>('.hb')?.style.setProperty('--v', `${n.hp * 100}%`);
  stage.querySelectorAll<HTMLElement>('[data-cast]').forEach((b) => {
    const id = b.dataset.cast as SpellId | 'ult';
    const full = id === 'ult' ? n.ult : 1 - (n.cd[id] ?? 0) / SPELLS[id].cooldown;
    b.style.setProperty('--p', `${full * 100}%`);
    b.classList.toggle('wait', full < 1);
    b.classList.toggle('ready', id === 'ult' && full >= 1);
    b.classList.toggle('now', id !== 'ult' && full >= 1 && n.warn && shieldish.includes(id));
  });
  const lost = S.cut || (everMet() && !online());
  const next = lost ? 'lost' : online() && told!.phase === 'pause' ? 'pause' : online() && told!.phase === 'lobby' ? 'lobby' : '';
  if (next === shape) return;
  shape = next;
  const cover = stage.querySelector<HTMLElement>('.cover')!;
  const words = { lost: 'Looking for the hero…', pause: 'Shh… a little rest', lobby: 'Ready! The hero starts the game.', '': '' }[next];
  cover.innerHTML = words ? `<div class="rest" role="status">${S.kind === 'crab' && next !== 'lobby' ? '<img src="./art/sleep.webp" alt="">' : `<div class="hero-pic" style="background-image:url(/${fam().art})"></div>`}<p>${words}</p></div>` : '';
}

/** A spot of the backdrop, wherever the window crops it. */
const onPicture = (x: number, y: number) => {
  const [w, h] = [stage.clientWidth, stage.clientHeight], k = Math.max(w / 1180, h / 820);
  return `left:${w / 2 + (x - 0.5) * 1180 * k}px;top:${h / 2 + (y - 0.5) * 820 * k}px`;
};
const show = (icon: string, at: string, cls: string, ms: number) => {
  const e = document.createElement('div');
  e.className = `at ${cls}`; e.style.cssText = at; e.innerHTML = icon;
  stage.querySelector('.fx')?.append(e);
  setTimeout(() => e.remove(), ms);
};
stage.addEventListener('click', (e) => {
  const at = (e.target as Element).closest<HTMLElement>('[data-do],[data-cast],[data-ping]');
  if (!at) return;
  const { cast, ping } = at.dataset;
  if (cast) {
    const n = now();
    const id = cast as SpellId | 'ult';
    if (id === 'ult' ? n.ult < 1 : (n.cd[id] ?? 0) > 0) return; // (the ring shows why)
    if (online()) return send({ t: 'cast', id, n: ++casts });
    if (id === 'ult') solo.ult = 0;
    else { solo.cd[id] = SPELLS[id].cooldown; solo.ult = Math.min(1, solo.ult + 0.12); solo.warn = false; }
    show(pics(id === 'ult' ? ULTIMATES[S.kind].icon : SPELLS[id].icon), 'left:50%;top:50%', 'burst', 800);
  } else if (ping) {
    if (online()) send({ t: 'ping', k: ping });
    show(pics(PINGS[ping as keyof typeof PINGS].icon), 'left:50%;top:38%', 'pingat', 1600);
  } else {
    const [what, v] = at.dataset.do!.split(':');
    if (what === 'mode') S.mode = v as typeof S.mode;
    if (what === 'kind') S.kind = v as FamiliarKind;
    if (what === 'ready') { S.step = 'play'; here(); }
    draw();
  }
});
document.querySelector('.proto')!.addEventListener('click', (e) => {
  const d = (e.target as HTMLElement).dataset;
  if (d.step) { S.step = d.step as typeof S.step; draw(); }
  if ('cut' in d) { S.cut = !S.cut; (e.target as HTMLElement).textContent = S.cut ? 'Connect again' : 'Cut the connection'; tick(); }
  if ('hero' in d) location.assign('?view=hero');
  if ('both' in d) location.assign('?view=both');
});
const here = () => { if (S.step === 'play' && !S.cut) send({ t: 'here', kind: S.kind, ready: true }); };
line.onmessage = (e) => {
  if (e.data.t !== 'hero' || S.cut) return;
  const was = told;
  const first = !heard;
  told = e.data as Told; heard = performance.now();
  for (const id of fam().spells) if ((told.cd[id] ?? 0) > (was?.cd[id] ?? 0) + 0.5) show(pics(SPELLS[id].icon), 'left:50%;top:50%', 'burst', 800);
  if (was && was.ult >= 1 && told.ult < 0.5) show(pics(ULTIMATES[S.kind].icon), 'left:50%;top:50%', 'burst', 800);
  if (told.shield && S.step === 'play' && !was?.shield) show('<div class="bub"></div>', onPicture(0.427, 0.432), '', 1200);
  if (first && S.step === 'code') draw();
  tick();
};
setInterval(here, 1000);
let last = performance.now();
setInterval(() => {
  const dt = (performance.now() - last) / 1000; last = performance.now();
  for (const k in solo.cd) solo.cd[k as SpellId] = Math.max(0, solo.cd[k as SpellId]! - dt);
  solo.warn = !everMet() && Math.floor(last / 1000) % 9 > 6;
  if (told && online() && told.phase === 'play') for (const k in told.cd) told.cd[k as SpellId] = Math.max(0, told.cd[k as SpellId]! - dt);
  tick();
}, 100);
addEventListener('pagehide', () => send({ t: 'bye' }));
draw();
