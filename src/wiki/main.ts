import { ruleOf } from '../game/uniques';
import '../ui/frame.css';
import './style.css';
import { BEASTS } from '../game/beasts';
import { ELEMENTALS } from '../game/elementals';
import type { BeastKind, ElementalKind } from '../game/enemies';
import { GEAR_KEYS } from '../game/gearModels';
import { GOLD_THREAD, STAT_NAME } from '../game/items';
import { PART_OF } from '../game/loot';
import { MATERIALS, MATERIAL_LIST, type Material } from '../game/materials';
import { MONSTERS } from '../game/monsters';
import { RESISTS } from '../game/resists';
import { PARTS } from '../game/spoils';
import { ROOMS } from '../world/rooms';
import { gear, kindName, type Entry } from './entries';
import { NOTES, WHERE, type WikiMonster } from './monsterNotes';
import { takePictures } from './portraits';

/**
 * The wiki (/wiki.html): the game's gear, materials and monsters, read from the game itself. For ourselves for now:
 * nothing in the game links here, and the build leaves it out (only index.html is built).
 */
const PAGES = { items: 'Items', materials: 'Materials', monsters: 'Monsters' } as const;
type Page = keyof typeof PAGES;

const BASE = import.meta.env.BASE_URL;
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const [nav, main, search] = [document.querySelector('nav')!, document.querySelector('main')!, document.querySelector<HTMLInputElement>('input[type=search]')!];
const all = gear();

const picture = (e: Entry) => `<img src="${BASE}art/items/${e.picture}.webp" alt="" loading="lazy" />`;
const chip = (m: Material) => `<a class="chip" href="#materials/${m}" style="--c:${css(MATERIALS[m].color)}">${MATERIALS[m].name}</a>`;
const LETTERS: Record<number, string> = { 1: 'a one-letter spell', 2: 'up to two letters', 4: 'up to four letters' };
/** What magic it can hold. */
const holds = (e: Entry): string =>
  e.key === 'collar' || e.key === 'charm' ? 'For the familiar: holds no spell'
  : e.letters ? `Holds ${LETTERS[e.letters]}${e.jeweller ? ', engraved by the jeweller' : MATERIALS[e.material].hard ? '' : ', on gold thread'}`
  : `Holds no spell${e.level ? '' : ` below gear level ${GOLD_THREAD}`}`;

const itemCard = (e: Entry) => `<article class="card item" data-find="${esc(`${e.name} ${kindName(e.key)} ${MATERIALS[e.material].name} ${e.from}`.toLowerCase())}">
  ${picture(e)}<div><h3>${esc(e.name)}</h3>${chip(e.material)}<p>${esc(e.from)}</p><p>${holds(e)}</p><p class="dim">${e.stats.map((s) => STAT_NAME[s]).join(' · ')}</p>${ruleOf(e.name) ? `<p>★ ${esc(ruleOf(e.name)!.words)}</p>` : ''}</div></article>`;

function itemsPage(): string {
  return `<p class="lede">Every piece of gear. The stats are the ones it can have; one-of-a-kind things always have theirs.</p>
    <p class="jump">${GEAR_KEYS.map((k) => `<a href="#items/${k}">${kindName(k)}</a>`).join('')}</p>
    ${GEAR_KEYS.map((k) => `<section id="items/${k}"><h2>${kindName(k)}</h2><div class="grid">${all.filter((e) => e.key === k).map(itemCard).join('')}</div></section>`).join('')}`;
}

