// Short screws and bolts (plans/PLAN-SHORT-SCREWS.md): the length the user
// has and which end sinks; where the head sits, the lid's boss under it;
// what a through bolt and a lid screw of that length do to the case.

import type { Manifold } from 'manifold-3d';
import type { CsgApi } from 'maker-kit/csg/manifold';
import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import { validateMesh } from 'maker-kit/3d/validate';
import { boltRange, hardwareProud, throughBolt } from '../src/geo/bolts';
import { buildCase } from '../src/geo/build';
import { applyAffine, meshBounds } from '../src/geo/surface';
import { BOSS_WALL, SCREWS, SCREW_LENGTHS, THROUGH_CLEARANCE, bossDiameter } from '../src/geo/fasteners';
import { extraCutters } from '../src/geo/cutters';
import { lidScrew, postsInOpenings, screwRange } from '../src/geo/fastening';
import { caseLayout } from '../src/geo/layout';
import { throughHardware } from '../src/geo/hardware';
import { bossReach, headLimitsOf, lidPosts, screwNotes, throughNotes } from '../src/geo/lidPosts';
import type { LidState } from '../src/geo/lidSpec';
import { HEAD_FLOOR, defaultLid, headSeat, postDiameter, sanitizeLid } from '../src/geo/lidSpec';
import { BOSS_MIN_H, headPlace } from '../src/geo/sink';
import { defaultState, sanitizeState } from '../src/state/schema';
import type { AppState } from '../src/state/schema';
import { lidControls } from '../src/ui/lidCard';

function withLid(extra: Record<string, unknown> = {}, shape: Record<string, unknown> = {}): AppState {
  const base = defaultState();
  return sanitizeState({ ...base, shape: { ...base.shape, ...shape }, lid: { ...base.lid, ...extra } });
}

describe('the lid state', () => {
  it('keeps a standard length and the sink', () => {
    const lid = sanitizeLid({ fastening: 'through', screwLength: 16, sink: 'both' }, 'box');
    expect(lid.screwLength).toBe(16);
    expect(lid.sink).toBe('both');
  });

  it('an old file has neither: auto, the head sinks', () => {
    expect(sanitizeLid({ fastening: 'through' }, 'box')).toMatchObject({ screwLength: null, sink: 'head' });
    expect(defaultLid()).toMatchObject({ screwLength: null, sink: 'head' });
  });

  it('a length off the list is auto, a sink off the list the default', () => {
    for (const screwLength of [14, -5, 0, 1e6, '16', NaN, null]) expect(sanitizeLid({ screwLength }, 'box').screwLength).toBeNull();
    expect(sanitizeLid({ sink: 'washer' }, 'box').sink).toBe('head');
  });

  it('the list runs from 4 to 100 mm, shortest first', () => {
    expect(SCREW_LENGTHS[0]).toBe(4);
    expect(SCREW_LENGTHS[SCREW_LENGTHS.length - 1]).toBe(100);
    expect([...SCREW_LENGTHS].sort((a, b) => a - b)).toEqual([...SCREW_LENGTHS]);
  });
});

describe('the Lid card', () => {
  const controls = lidControls();
  const control = (key: string) => {
    const found = controls.find((one) => one.key === key);
    if (!found) throw new Error(`no control ${key}`);
    return found;
  };
  const shown = (key: string, state: AppState): boolean => {
    const one = control(key);
    return one.when ? one.when(state) : true;
  };

  it('the length for screws and through bolts, not for snaps, magnets or printed screws', () => {
    expect(shown('screwLength', withLid({ fastening: 'screws' }))).toBe(true);
    expect(shown('screwLength', withLid({ fastening: 'through' }))).toBe(true);
    for (const fastening of ['snaps', 'magnets', 'printed']) expect(shown('screwLength', withLid({ fastening }))).toBe(false);
  });

  it('auto first, then every length; a choice and back to auto', () => {
    const select = control('screwLength');
    if (select.kind !== 'select' || typeof select.options === 'function') throw new Error('no length list');
    expect(select.options.map((one) => one.value)).toEqual(['auto', ...SCREW_LENGTHS.map(String)]);
    const state = withLid({ fastening: 'through' });
    expect(select.get(state)).toBe('auto');
    const chosen = select.set(state, '16');
    expect(chosen.lid.screwLength).toBe(16);
    expect(select.get(chosen)).toBe('16');
    expect(select.set(chosen, 'auto').lid.screwLength).toBeNull();
  });

  it('another screw size keeps the length', () => {
    const screw = control('screw');
    if (screw.kind !== 'select') throw new Error('no screw select');
    expect(screw.set(withLid({ fastening: 'through', screwLength: 16 }), 'M4').lid.screwLength).toBe(16);
  });

  it('the sink: through bolts of a chosen length with a recessed nut', () => {
    expect(shown('sink', withLid({ fastening: 'through', screwLength: 16 }))).toBe(true);
    expect(shown('sink', withLid({ fastening: 'through' }))).toBe(false);
    expect(shown('sink', withLid({ fastening: 'through', screwLength: 16, nut: { place: 'surface' } }))).toBe(false);
    expect(shown('sink', withLid({ fastening: 'screws', screwLength: 16 }))).toBe(false);
    const sink = control('sink');
    if (sink.kind !== 'segmented') throw new Error('no sink row');
    expect(sink.set(withLid({ fastening: 'through', screwLength: 16 }), 'nut').lid.sink).toBe('nut');
  });
});

