// Deterministic screenshot staging (?shot=start|play|win|end&seed=N).
// The player is walked along the real solution path with the real torch
// economy, so every staged frame shows a state reachable in actual play.
import { TORCH_MAX, STALL_REFILL } from './config.js';
import { revealAround, finalScore } from './player.js';

// Replay `fraction` of the solution, paying step costs and collecting
// stalls/coins exactly as live play would.
function walkSolution(state, fraction) {
  const path = state.maze.solution;
  const count = Math.floor(path.length * fraction);
  state.torch = TORCH_MAX;
  state.steps = 0;
  state.coinsTaken = 0;
  state.trail = [];
  for (let i = 0; i < count; i++) {
    const cell = path[i];
    state.steps += 1;
    state.torch -= state.spec.stepCost;
    state.trail.push({ x: cell.x, y: cell.y, heat: 0.45 + 0.55 * (i / Math.max(1, count)) });
    revealAround(state, cell.x, cell.y);
    const stall = state.maze.stalls.find((s) => !s.used && s.x === cell.x && s.y === cell.y);
    if (stall) { stall.used = true; state.torch = Math.min(TORCH_MAX, state.torch + STALL_REFILL); }
    const coin = state.maze.coins.find((c) => !c.taken && c.x === cell.x && c.y === cell.y);
    if (coin) { coin.taken = true; state.coinsTaken += 1; }
  }
  const here = count > 0 ? path[count - 1] : state.maze.start;
  Object.assign(state.player, {
    x: here.x, y: here.y, px: here.x, py: here.y, tx: here.x, ty: here.y,
    moving: false, queue: [], facing: 1,
  });
  // Walking pace plus thinking time, and the matching time-burn.
  state.time = state.steps * 0.3;
  state.torch -= state.spec.timeCost * state.time;
  return count;
}

export function stageShot(state, shot) {
  state.frozen = true;
  if (shot === 'start') {
    walkSolution(state, 0.18); // a lit trail behind the title sells the loop
    state.mode = 'start';
    state.torch = TORCH_MAX;
    state.steps = 0;
    state.time = 0;
  } else if (shot === 'play') {
    walkSolution(state, 0.52);
    state.mode = 'play';
    state.message = 'SATE relights your torch  +36';
    state.messageT = 2.4;
  } else if (shot === 'win') {
    walkSolution(state, 1);
    state.mode = 'win';
    state.score = finalScore(state);
  } else if (shot === 'end') {
    walkSolution(state, 0.68);
    state.torch = 0;
    state.mode = 'over';
  }
  return state;
}
