import { expect, test } from "vitest";
import {
  createInputLog,
  createSimulation,
  elapsedSeconds,
  tick,
  tileAt,
} from "./index.js";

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
