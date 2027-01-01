# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The game is 「두근두근 1학년」 (formerly 「학교가는길」): a child about to enter elementary school tries out a first-grader's day. The repo name, URL and save key keep the old name. `design/`, `.handoff/` and `TASKS.md` are local only (gitignored, the repo is public). A push to `main` deploys to GitHub Pages; the hub card lives in `../game-hub/games.json`.

## Working with this user

- The user writes in Korean; respond in Korean. UI text, comments, and docs are Korean.
- **For new feature/design requests, do not start coding immediately.** First list the decisions to be made as numbered questions with options and a marked recommendation, then summarize the agreed plan. Implement only after the user says "반영해줘"/"반영해 줘". ("추천대로" = take all recommended options.) Small fixes the user explicitly asks to apply can proceed directly.
- If the game's requirements would be better served by a different stack or library than the current one, say so with reasons before implementing.

## Commands

```bash
npm install
npm start          # node server.js → http://localhost:3100 (PORT env overrides)
```

- Open the app through the server, not `file://`.
- After changing `server.js`, restart the server. Static files are served with `no-cache`, so a browser refresh is enough.
- No lint or test setup yet. Use `node --check <file>` for syntax checks of classic scripts.

## Paths and vendor files

- Keep all asset paths in `public/` relative (no leading `/`), so the site also works under a sub-path such as GitHub Pages `/<repo>/`.
- Libraries are served from `node_modules` through `/vendor/<name>/...`. The mapping lives only in `vendor.config.cjs`, which both `server.js` and the static deploy build read; add new libraries there. Extra folders served as `/<dir>/` (e.g. `docs`) are listed in its `extraDirs`.
- `public/config.js` holds runtime settings (`window.APP_CONFIG`). A static deploy build appends deploy values (`onlineServer`, `staticSite`) to it.

## Design docs and collaboration

- `design/plan.md` is the spec (state machine, entities, acceptance criteria). Do not change it without the user's approval; update it *before* code when the design changes.
- `design/changes.md` holds change requests from Antigravity (Gemini); `design/maps/*.jpg` are reference maps only (not loaded by the game).
- Work handoff: read `.handoff/to-claude.md` first if it exists; after implementing + browser verification, write `.handoff/to-antigravity.md`.

## Browser test

