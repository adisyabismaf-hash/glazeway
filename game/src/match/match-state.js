// Everything a match remembers between frames, and the colours the two teams wear.
import { createGlazeGrid } from '../sweep/glaze-grid-half-foot.js';
import { MID_NOTCH } from '../delivery/weight-names.js';

export const ENDS_IN_A_MATCH = 8;
export const STONES_EACH = 8;

/** stone is the handle, jacket, trim and piping the clothes, words the lettering on the HUD. */
export const TEAMS = {
  red: { name: 'RED', stone: '#d8101c', jacket: '#b0101b', trim: '#1a2238', piping: '#f1d9b8', words: '#ff8f80' },
  gold: { name: 'GOLD', stone: '#f9a908', jacket: '#dc8d06', trim: '#23314f', piping: '#fff0c4', words: '#ffd25e' },
};

export function startNewMatch(rinkIndex) {
  return {
    rinkIndex,
    ends: ENDS_IN_A_MATCH,
    end: 1,
    hammer: 'gold',
    /** One { team, points } for each end played; a blank end has team null. */
    endResults: [],
    stonesLeft: { red: STONES_EACH, gold: STONES_EACH },
    /** Stones lying on the ice or sliding: { team, x, y, vx, vy, turn, angle, live }, x and y in feet as in ice/sheet-measurements.js. */
    stones: [],
    sweeping: false,
    /** Where the match is, as in match/match-of-eight-ends.js, and for how many seconds. */
    stage: 'rest',
    clock: 2,
    /** broom is feet across the tee line. Yours is kept while gold aims. */
    aim: { broom: 0, turn: 1, notch: MID_NOTCH },
    redAim: { broom: 0, turn: 1, notch: MID_NOTCH },
    /** What was called for the stone being thrown, what gold means to do after yours, and the three calls your own skip offers. */
    call: null,
    plan: null,
    offers: [],
    /** Where stones have touched since the last frame. */
    tocks: [],
    glaze: createGlazeGrid(),
    /** How the ice lay before the last throw, and what that throw did wrong. */
    before: [],
    notice: 'FRESH PEBBLE: NO LANES YET',
  };
}
