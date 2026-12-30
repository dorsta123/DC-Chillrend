import { diffuse, relaxTowardAmbient } from "./temperature.js";
import type { InputLog, SimulationState } from "./types.js";

/**
 * The fixed timestep, ~10 Hz, decoupled from rendering (ADR-0005). Heat
 * equilibrates over time, so elapsed time is intrinsic to the subject.
 */
export const TICK_DURATION_SECONDS = 0.1;

/** Simulated seconds elapsed. Counted in whole ticks, so it never drifts. */
export const elapsedSeconds = (
  state: Pick<SimulationState, "elapsedTicks">,
): number => state.elapsedTicks * TICK_DURATION_SECONDS;

/**
 * Advance the hall by one fixed timestep. A pure function of state plus the
 * input log: the same pair always yields the same next state, which is what
 * makes a recorded session replayable (ADR-0005).
 *
 * The steps run in the order given by `docs/DECISIONS.md` section 6. So far
 * the field diffuses (step 3) and relaxes toward ambient (step 4); rack heat
 * and CRAH cooling (steps 1 and 2) belong ahead of them, inlet temperature,
 * throttling and power (steps 5 to 7) after.
 */
export const tick = (state: SimulationState, log: InputLog): SimulationState => {
  if (log.seed !== state.seed) {
    throw new Error(
      `this log has seed ${log.seed}, but the state was started with seed ${state.seed}`,
    );
  }
  const diffused = diffuse(state, state.tiles, state.temperatures);
  const temperatures = relaxTowardAmbient(diffused);
  return { ...state, temperatures, elapsedTicks: state.elapsedTicks + 1 };
};