/** A lid in a box, sanitized: the screw, its head kind, and the rest. */
function lidOf(head: string, extra: Record<string, unknown> = {}, size = 'M3'): LidState {
  return sanitizeLid({ fastening: 'through', screw: { size, hole: 'tap', head }, ...extra }, 'box');
}

describe('where the head sits', () => {
  it('the table’s counterbore stays in the plate: no boss, the post a fit under the plate', () => {
    const place = headPlace(lidOf('counterbore'), 2);
    expect(place.under).toBeCloseTo(-(2 - HEAD_FLOOR));
    expect(place.boss).toBeNull();
    expect(place.top).toBeCloseTo(-2 - 0.2);
  });

  it('the user’s counterbore below the plate: a boss HEAD_FLOOR under the seat, the post a fit under the boss', () => {
    const place = headPlace(lidOf('counterbore', { head: { depth: 4 } }), 2);
    expect(place.under).toBeCloseTo(-4);
    expect(place.boss).toBeCloseTo(-4 - HEAD_FLOOR);
    expect(place.top).toBeCloseTo(-4 - HEAD_FLOOR - 0.2);
  });

  it('a boss barely under the plate is BOSS_MIN_H high: the floor grows instead', () => {
    const place = headPlace(lidOf('counterbore', { head: { depth: 1.5 } }), 2);
    expect(place.boss).toBeCloseTo(-2 - BOSS_MIN_H);
  });

  it('a countersunk head in the plate keeps its cut-short cone; sunk, the full cone at the bottom of a well', () => {
    const lid = lidOf('countersunk');
    const flush = headPlace(lid, 1.6);
    expect(flush).toMatchObject({ under: 0, boss: null });
    expect(flush.cone).toBeCloseTo(1.6 - 0.4);
    const sunk = headPlace(lid, 2, 10);
    expect(sunk.under).toBeCloseTo(-10);
    expect(sunk.cone).toBeCloseTo((6 - 3) / 2);
    expect(sunk.seat).toBeCloseTo(-11.5);
    expect(sunk.boss).toBeCloseTo(-11.5 - HEAD_FLOOR);
  });

  it('a flat head sunk sits in a well', () => {
    const sunk = headPlace(lidOf('none'), 2, 6);
    expect(sunk).toMatchObject({ under: -6, seat: -6, cone: 0 });
    expect(sunk.boss).toBeCloseTo(-6.6);
  });
});

