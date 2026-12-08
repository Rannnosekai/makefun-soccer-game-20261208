// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and full time. Sounds are synthesized
// in audio.js, so the game needs no files beyond its own modules.
//
// ?seed=N fixes the match's randomness. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BOUNCE, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function bestLine() {
  const best = readBest();
  return best === '' ? '' : `Best: ${best}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  // A fixed time for the shot's paint: the crowd's bounce and the YOU marker's bob are
  // driven by it, so the same scene always renders the same pixels.
  const SHOT_TIME = 12.345;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, SHOT_TIME);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and the goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    // A click that starts the game also queues a shot at that spot: drop it, so the
    // kick-off is not also a shot from the centre spot.
    input.takeShot();
    input.takePass();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Ember Rovers against Harbour Blues, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const home = world.state.score[0];
    const away = world.state.score[1];
    const line = `Ember Rovers ${home} – ${away} Harbour Blues`;
    const best = readBest();
    if (home > away && (best === '' || !best.startsWith('Won'))) saveBest(`Won ${line}`);
    else if (home === away) saveBest(`Drew ${line}`);
    announce(`Full time. ${line}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const move = input.move();
    const shotQueued = input.takeShot();
    const passQueued = input.takePass();
    const events = world.step(STEP, {
      mx: move.mx,
      my: move.my,
      sprint: input.sprinting(),
      shoot: shotQueued !== null,
      pass: passQueued,
      power: shotQueued ? shotQueued.power : 0.5,
      aimX: shotQueued ? shotQueued.aimX : undefined,
      aimY: shotQueued ? shotQueued.aimY : undefined,
    }, screen === SCREEN_TITLE);
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(1);
      const goal = world.state.lastGoal;
      announce(`Goal! ${goal.team === 0 ? 'Ember Rovers' : 'Harbour Blues'} score in the ${goal.minute} minute.`);
    }
    if (events & EVENT_KICK) audio.kick(0.8);
    if (events & EVENT_SAVE) audio.kick(0.5);
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_OVER) {
      audio.whistle(3);
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, bestLine(), now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Strikers. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
