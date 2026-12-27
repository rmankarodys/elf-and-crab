/** The hero's screens in the new look: a prototype to click through. Rules and pictures are the game's own; nothing is saved. */
import QRCode from 'qrcode';
import * as THREE from 'three';
import { bindKey, DEFAULT_KEYS, keyLabel } from '../../src/game/abilities';
import { FAMILIARS, SPELLS, type FamiliarKind, type SpellId } from '../../src/game/familiars';
import { HEROES, HERO_CLASSES, RACES, type HeroClass } from '../../src/game/heroes';
import { artKey, fits, itemScore, kindInfo, POTIONS, RARITY_INFO, sellPrice, SLOT_INFO, STAT_INFO, statLines, type BagEntry, type GearSlot, type Item, type StatKey } from '../../src/game/items';
import { KITS, SKILLS, ULTIMATE_LEVEL, type SkillId } from '../../src/game/skills';
import { chargeTime, ELEMENT_COLOR, isEnchant, LETTER_COLOR, LETTERS, manaCost, MAX_SPELL_LEVEL, SCHOOLS, SPELLBOOK, SPELL_KEYS, topLevel, type Letter, type School, type SpellKey } from '../../src/game/spells';
import { PINGS, ULTIMATES } from '../../src/game/teamplay';
import { Elf } from '../../src/player/elf';
import { QUESTS, rewardWords } from '../../src/quests';
import { menuIcon, type MenuIcon } from '../../src/ui/menuIcons';
import { hero, inv, kit, lv, magic, players, run, slots, stock } from './data';
import { btn, CODE, esc, g, hex, ico, line, pics, ribbon, send, type Asked } from './kit';

const q = new URLSearchParams(location.search);
if (q.has('bare')) document.body.classList.add('bare');
const STRIP: [string, string][] = [['menu', 'Menu'], ['setup', 'Hero'], ['players', 'Players'], ['howto', 'How to play'], ['lobby', 'Together'], ['fight', 'Fight'], ['pause', 'Pause'], ['bag', 'Bag'], ['trade', 'Merchant'], ['skills', 'Skills'], ['magic', 'Magic'], ['altar', 'Altar'], ['reward', 'Pick a spell'], ['quests', 'Quests'], ['highlight', 'Level end'], ['won', 'Victory'], ['lost', 'Defeat']];
document.body.insertAdjacentHTML('beforeend', `<div class="proto">${STRIP.map(([k, n]) => `<button data-go="${k}">${n}</button>`).join('')}<i></i><button data-sim>Friend joins</button><button data-tablet>Tablet</button><button data-both>Both screens</button></div>
  <div class="stage"><div class="scene"></div><div class="fx"></div><div class="hud"></div><div class="top"></div><div class="sr" role="status" aria-live="polite"></div></div>`);
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const [scene, fx, hud, top] = ['.scene', '.fx', '.hud', '.top'].map((s) => $(s));

const S = {
  at: 'menu', back: [] as string[], tab: 'basics', pick: { from: 'bag', i: 2 } as { from: 'bag' | 'shop'; i: number } | { from: 'gear'; slot: GearSlot }, picked: false, mode: 'buy' as 'buy' | 'sell', note: '',
  skill: 'headshot' as SkillId, spell: 'gust' as SpellKey, swap: '' as SpellKey | '', school: 'air' as School, offer: ['haste', 'secondChance', 'gust'] as SpellKey[], chosen: '' as SpellKey | '', track: 'minecart' as string,
  bind: -1, manage: false, player: 0, rename: -1, ask: null as null | { title: string; text: string; yes: string; no: string; run: () => void }, code: '', err: '', busy: false,
  fam: { on: false, lost: false, sim: false, kind: 'crab' as FamiliarKind, seen: 0 }, cd: {} as Partial<Record<SpellId, number>>, ult: 0.4, shield: false, warn: 0, saves: 0, lastCast: 0,
  typed: '', wrong: false, typedAt: 0, firing: false, aim: { x: 0, y: 0 },
};
const playing = () => S.at === 'fight';

// ── The hero in 3D (the bag and the hero choice) ────────────────────────────────────────────────
const model = (() => {
  let r: THREE.WebGLRenderer | null = null;
  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(27, 1, 0.1, 30);
  const key = new THREE.DirectionalLight(0xfff0d8, 2.7); key.position.set(3, 5, 5);
  const rim = new THREE.DirectionalLight(0x8fe0d8, 1.8); rim.position.set(-3, 4, -4);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.2, 9), new THREE.MeshToonMaterial({ color: 0x5d6178 })); rock.position.y = -0.11;
  sc.add(new THREE.HemisphereLight(0xfff4e0, 0x35505a, 1.6), key, rim, rock);
  const made = new Map<HeroClass, Promise<Elf>>();
  let elf: Elf | null = null;
  let want: HeroClass | null = null;
  const show = async (h: HeroClass) => {
    if (want === h) return;
    want = h;
    if (!made.has(h)) made.set(h, Elf.loadAs('/', h));
    const e = await made.get(h)!;
    if (want !== h) return;
    if (elf) sc.remove(elf.group);
    elf = e; sc.add(e.group); e.group.rotation.y = 0.35;
  };
  return {
    show,
    frame(dt: number) {
      const box = top.querySelector<HTMLElement>('.portrait');
      if (!box || !box.clientWidth || !box.clientHeight) return;
      r ??= new THREE.WebGLRenderer({ antialias: true, alpha: true });
      if (r.domElement.parentElement !== box) box.append(r.domElement);
      const [w, h] = [box.clientWidth, box.clientHeight];
      r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false);
      cam.aspect = w / h;
      const far = 6.2 * Math.max(1, (0.52 * h) / w);
      cam.position.set(0, 1.4, far); cam.lookAt(0, 1.02, 0); cam.updateProjectionMatrix();
      elf?.update(dt, { speed: 0, moveYaw: 0, facing: 0.35, aiming: false, dashing: false });
      r.render(sc, cam);
    },
  };
})();

// ── Pieces ──────────────────────────────────────────────────────────────────────────────────────
const GOLD = pics(ico('items/gold'));
const panel = (title: string, body: string, acts = '', cls = '', close = true, extra = '') => `<div class="wrap"><section class="panel ${cls}" role="dialog" aria-modal="true" aria-label="${title}">${ribbon(title)}${extra}${close ? `<button class="round x" data-do="back" aria-label="Close">${g('close')}</button>` : ''}<div class="body">${body}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</section></div>`;
const picture = (e: BagEntry) => (e.kind === 'potion' ? `/art/items/potion-${e.potion}-0.webp` : `/art/items/${artKey(e)}-${e.art ?? 0}.webp`);
const nameOf = (e: BagEntry) => (e.kind === 'potion' ? POTIONS[e.potion].name : e.name);
const tone = (e: BagEntry) => (e.kind === 'item' ? e.rarity : '');
const GHOST: Partial<Record<GearSlot, string>> = { offhand: 'offhand-0', collar: 'collar-0', charm: 'charm-0', weapon: 'bow-1', ring2: 'ring-1' };
const selected = (): BagEntry | null => (S.pick.from === 'gear' ? inv.gear[S.pick.slot] : S.pick.from === 'bag' ? inv.bag[S.pick.i] : (stock[S.pick.i]?.what as BagEntry));
const keys = (k: SpellKey, typed = 0) => `<span class="keys">${[...SPELLBOOK[k].letters].map((l, i) => `<span class="key c ${i < typed ? 't' : ''}" style="--c:${hex(LETTER_COLOR[l as Letter])}">${l}</span>`).join('')}</span>`;
const colour = (k: SpellKey) => hex(ELEMENT_COLOR[SPELLBOOK[k].element]);
const costOf = (k: SpellKey) => (isEnchant(k) ? 'Blocks 10% mana while on' : `${manaCost(k, magic.known[k] ?? 1)} mana`);

