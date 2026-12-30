import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import { report } from "./report.js";
import type { Scenario } from "./scenario.js";

const root = fileURLToPath(new URL("../..", import.meta.url));
const scenarios = fileURLToPath(new URL("../../scenarios/", import.meta.url));

/** The flags of `npm run scenario`, so this runs what a person would. */
const nodeArgs = [
  "--experimental-strip-types",
  "--disable-warning=ExperimentalWarning",
  "--import",
  "./src/harness/register-ts.mjs",
  "src/harness/cli.ts",
];

const run = (...args: string[]) =>
  spawnSync(process.execPath, [...nodeArgs, ...args], {
    cwd: root,
    encoding: "utf8",
  });

const files = readdirSync(scenarios).filter((name) => name.endsWith(".ts"));

const load = async (name: string): Promise<Scenario> =>
  (await import(pathToFileURL(`${scenarios}${name}`).href)).default;

describe("the command line", () => {
  test("is what npm run scenario runs", () => {
    const listed = execFileSync(
      process.execPath,
      ["-p", "require('./package.json').scripts.scenario"],
      { cwd: root, encoding: "utf8" },
    );

    expect(listed.trim()).toBe(`node ${nodeArgs.join(" ")}`);
  });

  test("prints the report of a scenario file, in plain Node", async () => {
    const result = run("scenarios/rack-count.ts");

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(report(await load("rack-count.ts")));
  });

  test("takes a different length and interval than the file's", async () => {
    const result = run("scenarios/rack-count.ts", "--ticks", "30", "--every=1");
    const scenario = await load("rack-count.ts");

    expect(result.stdout).toBe(report({ ...scenario, ticks: 30, every: 1 }));
  });

  test("can print the comparison alone", async () => {
    const result = run("scenarios/rack-count.ts", "--summary");

    expect(result.stdout).toBe(
      report(await load("rack-count.ts"), { summaryOnly: true }),
    );
  });

  test.each([
    [[], /usage/],
    [["scenarios/no-such.ts"], /no-such/],
    [["scenarios/rack-count.ts", "--ticks", "soon"], /ticks/],
    [["scenarios/rack-count.ts", "--tick", "5"], /--tick/],
  ])("fails with a message, not a stack trace, given %j", (args, message) => {
    const result = run(...args);

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(message);
    expect(result.stderr).not.toContain("    at ");
  });
});

test.each(files)("the committed scenario %s runs", async (name) => {
  const scenario = await load(name);

  expect(() =>
    report({ ...scenario, ticks: 1 }, { summaryOnly: true }),
  ).not.toThrow();
});
