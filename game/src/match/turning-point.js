// Finds the end that decided the match and the lane it was decided on, and says what to try next time.
import { tellTheEnd } from './count-the-end.js';

/** The end in which the winner went ahead for good: { end, team, points, stole, hammer, lane }. */
export function turningPoint({ endResults }) {
  let [lead, turn] = [0, null];
  endResults.forEach((result, i) => {
    const before = Math.sign(lead);
    lead += { red: result.points, gold: -result.points }[result.team] ?? 0;
    if (Math.sign(lead) !== before) turn = { ...result, end: i + 1 };
  });
  return turn;
}

/** Two lines about it: what the end gave, and the lane that the winner's stone came down. */
export function tellTheTurn({ end, team, lane, ...result }) {
  const whose = lane && (lane.team === 'red' ? 'YOUR' : 'GOLD\'S');
  const rider = team === 'red' ? 'YOU' : 'GOLD';
  const road = lane ? `${rider} RODE ${whose} END ${lane.end} LANE` : `${rider} NEEDED NO LANE FOR IT`;
  return [`END ${end}: ${tellTheEnd({ team, ...result })}`, road.replace('GOLD RODE GOLD\'S', 'GOLD RODE ITS OWN')];
}

/** For a match that gold has won. */
export function nextTime({ stole, lane }) {
  if (lane?.team === 'red') return ['LET YOUR LAST STONES CURL:', 'A LANE YOU SWEEP LATE CARRIES GOLD TOO'];
  if (stole) return ['WITH THE HAMMER, KEEP THE 4-FOOT OPEN:', 'PEEL GOLD\'S GUARDS EARLY'];
  if (lane) return ['RIDE GOLD\'S BLACK ICE YOURSELF:', 'IT IS FASTER AND STRAIGHTER THAN YOURS'];
  return ['PUT UP A GUARD EARLY,', 'THEN DRAW BEHIND IT'];
}
