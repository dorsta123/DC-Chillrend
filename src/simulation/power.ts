import { CRAH_CAPACITY_KW } from "./cooling.js";
import { tileIndex } from "./grid.js";
import { powerDrawAt } from "./heat.js";
import type { SimulationState } from "./types.js";

/**
 * Energy of the chilled-water plant and of power distribution losses, as a
 * share of IT power: both grow with what the racks draw. The plant is not
 * modelled (ADR-0006), only paid for here. Set so that a busy hall
 * bottoms out near the 1.2 that chilled water is cited at.
 */
const PLANT_SHARE_OF_IT = 0.18;

/**
 * What the hall draws however busy it is: lighting, controls, standing losses.
 * Game tuning. Being fixed, it weighs more on PUE as IT power falls.
 */
const FIXED_OVERHEAD_KW = 2;

/**
 * What a CRAH draws while removing nothing: controls, valves and a fan
 * ticking over. It is what makes an idle CRAH cost something, so that
 * over-cooling shows up in PUE. Game tuning.
 */
const CRAH_STANDING_KW = 0.5;

/**
 * The fan draw added at full capacity: a tenth of the heat moved. Unverified,
 * the reference gives no figure.
 */
const CRAH_RATED_FAN_KW = 5;

/**
 * What a CRAH draws, in kilowatts, while removing `heatKw` of heat.
 *
 * The fan affinity laws: airflow grows with fan speed and power with its cube,
 * and heat carried off grows with airflow at a given temperature rise. The cube
 * is multiplied out because engines may round `**` differently, and a replay
 * must not depend on which one ran it (ADR-0005).
 */
export const crahPowerForHeat = (heatKw: number): number => {
  const capacityFraction = heatKw / CRAH_CAPACITY_KW;
  return CRAH_STANDING_KW + CRAH_RATED_FAN_KW * (capacityFraction * capacityFraction * capacityFraction);
};

/** What the tile at `(x, y)` draws as a CRAH. Zero where there is none. */
export const crahPowerAt = (
  state: SimulationState,
  x: number,
  y: number,
): number => {
  const index = tileIndex(state, x, y);
  return state.tiles[index]!.type === "crah"
    ? crahPowerForHeat(state.heatRemovedKw[index]!)
    : 0;
};

/** The power figures of a hall, as they stand at the end of a tick. */
type PowerAccount = Pick<
  SimulationState,
  "itPowerKw" | "facilityPowerKw" | "pue"
>;

/** Step 7 of the tick: what the hall is drawing, and its PUE. */
export const accountPower = (state: SimulationState): PowerAccount => {
  let itPowerKw = 0;
  let coolingKw = 0;
  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      itPowerKw += powerDrawAt(state, x, y);
      coolingKw += crahPowerAt(state, x, y);
    }
  }

  const facilityPowerKw =
    itPowerKw * (1 + PLANT_SHARE_OF_IT) + coolingKw + FIXED_OVERHEAD_KW;

  return {
    itPowerKw,
    facilityPowerKw,
    // With no IT power there is no ratio. Null says so, and survives JSON,
    // which would silently turn Infinity or NaN into null anyway.
    pue: itPowerKw > 0 ? facilityPowerKw / itPowerKw : null,
  };
};
