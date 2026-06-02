# Insplicer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax. TDD for `domain/` and `main/` logic; verify-by-running for UI. Each phase ends with a **GATE** that must pass before moving on.

**Goal:** Build a lightweight, modern, Russian-only Electron video editor: import clips → arrange on two tracks → trim/split → export one MP4.

**Architecture:** Electron (main/preload/renderer, contextIsolation+sandbox). Renderer = React + Zustand. Preview = double-buffered `<video>` playing the flattened clip sequence; no transcoding while editing. Export = single `ffmpeg filter_complex` pass (normalize + concat) in main. Pure `domain/` logic is React-free and unit-tested.

**Tech Stack:** electron-vite, React 18, TypeScript (strict), Zustand+immer+zundo, Radix primitives, CSS Modules + design tokens, @dnd-kit, lucide-react, Inter, ffmpeg-static/ffprobe-static, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-06-02-insplicer-design.md`

**Execution decision (team-lead, no user gating):** hybrid — Phase 0 inline (skeleton everything depends on), then parallel subagents for independent modules (domain, main/ffmpeg, ui-primitives), then inline integration + run/test loops for the interconnected parts (store, timeline, player, export).

---

## Phase 0 — Scaffold & foundation (boots to a themed blank window)

**Files:** `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `.eslintrc.cjs`, `.gitignore`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/main.tsx`, `src/renderer/App.tsx`, `src/renderer/design/tokens.css`, `src/renderer/design/global.css`, `src/shared/types.ts`.

- [ ] **0.1** `.gitignore`: `node_modules/`, `out/`, `dist/`, `example/`, `.vite/`, `*.log`, `resources/ffmpeg/`. (Keeps GPL `example/` out of the repo.)
- [ ] **0.2** `package.json` with scripts: `dev` (electron-vite dev), `build` (electron-vite build), `start` (preview), `lint`, `test` (vitest), `test:e2e` (playwright), `check` (tsc && lint && vitest run && build), `dist` (electron-builder). Deps per spec §2. `"type": "module"`.
- [ ] **0.3** electron-vite config: main/preload (node target 22, externalize deps), renderer (react plugin, chrome target). Dev server 127.0.0.1:5173.
- [ ] **0.4** tsconfig (strict, paths `@shared/*`, `@/*`), eslint (ts + react-hooks + jsx-a11y).
- [ ] **0.5** `src/shared/types.ts`: `MediaMeta`, `MediaItem`, `ExportRequest`, `ExportProgress`, `Api` (the full IPC contract from spec §9).
- [ ] **0.6** main `index.ts`: create `BrowserWindow` (`contextIsolation:true`, `sandbox:true`, `nodeIntegration:false`, preload). Restore window bounds from electron-store. Load renderer (dev URL / built file). Open DevTools in dev.
- [ ] **0.7** preload `index.ts`: minimal `contextBridge.exposeInMainWorld('api', stub)` (functions throwing "not implemented" for now) so the renderer type-checks.
- [ ] **0.8** `tokens.css` (dark+light per spec §11), `global.css` (reset, Inter via `@fontsource-variable/inter`, base on tokens). `App.tsx` renders a centered "Insplicer" placeholder using tokens; `data-theme="dark"` on `<html>`.
- [ ] **0.9** `npm install`. If `ffmpeg-static`/`ffprobe-static` postinstall download fails (offline), continue — locate.ts has fallbacks; note it.

**GATE 0:** `npm run dev` opens a window showing the themed placeholder, no console errors. `npm run build` succeeds. `npx tsc --noEmit` clean.

---

## Phase 1 — Domain (pure, TDD with Vitest) — *parallel-safe*

**Files:** `src/renderer/domain/{id,time,timeline,trim,split,ripple}.ts` + `*.test.ts`.

- [ ] **1.1 `time.ts`** — `formatTimecode(sec, {frames?})`. Tests: `0→"0:00"`, `63.5→"1:03"`, frames variant `3.5,fps30→"0:03.15"`.
- [ ] **1.2 `id.ts`** — `nanoid`-based `newId(prefix)`. Test: unique, prefixed.
- [ ] **1.3 `timeline.ts`** — core ordering. Types `Clip`, `OrderedClip`.
  - `flattenOrder(clips, trackIds): OrderedClip[]` sorts by `(startSec, trackIndex)`, assigns `order` (1..n) and cumulative `globalStartSec`.
  - `totalDuration(clips)` = Σ `(outSec-inSec)`.
  - `globalToLocal(ordered, t)` → `{clip, localSec}` (clamp).
  - `localToGlobal(ordered, clipId, localSec)`.
  - Tests (table): two tracks interleave by start; tie → track 0 first; order numbers; global↔local round-trip; empty → [].
- [ ] **1.4 `trim.ts`** — `trimLeft/trimRight(clip, deltaSec, mediaDuration)` clamped to `[0,mediaDuration]`, min length `MIN_CLIP=0.1`. Tests: clamp at 0; clamp at duration; cannot invert; min length enforced.
- [ ] **1.5 `split.ts`** — `splitAt(clip, localSec)` → `[left,right]` dividing `[in,out]`; right gets new id; refuse if `localSec` within `MIN_CLIP` of either edge (returns `null`). Tests: middle split sums to original; edge → null.
- [ ] **1.6 `ripple.ts`** — `relayout(clipsOnTrack)` makes a track gapless: `startSec[i] = Σ len[0..i-1]`. Test: removes gaps, preserves order.

**GATE 1:** `npm run test -- domain` all green; `tsc` clean. Commit-ready (commit only when user asks).

---

## Phase 2 — Main process (TDD for builders/parsers) — *parallel-safe*

**Files:** `src/main/ffmpeg/{locate,run,probe,thumbnail,export}.ts` (+ `export.test.ts`, `probe.test.ts`, `locate.test.ts`), `src/main/{ipc,dialogs,store,protocol}.ts`, wire into `src/main/index.ts`.

- [ ] **2.1 `locate.ts`** — `getFfmpegPath()/getFfprobePath()`: `INSPLICER_FFMPEG_PATH` env → `ffmpeg-static`/`ffprobe-static` (asar-unpacked path fix) → bare `ffmpeg`/`ffprobe`. Test the resolution order with mocked env/modules.
- [ ] **2.2 `run.ts`** — `runFfmpeg(args, {onProgress, signal})` via `execa`; parse `out_time_ms=`/`time=` for progress vs known total; track child for abort. `parseProgressLine(line, totalSec)` is a pure exported fn → unit test.
- [ ] **2.3 `probe.ts`** — `probeFile(path): MediaMeta` via ffprobe JSON. Pure `parseProbeJson(json): MediaMeta` (fps from `avg_frame_rate` "30000/1001", hasAudio from streams) → unit tests with sample JSON.
- [ ] **2.4 `thumbnail.ts`** — `getThumbnail(path, atSec): string` (mjpeg pipe → base64 data URL).
- [ ] **2.5 `export.ts`** — pure `buildExportArgs(req): string[]` (the filter_complex from spec §10: per-input `-ss/-to/-i`, scale+pad+setsar+fps+format per video, aresample/aformat or anullsrc per audio, `concat=n`, libx264/aac/+faststart). Snapshot test for N=2 (one with audio, one without). `runExport(req, onProgress, signal)` wires run.ts.
- [ ] **2.6 `protocol.ts`** — register `clip://` scheme privileged; `protocol.handle('clip', …)` streams the decoded local path with `Range`/206 support.
- [ ] **2.7 `dialogs.ts`** — `openFiles()` (video filters, multi), `saveFile(defaultName)` (mp4).
- [ ] **2.8 `store.ts`** — electron-store schema: `windowBounds`, `theme`, `lastExportDir`, `quality`.
- [ ] **2.9 `ipc.ts`** — register `handle`/`on` for every `Api` method; export progress pushed via `webContents.send('export:progress', …)`; `cancelExport` aborts the active controller.
- [ ] **2.10** Update `preload/index.ts` to bridge the real `Api` (invoke handlers; `pathForFile` via `webUtils.getPathForFile`; `onExportProgress`/`onMenu` as event subscriptions returning unsubscribe).

**GATE 2:** `npm run test -- main` green (builders/parsers); `tsc` clean; `npm run build` ok. Manual: in dev, `window.api.openFiles()` returns paths; `probe` on a real mp4 returns sane meta (verified in Phase 5).

---

## Phase 3 — Design system + UI primitives — *parallel-safe*

**Files:** `src/renderer/components/ui/{Button,IconButton,Slider,Dialog,Tooltip,EmptyState,ProgressBar,ThemeToggle}.tsx` + `*.module.css`.

- [ ] **3.1** `Button` (variants primary/secondary/ghost/danger, sizes sm/md, loading, disabled) on tokens; focus-visible ring.
- [ ] **3.2** `IconButton` (lucide icon + required `aria-label`, Radix Tooltip wrapper).
- [ ] **3.3** `Slider` (Radix Slider) for zoom/volume; `Dialog` (Radix Dialog, focus-trap, Esc); `Tooltip` (Radix).
- [ ] **3.4** `EmptyState` (icon, title, hint, optional action), `ProgressBar` (determinate, `aria-live` host), `ThemeToggle` (writes `data-theme` + store).
- [ ] **3.5** A tiny `Showcase` route behind `?showcase` to eyeball all primitives in both themes.

**GATE 3:** `?showcase` renders all primitives in dark+light, keyboard-focusable, no a11y console warnings; `tsc`/lint clean.

---

## Phase 4 — Store (Zustand + immer + zundo) — inline

**Files:** `src/renderer/store/useStore.ts`, `src/renderer/store/selectors.ts`.

- [ ] **4.1** State = `ProjectState` + `ui` (selectedClipId, zoom, theme) + `player` (currentSec, playing, volume, muted) + `exportStatus`. immer middleware; zundo wrapping `project` only (`partialize` excludes thumbs to bound history).
- [ ] **4.2** Actions: `addMedia`, `addClipFromMedia(mediaId, trackId, atOrder?)`, `moveClip`, `swapTracks`, `trimClip`, `splitSelected`, `removeSelected`, `setStart`, `select`, `setZoom`, player setters, `setExportStatus`. Each delegates to `domain/` then `relayout`.
- [ ] **4.3** `selectors.ts`: `useOrderedClips()` (memoized `flattenOrder`), `useTotalDuration()`, `useSelectedClip()`.

**GATE 4:** small Vitest on a few store actions (add→split→undo restores); `tsc` clean.

---

## Phase 5 — Media library + import — inline

**Files:** `components/library/{MediaLibrary,MediaCard}.tsx`, `hooks/useDropFiles.ts`.

- [ ] **5.1** `useDropFiles`: native dragover/drop → `api.pathForFile` → dedupe → `api.probe` + `api.getThumbnail` (skeleton while loading) → `addMedia`. Handles OS drop on a target element; reused by library and tracks.
- [ ] **5.2** `MediaLibrary`: header `Медиа [+]` (+ → `api.openFiles`), list of `MediaCard` (thumb, name, duration), empty state, drop target highlight. Cards are @dnd-kit draggable sources.
- [ ] **5.3** Wire into `App.tsx` left panel.

**GATE 5:** drag a real mp4 (or click +) → card appears with thumbnail + correct duration; bad file → toast, no crash. Verified by running dev.

---

## Phase 6 — Timeline (the heart) — inline

**Files:** `components/timeline/{Timeline,Ruler,Track,Clip,Playhead,Toolbar}.tsx`, `hooks/useShortcuts.ts`, `hooks/useResizable.ts`.

- [ ] **6.1** `Timeline` layout: toolbar, ruler, two `Track` lanes, absolute `Playhead`; horizontal scroll + zoom (px-per-second from `ui.zoom`). DndContext spanning library→track and track↔track.
- [ ] **6.2** `Track` (droppable, SortableContext) + `Clip` (sortable; thumb, name, duration; **order-number badge** from `flattenOrder`; selection ring; left/right trim handles with enlarged hit area).
- [ ] **6.3** Drop from library → `addClipFromMedia` at computed index; multi-file OS drop onto a track → append in order.
- [ ] **6.4** Trim handles → `trimClip` (ripple); split button + Ctrl+K → `splitSelected` at playhead; delete.
- [ ] **6.5** `Ruler` ticks (adaptive to zoom) + click-to-seek; `Playhead` draggable to scrub. Snapping to clip edges / playhead / 0.
- [ ] **6.6** `Toolbar`: Разрезать (Ctrl+K), Удалить, Undo/Redo, ⇄ дорожки, zoom slider, «вписать».
- [ ] **6.7** `useShortcuts` (spec §13), ignored in inputs. `useResizable` for aside width + timeline height splitters.

**GATE 6:** add 3 clips, reorder across tracks, swap tracks, trim edges, split at playhead, delete, undo/redo — all reflected live with correct order badges. Keyboard DnD works. Verified by running dev.

---

## Phase 7 — Preview player — inline

**Files:** `components/preview/{Preview,Transport}.tsx`, `hooks/usePlayer.ts`.

- [ ] **7.1** `usePlayer`: drives two stacked `<video>` (active/preload) over `useOrderedClips`. Maps `player.currentSec`→`globalToLocal`; on clip boundary swap buffers; preload next clip’s `clip://` src + `inSec`. rAF loop updates `currentSec` while playing; respects `outSec` (advance to next).
- [ ] **7.2** `Preview`: 16:9 letterboxed container (fits parent, keeps aspect), the two videos, big play overlay, empty state when no clips.
- [ ] **7.3** `Transport`: ⏮/⏯/⏭, scrubber (full sequence), `0:03 / 0:48`, frame step, volume/mute. Two-way sync with timeline playhead via `player` slice.

**GATE 7:** play a 3-clip sequence end-to-end; switching is seamless (no black flash); scrub jumps correctly across clip boundaries; timeline playhead and preview stay in sync. Verified by running dev.

---

## Phase 8 — Export — inline

**Files:** `components/export/ExportDialog.tsx`, wire header button + Ctrl+E.

- [ ] **8.1** Header `Экспорт` opens `ExportDialog`: quality preset (Быстро=crf23/veryfast, Баланс=crf20/medium, Качество=crf18/slow), canvas read-out, est. note.
- [ ] **8.2** Export → `api.saveDialog` → build `ExportRequest` from `useOrderedClips` (ordered segments, hasAudio) → `api.exportVideo`; subscribe `onExportProgress` → `ProgressBar` + ETA + Отмена.
- [ ] **8.3** Success → «Готово» + «Показать в папке» (`shell.showItemInFolder`); error → ffmpeg stderr in collapsible + «Повторить».

**GATE 8:** export a 3-clip mixed (one silent) project → progress runs → output mp4 created; `ffprobe` confirms expected duration (±0.2s) and h264+aac. Cancel mid-export kills ffmpeg and cleans up. Verified by running.

---

## Phase 9 — Polish: a11y, errors, empty states, theming — inline

- [ ] **9.1** ErrorBoundary in renderer; main `unhandled` → log + dialog.
- [ ] **9.2** A11y pass: contrast check, focus order, aria-labels on clips/controls, `prefers-reduced-motion`, target sizes. Fix gaps.
- [ ] **9.3** Light theme parity; toggle persists. Resize/min-size sanity.
- [ ] **9.4** Loading/empty/error states everywhere; Russian copy review.

**GATE 9:** keyboard-only run-through of the full flow; both themes clean; no console errors/warnings.

---

## Phase 10 — Tests, docs, packaging — inline

- [ ] **10.1** Playwright Electron smoke: launch → generate tiny test mp4 via ffmpeg → import → split → export to temp → assert file exists + ffprobe valid.
- [ ] **10.2** `README.md` (RU): что это, скриншот, фичи, разработка (`npm run dev/build/check`), лицензия (MIT), благодарность LosslessCut, лицензия ffmpeg. `LICENSE` (MIT).
- [ ] **10.3** `CLAUDE.md` (project): архитектура, команды, «Сделано / НЕ сделано», ловушки (ordering rule, ffmpeg path, clip://).
- [ ] **10.4** electron-builder config (win NSIS + portable; mac/linux prepared); `asarUnpack` ffmpeg-static/ffprobe-static. `npm run dist` smoke on Windows.
- [ ] **10.5** Final `npm run check` green.

**GATE 10 (Definition of Done, spec §18):** app builds, runs, full edit→export flow works, both themes, domain tests + E2E smoke green, packaged installer produced.

---

## Self-review (plan vs spec)

- **Spec coverage:** §3 process model→P0/P2; §5 data→P0/P4; §6 domain→P1; §7 timeline→P6; §8 preview→P7; §9 IPC→P2/P0.5 types; §10 ffmpeg→P2; §11 design→P0/P3; §12 a11y→P3/P9; §13 shortcuts→P6; §14 states→P5/P8/P9; §15 tests→P1/P2/P10; §16 build→P0/P10; §17 license→P0(.gitignore)/P10(README/LICENSE). No gaps.
- **Placeholders:** none — each phase has concrete files, key code references the spec’s exact signatures, and a runnable GATE.
- **Type consistency:** `Api`, `MediaMeta`, `MediaItem`, `ExportRequest`, `Clip`, `flattenOrder`, `buildExportArgs` names match the spec and across phases.
