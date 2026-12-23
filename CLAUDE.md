# CLAUDE.md — 生態瓶實驗室 / Eco Jar Lab

A 3D ecosystem-jar simulator, delivered as one self-contained HTML page.
- three.js r128: loaded as UMD from cdnjs.
- No framework and no bundler.

## Working with the owner
- The owner speaks Cantonese and is not technical. Reply in Cantonese (繁體中文), not in English.
- Explain anything they must do themselves step by step, using the exact current button and menu names.
- Every user-facing string is bilingual: use `L('中文','English')`, or `N([zh,en])` for name arrays.
- The Chinese UI text is written Traditional Chinese (書面語), not Cantonese: write 的／是／不／了／在／這／看／按／選, not 嘅／係／唔／咗／喺／呢／睇／撳／揀. Code comments can stay in Cantonese. (Talking to the owner is still in Cantonese.)
- The build feature is called 「自訂造景」 in Chinese (`#buildHdr`).
- Fonts are Google Noto (Sans / Sans TC / Serif / Serif TC / Sans Mono).

## Build
```
node build.js        # or: npm run build   (python3 build.py gives the same output)
npm test             # build + automated tests (needs `npm install` once)
```
- `build.js` also syntax-checks the bundle. Python is not installed on the owner's PC, so prefer the Node build.
- The script concatenates `src/head.html`, `style.css`, `body.html` and the JS files, in this order:
  `data.js, sim.js, look.js, scene.js, terra.js, pour.js, ui.js, ui2.js, play.js, main.js`
- The JS is wrapped in one IIFE `(()=>{ ... })()`, so every function shares one scope.
- Outputs:
  - `index.html`: GitHub Pages, with the full doctype wrapper.
  - `dist/artifact.html`: the claude.ai artifact version.
- Always commit `src/`, `index.html` and `dist/` together.
- `tests/sim.test.js` runs the whole page in jsdom with real three.js r128 (dev dependencies only; the page itself has none). It checks:
  every preset survives 6 days, auto-balance on presets, the messy-paludarium + move-to-empty-jar flow, hunger recovery, and share-link round trip.
  `RUNS=10 npm test` runs each preset more times.
- `tests/lite.test.js` covers the simple version (`LITE`) and the pour/drop animations. `sim.test.js` boots with `ecojar.full=1` so the hidden features stay tested; `boot(hash,store,phone,true)` boots the simple version.
- Visuals, dragging and popover placement need a real browser.

## Simple version (`LITE` in `data.js`, on by default)
The owner asked to hide (not delete) locks, missions, achievements, challenges, collection and diagnostics. `LITE` makes `lockOf` return null, stops `playTick`/`unlock`, and `body.lite` CSS hides 「玩法」, 「分析水缸」, the balance and list overlays, the status pill and issue popup.
- Meters and per-species number settings only show in 進階 (`body.adv-on`).
- With no diagnostics, the 「一鍵平衡」 button turns red (`.alert`) when animals are in trouble, a toast says why an animal died, and `liteReport()` opens a dialog only for real tanks or animals it could not save.
- To bring everything back: `const LITE=false`, or `localStorage['ecojar.full']='1'` on one browser. New UI that belongs to a hidden feature must respect `LITE`; `TOUR` steps take `only:'lite'|'full'`.

