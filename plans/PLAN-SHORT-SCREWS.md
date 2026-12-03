# Case Constructor — short screws and bolts: sunk heads, sunk nuts

**Status: done (2026-12-02), the branch `short-screws`, PR #26.**

Written on 2026-12-02 from the user's request. Items S1…S6; the order is at
the end.

Same rules as PLAN.md: TDD, golden tests for new geometry (a new state per
feature, old ones untouched), `npm run check` and `npm run smoke` before
each commit, `docs/` and all four dictionaries in the same commit,
deviations recorded at the end of this file. The work goes on the branch
`short-screws`, one commit per item.

## What the user asked for

Sometimes the only bolts at hand are shorter than the case is high. The
case should meet them halfway: sink the places where the bolt's head and
its nut sit, so a short bolt still reaches. The same for short
self-tapping screws.

## What is there now

- **Through bolts** (`bolts.ts`, `throughBolt`): the app picks the bolt —
  the longest standard length that does not stick out of the far face; a
  recessed nut's hex pocket goes as deep as that bolt needs (up to
  `POCKET_ROOF` under the column's top). The user cannot say which bolts
  they have. The head sits on the lid's face, in a counterbore or a
  countersink in the lid's plate, never deeper than the plate less
  `HEAD_FLOOR` (0.6 mm).
- **Lid screws** (`fastening: 'screws'`): the post rises to the lid's plate
  less the fit, whatever the lid's depth; the hole in it is
  `POST_LEN − 1` (7 mm) deep, less on a flat lid (6.8). The screw passes
  only what is left of the plate under its head and the fit, then goes into
  the post: an M3 × 6 holds already, and sinking the head does not change
  the length it needs. Nothing says which screws to buy: on the default
  case (a 2 mm plate, a counterbore) only M3 × 6 fits — an M3 × 8 bottoms
  out in its 6.8 mm hole.

## Decisions (2026-12-02, with the user)

- **Q1. Where a short bolt's missing length goes**: the user's choice —
  *the head* (default), *the nut*, or *both*, by half. The head is the
  default because it is the easier assembly: the case stands on its far
  face, the nuts lie in their shallow pockets, held by the table, the bolts
  drop into the head wells from above and are tightened with a long key. A
  deep nut must be put in with the case upside down.
- **Q2. The length**: a list of standard lengths (ISO 4762's preferred
  ones, 4…100 mm) with *auto* first. Auto is today's choice, unchanged.
- **Q3. Short self-tapping screws**: the lid's screws into posts, with the
  same *Screw length* list: the post's hole follows the length (deeper for
  a long screw); the counterbore may go deeper than the plate (a boss under
  the lid), so a pan head sinks fully even in a thin lid; the panel names
  the screws to buy (auto) or says how far yours go into the posts, too
  short or too long.

Decided while planning (not asked):

- **Auto stays as it is.** With *auto* nothing moves: the nut takes the
  rounding to a standard length, as now, and the *sink* choice is hidden.
  Old files and the golden states build the same.
- **A head sunk below the plate** sits at the bottom of a *well* (the head
  seat's diameter + 0.4 mm) in a **boss** under the lid's plate: the
  post's round part, a fit inside the body's opening below the parting
  plane; `HEAD_FLOOR` of plastic under the head, the boss at least
  `BOSS_MIN_H` (0.5 mm) high (a thinner one would be a step of near-zero
  side faces). The post or column under it stops a fit below the boss. A
  countersunk head sunk this way has its full 90° cone at the bottom of
  the well; a flat head sunk is a counterbore.
- **A bolt longer than the case** (a recessed nut): its end stands out of
  the far face, with a warning naming the longest that fits (sinking the
  head would only push it further out); a nut on the face takes it as now
  (the end stands out past the nut).
- **A nut on the face** never sinks: a short bolt sinks its head; the
  *sink* choice is hidden.
- **Limits.** Between the nut's pocket (or the far plate) and the column's
  top at least `POCKET_ROOF` (2 mm) of column stays. What the column
  cannot take is a warning: "too short, at least N mm" — and the case is
  built with both ends as deep as they go.
- **The column or post with a well** is as thick as the well + 2 ×
  `BOSS_WALL`: for through bolts as soon as a length is chosen (the head
  may sink), for screws when the counterbore is deeper than the plate.
  `postDiameter` takes the plate for that.
- **Screws' grip.** A screw holds with 1.5 × d in the post (a tapped hole or
  an insert; at least 3 mm), through the nut with a nut (2 mm + the nut's
  height). *Auto* names the standard lengths between that and the hole's
  bottom; a chosen length deepens the hole to its tip + 0.5 mm, never into
  the far plate (past it: a warning, "at most N mm").

## S1. State, sanitizer, the Lid card

**Plan.**
- `SCREW_LENGTHS` (`bolts.ts`; `BOLT_LENGTHS` becomes it, starting at 4).
  `LidState.screwLength: number | null` (one of the list; anything else is
  null = auto), `LidState.sink: 'head' | 'nut' | 'both'` (default `head`).
- The Lid card: `#lid_screwLength` (select: auto and the lengths; screws
  and through bolts), `#lid_sink_head|nut|both` (through bolts, a recessed
  nut, a length chosen). Another screw size keeps the length.
