import { describe, expect, test } from "vitest";
import {
  createInputLog,
  createSimulation,
  temperatureAt,
  tick,
} from "./index.js";
import type { Placement, SimulationState } from "./index.js";

const log = createInputLog(1);

/**
 * A hall whose field is seeded by hand: ambient everywhere except the tiles
 * named in `readings`. There is no heat source to lean on, by design.
 */
const hallWith = (
  width: number,
  height: number,
  readings: readonly { x: number; y: number; celsius: number }[],
  placements: readonly Placement[] = [],
): SimulationState => {
  const state = createSimulation({ width, height, placements }, log);
  const temperatures = [...state.temperatures];
  for (const { x, y, celsius } of readings) temperatures[y * width + x] = celsius;
  return { ...state, temperatures };
};

const after = (ticks: number, state: SimulationState): SimulationState => {
  let next = state;
  for (let i = 0; i < ticks; i += 1) next = tick(next, log);
  return next;
};

describe("relaxation toward ambient", () => {
  test("takes one percent of a tile's excess per tick", () => {
    const state = hallWith(1, 1, [{ x: 0, y: 0, celsius: 32 }]);

    expect(temperatureAt(tick(state, log), 0, 0)).toBeCloseTo(31.9, 10);
  });

  test("warms a tile that is below ambient", () => {
    const state = hallWith(1, 1, [{ x: 0, y: 0, celsius: 12 }]);

    expect(temperatureAt(tick(state, log), 0, 0)).toBeCloseTo(12.1, 10);
  });
});

describe("diffusion", () => {
  test("spreads a single hot tile equally to its four neighbours", () => {
    const state = hallWith(5, 5, [{ x: 2, y: 2, celsius: 32 }]);

    const next = tick(state, log);

    // 10 degrees of excess: an eighth crosses each face, then 1% relaxes away.
    expect(temperatureAt(next, 2, 2)).toBeCloseTo(22 + 5 * 0.99, 10);
    for (const [x, y] of [[2, 1], [3, 2], [2, 3], [1, 2]] as const) {
      expect(temperatureAt(next, x, y)).toBeCloseTo(22 + 1.25 * 0.99, 10);
    }
    expect(temperatureAt(next, 1, 1)).toBe(22);
  });
});

describe("floor edges", () => {
  test("pass nothing through the sides a corner tile lacks", () => {
    const state = hallWith(3, 3, [{ x: 0, y: 0, celsius: 32 }]);

    const next = tick(state, log);

    expect(temperatureAt(next, 0, 0)).toBeCloseTo(22 + 7.5 * 0.99, 10);
    expect(temperatureAt(next, 1, 0)).toBeCloseTo(22 + 1.25 * 0.99, 10);
    expect(temperatureAt(next, 0, 1)).toBeCloseTo(22 + 1.25 * 0.99, 10);
  });

  test.each([
    { width: 8, height: 10 },
    { width: 16, height: 20 },
    { width: 1, height: 6 },
  ])("leave relaxation the only loss from a $width x $height hall", (size) => {
    const state = hallWith(size.width, size.height, [
      { x: 0, y: 0, celsius: 42 },
      { x: size.width - 1, y: size.height - 1, celsius: 32 },
    ]);

    const next = after(100, state);

    const excess = next.temperatures.reduce((sum, c) => sum + (c - 22), 0);
    expect(excess).toBeCloseTo(30 * 0.99 ** 100, 8);
  });
});

