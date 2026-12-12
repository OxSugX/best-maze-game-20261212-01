// Player state and movement: smooth cell-to-cell walking, the torch economy
// (every step and second burns flame), stall refills, coins, win/lose.
import { TORCH_MAX, STALL_REFILL, COIN_SCORE, PLAYER_SPEED } from './config.js';
import { keyOf, openNeighbours } from './maze.js';

export function makePlayer(start) {
  return {
    x: start.x, y: start.y,       // current cell
    px: start.x, py: start.y,     // smooth render position, in cells
    tx: start.x, ty: start.y,     // cell being walked into
    moving: false, facing: 1, queue: [],
  };
}

// Reveal the cells the torchlight reaches: this is what fills the map in.
export function revealAround(state, cx, cy, radius = 2) {
  const { maze, explored } = state;
  for (let y = cy - radius; y <= cy + radius; y++)
    for (let x = cx - radius; x <= cx + radius; x++)
      if (x >= 0 && y >= 0 && x < maze.cols && y < maze.rows
        && Math.abs(x - cx) + Math.abs(y - cy) <= radius)
        explored.add(keyOf(x, y));
}

export function liveScore(state) {
  return state.coinsTaken * COIN_SCORE + state.explored.size * 2;
}

export function finalScore(state) {
  const timeBonus = Math.max(0, Math.round((240 - state.time) * 3));
  return liveScore(state) + Math.round(state.torch) * 10 + timeBonus;
}

// Try to start walking into a neighbouring cell. Returns false at a wall.
export function tryStep(state, dx, dy) {
  const p = state.player;
  if (p.moving) return false;
  const open = openNeighbours(state.maze, p.x, p.y)
    .some((n) => n.x === p.x + dx && n.y === p.y + dy);
  if (!open) return false;
  p.tx = p.x + dx;
  p.ty = p.y + dy;
  p.moving = true;
  if (dx !== 0) p.facing = dx;
  return true;
}

// Arriving on a cell: pay the step, leave light behind, collect, check fate.
function arrive(state, events) {
  const p = state.player;
  p.x = p.tx; p.y = p.ty; p.px = p.tx; p.py = p.ty; p.moving = false;
  state.steps += 1;
  state.torch -= state.spec.stepCost;
  state.trail.push({ x: p.x, y: p.y, heat: 1 });
  if (state.trail.length > 220) state.trail.shift();
  revealAround(state, p.x, p.y);
  events.push('step');

  const stall = state.maze.stalls.find((s) => !s.used && s.x === p.x && s.y === p.y);
  if (stall) {
    stall.used = true;
    state.torch = Math.min(TORCH_MAX, state.torch + STALL_REFILL);
    state.message = `${stall.name} relights your torch  +${STALL_REFILL}`;
    state.messageT = 2.4;
    events.push('relight');
  }
  const coin = state.maze.coins.find((c) => !c.taken && c.x === p.x && c.y === p.y);
  if (coin) {
    coin.taken = true;
    state.coinsTaken += 1;
    events.push('coin');
  }
  if (p.x === state.maze.exit.x && p.y === state.maze.exit.y) {
    state.mode = 'win';
    state.score = finalScore(state);
    events.push('win');
  } else if (state.torch <= 0) {
    state.torch = 0;
    state.mode = 'over';
    events.push('lose');
  }
}

// Advance one frame of play. `held` is the currently held direction or null.
// Returns sound-event names for the caller to play.
export function updatePlayer(state, dt, held) {
  const events = [];
  if (state.mode !== 'play') return events;
  state.time += dt;
  state.torch -= state.spec.timeCost * dt;
  if (state.messageT > 0) state.messageT -= dt;
  for (const ember of state.trail) ember.heat = Math.max(0.25, ember.heat - dt * 0.05);
  if (state.torch <= 0) {
    state.torch = 0;
    state.mode = 'over';
    events.push('lose');
    return events;
  }
  const p = state.player;
  if (!p.moving) {
    if (p.queue.length) {
      const next = p.queue.shift();
      tryStep(state, next.x - p.x, next.y - p.y);
    } else if (held) {
      if (!tryStep(state, held.dx, held.dy) && held.fresh) events.push('bump');
    }
  }
  if (p.moving) {
    const dx = p.tx - p.px, dy = p.ty - p.py;
    const dist = Math.hypot(dx, dy);
    const travel = PLAYER_SPEED * dt;
    if (travel >= dist) arrive(state, events);
    else { p.px += (dx / dist) * travel; p.py += (dy / dist) * travel; }
  }
  return events;
}
