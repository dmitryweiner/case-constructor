# Lid

**Lid on** — the face the lid sits on: top, bottom, front, back, left or
right. A cylinder has its lid on the top or the bottom; a console on any face
except its sloped top. When the shape cannot have the face you chose, the
lid moves to an allowed one and the panel says so; the face you chose comes
back with a shape that allows it (box → console → box keeps a top lid on
top). With a bottom lid the case is an upturned cup and the floor plate is
the lid.

| Parameter | Range | Default | Notes |
|---|---|---|---|
| Lid depth | 0–60 mm | 0 | 0 = a flat plate; more = the lid takes this much of the walls. Never less than the rounded zone of the walls (the inner corner radius for a side lid, the inner edge fillet for a top or bottom lid): the parting line runs where the straight walls begin, so the skirt sits against them. Limited so the body keeps room for the skirt. The panel says when it raises or clamps the depth |
| Fastening | snaps / screws / magnets / printed screws / through bolts | snaps | see below; through bolts only with a top or bottom lid on a box, a cylinder or a hinged half |
| Screw | M2 / M2.5 / M3 / M4 | M3 | screws and through bolts |
| Screw length | auto / 4 … 100 mm | auto | screws and through bolts: the ones you have (under the head, overall for a countersunk one, ISO 4762's lengths); auto names what to buy — see *Short screws and bolts* |
| Hole in the posts | tap / insert / nut | tap | as for board standoffs (docs/boards.md) |
| Head | flat / counterbore / countersunk | counterbore | flat — the head sits on the lid; counterbore — a pocket the head's diameter + 0.4 mm, its height deep; countersunk — a 90° cone |
| Head diameter | 2–16 mm | from the table | counterbore and countersunk; the screw head's diameter (the seat adds 0.4 mm), at least the screw + 1 mm, at most what leaves 0.8 mm of plastic to the lid's edge (the slider stops there; a file asking for more gets a warning). The table: a pan head for a counterbore (M2 3.8, M2.5 4.5, M3 5.5, M4 7), a countersunk head by DIN 7991 (M2 4, M2.5 5, M3 6, M4 8) |
| Counterbore depth | 0.5–10 mm | the pan head's height | counterbore only. By default within the lid plate (less 0.6 mm); set deeper, the head sinks below the plate into a boss (see *Short screws and bolts*), as far as the post under it still fits in the case (the slider stops there; the panel says when a file asks for more) |
| Nut | hex / nyloc | hex | through bolts only: a plain hex nut (DIN 934: M2 4 × 1.6, M2.5 5 × 2, M3 5.5 × 2.4, M4 7 × 3.2 — across flats × height) or a nyloc one (DIN 985, as wide: M2 2.8, M2.5 3.5, M3 4, M4 5 high) |
| Nut across flats | 3–14 mm | from the table | through bolts only; the pocket adds 0.4 mm |
| Nut height | 1–8 mm | from the table | through bolts only |
| Nut sits | recessed / on the face | recessed | through bolts only: in a hex pocket in the far face, or standing on it |
| Sink | the head / the nut / both | the head | through bolts of your length with a recessed nut: where a short bolt's missing length goes |
| Magnet | 5 × 2 … 10 × 3 mm | 6 × 3 | magnets only: disc diameter × height |
| Magnet fit | 0–0.5 mm | 0.2 | magnets only: added to the magnet's diameter for its pocket |
| Thread | 4 × 1 / 6 × 1 / 8 × 1.25 / 10 × 1.5 mm | 6 × 1 | printed screws only: major diameter × pitch |
| Thread fit | 0.1–0.8 mm | 0.35 | printed screws only: radial clearance of the threaded hole; raise it if the screw goes in hard |
| Skirt height | 1.5–10 mm | 3 | how far the skirt drops into the body |
| Skirt thickness | 0.8–4 mm | 1.2 | |
| Fit clearance | 0–0.6 mm | 0.2 | gap between the skirt and the walls; raise it if the lid is too tight on your printer |

*Head from the table* drops your diameter and depth; another screw size
does too. *Nut from the table* drops the nut's numbers; another screw size
or nut kind does too.

The skirt follows the opening of the body at the parting plane, so it fits
rounded corners and fillets and never makes an undercut.

## Snaps

Half-round bumps (0.6 mm high, 10 mm long, shorter on a small case) on the
outside of the skirt, 1.5 mm above its end; the body gets matching grooves,
grown by the fit clearance. Two per side longer than 40 mm, one otherwise; a
cylinder gets four at 90°; a side lid has none along the floor (its skirt has
no strip there — it would run into the standoffs). A snap that would land in
a port opening is left out. Snaps print without supports and rely on the
spring of the skirt and the walls.

## Screws

A post in every corner of the opening: a round boss as close to the corner as
it fits, filled out to the walls, 8 mm deep below the parting line with a 45°
taper under it (prints without supports). With a deep lid the post rises
inside the lid, a fit clearance away from its walls. The lid gets a through
hole (screw + 0.4 mm) above every post, with the chosen head seat. The skirt
steps around the posts. With "Size from boards" the case grows so the posts
clear the boards; a post that still runs into a board, or stands in the path
of a port opening, is reported. The panel names the screws to buy; a length
of yours deepens the posts' holes (see *Short screws and bolts*).

## Magnets

The same corner posts as for screws, each with an open pocket for a disc
magnet (diameter + the magnet fit, as deep as the magnet is high, a 0.5 mm
chamfer at the mouth); the lid gets a matching pocket above every post — in
a boss under its plate where the plate is too thin to hold the magnet with
0.6 mm of plastic left over it. Both magnets sit flush, and their faces meet
across the fit clearance. The posts are thicker than screw posts (magnet +
2 × 1.6 mm), and "Size from boards" makes room for them.

Press the magnets in after printing (a drop of glue if they sit loose), each
pair attracting: mark one face of every magnet before inserting. Do not melt
them in like heat-set inserts: neodymium loses its strength for good above
~80 °C. The skirt still centres the lid; the magnets only hold it.

## Printed screws

The screws are printed too: thumb screws with a knurled head and a slot,
in the lid's STL (and in Both), standing on their heads next to the lid. The
corner posts get the matching thread; the lid a clearance hole (+ 0.6 mm),
and the head stands proud on it.

The thread is a 60° profile half a pitch deep, with flat crests and roots,
right-hand, on the ISO pitches: a test print chose 6 × 1 at the 0.35 mm fit
over a coarser 6 × 1.5 (it needed a 0.45 mm fit and felt rough) and over a
shallower thread (it went in loose). 6 mm is the smallest that holds
reliably: below that a printed thread wears out in a few turns and the
shank, printed standing, snaps at
the head. 4 × 1 is offered at your own risk — its thread is half a
millimetre deep, at the limit of a 0.4 mm nozzle; the panel warns. Print it
slowly, in a tough plastic (PETG), and do not overtighten. The screw
goes 1.5 diameters into its post, so the posts are as long as that +
1.5 mm, at least 8 mm (10.5 mm for 6 mm screws), and thread + 2 × 2 mm
thick; the auto size makes room for them. The hole has a 45°
countersink at its mouth and the screw a chamfered tip, so the thread finds
its start. Raise *Thread fit* if the screw is tight on your printer.

The preview draws the threads with 16 points per turn; the export with
twice the resolution's segments (48 at the default 24, at most 64) — four
threaded holes make the body several times heavier, so a printed-screw case
takes about a second to export.


## Through bolts

Bought bolts run through the whole case, from the lid's face to the
opposite one, with a nut there: the lid and the body are clamped between
the head and the nut, and nothing is threaded into plastic. Offered with a
top or bottom lid on a box, a cylinder or a hinged half; a console (the far
face of its bottom lid is the slope) and a side lid cannot have them — the
option is disabled, and a project that has them is built on screws with a
note until the shape and the lid allow them again.

A column stands in every corner of the opening from the far plate up to the
lid plate (with a deep lid it rises inside the lid, as the screws' posts
do), filled out to the walls; it stands on the plate, so it needs no taper.
A clearance hole (bolt + 0.4 mm) runs through the lid, the column and the
far plate. The lid gets the head seat as for screws: flat, counterbore or
countersunk, with the same diameter and depth settings and limits.

The nut:

- **Recessed** — a hex pocket in the far face (across flats + 0.4 mm), a
  flat towards the corner, so the nut cannot turn: tighten the bolt from
  the lid's side alone. With *Screw length* on auto the pocket is as deep
  as the longest standard bolt that does not stick out of the far face
  needs: its end is flush with the nut's outer face (a bolt of your length:
  see *Short screws and bolts*). It is never shallower than the nut +
  0.4 mm, so the far face stays flat and the case stands level. The column
  is as thick as the pocket + 2 × 1.6 mm (or as a sunk head's well needs).
- **On the face** — a plain hole: the nut (and a washer, if you like)
  stands on the far face; on auto the shortest standard bolt that goes
  through it sticks out past it a little. The column is as thick as the
  hole + 2 × 1.6 mm (or as a sunk head's well needs).

The panel names what to buy — "4 × M3 × 30 mm, M3 nuts — 4", how deep the
nuts sit or how far the bolts' ends stand out past them — and says when the
case stands on its nuts (nuts on the face, the lid on top), when no
standard bolt is long enough (past 100 mm: a threaded rod with two nuts),
and when the nuts run past the far face's edge (a nut on the face wider
than its column). A column runs the walls' whole height, so the checks
look at all of it: a board it runs into, an opening (a port, your cut, the
fan, a keyhole) that cuts it. Vents step aside for the columns on the walls
and around the nuts on the far face, and a label there is warned when it
runs over a nut. On a hinged half a flat head or a nut on the face standing
out of its inner face widens the automatic gap between the halves.

Standard lengths are ISO 4762's preferred ones up to 100 mm (4, 5, 6, 8,
10, 12, 16, 20, 25 … 70, 80, 90, 100); the length is under the head, or
overall for a countersunk head (ISO 10642).

