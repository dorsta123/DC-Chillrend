# DC Chillrend

A puzzle game in which the player lays out a small data center hall so that it
meets a compute commitment without overheating. The domain is deliberately a
simplified model of real data center thermals, aimed at players with no
industry background.

## The floor

**Tile**:
One cell of the hall grid. A tile holds at most one piece of equipment and has
its own temperature.
_Avoid_: Cell, square, slot

**Rack**:
A cabinet of servers occupying one tile. Draws power, produces compute, and
expels heat from one side.
_Avoid_: Server, cabinet, node, machine

**CRAH**:
A cooling unit occupying one tile, which emits cold air into nearby tiles. A
computer room air handler: a fan and a chilled-water coil, with no refrigeration
of its own. The chilled-water plant that feeds it is not modelled; its energy is
carried in the facility overhead.
_Avoid_: CRAC (a self-contained unit with its own compressor, used in smaller
rooms and edge sites), air conditioner, cooler, chiller

**Obstruction**:
A fixed, unbuildable tile such as a structural column or a doorway.
_Avoid_: Wall, blocker, obstacle

## Airflow

**Orientation**:
The direction a rack faces. Determines which tile it draws air from and which
tile it exhausts into.
_Avoid_: Rotation, facing, direction

**Inlet**:
The tile a rack draws air from. Its temperature is what determines whether the
rack throttles.
_Avoid_: Intake, front, air supply

**Exhaust**:
The tile a rack expels heat into, directly opposite its inlet.
_Avoid_: Outlet, vent, back

**Cold aisle**:
A run of tiles that racks draw from, kept cool by nearby CRAHs.
_Avoid_: Supply aisle, cool lane

**Hot aisle**:
A run of tiles that racks exhaust into. Correct layout faces racks back-to-back
so exhaust collects here rather than reaching another rack's inlet.
_Avoid_: Exhaust aisle, hot lane

**Recirculation**:
The failure in which a rack's exhaust reaches another rack's inlet, raising its
intake temperature. The core mistake the game teaches players to avoid.
_Avoid_: Backflow, air mixing, short-cycling

**Hotspot**:
A cluster of tiles whose temperature exceeds the recommended range.
_Avoid_: Hot zone, heat pocket

## Thermal response

**Throttling**:
The reduction in a rack's compute output and power draw when its inlet
temperature exceeds the safe range.
_Avoid_: Derating, slowdown, overheating

**Ambient**:
The baseline temperature a tile relaxes toward when neither heated nor cooled.
_Avoid_: Room temperature, background temp

## Power and efficiency

**IT power**:
Total power drawn by racks.
_Avoid_: Server power, compute power, load

**Facility power**:
Total power drawn by the hall: IT power plus cooling plus fixed overhead.
_Avoid_: Total power, site power

**PUE**:
Facility power divided by IT power. The hall's efficiency, where 1.0 is
unattainably perfect and the real-world average is about 1.5. The game's score.
_Avoid_: Efficiency, overhead ratio

**Compute**:
The useful work a hall produces, summed across its racks. A throttled rack
still contributes, in proportion to how far it has been throttled; throttling
reduces compute rather than stopping it.
_Avoid_: Output, throughput, capacity

## Play

**Level**:
A single authored scenario: a hall, an inventory of equipment, a compute
commitment and an SLA window. Each level teaches exactly one mechanic.
_Avoid_: Stage, mission, puzzle, scenario

**Objective**:
A level's pass condition: meet the compute commitment without any rack inlet
exceeding the limit.
_Avoid_: Goal, target, win condition

**SLA window**:
The simulated time a player has to meet a level's objective. Advances only while
the simulation is running, never while paused.
_Avoid_: Timer, countdown, time limit

**Star**:
A grade from one to three awarded on the PUE achieved at thermal equilibrium.
Three stars requires applying that level's specific lesson.
_Avoid_: Rating, score, medal

**Density cliff**:
The point at which rack power density exceeds what air cooling can remove,
forcing a change of cooling technology.
_Avoid_: Power wall, cooling limit
