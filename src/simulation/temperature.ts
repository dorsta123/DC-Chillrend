import { tileIndex } from "./grid.js";
import type { SimulationState } from "./types.js";

/**
 * The baseline a tile relaxes toward when neither heated nor cooled
 * (`CONTEXT.md`: Ambient). Set to the cold aisle target, so an empty hall
 * starts in spec and every degree above it is something the player caused.
 */
export const AMBIENT_TEMPERATURE_C = 22;

/** The temperature of the tile at `(x, y)`, in degrees Celsius. */
export const temperatureAt = (
  state: SimulationState,
  x: number,
  y: number,
): number =>
  // Safe: tileIndex has checked the bounds, and a state always holds
  // width * height temperatures.
  state.temperatures[tileIndex(state, x, y)]!;
