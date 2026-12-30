import { describe, expect, test } from "vitest";
import { hallFrom } from "./scenario.js";

describe("a floor map", () => {
  test("is read into a hall, arrows pointing at each rack's inlet", () => {
    expect(hallFrom(["^>v<", "C#.."])).toEqual({
      width: 4,
      height: 2,
      placements: [
        { x: 0, y: 0, tile: { type: "rack", orientation: "north" } },
        { x: 1, y: 0, tile: { type: "rack", orientation: "east" } },
        { x: 2, y: 0, tile: { type: "rack", orientation: "south" } },
        { x: 3, y: 0, tile: { type: "rack", orientation: "west" } },
        { x: 0, y: 1, tile: { type: "crah" } },
        { x: 1, y: 1, tile: { type: "obstruction" } },
      ],
    });
  });

  test("gives every rack the stated draw, when one is stated", () => {
    expect(hallFrom(["^"], 20).placements).toEqual([
      { x: 0, y: 0, tile: { type: "rack", orientation: "north", powerKw: 20 } },
    ]);
  });

  test("rejects a glyph it does not know, naming the tile", () => {
    expect(() => hallFrom(["..", ".R"])).toThrow(/"R" at \(1, 1\)/);
  });

  test.each([[[]], [["..", "..."]]])("rejects the ragged or empty map %j", (floor) => {
    expect(() => hallFrom(floor)).toThrow(/floor/);
  });
});
