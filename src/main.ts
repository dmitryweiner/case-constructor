// Entry point: state → worker → renderer and panel.
//
// Every solid of a case comes out of a boolean, so the main thread builds no
// geometry at all: it sends the state to the CSG worker after a short pause
// (PREVIEW_DELAY_MS) and draws what comes back. The preview is the exact
// case at a coarser arc resolution — the same pipeline that goes to the STL.

import 'maker-kit/styles/kit.css';
import './style.css';
import { el, make } from 'maker-kit/ui/dom';
import { download } from 'maker-kit/ui/files';
import { createScene } from './render/scene';
import type { SceneCaption, ScenePart, SceneSpot } from './render/scene';
import { renderControls } from './ui/controls';
import type { Control, ControlsHandle } from './ui/controls';
import { caseControls } from './ui/caseCard';
import { lidControls } from './ui/lidCard';
import type { HalfView } from './ui/hingeCard';
import type { CablesCardHandle } from './ui/hingeCard';
import { addCable, angleControls, halfControls, hingeControls, renderCablesCard } from './ui/hingeCard';
import { renderBoardsCard } from './ui/boardsCard';
import type { BoardsCardHandle } from './ui/boardsCard';
import { renderBoardList } from './ui/boardPicker';
import { defaultCustomBoard } from './ui/customBoard';
import { addCut, renderCutsCard } from './ui/cutsCard';
import { renderExtras } from './ui/extrasCards';
import type { ExtrasHandle } from './ui/extrasCards';
import { labelRasters } from './ui/labelRaster';
import type { LabelRaster } from './geo/label';
import { labelWarnings } from './geo/label';
import { SCREWS } from './geo/fasteners';
import { screwShape } from './geo/thread';
import { LABELS_MAX, extrasCutters, extrasWarnings } from './geo/extras';
import type { CutsCardHandle } from './ui/cutsCard';
import type { LabelsCardHandle } from './ui/labelsCard';
import { addLabel, renderLabelsCard } from './ui/labelsCard';
import { cutWarnings, knuckleCutWarnings, leafPadWarnings, magnetWarnings, outerTopAt, portCutters } from './geo/ports';
import { extraCutters, MAX_EXTRA_CUTS } from './geo/cutters';
import { effectiveLid } from './geo/layout';
import { hasHead, headSeat, lidFaces } from './geo/lidSpec';
import { bossReach, headLimitsOf, lidPosts, nutHeads, screwNotes, throughNotes } from './geo/lidPosts';
import { throughHardware } from './geo/hardware';
import { postCollisions, postsInOpenings, printedScrewWarnings } from './geo/fastening';
import { createProgress } from 'maker-kit/ui/progress';
import type { StorageStatus } from 'maker-kit/ui/banner';
import { renderBanner } from 'maker-kit/ui/banner';
import { restoreCards, snapshotCards } from 'maker-kit/ui/card';
import { bindHistory } from 'maker-kit/ui/historyKeys';
import { setupSheet } from 'maker-kit/ui/sheet';
import { createLanguagePicker } from 'maker-kit/ui/languagePicker';
import { renderMessages } from 'maker-kit/ui/messageList';
import { createModal } from 'maker-kit/ui/modal';
import type { Blocker, Notice } from './ui/messages';
import { messageCounts, messageLines, numberNotices } from './ui/messages';
import { renderPresetList } from 'maker-kit/ui/presetList';
import { applyStaticText } from './ui/staticText';
import { LANGS, hasKey, initLang, lang, onLangChange, setLang, t, tDynamic, tm, autoPresetPrefixes } from './i18n';
import type { Key } from './i18n';
import type { Message, MessageSpot } from './geo/message';
import { faceFrame } from './geo/face';
import { caseLayout, collisions, heldByLid, lidDepthMax, placeBoards } from './geo/layout';
import { boardGhost, portCaptionAnchor, spotMesh, standoffGhost } from './geo/ghost';
import {
  MAX_BOARDS,
  NEW_BOARD_GAP,
  backPortDefault,
  boardOf,
  defaultPlacement,
  ownPortDefault,
  portCut,
  withBackCut,
  withPortCut,
  withTopCut,
} from './boards/placement';
import type { BoardDef } from './boards/schema';
import { resolveVariant } from './boards/schema';
import { catalogBoard } from './boards/catalog';
import type { LidPlace, PrintArrange } from './geo/print';
import {
  LID_PLACES,
  PRINT_GAP_MAX,
  PRINT_GAP_MIN,
  bodyForPrint,
  bothForPrint,
  hingeForPrint,
  lidWithScrews,
  screwsInCase,
  sideCheeksForPrint,
  stackBehind,
  withClamps,
  withRails,
} from './geo/print';
import { capsInCase, capsWithLid, keyCaps, withCaps } from './geo/caps';
import { restWarnings } from './geo/rests';
import type { Affine } from './geo/surface';
import type { SurfaceMesh } from 'maker-kit/3d/mesh';
import { IDENTITY, applyAffine, composeAffine, meshBounds, mergeMeshes, rotateVec, transformMesh, translation } from './geo/surface';
import type { HalfHinge } from './geo/hinge';
import { ANGLE_DEFAULT, MAX_CABLES, upperPose } from './geo/hinge';
import { encodeSTL, stlFileName } from 'maker-kit/3d/stl';
import { validateMesh } from 'maker-kit/3d/validate';
import { assessPart, STL_BRAND } from './geo/validate';
import type { AppState, ExportMode } from './state/schema';
import { sanitizeState, RESOLUTIONS } from './state/schema';
import { BLANK_PRESET, PRESETS, presetById, presetSignature } from './state/presets';
import { encodePresetFile, decodePresetFile, presetFileName } from './state/presetFile';
import type { PresetRef, UserPreset } from 'maker-kit/core/presets';
import { nextPresetName, presetRef as refOf, presetStatus, removeUserPreset, renameUserPreset } from 'maker-kit/core/presets';
import { browserStorage, loadRecord, saveRecord } from 'maker-kit/core/storage';
import type { StorageWrite } from 'maker-kit/core/storage';
import { storePreset, userPresetsRecord } from './state/userPresets';
import { History } from 'maker-kit/core/history';
import type { CurrentProject } from './state/currentProject';
import { currentProjectRecord } from './state/currentProject';
import type { Half } from './state/hinged';
import { casesOf, foldOfState, halfHinge, halfState, halfStrip, hingeNotes, isHinged, withHalf } from './state/hinged';
import type { CsgJob, JobPart } from './worker/protocol';
import type { JobProgress } from 'maker-kit/core/progress';
import { WorkerClient, moduleWorker } from 'maker-kit/worker/client';
import { registerServiceWorker } from './pwa';

/** Segments per quarter arc in the preview. */
const PREVIEW_SEGMENTS = 12;
/** Pause after the last edit before the worker rebuilds the case. */
const PREVIEW_DELAY_MS = 120;
/** How far the lid floats off the case in the exploded view, mm. */
const LIFT_MM = 30;

type ViewMode = 'exploded' | 'assembled' | 'print';

// The language comes before any rendering: the panel is built in it.
initLang();
// offline after a first visit, and a new deploy reaches an open page (src/pwa.ts); the project is kept on
// every change, so the reload a new version brings loses nothing
if (import.meta.env.PROD) registerServiceWorker(navigator, window, document);
applyStaticText(document);

