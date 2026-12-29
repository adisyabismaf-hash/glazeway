// The house: three rings and the button, painted by a turning brush and then frozen under an inch of ice.
import { Color } from 'three';
import { RINGS } from './sheet-measurements.js';

/** Cold colours, so that a red or a gold stone stands out on every ring. */
export const RING_COLOURS = { twelveFoot: '#1f55a8', eightFoot: '#f2f8fb', fourFoot: '#17706a', button: '#ffffff' };

export function houseUniforms() {
  return { ringColours: { value: Object.values(RING_COLOURS).map((colour) => new Color(colour)) } };
}

export const houseShader = /* glsl */`
  uniform vec3 ringColours[4];

  float inside(float distance, float radius) {
    float soft = max(fwidth(distance), 0.018);
    return 1.0 - smoothstep(radius - soft, radius + soft, distance);
  }

  vec3 paintTheHouse(vec3 ice, vec2 fromTee) {
    float distance = length(fromTee);
    if (distance > ${(RINGS.twelveFoot + 0.3).toFixed(1)}) return ice;
    float wobble = 0.02 * (cloudNoise(fromTee * 0.11) - 0.5);
    float ragged = distance + wobble;
    float bristles = cloudNoise(vec2(distance * 0.9, atan(fromTee.y, fromTee.x) * 0.16));
    float thickness = 0.80 + 0.20 * bristles;

    vec3 house = ice;
    house = mix(house, ringColours[0] * thickness, 0.93 * inside(ragged, ${RINGS.twelveFoot.toFixed(1)}));
    house = mix(house, mix(ringColours[1], ice, 0.25), inside(ragged, ${RINGS.eightFoot.toFixed(1)}));
    house = mix(house, ringColours[2] * thickness, 0.93 * inside(ragged, ${RINGS.fourFoot.toFixed(1)}));
    house = mix(house, ringColours[3], inside(ragged, ${RINGS.button.toFixed(1)}));
    return house;
  }
`;
