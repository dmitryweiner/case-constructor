// Where the lid's fasteners go — pure geometry in the lid's face frame.
//
// Snaps: half-buried rods on the outside of the skirt, `SNAP_FROM_END` above
// its free end; the body gets a groove from the same rod grown by the fit.
// One primitive for both, so bump and groove cannot drift apart. Two per side
// longer than 40 mm, one otherwise (a round opening: four at 90°). A side lid
// has no skirt along the floor, so no snap there either.
//
// Screws: a post in every corner of the opening — a round boss as close to
// the corner as fits, filled out to the corner walls — from `POST_LEN` below
// the parting plane up to the lid plate (less the fit), with a 45° taper
// under it so it prints without support. A head sunk below the plate moves
// the post down under its boss (sink.ts); the user's long screw deepens the
// hole and the post with it (`lidScrew`).
//
// Magnets: the same posts, each with an open pocket a disc magnet is pressed
// into, flush with the post's top; the lid gets a boss with a pocket facing
// it where its plate is too thin for one. The post stops a fit below the
// boss. Pressed in, not melted in: neodymium loses its strength above ~80 °C.

import type { CutterSpec } from './cutters';
import { cutterContains } from './cutters';
import type { PlacedBoard } from './layout';
import type { Message, MessageSpot } from './message';
import { boardParams, boxAround, boxSpot } from './message';
import type { Dims, FaceFrame } from './face';
import { faceFrame } from './face';
import type { LidState } from './lidSpec';
import { nutSize, postDiameter } from './lidSpec';
import { THREADS, THREAD_RELIABLE_D, threadEngagement } from './thread';
import type { Vec2 } from './section';
import { MAGNETS, NUT_CLEARANCE, SCREWS, SCREW_LENGTHS } from './fasteners';
import { boundaryHit, bounds2, openingPolygon } from './opening';
import type { ShapeState } from './shape';
import { plateOf, shapeSpec } from './shape';
import type { Vec3 } from './surface';
import { applyAffine, rotateVec } from './surface';
import type { HeadPlace } from './sink';
import { headPlace } from './sink';

/** How far a snap rod stands out of the skirt. */
export const SNAP_R = 0.6;
/**
 * The rod's axis sits this far inside the skirt rather than on its surface:
 * an axis on the surface puts circle vertices on the face, and the boolean
 * leaves zero-area slivers there.
 */
export const SNAP_SINK = 0.1;
export const SNAP_LEN = 10;
export const SNAP_FROM_END = 1.5;
/** A side with a straight run longer than this gets two snaps. */
export const SNAP_TWO_FROM = 40;
/** How far a screw post reaches below the parting plane (above its taper). */
export const POST_LEN = 8;

/** A post's length below the parting plane: longer for a printed screw, which goes in 1.5 diameters. */
export function postLength(lid: LidState): number {
  return lid.fastening === 'printed' ? Math.max(POST_LEN, threadEngagement(lid.thread.size) + 1.5) : POST_LEN;
}

/** A screw holds with this many diameters in its post (a tapped hole or an insert), never less than GRIP_MIN mm. */
export const GRIP_D = 1.5;
export const GRIP_MIN = 3;
/** A screw's tip keeps this off the bottom of its hole, mm. */
export const TIP_GAP = 0.5;
/** A nut pocket in a post starts this far under the post's top, mm. */
export const NUT_UNDER_TOP = 2;

export interface LidScrew {
  /** where the head sits; its boss, if any */
  head: HeadPlace;
  /** the post's top and the bottom of its straight part (its taper below that), face frame z */
  top: number;
  bottom: number;
  /** the hole in the post, down from its top, mm */
  hole: number;
  /** what the screw passes before the post: the plastic under its head and the fit, mm */
  pass: number;
  /** how far a screw must go into the post to hold, mm: 1.5 diameters, or through its nut */
  gripMin: number;
  /** the user's screw: how far it goes into the post (null: auto), and how much more the post cannot take, mm */
  grip: number | null;
  over: number;
}

