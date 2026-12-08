// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas shapes and text only: the pitch and its markings, the stands and their crowd,
// the two kits, the ball, the scoreboard and the panels. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 36, bottom: 78 };
const CROWD_COLORS = ['#ffd9a0', '#ff9d76', '#8fd0ff', '#fff3d6', '#c9b8ff', '#9be8a4'];
const CONFETTI_COLORS = ['#ffc93c', '#ff7a1a', '#3b7bff', '#7ee081', '#ff5d8f'];

/** Crowd seats: fixed positions from a tiny seeded generator, so every load looks the same. */
function buildCrowd() {
  const seats = [];
  let a = 1234567;
  const next = () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    return a / 0x7fffffff;
  };
  const margin = 14;
  for (let y = PITCH.y - 62; y < PITCH.y - margin; y += 15) {
    for (let x = PITCH.x - 66; x < PITCH.x + PITCH.width + 66; x += 15) {
      if (next() < 0.82) seats.push({ x: x + next() * 8, y: y + next() * 6, c: Math.floor(next() * CROWD_COLORS.length), p: next() * 6.28 });
    }
  }
  for (let y = PITCH.y + PITCH.height + margin; y < PITCH.y + PITCH.height + 62; y += 15) {
    for (let x = PITCH.x - 66; x < PITCH.x + PITCH.width + 66; x += 15) {
      if (next() < 0.82) seats.push({ x: x + next() * 8, y: y + next() * 6, c: Math.floor(next() * CROWD_COLORS.length), p: next() * 6.28 });
    }
  }
  for (let x = PITCH.x - 66; x < PITCH.x - margin; x += 15) {
    for (let y = PITCH.y - 10; y < PITCH.y + PITCH.height + 10; y += 15) {
      if (next() < 0.82) seats.push({ x: x + next() * 8, y: y + next() * 6, c: Math.floor(next() * CROWD_COLORS.length), p: next() * 6.28 });
    }
  }
  for (let x = PITCH.x + PITCH.width + margin; x < PITCH.x + PITCH.width + 66; x += 15) {
    for (let y = PITCH.y - 10; y < PITCH.y + PITCH.height + 10; y += 15) {
      if (next() < 0.82) seats.push({ x: x + next() * 8, y: y + next() * 6, c: Math.floor(next() * CROWD_COLORS.length), p: next() * 6.28 });
    }
  }
  return seats;
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const crowd = buildCrowd();
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawStands(state, time) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A low sun glow over the far stand.
    const glow = context.createRadialGradient(FIELD.width / 2, 0, 10, FIELD.width / 2, 0, 520);
    glow.addColorStop(0, 'rgba(255,170,60,0.28)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, FIELD.width, 300);
    context.fillStyle = PALETTE.standEdge;
    context.fillRect(PITCH.x - 74, PITCH.y - 70, PITCH.width + 148, PITCH.height + 140);
    context.fillStyle = PALETTE.stand;
    context.fillRect(PITCH.x - 70, PITCH.y - 66, PITCH.width + 140, PITCH.height + 132);
    const energy = state.crowd;
    for (let i = 0; i < crowd.length; i += 1) {
      const seat = crowd[i];
      const bounce = Math.sin(time * 5 + seat.p) * 2.5 * energy + (energy > 0.8 ? Math.abs(Math.sin(time * 9 + seat.p)) * 5 : 0);
      context.fillStyle = CROWD_COLORS[seat.c];
      context.beginPath();
      context.arc(seat.x, seat.y - bounce, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 108, 150, PITCH.height - 216);
      context.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 178, 62, PITCH.height - 356);
      context.beginPath();
      context.arc(x0 + dir * 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      context.fill();
      // Corner arcs.
      const cy = side === 0 ? PITCH.y : PITCH.y + PITCH.height;
      context.beginPath();
      context.arc(x0, cy, 22, side === 0 ? 0 : Math.PI, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
      context.stroke();
      const cy2 = side === 0 ? PITCH.y + PITCH.height : PITCH.y;
      context.beginPath();
      context.arc(x0, cy2, 22, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? 0 : Math.PI);
      context.stroke();
    }
  }

  function drawGoal(team) {
    const gx = team === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = team === 0 ? -1 : 1;
    const cy = PITCH.y + PITCH.height / 2;
    const top = cy - GOAL.width / 2;
    // Net: a pale box behind the line, with a mesh.
    context.fillStyle = 'rgba(255,255,255,0.10)';
    context.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, GOAL.width);
    context.strokeStyle = PALETTE.net;
    context.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const y = top + (i * GOAL.width) / 4;
      context.beginPath();
      context.moveTo(gx, y);
      context.lineTo(gx + dir * GOAL.depth, y);
      context.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const x = gx + dir * ((i * GOAL.depth) / 3);
      context.beginPath();
      context.moveTo(x, top);
      context.lineTo(x, top + GOAL.width);
      context.stroke();
    }
    // Posts and crossbar.
    context.strokeStyle = PALETTE.post;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(gx, top);
    context.lineTo(gx + dir * GOAL.depth, top);
    context.lineTo(gx + dir * GOAL.depth, top + GOAL.width);
    context.lineTo(gx, top + GOAL.width);
    context.stroke();
    context.fillStyle = PALETTE.post;
    context.fillRect(gx - 3, top - 3, 6, 6);
    context.fillRect(gx - 3, top + GOAL.width - 3, 6, 6);
  }

  function drawPlayer(p, state, time) {
    const team = TEAMS[p.team];
    const bounce = p.celebrate > 0 ? Math.abs(Math.sin(time * 10)) * 8 : 0;
    const x = p.x;
    const y = p.y - bounce;
    // Shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius * 0.9, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Kit: circle, trim ring, number.
    context.fillStyle = p.role === 'GK' ? team.keeper : team.kit;
    context.beginPath();
    context.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = team.trim;
    context.lineWidth = 2.5;
    context.stroke();
    context.fillStyle = p.role === 'GK' ? '#20301f' : team.dark;
    text(String(p.number), x, y + 5, 15, p.role === 'GK' ? '#20301f' : '#ffffff', 'center', '700 ');
    // Facing tick.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + p.fx * (PLAYER.radius - 3), y + p.fy * (PLAYER.radius - 3));
    context.lineTo(x + p.fx * (PLAYER.radius + 5), y + p.fy * (PLAYER.radius + 5));
    context.stroke();
    // The human's player: a ring and a YOU marker.
    if (state.controlled === state.players.indexOf(p)) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(x, y, PLAYER.radius + 5, 0, Math.PI * 2);
      context.stroke();
      const bob = Math.sin(time * 4) * 3;
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.moveTo(x, y - PLAYER.radius - 16 + bob);
      context.lineTo(x - 7, y - PLAYER.radius - 26 + bob);
      context.lineTo(x + 7, y - PLAYER.radius - 26 + bob);
      context.closePath();
      context.fill();
      text('YOU', x, y - PLAYER.radius - 30 + bob, 12, '#ffffff', 'center', '700 ');
    }
  }

  function drawBall(ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const lift = Math.min(10, speed / 90);
    // Shadow shrinks as the ball rises on a hard shot.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL.radius + 2, BALL.radius * (1 - lift / 30), 4.5, 0, 0, Math.PI * 2);
    context.fill();
    const y = ball.y - lift;
    // A pale halo so the white ball never disappears into a white line or a kit.
    context.fillStyle = 'rgba(255,255,255,0.22)';
    context.beginPath();
    context.arc(ball.x, y, BALL.radius + 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = BALL.ball;
    context.beginPath();
    context.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = 2;
    context.stroke();
    // Pentagon marks, spun by the ball's roll.
    context.fillStyle = BALL.ballMark;
    for (let i = 0; i < 3; i += 1) {
      const a = ball.spin + (i * Math.PI * 2) / 3;
      context.beginPath();
      context.arc(ball.x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      if (!c.active) continue;
      context.fillStyle = CONFETTI_COLORS[c.color];
      context.fillRect(c.x, c.y, 6, 4);
    }
  }

  function drawScoreboard(state) {
    const w = 460;
    const h = 88;
    const x = (FIELD.width - w) / 2;
    const y = 8;
    context.fillStyle = PALETTE.hud;
    context.beginPath();
    context.roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 1;
    context.stroke();
    // Team colour chips.
    context.fillStyle = TEAMS[0].color;
    context.fillRect(x + 14, y + 14, 26, 26);
    context.fillStyle = TEAMS[1].color;
    context.fillRect(x + w - 40, y + 14, 26, 26);
    context.textBaseline = 'alphabetic';
    text(TEAMS[0].short, x + 48, y + 37, 24, PALETTE.text, 'left', '700 ');
    text(TEAMS[1].short, x + w - 48, y + 37, 24, PALETTE.text, 'right', '700 ');
    text(scoreLabel(`${state.score[0]}  –  ${state.score[1]}`), FIELD.width / 2, y + 38, 30, PALETTE.text, 'center', '800 ');
    const elapsed = MATCH_SECONDS - state.clock + 1e-6;
    const m = Math.floor(elapsed / 60);
    const s = Math.floor(elapsed % 60);
    text(clockLabel(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`), FIELD.width / 2, y + 72, 22, PALETTE.gold, 'center', '700 ');
  }

  function drawStamina(state) {
    const p = state.players[state.controlled];
    if (!p) return;
    const x = 24;
    const y = FIELD.height - 52;
    context.fillStyle = PALETTE.hud;
    context.beginPath();
    context.roundRect(x - 8, y - 8, 240, 40, 10);
    context.fill();
    text('SPRINT', x, y + 15, 14, PALETTE.muted, 'left', '700 ');
    context.fillStyle = PALETTE.staminaEmpty;
    context.beginPath();
    context.roundRect(x + 62, y + 2, 150, 14, 7);
    context.fill();
    context.fillStyle = p.stamina > 30 ? PALETTE.stamina : '#ffb347';
    context.beginPath();
    context.roundRect(x + 62, y + 2, 150 * (p.stamina / 100), 14, 7);
    context.fill();
  }

  let hintsWidth = 0;
  function drawHints() {
    const label = 'WASD / arrows move · Space shoot (hold to charge) · X pass · Shift sprint · click to shoot · P pause · M mute';
    if (hintsWidth === 0) {
      context.font = '15px system-ui, -apple-system, "Segoe UI", sans-serif';
      hintsWidth = context.measureText(label).width;
    }
    const w = hintsWidth + 28;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height - 34;
    context.fillStyle = 'rgba(20,14,6,0.72)';
    context.beginPath();
    context.roundRect(x, y, w, 26, 13);
    context.fill();
    text(label, FIELD.width / 2, y + 18, 15, 'rgba(255,248,236,0.85)', 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', '800 ');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center', '700 ');
  }

  function drawGoalBanner(state) {
    const goal = state.lastGoal;
    if (goal.team < 0) return;
    const team = TEAMS[goal.team];
    const y = 150;
    context.fillStyle = 'rgba(20,14,6,0.82)';
    context.fillRect(0, y - 58, FIELD.width, 132);
    context.fillStyle = team.color;
    context.fillRect(0, y - 58, FIELD.width, 6);
    context.fillRect(0, y + 68, FIELD.width, 6);
    context.textBaseline = 'alphabetic';
    text('GOAL!', FIELD.width / 2, y + 8, 64, PALETTE.gold, 'center', '900 ');
    const scorer = goal.scorer >= 0 ? state.players[goal.scorer] : null;
    const line = scorer
      ? `${team.name} — No. ${scorer.number} scores in the ${goal.minute} minute`
      : `${team.name} score in the ${goal.minute} minute`;
    text(line, FIELD.width / 2, y + 52, 24, PALETTE.text, 'center');
  }

  const TITLE_LINES = [
    'Ember Rovers vs Harbour Blues — a two-minute match',
    'Dribble, pass and shoot. First team to lead at full time wins.',
    'Move with WASD or the arrow keys. Space shoots, X passes,',
    'Shift sprints (watch your stamina), click to shoot at a spot.',
    '',
  ];
  const PAUSED_LINES = ['The match waits for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the stands, the pitch, the players and the ball, then the HUD or a panel. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state, time);
    drawPitch();
    drawGoal(0);
    drawGoal(1);
    drawConfetti(state);
    // Players sorted by y so the nearer ones draw on top.
    const order = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of order) drawPlayer(p, state, time);
    drawBall(state.ball);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best;
      drawPanel('SUNSET STRIKERS', TITLE_LINES, 'Press Space or click to kick off');
      return;
    }
    drawScoreboard(state);
    if (state.phase === 'goal') drawGoalBanner(state);
    if (screen === SCREEN_PLAY) {
      drawStamina(state);
      drawHints();
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const home = state.score[0];
      const away = state.score[1];
      const result = home > away
        ? 'Ember Rovers win the evening!'
        : away > home
          ? 'Harbour Blues take it — run it back?'
          : 'All square at the sunset whistle.';
      OVER_LINES[0] = `${TEAMS[0].name} ${home} – ${away} ${TEAMS[1].name}`;
      OVER_LINES[1] = result;
      OVER_LINES[2] = `Shots: ${state.shots[0]} – ${state.shots[1]}   ${best}`;
      drawPanel('FULL TIME', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
