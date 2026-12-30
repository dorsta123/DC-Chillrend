/**
 * A scenario's runs as plain text: a comparison of the variants, then each one
 * traced over time. The same scenario on the same model always prints the same
 * text, so two reports can be diffed to see what a tuning change did.
 */
import {
  ashraeBand,
  CRITICAL_TEMPERATURE_C,
  elapsedSeconds,
  THROTTLE_THRESHOLD_C,
} from "../simulation/index.js";
import { runScenario, type Run, type Sample } from "./run.js";
import type { Scenario } from "./scenario.js";

/**
 * 10 s in, then the close of each level's SLA window, L1 to L4: 60, 90, 120 and
 * 150 s (`docs/DECISIONS.md` section 2). Whether the hall has done anything by
 * then is the question issue #10 asks.
 */
const CHECKPOINT_TICKS = [100, 600, 900, 1200, 1500];

/** The longest SLA window. Nothing after it happens while a player is playing. */
const LONGEST_WINDOW_TICKS = 1500;

/** The shortest and longest windows, where the comparison also says how fast things move. */
const CHANGE_TICKS = [600, LONGEST_WINDOW_TICKS];

const celsius = (value: number | null): string =>
  value === null ? "-" : value.toFixed(1);

const ratio = (value: number | null): string =>
  value === null ? "-" : value.toFixed(3);

const tickOrNever = (value: number | null): string =>
  value === null ? "never" : String(value);

/** Columns two spaces apart, the first aligned left and the rest right. */
const table = (rows: readonly (readonly string[])[]): string[] => {
  const widths = rows[0]!.map((_, column) =>
    Math.max(...rows.map((row) => row[column]!.length)),
  );
  return rows.map((row) =>
    row
      .map((cell, column) =>
        column === 0 ? cell.padEnd(widths[column]!) : cell.padStart(widths[column]!),
      )
      .join("  ")
      .trimEnd(),
  );
};

const comparison = (runs: readonly Run[], ticks: number): string[] => {
  const peakTicks = [...CHECKPOINT_TICKS.filter((t) => t < ticks), ticks];
  const changeTicks = CHANGE_TICKS.filter((t) => t <= ticks);
  const at = (run: Run, tick: number): Sample =>
    run.checkpoints.find((sample) => sample.tick === tick)!;

  return table([
    [
      "variant",
      "racks",
      ...peakTicks.map((t) =>
        t > LONGEST_WINDOW_TICKS ? `peak@${t} (beyond a level)` : `peak@${t}`,
      ),
      ...changeTicks.map((t) => `d10s@${t}`),
      "inlet",
      "PUE",
      "IT kW",
      "facility kW",
      "throttles",
      `>${THROTTLE_THRESHOLD_C} C`,
      `>${CRITICAL_TEMPERATURE_C} C`,
      "moving until",
    ],
    ...runs.map((run) => {
      const end = at(run, ticks);
      return [
        run.name,
        String(run.racks),
        ...peakTicks.map((t) => celsius(at(run, t).peakC)),
        ...changeTicks.map((t) => at(run, t).changeC.toFixed(2)),
        celsius(end.hottestInletC),
        ratio(end.pue),
        end.itKw.toFixed(1),
        end.facilityKw.toFixed(1),
        tickOrNever(run.firstThrottledTick),
        tickOrNever(run.firstThrottlingBandTick),
        tickOrNever(run.firstCriticalTick),
        tickOrNever(run.movingUntilTick),
      ];
    }),
  ]);
};

const trace = (run: Run, scenario: Scenario): string[] =>
  table([
    [
      "tick",
      "s",
      ...scenario.watch.map(({ label }) => label),
      "peak C",
      "band",
      "worst inlet",
      "d10s",
      "throttled",
      "compute",
      "IT kW",
      "facility kW",
      "PUE",
    ],
    ...run.samples.map((sample) => [
      String(sample.tick),
      elapsedSeconds({ elapsedTicks: sample.tick }).toFixed(1),
      ...sample.watchedC.map(celsius),
      celsius(sample.peakC),
      ashraeBand(sample.peakC),
      celsius(sample.hottestInletC),
      sample.changeC.toFixed(2),
      `${sample.racksThrottled}/${run.racks}`,
      sample.computeShare === null
        ? "-"
        : `${(sample.computeShare * 100).toFixed(0)}%`,
      sample.itKw.toFixed(1),
      sample.facilityKw.toFixed(1),
      ratio(sample.pue),
    ]),
  ]);

export interface ReportOptions {
  /** The comparison alone, without the traces over time. */
  readonly summaryOnly?: boolean;
}

/** Run a scenario and describe what happened. */
export const report = (
  scenario: Scenario,
  { summaryOnly = false }: ReportOptions = {},
): string => {
  const { ticks } = scenario;
  const runs = runScenario(scenario, [...CHECKPOINT_TICKS, ticks]);
  const seconds = elapsedSeconds({ elapsedTicks: ticks });

  const sections = [
    [
      scenario.title,
      `${ticks} ticks (${seconds} s). Temperatures in C. d10s: the most any tile moved in the preceding 10 s.`,
    ],
    [
      "Comparison (inlet, PUE and kW at the end of the run; throttles, >35 C, >42 C: the first tick it happened)",
      ...(ticks > LONGEST_WINDOW_TICKS
        ? [
            `No level lasts past tick ${LONGEST_WINDOW_TICKS}. Later figures are there to show where the hall settles.`,
          ]
        : []),
      ...comparison(runs, ticks),
    ],
    ...(summaryOnly
      ? []
      : runs.map((run) => [`== ${run.name}`, ...trace(run, scenario)])),
  ];
  return `${sections.map((lines) => lines.join("\n")).join("\n\n")}\n`;
};
