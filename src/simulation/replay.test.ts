import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createInputLog,
  createSimulation,
  isThrottledAt,
  replay,
  tick,
} from "./index.js";
import type {
  InputEvent,
  InputLog,
  SimulationConfig,
  SimulationState,
} from "./index.js";

// The 120 kW and 40 kW racks here are far past any real one. They compensate for
// the untuned thermal model (#10), so that the attempt reaches throttling.
const config: SimulationConfig = {
  width: 6,
  height: 7,
  placements: [
    { x: 3, y: 3, tile: { type: "obstruction" } },
    { x: 0, y: 6, tile: { type: "rack", orientation: "west", powerKw: 120 } },
  ],
};

/**
 * A short attempt that uses every kind of input, several on one tick, and runs
 * hot enough to throttle while a CRAH works against it.
 */
const events: readonly InputEvent[] = [
  { at: 0, type: "place", x: 1, y: 1, tile: { type: "rack", orientation: "north", powerKw: 40 } },
  { at: 0, type: "place", x: 1, y: 2, tile: { type: "rack", orientation: "north", powerKw: 40 } },
  { at: 7, type: "place", x: 4, y: 2, tile: { type: "crah" } },
  { at: 40, type: "place", x: 2, y: 1, tile: { type: "rack", orientation: "east" } },
  { at: 90, type: "rotate", x: 1, y: 2, orientation: "south" },
  { at: 130, type: "remove", x: 2, y: 1 },
  { at: 130, type: "place", x: 2, y: 4, tile: { type: "rack", orientation: "west", powerKw: 16 } },
];
const TICKS = 200;

describe("replaying a log", () => {
  test("arrives at the state the session itself reached", () => {
    const log = createInputLog(5, events);
    let live = createSimulation(config, log);
    for (let i = 0; i < TICKS; i += 1) live = tick(live, log);

    expect(replay(config, log, TICKS)).toStrictEqual(live);
  });
});

/** What a value becomes once it has been written out and read back. */
const restored = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/*
 * Every comparison below is `toStrictEqual` on whole states, which compares
 * numbers with `Object.is`. A tolerance would hide exactly the drift these
 * tests exist to catch.
 */

/** Every state of the session, from before the first tick to after the last. */
const trajectory = (log: InputLog, ticks = TICKS): SimulationState[] => {
  const states = [createSimulation(config, log)];
  for (let i = 0; i < ticks; i += 1) states.push(tick(states[i]!, log));
  return states;
};

test("the recorded attempt is eventful enough to be worth replaying", () => {
  const states = trajectory(createInputLog(5, events));
  const final = states.at(-1)!;

  expect(states.some((state) => isThrottledAt(state, 0, 6))).toBe(true);
  expect(final.heatRemovedKw.some((kw) => kw > 0)).toBe(true);
  expect(final.pue).not.toBeNull();
});

describe("a session interrupted", () => {
  const log = createInputLog(5, events);
  const unbroken = trajectory(log);

  test("and restored from JSON at any tick, ends where the unbroken one did", () => {
    for (let split = 0; split <= TICKS; split += 1) {
      let state = restored(unbroken[split]!);
      const laterLog = restored(log);
      for (let i = split; i < TICKS; i += 1) state = tick(state, laterLog);

      expect(state, `resumed at tick ${split}`).toStrictEqual(unbroken[TICKS]);
    }
  });

  test("after every single tick, matches the unbroken one tick for tick", () => {
    let state = createSimulation(restored(config), restored(log));
    for (let i = 0; i <= TICKS; i += 1) {
      expect(state, `tick ${i}`).toStrictEqual(unbroken[i]);
      if (i < TICKS) state = tick(restored(state), restored(log));
    }
  });

  test("by another session being run, is not disturbed by it", () => {
    // Catches anything remembered between calls: a cache, a scratch buffer.
    const otherLog = createInputLog(5, events.slice(0, 3));
    const otherAlone = trajectory(otherLog);
    let one = createSimulation(config, log);
    let other = createSimulation(config, otherLog);

    for (let i = 0; i < TICKS; i += 1) {
      one = tick(one, log);
      other = tick(other, otherLog);
    }

    expect(one).toStrictEqual(unbroken[TICKS]);
    expect(other).toStrictEqual(otherAlone[TICKS]);
  });
});