function gearSlot(s: GearSlot): string {
  const it = inv.gear[s];
  const e = selected();
  const fit = S.pick.from !== 'gear' && e?.kind === 'item' && fits(e.slot, s);
  const name = SLOT_INFO[s as keyof typeof SLOT_INFO].label;
  return `<button class="slot ${it ? it.rarity : 'ghost'} ${fit ? 'fit' : ''} ${S.pick.from === 'gear' && S.pick.slot === s ? 'sel' : ''}" data-do="gear:${s}" aria-label="${name}: ${it ? esc(it.name) : 'empty'}" title="${name}">${`<img src="${it ? picture(it) : `/art/items/${GHOST[s] ?? `${s}-1`}.webp`}" alt="">`}</button>`;
}
function bagGrid(sell = false): string {
  return `<div class="grid4" data-grid>${inv.bag.map((e, i) => {
    if (!e) return `<span class="slot empty"></span>`;
    const worn = e.kind === 'item' ? (Object.keys(inv.gear) as GearSlot[]).filter((s) => fits(e.slot, s)).map((s) => itemScore(inv.gear[s])) : [];
    return `<button class="slot ${tone(e)} ${S.pick.from === 'bag' && S.pick.i === i ? 'sel' : ''}" data-do="bag:${i}" aria-label="${esc(nameOf(e))}${sell ? `, sells for ${sellPrice(e)}` : ''}"><img src="${picture(e)}" alt="">${e.kind === 'item' && itemScore(e) > Math.min(...worn) ? '<span class="up" title="Better than what you wear">▲</span>' : ''}</button>`;
  }).join('')}</div>`;
}
/** What changes if `it` takes the place of `old`: only what differs, better or worse in words and colour. */
function compare(it: Item, old: Item | null): string {
  if (!old) return '<span class="good">▲ That place is empty now</span>';
  const all = [...new Set([...Object.keys(it.stats), ...Object.keys(old.stats)])] as StatKey[];
  return `Instead of <b>${esc(old.name)}</b>:<br>` + all.map((k) => {
    const [n, o] = [it.stats[k] ?? 0, old.stats[k] ?? 0];
    if (Math.abs(n - o) < 1e-6) return '';
    const what = STAT_INFO[k].label(Math.abs(n - o)).replace(/^[+−]/, '');
    return n > o ? `<span class="good">▲ ${k === 'armor' || k === 'famCooldown' ? '−' : '+'}${what}</span>` : `<span class="bad">▼ ${k === 'armor' || k === 'famCooldown' ? '+' : '−'}${what}</span>`;
  }).filter(Boolean).join('<br>');
}
function inspector(shop = false): string {
  const e = selected();
  if (!e) return `<div class="paper inspect"><div class="read"><p style="margin:auto">Choose a thing to see what it does.</p></div>${shop ? btn('back', 'Done trading') : ''}</div>`;
  const p = S.pick;
  let [acts, cmp] = ['', ''];
  if (e.kind === 'item' && p.from !== 'gear') {
    const places = (Object.keys(inv.gear) as GearSlot[]).filter((s) => fits(e.slot, s));
    cmp = places.map((s) => compare(e, inv.gear[s])).join('<br>');
    if (p.from === 'bag' && !shop) acts = places.length > 1 && places.every((s) => inv.gear[s]) ? places.map((s, i) => btn(`equip:${s}`, `Replace ${i ? 'right' : 'left'} ring`, i ? 'small' : 'primary small')).join('') : btn('equip', 'Equip', 'primary');
  }
  if (p.from === 'gear') acts = btn('unequip', 'Take off', 'primary', inv.full ? 'disabled' : '') + (inv.full ? '<p class="why">Your bag is full. Drop something first.</p>' : '');
  if (p.from === 'bag' && !shop) acts = (e.kind === 'potion' ? btn('use', 'Drink', 'primary') : acts) + btn('drop', 'Drop', 'small');
  if (p.from === 'bag' && shop) acts = btn('sell', `${GOLD} Sell for ${sellPrice(e)}`, 'primary') + `<p class="why">You will have ${inv.gold + sellPrice(e)} gold</p>` + btn('back', 'Done trading', 'small');
  if (p.from === 'shop') {
    const s = stock[p.i];
    const short = s.price - inv.gold;
    const why = s.sold ? 'Sold. It is in your bag.' : short > 0 ? `Need ${short} more gold` : inv.full ? 'Your bag is full. Sell something to make room.' : `You will have ${inv.gold - s.price} gold`;
    acts = btn('buy', `${GOLD} Buy · ${s.price}`, 'primary', s.sold || short > 0 || inv.full ? 'disabled' : '') + `<p class="why">${why}</p>` + btn('back', 'Done trading', 'small');
  }
  const about = e.kind === 'potion' ? `<ul><li>Gives back ${POTIONS[e.potion].amount} ${e.potion === 'health' ? 'health' : 'mana'}</li></ul><p class="cmp">Drink one in a fight with <kbd>${e.potion === 'health' ? 'Q' : 'E'}</kbd></p>` : `<p class="cmp">${RARITY_INFO[e.rarity].label} · ${kindInfo(e).label}</p><ul>${statLines(e.stats).map((l) => `<li>${l}</li>`).join('')}</ul>${cmp ? `<p class="cmp">${cmp}</p>` : ''}`;
  return `<div class="paper inspect"><button class="btn small only-small" data-do="unpick">${g('back')} Back</button><div class="read"><img class="art" src="${picture(e)}" alt=""><h2>${esc(nameOf(e))}</h2><div class="leaf">${g('leaf')}</div>${about}</div>${acts}</div>`;
}

// ── Screens ─────────────────────────────────────────────────────────────────────────────────────
interface Screen { bg: string; html: () => string; hud?: boolean; esc?: string | null }
const LAND = '/art/landing.jpg', WOOD = './art/fight.webp', CAVE = './art/cave.webp';
const quest = (k: string) => QUESTS[k as keyof typeof QUESTS];
const ACTIVE: Record<string, [string, string]> = { minecart: ['Climb into the old mine cart', '69 m'], chimes: ['Play the crystals’ tune back to them', '112 m'] };

function skillsHtml(): string {
  const why: Record<string, string> = { maxed: 'Mastered', 'no-points': lv.level < 12 ? `Next point at level ${lv.level + 1}` : 'All your points are spent', 'too-early': `Opens at level ${ULTIMATE_LEVEL}`, 'in-a-row': 'You raised this one last. Raise another first.' };
  const d = SKILLS[S.skill];
  const [r, block] = [lv.rank(d.id), lv.block(hero, d.id)];
  return `<div class="tabs" style="margin-bottom:10px"><span class="pill">${pics(HEROES[hero].icon)} Level ${lv.level}</span><span class="pill" style="${lv.points ? 'background:var(--gold);color:var(--ink)' : ''}">${pics(ico('items/star'))} ${lv.points} ${lv.points === 1 ? 'point' : 'points'} to spend</span></div>
    <div class="skills" data-grid>${kit.map((id, i) => {
      const s = SKILLS[id], n = lv.rank(id);
      return `<button class="skill ${S.skill === id ? 'sel' : ''}" data-do="skill:${id}" aria-pressed="${S.skill === id}"><span class="ic ${s.kind}">${pics(s.icon)}</span><b>${s.name}</b><span class="pips" aria-label="Rank ${n} of ${s.levels.length}">${s.levels.map((_, k) => `<i class="${k < n ? 'f' : ''}"></i>`).join('')}</span><small>${s.kind === 'passive' ? 'Always on' : `<kbd>${keyLabel(run.keys[i])}</kbd> ${pics(ico('items/stamina').repeat(s.cost))}`}</small><span class="next">${n < s.levels.length ? `Next: ${s.levels[n]}` : 'Mastered'}</span></button>`;
    }).join('')}
    <div class="paper inspect"><div class="read"><h2>${d.name}</h2><p>${d.description}</p><div class="leaf">${g('leaf')}</div><ul class="ranks">${d.levels.map((l, i) => `<li class="${i < r ? 'got' : ''} ${i === r - 1 ? 'now' : ''}"><i>${i < r ? g('check') : i + 1}</i>${l}</li>`).join('')}</ul></div>${btn('raise', r ? `Raise to rank ${Math.min(r + 1, d.levels.length)}` : 'Learn', 'primary', block ? 'disabled' : '')}${block ? `<p class="why">${why[block]}</p>` : ''}</div></div>`;
}

