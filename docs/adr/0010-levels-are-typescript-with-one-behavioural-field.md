# Levels are TypeScript modules with exactly one behavioural field

Each level is a TypeScript file exporting a plain object. Every field is a
JSON-compatible value - grid size, walls, budget, time limit, star thresholds,
title and brief - except `objective`, which is a predicate function over
simulation state. This supersedes the earlier note that levels are "data, not
code".

Pure JSON was the alternative, and it was rejected for a specific reason. Early
objectives are values - "place six racks" - but the orientation level's goal is a
question asked about the whole board, closer to "no rack is breathing another
rack's exhaust". Expressing that in JSON means inventing a condition vocabulary,
which grows `and`, `or` and `for_each_rack` until it is a programming language
made of brackets, with no type checking and no error messages.

## Consequences

- Any objective is expressible immediately and is type-checked against
  simulation state, with no interpreter to write or debug.
- Keeping every other field JSON-compatible is a discipline, not an accident. It
  means extracting the data half into real JSON later is mechanical, and only the
  win condition would need a programmer.
- Levels ship inside the bundle. They cannot be fetched from a server or authored
  by a tool while they remain code.
- This forecloses player-made levels until that extraction happens. The decision
  was taken knowing user-generated content is a strong product story; it was
  judged a maybe rather than a plan. If it becomes a plan, JSON-first is worth
  the pain, because retrofitting it is materially worse than starting with it.
- `objective` stays behind the existing objective seam (ADR-0005), so a future
  JSON interpreter can produce one alongside the TypeScript levels rather than
  replacing them.
