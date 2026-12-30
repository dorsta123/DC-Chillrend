/**
 * Sixteen 8 kW racks in two rows exhausting toward each other, with CRAHs added
 * one at a time: the second table of issue #10. Adding cooling should improve
 * PUE on a hall that needs it.
 */
import type { Scenario } from "../src/harness/scenario.js";

export default {
  title: "CRAH count, 16 racks in two hot-aisle rows",
  ticks: 2000,
  every: 100,
  watch: [
    { label: "inlet", x: 3, y: 0 },
    { label: "exhaust", x: 3, y: 2 },
    { label: "mid aisle", x: 3, y: 3 },
  ],
  variants: [
    {
      name: "0 CRAHs",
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
      name: "1 CRAH",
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
        "C.......",
      ],
    },
    {
      name: "2 CRAHs",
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
        "C.C.....",
      ],
    },
    {
      name: "3 CRAHs",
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
        "C.C.C...",
      ],
    },
    {
      name: "4 CRAHs",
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
        "C.C.CC..",
      ],
    },
    {
      name: "5 CRAHs",
      floor: [
        "C.......",
        "^^^^^^^^",
        "........",
        "........",
        "........",
        "........",
        "vvvvvvvv",
        "........",
        "........",
        "C.C.CC..",
      ],
    },
    {
      name: "6 CRAHs",
      floor: [
        "C.C.....",
        "^^^^^^^^",
        "........",
        "........",
        "........",
        "........",
        "vvvvvvvv",
        "........",
        "........",
        "C.C.CC..",
      ],
    },
  ],
} satisfies Scenario;
