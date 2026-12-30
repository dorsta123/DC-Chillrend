import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  createInputLog,
  createSimulation,
  temperatureAt,
  tick,
} from "./index.js";
import type { Placement, SimulationState } from "./index.js";

const log = createInputLog(1);

const after = (ticks: number, state: SimulationState): SimulationState => {
  let next = state;
  for (let i = 0; i < ticks; i += 1) next = tick(next, log);
  return next;
};

const hall = (
  width: number,
  height: number,
  placements: readonly Placement[],
): SimulationState => createSimulation({ width, height, placements }, log);

const crah = (x: number, y: number): Placement => ({
  x,
  y,
  tile: { type: "crah" },
});

/** Inlet north, so the exhaust is the tile to the south. */
const rack = (x: number, y: number): Placement => ({
  x,
  y,
  tile: { type: "rack", orientation: "north" },
});

describe("a CRAH and a running rack", () => {
  /** The exhaust temperature of the rack at (1, 1) after ten simulated seconds. */
  const exhaust = (...crahs: readonly Placement[]): number =>
    temperatureAt(after(100, hall(9, 4, [rack(1, 1), ...crahs])), 1, 2);

  test("beside it holds its exhaust below the uncooled baseline", () => {
    expect(exhaust(crah(2, 1))).toBeLessThan(exhaust() - 0.25);
  });

  test("has a measurably smaller effect from four tiles away", () => {
    const uncooled = exhaust();
    // One step east of the exhaust at (1, 2), then four.
    const near = uncooled - exhaust(crah(2, 2));
    const far = uncooled - exhaust(crah(5, 2));

    expect(far).toBeGreaterThan(0);
    expect(far).toBeLessThan(near / 2);
  });
});

/** A hall with every tile at `celsius`, so only cooling makes them differ. */
const heatedTo = (
  celsius: number,
  state: SimulationState,
): SimulationState => ({
  ...state,
  temperatures: state.temperatures.map(() => celsius),
});

/** Total heat above ambient, which diffusion moves about but never changes. */
const excess = (state: SimulationState): number =>
  state.temperatures.reduce((sum, c) => sum + (c - AMBIENT_TEMPERATURE_C), 0);

/** The heat a CRAH takes out of a uniformly hot hall in one tick. */
const removed = (
  width: number,
  height: number,
  placements: readonly Placement[],
): number => {
  const state = heatedTo(32, hall(width, height, placements));
  // Relaxation sheds 1 percent of whatever cooling left behind.
  return excess(state) - excess(tick(state, log)) / 0.99;
};

describe("how much a CRAH cools", () => {
  // 50 kW at the 0.15 C per tick that 8 kW of rack adds.
  const FULL_CAPACITY_C = 0.9375;

  test("is 50 kW of rack heat when its whole reach is open floor", () => {
    expect(removed(7, 7, [crah(3, 3)])).toBeCloseTo(FULL_CAPACITY_C, 10);
  });

  test("falls off with each step out to the third, and stops there", () => {
    const next = tick(heatedTo(32, hall(11, 11, [crah(5, 5)])), log);
    const east = (steps: number) => temperatureAt(next, 5 + steps, 5);

    expect(east(1)).toBeLessThan(east(2));
    expect(east(2)).toBeLessThan(east(3));
    expect(east(3)).toBeLessThan(east(4));
  });

  test("adds up when two CRAHs share a hall", () => {
    expect(removed(15, 7, [crah(3, 3), crah(11, 3)])).toBeCloseTo(
      2 * FULL_CAPACITY_C,
      10,
    );
  });

  test("is less against the floor edge, where air is blown at nothing", () => {
    const cornered = removed(7, 7, [crah(0, 0)]);

    expect(cornered).toBeGreaterThan(0);
    expect(cornered).toBeLessThan(FULL_CAPACITY_C / 2);
  });
});

describe("the cold aisle target", () => {
  const COLD_AISLE_TARGET_C = 22;
  const crowd = [crah(0, 0), crah(1, 0), crah(0, 1), crah(2, 2), crah(3, 2)];

  test("leaves a hall with nothing to cool exactly there", () => {
    const state = after(100, hall(5, 5, crowd));

    expect(state.temperatures).toEqual(hall(5, 5, crowd).temperatures);
  });

  test("is where cooling stops on a tile only just above it", () => {
    const next = tick(heatedTo(22.01, hall(5, 5, crowd)), log);

    for (const celsius of next.temperatures) {
      expect(celsius).toBeGreaterThanOrEqual(COLD_AISLE_TARGET_C - 1e-9);
    }
    expect(temperatureAt(next, 1, 1)).toBeCloseTo(COLD_AISLE_TARGET_C, 9);
  });

  test("is never undercut while heat and cold diffuse together", () => {
    let state = hall(5, 5, [...crowd, rack(3, 3)]);
    for (let i = 0; i < 500; i += 1) {
      state = tick(state, log);
      expect(Math.min(...state.temperatures)).toBeGreaterThanOrEqual(
        COLD_AISLE_TARGET_C - 1e-9,
      );
    }
  });

  test("is not something a CRAH warms a colder tile up to", () => {
    const cold = heatedTo(12, hall(5, 5, [crah(2, 2)]));

    // Relaxation alone: one percent of the way back to ambient.
    expect(temperatureAt(tick(cold, log), 2, 1)).toBeCloseTo(12.1, 10);
  });
});

describe("obstructions and cold air", () => {
  const column = (x: number, y: number): Placement => ({
    x,
    y,
    tile: { type: "obstruction" },
  });

  test("never let it through a line of columns", () => {
    const columns = [column(2, 0), column(2, 1), column(2, 2)];
    const state = heatedTo(32, hall(5, 3, [...columns, crah(1, 1)]));

    const next = tick(state, log);

    // Relaxation alone on the far side.
    for (const x of [3, 4]) {
      expect(temperatureAt(next, x, 1)).toBeCloseTo(31.9, 10);
    }
    expect(temperatureAt(next, 0, 1)).toBeLessThan(31.9);
  });

  test("make it go the long way round, so less arrives", () => {
    // From (1, 1) to (3, 1) is two steps on open floor, four round a column:
    // past the reach, leaving only what diffuses in from colder neighbours.
    const at = (...extra: readonly Placement[]) =>
      temperatureAt(
        tick(heatedTo(32, hall(5, 3, [crah(1, 1), ...extra])), log),
        3,
        1,
      );

    expect(at()).toBeLessThan(31.9);
    expect(at(column(2, 1))).toBeGreaterThan(at() + 0.01);
  });
});
