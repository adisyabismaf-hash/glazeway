// The look of the pictures in screenshots/: a camera straight above the house, bright white ice at dusk, stones drawn twice
// as large with a dark rim, and the sweepers a step farther ahead to make room for them. Where a stone lies is never changed.
import {
  AdditiveBlending, CircleGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, ShaderMaterial,
} from 'three';
import { markTheLine } from '../delivery/aim-and-choose-the-turn.js';
import { layTheSheet } from '../ice/sheet-drawn-from-above.js';
import { LINES, RINGS, SHEET, STONE } from '../ice/sheet-measurements.js';
import { setOutTheStones } from '../stones/stones-from-both-teams.js';
import { layTheBrushTrail } from '../sweep/brush-trail-lays-a-glaze-lane.js';
import { showTheSweepScrub } from '../sweep/sweep-scrub-feel.js';
import { sendInTheSweepers } from '../sweep/sweepers-follow-the-stone.js';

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

/** Bright ice with a little frost in it. Shadows turn it lilac and the lamps warm its edges, but the rings and what lies by them stay clear. */
const whiteIceShader = (iceTextureShader, lampShader) => /* glsl */`
  varying vec3 feet;
  ${iceTextureShader}
  ${lampShader}
  float within(float distance, float radius) { float soft = fwidth(distance); return 1.0 - smoothstep(radius - soft, radius + soft, distance); }
  vec3 whiteIce(vec2 at) {
    float away = length(at);
    float cloud = cloudNoise(at * 0.021) * 0.6 + cloudNoise(at * 0.083 + 0.4) * 0.4;
    vec3 ice = mix(vec3(0.27, 0.50, 0.68), vec3(0.58, 0.76, 0.87), smoothstep(0.32, 0.66, cloud));
    vec2 frozen = cracksAndPlanes(at);
    vec2 deeper = cracksAndPlanes(at * 0.72 + 13.0);
    ice = mix(ice, vec3(0.16, 0.38, 0.60), 0.42 * clamp(deeper.x + 0.5 * deeper.y, 0.0, 1.0));
    ice = mix(ice, vec3(1.15, 1.22, 1.26), clamp(1.15 * frozen.x + 0.62 * frozen.y, 0.0, 0.95));
    ice *= 0.90 + 0.20 * frostNoise(at * 0.11);
    ice *= 1.0 + 0.55 * dot(pebbleSlope(at), vec2(-0.72, -0.50));
    vec3 snowy = vec3(1.05, 1.10, 1.15);
    ice = mix(ice, snowy, 0.75 * smoothstep(5.9, ${SHEET.halfWidth.toFixed(1)}, abs(at.y) + 1.6 * (cloudNoise(at * 0.13) - 0.5)) * (0.4 + 0.6 * frostNoise(at * 0.5)));
    float thin = max(max(within(abs(at.x), 0.05), within(abs(at.x - ${LINES.back.toFixed(1)}), 0.05)), within(abs(at.y), 0.05));
    ice = mix(ice, vec3(0.20, 0.30, 0.42), 0.55 * thin);
    ice = mix(ice, vec3(0.005, 0.05, 0.28), within(abs(at.x - ${LINES.hog.toFixed(1)}), 0.17));
    vec3 blue = vec3(0.004, 0.055, 0.36);
    vec3 red = vec3(0.47, 0.003, 0.012);
    float under = 0.88 + 0.24 * cloud;
    under += 0.5 * frozen.x + 0.22 * frozen.y;
    vec3 rings = mix(ice, blue * under, within(away, ${RINGS.twelveFoot.toFixed(1)}));
    rings = mix(rings, mix(ice, vec3(0.93, 0.97, 1.0), 0.62), within(away, ${RINGS.eightFoot.toFixed(1)}));
    rings = mix(rings, red * under, within(away, ${RINGS.fourFoot.toFixed(1)}));
    return mix(rings, vec3(0.95, 0.98, 1.0), within(away, ${RINGS.button.toFixed(1)}));
  }
`;

/** How bright white ice is in the picture, before the film turns light into colour. */
const WHITE = 1.5;

