import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

/**
 * ADR-0009: the simulation never imports the interface. Enforced here rather
 * than by convention, because the cost of breaking it is not felt until the day
 * the simulation can no longer be run headlessly over a thousand levels.
 */
const moduleRoot = fileURLToPath(new URL(".", import.meta.url));

const sourceFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });

const importSpecifiers = (source: string): string[] =>
  [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(
    (match) => match[1]!,
  );

test("the simulation imports nothing from outside itself", () => {
  const foreign = sourceFiles(moduleRoot).flatMap((path) =>
    importSpecifiers(readFileSync(path, "utf8"))
      .filter((specifier) => !specifier.startsWith("./"))
      .map((specifier) => `${path} imports ${specifier}`),
  );

  expect(foreign).toEqual([]);
});

test("the simulation has source files to check", () => {
  expect(sourceFiles(moduleRoot).length).toBeGreaterThan(0);
});

test("the simulation is tested with no DOM present", () => {
  // Guards the vitest environment as much as the module: the point of ADR-0009
  // is that these tests run in Node, with no browser and no DOM.
  expect("document" in globalThis).toBe(false);
});
