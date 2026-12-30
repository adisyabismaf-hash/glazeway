// Prints the cloth people wear: team jackets with a number and a place in the team on the back, and winter coats for the crowd.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { setLettering } from '../hud/outlined-text.js';
import { TEAMS } from '../match/match-state.js';

/** A pattern is the part of the cloth it takes: [left, bottom, width, height] from 0 to 1. Left of them all a strip stays white, for whatever is dyed. */
export const JACKET = {
  back: { lead: [0.055, 0, 0.37, 1], second: [0.44, 0, 0.37, 1] },
  upperSleeve: [0.83, 0, 0.165, 0.32],
  foreSleeve: [0.83, 0.34, 0.165, 0.32],
  leg: [0.83, 0.68, 0.165, 0.32],
};
/** Coats are printed in greys; each wearer dyes one in a colour of their own. */
export const COATS = {
  plain: { body: [0.06, 0, 0.28, 0.62], sleeve: [0.06, 0.66, 0.28, 0.34] },
  checked: { body: [0.38, 0, 0.28, 0.62], sleeve: [0.38, 0.66, 0.28, 0.34] },
  quilted: { body: [0.70, 0, 0.28, 0.62], sleeve: [0.70, 0.66, 0.28, 0.34] },
};
export const TROUSERS = '#1d2739';

const PIXELS = 1024;
/** Every pattern runs on for a few pixels past its edge, so that no white shows at a seam. */
const SPILL = 7;
const NUMBERS = { lead: '7', second: '4', skip: '1' };
const THREAD = 'rgba(14, 12, 20, 0.5)';
const CHECK = 'rgba(14, 14, 28, 0.3)';

/** Lets a pattern be painted in the measures of the body it is sewn to: across from -1 to 1, up from 0 to 1. */
function layOut(ctx, [left, bottom, wide, high]) {
  const x = (across) => (left + (wide * (across + 1)) / 2) * PIXELS;
  const y = (up) => (1 - bottom - high * up) * PIXELS;
  const spill = (edge) => (Math.abs(edge) === 1 ? edge * SPILL : 0);

  return {
    base(colour) {
      ctx.fillStyle = colour;
      ctx.fillRect(x(-1) - SPILL, y(1) - SPILL, x(1) - x(-1) + 2 * SPILL, y(0) - y(1) + 2 * SPILL);
    },
    band(from, to, colour, [near, far] = [-1, 1]) {
      const start = x(near) + spill(near);
      ctx.fillStyle = colour;
      ctx.fillRect(start, y(to), x(far) + spill(far) - start, y(from) - y(to));
    },
    /** The dark dips between quilted rolls. */
    seams(rolls, dark) {
      const reach = (0.34 * high * PIXELS) / rolls;
      for (let i = 1; i < rolls; i++) {
        const middle = y(i / rolls);
        const shade = ctx.createLinearGradient(0, middle - reach, 0, middle + reach);
        shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
        shade.addColorStop(0.5, `rgba(0, 0, 0, ${dark})`);
        shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(x(-1) - SPILL, middle - reach, x(1) - x(-1) + 2 * SPILL, reach * 2);
      }
    },
    /** Capitals of the given height, with their middle at up. */
    write(words, up, tall, colour, outline = null) {
      setLettering(ctx, (tall * high * PIXELS) / 0.7, 'display');
      ctx.textAlign = 'center';
      ctx.lineWidth = tall * high * PIXELS * 0.17;
      ctx.strokeStyle = outline ?? colour;
      if (outline) ctx.strokeText(words, x(0), y(up - tall / 2));
      ctx.fillStyle = colour;
      ctx.fillText(words, x(0), y(up - tall / 2));
    },
  };
}

function print(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = PIXELS;
  canvas.height = PIXELS;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PIXELS, PIXELS);
  paint(ctx);
  const cloth = new CanvasTexture(canvas);
  cloth.colorSpace = SRGBColorSpace;
  cloth.anisotropy = 8;
  return cloth;
}

export function printTheJacket(team, isSkip) {
  const { jacket, trim, piping, stone } = TEAMS[team];
  return print((ctx) => {
    for (const [pattern, place] of [[JACKET.back.lead, isSkip ? 'skip' : 'lead'], [JACKET.back.second, 'second']]) {
      const back = layOut(ctx, pattern);
      back.base(jacket);
      back.seams(6, 0.34);
      back.band(0, 0.055, trim);
      back.band(0.055, 0.07, piping);
      back.band(0.625, 0.667, piping);
      back.band(0.667, 0.875, trim);
      back.band(0.875, 0.89, piping);
      back.write(place.toUpperCase(), 0.77, 0.09, piping);
      back.write(NUMBERS[place], 0.36, 0.34, piping, trim);
    }
    const upper = layOut(ctx, JACKET.upperSleeve);
    upper.base(jacket);
    upper.seams(3, 0.34);
    upper.band(0.37, 0.65, trim);
    upper.band(0.42, 0.60, piping);
    const fore = layOut(ctx, JACKET.foreSleeve);
    fore.base(jacket);
    fore.seams(3, 0.34);
    fore.band(0.75, 0.80, piping);
    fore.band(0.80, 1, trim);
    const leg = layOut(ctx, JACKET.leg);
    leg.base(TROUSERS);
    for (const stripe of [[-1, -0.92], [0.92, 1]]) leg.band(0, 1, piping, stripe);
    for (const stripe of [[-1, -0.955], [0.955, 1]]) leg.band(0, 1, stone, stripe);
  });
}

function paintChecks(coat, rows, columns) {
  for (let row = 0; row < rows; row++) {
    coat.band((row + 0.2) / rows, (row + 0.62) / rows, CHECK);
    coat.band((row + 0.86) / rows, (row + 0.91) / rows, THREAD);
  }
  for (let column = 0; column < columns; column++) {
    const at = (share) => -1 + (2 * (column + share)) / columns;
    coat.band(0, 1, CHECK, [at(0.29), at(0.71)]);
    coat.band(0, 1, THREAD, [at(0.02), at(0.07)]);
  }
}

export const printTheCoats = () => print((ctx) => {
  for (const [kind, { body, sleeve }] of Object.entries(COATS)) {
    const [coat, arm] = [layOut(ctx, body), layOut(ctx, sleeve)];
    if (kind === 'checked') { paintChecks(coat, 7, 4); paintChecks(arm, 6, 3); }
    if (kind === 'quilted') { coat.seams(9, 0.38); arm.seams(7, 0.38); }
    coat.band(0, 1, THREAD, [-0.014, 0.014]);
    for (const flap of [[-0.66, -0.26], [0.26, 0.66]]) {
      coat.band(0.27, 0.33, 'rgba(14, 12, 20, 0.22)', flap);
      coat.band(0.262, 0.272, THREAD, flap);
    }
  }
});