const SCHOOL_AT: School[] = ['fire', 'water', 'air', 'earth', 'lightning', 'light']; // as the letters Z X C V B N
const ofSchool = (s: School) => SPELL_KEYS.filter((k) => SPELLBOOK[k].school === s).sort((a, b) => SPELLBOOK[a].letters.length - SPELLBOOK[b].letters.length);
const roomy = () => $('.stage').clientWidth > 900 && $('.stage').clientHeight > 640;
function magicHtml(altar: boolean): string {
  const node = (k: SpellKey, style: string) => `<button class="node ${magic.known[k] ? '' : 'no'} ${S.spell === k ? 'sel' : ''}" data-do="spell:${k}" style="--c:${colour(k)};${style}" aria-label="${SPELLBOOK[k].name}${magic.ready.includes(k) ? ', ready' : magic.known[k] ? '' : ', not learned'}" title="${SPELLBOOK[k].name}">${pics(SPELLBOOK[k].icon)}<span class="key">${SPELLBOOK[k].letters}</span>${magic.ready.includes(k) ? `<span class="rdy">${g('check')}</span>` : ''}</button>`;
  const pt = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
  let left: string;
  if (roomy()) {
    const rays = SCHOOL_AT.map((s, i) => { const [x, y] = pt(i * 60 - 28.5, 49.500), [x2, y2] = pt(i * 60 + 28.500, 49.500), c = colour(ofSchool(s)[0]); return `<path d="M50 50L${x} ${y}A49.500 49.500 0 0 1 ${x2} ${y2}Z" fill="${c}" fill-opacity="${magic.schools.includes(s) ? 0.2 : 0.07}" stroke="${c}" stroke-opacity=".45" stroke-width=".35"/>`; }).join('');
    left = `<div class="wheel" data-grid><svg class="rays" viewBox="0 0 100 100">${rays}</svg><div class="hub"><b>${magic.ready.length} of ${magic.room} ready</b></div>${SCHOOL_AT.map((s, i) => { const [x, y] = pt(i * 60, 22.500); return `<span class="school" style="left:${x}%;top:${y}%;--c:${colour(ofSchool(s)[0])}">${pics(SCHOOLS[s].icon)}${SCHOOLS[s].name}${magic.schools.includes(s) ? ' ★' : ''}</span>${ofSchool(s).map((k, j) => { const [a, b] = pt(i * 60 + (j - 1) * 19.5, 41); return node(k, `left:${a}%;top:${b}%`); }).join('')}`; }).join('')}</div>`;
  } else left = `<div class="splist"><div class="tabs">${SCHOOL_AT.map((s) => btn(`school:${s}`, pics(SCHOOLS[s].icon), 'small', `aria-label="${SCHOOLS[s].name}" aria-selected="${S.school === s}"`)).join('')}</div>${ofSchool(S.school).map((k) => `<button class="row ${S.spell === k ? 'sel' : ''}" data-do="spell:${k}"><span style="font-size:32px;${magic.known[k] ? '' : 'filter:grayscale(1);opacity:.5'}">${pics(SPELLBOOK[k].icon)}</span><div><b>${SPELLBOOK[k].name}</b><small>${magic.ready.includes(k) ? 'Ready' : magic.known[k] ? 'Known' : 'Not learned yet'}</small></div>${keys(k)}</button>`).join('')}<p class="why">${magic.ready.length} of ${magic.room} ready</p></div>`;
  const [k, d, l] = [S.spell, SPELLBOOK[S.spell], magic.known[S.spell] ?? 0];
  const on = magic.ready.includes(k);
  const full = magic.ready.length >= magic.room;
  const lim = topLevel(hero, k);
  let acts = '';
  if (!l) acts = '<p class="why">Not learned yet. Scrolls and spell books teach new spells.</p>';
  else if (!altar) acts = `<p class="why">${on ? 'Ready to cast.' : 'Known, but not ready.'} Change it at the god of magic’s statue, between levels.</p>`;
  else if (on) acts = btn('put', 'Put away', 'primary');
  else if (!full) acts = btn('prepare', 'Make ready', 'primary');
  else acts = `<p class="why">Both places are taken. Which spell goes?</p><div class="rows">${magic.ready.map((o) => btn(`swap:${o}`, `${pics(SPELLBOOK[o].icon)} ${SPELLBOOK[o].name}`, 'small', `aria-pressed="${S.swap === o}"`)).join('')}</div>${btn('prepare', S.swap ? `Swap for ${d.name}` : 'Swap', 'primary', S.swap ? '' : 'disabled')}`;
  const wait = chargeTime(k, Math.max(1, l));
  return `<div class="magic">${left}<div class="paper inspect"><div class="read"><span style="font-size:58px;line-height:1">${pics(d.icon)}</span><h2>${d.name}</h2>${keys(k)}<p><b>${costOf(k)}</b>${wait ? ` · charges ${wait} s` : ''}</p><div class="leaf">${g('leaf')}</div><p>${d.description}</p><ul class="ranks">${Array.from({ length: lim }, (_, i) => `<li class="${i < l ? 'got' : ''} ${i === l - 1 ? 'now' : ''}"><i>${i < l ? g('check') : i + 1}</i>${d.describe(i + 1)}</li>`).join('')}</ul>${lim < MAX_SPELL_LEVEL ? `<p class="cmp">${SCHOOLS[d.school].name} isn’t the ${HEROES[hero].name}’s speciality: it stays at level 1.</p>` : ''}</div>${acts}</div></div>`;
}

const howto: Record<string, () => string> = {
  basics: () => `<p class="lede">Move with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Hold click to shoot.</p><div class="rows"><div class="row">${pics(ico('quests/fox'))}<div><b>Go north</b>Every level has a guardian. Beat it, and the gate opens.</div></div><div class="row">${pics(ico('signals/loot'))}<div><b>Look around</b>Blue diamonds on the map are places worth a visit.</div></div><div class="row">${pics(ico('powerups/heart'))}<div><b>If your health runs out</b>The run is over, but you can start again from any level you reached.</div></div></div>`,
  hero: () => `<p class="lede">Four skills, and spells you type.</p><div class="rows"><div class="row">${pics(ico('items/stamina'))}<div><b>Skills use stamina</b>${run.keys.map((k) => `<kbd>${keyLabel(k)}</kbd>`).join(' ')} — <kbd>Space</kbd> always uses the first.</div></div><div class="row">${pics(ico('spells/haste'))}<div><b>Spells use mana</b>Type its letters, like <kbd>C</kbd> <kbd>C</kbd>. Then right click or <kbd>Left Shift</kbd>.</div></div><div class="row">${pics(ico('items/potion-health'))}<div><b>Potions</b><kbd>Q</kbd> health · <kbd>E</kbd> mana</div></div></div>`,
  familiar: () => `<p class="lede">A friend helps on a tablet or phone.</p><div class="rows">${(['shell', 'burst'] as SpellId[]).map((s) => `<div class="row"><span style="font-size:34px">${pics(SPELLS[s].icon)}</span><div><b>${SPELLS[s].name}</b>${SPELLS[s].description}</div></div>`).join('')}<div class="row"><span style="font-size:34px">${pics(ULTIMATES.crab.icon)}</span><div><b>${ULTIMATES.crab.name}</b>Fills up while you help. ${ULTIMATES.crab.description}</div></div></div>`,
  controls: () => `<p class="lede">${S.note || 'Choose a skill, then press the key you want.'}</p><div class="rows">${kit.map((id, i) => `<button class="row ${S.bind === i ? 'sel' : ''}" data-do="bind:${i}"><span style="font-size:32px">${pics(SKILLS[id].icon)}</span><div><b>${SKILLS[id].name}</b>${SKILLS[id].kind === 'passive' ? 'Always on: needs no key' : ''}</div><kbd style="font-size:17px;height:32px;min-width:34px">${S.bind === i ? 'Press a key…' : keyLabel(run.keys[i])}</kbd></button>`).join('')}</div><div class="acts" style="margin-top:12px">${btn('keysback', 'Reset to 1–4', 'small')}</div>`,
};
const howtoHtml = () => `<div class="tabs" role="tablist">${Object.keys(howto).map((t) => btn(`tab:${t}`, t[0].toUpperCase() + t.slice(1), 'small', `role="tab" aria-selected="${S.tab === t}"`)).join('')}</div>${howto[S.tab]()}`;

