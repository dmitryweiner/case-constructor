// Lid parameters and their sanitizer. Pure: the main thread reads them for
// the panel and the checks; the worker's parting.ts builds the solids.

import type { Face } from './face';
import { isFace } from './face';
import type { FastenerSpec, MagnetSize } from './fasteners';
import {
  BOSS_MIN_D,
  BOSS_WALL,
  COUNTERSUNK_HEAD_D,
  MAGNETS,
  NUT_CLEARANCE,
  NYLOC_NUT_H,
  SCREWS,
  SCREW_LENGTHS,
  THROUGH_CLEARANCE,
  bossDiameter,
  defaultFastener,
  isLidScrewSize,
  isMagnetSize,
  sanitizeFastener,
} from './fasteners';
import type { ShapeKind } from './shape';
import type { ThreadSize } from './thread';
import { THREADS, THREAD_WALL, isThreadSize } from './thread';
import { clampNum } from './shape';

export const FASTENINGS = ['snaps', 'screws', 'magnets', 'printed', 'through'] as const;
export type Fastening = (typeof FASTENINGS)[number];

/** Through bolts' nuts: a plain hex nut (DIN 934) or a nyloc one (DIN 985) */
export const NUT_KINDS = ['hex', 'nyloc'] as const;
export type NutKind = (typeof NUT_KINDS)[number];
/** in a hex pocket in the far face, or standing on it */
export const NUT_PLACES = ['recessed', 'surface'] as const;
export type NutPlace = (typeof NUT_PLACES)[number];
/** Where a short through bolt's missing length goes: the head down a well in the lid, the nut deeper into its pocket, or half each. */
export const SINKS = ['head', 'nut', 'both'] as const;
export type Sink = (typeof SINKS)[number];

export interface LidState {
  /** the face the lid is built on: the chosen one, or an allowed one when the shape cannot have it */
  face: Face;
  /** the face the user chose last: it comes back when the shape allows it again */
  chosen: Face;
  /** 0 = a flat plate; more = the lid takes this much of the walls, mm */
  depth: number;
  fastening: Fastening;
  screw: FastenerSpec;
  /** the screw head's seat in the lid plate: the user's diameter and counterbore depth, or null = from the tables */
  head: { d: number | null; depth: number | null };
  /** the length of the screws or through bolts the user has (one of SCREW_LENGTHS), or null = the app picks it */
  screwLength: number | null;
  /** through bolts of the user's length with a recessed nut: which end sinks when they are short */
  sink: Sink;
  /** magnets: the disc size and what its pocket adds to its diameter, mm */
  magnet: { size: MagnetSize; fit: number };
  /** printed screws: the thread size and the radial clearance of its hole, mm */
  thread: { size: ThreadSize; fit: number };
  /** through bolts: the nut's kind, its across-flats and height (null = from the table), where it sits */
  nut: { kind: NutKind; af: number | null; h: number | null; place: NutPlace };
  /** skirt height and thickness */
  lip: { h: number; t: number };
  /** printing clearance between the skirt and the walls */
  fit: number;
}

export const DEPTH_MAX = 200;
/** Widest radial clearance of a printed screw's hole, mm (the default 0.35 was 0.2: too tight on real printers). */
export const THREAD_FIT_MAX = 0.8;

export function defaultLid(): LidState {
  return {
    face: 'top',
    chosen: 'top',
    depth: 0,
    fastening: 'snaps',
    screw: { ...defaultFastener('M3'), head: 'counterbore' },
    head: { d: null, depth: null },
    screwLength: null,
    sink: 'head',
    magnet: { size: '6x3', fit: 0.2 },
    thread: { size: 'P6', fit: 0.35 },
    nut: { kind: 'hex', af: null, h: null, place: 'recessed' },
    lip: { h: 3, t: 1.2 },
    fit: 0.2,
  };
}

/** Faces a lid may sit on for this shape (the cylinder's side, the console's slope and a hinged half's walls cannot). */
export function lidFaces(kind: ShapeKind): readonly Face[] {
  // a hinged half's lid is on its inner face or its outer one: the hinge takes a wall
  if (kind === 'cylinder' || kind === 'hinged') return ['top', 'bottom'];
  if (kind === 'console') return ['bottom', 'front', 'back', 'left', 'right'];
  return ['top', 'bottom', 'front', 'back', 'left', 'right'];
}

