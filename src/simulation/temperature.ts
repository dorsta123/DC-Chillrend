import { tileIndex } from "./grid.js";
import type { SimulationState } from "./types.js";

/**
 * The baseline a tile relaxes toward when neither heated nor cooled
 * (`CONTEXT.md`: Ambient). Set to the cold aisle target, so an empty hall
 * starts in spec and every degree above it is something the player caused.
 */
export const AMBIENT_TEMPERATURE_C = 22;

/**
 * The share of a temperature difference that crosses one shared face per tick.
 * With four faces, an interior tile moves halfway to its neighbour average.
 */
const DIFFUSION_PER_FACE = 1 / 8;

/**
 * Step 3 of the tick: each tile moves toward the average of its four
 * neighbours, computed from the field as it stood before the step.
 *
 * It is written as an exchange across shared faces, so whatever one tile loses
 * its neighbour gains and the hall's total heat is unchanged. A face on the
 * floor edge, or against an obstruction, is insulating: nothing crosses it.
 * That is the same as the missing neighbour reading the tile's own temperature,
 * so heat neither leaks out nor piles back. Averaging over only the neighbours
 * present would instead pull harder on each and create or destroy heat.
 *
 * Stability. A tile with n <= 4 conducting faces becomes
 *   (1 - n * D) * own + D * sum(neighbours),   D = DIFFUSION_PER_FACE.
 * - D <= 1/4 keeps every weight non-negative, so no tile can pass the range of
 *   the old field. At D = 1/4 exactly a checkerboard still flips every tick.
 * - D <= 1/8 also keeps every mode from flipping: the modes are scaled by
 *   1 - D * lambda, where lambda lies in [0, 8] for a four-neighbour grid.
 * D = 1/8 meets both, with mode factors in [0, 1]. Relaxation then multiplies
 * them by 0.99, which cannot change a sign. This rules out ringing; it does not
 * stop one tile crossing ambient as its neighbours share uneven heat back to it.
 */
export const diffuse = (
  state: SimulationState,
): Pick<SimulationState, "temperatures"> => {
  const { tiles, temperatures } = state;
  const next = [...temperatures];

  const exchange = (a: number, b: number): void => {
    if (tiles[a]!.type === "obstruction" || tiles[b]!.type === "obstruction") {
      return;
    }
    const flow = DIFFUSION_PER_FACE * (temperatures[b]! - temperatures[a]!);
    next[a]! += flow;
    next[b]! -= flow;
  };

  // Each face once: every tile's east and south side, where there is one.
  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      const here = tileIndex(state, x, y);
      if (x + 1 < state.width) exchange(here, tileIndex(state, x + 1, y));
      if (y + 1 < state.height) exchange(here, tileIndex(state, x, y + 1));
    }
  }
  return { temperatures: next };
};

/**
 * The fraction of a tile's excess over (or deficit under) ambient that it sheds
 * each tick. Slow by design: at 10 Hz this is a time constant of 10 s.
 */
const RELAXATION_PER_TICK = 0.01;

/** Step 4 of the tick: every tile drifts a little way back toward ambient. */
export const relaxTowardAmbient = (
  state: SimulationState,
): Pick<SimulationState, "temperatures"> => ({
  temperatures: state.temperatures.map(
    (celsius) =>
      AMBIENT_TEMPERATURE_C +
      (celsius - AMBIENT_TEMPERATURE_C) * (1 - RELAXATION_PER_TICK),
  ),
});

/** The temperature of the tile at `(x, y)`, in degrees Celsius. */
export const temperatureAt = (
  state: SimulationState,
  x: number,
  y: number,
): number =>
  // Safe: tileIndex has checked the bounds, and a state always holds
  // width * height temperatures.
  state.temperatures[tileIndex(state, x, y)]!;
