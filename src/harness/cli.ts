/** `npm run scenario -- <file>`: run a scenario file and print its report. */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { report } from "./report.js";
import type { Scenario } from "./scenario.js";

const USAGE =
  "usage: npm run scenario -- <scenario.ts> [--ticks N] [--every N] [--summary]";

const main = async (): Promise<string> => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      ticks: { type: "string" },
      every: { type: "string" },
      summary: { type: "boolean" },
    },
  });
  const [file, ...extra] = positionals;
  if (file === undefined || extra.length > 0) throw new Error(USAGE);

  const module = (await import(pathToFileURL(resolve(file)).href)) as {
    default: Scenario;
  };
  const scenario: Scenario = {
    ...module.default,
    ...(values.ticks === undefined ? {} : { ticks: Number(values.ticks) }),
    ...(values.every === undefined ? {} : { every: Number(values.every) }),
  };
  return report(scenario, { summaryOnly: values.summary ?? false });
};

try {
  process.stdout.write(await main());
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