const view = el('view', HTMLCanvasElement);
const panel = el('panel', HTMLElement);
const caseParams = el('caseParams', HTMLDivElement);
const boardTools = el('boardTools', HTMLDivElement);
const boardCards = el('boardCards', HTMLUListElement);
const boardAdd = el('boardAdd', HTMLButtonElement);
const boardCustom = el('boardCustom', HTMLButtonElement);
const boardPicker = el('boardPicker', HTMLDivElement);
const pickerDialog = createModal(boardPicker, { close: el('boardPickerClose', HTMLButtonElement) });
const boardSearch = el('boardSearch', HTMLInputElement);
const boardList = el('boardList', HTMLDivElement);
const viewBoards = el('viewBoards', HTMLInputElement);
const cutCards = el('cutCards', HTMLUListElement);
const labelCards = el('labelCards', HTMLUListElement);
const extraOpenings = el('extraOpenings', HTMLDivElement);
const extraMounting = el('extraMounting', HTMLDivElement);
const cutAdd = el('cutAdd', HTMLButtonElement);
const labelAdd = el('labelAdd', HTMLButtonElement);
const lidParams = el('lidParams', HTMLDivElement);
const hingeCard = el('hingeCard', HTMLElement);
const mountCard = el('mountCard', HTMLElement);
const hingeParams = el('hingeParams', HTMLDivElement);
/** A hinged case: the cards that edit one half, framed under one switch (`#edit_half_*`). */
const halfGroup = el('halfGroup', HTMLDivElement);
const halfBar = el('halfBar', HTMLDivElement);
const halfParams = el('halfParams', HTMLDivElement);
const angleParams = el('angleParams', HTMLDivElement);
const cableCards = el('cableCards', HTMLUListElement);
const cableAdd = el('cableAdd', HTMLButtonElement);
const printParams = el('printParams', HTMLDivElement);
const resolutionSel = el('resolution', HTMLSelectElement);
const exportBtn = el('exportBtn', HTMLButtonElement);
const partList = el('partList', HTMLUListElement);
const statusEl = el('status', HTMLParagraphElement);
const auditEl = el('audit', HTMLParagraphElement);
/** The blockers, warnings and notes: one list (maker-kit's ui/messageList), the counts over it. */
const messageList = el('messages', HTMLUListElement);
const messageCount = el('messageCount', HTMLParagraphElement);
const storageNote = el('storageNote', HTMLDivElement);
/** What browser storage failed to keep: shown under the top bar, never in the message list a rebuild rewrites. */
let storageStatus: StorageStatus = { project: 'ok', preset: null };
const presetBtn = el('presetBtn', HTMLButtonElement);
/** The presets dialog: Esc, the backdrop and ✕ close it (maker-kit's ui/modal). */
const presetsDialog = createModal(el('presets', HTMLDivElement), { close: el('presetsClose', HTMLButtonElement) });
const presetList = el('presetList', HTMLDivElement);
const newBtn = el('newBtn', HTMLButtonElement);
const saveBtn = el('saveBtn', HTMLButtonElement);
const fileOpenBtn = el('fileOpenBtn', HTMLButtonElement);
const fileSaveBtn = el('fileSaveBtn', HTMLButtonElement);
const fileInput = el('fileInput', HTMLInputElement);
const viewButtons: Record<ViewMode, HTMLButtonElement> = {
  exploded: el('viewExploded', HTMLButtonElement),
  assembled: el('viewAssembled', HTMLButtonElement),
  print: el('viewPrint', HTMLButtonElement),
};
const viewCaption = el('viewCaption', HTMLButtonElement);
const viewRow = el('viewRow', HTMLDivElement);
const viewBoardsLabel = el('viewBoardsLabel', HTMLLabelElement);
const exportCard = el('exportCard', HTMLElement);
/** How the case is shown — a view setting, not part of the project. */
let viewMode: ViewMode = 'exploded';
const viewXray = el('viewXray', HTMLInputElement);
const viewPortNames = el('viewPortNames', HTMLInputElement);
const viewWarnings = el('viewWarnings', HTMLInputElement);
const viewWarningsLabel = el('viewWarningsLabel', HTMLLabelElement);
const viewPortNamesLabel = el('viewPortNamesLabel', HTMLLabelElement);
const tabs: Record<ExportMode, HTMLButtonElement> = {
  body: el('tabBody', HTMLButtonElement),
  lid: el('tabLid', HTMLButtonElement),
  both: el('tabBoth', HTMLButtonElement),
};
const progress = createProgress(el('progressWrap', HTMLDivElement), { t });

const scene = createScene(view, el('portCaptions', HTMLDivElement));
/** One lane: a waiting preview is replaced by a fresher one; an export, asked for with a button, is kept. */
const csg = new WorkerClient<CsgJob, JobPart[]>(
  moduleWorker(() => new Worker(new URL('./worker/csg.worker.ts', import.meta.url), { type: 'module' })),
  { lane: () => 'csg', kept: (job) => job.kind === 'export' },
);
/** A worker's progress for the bar: its stage label is a code of the app's dictionary, or none. */
function stage(progress: JobProgress): JobProgress<Key> {
  const label = progress.label && hasKey(progress.label.code) ? { code: progress.label.code, params: progress.label.params } : undefined;
  return { step: progress.step, total: progress.total, label };
}
/** The project the last visit left (kept on every change), or the first preset on a first visit. */
const storage = browserStorage();
let userPresets: UserPreset<AppState>[] = loadRecord(storage, userPresetsRecord) ?? [];
const projectRecord = currentProjectRecord(userPresets);
const opened: CurrentProject = loadRecord(storage, projectRecord) ?? firstPreset();
const history = new History<AppState>(opened.state);
let state: AppState = history.state;
/** ↩ ↪ and Ctrl/⌘+Z, Shift+Ctrl/⌘+Z, Ctrl/⌘+Y on any layout, right after a slider too (maker-kit's ui/historyKeys). */
const historyKeys = bindHistory({
  undo: el('undoBtn', HTMLButtonElement),
  redo: el('redoBtn', HTMLButtonElement),
  onUndo: () => stepHistory('undo'),
  onRedo: () => stepHistory('redo'),
  canUndo: () => history.canUndo,
  canRedo: () => history.canRedo,
});

// --- the panel: built at startup and again on every language switch ---

let caseRows: ControlsHandle<AppState>;
let lidRows: ControlsHandle<AppState>;
let printRows: ControlsHandle<AppState>;
let hingeRows: ControlsHandle<AppState>;
let halfRows: ControlsHandle<HalfView>;
let angleRows: ControlsHandle<HalfView>;
let cableRows: CablesCardHandle;

/** Which half of a hinged case the cards edit, and how far it is open in the view — view settings, not the project. */
let halfView: HalfView = { half: 'a', angle: ANGLE_DEFAULT };

/** The case the cards edit: the state itself, or the half of a hinged case being edited. */
function edited(from: AppState = state): AppState {
  return isHinged(from) ? halfState(from, halfView.half) : from;
}

/** What a card did to the case it edits, into the state. */
function applyEdit(next: AppState, final = true): void {
  applyState(isHinged(state) ? withHalf(state, halfView.half, next) : next, final);
}

function setHalfView(next: HalfView): void {
  const switched = next.half !== halfView.half;
  halfView = next;
  halfRows.sync(halfView);
  angleRows.sync(halfView);
  if (switched) syncCards();
  else drawParts();
  viewCaption.textContent = describeView(state);
}

/**
 * Where the lid lies next to the body in the Both STL — the only parts tab
 * with two parts on the bed. Set where it is seen: in the print layout.
 */
function printControls(): Control<AppState>[] {
  const both = (s: AppState): boolean => s.exportMode === 'both';
  const notPrint = (s: AppState): boolean => effectiveView(s.exportMode) !== 'print';
  return [
    {
      kind: 'segmented',
      key: 'lid',
      label: 'print.lid',
      hint: 'print.lid.hint',
      when: both,
      disabled: notPrint,
      options: LID_PLACES.map((place) => ({ value: place, label: `print.lid.${place}` as const })),
      get: (s) => s.print.lid,
      set: (s, value) => ({
        ...s,
        print: { ...s.print, lid: LID_PLACES.find((place): place is LidPlace => place === value) ?? s.print.lid },
      }),
    },
    {
      kind: 'range',
      key: 'gap',
      label: 'print.gap',
      hint: 'print.gap.hint',
      when: both,
      disabled: notPrint,
      min: PRINT_GAP_MIN,
      max: PRINT_GAP_MAX,
      step: 1,
      get: (s) => s.print.gap,
      set: (s, value) => ({ ...s, print: { ...s.print, gap: value } }),
    },
  ];
}
let boardRows: BoardsCardHandle;
let cutRows: CutsCardHandle;
let labelRows: LabelsCardHandle;
let extraRows: ExtrasHandle;

function renderPanel(): void {
  caseRows = renderControls(caseParams, caseControls(), () => state, applyState, 'case');
  hingeRows = renderControls(hingeParams, hingeControls(), () => state, applyState, 'hinge');
  cableRows = renderCablesCard(cableCards, () => state, applyState);
  halfRows = renderControls(halfParams, halfControls(), () => halfView, setHalfView, 'edit');
  angleRows = renderControls(angleParams, angleControls(), () => halfView, setHalfView, 'view');
  boardRows = renderBoardsCard(
    boardTools,
    boardCards,
    () => edited(),
    applyEdit,
    (text, name) => download(name, text, 'application/json'),
  );
  cutRows = renderCutsCard(cutCards, () => edited(), applyEdit);
  labelRows = renderLabelsCard(labelCards, () => edited(), applyEdit);
  extraRows = renderExtras(extraOpenings, extraMounting, () => edited(), applyEdit);
  lidRows = renderControls(lidParams, lidControls(), () => edited(), applyEdit, 'lid');
  printRows = renderControls(printParams, printControls(), () => state, applyState, 'print');
}
renderPanel();

/** An edit: `final` false is a frame of a gesture (a drag, typing, −/+ held), shown but not a step; true is one undo step. */
function applyState(next: AppState, final = true): void {
  state = sanitizeState(next);
  if (final) history.commit(state);
  else history.live(state);
  showState();
}

/** The state as it is now, everywhere: storage, the panel, the view (after an edit, undo, redo, at the start). */
function showState(): void {
  keepProject();
  syncPanel();
}

