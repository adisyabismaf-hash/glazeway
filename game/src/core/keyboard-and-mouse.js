// Collects key presses, held keys and the mouse, and hands them over in stage units.
const KEYS_THE_PAGE_WOULD_SCROLL_WITH = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export function listenToKeyboardAndMouse(canvas) {
  const held = new Set();
  const pointer = { x: 0, y: 0, down: false };
  let presses = [];
  let clicks = [];
  let cssScale = 1;

  const follow = (event) => {
    pointer.x = event.offsetX / cssScale;
    pointer.y = event.offsetY / cssScale;
  };
  const letGoOfEverything = () => {
    held.clear();
    pointer.down = false;
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS_THE_PAGE_WOULD_SCROLL_WITH.has(event.code)) event.preventDefault();
    if (event.repeat || held.has(event.code)) return;
    held.add(event.code);
    presses.push(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', letGoOfEverything);
  canvas.addEventListener('pointermove', follow);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    follow(event);
    pointer.down = true;
    clicks.push({ x: pointer.x, y: pointer.y });
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    pointer,
    letGoOfEverything,
    isHeld: (code) => held.has(code),
    measureOn(stage) { cssScale = stage.cssScale; },
    takePresses() { const taken = presses; presses = []; return taken; },
    takeClicks() { const taken = clicks; clicks = []; return taken; },
  };
}
