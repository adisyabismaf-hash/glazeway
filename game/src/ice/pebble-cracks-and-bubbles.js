// What is frozen into the ice, made once as two pictures that repeat without a seam.
// The first is the pebble on top, as a normal map: red and green hold the slope of the droplets, blue a cloudy noise and
// alpha a finer, frosty one. The second lies inside the ice: red holds cracks and bubbles, green the pale planes beside cracks.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';
import { randomFrom } from '../core/random-from-a-seed.js';

const PIXELS = 512;
const DROPLETS_ACROSS = 34;
const STEEPEST_SLOPE = 0.34;
/** One tile of each picture covers this many feet of ice. */
const PEBBLE_TILE_FEET = 5;
const CRACK_TILE_FEET = 38;
const CRACK_PIXELS = 1024;

const wrap = (value, size) => ((value % size) + size) % size;

/** Sprinkles one droplet in every cell of a grid, each a little out of place and of its own size. */
function sprinkle(random) {
  const height = new Float32Array(PIXELS * PIXELS);
  const cell = PIXELS / DROPLETS_ACROSS;
  for (let i = 0; i < DROPLETS_ACROSS * DROPLETS_ACROSS; i++) {
    const x = ((i % DROPLETS_ACROSS) + random.between(0.1, 0.9)) * cell;
    const y = (Math.floor(i / DROPLETS_ACROSS) + random.between(0.1, 0.9)) * cell;
    const radius = cell * random.between(0.32, 0.62);
    const tall = radius * random.between(0.1, 0.17);
    for (let py = Math.floor(y - radius); py <= y + radius; py++) {
      for (let px = Math.floor(x - radius); px <= x + radius; px++) {
        const away = Math.hypot(px - x, py - y) / radius;
        if (away >= 1) continue;
        const at = wrap(py, PIXELS) * PIXELS + wrap(px, PIXELS);
        height[at] = Math.max(height[at], tall * (1 - away ** 3) ** 1.5);
      }
    }
  }
  return height;
}

/** Smooth noise from 0 to 1 that repeats at the edges of the tile. */
function cloudyNoise(random, coarsest, octaves) {
  const sum = new Float32Array(PIXELS * PIXELS);
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const cells = coarsest << octave;
    const knots = Float32Array.from({ length: cells * cells }, () => random());
    const strength = 0.55 ** octave;
    total += strength;
    for (let y = 0; y < PIXELS; y++) {
      const down = (y / PIXELS) * cells;
      const top = Math.floor(down);
      const v = (down - top) ** 2 * (3 - 2 * (down - top));
      for (let x = 0; x < PIXELS; x++) {
        const right = (x / PIXELS) * cells;
        const left = Math.floor(right);
        const u = (right - left) ** 2 * (3 - 2 * (right - left));
        const knot = (i, j) => knots[((top + j) % cells) * cells + ((left + i) % cells)];
        sum[y * PIXELS + x] += strength * ((knot(0, 0) * (1 - u) + knot(1, 0) * u) * (1 - v) + (knot(0, 1) * (1 - u) + knot(1, 1) * u) * v);
      }
    }
  }
  return sum.map((value) => value / total);
}

/** A crack runs mostly straight, jogs now and then, and throws off thinner cracks that do the same. */
function openACrack(random, from, heading, steps, wide, cracks) {
  const points = [from];
  let way = heading;
  for (let i = 0; i < steps; i++) {
    way += random.between(-0.16, 0.16) + (random() < 0.14 ? random.between(-0.8, 0.8) : 0);
    const [x, y] = points.at(-1);
    const long = random.between(14, 44);
    points.push([x + Math.cos(way) * long, y + Math.sin(way) * long]);
    if (wide > 0.8 && random() < 0.20) openACrack(random, points.at(-1), way + random.oneOf([-1, 1]) * random.between(0.5, 1.1), Math.ceil(steps * 0.45), wide * 0.55, cracks);
  }
  cracks.push({ points, wide, plane: random.between(-26, 26) });
}

