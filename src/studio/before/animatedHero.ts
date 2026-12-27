import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { heroOutline, paintMaterial, toonify } from '../../player/toon';
import { damp } from '../../player/gait';
import { bindBowstring, bowShot, dressArcher, fingertips, makeCloak, stance, stringRest, type Wardrobe } from './archer';
import { BOILER_TOP, BUILDS, ELF_BUILD, elfin, elfinPart, CLOAKS, HERO_SCALE, SHIELD_RAISED, SHIELD_REST, SHIELD_YAW, STANCES, dressHero } from '../../player/heroLooks';
import type { HeroClass } from '../../game/heroes';
import { buildPortrait, type Mood } from './archerPortrait';
import type { ElfMotion } from '../../player/elf';
import { Smoke } from '../../player/smoke';
import { ELF_CHEER, ELF_FALL, FIDGETS, MOVES, MOVE_DEFS, keyClip, moveClip, type Move } from '../../player/moves';
import { AIL, Alive } from '../../player/alive';
import type { WeaponType } from '../../game/items';
import type { Worn } from './wornGear';

/** The attack clip for each weapon type ('Attack' when the model doesn't have that one). */
const ATTACK_CLIPS: Record<WeaponType | 'none', string> = { onehand: 'Attack1H', twohand: 'Attack2H', bow: 'AttackBow', staff: 'AttackStaff', none: 'Attack1H' };

/** Tracks that move the legs (and what hangs from the hips); everything else is the upper body. */
const LEGS = /^(pelvis|hip|knee|ankle|skirt)/;
const LOCOMOTION = ['Idle', 'Walk', 'Run'] as const;
/** Faster than this (m/s), an attack plays on the upper body only and the legs keep their stride. */
const ATTACK_ON_THE_MOVE = 1.2;

/** Face details (kept separate by prepare-hero.mjs). */
const FACE = /eye|brow|nose|mouth|lip|pupil|lash|mustache|gem/i;

/** How tall a hero stands (m), whatever size the delivered model is. */
const HEIGHT = 2.05;
/** The attack clip is squeezed into about this long (s), to keep up with the game's swings. */
const ATTACK_TIME = 0.75;
/** Ground speeds (m/s) the walk and run clips look right at. */
const WALK_SPEED = 2.6;
const RUN_SPEED = 7;
const UP = new THREE.Vector3(0, 1, 0);
/** A skill's move eases out over this long (s) at its end, or when cut short. */
const MOVE_OUT = 0.14;

/** A clip for legs this much shorter: the hips ride lower. */
/** The hips' height in a clip, for legs of another length. */
function shortLegs(source: THREE.AnimationClip, legs: number): THREE.AnimationClip {
  const clip = source.clone();
  for (const t of clip.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * legs);
  return clip;
}

/**
 * A hero delivered as an animated model (docs/requirements/hero-model-spec.md, prepared by
 * scripts/models/prepare-hero.mjs): rigid parts on bones, with clips Idle / Walk / Run / Attack and
 * optionally Skill / Jump / Hit / Death / Victory. Locomotion blends by speed (played backwards when
 * backing off); the attack and the skill play over it; a hit, death and victory are played from
 * clips where the model has them, otherwise done by moving the whole body.
 */
export class AnimatedHero {
  /** Wrapper: the hit flinch / fall / lean are applied here, the model's own clips inside. */
  readonly group = new THREE.Group();
  onStep?: (strength: number) => void;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly weights = { Idle: 1, Walk: 0, Run: 0 };
  private flinchT = 0;
  private lean = 0;
  private pose: 'none' | 'dead' | 'victory' = 'none';
  private poseT = 0;
  private stepPhase = 0;
  /** The latest ground speed (an attack on the move is played on the upper body only). */
  private speed = 0;
  /** The right wrist (weapons are held there), and its rest-pose turn and size. */
  private readonly wrist: THREE.Object3D | null;
  private readonly wristRest = new THREE.Quaternion();
  private wristScale = 1;
  private weapon: THREE.Object3D | null = null;

