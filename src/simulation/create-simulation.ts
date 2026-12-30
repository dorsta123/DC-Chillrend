import type { InputLog, SimulationConfig, SimulationState, Tile } from "./types.js";
import { placeOnHall } from "./placement.js";
import { accountPower } from "./power.js";
import { AMBIENT_TEMPERATURE_C } from "./temperature.js";

/** A fresh object per tile, so mutating one tile can never affect another. */
const emptyTile = (): Tile => ({ type: "empty" });

const assertSizeIsReal = (width: number, height: number): void => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError(`a hall must be at least 1x1, got ${width}x${height}`);
  }
};

/**
 * A hall laid out per `config`, at tick zero, ready to be advanced by `log`.
 *
 * Rejects a layout the hall cannot hold rather than quietly repairing it: a
 * level with equipment off the grid or stacked on one tile is an authoring bug,
 * and every later behaviour reads these tiles as given.
 */
export const createSimulation = (
  config: SimulationConfig,
  log: InputLog,
): SimulationState => {
  const { width, height } = config;
  assertSizeIsReal(width, height);

  const tiles: Tile[] = Array.from({ length: width * height }, emptyTile);

  for (const placement of config.placements ?? []) {
    placeOnHall(config, tiles, placement);
  }

  const temperatures = Array.from<number>({ length: width * height }).fill(
    AMBIENT_TEMPERATURE_C,
  );

  const computeShares = Array.from<number>({ length: width * height }).fill(1);

  const hall: SimulationState = {
    width,
    height,
    tiles,
    temperatures,
    computeShares,
    heatRemovedKw: Array.from<number>({ length: width * height }).fill(0),
    itPowerKw: 0,
    facilityPowerKw: 0,
    pue: null,
    elapsedTicks: 0,
    seed: log.seed,
  };
  // A hall reports its power from the start, not only once it has ticked.
  return { ...hall, ...accountPower(hall) };
};