function materialsPage(): string {
  const card = (m: Material) => {
    const { name, about, circle, color, hard } = MATERIALS[m];
    const made = all.filter((e) => e.material === m);
    return `<article class="card material" id="materials/${m}" style="--c:${css(color)}" data-find="${esc(`${name} ${about} ${made.map((e) => e.name).join(' ')}`.toLowerCase())}">
      <h3>${name}</h3><p>${esc(about)}</p><p><b>${hard ? 'Holds a circle.' : 'Holds no circle.'}</b> ${esc(circle)}</p>
      <div class="made">${made.map((e) => `<a href="#items/${e.key}" title="${esc(e.name)}" aria-label="${esc(e.name)}">${picture(e)}</a>`).join('')}</div></article>`;
  };
  const group = (title: string, text: string, hard: boolean) => `<section><h2>${title}</h2><p class="lede">${text}</p><div class="grid wide">${MATERIAL_LIST.filter((m) => MATERIALS[m].hard === hard).map(card).join('')}</div></section>`;
  return group('Hard', 'A magic circle needs a surface that keeps its shape, and a longer spell needs a bigger circle. A breastplate, a staff or a two-handed weapon holds four letters, a sword or a helmet two, a glove or a ring one.', true)
    + group('Soft', `These bend, and the circle breaks. From gear level ${GOLD_THREAD} on they’re stitched with gold thread, and the gold holds it.`, false);
}

const RESIST_NAMES: Record<string, string> = { physical: 'Weapons', fire: 'Fire', water: 'Water', lightning: 'Lightning', earth: 'Earth', light: 'Light', air: 'Air' };
const defOf = (k: WikiMonster) => (k in BEASTS ? BEASTS[k as BeastKind] : k in ELEMENTALS ? ELEMENTALS[k as ElementalKind] : MONSTERS[k as keyof typeof MONSTERS]);
function monsterCard(k: WikiMonster): string {
  const [d, { fights, why }, part] = [defOf(k), NOTES[k], PART_OF[k]];
  const resists = Object.entries(RESISTS[k]).filter(([s]) => s !== 'dark').map(([s, v]) => `${RESIST_NAMES[s] ?? s} ${Math.round(v * 100)}%`).join(', ');
  return `<article class="card monster" data-find="${esc(`${d.name} ${fights} ${why ?? ''}`.toLowerCase())}"><canvas data-monster="${k}" role="img" aria-label="${esc(d.name)}"></canvas>
    <h3>${esc(d.name)}</h3><p>${esc(fights)}</p>
    <dl><dt>Health</dt><dd>${d.hp}</dd>${resists ? `<dt>Resists</dt><dd>${resists}</dd>` : ''}${why ? `<dt>Why</dt><dd>${esc(why)}</dd>` : ''}${part ? `<dt>Leaves</dt><dd class="part"><img src="${BASE}art/items/part-${part}.webp" alt="" loading="lazy" />${PARTS[part].name}</dd>` : ''}</dl></article>`;
}
function monstersPage(): string {
  return `<p class="lede">Health and resists as they are by nature: further north, and on Hard, monsters get tougher.</p>
    ${WHERE.map((kinds, i) => `<section><h2><small>Level ${i + 1}</small> ${ROOMS[i].name}</h2><div class="grid wide">${kinds.map(monsterCard).join('')}</div></section>`).join('')}`;
}

let shown: Page | null = null;
function show(): void {
  const [name] = location.hash.slice(1).split('/');
  const page: Page = name in PAGES ? (name as Page) : 'items';
  if (page !== shown) {
    shown = page;
    search.value = '';
    nav.innerHTML = (Object.keys(PAGES) as Page[]).map((p) => `<a href="#${p}"${p === page ? ' aria-current="page"' : ''}>${PAGES[p]}</a>`).join('');
    main.innerHTML = page === 'items' ? itemsPage() : page === 'materials' ? materialsPage() : monstersPage();
    takePictures(main);
    scrollTo(0, 0);
  }
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function find(): void {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (const c of main.querySelectorAll<HTMLElement>('.card')) c.hidden = !words.every((w) => c.dataset.find!.includes(w));
  for (const s of main.querySelectorAll('section')) s.hidden = !s.querySelector('.card:not([hidden])');
  main.classList.toggle('none', !main.querySelector('.card:not([hidden])'));
}

addEventListener('hashchange', show);
search.addEventListener('input', find);
show();
