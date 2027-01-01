// The look of the pictures in screenshots/: a camera straight above the house, clean white ice under an even sky, stones drawn twice
// as large with a dark rim, and the sweepers a step farther ahead to make room for them. Where a stone lies is never changed.
import { CircleGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PlaneGeometry } from 'three';
import { markTheLine } from '../delivery/aim-and-choose-the-turn.js';
import { layTheSheet } from '../ice/sheet-drawn-from-above.js';
import { LINES, RINGS, SHEET, STONE } from '../ice/sheet-measurements.js';
import { setOutTheStones } from '../stones/stones-from-both-teams.js';
import { layTheBrushTrail } from '../sweep/brush-trail-lays-a-glaze-lane.js';
import { showTheSweepScrub } from '../sweep/sweep-scrub-feel.js';
import { sendInTheSweepers } from '../sweep/sweepers-follow-the-stone.js';
import { lightTheRink } from '../world/time-of-day.js';

/** Stage units for a foot: the house is then 384 of the 800 units high. */
const UNITS = 32;
/** What lies in the middle of the picture, in feet: the left edge is at -31, and the sheet sits a little low, under the line score. */
const MIDDLE = { x: -11, y: -0.75 };
export const TWICE = 2;
const RIM = 0.15;
const A_STEP_AHEAD = 0.95;

export function createPictureCamera() {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 4, 60);
  camera.up.set(0, 0, -1);
  return {
    camera,
    focus: MIDDLE,
    enter() {},
    update(game, seconds, { width, height }) {
      const [wide, high] = [width / UNITS / 2, height / UNITS / 2];
      Object.assign(camera, { left: -wide, right: wide, top: high, bottom: -high });
      camera.position.set(MIDDLE.x, 48, MIDDLE.y);
      camera.lookAt(MIDDLE.x, 0, MIDDLE.y);
      camera.updateProjectionMatrix();
    },
  };
}

const paintOnWhite = /* glsl */`
  varying vec3 feet;
  float within(float distance, float radius) { float soft = fwidth(distance); return 1.0 - smoothstep(radius - soft, radius + soft, distance); }
  vec3 cleanIce(vec2 at) {
    float away = length(at);
    vec3 ice = vec3(0.90, 0.955, 1.0);
    float thin = max(max(within(abs(at.x), 0.05), within(abs(at.x - ${LINES.back.toFixed(1)}), 0.05)), within(abs(at.y), 0.05));
    ice = mix(ice, vec3(0.20, 0.30, 0.42), 0.55 * thin);
    ice = mix(ice, vec3(0.005, 0.05, 0.28), within(abs(at.x - ${LINES.hog.toFixed(1)}), 0.17));
    ice = mix(ice, vec3(0.004, 0.055, 0.36), within(away, ${RINGS.twelveFoot.toFixed(1)}));
    ice = mix(ice, vec3(0.92, 0.965, 1.0), within(away, ${RINGS.eightFoot.toFixed(1)}));
    ice = mix(ice, vec3(0.47, 0.003, 0.012), within(away, ${RINGS.fourFoot.toFixed(1)}));
    return mix(ice, vec3(0.95, 0.98, 1.0), within(away, ${RINGS.button.toFixed(1)}));
  }
`;

function layCleanIce({ scene }) {
  const ice = new MeshLambertMaterial();
  ice.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 feet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfeet = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${paintOnWhite}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = cleanIce(feet.xz);');
  };
  const sheet = new Mesh(new PlaneGeometry(SHEET.length, SHEET.width).rotateX(-Math.PI / 2), ice);
  sheet.position.x = (SHEET.backboard + SHEET.farBackboard) / 2;
  sheet.receiveShadow = true;
  scene.add(sheet);
}

/** The game's own stones, twice the size and with a wider cap, each on a dark disc that shows as its rim. */
function setOutLargeStones(site) {
  const stones = setOutTheStones({
    ...site,
    makeTheStone(startSewing) {
      const { granite, handle } = site.makeTheStone(startSewing);
      granite.shape.scale(TWICE, TWICE, TWICE);
      handle.shape.scale(TWICE * 1.32, TWICE, TWICE * 1.32);
      return { granite, handle };
    },
  });
  const rims = new InstancedMesh(new CircleGeometry(STONE.radius * TWICE + RIM, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#04101f' }), 16);
  rims.frustumCulled = false;
  site.scene.add(rims);
  const place = new Matrix4();
  return {
    update(game, ...more) {
      stones.update(game, ...more);
      const { stones: lying } = game.match;
      rims.count = lying.length;
      lying.forEach(({ x, y }, i) => rims.setMatrixAt(i, place.makeTranslation(x, 0.04, y)));
      rims.instanceMatrix.needsUpdate = true;
    },
  };
}

function sendThemAStepAhead(site) {
  const sweepers = sendInTheSweepers(site);
  return {
    update({ match }, seconds) {
      const { thrown } = match;
      sweepers.update({ match: thrown ? { ...match, thrown: { ...thrown, x: thrown.x + A_STEP_AHEAD } } : match }, seconds);
    },
  };
}

/** The light of the rink turned to a high, white noon, so that ice is white and a shadow lies close to what throws it. */
function lightItEvenly(site) {
  const light = lightTheRink(site);
  const { scene } = site;
  return {
    update(game, seconds, focus) {
      light.update(game, seconds, focus);
      for (const lamp of scene.children) {
        if (lamp.isSpotLight || lamp.isPointLight) lamp.intensity = 0;
        if (lamp.isHemisphereLight) { lamp.color.set('#e9f3ff'); lamp.groundColor.set('#c9d6e6'); lamp.intensity = 3.6; }
        if (!lamp.isDirectionalLight) continue;
        lamp.color.set('#fff8ee');
        lamp.intensity = 4.4;
        lamp.position.copy(lamp.target.position);
        lamp.position.x -= 22;
        lamp.position.y += 62;
        lamp.position.z -= 26;
      }
    },
  };
}

const INSTEAD = new Map([[layTheSheet, layCleanIce], [setOutTheStones, setOutLargeStones], [sendInTheSweepers, sendThemAStepAhead], [lightTheRink, lightItEvenly]]);
/** These lines and lanes are drawn by picture/paths-on-the-ice.js in the pictures. */
const LEFT_OUT = [markTheLine, layTheBrushTrail, showTheSweepScrub];

/** The builders of the rink, with those of the pictures in place of their own. */
export const buildCleanly = (builders) => builders.filter((build) => !LEFT_OUT.includes(build)).map((build) => INSTEAD.get(build) ?? build);
