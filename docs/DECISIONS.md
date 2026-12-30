# Decision Log

Decisions settled during project design, 2026-12-29/31. Decisions that carry
lock-in also have an ADR in `adr/`; everything else lives here.

Open items are listed at the bottom.

---

## 1. Positioning

| | |
|---|---|
| Artifact's job | Portfolio piece recruiters can play. ~2 months focused, then ongoing part-time |
| Target roles | AI infrastructure / cloud PM |
| Author's current role | Product Owner. The write-up must evidence discovery, strategy and outcome ownership - delivery is already evidenced by the day job |
| Target player | Gamers and tech enthusiasts with no domain background |
| Explicitly not for | Data center practitioners (see ADR-0001) |
| Value proposition | Entertainment first, domain literacy as the takeaway. A game that teaches, not a lesson that gamifies - the Kerbal Space Program model |
| Strategy | Domain-specific game, role-specific write-up |

## 2. Scope

The constraint is "playable", not hours. There is no deadline.

**MVP is L1-L4:**

| Level | Teaches | SLA window |
|---|---|---|
| L1 | Placement | 60 s |
| L2 | Heat exists | 90 s |
| L3 | Orientation | 120 s |
| L4 | Power ceiling | 150 s |

Roughly a seven-minute arc. First feedback at ~5 s (first rack running), first
level cleared at ~60 s.

- **First addition after MVP:** the density cliff - 120 kW racks, air cooling
  insufficient, liquid cooling unlocked. Deferred only because of build cost; it
  is the strongest domain-signalling level in the design.
- **Later:** raised-floor plenum, retrofit levels starting pre-populated,
  cooling setpoint control, endless mode.
- **Cut:** money and economy, water, regulations, multi-site and siting, GPU
  procurement and depreciation, demand ramping within a level, leaderboards,
  narrative.

## 3. Core loop

Discrete levels (ADR-0002). Each teaches exactly one mechanic by breaking the
strategy that worked in the previous level. No separate tutorial - the level
sequence is the tutorial.

## 4. Scoring

Gate on the objective, grade on PUE (ADR-0003).

Air-cooled levels (L1-L4):

| Stars | PUE | Label |
|---|---|---|
| 1 | <= 1.60 | Legacy facility |
| 2 | <= 1.40 | Typical enterprise |
| 3 | <= 1.25 | Well-run chilled water |

Liquid-cooled levels (density cliff onward):

| Stars | PUE | Label |
|---|---|---|
| 3 | <= 1.10 | Hyperscaler-tier |

Industry average is 1.52. Chilled-water systems are typically cited at 1.2-1.4,
so 1.25 is the realistic ceiling for an air-cooled hall. Sub-1.10 is reserved for
liquid cooling, which air physically cannot reach - giving the density cliff a
second payoff beyond raw capacity. See ADR-0006.

Graded at thermal equilibrium, not continuously. Stars communicate quality, PUE
communicates the domain, and a labelled scale reconciles the fact that lower PUE
is better.

## 5. Failure

- Time-based, framed as the **SLA window**.
- **Pause is free and unlimited.** The clock measures simulated time, never
  deliberation. Players can place and rotate while paused.
- One-tap instant retry, board preserved rather than wiped.
- Tuning rule: a correct solution clears with roughly 40% of the window to
  spare. Playtesters failing on time rather than on heat means the window is
  miscalibrated.

## 6. Simulation

Cooling emits cold air that diffuses (ADR-0004). One scalar temperature field
over the grid; each tick:

1. Each rack adds heat to its exhaust tile, scaled by current power draw
2. Each CRAH injects cold into nearby tiles, falling off with distance
3. Temperature diffuses toward the four-neighbour average
4. Slow relaxation toward ambient
5. Rack inlet temperature is read from the tile it faces
6. Inlet over threshold throttles the rack - less compute and less power draw
7. CRAH power draw scales superlinearly with heat removed (fan laws)

**Thresholds**, from ASHRAE and vendor specifications (see
`reference/dc-constants.md`):

| Range | Colour | Meaning |
|---|---|---|
| <= 27 C | green | ASHRAE recommended |
| 27-35 C | yellow | A2 allowable, degraded |
| 35-42 C | orange | Out of spec, throttling |
| > 42 C | red | Critical (Dell inlet warning is 42 C) |

Cold aisle target 22 C. Server exhaust runs 10-20 C above intake.

**Three constraints, introduced in order of intuitiveness:**

1. Floor space binds from L1 - CRAHs occupy tiles and compete with racks
2. Power is displayed from L1 but only binds from L4
3. PUE grades against over-cooling rather than capping it

Power accounting is mandatory from the start regardless, because PUE is a power
ratio.