## Modules
| File | What lives there |
|---|---|
| `data.js` | Helpers: `$`, `clamp`, `L`, `N`, `esc`<br>Param defs `PD`<br>Species catalogue `CAT`: hab water/land/amph, `w` fresh/salt, roots, preys/attacks<br>`BREED`, `LIMIT`, `SHAPES`, `MATS` (with `therm`), weather `WX`, `REGIONS`<br>`REGIONS` types: `city` (incl. `custom`) and `biome`, with `modes`<br>Also `PRESETS` per mode, `TAGS`<br>`VARIANTS` colour morphs per species (`params.v`, random on add, babies inherit; `variantOf(it)`; the colour dot beside an animal's name is `dotBg(it)`) |
| `sim.js` | Global state `S` (incl. `fan`: cools 2–3°C when the lid is open)<br>Hourly `step` covers:<br>• water chemistry O2/CO2/NH3/NO3/algae/detritus, in mg over water volume `wL`<br>• land/air humidity, waste, mould<br>• temperature, predation, breeding<br>`forecast`/`runTrial`<br>`autoBalance`: staged greedy, scored with a fixed random seed (`seeded`) so options are compared fairly; protects animals first and never removes them; animals it still cannot save are listed in `S.report.doomed` for the "move to an empty jar" button; a real tank gets suggestions only (`S.report`)<br>`eat`: hungry animals eat up to 3× so fullness can recover; animals eat in a shuffled order each hour<br>Food web: a surface biofilm (light × surface × volume) and plant litter keep grazers fed; land animals get their share of food before fish<br>Breeding: capped by jar size (smaller when sealed), needs fullness > 90%, and flake-fed fish only breed if the daily food covers another litter |
| `look.js` | How things look. Shared shader uniforms `U` and `dress(material,{sway,swim,grain,glass,ripple})` (caustics, depth tint, plant sway, fish body wave, water ripples)<br>`mat()` is the material helper for the whole project; `clone()` loses the shader patch, so call `dress` again on a clone<br>`baked(parts)` merges parts into one mesh with vertex colours: use it for every new plant/creature/rock (one draw per item)<br>All fish/shrimp/plant/rock models, sky, table, light rays, `envFrame()`<br>Quality `Q` / `setQMode` (pref `ecojar.q`: auto/high/low; auto lowers itself on slow devices; `qTick`)<br>Catalogue pictures `thumbImg(type)`: rendered from the real models, one per frame |
| `scene.js` | Renderer, camera, jar geometry, terrain helpers (`groundY`, `inWater`, `fitInJar`, `clampInR`, so nothing passes through the glass)<br>Creature and decor models<br>Weather visuals<br>Pointer input (touch: vertical swipe scrolls the page)<br>Camera follow / first-person view (`camF`, `camFollow`, `camStop`)<br>`animate()`<br>`doingOf(it)`: what an animal is doing now (swimming, eating, resting…), read from its real motion state `it.m`; shown in the pop-up and the detail rows<br>Eating: `eatingNow(it)` drives both the text and `eatPose` (per-move bite animation on the extra `userData.bite` layer, morsel at `userData.mouth`); `mealTime()` starts a meal. A new animal model needs a `mouth`<br>Sleeping: `sleepTick` sets `m.zz` (dark = asleep; `NOCT` species nap by day; food, chase, flight or low oxygen wakes them), `sleepPose` poses the `userData.nap` layer and draws the Z's. View only, the simulation does not use it<br>`climbSteer`/`climbHold` keep the crested gecko on the floor or the glass, never in mid-air |
| `terra.js` | Build-your-own terrain:<br>• heightmap `S.terra={n:24,h[],m[]}`<br>• 11 materials `TMATS`<br>• brushes and stacking<br>• `enterBuild`/`exitBuild` (build mode: paused, daytime, clear weather, no auto-rotate)<br>• build toolbar |
| `pour.js` | Animations only; the simulation state is already final when they start<br>`buildJar` builds the final result, then: `WV` animates the visible water level (`J.waterTop` = what you see, `J.waterGoal` = the target; level is cut with clipping planes), `GV` the visible substrate height (`groundY` follows it), `it.fx` items falling from the jar mouth (`fxDrop`), `grains` one InstancedMesh for sand, splashes and dust<br>Call `waterMove()` right before any `buildJar({keepCam:true})` that changes the water. `buildJar` without `keepCam` (switch jar, load, new shape) snaps everything into place. `fxBuildUp()` plays a preset being assembled<br>Stop / move: `stopWater()` keeps exactly the water you see (`S.fill` 0–1 for aqua, `S.level` for rain/palu) and takes chemistry between `WV.c0` (before) and the final state; call `keepWater()` before changing the water. `WV.gx/gz` is where the jug pours (`jugAim`, drag the jug or tap inside the jar). Simulation time is frozen while `WV.on`<br>`prefers-reduced-motion` skips all of it |
| `ui.js` | Right panel: one merged 「加入／瓶內」 pane (`pane-add`): catalogue tiles, plus a detail view per species (`openDetail(type)`, state `catOpen`) with its status, count and per-item editor; the 「瓶內」 tag lists only what is in the jar (`showTab('jar')` = that tag). 「環境和天氣」 opens from the header `#envBtn` (beside 預設組合) or the phone dock, and replaces the panel content. Analysis / Play tabs exist in the full version only<br>Tag rows: `dragScroll(el,key)` remembers the scroll position in `tagPos[key]` (wrapping or redrawing a row resets it, so always go through it)<br>Simple / Advanced (`envAdv`, pref `ecojar.envAdv`, change it with `setEnvAdv`) appears in the header (`#advSeg`) and at the top of the Setup tab, kept in sync: mark advanced-only blocks with `data-adv`<br>Tiles: picture (`data-open`) = status and details, `+` (`data-add`) = add, live status text from `updateTiles`; setting hints live in ⓘ popovers (`infoPop`, `data-tip`)<br>`cityOpts/biomeOpts/wxOpts/waterOpts` + `bindPlace` are shared by the Setup pane and the new-jar dialog<br>`pourUi()` = the pouring bar with Stop; `toast(text,[label,fn])` has an action button, `keepUndo()`/`undoAct()` give 「復原」 after loading a preset or clearing<br>Header chrome (`renderChrome`), meters, balance budgets, environment pane<br>Save/load, 3 jars (snapshot/restore) |
| `ui2.js` | Layout: the 3D stage fills the window and everything floats on it: header, right panel (collapsible, `setPanel`), bottom bar `#bar` (time, feed, clear, auto-balance, build). `fitOverlays()` measures them, sets `--hh/--pw/--bh/--mh` and `inset`, and `resize()`/`fitCam()` centre the jar in the free area<br>Mode switching aqua/rain/palu, which keeps the items<br>Left (balance) and right (list) overlays, opened/closed by the edge arrows (`setOv`)<br>Camera bar, day/night view lock (`viewLight`, view only)<br>Phones (≤700px): the page is exactly one screen and never scrolls (last block of `style.css`). Compact 2-row header, bottom dock `#dock` + pull-up sheet (`setSheet(open,full)`, drag `#grab`); `showTab` opens the sheet on phones. `body.sheet-open` shrinks the header to 1 row and the stage to the space above the sheet, so the jar stays visible; sheet and popovers close each other. `body.building` hides everything except the jar and the build toolbar. Overlays always start closed on phones<br>Quick guide `TOUR` (spotlight steps; each step lists target selectors, first visible wins; auto-starts once, pref `ecojar.tour`; replay from the ⋯ menu)<br>New jar: `openSetup()` asks for jar type, place and weather first (`needSetup()`: empty jar with `S.envSet` false), then the guide starts<br>Presets dialog, share link (`#s=` deflate + base64url) and "copy this jar"<br>Object popover: draggable, sits beside the object; decor rotation and size<br>Issue pill with one-tap fixes<br>Auto-balance report |
| `play.js` | 「玩法」tab: challenges `CHAL` (per jar, `S.chal`; `survive` = no animal deaths for N days, `reach` = hit a goal in time), achievements `ACH` and the species collection (per viewer, `pref` keys `ecojar.ach` / `ecojar.col`; `unlock(id)`), 30-day time-travel preview (`travelPreview`, seeded trial) and `fastForward` (not for real tanks)<br>Starter missions `TASKS` (pref `ecojar.task`): new players start with an empty dry jar; mission 1 unlocks Build, 2 unlocks Jar 2, 3 unlocks Jar 3 (features `build`/`jar2`/`jar3`; a jar that already has items is never locked). `taskFlag(k)` records feed/bal/fast actions; the 📋 chip (`#taskChip`) shows the next step.<br>Unlocks `UNLOCKS` (order: fresh aquatic → rainforest → paludarium → salt water → rare animals): milestones open species, regions, presets and features (`rain`, `palu`, `salt`, `ff`). Only `FREE_PRESETS` start open. `lockOf(kind,key)` (kind = type/region/feature/preset) gates the Add catalog, mode switch, water level, Setup regions/water and the presets dialog (`presetLock(mode,key,p)`). New unlocks open a centred popup (`celebrate`) with a moving 3D preview built by `itemModel` (scene.js). Hidden switch: tap the title 7 times → unlock everything (`ecojar.all`). Items already in a jar, shared links and 「分析水缸」 are never locked.<br>`playTick()` runs once a second from main.js; `S.deathN` counts animal deaths per jar |
| `main.js` | Boot and the frame loop: sim step, render, and throttled UI refresh |

## Persistence
- `localStorage['ecojar.v4']` = `{cur, jars[3], ana}`, with migration from v2.
- Overlay prefs: `ecojar.ov`; right panel hidden: `ecojar.panel`.
- Language: `ecojar.lang`. Header: Share and language live in the 「⋯」 menu (`#moreMenu`). Day/night view lock: `ecojar.dn`. Use the `pref` helper (data.js) for these per-viewer settings.
- New per-jar state must be added to `SNAP_KEYS` in `ui.js` (e.g. `fan`, `chal`, `deathN`), with a range in `SNAP_NUM` / a list in `SNAP_OPT` (otherwise it is stored as a boolean). Per-item state goes in `snapshot()` and `cleanSnap()`. Shared links and split/trial copies clear `chal` and `deathN`.
- `cleanSnap(d)` is the only way in for share links and saves: it copies known fields only and clamps them. Never use raw link/save data in HTML or the simulation.
- An unreadable save is copied to `ecojar.v4.bad` and a new jar opens.

## Conventions
- Keep it a single page: there is no npm runtime dependency.
- External scripts come only from cdnjs, and stylesheets only from Google Fonts.
- Colours are CSS tokens on `:root`, with light and dark themes. Layout must work at phone width.
- Real-tank jars (`S.real`): never auto-delete or auto-change anything; give suggestions only.
  They bypass every unlock (except presets and fast-forward) so people can model their own tank, but they never count towards collection, achievements or challenges.
- After changes, run `npm test`; every preset except 「失衡示範」 must survive 6 and 30 simulated days.
  If one fails, `node tests/diag30.js aqua.eco` shows when and why animals die (`RUNS`, `DAYS` env vars).
  To try a new preset before adding it, put {mode,key,preset} in a JSON file and run `node tests/try-preset.js file.json`.
- `.stage>canvas` styles target only the 3D canvas; other canvases (the trend chart) live inside overlays.
