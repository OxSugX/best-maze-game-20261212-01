// All drawing, in code: night sky, batik-trimmed market walls, lanterns,
// food stalls, the rotating lighthouse beam, the torch-bearer, HUD panel,
// and the start / win / game-over screens. No images, no fonts to load.
import { VIEW_W, VIEW_H, MAZE_RECT, PANEL_RECT, TORCH_MAX, COLORS } from './config.js';
import { keyOf, cellAt } from './maze.js';
import { liveScore } from './player.js';
import { drawMinimap } from './minimap.js';

const LANTERN_COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'];

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_RECT.w / maze.cols, MAZE_RECT.h / maze.rows);
  return {
    cell,
    ox: MAZE_RECT.x + (MAZE_RECT.w - cell * maze.cols) / 2,
    oy: MAZE_RECT.y + (MAZE_RECT.h - cell * maze.rows) / 2,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawSky(ctx, animT) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Deterministic stars + a crescent moon over the market.
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % VIEW_W, y = (i * 89.3) % 300;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(animT * 2 + i);
    ctx.fillStyle = '#ffeec2';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7e8b0';
  ctx.beginPath(); ctx.arc(852, 40, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.skyTop;
  ctx.beginPath(); ctx.arc(862, 33, 17, 0, Math.PI * 2); ctx.fill();
}

function drawFloorAndWalls(ctx, state, geo) {
  const { maze, explored } = state;
  const { cell, ox, oy } = geo;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      const lit = explored.has(keyOf(x, y));
      ctx.fillStyle = lit ? COLORS.exploredFloor : ((x + y) % 2 ? COLORS.floor : COLORS.floorAlt);
      ctx.fillRect(px, py, cell, cell);
      // Batik kawung dots on the paving.
      ctx.fillStyle = lit ? 'rgba(255,214,165,0.20)' : 'rgba(180,160,220,0.10)';
      ctx.beginPath();
      ctx.arc(px + cell / 2, py + cell / 2, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Walls as chunky teal market partitions with a gold batik trim line.
  const thick = Math.max(5, cell * 0.16);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const walls = cellAt(maze, x, y).walls;
      const px = ox + x * cell, py = oy + y * cell;
      const segs = [];
      if (walls.n) segs.push([px, py, px + cell, py]);
      if (walls.w) segs.push([px, py, px, py + cell]);
      if (y === maze.rows - 1 && walls.s) segs.push([px, py + cell, px + cell, py + cell]);
      if (x === maze.cols - 1 && walls.e) segs.push([px + cell, py, px + cell, py + cell]);
      for (const [x1, y1, x2, y2] of segs) {
        ctx.strokeStyle = COLORS.wall;
        ctx.lineWidth = thick + 3;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = COLORS.wallTop;
        ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = 'rgba(233,196,106,0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
  }
}

function drawTrail(ctx, state, geo) {
  const { cell, ox, oy } = geo;
  // The trail of light: embers left on every lane already walked.
  for (const ember of state.trail) {
    const cx = ox + (ember.x + 0.5) * cell, cy = oy + (ember.y + 0.5) * cell;
    const r = cell * 0.34 * ember.heat + 3;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
    glow.addColorStop(0, `rgba(255,183,3,${0.5 * ember.heat})`);
    glow.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,220,120,${0.75 * ember.heat})`;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, cell * 0.09), 0, Math.PI * 2); ctx.fill();
  }
}

function drawStallsAndCoins(ctx, state, geo, animT) {
  const { cell, ox, oy } = geo;
  for (const coin of state.maze.coins) {
    if (coin.taken) continue;
    const cx = ox + (coin.x + 0.5) * cell, cy = oy + (coin.y + 0.5) * cell;
    const squash = Math.abs(Math.sin(animT * 3 + coin.x * 1.7 + coin.y));
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * 0.2 * (0.35 + 0.65 * squash), cell * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  for (const stall of state.maze.stalls) {
    const px = ox + stall.x * cell, py = oy + stall.y * cell;
    const dim = stall.used;
    ctx.globalAlpha = dim ? 0.38 : 1;
    if (!dim) {
      const glow = ctx.createRadialGradient(px + cell / 2, py + cell / 2, 0, px + cell / 2, py + cell / 2, cell * 1.15);
      glow.addColorStop(0, 'rgba(255,190,80,0.4)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - cell * 0.6, py - cell * 0.6, cell * 2.2, cell * 2.2);
    }
    // Counter + striped awning + name board.
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(px + cell * 0.12, py + cell * 0.52, cell * 0.76, cell * 0.4);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#fff6e5' : stall.color;
      ctx.beginPath();
      ctx.moveTo(px + cell * (0.06 + i * 0.22), py + cell * 0.5);
      ctx.lineTo(px + cell * (0.16 + i * 0.22), py + cell * 0.14);
      ctx.lineTo(px + cell * (0.38 + i * 0.22), py + cell * 0.14);
      ctx.lineTo(px + cell * (0.28 + i * 0.22), py + cell * 0.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = stall.roof;
    roundRect(ctx, px + cell * 0.08, py + cell * 0.6, cell * 0.84, cell * 0.3, 4);
    ctx.fill();
    text(ctx, stall.name, px + cell / 2, py + cell * 0.76, Math.max(10, cell * 0.3), '#2b1608', 'center', 900);
    ctx.globalAlpha = 1;
  }
  // Hanging paper lanterns.
  for (const lantern of state.maze.lanterns) {
    const cx = ox + (lantern.x + 0.5) * cell, cy = oy + (lantern.y + 0.24) * cell;
    const sway = Math.sin(animT * 1.6 + lantern.x * 2.1 + lantern.y) * 2;
    ctx.strokeStyle = 'rgba(255,240,200,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, oy + lantern.y * cell); ctx.lineTo(cx + sway, cy - cell * 0.14); ctx.stroke();
    ctx.fillStyle = LANTERN_COLORS[lantern.hue];
    ctx.beginPath();
    ctx.ellipse(cx + sway, cy, cell * 0.15, cell * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx + sway, cy, cell * 0.06, cell * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLighthouse(ctx, state, geo, animT) {
  const { cell, ox, oy } = geo;
  const ex = ox + (state.maze.exit.x + 0.5) * cell;
  const ey = oy + (state.maze.exit.y + 0.5) * cell;
  // Rotating beam first, so it sweeps over the market roofline.
  const angle = animT * 0.9;
  for (const flip of [0, Math.PI]) {
    const a = angle + flip;
    const grad = ctx.createRadialGradient(ex, ey, 0, ex, ey, cell * 7);
    grad.addColorStop(0, 'rgba(255,240,170,0.34)');
    grad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.arc(ex, ey, cell * 7, a - 0.16, a + 0.16);
    ctx.closePath(); ctx.fill();
  }
  const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, cell * 1.7);
  glow.addColorStop(0, 'rgba(255,236,160,0.75)');
  glow.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ex, ey, cell * 1.7, 0, Math.PI * 2); ctx.fill();
  // Striped tower rising above its cell, lamp room on top.
  const w = cell * 0.52, top = ey - cell * 1.05, bottom = ey + cell * 0.48;
  for (let i = 0; i < 4; i++) {
    const y1 = top + ((bottom - top) * i) / 4, y2 = top + ((bottom - top) * (i + 1)) / 4;
    const inset = (i / 4) * cell * 0.07;
    ctx.fillStyle = i % 2 ? '#fff6e5' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(ex - w / 2 + inset, y2);
    ctx.lineTo(ex - w / 2 + cell * 0.07, y1);
    ctx.lineTo(ex + w / 2 - cell * 0.07, y1);
    ctx.lineTo(ex + w / 2 - inset, y2);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(ex - w * 0.34, top - cell * 0.3, w * 0.68, cell * 0.32);
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath(); ctx.arc(ex, top - cell * 0.14, cell * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(ex - w * 0.44, top - cell * 0.3);
  ctx.lineTo(ex, top - cell * 0.58);
  ctx.lineTo(ex + w * 0.44, top - cell * 0.3);
  ctx.closePath(); ctx.fill();
  text(ctx, 'EXIT', ex, bottom + cell * 0.22, Math.max(11, cell * 0.34), '#ffe66d', 'center', 900);
}

function drawPlayer(ctx, state, geo, animT) {
  const { ox, oy } = geo;
  const cell = geo.cell * 1.18; // chunkier hero, reads at thumbnail size
  const p = state.player;
  const cx = ox + (p.px + 0.5) * geo.cell, cy = oy + (p.py + 0.5) * geo.cell;
  const torchFrac = Math.max(0, state.torch / TORCH_MAX);
  // Torchlight pool: shrinks as the flame dies.
  const radius = cell * (1.5 + 2.6 * torchFrac);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255,190,70,0.42)');
  glow.addColorStop(0.6, 'rgba(255,140,40,0.16)');
  glow.addColorStop(1, 'rgba(255,120,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();

  const bob = p.moving ? Math.abs(Math.sin(animT * 14)) * cell * 0.06 : 0;
  const bodyY = cy + cell * 0.1 - bob;
  // Sarong + shirt + head, drawn chunky so it reads at thumbnail size.
  ctx.fillStyle = '#7b2cbf';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.2, bodyY + cell * 0.38);
  ctx.lineTo(cx - cell * 0.13, bodyY);
  ctx.lineTo(cx + cell * 0.13, bodyY);
  ctx.lineTo(cx + cell * 0.2, bodyY + cell * 0.38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(cx - cell * 0.2, bodyY + cell * 0.24, cell * 0.4, cell * 0.07);
  ctx.fillStyle = '#06d6a0';
  roundRect(ctx, cx - cell * 0.17, bodyY - cell * 0.3, cell * 0.34, cell * 0.34, cell * 0.1);
  ctx.fill();
  ctx.fillStyle = '#f2c094';
  ctx.beginPath(); ctx.arc(cx, bodyY - cell * 0.44, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241735';
  ctx.beginPath(); ctx.arc(cx, bodyY - cell * 0.52, cell * 0.17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(cx - cell * 0.17, bodyY - cell * 0.56, cell * 0.34, cell * 0.08);
  // Torch in the facing hand, flame flickering with the remaining fuel.
  const handX = cx + p.facing * cell * 0.3, handY = bodyY - cell * 0.18;
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = Math.max(3, cell * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(handX, handY + cell * 0.16); ctx.lineTo(handX, handY - cell * 0.18); ctx.stroke();
  if (state.torch > 0) {
    const flicker = 1 + Math.sin(animT * 17) * 0.18;
    const flameH = cell * (0.22 + 0.3 * torchFrac) * flicker;
    ctx.fillStyle = '#ff8500';
    ctx.beginPath();
    ctx.ellipse(handX, handY - cell * 0.18 - flameH / 2, cell * 0.13, flameH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.ellipse(handX, handY - cell * 0.18 - flameH * 0.32, cell * 0.07, flameH * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fireflies drifting around the flame.
  ctx.fillStyle = 'rgba(190,255,160,0.8)';
  for (let i = 0; i < 7; i++) {
    const a = animT * (0.7 + i * 0.13) + i * 2.4;
    const r = cell * (0.7 + 0.35 * Math.sin(animT + i * 3));
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, state) {
  text(ctx, 'MERCUSUAR PASAR MALAM', 26, 30, 34, '#ffe66d', 'left', 900);
  text(ctx, 'Lighthouse Night Market Maze — reach the lighthouse before your torch dies',
    26, 62, 17, COLORS.dim, 'left', 600);
  text(ctx, `DAILY SEED ${state.seed}`, VIEW_W - 26, 30, 22, COLORS.ink, 'right', 800);
  text(ctx, `LEVEL ${state.level}`, VIEW_W - 26, 60, 22, COLORS.torch, 'right', 900);
}

function drawPanel(ctx, state, animT) {
  const { x, y, w, h } = PANEL_RECT;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();

  const pct = drawMinimap(ctx, state, { x: x + 16, y: y + 52, w: w - 32, h: 252 }, animT);
  text(ctx, 'MAP FILLS AS YOU WALK', x + w / 2, y + 28, 21, '#ffe66d', 'center', 900);
  text(ctx, `${pct}% explored`, x + w / 2, y + 322, 19, COLORS.dim, 'center', 700);

  // Torch bar: the whole game in one gauge.
  const barX = x + 20, barY = y + 356, barW = w - 40;
  text(ctx, 'TORCH', barX, barY - 16, 19, COLORS.ink, 'left', 900);
  text(ctx, `${Math.ceil(state.torch)} / ${TORCH_MAX}`, barX + barW, barY - 16, 19,
    state.torch < 25 ? COLORS.torchLow : COLORS.torch, 'right', 900);
  ctx.fillStyle = '#120b24';
  roundRect(ctx, barX, barY, barW, 26, 13); ctx.fill();
  const frac = Math.max(0, state.torch / TORCH_MAX);
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#ff8500');
  grad.addColorStop(1, state.torch < 25 ? '#ef476f' : '#ffd60a');
  ctx.fillStyle = grad;
  if (frac > 0.01) { roundRect(ctx, barX + 2, barY + 2, (barW - 4) * frac, 22, 11); ctx.fill(); }
  // Low-flame warning: the bar turning red alone is easy to miss mid-maze,
  // so spell out the next move while there is still time to act on it.
  if (state.mode === 'play' && state.torch < 25) {
    const stallsLeft = state.maze.stalls.some((s) => !s.used);
    const blink = Math.sin(animT * 6) > -0.2;
    if (blink) {
      text(ctx,
        stallsLeft ? '⚠ Torch low — detour to a food stall!' : '⚠ Torch low — run for the lighthouse!',
        x + w / 2, barY + 48, 17, COLORS.torchLow, 'center', 800);
    }
  }

  const stats = [
    ['TIME', formatTime(state.time)],
    ['STEPS', String(state.steps)],
    ['SCORE', String(state.mode === 'win' ? state.score : liveScore(state))],
    ['COINS', `${state.coinsTaken} / ${state.maze.coins.length}`],
  ];
  stats.forEach(([label, value], i) => {
    const colX = x + 20 + (i % 2) * (w / 2);
    const rowY = y + 428 + Math.floor(i / 2) * 74;
    text(ctx, label, colX, rowY, 16, COLORS.dim, 'left', 800);
    text(ctx, value, colX, rowY + 30, 36, COLORS.ink, 'left', 900);
  });

  text(ctx, 'WASD / arrows · click lit lanes to retrace', x + w / 2, y + h - 46, 17, COLORS.dim, 'center', 600);
  text(ctx, 'P pause · R restart · Enter start', x + w / 2, y + h - 20, 17, COLORS.dim, 'center', 600);
}

function drawMessage(ctx, state) {
  if (state.messageT <= 0 || !state.message) return;
  ctx.globalAlpha = Math.min(1, state.messageT);
  const w = 520;
  ctx.fillStyle = 'rgba(18,11,36,0.88)';
  roundRect(ctx, MAZE_RECT.x + (MAZE_RECT.w - w) / 2, MAZE_RECT.y + 14, w, 44, 22);
  ctx.fill();
  ctx.strokeStyle = COLORS.torch; ctx.lineWidth = 2;
  roundRect(ctx, MAZE_RECT.x + (MAZE_RECT.w - w) / 2, MAZE_RECT.y + 14, w, 44, 22);
  ctx.stroke();
  text(ctx, state.message, MAZE_RECT.x + MAZE_RECT.w / 2, MAZE_RECT.y + 37, 21, '#ffe66d', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, state, animT) {
  if (state.mode === 'play') return;
  ctx.fillStyle = 'rgba(8,6,24,0.62)';
  ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.w, MAZE_RECT.h);
  const cx = MAZE_RECT.x + MAZE_RECT.w / 2;
  let cy = MAZE_RECT.y + 120;
  const pulse = 1 + Math.sin(animT * 4) * 0.03;

  if (state.mode === 'start') {
    text(ctx, 'MERCUSUAR', cx, cy, 74 * pulse, '#ffe66d', 'center', 900);
    text(ctx, 'PASAR MALAM', cx, cy + 72, 74 * pulse, '#ff8fab', 'center', 900);
    const lines = [
      'A seeded maze through an Indonesian night market.',
      'Your torch burns with every step and every second —',
      'wrong turns cost flame. Relight it at food stalls:',
      'SATE · ES TEH · JAGUNG · KOPI · BAKSO',
      'Leave a trail of light, fill the map as you walk,',
      'and reach the lighthouse before the flame dies.',
      `Daily seed ${state.seed} · Level ${state.level} · WASD / arrows · click lit lanes`,
    ];
    lines.forEach((line, i) => text(ctx, line, cx, cy + 150 + i * 34, 23, COLORS.ink, 'center', 650));
    text(ctx, '▶  PRESS ENTER OR CLICK TO START', cx, cy + 150 + lines.length * 34 + 26, 27, COLORS.good, 'center', 900);
  } else if (state.mode === 'win') {
    text(ctx, '🏮 LIGHTHOUSE REACHED!', cx, cy + 30, 56 * pulse, '#ffe66d', 'center', 900);
    const rows = [
      `Score  ${state.score}`,
      `Time  ${formatTime(state.time)}   ·   Steps  ${state.steps}`,
      `Torch left  ${Math.ceil(state.torch)}   ·   Coins  ${state.coinsTaken}`,
      `Map explored  ${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`,
    ];
    rows.forEach((line, i) => text(ctx, line, cx, cy + 130 + i * 48, 32, COLORS.ink, 'center', 800));
    text(ctx, `▶  ENTER: LEVEL ${state.level + 1} — BIGGER MARKET, THIRSTIER TORCH`,
      cx, cy + 130 + rows.length * 48 + 30, 24, COLORS.good, 'center', 900);
  } else if (state.mode === 'over') {
    text(ctx, '🌑 THE TORCH DIED', cx, cy + 30, 60 * pulse, '#ff8fab', 'center', 900);
    const rows = [
      'Darkness wins this round of the night market.',
      `Survived  ${formatTime(state.time)}   ·   Steps  ${state.steps}`,
      `Score  ${liveScore(state)}   ·   Coins  ${state.coinsTaken}`,
      'Tip: detour to a stall before the flame runs low.',
    ];
    rows.forEach((line, i) => text(ctx, line, cx, cy + 130 + i * 48, 30, COLORS.ink, 'center', 750));
    text(ctx, '▶  PRESS ENTER OR R TO TRY THE SAME SEED AGAIN',
      cx, cy + 130 + rows.length * 48 + 30, 24, COLORS.good, 'center', 900);
  } else if (state.mode === 'paused') {
    text(ctx, '⏸ PAUSED', cx, MAZE_RECT.y + MAZE_RECT.h / 2 - 20, 58, '#ffe66d', 'center', 900);
    text(ctx, 'Press P or Enter to keep walking', cx, MAZE_RECT.y + MAZE_RECT.h / 2 + 36, 24, COLORS.ink, 'center', 700);
  }
}

export function render(ctx, state, animT) {
  drawSky(ctx, animT);
  drawTopBar(ctx, state);
  const geo = mazeGeometry(state.maze);
  // Market board behind the maze.
  ctx.fillStyle = '#1a1030';
  roundRect(ctx, MAZE_RECT.x - 6, MAZE_RECT.y - 6, MAZE_RECT.w + 12, MAZE_RECT.h + 12, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,196,106,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, MAZE_RECT.x - 6, MAZE_RECT.y - 6, MAZE_RECT.w + 12, MAZE_RECT.h + 12, 16);
  ctx.stroke();
  drawFloorAndWalls(ctx, state, geo);
  drawTrail(ctx, state, geo);
  drawStallsAndCoins(ctx, state, geo, animT);
  drawLighthouse(ctx, state, geo, animT);
  drawPlayer(ctx, state, geo, animT);
  drawPanel(ctx, state, animT);
  drawMessage(ctx, state);
  drawOverlay(ctx, state, animT);
}
