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
  /** Rated draw at full compute, in kilowatts. Omitted means `RACK_POWER_KW`. */
  readonly powerKw?: number;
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
  /**
   * The scalar temperature field: one degree-Celsius reading per tile, in the
   * same row-major order as `tiles`. Plain numbers rather than a typed array,
   * so the state still survives a JSON round-trip (`docs/DECISIONS.md`
   * section 8).
   */
  readonly temperatures: readonly number[];
  /**
   * The throttle state: for each tile, in the same row-major order, the share
   * of full compute and power draw its rack is delivering, from 1 (unthrottled)
   * down to `MIN_COMPUTE_SHARE`. Set from the inlet at the end of a tick and
   * drawn on by the next. Always 1 where there is no rack.
   */
  readonly computeShares: readonly number[];
  /**
   * For each tile, in the same row-major order, the heat its CRAH removed in
   * the last tick, as kilowatts of rack heat. Zero where there is no CRAH.
   */
  readonly heatRemovedKw: readonly number[];
  /** Power drawn by the racks now, in kilowatts, throttling included. */
  readonly itPowerKw: number;
  /** IT power plus cooling plus fixed overhead, in kilowatts. */
  readonly facilityPowerKw: number;
  /** Facility power over IT power. Null while IT power is zero. */
  readonly pue: number | null;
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

/** Stamped with the tick an input happened on, so a log replays in step. */
interface Stamped {
  readonly at: number;
}

/** The player put a piece of equipment on an empty tile. */
export interface PlaceEvent extends Stamped, Placement {
  readonly type: "place";
}

/** The player turned a rack to face another way. */
export interface RotateEvent extends Stamped, Coordinate {
  readonly type: "rotate";
  readonly orientation: Orientation;
}

/** The player cleared a tile. Delete and move are free and unlimited. */
export interface RemoveEvent extends Stamped, Coordinate {
  readonly type: "remove";
}

/**
 * Something the player did, taking effect on the tick it is stamped with. Ticks
 * are numbered from 0, so a state's `elapsedTicks` is the number of the tick
 * about to run. A new kind of input joins this union.
 */
export type InputEvent = PlaceEvent | RotateEvent | RemoveEvent;

/**
 * Everything a session needs beyond its starting layout: an explicit seed and
 * the player's inputs in tick order. A state plus its log reconstructs a
 * session exactly (ADR-0005).
 */
export interface InputLog {
  /** Explicit, so a replay is never at the mercy of an ambient random source. */
  readonly seed: number;
  /**
   * Whole, non-negative ticks, non-decreasing. `createInputLog` and `replay`
   * check both; `tick` refuses a bad stamp but takes the order as given.
   */
  readonly events: readonly InputEvent[];
}
