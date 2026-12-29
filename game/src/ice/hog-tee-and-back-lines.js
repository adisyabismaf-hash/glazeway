// The hog, tee, back and centre lines, and the two short hack lines, painted under the ice at both ends.
import { Color } from 'three';
import { LINES } from './sheet-measurements.js';

const LINE_COLOURS = { hog: '#1b3f86', thin: '#26405f' };
/** Half widths in feet. The hog line is four inches wide; the thin lines are drawn a little bolder than the rules ask, to be seen. */
const HALF = { hog: 0.17, thin: 0.035 };

export function lineUniforms() {
  return { hogColour: { value: new Color(LINE_COLOURS.hog) }, thinColour: { value: new Color(LINE_COLOURS.thin) } };
}

export const lineShader = /* glsl */`
  uniform vec3 hogColour;
  uniform vec3 thinColour;

  float stroke(float distance, float halfWidth) {
    float soft = max(fwidth(distance), 0.012);
    return 1.0 - smoothstep(halfWidth - soft, halfWidth + soft, abs(distance));
  }

  /** fromTee.x is negative on the way to the house, whichever end it is. */
  vec3 paintTheLines(vec3 ice, vec2 fromTee) {
    float thin = max(stroke(fromTee.x - ${LINES.tee.toFixed(1)}, ${HALF.thin}), stroke(fromTee.x - ${LINES.back.toFixed(1)}, ${HALF.thin}));
    thin = max(thin, stroke(fromTee.y, ${HALF.thin}) * step(fromTee.x, ${LINES.hack.toFixed(1)}));
    thin = max(thin, stroke(fromTee.x - ${LINES.hack.toFixed(1)}, ${HALF.thin}) * step(abs(fromTee.y), 0.75));
    float hog = stroke(fromTee.x - ${LINES.hog.toFixed(1)}, ${HALF.hog});
    float worn = 0.78 + 0.22 * cloudNoise(fromTee * 0.21);
    return mix(mix(ice, thinColour, 0.72 * thin * worn), hogColour, 0.9 * hog * worn);
  }
`;