function syncPanel(): void {
  caseRows.sync(state);
  const hinged = isHinged(state);
  hingeCard.hidden = !hinged;
  // the wall mount is the whole case's: a hinged one hangs on no wall
  mountCard.hidden = hinged;
  halfBar.hidden = !hinged;
  halfGroup.classList.toggle('on', hinged);
  hingeRows.sync(state);
  cableRows.sync(state);
  cableAdd.disabled = state.hinge.cables.length >= MAX_CABLES;
  halfRows.sync(halfView);
  angleRows.sync(halfView);
  syncCards();
  printRows.sync(state);
  for (const [mode, tab] of Object.entries(tabs)) tab.setAttribute('aria-selected', String(mode === state.exportMode));
  syncView();
  resolutionSel.value = String(state.resolution);
  historyKeys.refresh();
  showPreset();
  refresh();
}

/** The cards that edit one case: the state's, or the half being edited. */
function syncCards(): void {
  const one = edited();
  boardRows.sync(one);
  lidRows.sync(one);
  boardAdd.disabled = one.boards.length >= MAX_BOARDS;
  boardCustom.disabled = boardAdd.disabled;
  cutRows.sync(one);
  extraRows.sync(one);
  cutAdd.disabled = one.extraCuts.length >= MAX_EXTRA_CUTS;
  labelRows.sync(one);
  labelAdd.disabled = one.labels.length >= LABELS_MAX;
}

// --- preview ---

let previewTimer: ReturnType<typeof setTimeout> | null = null;
/** Grows with every rebuild: a late answer from an old build must not overwrite a fresh one. */
let generation = 0;
/** The generation whose build has answered (a preview or an error) — for scripts/snap.mjs. */
let settled = 0;
/** The parts the worker built for one case — the state's, or a half of a hinged one (in that half's frame). */
interface BuiltCase {
  half: Half | null;
  body: SurfaceMesh;
  lid: SurfaceMesh;
  screw: SurfaceMesh | null;
  clamps: SurfaceMesh | null;
  lidClamps: SurfaceMesh | null;
  /** a printed hinge's leaf of this half */
  hinge: SurfaceMesh | null;
  /** rails on screws: screwed down on the body's posts and on the lid's, and the same as they print */
  rails: SurfaceMesh | null;
  lidRails: SurfaceMesh | null;
  railsPrint: SurfaceMesh | null;
  lidRailsPrint: SurfaceMesh | null;
}
/** The last preview from the worker, kept so view toggles redraw without a rebuild. */
let lastParts: { state: AppState; cases: BuiltCase[] } | null = null;
/** The labels' rasters for the current state (a single case's are the lower half's) — the worker gets them with every job. */
let currentLabels: Record<Half, (LabelRaster | null)[]> = { a: [], b: [] };
/** Board ghosts and their port captions per case — drawn at once, the case follows from the worker. */
let ghostGroups: GhostGroup[] = [];
const notice = (message: Message): Notice => ({
  text: tm(message),
  info: message.code.startsWith('info.'),
  code: message.code,
  ...(message.spot ? { spot: message.spot } : {}),
});
const said = (key: Key, params?: Readonly<Record<string, string | number>>): Notice => ({
  text: t(key, params),
  info: key.startsWith('info.'),
  code: key,
});
const blocker = (message: Message): Blocker => ({ text: tm(message), code: message.code });
/** Warnings the panel computes itself, before the worker answers. */
let baseWarnings: Notice[] = [];

/** A line of one half of a hinged case: it says which, and its spot is posed with that half. */
function inHalf(line: Notice, half: Half): Notice {
  return { ...line, text: t('half.line', { half: t(`half.${half}`), text: line.text }), half };
}

/** A half's hinge and where its knuckles hold on, for its notes. */
function hingeOf(half: Half): { hinge: HalfHinge; strip: [number, number] | null } | null {
  const hinge = halfHinge(state, half);
  return hinge ? { hinge, strip: halfStrip(state, half) } : null;
}

/** What the panel says about one case (the state's, or a half of a hinged one) before the worker answers. */
function caseNotices(one: AppState, labels: readonly (LabelRaster | null)[], hinged: ReturnType<typeof hingeOf> = null): Notice[] {
  const out: Notice[] = [];
  const layout = caseLayout(one);
  const { dims } = layout;
  const depthMax = lidDepthMax(one.shape, one.lid, dims);
  if (one.lid.depth > depthMax) out.push(said('warn.depthClamped', { max: depthMax.toFixed(1) }));
  out.push(...collisions(layout).map(notice));
  out.push(...restWarnings(layout, one.shape.floor).map(notice));
  const shapeBuilt = { ...one.shape, console: layout.console };
  const top = outerTopAt(shapeBuilt, dims, layout.console.frontH, layout.console.backH);
  const cutters = [...portCutters(layout, shapeBuilt), ...extraCutters(one.extraCuts, shapeBuilt, dims, top)];
  const lidBuilt = effectiveLid(shapeBuilt, one.lid, dims);
  if (lidBuilt.depth > one.lid.depth + 0.01) out.push(said('info.depthRaised', { d: lidBuilt.depth.toFixed(1) }));
  if (one.lid.face !== one.lid.chosen && !lidFaces(one.shape.kind).includes(one.lid.chosen)) {
    out.push(said('info.lidFaceMoved', { chosen: t(`face.${one.lid.chosen}`), face: t(`face.${one.lid.face}`) }));
  }
  if (one.lid.fastening === 'through' && lidBuilt.fastening !== 'through') out.push(said('info.throughAsScrews'));
  out.push(...cutWarnings(layout, shapeBuilt, lidBuilt, cutters, one.extraCuts).map(notice));
  if (hinged && hinged.hinge.runs.length > 0) {
    // what stands behind the hinge wall: the knuckles' webs, or a printed hinge's leaf
    const { leaf } = hinged.hinge;
    const from = hinged.hinge.kind === 'leaves' ? leaf?.z0 : hinged.strip?.[0];
    if (from === undefined) out.push(notice({ code: hinged.hinge.kind === 'leaves' ? 'warn.leafNoWall' : 'warn.knuckleNoWall' }));
    else out.push(...knuckleCutWarnings(layout, hinged.hinge, from, cutters).map(notice));
    out.push(...leafPadWarnings(layout, hinged.hinge, one.shape.wall).map(notice));
  }
  if (hinged && hinged.hinge.place === 'sides' && !hinged.hinge.pivot) {
    out.push(notice({ code: hinged.hinge.kind === 'leaves' ? 'warn.leafNoWall' : 'warn.knuckleNoWall' }));
  }
  if (hinged) out.push(...magnetWarnings(layout, hinged.hinge).map(notice));
  if (lidBuilt.fastening !== 'snaps') {
    const { frame, plate, zp, spots } = lidPosts(one);
    const limits = headLimitsOf(one);
    if (hasHead(lidBuilt) && lidBuilt.screw.head !== 'none' && headSeat(lidBuilt).d > limits.d + 1e-6) {
      out.push(said('warn.headDClamped', { max: limits.d.toFixed(1) }));
    }
    // the table's depth was always capped quietly; a depth the user set is worth a word
    if (
      hasHead(lidBuilt) &&
      lidBuilt.screw.head === 'counterbore' &&
      lidBuilt.head.depth !== null &&
      lidBuilt.head.depth > limits.depth + 1e-6
    ) {
      out.push(said('warn.headDepthClamped', { max: limits.depth.toFixed(1) }));
    }
    out.push(...postCollisions(spots, frame, zp, plate, lidBuilt, layout.boards).map(notice));
    // a through bolt's column runs the walls' whole height: the extras' openings may cut it too
    const extras = lidBuilt.fastening === 'through' ? extrasCutters(one, shapeBuilt, layout, lidBuilt, top, cutters) : [];
    out.push(...postsInOpenings(spots, frame, zp, plate, lidBuilt, [...cutters, ...extras]).map(notice));
  }
  out.push(...throughNotes(one).map(notice));
  out.push(...screwNotes(one).map(notice));
  out.push(...printedScrewWarnings(lidBuilt).map(notice));
  out.push(...extrasWarnings(one, shapeBuilt, layout, lidBuilt).map(notice));
  // a screw head on the lid: a label there keeps clear of it
  const head = hasHead(lidBuilt)
    ? (lidBuilt.screw.head === 'none' ? SCREWS[lidBuilt.screw.size].headD : headSeat(lidBuilt).d) / 2 + 0.5
    : lidBuilt.fastening === 'printed'
      ? screwShape(lidBuilt.thread.size, 0, 0).headD / 2 + 0.5
      : 0;
  const heads = [
    ...(head > 0 ? lidPosts(one).spots.map((spot) => ({ u: spot.centre[0], v: spot.centre[1], r: head })) : []),
    ...nutHeads(one),
  ];
  const openings = [...cutters, ...extrasCutters(one, shapeBuilt, layout, lidBuilt, top, cutters)];
  out.push(...labelWarnings(one.labels, labels, shapeBuilt, dims, lidBuilt, openings, heads).map(notice));
  return out;
}

