// Gold looks for a lane of yours that leads where it wants to go, and most of all for its hammer.
import { glazeAt } from '../sweep/glaze-grid-half-foot.js';

/** A lane under fewer feet of the path than this is only crossed. */
const SHORTEST_RIDE = 9;
/** What a whole ride is worth beside a point, and twice that with the last stone. */
const WORTH = 0.45;
const WHOLE_RIDE = 40;

/** The lane of the other team that carries most of this path: { lane, feet }. The points of a path lie a foot apart. */
export function laneRidden({ glaze }, path, team) {
  const feet = new Map();
  for (const spot of path) {
    const { lane } = glazeAt(glaze, spot);
    if (lane && lane.team !== team) feet.set(lane, (feet.get(lane) ?? 0) + 1);
  }
  const [longest] = [...feet].sort((a, b) => b[1] - a[1]);
  return longest?.[1] >= SHORTEST_RIDE ? { lane: longest[0], feet: longest[1] } : null;
}

export const worthOfARoad = (road, isLast) => (road ? WORTH * Math.min(1, road.feet / WHOLE_RIDE) * (isLast ? 2 : 1) : 0);

/** Whoever swept a lane, it carries every stone. What counts in the end is who has the last one. */
export const tellTheRoad = (rider, owner, isLast) => `${owner === 'red' ? 'YOUR LANE' : 'GOLD\'S LANE'} = ${rider === 'red' ? 'YOUR' : 'GOLD\'S'} ${isLast ? 'HAMMER ROAD' : 'ROAD'}`;
