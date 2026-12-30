const KEY = 'elf-crab.big-text';

/** Whether this device's player asked for bigger text. */
export function bigText(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false; // (no storage here)
  }
}

export function setBigText(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // (no storage here)
  }
  showTextSize();
}

/** Frames, messages and the lines at the top grow (`.big-text` in over.css). */
export function showTextSize(): void {
  document.documentElement.classList.toggle('big-text', bigText());
}
