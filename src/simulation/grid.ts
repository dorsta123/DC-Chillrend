import type { SimulationState, Tile } from "./types.js";

/** The dimensions of a hall, which levels choose and the simulation obeys. */
export interface GridSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Where `(x, y)` lives in a row-major tile array. The single gate on grid
 * coordinates: an off-grid tile is a bug, never a silently wrapped neighbour.
 */
export const tileIndex = (grid: GridSize, x: number, y: number): number => {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    x >= grid.width ||
    y < 0 ||
    y >= grid.height
  ) {
    throw new RangeError(
      `(${x}, ${y}) is outside a ${grid.width}x${grid.height} hall`,
    );
  }
  return y * grid.width + x;
};

/** The tile at `(x, y)`. */
export const tileAt = (state: SimulationState, x: number, y: number): Tile =>
  // Safe: tileIndex has checked the bounds, and a state always holds
  // width * height tiles.
  state.tiles[tileIndex(state, x, y)]!;
