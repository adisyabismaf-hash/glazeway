// Text with a dark outline, readable on bare ice with no box behind it.
import { claimHudSpace, hasRoom } from './hud-budget.js';

/** display is for the big words and numbers, label for short names, plain for sentences. The files are in game/fonts. */
const FACES = {
  display: { font: '400 $px "Bebas Neue"', spacing: 0.03 },
  label: { font: '600 $px "Barlow Condensed"', spacing: 0.02 },
  plain: { font: '500 $px "Barlow"', spacing: 0 },
};
/** Capitals are this high in all three faces, as a share of the size. */
const CAPITALS = 0.7;
/** Words from this size up stand on a soft shadow as well. */
const HEADING = 90;

const fontOf = (face, size) => `${FACES[face].font.replace('$', size)}, "Arial Narrow", sans-serif`;

/** Without this the first frame would be written in the wrong letters. */
export const loadTheLettering = () => Promise.allSettled(Object.keys(FACES).map((face) => document.fonts.load(fontOf(face, 32))));

export function setLettering(ctx, size, face = 'label') {
  ctx.font = fontOf(face, size);
  ctx.letterSpacing = `${(FACES[face].spacing * size).toFixed(2)}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
}

/** Writes one line with (x, y) at the middle height of its capitals. Give it a name when it stands alone on the ice. */
export function writeOutlined({ ctx }, text, x, y, { size = 24, face = 'label', colour = '#f6fbff', outline = 'rgba(8, 24, 40, 0.92)', align = 'left', name = null } = {}) {
  setLettering(ctx, size, face);
  const baseline = y + (size * CAPITALS) / 2;
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, Math.min(size * 0.13, 5 + size * 0.03));
  ctx.strokeStyle = outline;
  ctx.fillStyle = colour;
  if (size >= HEADING) Object.assign(ctx, { shadowColor: 'rgba(4, 14, 28, 0.6)', shadowBlur: size * 0.12 * ctx.getTransform().a });
  ctx.strokeText(text, x, baseline);
  ctx.shadowBlur = 0;
  ctx.fillText(text, x, baseline);
  if (!name) return;
  const width = ctx.measureText(text).width + ctx.lineWidth;
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width + ctx.lineWidth / 2 : x - ctx.lineWidth / 2;
  claimHudSpace(name, { x: left, y: y - size * 0.5, width, height: size });
}

/** Where words may stand beside a spot on the ice. */
const WAYS = { on: [0, 0], over: [0, -1], under: [0, 1], right: [1, 0], left: [-1, 0], overRight: [1, -1], underRight: [1, 1], overLeft: [-1, -1], underLeft: [-1, 1] };
const ALL_ROUND = ['right', 'over', 'under', 'overRight', 'underRight', 'left', 'overLeft', 'underLeft'];
/** Words farther off than this are tied to their spot by a thin line. */
const NEAR = 40;
/** Where each label stood last: it goes there again for as long as it can, so that words do not jump about. */
const stoodLast = new Map();

function tieToTheSpot(ctx, spot, box, colour) {
  const end = { x: Math.max(box.x, Math.min(box.x + box.width, spot.x)), y: Math.max(box.y, Math.min(box.y + box.height, spot.y)) };
  const start = 20 / Math.hypot(end.x - spot.x, end.y - spot.y);
  ctx.beginPath();
  ctx.moveTo(spot.x + (end.x - spot.x) * start, spot.y + (end.y - spot.y) * start);
  ctx.lineTo(end.x, end.y);
  for (const [width, stroke] of [[5, 'rgba(8, 24, 40, 0.8)'], [2, colour]]) Object.assign(ctx, { lineWidth: width, strokeStyle: stroke }).stroke();
}

/**
 * Writes rows of { text, size, face, colour } beside the first of these spots with room for them, and returns that spot, or
 * null. gaps are how far off to try, in units; a spot may name the ways that are open to it; tied draws a line to it.
 */
export function writeBeside(view, name, rows, spots, { gaps = [24], ways = ALL_ROUND, tied = false } = {}) {
  const { ctx } = view;
  const widths = rows.map(({ text, size, face }) => { setLettering(ctx, size, face); return ctx.measureText(text).width + 6; });
  const height = rows.reduce((sum, { size }) => sum + size, 0);
  const places = gaps.flatMap((gap) => ways.map((way) => ({ gap, way, key: `${way} ${gap}` })));
  places.sort((a, b) => (b.key === stoodLast.get(name)) - (a.key === stoodLast.get(name)));
  for (const spot of spots) {
    for (const { gap, way, key } of places) {
      if (spot.ways && !spot.ways.includes(way)) continue;
      const x = spot.x + WAYS[way][0] * (Math.max(...widths) / 2 + gap);
      let y = spot.y + WAYS[way][1] * (height / 2 + gap) - height / 2;
      const boxes = rows.map(({ size }, i) => { y += size; return { x: x - widths[i] / 2, y: y - size, width: widths[i], height: size }; });
      if (!hasRoom(boxes)) continue;
      if (tied && gap > NEAR) tieToTheSpot(ctx, spot, boxes[0], rows[0].colour);
      rows.forEach((row, i) => {
        writeOutlined(view, row.text, x, boxes[i].y + row.size / 2, { ...row, align: 'center' });
        claimHudSpace(`${name}${i ? ` ${i + 1}` : ''}`, boxes[i]);
      });
      stoodLast.set(name, key);
      return spot;
    }
  }
  return null;
}
