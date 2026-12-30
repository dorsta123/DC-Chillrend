import type { InputEvent, InputLog } from "./types.js";

/**
 * An input log with an explicit seed and its events in tick order. Ordering is
 * checked once here rather than on every tick, so the rest of the simulation
 * can take it as given.
 */
export const createInputLog = (
  seed: number,
  events: readonly InputEvent[] = [],
): InputLog => {
  if (!Number.isInteger(seed)) {
    throw new TypeError(`seed must be an integer, got ${seed}`);
  }
  events.forEach((event, index) => {
    const previous = events[index - 1];
    if (previous !== undefined && event.at < previous.at) {
      throw new RangeError(
        `input log is out of order: tick ${event.at} follows tick ${previous.at}`,
      );
    }
  });
  return { seed, events: [...events] };
};