/**
 * The lid when the shape changes to `kind`: on the face the user chose if
 * the shape allows it (box → console → box brings a top lid back on top),
 * else where it is, else on the first allowed face.
 */
export function lidForKind(lid: LidState, kind: ShapeKind): LidState {
  const allowed = lidFaces(kind);
  const face = allowed.includes(lid.chosen) ? lid.chosen : allowed.includes(lid.face) ? lid.face : allowed[0];
  return { ...lid, face };
}

/**
 * Through bolts run from the lid's face to the opposite one: a top or
 * bottom lid, never a side lid (the bolts would run along the floor's
 * corners) nor a console (the far face of its bottom lid is the slope).
 */
export function throughAllowed(kind: ShapeKind, face: Face): boolean {
  return kind !== 'console' && (face === 'top' || face === 'bottom');
}

/** Ranges of the head seat the user may set, mm. */
export const HEAD_D_MIN = 2;
export const HEAD_D_MAX = 16;
export const HEAD_DEPTH_MIN = 0.5;
export const HEAD_DEPTH_MAX = 10;
/** Plastic a counterbore leaves under the head, mm. */
export const HEAD_FLOOR = 0.6;

/** Ranges of the nut the user may set, mm. */
export const NUT_AF_MIN = 3;
export const NUT_AF_MAX = 14;
export const NUT_H_MIN = 1;
export const NUT_H_MAX = 8;

/** A number in range, or null when it is not a number at all (= from the tables). */
function optionalNum(x: unknown, min: number, max: number): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? clampNum(x, min, max, min) : null;
}

/**
 * The seat for a lid screw's head: the user's diameter, or the table's — a
 * countersunk head (DIN 7991) or a pan head for a counterbore; the
 * counterbore as deep as the user says or as the pan head is high (that one
 * kept in the plate: `counterboreDepth`, sink.ts). Never
 * narrower than the screw + 1 mm (the shank's hole must stay inside it).
 */
export function headSeat(lid: LidState): { d: number; depth: number } {
  const screw = SCREWS[lid.screw.size];
  const table = lid.screw.head === 'countersunk' ? COUNTERSUNK_HEAD_D[lid.screw.size] : screw.headD;
  return {
    d: Math.max(lid.head.d ?? table, screw.d + 1),
    depth: lid.head.depth ?? screw.headH,
  };
}

/** A bought screw with its head in the lid: lid screws and through bolts. */
export function hasHead(lid: LidState): boolean {
  return lid.fastening === 'screws' || lid.fastening === 'through';
}

/** A through bolt's nut: the user's across-flats and height, or the table's for its kind. */
export function nutSize(lid: LidState): { af: number; h: number } {
  const screw = SCREWS[lid.screw.size];
  return {
    af: lid.nut.af ?? screw.nutAF,
    h: lid.nut.h ?? (lid.nut.kind === 'nyloc' ? NYLOC_NUT_H[lid.screw.size] : screw.nutH),
  };
}

function isFastening(value: unknown): value is Fastening {
  return typeof value === 'string' && FASTENINGS.some((kind) => kind === value);
}

/** A lid screw from a file may be a board size: the lid falls back to its default. */
function lidFastener(spec: FastenerSpec, fallback: FastenerSpec): FastenerSpec {
  return isLidScrewSize(spec.size) ? spec : { ...spec, size: fallback.size };
}

