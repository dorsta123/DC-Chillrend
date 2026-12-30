import { tileIndex } from "./grid.js";
import { assertTickStamp } from "./input-log.js";
import { assertOrientationIsReal, placeOnHall } from "./placement.js";
import type { InputEvent, InputLog, SimulationState, Tile } from "./types.js";

/** The hall's mutable working copy while one tick's inputs are applied. */
interface Draft {
  readonly width: number;
  readonly height: number;
  readonly tiles: Tile[];
  readonly computeShares: number[];
}

/** The player can only put down or clear equipment, never the hall itself. */
const isEquipment = (tile: Tile): boolean =>
  tile.type === "rack" || tile.type === "crah";

/**
 * Change the draft as one event asks, or throw. Nothing is skipped: an input
 * the hall cannot honour means the log no longer matches the session it
 * recorded, and carrying on would let a replay diverge in silence (ADR-0005).
 *
 * Temperatures are never touched. The heat in a tile is in its air, so it
 * stays when equipment arrives or leaves. A throttle share belongs to the
 * equipment, so it starts again at 1.
 */
const applyEvent = (hall: Draft, event: InputEvent): void => {
  switch (event.type) {
    case "place": {
      if (!isEquipment(event.tile)) {
        throw new RangeError(`the player cannot place ${event.tile.type}`);
      }
      hall.computeShares[placeOnHall(hall, hall.tiles, event)] = 1;
      return;
    }
    case "rotate": {
      const index = tileIndex(hall, event.x, event.y);
      const tile = hall.tiles[index]!;
      if (tile.type !== "rack") {
        throw new RangeError(
          `cannot rotate (${event.x}, ${event.y}): it holds ${tile.type}, not a rack`,
        );
      }
      assertOrientationIsReal(event.orientation);
      hall.tiles[index] = { ...tile, orientation: event.orientation };
      return;
    }
    case "remove": {
      const index = tileIndex(hall, event.x, event.y);
      const tile = hall.tiles[index]!;
      if (!isEquipment(tile)) {
        throw new RangeError(
          `cannot remove (${event.x}, ${event.y}): it holds ${tile.type}`,
        );
      }
      hall.tiles[index] = { type: "empty" };
      hall.computeShares[index] = 1;
      return;
    }
    default: {
      const unknown: never = event;
      throw new RangeError(`unknown input ${JSON.stringify(unknown)}`);
    }
  }
};

/**
 * The first stage of a tick: the player's inputs for this tick take effect, in
 * log order. The tick that advances `elapsedTicks` from N to N + 1 applies the
 * events stamped N, and no others, so each is applied exactly once.
 *
 * Every stamp in the log is checked, not only the ones due: a log built by hand
 * or read back from storage may hold one that no tick would ever match.
 */
export const applyInputs = (
  state: SimulationState,
  log: InputLog,
): Partial<SimulationState> => {
  const due = log.events.filter((event) => {
    assertTickStamp(event.at);
    return event.at === state.elapsedTicks;
  });
  if (due.length === 0) return {};

  const hall = {
    width: state.width,
    height: state.height,
    tiles: [...state.tiles],
    computeShares: [...state.computeShares],
  };
  for (const event of due) applyEvent(hall, event);
  return { tiles: hall.tiles, computeShares: hall.computeShares };
};