/**
 * A lid screw's post (`fastening: 'screws'`): as it always was, moved down
 * with its top under a boss; the user's long screw deepens its hole (the
 * post grows down with it), never into the far plate.
 */
export function lidScrew(lid: LidState, plate: number, zp: number, depth: number): LidScrew {
  const head = headPlace(lid, plate);
  const { top } = head;
  const bottom0 = zp - POST_LEN - (-plate - lid.fit - top);
  const hole0 = Math.min(POST_LEN - 1, top - bottom0 - 1);
  const pass = head.under - top;
  const dims = SCREWS[lid.screw.size];
  const gripMin = lid.screw.hole === 'nut' ? NUT_UNDER_TOP + dims.nutH : Math.max(GRIP_MIN, GRIP_D * dims.d);
  if (lid.screwLength === null) return { head, top, bottom: bottom0, hole: hole0, pass, gripMin, grip: null, over: 0 };
  const grip = lid.screwLength - pass;
  const need = grip + TIP_GAP;
  const hole = Math.max(hole0, Math.min(need, top + depth - plate));
  return { head, top, bottom: Math.min(bottom0, top - hole - 1), hole, pass, gripMin, grip, over: Math.max(0, need - hole) };
}

/** The standard lengths a post takes as it is: the shortest that holds, the longest whose tip stays off the hole's bottom (null: none). */
export function screwRange(screw: LidScrew): { min: number | null; max: number | null } {
  const fitting = SCREW_LENGTHS.filter(
    (length) => length - screw.pass >= screw.gripMin - 1e-9 && length - screw.pass + TIP_GAP <= screw.hole + 1e-9,
  );
  return { min: fitting[0] ?? null, max: fitting[fitting.length - 1] ?? null };
}

/** How far the posts reach below the parting plane, mm (the lid band of a side lid): a long screw's post further. */
export function lidPostReach(lid: LidState, plate: number): number {
  if (lid.fastening !== 'screws') return postLength(lid);
  const zp = -(plate + lid.depth);
  return zp - lidScrew(lid, plate, zp, Infinity).bottom;
}

/**
 * How far down a post reaches in the face frame: `postLength` below the
 * parting plane (its taper below that; a lid screw's as `lidScrew` puts
 * it), or a through bolt's column down to the far plate.
 */
export function postFoot(lid: LidState, frame: FaceFrame, zp: number, plate: number): number {
  if (lid.fastening === 'through') return -frame.depth + plate;
  return lid.fastening === 'screws' ? lidScrew(lid, plate, zp, frame.depth).bottom : zp - postLength(lid);
}

/** Printed screws thinner than 6 mm: the thread may strip, the screw may snap. */
export function printedScrewWarnings(lid: LidState): Message[] {
  if (lid.fastening !== 'printed' || THREADS[lid.thread.size].d >= THREAD_RELIABLE_D) return [];
  return [{ code: 'warn.threadSmall' }];
}

/** Plastic left between a magnet in the lid and the lid's outer face, mm. */
export const MAGNET_SKIN = 0.6;

/**
 * Magnet pockets in the lid's face frame (z = 0 on the outer face, the
 * plate's inner face at −plate): the pocket radius, how far the lid's boss
 * reaches below its plate, the lid pocket's mouth and the post's top — a
 * fit apart, so the magnets' faces meet across the parting gap.
 */
export function magnetPockets(lid: LidState, plate: number): { r: number; h: number; lidBossH: number; lidMouth: number; postTop: number } {
  const magnet = MAGNETS[lid.magnet.size];
  const lidBossH = Math.max(0, magnet.h + MAGNET_SKIN - plate);
  const lidMouth = -plate - lidBossH;
  return { r: (magnet.d + lid.magnet.fit) / 2, h: magnet.h, lidBossH, lidMouth, postTop: lidMouth - lid.fit };
}

