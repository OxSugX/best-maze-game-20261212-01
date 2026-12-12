// Pure maze logic (no DOM): seeded generation, stall/coin placement, BFS
// pathfinding. Imported by the game and by Node playtests alike.
import { makeRng, shuffle } from './random.js';
import { STALL_MENU } from './config.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const keyOf = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const cellAt = (maze, x, y) => maze.cells[y * maze.cols + x];

// Neighbours reachable without crossing a wall.
export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first shortest path; returns the cells after `from`, ending at `to`.
// With `allowed` (a Set of "x,y" keys), the route may only enter allowed
// cells — click-to-walk passes the explored set, so a click can retrace lit
// lanes but can never chart a route through dark, unexplored ones.
export function findPath(maze, from, to, allowed = null) {
  if (from.x === to.x && from.y === to.y) return [];
  if (allowed && !allowed.has(keyOf(to.x, to.y))) return null;
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const k = keyOf(next.x, next.y);
      if (prev.has(k)) continue;
      if (allowed && !allowed.has(k)) continue;
      prev.set(k, cur);
      if (next.x === to.x && next.y === to.y) {
        const path = [];
        let node = next;
        while (node && !(node.x === from.x && node.y === from.y)) {
          path.unshift({ x: node.x, y: node.y });
          node = prev.get(keyOf(node.x, node.y));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

function carveMaze(rng, cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
  const maze = { cols, rows, cells };
  // Recursive-backtracker, iterative: one perfect maze, no unreachable cell.
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !cellAt(maze, nx, ny).seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const next = cellAt(maze, cur.x + dir.dx, cur.y + dir.dy);
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: knock through a few extra walls so routes genuinely compete —
  // a shortcut past a stall versus a safe loop to relight the torch.
  const extra = Math.floor(cols * rows * 0.12);
  for (let i = 0; i < extra; i++) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    cell.walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
  }
  for (const cell of cells) delete cell.seen;
  return maze;
}

// Build one level: start bottom-left, lighthouse top-right, stalls biased to
// dead ends (the natural wrong turns), coins scattered as risky detours.
export function generateMaze(seed, level, spec) {
  const rng = makeRng(`${seed}:level:${level}`);
  const maze = carveMaze(rng, spec.cols, spec.rows);
  maze.start = { x: 0, y: spec.rows - 1 };
  maze.exit = { x: spec.cols - 1, y: 0 };
  maze.solution = findPath(maze, maze.start, maze.exit) || [];

  const degree = (c) => openNeighbours(maze, c.x, c.y).length;
  const far = (c) => Math.abs(c.x - maze.start.x) + Math.abs(c.y - maze.start.y) > 4
    && !(c.x === maze.exit.x && c.y === maze.exit.y);
  const deadEnds = shuffle(rng, maze.cells.filter((c) => far(c) && degree(c) === 1));
  const others = shuffle(rng, maze.cells.filter((c) => far(c) && degree(c) > 1));
  // Two stalls sit on the solution route itself (a planned relight), the
  // rest wait in dead ends, rewarding the wrong turn that finds them.
  const onRoute = [0.38, 0.72]
    .map((f) => maze.solution[Math.floor(maze.solution.length * f)])
    .filter(Boolean)
    .map((c) => cellAt(maze, c.x, c.y));
  const stallCells = [...onRoute, ...deadEnds, ...others]
    .filter((c, i, all) => all.findIndex((o) => o.x === c.x && o.y === c.y) === i)
    .slice(0, spec.stalls);
  maze.stalls = stallCells.map((c, i) => ({
    x: c.x, y: c.y, used: false, ...STALL_MENU[i % STALL_MENU.length],
  }));

  const taken = new Set(stallCells.map((c) => keyOf(c.x, c.y)));
  taken.add(keyOf(maze.start.x, maze.start.y));
  taken.add(keyOf(maze.exit.x, maze.exit.y));
  maze.coins = shuffle(rng, maze.cells.filter((c) => far(c) && !taken.has(keyOf(c.x, c.y))))
    .slice(0, spec.coins)
    .map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Hanging lanterns are decoration, seeded so screenshots stay stable.
  maze.lanterns = shuffle(rng, maze.cells.filter((c) => rng() < 0.16))
    .map((c) => ({ x: c.x, y: c.y, hue: Math.floor(rng() * 4) }));
  return maze;
}
