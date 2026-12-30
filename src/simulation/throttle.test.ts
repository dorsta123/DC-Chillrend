import { describe, expect, test } from "vitest";
import {
  AMBIENT_TEMPERATURE_C,
  ashraeBand,
  createInputLog,
  createSimulation,
  inletTemperatureAt,
  isThrottledAt,
  computeShareAt,
  powerDrawAt,
  temperatureAt,
  THROTTLE_THRESHOLD_C,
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

/** A rack with its inlet north, so it exhausts south. */
const rack = (x: number, y: number, powerKw?: number): Placement => ({
  x,
  y,
  tile: {
    type: "rack",
    orientation: "north",
    ...(powerKw === undefined ? {} : { powerKw }),
  },
});

/**
 * Two identical racks in a column, both oriented north: the tile between them is
 * the upstream rack's exhaust and the downstream rack's inlet. They draw far
 * more than an enterprise rack so that a small hall gets past 35 C. That, and
 * every 78 to 120 kW figure passed here, compensates for the untuned thermal
 * model (#10).
 */
const noseToTail = (powerKw = 90): SimulationState =>
  hall(5, 5, [rack(2, 1, powerKw), rack(2, 3, powerKw)]);
const UPSTREAM = [2, 1] as const;
const DOWNSTREAM = [2, 3] as const;

describe("two racks nose-to-tail", () => {
  test("throttle the downstream rack and not the upstream one", () => {
    const state = after(600, noseToTail());

    expect(isThrottledAt(state, ...DOWNSTREAM)).toBe(true);
    expect(isThrottledAt(state, ...UPSTREAM)).toBe(false);
  });
});

/**
 * The same hall with every tile's air set to one temperature. The 45 C cases
 * set by hand a heat that enterprise racks cannot yet build up (#10).
 */
const soakedAt = (celsius: number, state: SimulationState): SimulationState => ({
  ...state,
  temperatures: state.temperatures.map(() => celsius),
});

/** Total heat in the hall above ambient, which diffusion cannot change. */
const excess = (state: SimulationState): number =>
  state.temperatures.reduce((sum, c) => sum + (c - AMBIENT_TEMPERATURE_C), 0);

describe("a throttled rack", () => {
  const lone = () => hall(5, 5, [rack(2, 2, 8)]);

  test("draws less power", () => {
    expect(powerDrawAt(lone(), 2, 2)).toBe(8);

    // 45 C is past critical, where a rack is down to a quarter.
    const throttled = tick(soakedAt(45, lone()), log);

    expect(computeShareAt(throttled, 2, 2)).toBe(0.25);
    expect(powerDrawAt(throttled, 2, 2)).toBe(2);
  });

  test("heats the hall less, in step with the power it draws", () => {
    const throttled = tick(soakedAt(45, lone()), log);
    const next = tick(throttled, log);

    // Relaxation keeps 99 percent; undo it to see what the tick put in. A rack
    // drawing 8 kW adds 0.15 C a tick, so one drawing 2 kW adds a quarter.
    expect(excess(next) / 0.99 - excess(throttled)).toBeCloseTo(0.0375, 10);
  });

  test("is a property of racks only", () => {
    expect(powerDrawAt(lone(), 0, 0)).toBe(0);
    expect(isThrottledAt(tick(soakedAt(45, lone()), log), 2, 2)).toBe(true);
    expect(() => computeShareAt(lone(), 0, 0)).toThrow(TypeError);
  });
});

test("a throttled rack recovers once its inlet cools", () => {
  const throttled = after(600, noseToTail());
  expect(isThrottledAt(throttled, ...DOWNSTREAM)).toBe(true);

  // The player removes the upstream rack; what it left behind has to disperse.
  const cleared: SimulationState = {
    ...throttled,
    tiles: throttled.tiles.map((tile, index) =>
      index === 1 * 5 + 2 ? { type: "empty" } : tile,
    ),
  };
  const recovered = after(600, cleared);

  expect(inletTemperatureAt(recovered, ...DOWNSTREAM)).toBeLessThan(
    THROTTLE_THRESHOLD_C,
  );
  expect(computeShareAt(recovered, ...DOWNSTREAM)).toBe(1);
  expect(powerDrawAt(recovered, ...DOWNSTREAM)).toBe(90);
});

describe("a throttled rack that CRAHs are placed beside", () => {
  /** Two tiles flanking the downstream inlet at (2, 2). */
  const BESIDE = [[1, 2], [3, 2]] as const;
  const PLACED_AT = 600;

  // Draws far past a real rack, because of #10. One CRAH leaves the 120 kW pair
  // short of full compute, which is the case where oscillating would show: at a
  // share of 1 the response is flat and nothing could.
  test.each([
    { powerKw: 90, crahs: 2, recoversFully: true },
    { powerKw: 120, crahs: 1, recoversFully: false },
  ])(
    "gets compute back and then holds it, at $powerKw kW with $crahs",
    ({ powerKw, crahs, recoversFully }) => {
      const events = BESIDE.slice(0, crahs).map(([x, y]) => ({
        at: PLACED_AT,
        type: "place" as const,
        x,
        y,
        tile: { type: "crah" as const },
      }));
      const shares = history(2000, noseToTail(powerKw), createInputLog(1, events))
        .map((state) => computeShareAt(state, ...DOWNSTREAM));
      const before = shares[PLACED_AT]!;
      const recovering = shares.slice(PLACED_AT);

      expect(before).toBeLessThan(0.9);
      const falls = recovering.filter((now, i) => i > 0 && now < recovering[i - 1]! - 1e-12);
      expect(falls).toEqual([]);
      const end = shares.at(-1)!;
      expect(end).toBeGreaterThan(before + 0.1);
      expect(end === 1).toBe(recoversFully);
      const tail = shares.slice(-200);
      expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(1e-3);
    },
  );
});

describe("an inlet temperature", () => {
  test.each([
    [22, "recommended"],
    [27, "recommended"],
    [27.1, "allowable"],
    [35, "allowable"],
    [35.1, "throttling"],
    [42, "throttling"],
    [42.1, "critical"],
  ] as const)("of %s C is in the %s band", (celsius, band) => {
    expect(ashraeBand(celsius)).toBe(band);
  });

  // One rack in a hall soaked to one temperature. The tick relaxes the field by
  // 1 percent toward 22 C before the rack reads it.
  const shareAt = (inlet: number): number => {
    const soaked = (inlet - AMBIENT_TEMPERATURE_C) / 0.99 + AMBIENT_TEMPERATURE_C;
    const state = tick(soakedAt(soaked, hall(5, 5, [rack(2, 2, 0)])), log);
    return computeShareAt(state, 2, 2);
  };

  test.each([
    [27, 1],
    [34.9, 1],
    [38.5, 0.625],
    [42, 0.25],
    [60, 0.25],
  ])("of %s C leaves a rack %s of its compute", (inlet, share) => {
    expect(shareAt(inlet)).toBeCloseTo(share, 10);
  });
});

describe("the inlet of a rack", () => {
  test.each([
    { orientation: "north", x: 2, y: 1 },
    { orientation: "east", x: 3, y: 2 },
    { orientation: "south", x: 2, y: 3 },
    { orientation: "west", x: 1, y: 2 },
  ] as const)("oriented $orientation is ($x, $y)", ({ orientation, x, y }) => {
    const state = hall(5, 5, [{ x: 2, y: 2, tile: { type: "rack", orientation } }]);
    const marked = { ...state, temperatures: state.temperatures.map((_, i) => i) };

    expect(inletTemperatureAt(marked, 2, 2)).toBe(temperatureAt(marked, x, y));
  });

  test("with its inlet off the grid is the rack's own tile", () => {
    const state = after(50, hall(5, 5, [rack(2, 0)]));

    expect(inletTemperatureAt(state, 2, 0)).toBe(temperatureAt(state, 2, 0));
    expect(inletTemperatureAt(state, 2, 0)).toBeGreaterThan(AMBIENT_TEMPERATURE_C);
  });

  test("with its inlet against an obstruction is the rack's own tile", () => {
    // An obstruction stays at ambient for ever, so reading it would be free cold.
    const state = after(
      50,
      hall(5, 5, [rack(2, 2), { x: 2, y: 1, tile: { type: "obstruction" } }]),
    );

    expect(inletTemperatureAt(state, 2, 2)).toBe(temperatureAt(state, 2, 2));
  });
});

/** Every state from the first tick to the `ticks`th. */
const history = (
  ticks: number,
  start: SimulationState,
  inputs = log,
): SimulationState[] => {
  const states = [start];
  for (let i = 0; i < ticks; i += 1) states.push(tick(states[i]!, inputs));
  return states;
};

describe("throttling does not flap", () => {
  /**
   * Over a whole run from a cold start: the downstream rack starts throttling
   * once and never stops, its share only ever falls, and by the end it has
   * stopped moving. A rack alternating between states fails all three.
   */
  const expectSettled = (start: SimulationState, x: number, y: number) => {
    const states = history(1000, start);
    const throttled = states.map((state) => isThrottledAt(state, x, y));
    const shares = states.map((state) => computeShareAt(state, x, y));

    const changes = throttled.filter((now, i) => i > 0 && now !== throttled[i - 1]);
    expect(changes).toEqual([true]);
    const rises = shares.filter((now, i) => i > 0 && now > shares[i - 1]! + 1e-12);
    expect(rises).toEqual([]);
    const tail = shares.slice(-200);
    expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(1e-3);
  };

  // Around 80 kW the downstream inlet of this hall settles just past 35 C.
  test.each([78, 79, 80, 82, 85, 90, 120])(
    "with two %s kW racks nose-to-tail",
    (powerKw) => {
      expectSettled(noseToTail(powerKw), ...DOWNSTREAM);
    },
  );

  test("sits close to the threshold in the tightest of those layouts", () => {
    const state = after(1000, noseToTail(78));

    expect(inletTemperatureAt(state, ...DOWNSTREAM)).toBeGreaterThan(35);
    expect(inletTemperatureAt(state, ...DOWNSTREAM)).toBeLessThan(35.5);
  });

  test("when a rack breathes the very tile it heats", () => {
    // Boxed on its inlet and exhaust sides, the rack's own draw lands on its own inlet: the
    // tightest feedback the hall can make. 120 kW because of #10.
    const boxed = hall(3, 3, [
      rack(1, 1, 120),
      { x: 1, y: 0, tile: { type: "obstruction" } },
      { x: 1, y: 2, tile: { type: "obstruction" } },
    ]);

    expectSettled(boxed, 1, 1);
  });

  test("when a CRAH is working against the heat from the start", () => {
    // 120 kW because of #10.
    const cooled = hall(5, 5, [
      rack(2, 1, 120),
      rack(2, 3, 120),
      { x: 1, y: 2, tile: { type: "crah" } },
    ]);

    expectSettled(cooled, ...DOWNSTREAM);
  });

  test("and the throttle state round-trips mid-run", () => {
    const state = after(300, noseToTail());
    const restored: SimulationState = JSON.parse(JSON.stringify(state));

    expect(restored.computeShares).toEqual(state.computeShares);
    expect(after(100, restored)).toEqual(after(100, state));
  });
});
