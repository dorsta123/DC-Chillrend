# Data Center Thermal & Economic Constants
Researched 2026-12-29. Confidence tags: P = primary source, 2 = secondary, U = unverified recall.

## Rack power density
| Item | kW/rack | Conf |
|---|---|---|
| Traditional enterprise | 4-5 common; 7.8 typical avg | P (Uptime 2026) |
| Modern high-density | 10-30 | P/U |
| AI/GPU | 40 to >100 | U |
| GB200 NVL72 | 120 nominal (NVIDIA); 132, ~192 peak (HPE) | 2 |

## GPU TDP (watts)
| GPU | W | Cooling | Conf |
|---|---|---|---|
| A100 SXM / PCIe | 400 / 250-300 | air or liquid | 2 |
| H100 SXM / PCIe | 700 / 350 | air or liquid | 2 |
| H200 SXM / NVL | 700 / 600 | air or liquid | P |
| B200 | 1000 air / 1200 liquid | both | 2 |
| GB200 | 1200 per GPU; 2700 per superchip | LIQUID ONLY | 2 |

## PUE (total facility power / IT power; 1.0 ideal)
| Item | Value | Conf |
|---|---|---|
| Industry average | 1.52 | P (Uptime 2026) |
| Google fleet / best site | 1.09 / 1.04 | P |
| Meta (2024) | 1.08 | 2 |
| Bad | >= 2.0 | U |

## ASHRAE inlet temperature (degrees C)
| Class | Range | Conf |
|---|---|---|
| Recommended A1-A4 | 18-27 | P (2021 card) |
| A1 / A2 allowable | 15-32 / 10-35 | P |
| A3 / A4 allowable | 5-40 / 5-45 | P |
| H1 high-density rec/allow | 18-22 / 15-25 | P |

## Throttle & failure thresholds (degrees C)
| Item | Value | Conf |
|---|---|---|
| H100 die slowdown / shutdown | 87 / 90 | 2 |
| Dell server inlet warn / critical | 42 / 47 (alt platform 38 / 42) | 2 |

## Aisles
| Item | Value | Conf |
|---|---|---|
| Server delta-T inlet to exhaust | 10-20 C | U |
| Hot aisle at 27 C inlet | 41-43 C | 2 (ENERGY STAR) |
| Savings: aisle layout / containment | 10-35% / up to 30% | 2 |

## Cooling capacity limits (CONTESTED)
| Method | kW/rack ceiling | Conf |
|---|---|---|
| Perimeter air | 20-25 | 2 (Uptime) |
| Close-coupled air | ~50 (others say 30-40) | 2 |
| Direct-to-chip liquid | 40-150 | 2 |
| Immersion | >100, no firm ceiling | 2 |
| CRAH unit output | 50-700 kW (1 ton = 3.5 kW) | 2 |

## Water (WUE, L/kWh)
| Item | Value | Conf |
|---|---|---|
| Microsoft 2025 | 0.27 | 2 |
| AWS / industry avg | 0.12 / 0.84 | 2 |
| Evaporative site | ~1.8 | U |

## Economics
| Item | Value | Conf |
|---|---|---|
| Build excl. IT (US) | ~$12M/MW (Turner&Townsend); $17.6M/MW all-in (Cushman); $11.3M shell+core (JLL) | 2, scopes differ |
| AI IT fit-out premium | up to +$25M/MW | 2 |
| Server useful life CONTESTED | Amazon 5 (cut from 6); Meta 5.5; MSFT 2-6; critics argue 2-3 for GPUs | 2 |

## Grid interconnect lead times
| Market | Years | Conf |
|---|---|---|
| Primary markets avg | >4 (JLL alt: ~5) | 2 |
| Range | 2 (Mumbai) to 10 (Amsterdam, Tokyo) | 2 |
| Northern Virginia | 3-7, claims up to 14 | 2 |
| US generation queue median | 61 months | 2 (LBNL; plants not loads) |
