// Two sweepers keep pace just ahead of the stone, one on each side, and stop where it touches another.
import { BRUSHES_AHEAD } from './glaze-grid-half-foot.js';

/** How far ahead of the stone each brush works, and on which side its sweeper walks. */
const PAIR = [{ place: 'lead', inFront: BRUSHES_AHEAD[0], side: -1 }, { place: 'second', inFront: BRUSHES_AHEAD[1], side: 1 }];
/** Each brush scrubs a little to its own side, so that together they cover the lane. */
const TO_ITS_SIDE = 0.34;
const TURNED = (118 * Math.PI) / 180;
const STROKES_PER_SECOND = 3.4;
const FEET_PER_STEP = 5.2;

/** brushes gets where the working brushes are and which way they push, every frame: the frost flies from there. */
export function sendInTheSweepers({ scene, brushes, dressACurler }) {
  const pairs = ['red', 'gold'].map((team) => ({
    team,
    sweepers: PAIR.map((spot) => ({ ...spot, curler: dressACurler(team, spot.place, -spot.side) })),
  }));
  for (const { sweepers } of pairs) scene.add(...sweepers.map(({ curler }) => curler.figure));
  let clock = 0;
  let press = 1;

  return {
    update({ match }, seconds) {
      const { thrown, stage } = match;
      const live = thrown?.touched ?? thrown;
      const sweeping = match.sweeping && live === thrown;
      clock += seconds;
      press += ((sweeping ? 1 : 0.35) - press) * (1 - Math.exp(-9 * seconds));
      brushes.length = 0;
      for (const { team, sweepers } of pairs) {
        for (const { curler, inFront, side } of sweepers) {
          curler.figure.visible = stage === 'slide' && live?.team === team;
          if (!curler.figure.visible) continue;
          const facing = -side * TURNED;
          const [c, s] = [Math.cos(facing), Math.sin(facing)];
          const { ahead, side: across, stroke } = curler.reach;
          const x = live.x + inFront;
          const y = live.y + (inFront * live.vy) / (live.vx || 1) + side * TO_ITS_SIDE;
          curler.figure.position.set(x - (ahead * c - across * s), 0, y - (ahead * s + across * c));
          curler.figure.rotation.y = -facing;
          const beat = clock * STROKES_PER_SECOND * Math.PI * 2 + side;
          const scrub = sweeping ? Math.sin(beat) : 0.35 * side;
          curler.sweep({ scrub, press, stride: Math.sin((live.x / FEET_PER_STEP) * Math.PI * 2 + side) });
          if (sweeping) brushes.push({ x: x + stroke * scrub * c, y: y + stroke * scrub * s, push: Math.cos(beat) * Math.sign(s), pace: live.vx });
        }
      }
    },
  };
}
