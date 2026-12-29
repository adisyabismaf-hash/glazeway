// Paints the 3D rink with the graphics card, and gives up sharpness before it gives up smoothness.
import {
  BufferGeometry, Camera, DepthTexture, Float32BufferAttribute, HalfFloatType, Mesh, NoToneMapping, PCFSoftShadowMap,
  UnsignedIntType, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { createCornerShade } from './corner-shade-gtao.js';
import { createGlowAndTone } from './glow-and-aces-tone.js';

export const QUALITY_TIERS = [
  { name: 'high', pixelRatio: 1.0 },
  { name: 'medium', pixelRatio: 0.8 },
  { name: 'low', pixelRatio: 0.6 },
];
const SLOW_FRAME_MS = 20;
const FRAMES_TO_JUDGE_BY = 90;
const SECONDS_BEFORE_TRYING_SHARPER = 40;

/** Watches how long frames take and moves between tiers; a tier that was too slow is left alone for a while. */
export function createTierGovernor(tiers = QUALITY_TIERS) {
  let level = 0;
  let locked = false;
  let times = [];
  let steadySeconds = 0;

  return {
    get tier() { return tiers[level]; },
    lockTo(name) {
      const wanted = tiers.findIndex((tier) => tier.name === name);
      locked = wanted >= 0;
      if (locked) level = wanted;
    },
    /** Returns true when the tier has changed. */
    noteFrame(ms) {
      if (locked || ms > 250) return false;
      times.push(ms);
      if (times.length < FRAMES_TO_JUDGE_BY) return false;
      const middle = times.sort((a, b) => a - b)[FRAMES_TO_JUDGE_BY >> 1];
      times = [];
      steadySeconds += (middle * FRAMES_TO_JUDGE_BY) / 1000;
      if (middle > SLOW_FRAME_MS && level < tiers.length - 1) {
        level++;
        steadySeconds = 0;
        return true;
      }
      if (middle <= SLOW_FRAME_MS && level > 0 && steadySeconds > SECONDS_BEFORE_TRYING_SHARPER) {
        level--;
        steadySeconds = 0;
        return true;
      }
      return false;
    },
  };
}

export function createPainter(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.info.autoReset = false;

  const wholeScreen = new BufferGeometry();
  wholeScreen.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  wholeScreen.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const cover = new Mesh(wholeScreen);
  cover.frustumCulled = false;
  const nobody = new Camera();
  function drawOver(material, target) {
    cover.material = material;
    renderer.setRenderTarget(target);
    renderer.render(cover, nobody);
  }

  const picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1, UnsignedIntType) });
  const cornerShade = createCornerShade(drawOver);
  const glowAndTone = createGlowAndTone(drawOver);
  const governor = createTierGovernor();
  let size = '';

  function fitTo(width, height) {
    const { pixelRatio } = governor.tier;
    const wanted = `${width}x${height}@${pixelRatio}`;
    if (wanted === size) return;
    size = wanted;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const { width: wide, height: high } = canvas;
    picture.setSize(wide, high);
    cornerShade.resize(wide, high);
    glowAndTone.resize(wide, high);
  }

  return {
    renderer,
    governor,
    film: glowAndTone.film,
    paint(scene, camera) {
      fitTo(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight));
      renderer.info.reset();
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
      cornerShade.render(picture.depthTexture, camera);
      glowAndTone.render(picture.texture, cornerShade.texture);
    },
    /** What the last frame cost, for the checks in dev/. */
    report() {
      const { calls, triangles } = renderer.info.render;
      return { tier: governor.tier.name, width: canvas.width, height: canvas.height, calls, triangles };
    },
  };
}
