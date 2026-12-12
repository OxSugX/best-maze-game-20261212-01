// Shared constants: canvas geometry, level scaling, torch economy, stall menu, palette.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAZE_RECT = { x: 24, y: 92, w: 852, h: 604 };
export const PANEL_RECT = { x: 892, y: 92, w: 364, h: 604 };

export const TORCH_MAX = 100;
export const STALL_REFILL = 36;
export const COIN_SCORE = 50;
export const PLAYER_SPEED = 6.2; // cells per second

// Each level: a bigger market, a thirstier torch, the same 100 units of flame.
// Wrong turns are never free — every step and every second burns torch.
export function levelSpec(level) {
  return {
    cols: Math.min(19 + (level - 1) * 2, 27),
    rows: Math.min(13 + (level - 1), 17),
    stepCost: 0.9, // placeholder, tuned per-maze below
    timeCost: 0.32 + (level - 1) * 0.04,
    stalls: 4 + Math.min(level, 3),
    coins: 8 + level * 2,
  };
}

// Night-market stalls: stepping in relights the torch, so a detour can be
// worth more than the shortcut. Names are painted on the awnings.
export const STALL_MENU = [
  { name: 'SATE', color: '#e4572e', roof: '#f2a03d' },
  { name: 'ES TEH', color: '#2a9d8f', roof: '#7fd1c0' },
  { name: 'JAGUNG', color: '#e9c46a', roof: '#f4d35e' },
  { name: 'KOPI', color: '#9d4edd', roof: '#c77dff' },
  { name: 'BAKSO', color: '#ef476f', roof: '#ff8fab' },
  { name: 'RONDE', color: '#118ab2', roof: '#5ec8e6' },
  { name: 'CILOK', color: '#06d6a0', roof: '#7bf1c8' },
];

export const COLORS = {
  skyTop: '#0b1026', skyBottom: '#1d1440',
  floor: '#2b2135', floorAlt: '#332741', exploredFloor: '#4a3350',
  wall: '#173f4f', wallTop: '#1f5a6b', wallTrim: '#e9c46a',
  ink: '#fff6e5', dim: '#cdbfe8', panel: '#241735', panelEdge: '#e9c46a',
  torch: '#ffb703', torchLow: '#ef476f', good: '#06d6a0',
};

// Solution length varies a lot by seed, so the per-step burn is tuned to the
// actual maze: a perfect run burns ~105 torch (refills bring it back), a
// wandering run burns the margin. Higher levels burn a little more.
export function tunedSpec(spec, level, solutionLength) {
  const targetBurn = 105 + (level - 1) * 6;
  const perStep = targetBurn / Math.max(30, solutionLength);
  return { ...spec, stepCost: Math.max(0.35, perStep - spec.timeCost * 0.3) };
}
