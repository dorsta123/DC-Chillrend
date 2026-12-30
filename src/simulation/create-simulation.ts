import type { InputLog, SimulationConfig, SimulationState, Tile } from "./types.js";
import { tileIndex } from "./grid.js";

/** A fresh object per tile, so mutating one tile can never affect another. */
const emptyTile = (): Tile => ({ type: "empty" });

/** A hall laid out per `config`, at tick zero, ready to be advanced by `log`. */
export const createSimulation = (
  config: SimulationConfig,
  log: InputLog,
): SimulationState => {
  const { width, height } = config;
  const tiles: Tile[] = Array.from({ length: width * height }, emptyTile);

  for (const { x, y, tile } of config.placements ?? []) {
    tiles[tileIndex(config, x, y)] = tile;
  }

  return { width, height, tiles, elapsedTicks: 0, seed: log.seed };
};
