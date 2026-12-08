// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, with the home player the human
// would steer driven by the same brain the other nine players use, so the frame is what a
// real match looks like and the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 200;
const SAMPLE = STEP;

/** The home player the human would steer, driven by the world's own AI brain. */
function autopilot(state, world) {
  return world.autoInput(state.players[state.controlled], SAMPLE);
}

/** Step the world with the autopilot until `stop` says so, or the step budget runs out. */
function simulate(world, seconds, stop) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, autopilot(world.state, world), false);
    if (stop && stop(world.state)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { mx: 0, my: 0 }, true);
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, (state) => state.phase === 'over');
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    // Play until somebody scores; a long goalless stretch falls back to a staged shot from
    // close range, still through the real rules, so the celebration frame is genuine.
    simulate(world, GOAL_LIMIT_SECONDS, (state) => state.phase === 'goal');
    if (world.state.phase !== 'goal') {
      const state = world.state;
      const forward = state.players.find((p) => p.team === 0 && p.role === 'FW');
      const idx = state.players.indexOf(forward);
      const cy = PITCH.y + PITCH.height / 2;
      // A close-range shot at alternating corners, still through the real rules: the
      // keeper covers the middle, so the corners are where the goals are.
      for (let attempt = 0; attempt < 4 && state.phase !== 'goal'; attempt += 1) {
        forward.x = PITCH.x + PITCH.width - 150;
        forward.y = cy + (attempt % 2 === 0 ? -25 : 25);
        forward.fx = 1;
        forward.fy = 0;
        forward.kickCd = 0;
        state.controlled = idx;
        state.ball.owner = idx;
        state.ball.lastTouch = idx;
        state.ball.lastTouchByTeam = [idx, -1];
        state.ball.x = forward.x + 22;
        state.ball.y = forward.y;
        state.ball.vx = 0;
        state.ball.vy = 0;
        const corner = attempt % 2 === 0 ? cy + 70 : cy - 70;
        world.step(STEP, { mx: 0, my: 0, shoot: true, power: 1, aimX: PITCH.x + PITCH.width, aimY: corner }, false);
        simulate(world, 1.5, (s) => s.phase === 'goal');
      }
    }
    // Let the celebration run a little so the banner, the crowd and the confetti are mid-cheer.
    if (world.state.phase === 'goal') simulate(world, 1.1, null);
    return { screen: SCREEN_PLAY, best: '' };
  }
  // end: play the whole match out to the full-time whistle.
  simulate(world, END_LIMIT_SECONDS, (state) => state.phase === 'over');
  return { screen: SCREEN_OVER, best: '' };
}