function layWhiteIce({ scene, lamps, iceTextures, iceTextureShader, lampUniforms, lampShader, mirrorTheLamps }) {
  const uniforms = { ...iceTextures, ...lampUniforms };
  const ice = new MeshLambertMaterial();
  ice.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 feet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfeet = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n${whiteIceShader(iceTextureShader, lampShader)}`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float edge = smoothstep(5.6, ${SHEET.halfWidth.toFixed(1)}, abs(feet.z)) * smoothstep(${RINGS.twelveFoot.toFixed(1)}, 7.2, length(feet.xz));
        vec3 dusk = mix(vec3(0.60, 0.64, 0.98), vec3(1.0, 0.975, 0.95), getShadowMask());
        vec2 lean = 0.5 * pebbleSlope(feet.xz);
        vec3 lamplight = lampGlowOn(feet, vec3(0.0, 1.0, 0.0)) + 0.5 * lampsInTheIce(feet, normalize(vec3(-lean.x, 1.0, -lean.y)));
        outgoingLight = ${WHITE} * whiteIce(feet.xz) * dusk * mix(vec3(1.0), vec3(1.02, 0.86, 0.80), edge) + edge * 0.5 * lamplight;
        #include <opaque_fragment>`);
  };
  const sheet = new Mesh(new PlaneGeometry(SHEET.length, SHEET.width).rotateX(-Math.PI / 2), ice);
  sheet.position.x = (SHEET.backboard + SHEET.farBackboard) / 2;
  sheet.receiveShadow = true;
  scene.add(sheet);
  return { update: (game, seconds, focus) => mirrorTheLamps(uniforms, lamps, focus.x) };
}

/** Lets a thing show this much of its own colour in any light, so that red stays red and gold stays gold at dusk. */
function keepItsColour(material, share) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${share.toFixed(2)} * diffuseColor.rgb;`);
  };
  material.customProgramCacheKey = () => `own colour ${share}`;
}

/** How strong the sky shines on people, trees and snow: enough to tell their colours from above. */
const BLUE_HOUR = 2.0;

/** The pool of warm light round every lantern and fire, on the snow and the boards. */
function lightTheSnow({ scene, lamps }) {
  const pools = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { colour: { value: new Color('#ff9a3c') } },
    vertexShader: 'varying vec2 spot; void main() { spot = 2.0 * uv - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 colour; varying vec2 spot; void main() { float away = length(spot); gl_FragColor = vec4(colour * 0.75 * pow(max(0.0, 1.0 - away), 2.2), 1.0); }',
  });
  const hung = lamps.filter((lamp) => !lamp.throwsItsOwnLight);
  const lit = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pools, hung.length);
  hung.forEach(({ at: [x, , z] }, i) => lit.setMatrixAt(i, new Matrix4().makeScale(4.6, 1, 4.6).setPosition(x, 1.7, z)));
  lit.frustumCulled = false;
  scene.add(lit);
  const sky = scene.children.find((light) => light.isHemisphereLight);
  return { update() { sky.intensity = BLUE_HOUR; } };
}

/** The game's own stones, twice the size and with a wider cap, each on a dark disc that shows as its rim. */
function setOutLargeStones(site) {
  const stones = setOutTheStones({
    ...site,
    makeTheStone(startSewing) {
      const { granite, handle } = site.makeTheStone(startSewing);
      granite.shape.scale(TWICE, TWICE, TWICE);
      handle.shape.scale(TWICE * 1.32, TWICE, TWICE * 1.32);
      keepItsColour(granite.material, 0.55);
      keepItsColour(handle.material, 0.62);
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

const INSTEAD = new Map([[layTheSheet, layWhiteIce], [setOutTheStones, setOutLargeStones], [sendInTheSweepers, sendThemAStepAhead]]);
/** These lines and lanes are drawn by picture/paths-on-the-ice.js in the pictures. */
const LEFT_OUT = [markTheLine, layTheBrushTrail, showTheSweepScrub];

/** The builders of the rink, with those of the pictures in place of their own. */
export const buildCleanly = (builders) => [...builders.filter((build) => !LEFT_OUT.includes(build)).map((build) => INSTEAD.get(build) ?? build), lightTheSnow];
