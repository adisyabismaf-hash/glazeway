// The gold skip walks to the spot that the next gold stone is aimed at, and holds the broom there: on the tee line for a stone
// that is about to come, and behind the back line, out of your way, as long as yours is on the ice.
import { LINES } from '../ice/sheet-measurements.js';

const WALKS = 5;
/** Off the ice again once the stone is this near, in feet along the sheet. */
const STEPS_BACK_AT = -48;
const WAITS = { x: 11, y: -4 };
/** Ways to stand round the broom, turned from straight behind it, and how far off the middle of the skip is then. */
const WAYS = [0, 0.8, -0.8, 1.5, -1.5];
const ASIDE = WAYS.slice(3);
const BODY = 2.6;

/** Where the broom is and where the middle of the skip: on the side with the most room, so that no stone is hidden. null: off the ice. */
export function whereTheSkipStands({ stage, call, thrown, aim, plan, stones }) {
  const live = stones.find((stone) => stone.live);
  const isToCome = (stage === 'call' && call) || (live?.team === 'gold' && thrown === live && live.x < STEPS_BACK_AT);
  if (!isToCome && !(live && plan)) return null;
  const pad = isToCome ? { x: LINES.tee, y: aim.broom } : { x: LINES.back + 0.9, y: plan.aim.broom };
  const bodyAt = (turned) => ({ x: pad.x + BODY * Math.cos(turned), y: pad.y + BODY * Math.sin(turned) });
  const room = (turned) => {
    const { x, y } = bodyAt(turned);
    return Math.min(2.4, ...stones.map((stone) => Math.hypot(stone.x - x, stone.y - y))) - (Math.abs(y) > 6 ? 2 : 0);
  };
  const turned = (isToCome ? WAYS : ASIDE).reduce((best, way) => (room(way) > room(best) + 0.05 ? way : best));
  return { pad, turned, body: bodyAt(turned) };
}

export function placeTheRivalBroom({ scene, dressACurler }) {
  const { figure, reach, sweep } = dressACurler('gold', 'skip', -1);
  scene.add(figure);
  sweep({ scrub: 0, press: 1, stride: 0 });
  let filmed = null;

  return {
    update({ match }, seconds) {
      const place = whereTheSkipStands(match);
      const [c, s] = [Math.cos(place?.turned ?? 0), Math.sin(place?.turned ?? 0)];
      const to = place ? { x: place.pad.x + reach.ahead * c - reach.side * s, y: place.pad.y + reach.ahead * s + reach.side * c } : WAITS;
      const share = filmed === match ? 1 - Math.exp(-WALKS * seconds) : 1;
      filmed = match;
      figure.position.x += (to.x - figure.position.x) * share;
      figure.position.z += (to.y - figure.position.z) * share;
      figure.rotation.y = Math.PI - (place?.turned ?? 0);
      figure.visible = figure.position.x < WAITS.x - 0.5;
    },
  };
}
