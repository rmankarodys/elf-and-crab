import { describe, expect, it } from 'vitest';
import { DOOR_TIMES } from '../../player/doors';
import { doorPlans } from '../../world/annexDoors';
import { generateLevel } from '../../world/levelgen';
import { ROOMS } from '../../world/rooms';
import type { Game } from '../Game';
import { Doorway } from './doorway';

const level = generateLevel(ROOMS[0], 9);
const plans = doorPlans(level.annexes);
const mill = plans.find((p) => p.annex.kind === 'mill' && !p.inside)!;

/** The hero at the mill's door, with a foe `away` metres off. */
function at(away: number, { asleep = false, climbs = true } = {}) {
  const { x, z } = mill.door.out;
  const said: string[] = [];
  const player = { position: { x, z }, busy: false, rope: null as unknown, build: { arm: 0.64, leg: 0.9 }, canClimb: () => climbs };
  const foe = { x: x + away, z, radius: 0.5, alive: true };
  const g = { player, level, interactHeld: false, hud: { toast: (t: string) => said.push(t) }, enemies: { all: [foe], isAsleep: () => asleep } };
  const d = new Doorway(g as unknown as Game);
  d.step(0.02, plans, () => false);
  const press = () => {
    g.interactHeld = true;
    const through = d.step(0.02, plans, () => false);
    g.interactHeld = false;
    return through;
  };
  return { d, g, player, said, press };
}

describe('opening a door', () => {
  it('F opens it, and he goes through when it is wide enough', () => {
    const { d, player, press } = at(20);
    expect(d.prompt).toBe('Open the door');
    expect(press()).toBeNull();
    expect(player.rope).toMatchObject({ on: 'door' }); // (on a "rope" nothing can hit him)
    let t = 0, through = null;
    while (!through && t < 5) (through = d.step(0.02, plans, () => false)), (t += 0.02);
    expect(through).toBe(mill);
    const { free, time } = DOOR_TIMES.door.open;
    expect(t).toBeCloseTo(free * time + 0.3, 1);
    for (let i = 0; i < 100; i++) expect(d.step(0.02, plans, () => false), 'once').toBeNull();
  });

  it("can't be started with a monster awake right beside him", () => {
    const near = at(2);
    near.press();
    expect([near.said.length, near.player.rope, near.d.opening]).toEqual([1, null, null]);
    const sleeping = at(2, { asleep: true });
    sleeping.press();
    expect([sleeping.said.length, !!sleeping.d.opening]).toEqual([0, true]);
  });

  it('a bear or a giant just goes through; a door that is shut for now does nothing', () => {
    expect(at(20, { climbs: false }).press()).toBe(mill);
    const { d } = at(20);
    d.step(0.02, plans, () => true);
    expect(d.prompt).toBeNull();
  });
});
