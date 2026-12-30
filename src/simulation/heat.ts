import { tileIndex } from "./grid.js";
import { exhaustIndex } from "./orientation.js";
import type { SimulationState } from "./types.js";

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

/**
 * What the tile at `index` is drawing, in kilowatts: its rack's rated draw,
 * cut to the share that throttling allows it. Zero where there is no rack.
 */
const powerDrawOf = (state: SimulationState, index: number): number => {
  const tile = state.tiles[index]!;
  if (tile.type !== "rack") return 0;
  return (tile.powerKw ?? RACK_POWER_KW) * state.computeShares[index]!;
};

/** The power the tile at `(x, y)` is drawing now, in kilowatts. */
export const powerDrawAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => powerDrawOf(state, tileIndex(state, x, y));

/** The temperature field after every rack has exhausted into it for one tick. */
export const addRackHeat = (
  state: SimulationState,
): Pick<SimulationState, "temperatures"> => {
  const temperatures = [...state.temperatures];
  state.tiles.forEach((tile, index) => {
    if (tile.type !== "rack") return;
    const target = exhaustIndex(state, index, tile.orientation);
    temperatures[target] =
      temperatures[target]! +
      powerDrawOf(state, index) * HEAT_C_PER_TICK_PER_KW;
  });
  return { temperatures };
};