describe('a through bolt of the user’s length', () => {
  // a 40 mm case, 2 mm plates, an M3 under the table's counterbore (1.4 mm): 38.6 mm from under the head to the far face
  const bolt = (length: number, sink: string, place = 'recessed', head = 'counterbore') =>
    throughBolt(lidOf(head, { screwLength: length, sink, nut: { place } }), 2, 40);
  const nutH = SCREWS.M3.nutH;

  it('the head sinks: the nut stays in its shallowest pocket, the end flush with its outer face', () => {
    const one = bolt(16, 'head');
    expect(one).toMatchObject({ length: 16, standard: true, out: 0, short: 0 });
    expect(one.sink).toBeCloseTo(38.6 - 0.4 - 16);
    expect(one.pocket).toBeCloseTo(nutH + 0.4);
    expect(one.underHead - one.length).toBeCloseTo(-40 + 0.4);
    expect(one.head.boss).toBeCloseTo(one.underHead - HEAD_FLOOR);
  });

  it('the nut sinks: the head stays in the plate, the pocket as deep as the bolt needs', () => {
    const one = bolt(16, 'nut');
    expect(one.sink).toBe(0);
    expect(one.head.boss).toBeNull();
    expect(one.pocket).toBeCloseTo(nutH + 0.4 + 22.2);
    expect(one.underHead - one.length).toBeCloseTo(-40 + one.pocket - nutH);
  });

  it('both: half each', () => {
    const one = bolt(16, 'both');
    expect(one.sink).toBeCloseTo(11.1);
    expect(one.pocket).toBeCloseTo(nutH + 0.4 + 11.1);
  });

  it('too short for the column: both ends as deep as they go, and how much it lacks', () => {
    const one = bolt(4, 'head');
    expect(one.short).toBeGreaterThan(0);
    // the column keeps its roof: 2 mm over the pocket
    expect(one.head.top - 2).toBeCloseTo(-40 + one.pocket, 5);
    expect(one.sink + (one.pocket - nutH - 0.4) + one.short).toBeCloseTo(38.6 - 0.4 - 4);
    // the nut end gets what the head could not: the same total, whichever end was asked
    expect(bolt(4, 'nut').short).toBeCloseTo(one.short, 1);
  });

  it('longer than the case: its end stands out of the far face, the head stays where the lid seats it', () => {
    const long = bolt(45, 'head');
    expect(long).toMatchObject({ sink: 0, short: 0 });
    expect(long.out).toBeCloseTo(45 - 38.6);
    // within the nut's clearance it still fits
    expect(bolt(38.6, 'head').out).toBe(0);
  });

  it('a nut on the face: a short bolt sinks its head, a long one stands out past the nut', () => {
    const short = bolt(20, 'nut', 'surface');
    expect(short.sink).toBeCloseTo(38.6 + nutH - 20);
    expect(short.pocket).toBe(0);
    expect(short.underHead - short.length).toBeCloseTo(-40 - nutH);
    const long = bolt(50, 'head', 'surface');
    expect(long.sink).toBe(0);
    expect(long.out).toBeCloseTo(50 - 38.6 - nutH);
  });

  it('a countersunk bolt is measured overall: its top sinks', () => {
    const one = bolt(16, 'head', 'recessed', 'countersunk');
    expect(one.underHead).toBeCloseTo(-(40 - 0.4 - 16));
    expect(one.head.seat).toBeCloseTo(one.underHead - 1.5);
  });

  it('the standard lengths that fit: the shortest that reaches, the longest that does not stick out', () => {
    const range = boltRange(lidOf('counterbore', { screwLength: 16 }), 2, 40);
    expect(range.min).toBe(6);
    // 38.6 mm from under the head to the far face: a 35 mm bolt is the longest inside
    expect(range.max).toBe(35);
    expect(bolt(40, 'head').out).toBeGreaterThan(0);
    expect(bolt(range.min ?? 0, 'head').short).toBe(0);
    expect(bolt(5, 'head').short).toBeGreaterThan(0);
  });
});

