import { keepOn } from '../../world/bridge';
import { ico } from '../../icons';
import * as THREE from 'three';
import { type Enemy } from '../enemies';
import { keyLabel } from '../abilities';
import { scaledDamage } from '../difficulty';
import { NUMBER_CODES } from '../numbers';
import { walkMap, outOfReach } from '../combat';
import { ELEMENT_COLOR, SPELLBOOK, isArea, isEnchant, manaCost, type SpellKey } from '../spells';
import { inSwing } from '../heroes';
import { Animal } from '../pack';
import { Turret } from '../turrets';
import { CARRIES, KITS, SKILLS, SKILL_VALUES, blastRadius, blinkDistance, wildBloodRegen, type SkillId } from '../skills';
import { MOVES, type Move } from '../../player/moves';
import { afterFirstHit, LOOK_RIVET } from '../arrows';
import { q } from '../../net/snapshot';
import type { Game } from '../Game';
import { PLAYER_RADIUS, type Volley, ONE_ARROW } from './shared';

/** The heroes’ skills at work (skills.ts has their numbers): stamina and reserve moves, the Gnome Warrior’s and Mechanic’s ways, the Beast Master’s animals. */
export class Skills {
  private readonly g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  /** Double Shot: charged shots left. */
  doubleShots = 0;
  /** Bågskytt under way: arrows left, seconds to the next, how many fly at once, and who at. */
  burst: { left: number; t: number; volley: Volley; target: Enemy } | null = null;
  /** A leap in the air (its level), or a shield charge and whoever it carries. */
  private leaping = 0;
  private charge: { x: number; z: number; carried: Map<Enemy, { ahead: number; side: number }>; struck: Set<Enemy> } | null = null;
  /** Seconds left of hitting harder after a charge, and of Rampage. */
  momentum = 0;
  rampage = 0;
  /** Cracks running through the ground (Ground Slam): `at` metres along so far (negative: the axe is still in the air). */
  private cracks: { x: number; z: number; dx: number; dz: number; at: number; far: number; rank: number; hit: Set<Enemy> }[] = [];
  /** Thick Armour: hits felt lately, and seconds until they're forgotten. */
  private hardened = 0;
  private hardLeft = 0;
  robotHealth = 0;
  /** Spell in Reserve: what's kept (first in, first out), and is its aiming circle up? */
  stored: SpellKey[] = [];
  risen = 0;
  /** The step a skill's blow last sent lightning on. */
  private chainedAt = -1;

  // ── The heroes' skills (skills.ts) ──────────────────────────────────────────────────────────

  /** Uses a skill from the hero's kit, if it's learned, ready and affordable. */
  useSkill(id: SkillId): void {
    const def = SKILLS[id];
    const rank = this.g.leveling.rank(id);
    const grey = 0x9a9a9a;
    if (def.kind === 'passive') return;
    if (!rank) {
      this.g.hud.toast(`${def.icon} ${def.name} isn’t learned yet`, grey);
      return;
    }
    if (this.g.charging && id !== 'roll' && id !== 'blink') {
      if (this.g.magic.castHint <= 0) this.g.hud.toast('✦ Hands full of magic', grey); // (getting out of the way is fine)
      this.g.magic.castHint = 1.5;
      return;
    }
    if (id === 'reserve') {
      this.useReserve(rank - 1);
      return;
    }
    if (this.g.cooldowns.of(id) > 0 || this.g.player.busy || (this.g.phase === 'ready' && !this.g.practice && id !== 'roll')) return;
    const free = id === 'leap' && this.rampage > 0;
    if (!free && this.g.resources.stamina < def.cost) {
      this.g.hud.toast(`${ico('items/stamina')} Not enough stamina`, grey);
      return;
    }
    const { x, z } = this.g.player.position;
    if (!this.startSkill(id, rank - 1)) return;
    if (CARRIES.includes(id)) this.g.adrenaline.dodge(x, z);
    this.g.lessons?.did('skill');
    if (!free) this.g.resources.spendStamina(def.cost);
    this.g.cooldowns.start(id, def.cooldown[rank - 1]);
    if (id !== 'roll' && id !== 'leap' && id !== 'blink') this.g.hud.toast(`${def.icon} ${def.name}`, 0xffe0a0);
  }

  /** A skill's animation, on both screens. */
  act(move: Move): void {
    this.g.elf.act(move);
    this.g.events.push({ e: 'move', k: MOVES.indexOf(move) });
  }

