# CLAUDE.md — working notes

## Plan

`plans/PLAN.md` — architecture and milestones M0…M8, decisions taken with the user
at the top. Deviations from the plan are recorded at its end as they happen.
`TODO.md` — small things not to forget.
`plans/PLAN-IMPROVEMENTS.md` — the improvements after the review (I1…I8), same
rules.
`plans/PLAN-IMPROVEMENTS-NEW-BOARDS.md` — what the Tier A boards left (B1…B9):
done; read it only for its decisions and deviations.
`plans/PLAN-IMPROVEMENTS-2026-10-25.md` — what the user trial asked for
(R1…R8): done.
`plans/PLAN-DISPLAYS.md` — standalone displays (D1…D8): hung from the
ceiling or the console's slope, the window and the glass rim, clamp bars, a
board on the display's back, the Tier A screens: done.
`plans/PERSPECTIVE-SCREENS.md` — the ranked screen list it serves.
`plans/PLAN-IMPROVEMENTS-2026-10-27.md` — what a user's project asked for
(U1…U5): port ids by type, messages that say where and what to do, warnings
on the model, the lid's place in the Both STL, the editor's hints: done
(the branch `improvements-2026-10-27`).
`plans/PLAN-KEYBOARDS.md` — keyboards (K1…K8, K3b): the key field through
the lid (a window, a hole per key, printed caps), floor keyboards, rests, a
keypad's flange, the Tier A + B keyboards of `plans/PERSPECTIVE-KEYBOARDS.md`.
`plans/PLAN-HINGED.md` — a hinged case (H1…H9): two halves, each its own
case with its own lid, knuckles on a pin, a screw or snapping cones, a
printed hinge on screws, cable slots, magnets inside (the branch
`hinged-2026-10-28`).
`plans/PLAN-MOUNT-LABELS.md` — the wall mount on the face the user chooses
(keyholes through it, ears flush with it), several labels on any flat face
(W1…W3, L1…L4; the branch `mount-labels`): done.
`plans/PLAN-THROUGH-BOLTS.md` — a lid on through bolts (T1…T6): a column
in each corner plate to plate, the bolt's head in the lid, a nut recessed
in the far face or standing on it, the bolt's standard length, hardware
ghosts (the branch `through-bolts`): done.
`plans/PLAN-SHORT-SCREWS.md` — short screws and bolts (S1…S6): the length
the user has, a short through bolt's head sunk down a well in a boss under
the lid or its nut deeper, the lid screws' grip and deeper holes, what to
buy (the branch `short-screws`, PR #26): done.

## Node

Node 22 (`.node-version`; vitest 5 needs ≥ 22.12). The login shell has Node 20 by
default (`fnm env` in ~/.zshrc puts it first in every command). A
SessionStart hook in `.claude/settings.local.json` exports Node 22's path
through `$CLAUDE_ENV_FILE`; without it, run commands with
`export PATH=~/.local/share/fnm/node-versions/v22.23.3/installation/bin:$PATH`.
Check with `node -v` once per session.

## Deploy

GitHub Pages is published by `.github/workflows/deploy.yml` on every push to
`main`: `npm ci`, `npm run check`, `npm run build`, a check that the main chunk
does not mention `manifold`, the browser smoke over the production build
(`npx playwright install --with-deps chromium`, `npm run smoke -- --preview`),
and the upload of `dist/`. Pull requests run the same, without the upload.

The app is a PWA (`_conventions/pwa.md`, the template's pieces):
`src/sw-plugin.ts` writes `dist/sw.js` precaching the build and `public/`
(the CSG worker, its `.wasm`, the label fonts; ~2 MB), its cache named
`case-constructor-<hash>`; `skipWaiting` and `clients.claim`; `src/pwa.ts`
registers it in builds only, asks for an update on every return to the
page and reloads on `controllerchange` (the project is kept on every
change, so nothing is lost). `public/manifest.webmanifest`,
`public/icon.svg` is the only icon source (`npm run icons` renders the
PNGs). The smoke's `--preview` checks it offline (a build, then a change,
with no network) and that a new `sw.js` reloads an open page.

## Commands

```bash
npm run check     # tsc (TypeScript 7) + oxlint --type-aware (no `as` casts) + prettier --check + vitest
npm run format    # prettier --write (not *.md, the board catalog, golden, fixtures: .prettierignore)
npm run smoke     # browser smoke on the dev server; -- --preview builds and checks the build
npm run build     # production build → ./dist
```

Tests run in Node; a test of the page's own pieces (`tests/boxList.test.ts`)
takes jsdom by its first line, `// @vitest-environment jsdom`.

## Tools: permanent scripts instead of throw-away ones

Do not write temporary Playwright/Node scripts with `cat > tmp.mjs <<EOF` —
every cycle that is tokens thrown away. Reusable plumbing is maker-kit's
`maker-kit/harness` and `scripts/lib/`; a new check is **a flag on an existing script**.
3D helpers from the sibling project ClayForm (`../clayform`) may be borrowed
freely; a temporary script that turns out useful becomes a permanent one.

- `scripts/smoke.mjs` — browser smoke: every shape, slider extremes, a 10 mm
  case (and an auto Heltec under 20), the Heltec's rails on screws (every
  hole kind, both ears, hung and on the floor, Lid and Body exports) and
  printed caps over its buttons (square ones, the Lid export), every
  catalog board from the picker (with nut/insert holes, a rotation and its
  pins toggled), soldered pins raising the board, a family's model, port
  toggles, user openings, the custom board editor and its catalog JSON,
  board search and overlap warnings, a display found by "screen" in its own
  group with its glass drawn, keyboards (found by "keyboard" in their
  group, a window, holes and printed caps — square ones, their corner
  radius and widest size — the key fit and its warnings, the CardKB on
  clamp bars sunk under the lid until its Grove socket's note goes, the
  MacroPad on the floor, the BBQ20KBD's rests, the KeebDeck pressed on its
  flange), arranging and aligning two boards (and
  undo), every lid face, cylinder/console lid restrictions, a hinged case
  (the half switch, a board and a lid in the upper half, closed, export), snaps and screws
  with every hole and head kind, magnets, printed screws (P4 with its
  warning, the Lid tab with the screws, a lid export), through bolts (both
  nut places, the bolts named and drawn but not in the print layout, the
  nut's reset, a bottom lid, a cylinder, screws instead on a side lid and a
  console), short bolts (a length, each sink, too short, a lid export) and
  lid screws named and of a length, a counterbore below the plate, vents, fan, through
  and closed keyholes, ears by count and walls, a label in a real font,
  export of each mode with a real download (times printed), undo/redo, user
  preset and the current project through a reload (a first visit opens the first preset),
  a refusing storage's banner (outlives a rebuild, a preset's note dismissed,
  gone once writes work), a changed preset no longer shown as open (and
  back on undo), project file round trip and a foreign JSON
  refused, the view modes per parts tab and the caption (the Lid tab's lid
  on its outer face), all four languages (switch, memory, the open preset
  keeps its name, a fresh `he-IL` browser mirrors the page, the panel on the right), the
  mobile sheet (the case on screen keeps its size and proportions). Browser in
  `en-US`. Flags: `--preview`, `--shots <dir>`.