const SCREENS: Record<string, Screen> = {
  menu: { bg: LAND, esc: null, html: () => `<div class="menu"><img class="logo" src="./art/logo.webp" alt="Elf &amp; Crab">${btn('go:setup', `${g('play')} Play`, 'primary')}${btn('go:lobby', `${g('people')} Play Together`, 'coop')}${btn('go:players', `${g('shield')} Players`)}${btn('go:howto', `${g('book')} How to Play`)}<span class="who">Playing as <b>${esc(players[S.player]?.name ?? 'a new player')}</b></span><div class="corner"><button class="round" data-do="mute" aria-pressed="${mute}" aria-label="Sound ${mute ? 'off' : 'on'}">${g(mute ? 'mute' : 'sound')}</button></div></div>` },
  setup: { bg: LAND, html: () => { const h = HEROES[run.hero]; return panel('Choose your hero', `<div class="tabs">${HERO_CLASSES.map((c) => btn(`hero:${c}`, `${pics(HEROES[c].icon)}`, 'small', `aria-label="${HEROES[c].name}" title="${HEROES[c].name}" aria-pressed="${run.hero === c}"`)).join('')}</div><div class="setup"><div class="box portrait"></div><div class="box" style="overflow:auto"><h2 style="font-size:28px;color:var(--gold)">${h.name}</h2><p>${h.blurb}</p><p style="color:var(--mint);margin:4px 0 12px">${RACES[h.race].perk}</p><div class="rows" style="gap:6px;margin-bottom:14px"><div class="stat">Health<i style="--v:${h.hp / 1.6}%;--c:#e23b41"></i></div><div class="stat">Armour<i style="--v:${h.armor * 250}%;--c:#c8d2d8"></i></div></div><div class="rows" style="gap:8px">${KITS[run.hero].map((s) => `<div style="display:flex;gap:11px;align-items:center"><span style="font-size:30px">${pics(SKILLS[s].icon)}</span><div><b>${SKILLS[s].name}</b><br><small>${SKILLS[s].description.split('. ')[0].replace(/\.$/, '')}.</small></div></div>`).join('')}</div></div></div>`, btn('go:fight', `${g('play')} Play as ${h.name}`, 'primary')); } },
  players: { bg: LAND, html: () => panel('Players', `<div class="rows">${players.map((p, i) => `<div class="row ${S.player === i ? 'sel' : ''}"><span class="face">${p.name[0]}</span><div>${S.rename === i ? `<label class="sr" for="nm">Name</label><input id="nm" class="field" maxlength="14" value="${esc(p.name)}" style="min-height:44px;font-size:18px">` : `<b>${esc(p.name)}</b><small>${p.at}</small>`}</div><span class="end">${S.rename === i ? btn('named', 'Save', 'small primary') : S.manage ? btn(`rename:${i}`, 'Rename', 'small') + btn(`remove:${i}`, 'Remove', 'small') : S.player === i ? `<span class="pill">${g('check')} Playing now</span>` : btn(`use:${i}`, 'Choose', 'small')}</span></div>`).join('')}</div>`, btn('newplayer', 'New player', 'small', players.length > 5 ? 'disabled' : '') + btn('manage', S.manage ? 'Done' : 'Manage', 'small', `aria-pressed="${S.manage}"`), 'mid') },
  howto: { bg: LAND, html: () => panel('How to Play', howtoHtml(), btn('back', 'Back'), 'mid', false) },
  lobby: { bg: LAND, html: () => { const f = S.fam; const on = f.on && !f.lost; return panel('Play Together', `<div class="two"><div class="box"><h2 style="text-align:center">Host</h2><canvas class="qr" aria-label="QR code to join"></canvas><div class="code">${CODE}</div><p style="text-align:center">Scan this with a tablet or phone, or type the code there.</p></div>
      <div class="rows" style="align-content:start"><div class="box" style="text-align:center">${f.on ? `<div class="hero-pic" style="margin:0 auto 8px;width:110px;height:110px;background-image:url(/${FAMILIARS[f.kind].art})"></div><h2>${FAMILIARS[f.kind].name}</h2><p class="${on ? 'good' : 'bad'}">${on ? `${g('check')} is here and ready` : `${g('off')} disconnected. Scan the code again to come back.`}</p>` : `<div class="hero-pic" style="margin:0 auto 8px;width:110px;height:110px;filter:grayscale(1) brightness(.5)"></div><h2>Waiting for a friend</h2><p>The game starts when you say so.</p>`}</div>
      <form class="box" data-form="join"><h2 style="text-align:center;margin-bottom:8px">Join</h2><div style="display:flex;gap:8px"><label class="sr" for="jc">Code</label><input id="jc" class="field" autocomplete="off" placeholder="ABCD" value="${esc(S.code)}"><button class="btn coop">Join</button></div><p class="why bad" role="status">${S.err}</p></form></div></div>`, btn('back', 'Back') + btn('go:fight', `${g('play')} ${on ? 'Start together' : 'Start alone'}`, 'primary'), 'mid', false); } },
  fight: { bg: WOOD, hud: true, esc: 'pause', html: () => '' },
  pause: { bg: WOOD, hud: true, html: () => panel('Paused', `<p class="lede">The monsters will wait. Probably.</p><div class="rows" style="padding:0 20px">${btn('back', `${g('play')} Resume`, 'primary')}<div class="two" style="gap:12px">${btn('go:keys', `${g('key')} Controls`)}${btn('leave', `${g('home')} Main Menu`)}</div></div>`, '', 'compact', false, '<img class="sleeper" src="./art/sleep.webp" alt=""><span class="zz" aria-hidden="true">zZZ</span>') },
  keys: { bg: WOOD, hud: true, html: () => panel('Controls', howto.controls(), btn('back', 'Back'), 'compact', false) },
  bag: { bg: CAVE, html: () => panel('Bag', `<div class="bagger ${S.picked ? 'picked' : ''}"><div class="box worn"><div class="head"><h2>${HEROES[hero].name}</h2><span class="pill">Level ${lv.level}</span></div><div class="doll" data-grid><div class="portrait"></div>${slots.left.map((s, i) => gearSlot(s) + gearSlot(slots.right[i])).join('')}</div><div class="under">${slots.under.map(gearSlot).join('')}</div></div><div class="box"><div class="head"><h2>Bag</h2><span class="pill">${inv.bag.filter(Boolean).length} / ${inv.bag.length}</span></div>${bagGrid()}<div class="purse">${GOLD} ${inv.gold} ${btn('sort', 'Sort', 'small')}</div></div>${inspector()}</div>`) },
  trade: { bg: CAVE, html: () => panel('Merchant', `<div class="bagger trade ${S.picked ? 'picked' : ''}"><div class="keeper" role="img" aria-label="The merchant, laughing"></div><div class="box"><div class="tabs" role="tablist">${btn('mode:buy', 'Buy', 'small', `role="tab" aria-selected="${S.mode === 'buy'}"`)}${btn('mode:sell', 'Sell', 'small', `role="tab" aria-selected="${S.mode === 'sell'}"`)}</div>${S.mode === 'buy' ? `<div class="wares" data-grid>${stock.map((s, i) => `<button class="slot ware ${tone(s.what as BagEntry)} ${s.sold ? 'sold' : ''} ${S.pick.from === 'shop' && S.pick.i === i ? 'sel' : ''}" data-do="shop:${i}" aria-label="${esc(nameOf(s.what as BagEntry))}, ${s.sold ? 'sold' : `${s.price} gold`}"><img src="${picture(s.what as BagEntry)}" alt=""><span>${s.sold ? 'Sold' : `${GOLD} ${s.price}`}</span></button>`).join('')}</div>` : bagGrid(true)}<div class="purse">${GOLD} ${inv.gold} gold <small>· bag ${inv.bag.filter(Boolean).length}/${inv.bag.length}</small></div></div>${inspector(true)}</div>`) },
  skills: { bg: WOOD, html: () => panel('Skills', skillsHtml()) },
  magic: { bg: WOOD, html: () => panel('Magic', magicHtml(false)) },
  altar: { bg: CAVE, html: () => panel('The God of Magic', magicHtml(true)) },
  reward: { bg: CAVE, esc: null, html: () => panel('Pick a Spell', `<div class="cards" data-grid role="radiogroup">${S.offer.map((k) => `<button class="card ${S.chosen === k ? 'sel' : ''}" role="radio" aria-checked="${S.chosen === k}" data-do="choose:${k}" style="--c:${colour(k)}"><span class="pic ${PAINTED.has(k) ? '' : 'plain'}" ${PAINTED.has(k) ? `style="background-image:url(./art/${k}.webp)"` : ''}>${PAINTED.has(k) ? '' : pics(SPELLBOOK[k].icon)}</span><h2>${SPELLBOOK[k].name}</h2>${keys(k)}<p>${SHORT[k] ?? SPELLBOOK[k].describe(1)}</p><b>${costOf(k)}</b>${S.chosen === k ? `<span class="tick">${g('check')}</span>` : ''}</button>`).join('')}</div><p class="more">${S.chosen ? `${SPELLBOOK[S.chosen].description} ${topLevel(hero, S.chosen) > 1 ? `Grows to level ${topLevel(hero, S.chosen)}.` : `${SCHOOLS[SPELLBOOK[S.chosen].school].name} isn’t your speciality: it stays at level 1.`}` : 'Choose one to read more about it.'}</p>`, btn('learn', S.chosen ? `Learn ${SPELLBOOK[S.chosen].name}` : 'Learn', 'primary', S.chosen ? '' : 'disabled') + btn('other', 'Other three (prototype)', 'small'), '', false) },
  quests: { bg: CAVE, html: () => panel('Quests', `<div class="rows">${Object.entries(ACTIVE).map(([k, [next, far]]) => `<div class="row ${S.track === k ? 'sel' : ''}"><span style="font-size:40px">${pics(quest(k).icon)}</span><div><b>${quest(k).name}</b>${next} · <span style="color:var(--gold)">${far}</span><br><small>${pics(`${ico('items/star')} ${[`${quest(k).xp} experience`, ...rewardWords(k as never)].join(' · ')}`)}</small></div>${btn(`track:${k}`, S.track === k ? `${g('check')} Tracked` : 'Track', 'small', `aria-pressed="${S.track === k}"`)}</div>`).join('')}<div class="row"><span style="font-size:32px;width:52px;text-align:center">?</span><div><b>1 still to find</b>Something small and shy glows in the west.</div></div><h3 style="margin-top:8px">Completed</h3><div class="row" style="opacity:.75"><span style="font-size:32px">${pics(ico('quests/fox'))}</span><div><b>The Lost Kit</b><small>The Woodland</small></div>${g('check')}</div></div>`, '', 'mid') },
  highlight: { bg: CAVE, esc: null, html: () => panel('Well Done!', `<div class="results"><div class="hero-pic"></div><p class="big">${S.saves ? `You protected the elf ${S.saves === 1 ? 'once' : S.saves === 2 ? 'twice' : `${S.saves} times`}!` : 'You reached the camp together.'}</p><p>${S.saves ? `${FAMILIARS[S.fam.kind].name} was there when it mattered.` : 'Time to rest, trade and get ready.'}</p></div>`, btn('swapto:trade', 'To the merchant', 'primary'), 'compact', false) },
  won: { bg: LAND, esc: null, html: () => panel('Victory!', `<div class="results"><p class="big">The Ash King is slain. The forest is safe.</p><div class="nums"><span class="pill">30 min 30 s</span><span class="pill">9 860 points</span><span class="pill" style="background:var(--gold);color:var(--ink)">New record!</span></div><p>Easy: won · <b>Normal: won</b> · Hard: not yet</p></div>`, btn('go:setup', 'Play again', 'primary') + btn('menu', 'Main menu'), 'mid', false) },
  lost: { bg: WOOD, esc: null, html: () => panel('Almost!', `<div class="results"><div class="hero-pic"></div><p class="big">You got a long way. Crab is proud of you.</p><p>You can start again from the Woodland, or from the Crystal Cave, which you reached.</p></div>`, btn('retry', 'Try again from the Crystal Cave', 'primary') + btn('retry', 'From the start', 'small') + btn('menu', 'Main menu', 'small'), 'mid', false) },
};
const SHORT: Partial<Record<SpellKey, string>> = { haste: 'Run and attack faster.', secondChance: 'Come back to life once.', gust: 'Push foes away.', stoneSkin: 'Rock takes the damage for you.', meteor: 'A rock from the sky, where you aim.', electricEnchant: 'Your hits leap to foes nearby.' };
const PAINTED = new Set<SpellKey>(['haste', 'secondChance', 'gust']);
let mute = false;

