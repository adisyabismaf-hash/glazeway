// A few choices as pills, on any screen: the arrow keys light one, and ENTER, SPACE or a click takes it.
import { drawPill, isInside } from '../hud/translucent-pill.js';

const STEPS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** take(index, game, goTo) hears which one was taken. */
export function createChoices(labels, take) {
  let [lit, boxes] = [0, []];
  return {
    start() { lit = 0; },
    press(game, code, goTo) {
      lit = (lit + (STEPS[code] ?? 0) + labels.length) % labels.length;
      if (code === 'Enter' || code === 'Space') take(lit, game, goTo);
    },
    click(game, point, goTo) {
      const hit = boxes.findIndex((box) => isInside(box, point));
      if (hit >= 0) take(hit, game, goTo);
    },
    draw(view, size, placeOf) {
      boxes = labels.map((text, i) => drawPill(view, text, [{ text, size, face: 'display' }], { ...placeOf(i), lit: i === lit }));
    },
  };
}