```bash
npm start   # in another terminal / background
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/phase1-3d-flow.mjs --url http://localhost:3100 --out test-results/phase2-2
# screenshots only (state injected): math boards, level-3 lunch, gym recess
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/lesson-boards.mjs --url http://localhost:3100 --out test-results/lesson-boards
# 3·4교시, all 3 difficulties; one subject per process so they can run in parallel (ONLY=music|tidy|care|art|drama, PHONE=1 for touch)
ONLY=music node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/group-lessons.mjs --url http://localhost:3100 --out test-results/group-music
# 미술 밑그림(칸이 새는지)·우리 작품·진도 파일의 그림 (PHONE=1); painting itself is group-lessons ONLY=art
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/art.mjs --url http://localhost:3100 --out test-results/art
# 방과후 영어, one difficulty per process (DIFF=1|2|3|4|5, PHONE=1 for touch)
DIFF=1 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/english.mjs --url http://localhost:3100 --out test-results/english-1
# 스티커북 (PHONE=1 for touch)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/sticker-book.mjs --url http://localhost:3100 --out test-results/sticker-book
# 짝꿍 안내 (PHONE=1 for touch); the other tests mark all guides as seen or click through them (`passGuide`)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/guide.mjs --url http://localhost:3100 --out test-results/guide
# 신호 기다리기 (walking test, run alone)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/crosswalk.mjs --url http://localhost:3100 --out test-results/crosswalk
# 산책길 등교와 걸어서 하교 (walking test, run alone; ONLY=leave|ride|trail|trail-main|home-side|home-main, PHONE=1; ride = playground)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/routes.mjs --url http://localhost:3100 --out test-results/routes
# 큰 놀이터·등교 시계·우산·눈 (walking test; ONLY=rides|friends|time|weather, PART=1|2 halves rides, PHONE=1)
ONLY=rides PART=1 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/park.mjs --url http://localhost:3100 --out test-results/park-1
# 선생님 힌트: 실제로 틀려 보기 + 100일 모든 문제의 글귀 (PHONE=1)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/hints.mjs --url http://localhost:3100 --out test-results/hints
# 포인트·편의점·산 스티커, 같은 안내 음성 한 번만, 별핀 (ONLY=shop|walk|points|voice|pin, PHONE=1; walk is a walking test, run alone)
ONLY=shop node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/store.mjs --url http://localhost:3100 --out test-results/store-shop
# 상가와 학원 (ONLY=menu|piano|art|tkd|belt|walk, PHONE=1; walk is a walking test, run alone)
ONLY=piano node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/academy.mjs --url http://localhost:3100 --out test-results/academy-piano
# 코디: 모든 카드, 색, 모자와 머리 조합 (combo-*.png로 모든 조합을 한 장에 봄, PHONE=1)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/wardrobe.mjs --url http://localhost:3100 --out test-results/wardrobe
# 준비물: 종례 알림장 → 다음 날 알림장 → 가방 (PHONE=1)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/items.mjs --url http://localhost:3100 --out test-results/items
# 한 학기 100일: 모든 과목 반복 없음·음성 있음, 수학 검산, 기억하기, 단계별 화면
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/semester.mjs --url http://localhost:3100 --out test-results/semester
# 특별한 날 10개와 학기 끝 (ONLY=1,20,30 picks days, ONLY=end the term end; split to run in parallel, PHONE=1 for touch)
ONLY=1,20,30,55 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/special.mjs --url http://localhost:3100 --out test-results/special-a
# 중간놀이 6가지 (ONLY=table|ball|rope|statue|hop|bubble|bag, DIFF=1|2|3, PHONE=1), one game per process
ONLY=ball DIFF=1 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/recess.mjs --url http://localhost:3100 --out test-results/recess-ball
# 부모님 화면: 배움 기록, 진도 파일 저장·불러오기 (PHONE=1 for touch)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/parent.mjs --url http://localhost:3100 --out test-results/parent
# 오프라인: serves the built _site itself and shuts that server down (run `npm run build:pages` first)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/offline.mjs --url http://localhost:3100 --out test-results/offline --allow "ERR_|Failed to fetch"
# 달력: 지나간 날 다시 하기 (PHONE=1 for touch)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/calendar.mjs --url http://localhost:3100 --out test-results/calendar
# Friday walk to 시청각실 (run walking tests alone: under load the key is released late and the walk hits a wall)
node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/friday-drama.mjs --url http://localhost:3100 --out test-results/friday
```
- The scenario drives the game with real mouse/keyboard/touch input via CDP; `G`, `view`, `Day`, `Wardrobe` are read through page globals (read-only). Buttons are found by key in `G.buttons`, 3D drop targets via scene helpers such as `G.scene.bagRect()`.
- Without `npm install` the Pretendard CSS 404s; add `--allow "http: 404.*vendor/pretendard"` only in that case.

## Architecture

Two stacked full-screen canvases: `#gl` (Three.js WebGL, fills the window) underneath, and `#game` (transparent 2D HUD at a fixed logical 1280×720, letterboxed via `view.scale/ox/oy` in `core.js`) on top. All game input goes to `#game`. Everything is classic scripts sharing globals (load order in `public/index.html`); the only ES module is `js/three-boot.mjs`, which imports `three` through the importmap, sets `window.THREE` and fires `three-ready`. `app.js` waits for that event before `World3D.init()` and the first `goto('TITLE')`, so 3D builders may only run inside scene code.

