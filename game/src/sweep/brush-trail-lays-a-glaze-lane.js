// The brush trail on the ice, and the glaze lane it turns into: clear polish behind red's brushes, black ice behind gold's.
// Both are drawn from the two tables of sweep/glaze-grid-half-foot.js, so what you see is what a stone rides on. How polished ice
// looks is in picture/clear-and-black-ice.js.
import { ClampToEdgeWrapping, DataTexture, FloatType, LinearFilter, RGBAFormat } from 'three';
import { ACROSS, ALONG } from './glaze-grid-half-foot.js';

/** Loose frost settles into the polish at this rate, per second. */
const SETTLES = 0.55;

function tableAsPicture() {
  const picture = new DataTexture(null, ALONG, ACROSS, RGBAFormat, FloatType, undefined, ClampToEdgeWrapping, ClampToEdgeWrapping, LinearFilter, LinearFilter);
  /** Half floats can be smoothed between cells on every graphics card. */
  picture.internalFormat = 'RGBA16F';
  return picture;
}

export const glazeUniforms = () => ({ glazeCells: { value: tableAsPicture() }, glazeEdges: { value: tableAsPicture() } });

/** Hands the lanes of the match that is being filmed to the ice, and lets the loose frost settle. */
export function layTheBrushTrail({ glazeUniforms: { glazeCells, glazeEdges } }) {
  return {
    update({ match: { glaze } }, seconds) {
      const settled = Math.exp(-SETTLES * seconds);
      for (let at = 2; at < glaze.cells.length; at += 4) glaze.cells[at] *= settled;
      for (const [picture, table] of [[glazeCells.value, glaze.cells], [glazeEdges.value, glaze.edges]]) {
        picture.image.data = table;
        picture.needsUpdate = true;
      }
    },
  };
}
