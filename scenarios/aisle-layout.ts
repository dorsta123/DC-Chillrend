/**
 * The same sixteen racks and four CRAHs, turned two ways: back to back around a
 * shared hot aisle (row 4), or both rows oriented north so that the lower row
 * breathes the upper row's exhaust, in row 4. Racks are in rows 3 and 5 (from
 * 0 at the top); the watched tiles are column 3 either side of them.
 */
import type { Scenario } from "../src/harness/scenario.js";

export default {
  title: "Hot aisle against recirculation",
  ticks: 1800,
  every: 100,
  watch: [
    { label: "row 2", x: 3, y: 2 },
    { label: "row 4", x: 3, y: 4 },
    { label: "row 6", x: 3, y: 6 },
  ],
  variants: [
    {
      name: "hot aisle",
      floor: [
        "........",
        "..C..C..",
        "........",
        "^^^^^^^^",
        "........",
        "vvvvvvvv",
        "........",
        "..C..C..",
        "........",
        "........",
      ],
    },
    {
      name: "recirculating",
      floor: [
        "........",
        "..C..C..",
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
        "........",
        "..C..C..",
        "........",
        "........",
      ],
    },
    {
      name: "hot aisle, no CRAH",
      floor: [
        "........",
        "........",
        "........",
        "^^^^^^^^",
        "........",
        "vvvvvvvv",
        "........",
        "........",
        "........",
        "........",
      ],
    },
    {
      name: "recirculating, no CRAH",
      floor: [
        "........",
        "........",
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
        "........",
        "........",
        "........",
        "........",
      ],
    },
  ],
} satisfies Scenario;
