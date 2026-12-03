// Through bolts: which bolt to buy and how deep a recessed nut sits; a bolt
// of the user's length and where its head and nut sink. Pure, in the lid's
// face frame (z = 0 on the lid's outer face, the far face at −depth): the
// worker cuts the pocket and the head's well by it, the main thread names
// the bolt and draws the hardware.
//
// Auto: a recessed nut sits as deep as the longest standard bolt that does
// not stick out of the far face needs: the bolt's end is flush with the
// nut's outer face, and the pocket is never shallower than the nut and its
// clearance (there the end stays just past the nut, inside the face). A nut
// on the face takes the shortest standard bolt through it.
//
// The user's length: a short bolt sinks its head down a well in the lid
// (headPlace), its nut deeper into the pocket, or both by half — as the
// user chose, then the rest to either end that still takes it. The column
// keeps POCKET_ROOF between the far plate or the pocket and its top; what
// it cannot take, the bolt lacks. A bolt longer than the case stands out of
// the far face (sinking the head would only push it further out); a nut on
// the face never sinks (a short bolt sinks the head, a long one stands out
// past the nut).

import { NUT_CLEARANCE, SCREWS, SCREW_LENGTHS } from './fasteners';
import type { LidState } from './lidSpec';
import { nutSize } from './lidSpec';
import type { HeadPlace } from './sink';
import { headPlace } from './sink';

/** Plastic a recessed pocket keeps under the top of its column, mm; the least column over the far plate. */
export const POCKET_ROOF = 2;

export interface ThroughBolt {
  /** the bolt's length, mm: under the head, or overall for a countersunk head */
  length: number;
  /** one of SCREW_LENGTHS; false = longer than all of them (a threaded rod) */
  standard: boolean;
  /** where the length is measured from, face frame z: under the head, or the top of a countersunk head */
  underHead: number;
  /** a recessed nut's pocket: from the far face to the nut's bearing face, mm; 0 for a nut on the face */
  pocket: number;
  /** how far the bolt's end stands out past a nut on the face, or out of the far face (a bolt too long for the case), mm */
  out: number;
  /** how far the head sinks below where the lid seats it, mm */
  sink: number;
  /** how much the bolt lacks to go through its nut with both ends as deep as the column lets them, mm; 0 = it reaches */
  short: number;
  /** where the head sits: its seat, the lid's boss, the column's top */
  head: HeadPlace;
}

/** The largest x in [0, hi] that `ok` takes, for an `ok` that holds up to some point and fails past it. */
function most(hi: number, ok: (x: number) => boolean): number {
  if (hi <= 0 || !ok(0)) return 0;
  if (ok(hi)) return hi;
  let lo = 0;
  let up = hi;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + up) / 2;
    if (ok(mid)) lo = mid;
    else up = mid;
  }
  return lo;
}

export function throughBolt(lid: LidState, plate: number, depth: number): ThroughBolt {
  const base = headPlace(lid, plate);
  // from where the length is measured to the far face
  const span = depth + base.under;
  const { h } = nutSize(lid);
  const shallowest = h + NUT_CLEARANCE;
  const done = (length: number, standard: boolean, sink: number, pocket: number, out: number, short = 0): ThroughBolt => ({
    length,
    standard,
    underHead: base.under - sink,
    pocket,
    out,
    sink,
    short,
    head: sink > 0 ? headPlace(lid, plate, sink) : base,
  });
  const chosen = lid.screwLength;
  if (chosen === null) {
    if (lid.nut.place === 'surface') {
      const need = span + h;
      const length = SCREW_LENGTHS.find((one) => one >= need - 1e-9);
      return length === undefined ? done(Math.ceil(need), false, 0, 0, Math.ceil(need) - need) : done(length, true, 0, 0, length - need);
    }
    const deepest = Math.max(shallowest, depth + base.top - POCKET_ROOF);
    const pocketFor = (length: number): number => Math.max(shallowest, span - length + h);
    const fits = (length: number): boolean => length <= span + 1e-9 && pocketFor(length) <= deepest + 1e-9;
    const length = [...SCREW_LENGTHS].reverse().find(fits);
    if (length !== undefined) return done(length, true, 0, pocketFor(length), 0);
    // no standard bolt fits: the whole length, the nut just inside the face
    const whole = Math.floor(span - NUT_CLEARANCE);
    return done(whole, false, 0, pocketFor(whole), 0);
  }

  // the column keeps POCKET_ROOF between what is under it (the far plate, the nut's pocket) and its top
  const fits = (sink: number, pocket: number): boolean =>
    headPlace(lid, plate, sink).top - POCKET_ROOF >= -depth + Math.max(plate, pocket) - 1e-9;
  if (lid.nut.place === 'surface') {
    const lack = span + h - chosen;
    if (lack <= 0) return done(chosen, true, 0, 0, -lack);
    const sink = most(lack, (x) => fits(x, 0));
    return done(chosen, true, sink, 0, 0, lack - sink);
  }
  // with the nut in its shallowest pocket, the end flush with its outer face
  const lack = span - NUT_CLEARANCE - chosen;
  // it fits as it is; longer than the span, its end stands out of the far face
  if (lack <= 0) return done(chosen, true, 0, shallowest, Math.max(0, chosen - span));
  const [toHead, toNut] = lid.sink === 'head' ? [lack, 0] : lid.sink === 'nut' ? [0, lack] : [lack / 2, lack / 2];
  // the split asked for, as far as the column takes it; then the rest to either end that still takes it
  const share = most(1, (t) => fits(toHead * t, shallowest + toNut * t));
  const head0 = toHead * share;
  const nut0 = toNut * share;
  const head = head0 + most(lack - head0 - nut0, (x) => fits(head0 + x, shallowest + nut0));
  const nut = nut0 + most(lack - head - nut0, (x) => fits(head, shallowest + nut0 + x));
  return done(chosen, true, head, shallowest + nut, 0, lack - head - nut);
}

/**
 * The standard lengths that fit the case as the lid is set: the shortest
 * that goes through its nut, the longest that does not stick out (null:
 * none does).
 */
export function boltRange(lid: LidState, plate: number, depth: number): { min: number | null; max: number | null } {
  const fitting = SCREW_LENGTHS.filter((length) => {
    const bolt = throughBolt({ ...lid, screwLength: length }, plate, depth);
    return bolt.short <= 1e-6 && (lid.nut.place === 'surface' || bolt.out <= 1e-6);
  });
  return { min: fitting[0] ?? null, max: fitting[fitting.length - 1] ?? null };
}

/**
 * How far the hardware stands out of the lid's face and of the far face,
 * mm: a pan head on a flat seat or over a shallow counterbore (a
 * countersunk head is flush), a nut on the face and the bolt's end past it,
 * a bolt too long for the case.
 */
export function hardwareProud(lid: LidState, plate: number, depth: number): { lid: number; far: number } {
  const bolt = throughBolt(lid, plate, depth);
  const headH = SCREWS[lid.screw.size].headH;
  const head = lid.screw.head === 'countersunk' ? 0 : Math.max(0, headH + bolt.underHead);
  return { lid: head, far: lid.nut.place === 'surface' ? nutSize(lid).h + bolt.out : bolt.out };
}