  /** Begins skill `id` at level index `r`; false if it can't be done now (nothing is paid). */
  private startSkill(id: SkillId, r: number): boolean {
    const p = this.g.player.position;
    const V = SKILL_VALUES;
    switch (id) {
      case 'roll':
        this.g.player.dash(V.roll.distance[r], V.roll.time, false);
        this.act('Roll');
        this.g.sfx.whoosh();
        this.dust(p.x, p.z, 10);
        if (r === 3) {
          this.g.quickShot = true;
          this.g.fireCooldown = 0;
        }
        return true;
      case 'blink': {
        const from = { x: p.x, z: p.z };
        const v = this.g.player.motion;
        const dir = v.speed > 0.5 ? { x: Math.sin(v.moveYaw), z: Math.cos(v.moveYaw) } : this.g.player.aimDirection(this.g.aim);
        const go = blinkDistance(V.blink.distance[r], (d) => walkMap().raycast(p.x, p.z, p.x + dir.x * d, p.z + dir.z * d, 0.6) === null, (d) => !this.g.dungeon.obstacles.some((o) => Math.hypot(o.x - p.x - dir.x * d, o.z - p.z - dir.z * d) < o.radius + PLAYER_RADIUS + 0.05));
        if (go < 1) {
          this.g.hud.toast('No room to blink that way', 0x9a9a9a);
          return false;
        }
        p.set(p.x + dir.x * go, 0, p.z + dir.z * go); // the camera glides after
        this.g.magicFx.blink(from.x, from.z, p.x, p.z);
        this.g.events.push({ e: 'blink', x: q(from.x), z: q(from.z), x2: q(p.x), z2: q(p.z) });
        this.g.sfx.blink();
        this.g.invulnerable = Math.max(this.g.invulnerable, V.blink.safe[r]);
        this.risen = Math.max(this.risen, V.blink.safe[r]);
        return true;
      }
      case 'doubleshot':
        if (!this.needsBow()) return false;
        this.doubleShots = V.doubleshot.shots;
        this.g.showDoubleShots();
        this.act('Nock');
        this.g.effects.burst(p.x, 1.3, p.z, new THREE.Color(0xffd36b), 16, 4, 0.1);
        this.g.sfx.powerUp();
        return true;
      case 'bagskytt': {
        if (!this.needsBow()) return false;
        const { foe } = this.g.aimedSpot(V.bagskytt.range, 0);
        if (!foe) {
          this.g.hud.toast('No foe in your sights', 0x9a9a9a);
          return false;
        }
        // (Double Shot, if it's on, goes into every arrow of the burst and is used up.)
        const volley = this.doubleShots > 0 ? this.g.doubleVolley() : ONE_ARROW;
        this.doubleShots = 0;
        this.g.showDoubleShots();
        this.act('Volley');
        this.burst = { left: V.bagskytt.arrows, t: 0, volley: { ...volley, spread: 0 }, target: foe };
        this.g.magic.spellFx(p.x, p.z, 0xffe9a8, 1.6, 22);
        return true;
      }
      case 'sweep': {
        const dir = this.g.player.aimDirection(this.g.aim).clone();
        const reach = (this.g.attack().range ?? 3) + V.sweep.reach;
        this.g.player.face(dir);
        this.act(r === 3 ? 'Spin' : 'Sweep');
        for (const s of this.inArc(dir, reach, V.sweep.arc[r])) this.strikeFoe(s, V.sweep.damage[r]);
        this.slash(dir, reach, V.sweep.arc[r], 0xbfe0ff);
        this.g.sfx.whoosh();
        this.g.shake = Math.max(this.g.shake, 0.18);
        return true;
      }
      case 'bash': {
        const dir = this.g.player.aimDirection(this.g.aim).clone();
        const foe = this.inArc(dir, V.bash.reach, 1.2)[0];
        if (!foe) {
          this.g.hud.toast('No foe in reach', 0x9a9a9a);
          return false;
        }
        dir.set(foe.x - p.x, 0, foe.z - p.z).normalize();
        this.g.player.face(dir);
        this.act('Bash');
        this.strikeFoe(foe, V.bash.damage);
        foe.stun(V.bash.stun[r]);
        if (V.bash.shove[r]) foe.shove(dir.x, dir.z, V.bash.shove[r]);
        this.g.magic.spellFx(foe.x, foe.z, 0xffe08a, foe.radius + 0.6, 20);
        this.g.sfx.clang();
        this.g.shake = Math.max(this.g.shake, 0.2);
        return true;
      }
      case 'shieldcharge': {
        const dir = this.g.player.aimDirection(this.g.aim).clone();
        const c = V.shieldcharge;
        const t = walkMap().raycast(p.x, p.z, p.x + dir.x * c.distance, p.z + dir.z * c.distance, 0.6) ?? 1;
        this.charge = { x: dir.x, z: dir.z, carried: new Map(), struck: new Set() };
        this.g.player.launch(dir.x, dir.z, Math.max(1, c.distance * t), Math.max(0.15, c.time * t));
        this.act('Charge');
        this.g.sfx.wave();
        return true;
      }
      case 'leap': {
        const range = V.leap.distance[r];
        const at = this.g.aimedSpot(range + 1.5, range);
        const dx = at.x - p.x;
        const dz = at.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const dir = this.g.player.aimDirection(this.g.aim);
        // Down in front of a foe rather than on top of it.
        const go = Math.max(0.4, Math.min(range, at.foe ? d - at.foe.radius - 0.8 : d));
        this.leaping = r + 1;
        this.g.player.launch(d > 0.5 ? dx / d : dir.x, d > 0.5 ? dz / d : dir.z, go, V.leap.time, V.leap.height);
        this.act('Leap');
        this.g.sfx.whoosh();
        this.dust(p.x, p.z, 8);
        return true;
      }
      case 'roar': {
        const R = V.roar;
        this.act('Roar');
        for (const s of this.g.enemies.all) {
          if (!s.alive || s.hidden || s.inert || Math.hypot(s.x - p.x, s.z - p.z) > R.radius[r] + s.radius) continue;
          this.g.enemies.wake(s);
          if (s.bossName) {
            this.g.enemies.weaken(s, R.weaken, R.weakSeconds);
            continue;
          }
          const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
          s.shove((s.x - p.x) / d, (s.z - p.z) / d, R.push);
          s.scare(R.seconds[r]);
        }
        this.g.magic.spellFx(p.x, p.z, 0xff9a5a, R.radius[r], 26);
        this.g.sfx.howl();
        this.g.shake = Math.max(this.g.shake, 0.35);
        return true;
      }
      case 'manablast':
        return this.blastMana(r);
      case 'bear':
        this.act('Roar');
        this.summonBear(r);
        return true;
      case 'wildroar': {
        const bear = this.g.bearLeft > 0;
        if (!bear && !this.g.pack.standing.length) {
          this.g.hud.toast(`${ico('skills/wildroar')} No animals to call`, 0x9a9a9a);
          return false;
        }
        this.act('Roar');
        this.g.pack.roar(r);
        if (bear) this.g.heal(this.g.maxHealth * V.wildroar.heal[r]);
        this.roarAt(p.x, p.z, 7, 0xffa53a);
        for (const a of this.g.pack.standing) this.g.magic.spellFx(a.x, a.z, 0x7dff8a, a.radius + 0.6, 12);
        this.g.shake = Math.max(this.g.shake, 0.2);
        return true;
      }
      case 'werebear':
        this.turnBear(true);
        return true;
      case 'quake': {
        const dir = this.g.player.aimDirection(this.g.aim).clone();
        const Q = V.quake;
        this.g.player.face(dir);
        this.act('Quake');
        this.g.sfx.whoosh();
        const far = Q.length[r] * (walkMap().raycast(p.x, p.z, p.x + dir.x * Q.length[r], p.z + dir.z * Q.length[r], 0.3) ?? 1);
        this.cracks.push({ x: p.x, z: p.z, dx: dir.x, dz: dir.z, at: -Q.windup * Q.speed, far, rank: r, hit: new Set() });
        return true;
      }
      case 'mountainking':
        this.setKing(true, r);
        return true;
      case 'turret': {
        const at = this.spotBeside(1.8, 0.7);
        this.act('Build');
        const t = this.g.turrets.build(r, at, this.g.player.facing);
        this.g.magic.spellFx(t.x, t.z, 0xffb347, 1.1, 16);
        this.dust(t.x, t.z, 8);
        this.g.sfx.clang();
        return true;
      }
      case 'steamblast':
        this.ventSteam(r);
        return true;
      case 'steamrobot':
        this.setRobot(true);
        return true;
      case 'rampage':
        this.rampage = V.rampage.seconds;
        this.g.cooldowns.cut('leap');
        this.act('Roar');
        this.g.magic.spellFx(p.x, p.z, 0xff4a3a, 2.4, 34);
        this.g.sfx.wave();
        return true;
      default:
        return false;
    }
  }