// ── Showing them: one view on top owns the keys; what had the focus gets it back ────────────────
const focusOf: Record<string, string> = {};
let opened = 0;
function render(fresh = false): void {
  const s = SCREENS[S.at];
  const scroll = [...top.querySelectorAll('.body,.read')].map((e) => e.scrollTop);
  const had = (document.activeElement as HTMLElement | null)?.dataset?.do;
  scene.style.backgroundImage = `url(${s.bg})`;
  scene.classList.toggle('dim', !playing() && S.at !== 'menu');
  hud.hidden = !s.hud; fx.hidden = !playing();
  hud.style.opacity = playing() ? '1' : '.25'; hud.inert = !playing();
  top.innerHTML = S.ask ? `<div class="wrap"><section class="panel compact" role="alertdialog" aria-modal="true" aria-label="${S.ask.title}">${ribbon(S.ask.title)}<div class="body"><p class="lede">${S.ask.text}</p></div><div class="acts">${btn('no', S.ask.no, 'primary')}${btn('yes', S.ask.yes, 'danger')}</div></section></div>` : s.html();
  if (!fresh) { top.querySelectorAll<HTMLElement>('.panel').forEach((e) => (e.style.animation = 'none')); [...top.querySelectorAll('.body,.read')].forEach((e, i) => (e.scrollTop = scroll[i] ?? 0)); }
  document.querySelectorAll<HTMLElement>('.proto [data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === S.at));
  if (S.at === 'bag') void model.show(hero);
  if (S.at === 'setup') void model.show(run.hero);
  const qr = top.querySelector<HTMLCanvasElement>('.qr');
  if (qr) void QRCode.toCanvas(qr, `${location.origin}${location.pathname}?view=tablet`, { margin: 2, width: 344, color: { dark: '#160f0a', light: '#ffffff' } }).then(() => qr.removeAttribute('style'));
  const name = S.rename >= 0 ? top.querySelector<HTMLInputElement>('#nm') : null;
  const want = fresh ? focusOf[S.at] : had;
  const el = name ?? (S.ask ? top.querySelector<HTMLElement>('[data-do=no]') : ((want && top.querySelector<HTMLElement>(`[data-do="${want}"]`)) || top.querySelector<HTMLElement>('.sel[data-do],[role=radio]') || top.querySelector<HTMLElement>('.btn.primary:enabled') || top.querySelector<HTMLElement>('.btn:enabled')));
  if (!playing()) el?.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
  if (S.at === 'fight' || s.hud) drawHud();
  tell();
}
function go(to: string, how: 'push' | 'replace' | 'root' = 'push'): void {
  const had = (document.activeElement as HTMLElement | null)?.dataset?.do;
  if (had && top.contains(document.activeElement)) focusOf[S.at] = had;
  if (how === 'root') S.back = []; else if (how === 'push' && S.at !== to) S.back.push(S.at);
  Object.assign(S, { at: to, ask: null, bind: -1, note: '', picked: false, swap: '', rename: -1, manage: false, firing: false, typed: '', wrong: false, chosen: '' });
  if (to === 'bag' && S.pick.from === 'shop') S.pick = { from: 'bag', i: Math.max(0, inv.bag.findIndex(Boolean)) };
  if (to === 'trade') { S.mode = 'buy'; S.pick = { from: 'shop', i: 0 }; }
  opened = performance.now();
  render(true);
}
/** From the strip: as if you had come the usual way. */
function jump(to: string): void {
  S.back = ['menu', 'fight', 'won', 'lost', 'highlight', 'reward'].includes(to) ? [] : ['setup', 'players', 'howto', 'lobby'].includes(to) ? ['menu'] : ['fight'];
  go(to, 'replace');
}
function back(): void {
  if (S.ask) { S.ask = null; return render(); }
  if (S.bind >= 0) { S.bind = -1; return render(); }
  if (S.rename >= 0) { S.rename = -1; return render(); }
  const e = SCREENS[S.at].esc;
  if (e === null) return;
  if (e) return go(e);
  go(S.back.pop() ?? 'menu', 'replace');
}
const leaveRun = () => (S.ask = { title: 'Leave the run?', text: 'You lose this run: your gold, gear, skills and spells. The levels you have reached stay.', yes: 'Leave run', no: 'Keep playing', run: () => go('menu', 'root') });

const DO: Record<string, (v: string) => unknown> = {
  back, no: () => (S.ask = null, render()), yes: () => { const r = S.ask!.run; S.ask = null; r(); }, menu: () => go('menu', 'root'), leave: () => (leaveRun(), render()), retry: () => { run.hp = run.max; go('fight', 'root'); },
  go: (v) => { if (v === 'fight') { run.hp = Math.max(run.hp, 60); S.warn = 0; } go(v, v === 'fight' ? 'root' : 'push'); }, swapto: (v) => { S.back = ['fight']; go(v, 'replace'); },
  mute: () => { mute = !mute; render(); }, tab: (v) => { S.tab = v; S.bind = -1; S.note = ''; render(); }, hero: (v) => { run.hero = v as HeroClass; render(); },
  bind: (v) => { S.bind = +v; S.note = ''; render(); }, keysback: () => { run.keys = [...DEFAULT_KEYS]; S.note = 'Back to 1, 2, 3 and 4.'; render(); },
  use: (v) => { if (S.at === 'players') { S.player = +v; return render(); } const e = selected(); if (S.pick.from !== 'bag' || e?.kind !== 'potion') return; inv.apply({ op: 'use', i: S.pick.i }, null); e.potion === 'health' ? (run.hp = Math.min(run.max, run.hp + POTIONS.health.amount)) : (run.mana = Math.min(100, run.mana + POTIONS.mana.amount)); done(`You drank it: ${e.potion} ${Math.round(e.potion === 'health' ? run.hp : run.mana)}`); },
  manage: () => { S.manage = !S.manage; render(); }, rename: (v) => { S.rename = +v; render(); }, named: () => { const n = top.querySelector<HTMLInputElement>('#nm')?.value.trim(); if (n) players[S.rename].name = n; S.rename = -1; render(); },
  newplayer: () => { players.push({ name: 'New', at: 'Has not played yet', keeps: 'nothing yet' }); S.rename = players.length - 1; render(); },
  remove: (v) => { const p = players[+v]; S.ask = { title: `Remove ${esc(p.name)}?`, text: `This deletes ${esc(p.keeps)}. It can’t be undone.`, yes: `Remove ${esc(p.name)}`, no: 'Keep', run: () => { players.splice(+v, 1); if (S.player >= +v) S.player = Math.max(0, S.player - 1); render(); } }; render(); },
  bag: (v) => { S.pick = { from: 'bag', i: +v }; S.picked = true; render(); }, gear: (v) => { S.pick = { from: 'gear', slot: v as GearSlot }; S.picked = true; render(); }, shop: (v) => { S.pick = { from: 'shop', i: +v }; S.picked = true; render(); }, unpick: () => { S.picked = false; render(); },
  sort: () => { inv.apply({ op: 'sort' }, null); S.pick = { from: 'bag', i: 0 }; render(); },
  equip: (v) => { const e = selected(); if (S.pick.from !== 'bag' || !e) return; inv.apply({ op: 'equip', i: S.pick.i, to: (v || undefined) as GearSlot | undefined }, null); const at = (Object.keys(inv.gear) as GearSlot[]).find((s) => inv.gear[s] === e); if (at) S.pick = { from: 'gear', slot: at }; done(`You wear ${nameOf(e)}`); },
  unequip: () => { const e = selected(); if (S.pick.from !== 'gear' || !e || !inv.apply({ op: 'unequip', slot: S.pick.slot }, null)) return; S.pick = { from: 'bag', i: inv.bag.indexOf(e) }; done(`${nameOf(e)} is in your bag`); },
  drop: () => { const e = selected(); const p = S.pick; if (!e || p.from !== 'bag') return; S.ask = { title: 'Drop it?', text: `${esc(nameOf(e))} will be gone for good.`, yes: 'Drop', no: 'Keep it', run: () => { inv.apply({ op: 'drop', i: p.i }, null); S.picked = false; done(`Dropped ${nameOf(e)}`); } }; render(); },
  mode: (v) => { S.mode = v as 'buy' | 'sell'; S.picked = false; S.pick = v === 'buy' ? { from: 'shop', i: 0 } : { from: 'bag', i: Math.max(0, inv.bag.findIndex(Boolean)) }; render(); },
  buy: () => { const e = selected(); if (S.pick.from === 'shop' && e && inv.apply({ op: 'buy', i: S.pick.i }, stock)) done(`Bought ${nameOf(e)}. ${inv.gold} gold left`); },
  sell: () => { const e = selected(); if (S.pick.from === 'bag' && e && inv.apply({ op: 'sell', i: S.pick.i }, stock)) { S.picked = false; done(`Sold ${nameOf(e)}`); } },
  skill: (v) => { S.skill = v as SkillId; render(); }, raise: () => { const r = lv.learn(hero, S.skill); if (r) done(`${SKILLS[S.skill].name}: rank ${r}`); },
  spell: (v) => { S.spell = v as SpellKey; S.school = SPELLBOOK[S.spell].school; S.swap = ''; render(); }, school: (v) => { S.school = v as School; S.spell = ofSchool(S.school)[0]; S.swap = ''; render(); }, swap: (v) => { S.swap = v as SpellKey; render(); },
  put: () => { magic.ready = magic.ready.filter((k) => k !== S.spell); done(`${SPELLBOOK[S.spell].name} put away`); }, prepare: () => { if (S.swap) magic.ready = magic.ready.map((k) => (k === S.swap ? S.spell : k)); else magic.ready.push(S.spell); S.swap = ''; done(`${SPELLBOOK[S.spell].name} is ready`); },
  choose: (v) => { S.chosen = v as SpellKey; render(); }, other: () => { S.offer = S.offer[0] === 'haste' ? ['stoneSkin', 'meteor', 'electricEnchant'] : ['haste', 'secondChance', 'gust']; S.chosen = ''; render(); },
  learn: () => { if (!S.chosen) return; const k = S.chosen; magic.known[k] = Math.min(topLevel(hero, k), (magic.known[k] ?? 0) + 1); S.spell = k; go('fight', 'root'); done(`You learned ${SPELLBOOK[k].name}!`); }, track: (v) => { S.track = S.track === v ? '' : v; render(); },
  slot: (v) => useSkill(+v), letter: (v) => type(v as Letter),
};

// ── The fight: the hero's side of it, and what the familiar does ────────────────────────────────
let sayLeft = 0;
function say(html: string, warn = false): void {
  $('.stage > .sr').textContent = html.replace(/<[^>]+>/g, '').trim();
  document.querySelector('.say')?.remove();
  $('.stage').insertAdjacentHTML('beforeend', `<div class="hud" style="z-index:20"><div class="say cap ${warn ? 'warn' : ''}">${html}</div></div>`);
  sayLeft = 1.8;
}
/** Something was accepted: the screen shows it, and a short line says it. */
function done(text: string): void { render(); say(`${g('check')} ${esc(text)}`); }
const spot = (x: number, y: number) => { const [w, h] = [fx.clientWidth, fx.clientHeight], k = Math.max(w / 1920, h / 1200); return { x: w / 2 + (x - 0.5) * 1920 * k, y: h / 2 + (y - 0.5) * 1200 * k }; };
function put(html: string, x: number, y: number, ms: number, cls = ''): void {
  const p = spot(x, y), e = document.createElement('div');
  e.className = `at ${cls}`; e.style.cssText = `left:${p.x}px;top:${p.y}px`; e.innerHTML = html; fx.append(e);
  if (ms) setTimeout(() => e.remove(), ms);
}
const HERO = [0.505, 0.5] as const, CRAB = [0.58, 0.6] as const, WOLF = [0.605, 0.4] as const;

function drawHud(): void {
  const f = S.fam;
  const icons: [MenuIcon, string, string, string][] = [['quests', 'quests', 'J', 'Quests'], ['skills', 'skills', 'T', 'Skills'], ['magic', 'magic', 'R', 'Magic'], ['bag', 'bag', 'I', 'Bag']];
  const [next, far] = ACTIVE[S.track] ?? ['', ''];
  hud.innerHTML = `<div class="tl"><div class="lvl"><svg class="st" viewBox="0 0 60 60" aria-label="Level ${lv.level}"><path d="M30 3l8 15 17 3-12 12 3 18-16-8-16 8 3-18L5 21l17-3z" fill="#ffbf36" stroke="#160f0a" stroke-width="4" stroke-linejoin="round"/><text x="30" y="38" text-anchor="middle" font-family="Bree Serif,Georgia" font-size="19" fill="#fff4d6" stroke="#160f0a" stroke-width="4" paint-order="stroke">${lv.level}</text></svg><div class="cap xp" style="--v:55%"></div></div>
      ${S.track ? `<button class="cap track" data-do="go:quests">${pics(quest(S.track).icon)}<span style="text-align:left">${quest(S.track).name}<small>${next}</small></span><span class="m">${g('arrow')} ${far}</span></button>` : ''}</div>
    <div class="tr"><div class="cap gold">${GOLD} ${inv.gold}</div><div class="map" aria-label="Map"><svg viewBox="0 0 100 100"><path d="M46 100C44 80 60 66 56 50S66 24 58 0" stroke="#b5926a" stroke-width="11" fill="none"/><g fill="#3f7f34"><circle cx="20" cy="30" r="13"/><circle cx="28" cy="66" r="15"/><circle cx="82" cy="58" r="16"/><circle cx="84" cy="24" r="9"/></g><path d="M30 20l7 9-7 9-7-9z" fill="#58b4ff" stroke="#fff"/><path d="M54 58l7 16-7-4-7 4z" fill="#ffbf36" stroke="#160f0a" stroke-width="2"/></svg></div></div>
    <div class="bl"><div class="gem" aria-label="Health">${gem('M55 98C20 74 6 56 6 34 6 8 40 0 55 26 70 0 104 8 104 34 104 56 90 74 55 98z', '#e23b41', '#5a1418', 'h')}<b data-hp></b></div><div class="cap stam" aria-label="Stamina"></div><div class="fam" title="${f.on ? FAMILIARS[f.kind].name : 'Nobody has joined yet'}" style="${f.on ? `background-image:url(/${FAMILIARS[f.kind].art})` : ''}"><span class="ln"></span></div></div>
    <div class="bc cap"><div class="ab" title="Your bow"><img src="${picture(inv.gear.weapon!)}" alt=""><span class="key">Click</span></div>${kit.map((id, i) => { const s = SKILLS[id]; return `<button class="ab ${s.kind}" data-do="slot:${i}" title="${s.name}" aria-label="${s.name}">${lv.rank(id) ? pics(s.icon) : g('lock')}<span class="cost">${'<i></i>'.repeat(s.cost)}</span><span class="wipe" hidden></span><span class="key">${s.kind === 'passive' ? 'always' : keyLabel(run.keys[i])}</span></button>`; }).join('')}<span class="sep"></span>${LETTERS.map((l, i) => `<button class="ab sc ${magic.ready.some((k) => SPELLBOOK[k].letters[0] === l) ? '' : 'dimmed'}" data-do="letter:${l}" data-l="${l}" style="--c:${hex(LETTER_COLOR[l])}" title="${SCHOOLS[SCHOOL_AT[i]].name}" aria-label="${SCHOOLS[SCHOOL_AT[i]].name}">${pics(SCHOOLS[SCHOOL_AT[i]].icon)}<span class="key">${l}</span></button>`).join('')}</div>
    <div class="spell"></div>
    <div class="br">${icons.map(([ic, to, k, n]) => `<button class="round sh" data-do="go:${to}" aria-label="${n}" title="${n}">${menuIcon(ic)}<span class="key">${k}</span>${to === 'skills' && lv.points ? `<span class="n">${lv.points}</span>` : ''}</button>`).join('')}<div class="gem" aria-label="Mana">${gem('M55 3L98 34 84 82 55 101 26 82 12 34z', '#2f8df0', '#0d2f63', 'm')}<b data-mana></b></div></div>`;
  drawSpell(); live();
}
const gem = (d: string, full: string, empty: string, id: string) => `<svg viewBox="0 0 110 104"><clipPath id="c${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${empty}" stroke="#160f0a" stroke-width="9" stroke-linejoin="round"/><g clip-path="url(#c${id})"><rect class="lv" data-lv="${id}" x="0" width="110" y="0" height="104" fill="${full}"/><path d="M0 0H110L60 40 40 104H0z" fill="#fff" opacity=".17"/></g><path d="${d}" fill="none" stroke="#ffbf36" stroke-width="4" stroke-linejoin="round"/></svg>`;

/** Only the numbers that move: nothing is rebuilt. */
function live(): void {
  const t = (s: string, v: string) => { const e = hud.querySelector(s); if (e && e.textContent !== v) e.textContent = v; };
  t('[data-hp]', `${Math.ceil(run.hp)}`); t('[data-mana]', `${Math.floor(run.mana)}`);
  hud.querySelector('[data-lv=h]')?.setAttribute('y', `${104 - run.hp / run.max * 98}`); hud.querySelector('[data-lv=m]')?.setAttribute('y', `${104 - run.mana * 1.01}`);
  const st = hud.querySelector('.stam'); if (st) { const h = [0, 1, 2, 3].map((i) => `<i class="${i < Math.floor(run.stam) ? 'f' : ''}"></i>`).join(''); if (st.innerHTML !== h) st.innerHTML = h; }
  const f = hud.querySelector('.fam'); if (f) { f.classList.toggle('none', !S.fam.on); f.classList.toggle('lost', S.fam.lost); const h = g(S.fam.on && !S.fam.lost ? 'link' : 'off'); const ln = f.querySelector('.ln')!; if (ln.getAttribute('data-k') !== `${S.fam.on}${S.fam.lost}`) { ln.innerHTML = h; ln.setAttribute('data-k', `${S.fam.on}${S.fam.lost}`); } }
  kit.forEach((id, i) => {
    const b = hud.querySelector<HTMLElement>(`[data-do="slot:${i}"]`), w = b?.querySelector<HTMLElement>('.wipe');
    if (!b || !w) return;
    const left = run.cd[id] ?? 0, all = SKILLS[id].cooldown[lv.rank(id) - 1] ?? 1;
    w.hidden = left <= 0; w.textContent = `${Math.ceil(left)}`; w.style.setProperty('--p', `${100 - (left / all) * 100}%`);
    b.classList.toggle('poor', run.stam < SKILLS[id].cost);
  });
}
function useSkill(i: number): void {
  if (!playing()) return;
  const id = kit[i], s = SKILLS[id], r = lv.rank(id);
  const b = hud.querySelector(`[data-do="slot:${i}"]`); b?.classList.remove('hit'); void (b as HTMLElement)?.offsetWidth; b?.classList.add('hit');
  if (s.kind === 'passive') return say(`${pics(s.icon)} ${s.name} is always on`);
  if (!r) return say(`${s.name}: not learned yet`);
  if ((run.cd[id] ?? 0) > 0) return;
  if (run.stam < s.cost) return say(`${pics(ico('items/stamina'))} Not enough stamina`);
  run.stam -= s.cost; run.cd[id] = s.cooldown[r - 1];
  if (id === 'roll') S.warn = 0; // (rolled out of its way)
  if (id === 'doubleshot') run.volley = 3;
  say(`${pics(s.icon)} ${s.name}!`); put(pics(s.icon), ...HERO, 800, 'burst');
}
function type(l: Letter): void {
  if (!playing()) return;
  const t = S.wrong ? l : S.typed + l;
  S.typed = t; S.wrong = !SPELL_KEYS.some((k) => magic.known[k] && SPELLBOOK[k].letters.startsWith(t)); S.typedAt = performance.now(); drawSpell();
}
const typedSpell = () => SPELL_KEYS.find((k) => magic.known[k] && SPELLBOOK[k].letters === S.typed);
function drawSpell(): void {
  const box = hud.querySelector('.spell'); if (!box) return;
  hud.querySelectorAll<HTMLElement>('[data-l]').forEach((b) => b.classList.toggle('typed', !!S.typed && b.dataset.l === S.typed[0]));
  if (!S.typed) return void (box.innerHTML = '');
  if (S.wrong) return void (box.innerHTML = `<div class="cb wrong">${g('off')}<div><b>No spell with ${S.typed}</b><small>Type it again, or Esc</small></div></div>`);
  const now = typedSpell();
  const can = now && magic.ready.includes(now) && run.mana >= manaCost(now, magic.known[now]!);
  box.innerHTML = `<div class="combo">${ofSchool(SPELLBOOK[SPELL_KEYS.find((k) => SPELLBOOK[k].letters[0] === S.typed[0])!].school).filter((k) => magic.known[k] && SPELLBOOK[k].letters.startsWith(S.typed)).map((k) => { const c = manaCost(k, magic.known[k]!), ok = magic.ready.includes(k); return `<div class="cb ${k === now ? 'on' : ''} ${ok ? '' : 'un'}">${pics(SPELLBOOK[k].icon)}<div><b>${SPELLBOOK[k].name}</b><small>${ok ? (run.mana < c ? `needs ${c} mana` : `${c} mana`) : 'not ready'}</small></div>${keys(k, S.typed.length)}</div>`; }).join('')}</div>${now ? `<span class="casthint">${can ? 'Right click or <kbd>Left Shift</kbd> casts it' : magic.ready.includes(now) ? 'Not enough mana' : 'Make it ready at the god of magic’s statue'}</span>` : ''}`;
}
function cast(): void {
  const k = typedSpell();
  if (!playing() || !S.typed) return;
  if (!k || S.wrong) { S.wrong = true; return drawSpell(); }
  const c = manaCost(k, magic.known[k]!);
  if (!magic.ready.includes(k) || run.mana < c) return drawSpell();
  run.mana -= c; S.typed = ''; drawSpell(); say(`${pics(SPELLBOOK[k].icon)} ${SPELLBOOK[k].name}!`); put(pics(SPELLBOOK[k].icon), (k === 'haste' ? HERO : WOLF)[0], (k === 'haste' ? HERO : WOLF)[1], 800, 'burst');
}
function shoot(): void {
  const r = fx.getBoundingClientRect(), from = spot(HERO[0] + 0.012, HERO[1] - 0.02), [x, y] = [S.aim.x - r.left, S.aim.y - r.top];
  const a = Math.atan2(y - from.y, x - from.x), n = run.volley > 0 ? 2 : 1;
  run.volley = Math.max(0, run.volley - 1);
  for (let i = 0; i < n; i++) {
    const e = document.createElement('div'); e.className = 'arrow'; fx.append(e);
    const off = (i - (n - 1) / 2) * 16;
    const p = (d: number) => `translate(${from.x + Math.cos(a) * d - 46 - Math.sin(a) * off}px,${from.y + Math.sin(a) * d + Math.cos(a) * off}px) rotate(${a}rad)`;
    e.animate([{ transform: p(40) }, { transform: p(Math.max(90, Math.hypot(x - from.x, y - from.y))) }], 190).onfinish = () => e.remove();
  }
}
/** The familiar asks; the hero's game decides, once for each ask. */
function familiarCast(id: SpellId | 'ult'): void {
  if (!playing() || S.fam.lost) return;
  if (id === 'ult') { if (S.ult < 1) return; S.ult = 0; S.warn = 0; say(`${pics(ULTIMATES[S.fam.kind].icon)} ${ULTIMATES[S.fam.kind].name}!`); put(pics(ULTIMATES[S.fam.kind].icon), ...CRAB, 900, 'burst'); return tell(); }
  if ((S.cd[id] ?? 0) > 0) return;
  S.cd[id] = SPELLS[id].cooldown; S.ult = Math.min(1, S.ult + 0.12);
  if (['shell', 'bubble', 'ward'].includes(id)) { if (!S.shield) put('<div class="bub"></div>', HERO[0] + 0.003, HERO[1], 0, 'shield'); S.shield = true; } else S.warn = 0;
  say(`${pics(SPELLS[id].icon)} ${SPELLS[id].name}!`); put(pics(SPELLS[id].icon), ...CRAB, 800, 'burst'); tell();
}
const tell = () => send({ t: 'hero', phase: playing() ? 'play' : ['lobby', 'menu', 'setup', 'players', 'howto'].includes(S.at) ? 'lobby' : ['won', 'lost', 'highlight'].includes(S.at) ? 'over' : 'pause', hp: run.hp, max: run.max, known: S.fam.on, cd: S.cd, ult: S.ult, warn: S.warn > 0, shield: S.shield });
line.onmessage = (e: MessageEvent<Asked>) => {
  const m = e.data, f = S.fam;
  if (m.t === 'here') {
    const [was, lost] = [f.on, f.lost];
    Object.assign(f, { on: true, lost: false, sim: false, kind: m.kind, seen: performance.now() });
    if (!was || lost) { if (S.at === 'lobby') render(); say(`${g('check')} ${FAMILIARS[m.kind].name} ${lost ? 'is back' : 'joined you'}`); if (playing()) drawHud(); tell(); }
  } else if (m.t === 'cast') { if (m.n !== S.lastCast) { S.lastCast = m.n; familiarCast(m.id); } } else if (m.t === 'ping') { if (playing()) { put(pics(PINGS[m.k as keyof typeof PINGS].icon), CRAB[0], CRAB[1] - 0.12, 1800, 'pingat'); say(`${pics(PINGS[m.k as keyof typeof PINGS].icon)} ${PINGS[m.k as keyof typeof PINGS].label}`); } } else if (m.t === 'bye') f.seen = -9999;
};

let [was, bite, nextArrow, told] = [performance.now(), 3, 0, 0];
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - was) / 1000); was = now;
  model.frame(dt);
  if (sayLeft > 0 && (sayLeft -= dt) <= 0) document.querySelector('.say')?.parentElement?.remove();
  const f = S.fam;
  if (f.on && !f.sim && !f.lost && now - f.seen > 4000) { f.lost = true; if (S.at === 'lobby') render(); else say(`${g('off')} ${FAMILIARS[f.kind].name} disconnected. Code to come back: ${CODE}`, true); tell(); }
  if ((told += dt) > 0.5) { told = 0; tell(); }
  if (!playing()) return;
  run.mana = Math.min(100, run.mana + 2 * dt); run.stam = Math.min(4, run.stam + dt / 4); run.hp = Math.min(run.max, run.hp + 0.6 * dt);
  for (const k in run.cd) run.cd[k as SkillId] = Math.max(0, run.cd[k as SkillId]! - dt);
  for (const k in S.cd) S.cd[k as SpellId] = Math.max(0, S.cd[k as SpellId]! - dt);
  if (S.typed && now - S.typedAt > (S.wrong ? 1200 : 5000)) { S.typed = ''; S.wrong = false; drawSpell(); }
  // A wolf gathers itself, then bites: time to dash, or for the familiar to help.
  if (S.warn > 0) { if ((S.warn -= dt) <= 0) { if (S.shield) { S.shield = false; S.saves++; fx.querySelector('.shield')?.remove(); say(`${pics(ico('powerups/shield'))} ${FAMILIARS[f.kind].name} saved you!`); } else { run.hp -= 9; scene.animate([{ filter: 'brightness(1.3) sepia(1) hue-rotate(-50deg) saturate(3)' }, { filter: 'none' }], 260); if (run.hp <= 0) { run.hp = 0; return go('lost', 'root'); } } tell(); } } else if ((bite -= dt) <= 0) { bite = 5; S.warn = 1.9; put('!', WOLF[0], WOLF[1] - 0.09, 1700, 'bang'); tell(); }
  if (S.firing && now > nextArrow) { nextArrow = now + 360; shoot(); }
  live();
}

