// Keyboard + pointer input. Held directions walk continuously; a click or
// tap asks the game to pathfind-walk to that cell through explored lanes
// only (enforced in main.js); Enter/P/R drive screens.
const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

export function bindInput(canvas, handlers) {
  const heldStack = [];
  let freshPress = false;

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!heldStack.includes(event.code)) {
        heldStack.push(event.code);
        freshPress = true;
      }
      handlers.onDirection?.();
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      handlers.onConfirm?.();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      handlers.onPause?.();
    } else if (event.code === 'KeyR') {
      handlers.onRestart?.();
    }
  });
  window.addEventListener('keyup', (event) => {
    const i = heldStack.indexOf(event.code);
    if (i >= 0) heldStack.splice(i, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    handlers.onTap?.(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
    );
  });

  return {
    // The most recently pressed still-held direction, flagged when new.
    heldDirection() {
      const code = heldStack[heldStack.length - 1];
      if (!code) return null;
      const dir = { ...KEY_DIRS[code], fresh: freshPress };
      freshPress = false;
      return dir;
    },
  };
}
