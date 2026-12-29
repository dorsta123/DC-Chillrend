# The simulation is deterministic and ticks continuously

The simulation runs on a fixed timestep of roughly 10 Hz, decoupled from
rendering, and is a pure function of state plus an ordered input log with an
explicit seed. A turn-based model would have been simpler for a puzzle game, but
heat equilibrates over time - a rack does not snap to temperature - so elapsed
time is intrinsic to the subject rather than a concession to pacing.

## Consequences

- Determinism exists primarily for playtest replay, not for gameplay: any
  session can be reconstructed exactly from its event log, which makes "watch
  the frame where eleven players made the same mistake" possible.
- Simulation state is flat, serializable data with no class instances or
  internal references, so persistence and replay stay nearly free.
- The simulation knows nothing about levels, stars, scores or winning. Those
  live behind three seams - objective, demand and level config - and nowhere
  else. No entity-component system, no plugin architecture, no renderer
  abstraction.