## Short screws and bolts

*Screw length* says which screws or bolts you have; *auto* leaves the
choice to the panel, which names what to buy.

**A head below the plate.** A head that sinks deeper than the lid plate
less 0.6 mm sits at the bottom of a *well* (the head seat's diameter +
0.4 mm) in a boss under the plate: the post's round part, 0.6 mm of
plastic under the head (at least 0.5 mm of boss), a fit clearance inside
the body's opening below the parting line. The post or column under it
stops a fit below the boss, and is as thick as the well + 2 × 1.6 mm.
A countersunk head has its full 90° cone at the bottom of the well; a flat
one sits on the well's floor. The lid prints on its face as before, the
bosses standing up from its plate; in the exploded view the lid lifts that
much higher, clear of the body.

**Through bolts shorter than the case.** With a length of yours, a bolt
that does not reach through its nut sinks one end, as *Sink* says:

- **the head** (default) — down a well in the lid, the nut in its
  shallowest pocket. The easiest to put together: stand the case on its
  far face, put the nuts in their pockets (the table holds them), drop the
  bolts in from the lid's side and tighten them with a long key;
- **the nut** — deeper into its hex pocket, the head where the lid seats
  it. Put the nuts in with the case upside down: a deep pocket's nut falls
  out otherwise;
- **both** — half each.

