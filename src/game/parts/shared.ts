import * as THREE from 'three';
import { patchGeometry } from '../../world/hills';
import { ELEMENT_COLOR } from '../spells';

/** What the game's parts share. */
export const DOOR_FADE = 0.5; // seconds of black before the next room appears (with its intro card)
export const DOOR_TOTAL = 6; // the card stays up this long, unless skipped
export const PLAYER_RADIUS = 0.5;
/** What one shot looses: how many arrows, how strong each is, and how far (radians) they fan out. */
export interface Volley {
  arrows: number;
  power: number;
  spread: number;
}
export const ONE_ARROW: Volley = { arrows: 1, power: 1, spread: 0 };
export const AIM_ASSIST_ANGLE = 0.3; // radians
export const TOUCH_AIM_ASSIST_ANGLE = 0.65; // aiming with a thumb is much harder
export const AIM_ASSIST_RANGE = 32;
export const HASTE_COLOR = new THREE.Color(ELEMENT_COLOR.air);
export const WATER_BLUE = new THREE.Color(0x5cc4ff);
/** Jade Ward's circle: a glowing jade ring and a faint disc, laid on the floor. */
export function jadeRing(radius: number): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.18, radius, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: JADE, transparent: true, opacity: 0.85, depthWrite: false }));
  const disc = new THREE.Mesh(patchGeometry(radius), new THREE.MeshBasicMaterial({ color: JADE, transparent: true, opacity: 0.18, depthWrite: false }));
  ring.position.y = 0.08;
  disc.position.y = 0.06;
  g.add(disc, ring);
  g.visible = false;
  return g;
}
export const JADE = 0x4fe39a;
