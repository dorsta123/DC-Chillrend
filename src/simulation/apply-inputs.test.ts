import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  createInputLog,
  createSimulation,
  isThrottledAt,
  temperatureAt,
  tick,
  tileAt,
} from "./index.js";
import type {
  InputEvent,
  Orientation,
  Placement,
  SimulationState,
  Tile,
} from "./index.js";

/** A 5x5 hall advanced by `ticks` under a log of `events`. */
const run = (
  events: readonly InputEvent[],
  ticks: number,
  placements: readonly Placement[] = [],
): SimulationState => {
  const log = createInputLog(1, events);
  let state = createSimulation({ width: 5, height: 5, placements }, log);
  for (let i = 0; i < ticks; i += 1) state = tick(state, log);
  return state;
};

/** Total heat in the hall above ambient, which diffusion cannot change. */
const excess = (state: SimulationState): number =>
  state.temperatures.reduce((sum, c) => sum + (c - AMBIENT_TEMPERATURE_C), 0);

/** Heat one 8 kW rack puts into the hall in one tick, before anything sheds it. */
const ONE_RACK_TICK_C = 0.15;
/** Relaxation sheds 1 percent of the excess each tick. */
const AFTER_RELAXATION = 0.99;

const rack = { type: "rack", orientation: "north" } as const;
const placeRack = (at: number, x = 2, y = 2): InputEvent => ({
  at,
  type: "place",
  x,
  y,
  tile: rack,
});