export interface SnapSpot {
  bump: CutterSpec;
  groove: CutterSpec;
}

/** A cutter-shaped rod in the face frame, converted to the case frame. */
function rod(frame: FaceFrame, centre: Vec3, normal: Vec2, tangent: Vec2, diameter: number, length: number, index: number): CutterSpec {
  const ex = rotateVec(frame.fromFace, [normal[0], normal[1], 0]);
  const ey = rotateVec(frame.fromFace, [0, 0, 1]);
  // right-handed: ex × ey = −tangent for an outward normal of a CCW polygon
  const ez = rotateVec(frame.fromFace, [-tangent[0], -tangent[1], 0]);
  return {
    origin: applyAffine(frame.fromFace, centre),
    ex,
    ey,
    ez,
    s0: -length / 2,
    s1: length / 2,
    shape: 'round',
    w: diameter,
    h: diameter,
    r: 0,
    source: { kind: 'extra', index },
  };
}

/**
 * Snap positions. A snap that would land in an opening (a port cut through
 * the skirt and the wall) is left out: it would hold nothing.
 */
export function snapSpots(
  opening: readonly Vec2[],
  frame: FaceFrame,
  zp: number,
  lid: LidState,
  round: boolean,
  cutters: readonly CutterSpec[] = [],
): SnapSpot[] {
  if (opening.length < 3) return [];
  const box = bounds2(opening);
  const side = frame.face !== 'top' && frame.face !== 'bottom';
  // depth of the rods: SNAP_FROM_END above the skirt's end, never past either end
  const z = Math.min(zp - SNAP_R - 0.2, Math.max(zp - lid.lip.h + SNAP_R + 0.2, zp - lid.lip.h + SNAP_FROM_END));
  const spots: SnapSpot[] = [];
  const sides: { axis: 0 | 1; dir: 1 | -1 }[] = [
    { axis: 1, dir: 1 },
    { axis: 1, dir: -1 },
    { axis: 0, dir: 1 },
    { axis: 0, dir: -1 },
  ];
  for (const { axis, dir } of sides) {
    // a side lid's frame has v = case z: v−side is the floor, no skirt there
    if (side && axis === 0 && dir === -1) continue;
    // axis 1: lines v = const crossing the u± sides; axis 0: lines u = const crossing the v± sides
    const [lo, hi] = axis === 1 ? [box.v0, box.v1] : [box.u0, box.u1];
    const length = hi - lo;
    const mid = (lo + hi) / 2;
    const positions = !round && length > SNAP_TWO_FROM ? [mid - length / 4, mid + length / 4] : [mid];
    const rodLength = Math.min(SNAP_LEN, length / 2.5);
    for (const at of positions) {
      const hit = boundaryHit(opening, axis, at, dir);
      if (!hit) continue;
      const normal: Vec2 = [hit.tangent[1], -hit.tangent[0]];
      // on the skirt's outer surface: the opening less the fit
      const inset = lid.fit + SNAP_SINK;
      const centre: Vec3 = [hit.point[0] - normal[0] * inset, hit.point[1] - normal[1] * inset, z];
      const radius = SNAP_R + SNAP_SINK;
      const ends = [-rodLength / 2, 0, rodLength / 2].map((t): Vec3 =>
        applyAffine(frame.fromFace, [centre[0] + hit.tangent[0] * t, centre[1] + hit.tangent[1] * t, centre[2]]),
      );
      if (cutters.some((cutter) => ends.some((end) => cutterContains(cutter, end, radius + lid.fit)))) continue;
      spots.push({
        bump: rod(frame, centre, normal, hit.tangent, 2 * radius, rodLength, spots.length),
        groove: rod(frame, centre, normal, hit.tangent, 2 * (radius + lid.fit), rodLength + 2 * lid.fit, spots.length),
      });
    }
  }
  return spots;
}