- i18n: the labels, hints, the options — four dictionaries via
  `scripts/i18n.mjs`.

**Tests.** The sanitizer (fuzzed with the rest; an old file without the
fields; a length off the list); the card shows and hides the rows (DOM
test).

## S2. Geometry, pure

**Plan.**
- `sink.ts`: `headPlace(lid, plate, sink)` — where the length is measured
  from (under the head, a countersunk head's top), the seat's bottom, the
  lid's boss (or none), the post's top. The table's counterbore depth stays
  in the plate; the user's may go below it.
- `bolts.ts`: `throughBolt` with the user's length: how much the head and
  the nut sink (the choice, then the rest to the other end, each as far as
  the column allows), how much the bolt lacks or sticks out; the shortest
  and longest standard lengths that fit, for the warnings.
- Lid screws: `lidScrew(lid, plate, zp, depth)` — the grip, the hole's
  depth, the post's straight bottom; `postFoot` and `lidBand` follow it.
- `postDiameter(lid, plate)`, `postSpots(…, plate)`; `headLimits`' depth
  goes past the plate as far as the post or column keeps its room
  (`HEAD_DEPTH_MAX` stays 10).

**Tests.** Known cases: a 16 mm bolt in a 40 mm case sinks the head by
the right amount for each choice; too short (the warning's numbers); too
long; a nut on the face; auto unchanged for every existing golden state
(the same numbers as before). Screws: grip and hole for tap, insert and
nut; the default case names M3 × 6.

## S3. Geometry, the worker

**Plan.** `lip.ts` `postSolids`: the boss (one prism, clipped a fit inside
the opening below the parting plane), the well and the seat at its bottom,
the column or post up to a fit under the boss, the screws' deeper hole and
post. `build.ts` clamps a file's counterbore depth to `headLimits`.

**Tests.** `tests/fastening.test.ts`/`throughBolts.test.ts`: closed, no
slivers, no overlap, for each sink on a box (top lid, bottom lid) and a
cylinder; the well is empty down to the head, the boss is solid under it,
a clear line along the bolt; a screw boss on a flat and a deep lid.
Golden: three new states (a short bolt sunk at the head, M3 countersunk;
both ends on a cylinder; screws with a counterbore below the plate and a
long screw). `inspect.mjs` timing.

## S4. Notes and warnings

**Plan.** Through bolts: the bolt note keeps its form with the chosen
length; a sunk head adds how deep and how to assemble; too short
(`warn.boltTooShort`, the shortest length that reaches), sticks out of
the far face
(`warn.boltSticksOut`, the longest that fits). Lid screws: what to buy
(auto, by hole kind), how far yours go in, too short / too long. The
counterbore's clamp warning names the new limit. A boss is looked for in
openings along its height.

**Tests.** Each note on a state made for it; the presets stay without
warnings (`tests/presetsBuild.test.ts`).

## S5. The view

**Plan.** The bolts drawn at their sunk heads, the nuts in deeper
pockets (`hardware.ts` from `throughBolt`); the exploded lid lifts by the
boss's reach as well, so it clears the body.

**Tests.** The hardware's boxes for a sunk head; `drawn()` unchanged.

## S6. Docs and smoke

`docs/lid.md`: *Screw length*, *Sunk*, the boss and the well, what to buy;
`CLAUDE.md`: control ids, the invariant, the smoke's list, a timing row;
`scripts/smoke.mjs`: a short bolt with each sink, screws with a length and
a deep counterbore, exports.

## Order

S1, S2, S3, S4, S5, S6 — each item's docs as it lands.

## Deviations

- **Decisions, a bolt longer than the case.** Planned: the head sinks so
  the end stays inside the far face. Sinking the head moves the whole bolt
  further down: it would only stick out more. Built: the end stands out,
  `warn.boltSticksOut` names the longest length that fits.
- **S3, the boss above the parting plane.** Planned: clipped inside the
  lid's narrowest section (`upperSection`), as a post rising into a deep
  lid is. On a side lid that section is narrowed by the vertical corners'
  arcs and cut away part of the floor under the head. Built: unclipped in
  the face frame above the plane, then intersected in `build.ts` with the
  cavity grown by half the thinner plate (`innerSolid(…, −wall/2)`), so it
  merges into the lid's walls and never pokes through them; below the
  plane a fit inside the opening, as planned.
- **S6, the smoke's counterbore step.** It checked that the depth slider
  stops in a 2 mm plate; it now checks that 5 mm goes below the plate.

- **Commits.** One commit for S1…S6 instead of one per item: the items
  share the new pure modules (`sink.ts`, `lidScrew`), and `npm run check`
  and the smoke ran on the whole.
- **S6, the head seat's width.** A counterbore below the plate thickens
  the post round its well, which moves the post inward, so the lid's edge
  leaves room for a wider seat (12.6 mm for an M3 under a 5 mm counterbore
  in the default case). Consistent — the seat still keeps `SEAT_WALL` to
  the edge — but the smoke's widest-seat check (under 12 mm) now runs
  before the deep counterbore.
- **S1, the list's place.** Planned in `bolts.ts`; `SCREW_LENGTHS` lives
  in `fasteners.ts`: the lid's sanitizer needs it, and `bolts.ts` imports
  `lidSpec.ts`.
