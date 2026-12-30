import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  crahPowerAt,
  crahPowerForHeat,
  createInputLog,
  createSimulation,
  heatRemovedAt,
  computeShareAt,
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

/** A rack with its inlet north unless said otherwise, so it exhausts south. */
const rack = (
  x: number,
  y: number,
  powerKw?: number,
  orientation: "north" | "south" = "north",
): Placement => ({
  x,
  y,
  tile: {
    type: "rack",
    orientation,
    ...(powerKw === undefined ? {} : { powerKw }),
  },
});

describe("PUE", () => {
  test("is facility power over IT power, on every tick", () => {
    let state = hall(5, 5, [rack(1, 1), rack(3, 1)]);

    for (let i = 0; i < 20; i += 1) {
      state = tick(state, log);
      expect(state.itPowerKw).toBe(16);
      expect(state.facilityPowerKw).toBeGreaterThan(state.itPowerKw);
      expect(state.pue).toBe(state.facilityPowerKw / state.itPowerKw);
    }
  });

  test.each([
    ["no equipment", []],
    ["only racks that draw nothing", [rack(1, 1, 0)]],
  ])("is null, never Infinity or NaN, in a hall with %s", (_, placements) => {
    const fresh = hall(5, 5, placements);

    for (const state of [fresh, tick(fresh, log)]) {
      expect(state.itPowerKw).toBe(0);
      expect(state.pue).toBeNull();
      expect(Number.isFinite(state.facilityPowerKw)).toBe(true);
    }
  });
});

const crah = (x: number, y: number): Placement => ({
  x,
  y,
  tile: { type: "crah" },
});

/** The same hall with every tile's air set to one temperature. */
const soakedAt = (celsius: number, state: SimulationState): SimulationState => ({
  ...state,
  temperatures: state.temperatures.map(() => celsius),
});

describe("the heat a CRAH removes", () => {
  test("is its 50 kW capacity when there is heat everywhere it reaches", () => {
    const state = tick(soakedAt(32, hall(7, 7, [crah(3, 3)])), log);

    expect(heatRemovedAt(state, 3, 3)).toBeCloseTo(50, 8);
  });

  test("is nothing in a hall already at the cold aisle target", () => {
    const state = tick(hall(7, 7, [crah(3, 3)]), log);

    expect(heatRemovedAt(state, 3, 3)).toBe(0);
  });

  test("is only what was there to take, when that is less than capacity", () => {
    // 24 tiles within reach, each 0.01 C above target: 0.24 C of tile heat,
    // and 8 kW is 0.15 C a tick.
    const warm = AMBIENT_TEMPERATURE_C + 0.01;
    const state = tick(soakedAt(warm, hall(7, 7, [crah(3, 3)])), log);

    expect(heatRemovedAt(state, 3, 3)).toBeCloseTo((0.24 / 0.15) * 8, 8);
  });

  test("is shared, not counted twice, when two CRAHs cool the same tiles", () => {
    const warm = AMBIENT_TEMPERATURE_C + 0.01;
    const state = tick(
      soakedAt(warm, hall(7, 7, [crah(2, 3), crah(4, 3)])),
      log,
    );
    const total = heatRemovedAt(state, 2, 3) + heatRemovedAt(state, 4, 3);
    // Every tile is above target by 0.01 C and either takes it all or none,
    // so the total is 0.01 C for each tile some CRAH reaches.
    const fieldDrop = state.temperatures.reduce(
      // Relaxation keeps 99 percent of the excess; undo it first.
      (sum, c) =>
        sum + (warm - AMBIENT_TEMPERATURE_C - (c - AMBIENT_TEMPERATURE_C) / 0.99),
      0,
    );

    expect(total).toBeCloseTo((fieldDrop / 0.15) * 8, 8);
    expect(heatRemovedAt(state, 2, 3)).toBeCloseTo(heatRemovedAt(state, 4, 3), 8);
  });
});

