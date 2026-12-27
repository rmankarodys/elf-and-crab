/** The player's settings, kept on this device (they suit the room and its speakers, not a profile). */
export type Channel = 'music' | 'sound';
export const CHANNELS: Channel[] = ['music', 'sound'];
export interface ChannelSetting {
  on: boolean;
  /** 0 … 100. */
  volume: number;
}
export type Settings = Record<Channel, ChannelSetting>;

const KEY = 'elf-crab.settings';

/** What was kept, with anything missing or broken as it is at first: on, and at full volume. */
export function readSettings(kept: string | null): Settings {
  let raw: unknown = null;
  try {
    raw = JSON.parse(kept ?? 'null');
  } catch {
    // (junk: as at first)
  }
  const one = (c: Channel): ChannelSetting => {
    const v = (raw as Partial<Record<Channel, Partial<ChannelSetting>>> | null)?.[c];
    const volume = v?.volume;
    return { on: v?.on !== false, volume: typeof volume === 'number' && Number.isFinite(volume) ? Math.min(100, Math.max(0, Math.round(volume))) : 100 };
  };
  return { music: one('music'), sound: one('sound') };
}

function load(): Settings {
  try {
    return readSettings(localStorage.getItem(KEY));
  } catch {
    return readSettings(null); // (no storage here)
  }
}

let now = load();
/** What was on before everything was silenced at once. */
let before: Channel[] = [];
const listeners = new Set<() => void>();

export const settings = (): Readonly<Settings> => now;

export function setChannel(c: Channel, change: Partial<ChannelSetting>): void {
  now = { ...now, [c]: { ...now[c], ...change } };
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    // (no storage here: until the page is closed)
  }
  for (const f of listeners) f();
}

/** Calls `f` now, and after every change. */
export function onSettings(f: () => void): void {
  listeners.add(f);
  f();
}

/** How loud a channel plays, 0 … 1 (squared: the ear hears the slider's steps as even). */
export function loudness(c: Channel): number {
  const { on, volume } = now[c];
  return on ? (volume / 100) ** 2 : 0;
}

/** Nothing can be heard. */
export const silent = (): boolean => CHANNELS.every((c) => loudness(c) === 0);

/** The one key for quiet: everything off, and then what was on before on again. */
export function toggleSilence(): void {
  const on = CHANNELS.filter((c) => now[c].on);
  if (on.length && !silent()) {
    before = on;
    for (const c of on) setChannel(c, { on: false });
  } else {
    for (const c of before.length ? before : CHANNELS) setChannel(c, { on: true, volume: now[c].volume || 50 });
  }
}