describe("a place event stamped at tick N", () => {
  // Ticks are numbered from 0: the first call to tick runs tick 0, so tick N is
  // run by the call that takes elapsedTicks from N to N + 1.
  test("has not happened before tick N has run", () => {
    const state = run([placeRack(3)], 3);

    expect(tileAt(state, 2, 2)).toEqual({ type: "empty" });
    expect(excess(state)).toBe(0);
  });

  test("puts the rack on the hall on tick N, heating on that same tick", () => {
    const state = run([placeRack(3)], 4);

    expect(tileAt(state, 2, 2)).toEqual(rack);
    expect(excess(state)).toBeCloseTo(ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
    expect(temperatureAt(state, 2, 3)).toBeGreaterThan(AMBIENT_TEMPERATURE_C);
  });

  test("is applied once, not again on the ticks that follow", () => {
    // Applied twice it would hit an occupied tile and throw.
    const state = run([placeRack(0)], 10);

    expect(tileAt(state, 2, 2)).toEqual(rack);
  });
});

test("an event stamped before the state's clock is not run again", () => {
  const past = createInputLog(1, [placeRack(0)]);
  let state = createSimulation({ width: 5, height: 5 }, createInputLog(1));
  state = tick(state, createInputLog(1));

  expect(tileAt(tick(state, past), 2, 2)).toEqual({ type: "empty" });
});

/** Where a hall's temperature field differs most upward and downward from another's. */
const extremesOfDifference = (
  after: SimulationState,
  before: SimulationState,
) => {
  const difference = after.temperatures.map(
    (celsius, index) => celsius - before.temperatures[index]!,
  );
  const coordinate = (value: number) => {
    const index = difference.indexOf(value);
    return { x: index % after.width, y: Math.floor(index / after.width) };
  };
  return {
    warmer: coordinate(Math.max(...difference)),
    cooler: coordinate(Math.min(...difference)),
  };
};

describe("a rotate event", () => {
  const initial: Placement = { x: 2, y: 2, tile: rack };
  const rotate = (at: number): InputEvent => ({
    at,
    type: "rotate",
    x: 2,
    y: 2,
    orientation: "south",
  });

  test("moves the rack's heat to the new exhaust tile on the tick it is stamped", () => {
    // Orientation north exhausts into (2, 3), south into (2, 1). Against a
    // twin hall that was never rotated, only that one tick's heat has moved.
    const turned = run([rotate(5)], 6, [initial]);
    const unturned = run([], 6, [initial]);

    expect(extremesOfDifference(turned, unturned)).toEqual({
      warmer: { x: 2, y: 1 },
      cooler: { x: 2, y: 3 },
    });
  });

  test("has no effect before its tick", () => {
    expect(run([rotate(5)], 5, [initial])).toEqual(run([], 5, [initial]));
  });

  test("keeps the rack's rated draw", () => {
    const state = run([rotate(0)], 1, [
      { x: 2, y: 2, tile: { ...rack, powerKw: 16 } },
    ]);

    expect(tileAt(state, 2, 2)).toEqual({
      type: "rack",
      orientation: "south",
      powerKw: 16,
    });
    expect(excess(state)).toBeCloseTo(2 * ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
  });
});

describe("a remove event", () => {
  const removeRack = (at: number): InputEvent => ({ at, type: "remove", x: 2, y: 2 });

  test("clears the tile and stops the rack's heat, leaving what it had made", () => {
    const before = run([placeRack(0)], 5);
    const after = run([placeRack(0), removeRack(5)], 6);

    expect(tileAt(after, 2, 2)).toEqual({ type: "empty" });
    // Heat does not vanish with the rack: it only relaxes from here on.
    expect(excess(after)).toBeCloseTo(excess(before) * AFTER_RELAXATION, 10);
  });

  test.each([{ type: "rack", orientation: "north" }, { type: "crah" }] as const)(
    "can clear a $type from the starting layout",
    (tile) => {
      const state = run([removeRack(0)], 1, [{ x: 2, y: 2, tile }]);

      expect(tileAt(state, 2, 2)).toEqual({ type: "empty" });
    },
  );
});

describe("several events on one tick", () => {
  test("all take effect", () => {
    const state = run([placeRack(2, 1, 1), placeRack(2, 3, 3)], 3);

    expect(tileAt(state, 1, 1)).toEqual(rack);
    expect(tileAt(state, 3, 3)).toEqual(rack);
    expect(excess(state)).toBeCloseTo(2 * ONE_RACK_TICK_C * AFTER_RELAXATION, 10);
  });

  test("take effect in log order", () => {
    const remove: InputEvent = { at: 0, type: "remove", x: 2, y: 2 };
    const crah: InputEvent = { at: 0, type: "place", x: 2, y: 2, tile: { type: "crah" } };

    expect(tileAt(run([placeRack(0), remove, crah], 1), 2, 2)).toEqual({ type: "crah" });
    expect(tileAt(run([crah, remove, placeRack(0)], 1), 2, 2)).toEqual(rack);
  });
});

describe("a rack placed where a throttled one was removed", () => {
  test("starts at full compute, not on the old rack's throttle share", () => {
    // A 1x1 hall: the rack heats and breathes its own tile, so it soon throttles.
    // 200 kW compensates for the untuned thermal model (#10).
    const hot: Placement = { x: 0, y: 0, tile: { ...rack, powerKw: 200 } };
    const swap: readonly InputEvent[] = [
      { at: 10, type: "remove", x: 0, y: 0 },
      { at: 10, type: "place", x: 0, y: 0, tile: rack },
    ];
    const log = createInputLog(1, swap);
    let state = createSimulation({ width: 1, height: 1, placements: [hot] }, log);
    for (let i = 0; i < 10; i += 1) state = tick(state, log);
    expect(isThrottledAt(state, 0, 0)).toBe(true);

    const swapped = tick(state, log);

    expect(excess(swapped)).toBeCloseTo(
      (excess(state) + ONE_RACK_TICK_C) * AFTER_RELAXATION,
      10,
    );
  });
});

describe("an event the hall cannot honour", () => {
  const at = 0;
  const layout: readonly Placement[] = [
    { x: 0, y: 0, tile: rack },
    { x: 1, y: 0, tile: { type: "crah" } },
    { x: 2, y: 0, tile: { type: "obstruction" } },
  ];
  const place = (x: number, y: number, tile: Tile = rack): InputEvent => ({
    at,
    type: "place",
    x,
    y,
    tile,
  });
  const rotate = (x: number, y: number): InputEvent => ({
    at,
    type: "rotate",
    x,
    y,
    orientation: "east",
  });
  const remove = (x: number, y: number): InputEvent => ({ at, type: "remove", x, y });

  test.each([
    ["placing onto a rack", place(0, 0)],
    ["placing onto a CRAH", place(1, 0)],
    ["placing onto an obstruction", place(2, 0)],
    ["placing off the grid", place(5, 0)],
    ["placing a rack of negative draw", place(3, 3, { ...rack, powerKw: -1 })],
    ["placing a rack of unreal draw", place(3, 3, { ...rack, powerKw: Number.NaN })],
    ["placing an obstruction", place(3, 3, { type: "obstruction" })],
    ["placing nothing", place(3, 3, { type: "empty" })],
    ["rotating an empty tile", rotate(3, 3)],
    ["rotating a CRAH", rotate(1, 0)],
    ["rotating off the grid", rotate(-1, 0)],
    ["removing from an empty tile", remove(3, 3)],
    ["removing an obstruction", remove(2, 0)],
    ["removing off the grid", remove(0, 5)],
    ["of a kind it does not know", { at, type: "sell", x: 0, y: 0 } as unknown as InputEvent],
  ])("%s fails loudly", (_, event) => {
    expect(() => run([event], 1, layout)).toThrow(RangeError);
  });
});

describe("an orientation that does not exist", () => {
  // As it would arrive from a level or a log read back from JSON.
  const bad = "up" as Orientation;
  const size = { width: 5, height: 5 };

  test("is refused in a starting layout", () => {
    const tile: Tile = { type: "rack", orientation: bad };

    expect(() =>
      createSimulation({ ...size, placements: [{ x: 2, y: 2, tile }] }, createInputLog(1)),
    ).toThrow(RangeError);
  });

  const place: InputEvent = { at: 3, type: "place", x: 2, y: 2, tile: { type: "rack", orientation: bad } };
  const rotate: InputEvent = { at: 3, type: "rotate", x: 2, y: 2, orientation: bad };
  const remove: InputEvent = { at: 3, type: "remove", x: 2, y: 2 };
  const placed: readonly Placement[] = [{ x: 2, y: 2, tile: rack }];

  test.each<[string, readonly InputEvent[], readonly Placement[]]>([
    ["placing", [place], []],
    ["rotating to it", [rotate], placed],
    // The tile is gone by the time any heat would be added, which once hid it.
    ["placing, then removing on the same tick", [place, remove], []],
    ["rotating, then removing on the same tick", [rotate, remove], placed],
  ])("fails on the tick it is stamped with when %s", (_, events, placements) => {
    const log = createInputLog(1, events);
    let state = createSimulation({ ...size, placements }, log);
    for (let i = 0; i < 3; i += 1) state = tick(state, log);

    expect(() => tick(state, log)).toThrow(RangeError);
  });
});

test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
  "a tick refuses a log that skipped createInputLog with a stamp of %s",
  (at) => {
    const log = { seed: 1, events: [placeRack(at)] };
    const state = createSimulation({ width: 5, height: 5 }, log);

    expect(() => tick(state, log)).toThrow(RangeError);
  },
);

test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
  "an event stamped %s, which no tick would ever run, is refused by the log",
  (at) => {
    expect(() => createInputLog(1, [placeRack(at)])).toThrow(RangeError);
  },
);