export function sanitizeLid(raw: unknown, kind: ShapeKind): LidState {
  const d = defaultLid();
  const r = typeof raw === 'object' && raw !== null ? raw : {};
  const face: unknown = Reflect.get(r, 'face');
  const chosen: unknown = Reflect.get(r, 'chosen');
  const lip: unknown = Reflect.get(r, 'lip');
  const lipRec = typeof lip === 'object' && lip !== null ? lip : {};
  const fastening: unknown = Reflect.get(r, 'fastening');
  const magnet: unknown = Reflect.get(r, 'magnet');
  const magnetRec = typeof magnet === 'object' && magnet !== null ? magnet : {};
  const magnetSize: unknown = Reflect.get(magnetRec, 'size');
  const head: unknown = Reflect.get(r, 'head');
  const headRec = typeof head === 'object' && head !== null ? head : {};
  const thread: unknown = Reflect.get(r, 'thread');
  const threadRec = typeof thread === 'object' && thread !== null ? thread : {};
  const threadSize: unknown = Reflect.get(threadRec, 'size');
  const nut: unknown = Reflect.get(r, 'nut');
  const nutRec = typeof nut === 'object' && nut !== null ? nut : {};
  const nutKind: unknown = Reflect.get(nutRec, 'kind');
  const nutPlace: unknown = Reflect.get(nutRec, 'place');
  const screwLength: unknown = Reflect.get(r, 'screwLength');
  const sink: unknown = Reflect.get(r, 'sink');
  const allowed = lidFaces(kind);
  return {
    face: isFace(face) && allowed.includes(face) ? face : allowed[0],
    // an old file has no choice: its face is the choice
    chosen: isFace(chosen) ? chosen : isFace(face) ? face : d.chosen,
    depth: clampNum(Reflect.get(r, 'depth'), 0, DEPTH_MAX, d.depth),
    fastening: isFastening(fastening) ? fastening : d.fastening,
    screw: lidFastener(sanitizeFastener(Reflect.get(r, 'screw'), d.screw), d.screw),
    head: {
      d: optionalNum(Reflect.get(headRec, 'd'), HEAD_D_MIN, HEAD_D_MAX),
      depth: optionalNum(Reflect.get(headRec, 'depth'), HEAD_DEPTH_MIN, HEAD_DEPTH_MAX),
    },
    // a length off the list (a file's 14 mm) is not one the panel can show: auto
    screwLength: SCREW_LENGTHS.find((one) => one === screwLength) ?? null,
    sink: SINKS.find((one) => one === sink) ?? d.sink,
    magnet: {
      size: isMagnetSize(magnetSize) ? magnetSize : d.magnet.size,
      fit: clampNum(Reflect.get(magnetRec, 'fit'), 0, 0.5, d.magnet.fit),
    },
    thread: {
      size: isThreadSize(threadSize) ? threadSize : d.thread.size,
      fit: clampNum(Reflect.get(threadRec, 'fit'), 0.1, THREAD_FIT_MAX, d.thread.fit),
    },
    nut: {
      kind: NUT_KINDS.find((one) => one === nutKind) ?? d.nut.kind,
      af: optionalNum(Reflect.get(nutRec, 'af'), NUT_AF_MIN, NUT_AF_MAX),
      h: optionalNum(Reflect.get(nutRec, 'h'), NUT_H_MIN, NUT_H_MAX),
      place: NUT_PLACES.find((one) => one === nutPlace) ?? d.nut.place,
    },
    lip: {
      h: clampNum(Reflect.get(lipRec, 'h'), 1.5, 10, d.lip.h),
      t: clampNum(Reflect.get(lipRec, 't'), 0.8, 4, d.lip.t),
    },
    fit: clampNum(Reflect.get(r, 'fit'), 0, 0.6, d.fit),
  };
}

/**
 * Whether the head may sit below the lid's plate, in a well in the post's
 * round part: a through bolt of the user's length (a short one sinks its
 * head), or a counterbore the user set deeper than the plate takes.
 */
export function sunkHead(lid: LidState, plate: number): boolean {
  if (!hasHead(lid)) return false;
  if (lid.fastening === 'through' && lid.screwLength !== null) return true;
  return lid.screw.head === 'counterbore' && lid.head.depth !== null && lid.head.depth + HEAD_FLOOR > plate + 1e-9;
}

/**
 * Outer diameter of a corner post: around the screw's hole, a magnet's
 * pocket, a printed thread or a through bolt's hole or nut pocket — and
 * around the head's well when the head may sink below the plate.
 */
export function postDiameter(lid: LidState, plate: number): number {
  if (lid.fastening === 'magnets') return Math.max(BOSS_MIN_D, MAGNETS[lid.magnet.size].d + lid.magnet.fit + 2 * BOSS_WALL);
  if (lid.fastening === 'printed') return THREADS[lid.thread.size].d + 2 * lid.thread.fit + 2 * THREAD_WALL;
  const well = sunkHead(lid, plate) ? headSeat(lid).d + THROUGH_CLEARANCE : 0;
  if (lid.fastening === 'through') {
    const inner = lid.nut.place === 'recessed' ? nutSize(lid).af + NUT_CLEARANCE : SCREWS[lid.screw.size].d + THROUGH_CLEARANCE;
    return Math.max(BOSS_MIN_D, Math.max(inner, well) + 2 * BOSS_WALL);
  }
  return Math.max(bossDiameter(lid.screw), well + 2 * BOSS_WALL);
}
