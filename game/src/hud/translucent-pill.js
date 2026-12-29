// A see-through pill that is always as wide as the words in it, so no text can run out of its panel.
import { claimHudSpace } from './hud-budget.js';
import { setLettering, writeOutlined } from './outlined-text.js';

const PAD_X = 22;
const PAD_Y = 10;
const LINE = 1.25;

/**
 * lines: [{ text, size, colour }]. x is the pill's left, centre or right edge, as align says; y is its top.
 * Returns the box it covers, so a screen can tell when it is clicked.
 */
export function drawPill(view, name, lines, { x, y, align = 'center', lit = false, minWidth = 0 }) {
  const { ctx } = view;
  let width = minWidth;
  let height = PAD_Y * 2;
  for (const { text, size } of lines) {
    setLettering(ctx, size);
    width = Math.max(width, ctx.measureText(text).width + PAD_X * 2);
    height += size * LINE;
  }
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const box = { x: left, y, width, height };

  ctx.beginPath();
  ctx.roundRect(left, y, width, height, Math.min(height / 2, 30));
  ctx.fillStyle = lit ? 'rgba(226, 150, 44, 0.62)' : 'rgba(13, 36, 56, 0.55)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = lit ? 'rgba(255, 226, 170, 0.9)' : 'rgba(214, 238, 250, 0.35)';
  ctx.stroke();

  let lineTop = y + PAD_Y;
  for (const { text, size, colour } of lines) {
    writeOutlined(view, text, left + width / 2, lineTop + (size * LINE) / 2, { size, colour, align: 'center' });
    lineTop += size * LINE;
  }
  claimHudSpace(name, box);
  return box;
}

export const isInside = (box, point) =>
  point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
