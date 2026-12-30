import { describe, expect, test } from "vitest";
import { createInputLog, createSimulation, tick } from "./index.js";
import type { InputEvent, InputLog } from "./index.js";

const placeRack: InputEvent = {
  at: 0,
  type: "place",
  x: 1,
  y: 1,
  tile: { type: "rack", orientation: "north" },
};
const rotateRack: InputEvent = { at: 12, type: "rotate", x: 1, y: 1, orientation: "south" };
const removeRack: InputEvent = { at: 30, type: "remove", x: 1, y: 1 };

describe("an input log", () => {
  test("carries an explicit seed", () => {
    expect(createInputLog(1234).seed).toBe(1234);
  });

  test("keeps its events in the order they were given", () => {
    const log = createInputLog(1, [placeRack, rotateRack, removeRack]);

    expect(log.events.map((event) => event.at)).toEqual([0, 12, 30]);
  });

  test("admits several inputs on one tick", () => {
    const log = createInputLog(1, [placeRack, { ...placeRack, x: 2 }]);

    expect(log.events).toHaveLength(2);
  });

  test("refuses events that go back in time", () => {
    expect(() => createInputLog(1, [rotateRack, placeRack])).toThrow(RangeError);
  });

  test("refuses a seed that is not an integer", () => {
    expect(() => createInputLog(0.5)).toThrow(TypeError);
  });

  test("does not alias the array it was given", () => {
    const events: InputEvent[] = [placeRack];
    const log = createInputLog(1, events);

    events.push(removeRack);

    expect(log.events).toHaveLength(1);
  });

  test("records what was done, however the caller later reuses the event", () => {
    // An interface holding one "selected rack" object and turning it between
    // placements must not rewrite the placements already made.
    const tile = { type: "rack" as const, orientation: "north" as "north" | "east" };
    const event = { at: 0, type: "place" as const, x: 1, y: 1, tile };
    const log = createInputLog(1, [event]);

    tile.orientation = "east";
    event.x = 3;

    expect(log.events).toStrictEqual([placeRack]);
  });

  test("survives a JSON round-trip unchanged", () => {
    const log = createInputLog(7, [placeRack, rotateRack, removeRack]);

    const restored: InputLog = JSON.parse(JSON.stringify(log));

    expect(restored).toEqual(log);
  });
});

describe("a state and its log", () => {
  test("agree on the seed", () => {
    const log = createInputLog(99);

    expect(createSimulation({ width: 8, height: 10 }, log).seed).toBe(log.seed);
  });

  test("cannot be mixed up with another session's log", () => {
    const state = createSimulation({ width: 8, height: 10 }, createInputLog(1));

    expect(() => tick(state, createInputLog(2))).toThrow(/seed/i);
  });

  test("tick to the same next state every time", () => {
    const log = createInputLog(1, [placeRack]);
    const state = createSimulation({ width: 8, height: 10 }, log);

    expect(tick(state, log)).toEqual(tick(state, log));
  });
});
