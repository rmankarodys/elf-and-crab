import { cameraPushOn, setCameraPush } from '../game/cameraPush';
import { CHANNELS, setChannel, settings, type Channel } from '../game/settings';
import { glyph } from './frame';
import { setSpeedShown, speedShown } from './speed';
import { bigText, setBigText } from './textSize';
import { fullscreenSupported, isFullscreen, toggleFullscreen } from './fullscreen';

const NAMES: Record<Channel, string> = { music: 'Music', sound: 'Sound' };

const flip = (attr: string, name: string) => `<button type="button" class="switch" role="switch" ${attr} aria-label="${name}"><i></i><span></span></button>`;
const turn = (b: HTMLElement, on: boolean) => {
  b.setAttribute('aria-checked', String(on));
  b.querySelector('span')!.textContent = on ? 'On' : 'Off';
};

/** Every setting, a row each. `hero`: with those only the hero's screen has (the tablet's camera never shakes, and its full-screen button is in its top bar). */
export const settingsRows = (hero = false): string =>
  `<div class="ec-rows">${CHANNELS.map(
    (c) => `<div class="ec-row set-row" data-set="${c}"><b>${NAMES[c]}</b>
      ${flip(`data-set-on="${c}"`, NAMES[c])}
      <label>${glyph('sound')}<input type="range" min="0" max="100" step="5" data-set-volume="${c}" aria-label="${NAMES[c]} volume" /><output></output></label></div>`,
  ).join('')}<div class="ec-row set-row"><b>Text</b>${flip('data-set-text', 'Bigger text')}<p>Bigger letters in menus and messages</p></div><div class="ec-row set-row"><b>Speed</b>${flip('data-set-speed', 'Speed meter')}<p>Shows how smoothly the game runs</p></div>${hero ? `<div class="ec-row set-row"><b>Camera</b>${flip('data-set-push', 'Camera shake')}<p>Shakes a little at big blows</p></div>${fullscreenSupported() ? `<div class="ec-row set-row"><b>Screen</b>${flip('data-set-full', 'Full screen')}<p>Fills the whole screen</p></div>` : ''}` : ''}</div>`;

/** Shows the settings as they are now. */
export function showSettings(el: HTMLElement): void {
  for (const c of CHANNELS) {
    const row = el.querySelector<HTMLElement>(`[data-set="${c}"]`);
    if (!row) continue;
    const { on, volume } = settings()[c];
    turn(row.querySelector<HTMLElement>('.switch')!, on);
    const slider = row.querySelector('input')!;
    slider.value = String(volume);
    slider.style.setProperty('--p', `${volume}%`);
    row.querySelector('output')!.textContent = `${volume}%`;
    row.classList.toggle('off', !on);
  }
  const push = el.querySelector<HTMLElement>('[data-set-push]');
  if (push) turn(push, cameraPushOn());
  const text = el.querySelector<HTMLElement>('[data-set-text]');
  if (text) turn(text, bigText());
  const speed = el.querySelector<HTMLElement>('[data-set-speed]');
  if (speed) turn(speed, speedShown());
  const full = el.querySelector<HTMLElement>('[data-set-full]');
  if (full) turn(full, isFullscreen());
}

/** Makes the rows in `el` work. `heard`: something was changed (time for a sound to judge it by). */
export function workSettings(el: HTMLElement, heard: (c: Channel) => void): void {
  el.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-set-push]')) {
      setCameraPush(!cameraPushOn());
      showSettings(el);
      return;
    }
    if ((e.target as HTMLElement).closest('[data-set-text]')) {
      setBigText(!bigText());
      showSettings(el);
      return;
    }
    if ((e.target as HTMLElement).closest('[data-set-speed]')) {
      setSpeedShown(!speedShown());
      showSettings(el);
      return;
    }
    if ((e.target as HTMLElement).closest('[data-set-full]')) return void toggleFullscreen(); // (it shows once it has happened)
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-set-on]')?.dataset.setOn as Channel | undefined;
    if (!c) return;
    setChannel(c, { on: !settings()[c].on });
    heard(c);
  });
  const slide = (e: Event) => {
    const box = e.target as HTMLInputElement;
    const c = box.dataset?.setVolume as Channel | undefined;
    if (!c) return;
    // (Moving the slider of something that's off turns it on.)
    setChannel(c, { volume: Number(box.value), on: true });
    if (e.type === 'change') heard(c);
  };
  el.addEventListener('input', slide);
  el.addEventListener('change', slide);
}
