/**
 * The simulation: a pure module that knows nothing about the interface, the
 * DOM or Svelte (ADR-0009). This file is its only public surface.
 */
export { createSimulation } from "./create-simulation.js";
export { createInputLog } from "./input-log.js";
export { replay } from "./replay.js";
export { elapsedSeconds, tick, TICK_DURATION_SECONDS } from "./tick.js";
export { heatRemovedAt } from "./cooling.js";
export { crahPowerAt, crahPowerForHeat } from "./power.js";
export { tileAt, tileIndex } from "./grid.js";
export { powerDrawAt, RACK_POWER_KW } from "./heat.js";
export { AMBIENT_TEMPERATURE_C, temperatureAt } from "./temperature.js";
export {
  ashraeBand,
  CRITICAL_TEMPERATURE_C,
  inletTemperatureAt,
  isThrottledAt,
  MIN_COMPUTE_SHARE,
  computeShareAt,
  THROTTLE_THRESHOLD_C,
} from "./throttle.js";
export type { AshraeBand } from "./throttle.js";
export type { GridSize } from "./grid.js";
export type {
  Coordinate,
  Crah,
  EmptyTile,
  InputEvent,
  InputLog,
  Obstruction,
  Orientation,
  PlaceEvent,
  Placement,
  Rack,
  RemoveEvent,
  RotateEvent,
  SimulationConfig,
  SimulationState,
  Tile,
} from "./types.js";
