// Text with a dark outline, readable on bare ice with no box behind it.
import { claimHudSpace } from './hud-budget.js';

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
