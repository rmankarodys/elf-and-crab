/**
 * Recorded music. Every level can have four songs, dropped into `src/music/` as `<level>-<zone>.mp3`
 * (`1-normal.mp3`, `1-fight.mp3`, `1-boss.mp3`, `1-quest.mp3`): the build picks up whatever is there.
 * Where one is missing, the level's normal song plays on; a level without that, and a boss without a
 * song, keep the music composed in code (music.ts). `menu.mp3` plays on the title screen.
 */

/** In place of a room: the title screen, and nothing at all. */
export const TITLE = -1;
export const SILENCE = -2;

export type MusicZone = 'normal' | 'fight' | 'boss' | 'quest';
export const MUSIC_ZONES: MusicZone[] = ['normal', 'fight', 'boss', 'quest']; // index = wire code

const FILES = import.meta.glob<string>('../music/*.mp3', { query: '?url', import: 'default', eager: true });

/** Songs by `<level>-<zone>`. */
export const SONGS: Record<string, string> = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.mp3$/g, ''), url]));

/** The song for `zone` in room `room` (0-based); null: the composed music. */
export function songFor(room: number, zone: MusicZone, songs: Record<string, string> = SONGS): string | null {
  if (room === TITLE) return songs.menu ?? null;
  if (room < 0) return null;
  const own = songs[`${room + 1}-${zone}`];
  if (own || zone === 'boss') return own ?? null;
  return songs[`${room + 1}-normal`] ?? null;
}

/** All of a room's songs. */
export function songsOf(room: number, songs: Record<string, string> = SONGS): string[] {
  if (room === TITLE) return songs.menu ? [songs.menu] : [];
  return MUSIC_ZONES.map((z) => songs[`${room + 1}-${z}`]).filter((u): u is string => !!u);
}

/** Decides what kind of music fits the moment: boss, then fight (which lingers a little), then quest. */
export class ZonePicker {
  private hold = 0;

  /** Seconds the fight music stays on once nobody is after the hero any more. */
  static readonly LINGER = 4;

  step(dt: number, now: { boss: boolean; fighting: boolean; quest: boolean }): MusicZone {
    this.hold = now.fighting ? ZonePicker.LINGER : Math.max(0, this.hold - dt);
    if (now.boss) return 'boss';
    if (this.hold > 0) return 'fight';
    return now.quest ? 'quest' : 'normal';
  }

  reset(): void {
    this.hold = 0;
  }
}

/** Where the sound in a song begins and ends (s), without the silence round it, and how loud it is (RMS). */
export function measure(data: Float32Array, rate: number): { start: number; end: number; rms: number } {
  const size = Math.max(1, Math.round(rate * 0.02));
  const blocks = Math.floor(data.length / size);
  let first = -1;
  let last = -1;
  let sum = 0;
  let count = 0;
  for (let b = 0; b < blocks; b++) {
    let s = 0;
    for (let i = b * size; i < (b + 1) * size; i += 4) s += data[i] * data[i];
    const mean = s / Math.ceil(size / 4);
    if (mean < 1e-5) continue; // under -50 dB
    if (first < 0) first = b;
    last = b;
    sum += mean;
    count++;
  }
  if (first < 0) return { start: 0, end: data.length / rate, rms: 0 };
  return { start: (first * size) / rate, end: ((last + 1) * size) / rate, rms: Math.sqrt(sum / count) };
}

interface Song {
  buffer: AudioBuffer;
  start: number;
  end: number;
  gain: number;
}

interface Voice {
  url: string;
  song: Song;
  gain: GainNode;
  src: AudioBufferSourceNode;
  /** Clock time at which the song's `start` would have played. */
  zero: number;
}

/** All songs play at the same loudness, under the sound effects. */
const LOUDNESS = 0.025;
/** A song's end overlaps its start by this when it comes round (s), and one song fades into another. */
const OVERLAP = 1.5;
const FADE = 1.5;

/** Plays one song at a time: round and round, fading between songs. */
export class SongPlayer {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly songs = new Map<string, Song | 'loading' | 'failed'>();
  private wanted: string | null = null;
  private voice: Voice | null = null;
  /** Where each song was left (s into it), to pick it up there. */
  private readonly left = new Map<string, number>();

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.connect(destination);
  }

  setEnabled(on: boolean): void {
    this.out.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.2);
  }

  failed(url: string): boolean {
    return this.songs.get(url) === 'failed';
  }

  /** Gets a level's songs ready, and lets go of the others (decoded, a song takes some 40 MB). */
  keep(urls: string[]): void {
    for (const url of [...this.songs.keys()]) {
      if (urls.includes(url)) continue;
      this.songs.delete(url);
      this.left.delete(url);
    }
    for (const url of urls) if (!this.songs.has(url)) void this.load(url);
  }

  /** `resume`: go on where it was left, rather than from the top. */
  play(url: string | null, resume: boolean): void {
    this.wanted = url;
    if (this.voice?.url === url) return;
    const song = url === null ? null : this.songs.get(url);
    if (song === 'loading' || song === undefined) return; // what's on stays on until it's there
    this.stop();
    if (url === null || song === null || song === 'failed') return;
    const at = resume ? this.left.get(url) ?? 0 : 0;
    this.voice = this.start(url, song, this.ctx.currentTime + 0.05, at < song.end - song.start - OVERLAP * 2 ? at : 0, FADE);
  }

  /** Call every frame: starts the next round in time. */
  update(): void {
    const v = this.voice;
    if (!v) return;
    const next = v.zero + (v.song.end - v.song.start) - OVERLAP;
    if (this.ctx.currentTime < next - 0.4) return;
    const when = Math.max(next, this.ctx.currentTime + 0.05); // (late after a pause: at once)
    this.voice = this.start(v.url, v.song, when, 0, 0.03);
  }

  private async load(url: string): Promise<void> {
    this.songs.set(url, 'loading');
    let done: Song | 'failed' = 'failed';
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const m = measure(buffer.getChannelData(0), buffer.sampleRate);
      done = { buffer, start: m.start, end: m.end, gain: m.rms > 0 ? Math.min(1, LOUDNESS / m.rms) : 0 };
    } catch (e) {
      console.warn('Song not loaded', url, e);
    }
    if (this.songs.get(url) !== 'loading') return; // another level by now
    this.songs.set(url, done);
    if (this.wanted === url) this.play(url, false);
  }

  private start(url: string, song: Song, when: number, at: number, fade: number): Voice {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(song.gain, when + fade);
    gain.connect(this.out);
    const src = this.ctx.createBufferSource();
    src.buffer = song.buffer;
    src.connect(gain);
    src.onended = () => gain.disconnect();
    src.start(when, song.start + at, song.end - song.start - at);
    return { url, song, gain, src, zero: when - at };
  }

  private stop(): void {
    const v = this.voice;
    this.voice = null;
    if (!v) return;
    const t = this.ctx.currentTime;
    this.left.set(v.url, Math.max(0, t - v.zero));
    const level = v.gain.gain.value; // (it may still be fading in)
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(level, t);
    v.gain.gain.setTargetAtTime(0, t, FADE / 4);
    v.src.stop(t + FADE * 1.5);
  }
}
