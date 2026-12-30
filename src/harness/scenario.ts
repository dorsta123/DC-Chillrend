/**
 * What a scenario file says: a floor drawn as text, and how long to watch it.
 * Plain JSON-compatible data throughout, as ADR-0010 asks of a level's data
 * half; a scenario has no behavioural field at all.
 */
import type { Placement, SimulationConfig, Tile } from "../simulation/index.js";

/** A tile to report the temperature of, under a name of the author's choosing. */
export interface Watch {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/** One layout of a scenario, compared against the others. */
export interface Variant {
  readonly name: string;
  /**
   * One string per row, north first, one glyph per tile: `.` empty, `#`
   * obstruction, `C` CRAH, and `^ > v <` for a rack, the arrow pointing the way
   * it is oriented, which is at its inlet.
   */
  readonly floor: readonly string[];
  /** Rated draw of every rack on this floor. Omitted means the default rack. */
  readonly rackKw?: number;
}

export interface Scenario {
  readonly title: string;
  /** How long to run, at 10 ticks a simulated second. */
  readonly ticks: number;
  /** Ticks between rows of the trace. */
  readonly every: number;
  readonly watch: readonly Watch[];
  readonly variants: readonly Variant[];
}

const rackOrientation = {
  "^": "north",
  ">": "east",
  v: "south",
  "<": "west",
} as const;

/** The equipment a glyph stands for, or null for bare floor. */
const tileFor = (glyph: string, rackKw: number | undefined): Tile | null | undefined => {
  if (glyph === ".") return null;
  if (glyph === "#") return { type: "obstruction" };
  if (glyph === "C") return { type: "crah" };
  if (!Object.hasOwn(rackOrientation, glyph)) return undefined;
  return {
    type: "rack",
    orientation: rackOrientation[glyph as keyof typeof rackOrientation],
    ...(rackKw === undefined ? {} : { powerKw: rackKw }),
  };
};

/** The hall a floor map draws. */
export const hallFrom = (
  floor: readonly string[],
  rackKw?: number,
): Required<SimulationConfig> => {
  const width = floor[0]?.length ?? 0;
  if (width === 0 || floor.some((row) => row.length !== width)) {
    throw new RangeError(
      `a floor needs at least one tile and rows of one length, got ${JSON.stringify(floor)}`,
    );
  }

  const placements: Placement[] = [];
  floor.forEach((row, y) => {
    [...row].forEach((glyph, x) => {
      const tile = tileFor(glyph, rackKw);
      if (tile === undefined) {
        throw new RangeError(`unknown glyph "${glyph}" at (${x}, ${y})`);
      }
      if (tile !== null) placements.push({ x, y, tile });
    });
  });
  return { width, height: floor.length, placements };
};
