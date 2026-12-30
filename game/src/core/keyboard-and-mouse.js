// Collects key presses, held keys and clicks, and hands them over in stage units.
const KEYS_THE_PAGE_WOULD_SCROLL_WITH = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export function listenToKeyboardAndMouse(canvas) {
  const held = new Set();
  let presses = [];
  let clicks = [];
  let cssScale = 1;

  const letGoOfEverything = () => held.clear();

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS_THE_PAGE_WOULD_SCROLL_WITH.has(event.code)) event.preventDefault();
    if (event.repeat || held.has(event.code)) return;
    held.add(event.code);
    presses.push(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', letGoOfEverything);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) clicks.push({ x: event.offsetX / cssScale, y: event.offsetY / cssScale });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    letGoOfEverything,
    isHeld: (code) => held.has(code),
    measureOn(stage) { cssScale = stage.cssScale; },
    takePresses() { const taken = presses; presses = []; return taken; },
    takeClicks() { const taken = clicks; clicks = []; return taken; },
  };
}
