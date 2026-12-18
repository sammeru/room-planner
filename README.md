# Room layout planner

Enter a room's size, its doors and windows, and your furniture. The app searches
thousands of arrangements and shows the six best, scored for open space,
walkways, function and look. You can then drag pieces around, rotate them and
see the score update.

Try it: https://claude.ai/artifact/TWhFV2YKbNKSE2XnFem11P

- **Furniture**: over 300 catalogue pieces in 19 groups, from beds and sofas to pianos, rowing machines,
  aquariums and cat trees, plus custom pieces and sizes pasted from product pages.
- **Rooms**: 12 room types with starter furniture, and 12 room sizes from a 2.4 m × 2.7 m box room to a loft.
- **Appearance** (Settings): light, dark or system mode, 10 colour schemes, 12 font pairings, floor styles,
  furniture colours, labels, sizes and grid. The default look is Berry colours with Bookish fonts
  (Libre Baskerville and Source Serif 4) in light mode.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (vitest)
npm run build      # static site in dist/, works from any folder
```

## How it works

| File | What it does |
| --- | --- |
| `src/types.ts` | Data model. All lengths are in cm. |
| `src/catalog.ts` | Furniture kinds (clearances, wall or free-standing), catalogue sizes, presets. |
| `src/geometry.ts` | Placements, rotation, wall snapping, clearance zones. |
| `src/scoring.ts` | The cost function, and `explain()` for the notes and sub-scores. |
| `src/optimizer.ts` | Simulated annealing with furniture-aware moves; picks diverse winners. |
| `src/optimizer.worker.ts`, `src/search.ts` | Run restarts across up to 4 Web Workers so the page stays responsive. |
| `src/parseDims.ts` | Reads sizes pasted from product pages (cm, mm, inches with fractions). |
| `src/settings.ts` | Appearance options and defaults, applied through CSS variables; saved in localStorage. |
| `src/components/` | The sidebar form, the furniture picker, settings, the SVG floor plan (with dragging) and the results. |

### Scoring

A layout's cost (lower is better) adds up:

- **Hard rules** (weighted ×40): pieces inside the room, no overlaps, door swing clear, tall pieces off windows.
- **Flow**: clearance zones (bed sides, chair space at a desk, wardrobe doors) kept free; a 60 cm walkway
  from each door to every piece, checked by a flood fill on a grid; no dead pockets.
- **Function**: nightstands beside the bed head, desk near daylight, TV facing the sofa, coffee table in reach,
  armchairs joining the seating group, lamps by seats, plants in corners, bed head not under a window.
- **Space**: the largest open square of floor.
- **Look**: visual balance (area-weighted centre near the room centre), bed and sofa centred on their wall,
  no awkward slivers between pieces.

The priority slider trades the Space weight against the Look weight.

## Limits and next steps

- Rectangular rooms only; L-shaped rooms need a polygon outline and a point-in-polygon grid.
- Pieces are placed square to the walls, and every piece is a rectangle or a circle, so there are no L-shaped corner sofas yet.
- No heights except the "tall" flag; a 3D view would need them.
- Store data: IKEA and most retailers have no public product API, so sizes come from the catalogue,
  manual entry, or text pasted from a product page.
