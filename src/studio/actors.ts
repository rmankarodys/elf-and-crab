import type { Portrait } from '../player/archerPortrait';
import * as T from 'three';
import { Elf } from '../player/elf';
import { AnimatedHero } from '../player/animatedHero';
// The Elf as he was before his new look, to compare with: goes (with its folder) once the new one is approved.
import { AnimatedHero as ElfBefore } from './before/animatedHero';
import { SKELETON } from '../player/heroLooks';
import { loadFamiliarBodies, type FamiliarBody } from '../player/beasts';
import { FAMILIAR_KINDS, type FamiliarKind } from '../game/familiars';
import { HEROES, HERO_CLASSES, type HeroClass } from '../game/heroes';
import type { WeaponType } from '../game/items';
import { MONSTERS } from '../game/monsters';
import { MONSTER_MODELS, MonsterVisual } from '../game/monsterVisual';

type Monster = keyof typeof MONSTER_MODELS;
export const roster = {
  Heroes: HERO_CLASSES.map((id) => [id, HEROES[id].name]),
  Familiars: FAMILIAR_KINDS.map((id) => [id, id[0].toUpperCase() + id.slice(1)]),
  Enemies: Object.keys(MONSTER_MODELS).map((id) => ['enemy/' + id, MONSTERS[id as Monster].name]),
};
export const isHero = (id: string): id is HeroClass => HERO_CLASSES.includes(id as HeroClass);
export const preferred = (id: HeroClass) => HEROES[id].preferred;
export const step = 1 / 60;

export interface Actor {
  head?: T.Object3D;
  portrait?: Portrait;
  root: T.Group;
  clips: Map<string, number>;
  inspect(name: string, frame: number): void;
  move(speed: number, dash: boolean, attack: boolean, time: number): void;
  equip?(weapon: WeaponType | null): void;
}

// Keep inspection of private mixer state here so the game requires no studio hooks.
async function hero(id: HeroClass, url: string): Promise<Actor> {
  const [elf, model] = await Promise.all([
    Elf.load('/models/elf.glb'),
    url === 'before' ? (ElfBefore.load('/models/heroes/elf.glb', 'elf') as Promise<unknown> as Promise<AnimatedHero | null>) : url === 'portrait' ? AnimatedHero.load('/models/heroes/elf.glb', 'elf') : AnimatedHero.load(url || `/models/heroes/${SKELETON[id] ?? id}.glb`, url ? undefined : id),
  ]);
  if (!model) throw Error('Could not read the hero GLB.');
  const actions = model['actions'];
  const mixer = model['mixer'];
  const clips = new Map<string, number>();
  for (const [name, action] of actions) {
    if (!name.includes(':')) clips.set(name, action.getClip().duration);
  }
  if (!clips.has('Idle') || !model.group.getObjectByName('wrR'))
    throw Error('Use a game-ready GLB with an Idle clip and wrR wrist.');
  elf['animated'].set(id, model);
  elf.group.add(model.group);
  elf.setHeroClass(id);
  // With a bow in hand the archer's shot is remade to fit it.
  const shot = actions.get('AttackBow');
  if (shot) clips.set('AttackBow', shot.getClip().duration);
  let inspecting = '';
  return {
    root: elf.group,
    head: model.group.getObjectByName('head'),
    portrait: model.face ?? undefined,
    clips,
    equip: (weapon) => {
      elf.setWeapon(weapon);
      model.syncBow();
    },
    inspect(name, frame) {
      const action = actions.get(name);
      if (!action) return;
      if (inspecting !== name) {
        mixer.stopAllAction();
        model.group.rotation.set(0, 0, 0);
        model.group.position.set(0, 0, 0);
        action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
        inspecting = name;
      }
      action.time = Math.min(frame * step, action.getClip().duration - 1e-6);
      mixer.update(0);
      model.syncBow();
    },
    move(speed, dash, attack) {
      if (inspecting) {
        mixer.stopAllAction();
        model['playLocomotion']();
        inspecting = '';
      }
      if (attack) elf.shoot();
      elf.update(step, { speed, dashing: dash, facing: 0, moveYaw: 0, aiming: attack });
      model.syncBow();
    },
  };
}

let animals: ReturnType<typeof loadFamiliarBodies> | undefined;

// Procedural rigs have clocks instead of clips. Rewind their numeric drivers,
// then replay the same 60 Hz steps for an exact previous-frame inspection.
function procedural(body: FamiliarBody | MonsterVisual, crab: boolean): Actor {
  const start = Object.fromEntries(Object.entries(body).filter(([, v]) => typeof v === 'number'));
  const clips = new Map([
    ['Idle', 3],
    ['Walk', 2],
    ['Run', 2],
    ['Attack', 1.2],
  ]);
  if (body instanceof MonsterVisual) clips.set('Death', 1);
  let last = -1,
    selected = '',
    sinceAttack = 10;
  function tick(speed: number, dash: boolean, attack: boolean, time: number, dead = false) {
    sinceAttack = attack ? 0 : sinceAttack + step;
    if (body instanceof MonsterVisual) {
      body.apply(
        {
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          speed,
          act: Math.min(1, sinceAttack),
          mode: sinceAttack < 0.35 ? 1 : sinceAttack < 0.85 ? 2 : 0,
          flash: 0,
          stun: 0,
          death: dead ? time : 0,
          calm: 0,
        },
        step,
        time,
      );
    } else {
      if (attack) body.pinch();
      body.group.rotation.y = crab && speed ? -Math.PI / 2 : 0;
      body.update(step, speed, dash);
    }
  }
  return {
    root: body.group,
    clips,
    inspect(name, frame) {
      if (name !== selected || frame < last) {
        Object.assign(body, start);
        last = -1;
        selected = name;
        sinceAttack = 10;
      }
      while (last < frame) {
        ++last;
        tick(
          name === 'Run' ? 7 : name === 'Walk' ? 2.6 : 0,
          false,
          name === 'Attack' && last === 0,
          last * step,
          name === 'Death',
        );
      }
    },
    move(speed, dash, attack, time) {
      selected = '';
      tick(speed, dash, attack, time);
    },
  };
}

const cache = new Map<string, Promise<Actor>>();
export function actor(id: string, url = '') {
  const key = url || id;
  if (!cache.has(key))
    cache.set(
      key,
      (async () => {
        if (isHero(id)) return hero(id, url);
        if (id.startsWith('enemy/')) {
          return procedural(new MonsterVisual(id.slice(6) as Monster), false);
        }
        const bodies = await (animals ??= loadFamiliarBodies('/', 0.32));
        return procedural(bodies[id as FamiliarKind], id === 'crab');
      })(),
    );
  return cache.get(key)!;
}

export function release(url: string) {
  cache
    .get(url)
    ?.then((a) =>
      a.root.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      }),
    )
    .catch(() => {});
  cache.delete(url);
  URL.revokeObjectURL(url);
}
