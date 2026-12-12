// The minimap that fills in as you walk: only torch-lit, explored cells are
// drawn as market lanes; the rest stays night. The lighthouse beam is tall
// enough to see from anywhere, so its marker always pulses.
import { COLORS } from './config.js';
import { keyOf, cellAt } from './maze.js';

export function drawMinimap(ctx, state, rect, animT) {
  const { maze, explored } = state;
  const cell = Math.min(rect.w / maze.cols, rect.h / maze.rows);
  const ox = rect.x + (rect.w - cell * maze.cols) / 2;
  const oy = rect.y + (rect.h - cell * maze.rows) / 2;

  ctx.fillStyle = '#120b24';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(233,196,106,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

  // Unexplored night: a faint lattice so the missing map still reads.
  ctx.fillStyle = 'rgba(120,100,180,0.13)';
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (!explored.has(keyOf(x, y)))
        ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);

  // Explored lanes with their walls, stalls and coins.
  for (const k of explored) {
    const [x, y] = k.split(',').map(Number);
    const px = ox + x * cell, py = oy + y * cell;
    ctx.fillStyle = '#5b3a63';
    ctx.fillRect(px, py, cell, cell);
    const walls = cellAt(maze, x, y).walls;
    ctx.strokeStyle = '#e9c46a';
    ctx.lineWidth = Math.max(1.4, cell * 0.12);
    ctx.beginPath();
    if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }
  for (const stall of maze.stalls) {
    if (stall.used || !explored.has(keyOf(stall.x, stall.y))) continue;
    ctx.fillStyle = stall.roof;
    ctx.beginPath();
    ctx.arc(ox + (stall.x + 0.5) * cell, oy + (stall.y + 0.5) * cell, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const coin of maze.coins) {
    if (coin.taken || !explored.has(keyOf(coin.x, coin.y))) continue;
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.arc(ox + (coin.x + 0.5) * cell, oy + (coin.y + 0.5) * cell, cell * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Light trail on the map too: where you have actually walked.
  ctx.fillStyle = 'rgba(255,183,3,0.85)';
  for (const ember of state.trail)
    ctx.fillRect(ox + (ember.x + 0.32) * cell, oy + (ember.y + 0.32) * cell, cell * 0.36, cell * 0.36);

  // Lighthouse marker, always visible, gently pulsing.
  const ex = ox + (maze.exit.x + 0.5) * cell, ey = oy + (maze.exit.y + 0.5) * cell;
  const pulse = cell * (0.42 + 0.1 * Math.sin(animT * 4));
  ctx.strokeStyle = '#ffe66d';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(ex, ey, cell * 0.24, 0, Math.PI * 2); ctx.fill();

  // Player dot with a white ring.
  const p = state.player;
  const px = ox + (p.px + 0.5) * cell, py = oy + (p.py + 0.5) * cell;
  ctx.fillStyle = COLORS.torch;
  ctx.beginPath(); ctx.arc(px, py, cell * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, cell * 0.34, 0, Math.PI * 2); ctx.stroke();

  const pct = Math.round((explored.size / (maze.cols * maze.rows)) * 100);
  return pct;
}
