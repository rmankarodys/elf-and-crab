import type { Climb } from '../world/rope';
import type { Build } from './doors';
import { HURDLE, logAhead, type Log } from '../world/logs';
import { VAULT_FROM, vaultAhead, vaultClear } from '../world/vaults';
import { OVER, overAt, VAULT, vaultAt, WALL, wallAt } from './climb';
import { AIL } from './alive';
import { landAt, riverAt } from '../world/hills';
import * as THREE from 'three';
import { clampToArena, insideArena, keepSide, partBodies, pushOutOfCircles, rollAmong, walkMap, type Circle } from '../game/combat';
import { aloft, climbsUp, FACE, JUMP, raised, stepsOff } from '../world/storey';
import type { Elf, ElfMotion } from './elf';
import { angleDelta } from './crab';

const WALK_SPEED = 7.5;
/** How quickly the feet get going (and turn round), and how quickly they stop (per second). */
const START_RATE = 14;
const STOP_RATE = 22;
/** The plain dash (heroes without a roll of their own). */
const DASH_DISTANCE = 4.3;
const DASH_TIME = 0.18;
const RADIUS = 0.5;
/** Walking at high ground for this long (s) starts the climb. */
const CLIMB_AFTER = 0.12;
const TURN_RATE = 14; // rad/s
const AIM_HOLD = 0.45; // seconds the elf keeps facing the shot direction

// Third-person camera: orbits the elf, kept well back by default.
const CAMERA_DISTANCE = 17;
const MIN_DISTANCE = 6;
const MAX_DISTANCE = 30;
const MIN_PITCH = 0.12;
const MAX_PITCH = 1.3;
const LOOK_HEIGHT = 1.3;
const MOUSE_SENSITIVITY = 0.0025;

const NO_KEYS = new Set<string>();

export interface Arena {
  wallHeight: number;
  obstacles: readonly Circle[];
  /** The foes about, who can't be walked through (only leapt past). */
  bodies?: (p: { x: number; z: number }) => readonly Circle[];
  /** Fallen trees to jump over. */
  logs?: readonly Log[];
  /** Is it a passage too narrow for the camera to stand back in? */
  narrow?: (x: number, z: number) => boolean;
  /** Is it the river there? (Nothing to see through or over.) */
  water?: (x: number, z: number) => boolean;
  /** Is it a drop there? (Nothing to see through or over, either.) */
  drop?: (x: number, z: number) => boolean;
}

const TOUCH_LOOK_SENSITIVITY = 0.006;
/** Metres an aimed spot moves for a turn of the mouse that would tilt the camera a radian. */
const REACH_PER_RADIAN = 14;

export type InputMode = 'mouse' | 'touch';

/**
 * The elf and its third-person camera. Two input modes:
 * - mouse: pointer lock; mouse orbits, WASD moves, Space uses the first skill, hold left button to shoot.
 * - touch: driven by the on-screen controls through setMove / look / setTouchTrigger / onQuickSkill.
 * Movement is relative to the camera; the elf stays inside the arena.
 */
export class Player {
  /** Feet position. */
  readonly position = new THREE.Vector3();
  /** Model yaw (front = local +Z). */
  facing = 0;
  readonly mode: InputMode;
  /** Played with a gamepad now (gamepad.ts): the mouse isn't needed, nor caught. */
  byPad = false;
  /** Fires when play starts or stops (pointer lock gained/lost, or touch play toggled). */
  onActiveChange?: (active: boolean) => void;
  /** Walking speed multiplier (boots and other gear). */
  speedScale = 1;
  /** Carried along by something (a mine cart): nothing hits the hero. */
  carried = false;
  /** Space (or the touch button): the hero's first skill. */
  onQuickSkill?: () => void;
  /** The right button, or left Shift: casts the spell typed. */
  onCast?: () => void;
  /** How far off (m) something is being aimed on the ground: then up and down move it, not the camera (null: nothing is). */
  reach: number | null = null;
  /** The nearest and farthest that can be. */
  reachRange: readonly [number, number] = [0, 0];
  /** What the elf did on the last step (sent to the familiar's tablet). */
  readonly motion: ElfMotion = { speed: 0, moveYaw: 0, facing: 0, aiming: false, dashing: false };