  /** Mana Blast: all the mana there is, out in one burst. */
  private blastMana(r: number): boolean {
    const V = SKILL_VALUES.manablast;
    const p = this.g.player.position;
    const mana = Math.floor(this.g.resources.mana);
    if (mana < V.least) {
      this.g.hud.toast(`✦ Needs at least ${V.least} mana`, 0x8fd0ff);
      return false;
    }
    const radius = blastRadius(mana);
    const foes = this.g.magic.foesAround(radius);
    if (!foes.length) {
      this.g.hud.toast(`${ico('skills/manablast')} No monster close enough`, 0x9ab8ff);
      return false;
    }
    this.g.resources.spendMana(this.g.resources.mana);
    this.act('Roar');
    this.g.magicFx.manaBlast(p.x, p.z, radius);
    this.g.events.push({ e: 'manablast', x: q(p.x), z: q(p.z), r: q(radius) });
    this.g.sfx.manaBlast();
    this.g.shake = Math.max(this.g.shake, 0.75);
    for (const s of foes) {
      this.g.enemies.wake(s);
      this.g.damage(s, 0, 0, mana * V.damage[r], true, 'pure'); // (no direction: a shield in front doesn't help)
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      if (s.alive && !s.bossName) s.shove((s.x - p.x) / d, (s.z - p.z) / d, V.push);
    }
    return true;
  }

