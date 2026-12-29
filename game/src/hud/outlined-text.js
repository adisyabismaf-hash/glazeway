// Text with a dark outline, readable on bare ice with no box behind it.
import { claimHudSpace } from './hud-budget.js';

const FACE = '"Trebuchet MS", "Segoe UI", sans-serif';

export function setLettering(ctx, size, weight = 700) {
  ctx.font = `${weight} ${size}px ${FACE}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
}

/** Writes one line with (x, y) at its middle height. Give it a name when it stands alone on the ice. */
export function writeOutlined({ ctx }, text, x, y, { size = 24, colour = '#f4fbff', outline = '#0d2438', align = 'left', name = null } = {}) {
  setLettering(ctx, size);
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = outline;
  ctx.fillStyle = colour;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  if (!name) return;
  const width = ctx.measureText(text).width + ctx.lineWidth;
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width + ctx.lineWidth / 2 : x - ctx.lineWidth / 2;
  claimHudSpace(name, { x: left, y: y - size * 0.6, width, height: size * 1.2 });
}
