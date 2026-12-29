// The 146 by 15 foot sheet: paint at the bottom, clear ice over it, pebble on top.
// The paint is worked out from the feet, not from a picture, so every line stays sharp from any camera.
import { Mesh, MeshPhysicalMaterial, PlaneGeometry } from 'three';
import { SHEET, TEE_TO_TEE } from './sheet-measurements.js';
import { iceTextureShader } from './pebble-cracks-and-bubbles.js';
import { houseShader, houseUniforms } from './house-rings-under-the-ice.js';
import { lineShader, lineUniforms } from './hog-tee-and-back-lines.js';
import { lampShader, mirrorTheLamps } from './lamp-reflections-on-ice.js';
import { glazeShader } from '../sweep/brush-trail-lays-a-glaze-lane.js';

/** How much of the pebble's lean the polish and the mirrored lamps follow; with all of it every droplet would sparkle on its own. */
const PEBBLE_IN_GLINTS = 0.66;
const PEBBLE_IN_REFLECTIONS = 0.42;
/** The paint lies this many feet under the surface, so it shifts a little as the drone moves. */
const PAINT_DEPTH = 0.09;

const iceShader = /* glsl */`
  varying vec3 feet;
  ${iceTextureShader}
  ${houseShader}
  ${lineShader}
  ${lampShader}
  ${glazeShader}

  vec3 clearIce(vec2 at) {
    float cloud = cloudNoise(at * 0.021) * 0.62 + cloudNoise(at * 0.083 + 0.4) * 0.38;
    vec3 ice = mix(vec3(0.20, 0.40, 0.55), vec3(0.47, 0.67, 0.77), smoothstep(0.30, 0.70, cloud));
    ice += vec3(0.05, 0.055, 0.05) * (frostNoise(at * 0.11) - 0.5);
    vec2 frozen = cracksAndPlanes(at);
    ice = mix(ice, vec3(0.84, 0.93, 0.97), clamp(0.95 * frozen.x + 0.42 * frozen.y, 0.0, 0.85));
    float edge = smoothstep(5.7, ${SHEET.halfWidth.toFixed(1)}, abs(at.y) + 1.5 * (cloudNoise(at * 0.13) - 0.5));
    return mix(ice, vec3(0.80, 0.88, 0.93), 0.8 * edge * (0.45 + 0.55 * frostNoise(at * 0.5)));
  }

  vec3 paintUnderTheIce(vec2 at, Glaze glaze, vec2 slant) {
    vec2 fromTee = vec2(at.x < ${(-TEE_TO_TEE / 2).toFixed(1)} ? ${(-TEE_TO_TEE).toFixed(1)} - at.x : at.x, at.y);
    vec3 ice = clearIce(at);
    vec3 painted = paintTheLines(paintTheHouse(ice, fromTee), fromTee);
    vec3 glazed = glazeOver(ice, glaze, at, slant);
    float paint = clamp(8.0 * length(painted - ice), 0.0, 1.0);
    vec3 wet = painted * vec3(0.58, 0.80, 0.93);
    ice = mix(painted, mix(glazed, wet, paint), glaze.clear);
    return mix(ice, mix(glazed, 0.15 * wet + 0.6 * glazed, 0.9 * paint), glaze.black);
  }

  vec3 wayToTheEye() {
    return isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - feet);
  }
`;

export function layTheSheet({ scene, lamps, iceTextures, lampUniforms, glazeUniforms }) {
  const uniforms = { ...iceTextures, ...houseUniforms(), ...lineUniforms(), ...lampUniforms, ...glazeUniforms };
  const ice = new MeshPhysicalMaterial({ roughness: 0.32, ior: 1.85, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 1.25 });

  ice.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 feet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfeet = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${iceShader}`)
      .replace('#include <color_fragment>', /* glsl */`
        vec3 toEye = wayToTheEye();
        vec2 slant = toEye.xz / toEye.y;
        Glaze glaze = glazeOn(feet.xz);
        diffuseColor.rgb = paintUnderTheIce(feet.xz - ${PAINT_DEPTH.toFixed(2)} * slant, glaze, slant);
        float polish = max(glaze.clear, glaze.black);
        float wall = smoothstep(0.13, 0.02, abs(glaze.edge)) * (0.35 + 0.65 * glaze.left);
        diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(-0.34, -0.04, glaze.edge) * step(glaze.edge, 0.0) * step(glaze.side, 0.0);
        diffuseColor.rgb *= 1.0 + 0.5 * polish * glaze.arcs;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), clamp(wall * (0.62 + 0.3 * glaze.side) + 0.85 * glaze.frost, 0.0, 0.95));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.10, polish);`)
      .replace('#include <clearcoat_normal_fragment_maps>', /* glsl */`
        vec2 lean = mix(pebbleSlope(feet.xz), 0.10 * pebbleSlope(feet.xz) + glaze.lean, polish);
        vec3 pebble = normalize(vec3(-${PEBBLE_IN_GLINTS} * lean.x, 1.0, -${PEBBLE_IN_GLINTS} * lean.y));
        clearcoatNormal = normalize((viewMatrix * vec4(pebble, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        vec3 mirrorLean = normalize(vec3(-${PEBBLE_IN_REFLECTIONS} * lean.x, 1.0, -${PEBBLE_IN_REFLECTIONS} * lean.y));
        float glancing = 0.06 + 0.94 * pow(1.0 - clamp(dot(toEye, mirrorLean), 0.0, 1.0), 4.0);
        totalEmissiveRadiance += glancing * lampsInTheIce(feet, reflect(-toEye, mirrorLean));
        totalEmissiveRadiance += polish * (0.4 + 0.6 * glaze.left) * vec3(0.30, 0.38, 0.44) * sheenOn(feet.xz, slant);
        totalEmissiveRadiance += diffuseColor.rgb * lampGlowOn(feet, vec3(0.0, 1.0, 0.0));`);
  };

  const sheet = new Mesh(new PlaneGeometry(SHEET.length, SHEET.width).rotateX(-Math.PI / 2), ice);
  sheet.position.x = (SHEET.backboard + SHEET.farBackboard) / 2;
  sheet.receiveShadow = true;
  scene.add(sheet);

  return { update: (game, seconds, focus) => mirrorTheLamps(uniforms, lamps, focus.x) };
}
