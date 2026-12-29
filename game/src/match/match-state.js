// Everything a match remembers between frames.
export const ENDS_IN_A_MATCH = 8;
export const STONES_EACH = 8;

export function startNewMatch(rinkIndex) {
  return {
    rinkIndex,
    ends: ENDS_IN_A_MATCH,
    end: 1,
    hammer: 'gold',
    /** One { team, points } for each end played; a blank end has team null. */
    endResults: [],
    stonesLeft: { red: STONES_EACH, gold: STONES_EACH },
    /** Stones lying on the ice or sliding: { team, x, y, vx, vy, turn }. */
    stones: [],
    sweeping: false,
  };
}
