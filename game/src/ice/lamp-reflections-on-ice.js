// Lamps, lanterns and fires mirrored in the ice, each reflection broken up by the pebble it lands on.
import { Vector4 } from 'three';

const LAMPS_AT_ONCE = 14;

/** A lamp is { at: [x, height, z], size, colour, brightness, throwsItsOwnLight }, in feet. */
export function lampUniforms() {
  return {
    lampPlaces: { value: Array.from({ length: LAMPS_AT_ONCE }, () => new Vector4(0, 9, 999, 1)) },
    lampLights: { value: Array.from({ length: LAMPS_AT_ONCE }, () => new Vector4()) },
  };
}

/** Puts the lamps nearest to the middle of the picture into the ice. */
export function mirrorTheLamps(uniforms, lamps, focusX) {
  const nearest = [...lamps].sort((a, b) => Math.abs(a.at[0] - focusX) - Math.abs(b.at[0] - focusX)).slice(0, LAMPS_AT_ONCE);
  uniforms.lampPlaces.value.forEach((place, i) => {
    const lamp = nearest[i];
    const light = uniforms.lampLights.value[i];
    if (!lamp) return light.set(0, 0, 0, 0);
    place.set(...lamp.at, lamp.size);
    const { colour, brightness, throwsItsOwnLight } = lamp;
    light.set(colour.r * brightness, colour.g * brightness, colour.b * brightness, throwsItsOwnLight ? 0 : 1);
  });
}

export const lampShader = /* glsl */`
  uniform vec4 lampPlaces[${LAMPS_AT_ONCE}];
  /** Colour times brightness; the last number is 0 for a lamp that has a real light in the scene. */
  uniform vec4 lampLights[${LAMPS_AT_ONCE}];

  /** bounce is the way the eye's line leaves the ice; a lamp shows where that line passes close to it. */
  vec3 lampsInTheIce(vec3 feet, vec3 bounce) {
    vec3 seen = vec3(0.0);
    for (int i = 0; i < ${LAMPS_AT_ONCE}; i++) {
      vec4 lamp = lampPlaces[i];
      vec2 miss = feet.xz + bounce.xz * (lamp.y / max(bounce.y, 0.06)) - lamp.xz;
      float away = dot(miss, miss) / (lamp.w * lamp.w);
      seen += lampLights[i].rgb * (exp(-away) + 0.16 * exp(-0.16 * away));
    }
    return seen;
  }

  /** The warm pool of light the same lamps throw on whatever lies round them. */
  vec3 lampGlowOn(vec3 feet, vec3 up) {
    vec3 glow = vec3(0.0);
    for (int i = 0; i < ${LAMPS_AT_ONCE}; i++) {
      vec4 lamp = lampPlaces[i];
      vec3 way = lamp.xyz - feet;
      float distance = dot(way, way);
      glow += lampLights[i].rgb * lampLights[i].a * lamp.w * lamp.w * (0.25 + 0.75 * max(dot(up, way) / sqrt(distance), 0.0)) / (distance + 0.6);
    }
    return glow;
  }
`;
