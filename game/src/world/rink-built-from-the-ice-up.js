// Builds the 3D rink once, then moves everything on it along with the match and films it with one of the two cameras, judge or drone.
import { Scene, Vector3 } from 'three';
import { glazeShader } from '../picture/clear-and-black-ice.js';
import { makeStonesOf, rimTheStonesOf, STONES_IN_PLAY } from '../picture/granite-stone-model.js';
import { lampShader, lampUniforms, mirrorTheLamps } from '../picture/lamp-reflections-on-ice.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { freezeTheIce, iceTextureShader } from '../picture/pebble-cracks-and-bubbles.js';
import { glazeUniforms } from '../sweep/brush-trail-lays-a-glaze-lane.js';
import { dressACurler } from './players-seen-from-above.js';

/**
 * fromTheIceUp lists the builders. Each one gets the site, adds its things to site.scene and may push its lamps to
 * site.lamps. One that moves returns { update(game, seconds, focus) }, where focus.x is what the camera looks at.
 */
export function buildTheRink(painter, fromTheIceUp, cameras, drawn = STONES_IN_PLAY) {
  const site = {
    scene: new Scene(), lamps: [], brushes: [], renderer: painter.renderer, startSewing, makeTheStone: makeStonesOf(drawn), dressACurler, iceTextureShader,
    iceTextures: freezeTheIce(), lampUniforms: lampUniforms(), lampShader, mirrorTheLamps, glazeUniforms: glazeUniforms(), glazeShader,
  };
  const moving = [...fromTheIceUp, rimTheStonesOf(drawn)].map((build) => build(site)).filter((part) => part?.update);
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