/** The board ghosts of one case and their port captions, in its own frame. */
interface GhostGroup {
  half: Half | null;
  parts: ScenePart[];
  /** which parts and captions the lid holds (a board hung under a top lid): exploded, they go with it */
  partsOnLid: boolean[];
  captions: SceneCaption[];
  captionsOnLid: boolean[];
}

function caseGhosts(one: AppState, half: Half | null): GhostGroup {
  const layout = caseLayout(one);
  const numbered = layout.boards.length > 1;
  const captions = layout.boards.flatMap((board) =>
    board.def.ports.map((port): SceneCaption => ({
      // a board on a display's back: its own toggles, under the display's number; the upper half's start with 'u'
      key: `${half === 'b' ? 'u' : ''}${board.index}${board.carried ? 't' : board.attached !== undefined ? 'b' : ''}:${port.id}`,
      text: `${numbered ? `${board.index + 1}: ` : ''}${tDynamic(`port.${port.type}`)} · ${port.id}`,
      at: portCaptionAnchor(board, port),
      dim: !portCut(board.placement, port.id, port.cut),
    })),
  );
  const captionsOnLid = layout.boards.flatMap((board) => board.def.ports.map(() => heldByLid(board, one.lid.face)));
  const groups = layout.boards.map((board) => {
    const ghost = boardGhost(board);
    const standoffs = standoffGhost(board);
    const parts: ScenePart[] = [
      { role: 'board', mesh: ghost.pcb },
      ...(ghost.glass ? [{ role: 'glass' as const, mesh: ghost.glass }] : []),
      ...(standoffs ? [{ role: 'glass' as const, mesh: standoffs }] : []),
      ...(ghost.ports ? [{ role: 'port' as const, mesh: ghost.ports }] : []),
    ];
    return { parts, onLid: heldByLid(board, one.lid.face) };
  });
  return {
    half,
    parts: groups.flatMap((group) => group.parts),
    partsOnLid: groups.flatMap((group) => group.parts.map(() => group.onLid)),
    captions,
    captionsOnLid,
  };
}

function refresh(): void {
  generation++;
  const stamp = generation;
  const cases = casesOf(state);
  const dims = cases.map((one) => caseLayout(one.state).dims);
  statusEl.textContent = isHinged(state)
    ? t('status.sizeHinged', { w: Math.round(dims[0].w), d: Math.round(dims[0].d), ha: Math.round(dims[0].h), hb: Math.round(dims[1].h) })
    : t('status.size', { w: Math.round(dims[0].w), d: Math.round(dims[0].d), h: Math.round(dims[0].h) });

  baseWarnings = [];
  currentLabels = { a: [], b: [] };
  baseWarnings.push(...hingeNotes(state).map(notice));
  for (const { half, state: one } of cases) {
    const labels = labelRasters(one.labels, () => refresh());
    currentLabels[half ?? 'a'] = labels;
    const notices = caseNotices(one, labels, half ? hingeOf(half) : null);
    baseWarnings.push(...(half ? notices.map((line) => inHalf(line, half)) : notices));
  }
  showWarnings([]);
  ghostGroups = cases.map(({ half, state: one }) => caseGhosts(one, half));
  drawParts();
  renderPartList();

  auditEl.textContent = t('audit.building');
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => void showPreview(stamp), PREVIEW_DELAY_MS);
}

/** The lines shown now, numbered; the one hovered and the one picked (a tap on its badge or line). */
let shownNotices: Notice[] = [];
let hoveredWarning: number | null = null;
let pickedWarning: number | null = null;
const activeWarning = (): number | null => hoveredWarning ?? pickedWarning;

/** What stops the export now: the last build's or export's, or a refused file's. */
let blockers: Blocker[] = [];

function showWarnings(extra: Notice[]): void {
  shownNotices = numberNotices([...baseWarnings, ...extra]);
  const count = shownNotices.filter((line) => line.n !== undefined).length;
  if (pickedWarning !== null && pickedWarning > count) pickedWarning = null;
  showMessages();
  drawWarnings();
}

function setBlockers(next: Blocker[]): void {
  blockers = next;
  showMessages();
}

/** The list: the blockers first, then the notices; a line with a badge carries its number (`data-warn`). */
function showMessages(): void {
  renderMessages(messageList, messageLines(blockers, shownNotices));
  const counts = messageCounts(shownNotices);
  messageCount.textContent = counts;
  messageCount.hidden = counts === '';
  // the kit keeps the same lines: the numbers go on again either way
  const rows = messageList.children;
  shownNotices.forEach((line, i) => {
    const row = rows[blockers.length + i];
    if (row instanceof HTMLElement && line.n !== undefined) row.dataset.warn = String(line.n);
  });
}

/** The line under the pointer or the finger: its badge's number, if it has one. */
function lineNumber(event: Event): number | null {
  const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-warn]') : null;
  return row ? Number(row.dataset.warn) : null;
}

// a hover on a line opens its badge; a tap picks it (a touch has no hover)
messageList.addEventListener('mousemove', (event) => {
  const n = lineNumber(event);
  if (n !== hoveredWarning) hoverWarning(n);
});
messageList.addEventListener('mouseleave', () => hoverWarning(null));
messageList.addEventListener('click', (event) => {
  const n = lineNumber(event);
  if (n !== null) pickWarning(n);
});

function hoverWarning(n: number | null): void {
  hoveredWarning = n;
  drawWarnings();
}

/** A tap on a badge or a line opens its message; again, closes it. */
function pickWarning(n: number): void {
  pickedWarning = pickedWarning === n ? null : n;
  drawWarnings();
}

/** Where the last drawParts put things: a holder's frame in the view, in its half (null in the print layout). */
let placeInView: ((holder: MessageSpot['holder'], half: Half | undefined) => Affine) | null = null;
/** The port captions the last drawParts showed: the badges join them. */
let shownPortCaptions: SceneCaption[] = [];

/** The warnings' red boxes and badges over the model, the active one bright and open. */
function drawWarnings(): void {
  const place = viewWarnings.checked ? placeInView : null;
  const active = activeWarning();
  for (const row of messageList.querySelectorAll<HTMLElement>('[data-warn]'))
    row.classList.toggle('hot', Number(row.dataset.warn) === active);
  const spotted = place
    ? shownNotices.flatMap((line) => (line.spot && line.n !== undefined ? [{ ...line, spot: line.spot, n: line.n }] : []))
    : [];
  // a note's place shows only when it is picked: the red is for what needs a look
  scene.setSpots(
    place
      ? spotted.flatMap((line): SceneSpot[] =>
          line.info && line.n !== active
            ? []
            : [
                {
                  mesh: transformMesh(spotMesh(line.spot), place(line.spot.holder, line.half)),
                  offset: [0, 0, 0],
                  hot: line.n === active,
                },
              ],
        )
      : [],
  );
  scene.setCaptions([
    ...shownPortCaptions,
    ...(place
      ? spotted.map((line): SceneCaption => {
          const badge = `${line.info ? 'ℹ' : '⚠'} ${line.n}`;
          return {
            key: `warn:${line.n}`,
            text: line.n === active ? `${badge} ${line.text}` : badge,
            at: applyAffine(place(line.spot.holder, line.half), line.spot.at),
            dim: false,
            warn: { open: line.n === active, info: line.info },
          };
        })
      : []),
  ]);
}

async function showPreview(stamp: number): Promise<void> {
  const requested = state;
  try {
    const result = await progress.track(
      (onProgress) =>
        csg.run(
          {
            kind: 'preview',
            state: requested,
            segments: PREVIEW_SEGMENTS,
            labels: currentLabels.a,
            labelsB: currentLabels.b,
          },
          (p) => onProgress(stage(p)),
        ),
      { label: 'progress.preview' },
    );
    if (!result || stamp !== generation) return;
    settled = stamp;
    const cases = builtCases(result.result);
    lastParts = { state: requested, cases };
    drawParts();
    audit(cases.flatMap(caseMeshes), result.ms);
  } catch (error) {
    if (stamp !== generation) return;
    settled = stamp;
    auditEl.textContent = '';
    setBlockers([{ text: t('error.build', { error: message(error) }), code: 'error.build' }]);
    exportBtn.disabled = true;
  }
}

/** The worker's parts sorted into cases: one, or a hinged case's two halves. */
function builtCases(parts: JobPart[]): BuiltCase[] {
  const halves: (Half | null)[] = parts.some((part) => part.half) ? ['a', 'b'] : [null];
  return halves.map((half): BuiltCase => {
    const own = parts.filter((part) => (part.half ?? null) === half);
    return {
      half,
      body: toMesh(partById(own, 'body')),
      lid: toMesh(partById(own, 'lid')),
      screw: optionalPart(own, 'screw'),
      clamps: optionalPart(own, 'clamp'),
      lidClamps: optionalPart(own, 'lidClamp'),
      hinge: optionalPart(own, 'hinge'),
      rails: optionalPart(own, 'rail'),
      lidRails: optionalPart(own, 'lidRail'),
      railsPrint: optionalPart(own, 'railPrint'),
      lidRailsPrint: optionalPart(own, 'lidRailPrint'),
    };
  });
}

