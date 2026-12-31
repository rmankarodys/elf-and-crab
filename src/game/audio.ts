import { Music } from './music';
import { loudness, onSettings } from './settings';

/** How much of the music is left while someone tells a story. */
const UNDER_VOICE = 0.25;

/** Tiny WebAudio synth for all game sound — effects, ambience — and the music (music.ts). */
export class Sfx {
  /** Background music (room themes, boss music). */
  readonly music = new Music();
  private ctx: AudioContext | null = null;
  /** Everything but the music goes through here; the music through `musicOut`. */
  private master: GainNode | null = null;
  private musicOut: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private telling = false;
  private fireGain: GainNode | null = null;
  private firePan: StereoPannerNode | null = null;
  private fireLevel = 0;
  /** How high the flames are now, and for how long still (s). */
  private flare = 1;
  private flareLeft = 0;

  constructor() {
    onSettings(() => this.level());
  }

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.musicOut = this.ctx.createGain();
      this.master.gain.value = loudness('sound');
      this.musicOut.gain.value = this.musicLevel();
      this.master.connect(this.ctx.destination);
      this.musicOut.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.startAmbience();
      this.music.attach(this.ctx, this.musicOut, this.noise);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** As loud as the settings say. */
  private level(): void {
    if (!this.ctx) return;
    this.master?.gain.setTargetAtTime(loudness('sound'), this.ctx.currentTime, 0.05);
    this.musicOut?.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.05);
  }

  private musicLevel(): number {
    return loudness('music') * (this.telling ? UNDER_VOICE : 1);
  }

  /** The music goes quiet while a story is told, and comes back after it. */
  tell(on: boolean): void {
    this.telling = on;
    if (this.ctx) this.musicOut?.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.3);
  }

  /**
   * Fire ambience: `level` 0..1 is how close the listener is to torches/braziers, `pan` -1..1 where
   * they are (left/right). Call every step; it also schedules random crackle pops.
   */
  setAmbience(level: number, pan: number, dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.fireGain || !this.firePan) return;
    this.fireLevel = level;
    // The flames rise and sink, each time for as long and as high as it happens.
    if ((this.flareLeft -= dt) <= 0) {
      this.flareLeft = 0.15 + Math.random() * 0.7;
      this.flare = 0.65 + Math.random() * 0.6;
    }
    // Only near a fire (nothing at all away from one), and crackles, more the closer.
    this.fireGain.gain.setTargetAtTime(level * 0.11 * this.flare, ctx.currentTime, 0.25);
    this.firePan.pan.setTargetAtTime(pan * 0.7, ctx.currentTime, 0.15);
    if (level > 0.05 && Math.random() < dt * level * 2.6) this.crackle();
  }

  /** Bowstring release. */
  twang(): void {
    this.tone('triangle', 220, 90, 0.12, 0.12);
    this.hiss(0.05, 0.05, 3000, 'lowpass');
  }

  hit(heavy = false): void {
    this.tone('square', heavy ? 210 : 320, heavy ? 70 : 120, heavy ? 0.13 : 0.08, heavy ? 0.075 : 0.05);
    if (heavy) this.hiss(0.1, 0.1, 700, 'lowpass');
  }

  splat(big: boolean): void {
    this.hiss(big ? 0.3 : 0.18, big ? 0.22 : 0.15, big ? 500 : 900, 'lowpass');
    this.tone('sine', big ? 160 : 240, 50, big ? 0.25 : 0.15, 0.15);
  }

  /** Wet "ptoo" from a spitter. */
  spit(): void {
    this.tone('sine', 520, 180, 0.14, 0.09);
    this.hiss(0.08, 0.06, 1800, 'bandpass');
  }

  hurt(): void {
    this.tone('sawtooth', 200, 60, 0.3, 0.12);
  }

  /** Boot on stone: a soft thud plus a short gritty scuff. */
  footstep(strength: number): void {
    const v = 0.35 + strength * 0.65;
    const pitch = 0.85 + Math.random() * 0.3;
    this.tone('sine', 110 * pitch, 50, 0.07, 0.09 * v);
    this.hiss(0.05, 0.05 * v, 1400 * pitch, 'lowpass');
  }

  /** Crab legs on stone: tiny high clicks. */
  scuttle(strength: number): void {
    const v = 0.4 + strength * 0.6;
    this.hiss(0.015, 0.035 * v, 3500 + Math.random() * 2500, 'highpass');
  }

  whoosh(): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.master) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.5;
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 0.26);
  }

  /** Bright rising sparkle when grabbing a power-up. */
  powerUp(): void {
    [0, 7, 12, 19].forEach((semi, i) => {
      const f = 660 * Math.pow(2, semi / 12);
      this.tone('triangle', f, f * 1.01, 0.18, 0.08, i * 0.05);
    });
  }

  /** Coins: two bright metallic pings. */
  coin(): void {
    this.tone('square', 1568, 1568, 0.06, 0.03);
    this.tone('square', 2093, 2093, 0.12, 0.03, 0.06);
  }

  /** A spell book read: a rising magical shimmer. */
  book(): void {
    this.hiss(0.4, 0.06, 4000, 'highpass');
    [0, 4, 7, 12, 16].forEach((semi, i) => this.tone('sine', 523 * Math.pow(2, semi / 12), 523 * Math.pow(2, semi / 12), 0.3, 0.06, i * 0.07));
  }

  /** A chest creaking open. */
  chest(): void {
    this.tone('sawtooth', 140, 90, 0.35, 0.05);
    this.hiss(0.25, 0.05, 700, 'bandpass');
  }

  /** The crab's Magic Burst: a shimmering whoosh down into a soft boom. */
  burst(): void {
    this.hiss(0.35, 0.16, 2500, 'bandpass');
    this.tone('sine', 880, 110, 0.45, 0.14);
    [0, 5, 9].forEach((semi, i) => this.tone('triangle', 1320 * Math.pow(2, semi / 12), 1320, 0.25, 0.04, i * 0.04));
  }

  /** A bell, the `n`th of a pleasant scale (quests). */
  chime(n: number): void {
    const f = 392 * Math.pow(2, ([0, 2, 4, 7, 9][((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
    this.tone('sine', f, f, 0.9, 0.13);
    this.tone('triangle', f * 2, f * 2, 0.35, 0.035);
  }

  /** A spell letter: each a step higher. */
  letter(n: number): void {
    this.tone('triangle', 440 * Math.pow(2, (n * 3) / 12), 460 * Math.pow(2, (n * 3) / 12), 0.12, 0.06);
  }

  /** A spell that comes to nothing (or goes out). */
  fizzle(): void {
    this.hiss(0.3, 0.09, 1400, 'bandpass');
    this.tone('triangle', 330, 150, 0.25, 0.05);
  }

  /** A meteor on its way down. */
  meteor(): void {
    this.hiss(1.5, 0.16, 900, 'bandpass');
    this.tone('sawtooth', 620, 90, 1.5, 0.05);
  }

  /** The hero's wave rolls out. */
  tidal(): void {
    this.hiss(0.9, 0.2, 1100, 'lowpass');
    this.tone('sine', 190, 70, 0.7, 0.1);
  }

  /** A sudden blast of wind. */
  gust(): void {
    this.hiss(0.45, 0.24, 700, 'bandpass');
    this.hiss(0.25, 0.1, 2400, 'bandpass');
  }

  /** Steam let out all at once. */
  steam(): void {
    this.hiss(0.75, 0.24, 3200, 'highpass');
    this.hiss(0.4, 0.2, 900, 'bandpass');
    this.tone('sine', 1500, 1250, 0.35, 0.03);
  }

  /** A turret's shot: a small dry pop. */
  pop(): void {
    this.tone('square', 260, 110, 0.06, 0.035);
    this.hiss(0.05, 0.06, 2000, 'bandpass');
  }

  /** Someone thrown against a wall. */
  slam(): void {
    this.hiss(0.18, 0.24, 420, 'lowpass');
    this.tone('sine', 150, 48, 0.2, 0.2);
  }

  /** Rock bursts out of the ground. */
  rocks(): void {
    this.hiss(0.7, 0.32, 320, 'lowpass');
    this.hiss(0.3, 0.12, 1200, 'bandpass');
    this.tone('sine', 70, 38, 0.6, 0.25);
  }

  /** Everything around turns to stone. */
  petrify(): void {
    this.tone('triangle', 520, 60, 0.8, 0.12);
    this.hiss(0.9, 0.2, 500, 'lowpass');
    this.hiss(0.35, 0.1, 1800, 'bandpass');
  }

  /** Stone breaks to pieces. */
  shatter(): void {
    this.hiss(0.28, 0.26, 1500, 'bandpass');
    this.hiss(0.4, 0.2, 500, 'lowpass');
    this.tone('triangle', 260, 70, 0.18, 0.12);
  }

  /** All the mana at once: it's drawn in, then goes off. */
  manaBlast(): void {
    this.tone('sine', 180, 1400, 0.1, 0.1);
    this.tone('sine', 150, 30, 1.1, 0.32, 0.06);
    this.hiss(1, 0.32, 700, 'lowpass');
    this.hiss(0.5, 0.14, 3400, 'bandpass');
    [0, 7, 12].forEach((semi, i) => this.tone('triangle', 880 * Math.pow(2, semi / 12), 220 * Math.pow(2, semi / 12), 0.7, 0.05, 0.05 + i * 0.04));
  }

  /** A bear's roar. */
  bearRoar(): void {
    this.hiss(1, 0.24, 520, 'lowpass');
    this.tone('sawtooth', 150, 62, 1, 0.17);
    this.tone('sawtooth', 112, 48, 1.1, 0.14, 0.05);
    this.tone('square', 74, 36, 1.1, 0.07, 0.08);
  }

  /** Claws through the air. */
  claws(): void {
    this.hiss(0.16, 0.2, 2400, 'bandpass');
    this.hiss(0.24, 0.16, 700, 'lowpass');
  }

  /** The Mage vanishes, and is somewhere else. */
  blink(): void {
    this.tone('sine', 1500, 260, 0.14, 0.09);
    this.tone('sine', 300, 1700, 0.18, 0.08, 0.1);
    this.hiss(0.25, 0.08, 3800, 'bandpass');
  }

  /** A burst of blinding light. */
  flash(): void {
    this.tone('sine', 2600, 1300, 0.5, 0.08);
    this.tone('triangle', 1760, 3520, 0.12, 0.06);
    this.hiss(0.3, 0.12, 5200, 'highpass');
  }

  /** A Healing Circle: soft bells. */
  blessing(): void {
    [0, 4, 7, 12].forEach((semi, i) => this.tone('sine', 660 * Math.pow(2, semi / 12), 660 * Math.pow(2, semi / 12), 0.7, 0.06, i * 0.09));
  }

  /** Back from the dead: a choir swelling over a boom. */
  revive(): void {
    [0, 7, 12, 16, 19].forEach((semi, i) => this.tone('triangle', 330 * Math.pow(2, semi / 12), 332 * Math.pow(2, semi / 12), 1.5, 0.06, i * 0.05));
    this.tone('sine', 110, 40, 0.8, 0.25);
    this.hiss(0.9, 0.18, 3000, 'highpass');
  }

  /** The wind lifts everything, for `seconds`. */
  updraft(seconds: number): void {
    this.hiss(seconds, 0.15, 620, 'bandpass');
    this.tone('sine', 110, 330, seconds, 0.05);
  }

  /** A storm over the field: rain, and thunder rolling. */
  storm(seconds: number): void {
    this.hiss(seconds, 0.09, 2600, 'bandpass');
    this.hiss(1.8, 0.22, 240, 'lowpass');
    this.tone('sine', 80, 34, 1.6, 0.16);
  }

  /** Lightning strikes: a snap, or (`big`) a crack and a long roll. */
  thunder(big: boolean): void {
    this.hiss(big ? 0.25 : 0.09, big ? 0.34 : 0.07, big ? 3200 : 5200, 'bandpass');
    if (!big) return;
    this.hiss(1.9, 0.4, 260, 'lowpass');
    this.tone('sine', 95, 28, 1.5, 0.3);
  }

  /** Something freezes solid. */
  freeze(): void {
    this.tone('triangle', 1900, 900, 0.25, 0.05);
    this.hiss(0.2, 0.08, 4200, 'bandpass');
  }

  /** Something huge comes down. */
  crash(): void {
    this.hiss(0.9, 0.34, 500, 'lowpass');
    this.tone('sine', 120, 32, 0.8, 0.3);
    this.hiss(0.4, 0.14, 2200, 'bandpass');
  }

  /** The Ash King wakes: a deep, tearing roar that rolls away. */
  dragonRoar(): void {
    this.hiss(1.9, 0.3, 420, 'lowpass');
    this.hiss(1.1, 0.12, 1300, 'bandpass');
    this.tone('sawtooth', 130, 38, 1.7, 0.2);
    this.tone('sawtooth', 97, 31, 1.9, 0.18, 0.06);
    this.tone('square', 61, 28, 2.1, 0.1, 0.12);
  }

  /** Soothing Spring: a bubbling splash. */
  spring(): void {
    this.hiss(0.5, 0.12, 900, 'bandpass');
    [0, 3, 7].forEach((semi, i) => this.tone('sine', 520 * Math.pow(2, semi / 12), 620 * Math.pow(2, semi / 12), 0.2, 0.05, i * 0.07));
  }

  /** Calm Aura: a soft, slow wind-chime. */
  calm(): void {
    [0, 4, 7, 11, 14].forEach((semi, i) => this.tone('sine', 523 * Math.pow(2, semi / 12), 523 * Math.pow(2, semi / 12), 0.8, 0.05, i * 0.11));
  }

  /** A shot finds a bell; or a rope, which snaps. */
  hung(bell: boolean): void {
    if (bell) {
      for (const [f, v, s] of [[330, 0.16, 2.2], [662, 0.08, 1.6], [997, 0.05, 1], [1390, 0.03, 0.6]] as const) this.tone('sine', f, f * 0.995, s, v);
      return;
    }
    this.tone('triangle', 900, 260, 0.09, 0.1);
    this.hiss(0.06, 0.12, 2200, 'bandpass');
  }

  /** The hooded stranger: three soft bells, a question left open. */
  shade(): void {
    [440, 554, 831].forEach((f, i) => this.tone('sine', f, f * 0.998, 1.4, 0.05, i * 0.28));
  }

  /** Bubble Shield: a few bubbly pops. */
  bubble(): void {
    [0, 1, 2, 3].forEach((i) => this.tone('sine', 500 + i * 180, 900 + i * 220, 0.08, 0.07, i * 0.07));
  }

  /** A step in the river: a small slosh. */
  wade(strength: number): void {
    this.hiss(0.22, 0.05 * strength, 1100, 'bandpass');
    this.tone('sine', 260 + Math.random() * 120, 520, 0.09, 0.012 * strength);
  }

  /** Water Jet: a gushing splash. */
  jet(): void {
    this.hiss(0.45, 0.16, 1800, 'lowpass');
    this.tone('sine', 300, 120, 0.3, 0.06);
  }

  /** The wolf's war howl: a rising, wavering cry. */
  howl(): void {
    this.tone('sawtooth', 220, 440, 0.5, 0.05);
    this.tone('triangle', 330, 660, 0.9, 0.08, 0.15);
    this.tone('sine', 660, 520, 0.6, 0.06, 0.8);
  }

  /** The exit portcullis grinding open. */
  door(): void {
    this.hiss(0.9, 0.12, 300, 'lowpass');
    this.tone('sawtooth', 70, 55, 0.9, 0.05);
    [0, 4, 7].forEach((semi, i) => this.tone('triangle', 392 * Math.pow(2, semi / 12), 392 * Math.pow(2, semi / 12), 0.35, 0.06, 0.5 + i * 0.1));
  }

  /** A wooden door on old hinges. */
  creak(): void {
    this.tone('sawtooth', 92, 138, 0.42, 0.03);
    this.tone('triangle', 260, 205, 0.36, 0.03, 0.05);
    this.hiss(0.3, 0.05, 700, 'lowpass');
  }

  /** A small animal, lost: two thin cries. */
  whimper(): void {
    this.tone('sine', 980, 640, 0.32, 0.05);
    this.tone('sine', 1060, 600, 0.42, 0.045, 0.45);
  }

  /** Steel on a shield. */
  clang(): void {
    this.tone('square', 620, 560, 0.16, 0.05);
    this.tone('triangle', 1240, 1180, 0.3, 0.09);
    this.hiss(0.08, 0.14, 2600, 'highpass');
    this.tone('sine', 170, 80, 0.14, 0.14);
  }

  /** One beat of a great drum. */
  drum(): void {
    this.tone('sine', 120, 46, 0.32, 0.3);
    this.tone('triangle', 210, 70, 0.1, 0.1);
    this.hiss(0.05, 0.07, 900, 'lowpass');
  }

  /** Landing a pounce: a soft thump. */
  land(): void {
    this.tone('sine', 140, 50, 0.18, 0.16);
    this.hiss(0.12, 0.08, 600, 'lowpass');
  }

  /** Glassy crack when the shield absorbs a hit. */
  shieldBreak(): void {
    this.hiss(0.25, 0.18, 4000, 'highpass');
    this.tone('sine', 900, 200, 0.3, 0.1);
  }

  /** Rising arpeggio at the start of a wave. */
  wave(): void {
    [0, 4, 7, 12].forEach((semi, i) => {
      const f = 330 * Math.pow(2, semi / 12);
      this.tone('sine', f, f, 0.4, 0.12, i * 0.08);
    });
  }

  private startAmbience(): void {
    const ctx = this.ctx!;
    const master = this.master!;

    // Low room tone: the dungeon's hum.
    const room = this.loop();
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 160;
    const roomGain = ctx.createGain();
    roomGain.gain.value = 0.06;
    room.connect(roomFilter).connect(roomGain).connect(master);

    // Fire bed: a low, soft rush of flames, panned toward the nearest fire. (It flickers in setAmbience, never to a beat.)
    const fire = this.loop();
    const [low, soft] = [ctx.createBiquadFilter(), ctx.createBiquadFilter()];
    for (const f of [low, soft]) f.type = 'lowpass';
    low.frequency.value = 260;
    soft.frequency.value = 520;
    low.Q.value = soft.Q.value = 0;
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = 0;
    this.firePan = ctx.createStereoPanner();
    fire.connect(low).connect(soft).connect(this.fireGain).connect(this.firePan).connect(master);
  }

  private loop(): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.start(0, Math.random() * 2);
    return src;
  }

  /** Wood snapping: a short, warm pop, now and then two or three close together. */
  private crackle(): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.firePan) return;
    const loud = (0.02 + this.fireLevel * 0.2) * (0.25 + Math.random() ** 2 * 0.75);
    for (let i = 0, t = ctx.currentTime; i < (Math.random() < 0.25 ? 3 : 1); i++, t += 0.03 + Math.random() * 0.09) {
      const dur = 0.02 + Math.random() * 0.045;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500 + Math.random() ** 2 * 1700;
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(loud / (i + 1), t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(gain).connect(this.firePan);
      src.start(t, Math.random() * 1.9);
      src.stop(t + dur);
    }
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, cutoff: number, type: BiquadFilterType): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.master) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur);
  }
}