export interface PostSpot {
  /** boss centre in the face frame (u, v) */
  centre: Vec2;
  /** a point in the walls of the corner: the post is filled out to it */
  anchor: Vec2;
  /** boss radius */
  r: number;
}

/** Distance from a point to the nearest edge of a convex polygon (negative outside). */
function insideDistance(poly: readonly Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-9) continue;
    // left of a→b is inside for a CCW polygon
    const d = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len;
    best = Math.min(best, d);
  }
  return best;
}

/**
 * Screw posts: from each corner of the opening's bounding box, slide a boss
 * of the screw's diameter along the diagonal until it fits — tight in a
 * square corner, further in where the corner is rounded or the opening is a
 * circle (which gives four bosses at 45°).
 */
export function postSpots(opening: readonly Vec2[], lid: LidState, wall: number, plate: number): PostSpot[] {
  if (opening.length < 3) return [];
  const r = postDiameter(lid, plate) / 2;
  const box = bounds2(opening);
  const cx = (box.u0 + box.u1) / 2;
  const cy = (box.v0 + box.v1) / 2;
  const spots: PostSpot[] = [];
  for (const [su, sv] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const corner: Vec2 = [su > 0 ? box.u1 : box.u0, sv > 0 ? box.v1 : box.v0];
    const diag = Math.hypot(corner[0] - cx, corner[1] - cy);
    const du = (cx - corner[0]) / diag;
    const dv = (cy - corner[1]) / diag;
    let centre: Vec2 = [corner[0] - su * r, corner[1] - sv * r];
    for (let step = 0; step < 400 && insideDistance(opening, centre) < r - 1e-6; step++) {
      centre = [centre[0] + du * 0.1, centre[1] + dv * 0.1];
    }
    if (insideDistance(opening, centre) < r - 1e-6) continue;
    // the anchor: where the diagonal crosses the opening's edge, half a wall
    // further out — inside the wall however round the corner is. From the
    // bounding box's corner it poked out through a rounded outer corner, and
    // the shell trimmed it into seams (slivers where one met an arc vertex).
    let inside = 1;
    let outside = 0;
    for (let step = 0; step < 40; step++) {
      const t = (inside + outside) / 2;
      const p: Vec2 = [corner[0] + (cx - corner[0]) * t, corner[1] + (cy - corner[1]) * t];
      if (insideDistance(opening, p) >= 0) inside = t;
      else outside = t;
    }
    const edge: Vec2 = [corner[0] + (cx - corner[0]) * inside, corner[1] + (cy - corner[1]) * inside];
    spots.push({ centre, anchor: [edge[0] - (du * wall) / 2, edge[1] - (dv * wall) / 2], r });
  }
  return spots;
}

/**
 * Posts running into a board: the post's box (boss, filled corner, taper)
 * against the board's box (outline × its height range).
 */
/** A lid post in a message: the box around it, with the body (where the post stands). */
function postSpot(points: readonly Vec3[]): MessageSpot {
  return boxSpot(boxAround(points), 'body');
}

export function postCollisions(
  spots: readonly PostSpot[],
  frame: FaceFrame,
  zp: number,
  plate: number,
  lid: LidState,
  boards: readonly PlacedBoard[],
): Message[] {
  const out: Message[] = [];
  const hit = new Set<number>();
  for (const spot of spots) {
    const reach = Math.hypot(spot.centre[0] - spot.anchor[0], spot.centre[1] - spot.anchor[1]) + spot.r;
    const us = [spot.centre[0] - spot.r, spot.centre[0] + spot.r];
    const vs = [spot.centre[1] - spot.r, spot.centre[1] + spot.r];
    // a column stands on the far plate; a post's taper reaches half its reach below it
    const zs = [
      lid.fastening === 'through' ? postFoot(lid, frame, zp, plate) : postFoot(lid, frame, zp, plate) - reach * 0.5,
      -plate - lid.fit,
    ];
    const pts: Vec3[] = [];
    for (const u of us) for (const v of vs) for (const z of zs) pts.push(applyAffine(frame.fromFace, [u, v, z]));
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])));
    const hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])));
    for (const board of boards) {
      const o = board.outline;
      const overlaps = lo[0] < o.x1 && hi[0] > o.x0 && lo[1] < o.y1 && hi[1] > o.y0 && lo[2] < board.zTop && hi[2] > board.zBottom;
      if (overlaps && !hit.has(board.index)) {
        hit.add(board.index);
        out.push({ code: 'warn.postHitsBoard', params: boardParams(board), spot: postSpot(pts) });
      }
    }
  }
  return out;
}

