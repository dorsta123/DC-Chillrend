# DOM renders objects, canvas renders the temperature field

The board is drawn by two systems at once. Every discrete, tappable thing - the
80 tiles, racks, CRAHs, obstructions, orientation arrows, selection highlight -
is a DOM element. The temperature field is a canvas sitting underneath them. The
alternatives were all-DOM, which cannot render a smooth continuous gradient, and
all-canvas, which would have meant hand-rolling hit testing, focus, text layout
and accessibility for every button in the game.

The rule is: if it is a thing, it is DOM; if it is a field, it is canvas. Objects
have identity and get tapped. Fields are continuous and get interpolated.

## Consequences

- Tile elements sit on top of the canvas and are mostly transparent, carrying
  only their border, equipment and label, so heat shows through from underneath.
  Missing this means the canvas is never visible.
- Tap handling, keyboard focus and screen-reader labels come free, because the
  interactive surface is made of real buttons.
- The temperature field is drawn at simulation resolution - one pixel per cell -
  into a small offscreen canvas, then scaled up. The browser's image scaler
  interpolates the intervening pixels, so a smooth gradient costs nothing to
  compute. Scaling artifacts, if visible, are softened with a blur rather than by
  raising simulation resolution.
- The 80 temperatures never enter the UI layer's reactive state. Duplicating
  them as tile classes would update 80 elements ten times a second to restate
  what the canvas already draws better.
- Still open: whether the field is coloured as a smooth gradient, as discrete
  ASHRAE bands, or as a gradient with a single contour drawn at the critical
  threshold. The last is preferred, because the contour is the part that teaches.
