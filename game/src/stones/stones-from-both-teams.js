// Sets the eight red and eight gold stones on the ice, wherever the match says they lie.
import { Color, InstancedMesh, Matrix4 } from 'three';
import { STONES_EACH, TEAMS } from '../match/match-state.js';
import { makeTheStone } from './granite-stone-model.js';

const SIXTEEN = STONES_EACH * 2;

export function setOutTheStones({ scene, startSewing }) {
  const { granite, handle } = makeTheStone(startSewing);
  const bodies = new InstancedMesh(granite.shape, granite.material, SIXTEEN);
  const handles = new InstancedMesh(handle.shape, handle.material, SIXTEEN);
  for (const part of [bodies, handles]) {
    part.castShadow = true;
    part.receiveShadow = true;
    part.frustumCulled = false;
    scene.add(part);
  }
  const colours = { red: new Color(TEAMS.red.stone), gold: new Color(TEAMS.gold.stone) };
  const place = new Matrix4();

  return {
    update({ match }) {
      const stones = match.stones.slice(0, SIXTEEN);
      stones.forEach((stone, i) => {
        place.makeRotationY(-(stone.angle ?? 0)).setPosition(stone.x, 0, stone.y);
        bodies.setMatrixAt(i, place);
        handles.setMatrixAt(i, place);
        handles.setColorAt(i, colours[stone.team]);
      });
      bodies.count = stones.length;
      handles.count = stones.length;
      bodies.instanceMatrix.needsUpdate = true;
      handles.instanceMatrix.needsUpdate = true;
      if (handles.instanceColor) handles.instanceColor.needsUpdate = true;
    },
  };
}
