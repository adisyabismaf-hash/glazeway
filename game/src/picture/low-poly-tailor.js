// Cuts and sews low-poly shapes: tubes, balls, boards and cones, each corner with its own colour, joined into one geometry.
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';

const dyes = new Map();
function dye(colour) {
  if (!dyes.has(colour)) dyes.set(colour, new Color(colour));
  return dyes.get(colour);
}
const vector = (at) => new Vector3(at[0], at[1], at[2]);
const smoothly = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Reads a list of numbers or points as one smooth curve; t runs from 0 to 1. */
function along(list, t) {
  const last = list.length - 1;
  const spot = Math.min(last - 1e-9, Math.max(0, t * last));
  const i = Math.floor(spot);
  const near = [list[Math.max(0, i - 1)], list[i], list[Math.min(last, i + 1)], list[Math.min(last, i + 2)]];
  return Array.isArray(list[0])
    ? new Vector3(...[0, 1, 2].map((axis) => smoothly(near[0][axis], near[1][axis], near[2][axis], near[3][axis], spot - i)))
    : smoothly(near[0], near[1], near[2], near[3], spot - i);
}

export function startSewing() {
  const points = [];
  const colours = [];
  const prints = [];
  const corners = [];
  let place = new Matrix4();
  const moved = new Vector3();

  /** across and up are the spot on a printed cloth; without them a corner takes the cloth's white corner. */
  function point(at, colour, across = 0, up = 0) {
    moved.copy(at).applyMatrix4(place);
    points.push(moved.x, moved.y, moved.z);
    const { r, g, b } = colour.isColor ? colour : dye(colour);
    colours.push(r, g, b);
    prints.push(across, up);
    return points.length / 3 - 1;
  }
  const triangle = (a, b, c) => corners.push(a, b, c);

  /** Joins two rings of the same number of points with a band of triangles. */
  function band(lower, upper) {
    lower.forEach((_, j) => {
      const k = (j + 1) % lower.length;
      triangle(lower[j], upper[j], lower[k]);
      triangle(upper[j], upper[k], lower[k]);
    });
  }

  return {
    point,
    triangle,
    band,
    /** Everything sewn after this is placed by the matrix. */
    put(matrix) { place = matrix.clone(); },

    /**
     * A tube along a smooth path, oval in section: wide is its half width along side, deep its half width across that.
     * paint is a colour, or (t, turn) => colour, with t along the tube and turn from 0 to 1 round it.
     * pattern is a part of a printed cloth, [left, bottom, width, height], laid flat over the tube from either face.
     */
    tube({ path, wide, deep = wide, side = [0, 0, 1], sides = 10, rings = 8, paint = '#ffffff', pattern = [0, 0, 0, 0], roundEnds = true }) {
      const colourAt = typeof paint === 'function' ? paint : () => paint;
      const spotOnCloth = (t, across) => [pattern[0] + pattern[2] * (0.5 + 0.5 * across), pattern[1] + pattern[3] * t];
      const widthAt = (t) => (Array.isArray(wide) ? along(wide, t) : wide);
      const depthAt = (t) => (Array.isArray(deep) ? along(deep, t) : deep);
      const start = along(path, 0);
      const end = along(path, 1);
      const sections = [];
      const round = roundEnds ? [[0.38, 0.92], [0.72, 0.69]] : [];
      const lengthStart = along(path, 0.02).sub(start).normalize();
      const lengthEnd = end.clone().sub(along(path, 0.98)).normalize();
      for (const [out, narrow] of [...round].reverse()) sections.push({ t: 0, middle: start.clone().addScaledVector(lengthStart, -out * depthAt(0)), narrow });
      for (let i = 0; i <= rings; i++) sections.push({ t: i / rings, middle: along(path, i / rings), narrow: 1 });
      for (const [out, narrow] of round) sections.push({ t: 1, middle: end.clone().addScaledVector(lengthEnd, out * depthAt(1)), narrow });

      const reference = vector(side);
      const loops = sections.map(({ t, middle, narrow }) => {
        const forward = along(path, Math.min(1, t + 0.02)).sub(along(path, Math.max(0, t - 0.02))).normalize();
        const across = reference.clone().addScaledVector(forward, -reference.dot(forward)).normalize();
        const through = new Vector3().crossVectors(across, forward);
        return Array.from({ length: sides }, (_, j) => {
          const turn = j / sides;
          const angle = turn * Math.PI * 2;
          const at = middle.clone().addScaledVector(across, Math.cos(angle) * widthAt(t) * narrow).addScaledVector(through, Math.sin(angle) * depthAt(t) * narrow);
          return point(at, colourAt(t, turn), ...spotOnCloth(t, Math.cos(angle)));
        });
      });
      for (let i = 1; i < loops.length; i++) band(loops[i - 1], loops[i]);
      const closeStart = point(sections[0].middle.clone().addScaledVector(lengthStart, roundEnds ? -0.28 * depthAt(0) : 0), colourAt(0, 0), ...spotOnCloth(0, 0));
      const closeEnd = point(sections.at(-1).middle.clone().addScaledVector(lengthEnd, roundEnds ? 0.28 * depthAt(1) : 0), colourAt(1, 0), ...spotOnCloth(1, 0));
      loops[0].forEach((a, j) => triangle(closeStart, a, loops[0][(j + 1) % sides]));
      loops.at(-1).forEach((a, j) => triangle(closeEnd, loops.at(-1)[(j + 1) % sides], a));
    },

    /** A ball of the given half sizes. paint may be (height, turn) => colour with height from -1 to 1; from cuts its bottom off. */
    ball({ at, size, sides = 12, rings = 7, from = -1, paint, swell = null }) {
      const colourAt = typeof paint === 'function' ? paint : () => paint;
      const [x, y, z] = at;
      const [a, b, c] = Array.isArray(size) ? size : [size, size, size];
      const lowest = Math.asin(from);
      const loops = [];
      for (let i = 0; i < rings; i++) {
        const lift = lowest + (Math.PI / 2 - lowest) * (i / rings);
        const height = Math.sin(lift);
        const reach = Math.max(0.02, Math.cos(lift));
        loops.push(Array.from({ length: sides }, (_, j) => {
          const angle = (j / sides) * Math.PI * 2;
          const swollen = swell ? swell(height, j) : 1;
          return point(new Vector3(x + Math.cos(angle) * reach * a * swollen, y + height * b, z + Math.sin(angle) * reach * c * swollen), colourAt(height, j / sides));
        }));
      }
      for (let i = 1; i < loops.length; i++) band(loops[i - 1], loops[i]);
      const top = point(new Vector3(x, y + b, z), colourAt(1, 0));
      loops.at(-1).forEach((corner, j) => triangle(corner, top, loops.at(-1)[(j + 1) % sides]));
    },

    /** A board with hard edges: middle and full size. top recolours the upper face. */
    board({ at, size, paint, top = paint }) {
      const [x, y, z] = at;
      const [a, b, c] = size.map((length) => length / 2);
      const faces = [
        [[-a, b, -c], [-a, b, c], [a, b, c], [a, b, -c], top],
        [[-a, -b, c], [-a, -b, -c], [a, -b, -c], [a, -b, c], paint],
        [[-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c], paint],
        [[a, -b, -c], [-a, -b, -c], [-a, b, -c], [a, b, -c], paint],
        [[a, -b, c], [a, -b, -c], [a, b, -c], [a, b, c], paint],
        [[-a, -b, -c], [-a, -b, c], [-a, b, c], [-a, b, -c], paint],
      ];
      for (const [p, q, r, s, colour] of faces) {
        const [i, j, k, l] = [p, q, r, s].map((corner) => point(new Vector3(x + corner[0], y + corner[1], z + corner[2]), colour));
        triangle(i, j, k);
        triangle(i, k, l);
      }
    },

    finish() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(prints, 2));
      geometry.setIndex(corners);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}