  /** Spell in Reserve: with letters typed, keeps that spell; without, casts the one kept first. */
  private useReserve(r: number): void {
    const V = SKILL_VALUES.reserve;
    const def = SKILLS.reserve;
    const grey = 0x9a9a9a;
    const key = keyLabel(this.g.hud.actionBar.keys[KITS[this.g.heroClass].indexOf('reserve')]);
    if (this.g.panelOpen || this.g.phase === 'transition' || this.g.phase === 'shop') return;
    if (!this.g.magic.letters) {
      if (this.stored.length) this.release();
      else this.g.hud.toast(this.g.mode === 'touch' ? `${def.icon} Type a spell first, then tap this` : `${def.icon} Type a spell first, then press ${key}`, grey);
      return;
    }
    const k = this.g.spellbook.match(this.g.magic.letters);
    if (!k) {
      this.g.magic.cast(); // (it fizzles)
      return;
    }
    const d = SPELLBOOK[k];
    if (isEnchant(k)) {
      this.g.hud.toast(`${d.icon} Enchantments can’t be kept: cast it`, grey);
      return;
    }
    if (this.stored.length >= V.holds[r]) {
      this.g.hud.toast(`${def.icon} Already keeping ${this.stored.map((o) => SPELLBOOK[o].name).join(' and ')}`, grey);
      return;
    }
    const wait = this.g.cooldowns.of('reserve');
    if (wait > 0) {
      this.g.hud.toast(`${def.icon} Ready in ${Math.ceil(wait)} s`, grey);
      return;
    }
    if (this.g.resources.stamina < def.cost) {
      this.g.hud.toast(`${ico('items/stamina')} Not enough stamina`, grey);
      return;
    }
    if (!this.g.resources.spendMana(Math.round(manaCost(k, this.g.spellbook.power(k)) * (1 - V.saves[r])))) {
      this.g.hud.toast('✦ Not enough mana', 0x8fd0ff);
      return;
    }
    this.g.resources.spendStamina(def.cost);
    this.g.cooldowns.start('reserve', def.cooldown[r]);
    this.stored.push(k);
    this.showStored();
    this.g.magic.clearLetters();
    const p = this.g.player.position;
    this.g.magic.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], 0, 14);
    this.g.hud.toast(`${d.icon} ${d.name} kept`, ELEMENT_COLOR[d.element]);
    this.g.sfx.book();
  }

  /** Casts the spell kept first (one for an area: its circle first, then again to send it). */
  release(): void {
    const k = this.stored[0];
    if (!k || (this.g.phase === 'ready' && !this.g.practice)) return;
    if (isArea(k) && this.g.player.reach === null) {
      this.g.magic.aimSpell(k);
      this.g.magic.aimingStored = true;
      this.g.magic.touched = null;
      return;
    }
    if (!this.g.magic.letGo(k, true)) return;
    this.stored.shift();
    this.showStored();
  }

  /** The spells kept, on their skill's button and circling the hero. */
  showStored(): void {
    this.g.hud.actionBar.setSlotHeld(KITS[this.g.heroClass].indexOf('reserve'), this.stored.map((k) => SPELLBOOK[k].icon));
    this.g.elf.setKept(this.storedColors);
  }

  get storedColors(): number[] {
    return this.stored.map((k) => ELEMENT_COLOR[SPELLBOOK[k].element]);
  }

  private needsBow(): boolean {
    if (this.g.attack().kind === 'arrow') return true;
    this.g.hud.toast('🏹 That takes a bow', 0x9a9a9a);
    return false;
  }

  /** Foes within `reach` and the arc (half-angle) round `dir`, nearest first. */
  private inArc(dir: { x: number; z: number }, reach: number, arc: number): Enemy[] {
    const p = this.g.player.position;
    return this.g.enemies.all
      .filter((s) => s.alive && !s.hidden && inSwing(p.x, p.z, dir.x, dir.z, reach, arc, s) && !outOfReach(p, s))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  }

  /** A skill's blow: `share` times a normal hit with the weapon in hand. */
  private strikeFoe(s: Enemy, share: number): void {
    const p = this.g.player.position;
    const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
    this.g.enemies.wake(s);
    const base = this.g.arrowDamage() * share;
    this.g.damage(s, (s.x - p.x) / d, (s.z - p.z) / d, base, true);
    // The enchantment goes with the weapon (lightning leaps once a blow, however many it strikes).
    const bits = this.chainedAt === this.g.steps ? afterFirstHit(this.g.magic.enchantBits) : this.g.magic.enchantBits;
    this.chainedAt = this.g.steps;
    if (bits) this.g.magic.enchantHit(s, (s.x - p.x) / d, (s.z - p.z) / d, base, bits);
    this.g.magic.overchargeHit(s, base);
  }

  /** Sparks along a wide swing. */
  slash(dir: { x: number; z: number }, reach: number, arc: number, color: number): void {
    const p = this.g.player.position;
    const n = Math.round(arc * 5);
    for (let k = -n; k <= n; k++) {
      const a = Math.atan2(dir.x, dir.z) + (k / n) * arc;
      this.g.effects.burst(p.x + Math.sin(a) * reach * 0.85, 1.1, p.z + Math.cos(a) * reach * 0.85, new THREE.Color(color), 3, 2, 0.09);
    }
    this.g.events.push({ e: 'ring', x: q(p.x), z: q(p.z), r: reach, c: color });
  }

  private dust(x: number, z: number, n: number): void {
    this.g.effects.burst(x, 0.2, z, new THREE.Color(0xc8b48c), n, 3, 0.12);
  }

  /** Whatever the skills have going: the burst, the leap, the charge, what wears off. */
  updateSkills(dt: number): void {
    this.momentum = Math.max(0, this.momentum - dt);
    this.rampage = Math.max(0, this.rampage - dt);
    this.g.elf.setAura(this.auraColor);
    const boss = this.g.enemies.boss;
    if (this.rampage > 0 && boss?.alive && !this.g.enemies.isAsleep(boss)) this.g.cooldowns.cut('leap', SKILL_VALUES.rampage.bossLeap);
    const regen = wildBloodRegen(this.g.leveling.rank('wildblood'), this.g.health, this.g.maxHealth) * dt;
    if (regen > 0 && this.g.phase !== 'transition') {
      const before = Math.floor(this.g.health);
      this.g.health = Math.min(this.g.maxHealth, this.g.health + regen);
      if (Math.floor(this.g.health) !== before) this.g.hud.setHealth(this.g.health);
    }
    if (this.burst) this.updateBurst(dt);
    if (this.charge) this.updateCharge();
    this.updateGnome(dt);
    if (this.leaping && !this.g.player.dashing) this.land();
  }

  get auraColor(): number {
    return this.g.kingLeft > 2 || (this.g.kingLeft > 0 && Math.floor(this.g.kingLeft * 5) % 2 === 0) ? 0xffc64a : this.g.robotLeft > 2 || (this.g.robotLeft > 0 && Math.floor(this.g.robotLeft * 5) % 2 === 0) ? 0x4fe0ee : this.rampage > 0 ? 0xff3a24 : this.momentum > 0 ? 0xffd36b : this.g.magic.overLeft > 0 ? ELEMENT_COLOR.electric : this.g.magic.haste ? ELEMENT_COLOR.air : this.g.bearLeft > 2 || (this.g.bearLeft > 0 && Math.floor(this.g.bearLeft * 5) % 2 === 0) ? 0xffa53a : 0; // (the werebear's flickers as it runs out)
  }

  /** Bågskytt: the next arrow, at the same foe while it stands, then at the nearest other. */
  private updateBurst(dt: number): void {
    const b = this.burst!;
    b.t -= dt;
    if (b.t > 0) return;
    const p = this.g.player.position;
    if (!b.target.alive || b.target.hidden) {
      const from = b.target;
      const next = this.g.enemies.all
        .filter((s) => s.alive && !s.hidden && !s.inert && Math.hypot(s.x - p.x, s.z - p.z) <= SKILL_VALUES.bagskytt.range && walkMap().lineOfSight(p, s))
        .sort((a, c) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(c.x - from.x, c.z - from.z))[0];
      if (!next) {
        this.burst = null;
        return;
      }
      b.target = next;
    }
    const dir = this.g.aim.set(b.target.x - p.x, 0, b.target.z - p.z).normalize();
    this.g.player.faceShot(dir, b.volley.arrows > 1);
    this.g.loose(dir, b.volley, { pierce: this.g.powers.has('pierce'), enchant: this.g.magic.enchantBits, head: this.g.headshotChance() * SKILL_VALUES.bagskytt.chance });
    this.g.effects.burst(p.x + dir.x, 1.3, p.z + dir.z, new THREE.Color(0xffe9a8), 6, 3, 0.07);
    this.g.sfx.twang();
    this.g.events.push({ e: 'twang' });
    b.t += SKILL_VALUES.bagskytt.every;
    if (--b.left <= 0) this.burst = null;
  }

  /** Shield Charge: gathers foes up in front and drives them along; at the end, the slam. */
  private updateCharge(): void {
    const c = this.charge!;
    const V = SKILL_VALUES.shieldcharge;
    const p = this.g.player.position;
    for (const s of this.g.enemies.all) {
      if (!s.alive || s.hidden || s.inert || c.carried.has(s) || c.struck.has(s)) continue;
      const dx = s.x - p.x;
      const dz = s.z - p.z;
      const ahead = dx * c.x + dz * c.z;
      const side = dx * c.z - dz * c.x;
      if (ahead < -0.4 || ahead > V.reach + s.radius || Math.abs(side) > V.reach * 0.75 + s.radius) continue;
      this.g.enemies.wake(s);
      this.g.effects.burst(s.x, 1, s.z, new THREE.Color(0xffe9a8), 8, 4, 0.1);
      this.g.sfx.clang();
      if (s.bossName) c.struck.add(s); // too big to carry: only the slam
      else c.carried.set(s, { ahead: s.radius + 0.9, side: side * 0.6 });
    }
    for (const [s, at] of c.carried) {
      if (!s.alive) continue;
      s.stun(0.25);
      s.setPosition(p.x + c.x * at.ahead + c.z * at.side, p.z + c.z * at.ahead - c.x * at.side);
    }
    if (Math.random() < 0.5) this.dust(p.x - c.x * 0.6, p.z - c.z * 0.6, 3);
    if (this.g.player.busy) return;
    this.charge = null;
    const x = p.x + c.x * 1.4;
    const z = p.z + c.z * 1.4;
    for (const s of [...c.carried.keys(), ...c.struck]) {
      if (!s.alive) continue;
      this.strikeFoe(s, V.damage);
      s.stun(V.stun);
    }
    this.momentum = V.buffSeconds;
    this.g.magic.spellFx(x, z, 0xffd36b, 3, 40);
    this.g.sfx.land();
    this.g.sfx.burst();
    this.g.shake = Math.max(this.g.shake, 0.5);
    this.act('Slam');
  }

  // ── The Gnome Warrior ───────────────────────────────────────────────────────────────────────

  /** The share of damage Thick Armour takes away now. */
  get thickArmour(): number {
    const r = this.g.leveling.rank('thickarmour');
    return r ? SKILL_VALUES.thickarmour.each[r - 1] * this.hardened : 0;
  }

  /** A hit taken: Thick Armour is thicker for the next one. */
  harden(): void {
    if (!this.g.leveling.rank('thickarmour')) return;
    const V = SKILL_VALUES.thickarmour;
    this.hardLeft = V.seconds;
    if (this.hardened >= V.most) return;
    this.hardened++;
    this.showHardened();
    const p = this.g.player.position;
    this.g.effects.burst(p.x, 1, p.z, new THREE.Color(0xc3c1cd), 8, 3, 0.08);
  }

  showHardened(): void {
    if (this.g.heroClass === 'gnomewarrior') this.g.hud.actionBar.setSlotCharges(KITS.gnomewarrior.indexOf('thickarmour'), this.hardened);
  }

  /** Mountain King: a giant, and back. */
  private setKing(on: boolean, rank = 0): void {
    if (on === this.g.kingLeft > 0) return;
    this.g.kingLeft = on ? SKILL_VALUES.mountainking.seconds : 0;
    this.g.kingRank = rank;
    this.g.elf.setGiant(on);
    const p = this.g.player.position;
    if (on) {
      this.act('Roar');
      this.g.fireCooldown = 0;
      this.g.shake = Math.max(this.g.shake, 0.55);
    }
    this.roarAt(p.x, p.z, on ? 5 : 2.4, 0xffc64a, !on);
    this.dust(p.x, p.z, on ? 26 : 12);
  }

  /** The cracks run on, the armour thins, the giant shrinks. */
  private updateGnome(dt: number): void {
    if (this.g.kingLeft > 0) {
      if (this.g.kingLeft <= dt) this.setKing(false);
      else this.g.kingLeft -= dt;
    }
    if (this.hardened && (this.hardLeft -= dt) <= 0) {
      this.hardened = 0;
      this.showHardened();
    }
    const V = SKILL_VALUES.quake;
    for (const c of this.cracks) {
      const before = c.at;
      c.at += V.speed * dt;
      if (c.at < 0) continue;
      if (before < 0) {
        this.g.magicFx.crack(c.x, c.z, Math.atan2(c.dx, c.dz), c.far);
        this.g.events.push({ e: 'crack', x: q(c.x), z: q(c.z), h: q(Math.atan2(c.dx, c.dz)), r: q(c.far) });
        this.dust(c.x + c.dx * 1.2, c.z + c.dz * 1.2, 16);
        this.g.sfx.slam();
        this.g.shake = Math.max(this.g.shake, 0.35);
      }
      for (const s of [...this.g.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || c.hit.has(s)) continue;
        const [x, z] = [s.x - c.x, s.z - c.z];
        const along = x * c.dx + z * c.dz;
        if (along < -s.radius || along > Math.min(c.at, c.far) + s.radius || Math.abs(x * c.dz - z * c.dx) > V.half + s.radius) continue;
        c.hit.add(s);
        this.strikeFoe(s, V.damage[c.rank]);
        if (s.alive) s.stun(V.trip[c.rank]);
      }
    }
    this.cracks = this.cracks.filter((c) => c.at < c.far);
  }

  /** Leaping Chop comes down. */
  private land(): void {
    const V = SKILL_VALUES.leap;
    const r = this.leaping - 1;
    this.leaping = 0;
    const p = this.g.player.position;
    const yaw = this.g.player.facing;
    const x = p.x + Math.sin(yaw) * 0.8;
    const z = p.z + Math.cos(yaw) * 0.8;
    for (const s of [...this.g.enemies.all]) {
      if (!s.alive || s.hidden || Math.hypot(s.x - x, s.z - z) > V.radius + s.radius) continue;
      this.strikeFoe(s, V.damage[r]);
      if (V.stagger[r] && s.alive) s.stun(V.stagger[r]);
    }
    this.g.magic.spellFx(x, z, 0xffb070, V.radius, 26);
    this.dust(x, z, 14);
    this.g.sfx.land();
    this.g.shake = Math.max(this.g.shake, 0.3);
    this.g.invulnerable = Math.max(this.g.invulnerable, 0.15);
  }

  /** Stops everything the skills have going (a new level, run or hero). */
  endSkillEffects(): void {
    this.g.magic.clearLetters();
    this.g.magic.meteors = [];
    this.g.magic.waves = [];
    this.g.magic.storms = [];
    this.g.magic.wet.clear();
    for (const d of this.g.magic.skyDrops) for (const s of d.foes) s.raise(0);
    this.g.magic.skyDrops = [];
    this.g.magic.slams = [];
    for (const w of this.g.magic.rockWalls) this.g.magic.dropWall(w);
    this.g.magic.rockWalls = [];
    for (const s of this.g.magic.stoned.keys()) s.stone = false;
    this.g.magic.stoned.clear();
    this.g.magic.skin = 0;
    this.g.magic.showSkin();
    this.turnBear(false);
    this.g.pack.dismiss();
    this.g.pack.rage = 0;
    this.g.magic.chanceLeft = 0;
    this.risen = 0;
    this.g.magic.showChance();
    this.g.magic.hasteLeft = 0;
    this.g.magic.overLeft = 0;
    this.g.magic.bolts = [];
    this.g.magic.burns.clear();
    this.g.magicFx.clear();
    this.burst = null;
    this.charge = null;
    this.leaping = 0;
    this.momentum = this.rampage = 0;
    this.cracks = [];
    this.hardened = 0;
    this.showHardened();
    this.setKing(false);
    this.setRobot(false);
    this.g.turrets.clear();
    this.g.quickShot = false;
    this.doubleShots = 0;
    this.stored = [];
    this.showStored();
    this.g.elf.setAura(0);
    this.g.showDoubleShots();
  }

  // ── The Beast Master's animals (pack.ts) ────────────────────────────────────────────────────

  /** A roar rolls out of (x, z), on both screens. */
  private roarAt(x: number, z: number, r: number, color: number, quiet = false): void {
    this.g.magicFx.roar(x, z, r, color);
    this.g.events.push({ e: 'roar', x: q(x), z: q(z), r, c: color, ...(quiet ? { q: 1 as const } : {}) });
    if (!quiet) this.g.sfx.bearRoar();
  }

  /** Somewhere `away` metres off with `room` around it: in front, else to a side, else right here. */
  private spotBeside(away: number, room: number): { x: number; z: number } {
    const p = this.g.player.position;
    const dir = this.g.player.aimDirection(this.g.aim);
    const free = (x: number, z: number) => walkMap().raycast(p.x, p.z, x, z, room * 0.67) === null && !this.g.dungeon.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + room) && !this.g.turrets.standing.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + room);
    const spots = [0, 0.8, -0.8, 1.6, -1.6, Math.PI].map((a) => ({ x: p.x + (dir.x * Math.cos(a) + dir.z * Math.sin(a)) * away, z: p.z + (dir.z * Math.cos(a) - dir.x * Math.sin(a)) * away }));
    return spots.find((o) => free(o.x, o.z)) ?? { x: p.x, z: p.z };
  }

  /** Summon Bear: it comes charging up beside the hero. */
  private summonBear(r: number): void {
    const at = this.spotBeside(3, 1.2);
    this.g.pack.summonBear(r, at);
    this.roarAt(at.x, at.z, 4, 0x8fd05a);
    this.dust(at.x, at.z, 24);
    this.g.shake = Math.max(this.g.shake, 0.35);
  }

  /** Werebear: into a bear, and back. */
  private turnBear(on: boolean): void {
    if (on === this.g.bearLeft > 0) return;
    this.g.bearLeft = on ? SKILL_VALUES.werebear.seconds : 0;
    this.g.elf.setBear(on);
    const p = this.g.player.position;
    if (on) {
      this.g.magic.clearLetters();
      this.g.fireCooldown = 0;
      this.roarAt(p.x, p.z, 4.5, 0xffa53a);
      this.g.shake = Math.max(this.g.shake, 0.55);
    } else this.roarAt(p.x, p.z, 2.4, 0xd9b083, true);
    this.g.effects.burst(p.x, 1.4, p.z, new THREE.Color(on ? 0xffb45a : 0xd9b083), 34, 5, 0.15);
    this.g.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: on ? 0xffb45a : 0xd9b083, n: 34 });
  }

  /** Everyone an animal's or the werebear's claws reach. */
  private clawed(x: number, z: number, yaw: number, reach: number, arc: number): Enemy[] {
    return this.g.enemies.all.filter((s) => s.alive && !s.hidden && inSwing(x, z, Math.sin(yaw), Math.cos(yaw), reach, arc, s) && walkMap().lineOfSight({ x, z }, s) && !outOfReach({ x, z }, s));
  }

  showClaws(x: number, z: number, yaw: number, reach: number, arc: number, mine = false): void {
    this.g.magicFx.claws(x, z, yaw, reach, arc, Math.random() < 0.5 ? 1 : -1);
    this.g.sfx.claws();
    this.g.events.push({ e: 'claws', x: q(x), z: q(z), h: q(yaw), r: q(reach), a: q(arc), ...(mine ? { me: 1 as const } : {}) });
  }

  /** The animals: who's there, what they hit, and what monsters do to them. */
  updatePack(dt: number): void {
    const pack = this.g.pack;
    const p = this.g.player.position;
    if (this.g.bearLeft > 0) {
      if (this.g.bearLeft <= dt) this.turnBear(false);
      else this.g.bearLeft -= dt;
    }
    pack.setWolves(this.g.leveling.rank('wolfpack'), p);
    if (this.g.heroClass === 'beastmaster') this.g.hud.actionBar.setSlotCharges(KITS.beastmaster.indexOf('wolfpack'), pack.wolves.filter((w) => w.up).length);
    if (!pack.wolves.length && !pack.bear) return;
    const map = walkMap();
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => map.raycast(a.x, a.z, b.x, b.z, 0.35) === null;
    const quiet = this.g.phase === 'transition' || this.g.phase === 'shop' || (this.g.phase === 'ready' && !this.g.practice);
    // (Not those turned to stone: a bite would break it too soon.)
    const foes = quiet ? [] : this.g.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && !s.stone && !s.calmed && !this.g.enemies.isAsleep(s));
    const obstacles = this.g.dungeon.obstacles.filter((o) => !o.low);
    const blows = pack.update(
      dt,
      { hero: p, foes, obstacles, time: this.g.time, clear, way: (from, r) => this.g.enemies.wayToHero(from.x, from.z, r), keepOn: (a) => keepOn(this.g.level.outpost?.bridge, a) },
      (w) => this.g.magic.spellFx(w.x, w.z, 0x9fc4ff, 1.2, 14),
      (b) => this.roarAt(b.x, b.z, 2.6, 0x8fd05a, true),
    );
    for (const { by, foe } of blows) {
      if (by.kind === 'wolf') {
        if (foe.alive) this.g.damage(foe, foe.x - by.x, foe.z - by.z, this.g.arrowDamage() * SKILL_VALUES.wolfpack.bite, true);
        continue;
      }
      const V = SKILL_VALUES.bear;
      const arc = V.arc[pack.bearRank];
      const reach = by.radius + 2.6;
      const struck = arc ? this.clawed(by.x, by.z, by.yaw, reach, arc) : foe.alive ? [foe] : [];
      this.showClaws(by.x, by.z, by.yaw, reach, arc || 0.45);
      for (const s of struck) this.g.damage(s, s.x - by.x, s.z - by.z, this.g.arrowDamage() * V.damage[pack.bearRank], true);
    }
    this.clash(foes, (s) => pack.lure(s, clear));
  }

  /** Monsters that went for an animal or a turret (`lure`) and reached it. */
  private clash(foes: readonly Enemy[], lure: (s: Enemy) => Animal | Turret | null): void {
    for (const s of foes) {
      if (!s.alive || s.harmless || s.touchDamage <= 0) continue;
      const a = lure(s);
      if (!a || Math.hypot(a.x - s.x, a.z - s.z) > s.radius + a.radius + 0.1) continue;
      this.hurtHelper(a, s.touchDamage * this.g.enemies.power(s));
      s.onHitTarget();
    }
  }

  /** Everything that fights for the hero and can be hit: animals and turrets. */
  get helpers(): (Animal | Turret)[] {
    return [...this.g.pack.standing, ...this.g.turrets.standing];
  }

  hurtHelper(a: Animal | Turret, amount: number): void {
    if (!a.up || a.safe > 0) return;
    if (a instanceof Turret) {
      a.hurt(scaledDamage(amount));
      this.g.effects.burst(a.x, 1.1, a.z, new THREE.Color(0xffc060), 8, 4, 0.08);
      this.g.sfx.clang();
      return;
    }
    const fell = this.g.pack.hurt(a, scaledDamage(amount));
    this.g.effects.burst(a.x, 0.9, a.z, new THREE.Color(0xc05a4a), fell ? 18 : 7, 3, 0.1);
    if (fell) this.g.hud.toast(a.kind === 'bear' ? `${ico('skills/bear')} Your bear has fallen` : `${ico('skills/wolfpack')} A wolf has fallen: back in ${SKILL_VALUES.wolfpack.back} s`, 0xff8a8a);
  }

  // ── The Gnome Mechanic's machines (turrets.ts, steamRobot.ts) ───────────────────────────────

  /** The turrets shoot and are shot at; the robot's time runs. */
  updateMechanic(dt: number): void {
    if (this.g.robotLeft > 0) {
      if (this.g.robotLeft <= dt) this.setRobot(false);
      else this.g.robotLeft -= dt;
    }
    if (!this.g.turrets.all.length) return;
    const map = walkMap();
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => map.raycast(a.x, a.z, b.x, b.z, 0.2) === null;
    const quiet = this.g.phase === 'transition' || this.g.phase === 'shop' || (this.g.phase === 'ready' && !this.g.practice);
    const foes = quiet ? [] : this.g.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && !s.stone && !s.calmed && !this.g.enemies.isAsleep(s));
    const { damage } = SKILL_VALUES.turret;
    this.g.turrets.update(
      dt,
      foes,
      clear,
      (from, dir) => {
        this.g.arrows.fire(from.x, from.z, dir, { look: LOOK_RIVET, power: damage[this.g.turrets.rank] });
        this.g.sfx.pop();
      },
      (t, broken) => {
        this.g.magic.spellFx(t.x, t.z, broken ? 0xff7a3a : 0xd9d4cc, broken ? 1.4 : 0, broken ? 26 : 12);
        if (broken) {
          this.g.sfx.shatter();
          this.g.hud.toast(`${ico('skills/turret')} Your turret is broken`, 0xff8a8a);
        }
      },
    );
    this.clash(foes, (s) => this.g.turrets.lure(s, clear));
  }

  /** Steam Blast: everyone ahead is scalded and thrown back. */
  private ventSteam(r: number): void {
    const V = SKILL_VALUES.steamblast;
    const p = this.g.player.position;
    const dir = this.g.player.aimDirection(this.g.aim).clone();
    this.g.player.face(dir);
    this.act('Vent');
    const h = Math.atan2(dir.x, dir.z);
    this.g.magicFx.steam(p.x, p.z, h, V.reach[r], V.arc);
    this.g.events.push({ e: 'steam', x: q(p.x), z: q(p.z), h: q(h), r: V.reach[r] });
    this.g.sfx.steam();
    this.g.shake = Math.max(this.g.shake, 0.2);
    for (const s of this.inArc(dir, V.reach[r], V.arc)) {
      if (!walkMap().lineOfSight(p, s)) continue;
      this.strikeFoe(s, V.damage[r]);
      if (!s.alive || s.inert || s.kind === 'runestone') continue;
      this.g.magic.burns.light(s, V.seconds, this.g.arrowDamage() * V.burn);
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      if (!s.bossName) s.shove((s.x - p.x) / d, (s.z - p.z) / d, V.push[r]);
    }
  }

  /** Steam Robot: in, and out again (`broken`: it was beaten to pieces). */
  private setRobot(on: boolean, broken = false): void {
    if (on === this.g.robotLeft > 0) return;
    const V = SKILL_VALUES.steamrobot;
    this.g.robotLeft = on ? V.seconds : 0;
    this.robotHealth = on ? V.health : 0;
    this.g.elf.setRobot(on);
    const p = this.g.player.position;
    if (on) {
      this.g.magic.clearLetters();
      this.g.fireCooldown = 0;
      this.g.sfx.clang();
      this.g.shake = Math.max(this.g.shake, 0.5);
    } else {
      this.g.invulnerable = Math.max(this.g.invulnerable, 1);
      if (broken) this.g.sfx.shatter();
    }
    this.g.sfx.steam();
    this.dust(p.x, p.z, on ? 22 : 12);
    this.g.magic.spellFx(p.x, p.z, broken ? 0xff7a3a : 0xffc060, on || broken ? 3 : 1.6, 34);
  }

  /** The robot takes a hit for the hero. */
  hitRobot(taken: number): void {
    const p = this.g.player.position;
    this.robotHealth -= taken;
    this.g.invulnerable = 0.35;
    this.g.numbers.show(taken, p.x, 3.2, p.z, 'hit');
    this.g.events.push({ e: 'num', x: q(p.x), y: 3.2, z: q(p.z), n: taken, k: NUMBER_CODES.indexOf('hit') });
    this.g.effects.burst(p.x, 1.5, p.z, new THREE.Color(0xffc060), 10, 5, 0.08);
    this.g.elf.setRobot(true, Math.max(0, this.robotHealth) / SKILL_VALUES.steamrobot.health);
    this.g.elf.flinch();
    this.g.sfx.clang();
    if (this.robotHealth > 0) return;
    this.setRobot(false, true);
    this.g.hud.toast(`${ico('skills/steamrobot')} Your robot is broken`, 0xff8a8a);
  }

  /** Spare Parts: a fallen monster may leave scrap. */
  dropScrap(x: number, z: number): void {
    const r = this.g.leveling.rank('spareparts');
    if (!r || Math.random() >= SKILL_VALUES.spareparts.chance[r - 1]) return;
    const a = Math.random() * Math.PI * 2;
    const at = { x: x + Math.cos(a) * 0.8, z: z + Math.sin(a) * 0.8 };
    const spot = walkMap().clear(at.x, at.z, 0.4) ? at : walkMap().nearestFloor(at.x, at.z);
    this.g.pickups.spawn('scrap', spot.x, spot.z);
  }

  /** Scrap picked up: the machines are mended, and the hero has some stamina back. */
  useScrap(x: number, z: number): void {
    const V = SKILL_VALUES.spareparts;
    const r = Math.max(1, this.g.leveling.rank('spareparts')) - 1;
    this.g.resources.stamina = Math.min(this.g.resources.maxStamina, this.g.resources.stamina + V.stamina);
    for (const t of this.g.turrets.mend(V.mend[r], V.seconds)) this.g.magic.spellFx(t.x, t.z, 0x7dff8a, 1.1, 12);
    if (this.g.robotLeft > 0) {
      const { health } = SKILL_VALUES.steamrobot;
      this.robotHealth = Math.min(health, this.robotHealth + health * V.mend[r]);
      this.g.elf.setRobot(true, this.robotHealth / health);
    }
    this.g.hud.toast(`${ico('skills/spareparts')} Scrap: +1 ${ico('items/stamina')}`, 0xffb347);
    this.g.magic.spellFx(x, z, 0xffb347, 0, 14);
    this.g.sfx.clang();
  }
}
