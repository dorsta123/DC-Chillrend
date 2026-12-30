import type { InputLog, SimulationConfig, SimulationState, Tile } from "./types.js";
import { tileIndex } from "./grid.js";
import { accountPower } from "./power.js";
import { AMBIENT_TEMPERATURE_C } from "./temperature.js";

/** A fresh object per tile, so mutating one tile can never affect another. */
const emptyTile = (): Tile => ({ type: "empty" });

const assertSizeIsReal = (width: number, height: number): void => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError(`a hall must be at least 1x1, got ${width}x${height}`);
  }
};

/** A NaN or negative draw would poison the whole temperature field. */
const assertPowerIsReal = (powerKw: number | undefined): void => {
  if (powerKw !== undefined && !(Number.isFinite(powerKw) && powerKw >= 0)) {
    throw new RangeError(`a rack cannot draw ${powerKw} kW`);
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

  for (const { x, y, tile } of config.placements ?? []) {
    const index = tileIndex(config, x, y);
    if (tiles[index]?.type !== "empty") {
      throw new RangeError(`(${x}, ${y}) already holds ${tiles[index]?.type}`);
    }
    if (tile.type === "rack") assertPowerIsReal(tile.powerKw);
    tiles[index] = tile;
  }

  const temperatures = Array.from<number>({ length: width * height }).fill(
    AMBIENT_TEMPERATURE_C,
  );

  const outputShares = Array.from<number>({ length: width * height }).fill(1);

  const hall: SimulationState = {
    width,
    height,
    tiles,
    temperatures,
    outputShares,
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
