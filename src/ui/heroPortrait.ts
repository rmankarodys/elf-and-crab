import * as THREE from 'three';
import { standAt } from '../world/hills';

/** Far off the hills (as the hero picker's stage): the ground's bends don't reach it. */
const AWAY = 5000;

/** The hero as they stand, with all they wear, drawn into a little canvas (the bag). */
export class HeroPortrait {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(27, 1, 0.1, 30);

  constructor() {
    this.scene.background = new THREE.Color(0x103340);
    const key = new THREE.DirectionalLight(0xfff0d8, 2.6);
    key.position.set(AWAY + 3, 5, AWAY + 5);
    key.target.position.set(AWAY, 1, AWAY);
    const rim = new THREE.DirectionalLight(0x9db8ff, 1.6);
    rim.position.set(AWAY - 3, 4, AWAY - 4);
    rim.target.position.set(AWAY, 1, AWAY);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 40), new THREE.MeshToonMaterial({ color: 0x5a4632 }));
    disc.position.set(AWAY, -0.07, AWAY);
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4a5c, 1.5), key, key.target, rim, rim.target, disc);
  }

  /** Draws `hero` into `to`. Call just before the frame's own picture is drawn: this one uses the same canvas. */
  draw(renderer: THREE.WebGLRenderer, hero: THREE.Object3D, to: HTMLCanvasElement): void {
    const dpr = renderer.getPixelRatio();
    const [w, h] = [to.clientWidth, to.clientHeight];
    const out = to.getContext('2d');
    const all = renderer.domElement;
    if (!out || !w || !h || h * dpr > all.height || w * dpr > all.width) return;
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (to.width !== pw || to.height !== ph) [to.width, to.height] = [pw, ph];
    const parent = hero.parent;
    // (The angles as they are: read back from a quaternion they may come as half turns about x and z, and
    // whoever then sets one of them alone turns the hero upside down.)
    const at = { p: hero.position.clone(), r: hero.rotation.clone(), v: hero.visible };
    const size = renderer.getSize(new THREE.Vector2());
    const shadows = renderer.shadowMap.autoUpdate;
    this.scene.add(hero);
    hero.position.set(AWAY, 0, AWAY);
    hero.rotation.set(0, 0.35, 0);
    hero.visible = true;
    // A wide picture (the merchant's) shows them from the knees up, closer.
    const near = w > h * 0.6;
    this.camera.position.set(AWAY, near ? 1.5 : 1.45, AWAY + (near ? 4.4 : 6.8));
    this.camera.lookAt(AWAY, near ? 1.3 : 1.08, AWAY);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    renderer.shadowMap.autoUpdate = false;
    standAt(AWAY, AWAY);
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.render(this.scene, this.camera);
    out.drawImage(all, 0, all.height - ph, pw, ph, 0, 0, pw, ph);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.setScissor(0, 0, size.x, size.y);
    renderer.shadowMap.autoUpdate = shadows;
    if (parent) parent.add(hero);
    else this.scene.remove(hero);
    hero.position.copy(at.p);
    hero.rotation.copy(at.r);
    hero.visible = at.v;
  }
}
