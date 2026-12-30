// The gold skip learns on which side you like to sweep, plays to it, and says so.
import { TEAMS } from '../match/match-state.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { goldsCall } from '../hud/call-pill.js';

/** It looks back over this many of your lanes, and needs this many of them on one side. */
const LOOKS_BACK = 4;
const ENOUGH = 3;

export const sideOf = ({ path }) => { const { y } = path.at(-1); return y < -1.2 ? 'LEFT' : y > 1.2 ? 'RIGHT' : 'MIDDLE'; };

/** { side, times, of } once most of your last lanes lie on one side, and null as long as you keep it guessing. */
export function readTheSweeper({ glaze: { lanes } }) {
  const last = lanes.filter(({ team }) => team === 'red').slice(-LOOKS_BACK);
  for (const side of ['LEFT', 'MIDDLE', 'RIGHT']) {
    const times = last.filter((lane) => sideOf(lane) === side).length;
    if (times >= ENOUGH) return { side, times, of: last.length };
  }
  return null;
}

/** Up while a call stands that gold makes because of it. */
export function drawRivalReadsYou(view, { match }) {
  const habit = goldsCall(match)?.reads;
  if (!habit) return;
  const x = view.width - 24;
  writeOutlined(view, 'GOLD READS YOU', x, 84, { size: 34, face: 'display', colour: TEAMS.gold.words, align: 'right', name: 'gold reads you' });
  writeOutlined(view, `YOU SWEEP THE ${habit.side}: ${habit.times} OF YOUR LAST ${habit.of}`, x, 113, { size: 20, align: 'right', name: 'what gold has read' });
}
