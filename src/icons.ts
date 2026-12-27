import { ICON_NAMES } from './iconNames';

/**
 * The painted icons. Each is one character from Unicode's private area, so it can stand in any text
 * (a toast, a banner, a quest's line) like an emoji. Whatever shows such text draws it: ui/icon.ts.
 */
export type IconName = (typeof ICON_NAMES)[number];
const FIRST = 0xe000;
export const ICON_CHARS = /[\uE000-\uE3FF]/g;

export function ico(name: IconName): string {
  return String.fromCharCode(FIRST + ICON_NAMES.indexOf(name));
}
/** Which icon a character is (−1: none). */
export function iconIndex(ch: string): number {
  const i = ch.charCodeAt(0) - FIRST;
  return i >= 0 && i < ICON_NAMES.length ? i : -1;
}