function caseMeshes(one: BuiltCase): SurfaceMesh[] {
  return [
    one.body,
    one.lid,
    ...[one.screw, one.clamps, one.lidClamps, one.hinge, one.railsPrint, one.lidRailsPrint].flatMap((mesh) => (mesh ? [mesh] : [])),
  ];
}

/** Where the last print layout of Both put the lid: the caption names it (auto decides by the meshes). */
let lidPlaced: 'right' | 'behind' = 'right';

/**
 * The parts on the bed as the parts tab picks them — the print layout of the
 * view and of the STL: Both is body, lid, printed screws and every clamp bar;
 * Body is the body and the bars that go into it (batteries', a panel's the
 * body holds); Lid is the lid, its screws and the bars of a panel it holds.
 */
function printParts(built: AppState, one: BuiltCase, arrange: PrintArrange = built.print): ScenePart[] {
  const { body, lid, screw, clamps, lidClamps, railsPrint, lidRailsPrint } = one;
  const layout = caseLayout(built);
  const { dims } = layout;
  const shape = { kind: built.shape.kind, console: layout.console };
  const face = built.lid.face;
  const count = screw ? lidPosts(built).spots.length : 0;
  const roles = (meshes: SurfaceMesh[], names: ScenePart['role'][]): ScenePart[] =>
    meshes.map((mesh, i): ScenePart => ({ role: names[i] ?? 'screw', mesh }));
  // printed caps print with the part that has the top (the lid, when it is the top), after everything else on its bed
  const withLid = capsWithLid(face);
  const caps =
    built.exportMode === 'both' || (built.exportMode === 'lid') === withLid
      ? keyCaps(layout, { ...built.shape, console: layout.console })
      : [];
  const capped = (parts: ScenePart[]): ScenePart[] => {
    const placed = withCaps(
      parts.map((part) => part.mesh),
      caps,
      arrange.gap,
    );
    return placed.length > parts.length ? [...parts, { role: 'cap', mesh: placed[placed.length - 1] }] : parts;
  };
  // rails on screws, top down, right of the rest (the lid's go with the lid)
  const railed = (parts: ScenePart[], rails: SurfaceMesh | null): ScenePart[] => {
    const placed = withRails(
      parts.map((part) => part.mesh),
      rails,
      arrange.gap,
    );
    return placed.length > parts.length ? [...parts, { role: 'clamp', mesh: placed[placed.length - 1] }] : parts;
  };
  if (built.exportMode === 'lid') {
    const lidParts = lidWithScrews(lid, screw, count, face, dims);
    return capped(
      railed(roles(withClamps(lidParts, lidClamps), [...(['lid', 'screw'] as const).slice(0, lidParts.length), 'clamp']), lidRailsPrint),
    );
  }
  const both = built.exportMode === 'both' ? bothForPrint(body, lid, screw, count, face, dims, shape, arrange) : null;
  if (both) lidPlaced = both.place;
  const placed = both ? both.parts : [bodyForPrint(body, face, dims, shape)];
  const names: ScenePart['role'][] = built.exportMode === 'both' ? ['body', 'lid', 'screw'] : ['body'];
  const bars = built.exportMode === 'both' && lidClamps ? (clamps ? mergeMeshes([clamps, lidClamps]) : lidClamps) : clamps;
  const withClampBars = withClamps(placed, bars);
  const rails =
    built.exportMode === 'both' && lidRailsPrint ? (railsPrint ? stackBehind(railsPrint, lidRailsPrint) : lidRailsPrint) : railsPrint;
  return capped(railed(roles(withClampBars, [...names.slice(0, placed.length), 'clamp']), rails));
}

/**
 * Every case's parts on one bed: a hinged case's upper half behind the lower
 * one, and a printed hinge — both leaves, in the closed pose — behind them
 * (with the bodies: not on the Lid tab).
 */
function printAll(built: AppState, cases: BuiltCase[], arrange: PrintArrange = built.print): ScenePart[] {
  const out: ScenePart[] = [];
  const behind = (): number => Math.max(...out.map((part) => meshBounds(part.mesh).max[1])) + arrange.gap;
  let place = lidPlaced;
  for (const one of cases) {
    const parts = printParts(one.half ? halfState(built, one.half) : built, one, arrange);
    // the caption names where the first case's lid went
    if (out.length === 0) place = lidPlaced;
    const y0 = out.length > 0 ? behind() : 0;
    out.push(...(y0 > 0 ? parts.map((part): ScenePart => ({ ...part, mesh: transformMesh(part.mesh, translation(0, y0, 0)) })) : parts));
  }
  lidPlaced = place;
  if (built.exportMode !== 'lid' && isHinged(built) && built.hinge.place === 'sides') {
    // side cheeks print one by one, each on a flat face
    const hinge = (half: Half): SurfaceMesh | null => cases.find((one) => one.half === half)?.hinge ?? null;
    const w = caseLayout(halfState(built, 'a')).dims.w;
    const y0 = behind();
    out.push(...sideCheeksForPrint(hinge('a'), hinge('b'), w, 0, y0, arrange.gap).map((mesh): ScenePart => ({ role: 'hinge', mesh })));
    return out;
  }
  const leaves = cases.flatMap((one) =>
    one.hinge ? [one.half === 'b' ? transformMesh(one.hinge, upperPose(foldOfState(built), 0)) : one.hinge] : [],
  );
  if (leaves.length > 0 && built.exportMode !== 'lid') out.push({ role: 'hinge', mesh: hingeForPrint(mergeMeshes(leaves), 0, behind()) });
  return out;
}

/** A part the worker sends only sometimes (printed screws, battery clamps), as a mesh. */
function optionalPart(parts: JobPart[], id: JobPart['id']): SurfaceMesh | null {
  const found = parts.find((part) => part.id === id);
  return found ? toMesh(found) : null;
}

function partById(parts: JobPart[], id: JobPart['id']): JobPart {
  const found = parts.find((part) => part.id === id);
  if (!found) throw new Error(`the worker sent no ${id}`);
  return found;
}

/**
 * How far the upper half is open in the view: the slider's angle when
 * assembled; open flat when exploded, so each lid lifts off its own half and
 * the two never cross.
 */
function shownAngle(built: AppState): number {
  return effectiveView(built.exportMode) === 'exploded' ? 180 : halfView.angle;
}

/** Where a half lies in the view: the lower half (or a single case) where it is built, the upper one open by `shownAngle`. */
function poseOf(built: AppState, half: Half | null): Affine {
  return half === 'b' ? upperPose(foldOfState(built), shownAngle(built)) : IDENTITY;
}

type Vec = [number, number, number];
const plus = (p: readonly number[], q: readonly number[]): Vec => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];

/**
 * Draws the last preview. The parts tab decides what — both parts, the body
 * with its boards, or the lid alone; the view decides how — exploded,
 * assembled, or laid out as in the STL (as far as it means anything for the
 * parts shown: see `effectiveView`). A hinged case draws both halves, the
 * upper one open by the view's angle.
 */
