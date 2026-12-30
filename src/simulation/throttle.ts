import { tileIndex } from "./grid.js";
import { inletIndex } from "./orientation.js";
import type { SimulationState } from "./types.js";

/**
 * The top of the ASHRAE "recommended" and "allowable" bands, and the point
 * above which a reading is critical (`docs/DECISIONS.md` section 6).
 */
const RECOMMENDED_LIMIT_C = 27;
export const THROTTLE_THRESHOLD_C = 35;
export const CRITICAL_TEMPERATURE_C = 42;

/**
 * The share of its full compute and power draw that a rack keeps at a critical
 * inlet or worse. Game tuning: the reference gives no figure.
 */
export const MIN_COMPUTE_SHARE = 0.25;

/** The bands of section 6, in its order: green, yellow, orange, red. */
export type AshraeBand = "recommended" | "allowable" | "throttling" | "critical";

/** The band a temperature falls in. Each limit belongs to the cooler band. */
export const ashraeBand = (celsius: number): AshraeBand => {
  if (celsius <= RECOMMENDED_LIMIT_C) return "recommended";
  if (celsius <= THROTTLE_THRESHOLD_C) return "allowable";
  if (celsius <= CRITICAL_TEMPERATURE_C) return "throttling";
  return "critical";
};

/**
 * The share of full compute a rack delivers at a given inlet temperature: all of
 * it up to the threshold, then falling in a straight line to the minimum at the
 * critical temperature.
 *
 * Continuous on purpose. A rack that switched between two rates at one
 * temperature would cool its own inlet by switching, switch back, and repeat.
 * With no step in the response there is nothing to switch between: the hall
 * finds the one share at which heat and temperature agree and stays there.
 */
const computeShare = (inletCelsius: number): number => {
  const past =
    (inletCelsius - THROTTLE_THRESHOLD_C) /
    (CRITICAL_TEMPERATURE_C - THROTTLE_THRESHOLD_C);
  return 1 - Math.min(1, Math.max(0, past)) * (1 - MIN_COMPUTE_SHARE);
};

/**
 * Steps 5 and 6 of the tick: every rack reads its inlet and takes the output
 * share that temperature allows. A tile with no rack is left at full share.
 */
export const throttleRacks = (
  state: SimulationState,
): Pick<SimulationState, "computeShares"> => ({
  computeShares: state.tiles.map((tile, index) =>
    tile.type === "rack"
      ? computeShare(state.temperatures[inletIndex(state, index, tile.orientation)]!)
      : 1,
  ),
});

const rackIndexAt = (state: SimulationState, x: number, y: number) => {
  const index = tileIndex(state, x, y);
  const tile = state.tiles[index]!;
  if (tile.type !== "rack") {
    throw new TypeError(`(${x}, ${y}) holds ${tile.type}, not a rack`);
  }
  return { index, orientation: tile.orientation };
};

/** The temperature the rack at `(x, y)` is drawing in, in degrees Celsius. */
export const inletTemperatureAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => {
  const { index, orientation } = rackIndexAt(state, x, y);
  return state.temperatures[inletIndex(state, index, orientation)]!;
};

/**
 * The share of its full compute, and of its full power draw, that the rack at
 * `(x, y)` is delivering. 1 is unthrottled.
 */
export const computeShareAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => state.computeShares[rackIndexAt(state, x, y).index]!;

/** Whether the rack at `(x, y)` is giving up any compute to heat. */
export const isThrottledAt = (
  state: SimulationState,
  x: number,
  y: number,
): boolean => computeShareAt(state, x, y) < 1;
