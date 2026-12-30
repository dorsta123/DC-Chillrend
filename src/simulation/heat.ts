import { tileIndex } from "./grid.js";
import type { Orientation, SimulationState } from "./types.js";

/**
 * Draw of a rack that does not say otherwise: a typical enterprise rack
 * (`docs/reference/dc-constants.md`, 7.8 kW average).
 */
export const RACK_POWER_KW = 8;

/**
 * Degrees added to the exhaust tile per tick, per kilowatt drawn. A rack at
 * `RACK_POWER_KW` adds 15 C, the middle of the 10-20 C a server raises its
 * air, over ten simulated seconds. The delta is from the reference; the ten
 * seconds is game tuning.
 */
export const HEAT_C_PER_TICK_PER_KW = 0.15 / RACK_POWER_KW;

/** One step from a rack to its exhaust tile: away from the side its inlet is on. */
const EXHAUST_STEP: Record<Orientation, { dx: number; dy: number }> = {
  north: { dx: 0, dy: 1 },
  east: { dx: -1, dy: 0 },
  south: { dx: 0, dy: -1 },
  west: { dx: 1, dy: 0 },
};

/**
 * The tile that takes the heat of the rack at `index`: its exhaust tile, or the
 * rack's own tile when the exhaust is blocked by an obstruction or the floor
 * edge. Blocked heat is kept rather than discarded, so that a rack backed
 * against a wall is a mistake and never free cooling.
 */
const heatedIndex = (
  state: SimulationState,
  index: number,
  orientation: Orientation,
): number => {
  const { dx, dy } = EXHAUST_STEP[orientation];
  const x = (index % state.width) + dx;
  const y = Math.floor(index / state.width) + dy;

  // Checked here because tileIndex throws off the grid, by design.
  if (x < 0 || x >= state.width || y < 0 || y >= state.height) return index;

  const exhaust = tileIndex(state, x, y);
  return state.tiles[exhaust]?.type === "obstruction" ? index : exhaust;
};

/**
 * What the tile at `index` is drawing, in kilowatts: its rack's rated draw,
 * cut to the share that throttling allows it. Zero where there is no rack.
 */
const powerDrawOf = (state: SimulationState, index: number): number => {
  const tile = state.tiles[index]!;
  if (tile.type !== "rack") return 0;
  return (tile.powerKw ?? RACK_POWER_KW) * state.outputShares[index]!;
};

/** The power the tile at `(x, y)` is drawing now, in kilowatts. */
export const powerDrawAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => powerDrawOf(state, tileIndex(state, x, y));

/** The temperature field after every rack has exhausted into it for one tick. */
export const addRackHeat = (state: SimulationState): readonly number[] => {
  const temperatures = [...state.temperatures];
  state.tiles.forEach((tile, index) => {
    if (tile.type !== "rack") return;
    const target = heatedIndex(state, index, tile.orientation);
    temperatures[target] =
      temperatures[target]! +
      powerDrawOf(state, index) * HEAT_C_PER_TICK_PER_KW;
  });
  return temperatures;
};
