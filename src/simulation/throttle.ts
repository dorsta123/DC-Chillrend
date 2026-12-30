import { tileIndex } from "./grid.js";
import type { Orientation, SimulationState } from "./types.js";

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
export const MIN_OUTPUT_SHARE = 0.25;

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
 * The share of full output a rack delivers at a given inlet temperature: all of
 * it up to the threshold, then falling in a straight line to the minimum at the
 * critical temperature.
 *
 * Continuous on purpose. A rack that switched between two rates at one
 * temperature would cool its own inlet by switching, switch back, and repeat.
 * With no step in the response there is nothing to switch between: the hall
 * finds the one share at which heat and temperature agree and stays there.
 */
const outputShare = (inletCelsius: number): number => {
  const past =
    (inletCelsius - THROTTLE_THRESHOLD_C) /
    (CRITICAL_TEMPERATURE_C - THROTTLE_THRESHOLD_C);
  return 1 - Math.min(1, Math.max(0, past)) * (1 - MIN_OUTPUT_SHARE);
};

/** One step from a rack to its inlet tile: toward the way it is oriented. */
const INLET_STEP: Record<Orientation, { dx: number; dy: number }> = {
  north: { dx: 0, dy: -1 },
  east: { dx: 1, dy: 0 },
  south: { dx: 0, dy: 1 },
  west: { dx: -1, dy: 0 },
};

/**
 * The tile the rack at `index` draws from: its inlet tile, or the rack's own
 * tile when the inlet is blocked by an obstruction or the floor edge. A blocked
 * rack breathes the air around itself, as a blocked exhaust heats it. Reading
 * ambient there instead (an obstruction never leaves it) would make facing a
 * wall an unlimited cold supply.
 */
const inletIndex = (
  state: SimulationState,
  index: number,
  orientation: Orientation,
): number => {
  const { dx, dy } = INLET_STEP[orientation];
  const x = (index % state.width) + dx;
  const y = Math.floor(index / state.width) + dy;

  // Checked here because tileIndex throws off the grid, by design.
  if (x < 0 || x >= state.width || y < 0 || y >= state.height) return index;

  const inlet = tileIndex(state, x, y);
  return state.tiles[inlet]?.type === "obstruction" ? index : inlet;
};

/**
 * Steps 5 and 6 of the tick: every rack reads its inlet and takes the output
 * share that temperature allows. A tile with no rack is left at full share.
 */
export const throttleRacks = (state: SimulationState): readonly number[] =>
  state.tiles.map((tile, index) =>
    tile.type === "rack"
      ? outputShare(state.temperatures[inletIndex(state, index, tile.orientation)]!)
      : 1,
  );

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
export const outputShareAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => state.outputShares[rackIndexAt(state, x, y).index]!;

/** Whether the rack at `(x, y)` is giving up any compute to heat. */
export const isThrottledAt = (
  state: SimulationState,
  x: number,
  y: number,
): boolean => outputShareAt(state, x, y) < 1;
