// The judge's camera: straight down and without perspective, so every distance on the ice can be trusted.
import { OrthographicCamera } from 'three';

/** A stage 1280 units wide shows this much of the sheet, from before the hog line to behind the back line. */
export const FEET_ACROSS = 34;
export const STAGE_UNITS_PER_FOOT = 1280 / FEET_ACROSS;
const MIDDLE_OF_THE_PICTURE = -8.0;
/** While a stone is still far away the camera runs with it, this many feet ahead. */
const AHEAD = 9;
const HEIGHT = 48;

export function createJudgeCamera() {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 4, 60);
  camera.up.set(0, 0, -1);
  const focus = { x: MIDDLE_OF_THE_PICTURE, y: 0 };

  return {
    camera,
    focus,
    enter() {},
    update({ match }, seconds, stage) {
      const live = match.stones.find((stone) => stone.live);
      focus.x = Math.min(MIDDLE_OF_THE_PICTURE, (live?.x ?? 0) + AHEAD);
      const halfWide = stage.width / STAGE_UNITS_PER_FOOT / 2;
      const halfHigh = stage.height / STAGE_UNITS_PER_FOOT / 2;
      Object.assign(camera, { left: -halfWide, right: halfWide, top: halfHigh, bottom: -halfHigh });
      camera.position.set(focus.x, HEIGHT, focus.y);
      camera.lookAt(focus.x, 0, focus.y);
      camera.updateProjectionMatrix();
    },
  };
}
