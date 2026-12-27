/** The drawn pictures for skills, magic, the bag and quests: the round buttons beside the gem, and the panels' headings. (Flat colours, no gradients: the same picture is on the page more than once.) */

const OUT = 'stroke="#1a1018" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';

/** A gold star, cut like a gem, over two crossed swords. */
const SKILLS = (() => {
  const cx = 32;
  const cy = 32;
  const at = (i: number, r: number) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  };
  const rim = Array.from({ length: 10 }, (_, i) => at(i, i % 2 ? 8.6 : 19)).join(' ');
  const shades = ['#ffe98f', '#e79a1e', '#ffd34f', '#c9760f', '#f0ac2c', '#c9760f', '#ffd34f', '#d9871a', '#fff0ad', '#f3b535'];
  const facets = shades.map((c, i) => `<polygon points="${cx},${cy} ${at(i, i % 2 ? 8.6 : 19)} ${at(i + 1, i % 2 ? 19 : 8.6)}" fill="${c}"/>`).join('');
  const sword = `<g ${OUT}><path d="M29.6,40 L29.6,5 L32,0 L34.4,5 L34.4,40 Z" fill="#dfe7f2"/><path d="M32,2 L34.4,5 L34.4,40 L32,40 Z" fill="#93a3bb" stroke="none"/><rect x="25" y="46" width="14" height="4.4" rx="2" fill="#b8792a"/><rect x="29.8" y="50" width="4.4" height="8" rx="2" fill="#6b3a1e"/><circle cx="32" cy="60" r="2.6" fill="#e2b04a"/></g>`;
  return `<g transform="rotate(45 32 32)">${sword}</g><g transform="rotate(-45 32 32)">${sword}</g><polygon points="${rim}" fill="#e79a1e" stroke="#1a1018" stroke-width="4.6" stroke-linejoin="round"/>${facets}`;
})();

/** An open spell book, a glowing crystal over its pages. */
const MAGIC = `<path d="M32,55 C25,49 14,48 5,50 L5,27 C14,24 25,26 32,32 C39,26 50,24 59,27 L59,50 C50,48 39,49 32,55 Z" fill="#5b2a9a" ${OUT}/>
  <path d="M32,50 C26,45 17,44 9,45.5 L9,25 C17,22.5 26,25 32,31 Z" fill="#fff3d6" ${OUT}/><path d="M32,50 C38,45 47,44 55,45.5 L55,25 C47,22.5 38,25 32,31 Z" fill="#ecd3a4" ${OUT}/>
  <path d="M14,31 C18,30 22,31 26,33 M14,36.5 C18,35.5 22,36.5 26,38.5 M50,31 C46,30 42,31 38,33 M50,36.5 C46,35.5 42,36.5 38,38.5" fill="none" stroke="#a5743c" stroke-width="2" stroke-linecap="round"/>
  <circle cx="32" cy="17" r="15" fill="#b06bff" opacity="0.3"/>
  <polygon points="32,2 41,14 32,30 23,14" fill="#b06bff" ${OUT}/><polygon points="32,2 32,14 23,14" fill="#f0d9ff"/><polygon points="32,2 41,14 32,14" fill="#cf9bff"/><polygon points="23,14 32,14 32,30" fill="#a457f5"/><polygon points="32,14 41,14 32,30" fill="#7427c9"/>
  <path d="M12,8 l1.5,3.5 l3.5,1.5 l-3.5,1.5 l-1.5,3.5 l-1.5,-3.5 l-3.5,-1.5 l3.5,-1.5 Z M52,6 l1.2,2.8 l2.8,1.2 l-2.8,1.2 l-1.2,2.8 l-1.2,-2.8 l-2.8,-1.2 l2.8,-1.2 Z" fill="#ffe28a"/>`;

/** A leather pack with a brass buckle and a rolled blanket. */
const BAG = `<path d="M23,15 C23,4 41,4 41,15" fill="none" stroke="#1a1018" stroke-width="7.5" stroke-linecap="round"/><path d="M23,15 C23,4 41,4 41,15" fill="none" stroke="#8a4d22" stroke-width="3.4" stroke-linecap="round"/>
  <rect x="5" y="36" width="12" height="18" rx="5" fill="#8a4d22" ${OUT}/><rect x="47" y="36" width="12" height="18" rx="5" fill="#6d3a18" ${OUT}/>
  <path d="M13,24 C13,16 19,13 32,13 C45,13 51,16 51,24 L53,52 C53,57 50,59 46,59 L18,59 C14,59 11,57 11,52 Z" fill="#b0692f" ${OUT}/><path d="M40,14 C47,15 50,18 50,24 L51.8,52 C51.8,56 49,57.8 46,57.8 L40,57.8 Z" fill="#8f5122"/>
  <path d="M12,24 C12,15 19,12 32,12 C45,12 52,15 52,24 L52,34 C46,40 39,42 32,42 C25,42 18,40 12,34 Z" fill="#d68b45" ${OUT}/><path d="M17,22 C19,17 24,16 31,16" fill="none" stroke="#f6c184" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M16,34 C21,37.5 26,38.6 32,38.6 C38,38.6 43,37.5 48,34" fill="none" stroke="#8a4d22" stroke-width="1.6" stroke-dasharray="3 2.6"/>
  <rect x="28" y="30" width="8" height="20" rx="2" fill="#6d3a18" ${OUT}/><rect x="25.5" y="37" width="13" height="10" rx="2.5" fill="#ffd34f" ${OUT}/><rect x="29.5" y="40" width="5" height="4" rx="1" fill="#6d3a18"/>`;

/** A rolled-out scroll with a red cross and the way to it. */
const QUESTS = `<path d="M13,10 L51,10 L51,54 L13,54 Z" fill="#f4dfae" ${OUT}/><path d="M42,10 L51,10 L51,54 L42,54 Z" fill="#dcbd7c"/>
  <rect x="7" y="5" width="50" height="10" rx="5" fill="#d9b06a" ${OUT}/><rect x="7" y="49" width="50" height="10" rx="5" fill="#c4944c" ${OUT}/>
  <path d="M20,43 C20,34 30,38 30,30 C30,25 36,25 38,24" fill="none" stroke="#7a4a22" stroke-width="3" stroke-dasharray="4.5 4" stroke-linecap="round"/>
  <path d="M37,19 L46,28 M46,19 L37,28" stroke="#1a1018" stroke-width="7" stroke-linecap="round"/><path d="M37,19 L46,28 M46,19 L37,28" stroke="#e2352f" stroke-width="3.8" stroke-linecap="round"/>`;

export const MENU_ICONS = { skills: SKILLS, magic: MAGIC, bag: BAG, quests: QUESTS };
export type MenuIcon = keyof typeof MENU_ICONS;

export function menuIcon(name: MenuIcon): string {
  return `<svg class="menu-icon" viewBox="-2 -2 68 68" aria-hidden="true">${MENU_ICONS[name]}</svg>`;
}
