// Frost thrown up by the brushes: grains and a little mist that fly off each stroke, fall, and melt where they lie.
import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2 } from 'three';
import { STONE } from '../ice/sheet-measurements.js';
import { randomFrom } from '../core/random-from-a-seed.js';

const GRAINS = 1100;
const GRAINS_PER_SECOND = 640;
const ONE_IS_MIST = 0.1;

const flyingFrost = () => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { clock: { value: 0 }, halfHigh: { value: 400 }, stone: { value: new Vector2() } },
  vertexShader: /* glsl */`
    attribute vec4 start;
    attribute vec4 fling;
    uniform float clock;
    uniform float halfHigh;
    uniform vec2 stone;
    varying float shown;
    void main() {
      float age = clock - start.w;
      float mist = step(0.3, fling.w);
      vec3 at = start.xyz + fling.xyz * (1.0 - exp(-4.0 * age)) / 4.0;
      at.y = max(0.03, at.y - 3.0 * age * age * (1.0 - mist));
      float clearOfTheStone = smoothstep(${STONE.radius}, ${STONE.radius * 2}, distance(at.xz, stone));
      shown = step(0.0, age) * (1.0 - smoothstep(0.3, 1.2, age)) * mix(0.95, 0.16, mist) * clearOfTheStone;
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      gl_PointSize = step(0.004, shown) * fling.w * (1.0 + 1.5 * mist * age) * projectionMatrix[1][1] * halfHigh / gl_Position.w;
    }`,
  fragmentShader: /* glsl */`
    varying float shown;
    void main() { gl_FragColor = vec4(1.15, 1.22, 1.3, shown * (1.0 - smoothstep(0.35, 1.0, 2.0 * length(gl_PointCoord - 0.5)))); }`,
});

export function throwTheFrost({ scene, renderer, brushes }) {
  const random = randomFrom(17);
  const start = new BufferAttribute(new Float32Array(GRAINS * 4).fill(-99), 4);
  const fling = new BufferAttribute(new Float32Array(GRAINS * 4), 4);
  const shape = new BufferGeometry().setAttribute('position', start).setAttribute('start', start).setAttribute('fling', fling);
  const frost = new Points(shape, flyingFrost());
  frost.frustumCulled = false;
  scene.add(frost);
  const { clock, halfHigh, stone } = frost.material.uniforms;
  let next = 0;
  let owed = 0;

  return {
    update({ match }, seconds) {
      const live = match.stones.find((one) => one.live);
      if (live) stone.value.set(live.x, live.y);
      clock.value += seconds;
      halfHigh.value = renderer.domElement.height / 2;
      owed = brushes.length ? owed + seconds * GRAINS_PER_SECOND : 0;
      for (; owed >= 1; owed--) {
        const { x, y, push, pace } = random.oneOf(brushes);
        const mist = random() < ONE_IS_MIST;
        start.setXYZW(next, x + random.between(-0.42, 0.42), 0.06, y + random.between(-0.15, 0.15), clock.value - random() * seconds);
        fling.setXYZW(next, pace * random.between(0.3, 1.5) + random.between(-1, 2), random.between(0.6, 4), push * random.between(0.5, 7) + random.between(-1.2, 1.2), mist ? random.between(0.4, 0.9) : random.between(0.045, 0.12));
        next = (next + 1) % GRAINS;
      }
      start.needsUpdate = brushes.length > 0;
      fling.needsUpdate = brushes.length > 0;
    },
  };
}
