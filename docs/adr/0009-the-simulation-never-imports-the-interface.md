# The simulation never imports the interface

The simulation is a plain module with no knowledge that Svelte exists. After
each tick, one thin adapter copies a handful of values into reactive state; the
interface sends input back only as events. The simpler alternative was to store
game state in Svelte's reactive state and mutate it from the tick, which needs no
plumbing at all but makes the simulation require a browser to run.

That alternative was rejected because it breaks ADR-0005 on its first day. A
simulation that imports the UI cannot be run in Node, cannot be driven headlessly
over a thousand levels to check they are solvable, and cannot replay a recorded
session outside the game - which is the instrumentation this project exists to
produce.

The copy is cheap because the interface needs far less than the simulation
holds: four stats values and an equipment list, not 80 temperatures, energy
accumulators, per-rack throttle state or the event history.

## Consequences

- Tests run in Node in milliseconds, with no browser and no DOM.
- Level solvability can be verified in CI by running the simulation directly.
- Replacing the UI framework costs nothing, since the simulation never knew
  which one was in use.
- The simulation runs on the main thread, not in a Web Worker. 80 cells at 10 Hz
  is a few thousand floating-point operations per tick - microseconds against a
  16 ms frame - so there is no performance problem to solve, and a worker would
  add an async boundary, COOP/COEP headers and cross-thread ordering to the
  replay model. A fixed-timestep accumulator already absorbs main-thread jitter:
  when a tick runs late, two run next frame, and because the timestep is fixed
  the result is unchanged.
- Because the simulation is pure and free of DOM and ambient timing, moving it
  into a worker later is a contained change. The feature that would justify it is
  visible fast-forward - previewing 60 seconds of heat in 200 ms, which is a
  strong teaching device for a slow process - not frame rate.