- `js/core.js`: global state `G`, `Scenes` registry, `goto(name, arg)` (disposes the previous scene's `three`), pause/resume (⏸, `visibilitychange`, portrait), `Store` (localStorage key `hakgyo-ganeun-gil.save.v1`), `Voice` (Web Speech), `Sfx` (Web Audio, unlocked on 「학교 가기」), drawing helpers `D.*` (incl. `D.msgBar`), HUD, star FX (`addStar` also checks special-item unlocks), game loop (`update` → `World3D.render(G.scene.three)` → HUD `render`).
- Buttons are immediate-mode: `D.button({...onTap})` registers a hit box for the current frame in `G.buttons`; pointer down/up on the same button key fires `onTap`. Overlays call `D.blocker()` first. Pointer events that hit no button go to `G.scene.onDown/onMove/onUp` (`p.x/y` logical, `p.cx/cy` CSS px for raycasts). A 3D object can be made tappable by pushing its `World3D.hudRect(...)` into `G.buttons`.
- Each scene (`js/scenes/*.js`) has `enter(arg) / update(dt) / render() / onDown / onMove / onUp / onPause`, `pausable`, and `this.three = { scene, camera }` built in `enter`. If `update` calls `goto`, return right away (its 3D objects are already disposed). Flow: `TITLE → PREP → COMMUTE → SCHOOL ↔ LESSON … → (종례) HOMEWORK_NOTE → GAME_OVER`. 3D is only for walking scenes (PREP room, COMMUTE, SCHOOL); lessons are 2D (`LESSON` has no `three`).
- `js/world3d.js`: renderer, cached toon materials (`mat`, `basic`), lights, text/emoji sprites, `toHud`/`hudRect`/`pick`, `dispose`. `js/avatar3d.js`: procedural avatar from a `look` (`buildAvatar`, `replaceAvatar`, `buildTeacher`, `buildPuppy`). `js/props3d.js`: buildings, trees, cars, signals, signpost, and the `buildStage`/`aimStage` backdrop used by TITLE/HOMEWORK/GAME_OVER. No external models or images.
- `js/walk3d.js`: `Walk3D` mixin shared by COMMUTE and SCHOOL (`{ ...Walk3D, ... }`): joystick/keys (`stick`, `walkStep`, `tryMove`), `syncAvatar`, `followCamera` (fades `fadeMeshes` that block the head or feet ray), input handlers (tap → `onTap`), `drawJoystick`, `footprints`. Also `w3`, `footBox`, `U3`, `JOY`.
- `js/scenes/school.js`: 1600×1200 school 1st floor (layout simplified from the real plan; class `1학년 N반` from `NEIGHBORHOOD.myClass`). The next `Day.schedule(day)` slot's door is the target (`this.guide` holds the guide path points); other doors only speak. `js/scenes/lesson.js`: `School` progress (`save.todayDay/todayPeriod`, `giveSticker`) and the 2D `LESSON` scene; games live in `LESSON_GAMES`, and `LESSON_KINDS` maps each `kind` to its start/update/render/down/move/up methods (`act(step)` calls them): `quiz` (korean, `math-*`), `paint` (art), `recess`, `lunch`, `music`/`drama` (watch the demo, then repeat it), `tidy` (reuses the lunch drag code, so its items are `foods` and its baskets `cells`), `care` (grows `save.plantStage`, once per day via `plantDay`). 3·4교시 activities and their drawings are in `js/scenes/lesson-group.js` (`LessonGroup` mixin), with data in `js/data/group.js` (also loaded by `tools/guide-lines.mjs`, so keep DOM code out of it). Play modes are in `js/scenes/lesson-play.js` (`LessonPlay` mixin, uses scene `onDown/onMove/onUp`); math data and `makeMathQuiz(unit, level)` are in `js/data/math.js` (choice questions with a `board` kind: expr/story/clock/object/shapes/pattern). A scene may define `toastY()` to move the unlock toast. After 종례 the HOMEWORK scene shows 방과후 영어 / 학원 가기 (`academy`) / 걸어서 집에 가기 (`walk-home`) / 바로 집에 가기 (`go-home` → GAME_OVER); re-entering a day whose 6 slots are done opens it with `{ done: true }`. English is a `quiz` opened as `goto('LESSON', { slot: Day.AFTER_ENGLISH })`, so `this.index` is undefined there: it records `save.englishDay` (once per day) instead of `todayPeriod` and goes back to the HOMEWORK_NOTE chooser. Data and `makeEnglishQuiz` are in `js/data/english.js`. Korean data and `makeKoreanQuiz` are in `js/data/korean.js` (5 levels: 40 batchim, 20 spacing, 40 dictation each; `node tools/korean-review.mjs` writes a table of all 500 for the parent to `design/korean-review.html`; question types `batchim`/`spacing` = choice, `dictation` = ordered cards; `Voice.hasKorean()` / `Speech.has()` decide whether dictation appears).
- Pre-generated audio: `Speech` in `core.js` loads three banks, `public/audio/dictation/` (normal + slow), `public/audio/lines/` (fixed guidance lines, normal only) and `public/audio/english/` (letter names and words, US voice); `Voice.speakAll([...])` plays several clips in a row; `manifest.json` maps text → files. `Voice.speak(text)` plays the file when the exact (emoji-stripped) text exists, else Web Speech. Fixed lines live in `js/data/lines.js` (`LINES`); build every spoken string from it so it matches a file. Math question text stays on the device voice. The files come from the global skill `dev-korean-tts-generator` (edge-tts, no API key). After changing dictation sentences in `korean.js`, regenerate:
  ```bash
  node tools/dictation-lines.mjs
  python ~/.claude/skills/dev-korean-tts-generator/scripts/tool.py --input tools/dictation-lines.json --out public/audio/dictation
  # after changing lines.js, the timetable/homework in day.js, or Korean tips:
  node tools/guide-lines.mjs
  python ~/.claude/skills/dev-korean-tts-generator/scripts/tool.py --input tools/guide-lines.json --out public/audio/lines --no-slow --pause-words 0
  # after changing letters/words in english.js:
  node tools/english-lines.mjs
  python ~/.claude/skills/dev-korean-tts-generator/scripts/tool.py --input tools/english-lines.json --out public/audio/english --voice en-US-JennyNeural --rate=-15% --no-slow --pause-words 0
  ```
  Delete the reported `orphans` afterwards.
  Never call a TTS service at runtime. `Day.schedule(day)` gives the 6 slots with `place` (class/playground/gym/av/cafeteria) and `game`. The order of korean/math/p34 changes by day (`Day.ORDER`, two-week pattern), so find a slot by `id`, never by index.
- Special days: `js/data/special.js` (`SPECIAL_DAYS`, `SPECIAL_GAMES`, spoken lines; no DOM code, also loaded by `tools/guide-lines.mjs`) and `js/scenes/lesson-special.js` (`LessonSpecial` mixin: `spots`, `special` quiz rendering, `ceremony`). `Day.special(day)` is null on ordinary days; on a special day `Day.schedule` swaps the `recess` or `p34` slot (`slot.special`, game `sp-<id>`), and the lesson gives that day's `icon` as the sticker. Balloons/water reuse `recess` (`move: 'up'|'side'`, `toys`), the bookshelf reuses `tidy` (`make`, `baskets`, `unit`). From day 100 GAME_OVER offers free play (day 101+) or `restartTerm()` (keeps stars, stickers, clothes; clears `used` and the plant).
- `js/scenes/calendar.js`: 2D `CALENDAR` (from TITLE) and `Replay`. Replaying one activity of a past day sets `G.replay = { day, home }` and temporarily puts `day` in `G.save.day`; `Store.persist` writes `home` instead, and `goto` to anything but LESSON restores it. Code that records progress must check `G.replay` (see `LESSON.finish`, `updateCare`). During a replay `Fresh` picks already-seen questions. `startFrom(day)` in `homework.js` really moves the day back; `save.maxDay` is the furthest day reached.
- `js/scenes/lesson-recess.js` (`LessonRecess` mixin, `RECESS_GAMES`, `RECESS_KINDS`): the six 중간놀이 games `rc-*`, one per day via `Day.RECESS`, 30 s each, no penalty. The old `recess` kind in `lesson-play.js` only serves 어린이날/물놀이. Draw big things with shapes: a 300 px emoji drawn every frame drops the game to ~8 fps.
- `js/learn-log.js` (`LearnLog`): fills `save.report` (`subj` first-try accuracy, `done` counts, `missed` last 60) from the quiz code; a new quiz type needs a case in `describe`. `js/parent.js` (`ParentPage`, `Backup`): HTML overlay from TITLE behind a multiplication question; set text with `textContent` only, because it shows data from imported files. Every load (localStorage or file) goes through `Store.clean`, so a new save field must be in `defaultSave()` and, unless it is a plain number, handled in `clean`, or it is dropped.
- `public/sw.js` + `js/install.js` (`Install`) + `manifest.webmanifest`: installable and offline. The worker is registered only when `APP_CONFIG.staticSite` (or `?sw=1`), because port 3100 is shared with another game. Shell files are network-first; mp3 files are cache-first once heard (they have hashed names) and answer Range requests with 206. An mp3 that cannot load falls back to the device voice.
- `js/scenes/sticker-book.js`: 2D `STICKER_BOOK`, opened with `goto('STICKER_BOOK', { back, arg })` from TITLE, SCHOOL and GAME_OVER; 닫기 does `goto(back, arg)` (SCHOOL gets `{ at }` to restore position and yaw). It edits `save.stickers` in place: `x === null` means in the box (tray of 15 per page), the 1000×560 sheet coordinates are drawn at `SHEET.k` 0.84, kinds are in `js/data/stickers.js` (use emoji of Unicode 12 or older), array order is drawing order, and old saves may lack `page/size/rot`.
- Points and the store: `save.points` (separate from stars) grows only through `addPoints` (finished lesson, on-time arrival once per `onTimeDay`; never in `G.replay`). `js/data/shop.js` holds the 60 stickers sold (`SHOP_TABS`, no DOM code); their ids start with `#` (`isShopSticker`) and must never be renamed. `js/shop-art.js` draws them (`drawStickerArt(id, size, t)` draws any sticker, emoji or bought) plus the coin. `js/scenes/store.js` is the 2D `STORE`, entered through `STORE_ZONE` in COMMUTE only on the walk home; leaving does `goto('COMMUTE', { home: true, at: 'store' })`. A bought sticker peeled off in the sticker book is deleted after a confirmation.
- Academies: data in `js/data/academy.js` (no DOM code; songs as note strings with `/C /F /G` left-hand chords, `TKD_MOVES`, `BELTS`), shared code in `js/academy.js` (`Academy.finish(id)` gives points once per day per academy; `AcademyStreet` mixin for COMMUTE builds the plaza, its doors and zones), scenes `PIANO`, `ART_ACADEMY`, `TAEKWONDO`. Each opens with `{ from: 'note' }` from the HOMEWORK_NOTE chooser or `{}` from the street, and `Academy.leave` returns there. Piano keys are hit in `onDown`, not as buttons, for multi-touch; `save.piano[id]` is a bit mask of finished steps. `save.tkdCount` rises once per day and never falls; the belt rises only through the test. `buildAvatar(look, { dobok: colors })` dresses the uniform and belt.
- `js/paint.js`: `Paint` (a 1000×580 sheet: paint canvas under a separate line layer; `fill` is bounded by the lines, or by colour on a blank sheet; `mirror` pre-colours and locks the left half) and `PaintDesk` (tools, colours, input on the HUD; shared by 미술 시간 and the art academy). Pages are shape lists in `js/data/art-pages.js` (no DOM code; painter's order, later shapes hide earlier lines; regions must be closed, `tests/art.mjs` checks). `makeArt(day)` rotates colour → mirror → free over the art days. `js/scenes/gallery.js`: `Gallery` keeps up to 24 works per room (`school`, `academy`; `ART_KEYS`) as JPEG data URLs, plus one copy for the child's room wall (`setWall`, shown by PREP `hangArt`), under their own keys (not in `save`, which is rewritten on every star); `Backup` exports them as `art`/`academyArt`/`wallArt`, and a file without `art` leaves the current works alone.
- Lunch foods have `size` (`LUNCH_SIZE`); side dishes stay where they are dropped and can be moved again, and 「잘 먹겠습니다!」 (`lunch-done`) ends it. A grabbed food moves to the end of `foods`, so find it by name, not index.
- In LESSON speak guidance with `this.sayOnce(...)`, not `Voice.speak`: each Korean line is read once per lesson (English letters and words always; the 🔊 button always repeats).
- `js/fresh.js` (`Fresh`): no-repeat question picking for the 100-day semester (`Day.TERM`). `Fresh.pick(kind, list, n, keyOf)` / `Fresh.make(kind, fn, keyOf)` prefer questions not in `save.used[kind]` (oldest first when exhausted); `Fresh.commit()` runs only when a lesson finishes. `Day.level(day)` (1–5, one per 20 days) drives math, Korean and English, `Day.difficulty(day)` (1–3, derived from level) drives everything else.
- `js/guide.js` (`Guide`, `GUIDE_DEMOS`) + `js/data/guide.js` (`GUIDES`, also loaded by `tools/guide-lines.mjs`, so no DOM code): first-time how-to overlay by the puppy. A scene starts an activity through `Guide.first(id, done)` (calls `done` at once if already in `save.guides`) and returns the id for the ⏸ 「방법 보기」 button from `guideId()`. While `G.guide` is set the loop calls the scene's `update(0)`; scenes whose camera must move set `guideLive: true`. Lesson guide ids are the `LESSON_GAMES` keys, so a new game needs a `GUIDES` entry.
- All classic scripts share one global scope, so a top-level `const` name must be unique across `public/js` (a clash stops the whole file from loading, and `node --check` does not catch it).
- `js/wardrobe.js`: outfit parts, unlock thresholds and the day's recommended outfit (bonus star only, never enforced; a shoe's `as` counts as another shoe). `colorOf(look, cat)` gives the chosen or original colour (`topColor`/`bottomColor`/`shoesColor`, `'auto'` = original, reset when the item changes). Hair reaches radius 0.6 and covering hats (`cover: true`) start at 0.64; `buildHair` lowers buns and tails under them, so a new hat or hairstyle must keep to that (`tests/wardrobe.mjs` checks). Outfit cards are 3D snapshots (`World3D.snapshot`), one per frame. `js/day.js`: per-day rules (weekday `day % 5` with 1=Mon…0=Fri, weather, difficulty, timetable, required items, homework sentence). The item named at 종례 (`classItem(day + 1)`, 4 per weekday rotating weekly, special days in `SPECIAL_DAY_ITEMS`) is next morning's `notedItem(day)` and must go in the bag. Keep both in sync with `design/plan.md`.
- `js/scenes/commute.js`: rules run on a 2400×1800 plane in px; 3D draws it at 1 unit = 20 px (`w3(x, y, h)`, north = −Z). Collision is AABB on a 48×24 foot box against `walls` and `roadBlocks`; crosswalk entry is refused while the pedestrian light is red (cycle 8 s: red 3 s, green 5 s; the first time each day a signal holds red until the child stands at that crosswalk, then counts `SIGNAL_WAIT` 5 s, see `updateWait`). Movement is relative to camera `yaw` (joystick or arrow keys; drag elsewhere rotates). Arrival triggers are `SIDE_GATE_ZONE` (then a look-left/right check) and `MAIN_GATE_ZONE`. Besides the main sidewalk there is a trail (`routeTrail`) that goes around between 101동 and 103동 and joins at crosswalk A. `goto('COMMUTE', { home: true })` is the walk home: pick a gate (`mode: 'gate'`), camera yaw π, ends at `HOME_ZONE`, where the parent greets the child (`finish(text, reply)`) → GAME_OVER. Going to school starts with `mode: 'leave'`, a 3.8 s scene of leaving the door that any press, joystick or arrow key skips (`endLeave()`); the first-time guide opens after it, so tests must skip it or wait for `mode === 'walk'`. `camShape()` keeps the camera close and low near `START` and blends back to the shared `CAM_DIST`/`CAM_HEIGHT`; signs in `nearSigns` shrink when the camera passes right in front of them. On the way to school `updateClock` counts `SCHOOL_TIME` (180 s, only in `walk`/`ride`); at zero the child goes to school with `G.dayLog.onTime = false`, no star loss.
- `js/playground.js` (`Playground` mixin for COMMUTE): both playgrounds (`PLAYGROUNDS`; home one west of the trail, big one behind the store), all rides and the 8 friends. Touching a zone in `RIDES` starts `mode: 'ride'` (`updateRide`/`poseRide` by `kind`), a press or a fresh joystick push ends it, and `rideLock` stops an instant re-ride. A new ride needs an unblocked `exit` outside other zones (`tests/park.mjs` checks). Static groups and friends go through `World3D.bake` (one vertex-coloured mesh) to keep draw calls under 600. Also `holdUmbrella`, `buildSnowman`.
- `js/data/hints.js` (`TeacherHint`): the teacher's text bubble (no voice) from the 2nd miss on one question (`missN`, method) and the 3rd (fuller explanation); drawn by `LESSON.drawHint`. A new question type or board kind needs a method there.
- `js/art.js`: 2D HUD icons (`drawItemIcon`, `drawPedIcon`); its old 2D `drawKid`/room drawings are no longer used.
- `js/data/neighborhood.js`: the only place with place names. They are pseudonyms on purpose; never put the real home building, school or road names in game code or docs. `design/maps/*.jpg` are real map captures: keep them out of any public repo.
