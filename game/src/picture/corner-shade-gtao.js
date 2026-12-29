// Ground-truth ambient occlusion: darkens corners and the ice under a stone, worked out from the depth picture alone.
// It runs at half size, then a blur that stops at edges takes the grain out.
import { HalfFloatType, LinearFilter, Matrix4, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';

const REACH_IN_FEET = 1.5;

const cornerToCorner = /* glsl */`
  varying vec2 spot;
  void main() { spot = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const readDepth = /* glsl */`
  uniform sampler2D depthPicture;
  uniform mat4 clipToEye;
  varying vec2 spot;

  vec3 eyePoint(vec2 where) {
    vec4 point = clipToEye * vec4(vec3(where, textureLod(depthPicture, where, 0.0).r) * 2.0 - 1.0, 1.0);
    return point.xyz / point.w;
  }
`;

const lookForCorners = /* glsl */`
  ${readDepth}
  uniform vec2 depthPixel;
  uniform vec2 feetToScreen;
  uniform float flatView;
  const int SLICES = 2;
  const int STEPS = 4;
  const float REACH = ${REACH_IN_FEET.toFixed(2)};
  const float HALF_TURN = 3.14159265;

  vec3 facing(vec3 here) {
    vec3 right = eyePoint(spot + vec2(depthPixel.x, 0.0)) - here;
    vec3 left = here - eyePoint(spot - vec2(depthPixel.x, 0.0));
    vec3 up = eyePoint(spot + vec2(0.0, depthPixel.y)) - here;
    vec3 down = here - eyePoint(spot - vec2(0.0, depthPixel.y));
    return normalize(cross(abs(right.z) < abs(left.z) ? right : left, abs(up.z) < abs(down.z) ? up : down));
  }

  float openSky(float horizon, float lean, float leanCosine) {
    return 0.25 * (leanCosine + 2.0 * horizon * sin(lean) - cos(2.0 * horizon - lean));
  }

  void main() {
    if (textureLod(depthPicture, spot, 0.0).r >= 1.0) { gl_FragColor = vec4(1.0); return; }
    vec3 here = eyePoint(spot);
    vec3 normal = facing(here);
    vec3 toEye = flatView > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-here);
    vec2 reach = REACH * feetToScreen / (flatView > 0.5 ? 1.0 : -here.z);

    vec2 pixel = floor(gl_FragCoord.xy);
    float turn = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
    float start = fract(0.25 * (pixel.x + 2.0 * pixel.y) + turn * 0.5);
    float open = 0.0;

    for (int s = 0; s < SLICES; s++) {
      float angle = (float(s) + turn) * HALF_TURN / float(SLICES);
      vec3 along = vec3(cos(angle), sin(angle), 0.0);
      vec3 across = normalize(cross(along, toEye));
      vec3 flatNormal = normal - across * dot(normal, across);
      float weight = max(length(flatNormal), 1e-4);
      float leanCosine = clamp(dot(flatNormal, toEye) / weight, -1.0, 1.0);
      float lean = sign(dot(along - toEye * dot(along, toEye), flatNormal)) * acos(leanCosine);

      vec2 highest = vec2(-1.0);
      for (int i = 0; i < STEPS; i++) {
        float far = (float(i) + start) / float(STEPS);
        vec2 stride = along.xy * reach * max(far * far, 0.004);
        for (int side = 0; side < 2; side++) {
          vec3 offset = eyePoint(spot + (side == 0 ? -stride : stride)) - here;
          float distance = length(offset);
          float fade = clamp(1.0 - distance * distance / (REACH * REACH), 0.0, 1.0);
          float cosine = mix(-1.0, dot(offset, toEye) / max(distance, 1e-4), fade);
          if (side == 0) highest.x = max(highest.x, cosine); else highest.y = max(highest.y, cosine);
        }
      }
      float behind = lean + max(-acos(highest.x) - lean, -HALF_TURN * 0.5);
      float ahead = lean + min(acos(highest.y) - lean, HALF_TURN * 0.5);
      open += weight * (openSky(behind, lean, leanCosine) + openSky(ahead, lean, leanCosine));
    }
    gl_FragColor = vec4(vec3(clamp(open / float(SLICES), 0.0, 1.0)), 1.0);
  }
`;

const smoothTheGrain = /* glsl */`
  ${readDepth}
  uniform sampler2D grainy;
  uniform vec2 stride;

  void main() {
    float depth = eyePoint(spot).z;
    float sum = 0.0;
    float weights = 0.0;
    for (int i = -3; i <= 3; i++) {
      vec2 where = spot + stride * float(i);
      float weight = exp(-0.16 * float(i * i)) * exp(-5.0 * abs(eyePoint(where).z - depth));
      sum += textureLod(grainy, where, 0.0).r * weight;
      weights += weight;
    }
    gl_FragColor = vec4(vec3(sum / weights), 1.0);
  }
`;

const pass = (fragmentShader, uniforms) =>
  new ShaderMaterial({ vertexShader: cornerToCorner, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false });

/** drawOver(material, target) fills a whole target with one material. */
export function createCornerShade(drawOver) {
  const settings = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
  const grainy = new WebGLRenderTarget(1, 1, settings);
  const smooth = new WebGLRenderTarget(1, 1, settings);
  const depthPicture = { value: null };
  const clipToEye = { value: new Matrix4() };
  const look = pass(lookForCorners, {
    depthPicture, clipToEye, depthPixel: { value: new Vector2() }, feetToScreen: { value: new Vector2() }, flatView: { value: 0 },
  });
  const blur = pass(smoothTheGrain, { depthPicture, clipToEye, grainy: { value: null }, stride: { value: new Vector2() } });

  return {
    texture: grainy.texture,
    resize(width, height) {
      const wide = Math.ceil(width / 2);
      const high = Math.ceil(height / 2);
      grainy.setSize(wide, high);
      smooth.setSize(wide, high);
      look.uniforms.depthPixel.value.set(1 / width, 1 / height);
    },
    render(depthTexture, camera) {
      depthPicture.value = depthTexture;
      clipToEye.value.copy(camera.projectionMatrixInverse);
      look.uniforms.flatView.value = camera.isOrthographicCamera ? 1 : 0;
      look.uniforms.feetToScreen.value.set(camera.projectionMatrix.elements[0] / 2, camera.projectionMatrix.elements[5] / 2);
      drawOver(look, grainy);
      blur.uniforms.grainy.value = grainy.texture;
      blur.uniforms.stride.value.set(1 / grainy.width, 0);
      drawOver(blur, smooth);
      blur.uniforms.grainy.value = smooth.texture;
      blur.uniforms.stride.value.set(0, 1 / grainy.height);
      drawOver(blur, grainy);
    },
  };
}
