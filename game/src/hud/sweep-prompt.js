// Says which key sweeps, and lights up while it is held.
import { drawPill } from './translucent-pill.js';

export function drawSweepPrompt(view, { input }) {
  const sweeping = input.isHeld('Space');
  drawPill(view, 'sweep prompt', [{ text: sweeping ? 'SWEEPING' : 'HOLD SPACE sweep', size: 26 }], {
    x: view.width / 2, y: view.height - 72, lit: sweeping, minWidth: 290,
  });
}
