// Where a lid screw's or a through bolt's head sits, and what that asks of
// the lid and of the post under it. Pure, in the lid's face frame (z = 0 on
// the lid's outer face, the plate's inner face at −plate).
//
// The head's seat is in the lid's plate — a counterbore, a countersink, or
// nothing for a flat head on the face — or, sunk below it, at the bottom of
// a well in a boss under the plate: the post's round part, from the plate
// down to HEAD_FLOOR under the seat. The post (or a through bolt's column)
// stops a fit below the plate or the boss. A head sinks when a through bolt
// is short (bolts.ts), or when the user's counterbore is deeper than the
// plate takes; the table's counterbore stays in the plate, as it always did.

import { SCREWS } from './fasteners';
import type { LidState } from './lidSpec';
import { HEAD_FLOOR, headSeat } from './lidSpec';

/** The least boss worth building, mm: a thinner one is a step of near-zero side faces under the plate. */
export const BOSS_MIN_H = 0.5;
/** Plastic a countersink in the plate keeps under its narrow end, mm. */
export const CONE_FLOOR = 0.4;

export interface HeadPlace {
  /** where the length is measured from, face frame z ≤ 0: under a pan or flat head, a countersunk head's top */
  under: number;
  /** the seat's lowest point: a counterbore's floor, a countersink's narrow end (face frame z) */
  seat: number;
  /** the countersink's depth; 0 for any other head */
  cone: number;
  /** the bottom of the lid's boss under its plate (face frame z), or null: the seat is in the plate */
  boss: number | null;
  /** the top of the post or column under the head: a fit below the plate or the boss */
  top: number;
}

/** A counterbore's depth: the user's, which may go below the plate, or the pan head's height, kept in the plate. */
export function counterboreDepth(lid: LidState, plate: number): number {
  return lid.head.depth ?? Math.min(headSeat(lid).depth, plate - HEAD_FLOOR);
}

/** Where the head sits with its seat sunk `sink` mm below where the lid puts it. */
export function headPlace(lid: LidState, plate: number, sink = 0): HeadPlace {
  let under: number;
  let cone = 0;
  if (lid.screw.head === 'countersunk') {
    // 90°: the cone loses as much depth as it loses radius; in the plate it may be cut short
    const full = (headSeat(lid).d - SCREWS[lid.screw.size].d) / 2;
    cone = sink > 0 ? full : Math.min(full, plate - CONE_FLOOR);
    under = 0 - sink;
  } else {
    under = 0 - (lid.screw.head === 'counterbore' ? counterboreDepth(lid, plate) : 0) - sink;
  }
  const seat = under - cone;
  // a countersink in the plate keeps its CONE_FLOOR: only a sunk head or a deep counterbore takes a boss
  const deep = -seat + HEAD_FLOOR > plate + 1e-9 && !(lid.screw.head === 'countersunk' && sink <= 0);
  const boss = deep ? -Math.max(-seat + HEAD_FLOOR, plate + BOSS_MIN_H) : null;
  return { under, seat, cone, boss, top: (boss ?? -plate) - lid.fit };
}
