// Builds the 3D rink once, then moves everything on it along with the match and films it with one of the two cameras.
import { Scene, Vector3 } from 'three';
import { createDroneCamera } from '../camera/camera-follows-the-stone.js';
import { createJudgeCamera } from '../camera/judge-camera-from-above.js';
import { lampUniforms } from '../ice/lamp-reflections-on-ice.js';
import { freezeTheIce } from '../ice/pebble-cracks-and-bubbles.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { glazeUniforms } from '../sweep/brush-trail-lays-a-glaze-lane.js';
import { dressACurler } from './players-seen-from-above.js';

/**
 * fromTheIceUp lists the builders. Each one gets the site, adds its things to site.scene and may push its lamps to
 * site.lamps. One that moves returns { update(game, seconds, focus) }, where focus.x is what the camera looks at.
 */
export function buildTheRink(painter, fromTheIceUp) {
  const site = {
    scene: new Scene(), lamps: [], brushes: [], renderer: painter.renderer, startSewing, dressACurler,
    iceTextures: freezeTheIce(), lampUniforms: lampUniforms(), glazeUniforms: glazeUniforms(),
  };
  const moving = fromTheIceUp.map((build) => build(site)).filter((part) => part?.update);
  const cameras = { judge: createJudgeCamera(), drone: createDroneCamera() };
  let filming = null;
  let eye = cameras.judge;
  let picture = { width: 1, height: 1 };
  const spot = new Vector3();

  return {
    scene: site.scene,
    cameras,
    /** Where a spot on the ice, or up feet above it, is in the picture just filmed, in stage units; null when it is behind the camera. */
    spotOf({ x, y, up = 0 }) {
      spot.set(x, up, y).project(eye.camera);
      return spot.z < 1 ? { x: (0.5 + spot.x / 2) * picture.width, y: (0.5 - spot.y / 2) * picture.height } : null;
    },
    film({ match, view, shift }, seconds, stage) {
      eye = cameras[view];
      picture = stage;
      if (filming !== match || !eye.isFilming) {
        for (const camera of Object.values(cameras)) camera.isFilming = camera === eye;
        filming = match;
        eye.enter();
      }
      eye.update({ match }, seconds, stage, shift);
      for (const part of moving) part.update({ match }, seconds, eye.focus);
      painter.paint(site.scene, eye.camera);
    },
  };
}
