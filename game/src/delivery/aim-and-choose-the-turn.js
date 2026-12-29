// Moves your skip's broom, the spot the stone is thrown at, picks the turn, and marks the line on the ice.
import { CircleGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { STONE } from '../ice/sheet-measurements.js';
import { TEAMS } from '../match/match-state.js';
import { predictPath } from '../stones/predicted-path.js';
import { isSliding } from '../stones/step-the-ice.js';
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

/** Dots along the path, a ring where the stone would stop, and a small ring at the broom while you aim. */
export function markTheLine({ scene }) {
  const paint = new MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
  const flat = (shape) => shape.rotateX(-Math.PI / 2);
  const dots = new InstancedMesh(flat(new CircleGeometry(0.1, 12)), paint, MOST_DOTS);
  const stop = new Mesh(flat(new RingGeometry(STONE.radius - 0.07, STONE.radius, 40)), paint);
  const broom = new Mesh(flat(new RingGeometry(0.12, 0.24, 24)), paint);
  dots.frustumCulled = false;
  scene.add(dots, stop, broom);
  const place = new Matrix4();

  return {
    update({ match }) {
      const stone = match.stones.find(({ live }) => live) ?? (isSliding(match) ? null : stoneInHand(match));
      for (const mark of [dots, stop, broom]) mark.visible = Boolean(stone?.team);
      if (!stone?.team) return;
      paint.color.set(TEAMS[stone.team].stone);
      const path = predictPath(match, stone);
      const end = path.at(-1);
      dots.count = Math.min(MOST_DOTS, path.length - 1);
      for (let i = 0; i < dots.count; i++) dots.setMatrixAt(i, place.makeTranslation(path[i].x, 0.02, path[i].y));
      dots.instanceMatrix.needsUpdate = true;
      stop.position.set(end.x, 0.02, end.y);
      broom.position.set(0, 0.03, match.aim.broom);
      broom.visible = !isSliding(match);
    },
  };
}
