// The drone: hangs behind the moving stone, drifts after it, closes in as the stone slows and leans a little into the curl.
import { PerspectiveCamera } from 'three';
import { LINES } from '../ice/sheet-measurements.js';

const MOST_ROLL = (4 * Math.PI) / 180;
const FAR_AWAY = { behind: 15.5, height: 14.5, ahead: 7.5, lens: 40 };
const CLOSE_IN = { behind: 11.5, height: 11.5, ahead: 5.0, lens: 34 };
/** How quickly each thing catches up, per second. */
const CATCH_UP = { place: 4, zoom: 0.55, roll: 1.6 };
/** It starts to close in on a stone this slow, in feet per second, and is as close as it gets when that has stopped. */
const SLOWING = 3;
/** The drone cuts to a stone farther off than this, in feet: the next delivery, or another match. */
const TOO_FAR_TO_FLY = 12;

const between = (a, b, share) => a + (b - a) * share;
const drift = (from, to, rate, seconds) => from + (to - from) * (1 - Math.exp(-rate * seconds));

/** Between two stones it hangs in front of the house, for the skips to choose. */
const THE_HOUSE = { x: -11.5, y: 0, vx: SLOWING, vy: 0 };

export function stoneToFollow({ stones, stage, thrown }) {
  return stones.find((stone) => stone.live) ?? (/rest|slide/.test(stage) && stones.includes(thrown) ? thrown : THE_HOUSE);
}

export function createDroneCamera() {
  const camera = new PerspectiveCamera(FAR_AWAY.lens, 1.6, 2, 260);
  const focus = { x: LINES.hog, y: 0 };
  let closeness = 0;
  let roll = 0;
  let clock = 0;
  let mustJump = true;

  return {
    camera,
    focus,
    /** Called when the picture cuts to the drone: it starts on the stone and does not fly there. */
    enter() { mustJump = true; },
    get roll() { return roll; },
    /** shift moves the picture to the right by that share of its width, to leave room for words on the left. */
    update({ match }, seconds, stage, shift = 0) {
      const stone = stoneToFollow(match);
      clock += seconds;
      const speed = Math.hypot(stone.vx ?? 0, stone.vy ?? 0);
      const share = Math.min(1, Math.max(0, (SLOWING - speed) / SLOWING));
      const leaning = Math.max(-1, Math.min(1, (stone.vy ?? 0) * 0.9)) * MOST_ROLL;
      if (mustJump || Math.abs(stone.x - focus.x) > TOO_FAR_TO_FLY) {
        Object.assign(focus, { x: stone.x, y: stone.y * 0.7 });
        closeness = share;
        roll = leaning;
        mustJump = false;
      } else {
        focus.x = drift(focus.x, stone.x, CATCH_UP.place, seconds);
        focus.y = drift(focus.y, stone.y * 0.7, CATCH_UP.place, seconds);
        closeness = drift(closeness, share, CATCH_UP.zoom, seconds);
        roll = drift(roll, leaning, CATCH_UP.roll, seconds);
      }
      const behind = between(FAR_AWAY.behind, CLOSE_IN.behind, closeness);
      const height = between(FAR_AWAY.height, CLOSE_IN.height, closeness);
      const ahead = between(FAR_AWAY.ahead, CLOSE_IN.ahead, closeness);
      const hoverUp = 0.12 * Math.sin(clock * 0.8);
      const hoverAcross = 0.18 * Math.sin(clock * 0.53);

      camera.aspect = stage.width / stage.height;
      camera.fov = between(FAR_AWAY.lens, CLOSE_IN.lens, closeness);
      camera.setViewOffset(stage.width, stage.height, -shift * stage.width, 0, stage.width, stage.height);
      camera.position.set(focus.x - behind, height + hoverUp, focus.y + 2.2 + hoverAcross);
      camera.up.set(0, 1, 0);
      camera.lookAt(focus.x + ahead, 0, focus.y * 0.8);
      camera.rotateZ(-Math.max(-MOST_ROLL, Math.min(MOST_ROLL, roll)));
    },
  };
}
