# What is not in v1

Decided on purpose, so nobody wonders:

- A lid on the sloped top of the console.
- An edge fillet on the console; fillets on cutout edges and post tops.
- Cantilever snap hooks, sliding side panels — snaps are half-round
  bumps in grooves.
- HATs sharing standoffs with the board below: each board has its own
  standoffs; place a HAT as a second board at its height.
- Light pipes, button caps (but a keyboard's printed key caps), battery compartments, DIN-rail
  clips, recesses for rubber feet.
- Sacrificial bridges over wall openings: the openings are small and
  slicers bridge them.
- Share links (projects travel as JSON files) and multi-file export (3MF,
  STEP): one STL per export.
- Translated README and user guide (the interface is in four languages).

- A display on a wall of the case (a 1602 on the front of a box): displays
  hang from the top or the console's slope only. Keyboards likewise.
- Through bolts with a side lid (they would run along the floor's corners,
  through the boards' supports) or on a console (the far face of its bottom
  lid is the slope, and a nut would sit askew on it): there the lid holds on
  screws. Washers are not modelled, nor a sacrificial bridge over a
  recessed nut's pocket (the slicer bridges it, as a counterbore).
- Switch plate clips: an MX switch clips into a 1.5 mm plate, and the lid's
  plate is the case's **Floor and ceiling** setting (2 mm by default); hot-swap
  sockets hold the switches anyway. Keycaps are not modelled: the key tops
  are the switches'.

Known limits of the current version:

- Most display entries are ≈: their active area is taken as centred where
  the drawing does not place it, and a hung panel's thickness is often an
  estimate. The window's clearance and the rim's fit wait for a test print.

- The printed key caps' defaults (the stem 0.75 mm past the button, a 0.8 mm
  flange, 0.25 mm fit) and the pads under a clamped keyboard (a 1.2 mm lip
  0.2 mm off its edge) wait for a test print, like the window's clearance.

- Boards marked **≈** in the catalog are transcribed from specifications or
  typical layouts and wait for a measurement.
- Rails grip the board edge 1.5 mm: boards with pin headers soldered along the
  gripped edges (an ESP32-DevKitC as shipped, a Nano with headers) collide
  with the lower lip — remove the headers or use a custom board on standoffs.
- Vents are left out wherever they would hit something (the skirt band, a
  standoff, a rail, a port opening, a through bolt's column or its nut); a
  dense board can leave a face with few vents.
- Through bolts' recessed pockets (the nut + 0.4 mm) wait for a printed
  test, like the other fits; so do the sunk heads' wells (the seat + 0.4
  mm) and the 0.6 mm floor under them in a boss, and the lid screws' grip
  (1.5 diameters) behind the lengths the panel names.
- A fan larger than the flat part of its face still cuts through the rim; the
  panel warns.
- Printed screws and their threads, magnet pockets and closed keyholes wait
  for a printed test: the fits (thread 0.2 mm, magnet + 0.2 mm) are
  defaults to tune with *Thread fit* and *Magnet fit*.
- Closed keyholes on the bottom with the lid on top: the body prints on the
  pads and feet, and the floor between them needs supports (the panel says
  so).
