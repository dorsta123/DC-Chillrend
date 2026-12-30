/**
 * The simulation: a pure module that knows nothing about the interface, the
 * DOM or Svelte (ADR-0009). This file is its only public surface.
 */
export { createSimulation } from "./create-simulation.js";
export { createInputLog } from "./input-log.js";
export { elapsedSeconds, tick, TICK_DURATION_SECONDS } from "./tick.js";
export { tileAt, tileIndex } from "./grid.js";
export { RACK_POWER_KW } from "./heat.js";
export { AMBIENT_TEMPERATURE_C, temperatureAt } from "./temperature.js";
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