describe('a lid screw', () => {
  // the default case's lid: a 2 mm plate, flat, an M3 under the table's counterbore
  const screw = (extra: Record<string, unknown> = {}, hole = 'tap', depth = 40, head = 'counterbore') =>
    lidScrew(sanitizeLid({ fastening: 'screws', screw: { size: 'M3', hole, head }, ...extra }, 'box'), 2, -2, depth);

  it('auto: the post as it always was; only an M3 × 6 holds and stays off the bottom', () => {
    const one = screw();
    expect(one.grip).toBeNull();
    expect(one.pass).toBeCloseTo(0.6 + 0.2);
    expect(one.hole).toBeCloseTo(6.8);
    expect(one.bottom).toBeCloseTo(-2 - 8);
    expect(screwRange(one)).toEqual({ min: 6, max: 6 });
  });

  it('a long screw deepens the hole and the post, its tip 0.5 mm off the bottom', () => {
    const one = screw({ screwLength: 12 });
    expect(one.grip).toBeCloseTo(11.2);
    expect(one.hole).toBeCloseTo(11.7);
    expect(one.bottom).toBeCloseTo(one.top - 11.7 - 1);
    expect(one.over).toBe(0);
  });

  it('never into the far plate: what the post cannot take is over', () => {
    const one = screw({ screwLength: 30 }, 'tap', 20);
    expect(one.top - one.hole).toBeCloseTo(-20 + 2);
    expect(one.over).toBeGreaterThan(0);
  });

  it('a counterbore below the plate moves the post down with it, the same hole', () => {
    const one = screw({ head: { depth: 4 } });
    expect(one.top).toBeCloseTo(-4.8);
    expect(one.pass).toBeCloseTo(0.8);
    expect(one.hole).toBeCloseTo(6.8);
  });

  it('grip: 1.5 diameters into a tapped hole or an insert, through the nut with a nut', () => {
    expect(screw().gripMin).toBeCloseTo(4.5);
    expect(screw({}, 'insert').gripMin).toBeCloseTo(4.5);
    expect(screw({}, 'nut').gripMin).toBeCloseTo(2 + SCREWS.M3.nutH);
    // a flat head passes the whole plate
    expect(screw({}, 'tap', 40, 'none').pass).toBeCloseTo(2.2);
  });
});

describe('the post’s diameter', () => {
  it('a through bolt of the user’s length: around the head’s well too', () => {
    const well = SCREWS.M3.headD + THROUGH_CLEARANCE + 2 * BOSS_WALL;
    expect(postDiameter(lidOf('counterbore', { screwLength: 16, nut: { place: 'surface' } }), 2)).toBeCloseTo(well);
    expect(postDiameter(lidOf('counterbore', { nut: { place: 'surface' } }), 2)).toBeCloseTo(3 + THROUGH_CLEARANCE + 2 * BOSS_WALL);
  });

  it('screws: around the well only when the counterbore goes below the plate', () => {
    const lid = sanitizeLid({ fastening: 'screws', screw: { size: 'M3', hole: 'tap', head: 'counterbore' }, head: { depth: 4 } }, 'box');
    expect(postDiameter(lid, 2)).toBeCloseTo(SCREWS.M3.headD + THROUGH_CLEARANCE + 2 * BOSS_WALL);
    expect(postDiameter(lid, 5)).toBeCloseTo(bossDiameter(lid.screw));
  });
});

describe('the counterbore’s limit', () => {
  const state = (fastening: string, h: number, extra: Record<string, unknown> = {}) => ({
    ...withLid(
      { fastening, screw: { size: 'M3', hole: 'tap', head: 'counterbore' }, ...extra },
      { auto: false, size: { w: 90, d: 70, h } },
    ),
    boards: [],
  });

  it('below the plate as far as HEAD_DEPTH_MAX in a tall case', () => {
    expect(headLimitsOf(state('screws', 40)).depth).toBe(10);
    expect(headLimitsOf(state('through', 40)).depth).toBe(10);
  });

  it('a low case: the post keeps its hole above the far plate; never less than the plate takes', () => {
    const { plate, frame } = lidPosts(state('screws', 15));
    expect(headLimitsOf(state('screws', 15)).depth).toBeCloseTo(frame.depth - 0.2 - (8 + plate) - HEAD_FLOOR);
    expect(headLimitsOf(state('screws', 8)).depth).toBeCloseTo(plate - HEAD_FLOOR);
  });

  it('a file asking for more is built at the limit', () => {
    const asked = state('screws', 15, { head: { d: null, depth: 10 } });
    const limit = headLimitsOf(asked).depth;
    expect(lidPosts(asked).lid.head.depth).toBeCloseTo(limit);
  });
});