/** Posts standing in the way of an opening: the cut would take the post away. */
export function postsInOpenings(
  spots: readonly PostSpot[],
  frame: FaceFrame,
  zp: number,
  plate: number,
  lid: LidState,
  cutters: readonly CutterSpec[],
): Message[] {
  const out: Message[] = [];
  // a screw's boss under the lid's plate, in 2 mm steps: an opening there takes the head's floor
  const boss = lid.fastening === 'screws' ? lidScrew(lid, plate, zp, frame.depth).head.boss : null;
  const bossZs =
    boss === null ? [] : Array.from({ length: Math.ceil((-plate - boss) / 2) + 1 }, (_, i) => Math.min(boss + 0.3 + i * 2, -plate - 0.3));
  spots.forEach((spot, index) => {
    const foot = postFoot(lid, frame, zp, plate);
    // a column all the way down, in 2 mm steps from inside the far plate; a post at three heights
    const zs =
      lid.fastening === 'through'
        ? Array.from({ length: Math.max(2, Math.ceil((-plate - lid.fit - foot) / 2) + 2) }, (_, i) =>
            Math.min(foot - plate / 2 + i * 2, -plate - lid.fit - 0.5),
          )
        : [zp - (zp - foot) / 2, (foot - plate - lid.fit) / 2 + zp / 2, -plate - lid.fit - 0.5, ...bossZs];
    const hit = zs.some((z) => {
      const p = applyAffine(frame.fromFace, [spot.centre[0], spot.centre[1], z]);
      return cutters.some((cutter) => cutterContains(cutter, p, spot.r));
    });
    if (!hit) return;
    const pts: Vec3[] = [];
    for (const u of [spot.centre[0] - spot.r, spot.centre[0] + spot.r]) {
      for (const v of [spot.centre[1] - spot.r, spot.centre[1] + spot.r]) {
        for (const z of [foot, -plate - lid.fit]) pts.push(applyAffine(frame.fromFace, [u, v, z]));
      }
    }
    out.push({ code: 'warn.postInOpening', params: { n: index + 1 }, spot: postSpot(pts) });
  });
  return out;
}

/**
 * Through bolts' columns in the case frame: their axes (x, y; a top or
 * bottom lid, so they stand along z) and the radius they or their nuts take
 * on the far face. Empty for any other fastening. From the opening at 8
 * segments, so the preview and the export keep the same room.
 */
export function throughColumns(shape: ShapeState, dims: Dims, lid: LidState): { x: number; y: number; r: number }[] {
  if (lid.fastening !== 'through') return [];
  const frame = faceFrame(lid.face, dims);
  const plate = plateOf(shape, lid.face);
  const zp = -(plate + lid.depth);
  const opening = openingPolygon(shapeSpec(shape, dims), frame, zp, lid.lip.h, 8);
  const nutR = (nutSize(lid).af + NUT_CLEARANCE) / Math.sqrt(3);
  return postSpots(opening, lid, shape.wall, plate).map((spot) => {
    const p = applyAffine(frame.fromFace, [spot.centre[0], spot.centre[1], 0]);
    return { x: p[0], y: p[1], r: Math.max(spot.r, nutR) };
  });
}
