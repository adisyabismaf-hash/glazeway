// What the pictures draw flat on the ice: the bright brush trail, the faint lanes of the ends before, and the way a stone went or will go.
import { BufferAttribute, BufferGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial } from 'three';
import { LANE_HALF_WIDTH } from '../sweep/glaze-grid-half-foot.js';
import { iceTextureShader } from './pebble-cracks-and-bubbles.js';

const DARK = '#06182c';
/** How much of a lane of an end that is over covers the ice. Ice is so bright that 0.6 looks like about 30% in the picture. */
const FAINT = 0.15;
const DASH = { on: 1.05, off: 0.7 };

const apart = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** The same path with a point every quarter foot, each with how far along it is. */
function walkAlong(path) {
  const spots = [];
  let run = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const long = apart(a, b);
    for (let on = 0; on < long; on += 0.25) spots.push({ x: a.x + ((b.x - a.x) * on) / long, y: a.y + ((b.y - a.y) * on) / long, run: run + on });
    run += long;
  }
  return [...spots, { ...path.at(-1), run }];
}

/** A strip this many feet wide to each side of a path; along holds how far down it a spot is, and which side. */
function strip(spots, half, height) {
  const places = new Float32Array(spots.length * 6);
  const along = new Float32Array(spots.length * 4);
  spots.forEach(({ x, y, run }, i) => {
    const [before, after] = [spots[Math.max(0, i - 1)], spots[Math.min(spots.length - 1, i + 1)]];
    const long = apart(before, after) || 1;
    const [nx, ny] = [(-(after.y - before.y) / long) * half, ((after.x - before.x) / long) * half];
    places.set([x - nx, height, y - ny, x + nx, height, y + ny], i * 6);
    along.set([run, -1, run, 1], i * 4);
  });
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(places, 3)).setAttribute('along', new BufferAttribute(along, 2));
  return shape.setIndex(Array.from({ length: spots.length - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((corner) => i * 2 + corner)).flat());
}

const flatPaint = (color, opacity = 1) => new MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: 2 });

/** Polished ice, blue in its depth, with the pale arc of every stroke of the two brushes, a sheen over it and the snow they swept aside. */
const polishedPaint = ({ strength, iceTextures, runs }) => new ShaderMaterial({
  side: 2,
  transparent: true,
  depthWrite: false,
  uniforms: { ...iceTextures, strength: { value: strength }, runs: { value: runs } },
  vertexShader: 'attribute vec2 along; varying vec2 spot; varying vec2 feet; void main() { spot = along; feet = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform float strength, runs;
    varying vec2 spot;
    varying vec2 feet;
    ${iceTextureShader}
    void main() {
      float grain = frostNoise(feet * 0.23);
      float side = abs(spot.y);
      float stroke = fract(spot.x * 0.8 + 0.55 * spot.y * spot.y + 0.10 * grain);
      float arc = smoothstep(0.35, 0.80, stroke) * (1.0 - smoothstep(0.88, 0.97, stroke));
      vec2 frozen = cracksAndPlanes(feet);
      vec3 ice = mix(vec3(0.0, 0.20, 0.72), vec3(0.01, 0.42, 1.05), cloudNoise(feet * 0.06));
      ice = mix(ice, vec3(0.30, 1.0, 1.65), arc * (0.55 + 0.45 * grain));
      ice += vec3(0.35, 0.6, 0.7) * (0.8 * frozen.x + 0.3 * frozen.y);
      ice += vec3(0.55, 0.75, 0.85) * smoothstep(0.30, 0.0, abs(spot.y + 0.42 + 0.10 * (grain - 0.5))) * 0.55;
      float snow = smoothstep(0.60, 0.74, frostNoise(feet * 0.61 + 0.3)) * smoothstep(0.35, 0.85, side);
      ice = mix(ice, vec3(1.7, 1.8, 1.9), 0.85 * snow);
      ice = mix(ice, vec3(0.0, 0.13, 0.50), smoothstep(0.88, 0.92, side));
      if (strength < 1.0) ice = mix(vec3(0.0, 0.10, 0.62), vec3(0.0, 0.34, 1.20), arc);
      gl_FragColor = vec4(ice, strength * smoothstep(0.0, 2.5, runs - spot.x + (1.0 - step(strength, 0.99)) * 9.0));
    }`,
});

/** Splits a path into dashes. */
function dashesOf(spots) {
  const dashes = [];
  for (const spot of spots) {
    const turn = Math.floor(spot.run / (DASH.on + DASH.off));
    if (spot.run % (DASH.on + DASH.off) < DASH.on) (dashes[turn] ??= []).push(spot);
  }
  return dashes.filter((dash) => dash?.length > 1);
}

/** iceTextures: the pebble and the cracks that the rink has frozen. */
export function createTheMarks(iceTextures) {
  const marks = new Group();
  const add = (shape, paint, order = 0) => {
    const mark = new Mesh(shape, paint);
    mark.frustumCulled = false;
    mark.renderOrder = order;
    marks.add(mark);
  };
  const flat = (shape, { x, y }, height) => shape.rotateX(-Math.PI / 2).translate(x, height, y);

  return {
    marks,
    oldLane({ path, team }, strength = FAINT) {
      const spots = walkAlong(path);
      const paint = team === 'red' ? polishedPaint({ strength, iceTextures, runs: spots.at(-1).run }) : flatPaint('#101c38', strength);
      add(strip(spots, LANE_HALF_WIDTH, 0.008), paint, -2);
    },
    brushTrail: (path) => add(strip(walkAlong(path), LANE_HALF_WIDTH, 0.012), polishedPaint({ strength: 1, iceTextures, runs: 1e6 }), -1),
    /** A line in this colour with a dark rim. It ends in an arrow, or this many feet short of its last spot. */
    way(path, colour, { half = 0.17, dashed = false, arrow = false, short = 0 } = {}) {
      const spots = walkAlong(path);
      const tip = spots.at(-1);
      const from = spots.findLast((spot) => apart(spot, tip) > 1.5) ?? spots[0];
      const line = arrow ? spots.filter((spot) => apart(spot, tip) > 1) : spots.filter((spot) => apart(spot, tip) >= short);
      for (const piece of dashed ? dashesOf(line) : [line]) {
        add(strip(piece, half + 0.11, 0.016), flatPaint(DARK));
        add(strip(piece, half, 0.020), flatPaint(colour));
      }
      if (!arrow) return;
      const turned = -Math.atan2(tip.y - from.y, tip.x - from.x);
      for (const [size, height, paint, back] of [[1.02, 0.017, DARK, 0.62], [0.72, 0.022, colour, 0.66]]) {
        add(new CircleGeometry(size, 3).rotateX(-Math.PI / 2).rotateY(turned).translate(tip.x - back * Math.cos(turned), height, tip.y + back * Math.sin(turned)), flatPaint(paint));
      }
    },
    /** Where a stone of this size lay, or would come to rest. */
    place(spot, colour, radius) {
      add(flat(new RingGeometry(radius - 0.34, radius, 48), spot, 0.024), flatPaint(DARK));
      add(flat(new RingGeometry(radius - 0.26, radius - 0.08, 48), spot, 0.026), flatPaint(colour));
    },
  };
}
