// Game shell: state machine (start / play / paused / win / over), the frame
// loop, level flow, click-to-walk pathfinding, and screenshot staging.
import { VIEW_W, VIEW_H, TORCH_MAX, levelSpec, tunedSpec } from './config.js';
import { dailySeed } from './random.js';
import { generateMaze, findPath, keyOf } from './maze.js';
import { makePlayer, revealAround, updatePlayer } from './player.js';
import { bindInput } from './input.js';
import { sounds } from './audio.js';
import { render, mazeGeometry } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const baseSeed = seedParam !== null && seedParam !== '' ? Number(seedParam) : dailySeed();

function newLevel(level) {
  const base = levelSpec(level);
  const maze = generateMaze(baseSeed, level, base);
  const spec = tunedSpec(base, level, maze.solution.length);
  const state = {
    mode: 'start', level, seed: baseSeed, spec, maze,
    player: makePlayer(maze.start),
    explored: new Set(), trail: [{ x: maze.start.x, y: maze.start.y, heat: 1 }],
    steps: 0, time: 0, torch: TORCH_MAX, coinsTaken: 0, score: 0,
    message: '', messageT: 0, frozen: false,
  };
  revealAround(state, maze.start.x, maze.start.y);
  return state;
}

let state = newLevel(1);
const shot = params.get('shot');
if (shot) stageShot(state, shot);

function announce() {
  statusLine.textContent =
    `${state.mode}, level ${state.level}, torch ${Math.ceil(state.torch)}, ` +
    `steps ${state.steps}, explored ${state.explored.size} cells`;
}

function startPlay() {
  if (state.mode === 'start' || state.mode === 'paused') {
    state.mode = 'play';
    sounds.start();
  } else if (state.mode === 'win') {
    state = newLevel(state.level + 1);
    state.mode = 'play';
    sounds.start();
  } else if (state.mode === 'over') {
    state = newLevel(state.level);
    state.mode = 'play';
    sounds.start();
  }
  announce();
}

const input = bindInput(canvas, {
  onConfirm: startPlay,
  onPause() {
    if (state.mode === 'play') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'play';
    announce();
  },
  onRestart() {
    state = newLevel(state.level);
    state.mode = 'play';
    announce();
  },
  onDirection() {
    if (state.mode === 'start') startPlay();
    state.player.queue = []; // manual steering cancels click-to-walk
  },
  onTap(fx, fy) {
    if (state.mode !== 'play') { startPlay(); return; }
    // Convert the tap into a maze cell. Click-to-walk only retraces lanes
    // the torch has already lit: the target must be explored, and the BFS
    // route may only pass through explored cells. Dark lanes — the
    // lighthouse included — must be walked by hand, so a click can never
    // auto-solve the maze or erase the cost of a wrong turn.
    const geo = mazeGeometry(state.maze);
    const cx = Math.floor((fx * VIEW_W - geo.ox) / geo.cell);
    const cy = Math.floor((fy * VIEW_H - geo.oy) / geo.cell);
    if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return;
    if (!state.explored.has(keyOf(cx, cy))) {
      state.message = 'That lane is still dark — walk there first';
      state.messageT = 2.4;
      return;
    }
    const from = { x: state.player.tx, y: state.player.ty };
    const path = findPath(state.maze, from, { x: cx, y: cy }, state.explored);
    if (path) state.player.queue = path;
    else {
      state.message = 'No lit route there yet — explore closer first';
      state.messageT = 2.4;
    }
  },
});

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * devicePixelRatio);
  canvas.height = Math.round(VIEW_H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  canvas.style.left = `${Math.round((innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.round((innerHeight - VIEW_H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas);
fitCanvas();

let last = performance.now();
let animT = shot ? 2.35 : 0; // fixed phase keeps staged screenshots identical
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    animT += dt;
    const events = updatePlayer(state, dt, input.heldDirection());
    for (const event of events) sounds[event]?.();
    if (events.length) announce();
  }
  const scaleX = canvas.width / VIEW_W, scaleY = canvas.height / VIEW_H;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  render(ctx, state, animT);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