What one end cannot take goes to the other. The column keeps 2 mm between
the nut's pocket (or the far plate) and its top; a bolt that still does
not reach is reported with the shortest standard length that does, and
the case is built with both ends as deep as they go. A nut on the face
never sinks: a short bolt sinks its head. A bolt longer than the case
(a recessed nut) stands out of the far face, with a warning naming the
longest that fits. On *auto* the length sinks nothing: the panel picks the
longest standard bolt, and the nut takes the few millimetres to it, as
before (a counterbore you set deeper than the plate still sinks the head).

**Lid screws.** A lid screw passes only the plastic under its head (0.6 mm
under a counterbore) and the fit clearance before it goes into its post, so
sinking the head never changes the length it needs. *Auto* keeps the post
as it is (a hole about 7 mm deep) and names the standard lengths that hold
— 1.5 diameters in a tapped hole or an insert (at least 3 mm), through the
nut with a nut — and stay 0.5 mm off the hole's bottom: on the default case
(a 2 mm plate, an M3 under a counterbore) that is M3 × 6. A length of yours
deepens the hole to its tip + 0.5 mm, the post growing down with it, never
into the far plate; the panel says how far the screws go in, when they are
too short to hold (with the shortest that does) or longer than the case
takes (with the longest that fits). A counterbore set deeper than the plate
hides a pan head even in a thin lid.
