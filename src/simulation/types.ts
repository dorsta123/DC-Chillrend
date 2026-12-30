/**
 * The vocabulary of the simulation. Every type here is flat, JSON-compatible
 * data: no class instances, no functions, no references between values
 * (ADR-0005). Terms follow `CONTEXT.md` and must not be renamed casually.
 */

/** The direction a rack faces: the side its {@link Inlet} is on. */
export type Orientation = "north" | "east" | "south" | "west";

/** A tile with nothing on it. */
export interface EmptyTile {
  readonly type: "empty";
}

/**
 * A cabinet of servers occupying one tile. Draws power, produces compute, and
 * expels heat from the side opposite its orientation.
 */
export interface Rack {
  readonly type: "rack";
  readonly orientation: Orientation;
}

/**
 * A computer room air handler occupying one tile, which emits cold air into
 * nearby tiles.
 */
export interface Crah {
  readonly type: "crah";
}

/** A fixed, unbuildable tile such as a structural column or a doorway. */
export interface Obstruction {
  readonly type: "obstruction";
}

/**
 * One cell of the hall grid, holding at most one piece of equipment. Tile
 * temperature is not held here: it is a scalar field over the grid, stored
 * alongside the tiles.
 */
export type Tile = EmptyTile | Rack | Crah | Obstruction;

/**
 * The whole simulation, as flat serializable data. Survives a JSON round-trip
 * unchanged, which is what makes persistence and replay nearly free.
 */
export interface SimulationState {
  /** Tiles across the hall. Never hardcoded: levels choose the grid size. */
  readonly width: number;
  /** Tiles down the hall. */
  readonly height: number;
  /** `width * height` tiles in row-major order; index with `tileIndex`. */
  readonly tiles: readonly Tile[];
  /** Completed ticks since the hall started. Simulated time, never wall time. */
  readonly elapsedTicks: number;
  /**
   * The seed of the input log this state is being advanced by, copied in at
   * creation so a serialized state carries the identity of its own session.
   */
  readonly seed: number;
}

/** A tile's position in the hall. */
export interface Coordinate {
  readonly x: number;
  readonly y: number;
}

/** One piece of equipment placed on the hall before the first tick. */
export interface Placement extends Coordinate {
  readonly tile: Tile;
}

/** How a hall is laid out before the first tick. */
export interface SimulationConfig {
  readonly width: number;
  readonly height: number;
  /**
   * Equipment present from the start: obstructions on every level from L2, and
   * racks or CRAHs on retrofit levels. Omitted means an empty hall.
   */
  readonly placements?: readonly Placement[];
}

/** Something the player did, stamped with the tick it happened on. */
export type InputEvent =
  | ({ readonly at: number; readonly type: "place" } & Placement)
  | ({ readonly at: number; readonly type: "rotate"; readonly orientation: Orientation } & Coordinate)
  | ({ readonly at: number; readonly type: "remove" } & Coordinate);

/**
 * Everything a session needs beyond its starting layout: an explicit seed and
 * the player's inputs in tick order. A state plus its log reconstructs a
 * session exactly (ADR-0005).
 */
export interface InputLog {
  /** Explicit, so a replay is never at the mercy of an ambient random source. */
  readonly seed: number;
  /** Non-decreasing in `at`. Guaranteed by `createInputLog`. */
  readonly events: readonly InputEvent[];
}
