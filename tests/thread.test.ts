// Printed screws: the thread's section, its hand, the screw as a solid, and
// the screw in its hole — turned to the right angle it goes in without
// touching the post.

import { initCSG, toManifold } from 'maker-kit/csg/manifold';
import type { CsgApi } from 'maker-kit/csg/manifold';
import { CsgScope } from 'maker-kit/csg/manifold';
import { buildCase } from '../src/geo/build';
import { caseLayout, effectiveLid } from '../src/geo/layout';
import { faceFrame } from '../src/geo/face';
import { openingPolygon } from '../src/geo/opening';
import { postSpots, printedScrewWarnings } from '../src/geo/fastening';
import { plateOf, shapeSpec } from '../src/geo/shape';
import { screwsInCase } from '../src/geo/print';
import { screwSolid } from '../src/geo/screwSolids';
import { threadHole, threadRod, threadSection } from 'maker-kit/csg/thread';
import type { Manifold } from 'manifold-3d';
import { THREADS, THREAD_SIZES, formOf, minorRadius, perPoint, screwShape, threadEngagement, threadForm } from '../src/geo/thread';
import { transformMesh } from '../src/geo/surface';
import { validateMesh } from 'maker-kit/3d/validate';
import { defaultState, sanitizeState } from '../src/state/schema';
import type { AppState } from '../src/state/schema';

let csg: CsgApi;
beforeAll(async () => {
  csg = await initCSG();
});

function printedState(face: string, size: string): AppState {
  const base = defaultState();
  return sanitizeState({
    ...base,
    boards: [],
    shape: { ...base.shape, auto: false, size: { w: 90, d: 70, h: 40 } },
    lid: { ...base.lid, face, fastening: 'printed', thread: { size, fit: 0.2 } },
  });
}

describe('thread section', () => {
  it('takes a slice per point of the section and turn: the vertices run along the helix', () => {
    expect(perPoint(16)).toEqual({ points: 16, slicesPerTurn: 16 });
  });

  it('runs between the minor and the major radius, grown by the fit, counter-clockwise', () => {
    for (const size of THREAD_SIZES) {
      const points = threadSection(threadForm(size), 0.2, 48);
      const radii = points.map(([x, y]) => Math.hypot(x, y));
      expect(Math.max(...radii)).toBeCloseTo(THREADS[size].d / 2 + 0.2, 6);
      expect(Math.min(...radii)).toBeCloseTo(minorRadius(size) + 0.2, 6);
      let area = 0;
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        area += x0 * y1 - x1 * y0;
      });
      expect(area).toBeGreaterThan(0);
    }
  });

  it('is a right-hand thread: going up, the crest turns counter-clockwise', () => {
    const scope = new CsgScope();
    try {
      const { pitch, d } = THREADS.P8;
      const rod = threadRod(csg, scope, formOf('P8'), 0, 0, 4 * pitch, perPoint(32));
      // the crest at z = 0 spans angles just below 0; a quarter pitch up it has turned by +90°
      const radiusAt = (z: number, degrees: number): number => {
        const a = (degrees * Math.PI) / 180;
        const probe = scope.keep(
          scope
            .keep(csg.Manifold.cube([0.05, 0.05, 0.05], true))
            .translate([(d / 2 - 0.15) * Math.cos(a), (d / 2 - 0.15) * Math.sin(a), z]),
        );
        return scope.keep(rod.intersect(probe)).volume();
      };
      const z = pitch + pitch / 4;
      expect(radiusAt(z, 90 - 20)).toBeGreaterThan(0);
      expect(radiusAt(z, -90 - 20)).toBe(0);
    } finally {
      scope.dispose();
    }
  });
});

