import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  createInputLog,
  createSimulation,
  temperatureAt,
  tick,
} from "./index.js";

const hall = (width: number, height: number) => {
  const log = createInputLog(1);
  return { state: createSimulation({ width, height }, log), log };
};

describe("the temperature field", () => {
  test("holds one reading per tile", () => {
    const { state } = hall(8, 10);
    expect(state.temperatures).toHaveLength(80);
  });

  test("starts every tile at ambient", () => {
    const { state } = hall(4, 3);
    expect(state.temperatures.every((c) => c === AMBIENT_TEMPERATURE_C)).toBe(true);
  });

  test("reads by coordinate in the same order as the tiles", () => {
    const { state } = hall(3, 2);
    const marked = { ...state, temperatures: [0, 1, 2, 3, 4, 5] };
    expect(temperatureAt(marked, 0, 0)).toBe(0);
    expect(temperatureAt(marked, 2, 0)).toBe(2);
    expect(temperatureAt(marked, 0, 1)).toBe(3);
    expect(temperatureAt(marked, 2, 1)).toBe(5);
  });

  test("rejects a coordinate off the grid", () => {
    const { state } = hall(3, 2);
    expect(() => temperatureAt(state, 3, 0)).toThrow(RangeError);
    expect(() => temperatureAt(state, 0, -1)).toThrow(RangeError);
  });

  test("survives a JSON round-trip", () => {
    const { state } = hall(8, 10);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  test("is unchanged by a tick that has no thermal behaviour yet", () => {
    const { state, log } = hall(8, 10);
    expect(tick(state, log).temperatures).toEqual(state.temperatures);
  });
});