function drawParts(): void {
  if (!lastParts) return;
  const { state: built, cases } = lastParts;
  const showBody = built.exportMode !== 'lid';
  const showLid = built.exportMode !== 'body';
  const mode = effectiveView(built.exportMode);
  if (mode === 'print') {
    // the lid's place changes no part: the current one, before the worker answers
    show(printAll(built, cases, state.print));
    // the parts are turned on the bed: no place in the case is a place there
    placeInView = null;
    shownPortCaptions = [];
    drawWarnings();
    // auto has just decided where the lid goes
    viewCaption.textContent = describeView(state);
    return;
  }
  const parts: ScenePart[] = [];
  const captions: SceneCaption[] = [];
  const withBoards = showBody && viewBoards.checked;
  // a sunk head's boss hangs under the lid: the lid lifts clear of the body all the same
  const reach = Math.max(0, ...cases.map((one) => bossReach(one.half ? halfState(built, one.half) : built)));
  const lidLift = showLid && mode === 'exploded' ? LIFT_MM + reach : 0;
  /** per case: what a spot's holder is posed by — the case's pose, and the lid's lift when the lid holds it */
  const holders = new Map<Half | null, (holder: MessageSpot['holder']) => Affine>();
  for (const one of cases) {
    const own = one.half ? halfState(built, one.half) : built;
    const layout = caseLayout(own);
    const { dims } = layout;
    const pose = poseOf(built, one.half);
    const posed = (part: ScenePart): ScenePart =>
      pose === IDENTITY ? part : { ...part, mesh: transformMesh(part.mesh, pose), offset: rotateVec(pose, part.offset ?? [0, 0, 0]) };
    // exploded with the lid shown, the boards the lid holds go with it
    const n = faceFrame(own.lid.face, dims).n;
    const lifted = (onLid: boolean | undefined, share = 1): Vec =>
      onLid ? [n[0] * lidLift * share, n[1] * lidLift * share, n[2] * lidLift * share] : [0, 0, 0];
    const group = ghostGroups.find((candidate) => candidate.half === one.half);
    const local: ScenePart[] = [];
    if (showBody) {
      local.push({ role: 'body', mesh: one.body });
      if (withBoards && group) {
        local.push(
          ...group.parts.map((ghost, i): ScenePart => ({ ...ghost, offset: plus(ghost.offset ?? [0, 0, 0], lifted(group.partsOnLid[i])) })),
        );
      }
      // battery clamps on their posts; exploded, lifted off the battery (a panel's bars under a slope stay put)
      const liftedBars = mode === 'exploded' && own.boards.some((board) => board.board === 'battery');
      if (one.clamps) local.push({ role: 'clamp', mesh: one.clamps, offset: [0, 0, liftedBars ? LIFT_MM / 2 : 0] });
      // a printed hinge's leaf stays on its wall
      if (one.hinge) local.push({ role: 'hinge', mesh: one.hinge });
      // rails on screws, on the body's posts, round the board they hold
      if (one.rails) local.push({ role: 'clamp', mesh: one.rails });
      // printed caps in the body's top (the lid is not the top)
      if (!capsWithLid(own.lid.face)) {
        const caps = capsInCase(keyCaps(layout, { ...own.shape, console: layout.console }));
        if (caps) local.push({ role: 'cap', mesh: caps });
      }
    }
    if (showLid && showBody) {
      local.push({ role: 'lid', mesh: one.lid, offset: lifted(true) });
      // a panel's clamp bars belong to the lid that holds it; exploded, halfway out, under the panel
      if (one.lidClamps) local.push({ role: 'clamp', mesh: one.lidClamps, offset: lifted(true, 0.5) });
      // rails on the lid's posts go with the lid and the board they hold
      if (one.lidRails) local.push({ role: 'clamp', mesh: one.lidRails, offset: lifted(true) });
      // printed screws in their holes; exploded, they hover over the lifted lid
      const posts = one.screw ? lidPosts(own).spots.map((spot) => spot.centre) : [];
      const screws = one.screw ? screwsInCase(one.screw, posts, own.lid.face, dims, 2 * lidLift) : null;
      if (screws) local.push({ role: 'screw', mesh: screws });
      // through bolts in their columns, nuts on the far face, with the boards; exploded, the bolts over the lifted lid
      const hardware = withBoards ? throughHardware(own) : null;
      if (hardware) {
        local.push({ role: 'hardware', mesh: hardware.bolts, offset: lifted(true, 2) });
        local.push({ role: 'hardware', mesh: hardware.nuts });
      }
      // printed caps in the lid's holes; exploded, over the lifted lid
      const caps = capsWithLid(own.lid.face)
        ? capsInCase(keyCaps(layout, { ...own.shape, console: layout.console }), n, 2 * lidLift)
        : null;
      if (caps) local.push({ role: 'cap', mesh: caps });
    }
    parts.push(...local.map(posed));
    if (withBoards && viewPortNames.checked && group) {
      captions.push(
        ...group.captions.map((caption, i): SceneCaption => ({
          ...caption,
          at: applyAffine(pose, plus(caption.at, lifted(group.captionsOnLid[i]))),
        })),
      );
    }
    // a spot moves with what holds it: the lid, a board the lid holds, or the body
    holders.set(one.half, (holder) => {
      const board = typeof holder === 'object' ? layout.boards.find((placed) => placed.index === holder.board) : undefined;
      const onLid = holder === 'lid' || (board !== undefined && heldByLid(board, own.lid.face));
      return composeAffine(pose, translation(...lifted(onLid)));
    });
  }
  const lift = gridLift(parts);
  show(lift > 0 ? parts.map((part): ScenePart => ({ ...part, offset: plus(part.offset ?? [0, 0, 0], [0, 0, lift]) })) : parts);
  shownPortCaptions = captions.map((caption): SceneCaption => ({ ...caption, at: plus(caption.at, [0, 0, lift]) }));
  placeInView = (holder, half) => composeAffine(translation(0, 0, lift), (holders.get(half ?? null) ?? (() => IDENTITY))(holder));
  drawWarnings();
}

/**
 * How far the parts go up together so that nothing is under the grid: a
 * bottom lid, exploded, floats below the body — both above the grid.
 */
function gridLift(parts: ScenePart[]): number {
  let low = 0;
  for (const part of parts) {
    const dz = part.offset?.[2] ?? 0;
    const positions = part.mesh.positions;
    for (let i = 2; i < positions.length; i += 3) low = Math.min(low, positions[i] + dz);
  }
  return -low;
}

/** Roles of what was drawn last — for the smoke (window.__case.drawn()). */
let drawnRoles: string[] = [];
/** What was drawn last, meshes and offsets — for the smoke (window.__case.drawnParts()). */
let drawnParts: ScenePart[] = [];

function show(parts: ScenePart[]): void {
  drawnRoles = parts.map((part) => part.role);
  drawnParts = parts;
  scene.setParts(parts);
}

/**
 * The view as it applies to the parts shown. Both parts: any of the three.
 * The body alone: exploded is the same as assembled. The lid alone: no
 * choice at all — it is shown as it prints and as its STL is: outer face
 * down, the skirt up.
 * The chosen mode is kept, so going back to Both brings exploded back.
 */
function effectiveView(parts: ExportMode): ViewMode {
  if (parts === 'lid') return 'print';
  if (parts === 'body' && viewMode === 'exploded') return 'assembled';
  return viewMode;
}

/** The caption over the view: which parts, how, and whether boards are in. */
function describeView(state: AppState): string {
  const parts = state.exportMode;
  const hinged = isHinged(state);
  const what = t(hinged ? `caption.hinged.${parts}` : `caption.${parts}`);
  const view = effectiveView(parts);
  if (view === 'print') {
    const lid = parts === 'both' ? ` · ${t(lidPlaced === 'behind' ? 'caption.lidBehind' : 'caption.lidRight')}` : '';
    return `${what} · ${t('caption.print')}${lid}${hinged ? ` · ${t('caption.upperBehind')}` : ''}`;
  }
  const boards = viewBoards.checked && casesOf(state).some((one) => one.state.boards.length > 0) ? ` · ${t('caption.withBoards')}` : '';
  const open = hinged ? ` · ${view === 'exploded' ? t('caption.openFlat') : t('caption.openBy', { angle: halfView.angle })}` : '';
  // the body alone has nothing to explode
  if (parts === 'body') return `${what}${open}${boards}`;
  return `${what} · ${t(view === 'exploded' ? 'view.exploded' : 'view.assembled')}${open}${boards}`;
}

function syncView(): void {
  const parts = state.exportMode;
  const view = effectiveView(parts);
  for (const [mode, button] of Object.entries(viewButtons)) button.setAttribute('aria-checked', String(mode === view));
  // only the choices that change something for the parts shown
  viewRow.hidden = parts === 'lid';
  viewButtons.exploded.hidden = parts !== 'both';
  viewBoardsLabel.hidden = parts === 'lid';
  // boards are not printed: the toggle means nothing in the print layout
  viewBoards.disabled = view === 'print';
  // the names hang over the board ghosts: nothing to name without them
  viewPortNamesLabel.hidden = parts === 'lid';
  viewPortNames.disabled = view === 'print' || !viewBoards.checked;
  // the parts are turned in the print layout: a place in the case is not a place there
  viewWarningsLabel.hidden = parts === 'lid';
  viewWarnings.disabled = view === 'print';
  // a hinged case's angle: the bed has none, the lids alone are drawn as they print
  // the angle is the assembled view's: exploded lies open flat, the bed has none
  angleParams.hidden = !isHinged(state) || view !== 'assembled';
  angleRows.sync(halfView);
  // the lid's place on the bed is seen only there
  printRows.sync(state);
  viewCaption.textContent = describeView(state);
}

/** Verdict over both parts: closed, and nothing that would block the export. */
function audit(meshes: SurfaceMesh[], ms: number): void {
  const reports = meshes.map((mesh) => validateMesh(mesh));
  const assessments = reports.map((report) => assessPart(report));
  const triangles = reports.reduce((sum, report) => sum + report.triangleCount, 0);
  const blockers = assessments.flatMap((assessment) => assessment.blockers);
  auditEl.textContent = reports.every((report) => report.watertight)
    ? t('audit.watertight', { k: (triangles / 1000).toFixed(1), ms: Math.round(ms) })
    : t('audit.open');
  showWarnings(assessments.flatMap((assessment) => assessment.warnings).map(notice));
  setBlockers(blockers.map(blocker));
  exportBtn.disabled = blockers.length > 0;
}

function renderPartList(): void {
  const rows: [Key, string][] = isHinged(state)
    ? [[`part.hinged.${state.exportMode}`, '']]
    : state.exportMode === 'both'
      ? [['part.both', '']]
      : [[state.exportMode === 'body' ? 'part.body' : 'part.lid', '']];
  partList.replaceChildren(
    ...rows.map(([key, note]) => {
      const item = make('li');
      item.append(make('span', 'part-name', t(key)));
      if (note) item.append(make('span', 'part-note', note));
      return item;
    }),
  );
}