describe('the built case', () => {
  let csg: CsgApi;
  beforeAll(async () => {
    csg = await initCSG();
  });

  function solidAt(part: Manifold, p: readonly number[]): boolean {
    const probe = csg.Manifold.cube([0.1, 0.1, 0.1], true).translate([p[0], p[1], p[2]]);
    const common = part.intersect(probe);
    const filled = common.volume() > 0.0005;
    probe.delete();
    common.delete();
    return filled;
  }

  function caseWith(kind: string, lid: Record<string, unknown>): AppState {
    const base = defaultState();
    return sanitizeState({
      ...base,
      boards: [],
      shape: { ...base.shape, kind, edgeR: 2, cornerR: 6, auto: false, size: { w: 90, d: 70, h: 40 } },
      lid: { ...base.lid, ...lid },
    });
  }

  /** Closed, no slivers, the parts apart; the meshes as manifolds for the probes. */
  function built(state: AppState): { body: Manifold; lid: Manifold } {
    const parts = buildCase(csg, state, 8);
    for (const [name, mesh] of [
      ['body', parts.body],
      ['lid', parts.lid],
    ] as const) {
      const report = validateMesh(mesh);
      expect(report.watertight, name).toBe(true);
      expect(report.degenerateTriangles, name).toBe(0);
    }
    const body = toManifold(csg, parts.body, { merge: true });
    const lid = toManifold(csg, parts.lid, { merge: true });
    const common = body.intersect(lid);
    expect(common.volume(), 'overlap').toBeLessThan(1e-3);
    common.delete();
    return { body, lid };
  }

  const bolts = (place: string, sink: string, head = 'counterbore', face = 'top') => ({
    face,
    fastening: 'through',
    screw: { size: 'M3', hole: 'tap', head },
    screwLength: 16,
    sink,
    nut: { place },
  });

  it.each([
    ['box', bolts('recessed', 'head')],
    ['box', bolts('recessed', 'nut')],
    ['box', bolts('recessed', 'both')],
    ['box', bolts('surface', 'head', 'none', 'bottom')],
    ['cylinder', bolts('recessed', 'head', 'countersunk')],
    ['cylinder', bolts('recessed', 'both', 'counterbore', 'bottom')],
  ])('%s, %o: the bolt’s line clear, the head on the boss’s floor, the column under it', (kind, lidState) => {
    const state = caseWith(kind, lidState);
    const { frame, plate, spots, lid } = lidPosts(state);
    const bolt = throughBolt(lid, plate, frame.depth);
    expect(bolt.short).toBe(0);
    const { body, lid: lidPart } = built(state);
    const r = (SCREWS.M3.d + THROUGH_CLEARANCE) / 2;
    const well = (headSeat(lid).d + THROUGH_CLEARANCE) / 2;
    for (const spot of spots) {
      const [u, v] = spot.centre;
      const at = (du: number, z: number) => applyAffine(frame.fromFace, [u + du, v, z]);
      for (let z = -0.3; z > -frame.depth + 0.3; z -= 1.5) {
        expect(solidAt(body, at(0, z)), `body at ${z.toFixed(1)}`).toBe(false);
        expect(solidAt(lidPart, at(0, z)), `lid at ${z.toFixed(1)}`).toBe(false);
      }
      if (bolt.sink > 0) {
        // the well is empty down to the head, the boss's floor under it holds the head
        expect(solidAt(lidPart, at(well - 0.4, bolt.underHead + 0.3)), 'well').toBe(false);
        expect(solidAt(lidPart, at(r + 0.4, bolt.head.seat - 0.3)), 'floor').toBe(true);
        expect(solidAt(lidPart, at(well + 0.4, (bolt.underHead - plate) / 2)), 'boss').toBe(true);
        // the column stops a fit under the boss
        expect(solidAt(body, at(r + 0.5, bolt.head.top - 0.3)), 'column').toBe(true);
        expect(solidAt(body, at(r + 0.5, bolt.head.top + 0.1)), 'gap').toBe(false);
      }
    }
    body.delete();
    lidPart.delete();
  });

  const screws = (lid: Record<string, unknown>) => ({
    fastening: 'screws',
    screw: { size: 'M3', hole: 'tap', head: 'counterbore' },
    ...lid,
  });

  it.each([
    ['box', screws({ head: { d: null, depth: 4 } })],
    ['box', screws({ head: { d: null, depth: 4 }, depth: 10 })],
    ['box', screws({ head: { d: null, depth: 4 }, face: 'front', chosen: 'front' })],
    ['cylinder', screws({ head: { d: null, depth: 5 }, screw: { size: 'M3', hole: 'insert', head: 'counterbore' } })],
    ['box', screws({ screwLength: 16 })],
    ['box', screws({ screwLength: 16, screw: { size: 'M3', hole: 'nut', head: 'counterbore' } })],
  ])('%s, %o: the head in its seat, the post’s hole as deep as the screw needs', (kind, lidState) => {
    const state = caseWith(kind, lidState);
    const { frame, plate, zp, spots, lid } = lidPosts(state);
    const screw = lidScrew(lid, plate, zp, frame.depth);
    const { body, lid: lidPart } = built(state);
    const r = (SCREWS.M3.d + THROUGH_CLEARANCE) / 2;
    const well = (headSeat(lid).d + THROUGH_CLEARANCE) / 2;
    const middle = spots.reduce((sum, spot) => sum + spot.centre[0], 0) / spots.length;
    for (const spot of spots) {
      const [u, v] = spot.centre;
      // towards the middle: a post rising into a deep lid keeps a fit from its rounded corners
      const inward = Math.sign(middle - u) || 1;
      const at = (du: number, z: number) => applyAffine(frame.fromFace, [u + du * inward, v, z]);
      expect(solidAt(lidPart, at(well - 0.4, screw.head.under + 0.3)), 'seat').toBe(false);
      expect(solidAt(lidPart, at(r + 0.4, screw.head.under - 0.3)), 'under the head').toBe(true);
      // the hole down to its bottom, the post around it
      expect(solidAt(body, at(0, screw.top - screw.hole + 0.3)), 'hole').toBe(false);
      expect(solidAt(body, at(0, screw.top - screw.hole - 0.5)), 'under the hole').toBe(true);
      expect(solidAt(body, at(spot.r - 0.4, screw.top - 1)), 'post').toBe(true);
    }
    body.delete();
    lidPart.delete();
  });
});

