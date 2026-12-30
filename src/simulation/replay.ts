import { createInputLog } from "./input-log.js";
import { createSimulation } from "./create-simulation.js";
import { tick } from "./tick.js";
import type { InputLog, SimulationConfig, SimulationState } from "./types.js";

/**
 * Reconstruct an attempt: the hall laid out per `config`, advanced `ticks`
 * ticks under `log` (ADR-0005). The log records what the player did, not how
 * long they watched, so the number of ticks has to be supplied. Inputs stamped
 * `ticks` or later have not happened yet, which lets a viewer stop anywhere.
 *
 * A log that was stored or uploaded has not been through `createInputLog`, so it
 * is put through it here: out of order events would replay as a different
 * session without complaint.
 */
export const replay = (
  config: SimulationConfig,
  log: InputLog,
  ticks: number,
): SimulationState => {
  if (!Number.isInteger(ticks) || ticks < 0) {
    throw new RangeError(`cannot replay ${ticks} ticks`);
  }
  const checked = createInputLog(log.seed, log.events);
  let state = createSimulation(config, checked);
  for (let i = 0; i < ticks; i += 1) state = tick(state, checked);
  return state;
};