function toMesh(part: JobPart): SurfaceMesh {
  return { positions: part.positions, indices: part.indices, normals: part.normals };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

for (const [mode, button] of Object.entries(viewButtons)) {
  button.addEventListener('click', () => {
    viewMode = mode === 'assembled' || mode === 'print' ? mode : 'exploded';
    syncView();
    drawParts();
  });
}
viewCaption.addEventListener('click', () => {
  sheet.open();
  exportCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
viewBoards.addEventListener('change', () => {
  syncView();
  drawParts();
});

// --- board picker ---

function openPicker(): void {
  boardSearch.value = '';
  renderBoardList(boardList, '', addBoard);
  // the search has the focus (autofocus), the add button gets it back
  pickerDialog.open(boardAdd);
}

/** A new board goes to the right of the ones already placed. */
function addBoard(def: BoardDef): void {
  pickerDialog.close();
  const one = edited();
  const placed = placeBoards(one);
  const x = placed.length > 0 ? Math.max(...placed.map((board) => board.footprint.x1)) + NEW_BOARD_GAP + 3 : 0;
  applyEdit({ ...one, boards: [...one.boards, defaultPlacement(def, Math.round(x), 0)] });
}

boardAdd.addEventListener('click', openPicker);
boardCustom.addEventListener('click', () => {
  const one = edited();
  const placed = placeBoards(one);
  const x = placed.length > 0 ? Math.max(...placed.map((board) => board.footprint.x1)) + NEW_BOARD_GAP + 3 : 0;
  const custom = defaultCustomBoard();
  applyEdit({ ...one, boards: [...one.boards, { ...defaultPlacement(custom, Math.round(x), 0), board: 'custom', custom }] });
});
cutAdd.addEventListener('click', () => applyEdit(addCut(edited())));
labelAdd.addEventListener('click', () => applyEdit(addLabel(edited())));
cableAdd.addEventListener('click', () => applyState(addCable(state, caseLayout(halfState(state, 'a')).dims.w)));
boardSearch.addEventListener('input', () => renderBoardList(boardList, boardSearch.value, addBoard));
viewXray.addEventListener('change', () => scene.setXray(viewXray.checked));
viewPortNames.addEventListener('change', drawParts);
viewWarnings.addEventListener('change', drawWarnings);

// --- export ---

for (const [mode, tab] of Object.entries(tabs)) {
  tab.addEventListener('click', () => {
    const exportMode = mode === 'body' || mode === 'lid' ? mode : 'both';
    applyState({ ...state, exportMode });
  });
}

for (const value of RESOLUTIONS) {
  const option = document.createElement('option');
  option.value = String(value);
  option.textContent = String(value);
  resolutionSel.append(option);
}
resolutionSel.addEventListener('change', () => {
  applyState({ ...state, resolution: Number(resolutionSel.value) });
});

exportBtn.addEventListener('click', () => {
  void runExport();
});

async function runExport(): Promise<void> {
  const requested = state;
  exportBtn.disabled = true;
  exportBtn.textContent = t('export.busy');
  try {
    const result = await progress.track(
      (onProgress) =>
        csg.run({ kind: 'export', state: requested, labels: currentLabels.a, labelsB: currentLabels.b }, (p) => onProgress(stage(p))),
      { label: 'progress.export', delayMs: 0 },
    );
    if (!result) return;
    const blockers = result.result.flatMap((part) => part.blockers);
    setBlockers(blockers.map(blocker));
    if (blockers.length > 0) return;
    // printed screws travel with the lid, battery clamps with the body: same print job, same material
    const placed = printAll(requested, builtCases(result.result));
    const mesh = mergeMeshes(placed.map((part) => part.mesh));
    download(
      stlFileName(`case-constructor-${requested.exportMode}`),
      encodeSTL(mesh, { brand: STL_BRAND, name: requested.exportMode }),
      'model/stl',
    );
  } catch (error) {
    setBlockers([{ text: t('error.export', { error: message(error) }), code: 'error.export' }]);
  } finally {
    exportBtn.textContent = t('export.button');
    exportBtn.disabled = false;
  }
}

// --- presets ---

/** Name of the last opened preset — the suggestion when saving to a file. */
let presetName = '';
/** Which preset the project came from: 'b:<id>', 'u:<id>' or empty. */
let presetRef: PresetRef = '';

function builtinName(id: string): string {
  return tDynamic(`preset.${id}.name`);
}

function setPresetRef(ref: PresetRef, name: string): void {
  presetRef = ref;
  presetName = name;
  keepProject();
  showPreset();
}

/** The state a preset opens with: a built-in one's built, a user one's kept. */
function presetState(ref: PresetRef): AppState | undefined {
  const id = ref.slice(2);
  return ref.startsWith('b:') ? presetById(id)?.build() : userPresets.find((item) => item.id === id)?.state;
}

/**
 * The preset on the button only while the project still is it: changed, it
 * is no longer that preset (undo back to it, and it is again); the dialog
 * marks it "changed". A project file's name has nothing to compare with and
 * stays.
 */
function showPreset(): void {
  const status = presetStatus(presetRef, state, presetState, presetSignature);
  presetBtn.textContent = (presetRef === '' || status === 'same' ? presetName : '') || t('kit.topbar.presets');
  if (!presetsDialog.isOpen()) return;
  renderPresetList(presetList, {
    builtIn: PRESETS.map((preset) => ({ id: preset.id, label: builtinName(preset.id), note: tDynamic(`preset.${preset.id}.note`) })),
    user: userPresets.map(({ id, name }) => ({ id, name })),
    current: presetRef,
    status,
    t,
    open: openPreset,
    rename: renamePreset,
    remove: (id) => deletePreset(refOf('u', id)),
  });
}

function firstPreset(): CurrentProject {
  const first = PRESETS[0];
  return { name: builtinName(first.id), ref: `b:${first.id}`, state: first.build() };
}

/** The current project into localStorage: on every change, and once more when the page goes. */
function keepProject(): void {
  const project = saveRecord(storage, projectRecord, { name: presetName, ref: presetRef, state });
  if (project !== storageStatus.project) setStorageStatus({ ...storageStatus, project });
}

function setStorageStatus(next: StorageStatus): void {
  storageStatus = next;
  renderBanner(storageNote, storageStatus, {
    t,
    advice: { blocked: 'kit.storage.advice.file', full: 'kit.storage.advice.fileFull' },
    onDismiss: () => setStorageStatus({ ...storageStatus, preset: null }),
  });
}

/** A preset written or deleted: its note goes on success, and the project gets another try (deleting frees space). */
function presetWritten(action: 'save' | 'delete', result: StorageWrite): boolean {
  setStorageStatus({ ...storageStatus, preset: result === 'ok' ? null : { action, result } });
  if (result === 'ok') keepProject();
  return result === 'ok';
}

// every change is already kept; a closing tab (pagehide) or one sent to the
// background on a phone, where pagehide may never come, gets the last word anyway
window.addEventListener('pagehide', keepProject);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') keepProject();
});

function autoPresetName(): string {
  return nextPresetName(userPresets, autoPresetPrefixes(), t('presets.auto', { n: '' }).trim());
}

function openPresets(): void {
  presetsDialog.open(presetBtn);
  showPreset();
}

function openPreset(ref: PresetRef): void {
  presetsDialog.close();
  const id = ref.slice(2);
  if (ref.startsWith('b:')) {
    const preset = presetById(id);
    if (!preset) return;
    applyState(preset.build());
    setPresetRef(ref, builtinName(id));
  } else {
    const preset = userPresets.find((item) => item.id === id);
    if (!preset) return;
    applyState(preset.state);
    setPresetRef(ref, preset.name);
  }
}

/** Renamed in the dialog: the button follows when it is the open one. */
function renamePreset(id: string, name: string): void {
  const next = renameUserPreset(userPresets, id, name);
  if (!presetWritten('save', saveRecord(storage, userPresetsRecord, next))) return;
  userPresets = next;
  const ref = refOf('u', id);
  const renamed = next.find((preset) => preset.id === id);
  if (presetRef === ref && renamed) setPresetRef(ref, renamed.name);
  else showPreset();
}

function deletePreset(ref: PresetRef): void {
  const next = removeUserPreset(userPresets, ref.slice(2));
  if (!presetWritten('delete', saveRecord(storage, userPresetsRecord, next))) return;
  userPresets = next;
  if (presetRef === ref) setPresetRef('', '');
  showPreset();
}

presetBtn.addEventListener('click', openPresets);
// 📄 New: the blank preset (plain-box's state, "New case"), one undo step
newBtn.addEventListener('click', () => openPreset(`b:${BLANK_PRESET.id}`));

saveBtn.addEventListener('click', () => {
  const name = prompt(t('presets.prompt'), autoPresetName())?.trim();
  if (!name) return;
  const { list: next, id } = storePreset(userPresets, name, state);
  // the list changes only when it is stored: a preset that is not there must not show in "Mine"
  if (!presetWritten('save', saveRecord(storage, userPresetsRecord, next))) return;
  userPresets = next;
  setPresetRef(`u:${id}`, name);
  flash(saveBtn, '✓');
});

// --- project file ---

fileSaveBtn.addEventListener('click', () => {
  const name = prompt(t('presets.prompt'), presetName || autoPresetName())?.trim();
  if (!name) return;
  download(presetFileName(name), encodePresetFile(name, state), 'application/json');
  setPresetRef(presetRef, name);
  flash(fileSaveBtn, '✓');
});

fileOpenBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (file) void openPresetFile(file);
});