describe('the notes', () => {
  const codes = (messages: readonly { code: string }[]) => messages.map((m) => m.code);
  const plain = (lid: Record<string, unknown>, h = 40) => {
    const base = defaultState();
    return sanitizeState({
      ...base,
      boards: [],
      shape: { ...base.shape, auto: false, size: { w: 90, d: 70, h } },
      lid: { ...base.lid, screw: { size: 'M3', hole: 'tap', head: 'counterbore' }, ...lid },
    });
  };
  const bolts = (extra: Record<string, unknown>) => plain({ fastening: 'through', ...extra });

  it('a short bolt with its head sunk: what to buy, how deep the heads sit', () => {
    const state = bolts({ screwLength: 16 });
    const notes = throughNotes(state);
    expect(codes(notes)).toEqual(['info.boltsRecessed', 'info.boltHeadsSunk']);
    const { frame, plate, lid } = lidPosts(state);
    const bolt = throughBolt(lid, plate, frame.depth);
    expect(notes[0].params).toMatchObject({ length: 16, depth: bolt.pocket.toFixed(1) });
    expect(notes[1].params).toEqual({ depth: (-bolt.underHead).toFixed(1) });
    // the nut sunk instead: no word about the heads
    expect(codes(throughNotes(bolts({ screwLength: 16, sink: 'nut' })))).toEqual(['info.boltsRecessed']);
  });

  it('too short, with the shortest that reaches; too long, with the longest that fits', () => {
    const short = throughNotes(bolts({ screwLength: 4 })).find((m) => m.code === 'warn.boltTooShort');
    const { frame, plate, lid } = lidPosts(bolts({ screwLength: 4 }));
    expect(short?.params).toEqual({ length: 4, min: boltRange(lid, plate, frame.depth).min });
    const long = throughNotes(bolts({ screwLength: 60 })).find((m) => m.code === 'warn.boltSticksOut');
    expect(long?.params).toMatchObject({ length: 60, max: boltRange(lid, plate, frame.depth).max });
    // a nut on the face takes a long bolt
    expect(codes(throughNotes(bolts({ screwLength: 60, nut: { place: 'surface' } })))).not.toContain('warn.boltSticksOut');
  });

  it('auto screws: the lengths that hold and stay off the bottom, by the hole', () => {
    expect(screwNotes(plain({ fastening: 'screws' }))).toEqual([
      { code: 'info.lidScrews.tap', params: { n: 4, size: 'M3', lengths: '6' } },
    ]);
    const insert = screwNotes(plain({ fastening: 'screws', screw: { size: 'M3', hole: 'insert', head: 'none' } }));
    expect(insert).toEqual([{ code: 'info.lidScrews.insert', params: { n: 4, size: 'M3', lengths: '8' } }]);
    expect(codes(screwNotes(plain({ fastening: 'screws', screw: { size: 'M3', hole: 'nut', head: 'counterbore' } })))).toEqual([
      'info.lidScrews.nut',
    ]);
    expect(screwNotes(plain({ fastening: 'snaps' }))).toEqual([]);
  });

  it('the user’s screws: how far they go in; too short, too long', () => {
    expect(screwNotes(plain({ fastening: 'screws', screwLength: 12 }))).toEqual([
      { code: 'info.lidScrewsYours', params: { n: 4, size: 'M3', length: 12, grip: '11.2' } },
    ]);
    const short = screwNotes(plain({ fastening: 'screws', screwLength: 4 }));
    expect(short[1]).toEqual({ code: 'warn.screwTooShort', params: { length: 4, grip: '3.2', min: 6 } });
    const long = screwNotes(plain({ fastening: 'screws', screwLength: 100 }, 30));
    expect(codes(long)).toContain('warn.screwTooLong');
  });

  it('an opening through a screw’s boss is reported', () => {
    const state = plain({ fastening: 'screws', head: { d: null, depth: 10 } });
    const { frame, plate, zp, spots, lid } = lidPosts(state);
    const layout = caseLayout(state);
    const p = applyAffine(frame.fromFace, [spots[0].centre[0], spots[0].centre[1], -plate - 4]);
    const face = p[0] < layout.dims.w / 2 ? 'left' : 'right';
    const u = face === 'left' ? p[1] : layout.dims.d - p[1];
    const withCut = sanitizeState({ ...state, extraCuts: [{ face, shape: 'round', x: u, y: p[2], w: 3, h: 3 }] });
    const cutters = extraCutters(withCut.extraCuts, withCut.shape, layout.dims, () => layout.dims.h);
    expect(codes(postsInOpenings(spots, frame, zp, plate, lid, cutters))).toContain('warn.postInOpening');
  });
});

