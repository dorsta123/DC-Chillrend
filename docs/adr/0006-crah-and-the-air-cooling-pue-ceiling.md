# Cooling units are CRAHs, and PUE tiers split at the air-cooling ceiling

The placeable cooling unit is a CRAH - a fan and a chilled-water coil, with no
refrigeration of its own - rather than a CRAC, which is a self-contained unit
with its own compressor. CRAH is the term for facilities at the scale this game
depicts, and the chilled-water infrastructure it implies is what makes the later
direct-to-chip liquid cooling unlock a coherent progression rather than an
unrelated technology swap.

## Considered Options

CRAC was chosen provisionally, on the reasoning that the game models a
self-contained box placed on a tile with no plant behind it. That was reversed:
CRAC is correct for small rooms and edge sites, while chilled water is the norm
from roughly 5 MW upward, and the game's halls and PUE labels both sit well
above that line. The chilled-water plant is simply not modelled - its energy is
carried in the facility overhead term that PUE already includes, so nothing
extra has to be simulated.

Note that CRAH is not automatically more efficient than CRAC. The efficiency
advantage comes from concentrating heat rejection in one large central plant
that can be tuned and paired with economisers, not from the unit itself.

## Consequences

- An earlier claim that PUE 1.15 requires CRAH turned out to be wrong, and
  checking it exposed a tuning error: chilled-water systems are typically cited
  at PUE 1.2-1.4, so the original 1.15 three-star threshold was unreachable for
  any realistic air-cooled hall. Published hyperscaler figures near 1.04-1.09
  come from custom designs, evaporative cooling and aggressive free cooling, not
  from the choice of air handler.
- Star thresholds are therefore split. Air-cooled levels top out at 1.25 for
  three stars; sub-1.10 is reserved for liquid-cooled levels, where air
  physically cannot compete. This gives the density cliff a second payoff beyond
  raw capacity: it unlocks an efficiency tier, not just more cooling.
- The thresholds look arbitrary without this reasoning, which is the main reason
  this decision is recorded at all.
