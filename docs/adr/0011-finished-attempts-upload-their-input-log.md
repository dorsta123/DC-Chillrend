# Finished attempts upload their input log

When a level is completed or failed, the attempt's ordered input log is uploaded
with the analytics event. Progress - levels beaten, stars, best PUE - stays in
local browser storage and is never uploaded.

Two weaker options were rejected. Storing everything locally teaches the author
nothing, because the data never leaves the player's phone; it is a save file, not
research. Sending summary events only - started, failed, time taken, stars, final
PUE - yields aggregates such as "68% fail level 3 first time" but not the reason.
The difference is between knowing players struggle with orientation and watching
forty of them rotate a rack back and forth and give up. The second is the
portfolio artifact.

This is nearly free only because ADR-0005 made the simulation deterministic. What
is recorded is what the player did, not what happened; the outcome regenerates on
replay. An attempt is a few dozen taps, so the payload is kilobytes.

## Consequences

- A recorded attempt replays exactly, outside the game, in Node.
- PostHog discards events over roughly 1 MB, so an input log has several orders
  of magnitude of headroom. This was verified against PostHog's ingestion
  warnings; it is not crisply specified whether the cap is measured before or
  after processing, which does not matter at this payload size.
- IndexedDB is not used. It exists for genuinely large local data, and there is
  none: progress is a few hundred bytes and attempts are a few kilobytes.
- Play data leaves the phones of strangers who tapped a link. No names and no
  accounts - an anonymous id and a list of taps - but it still requires a visible
  statement in the UI and a settings toggle. Handling consent openly is a better
  case-study line than instrumenting quietly, and costs one sentence and a
  switch.
