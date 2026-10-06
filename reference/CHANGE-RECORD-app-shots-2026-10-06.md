# CHANGE RECORD — 2026-10-06 — app gallery re-captured on the new Casio face; AI + Calculation go to six shots

> **Location note.** This file lives in `reference/`. Paths below are written relative to the
> repository they belong to and are left as written at the time.

Session goal: re-run every website screenshot script so the gallery renders in the new Casio face,
add more impressive frames to the AI and Calculation plates, and push it live.

Status: **live and verified.** Worker version `2e7b43ec-e4aa-44fd-b4ed-ac4477b1abe1`.

## Why the gallery had to be re-captured

The Casio theme's UI face changed on 2026-10-05: `assets/fonts/casio-small-ms-es-sans.otf` (37 KB)
replaced `casio-calculator-font.otf` as the Casio face, `src/fonts/casio_math_{8,12,18}.c` were
regenerated from it, and `src/ui/Theme.cpp` binds that ladder to the casio theme
(`fontUi`/`fontDisplay` = `casio_math_18`, `fontUiSmall`/`fontUiXSmall` = `casio_math_12`). Every
webp in the gallery was captured 2026-10-04, i.e. in the old face and the old LCD background
(`(173,182,156)`); the new frames render on `(123,134,74)` with visibly heavier text.

Separately, `tests/emulator/fs/ai/replay/answer.sse` was rewritten on 2026-10-05 into a glyph-coverage
showcase (Greek alphabet, display maths, comparisons, arrows), so the AI plate's old frames showed a
question the fixture no longer answers.

## Firmware repo — `~/musings/Absolut-CAS/firmware/AbsolutOS`

| Path | Change |
|---|---|
| `src/apps/AiApp.h` | new `#ifdef NATIVE_SIM` accessor `debugPageText()` (read-only, returns the loaded Result page's text) |
| `src/apps/AiApp.cpp` | implements `debugPageText()`; returns "" outside the Result view |
| `src/hal/NativeHal.cpp` | new script command `assert_ai_page_contains TEXT`: enum entry `AssertAiPageContains`, parse branch beside `assert_result_contains`, execute branch beside `assert_history_arrow` |
| `tests/emulator/scripts/screenshots/ai.numos` | 3 shots -> 6; every Result frame now gated on `assert_ai_page_contains` |
| `tests/emulator/scripts/screenshots/calculation.numos` | 3 shots -> 6; every frame gated on `assert_calc_exact` with the value the CAS returns |

Nothing in this repo is committed — the working tree already carried unrelated in-progress edits.

### Why the new assert exists

A capture of the AI Result is the same app on 20 different pages, so `assert_app AI` accepted a frame
of *any* of them. The plate now shows five specific pages, and the only way to prove which page a
frame holds is to read the page's text. `assert_ai_page_contains` fails with the page's own text when
pagination moves, so a stale index is a red run, not a wrong picture.

### Captured shots

`calculation-1..6`: `1/3+1/6` = exact stacked `1/2` · S⇔D extended decimal · `sqrt(8)` = `2*sqrt(2)` ·
`(1/2)/(1-1/3)` = `3/4` (fraction over fraction) · `2^100` = the exact 31-digit integer · F2 step
viewer for `2+3*4`.

`ai-1..6`: Greek alphabet page · the display integral · the sum with stacked fractions ·
comparisons (`<= >= !=`) · implication/arrows (`==> ->`) · model picker.

Page indices are stable for this fixture: 1, 7, 8, 11, 12 (0-based) of 20, walked with RIGHT.

## Site repo — `~/musings/paadweb`

| Path | Change |
|---|---|
| `public/apps/index.html` | Calculation and AI plates rebuilt: 6 frames each, `data-shots="6"`, counters `1/6`..`6/6`, descriptive `alt` text (was the filename) |
| `public/assets/site.css` | `data-shots="4" / "5" / "6"` keep the three-column rhythm and wrap (6 lands as 3x2); both added to the mobile stacking rule |
| `public/assets/img/apps/*.webp` | 28 re-encoded off the new font + 6 new files = 34 total |
| `reference/shots-2026-10-06/*.png` | the 12 new frames as 640x312 PNGs (2x nearest-neighbour) for review; **not deployed** |
| `reference/CHANGE-RECORD-app-shots-2026-10-06.md` | this file |

Repeated per-plate markup was generated from one table in a script (not hand-edited), per the site's
rule for the app gallery.

### Known gaps (pre-existing, unchanged)

`equations-2`, `regression-1`, `regression-3`, `settings-2` are referenced by the page as
placeholders and are still not capturable: those three scripts deliberately take no screenshot for
those slots. They render as placeholders, not broken images, so they are a coverage backlog and not
a live defect.

### Known issue on capture `calculation-6`

The F2 step viewer draws ink on the canvas's last row (row 155) — the bottom line runs to the screen
edge. Flagged to the owner; not fixed here.

## Verification

Live, against `https://absolutcas.com`:

| Check | Result |
|---|---|
| `GET /apps/` md5 vs `public/apps/index.html` | `7018f6bb4f50fd43099c693279725465` — equal |
| `GET /assets/site.css` md5 vs local | `1e5308d874019c7e189abab6aff9ea47` — equal |
| `ai-4/5/6.webp`, `calculation-4/5/6.webp` | 200, sha256 equal to local |
| live `data-shots` histogram | 2 x "6", 8 x "3", 1 x "2" |
| `GET /apps` | 307 -> `/apps/` |
| `GET /nope-does-not-exist` | 404 |
| em-dash / en-dash scan over `public/**/*.html` | clean |

Local gates before deploy: `pio run -e emulator_pc` green; all 11 app scripts run with no assertion
failure and no `no implementada` line; `tools/sync-app-shots.py` reported `suspected_fake=0`; the
tracked fixture `tests/emulator/fs` was never written to (scripts ran against a copy under
`~/.hermes/cache/scratch/`).

`npx wrangler dev` is broken on this machine (esbuild EPIPE / goroutine deadlock when it starts its
local server), so the pre-deploy check was `wrangler deploy --dry-run` plus a live-equals-HEAD
comparison (`git show HEAD:public/apps/index.html` md5 == the then-live page), rather than a local
dev server.