document.addEventListener('dragover', (event) => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
});
document.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0];
  if (!file) return;
  event.preventDefault();
  void openPresetFile(file);
});

/** An opened file applies like any state but does not join "Mine": that is a separate 💾. */
async function openPresetFile(file: File): Promise<void> {
  const decoded = decodePresetFile(await file.text().catch(() => ''));
  if (!decoded.ok) {
    setBlockers([{ text: t(`kit.file.${decoded.reason}`), code: `kit.file.${decoded.reason}` }]);
    return;
  }
  applyState(decoded.state);
  setPresetRef('', decoded.name);
  flash(fileOpenBtn, '✓');
}

function flash(button: HTMLButtonElement, mark: string): void {
  const original = button.textContent;
  button.textContent = mark;
  setTimeout(() => {
    button.textContent = original;
  }, 900);
}

// --- undo / redo ---

function stepHistory(direction: 'undo' | 'redo'): void {
  const restored = direction === 'undo' ? history.undo() : history.redo();
  if (!restored) return;
  state = restored;
  showState();
}

// --- mobile panel ---

/** Below 1024 px the panel is a bottom sheet over the view (maker-kit's ui/sheet); from there it stands beside it. */
const narrow = window.matchMedia('(max-width: 1023px)');
// the view's taps are the app's (a caption toggles its port, a badge opens): it closes the sheet itself
const sheet = setupSheet({
  panel,
  button: el('panelBtn', HTMLButtonElement),
  close: el('sheetClose', HTMLButtonElement),
  narrow,
  // the sheet covers the lower part of the view: the case is centred above it
  onInset: (px) => scene.setBottomInset(px),
});
// the sheet's height follows the window (max-height in dvh)
window.addEventListener('resize', () => sheet.refresh());

/** A tap on a port's caption: its opening on or off, as its checkbox in the board card does — in the caption's half. */
function togglePortCut(caption: string): void {
  // the upper half's captions start with 'u'
  const half: Half = caption.startsWith('u') ? 'b' : 'a';
  const key = half === 'b' ? caption.slice(1) : caption;
  const one = isHinged(state) ? halfState(state, half) : state;
  const apply = (next: AppState): void => applyState(isHinged(state) ? withHalf(state, half, next) : next);
  const colon = key.indexOf(':');
  const onBack = key.slice(0, colon).endsWith('b');
  const onTop = key.slice(0, colon).endsWith('t');
  const index = Number(key.slice(0, onBack || onTop ? colon - 1 : colon));
  const placement = one.boards[index];
  const top = placement?.top;
  if (onTop) {
    const entry = top ? catalogBoard(top.board) : undefined;
    const port = entry ? resolveVariant(entry, top?.variant).ports.find((one) => one.id === key.slice(colon + 1)) : undefined;
    if (!top || !port) return;
    const value = !(top.cuts[port.id] ?? port.cut);
    apply({
      ...one,
      boards: one.boards.map((one, i) => (i === index ? { ...one, top: { ...top, cuts: withTopCut(top, port, value) } } : one)),
    });
    return;
  }
  const back = placement?.back;
  if (onBack) {
    const entry = back ? catalogBoard(back.board) : undefined;
    const port = entry ? resolveVariant(entry, back?.variant).ports.find((one) => one.id === key.slice(colon + 1)) : undefined;
    if (!back || !port) return;
    const value = !(back.cuts[port.id] ?? backPortDefault(port));
    apply({
      ...one,
      boards: one.boards.map((one, i) => (i === index ? { ...one, back: { ...back, cuts: withBackCut(back, port, value) } } : one)),
    });
    return;
  }
  const port = placement ? boardOf(placement).ports.find((one) => one.id === key.slice(colon + 1)) : undefined;
  if (!placement || !port) return;
  // a board carrying a display keeps its top parts closed by default
  const own = { id: port.id, cut: ownPortDefault(placement, port) };
  const boards = one.boards.map((one, i) => (i === index ? withPortCut(one, own, !portCut(one, port.id, own.cut)) : one));
  apply({ ...one, boards });
}

// The canvas stays live under the open sheet: drags turn the case, pinches
// zoom it; only a tap (one finger, short, still) on it closes the sheet.
const TAP_MOVE_PX = 6;
const TAP_MS = 300;
const pressed = new Map<number, { x: number; y: number; t: number }>();
let gesture = false;
view.addEventListener('pointerdown', (event) => {
  pressed.set(event.pointerId, { x: event.clientX, y: event.clientY, t: event.timeStamp });
  if (pressed.size > 1) gesture = true;
});
view.addEventListener('pointermove', (event) => {
  // a mouse over a badge opens it (a touch has no hover: a tap does)
  if (event.pointerType === 'mouse' && pressed.size === 0) {
    const box = view.getBoundingClientRect();
    const key = scene.captionAt(event.clientX - box.left, event.clientY - box.top);
    const n = key?.startsWith('warn:') ? Number(key.slice(5)) : null;
    if (n !== hoveredWarning) hoverWarning(n);
  }
  const start = pressed.get(event.pointerId);
  if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_MOVE_PX) gesture = true;
});
const release = (event: PointerEvent): void => {
  const start = pressed.get(event.pointerId);
  pressed.delete(event.pointerId);
  const tap =
    start && !gesture && event.timeStamp - start.t < TAP_MS && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= TAP_MOVE_PX;
  if (pressed.size === 0) gesture = false;
  if (!tap) return;
  const box = view.getBoundingClientRect();
  const caption = scene.captionAt(event.clientX - box.left, event.clientY - box.top);
  if (caption?.startsWith('warn:')) pickWarning(Number(caption.slice(5)));
  else if (caption) togglePortCut(caption);
  else if (narrow.matches) sheet.close();
};
view.addEventListener('pointerup', release);
view.addEventListener('pointercancel', (event) => {
  pressed.delete(event.pointerId);
  if (pressed.size === 0) gesture = false;
});

// --- language ---

// 🌐 at the end of the top bar, the languages by their own names
const langPicker = createLanguagePicker(el('topbar', HTMLElement), { locales: LANGS, current: lang(), t, onChange: setLang });

onLangChange(() => {
  applyStaticText(document);
  langPicker.set(lang());
  // the panel drawn again in the new language, its scroll and its folded cards as they were
  const scroll = panel.scrollTop;
  const folded = snapshotCards(panel);
  renderPanel();
  restoreCards(panel, folded);
  panel.scrollTop = scroll;
  // preset names are not translated: only the button's placeholder is
  setPresetRef(presetRef, presetName);
  setStorageStatus(storageStatus);
  exportBtn.textContent = t('export.button');
  progress.refresh();
  syncPanel();
});

// A handle for the smoke and scripts/snap.mjs --eval to look at what is
// drawn: on the dev server, and in a build when the page is opened with
// `window.__caseHooks = true` set before its scripts (the harness's
// `script`), so `smoke --preview` checks the build that goes to Pages.
if (import.meta.env.DEV || Reflect.get(window, '__caseHooks') === true) {
  Reflect.set(window, '__case', {
    state: () => state,
    /** the last preview's parts: a single case's, or the lower half's (`cases` has both halves) */
    parts: () => (lastParts ? { ...lastParts.cases[0], state: lastParts.state, cases: lastParts.cases } : null),
    ghosts: () => ghostGroups.flatMap((group) => group.parts),
    /** the port captions shown now and where on the canvas */
    captions: () => scene.shownCaptions().filter((caption) => !caption.key.startsWith('warn:')),
    /** the warnings' badges shown now: number, message, where on the canvas, open or not, and how many boxes */
    warnings: () =>
      scene.shownCaptions().flatMap((caption) => {
        const n = caption.key.startsWith('warn:') ? Number(caption.key.slice(5)) : NaN;
        const line = shownNotices.find((one) => one.n === n);
        return line
          ? [{ n, text: line.text, x: caption.x, y: caption.y, open: n === activeWarning(), boxes: line.spot?.boxes.length ?? 0 }]
          : [];
      }),
    drawn: () => drawnRoles,
    drawnParts: () => drawnParts,
    project: (points: [number, number, number][]) => scene.project(points),
    lookFrom: (direction: [number, number, number]) => scene.lookFrom(direction),
    /** true when the worker has answered for the current state */
    built: () => generation > 0 && settled === generation,
  });
}

setPresetRef(opened.ref, opened.name);
showState();
