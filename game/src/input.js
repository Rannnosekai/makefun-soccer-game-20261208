// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start,
// restart, pause, pass, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Space charges a shot while held
// and releases it on key-up; a mouse click shoots at the clicked spot on the pitch.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PASS = new Set(['KeyX', 'KeyK']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const MUTE = new Set(['KeyM']);

/** How long, in milliseconds, holding Space takes to reach a full-power shot. */
const CHARGE_MS = 600;

/** Client pixels to logical field coordinates, mirroring the renderer's fit. */
export function toField(clientX, clientY) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const x = (window.innerWidth - FIELD.width * scale) / 2;
  const y = (window.innerHeight - FIELD.height * scale) / 2;
  return { x: (clientX - x) / scale, y: (clientY - y) / scale };
}

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let sprint = false;
  let actions = 0;
  let passQueued = false;
  let charging = false;
  let chargeStart = 0;
  let pendingShot = null;
  let pointer = { x: FIELD.width / 2, y: FIELD.height / 2 };

  function shootPower() {
    return Math.min(1, (performance.now() - chargeStart) / CHARGE_MS);
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        if (event.code === 'Space' && !charging) {
          charging = true;
          chargeStart = performance.now();
        }
        actions |= ACTION_CONFIRM;
      }
    } else if (PASS.has(event.code)) {
      if (!event.repeat) passQueued = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (SPRINT.has(event.code)) sprint = false;
    else if (event.code === 'Space' && charging) {
      charging = false;
      pendingShot = { power: Math.max(0.25, shootPower()), aimX: undefined, aimY: undefined };
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    sprint = false;
    charging = false;
  });
  target.addEventListener('pointermove', (event) => {
    pointer = toField(event.clientX, event.clientY);
  });
  target.addEventListener('pointerdown', (event) => {
    pointer = toField(event.clientX, event.clientY);
    actions |= ACTION_CONFIRM;
    // A click on the pitch is a shot aimed at that spot.
    pendingShot = { power: 0.75, aimX: pointer.x, aimY: pointer.y };
  });

  return {
    /** Steering direction, normalised, from the held movement keys. */
    move() {
      const mx = (right ? 1 : 0) - (left ? 1 : 0);
      const my = (down ? 1 : 0) - (up ? 1 : 0);
      const len = Math.hypot(mx, my);
      return len > 0 ? { mx: mx / len, my: my / len } : { mx: 0, my: 0 };
    },
    sprinting() {
      return sprint;
    },
    chargingShot() {
      return charging ? shootPower() : 0;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A shot queued by releasing Space or clicking, taken once. */
    takeShot() {
      const shot = pendingShot;
      pendingShot = null;
      return shot;
    },
    /** A pass queued by pressing X, taken once. */
    takePass() {
      const pass = passQueued;
      passQueued = false;
      return pass;
    },
  };
}