function paintACrack(ctx, { points, wide, plane }) {
  for (let i = 1; i < points.length; i++) {
    const [[a, b], [c, d]] = [points[i - 1], points[i]];
    const left = 1 - i / points.length;
    ctx.strokeStyle = `rgba(255, 0, 0, ${(0.30 + 0.62 * left).toFixed(2)})`;
    ctx.lineWidth = wide * (0.35 + 0.65 * left);
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(c, d);
    ctx.stroke();
    const long = Math.hypot(c - a, d - b);
    const [nx, ny] = [(-(d - b) / long) * plane * left, ((c - a) / long) * plane * left];
    const pale = ctx.createLinearGradient(a, b, a + nx, b + ny);
    pale.addColorStop(0, 'rgba(0, 255, 0, 0.42)');
    pale.addColorStop(1, 'rgba(0, 255, 0, 0)');
    ctx.fillStyle = pale;
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(c, d);
    ctx.lineTo(c + nx, d + ny);
    ctx.lineTo(a + nx, b + ny);
    ctx.fill();
  }
}

function paintBubbles(ctx, random) {
  for (let cluster = 0; cluster < 24; cluster++) {
    const [x, y, spread] = [random() * CRACK_PIXELS, random() * CRACK_PIXELS, random.between(10, 46)];
    for (let i = 0; i < 26; i++) {
      const [angle, away] = [random() * Math.PI * 2, spread * random() ** 0.8];
      ctx.fillStyle = `rgba(255, 0, 0, ${random.between(0.2, 0.62).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * away, y + Math.sin(angle) * away, random.between(0.6, 2.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function freezeTheCracks() {
  const random = randomFrom(39);
  const canvas = document.createElement('canvas');
  canvas.width = CRACK_PIXELS;
  canvas.height = CRACK_PIXELS;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CRACK_PIXELS, CRACK_PIXELS);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const cracks = [];
  for (let i = 0; i < 19; i++) openACrack(random, [random() * CRACK_PIXELS, random() * CRACK_PIXELS], random() * Math.PI * 2, 10, random.between(1.2, 2.6), cracks);
  for (const across of [-1, 0, 1]) {
    for (const down of [-1, 0, 1]) {
      ctx.setTransform(1, 0, 0, 1, across * CRACK_PIXELS, down * CRACK_PIXELS);
      for (const crack of cracks) paintACrack(ctx, crack);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  paintBubbles(ctx, random);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The uniforms that iceTextureShader reads. */
export const freezeTheIce = () => ({ pebbleTile: { value: freezeThePebble() }, crackTile: { value: freezeTheCracks() } });

function freezeThePebble() {
  const random = randomFrom(146);
  const height = sprinkle(random);
  const clouds = cloudyNoise(random, 4, 5);
  const frost = cloudyNoise(random, 32, 4);
  const pixels = new Uint8Array(PIXELS * PIXELS * 4);
  const packed = (slope) => Math.round(255 * Math.min(1, Math.max(0, 0.5 + (0.5 * slope) / STEEPEST_SLOPE)));
  for (let y = 0; y < PIXELS; y++) {
    for (let x = 0; x < PIXELS; x++) {
      const at = (i, j) => height[wrap(y + j, PIXELS) * PIXELS + wrap(x + i, PIXELS)];
      pixels.set([
        packed((at(1, 0) - at(-1, 0)) / 2),
        packed((at(0, 1) - at(0, -1)) / 2),
        Math.round(clouds[y * PIXELS + x] * 255),
        Math.round(frost[y * PIXELS + x] * 255),
      ], (y * PIXELS + x) * 4);
    }
  }
  const texture = new DataTexture(pixels, PIXELS, PIXELS, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export const iceTextureShader = /* glsl */`
  uniform sampler2D pebbleTile;
  uniform sampler2D crackTile;

  /** The way the surface leans at a spot, from two layers of droplets turned against each other. */
  vec2 pebbleSlope(vec2 feet) {
    vec2 first = texture2D(pebbleTile, feet / ${PEBBLE_TILE_FEET.toFixed(1)}).rg * 2.0 - 1.0;
    const mat2 turned = mat2(0.8, -0.6, 0.6, 0.8);
    vec2 second = texture2D(pebbleTile, turned * feet / ${(PEBBLE_TILE_FEET * 1.37).toFixed(2)} + 0.31).rg * 2.0 - 1.0;
    return ${STEEPEST_SLOPE.toFixed(2)} * (first + 0.6 * second * turned);
  }
  float cloudNoise(vec2 at) { return texture2D(pebbleTile, at).b; }
  float frostNoise(vec2 at) { return texture2D(pebbleTile, at).a; }
  /** x: cracks and bubbles, y: the pale planes that run into the ice beside a crack. */
  vec2 cracksAndPlanes(vec2 feet) { return texture2D(crackTile, feet / ${CRACK_TILE_FEET.toFixed(1)}).rg; }
`;
