import { tileIndex, type GridSize } from "./grid.js";
import type { Orientation, Placement, Tile } from "./types.js";

/** A NaN or negative draw would poison the whole temperature field. */
const assertPowerIsReal = (powerKw: number | undefined): void => {
  if (powerKw !== undefined && !(Number.isFinite(powerKw) && powerKw >= 0)) {
    throw new RangeError(`a rack cannot draw ${powerKw} kW`);
  }
};

const ORIENTATIONS: readonly unknown[] = ["north", "east", "south", "west"];

/**
 * The compiler cannot vouch for a level or a log read back from JSON, and a
 * rack with no real orientation has neither an inlet nor an exhaust.
 */
export const assertOrientationIsReal = (orientation: Orientation): void => {
  if (!ORIENTATIONS.includes(orientation)) {
    throw new RangeError(`a rack cannot be oriented ${String(orientation)}`);
  }
};

/**
 * Put one piece of equipment into `tiles`, returning the index it went to. The
 * one set of rules for what a hall can hold, shared by the starting layout and
 * the player's inputs: on the grid, one piece per tile, a real orientation and a real
 * power draw.
 * Writes into the array it is given, so pass a copy of any state's tiles.
 */
export const placeOnHall = (
  grid: GridSize,
  tiles: Tile[],
  { x, y, tile }: Placement,
): number => {
  const index = tileIndex(grid, x, y);
  if (tiles[index]?.type !== "empty") {
    throw new RangeError(`(${x}, ${y}) already holds ${tiles[index]?.type}`);
  }
  if (tile.type === "rack") {
    assertOrientationIsReal(tile.orientation);
    assertPowerIsReal(tile.powerKw);
  }
  tiles[index] = tile;
  return index;
};
