# Svelte 5 without SvelteKit, chosen over no framework at all

The interface is built with Svelte 5 using runes, compiled by Vite, with no
SvelteKit. The recommendation on the table was no framework at all, because the
UI is a fixed layout with changing values - a scoreboard bolted to the wall
whose digits flip - which is the one shape where a framework's central trick,
working out what changed, has nothing to do. The author chose Svelte anyway, to
avoid a later migration and to avoid hand-writing a second generation of DOM
update code. The cost of being wrong is low in either direction.

React was rejected on two grounds. It is roughly an order of magnitude larger
than the alternatives, which matters when the artifact's whole premise is a
recruiter tapping a link on mobile data. More importantly its model is wrong
here: React re-derives a description of the screen and diffs it, whereas the
simulation already knows exactly what changed. The idiomatic escape from that
cost is to hold refs and write to the DOM directly, which is the hand-written
approach, reached by way of shipping a framework in order to bypass it.

## Consequences

- SvelteKit is excluded deliberately. There is no server, and server-rendering a
  game renders nothing, since there is no state until the player acts.
- Svelte 5 runes are signal-based, so a tick may assign to reactive state
  directly without fighting a scheduler for control of redraws.
- The reactive surface is kept deliberately small: the four stats values,
  per-tile equipment and orientation, and the current selection. Anything
  continuous belongs to the canvas (ADR-0007).
- Solid was the closest rival and is arguably the better technical fit, its
  signal model being near-identical to what a tick-driven game would invent by
  hand. Svelte won on being less to learn, needing no JSX, and shipping less.
- Bundle sizes informing this are order-of-magnitude figures from community
  benchmarks and vary by what is measured. They are not recorded here as exact
  numbers; the build's own gzipped output is the figure to quote.