describe('the view', () => {
  const state = (lid: Record<string, unknown>) => {
    const base = defaultState();
    return sanitizeState({
      ...base,
      boards: [],
      shape: { ...base.shape, auto: false, size: { w: 90, d: 70, h: 40 } },
      lid: { ...base.lid, fastening: 'through', screw: { size: 'M3', hole: 'tap', head: 'countersunk' }, ...lid },
    });
  };

  it('a sunk bolt is drawn down its well, its nut in its pocket', () => {
    const s = state({ screwLength: 16 });
    const hardware = throughHardware(s);
    if (!hardware) throw new Error('no hardware');
    const { frame, plate, lid } = lidPosts(s);
    const bolt = throughBolt(lid, plate, frame.depth);
    expect(bolt.sink).toBeGreaterThan(0);
    const bolts = meshBounds(hardware.bolts);
    expect(bolts.max[2]).toBeCloseTo(40 + bolt.underHead, 4);
    expect(bolts.min[2]).toBeCloseTo(40 + bolt.underHead - 16, 4);
    expect(meshBounds(hardware.nuts).max[2]).toBeCloseTo(bolt.pocket, 4);
    expect(validateMesh(hardware.bolts).watertight).toBe(true);
  });

  it('the exploded lid lifts by how far a boss hangs under the parting plane', () => {
    expect(bossReach(state({}))).toBe(0);
    const s = state({ screwLength: 16 });
    const { frame, plate, zp, lid } = lidPosts(s);
    const boss = throughBolt(lid, plate, frame.depth).head.boss;
    expect(boss).not.toBeNull();
    expect(bossReach(s)).toBeCloseTo(zp - (boss ?? 0));
    expect(bossReach(state({ fastening: 'snaps' }))).toBe(0);
  });

  it('a sunk pan head stands out of nothing: a hinged half’s gap does not grow for it', () => {
    const pan = { screw: { size: 'M3', hole: 'tap', head: 'none' } };
    expect(hardwareProud(lidOf('none', { nut: { place: 'recessed' } }), 2, 40).lid).toBeCloseTo(SCREWS.M3.headH);
    expect(hardwareProud(lidOf('none', { ...pan, screwLength: 16 }), 2, 40).lid).toBe(0);
  });
});