describe("CRAH power draw", () => {
  test("is its standing draw when it removes nothing", () => {
    expect(crahPowerForHeat(0)).toBe(0.5);
  });

  test("at full capacity adds the rated 5 kW of fan", () => {
    expect(crahPowerForHeat(50)).toBeCloseTo(5.5, 10);
  });

  // Above about 13 kW; below that the standing draw dominates.
  test.each([15, 20, 25])(
    "more than doubles when the %s kW of heat removed doubles",
    (heatKw) => {
      expect(crahPowerForHeat(2 * heatKw)).toBeGreaterThan(
        2 * crahPowerForHeat(heatKw),
      );
    },
  );

  test("follows the heat that CRAH removed, and is part of facility power", () => {
    const state = tick(soakedAt(32, hall(7, 7, [rack(0, 0), crah(3, 3)])), log);
    const empty = tick(soakedAt(32, hall(7, 7, [rack(0, 0)])), log);

    expect(crahPowerAt(state, 3, 3)).toBeCloseTo(
      crahPowerForHeat(heatRemovedAt(state, 3, 3)),
      10,
    );
    expect(state.facilityPowerKw - empty.facilityPowerKw).toBeCloseTo(
      crahPowerAt(state, 3, 3),
      10,
    );
    expect(crahPowerAt(state, 0, 0)).toBe(0);
  });
});

/**
 * Two rows of `n` enterprise racks back-to-back across the middle of an 8x10
 * hall, exhausting into a shared hot aisle, with CRAHs behind the cold aisles.
 */
const hotAisle = (
  n: number,
  crahs: readonly Placement[],
): SimulationState => {
  const row = (y: number, orientation: "north" | "south") =>
    Array.from({ length: n }, (_, i) =>
      rack(i + (8 - n) / 2, y, undefined, orientation),
    );
  return hall(8, 10, [...row(2, "north"), ...row(4, "south"), ...crahs]);
};

const fourCrahs = [crah(2, 0), crah(5, 0), crah(2, 6), crah(5, 6)];

describe("an air-cooled hall", () => {
  // ADR-0006: chilled water is cited at 1.2 to 1.4.
  test.each([
    [4, [crah(2, 0), crah(5, 6)]],
    [8, fourCrahs],
  ])("with %s racks a row, sensibly cooled, runs at PUE 1.2-1.4", (n, crahs) => {
    const { pue } = after(1000, hotAisle(n, crahs));

    expect(pue).toBeGreaterThanOrEqual(1.2);
    expect(pue).toBeLessThanOrEqual(1.4);
  });

  test("is graded down for over-cooling", () => {
    const sixteenCrahs = Array.from({ length: 8 }, (_, x) => [crah(x, 0), crah(x, 6)]);

    expect(after(1000, hotAisle(4, sixteenCrahs.flat())).pue).toBeGreaterThan(
      after(1000, hotAisle(4, fourCrahs)).pue! + 0.02,
    );
  });
});

describe("a throttled rack and PUE", () => {
  // Soaking the hall stands in for the heat that enterprise racks cannot yet
  // build up (#10). Hot or warm, the CRAH is flat out, so only the rack changes.
  const soaked = (celsius: number) =>
    tick(soakedAt(celsius, hall(7, 7, [rack(0, 0), crah(3, 3)])), log);

  test("draws less IT power, so the same cooling weighs more on PUE", () => {
    const warm = soaked(32);
    const hot = soaked(45);

    expect(warm.itPowerKw).toBe(8);
    expect(hot.itPowerKw).toBe(2);
    expect(crahPowerAt(hot, 3, 3)).toBeCloseTo(crahPowerAt(warm, 3, 3), 10);
    expect(hot.pue).toBeGreaterThan(warm.pue!);
  });

  test("is counted at what it draws, not what it is rated", () => {
    // 90 kW is far past an enterprise rack: it compensates for the untuned
    // thermal model (#10), which 8 kW racks cannot drive past 35 C.
    const state = after(
      600,
      hall(5, 5, [rack(2, 1, 90), rack(2, 3, 90)]),
    );
    const share = computeShareAt(state, 2, 3);

    expect(share).toBeLessThan(1);
    expect(state.itPowerKw).toBeCloseTo(90 + 90 * share, 10);
    expect(state.pue).toBe(state.facilityPowerKw / state.itPowerKw);
  });
});

test("the power account round-trips mid-run", () => {
  const state = after(100, hotAisle(4, fourCrahs));
  const restored: SimulationState = JSON.parse(JSON.stringify(state));

  expect(restored).toEqual(state);
  expect(after(50, restored)).toEqual(after(50, state));
});
