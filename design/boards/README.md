# Layout and asset redraw boards

These PNGs are design references, not production assets:

- `adventure-asset-redraw-board.png` — asset inventory for profiles, disciplines, inventory, interactions, puzzles, combat and terminal states.
- `mobile-layout-proposals.png` — three mobile compositions and one tablet composition for the adventure screen.
- `random-table-animation-storyboard.png` — storyboard for the Random Number Table animation.

## Recovered Random Table animation concept

The earlier design uses three independent layers so the animation stays responsive and accessible:

1. `Grid` — static parchment and 10×10 numbered table.
2. `Pencil` — independently animated pointer, with the tip as its transform origin.
3. `Hole` — animated puncture, shadows and torn paper flaps.

Shared coordinate system: `viewBox="0 0 1000 1000"`.

- Grid origin: `x=190`, `y=210`
- Grid size: `620 × 580`
- Cell size: `62 × 58`
- Cell center: `x=221 + col * 62`, `y=239 + row * 58`

Suggested animation states: `idle`, `selection`, `movement`, `impact`, `tear`, `reveal`, `reset`.

The production implementation should use SVG layers or CSS/DOM animation rather than a GIF, and should expose the selected value as text for screen readers.
