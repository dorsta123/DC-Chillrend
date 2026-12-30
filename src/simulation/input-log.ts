import type { InputEvent, InputLog } from "./types.js";

/**
 * The log's own copy of an event. Spread rather than `structuredClone`, which
 * refuses the proxies that interface frameworks wrap their values in.
 */
const record = (event: InputEvent): InputEvent =>
  event.type === "place"
    ? { ...event, tile: { ...event.tile } }
    : { ...event };

/**
 * An input log with an explicit seed and its events in tick order. Ticks and
 * ordering are checked once here rather than on every tick, so the rest of the simulation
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
    // Any other stamp matches no tick, so the input would be silently lost.
    if (!Number.isInteger(event.at) || event.at < 0) {
      throw new RangeError(`an input cannot happen on tick ${event.at}`);
    }
    const previous = events[index - 1];
    if (previous !== undefined && event.at < previous.at) {
      throw new RangeError(
        `input log is out of order: tick ${event.at} follows tick ${previous.at}`,
      );
    }
  });
  return { seed, events: events.map(record) };
};