- `scripts/snap.mjs` — a spot screenshot in a given state; prints status,
  audit, warnings and blockers. Waits for the worker's build. Flags: `--out`
  (required), `--preset <id>`, `--lang en|ru|uk|he`, `--set <id>=<value>`,
  `--check <id>`, `--uncheck <id>`, `--click <selector>`, `--upload
  <id>=<path>` (in command-line order), `--panel open|hidden` (the mobile
  sheet), `--view`, `--clip x,y,w,h`, `--camera
  iso|under|top|bottom|front|back|left|right` (use it instead of
  guessing `--orbit` values), `--orbit dx,dy`, `--url <path>`, `--wait <ms>`, `--width/--height`, `--preview`,
  `--eval '<js>'` (prints a page expression, a promise awaited; the page exposes
  `window.__case.state() / parts() / ghosts() / drawn() / drawnParts()` — the meshes and
  the roles actually drawn; `built()` — the worker has answered for the
  current state). On the dev server it waits for the first build and for the
  build after each action; a page reload in between (HMR while another
  process edits files) exits with code 3 instead of shooting the old page. An action on a missing or disabled control fails at
  once with exit code 2.
  A picture can lie (an open box seen from above
  looks closed under flat light): check the mesh with `--eval` or
  `inspect.mjs --levels` before believing an image.
- `scripts/inspect.mjs` — builds a case in Node (through vitest, so the same
  module resolution) and reports per part (body, lid, and the printed screw
  when there is one): triangles, degenerate triangles, watertight, volume,
  bbox, stage timings; `--stl <dir>` writes the raw parts. Labels are not
  built (they need the browser's fonts). Manifold is lazy:
  a boolean's cost shows where its mesh is read, usually at the end.
  Flags: `--preset`, `--file <json>`, `--state '<json>'`, `--set
  path.in.state=value` (repeatable; JSON values like `boards=[]` work),
  `--segments <n>`, `--overlap` (where the assembled lid and body share
  volume, piece by piece), `--levels` (horizontal face areas per z: a
  zero-thickness membrane shows as equal up and down areas at one level),
  `--degenerate` (where the zero-area triangles are, and the first few in
  full: which vertices collapse along what), `--thread-test <dir>` (test prints
  of the candidate thread forms: a screw and a three-fit nut each, marked
  with dots). Strings need no quotes:
  `--set lid.face=bottom`. In zsh quote JSON
  values: `--set 'boards=[]'`.
- `scripts/board.mjs` — catalog tools: `--check` validates every board file
  and every variant (readable list of problems; `npm run boards:check` adds
  the vitest suite), `--svg <id> [--variant <v>] [--png]` draws the board's
  top view with holes, ports, the outline and their coordinates to compare
  against the drawing. `--review [--only a,b]` writes `shots/review/index.html`:
  every entry over its cached drawing (`drawings/`), aligned by the mounting
  holes (scale, quarter turn, mirror; the board edge and the connectors break
  ties), by the outline when there are no holes, or by two points by hand on
  the page; a PDF keeps its page text, an Eagle/KiCad layout shows its pads.
  The person marks each board and copies a report (`scripts/lib/review.mjs`,
  the page `scripts/lib/review.html`; `--only` updates those boards in the
  page already there; progress in `shots/review/review.log`). `--format` rewrites every catalog file in the one
  layout (`scripts/lib/boardJson.mjs`; `tests/boards.test.ts` fails on any
  other) — edit entries as text, no regex scripts.
- `scripts/dxf.mjs <file.dxf|file.pdf>` — extents and circles of a vendor
  DXF or vector PDF (through `pdftocairo -svg`; `--page`, `--fit w,d` or
  `--scale` against a known size) — hole candidates, relative to the
  outline's corner. INSERT blocks are expanded (nested, moved, turned,
  scaled). `--png` renders it, `--min/--max` filter circle diameters (and box
  sizes), `--layer` picks a layer, `--layers` counts entities per layer,
  `--boxes` prints every polyline's and every block placement's bounding box
  with the block's name (component outlines: where a connector is),
  `--origin x,y` sets the board corner when the drawing is a panel with
  rails, `--flip` / `--rotate deg` turn a bottom view or a turned page into
  the catalog's top view, `--outline` prints the board's outline ready to
  paste as the entry's `"outline"` (the largest closed loop; `--tol`, `--eps`).
  Old-style POLYLINE/VERTEX (Allegro) is read. Parsing:
  `scripts/lib/drawing.mjs`, outlines `scripts/lib/outline.mjs`.
