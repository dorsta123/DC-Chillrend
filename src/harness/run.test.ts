import { describe, expect, test } from "vitest";
import {
  createInputLog,
  createSimulation,
  inletTemperatureAt,
  temperatureAt,
  tick,
} from "../simulation/index.js";
import { runScenario } from "./run.js";
import { hallFrom, type Scenario } from "./scenario.js";

const floor = [".....", "..v..", "..C..", "....."];

const scenario = (overrides: Partial<Scenario> = {}): Scenario => ({
  title: "one rack",
  ticks: 250,
  every: 100,
  watch: [
    { label: "inlet", x: 2, y: 2 },
    { label: "exhaust", x: 2, y: 0 },
  ],
  variants: [{ name: "base", floor }],
  ...overrides,
});

/** The same hall driven straight through the public surface. */
const hallAfter = (ticks: number) => {
  const log = createInputLog(1);
  let state = createSimulation(hallFrom(floor), log);
  for (let i = 0; i < ticks; i += 1) state = tick(state, log);
  return state;
};

describe("running a scenario", () => {
  test("samples every interval and on the last tick", () => {
    const [run] = runScenario(scenario());

    expect(run!.samples.map((sample) => sample.tick)).toEqual([100, 200, 250]);
  });

  test("reads what the simulation itself reports at that tick", () => {
    const [run] = runScenario(scenario());
    const state = hallAfter(200);
    const sample = run!.samples[1]!;

    expect(sample.watchedC).toEqual([
      temperatureAt(state, 2, 2),
      temperatureAt(state, 2, 0),
    ]);
    expect(sample.peakC).toBe(Math.max(...state.temperatures));
    expect(sample.hottestInletC).toBe(inletTemperatureAt(state, 2, 1));
    expect(sample.itKw).toBe(state.itPowerKw);
    expect(sample.facilityKw).toBe(state.facilityPowerKw);
    expect(sample.pue).toBe(state.pue);
  });

  test("measures change as the most any tile moved in the last 10 s", () => {
    const [run] = runScenario(scenario());
    const now = hallAfter(200);
    const before = hallAfter(100);

    expect(run!.samples[1]!.changeC).toBe(
      Math.max(
        ...now.temperatures.map((c, i) => Math.abs(c - before.temperatures[i]!)),
      ),
    );
  });

  test("notes the last tick at which the hall was still visibly moving", () => {
    const [run] = runScenario(scenario({ ticks: 3000 }));
    const movedOver10s = (t: number) => {
      const now = hallAfter(t);
      const before = hallAfter(t - 100);
      return Math.max(
        ...now.temperatures.map((c, i) => Math.abs(c - before.temperatures[i]!)),
      );
    };
    const last = run!.movingUntilTick!;

    expect(movedOver10s(last)).toBeGreaterThanOrEqual(0.1);
    expect(movedOver10s(last + 1)).toBeLessThan(0.1);
  });

  test("notes when a rack first throttles and the hall first turns critical", () => {
    // 200 kW in one tile: far past anything a level holds, so both happen. It
    // compensates for the untuned thermal model (#10).
    const [run] = runScenario(
      scenario({ variants: [{ name: "furnace", floor: ["...", ".v.", "..."], rackKw: 200 }], watch: [] }),
    );

    expect(run!.firstThrottledTick).toBeGreaterThan(0);
    expect(run!.firstThrottlingBandTick).toBeGreaterThan(0);
    expect(run!.firstCriticalTick).toBeGreaterThan(run!.firstThrottlingBandTick!);
    expect(run!.samples.at(-1)!.racksThrottled).toBe(1);
    expect(run!.samples.at(-1)!.computeShare).toBeLessThan(1);
  });

  test("says never, not zero, for what did not happen", () => {
    const [run] = runScenario(scenario());

    expect(run!.firstThrottledTick).toBeNull();
    expect(run!.firstThrottlingBandTick).toBeNull();
    expect(run!.firstCriticalTick).toBeNull();
  });

  test("runs every variant, keeping the order of the file", () => {
    const runs = runScenario(
      scenario({
        variants: [
          { name: "8 kW", floor },
          { name: "40 kW", floor, rackKw: 40 },
        ],
      }),
    );

    expect(runs.map((run) => run.name)).toEqual(["8 kW", "40 kW"]);
    expect(runs[1]!.samples.at(-1)!.itKw).toBe(40);
  });

  test.each([
    { ticks: 0 },
    { every: 0 },
    { every: 2.5 },
    { variants: [] },
  ])("refuses a scenario with %j", (bad) => {
    expect(() => runScenario(scenario(bad))).toThrow(RangeError);
  });
});