  /** The hero's drawn face (null: a face modelled into the head). */
  readonly face: ReturnType<typeof buildPortrait> | null = null;
  private readonly cloak: ((time: number, move: number) => void) | null = null;
  /** The Elf's clothes, which change with his gear. */
  private readonly wardrobe: Wardrobe | null = null;
  /** The Mechanic's boiler smokes. */
  private readonly smoke: Smoke | null = null;
  private faceT = 0;
  private winceT = 0;
  private readonly model: THREE.Object3D;
  /** The Elf, whose fingers draw the bow. */
  private readonly archer: boolean;
  /** Pulls the bow's string with the fingers (the archer with a bow in hand). */
  private pull: ((t: number | null) => void) | null = null;
  private shotReady = false;
  private sinceShot = 10;
  /** How his body moves on top of the clips (so far only the Elf). */
  private readonly alive: Alive | null = null;
  /** What he's doing to pass the time, how long he has had nothing to do, and until when he'll stand it. */
  private fidget: { name: string; action: THREE.AnimationAction; out: boolean } | null = null;
  private bored = 0;
  private patience = 5;

  /** The Knight's shield, whether it's carried now, and how far it's turned square to the front (0..1). */
  private readonly shield: THREE.Object3D | null = null;
  private shieldOn = true;
  private squared = 0;
  /** The skill's move playing now, and whether it's easing out. */
  private move: { name: Move; action: THREE.AnimationAction; legs: boolean; out: boolean } | null = null;

  /** `look` dresses the model as that hero (archer.ts, heroLooks.ts) instead of its own parts. */
  static async load(url: string, look?: HeroClass): Promise<AnimatedHero | null> {
    try {
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      return new AnimatedHero(gltf.scene, gltf.animations, look);
    } catch {
      return null; // no such model: the hero keeps its built one
    }
  }