describe('printed screws', () => {
  it('a 4 mm thread is offered, with a warning that it may not hold; 6 mm and up are not warned about', () => {
    expect(THREAD_SIZES).toContain('P4');
    expect(THREADS.P4).toEqual({ d: 4, pitch: 1 });
    const warned = (size: string) =>
      printedScrewWarnings(effectiveLid(printedState('top', size).shape, printedState('top', size).lid, { w: 90, d: 70, h: 40 }));
    expect(warned('P4').map((m) => m.code)).toEqual(['warn.threadSmall']);
    for (const size of ['P6', 'P8', 'P10']) expect(warned(size)).toEqual([]);
    const snaps = sanitizeState({ ...defaultState(), lid: { ...defaultState().lid, thread: { size: 'P4', fit: 0.2 } } });
    expect(printedScrewWarnings(snaps.lid)).toEqual([]);
  });

  it.each(THREAD_SIZES)('%s: the screw is closed, sliver-free, head below z = 0, the shank as long as planned', (size) => {
    const state = printedState('top', size);
    const built = buildCase(csg, state, 8);
    expect(built.screw).not.toBeNull();
    if (!built.screw) return;
    const report = validateMesh(built.screw);
    expect(report.watertight).toBe(true);
    expect(report.degenerateTriangles).toBe(0);
    const shape = screwShape(size, plateOf(state.shape, 'top'), state.lid.fit);
    expect(report.bbox.min[2]).toBeCloseTo(-shape.headH, 3);
    expect(report.bbox.max[2]).toBeCloseTo(shape.shank, 3);
    // the head's width: the knurls' grooves (0.6 mm) may fall on the axis
    expect(report.extents[0]).toBeLessThanOrEqual(shape.headD + 1e-6);
    expect(report.extents[0]).toBeGreaterThan(shape.headD - 1.2);
  });

  it.each([
    ['top', 'P6'],
    ['right', 'P8'],
    ['bottom', 'P10'],
    ['top', 'P4'],
  ] as const)(
    'lid %s, %s: turned to the right angle, the screw goes through the lid and into the post without touching either',
    (face, size) => {
      const state = printedState(face, size);
      const built = buildCase(csg, state, 8);
      if (!built.screw) throw new Error('no screw');
      const layout = caseLayout(state);
      const lid = effectiveLid(state.shape, state.lid, layout.dims);
      const frame = faceFrame(lid.face, layout.dims);
      const plate = plateOf(state.shape, lid.face);
      const opening = openingPolygon(shapeSpec(state.shape, layout.dims), frame, -(plate + lid.depth), lid.lip.h, 8);
      const spot = postSpots(opening, lid, state.shape.wall, plate)[0];
      const body = toManifold(csg, built.body, { merge: true });
      const lidSolid = toManifold(csg, built.lid, { merge: true });
      let best = Infinity;
      let worst = 0;
      for (let step = 0; step < 48; step++) {
        const a = (2 * Math.PI * step) / 48;
        const turned = transformMesh(built.screw, [Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0]);
        const placed = screwsInCase(turned, [spot.centre], lid.face, layout.dims);
        if (!placed) throw new Error('no screw placed');
        const screw = toManifold(csg, placed, { merge: true });
        const inBody = body.intersect(screw);
        best = Math.min(best, inBody.volume());
        worst = Math.max(worst, inBody.volume());
        inBody.delete();
        if (step === 0) {
          const inLid = lidSolid.intersect(screw);
          expect(inLid.volume(), 'through the lid').toBeLessThan(1e-3);
          inLid.delete();
          // the screw does go into the post: its core reaches the engagement depth inside the body
          const hull = body.hull();
          const inside = hull.intersect(screw);
          expect(inside.volume()).toBeGreaterThan(0.8 * Math.PI * minorRadius(size) ** 2 * threadEngagement(size));
          inside.delete();
          hull.delete();
        }
        screw.delete();
      }
      expect(best).toBeLessThan(1e-3);
      // and the thread is real: turned wrong, the screw runs into the post's thread
      expect(worst).toBeGreaterThan(1);
      body.delete();
      lidSolid.delete();
    },
  );
});

describe('the thread fit', () => {
  it('defaults to 0.35 mm and goes up to 0.8 (0.2 was too tight on real printers)', () => {
    expect(defaultState().lid.thread.fit).toBe(0.35);
    const fit = (value: unknown) => sanitizeState({ lid: { thread: { size: 'P6', fit: value } } }).lid.thread.fit;
    expect(fit(0.7)).toBe(0.7);
    expect(fit(2)).toBe(0.8);
    expect(fit(0.01)).toBe(0.1);
  });
});

describe('asymmetric forms (test prints)', () => {
  // the print-friendly candidate: the overhanging flank at 45°, the other at 30° from radial
  const form = { d: 6, pitch: 1.5, depth: 0.4, rise: 0.4, fall: 0.4 * Math.tan(Math.PI / 6) };

  function bestAndWorst(hole: Manifold, screw: Manifold): [number, number] {
    let best = Infinity;
    let worst = 0;
    for (let step = 0; step < 48; step++) {
      const turned = screw.rotate([0, 0, (360 * step) / 48]);
      const meet = hole.intersect(turned);
      best = Math.min(best, meet.volume());
      worst = Math.max(worst, meet.volume());
      meet.delete();
      // a turn by 0° may hand back the screw itself
      if (turned !== screw) turned.delete();
    }
    return [best, worst];
  }

  // a tight fit (0.05 mm): with the usual 0.2 the wrong hole hides behind the clearance
  it('a screw of an asymmetric form goes into threadHole (turned over as it goes in), not into an unturned one', () => {
    const scope = new CsgScope();
    try {
      const shape = { ...screwShape('P6', 2, 0.2), form };
      // the screw, shank down, its head's underside at z = 0.5 over a block whose top is z = 0
      const screw = scope.keep(scope.keep(screwSolid(csg, scope, shape, 32).rotate([180, 0, 0])).translate([0, 0, 0.5]));
      const block = scope.keep(scope.keep(csg.Manifold.cube([16, 16, 12], true)).translate([0, 0, -6]));
      const good = scope.keep(block.subtract(threadHole(csg, scope, form, 0.05, 13, 1, perPoint(32))));
      const wrong = scope.keep(block.subtract(threadRod(csg, scope, form, 0.05, -13, 1, perPoint(32))));
      const [best, worst] = bestAndWorst(good, screw);
      expect(best).toBeLessThan(1e-3);
      expect(worst).toBeGreaterThan(1);
      expect(bestAndWorst(wrong, screw)[0]).toBeGreaterThan(0.1);
    } finally {
      scope.dispose();
    }
  });
});
