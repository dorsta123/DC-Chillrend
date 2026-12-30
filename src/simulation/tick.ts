import { addRackHeat } from "./heat.js";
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
 * Today it only advances time. Each later behaviour - heat, diffusion, cooling,
 * throttling, power - is added here as one more step, in the order given by
 * `docs/DECISIONS.md` section 6.
 */
export const tick = (state: SimulationState, log: InputLog): SimulationState => {
  if (log.seed !== state.seed) {
    throw new Error(
      `this log has seed ${log.seed}, but the state was started with seed ${state.seed}`,
    );
  }
  return {
    ...state,
    temperatures: addRackHeat(state),
    elapsedTicks: state.elapsedTicks + 1,
  };
};
