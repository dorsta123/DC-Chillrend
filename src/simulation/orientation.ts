/**
 * What the four orientations mean on the grid. Written down once, so that the
 * inlet and the exhaust cannot come to disagree about it.
 */
import { openNeighbour, type Hall, type Step } from "./grid.js";
import type { Orientation } from "./types.js";

/**
 * One step from a tile toward each orientation, which from a rack is the step
 * to its inlet. North is the row above, at the smaller `y`.
 */
export const STEP_TOWARD: Readonly<Record<Orientation, Step>> = {
  north: { dx: 0, dy: -1 },
  east: { dx: 1, dy: 0 },
  south: { dx: 0, dy: 1 },
  west: { dx: -1, dy: 0 },
};

/**
 * The tile that serves one side of the rack at `index`, `step` away from it: the
 * neighbour there, or the rack's own tile when that side is blocked.
 */
const sideIndex = (hall: Hall, index: number, step: Step): number =>
  openNeighbour(hall, index, step) ?? index;

/**
 * The tile the rack at `index` draws from. A blocked rack breathes the air
 * around itself, as a blocked exhaust heats it. Reading ambient there instead
 * (an obstruction never leaves it) would make orienting a rack at an
 * obstruction an unlimited cold supply.
 */
export const inletIndex = (
  hall: Hall,
  index: number,
  orientation: Orientation,
): number => sideIndex(hall, index, STEP_TOWARD[orientation]);

/**
 * The tile that takes the heat of the rack at `index`, directly opposite its
 * inlet. Blocked heat is kept rather than discarded, so that a blocked exhaust
 * is a mistake and never free cooling.
 */
export const exhaustIndex = (
  hall: Hall,
  index: number,
  orientation: Orientation,
): number => {
  const { dx, dy } = STEP_TOWARD[orientation];
  return sideIndex(hall, index, { dx: -dx, dy: -dy });
};
