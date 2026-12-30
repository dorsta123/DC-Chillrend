import type { SimulationState, Tile } from "./types.js";

/** Where `(x, y)` lives in a row-major tile array of this hall's width. */
export const tileIndex = (
  state: Pick<SimulationState, "width">,
  x: number,
  y: number,
): number => y * state.width + x;

/** The tile at `(x, y)`. Throws rather than returning a tile off the grid. */
export const tileAt = (state: SimulationState, x: number, y: number): Tile => {
  const tile = state.tiles[tileIndex(state, x, y)];
  if (tile === undefined || x < 0 || x >= state.width || y < 0 || y >= state.height) {
    throw new RangeError(
      `(${x}, ${y}) is outside a ${state.width}x${state.height} hall`,
    );
  }
  return tile;
};
