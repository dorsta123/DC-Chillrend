/**
 * How hot an uncooled 8x10 hall gets as it fills with 8 kW racks: the first
 * table of issue #10. The 80-rack floor is no playable layout (there is no room
 * for cooling); it is the ceiling of the model.
 */
import type { Scenario } from "../src/harness/scenario.js";

export default {
  title: "Rack count, no cooling",
  ticks: 1800,
  every: 100,
  watch: [
    { label: "centre", x: 3, y: 4 },
  ],
  variants: [
    {
      name: "1 rack",
      floor: [
        "........",
        "........",
        "........",
        "........",
        "...^....",
        "........",
        "........",
        "........",
        "........",
        "........",
      ],
    },
    {
      name: "4 racks",
      floor: [
        "........",
        "........",
        "........",
        "..^^^^..",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
      ],
    },
    {
      name: "16 racks",
      floor: [
        "........",
        "^^^^^^^^",
        "........",
        "........",
        "........",
        "........",
        "vvvvvvvv",
        "........",
        "........",
        "........",
      ],
    },
    {
      name: "40 racks",
      floor: [
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
        "........",
        "^^^^^^^^",
      ],
    },
    {
      name: "80 racks",
      floor: [
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
        "^^^^^^^^",
      ],
    },
  ],
} satisfies Scenario;
