// Runs the game at a fixed step and draws it once a frame, whatever the size of the window.
// Everything is measured on a stage of at least 1280 by 800 units; a wider or taller window shows more of it.
import { startHudFrame } from '../hud/hud-budget.js';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;
const STEP_SECONDS = 1 / 120;
const LONGEST_FRAME_SECONDS = 0.1;

export function fitStageToWindow(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const pixelsWide = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const pixelsHigh = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
  const scale = Math.min(pixelsWide / STAGE_WIDTH, pixelsHigh / STAGE_HEIGHT);
  return { width: pixelsWide / scale, height: pixelsHigh / scale, scale, cssScale: scale / ratio };
}

export function runFrameLoop(canvas, input, screens) {
  const ctx = canvas.getContext('2d');
  let last = performance.now();
  let owed = 0;

  function frame(now) {
    const stage = fitStageToWindow(canvas);
    input.measureOn(stage);
    owed += Math.min(LONGEST_FRAME_SECONDS, (now - last) / 1000);
    last = now;

    for (const code of input.takePresses()) screens.press(code);
    for (const point of input.takeClicks()) screens.click(point);
    for (; owed >= STEP_SECONDS; owed -= STEP_SECONDS) screens.update(STEP_SECONDS);

    ctx.setTransform(stage.scale, 0, 0, stage.scale, 0, 0);
    startHudFrame(stage);
    screens.draw({ ctx, width: stage.width, height: stage.height });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
