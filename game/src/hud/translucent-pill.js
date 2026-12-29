// A see-through pill that is always as wide as the words in it, so no text can run out of its panel.
import { claimHudSpace } from './hud-budget.js';
import { setLettering, writeOutlined } from './outlined-text.js';

const PAD_X = 28;
const PAD_Y = 11;
const LINE = 1.02;
const GLASS = {
  plain: { top: 'rgba(20, 52, 84, 0.50)', bottom: 'rgba(8, 24, 44, 0.62)', edge: 'rgba(214, 238, 250, 0.40)' },
  lit: { top: 'rgba(255, 190, 84, 0.72)', bottom: 'rgba(206, 112, 22, 0.70)', edge: 'rgba(255, 238, 200, 0.95)' },
  /** Lit as well, but dark enough for words in many colours. */
  amber: { top: 'rgba(150, 78, 16, 0.80)', bottom: 'rgba(84, 38, 8, 0.84)', edge: 'rgba(255, 206, 120, 1)' },
};

function widthOfLine(ctx, { parts, size, face, gap = 0 }) {
  setLettering(ctx, size, face);
  return parts.reduce((sum, { text, before = 0 }) => sum + before + ctx.measureText(text).width, 0) + gap * (parts.length - 1);
}

export function pourTheGlass(ctx, { x, y, width, height }, { top, bottom, edge } = GLASS.plain) {
  const pour = ctx.createLinearGradient(0, y, 0, y + height);
  pour.addColorStop(0, top);
  pour.addColorStop(1, bottom);
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.min(height / 2, 34));
  ctx.fillStyle = pour;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

/**
 * lines: [{ size, face, parts: [{ text, colour, before }], gap }], or text and colour in place of parts when a line has
 * one colour; before is extra room to the left of a part. x is the pill's left, centre or right edge, as align says; y is its top.
 * Returns the box it covers, so a screen can tell when it is clicked.
 */
export function drawPill(view, name, lines, { x, y, align = 'center', lit = false, glass = lit ? 'lit' : 'plain', minWidth = 0 }) {
  const { ctx } = view;
  const rows = lines.map((line) => ({ face: 'label', ...line, parts: line.parts ?? [{ text: line.text, colour: line.colour }] }));
  const widths = rows.map((row) => widthOfLine(ctx, row));
  const width = Math.max(minWidth, ...widths.map((wide) => wide + PAD_X * 2));
  const height = PAD_Y * 2 + rows.reduce((sum, { size }) => sum + size * LINE, 0);
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const box = { x: left, y, width, height };
  pourTheGlass(ctx, box, GLASS[glass]);

  let lineTop = y + PAD_Y;
  rows.forEach(({ parts, size, face, gap = 0 }, i) => {
    let at = left + (width - widths[i]) / 2;
    for (const { text, colour, before = 0 } of parts) {
      at += before;
      writeOutlined(view, text, at, lineTop + (size * LINE) / 2, { size, face, colour });
      at += ctx.measureText(text).width + gap;
    }
    lineTop += size * LINE;
  });
  claimHudSpace(name, box);
  return box;
}

export const isInside = (box, point) =>
  point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
