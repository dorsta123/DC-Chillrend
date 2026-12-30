/**
 * Drives the simulation through a scenario and keeps what a person tuning the
 * thermal model would want to look at. A consumer of the simulation like any
 * other: it sees only the public surface (ADR-0009).
 */
import {
  ashraeBand,
  createInputLog,
  createSimulation,
  inletTemperatureAt,
  isThrottledAt,
  computeShareAt,
  temperatureAt,
  tick,
  type SimulationState,
} from "../simulation/index.js";
import { hallFrom, type Scenario, type Variant, type Watch } from "./scenario.js";

/** 10 s of ticks: the span over which "is it still changing" is judged. */
export const CHANGE_WINDOW_TICKS = 100;

/** The least movement over that span a player could see on a one-decimal read. */
export const VISIBLE_CHANGE_C = 0.1;

/** The hall as it stood after `tick` ticks. */
export interface Sample {
  readonly tick: number;
  /** In the order of the scenario's `watch`. */
  readonly watchedC: readonly number[];
  readonly peakC: number;
  /** The air the worst-placed rack is drawing in. Null with no racks. */
  readonly hottestInletC: number | null;
  /**
   * The most any tile moved over the last `CHANGE_WINDOW_TICKS`, or since the
   * start when the run is younger than that.
   */
  readonly changeC: number;
  readonly racksThrottled: number;
  /** Mean compute share of the racks, 1 being all of them unthrottled. */
  readonly computeShare: number | null;
  readonly itKw: number;
  readonly facilityKw: number;
  readonly pue: number | null;
}

export interface Run {
  readonly name: string;
  readonly racks: number;
  readonly samples: readonly Sample[];
  /** Samples at the ticks asked for, whatever the sampling interval. */
  readonly checkpoints: readonly Sample[];
  /** The first tick after which any rack was throttled, or null for never. */
  readonly firstThrottledTick: number | null;
  /** The first tick after which any tile was in the throttling band or hotter. */
  readonly firstThrottlingBandTick: number | null;
  readonly firstCriticalTick: number | null;
  /**
   * The last tick at which some tile had moved `VISIBLE_CHANGE_C` over the
   * window before it. Null if that never happened.
   */
  readonly movingUntilTick: number | null;
}

const assertCount = (value: number, what: string): void => {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${what} must be a whole number of at least 1, got ${value}`);
  }
};

const rackTiles = (state: SimulationState): { x: number; y: number }[] =>
  state.tiles.flatMap((tile, index) =>
    tile.type === "rack"
      ? [{ x: index % state.width, y: Math.floor(index / state.width) }]
      : [],
  );

const sampleOf = (
  state: SimulationState,
  earlier: readonly number[],
  watch: readonly Watch[],
): Sample => {
  const racks = rackTiles(state);
  const shares = racks.map(({ x, y }) => computeShareAt(state, x, y));
  return {
    tick: state.elapsedTicks,
    watchedC: watch.map(({ x, y }) => temperatureAt(state, x, y)),
    peakC: Math.max(...state.temperatures),
    hottestInletC:
      racks.length === 0
        ? null
        : Math.max(...racks.map(({ x, y }) => inletTemperatureAt(state, x, y))),
    changeC: Math.max(
      ...state.temperatures.map((c, i) => Math.abs(c - earlier[i]!)),
    ),
    racksThrottled: racks.filter(({ x, y }) => isThrottledAt(state, x, y)).length,
    computeShare:
      racks.length === 0
        ? null
        : shares.reduce((sum, share) => sum + share, 0) / racks.length,
    itKw: state.itPowerKw,
    facilityKw: state.facilityPowerKw,
    pue: state.pue,
  };
};

const runVariant = (
  variant: Variant,
  scenario: Scenario,
  checkpointTicks: ReadonlySet<number>,
): Run => {
  const log = createInputLog(1);
  let state = createSimulation(hallFrom(variant.floor, variant.rackKw), log);
  const racks = rackTiles(state).length;

  const samples: Sample[] = [];
  const checkpoints: Sample[] = [];
  // The fields of the last window, oldest first.
  const recent: (readonly number[])[] = [state.temperatures];
  let firstThrottledTick: number | null = null;
  let firstThrottlingBandTick: number | null = null;
  let firstCriticalTick: number | null = null;
  let movingUntilTick: number | null = null;

  while (state.elapsedTicks < scenario.ticks) {
    state = tick(state, log);
    const now = state.elapsedTicks;
    const sample = sampleOf(state, recent[0]!, scenario.watch);

    const band = ashraeBand(sample.peakC);
    if (sample.racksThrottled > 0) firstThrottledTick ??= now;
    if (band === "throttling" || band === "critical") firstThrottlingBandTick ??= now;
    if (band === "critical") firstCriticalTick ??= now;
    if (sample.changeC >= VISIBLE_CHANGE_C) movingUntilTick = now;

    if (now % scenario.every === 0 || now === scenario.ticks) samples.push(sample);
    if (checkpointTicks.has(now)) checkpoints.push(sample);

    recent.push(state.temperatures);
    if (recent.length > CHANGE_WINDOW_TICKS) recent.shift();
  }

  return {
    name: variant.name,
    racks,
    samples,
    checkpoints,
    firstThrottledTick,
    firstThrottlingBandTick,
    firstCriticalTick,
    movingUntilTick,
  };
};

/** Every variant of a scenario, run for the same length of time. */
export const runScenario = (
  scenario: Scenario,
  checkpointTicks: readonly number[] = [],
): Run[] => {
  assertCount(scenario.ticks, "ticks");
  assertCount(scenario.every, "every");
  if (scenario.variants.length === 0) {
    throw new RangeError("a scenario needs at least one variant");
  }
  const wanted = new Set(checkpointTicks);
  return scenario.variants.map((variant) => runVariant(variant, scenario, wanted));
};