  private constructor(model: THREE.Object3D, clips: THREE.AnimationClip[], look?: HeroClass) {
    this.model = model;
    this.archer = look === 'elf';
    // Stand it HEIGHT tall, feet on the ground.
    const elven = look === 'elf' || look === 'beastmaster';
    if (look && look !== 'elf') model.scale.multiplyScalar(HERO_SCALE[look]); // (a tall hat shouldn't make for a short mage)
    else {
      const box = new THREE.Box3().setFromObject(model);
      const k = HEIGHT / Math.max(0.01, box.max.y - box.min.y);
      model.scale.multiplyScalar(k);
      model.position.y -= box.min.y * k;
    }
    if (look && look !== 'elf') {
      this.shield = dressHero(model, look).shield;
      if (look === 'gnomemechanic') this.smoke = new Smoke(model.getObjectByName('chest')!, BOILER_TOP, 0.62);
      if (look in CLOAKS) {
        const [fill, line] = [paintMaterial(), heroOutline()];
        const layers = CLOAKS[look as keyof typeof CLOAKS].map((c) => makeCloak(model.getObjectByName('cape')!, fill, line, c));
        this.cloak = (time, move) => layers.forEach((sway) => sway(time, move));
      }
      this.face = buildPortrait(model.getObjectByName('head')!, look);
      if (BUILDS[look]) clips = clips.map((c) => shortLegs(c, BUILDS[look]!.legs));
      clips = clips.map((c) => (c.name === 'Idle' ? stance(c, STANCES[look], 0.012) : c));
    } else if (look) {
      const wardrobe = dressArcher(model);
      this.wardrobe = wardrobe;
      this.cloak = (time, move) => wardrobe.sway(time, move);
      this.face = buildPortrait(model.getObjectByName('head')!);
      clips = clips.map((c) => (c.name === 'Idle' ? stance(c) : c));
    }
    if (elven) {
      elfin(model);
      clips = clips.map((c) => shortLegs(c, ELF_BUILD.tall));
    }
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.outline) o.castShadow = true;
    });
    // Weapons are held separately: drop any the model came with.
    model.getObjectByName('Axe')?.removeFromParent();
    if (!look) toonify(model, FACE); // small face parts get no outline (it would turn them into black blobs)
    this.group.add(model);
    // Where a weapon goes (measured in the rest pose, before any clip plays).
    model.updateMatrixWorld(true);
    this.wrist = model.getObjectByName('wrR') ?? null;
    if (this.wrist) {
      this.wrist.getWorldQuaternion(this.wristRest);
      this.wristScale = this.wrist.getWorldScale(new THREE.Vector3()).x;
    }
    this.mixer = new THREE.AnimationMixer(model);
    // Every clip whole, and split into legs ("Walk:legs") and upper body ("Walk:upper"), so the legs
    // can keep walking while the arms attack.
    for (const clip of clips) this.addClip(clip);
    const hips = model.getObjectByName('pelvis');
    if (hips) for (const m of MOVES) this.addClip(moveClip(m, hips.position, elven ? ELF_BUILD.tall : ((look && BUILDS[look]?.legs) ?? 1)));
    if (this.archer && hips) {
      const tall = ELF_BUILD.tall;
      for (const [n, def] of Object.entries(FIDGETS)) this.actions.set(n, this.mixer.clipAction(keyClip(n, def, hips.position, tall)));
      this.addClip(keyClip('Death', ELF_FALL, hips.position, tall));
      this.addClip(keyClip('Victory', ELF_CHEER, hips.position, tall));
      this.alive = new Alive(model);
    }
    this.playLocomotion();
  }

  private addClip(clip: THREE.AnimationClip): void {
    this.actions.set(clip.name, this.mixer.clipAction(clip));
    for (const [part, keep] of [['legs', true], ['upper', false]] as const) {
      const tracks = clip.tracks.filter((t) => LEGS.test(t.name) === keep);
      if (tracks.length) this.actions.set(`${clip.name}:${part}`, this.mixer.clipAction(new THREE.AnimationClip(`${clip.name}:${part}`, clip.duration, tracks)));
    }
  }

  /** The archer's bow: his fingers draw the string, in a shot made to fit where the string is. */
  private takeBow(string: THREE.Mesh): void {
    this.pull = bindBowstring(string, this.model);
    const source = this.actions.get('AttackBow')?.getClip();
    if (this.shotReady || !source) return;
    this.shotReady = true;
    this.mixer.stopAllAction();
    for (const n of ['AttackBow', 'AttackBow:upper', 'AttackBow:legs']) this.mixer.uncacheClip(this.actions.get(n)!.getClip());
    const clip = bowShot(source, this.model, (hold) => {
      hold();
      return string.localToWorld(stringRest(string)).sub(fingertips(this.model));
    });
    this.addClip(clip);
    this.playLocomotion();
  }

  /** The string follows the fingers, whatever is playing now. */
  syncBow(): void {
    const shot = [this.actions.get('AttackBow'), this.actions.get('AttackBow:upper')].find((a) => a?.isRunning());
    this.pull?.(shot ? shot.time : null);
  }

  private mood(aiming: boolean): Mood {
    if (this.pose === 'dead') return 'Exhausted';
    if (this.pose === 'victory') return 'Happy';
    if (this.winceT > 0) return 'Surprised';
    if (this.ailing) return aiming ? 'Determined' : 'Exhausted';
    return aiming ? 'Focused' : 'Confident';
  }

  /** Blinks now and then (in three steps, so the face is redrawn only a few times). */
  private animateFace(dt: number, aiming: boolean): void {
    this.faceT += dt;
    this.winceT = Math.max(0, this.winceT - dt);
    const b = Math.max(0, 1 - Math.abs((this.faceT % 3.7) - 3.5) / 0.09);
    this.face?.(this.mood(aiming), this.pose === 'dead' ? (this.poseT > 0.85 ? 1 : 0) : Math.round(b * 2) / 2, 12);
  }

  /** Locomotion plays as its two halves (legs, upper body), each weighted on its own. */
  private playLocomotion(): void {
    for (const name of LOCOMOTION)
      for (const part of ['legs', 'upper']) {
        const a = this.actions.get(`${name}:${part}`);
        a?.reset().play().setEffectiveWeight(this.weights[name]);
      }
  }

  private one(name: string, duration?: number, fade = 0.08): boolean {
    const a = this.actions.get(name);
    if (!a) return false;
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = false;
    a.timeScale = duration ? a.getClip().duration / duration : 1;
    a.setEffectiveWeight(1);
    if (fade > 0) a.fadeIn(fade);
    else a.stopFading();
    a.play();
    return true;
  }

  /**
   * Holds `weapon` in the right hand (null: none). The weapon is built pointing up (+Y) with its
   * grip at the origin, in units where `unit` is a metre's share — it's turned so it points up in
   * the rest pose (turned `turn` radians about its length) and sized to the game's scale.
   */
  setWeapon(weapon: THREE.Object3D | null, unit: number, turn = 0): void {
    this.weapon?.removeFromParent();
    this.weapon = weapon;
    this.pull?.(null); // let go of the string
    this.pull = null;
    if (!weapon || !this.wrist) return;
    weapon.position.set(0, 0, 0);
    // Upright in the rest pose, then turned `turn` about its own length (a bow faces forward).
    weapon.quaternion.copy(this.wristRest).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn));
    weapon.scale.setScalar(unit / this.wristScale);
    this.wrist.add(weapon);
    const string = this.archer && weapon.children.find((o) => o.name.endsWith('_bowstring'));
    if (string) this.takeBow(string as THREE.Mesh);
  }

  /** Dresses the hero in the gear worn (only the Elf so far). */
  wear(gear: Worn): void {
    this.wardrobe?.wear(gear, elfinPart);
  }

  /** Shows the shield (put away for weapons that take both hands). */
  setShield(on: boolean): void {
    this.shieldOn = on;
  }

  /** Moves the clips on, and the shield with the arm. */
  private animate(dt: number): void {
    this.alive?.restore();
    this.mixer.update(dt);
    if (!this.shield) return;
    // Out for the skills that use it, even with both hands on the weapon.
    const raised = !!this.move && !!MOVE_DEFS[this.move.name].shield;
    this.shield.visible = this.shieldOn || raised;
    this.squared = damp(this.squared, raised ? 1 : 0, raised ? 30 : 10, dt);
    if (!this.shield.visible) return;
    // Ahead of the fist, which comes forward as the elbow bends (or as the arm is thrust out).
    const bend = 2 * Math.acos(Math.min(1, Math.abs(this.shield.parent!.quaternion.w)));
    this.shield.position.lerpVectors(SHIELD_REST, SHIELD_RAISED, Math.max(this.squared, Math.min(1, bend / 1.1)));
    // The shield keeps mostly upright whatever the arm is doing; raised, it's square to the front.
    this.model.updateWorldMatrix(true, true);
    const upright = this.shield.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.group.getWorldQuaternion(new THREE.Quaternion()));
    upright.multiply(new THREE.Quaternion().setFromAxisAngle(UP, SHIELD_YAW * (1 - this.squared)));
    this.shield.quaternion.setFromAxisAngle(UP, SHIELD_YAW).slerp(upright, 0.75 + 0.25 * this.squared);
  }

  /** The basic attack (also what the game calls a "shot"): the clip for the weapon in hand. */
  attack(weapon: WeaponType | 'none' = 'onehand'): void {
    this.stopFidget();
    if (weapon === 'bow') this.alive?.loose();
    // On the move: the upper body only, so the legs keep running.
    // (Feet planted for a volley: the arms only, too.)
    const planted = this.move?.name === 'Volley';
    if (!planted) this.stopMove();
    const part = planted || this.speed > ATTACK_ON_THE_MOVE ? ':upper' : '';
    const name = this.actions.has(ATTACK_CLIPS[weapon]) ? ATTACK_CLIPS[weapon] : [...this.actions.keys()].find((n) => /^Attack[^:]*$/.test(n)); // no clip for this weapon: any attack it has
    if (!name) return;
    // Stop the other version, if it's still playing from the last attack.
    const other = this.actions.get(part ? name : `${name}:upper`);
    if (weapon === 'bow' && this.pull) {
      // Shot after shot: from full draw straight into the release (no fade), and quicker when
      // the shots come quicker than the hand gets back to full draw.
      const inARow = !!other?.isRunning() || !!this.actions.get(name + part)?.isRunning();
      other?.stop();
      const length = this.actions.get(name + part)!.getClip().duration;
      this.one(name + part, length * Math.min(1, inARow ? this.sinceShot / 0.3 : 1), inARow ? 0 : 0.04);
      this.sinceShot = 0;
      return;
    }
    other?.stop();
    this.one(name + part, ATTACK_TIME, 0.04);
  }

  /** Plays a skill's move (moves.ts): over the whole body, or the upper half while the legs run on. */
  act(name: Move): void {
    if (this.pose !== 'none') return;
    const def = MOVE_DEFS[name];
    const legs = def.body === 'all' || (def.body === 'stand' && this.speed <= ATTACK_ON_THE_MOVE);
    const key = legs ? name : `${name}:upper`;
    if (!this.actions.has(key)) return; // (nothing for the upper body in this one)
    this.stopMove();
    this.stopFidget();
    for (const [n, a] of this.actions) if (n.startsWith('Attack') && a.isRunning()) a.fadeOut(0.05);
    this.one(key, undefined, 0.05);
    this.move = { name, action: this.actions.get(key)!, legs, out: false };
  }

  /** With nothing to do for a while he tries the string, counts his arrows or reads the ground; anything that happens ends it. */
  private passTime(dt: number, m: ElfMotion): void {
    if (!this.alive) return;
    const f = this.fidget;
    if (f && (!f.action.isRunning() || (f.out && f.action.getEffectiveWeight() < 0.01))) {
      f.action.stop();
      this.fidget = null;
    }
    if (m.speed > 0.3 || m.aiming || m.dashing || m.ail || this.move) {
      this.bored = 0;
      this.stopFidget();
      return;
    }
    if (this.fidget) {
      const { action } = this.fidget;
      if (!this.fidget.out && action.time > action.getClip().duration - 0.3) this.stopFidget(0.3);
      return;
    }
    this.bored += dt;
    if (this.bored < this.patience) return;
    this.bored = 0;
    this.patience = 5 + Math.random() * 6;
    // (Never the same twice running; the string only with a bow in hand.)
    const names = Object.keys(FIDGETS).filter((n) => n !== this.lastFidget && (n === 'Track' || this.pull));
    const name = names[Math.floor(Math.random() * names.length)];
    if (!name) return;
    this.lastFidget = name;
    this.one(name, undefined, 0.3);
    this.fidget = { name, action: this.actions.get(name)!, out: false };
  }

  private lastFidget = '';
  private ailing = false;

  private stopFidget(fade = 0.14): void {
    if (!this.fidget || this.fidget.out) return;
    this.fidget.out = true;
    this.fidget.action.fadeOut(fade);
  }

  private stopMove(): void {
    this.move?.action.stop();
    this.move = null;
  }

  /** Ends the move when it's done, or as soon as it may be if the hero walks off. */
  private updateMove(): void {
    const m = this.move;
    if (!m) return;
    const def = MOVE_DEFS[m.name];
    const t = m.action.time;
    if (!m.action.isRunning() || (m.out && m.action.getEffectiveWeight() < 0.01)) {
      this.stopMove();
      return;
    }
    if (!m.out && (t > def.time - MOVE_OUT || (m.legs && t >= def.free && this.speed > ATTACK_ON_THE_MOVE))) {
      m.out = true;
      m.action.fadeOut(MOVE_OUT);
    }
  }

  /** A blow pushing toward (x, z), in the hero's own space. */
  flinch(x = 0, z = -1): void {
    this.winceT = 0.35;
    this.stopFidget();
    this.alive?.hit(x, z);
    if (!this.one('Hit', 0.35, 0.04)) this.flinchT = 1;
  }

  /** Just hurt, and can't be again for a moment: a soft glow. */
  setGuarded(on: boolean): void {
    if (this.alive) this.alive.guarded = on;
  }

  /** Holds the pose this long (s) for a heavy blow. Only the picture: where the hero is goes on. */
  hold(seconds: number): void {
    this.held = Math.max(this.held, seconds);
  }
  private held = 0;

  setPose(pose: 'none' | 'dead' | 'victory'): void {
    if (pose === this.pose) return;
    this.pose = pose;
    this.poseT = 0;
    this.stopMove();
    this.stopFidget();
    this.alive?.restore();
    this.alive?.calm();
    this.group.rotation.set(0, 0, 0);
    this.group.position.set(0, 0, 0);
    if (pose === 'dead') {
      this.mixer.stopAllAction();
      if (this.one('Death')) this.actions.get('Death')!.clampWhenFinished = true;
    } else if (pose === 'victory') {
      this.mixer.stopAllAction();
      const a = this.actions.get('Victory') ?? this.actions.get('Skill') ?? this.actions.get('Idle');
      a?.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
    } else {
      this.mixer.stopAllAction();
      this.playLocomotion();
    }
  }

  /** The end pose keeps playing while the game is stopped. */
  updatePose(dt: number): void {
    if (this.pose === 'none') return;
    this.poseT += dt;
    this.animate(dt);
    this.syncBow();
    this.animateFace(dt, false);
    this.cloak?.(this.faceT, 0);
    if (this.pose === 'dead' && !this.actions.has('Death')) {
      // No death clip: buckle, then keel over sideways.
      const k = Math.min(1, this.poseT / 0.9);
      const fall = 1.45 * Math.max(0, (k - 0.25) / 0.75) ** 2;
      this.group.rotation.set(-0.15 * k, 0, fall);
      this.group.position.set(Math.sin(fall) * 0.6, -0.15 * k, 0);
    }
  }

  update(dt: number, m: ElfMotion): void {
    if (dt <= 0) return;
    if (this.pose !== 'none') {
      this.updatePose(dt);
      return;
    }
    if (this.held > 0) {
      this.held -= dt;
      return;
    }
    // Locomotion: idle → walk → run by speed; played backwards when backing away.
    const speed = m.speed;
    const run = THREE.MathUtils.clamp((speed - 3.5) / 3, 0, 1);
    const move = THREE.MathUtils.clamp(speed / 1.6, 0, 1);
    const target = { Idle: 1 - move, Walk: move * (1 - run), Run: move * run };
    const back = (this.alive ? this.alive.back : speed > 0.5 && Math.cos(m.moveYaw - m.facing) < -0.3) ? -1 : 1;
    this.speed = speed;
    this.sinceShot += dt;
    // While attacking, the attack has the body — all of it standing (the legs keep a little of their
    // stride), only the upper body on the move (the legs keep running).
    let busyLegs = 1;
    let busyUpper = 1;
    this.updateMove();
    if (this.move) {
      const rest = Math.max(0.01, 1 - this.move.action.getEffectiveWeight());
      if (this.move.legs) busyLegs = rest;
      if (this.move.name !== 'Volley') busyUpper = rest;
    }
    this.passTime(dt, m);
    if (this.fidget) busyLegs = busyUpper = Math.max(0.01, 1 - this.fidget.action.getEffectiveWeight());
    for (const [n, a] of this.actions) {
      if (!n.startsWith('Attack') || !a.isRunning()) continue;
      if (n.endsWith(':upper')) busyUpper = Math.min(busyUpper, 0.02);
      else if (!n.includes(':')) {
        busyLegs = Math.min(busyLegs, 0.2);
        busyUpper = Math.min(busyUpper, 0.2);
      }
    }
    for (const name of LOCOMOTION) {
      this.weights[name] = damp(this.weights[name], target[name], 10, dt);
      const scale = name === 'Walk' ? THREE.MathUtils.clamp(speed / WALK_SPEED, 0.6, 1.8) : name === 'Run' ? THREE.MathUtils.clamp(speed / RUN_SPEED, 0.7, 1.5) : 1;
      for (const [part, busy] of [['legs', busyLegs], ['upper', busyUpper]] as const) {
        const a = this.actions.get(`${name}:${part}`);
        if (!a) continue;
        a.setEffectiveWeight(this.weights[name] * busy + 1e-4);
        if (name !== 'Idle') a.timeScale = back * scale;
      }
    }
    this.animate(dt);
    this.ailing = !!m.ail && (m.ail & (AIL.weak | AIL.poisoned)) !== 0;
    this.alive?.update(dt, m, Math.min(1, busyLegs * 1.25), busyUpper);
    if (this.alive) this.face?.sway?.(this.alive.drift);
    this.syncBow();
    this.animateFace(dt, m.aiming);
    this.smoke?.update(dt);
    this.cloak?.(this.faceT, this.weights.Run + 0.3 * this.weights.Walk);

    // Footsteps: twice per walk / run cycle.
    const lead = this.weights.Run > this.weights.Walk ? this.actions.get('Run:legs') : this.actions.get('Walk:legs');
    if (lead && move > 0.15) {
      const phase = Math.floor((lead.time / lead.getClip().duration) * 2);
      if (phase !== this.stepPhase) this.onStep?.(move);
      this.stepPhase = phase;
    }

    // Whole-body touches: a flinch when hit (no Hit clip), a lean into a dash.
    this.flinchT = Math.max(0, this.flinchT - dt * 4);
    this.lean = damp(this.lean, m.dashing ? 1 : 0, 18, dt);
    const f = Math.sin(this.flinchT * Math.PI) * this.flinchT;
    const tilt = this.alive?.tilt ?? { x: 0, z: 0 };
    this.group.rotation.set(-0.3 * f + 0.3 * this.lean + tilt.x, 0, 0.1 * f + tilt.z);
    this.group.position.set(0, 0, -0.2 * f);
  }
}
