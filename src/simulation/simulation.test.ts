import { describe, expect, test } from "vitest";
import {
  createInputLog,
  createSimulation,
  elapsedSeconds,
  tick,
  tileAt,
  tileIndex,
} from "./index.js";
import type { SimulationState } from "./index.js";

test("a new hall is empty at every coordinate", () => {
  const state = createSimulation({ width: 8, height: 10 }, createInputLog(1));

  const kinds = new Set<string>();
  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      kinds.add(tileAt(state, x, y).type);
    }
  }

  expect(kinds).toEqual(new Set(["empty"]));
});

test("a tick advances simulated time by one tick", () => {
  const log = createInputLog(1);
  const state = createSimulation({ width: 8, height: 10 }, log);

  expect(tick(state, log).elapsedTicks).toBe(1);
});

test("ten ticks is one second of simulated time", () => {
  const log = createInputLog(1);
  let state = createSimulation({ width: 8, height: 10 }, log);

  for (let i = 0; i < 10; i += 1) state = tick(state, log);

  expect(elapsedSeconds(state)).toBe(1);
});

test("a tick leaves the state it was given untouched", () => {
  const log = createInputLog(1);
  const state = createSimulation(
    {
      width: 8,
      height: 10,
      placements: [{ x: 2, y: 3, tile: { type: "rack", orientation: "north" } }],
    },
    log,
  );
  const before = structuredClone(state);

  tick(state, log);

  expect(state).toEqual(before);
});

test("a tick returns a new state rather than the one it was given", () => {
  const log = createInputLog(1);
  const state = createSimulation({ width: 8, height: 10 }, log);

  expect(tick(state, log)).not.toBe(state);
});

test("state survives a JSON round-trip unchanged", () => {
  const log = createInputLog(7);
  let state = createSimulation(
    {
      width: 8,
      height: 10,
      placements: [
        { x: 0, y: 0, tile: { type: "rack", orientation: "east" } },
        { x: 7, y: 9, tile: { type: "crah" } },
        { x: 4, y: 4, tile: { type: "obstruction" } },
      ],
    },
    log,
  );
  state = tick(state, log);

  const restored: SimulationState = JSON.parse(JSON.stringify(state));

  expect(restored).toEqual(state);
});

test("a restored state ticks on from where it was serialized", () => {
  const log = createInputLog(7);
  const state = tick(createSimulation({ width: 8, height: 10 }, log), log);

  const restored: SimulationState = JSON.parse(JSON.stringify(state));

  expect(tick(restored, log)).toEqual(tick(state, log));
});

describe.each([
  { width: 8, height: 10 },
  { width: 16, height: 20 },
])("a $width x $height hall", ({ width, height }) => {
  const log = createInputLog(1);
  const corner = { x: width - 1, y: height - 1 };

  test("holds one tile per grid position", () => {
    const state = createSimulation({ width, height }, log);

    expect(state.tiles).toHaveLength(width * height);
  });

  test("addresses the far corner without clipping or wrapping", () => {
    const state = createSimulation(
      { width, height, placements: [{ ...corner, tile: { type: "crah" } }] },
      log,
    );

    expect(tileAt(state, corner.x, corner.y)).toEqual({ type: "crah" });
  });

  test("lays tiles out row-major", () => {
    const state = createSimulation({ width, height }, log);

    expect(tileIndex(state, 3, 2)).toBe(2 * width + 3);
  });

  test("refuses a coordinate past the last column", () => {
    const state = createSimulation({ width, height }, log);

    expect(() => tileAt(state, width, 0)).toThrow(RangeError);
  });

  test("refuses a placement outside the hall", () => {
    expect(() =>
      createSimulation(
        { width, height, placements: [{ x: width, y: 0, tile: { type: "crah" } }] },
        log,
      ),
    ).toThrow(RangeError);
  });
});

test("a tile holds at most one piece of equipment", () => {
  expect(() =>
    createSimulation(
      {
        width: 8,
        height: 10,
        placements: [
          { x: 1, y: 1, tile: { type: "rack", orientation: "north" } },
          { x: 1, y: 1, tile: { type: "crah" } },
        ],
      },
      createInputLog(1),
    ),
  ).toThrow(/already/i);
});

test.each([
  { width: 0, height: 10 },
  { width: 8, height: 0 },
  { width: 8.5, height: 10 },
  { width: -8, height: 10 },
])("refuses a $width x $height hall", (size) => {
  expect(() => createSimulation(size, createInputLog(1))).toThrow(RangeError);
});
