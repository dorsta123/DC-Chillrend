import { applyInputs } from "./apply-inputs.js";
import { addCrahCooling } from "./cooling.js";
import { addRackHeat } from "./heat.js";
import { accountPower } from "./power.js";
import { diffuse, relaxTowardAmbient } from "./temperature.js";
import { throttleRacks } from "./throttle.js";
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
 * One stage of a tick: the hall before, the hall after. Every stage takes the
 * log, because reading the player's inputs is itself a stage; the stages that
 * only move heat around ignore it.
 */
type Step = (state: SimulationState, log: InputLog) => SimulationState;

const withTemperatures = (
  state: SimulationState,
  temperatures: readonly number[],
): SimulationState => ({ ...state, temperatures });

/**
 * The stages of a tick, in the order `docs/DECISIONS.md` section 6 fixes. The
 * order is the physics: heat is produced, then cooling fights it, then the
 * field spreads what is left, and only then does anything read a temperature.
 * Shuffling these lines changes the simulation.
 *
 * The player's inputs come ahead of the physics, so equipment placed on tick N
 * takes part in tick N, and the account of power is taken last, once
 * throttling has settled what every rack is drawing.
 */
const STEPS: readonly Step[] = [
  // The inputs stamped with this tick take effect
  applyInputs,
  // 1. Each rack adds heat to its exhaust tile, scaled by current power draw
  (state) => withTemperatures(state, addRackHeat(state)),
  // 2. Each CRAH injects cold into nearby tiles, falling off with distance
  (state) => ({ ...state, ...addCrahCooling(state) }),
  // 3. Temperature diffuses toward the four-neighbour average
  (state) => withTemperatures(state, diffuse(state, state.tiles, state.temperatures)),
  // 4. Slow relaxation toward ambient
  (state) => withTemperatures(state, relaxTowardAmbient(state.temperatures)),
  // 5 and 6. Each rack reads its inlet, and one over threshold throttles
  (state) => ({ ...state, computeShares: throttleRacks(state) }),
  // 7. Power is accounted: IT, then cooling and overhead on top, then PUE
  (state) => ({ ...state, ...accountPower(state) }),
];

/**
 * Advance the hall by one fixed timestep. A pure function of state plus the
 * input log: the same pair always yields the same next state, which is what
 * makes a recorded session replayable (ADR-0005).
 */
export const tick = (state: SimulationState, log: InputLog): SimulationState => {
  if (log.seed !== state.seed) {
    throw new Error(
      `this log has seed ${log.seed}, but the state was started with seed ${state.seed}`,
    );
  }

  const settled = STEPS.reduce((hall, step) => step(hall, log), state);
  return { ...settled, elapsedTicks: settled.elapsedTicks + 1 };
};
