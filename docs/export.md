# Export and printing

The **View and export** card (at the bottom of the panel) decides both what
the 3D view shows and what goes into the STL. The caption in the top-left
corner of the view always says what is shown; click it to jump to the card.

**Parts** — the same parts are shown and exported:

- **Both** (default) — body and lid in one file. **Lid on the bed**: *auto*
  (default) puts the lid to the right of the body or behind it, whichever
  makes the longer side of the pair shorter — a long case (175 × 71) goes
  behind (175 × 152 instead of 360 × 71); *right* or *behind* by hand.
  **Gap on the bed** — 2…50 mm, 10 by default. With printed screws
  (docs/lid.md) the screws follow the lid in a row, past it the same way.
  The caption of the print layout says where the lid went.
- **Body** — the body alone (the view shows it with its boards).
- **Lid** — the lid alone, with its printed screws if the lid holds on them.

Every file comes already oriented for printing without supports: the body
with its opening up, the lid on its outer face, printed screws standing on
their heads. A console with its lid on the bottom lies on its slope — a flat
face on the bed. One exception: closed keyholes on the bottom with the lid
on top — the body stands on their pads and feet, and the floor between them
needs supports (docs/extras.md; the panel says so).

**Resolution** — segments per quarter of every rounded corner in the file
(12, 24, 48, 64; default 24). The preview always uses 12.

Below the button the panel shows the outer size, the mesh check (a
watertight mesh is required) and any warnings; notes (ℹ, grey) only inform
and are not counted among them. Export is blocked only by a
broken mesh, an empty part or a part larger than 400 mm.

**View** — only the choices that mean something for the parts shown:

- **Both**: *exploded* (default) — the lid lifted off the case (higher by
  how far the bosses of sunk screw heads hang under it; printed screws
  hover over it; a bottom lid floats under the case, both above the
  grid); *assembled* — closed (printed screws in their
  holes); *print layout* — the parts as they go into the STL.
- **Body**: *assembled* or *print layout* (a body alone has nothing to
  explode).
- **Lid**: no choice — the lid is shown as it prints and as it is in the
  STL: on its outer face, the skirt (and any bosses of sunk screw heads)
  up, printed screws next to it.

*Boards* — show the boards, see-through: the PCB green with its mounting
holes and their pads, connectors and parts amber (off in the print layout:
they are not printed; hidden for the lid alone); with Both, through bolts
and their nuts in steel grey too (exploded, the bolts hover over the lifted
lid; never in an STL); *Connector names* — a
caption over every connector and part of the boards, the names from the
board card (on by default, only with *Boards*; a click on a name turns its
opening on or off, see [Openings](openings.md)); *Warnings on the model* —
each warning that has a place (boards in each other, a board off its wall,
connectors that sit deep, an opening through the skirt, a post in a board,
the fan or the label off the flat, …) gets a numbered red badge there and a
faint red box over the place; the list numbers its lines the same way. A
hover or a tap on a badge or a line lights its box and opens the whole
message at the badge. Notes (ℹ) get a grey badge and show their box only
when picked. Badges are always shown, over each other if they must:
connector names give way to them. On by default; not in the print layout (the parts are turned
there) or for the lid alone; *X-ray* — see through the walls.

On a phone the settings are a sheet over the lower part of the view; the
case is fitted into what the sheet leaves open. Until you turn or zoom the
view, opening or closing the sheet fits it again; after that the sheet only
moves the picture — the scale and the proportions stay.

The view draws only when something changes. Left alone for half a minute,
it slowly turns the case (a turn in two minutes) until you move the mouse,
touch the screen or press a key; not when the system asks for less motion.
