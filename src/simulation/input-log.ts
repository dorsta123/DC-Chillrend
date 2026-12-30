import type { InputEvent, InputLog } from "./types.js";

/**
 * The log's own copy of an event. Spread rather than `structuredClone`, which
 * refuses the proxies that interface frameworks wrap their values in.
 */
const record = (event: InputEvent): InputEvent =>
  event.type === "place"
    ? { ...event, tile: { ...event.tile } }
    : { ...event };

/** Any other stamp matches no tick, so the input would be silently lost. */
export const assertTickStamp = (at: number): void => {
  if (!Number.isInteger(at) || at < 0) {
    throw new RangeError(`an input cannot happen on tick ${at}`);
  }
};

/**
 * An input log with an explicit seed and its events in tick order. Ordering is
 * checked here and again by `replay`, but not by `tick`. Stamps are checked by
 * `tick` as well, because a bad one there would drop an input in silence.
 */
export const createInputLog = (
  seed: number,
  events: readonly InputEvent[] = [],
): InputLog => {
  if (!Number.isInteger(seed)) {
    throw new TypeError(`seed must be an integer, got ${seed}`);
  }
  events.forEach((event, index) => {
    assertTickStamp(event.at);
    const previous = events[index - 1];
    if (previous !== undefined && event.at < previous.at) {
      throw new RangeError(
        `input log is out of order: tick ${event.at} follows tick ${previous.at}`,
      );
    }
  });
  return { seed, events: events.map(record) };
};