describe("an attempt altered by one event", () => {
  const original = replay(config, createInputLog(5, events), TICKS);

  /** The events with the one at `index` swapped for `replacements`. */
  const splice = (index: number, ...replacements: InputEvent[]) => [
    ...events.slice(0, index),
    ...replacements,
    ...events.slice(index + 1),
  ];
  /** The events with fields of the one at `index` changed. */
  const amend = (index: number, change: object) =>
    splice(index, { ...events[index]!, ...change } as InputEvent);

  test.each<[string, readonly InputEvent[]]>([
    ["a placement moved to another tile", amend(0, { x: 0 })],
    ["a CRAH moved to another tile", amend(2, { y: 3 })],
    ["a rack placed in another orientation", amend(0, { tile: { type: "rack", orientation: "east", powerKw: 40 } })],
    ["a rack of another draw", amend(1, { tile: { type: "rack", orientation: "north", powerKw: 39 } })],
    ["a CRAH where a rack was", amend(3, { tile: { type: "crah" } })],
    ["a rotation to another orientation", amend(4, { orientation: "west" })],
    ["a placement one tick later", amend(2, { at: 8 })],
    ["a rotation one tick earlier", amend(4, { at: 89 })],
    ["a placement left out", splice(2)],
    ["a rotation left out", splice(4)],
    ["a removal left out", splice(5)],
    ["a placement added", [...events, { at: 150, type: "place", x: 5, y: 0, tile: { type: "crah" } }]],
    ["a rotation added", [...events, { at: 150, type: "rotate", x: 1, y: 1, orientation: "south" }]],
    ["a removal added", [...events, { at: 150, type: "remove", x: 1, y: 1 }]],
  ])("with %s, heats the hall differently", (_, altered) => {
    const outcome = replay(config, createInputLog(5, altered), TICKS);

    // The temperature field, not just the layout: a moved tick stamp leaves
    // the same equipment on the same tiles.
    expect(outcome.temperatures).not.toStrictEqual(original.temperatures);
  });
});

test("an event that changes nothing leaves the outcome as it was", () => {
  // The other side of divergence: it is the hall that is replayed, not the
  // list of taps, so turning a rack to the way it already faces is invisible.
  const same: InputEvent = { at: 150, type: "rotate", x: 1, y: 1, orientation: "north" };

  expect(
    replay(config, createInputLog(5, [...events, same]), TICKS),
  ).toStrictEqual(replay(config, createInputLog(5, events), TICKS));
});

describe("replaying what cannot be a session", () => {
  test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "of %s ticks is refused",
    (ticks) => {
      expect(() => replay(config, createInputLog(5), ticks)).toThrow(RangeError);
    },
  );

  test("from a log whose events are out of order is refused", () => {
    // A log read back from an upload never passed through createInputLog.
    const tampered: InputLog = { seed: 5, events: [events[4]!, events[0]!] };

    expect(() => replay(config, tampered, TICKS)).toThrow(RangeError);
  });
});

describe("replay reads no ambient clock and no ambient randomness", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const forbidden = (): never => {
    throw new Error("the simulation reached for an ambient source");
  };

  test("so it is unmoved when every such source throws", () => {
    const log = createInputLog(5, events);
    const expected = replay(config, log, TICKS);

    vi.spyOn(Math, "random").mockImplementation(forbidden);
    vi.stubGlobal("Date", new Proxy(Date, { apply: forbidden, construct: forbidden, get: forbidden }));
    vi.stubGlobal("performance", new Proxy({}, { get: forbidden }));
    vi.stubGlobal("crypto", new Proxy({}, { get: forbidden }));
    let outcome: SimulationState;
    let trapped: unknown[];
    try {
      outcome = replay(config, log, TICKS);
      // Proof that the traps are set, so this cannot pass by doing nothing.
      trapped = [
        () => Math.random(),
        () => Date.now(),
        () => new Date(),
        () => performance.now(),
        () => crypto.randomUUID(),
      ].map((read) => {
        try {
          return read();
        } catch {
          return "trapped";
        }
      });
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }

    expect(trapped).toStrictEqual(Array(5).fill("trapped"));
    expect(outcome).toStrictEqual(expected);
  });
});
