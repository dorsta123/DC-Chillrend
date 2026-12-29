# PUE grades a level, it does not gate it

A level is passed by meeting its compute commitment without any rack inlet
exceeding the temperature limit; PUE then awards one to three stars. PUE is
deliberately not the pass condition, because gating progress on a metric the
player has not been taught yet is the same learning cliff this project exists to
avoid.

## Considered Options

Eight scoring schemes were weighed, including profit (needs an economy and a
time dimension), time-to-complete (rewards haste and punishes deliberation in a
game about spatial reasoning), multi-axis stars (players stop knowing what they
are optimising) and leaderboards (needs a backend, and converts players from
learning to exploiting). Compute-per-watt remains a fallback if PUE's
lower-is-better inversion confuses playtesters, and a designer's-par comparison
is held as a cheap replay driver.

## Consequences

- The two metrics protect each other: PUE alone is gameable, since adding IT
  load improves the ratio, and the thermal gate blocks that exploit. Throttling
  shrinks IT power in turn, so overheating damages PUE as well as output.
- Three stars is designed to be unreachable without applying the level's
  specific lesson, which makes the per-level star distribution a direct
  measurement of whether the teaching landed.
- Star thresholds are absolute and labelled with real-world referents, so the
  score readout itself carries the domain lesson. The thresholds were later
  retuned and split between air-cooled and liquid-cooled tiers; see ADR-0006.