- `scripts/step.mjs <file.step>` — every part of a STEP assembly in the board
  frame (box, height above the board's top), `--part <name>` its holes,
  `--match`, `--board`, `--rotate`, `--flip`, `--up y` for a Y-up model. Text parser, no CAD kernel
  (`scripts/lib/step.mjs`).
- `scripts/board.mjs --brd <file>` / `--kicad <file>` — the footprints of an
  Eagle or KiCad layout in the board frame, with side, pad box (and its
  centre), nets and mounting holes; `--outline` as above, `--compare <id>`
  the entry's holes and size against the file's (also in `dxf.mjs`, in its
  frame after `--origin/--flip/--rotate`; `scripts/lib/compare.mjs`);
  `--match`, `--rotate`, `--flip` (`scripts/lib/pcb.mjs`). `tests/drawing.test.ts`
  reads a fixture of every format back to known boxes (`tests/fixtures/`).
- `scripts/fetch.mjs <url> | --board <id> | --all` — vendor drawings in the
  local cache `drawings/` (not committed; zips unpacked, `drawings/index.json`
  maps URL → file), downloaded once; `<url> --board <id>` ties another
  file to a board (a layout next to its product page); `--file <path>` registers a file
  downloaded by hand (Google Drive asks a person), `--list`. Fetch here, not
  with curl into the scratchpad: the next session finds the same files.
- `scripts/demand.mjs github|printables|circuitpython|meshmap|pypi <query…>`
  — demand counts for a perspective list (GitHub code search through `gh`,
  Printables top-N by name with downloads, CircuitPython downloads and rank,
  Meshtastic node share, PyPI last month); `--file` queries, `--out` a TSV
  that a stopped run resumes from. The research itself (signals and their
  traps, where vendors keep drawings, splitting it among agents without
  burning the usage limit): the skill `.claude/skills/demand-research/SKILL.md`.
- Adding a board: the skill `.claude/skills/add-board/SKILL.md` (its
  "which tool for which drawing"), also for the catalog review: drawings a
  person downloads, the review page's captions, the user's OK/BAD report. No new dependencies without the user's
  explicit approval, subagents included.
- `scripts/icons.mjs` — `npm run icons`: the PWA's PNG icons (192, 512, a
  maskable 512, the 180 apple-touch-icon) from `public/icon.svg` in
  Chromium (the template's).
- `scripts/i18n.mjs --file keys.json` — adds keys to all four dictionaries,
  each after an anchor key (`[{ after, key, en, ru, uk, he }]`); a key
  already there is replaced in place. `--remove key,key` takes keys out of
  all four (the strings a maker-kit piece now says).
- `maker-kit/harness` (the kit's `docs/harness.md`) — flags (`parseArgs`),
  a vite server on the app's ports 5273 / 4273 (`--strictPort`; `--preview`
  builds first), fresh pages with a browser locale that collect console
  errors, the run that closes the browser and the server on any outcome,
  CPU throttle. `PLAYWRIGHT_BROWSER` overrides the chromium executable
  (also in `board.mjs` and `dxf.mjs`).

## Architectural invariants

- **maker-kit** (`~/projects/maker-kit`, by git tag in `package.json`) is
  the shared library of the 3D tools: what it has is used, not copied, and
  an option goes into it only when two apps need it (M3 moved the app onto
  it: maker-kit's `plans/PLAN.md`, "M3 in detail", and its deviations).
  From the kit: `core/*` (history, storage records, the project file,
  presets, format, messages), `ui/*` (controls and stepper, cards and list
  cards, the sheet, dialogs and the presets list, the banner, the progress
  bar, the message list, the language button, undo keys, files, the font
  loader — `ui/fonts`, wrapped in `ui/fonts.ts` so that Oswald brings Rubik
  along for Hebrew),
  `3d/mesh`, `3d/stl`, `3d/validate`, `3d/viewer`, `csg/manifold`,
  `csg/thread`, `worker/client` and `worker/serve`, `styles/kit.css`, and
  `maker-kit/harness` for the scripts. The app's own around them:
  `geo/surface` (affine helpers), `geo/csg` (hull, planes, extrude, unions),
  `geo/thread` (sizes, the screw, `perPoint`), `geo/validate` (`assessPart`:
  the kit's gate plus `MAX_PART_MM`, `STL_BRAND`), `worker/protocol`
  (`CsgJob`, `isCsgJob`), `render/*` (the scene over the viewer),
  `ui/labelRaster` (a label's one line drawn with the Rubik fallback in its
  CSS font list — the kit's `ui/textRaster` takes one family — and as tight
  to the ink as the labels are laid out).
  Its TypeScript sources: `optimizeDeps.exclude` and vitest's
  `server.deps.inline` in `vite.config.ts`. Its `kit.*` strings are spread
  into the four dictionaries. For joint work: `npm link ../maker-kit`.
  **A change to a kit piece is made in the kit**, never here: a bug or a
  missing piece found in this app is a maker-kit PR with its test there and
  a patch tag (its `AGENTS.md`, "Releases"); this app then moves to the tag.
  No copy of a kit piece, no patch in `node_modules`; what only this app
  needs wraps the kit's piece here.
- `src/geo/` is a pure geometry core and **never imports Three.js**.
- The core works **in millimetres**, z-up, the outer bottom of the case at
  z = 0, the outer bounding box from the origin. The viewer turns it y-up.
- Everything from outside (UI, localStorage, a JSON file, a worker message)
  passes `sanitizeState`. Sanitizers never throw and are idempotent
  (`tests/state.test.ts` fuzzes them). Cross-field limits that depend on the
  computed case size (lid depth) are applied at build time by
  `effectiveLid`, and the panel warns about the clamp.
- **The main thread does not know about WASM.** All CSG lives in
  `src/worker/` and the worker-only geo modules (`csg.ts`, `shell.ts`,
  `parting.ts`, `build.ts`, and the kit's `csg/*` they import); `main.ts`
  must have no import path into them. CI greps the main chunk for
  `manifold`.
- Manifold objects are not garbage-collected: hold them in maker-kit's
  `CsgScope` and `dispose()`.
- Shells are convex, so a loft is built as the **convex hull of its rings**
  (`loft.ts` points → `hullOf`): watertight by construction, no degenerate
  quads where a radius collapses to zero.
- Cross-sections for the lid skirt come from the loft **formula**
  (`section.ts`), not from slicing a mesh: with a flat lid the parting plane
  is exactly the ceiling, where a mesh slice hits a coplanar face. The skirt
  follows the intersection of the cavity sections at both ends of the skirt
  — the cavity is convex, so the prism fits all the way down.
- Rounded `CrossSection.offset` results are `simplify`-ed: clipper leaves
  near-duplicate arc vertices that become zero-area slivers after extrusion
  (it blocked the export at M0).
- Every face has a rigid frame (`face.ts`): z along the outward normal, the
  face at z = 0, (u, v) as seen from outside. The lid is "the part beyond a
  plane at `plate + depth`" in that frame.
- **Never split on a face.** With a flat lid the parting plane is the cavity
  ceiling, and a split there left the body a zero-thickness membrane over
  its opening: watertight, right volume, invisible to every check — and a
  slicer prints a closed box. The cut goes `SPLIT_OFFSET` (0.01 mm) into the
  body; `tests/parting.test.ts` hunts membranes on every shape and face.
- Boards (`src/boards/`): catalog entries are JSON validated strictly by
  `tests/boards.test.ts`; placements live in the layout frame and the whole
  layout is centred in the cavity (`geo/layout.ts`, `caseLayout`). The main
  thread and the worker compute the same layout, so board ghosts
  (`geo/ghost.ts`, no CSG) line up with the worker's case. A ghost's PCB has
  its mounting holes through it (faces triangulated with `earcut`) and a pad
  ring around each, in the ports' colour.
- A board hung from the ceiling (`placement.on: 'ceiling'`, `PlacedBoard.hung`;
  its top still up, `z` the gap from its front to the inner ceiling,
  `CEILING_GAP` 0.3 by default, missing = the floor): its supports are a
  floor board's built in the case turned upside down (`upsideDown`) and
  mirrored back (`fromCeiling`), so they belong to whoever owns the top
  plate. The inner height adds a hung stack to a floor stack under it
  (`stacksHeight`); a hung board's footprint takes its bosses' overhang (a
  top lid's skirt hangs right there). `heldByLid` boards go with the lid in
  the exploded view. Every hung board has its plate's `frame` (w = 0 on the
  plate's outer face): the top raised to the case height (`flatFrame`), or
  the console's slope (`slopeFrame`); its supports are built in that frame.
  On the slope its openings follow its own axes (`tiltedCutter`), a tilted
  edge channel stops just past the wall; the console's heights rise together
  (the angle stays) until it clears the floor and the boards under it.
  A panel with nothing to screw into from the front is `mount.kind:
  'clamp'` (its `mount.holes` are on its back): it always hangs, against
  the plate; posts from the plate beyond its long edges (built like
  standoffs in the plate frame, `clampSolids.ts`), bars across its back
  along the short side (`clamp.ts`): a tab from the nearer post to each
  back hole, or two pressing bars that step aside for parts on the back (`placement.press`).
  The bars of a panel the lid holds are the part `lidClamp`, printed and
  exported with the lid. Whatever stands at a footprint's edge keeps
  `EDGE_KEEP` inside it: the edge is the margin's line, where the cavity's
  corner arcs end (a face on it left collinear ceiling vertices).
- A board on a display's back (`BoardDef.back`: the pattern, the display's
  standoffs, which face turns to it; `placement.back`, nested): placed by
  matching its holes to the pattern (`attach.ts`), it comes after every
  placed board in `layout.boards` with `attached` = the display's index (the
  same `index`), so state indices still match the layout's first entries;
  `placeBoards` leaves it out. No supports; the display's stack depth
  includes it; the pair is one stack for the overlap checks. Its face parts
  are closed by default (`backPortDefault`); captions `<i>b:<port>`.
  The other way round, a floor board may carry a HAT display on top
  (`placement.top`, D9): the same pattern, its transform inverted; the
  display is `carried`, the ceiling comes down to `CEILING_GAP` above its
  front (`gap`), its window flares and its glass gets a rim; the board's
  top parts are closed by default (`ownPortDefault`); captions `<i>t:<port>`.
  Its display part's window flares 45° outwards (`CutterSpec.flare`, built
  as one hull — every section is convex); a rim around its glass
  (`rim.ts` pure, `rimSolids.ts` worker) is a support, so it goes where the
  standoffs go; it steps aside for the board's other top parts, and the
  board's own supports step aside for the glass (`glassKeepOut`). A hung
  board keeps the top edge's rounded zone plus the skirt band from the
  walls (`hungMargin`): only there is the ceiling flat and the skirt clear.
- Keyboards (`kind: "keyboard"`, a `keys` part on top: the field's
  rectangle, `h` the key tops, `base` what stays under the plate, `rows` of
  keys; `knob` and any top part may carry `base`, "through the plate from
  here"). `topHeight` of a keyboard is the tallest part *outside* its field;
  the plate lies on `frontHeight` (`placement.ts`): topHeight over a window
  (the field rises into it), the field's base under a hole per key, key tops
  plus the flange under printed caps, the key tops of a closed field, at
  least the base under a keypad's flange (`glass` on the field). A keyboard
  hangs when added unless its holes are among its keys (`holesAmongKeys`):
  then it stands on the floor and the ceiling comes down to `CEILING_GAP`
  over its front (`stacksHeight`, like a carried display), its default
  standoff height filling the least case (`floorZ`). Printed caps
  (`capSize.ts` sizes, `caps.ts` meshes, pure, no CSG) are built and placed
  by the main thread like printed screws: in their holes in the view, flange
  down next to the part that has the top (`capsWithLid`: the lid on top,
  else the body) in its STL and in Both (part role `cap`); round
  or square with rounded corners (`capShape`, `capR` ≥ `CAP_R_MIN`), their
  width `capSize` kept within `capSizeRange` (the flanges hold and never
  meet). Any board's top buttons may have them too (`placement.buttons:
  'caps'`, `capButtons`: the buttons are one set of keys for `capSizes`;
  the same cap fields; `buttonCapNotes` warns of a flange over a taller
  part). A keyboard that hangs may be held another way than its entry's
  (`placement.hold`, `holdChoices`: screws, rails, clamp bars); `boardOf`
  applies it (`withHold`), so everything downstream sees the board as held.
  A clamped board without a glass rim gets pads from the plate opposite
  each bar end, as high as the gap, with a lip over its edge (`clampPads`,
  `clampSolids.ts`). An edge
  port's `reach` ends its channel inside the case (a plug's slot through the
  plate, the CardKB's Grove), starting behind the body; so does a keyboard's
  connector taller than its front. `plugNotes` (`ports.ts`) says how far
  such a socket stands out of the lid and the gap that sinks it. Rests (`rests.ts` pure, built as floor
  supports in `build.ts`) stand under the free corners of a keyboard held at
  one or two holes. Key notes and warnings: `keyNotes` (`ports.ts`), rest
  warnings `restWarnings` (main thread, next to the collisions).
- Rails on screws (`placement.railScrews`, `rails.ts` pure, `railSolids.ts`
  worker): the rail is the printed-in one's (`railLocal`, its foot
  `RAIL_SEAT` off the plate) with an ear at each end, outwards or along the
  edge (`placement.railEars`); its posts are a support like standoffs, the
  rail rides along in `Support.loose` (screwed down and in its own frame),
  so a hung board's rail turns with its posts. The build returns the
  rails per owner, screwed down (`rails`, `lidRails`: the view) and top
  down from the origin (`railsPrint`, `lidRailsPrint`: the print layout and
  the STL); the ears widen the footprint (`earReach`).
- Supports (`geo/standoffs.ts`) go to the part that owns the floor under
  them (the lid when the floor is the lid), minus whatever of them would
  enter the other part; holes are drilled after the union. A deep side lid
  gets a band of extra cavity on its side (`lidBand`) so supports stay on the
  body's floor. A side lid's skirt has no floor strip (it would hit the
  supports); its cut starts at the opening's real lowest point, which an
  edge fillet lifts above the floor.
- Family entries (`variants`): `entryOf(placement)` is the entry as
  written, `boardOf(placement)` the variant resolved (`resolveVariant`):
  layout, ghosts, cutters and the worker only ever see the resolved board.
  The board card rebuilds when the variant changes (its cut toggles do).
- Header pins (`pins` in an entry, `pins` in the placement): an entry is the
  bare board; soldered pins raise the lowest standoff to `pins.below + 1`,
  and a rail on a pinned edge is the **pin bed** (`pinBedProfile`): one
  extruded profile, no lower lip, a shelf under the header's plastic with a
  slot for the pins.
- A board against walls (`placement.walls`, case frame; `PlacedBoard.walls`):
  on each such side the board, not the margin, sets the inner wall
  (`cavityOf`): its most protruding connector on the facing edge ends at the
  outer surface + `wallOffset`, never closer than `WALL_GAP` to the inner
  wall; the layout aligns to that side instead of centring. Its edge ports'
  channels start at the board edge, since their bodies sit in the wall.
- Batteries (`boards/battery.ts`) are placements in `state.boards` with
  `board: 'battery'` and a `battery` spec; `entryOf` makes them a board
  entry (`batteryDef`: no PCB, no holes, no ports, `def.battery` set), so
  the layout, walls, alignment and overlap checks need nothing new. Code
  that must tell them apart checks `def.battery` (the ghost draws cells,
  the worker builds cradles or a pack's corner stops and clamp posts instead
  of standoffs, `batterySolids.ts`). The clamp bars are a part of their own
  (`clamp`, case frame, as screwed down): exploded they lift, in the print
  layout they lie on their tops right of the rest (`withClamps`), and they
  go with the body (Body and Both).
- Nut slots point towards the board's centre: pointing outwards they cut the
  wall next to a corner standoff.
- Cutters get a few microns of different growth each (`cut.ts`,
  `JITTER_MM`): a row of headers or a vent grid shares planes, and a union
  of prisms with coplanar faces leaves slivers (the Mega found it).
- Openings (`cutters.ts`, `ports.ts`, `cut.ts`): every opening is a prism
  along an axis. An edge port is a channel from the connector's face outwards
  along the edge normal — one rule for flat, round and sloped walls, and
  nothing behind the face is touched. A top element is a vertical column from
  just above it through the ceiling; a part on the underside (`edge:
  "bottom"`), one from just below it down through the floor (with a bottom
  lid, through the lid: the common cutter pass). A user cut goes through the wall of its
  face along the face normal (deeper on a cylinder's curve; a vertical column
  on the console's slope). All cutters are unioned and subtracted once from
  each part, after the skirt, so the skirt and both halves are cut alike.
- Lid fastening (`opening.ts`, `fastening.ts` pure; `lip.ts` worker): the
  opening polygon (convex intersection of the cavity sections at the plane
  and `lip.h` below) carries the skirt, the snaps and the posts. Snap bump
  and groove are the same rod (`CutterSpec`, round) grown by the fit. The
  effective lid depth is at least the walls' rounded zone (`cornerZone`):
  inside it the opening is narrower than the cavity below and a skirt hangs
  free of the walls — snaps found that out. Snaps landing in an opening are
  dropped; posts in an opening are reported. Magnets use the screw posts
  (`postDiameter`), a pocket in each and a facing one in the lid
  (`magnetPockets`); a magnet post stops a fit below the lid's boss, and its
  corner fill stops `POST_STEP` below its top — reaching it, the top face met
  the outer corner's edge on the diagonal: slivers.
  Through bolts (`lid.fastening: 'through'`, `throughAllowed`: a top or
  bottom lid, not a console; elsewhere `effectiveLid` builds screws) turn
  the posts into columns from the far plate's middle to the lid plate, no
  taper; a hole through everything, the screws' head seat in the lid, a
  recessed nut's hex pocket from the far face as deep as `throughBolt`
  (`bolts.ts`, pure) says: the longest standard bolt that does not stick
  out, its end flush with the nut's outer face. The bolts and nuts are
  drawn, not built: `hardware.ts` (pure meshes, role `hardware`), with the
  boards in Both, never in the print layout or an STL.
  Short screws and bolts (`lid.screwLength`, null = auto; `lid.sink`): a
  head sits where `headPlace` (`sink.ts`, pure) puts it — in the plate, or
  sunk below it at the bottom of a well in a **boss**: the post's round
  part, `HEAD_FLOOR` under the seat, at least `BOSS_MIN_H`, clipped a fit
  inside the body's opening below the parting plane and kept half a wall
  into the walls above it (`headBosses`, ∩ the grown cavity in
  `build.ts`); the post or column stops a fit under it. The table's
  counterbore stays in the plate (old files build the same); the user's may
  go below it. `throughBolt` with the user's length splits what a short
  bolt lacks between the head and the nut (`sink`, then the rest to either
  end) as far as the column keeps `POCKET_ROOF`; auto never sinks.
  `lidScrew` (`fastening.ts`): a lid screw's post as it always was, moved
  down under a boss, its hole deepened for the user's screw, never into the
  far plate. A sunk head makes the post as thick as its well
  (`postDiameter(lid, plate)`, `sunkHead`).
  The lid's holes are cut after the skirt is added: the skirt reaches up
  into the plate and filled a deep counterbore back in (a crescent at the
  corner). A head's seat stays `SEAT_WALL` inside the lid's face, and a
  counterbore below the plate goes only as deep as the post or column
  under its boss keeps its room (`lidPosts.ts`, `headLimits`); the sliders
  stop there, the worker clamps a file (`seatedLid`, which `lidPosts`
  returns too, so the main thread's notes match the build).
- Printed screws (`thread.ts` pure, `screwSolids.ts` worker): a single-start
  thread has one horizontal section at every height, turned 360° per pitch,
  so a thread is `CrossSection.extrude` with a twist (one slice per point and
  turn, `perPoint`) — the screw and, grown by the fit, its hole: maker-kit's
  `csg/thread` (`threadRod`, `threadHole`; its form is this app's). The worker returns one
  screw in its own frame (part `screw`); the main thread places the copies
  over the posts (`screwsInCase`) or in a row next to the lid
  (`screwsForPrint`, `lidWithScrews`), for the view and the STL alike.
  `tests/thread.test.ts` turns the screw in its hole: at the right angle it
  touches nothing, at a wrong one it runs into the thread.
- Slivers come from coincident geometry, not from manifold: a rod axis on a
  face (sink it), the web's bottom on the ceiling plane (lift it), two
  stacked prisms of one outline (build one prism and clip it), a part
  reaching `SPLIT_OFFSET` into the other part (stop short of the rim),
  unsimplified clipper offsets. `inspect.mjs --degenerate` shows where;
  `tests/fastening.test.ts` demands zero on every shape, face and fastening.
- Extras (`extras.ts` pure, `extrasSolids.ts` worker): vents, the fan seat
  and keyholes are ExtraCuts on faces and go through `extraCutters` (curved
  walls and the console's slope come for free); vents are thinned out of the
  skirt band, away from floor supports and port openings. Ears and the label
  are additive. The wall mount is on the face the user chose
  (`wallMount.face`, built on `mountFace`; a file without it hangs by its
  back when the floor is the lid, as it did): keyholes through it, ears
  (`earSpecs`, in that face's frame) flush with it out of the walls next to
  it, each with the part its root is in, a 45° gusset on the side that
  hangs in its part's print pose (`printDown`). Closed keyholes (`closedKeyholes`) are additive pads and
  feet whose pockets are cut by the worker after the pads are added (in the
  common cutter pass the pads would fill them back); vents are thinned out
  under them. Labels (`state.labels`, up to 8; an old file's one `label`
  becomes a list of one on its lid's face) are rasterised in the main
  thread (`ui/labelRaster.ts`, fonts in `public/fonts`, loaded lazily) and
  sent with each job (`CsgJob.labels`, one raster per label); the worker
  unions each raster's row runs into a CrossSection and extrudes it on its
  face (`labelSurface`: the face's frame, the console's slope for its top).
  Engraved ones cut both parts; a raised one is split at the parting, each
  piece `LABEL_SEAM` short of it. Warnings: `labelWarnings` (`label.ts`).
- View and export live in one card: the parts tab decides what is shown and
  exported (Both — default and first; Body with its boards; the Lid alone,
  in its print layout), the view row decides how (exploded — default,
  assembled, print layout as in the STL), and a caption over the canvas says
  it in words. Only meaningful choices are offered (`effectiveView`): Both —
  all three; Body — assembled and print layout; Lid — none: it is
  drawn as it prints and as its STL is (and no Boards).
  The chosen mode is kept, so Both brings exploded back. Before, the export
  tab silently switched the view to the print layout, and the review found
  the view toggles "did nothing".
- Print layout (`print.ts`): the body with its opening up, the lid on its
  outer face, printed screws on their heads in a row after the lid; every
  exported STL is in print orientation. A console with a bottom lid lies on
  its slope instead (opening up it would stand on an edge).
- The lid keeps the face the user chose (`lid.chosen`) next to the face it
  is built on (`lid.face`): a change of shape (`withShapeKind`,
  `lidForKind`) puts it back when the new shape allows it (box → console →
  box leaves a top lid on top). The sanitizer only checks the face against
  the shape: it cannot tell a stale choice from one to restore.
- A hinged case (`shape.kind: 'hinged'`, `state/hinged.ts`): the lower
  half's contents are where a single case keeps them, the upper half's in
  `state.hinge.b`. `halfState(state, half)` is either half as an ordinary
  case (the shared footprint as a fixed size, its own height, no wall
  mount; its kind stays `hinged`, which everything reads as a box, and its
  lid faces are top and bottom); `withHalf` writes a card's result back
  (contents only). The panel's cards edit `halfState(state, edited half)`
  through `edited()` / `applyEdit` in `main.ts`; the half and the view's
  angle are view settings (`HalfView`), not in the project. `casesOf`
  gives the cases to build, warn about and draw: one, or the two halves.
  The worker builds each half (parts carry `half`) and keeps the last build
  of each, keyed by its state. The upper half is posed by `upperPose`
  (`geo/hinge.ts`): the hinge along x on the lower half's back and the upper
  half's front, the axis behind them in the closing gap. Its port captions'
  keys start with `u`; a warning's `half` poses its spot.
  Knuckles (`hinge.ts` pure: `knuckleRuns`, `axisSplit`, `knuckleStrip`;
  `hingeSolids.ts` worker): `halfHinge(state, half)` goes to `buildCase`,
  which adds them to the body after the supports, minus the lid, and
  drills the axle's holes (`axleHoles`: a pin's, or a screw's with its head
  seat and nut pocket in the block's end knuckles; a snap's bar added to
  the lower half between its knuckles and the upper half's split rings;
  `barrelMin` keeps a wall around them) — before the openings, so a port through the hinge
  wall cuts them (and `knuckleCutWarnings` says so). A knuckle is the hull
  of its barrel and a strip of its wall; past the strip it keeps
  `KNUCKLE_LID_GAP` off the wall (the lid lifts past it). A half with its
  lid on the bottom prints on its inner face: `axisSplit` keeps its barrels
  under that face; both lids on the bottom cannot print (a warning).
  `tests/hinged.test.ts` turns the upper half from closed to open flat and
  demands zero shared volume at every 15°. Golden entries of a hinged state
  are per half (`<name>:a`, `<name>:b`); `inspect.mjs` reports each half.
  Cables (`hinge.cables`): a slot per cable through each half's hinge wall
  (`HalfHinge.slots`, cut by `cableCutters` in the common cutter pass,
  source `cable`); `knuckleRuns` keeps the knuckles off them; `hingeNotes`
  gives the slot-to-slot length over the opening and the corner/overlap
  warnings.
  A printed hinge (`hinge.kind: 'leaves'`, `HalfHinge.leaf`, `leafLayout`):
  each half's leaf (plate on its wall, knuckles on pedestals up to the axis —
  past it, turning, they would enter the other wall) is the part `hinge`
  of that half's build, in its frame; the half gets pads (clear of the
  skirt, `padZ`) and the screws' holes. The view draws each leaf with its
  half; the print layout poses the upper leaf closed (`upperPose(fold, 0)`)
  and lays both on their wall faces behind everything (`hingeForPrint`).
  Cones (`axle: 'cones'`, leaves only) print in place. The axle's solids are
  shared by both kinds (`axleSolids`).
  Side pivots (`hinge.place: 'sides'`, `pivotLayout`, `pivotSolids`): no
  knuckles on the back (`runs` empty, the axis `clearance` behind the
  walls); per side the lower half's cheek on its wall, the upper half's one
  layer out on a spacer that stands past the lower cheek's strip; the axle
  across both discs. A printed hinge's side cheeks are split by x and laid
  flat one by one (`sideCheeksForPrint`). No cones there (`axlesFor`).
  The gap (`gapOf`): automatic from `innerProtrusion` of both halves
  (`topProtrusion` in `ports.ts` plus a raised label on a top lid), or the
  user's. Magnets (`magnetBosses`): two bosses under each inner face's
  plate, built as supports of that plate in `buildCase` (so the owner and
  the pocket follow the support rules).
- Visible text comes only from `src/i18n/` dictionaries; `en.ts` is the
  reference and gives `Key`. The core and the worker speak in message codes
  (`geo/message.ts`). A test fails on any Cyrillic or Hebrew in a string
  literal under `src/` outside `src/i18n/`.
- Hebrew mirrors the whole page: `<html dir="rtl">` (`direction()` in
  `src/i18n`, set by `ui/staticText.ts`), the panel on the start side, the
  right. `style.css` uses logical properties only; physical are the port
  captions and warning badges over the view (placed by their pixels) and the
  label's anchor grid (`direction: ltr`: a picture of the face).
- The page's frame and its pieces are maker-kit's (`maker-kit/ui/*`,
  `styles/kit.css`): the top bar, the sheet, dialogs, the banner, the bar
  over the view, the message list, the list cards; `style.css` holds only
  the app's own pieces, mobile first.
- No `as` casts (oxlint `typescript/consistent-type-assertions`, `.oxlintrc.json`);
  `as const` is allowed. Every rule turned off there says why.

## What costs what

Measured on an M1 Mac in Node (`scripts/inspect.mjs`; the worker in the
browser is within ~10 % of it):

| Build | Segments | Time | Triangles (body + lid) |
|---|---|---|---|
| default Pi 4 case (preview) | 12 | 75 ms | 6k |
| default Pi 4 case (export) | 24 | 130 ms | 12k |
| `pi4-desktop` preset (back vents, snaps; no label in Node) — preview | 12 | 135 ms | 12.6k |
| `pi4-desktop` — export | 24 | 0.27 s | 29k |
| `pi4-desktop` — finest export | 64 | 1.0 s | 113k |
| default Pi 4 on printed P6 screws — preview | 12 | 275 ms | 27k + a 6.3k screw |
| printed P6 screws — export | 24 | 1.3 s | 175k + a 50k screw |
| printed P6 screws — finest export | 64 | 2.8 s | 317k + an 87k screw |
| `klipperscreen-console` (TFT50 on the slope, a Pi on its back) — preview | 12 | 260 ms | 14k |
| `ha-wall-panel` (Touch Display 2, a Pi 5 on its back) — preview | 12 | 250 ms | 19k |
| `ha-wall-panel` — finest export | 64 | 1.6 s | 97k |
| CardKB with printed caps — preview | 12 | 135 ms | 12.5k + 9.6k of caps |
| CardKB with printed caps — finest export | 64 | 0.75 s | 64k + the caps |
| KeebDeck Basic, a hole per key — preview | 12 | 260 ms | 19k |
| `pi4-desktop` on M3 through bolts, recessed nuts — preview | 12 | 140 ms | 8k |
| `pi4-desktop` on M3 through bolts — finest export | 64 | 0.77 s | 33k |
| default Pi 4 on M3 × 16 through bolts, the heads sunk into bosses — preview | 12 | 160 ms | 9k |
| the same — finest export | 64 | 0.93 s | 38k |
| `repair-station-clamshell` (two halves, a printed hinge; the caps not counted) — preview | 12 | 260 + 130 ms (a half's build is reused while the other is edited) | 18k + 9.6k + 2k of leaves |
| `repair-station-clamshell` — finest export | 64 | 2.1 + 0.76 s | 94k + 46k + 10k of leaves |

Decided at M1 and confirmed at M8: the preview is the exact case (the same
pipeline as the export, 12 segments per quarter arc), rebuilt 120 ms after
the last edit; even the heaviest preset stays under the 300 ms the plan set
as the limit, so the preview never drops vents or the label. Vent slots and
round holes are the bulk of the triangles.

Scripts: `npm run check` ~25 s (1309 tests); `npm run smoke` ~3.5 min
on the dev server (export times printed); CI's `smoke --preview` ~4 min
after its build.

Golden tests pin volumes and triangle counts of a fixed set of states;
regenerate knowingly: `UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts`
prints which states changed, were added or removed — check that only the
ones you meant moved.
Add a state when a feature lands, never edit an old one.

## Presets

Built-in presets: one JSON file each in `src/state/presets/<id>.json`
(`{ id, state }`; `state` is laid over the default (maker-kit's `overlay`) — objects
merge, lists and values replace — and sanitized), imported in the menu's
order by `src/state/presets.ts`. 📄 New opens `BLANK_PRESET` (maker-kit's
`{ id: 'blank', listed: false }`): plain-box's state as "New case" (one
name in every language), not in the list, found by its ref, one undo step.
`tests/presetFile.test.ts` fails on a file
that is not imported, not named after its id, or has a key the sanitizer
would drop (a typo). `pi4-desktop`, `esp32-sensor-box`,
`esp32-18650-box`, `arduino-uno-box`, `klipperscreen-console`,
`ha-wall-panel`, `repair-station-clamshell`, `plain-box`. Each is
built by `tests/presetsBuild.test.ts` (closed, no slivers, no overlap, no
layout warnings; a hinged one per half, with no hinge warnings). A preset's name is the dictionary key
`preset.<id>.name`, the same English string in every language (not
translated: the review asked for one name; `tests/i18n.test.ts` holds it);
its note is `preset.<id>.note`, translated. User presets
(`state/userPresets.ts`, key `caseconstructor_user_presets_v1`) are
maker-kit's: ids `u<n>` (a ref is `u:<id>`), stored as `{ version: 1,
presets }`; the bare list by name before maker-kit is read with ids. 💾
under a saved name replaces that preset (its id and place kept).

The current project (`state/currentProject.ts`, a maker-kit storage record,
key `caseconstructor_current_v1`, version 2: the state, the open preset's
name and ref; version 1's ref by a user preset's name becomes its id) is
written on every `applyState` and `setPresetRef`, and again on `pagehide` /
a hidden tab. Startup opens it, or the first preset (`PRESETS[0]`) when
there is none; so a fresh browser — the smoke's, snap's — starts from
`pi4-desktop`, not `defaultState()`. A failed write (maker-kit's `saveRecord` →
`'ok' | 'blocked' | 'full'`, the user presets' too) is
shown in the banner `#storageNote` under the top bar (maker-kit's
`ui/banner`): the project's line while it fails, a preset's until its
Dismiss or a successful preset action. Never in the message list: every
rebuild rewrites it.
The preset is shown as open on the button only while maker-kit's
`presetStatus` is `same` (the dialog keeps it current, marked "changed"):
`presetSignature(state)` — the state without the parts tab, resolution and
print layout — equals the preset's; undo back to it shows it again. A
project file's name (no ref) has nothing to compare with and stays.

## What is not in v1

`docs/limitations.md` — decided omissions and known limits.

## Control ids

Boards: `#boardAdd` opens `#boardPicker` (`#boardSearch`, rows
`#boardList [data-board="<id>"]`, batteries `[data-board="battery-<kind>"]`, `#boardPickerClose`); with two boards or more
`#boardsArrange_row|column|compact` and `#boards_gap` (geo/arrange.ts);
per board
`#board<i>_x|_y|_z`, `#board<i>_on_floor|ceiling` (not a battery; on a console the ceiling is the slope), `#board<i>_gap` (hung; instead of `_z`), `#board<i>_bevel` (a hung display), `#board<i>_clampPress` (a clamped panel), `#board<i>_back` (select; a display with a back pattern), `#board<i>_back_rot_0|90|180|270`, `#board<i>_back_standoff`, `#board<i>_back_cut_<port>`, `#board<i>_top` (select; a floor board with holes), `#board<i>_top_rot_0|90|180|270`, `#board<i>_top_standoff`, `#board<i>_top_cut_<port>`, alignment (two boards or more) `#board<i>_align`
(details), `#board<i>_alignRef`,
`#board<i>_align_left|centreX|right|nextX|front|centreY|back|nextY|height`, `#board<i>_rot_0|90|180|270`, `#board<i>_wall_front|back|left|right` (toggles; not on a cylinder), `#board<i>_wallOffset`, `#board<i>_screw`,
`#board<i>_hole_tap|insert|nut` (also rails on screws), `#board<i>_railScrews` (boards held by rails), `#board<i>_railEars_out|along`, `#board<i>_buttons_hole|caps` (boards with top buttons; the cap controls below then show), `#board<i>_pins` (boards with header rows), `#board<i>_variant` (family entries), batteries `#board<i>_battery` (select), `#board<i>_cells_1…4`, `#board<i>_pack_w|_d|_h`, port toggles
`#board<i>_cut_<portId>`.
Custom board: `#boardCustom`; editor ids `#board<i>_custom_name|_w|_d|_t|_topHeight|_bottomHeight`,
`#board<i>_keys_window|holes|caps`, `#board<i>_keyFit`, `#board<i>_capShape_round|square`, `#board<i>_capR`, `#board<i>_capSize`, `#board<i>_hold_holes|rails|clamp` (keyboards),
`#board<i>_custom_mount` (select), `_rails`, `_screw`, holes `_hole<h>_x|_y|_d|_remove`,
`_hole_add`, ports `_port<p>_type|_edge` (selects), `_port<p>_<field>`, `_port<p>_remove`,
`_port_add`, `_save`. The card rebuilds only when a custom board's structure changes
(`customSignature`), so a number input keeps its focus while typing.
Extras: folding cards `#card_vents`, `#card_fan` (no checkbox: on while a face is pressed); vents
`#vents_face_<face>` (toggle buttons, any number pressed), `#vents_pattern_slots|hex|round`,
`#vents_along_x|y`, `#vents_size|_pitch|_margin`; fan `#fan_face_none|<face>`,
`#fan_size_25…60`, `#fan_x|_y|_screwD`; wall mount
`#mount_kind_none|keyholes|ears`, `#mount_face_<face>` (the face against the wall), `#mount_keyhole_through|closed`, ears
`#mount_earCount_1…4`, `#mount_earWalls_leftRight|frontBack|topBottom|one` (the pairs next to the face against the wall),
`#mount_earWall` (select), `#mount_earAlong_centre|ends`, `#mount_spacing`, `#mount_screwD`; labels
`#labelAdd` (up to 8), per label `#label<i>_face` (select), `#label<i>_text`, `#label<i>_font`, `#label<i>_size`, `#label<i>_raised`, `#label<i>_depth`,
`#label<i>_anchor_<anchor>` (a 3 × 3 grid: topLeft … bottomRight), `#label<i>_margin` (off the centre), `#label<i>_x|_y`, `#label<i>_turn_0|90|180|270`, `#label<i>_angle`.
Openings: `#cutAdd`; per cut `#cut<i>_face` (select), `#cut<i>_shape_rect|round`,
`#cut<i>_x|_y|_w|_d|_h|_r` (`_d` is the diameter of a round cut).
Case card: `#case_kind_box|cylinder|console|hinged`, `#case_cornerR`, `#case_edgeR`,
`#case_wall`, `#case_floor`, `#case_auto`, `#case_w`, `#case_diameter`,
`#case_d`, `#case_h`, `#case_hA|_hB` (hinged), `#case_frontH`, `#case_backH`.
Hinged: the card `#hingeCard` (`#hinge_gapAuto`, `#hinge_gap`, `#hinge_magnets`, `#hinge_magnet`, `#hinge_layout_ends|full`,
`#hinge_knuckles_3|5|7`, `#hinge_length` (two blocks), `#hinge_barrelD`,
`#hinge_clearance`, `#hinge_axle_pin|screw|snap|cones`, `#hinge_pinD`, `#hinge_pinFit` (a pin),
`#hinge_screw_M2|M2.5|M3` (a screw), `#hinge_kind_knuckles|leaves`, `#hinge_place_back|sides`,
`#hinge_axle_cones` (leaves only), `#hinge_leafScrew_M2|M2.5|M3`, `#hinge_leafHole_tap|insert|nut` (leaves)), cables `#cableAdd`, per cable
`#cable<i>_kind_flat|round`, `#cable<i>_through_wall|face`, `#cable<i>_x|_w|_t|_d|_plugW|_plugH`, the half switch `#halfBar`
heading the frame `#halfGroup` (class `on` when hinged) round the Boards, Lid,
Openings and Labels cards (`#edit_half_a|b`; the wall mount's card `#mountCard`, the whole case's, stands after it and hides when hinged), the view's angle `#view_angle` (in the View and export
card).
Lid card: `#lid_face_<face>`, `#lid_depth`, `#lid_fastening_snaps|screws|magnets|printed|through`
(through disabled on a console and with a side lid),
`#lid_screw` (select; screws and through bolts), `#lid_screwLength` (select: `auto` or a length; screws and through bolts),
`#lid_hole_tap|insert|nut` (screws only),
`#lid_nut_hex|nyloc`, `#lid_nutAF`, `#lid_nutH`, `#lid_nutReset` (when set),
`#lid_nutPlace_recessed|surface` (through bolts only), `#lid_sink_head|nut|both` (through bolts of a chosen length, a recessed nut), `#lid_magnet` (select),
`#lid_magnetFit` (magnets only), `#lid_thread` (select), `#lid_threadFit`
(printed screws only),
`#lid_head_none|counterbore|countersunk` (screws and through bolts), `#lid_headD`, `#lid_headDepth` (counterbore), `#lid_headReset` (when set), `#lid_lipH`,
`#lid_lipT`, `#lid_fit`.
View and export card (`#exportCard`): parts `#tabBoth` (first, default),
`#tabBody`, `#tabLid`; view `#viewExploded` (default), `#viewAssembled`,
`#viewPrint`; the lid's place in the Both STL (Both only) `#print_lid_auto|right|behind`, `#print_gap`; `#viewBoards`, `#viewPortNames` (connector names over the ghosts), `#viewWarnings` (badges and red boxes where the warnings point: `Message.spot`, `scene.setSpots`; list lines `#messages [data-warn="<n>"]`; `window.__case.warnings()`), `#viewXray`; `#resolution`, `#exportBtn`. The
caption over the canvas `#viewCaption` says what is shown and scrolls to the
card. The page's handle: `window.__case.drawn()` lists the roles drawn last,
`drawnParts()` the meshes with their offsets. Port captions (`#portCaptions`, an overlay over
the canvas with no pointer events: `scene.setCaptions`, placed after each
frame the viewer draws (`onFrame`) and at once when they change; nearest
first, a caption overlapping another hidden, a warning's badge never:
`render/captions.ts`) show with the board ghosts; a tap on
one (the canvas's tap handler, `scene.captionAt`) toggles its port's
opening. `window.__case.captions()` lists the shown ones with their canvas
positions. `#viewPortNames` turns them off (on by default; disabled with
the boards hidden or in the print layout).
The view is maker-kit's viewer (`render/scene.ts` keeps the app's handle
over it): frames on demand, the kit's light and grid, the model fitted at
1.7× its bounding sphere, `look` for `snap.mjs --camera`.
Mobile: on a narrow screen the case is fitted above the settings sheet
(`scene.setBottomInset` → the viewer's `setInset`): the canvas stays full
size under the sheet and the picture slides without stretching. Until the
person turns or zooms, the sheet fits it again (its scale changes); after
that it only moves it. The smoke measures the case on screen in both
states after a tap on the view (`window.__case.project`).
Idle rotation (`render/idleTurn.ts`, tested with fake time): after
`IDLE_MS` (30 s) with no pointer, wheel, key, touch or input event the
view turns around the case, a loop of the viewer's `turn` (a turn per
`IDLE_TURN_S`, easing in), and stops at the next one; none with
`prefers-reduced-motion`.
Below 1024 px the panel is maker-kit's bottom sheet (`ui/sheet`): `#panelBtn`
opens it, its handle `#sheetClose` or a tap on the view closes it; from
1024 px it stands beside the view. The canvas stays live under the open
sheet (no backdrop): drags turn the case, pinches zoom it; the view's taps
stay the app's (`main.ts`, `TAP_MOVE_PX` / `TAP_MS`): a caption toggles its
port, a badge opens, an empty tap closes the sheet.
Top bar: `#presetBtn` (the dialog `#presets`, its list `#presetList
[data-ref="b:<id>"|"u:<id>"]`: `.preset-pick` a built-in one, a user one's
name field renamed on change, `.preset-open` ↗, `.preset-delete`),
`#newBtn` (📄: the blank preset), `#saveBtn`, `#fileOpenBtn`, `#fileSaveBtn`, `#fileInput`, `#undoBtn`,
`#redoBtn` (maker-kit's `ui/historyKeys`), the language `.lang-field select`.
Under the top bar, the storage banner `#storageNote` (its `.link-button` dismisses a preset's note).
The lists (boards, openings, labels, cables) are maker-kit's list cards
through `ui/boxList.ts`: rows `#board_<i>`, `#cut_<i>`, `#label_<i>`,
`#cable_<i>`, each with ✕ `…_<i>_remove`; the controls inside keep
`#board<i>_…`. The board picker is a dialog `#boardPicker` (`#boardSearch`,
`#boardList [data-board="<id>"]`).
The messages: one list `#messages` (maker-kit's `ui/messageList`), the
blockers first (`.message.bad`), then `.message.warn` and `.message.info`
(`data-code`); the counts over it `#messageCount`.
