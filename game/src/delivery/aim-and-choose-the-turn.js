// Moves your skip's broom, the spot the stone is thrown at, picks the turn, and marks the line on the ice.
import { CircleGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { STONE } from '../ice/sheet-measurements.js';
import { TEAMS } from '../match/match-state.js';
import { predictBothWays } from '../stones/predicted-path.js';
import { isSliding, stoneToSweep } from '../stones/step-the-ice.js';
import { stoneInHand } from './release-from-the-hack.js';

const FEET_PER_SECOND = 3.2;
const WIDEST = 6.8;
const MOST_DOTS = 130;

export function aimWithTheBroom({ aim }, input, seconds) {
  const way = input.isHeld('ArrowRight') - input.isHeld('ArrowLeft');
  aim.broom = Math.max(-WIDEST, Math.min(WIDEST, aim.broom + way * FEET_PER_SECOND * seconds));
}

export function chooseTheTurn({ aim }, code) {
  if (code === 'KeyT') aim.turn *= -1;
}

const flat = (shape) => shape.rotateX(-Math.PI / 2);

/** Its dark edge shows it on the red ring too. */
function ringOf(inner, outer, paint) {
  const ring = (more, colour) => new Mesh(flat(new RingGeometry(inner - more, outer + more, 40)), colour);
  return ring(0, paint).add(ring(0.06, new MeshBasicMaterial({ color: '#04101f' })).translateY(-0.01));
}

/** A row of dots along a path, and at its end a ring as wide as the stone that would stop there. */
function dottedLine(scene, { dot, ring, paint }) {
  const dots = new InstancedMesh(flat(new CircleGeometry(dot, 12)), paint, MOST_DOTS);
  const stop = ringOf(STONE.radius - ring, STONE.radius, paint);
  const place = new Matrix4();
  dots.frustumCulled = false;
  stop.renderOrder = 2;
  scene.add(dots, stop);
  return (path) => {
    for (const mark of [dots, stop]) mark.visible = Boolean(path);
    if (!path) return;
    dots.count = Math.min(MOST_DOTS, path.length - 1);
    for (let i = 0; i < dots.count; i++) dots.setMatrixAt(i, place.makeTranslation(path[i].x, 0.02, path[i].y));
    dots.instanceMatrix.needsUpdate = true;
    stop.position.set(path.at(-1).x, 0.03, path.at(-1).y);
  };
}

/**
 * The line of the stone if nobody sweeps it from here on, and a small ring at the broom while you aim. Once a stone has
 * been swept, the line it was thrown on stays on the ice in dark dots.
 */
export function markTheLine({ scene }) {
  const paint = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  const drawTheCurl = dottedLine(scene, { dot: 0.1, ring: 0.14, paint });
  const drawAsThrown = dottedLine(scene, { dot: 0.2, ring: 0.18, paint: new MeshBasicMaterial({ color: '#0d2038', transparent: true, opacity: 0.85, depthWrite: false }) });
  const broom = ringOf(0.12, 0.24, paint);
  scene.add(broom);

  return {
    update({ match }) {
      const isAiming = match.stage === 'aim' || (match.stage === 'call' && match.call);
      const stone = match.stones.find(({ live }) => live) ?? (isAiming && !isSliding(match) ? stoneInHand(match) : null);
      match.ahead = stone?.team ? predictBothWays(match, stone) : null;
      drawTheCurl(match.ahead?.curl);
      drawAsThrown(stone?.lane && stoneToSweep(match) ? match.ahead.thrown : null);
      broom.visible = Boolean(match.ahead) && !isSliding(match);
      broom.position.set(0, 0.03, match.aim.broom);
      if (!match.ahead) return;
      paint.color.set(TEAMS[stone.team].stone);
      paint.opacity = match.sweeping ? 0.7 : 0.95;
    },
  };
}
