// Two sweepers keep pace just ahead of the stone, one on each side of its path, and step off when it touches another stone.
import { dressACurler } from '../world/players-seen-from-above.js';

/** How far ahead of the stone each brush works, and which side of the path its sweeper walks on. */
const PAIR = [{ place: 'lead', inFront: 1.05, side: -1 }, { place: 'second', inFront: 2.2, side: 1 }];
const TURNED = (74 * Math.PI) / 180;
const STROKES_PER_SECOND = 3.4;
const FEET_PER_STEP = 5.2;

export function sendInTheSweepers({ scene }) {
  const pairs = ['red', 'gold'].map((team) => ({
    team,
    sweepers: PAIR.map((spot) => ({ ...spot, curler: dressACurler(team, spot.place, -spot.side) })),
  }));
  for (const { sweepers } of pairs) scene.add(...sweepers.map(({ curler }) => curler.figure));
  let clock = 0;
  let press = 1;

  return {
    update({ match }, seconds) {
      const live = match.stones.find((stone) => stone.live);
      clock += seconds;
      press += ((match.sweeping ? 1 : 0.35) - press) * (1 - Math.exp(-9 * seconds));
      for (const { team, sweepers } of pairs) {
        const onTheIce = live?.team === team && !live.touched;
        for (const { curler, inFront, side } of sweepers) {
          curler.figure.visible = onTheIce;
          if (!onTheIce) continue;
          const facing = -side * TURNED;
          const { ahead, side: across } = curler.reach;
          const [c, s] = [Math.cos(facing), Math.sin(facing)];
          curler.figure.position.set(live.x + inFront - (ahead * c - across * s), 0, live.y - (ahead * s + across * c));
          curler.figure.rotation.y = -facing;
          const beat = clock * STROKES_PER_SECOND * Math.PI * 2 + side;
          curler.sweep({ scrub: match.sweeping ? Math.sin(beat) : 0.35 * side, press, stride: Math.sin((live.x / FEET_PER_STEP) * Math.PI * 2 + side) });
        }
      }
    },
  };
}
