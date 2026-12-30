import { describe, expect, test } from "vitest";
import {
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

/** Every tile the run has lifted above ambient. */
const heated = (state: SimulationState) =>
  state.temperatures.flatMap((c, i) =>
    c > 22 ? [{ x: i % state.width, y: Math.floor(i / state.width) }] : [],
  );

describe("a single rack on an otherwise empty floor", () => {
  // Orientation north: the inlet is north of the rack, the exhaust south.
  const rack: Placement = {
    x: 2,
    y: 2,
    tile: { type: "rack", orientation: "north" },
  };

  test("raises its exhaust tile above ambient", () => {
    // 22 C ambient plus 0.15 C per tick from an 8 kW rack.
    expect(temperatureAt(run([rack]), 2, 3)).toBeCloseTo(22.15, 10);
  });
});

describe("power draw", () => {
  const rackDrawing = (powerKw: number): Placement => ({
    x: 2,
    y: 2,
    tile: { type: "rack", orientation: "north", powerKw },
  });
  const added = (powerKw: number) =>
    temperatureAt(run([rackDrawing(powerKw)]), 2, 3) - 22;

  test("doubling it doubles the heat added per tick", () => {
    expect(added(4)).toBeCloseTo(0.075, 10);
    expect(added(8)).toBeCloseTo(0.15, 10);
    expect(added(16)).toBeCloseTo(0.3, 10);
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
    "with its inlet $orientation heats ($x, $y) and nothing else",
    ({ orientation, x, y }) => {
      const state = run([{ x: 2, y: 2, tile: { type: "rack", orientation } }]);

      expect(heated(state)).toEqual([{ x, y }]);
    },
  );
});

test("a rack's inlet tile stays at ambient", () => {
  const state = run(
    [{ x: 2, y: 2, tile: { type: "rack", orientation: "north" } }],
    20,
  );

  expect(temperatureAt(state, 2, 1)).toBe(22);
});

test("heat accumulates tick after tick, since nothing cools yet", () => {
  const state = run(
    [{ x: 2, y: 2, tile: { type: "rack", orientation: "north" } }],
    100,
  );

  expect(temperatureAt(state, 2, 3)).toBeCloseTo(37, 8);
});

test("two racks exhausting into one tile both heat it", () => {
  // Back to back across a hot aisle at (2, 2).
  const state = run([
    { x: 2, y: 1, tile: { type: "rack", orientation: "north" } },
    { x: 2, y: 3, tile: { type: "rack", orientation: "south" } },
  ]);

  expect(temperatureAt(state, 2, 2)).toBeCloseTo(22.3, 10);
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

      expect(heated(state)).toEqual([{ x, y }]);
      expect(temperatureAt(state, x, y)).toBeCloseTo(22.15, 10);
    },
  );

  test("by an obstruction keeps the heat on its own tile", () => {
    const state = run([
      { x: 2, y: 2, tile: { type: "rack", orientation: "north" } },
      { x: 2, y: 3, tile: { type: "obstruction" } },
    ]);

    expect(heated(state)).toEqual([{ x: 2, y: 2 }]);
  });

  test.each([
    { type: "crah" },
    { type: "rack", orientation: "north", powerKw: 0 },
  ] as const)("is not what a $type in the way does", (tile) => {
    const state = run([
      { x: 2, y: 2, tile: { type: "rack", orientation: "north" } },
      { x: 2, y: 3, tile },
    ]);

    expect(heated(state)).toEqual([{ x: 2, y: 3 }]);
  });
});
