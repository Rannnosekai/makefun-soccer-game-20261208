// The game's rules and state, with no drawing and no browser in it: two five-a-side teams,
// a ball with real momentum, dribbling, passing, shooting, tackling, goalkeepers, stamina,
// a two-minute match clock and a full-time whistle. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.
import { BALL, CELEBRATION_SECONDS, CONTROL_RADIUS, FIELD, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_OVER = 4;
export const EVENT_SAVE = 8;
export const EVENT_BOUNCE = 16;

const HOME = 0;
const AWAY = 1;
const CONFETTI_COUNT = 160;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a team's goal mouth is: home defends the left line, away the right. */
function goalX(team) {
  return team === HOME ? PITCH.x : PITCH.x + PITCH.width;
}
function goalCentreY() {
  return PITCH.y + PITCH.height / 2;
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      const spot = FORMATION[index];
      players.push({
        team, index, role: spot.role, number: index + 1,
        x: 0, y: 0, vx: 0, vy: 0, fx: team === HOME ? 1 : -1, fy: 0,
        stamina: PLAYER.staminaMax, kickCd: 0, tackleCd: 0,
        homeX: 0, homeY: 0, celebrate: 0,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, owner: -1, lastTouch: -1, lastTouchByTeam: [-1, -1], spin: 0 };
  const confetti = [];
  for (let i = 0; i < CONFETTI_COUNT; i += 1) {
    confetti.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: 0, life: 0 });
  }
  const state = {
    players, ball, confetti,
    score: [0, 0], shots: [0, 0],
    clock: MATCH_SECONDS, // seconds left
    phase: 'play', // play | goal | over
    goalTimer: 0,
    kickoffTimer: 0, // seconds of "playing out from the back" after a kick-off
    lastGoal: { team: -1, scorer: -1, minute: '' },
    controlled: 3, // the home player the human steers
    crowd: 0.25,
    kickoffTeam: AWAY,
  };

  /** Record a touch: who touched it last, and the last touch by each team. */
  function touch(playerIndex) {
    ball.lastTouch = playerIndex;
    if (playerIndex >= 0) ball.lastTouchByTeam[players[playerIndex].team] = playerIndex;
  }

  function placeTeams() {
    for (const p of players) {
      const spot = FORMATION[p.index];
      const attack = p.team === HOME ? spot.x : 1 - spot.x;
      p.x = PITCH.x + attack * PITCH.width;
      p.y = PITCH.y + spot.y * PITCH.height;
      p.homeX = p.x;
      p.homeY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === HOME ? 1 : -1;
      p.fy = 0;
      p.stamina = PLAYER.staminaMax;
      p.kickCd = 0;
      p.tackleCd = 0;
      p.celebrate = 0;
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = -1;
    ball.lastTouch = -1;
    ball.lastTouchByTeam = [-1, -1];
  }

  /** The kick-off: a defender of the kicking team takes the ball at the centre spot, so
   * the attack has to build from the back instead of sprinting straight at goal. */
  function giveKickoff(team) {
    const taker = players.find((p) => p.team === team && p.role === 'DF');
    if (!taker) return;
    taker.x = ball.x - (team === HOME ? 30 : -30);
    taker.y = ball.y + 24;
    ball.owner = players.indexOf(taker);
    touch(ball.owner);
    pickControlled();
  }

  function reset() {
    state.score = [0, 0];
    state.shots = [0, 0];
    state.clock = MATCH_SECONDS;
    state.phase = 'play';
    state.goalTimer = 0;
    state.kickoffTimer = 3;
    state.lastGoal = { team: -1, scorer: -1, minute: '' };
    state.crowd = 0.25;
    state.kickoffTeam = AWAY;
    for (const c of confetti) c.active = false;
    placeTeams();
    giveKickoff(AWAY);
  }

  function minuteText() {
    // A tiny epsilon: the clock is a float summed in 1/60 steps, so 24 s can read as
    // 23.99999999999864 and floor to the wrong second without it.
    const elapsed = MATCH_SECONDS - state.clock + 1e-6;
    const m = Math.floor(elapsed / 60);
    const s = Math.floor(elapsed % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /** The home outfield player nearest the ball is the one the human steers. */
  function pickControlled() {
    let best = -1;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== HOME || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = players.indexOf(p);
      }
    }
    if (best >= 0) state.controlled = best;
  }

  function fireConfetti() {
    let spawned = 0;
    for (const c of confetti) {
      if (spawned >= 90) break;
      if (c.active) continue;
      c.active = true;
      c.x = PITCH.x + random() * PITCH.width;
      c.y = PITCH.y + random() * PITCH.height * 0.4;
      c.vx = (random() - 0.5) * 120;
      c.vy = 40 + random() * 120;
      c.color = Math.floor(random() * 5);
      c.life = 1.6 + random() * 1.2;
      spawned += 1;
    }
  }

  function onGoal(scoringTeam, scorerIndex) {
    state.score[scoringTeam] += 1;
    state.phase = 'goal';
    state.goalTimer = CELEBRATION_SECONDS;
    // Credit the last player of the scoring team to touch the ball (a deflection off a
    // defender still counts as the attacker's goal, never the keeper's).
    const scorer = ball.lastTouchByTeam[scoringTeam] >= 0 ? ball.lastTouchByTeam[scoringTeam] : scorerIndex;
    state.lastGoal = { team: scoringTeam, scorer, minute: minuteText() };
    state.crowd = 1;
    fireConfetti();
    const scorerPlayer = players[scorer];
    if (scorerPlayer) scorerPlayer.celebrate = CELEBRATION_SECONDS;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = -1;
  }

  function kickoff() {
    state.kickoffTeam = state.lastGoal.team === HOME ? AWAY : HOME;
    placeTeams();
    state.phase = 'play';
    state.kickoffTimer = 3;
    // The team that conceded takes the kick-off.
    giveKickoff(state.kickoffTeam);
  }

  function kickBall(player, tx, ty, power) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * power;
    ball.vy = (dy / d) * power;
    ball.owner = -1;
    touch(players.indexOf(player));
    player.kickCd = PLAYER.kickCooldown;
    player.fx = dx / d;
    player.fy = dy / d;
  }

  /** The best team-mate to pass to: forward, open, and roughly where the player faces.
   * With `safe` set (just after a kick-off) only a team-mate behind or beside the ball
   * counts: the team plays out from the back instead of launching it forward. */
  function pickPassTarget(player, safe) {
    const attackDir = player.team === HOME ? 1 : -1;
    let best = null;
    let bestScore = 0;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 60 || d > 520) continue;
      const forward = (dx * attackDir) / d;
      if (safe) {
        if (forward > 0.3) continue;
      } else if (forward < -0.2) continue;
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team === player.team) continue;
        nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
      }
      const score = safe
        ? (1 - forward) + Math.min(nearestFoe, 220) / 220
        : forward * 2 + Math.min(nearestFoe, 220) / 220 + (d < 300 ? 0.4 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return bestScore > 1.4 ? best : null;
  }

  function shootAtGoal(player, powerScale) {
    const gx = goalX(player.team === HOME ? AWAY : HOME);
    // Shots get wilder from further out: close in they are placed, from range they spray.
    const dGoal = dist(player.x, player.y, gx, goalCentreY());
    const spread = (random() - 0.5) * (40 + dGoal * 0.5);
    const power = BALL.shootPower + (BALL.shootPowerMax - BALL.shootPower) * powerScale;
    state.shots[player.team] += 1;
    kickBall(player, gx, goalCentreY() + spread, power);
    return EVENT_KICK;
  }

  /** One AI brain per player: where it wants to run and whether it kicks. */
  function aiThink(p, dt) {
    const out = { mx: 0, my: 0, sprint: false, shoot: false, pass: false, power: 0.5 };
    const owner = ball.owner >= 0 ? players[ball.owner] : null;
    const myGoal = goalX(p.team);
    const theirGoal = goalX(p.team === HOME ? AWAY : HOME);
    const attackDir = p.team === HOME ? 1 : -1;
    let tx = p.homeX;
    let ty = p.homeY;

    if (p.role === 'GK') {
      // Guard the line: slide along it with the ball, rush out for a slow ball nearby,
      // and charge a fast ball heading for the goal.
      tx = myGoal + (p.team === HOME ? 26 : -26);
      ty = clamp(goalCentreY() + (ball.y - goalCentreY()) * 0.6, goalCentreY() - 70, goalCentreY() + 70);
      const ballNear = dist(ball.x, ball.y, myGoal, goalCentreY()) < 190;
      const ballSlow = Math.hypot(ball.vx, ball.vy) < 320;
      if (owner === null && ballNear && ballSlow) {
        tx = ball.x;
        ty = ball.y;
        out.sprint = true;
      }
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const headingForGoal = (p.team === HOME ? ball.vx < 0 : ball.vx > 0) && ballSpeed > 350;
      const goalDist = Math.abs(ball.x - myGoal);
      if (owner === null && headingForGoal && goalDist < 420) {
        // Cut across to where the ball will cross the line.
        const timeToLine = goalDist / Math.max(1, Math.abs(ball.vx));
        tx = myGoal + (p.team === HOME ? 34 : -34);
        ty = clamp(ball.y + ball.vy * timeToLine, goalCentreY() - 78, goalCentreY() + 78);
        out.sprint = true;
      }
      if (owner !== null && owner.team !== p.team && dist(owner.x, owner.y, myGoal, goalCentreY()) < 340) {
        // The shooter is close: stand on the line between the shooter and the goal's
        // centre, a step off the line, so the shot has to go through the keeper.
        const dx = owner.x - myGoal;
        const dy = owner.y - goalCentreY();
        const len = Math.hypot(dx, dy) || 1;
        const side = p.team === HOME ? 1 : -1;
        tx = myGoal + side * Math.abs(dx / len) * 65;
        ty = clamp(goalCentreY() + (dy / len) * 65, goalCentreY() - 75, goalCentreY() + 75);
      }
      if (owner === p) {
        // Collected it: clear it upfield to a team-mate.
        const mate = pickPassTarget(p);
        if (mate) {
          out.pass = true;
        } else {
          out.shoot = true;
          out.power = 0.4;
        }
      }
    } else if (owner === p) {
      // I have the ball: drive at their goal, shoot in range, pass to a freer team-mate.
      const dGoal = dist(p.x, p.y, theirGoal, goalCentreY());
      tx = theirGoal;
      ty = goalCentreY() + (p.y - goalCentreY()) * 0.25;
      out.sprint = dGoal > 220 && p.stamina > 25;
      const mate = pickPassTarget(p, state.kickoffTimer > 0);
      if (dGoal < 230 && state.kickoffTimer <= 0 && random() < dt * 0.45) {
        out.shoot = true;
        out.power = clamp(1 - dGoal / 500, 0.3, 0.9);
      } else if (mate && random() < dt * 0.9) {
        out.pass = true;
      }
      // Steer around the nearest defender.
      let foe = null;
      let foeD = Infinity;
      for (const f of players) {
        if (f.team === p.team) continue;
        const d = dist(p.x, p.y, f.x, f.y);
        if (d < foeD) {
          foeD = d;
          foe = f;
        }
      }
      if (foe && foeD < 90) {
        const away = p.y - foe.y >= 0 ? 1 : -1;
        ty = clamp(p.y + away * 130, PITCH.y + 30, PITCH.y + PITCH.height - 30);
      }
    } else if (owner !== null && owner.team === p.team) {
      // A team-mate has it: push up into space, ahead of the ball.
      tx = clamp(p.homeX + attackDir * 170, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      ty = p.homeY + (ball.y - goalCentreY()) * 0.25;
      if (Math.abs(ball.x - p.homeX) < 120) out.sprint = false;
    } else {
      // Defending or chasing a loose ball: the closest outfield player hunts it.
      let closest = null;
      let closestD = Infinity;
      for (const mate of players) {
        if (mate.team !== p.team || mate.role === 'GK') continue;
        const d = dist(mate.x, mate.y, ball.x, ball.y);
        if (d < closestD) {
          closestD = d;
          closest = mate;
        }
      }
      if (closest === p) {
        tx = ball.x + ball.vx * 0.12;
        ty = ball.y + ball.vy * 0.12;
        out.sprint = dist(p.x, p.y, ball.x, ball.y) > 160 && p.stamina > 20;
      } else {
        // Everyone else stays goal-side of the ball: a third of the way from our goal
        // toward it, spread across the pitch by their formation spot, so a pass cannot
        // jump the whole defence in one kick.
        tx = clamp(myGoal + (ball.x - myGoal) * 0.35, PITCH.x + 40, PITCH.x + PITCH.width - 40);
        ty = clamp(p.homeY + (ball.y - goalCentreY()) * 0.35, PITCH.y + 30, PITCH.y + PITCH.height - 30);
        if (owner !== null) {
          // Tighten up on the carrier's nearest team-mate.
          tx = clamp(ball.x - attackDir * 90, PITCH.x + 40, PITCH.x + PITCH.width - 40);
        }
      }
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      out.mx = dx / d;
      out.my = dy / d;
    }
    return out;
  }

  function movePlayer(p, move, dt) {
    const wantSprint = move.sprint && p.stamina > 8 && (move.mx !== 0 || move.my !== 0);
    let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
    // A defender breathing down the ball carrier's neck slows the dribble, so the
    // carrier cannot simply outrun the whole defence.
    if (ball.owner === players.indexOf(p)) {
      speed *= 0.88; // dribbling is slower than running free
      for (const foe of players) {
        if (foe.team !== p.team && dist(foe.x, foe.y, p.x, p.y) < 55) {
          speed *= 0.8;
          break;
        }
      }
    }
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    p.vx += move.mx * PLAYER.accel * dt;
    p.vy += move.my * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    p.x = clamp(p.x + p.vx * dt, PITCH.x - GOAL.depth, PITCH.x + PITCH.width + GOAL.depth);
    p.y = clamp(p.y + p.vy * dt, PITCH.y, PITCH.y + PITCH.height);
    // Keep outfield players out of the net; the keeper may step in to collect.
    if (p.role !== 'GK') {
      if (p.x < PITCH.x + 6) p.x = PITCH.x + 6;
      if (p.x > PITCH.x + PITCH.width - 6) p.x = PITCH.x + PITCH.width - 6;
    }
    if (sp > 20) {
      p.fx = p.vx / sp;
      p.fy = p.vy / sp;
    }
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.celebrate > 0) p.celebrate -= dt;
  }

  /** A kick from the player the human steers (or the autopilot): pass or shoot. */
  function humanKick(p, input) {
    if (ball.owner !== players.indexOf(p) || p.kickCd > 0) return 0;
    if (input.pass) {
      const mate = pickPassTarget(p);
      if (mate) {
        const lead = 0.18;
        kickBall(p, mate.x + mate.vx * lead, mate.y + mate.vy * lead, BALL.passPower);
        return EVENT_KICK;
      }
    }
    if (input.shoot) {
      const gx = goalX(p.team === HOME ? AWAY : HOME);
      const gy = input.aimY !== undefined ? input.aimY : goalCentreY() + (random() - 0.5) * 50;
      const gxAim = input.aimX !== undefined ? input.aimX : gx;
      state.shots[p.team] += 1;
      const power = BALL.shootPower + (BALL.shootPowerMax - BALL.shootPower) * (input.power ?? 0.5);
      kickBall(p, gxAim, gy, power);
      return EVENT_KICK;
    }
    return 0;
  }

  function stepBall(dt, harmless) {
    let events = 0;
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      ball.x = owner.x + owner.fx * BALL.dribbleGap;
      ball.y = owner.y + owner.fy * BALL.dribbleGap;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.02;
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= BALL.friction;
    ball.vy *= BALL.friction;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
    ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

    const cy = goalCentreY();
    const inMouth = Math.abs(ball.y - cy) < GOAL.width / 2;
    // Goals: the ball crossing a goal line inside the mouth is a goal, not a bounce.
    // On the title screen's harmless backdrop the ball just bounces instead.
    if (!harmless && ball.x < PITCH.x - 2 && inMouth) {
      onGoal(AWAY, ball.lastTouch);
      return events | EVENT_GOAL;
    }
    if (!harmless && ball.x > PITCH.x + PITCH.width + 2 && inMouth) {
      onGoal(HOME, ball.lastTouch);
      return events | EVENT_GOAL;
    }
    // Walls: bounce everywhere else (arcade rules, no throw-ins).
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
      events |= EVENT_BOUNCE;
    }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
      events |= EVENT_BOUNCE;
    }
    if (ball.x < PITCH.x - GOAL.depth && !inMouth) {
      ball.x = PITCH.x - GOAL.depth;
      ball.vx = Math.abs(ball.vx) * 0.6;
      events |= EVENT_BOUNCE;
    }
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth && !inMouth) {
      ball.x = PITCH.x + PITCH.width + GOAL.depth;
      ball.vx = -Math.abs(ball.vx) * 0.6;
      events |= EVENT_BOUNCE;
    }
    if (ball.x < PITCH.x + BALL.radius && !inMouth) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.6;
      events |= EVENT_BOUNCE;
    }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius && !inMouth) {
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.6;
      events |= EVENT_BOUNCE;
    }
    return events;
  }

  /** Loose-ball traps, blocks and tackles. */
  function stepContacts(dt) {
    let events = 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (ball.owner >= 0) {
        const owner = players[ball.owner];
        // A tackle: poke the ball loose, or miss and lose a step. A sprinting carrier
        // is easier to catch: the tackle reaches further and lands more often.
        const sprinting = Math.hypot(owner.vx, owner.vy) > 260;
        const reach = sprinting ? 38 : CONTROL_RADIUS;
        const chance = sprinting ? 0.75 : 0.65;
        if (p !== owner && p.team !== owner.team && d < reach && p.tackleCd <= 0) {
          if (random() < chance) {
            const a = Math.atan2(ball.y - p.y, ball.x - p.x) + (random() - 0.5) * 1.2;
            ball.vx = Math.cos(a) * BALL.looseKick;
            ball.vy = Math.sin(a) * BALL.looseKick;
            ball.owner = -1;
            touch(players.indexOf(p));
            events |= EVENT_KICK;
          }
          p.tackleCd = 0.7;
        }
        continue;
      }
      if (d >= PLAYER.radius + BALL.radius + (p.role === 'GK' ? 8 : 2)) continue;
      // The keeper catches a wider range of balls than anyone else.
      const trapSpeed = p.role === 'GK' ? 500 : 300;
      if (speed < trapSpeed) {
        // Trap it and dribble.
        ball.owner = players.indexOf(p);
        touch(ball.owner);
        ball.vx = 0;
        ball.vy = 0;
      } else {
        // A hard ball bounces off the player: the keeper's save, a defender's block.
        const nx = (ball.x - p.x) / (d || 1);
        const ny = (ball.y - p.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.55 + (random() - 0.5) * 120;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.55 + (random() - 0.5) * 120;
          touch(players.indexOf(p));
          if (p.role === 'GK') events |= EVENT_SAVE;
          else events |= EVENT_BOUNCE;
        }
        ball.x = p.x + nx * (PLAYER.radius + BALL.radius + 1);
        ball.y = p.y + ny * (PLAYER.radius + BALL.radius + 1);
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` steers the home player the human controls (or the autopilot's
   * orders when a screenshot scene drives it); every other player thinks for itself. With
   * `harmless` set (the title screen's backdrop) the clock never runs and nobody scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      for (const c of confetti) {
        if (!c.active) continue;
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 160 * dt;
        if (c.life <= 0 || c.y > PITCH.y + PITCH.height) c.active = false;
      }
      state.crowd = Math.max(0.3, state.crowd - dt * 0.25);
      if (state.goalTimer <= 0) {
        if (state.clock <= 0) {
          state.phase = 'over';
          return events | EVENT_OVER;
        }
        kickoff();
      }
      return events;
    }
    if (state.phase === 'over') return events;

    if (!harmless) {
      state.clock -= dt;
      if (state.kickoffTimer > 0) state.kickoffTimer -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        return events | EVENT_OVER;
      }
    }
    state.crowd = Math.max(0.2, state.crowd - dt * 0.06);

    // The human's player, then everyone else.
    const controlled = players[state.controlled];
    const humanMove = {
      mx: input?.mx ?? 0,
      my: input?.my ?? 0,
      sprint: !!input?.sprint,
      shoot: false,
      pass: false,
      power: 0.5,
    };
    movePlayer(controlled, humanMove, dt);
    if (input && !harmless) events |= humanKick(controlled, input);

    for (let i = 0; i < players.length; i += 1) {
      if (i === state.controlled) continue;
      const p = players[i];
      const move = aiThink(p, dt);
      movePlayer(p, move, dt);
      if (ball.owner === i && p.kickCd <= 0) {
        if (move.pass) {
          const mate = pickPassTarget(p);
          if (mate) {
            kickBall(p, mate.x + mate.vx * 0.18, mate.y + mate.vy * 0.18, BALL.passPower);
            events |= EVENT_KICK;
          }
        } else if (move.shoot) {
          events |= shootAtGoal(p, move.power);
        }
      }
    }

    events |= stepBall(dt, harmless);
    if (state.phase === 'goal') return events | EVENT_GOAL;
    events |= stepContacts(dt);

    // The human's controlled player follows the ball: switch when the ball changes hands.
    if (!harmless && (ball.owner < 0 || players[ball.owner].team !== HOME)) {
      pickControlled();
    } else if (!harmless && ball.owner >= 0 && players[ball.owner].team === HOME && players[ball.owner].role !== 'GK') {
      state.controlled = ball.owner;
    }
    return events;
  }

  reset();
  return { state, reset, step, minuteText, pickControlled, autoInput: (player, dt) => aiThink(player, dt) };
}