describe("obstructions", () => {
  const column = (x: number, height: number): Placement[] =>
    Array.from({ length: height }, (_, y) => ({
      x,
      y,
      tile: { type: "obstruction" },
    }));

  test("let nothing through to the far side", () => {
    const state = hallWith(5, 3, [{ x: 0, y: 1, celsius: 42 }], column(2, 3));

    const next = after(200, state);

    for (let y = 0; y < 3; y += 1) {
      expect(temperatureAt(next, 2, y)).toBe(22);
      expect(temperatureAt(next, 3, y)).toBe(22);
      expect(temperatureAt(next, 4, y)).toBe(22);
    }
    expect(temperatureAt(next, 1, 1)).toBeGreaterThan(22);
  });

  test("keep the heat on the side it started on", () => {
    const state = hallWith(5, 3, [{ x: 0, y: 1, celsius: 42 }], column(2, 3));

    const next = after(100, state);

    const nearSide = [0, 1, 2]
      .flatMap((y) => [temperatureAt(next, 0, y), temperatureAt(next, 1, y)])
      .reduce((sum, c) => sum + (c - 22), 0);
    expect(nearSide).toBeCloseTo(20 * 0.99 ** 100, 8);
  });

  test("do not give off heat of their own to neighbours", () => {
    const state = hallWith(3, 1, [{ x: 1, y: 0, celsius: 42 }], column(1, 1));

    const next = tick(state, log);

    expect(temperatureAt(next, 0, 0)).toBe(22);
    expect(temperatureAt(next, 2, 0)).toBe(22);
  });

  test.each([
    { type: "rack", orientation: "north" },
    { type: "crah" },
  ] as const)("are the only barrier: heat crosses a $type", (tile) => {
    const state = hallWith(3, 1, [{ x: 0, y: 0, celsius: 42 }], [
      { x: 1, y: 0, tile },
    ]);

    expect(temperatureAt(after(10, state), 2, 0)).toBeGreaterThan(22);
  });
});

describe("settling", () => {
  test.each([
    { width: 3, height: 3 },
    { width: 8, height: 10 },
    { width: 16, height: 20 },
  ])("never overshoots from a hot spike in a $width x $height hall", (size) => {
    let state = hallWith(size.width, size.height, [{ x: 1, y: 1, celsius: 122 }]);
    let hottest = 122;
    const falling = state.temperatures.map(() => false);

    for (let i = 0; i < 1000; i += 1) {
      const next = tick(state, log);
      const peak = Math.max(...next.temperatures);
      expect(peak).toBeLessThanOrEqual(hottest);
      expect(Math.min(...next.temperatures)).toBeGreaterThanOrEqual(22);
      // A tile may warm as the heat arrives and then cool, but once cooling it
      // never warms again.
      next.temperatures.forEach((celsius, index) => {
        const change = celsius - state.temperatures[index]!;
        if (change < -1e-9) falling[index] = true;
        if (falling[index]) expect(change).toBeLessThanOrEqual(1e-9);
      });
      hottest = peak;
      state = next;
    }

    for (const celsius of state.temperatures) expect(celsius).toBeCloseTo(22, 2);
  });

  // A checkerboard is the pattern an explicit stencil rings on: too high a
  // coefficient throws the field to and fro every tick. What is checked is the
  // sum over all tiles of this tick's change times the last one's, which is
  // never negative: the field as a whole does not reverse. It does not show that
  // no single tile does, since others can outweigh it in the sum.
  test.each([
    { width: 2, height: 2 },
    { width: 8, height: 10 },
    { width: 16, height: 20 },
  ])("never swings back and forth as a whole from a checkerboard in a $width x $height hall", (size) => {
    const readings = Array.from({ length: size.width * size.height }, (_, i) => {
      const x = i % size.width;
      const y = Math.floor(i / size.width);
      return { x, y, celsius: (x + y) % 2 === 0 ? 32 : 12 };
    });
    let previous = hallWith(size.width, size.height, readings);
    let state = tick(previous, log);

    for (let i = 0; i < 1000; i += 1) {
      const next = tick(state, log);
      const agreement = next.temperatures.reduce(
        (sum, celsius, index) =>
          sum +
          (celsius - state.temperatures[index]!) *
            (state.temperatures[index]! - previous.temperatures[index]!),
        0,
      );
      expect(agreement).toBeGreaterThanOrEqual(-1e-12);
      previous = state;
      state = next;
    }
  });

  test("converges to ambient with no heat source and stays there", () => {
    const state = hallWith(8, 10, [
      { x: 0, y: 0, celsius: 60 },
      { x: 5, y: 7, celsius: 4 },
    ]);

    const settled = after(3000, state);
    const later = after(500, settled);

    for (const celsius of [...settled.temperatures, ...later.temperatures]) {
      expect(celsius).toBeCloseTo(22, 9);
    }
  });

  test("leaves a hall already at ambient exactly there", () => {
    const state = hallWith(8, 10, []);

    expect(after(100, state).temperatures).toEqual(state.temperatures);
  });
});
