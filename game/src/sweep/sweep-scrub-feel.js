// What holding SPACE does to the way ahead: the swept line beside the one the stone takes if you let it curl, both ends named.
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from 'three';
import { isInSight } from '../hud/hud-budget.js';
import { writeBeside } from '../hud/outlined-text.js';
import { nameThePlace, STONE } from '../ice/sheet-measurements.js';
import { TEAMS } from '../match/match-state.js';
import { stoneToSweep } from '../stones/step-the-ice.js';

const HALF_WIDE = 0.13;
const RING_POINTS = 32;
const MOST_POINTS = 170;
/** Closer together than this, in feet, two ends are one place, and named once. */
const SAME_PLACE = 1.2;

/** A white line with a dark rim; while the brushes are on, light runs along it towards the house. */
const runningLight = () => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { clock: { value: 0 }, on: { value: 0 } },
  vertexShader: /* glsl */`
    attribute vec2 along;
    varying vec2 spot;
    void main() { spot = along; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform float clock;
    uniform float on;
    varying vec2 spot;
    void main() {
      float core = 1.0 - smoothstep(0.42, 0.62, abs(spot.y));
      float run = smoothstep(0.35, 0.9, fract(spot.x * 0.5 - 2.6 * clock)) * on;
      vec3 colour = mix(vec3(0.02, 0.06, 0.13), mix(vec3(0.82, 0.90, 0.95), vec3(1.7, 1.35, 0.62), run), core);
      gl_FragColor = vec4(colour, mix(0.62, 1.0, on) * mix(0.55, 1.0, core));
    }`,
});

/** The path as far as the ring, then once round it. */
function outToTheRing(path) {
  const end = path.at(-1);
  const line = path.filter(({ x, y }) => Math.hypot(x - end.x, y - end.y) > STONE.radius).slice(0, MOST_POINTS - RING_POINTS - 1);
  const last = line.at(-1) ?? { x: end.x - 1, y: end.y };
  const from = Math.atan2(last.y - end.y, last.x - end.x);
  const ring = Array.from({ length: RING_POINTS + 1 }, (_, i) => from + (i / RING_POINTS) * Math.PI * 2);
  return [...line, ...ring.map((turn) => ({ x: end.x + Math.cos(turn) * STONE.radius, y: end.y + Math.sin(turn) * STONE.radius }))];
}

export function showTheSweepScrub({ scene }) {
  const places = new BufferAttribute(new Float32Array(MOST_POINTS * 6), 3);
  const along = new BufferAttribute(new Float32Array(MOST_POINTS * 4), 2);
  const shape = new BufferGeometry().setAttribute('position', places).setAttribute('along', along);
  shape.setIndex(Array.from({ length: MOST_POINTS - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((corner) => i * 2 + corner)).flat());
  const line = new Mesh(shape, runningLight());
  line.frustumCulled = false;
  line.renderOrder = 1;
  scene.add(line);
  const { clock, on } = line.material.uniforms;

  return {
    update({ match }, seconds) {
      line.visible = Boolean(match.ahead && stoneToSweep(match));
      if (!line.visible) return;
      clock.value += seconds;
      on.value += ((match.sweeping ? 1 : 0) - on.value) * (1 - Math.exp(-12 * seconds));
      const points = outToTheRing(match.ahead.sweep);
      let run = 0;
      points.forEach((point, i) => {
        const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
        const long = Math.hypot(after.x - before.x, after.y - before.y) || 1;
        const [nx, ny] = [(-(after.y - before.y) / long) * HALF_WIDE, ((after.x - before.x) / long) * HALF_WIDE];
        if (i) run += Math.hypot(point.x - before.x, point.y - before.y);
        for (const side of [0, 1]) {
          const way = side * 2 - 1;
          places.setXYZ(i * 2 + side, point.x + way * nx, 0.024, point.y + way * ny);
          along.setXY(i * 2 + side, run, way);
        }
      });
      shape.setDrawRange(0, (points.length - 1) * 6);
      places.needsUpdate = true;
      along.needsUpdate = true;
    },
  };
}

/** The three lines in the words and colours they go by: swept from here on, left to curl, and as it was thrown. */
export const waysAhead = ({ ahead: { stone, sweep, curl, thrown } }) => [
  { name: 'sweep line', words: 'SWEEP', path: sweep, size: 28, colour: '#ffffff' },
  { name: 'curl line', words: 'LET IT CURL', path: curl, size: 28, colour: TEAMS[stone.team].words },
  { name: 'thrown line', words: 'AS THROWN', path: thrown, size: 22, colour: '#c4d6e6' },
].map(({ words, path, ...way }) => ({ ...way, end: path.at(-1), text: `${words}: ${nameThePlace(path.at(-1))}` }));

/** Writes at the end of a line what it is and where the stone would lie, unless it is out of sight or another line ends there too. */
function nameTheEnd(view, { name, text, end, size, colour }, others = []) {
  const spot = view.spotOf(end);
  if (!spot || !isInSight(spot) || others.some((other) => Math.hypot(other.end.x - end.x, other.end.y - end.y) < SAME_PLACE)) return;
  writeBeside(view, name, [{ text, size, face: 'display', colour }], [spot], { gaps: [24, 60, 100, 150, 210], tied: true });
}

/** While you aim there is one way, and once the stone is sliding two. */
export function nameTheWays(view, { match }) {
  if (!match.ahead) return;
  const [sweep, curl] = waysAhead(match);
  const isSwept = Boolean(stoneToSweep(match));
  if (isSwept) nameTheEnd(view, sweep);
  /** A stone that is aimed at another one is not going to run on through the house. */
  if (isSwept || !curl.text.endsWith('OUT OF PLAY')) nameTheEnd(view, curl, isSwept ? [sweep] : []);
}

export function nameTheWayAsThrown(view, { match }) {
  if (!match.ahead || !stoneToSweep(match)) return;
  const [sweep, curl, thrown] = waysAhead(match);
  nameTheEnd(view, thrown, [sweep, curl]);
}