// ── Input: the view on top has it, and nothing else ─────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const strip = (e.target as Element).closest<HTMLElement>('.proto button');
  if (strip) {
    const d = strip.dataset;
    if (d.go) jump(d.go);
    if ('tablet' in d) open('?view=tablet', '_blank');
    if ('both' in d) location.assign('?view=both');
    if ('sim' in d) { const f = S.fam; if (!f.on) Object.assign(f, { on: true, sim: true, lost: false }); else f.lost = !f.lost; f.sim = true; strip.textContent = f.lost ? 'Friend returns' : 'Friend drops out'; if (playing()) drawHud(); else render(); say(f.lost ? `${g('off')} ${FAMILIARS[f.kind].name} disconnected. Code to come back: ${CODE}` : `${g('check')} ${FAMILIARS[f.kind].name} is with you`, f.lost); }
    return strip.blur();
  }
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]');
  // (The click that opened a view, or the last one of a fight, must not press what's now under it.)
  if (!b || b.disabled || performance.now() - opened < 250) return;
  const [what, ...v] = b.dataset.do!.split(':');
  DO[what]?.(v.join(':'));
});
document.addEventListener('dblclick', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-do^="bag:"],[data-do^="shop:"],[data-do^="gear:"]'); if (b && !S.ask) top.querySelector<HTMLElement>('.inspect .btn.primary:enabled')?.click(); });
document.addEventListener('submit', (e) => { e.preventDefault(); S.code = top.querySelector<HTMLInputElement>('#jc')!.value; S.err = S.code.replace(/\s/g, '').toUpperCase() === CODE ? 'That is your own code.' : S.code.trim() ? 'No game has that code. Check the letters.' : 'Type a code first.'; render(); });
const stage = $('.stage');
stage.addEventListener('contextmenu', (e) => { if (!playing()) return; e.preventDefault(); cast(); });
stage.addEventListener('pointerdown', (e) => { if (e.button === 0 && playing() && !(e.target as Element).closest('button') && performance.now() - opened > 250) { S.firing = true; Object.assign(S.aim, { x: e.clientX, y: e.clientY }); } });
addEventListener('pointermove', (e) => Object.assign(S.aim, { x: e.clientX, y: e.clientY }));
addEventListener('pointerup', () => (S.firing = false));
addEventListener('blur', () => (S.firing = false));
addEventListener('resize', () => { if (S.at === 'magic' || S.at === 'altar') render(); });