  private readonly camera: THREE.PerspectiveCamera;
  private readonly dom: HTMLElement;
  private readonly elf: Elf;
  private readonly arena: Arena;
  private readonly keys = new Set<string>();
  private readonly velocity = new THREE.Vector3();
  private readonly knock = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private active = false;
  private mouseDown = false;
  private touchTrigger = false;
  private readonly moveInput = { x: 0, y: 0 }; // touch joystick: x right, y forward, length ≤ 1
  yaw = 0;
  pitch = 0.55;
  private distance = CAMERA_DISTANCE;
  private cameraDistance = CAMERA_DISTANCE;
  private aimTimer = 0;
  private aimFacing = 0;
  /** A skill moving the hero (a roll, a leap, a charge): steering waits until it's over. */
  private thrust: { x: number; z: number; speed: number; t: number; time: number; hop: number; lean: boolean; drop?: number; rolls?: boolean } | null = null;
  /** The way the player is steering, in the world (zero: not). */
  readonly steer = { x: 0, z: 0 };
  private slowTimer = 0;
  private slowFactor = 1;

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement, elf: Elf, arena: Arena, mode: InputMode) {
    this.mode = mode;
    this.camera = camera;
    this.dom = dom;
    this.elf = elf;
    this.arena = arena;

    document.addEventListener('pointerlockchange', () => {
      if (this.mode === 'mouse') this.setActive(document.pointerLockElement === dom);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.active || this.mode !== 'mouse') return;
      this.turn(e.movementX * MOUSE_SENSITIVITY, e.movementY * MOUSE_SENSITIVITY);
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.active || this.mode !== 'mouse') return;
      if (e.button === 0) this.mouseDown = true;
      if (e.button === 2) this.onCast?.();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.distance = clamp(this.distance * Math.exp(e.deltaY * 0.001), MIN_DISTANCE, MAX_DISTANCE);
      },
      { passive: false },
    );
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.onQuickSkill?.();
      }
      if (e.code === 'ShiftLeft' && !e.repeat) this.onCast?.(); // (easier than a right click on a touchpad)
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  /** True while the player is in control (not paused / on a menu). */
  get isActive(): boolean {
    return this.active;
  }

  /** True while the shoot button is held. */
  get trigger(): boolean {
    return this.active && (this.mouseDown || this.touchTrigger);
  }

  /** Being moved by a skill (a dash, a leap, a charge): nothing hits the hero meanwhile. */
  get dashing(): boolean {
    return this.thrust !== null || this.carried || (this.rope !== null && !this.stepping && !this.scaling);
  }

  /** Dashing along the ground: foes are in the way, though none can hit the hero. */
  get rolling(): boolean {
    return !!this.thrust?.rolls;
  }

  /** Dashing, or stepping over something: no hands or feet free for anything else. */
  get busy(): boolean {
    return this.dashing || this.stepping !== null || this.scaling !== null;
  }

  /** Pays for a jump, off a `ledge` or over a fallen tree; false: he can't. */
  payJump: (ledge: boolean) => boolean = () => true;
  /** Set when the hero jumps over something; whoever shows it clears it. */
  hurdled: false | 'log' | 'vault' = false;
  /** Going over a fallen tree on foot: how long already (s), which way, and the middle of the way. */
  private stepping: { t: number; x: number; z: number; dx: number; dz: number; high: number } | null = null;

  /** Climbing onto high ground: how long already (s), the edge before him, the way up, and how far from it he began. */
  private scaling: { t: number; x: number; z: number; dx: number; dz: number; far: number } | null = null;
  /** Vaulting a rock or a tomb: how long already (s), its middle, the way over, and how far from it he began. */
  private vaulting: { t: number; x: number; z: number; dx: number; dz: number; off: number; high: number } | null = null;
  private runUp = 0;
  /** How long he's been walking at it (s). */
  private against = 0;
  /** Whether he can climb now (not as a giant, a bear or a robot). */
  canClimb: () => boolean = () => true;
  /** Whether he's tall enough for a cliff. (If not he takes the stairs; ladders, ropes and rocks are for everyone.) */
  canScale: () => boolean = () => true;

  /** Ends the walk over a fallen tree, the climb or the vault (done, or cut short). */
  stopStepping(): void {
    if (!this.stepping && !this.scaling && !this.vaulting) return;
    this.stepping = this.scaling = this.vaulting = this.rope = this.tiltWas = null;
    this.sunk = 0;
    this.knock.set(0, 0, 0);
    this.elf.setClimb(0, 0);
  }

  /** A fallen tree before him as he walks on: over it in a jump, or on foot if he's too tired. */
  private overLogs(): void {
    const { x, z } = this.steer;
    if ((!x && !z) || this.thrust || this.carried || !this.arena.logs?.length) return;
    if (x * Math.sin(this.facing) + z * Math.cos(this.facing) < 0.6) return;
    const it = logAhead(this.arena.logs, this.position, x, z, HURDLE.from);
    if (!it || it.off < 0.3) return;
    if (this.payJump(false)) {
      const [dx, dz] = [it.x * 0.6 + x * 0.4, it.z * 0.6 + z * 0.4];
      const len = Math.hypot(dx, dz);
      this.launch(dx / len, dz / len, it.log.far ?? HURDLE.far, HURDLE.time, HURDLE.arc);
      this.hurdled = 'log';
    } else if (it.off <= OVER.far / 2) {
      this.stepping = { t: 0, x: this.position.x + it.x * it.off, z: this.position.z + it.z * it.off, dx: it.x, dz: it.z, high: it.log.high };
      this.aimTimer = 0;
    }
  }

  /** A boulder or a tomb straight before him as he walks on: over it on one hand. (Not while he shoots, nor in passing.) */
  private overRocks(dt: number): void {
    const { x, z } = this.steer;
    const [p, was] = [this.position, this.runUp];
    this.runUp = 0;
    if ((!x && !z) || this.thrust || this.carried || this.rope || this.aimTimer > 0 || x * Math.sin(this.facing) + z * Math.cos(this.facing) < 0.8) return;
    const it = vaultAhead(this.arena.obstacles, p, x, z);
    if (!it || !this.canClimb()) return;
    this.runUp = was + dt;
    if (this.runUp < CLIMB_AFTER || it.off > VAULT_FROM.start) return;
    const { storey } = walkMap();
    const here = raised(storey, p.x, p.z);
    if (!vaultClear(this.arena.obstacles, it, (fx, fz) => insideArena(fx, fz, RADIUS) && raised(storey, fx, fz) === here)) return;
    if (!this.payJump(true)) return;
    this.vaulting = { t: 0, ...it.mid, dx: it.x, dz: it.z, off: it.off, high: Math.min(VAULT.high[1], Math.max(VAULT.high[0], it.of.vault!.high)) };
    this.knock.set(0, 0, 0);
    this.hurdled = 'vault';
  }

  private vault(dt: number): void {
    const s = this.vaulting!;
    s.t += dt;
    const k = Math.min(1, s.t / VAULT.time);
    const { ahead, up } = vaultAt(k, s.high);
    // (From wherever he stood, to where the vault begins.)
    const first = Math.max(0, 1 - k / 0.25);
    const on = ahead + (VAULT.far / 2 - s.off) * first * first;
    const [x, z] = [s.x + s.dx * on, s.z + s.dz * on];
    if (k >= 1) {
      this.stopStepping();
      this.position.set(x, 0, z);
      this.velocity.set(s.dx, 0, s.dz).multiplyScalar(WALK_SPEED * 0.7); // (he runs on)
      return;
    }
    this.rope = { x, y: up, z, yaw: Math.atan2(s.dx, s.dz), hold: Math.min(1, k * 10, (1 - k) * 10), reach: k, on: 'vault', high: s.high, over: false };
  }

  /** High ground before him as he walks on: up it. (Not while he shoots, nor in passing.) */
  private upCliffs(dt: number): void {
    const { x, z } = this.steer;
    const { storey } = walkMap();
    const [p, was] = [this.position, this.against];
    this.against = 0;
    if ((!x && !z) || this.thrust || this.carried || this.aimTimer > 0 || x * Math.sin(this.facing) + z * Math.cos(this.facing) < 0.8) return;
    const it = climbsUp(storey, p, x, z, 1.9);
    if (!it || !this.canClimb() || !this.canScale()) return;
    this.against = was + dt;
    if (this.against < CLIMB_AFTER || it.far > WALL.from + FACE) return;
    const [ex, ez] = [p.x + it.x * it.far, p.z + it.z * it.far];
    const [tx, tz] = [ex + it.x * (WALL.to - FACE), ez + it.z * (WALL.to - FACE)];
    if (!insideArena(tx, tz, RADIUS) || this.arena.obstacles.some((o) => Math.hypot(o.x - tx, o.z - tz) < o.radius + RADIUS)) return;
    if (!this.payJump(true)) return;
    this.scaling = { t: 0, x: ex, z: ez, dx: it.x, dz: it.z, far: it.far };
    this.against = 0;
    this.velocity.set(0, 0, 0);
    this.knock.set(0, 0, 0);
  }

  private scale(dt: number): void {
    const s = this.scaling!;
    const { storey } = walkMap();
    const high = storey?.high ?? 0;
    s.t += dt;
    const k = Math.min(1, s.t / WALL.time);
    const { ahead, up } = wallAt(k, high);
    // Pulling back, he lets go and jumps off (until he's over the edge).
    if (k > 0.15 && k < 0.8 && this.steer.x * s.dx + this.steer.z * s.dz < -0.5) {
      this.stopStepping();
      this.launch(-s.dx, -s.dz, 1.2, 0.25 + up * 0.08, 0.15);
      this.thrust!.drop = up;
      this.jumped = true;
      return;
    }
    // (From wherever he stood, to where the climb begins.)
    const first = Math.max(0, 1 - k / 0.12);
    const on = ahead - FACE + (WALL.from + FACE - s.far) * first * first;
    const [x, z] = [s.x + s.dx * on, s.z + s.dz * on];
    if (k >= 1) {
      this.stopStepping();
      this.position.set(x, 0, z);
      return;
    }
    this.rope = { x, y: up - raised(storey, x, z), z, yaw: Math.atan2(s.dx, s.dz), hold: Math.min(1, k / 0.07, (1 - k) / 0.06), reach: k, on: 'wall', high, over: false };
  }

  private step(dt: number): void {
    const s = this.stepping!;
    s.t += dt;
    const k = s.t / OVER.time;
    if (k >= 1) {
      this.position.set(s.x + s.dx * overAt(1, s.high).ahead, 0, s.z + s.dz * overAt(1, s.high).ahead);
      this.stopStepping();
      return;
    }
    const { ahead, up } = overAt(k, s.high);
    const ease = Math.min(1, k * 10, (1 - k) * 10);
    this.rope = { x: s.x + s.dx * ahead, y: up, z: s.z + s.dz * ahead, yaw: Math.atan2(s.dx, s.dz), hold: ease, reach: k, on: 'over', high: s.high, over: false };
  }

  /** How high off the ground a leap has the hero. */
  get hop(): number {
    const t = this.thrust;
    if (t?.drop) return aloft(walkMap().storey, 1 - Math.max(0, t.t) / t.time, t.drop, 0, t.hop, this.position.x, this.position.z);
    return t ? Math.sin((1 - t.t / t.time) * Math.PI) * t.hop : 0;
  }

  /** Jumping down from high ground: how far above the land under the hero the camera's idea of the ground is (it glides down with the hero). */
  get gliding(): number {
    return this.thrust?.drop ? this.hop : this.scaling && this.rope ? this.rope.y : 0;
  }

  /** Set when the hero jumps down, and when he lands; whoever shows it clears it. */
  jumped = false;
  landed = false;

  /** A dash the way you're steering, or straight ahead if you aren't. `lean`: a lean instead of a roll. */
  dash(distance = DASH_DISTANCE, time = DASH_TIME, lean = true): void {
    const { x, z } = this.steer;
    if (x || z) this.launch(x, z, distance, time, 0, lean);
    else this.launch(Math.sin(this.facing), Math.cos(this.facing), distance, time, 0, lean);
    this.thrust!.rolls = true;
  }

  /** On a rope (rope.ts): where he is, whatever the ground says. */
  rope: Climb | null = null;
  /** How the camera was tilted before he took hold of it. */
  private tiltWas: number | null = null;

  /** Comes down from `high` m up, straight ahead of the spot he starts at. */
  dropIn(high: number, time: number): void {
    this.launch(0, -1, 2, time);
    this.thrust!.drop = high;
  }

  /** How long his arms and legs are (m). */
  get build(): Build {
    return this.elf.build;
  }

  /** Off a ladder, onto his feet at (x, z). */
  letGo(x: number, z: number): void {
    this.rope = this.tiltWas = null;
    this.sunk = 0;
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.elf.setClimb(0, 0);
  }

  /** How far the hero has fallen (m): off a bridge. */
  sunk = 0;

  /** Moves the hero `distance` m along (dirX, dirZ) in `time` s, up to `hop` m off the ground on the way. */
  launch(dirX: number, dirZ: number, distance: number, time: number, hop = 0, lean = false): void {
    this.thrust = { x: dirX, z: dirZ, speed: distance / time, t: time, time, hop, lean };
    this.aimTimer = 0;
    this.knock.set(0, 0, 0);
    this.facing = Math.atan2(dirX, dirZ);
  }

  /** Ends a leap or charge early. */
  halt(): void {
    this.thrust = null;
    this.velocity.set(0, 0, 0);
  }

  /** Start playing: grabs the mouse (mouse mode) or just enables the touch controls. */
  activate(): void {
    if (this.mode === 'touch' || this.byPad) this.setActive(true);
    // Some browsers return a promise that rejects if called too soon after Esc; that's harmless.
    else Promise.resolve(this.dom.requestPointerLock()).catch(() => {});
  }

  /** Stop playing (pause / game over). */
  deactivate(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    if (this.mode === 'touch' || this.byPad) this.setActive(false);
  }

  /** Touch joystick: x right, y forward; clamped to length 1 (analog speed). */
  setMove(x: number, y: number): void {
    const len = Math.hypot(x, y);
    const k = len > 1 ? 1 / len : 1;
    this.moveInput.x = x * k;
    this.moveInput.y = y * k;
  }

  /** Touch camera drag, in screen pixels. */
  look(dxPixels: number, dyPixels: number): void {
    if (!this.active) return;
    this.turn(dxPixels * TOUCH_LOOK_SENSITIVITY, dyPixels * TOUCH_LOOK_SENSITIVITY);
  }

  /** The right stick (rad). */
  padLook(dx: number, dy: number): void {
    if (this.active) this.turn(dx, dy);
  }

  private turn(dx: number, dy: number): void {
    this.yaw -= dx;
    if (this.reach === null) this.pitch = clamp(this.pitch + dy, MIN_PITCH, MAX_PITCH);
    else this.reach = clamp(this.reach - dy * REACH_PER_RADIAN, ...this.reachRange);
  }

  /** To the gamepad, or back to the keys and the mouse (which has to be caught again; if it can't be, the game pauses). */
  setPad(on: boolean): void {
    if (this.byPad === on) return;
    this.byPad = on;
    if (on || this.mode === 'touch' || !this.active || document.pointerLockElement) return;
    this.setMove(0, 0);
    Promise.resolve(this.dom.requestPointerLock()).catch(() => this.setActive(false));
  }

  setTouchTrigger(down: boolean): void {
    this.touchTrigger = down;
  }

  private setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.mouseDown = this.touchTrigger = false;
      this.moveInput.x = this.moveInput.y = 0;
      this.velocity.set(0, 0, 0); // (or the hero slides on when the game resumes)
    }
    this.onActiveChange?.(active);
  }

  /** Horizontal direction the camera looks. */
  aimDirection(out: THREE.Vector3): THREE.Vector3 {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  /** Turn to face a shot for a moment, and play the bow animation (`several` arrows at once: the bow held level). */
  faceShot(dir: THREE.Vector3, several = false): void {
    this.face(dir);
    this.elf.shoot(several);
  }

  /** Turn to face `dir` for a moment (a skill). */
  face(dir: THREE.Vector3): void {
    this.aimFacing = Math.atan2(dir.x, dir.z);
    this.aimTimer = AIM_HOLD;
  }

  /** Slowed (e.g. by a water bolt): walk at `factor` of normal speed for `seconds`. */
  slow(seconds: number, factor: number): void {
    if (this.sure) return;
    this.slowTimer = Math.max(this.slowTimer, seconds);
    this.slowFactor = Math.min(this.slowTimer > 0 ? this.slowFactor : 1, factor);
  }

  /** Nothing slows him (the Snow Boots). */
  sure = false;

  /** Share of the speed left when wading (1 on land). */
  wade = 1;

  /** What else ails the hero (AIL bits), for how they carry themselves. */
  ail = 0;

  get slowed(): boolean {
    return this.slowTimer > 0;
  }

  knockback(dirX: number, dirZ: number, strength: number): void {
    this.knock.set(dirX * strength, 0, dirZ * strength);
    this.elf.flinch(dirX, dirZ);
  }

  spawn(x: number, z: number, yaw: number): void {
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    this.yaw = yaw;
    this.facing = yaw + Math.PI;
    this.aimTimer = 0;
    this.thrust = null;
    this.rope = this.stepping = this.scaling = this.vaulting = null;
    this.against = 0;
    if (this.tiltWas !== null) this.pitch = this.tiltWas;
    this.tiltWas = null;
    this.elf.setClimb(0, 0);
    this.sunk = 0;
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.cameraDistance = this.distance;
    this.headway = 1;
    this.update(0, false);
  }

  /** How much of the wished-for speed the walls let through (0 … 1). */
  private headway = 1;

  /** Hanging on the rope: no steps, no walls; the camera goes round to see him from outside, over his shoulder. */
  private hang(dt: number, r: Climb): void {
    this.position.set(r.x, 0, r.z);
    this.sunk = -r.y;
    this.velocity.set(0, 0, 0);
    this.facing += angleDelta(this.facing, r.yaw) * (1 - Math.exp(-9 * dt));
    this.elf.group.position.set(r.x, r.y, r.z);
    this.elf.group.rotation.set(0, this.facing, 0);
    this.elf.setClimb(r.hold, r.reach, r.on, r.high);
    Object.assign(this.motion, { speed: r.on === 'door' || r.on === 'hatch' || r.over || (r.on === 'ladder' && !r.hold) ? 0 : this.vaulting ? VAULT.far / VAULT.time : 2, moveYaw: this.facing, facing: this.facing, aiming: false, dashing: false });
    this.elf.update(dt, this.motion);
    if (this.scaling || this.vaulting) {
      this.updateCamera(dt);
      return;
    }
    this.tiltWas ??= this.pitch;
    if (r.on === 'ladder' && r.hold) {
      // (From behind him, a little to one side.)
      const k = 1 - Math.exp(-2.6 * dt);
      this.yaw += angleDelta(this.yaw, r.yaw + Math.PI + 0.4) * k;
      this.pitch += (0.4 - this.pitch) * k;
      this.cameraDistance += (Math.min(this.distance, 9) - this.cameraDistance) * k;
    }
    if (r.on === 'door' || r.on === 'hatch') {
      // (Round behind him, to see his hand on it.)
      const k = 1 - Math.exp(-7 * dt);
      this.yaw += angleDelta(this.yaw, r.yaw + Math.PI + clamp(angleDelta(r.yaw + Math.PI, this.yaw), -0.7, 0.7)) * k;
      this.pitch += (Math.min(this.pitch, 0.45) - this.pitch) * k;
    }
    if (r.over) {
      const k = 1 - Math.exp(-2.6 * dt);
      this.yaw += angleDelta(this.yaw, r.yaw + Math.PI + 0.6) * k;
      this.pitch += (0.3 - this.pitch) * k;
      this.cameraDistance += (Math.min(this.distance, 9) - this.cameraDistance) * k;
    }
    this.target.copy(this.position).y += LOOK_HEIGHT - Math.min(this.sunk, 7.5);
    this.pointCamera();
  }

  /** Which way the keys or the joystick say to go (`steer`). */
  private wish(k: ReadonlySet<string>): { wx: number; wz: number; wlen: number; magnitude: number } {
    // Input relative to the camera's yaw.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let fwd = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown'));
    let strafe = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft'));
    let magnitude = 1;
    if (!fwd && !strafe && k !== NO_KEYS) {
      // Analog touch joystick.
      fwd = this.moveInput.y;
      strafe = this.moveInput.x;
      magnitude = Math.hypot(fwd, strafe);
    }
    const wx = -sin * fwd + cos * strafe;
    const wz = -cos * fwd - sin * strafe;
    const wlen = Math.hypot(wx, wz);

    this.steer.x = wlen > 0 ? wx / wlen : 0;
    this.steer.z = wlen > 0 ? wz / wlen : 0;
    return { wx, wz, wlen, magnitude };
  }

  update(dt: number, controlling: boolean): void {
    if (this.stepping) this.step(dt);
    if (this.scaling) {
      this.wish(controlling ? this.keys : NO_KEYS);
      this.scale(dt);
    }
    if (this.vaulting) this.vault(dt);
    if (this.rope) {
      this.hang(dt, this.rope);
      return;
    }
    const k = controlling ? this.keys : NO_KEYS;
    this.aimTimer = Math.max(0, this.aimTimer - dt);
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.slowTimer === 0) this.slowFactor = 1;

    const { wx, wz, wlen, magnitude } = this.wish(k);

    const thrust = this.thrust;
    if (thrust) {
      // (The last step only goes what's left, so it lands where it should.)
      this.velocity.set(thrust.x, 0, thrust.z).multiplyScalar(dt > 0 ? thrust.speed * Math.min(1, thrust.t / dt) : 0);
    } else {
      const slow = this.slowTimer > 0 ? this.slowFactor : 1;
      const speed = wlen > 0 ? (WALK_SPEED * this.speedScale * this.wade * magnitude * slow) / wlen : 0;
      const blend = 1 - Math.exp(-(wlen > 0 ? START_RATE : STOP_RATE) * dt);
      this.velocity.x += (wx * speed - this.velocity.x) * blend;
      this.velocity.z += (wz * speed - this.velocity.z) * blend;
    }

    const pos = this.position;
    const was = { x: pos.x, z: pos.z };
    const [knockX, knockZ] = [this.knock.x * dt, this.knock.z * dt];
    const [fromX, fromZ] = [pos.x + knockX, pos.z + knockZ];
    const [goX, goZ] = [(this.velocity.x + this.knock.x) * dt, (this.velocity.z + this.knock.z) * dt];
    if (!thrust?.rolls) {
      pos.x += goX;
      pos.z += goZ;
    } else if (!rollAmong(pos, RADIUS, goX, goZ, this.arena.bodies?.(pos) ?? [])) thrust.speed = 0; // (he ends his roll where he is)
    this.knock.multiplyScalar(Math.exp(-9 * dt));
    if (thrust && (thrust.t -= dt) <= 1e-6) {
      this.landed = !!thrust.drop;
      this.thrust = null;
      this.velocity.multiplyScalar(0.3);
    }
    this.overLogs();
    if (!this.thrust) for (const o of this.arena.bodies?.(pos) ?? []) partBodies(pos, RADIUS, o, dt);
    if (!this.thrust?.hop) pushOutOfCircles(pos, RADIUS, this.arena.obstacles); // (a leap clears rocks and pits)
    const over = !!thrust?.drop;
    clampToArena(pos, RADIUS, over);
    if (!over) keepSide(pos, was);
    // Off the upper storey: down in a jump.
    const { storey } = walkMap();
    const off = over ? null : stepsOff(storey, pos, this.velocity.x, this.velocity.z, RADIUS);
    if (off && this.payJump(true)) {
      this.launch(off.x, off.z, JUMP.far, JUMP.time, JUMP.arc);
      this.thrust!.drop = raised(storey, pos.x, pos.z);
      this.jumped = true;
      this.knock.set(0, 0, 0);
    }
    this.upCliffs(dt);
    if (!this.scaling) this.overRocks(dt);

    // Face the last shot briefly, otherwise the direction of travel.
    const groundSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const aiming = this.aimTimer > 0;
    let want = this.facing;
    if (aiming) want = this.aimFacing;
    else if (groundSpeed > 0.5) want = Math.atan2(this.velocity.x, this.velocity.z);
    const step = TURN_RATE * (aiming ? 2 : 1) * dt;
    this.facing += clamp(angleDelta(this.facing, want), -step, step);

    const g = this.elf.group;
    g.position.copy(pos).y = this.hop - this.sunk;
    g.rotation.set(Math.min(0.9, this.sunk * 0.12), this.facing, 0);
    const m = this.motion;
    // The legs go as fast as the hero really gets on: against a wall they slow down and stop.
    const share = dt > 0 && groundSpeed > 0.3 ? ((pos.x - fromX) * this.velocity.x + (pos.z - fromZ) * this.velocity.z) / (groundSpeed * groundSpeed * dt) : 1;
    this.headway += (clamp(share, 0, 1) - this.headway) * (1 - Math.exp(-18 * dt));
    m.speed = Math.min(groundSpeed * this.headway, WALK_SPEED * this.speedScale);
    m.moveYaw = groundSpeed > 0.3 ? Math.atan2(this.velocity.x, this.velocity.z) : this.facing;
    m.facing = this.facing;
    m.aiming = aiming;
    m.dashing = !!this.thrust?.lean;
    m.ail = this.ail | (this.slowed ? AIL.slowed : 0);
    this.elf.update(dt, m);

    this.updateCamera(dt);
  }

  private updateCamera(dt: number): void {
    this.target.copy(this.position).y += LOOK_HEIGHT;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp;
    const dy = Math.sin(this.pitch);
    const dz = Math.cos(this.yaw) * cp;

    // Don't let the walls block the view: pull in if the camera would end up behind a wall
    // (outside the arena and below the wall top). Ease back out afterwards.
    const { wallHeight, water, drop } = this.arena;
    let allowed = this.distance;
    const up = raised(walkMap().storey, this.position.x, this.position.z) + this.gliding;
    const ground = landAt(this.position.x, this.position.z) + this.gliding;
    // (In a passage too narrow to stand back in, the rock between them fades instead.)
    const narrow = !!this.arena.narrow?.(this.position.x, this.position.z);
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      const d = (this.distance * i) / steps;
      const x = this.target.x + dx * d;
      const y = this.target.y + dy * d;
      const z = this.target.z + dz * d;
      const wet = !!water?.(x, z);
      const outside = !wet && !drop?.(x, z) && !insideArena(x, z, 0.5);
      // (Nor a hill between it and the hero. The storey above the hero doesn't count: it fades. So do the walls beside one who's up there.)
      const there = raised(walkMap().storey, x, z);
      const over = Math.max(0, there - up);
      if ((outside && !narrow && y + up < wallHeight + (up > 1 ? 0 : there) + 0.5) || y < (wet ? riverAt() : landAt(x, z) - over) - ground + 0.9) {
        allowed = Math.max(2.5, (this.distance * (i - 1)) / steps);
        break;
      }
    }
    this.cameraDistance =
      allowed < this.cameraDistance || dt === 0
        ? allowed
        : this.cameraDistance + (allowed - this.cameraDistance) * (1 - Math.exp(-3 * dt));

    this.pointCamera();
  }

  /** Puts the camera its distance from what it looks at, the way it's turned. */
  private pointCamera(): void {
    const [d, cp] = [this.cameraDistance, Math.cos(this.pitch)];
    this.camera.position.set(this.target.x + Math.sin(this.yaw) * cp * d, this.target.y + Math.sin(this.pitch) * d, this.target.z + Math.cos(this.yaw) * cp * d);
    this.camera.lookAt(this.target);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
