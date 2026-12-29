# Cooling emits cold air rather than removing heat at a distance

CRAHs inject cold into surrounding tiles, which then diffuses, instead of acting
as a heat sink that subtracts from nearby tiles directly. Both are cheap to
implement and either would make orientation matter, since racks exhaust
directionally regardless; cold air that propagates was chosen because it teaches
that air is a fluid whose reach depends on distance and layout, rather than
presenting cooling as action at a distance.

## Consequences

- Opens the door to a raised-floor plenum later, where perforated tiles become
  a separate placement decision.
- Cooling power draw scales superlinearly with heat removed, following fan laws.
  This is what makes PUE respond to layout rather than merely to how many units
  were placed, and it is the single most load-bearing line in the model.
