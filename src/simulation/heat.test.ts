import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  createInputLog,
  createSimulation,
  temperatureAt,
  tick,
} from "./index.js";
import type { Placement, SimulationState } from "./index.js";

/** A 5x5 hall advanced by `ticks`, holding only what the test places. */
const run = (placements: readonly Placement[], ticks = 1): SimulationState => {
  const log = createInputLog(1);
  let state = createSimulation({ width: 5, height: 5, placements }, log);
  for (let i = 0; i < ticks; i += 1) state = tick(state, log);
  return state;
};

/**
 * Total heat in the hall above ambient.
 *
 * This is the measure these tests assert on, because diffusion only moves heat
 * between tiles and never creates or destroys it. A per-tile figure would pin
 * this suite to whatever the diffusion coefficient happens to be; the total
 * does not care how the heat is spread, only how much of it a rack produced.
 */
const excess = (state: SimulationState): number =>
  state.temperatures.reduce((sum, c) => sum + (c - AMBIENT_TEMPERATURE_C), 0);

/**
 * Where the hall is hottest. Which tile a rack heats is the behaviour under
 * test; after diffusion its neighbours are warm too, but the tile the rack
 * exhausts into stays the peak.
 */
const hottest = (state: SimulationState) => {
  const peak = state.temperatures.indexOf(Math.max(...state.temperatures));
  return { x: peak % state.width, y: Math.floor(peak / state.width) };
};

/** Heat one 8 kW rack puts into the hall in one tick, before anything sheds it. */
const ONE_RACK_TICK_C = 0.15;
/** Relaxation sheds 1 percent of the excess on the tick that produced it. */
const AFTER_RELAXATION = 0.99;

describe("a single rack on an otherwise empty floor", () => {
  // Orientation north: the inlet is north of the rack, the exhaust south.
  const rack: Placement = {
    x: 2,
    y: 2,
    tile: { type: "rack", orientation: "north" },
  };

  test("makes its exhaust tile the hottest tile on the floor", () => {
    const state = run([rack]);
    expect(hottest(state)).toEqual({ x: 2, y: 3 });
    expect(temperatureAt(state, 2, 3)).toBeGreaterThan(AMBIENT_TEMPERATURE_C);
  });

  test("puts one tick of its heat into the hall", () => {
    expect(excess(run([rack]))).toBeCloseTo(ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
  });

  test("leaves its inlet cooler than its exhaust", () => {
    // Not "at ambient": heat diffuses back round to the inlet, and that
    // recirculation is the behaviour the game is about. What must hold is the
    // gradient - a rack never inhales air hotter than it exhales.
    const state = run([rack], 50);
    expect(temperatureAt(state, 2, 1)).toBeLessThan(temperatureAt(state, 2, 3));
    expect(temperatureAt(state, 2, 1)).toBeGreaterThan(AMBIENT_TEMPERATURE_C);
  });
});

describe("power draw", () => {
  const rackDrawing = (powerKw: number): Placement => ({
    x: 2,
    y: 2,
    tile: { type: "rack", orientation: "north", powerKw },
  });

  test("scales the heat added per tick linearly", () => {
    const perKw = (ONE_RACK_TICK_C / 8) * AFTER_RELAXATION;
    expect(excess(run([rackDrawing(4)]))).toBeCloseTo(4 * perKw, 10);
    expect(excess(run([rackDrawing(8)]))).toBeCloseTo(8 * perKw, 10);
    expect(excess(run([rackDrawing(16)]))).toBeCloseTo(16 * perKw, 10);
  });

  test("of zero adds no heat at all", () => {
    expect(excess(run([rackDrawing(0)], 20))).toBeCloseTo(0, 10);
  });

  test("survives a JSON round-trip with the rack it belongs to", () => {
    const state = run([rackDrawing(16)]);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  test.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "of %s kW is refused",
    (powerKw) => {
      expect(() => run([rackDrawing(powerKw)])).toThrow(RangeError);
    },
  );
});

describe("rotating a rack", () => {
  // The rack stands at (2, 2); the exhaust is opposite the inlet.
  test.each([
    { orientation: "north", x: 2, y: 3 },
    { orientation: "east", x: 1, y: 2 },
    { orientation: "south", x: 2, y: 1 },
    { orientation: "west", x: 3, y: 2 },
  ] as const)(
    "with its inlet $orientation makes ($x, $y) the hottest tile",
    ({ orientation, x, y }) => {
      const state = run([{ x: 2, y: 2, tile: { type: "rack", orientation } }]);

      expect(hottest(state)).toEqual({ x, y });
    },
  );
});

test("heat builds while a rack runs, and relaxation keeps it finite", () => {
  const hall = (ticks: number) =>
    excess(run([{ x: 2, y: 2, tile: { type: "rack", orientation: "north" } }], ticks));

  // Rising, because nothing cools the hall yet.
  expect(hall(100)).toBeGreaterThan(hall(10));
  // But below 100 ticks of undiminished heat: relaxation is doing work.
  expect(hall(100)).toBeLessThan(100 * ONE_RACK_TICK_C);
});

test("two racks exhausting into one tile both heat it", () => {
  // Back to back across a hot aisle at (2, 2).
  const state = run([
    { x: 2, y: 1, tile: { type: "rack", orientation: "north" } },
    { x: 2, y: 3, tile: { type: "rack", orientation: "south" } },
  ]);

  expect(hottest(state)).toEqual({ x: 2, y: 2 });
  expect(excess(state)).toBeCloseTo(2 * ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
});

describe("a rack whose exhaust is blocked", () => {
  // Blocked heat has nowhere to go, so it builds up on the rack's own tile.
  test.each([
    { edge: "south", orientation: "north", x: 2, y: 4 },
    { edge: "west", orientation: "east", x: 0, y: 2 },
    { edge: "north", orientation: "south", x: 2, y: 0 },
    { edge: "east", orientation: "west", x: 4, y: 2 },
  ] as const)(
    "by the $edge floor edge keeps the heat on its own tile",
    ({ orientation, x, y }) => {
      const state = run([{ x, y, tile: { type: "rack", orientation } }]);

      expect(hottest(state)).toEqual({ x, y });
      // Kept, not discarded: backing a rack against a wall is never free cooling.
      expect(excess(state)).toBeCloseTo(ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
    },
  );

  test("by an obstruction keeps the heat on its own tile", () => {
    const state = run([
      { x: 2, y: 2, tile: { type: "rack", orientation: "north" } },
      { x: 2, y: 3, tile: { type: "obstruction" } },
    ]);

    expect(hottest(state)).toEqual({ x: 2, y: 2 });
    expect(excess(state)).toBeCloseTo(ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
  });

  test.each([
    { type: "crah" },
    { type: "rack", orientation: "north", powerKw: 0 },
  ] as const)("is not what a $type in the way does", (tile) => {
    const state = run([
      { x: 2, y: 2, tile: { type: "rack", orientation: "north" } },
      { x: 2, y: 3, tile },
    ]);

    expect(hottest(state)).toEqual({ x: 2, y: 3 });
  });
});