const PANELS: Record<string, string> = { KeyI: 'bag', KeyT: 'skills', KeyR: 'magic', KeyJ: 'quests' };
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = e.target instanceof HTMLInputElement;
  if (e.code === 'Escape') { e.preventDefault(); if (e.repeat) return; if (playing() && S.typed) { S.typed = ''; S.wrong = false; return drawSpell(); } return back(); }
  if (typing) { if (e.code === 'Enter' && S.rename >= 0) DO.named(''); return; }
  if (S.bind >= 0) {
    e.preventDefault(); if (e.repeat) return;
    const had = run.keys.indexOf(e.code), i = S.bind;
    if (bindKey(run.keys, i, e.code)) { S.note = had >= 0 && had !== i ? `${keyLabel(e.code)} was ${SKILLS[kit[had]].name}: they swapped keys.` : `${SKILLS[kit[i]].name} is now on ${keyLabel(e.code)}.`; S.bind = -1; } else S.note = `<span class="bad">${keyLabel(e.code)} is taken by the game. Try another key.</span>`;
    return render();
  }
  if (playing()) {
    if (e.repeat) return;
    if (PANELS[e.code]) return go(PANELS[e.code]);
    if (e.code === 'Space') { e.preventDefault(); return useSkill(0); }
    if (run.keys.includes(e.code)) return useSkill(run.keys.indexOf(e.code));
    if (e.code === 'ShiftLeft') return cast();
    const l = e.code.slice(3) as Letter; if (e.code.startsWith('Key') && LETTERS.includes(l)) return type(l);
    return;
  }
  if (!e.repeat && PANELS[e.code] === S.at && !S.ask) return back(); // its own key closes it again
  const all = [...top.querySelectorAll<HTMLElement>('button:enabled,input')].filter((b) => b.offsetParent);
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (e.code === 'Tab' && all.length) { e.preventDefault(); return all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (!dir) return;
  e.preventDefault();
  if (at < 0) return all[0]?.focus();
  const mid = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = mid(all[at]);
  let best: [number, HTMLElement] | null = null;
  for (const b of all) { const [bx, by] = mid(b), on = (bx - x) * dir[0] + (by - y) * dir[1], off = Math.abs((bx - x) * dir[1]) + Math.abs((by - y) * dir[0]); if (on > 4 && (!best || on + off * 2.5 < best[0])) best = [on + off * 2.5, b]; }
  best?.[1].focus();
});

go(SCREENS[q.get('go') ?? ''] ? q.get('go')! : 'menu', 'root');
if (S.at !== 'menu' && !SCREENS[S.at].hud) S.back = ['bag', 'trade', 'skills', 'magic', 'altar', 'quests'].includes(S.at) ? ['fight'] : ['menu'];
if (S.at === 'pause') S.back = ['fight'];
requestAnimationFrame(frame);
Object.assign(window, { __ui: { S, run, inv, magic, lv, stock } });
