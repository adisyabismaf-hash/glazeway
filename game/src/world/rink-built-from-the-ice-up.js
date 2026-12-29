// Builds the 3D rink once, then moves everything on it along with the match and films it with one of the two cameras.
import { Scene } from 'three';
import { createDroneCamera } from '../camera/camera-follows-the-stone.js';
import { createJudgeCamera } from '../camera/judge-camera-from-above.js';
import { lampUniforms } from '../ice/lamp-reflections-on-ice.js';
import { freezeTheIce } from '../ice/pebble-cracks-and-bubbles.js';

/**
 * fromTheIceUp lists the builders. Each one gets the site, adds its things to site.scene and may push its lamps to
 * site.lamps. One that moves returns { update(game, seconds, focus) }, where focus.x is what the camera looks at.
 */
export function buildTheRink(painter, fromTheIceUp) {
  const site = { scene: new Scene(), lamps: [], renderer: painter.renderer, iceTextures: freezeTheIce(), lampUniforms: lampUniforms() };
  const moving = fromTheIceUp.map((build) => build(site)).filter((part) => part?.update);
  const cameras = { judge: createJudgeCamera(), drone: createDroneCamera() };
  let filming = null;

  return {
    scene: site.scene,
    cameras,
    film({ match, view, shift }, seconds, stage) {
      const eye = cameras[view];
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
