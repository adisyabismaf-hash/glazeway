// Says which key sweeps, and lights up while it is held; the other keys that work right now stand in the corner.
import { writeOutlined } from './outlined-text.js';
import { drawPill } from './translucent-pill.js';
import { isSliding } from '../stones/step-the-ice.js';

export function drawSweepPrompt(view, { input, match }) {
  if (!isSliding(match)) return;
  const sweeping = input.isHeld('Space');
  const parts = sweeping ? [{ text: 'SWEEPING' }] : [{ text: 'HOLD SPACE', colour: '#ffd98a' }, { text: 'TO SWEEP', before: 10 }];
  drawPill(view, 'sweep prompt', [{ size: 34, face: 'display', parts }], { x: view.width / 2, y: view.height - 74, lit: sweeping, minWidth: 310 });
}

export function drawKeyHints(view, game) {
  const hints = [`C ${game.view === 'judge' ? 'drone camera' : 'view from above'}`, 'ESC pause'];
  hints.forEach((text, i) => writeOutlined(view, text, 24, view.height - 30 - (hints.length - 1 - i) * 27, { size: 22, colour: '#dcecf6', name: `hint ${text}` }));
}
