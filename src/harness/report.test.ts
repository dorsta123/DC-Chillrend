import { describe, expect, test } from "vitest";
import { report } from "./report.js";
import type { Scenario } from "./scenario.js";

const floor = [".....", "..v..", "..C..", "....."];

const scenario: Scenario = {
  title: "one rack, two draws",
  ticks: 700,
  every: 300,
  watch: [
    { label: "inlet", x: 2, y: 2 },
    { label: "exhaust", x: 2, y: 0 },
  ],
  variants: [
    { name: "small", floor },
    { name: "large", floor, rackKw: 40 },
  ],
};

/** The lines of a section, from the line that starts it to the next blank one. */
const section = (text: string, start: string): string[] => {
  const lines = text.split("\n");
  const from = lines.findIndex((line) => line.startsWith(start));
  const to = lines.indexOf("", from);
  return lines.slice(from, to === -1 ? undefined : to);
};

/** A table row as its cells; columns are two or more spaces apart. */
const cells = (line: string): string[] => line.trim().split(/ {2,}/);

describe("a report", () => {
  const text = report(scenario);

  test("opens with the scenario and how long it ran", () => {
    expect(text.split("\n")[0]).toBe("one rack, two draws");
    expect(text).toContain("700 ticks (70 s)");
  });

  test("traces each variant over time, a column per watched tile and PUE", () => {
    const [, header, ...rows] = section(text, "== large");

    expect(cells(header!)).toEqual([
      "tick", "s", "inlet", "exhaust", "peak C", "band", "worst inlet",
      "d10s", "throttled", "compute", "IT kW", "facility kW", "PUE",
    ]);
    expect(rows.map((row) => cells(row)[0])).toEqual(["300", "600", "700"]);
  });

  test("compares the variants side by side at the level's checkpoints", () => {
    const [, header, ...rows] = section(text, "Comparison");

    expect(cells(header!)).toEqual([
      "variant", "racks", "peak@100", "peak@600", "peak@700", "d10s@600",
      "inlet", "PUE", "IT kW", "facility kW", "throttles", ">35 C", ">42 C",
      "moving until",
    ]);
    expect(rows.map((row) => cells(row)[0])).toEqual(["small", "large"]);
    expect(cells(rows[0]!)).toContain("never");
  });

  test("marks what comes after the longest SLA window as beyond a level", () => {
    const long = report({ ...scenario, ticks: 1800 }, { summaryOnly: true });
    const [, note, header] = section(long, "Comparison");

    expect(note).toContain("No level lasts past tick 1500");
    expect(cells(header!).filter((cell) => cell.startsWith("peak@"))).toEqual([
      "peak@100", "peak@600", "peak@900", "peak@1200", "peak@1500",
      "peak@1800 (beyond a level)",
    ]);
  });

  test("can leave the traces out, for the comparison alone", () => {
    const brief = report(scenario, { summaryOnly: true });

    expect(brief).toContain("Comparison");
    expect(brief).not.toContain("==");
  });

  test("shows a dash where there is no figure to give", () => {
    const empty = report({
      ...scenario,
      watch: [],
      variants: [{ name: "bare", floor: ["..."] }],
    });
    const [, , first] = section(empty, "== bare");

    expect(cells(first!).at(-1)).toBe("-");
  });
});
