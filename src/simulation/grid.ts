import type { SimulationState, Tile } from "./types.js";

/** The dimensions of a hall, which levels choose and the simulation obeys. */
export interface GridSize {
  /** Tiles across the hall. Never hardcoded: levels choose the grid size. */
  readonly width: number;
  /** Tiles down the hall. */
  readonly height: number;
}

/** A grid and what stands on it: all that finding a neighbour needs. */
export interface Hall extends GridSize {
  readonly tiles: readonly Tile[];
}

/** A move from a tile to one of the four beside it. */
export interface Step {
  readonly dx: number;
  readonly dy: number;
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

/**
 * The tile one `step` from `index` that air can get to, or null when the step
 * leaves the floor or meets an obstruction.
 */
export const openNeighbour = (
  hall: Hall,
  index: number,
  { dx, dy }: Step,
): number | null => {
  const x = (index % hall.width) + dx;
  const y = Math.floor(index / hall.width) + dy;

  // Checked here because tileIndex throws off the grid, by design.
  if (x < 0 || x >= hall.width || y < 0 || y >= hall.height) return null;

  const neighbour = tileIndex(hall, x, y);
  return hall.tiles[neighbour]?.type === "obstruction" ? null : neighbour;
};

/** The tile at `(x, y)`. */
export const tileAt = (state: SimulationState, x: number, y: number): Tile =>
  // Safe: tileIndex has checked the bounds, and a state always holds
  // width * height tiles.
  state.tiles[tileIndex(state, x, y)]!;
