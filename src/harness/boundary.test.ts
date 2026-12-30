import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

/**
 * The harness consumes the simulation as the interface will (ADR-0009): through
 * its public surface only, so that it cannot come to depend on how it works.
 */
const directories = ["./", "../../scenarios/"].map((path) =>
  fileURLToPath(new URL(path, import.meta.url)),
);

test("the harness and scenarios reach the simulation only through its index", () => {
  const reached = directories.flatMap((directory) =>
    readdirSync(directory)
      .filter((name) => name.endsWith(".ts"))
      .flatMap((name) =>
        [...readFileSync(directory + name, "utf8").matchAll(/["']([^"'\n]*\/simulation\/[^"'\n]*)["']/g)].map(
          (match) => match[1]!,
        ),
      ),
  );

  expect(reached.length).toBeGreaterThan(0);
  expect(new Set(reached)).toEqual(new Set(["../simulation/index.js"]));
});
