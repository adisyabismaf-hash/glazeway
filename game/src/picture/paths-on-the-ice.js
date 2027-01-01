// What the pictures draw flat on the ice: the bright brush trail, the faint lanes of the ends before, and the way a stone went or will go.
import { BufferAttribute, BufferGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial } from 'three';
import { LANE_HALF_WIDTH } from '../sweep/glaze-grid-half-foot.js';

const DARK = '#06182c';
/** A lane of an end that is over shows this much. */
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

/** Bright polish with the pale arc that every stroke of the two brushes leaves in it. */
const brushedPaint = () => new ShaderMaterial({
  side: 2,
  vertexShader: 'attribute vec2 along; varying vec2 spot; void main() { spot = along; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    varying vec2 spot;
    void main() {
      float stroke = fract(spot.x * 0.8 + 0.55 * spot.y * spot.y);
      float arc = smoothstep(0.50, 0.62, stroke) * (1.0 - smoothstep(0.84, 0.96, stroke));
      float edge = smoothstep(0.86, 0.90, abs(spot.y));
      gl_FragColor = vec4(mix(mix(vec3(0.0, 0.34, 1.0), vec3(0.16, 0.86, 1.5), arc), vec3(0.0, 0.20, 0.62), edge), 1.0);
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

export function createTheMarks() {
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
    oldLane: ({ path, team }) => add(strip(walkAlong(path), LANE_HALF_WIDTH, 0.008), flatPaint(team === 'red' ? '#0048ff' : '#101c38', FAINT), 1),
    brushTrail: (path) => add(strip(walkAlong(path), LANE_HALF_WIDTH, 0.012), brushedPaint()),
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