## 7. UX

- Mobile web, portrait, roughly 8x10 grid, schematic art - no artist needed
- Real terminology from L1, each term introduced attached to the mechanic that
  explains it. Never a glossary dump
- **Colourblind-safe:** temperature is never encoded by hue alone. A
  luminance-varying ramp, a numeric temperature on tap, and hatching on any tile
  above 35 C so danger survives greyscale
- Tap to inspect; a bottom sheet replaces hover, which does not exist on touch
- One objective line per level, stating the goal and never the solution
- Minimal framing: a job ticket per level, no story
- One rack type in L1-L3; a high-density type arrives with the density cliff
- Levels start empty; fixed obstructions (columns, doorways) from L2
- Delete and move are free and unlimited - experimentation is the learning
  mechanism

## 8. Technical

| | |
|---|---|
| Stack | TypeScript, Vite, Svelte 5 with runes, Canvas 2D, Vitest |
| Framework | Svelte, no SvelteKit. React rejected (ADR-0008) |
| Rendering | DOM for objects, canvas for the temperature field (ADR-0007) |
| Tick | Fixed timestep ~10 Hz, decoupled from render (ADR-0005) |
| Simulation | Deterministic, event-sourced, replayable (ADR-0005) |
| Sim/UI boundary | The simulation never imports the interface; input arrives as events (ADR-0009) |
| Threading | Main thread. Worker only if visible fast-forward is built (ADR-0009) |
| Levels | TypeScript modules; every field JSON-compatible except `objective` (ADR-0010) |
| Grid | Parameterised and runtime-sized - no hardcoded dimensions. Plain arrays, not typed arrays, so state survives a JSON round-trip |
| State | Two layers: simulation state, and profile state for unlocks and best PUE |
| Seams | Three only: objective, demand, level config |
| Not doing | Entity-component system, plugin architecture, renderer abstraction, procedural generator, game engine |
| Persistence | Local browser storage for progress. No IndexedDB (ADR-0011) |
| Telemetry | Finished attempts upload their input log; consent stated in the UI (ADR-0011) |
| Mobile | PWA; `touch-action: none`; devicePixelRatio handled from day one |
| Browser targets | Modern mobile Safari and Chrome. Test iOS Safari early |
| Hosting | Vercel free tier |
| Analytics | PostHog free tier, chosen for session replay |
| Line endings | `.gitattributes` enforces LF |
| Language | English only |
| Audio | Not decided |

## 9. Repository and process

GitHub Issues via the `gh` CLI, default triage labels, single-context domain
docs, `CLAUDE.md` as the agent file. The repository is public, as it is part of the portfolio.

`gh` is authenticated as `dorsta123`. The five canonical triage labels exist in
the repository; GitHub ships only `wontfix` of the five, so the other four were
created.

## 10. Playtesting

- Testers and success metrics are already arranged by the author.
- **Practitioners are not consulted for design feedback.** Correctness is
  verified against primary sources instead, which obtains the fact-check without
  the feature requests (ADR-0001).
- Channel order: watched sessions, then r/DestroyMyGame, then r/WebGames for
  volume, then Show HN once genuinely ready (one shot only), then a LinkedIn
  case study.
- Watched sessions matter more than volume: explain nothing, timestamp every
  confusion moment, and afterwards ask only "what did you think the goal was?"
  and "what did you think was making the racks hot?" Never ask whether they
  liked it.
- A "how this maps to reality" page is drafted during the build and published
  with the first public release.

## 11. The case study

Lives as a page on the same deployment as the game, linked from the title
screen, so one URL carries both the playable artifact and the reasoning.
Mirrored as a LinkedIn post pointing back to it.

Lead with reasoning rather than with the artifact: "I built a game" is delivery
evidence, which the author's role already supplies. The decisions - who the user
is, what was cut, what evidence changed the design, which metric was chosen and
why - are the product-management evidence.

---

## Open items

- **Audio.** Deferred; to be added later.
- **Heat field colouring.** Smooth gradient, discrete ASHRAE bands, or a
  gradient with one contour drawn at the critical threshold. The contour variant
  is preferred; settle it when the visualisation is built (ADR-0007).
- **What an uploaded attempt must carry.** ADR-0011 uploads the input log, but
  the log alone cannot reproduce an attempt: replay also needs which level and
  its version, the tick count, and a simulation version, since retuning changes
  what an old log replays to. Settle before the upload is built.
- **Two unsourced power figures.** The CRAH rated fan draw (5 kW) and standing
  draw (0.5 kW) are estimates; `reference/dc-constants.md` gives neither. They
  are load-bearing in PUE, which is the grade, so they need a source before
  Phase 2.
