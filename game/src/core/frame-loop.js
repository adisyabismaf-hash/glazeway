// Runs the game at a fixed step and draws it once a frame: the 3D rink on one canvas, the HUD on another over it.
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

/** rink films the 3D scene; noteFrame hears how long each frame took, in milliseconds. */
export function runFrameLoop({ hud, input, screens, rink, noteFrame }) {
  const ctx = hud.getContext('2d');
  let last = performance.now();
  let owed = 0;

  function frame(now) {
    const stage = fitStageToWindow(hud);
    const passed = Math.min(LONGEST_FRAME_SECONDS, Math.max(0, (now - last) / 1000));
    noteFrame(now - last);
    last = now;
    input.measureOn(stage);
    owed += passed;

    for (const code of input.takePresses()) screens.press(code);
    for (const point of input.takeClicks()) screens.click(point);
    for (; owed >= STEP_SECONDS; owed -= STEP_SECONDS) screens.update(STEP_SECONDS);

    const { still = false, ...shot } = screens.shot();
    rink.film(shot, still ? 0 : passed, stage);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, hud.width, hud.height);
    ctx.setTransform(stage.scale, 0, 0, stage.scale, 0, 0);
    startHudFrame(stage);
    screens.draw({ ctx, width: stage.width, height: stage.height, spotOf: rink.spotOf });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
