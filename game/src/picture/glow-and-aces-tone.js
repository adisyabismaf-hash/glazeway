// Glow round everything brighter than snow, then the last step of the picture: corner shade, glow and the ACES film curve.
import { HalfFloatType, LinearFilter, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';

const LEVELS = 5;

const cornerToCorner = /* glsl */`
  varying vec2 spot;
  void main() { spot = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const keepWhatGlows = /* glsl */`
  uniform sampler2D picture;
  uniform vec2 pixel;
  uniform float threshold;
  varying vec2 spot;

  vec3 calm(vec2 offset) {
    vec3 light = min(texture2D(picture, spot + offset * pixel).rgb, vec3(24.0));
    float peak = max(light.r, max(light.g, light.b));
    float over = max(peak - threshold, 0.0);
    return light * (over / max(peak, 1e-4)) / (1.0 + 0.12 * peak);
  }

  void main() {
    gl_FragColor = vec4(0.25 * (calm(vec2(-1.0)) + calm(vec2(1.0, -1.0)) + calm(vec2(-1.0, 1.0)) + calm(vec2(1.0))), 1.0);
  }
`;

const shrink = /* glsl */`
  uniform sampler2D picture;
  uniform vec2 pixel;
  varying vec2 spot;
  void main() {
    vec3 sum = texture2D(picture, spot).rgb * 4.0;
    sum += texture2D(picture, spot + pixel * vec2(-1.0, -1.0)).rgb;
    sum += texture2D(picture, spot + pixel * vec2(1.0, -1.0)).rgb;
    sum += texture2D(picture, spot + pixel * vec2(-1.0, 1.0)).rgb;
    sum += texture2D(picture, spot + pixel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(sum / 8.0, 1.0);
  }
`;

const spread = /* glsl */`
  uniform sampler2D picture;
  uniform sampler2D sharper;
  uniform vec2 pixel;
  varying vec2 spot;
  void main() {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 step = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, 1.0) : i == 2 ? vec2(-1.0, 0.0) : vec2(0.0, -1.0);
      sum += texture2D(picture, spot + pixel * step).rgb;
      sum += 2.0 * texture2D(picture, spot + pixel * 0.5 * (step + step.yx * vec2(1.0, -1.0))).rgb;
    }
    gl_FragColor = vec4(texture2D(sharper, spot).rgb + sum / 12.0, 1.0);
  }
`;

const developTheFilm = /* glsl */`
  #include <tonemapping_pars_fragment>
  uniform sampler2D picture;
  uniform sampler2D shade;
  uniform sampler2D glow;
  uniform float glowStrength;
  uniform float colourStrength;
  uniform vec3 shadeColour;
  varying vec2 spot;

  void main() {
    vec3 light = texture2D(picture, spot).rgb;
    light *= mix(shadeColour, vec3(1.0), texture2D(shade, spot).r);
    light += texture2D(glow, spot).rgb * glowStrength;
    vec2 fromMiddle = spot - 0.5;
    light *= 1.0 - 0.55 * dot(fromMiddle, fromMiddle);
    light = max(mix(vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), light, colourStrength), 0.0);
    vec3 film = ACESFilmicToneMapping(light);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    gl_FragColor = sRGBTransferOETF(vec4(film, 1.0)) + vec4(vec3(grain / 255.0), 0.0);
  }
`;

const pass = (fragmentShader, uniforms) =>
  new ShaderMaterial({ vertexShader: cornerToCorner, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false });

/** drawOver(material, target) fills a whole target, or the screen when the target is null. */
export function createGlowAndTone(drawOver) {
  const settings = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
  const smaller = Array.from({ length: LEVELS }, () => new WebGLRenderTarget(1, 1, settings));
  const larger = Array.from({ length: LEVELS - 1 }, () => new WebGLRenderTarget(1, 1, settings));
  const glowing = pass(keepWhatGlows, { picture: { value: null }, pixel: { value: new Vector2() }, threshold: { value: 1.15 } });
  const down = pass(shrink, { picture: { value: null }, pixel: { value: new Vector2() } });
  const up = pass(spread, { picture: { value: null }, sharper: { value: null }, pixel: { value: new Vector2() } });
  const film = pass(developTheFilm, {
    picture: { value: null }, shade: { value: null }, glow: { value: larger[0].texture }, glowStrength: { value: 0.13 },
    colourStrength: { value: 1.22 }, shadeColour: { value: [0.14, 0.21, 0.38] }, toneMappingExposure: { value: 0.92 },
  });

  return {
    film: film.uniforms,
    resize(width, height) {
      smaller.forEach((target, level) => target.setSize(Math.max(2, width >> (level + 1)), Math.max(2, height >> (level + 1))));
      larger.forEach((target, level) => target.setSize(smaller[level].width, smaller[level].height));
      glowing.uniforms.pixel.value.set(1 / width, 1 / height);
    },
    render(picture, shade) {
      glowing.uniforms.picture.value = picture;
      drawOver(glowing, smaller[0]);
      for (let level = 1; level < LEVELS; level++) {
        const from = smaller[level - 1];
        down.uniforms.picture.value = from.texture;
        down.uniforms.pixel.value.set(1 / from.width, 1 / from.height);
        drawOver(down, smaller[level]);
      }
      for (let level = LEVELS - 2; level >= 0; level--) {
        const from = level === LEVELS - 2 ? smaller[LEVELS - 1] : larger[level + 1];
        up.uniforms.picture.value = from.texture;
        up.uniforms.sharper.value = smaller[level].texture;
        up.uniforms.pixel.value.set(1 / from.width, 1 / from.height);
        drawOver(up, larger[level]);
      }
      film.uniforms.picture.value = picture;
      film.uniforms.shade.value = shade;
      drawOver(film, null);
    },
  };
}
