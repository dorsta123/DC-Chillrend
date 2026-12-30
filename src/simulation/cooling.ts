import { tileIndex } from "./grid.js";
import { HEAT_C_PER_TICK_PER_KW } from "./heat.js";
import { AMBIENT_TEMPERATURE_C } from "./temperature.js";
import type { SimulationState } from "./types.js";

/**
 * The heat one CRAH can remove, in kilowatts: the small end of the 50-700 kW
 * that real units are rated at (`docs/reference/dc-constants.md`). About six
 * typical racks' worth, when there is heat everywhere it can reach.
 */
export const CRAH_CAPACITY_KW = 50;

/**
 * The coldest the cooling can make a tile (`docs/DECISIONS.md` section 6: cold
 * aisle target). The same figure as ambient, but its own idea: this is what a
 * CRAH aims for, and ambient is where an idle tile drifts.
 */
const COLD_AISLE_TARGET_C = AMBIENT_TEMPERATURE_C;

/** The farthest a CRAH blows cold air, in steps from tile to tile. Game tuning. */
const REACH = 3;

/** Linear falloff with distance: 3, 2, 1 at one, two and three steps. */
const weightAt = (distance: number): number => REACH + 1 - distance;

/**
 * The weights of every tile within reach on an open floor: there are 4d tiles
 * at d steps. Dividing by this fixed total, rather than by the weights actually
 * present, means a CRAH against an edge or a column loses the air it blows at
 * them instead of blowing harder elsewhere.
 */
const OPEN_FLOOR_WEIGHT = Array.from(
  { length: REACH },
  (_, i) => 4 * (i + 1) * weightAt(i + 1),
).reduce((sum, weight) => sum + weight, 0);

const NEIGHBOUR_STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * The tiles a CRAH at `origin` reaches, each with its distance in steps. Air
 * goes round obstructions and never through them, so distance is the length of
 * the shortest open path. Equipment does not block it.
 */
const reachedFrom = (
  state: SimulationState,
  origin: number,
): ReadonlyMap<number, number> => {
  const distances = new Map([[origin, 0]]);
  // A Map is iterated in insertion order, including entries added on the way,
  // which makes this a breadth-first search with the map as its own queue.
  for (const [index, distance] of distances) {
    if (distance === REACH) continue;
    for (const [dx, dy] of NEIGHBOUR_STEPS) {
      const x = (index % state.width) + dx;
      const y = Math.floor(index / state.width) + dy;
      // Checked here because tileIndex throws off the grid, by design.
      if (x < 0 || x >= state.width || y < 0 || y >= state.height) continue;
      const next = tileIndex(state, x, y);
      if (distances.has(next) || state.tiles[next]?.type === "obstruction") {
        continue;
      }
      distances.set(next, distance + 1);
    }
  }
  distances.delete(origin);
  return distances;
};

/** What step 2 did: the field it left, and the work each CRAH did to it. */
interface Cooling {
  readonly temperatures: readonly number[];
  /**
   * For each tile, the heat its CRAH took out this tick, as kilowatts of rack
   * heat. Zero where there is no CRAH.
   */
  readonly heatRemovedKw: readonly number[];
}

/**
 * Every CRAH blowing cold into the hall for one tick (step 2, ADR-0004).
 *
 * The cold from all CRAHs is totalled before any is applied, so their order
 * never matters. A tile then takes only as much as brings it down to the cold
 * aisle target; the rest is wasted, and a tile already below is left alone.
 * Diffusion and relaxation cannot undercut that floor afterwards: both only
 * move a tile toward temperatures that are already at or above it.
 *
 * Heat removed is what the tiles actually lost, not what was blown at them.
 * Where CRAHs share a tile, each is credited in proportion to the cold it
 * offered there, so their credits add up to the loss exactly.
 */
export const addCrahCooling = (state: SimulationState): Cooling => {
  const offered = state.temperatures.map(() => 0);
  const plumes: { origin: number; cold: [number, number][] }[] = [];
  state.tiles.forEach((tile, origin) => {
    if (tile.type !== "crah") return;
    const cold: [number, number][] = [];
    for (const [index, distance] of reachedFrom(state, origin)) {
      const celsius =
        (CRAH_CAPACITY_KW * HEAT_C_PER_TICK_PER_KW * weightAt(distance)) /
        OPEN_FLOOR_WEIGHT;
      offered[index]! += celsius;
      cold.push([index, celsius]);
    }
    plumes.push({ origin, cold });
  });

  const temperatures = state.temperatures.map((celsius, index) =>
    Math.max(
      celsius - offered[index]!,
      Math.min(celsius, COLD_AISLE_TARGET_C),
    ),
  );

  const heatRemovedKw = state.temperatures.map(() => 0);
  for (const { origin, cold } of plumes) {
    for (const [index, celsius] of cold) {
      const lost = state.temperatures[index]! - temperatures[index]!;
      heatRemovedKw[origin]! +=
        (lost * (celsius / offered[index]!)) / HEAT_C_PER_TICK_PER_KW;
    }
  }

  return { temperatures, heatRemovedKw };
};

/** The heat the CRAH at `(x, y)` removed last tick, in kilowatts. */
export const heatRemovedAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => state.heatRemovedKw[tileIndex(state, x, y)]!;
