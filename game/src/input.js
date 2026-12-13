// Keyboard turns: one keypress is one turn. Arrows / WASD / HJKL move,
// '.' waits, H uses herbs, U works the quest, Enter confirms, P pauses.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function createInput(target) {
  const queue = [];
  let actions = 0;
  function onKey(event) {
    if (event.key === 'Enter') { actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') { actions |= ACTION_PAUSE; event.preventDefault(); return; }
    if (event.key === '.' || event.key === ' ') { queue.push({ wait: true }); event.preventDefault(); return; }
    if (event.key === 'H') { queue.push({ herbs: true }); event.preventDefault(); return; }
    if (event.key === 'u' || event.key === 'U') { queue.push({ quest: true }); event.preventDefault(); return; }
    const move = MOVES[event.key];
    if (move) {
      queue.push({ dx: move[0], dy: move[1] });
      event.preventDefault();
    }
  }
  // Listen on the window: the canvas itself is never focused, so key
  // events would never reach a listener attached to it.
  window.addEventListener('keydown', onKey);
  return {
    takeAction() { return queue.shift() ?? null; },
    takeActions() { const a = actions; actions = 0; return a; },
  };
}
