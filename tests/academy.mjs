// 학원 세 곳: 상가까지 걷기, 종례에서 고르기, 피아노·미술·태권도. 저장 값과 시작 자리만 t.js로 넣고 나머지는 실제 입력.
// 실행: ONLY=walk|menu|piano|art|tkd|belt (PHONE=1이면 휴대폰 터치, walk은 혼자 돌린다)
//   node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/academy.mjs --url http://localhost:3100 --out test-results/academy
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
const want = (n) => !ONLY || ONLY === n;
const P = 'G.scene.player';
const SAVED = 'JSON.parse(localStorage.getItem(SAVE_KEY))';
const scr = (t, x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
async function press(t, x, y) {
  const p = await scr(t, x, y);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
}
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 8000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await press(t, b.x, b.y);
  await sleep(120);
}
async function ev(t, kind, p) {
  if (PHONE) await t.cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind], touchPoints: kind === 'up' ? [] : [{ x: p.x, y: p.y, id: 1 }] });
  else await t.cdp.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[kind], x: p.x, y: p.y, button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: 1 });
}
async function drag(t, x1, y1, x2, y2) {
  const a = await scr(t, x1, y1);
  const b = await scr(t, x2, y2);
  await ev(t, 'down', a);
  for (let i = 1; i <= 8; i++) {
    await ev(t, 'move', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 });
    await sleep(16);
  }
  await ev(t, 'up', b);
  await sleep(150);
}
const DIR = { up: ['ArrowUp', 0, -105], down: ['ArrowDown', 0, 105], left: ['ArrowLeft', -105, 0], right: ['ArrowRight', 105, 0] };
async function walk(t, dir, cond, timeout = 20000) {
  const [code, dx, dy] = DIR[dir];
  if (PHONE) {
    await ev(t, 'down', await scr(t, 175, 535));
    await ev(t, 'move', await scr(t, 175 + dx, 535 + dy));
  } else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code });
  try { await t.waitFor(cond, { timeout, interval: 20 }); } finally {
    if (PHONE) await ev(t, 'up', {});
    else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code });
  }
  await sleep(60);
}
const FIT = "G.buttons.every((a, i) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 1280 && a.y + a.h <= 720 && G.buttons.every((b, j) => i === j || [a, b].some(k => ['__blocker', 'teacher-speak'].includes(k.key)) || !U.overlap(a, b)))";

export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const SEEN = "(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)";
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.academy.pianoHello)", { timeout: 20000 });

  if (want('menu')) {
    await t.step('자료와 안내, 종례에서 학원 고르기', async () => {
      await t.check('노래 12곡, 음성 있음', "SONGS.length === 12 && SONGS.every(s => Speech.has(s.name)) && PIANO_STEPS.every(s => Speech.has(s.ask)) && TKD_MOVES.every(m => Speech.has(m.say))");
      await t.check('띠 기준 0·4·12·24·40', "BELTS.map(b => b.need).join() === '0,4,12,24,40'");
      for (const [id, scene] of [['piano', 'PIANO'], ['artroom', 'ART_ACADEMY'], ['tkd', 'TAEKWONDO']]) {
        await t.js(`(G.guide = null, goto('${scene}', {}), true)`);
        await t.check(id + ' 첫 안내', `G.guide && G.guide.id === '${id}'`);
        await sleep(300);
        await t.shot(`${tag}guide-${id}`, id);
        await tap(t, 'guide-next');
        await tap(t, 'guide-next');
        await t.check(id + ' 안내 뒤 인사 음성', '!G.guide && Speech.last.text === G.scene.msg');
      }
      await t.js(SEEN);
      await t.js("(goto('HOMEWORK_NOTE', { done: true }), true)");
      await sleep(300);
      await t.check('네 가지 길이 겹치지 않음', `G.buttons.length >= 4 && ${FIT}`);
      await t.shot(tag + 'choose', '종례 뒤 고르기');
      for (const [id, scene] of [['piano', 'PIANO'], ['art', 'ART_ACADEMY'], ['tkd', 'TAEKWONDO']]) {
        await tap(t, 'academy');
        if (id === 'piano') await t.shot(tag + 'which', '어느 학원');
        await tap(t, 'academy-' + id);
        await t.check(id + ' 들어감', `G.state === '${scene}' && ${FIT}`);
        await sleep(400);
        await t.shot(`${tag}${id}-menu`, id);
        await tap(t, 'academy-leave');
        await t.check(id + ' 나오면 종례 화면', "G.state === 'HOMEWORK_NOTE' && G.scene.choose");
      }
      await tap(t, 'academy');
      await tap(t, 'academy-back');
      await t.check('돌아가기', "G.buttons.some(b => b.key === 'go-home')");
      // 이상한 저장 값
      await t.check('잘못된 저장 값을 걸러 냄', "(() => { const d = Store.clean({ ...G.save, tkdBelt: 99, tkdCount: -3, piano: { star: 999, nope: 3, bell: 'x' } }); return d.tkdBelt === 4 && d.tkdCount === 0 && d.piano.star === 31 && !('nope' in d.piano) && !d.piano.bell; })()");
    });
  }
  await t.js(SEEN);

  if (want('walk')) {
    await t.step('걸어서 상가에', async () => {
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), Object.assign(G.scene.player, { x: 2150, y: 1185 }), G.scene.yaw = -Math.PI / 2, G.scene.followCamera(1), true)");
      await sleep(400);
      await t.shot(tag + 'plaza-morning', '아침 상가');
      await walk(t, 'up', 'Speech.last && Speech.last.text === LINES.academy.later', 6000);
      await t.check('아침에는 안 들어감', "G.state === 'COMMUTE' && G.scene.mode === 'walk'");
      await t.js("(goto('COMMUTE', { home: true }), true)");
      await sleep(300);
      await t.shot(tag + 'gate', '교문 고르기');
      await tap(t, 'gate-main');
      await t.js(`(Object.assign(${P}, { x: 1840, y: 1062 }), G.scene.yaw = -Math.PI / 2, G.scene.followCamera(1), true)`);
      await sleep(400);
      await t.shot(tag + 'plaza-far', '편의점 앞에서 본 상가');
      await walk(t, 'up', `${P}.x >= 2130`);
      await t.js('(G.scene.yaw = Math.PI, G.scene.followCamera(1), true)');
      for (const [id, scene, y] of [['piano', 'PIANO', 1185], ['art', 'ART_ACADEMY', 1335], ['tkd', 'TAEKWONDO', 1485]]) {
        await walk(t, 'up', `${P}.y >= ${y - 12}`);
        await t.js('(G.scene.yaw = -Math.PI / 2, G.scene.followCamera(1), true)');
        await sleep(300);
        await t.shot(`${tag}door-${id}`, id + ' 문 앞');
        await walk(t, 'up', `G.state === '${scene}'`, 6000);
        await t.check(id + ' 문으로 들어감', 'true');
        await tap(t, 'academy-leave');
        await sleep(300);
        await t.check(id + ' 나오면 그 문 앞', `G.state === 'COMMUTE' && G.scene.home && G.scene.mode === 'walk' && ${P}.y === ${y} && !G.scene.isBlocked(footBox(${P}.x, ${P}.y))`);
        await t.shot(`${tag}out-${id}`, id + ' 나온 뒤');
        await t.js(`(Object.assign(${P}, { x: 2130 }), G.scene.yaw = Math.PI, G.scene.followCamera(1), true)`);
      }
      const calls = await t.js('World3D.renderer.info.render.calls');
      await t.check(`그리기 호출 ${calls}회`, String(calls < 600));
      // 상가에서 큰길까지 막힌 곳 없이 돌아갈 수 있음
      await t.js('(G.scene.yaw = 0, G.scene.followCamera(1), true)');
      await walk(t, 'up', `${P}.y <= 1066`);
      await t.check('큰길로 나옴', "G.state === 'COMMUTE'");
      await t.check('나무·친구가 상가 앞마당과 건물에 안 걸림', "(() => { for (let x = 2110; x <= 2200; x += 20) for (let y = 1110; y <= 1540; y += 20) if (G.scene.isBlocked(footBox(x, y))) return false; return true; })()");
    });
  }

  const key = (m) => t.js(`(() => { const k = G.scene.keys().find(k => k.m === ${m}); return { x: k.x + k.w / 2, y: k.y + k.h - 30 }; })()`);
  if (want('piano')) {
    await t.step('피아노: 고르기와 1단계', async () => {
      await t.js("(goto('PIANO', { from: 'note' }), G.save.points = 0, true)");
      await tap(t, 'song-star');
      await sleep(200);
      await t.shot(tag + 'steps', '단계 고르기');
      await tap(t, 'step-1');
      const wrong = await key(64);
      await press(t, wrong.x, wrong.y);
      await sleep(60);
      await t.check('틀려도 그대로', 'G.scene.i === 0 && G.scene.miss === 1');
      const n = await t.js('G.scene.notes.length');
      for (let i = 0; i < n; i++) {
        const k = await key(await t.js('G.scene.notes[G.scene.i].m'));
        await press(t, k.x, k.y);
        await t.waitFor(`G.scene.i === ${i + 1}`, { timeout: 3000, interval: 10 });
        if (i === 9) await t.shot(tag + 'step1', '1단계');
      }
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await sleep(300);
      await t.check('마침: 포인트 10, 저장', `G.save.points === 10 && ${SAVED}.piano.star === 1 && ${SAVED}.pianoDay === G.save.day`);
      await t.shot(tag + 'result', '1단계 끝');
    });
    await t.step('들어 보기 · 2·3단계', async () => {
      await tap(t, 'piano-next');
      await t.check('2단계', 'G.scene.step === 2');
      await tap(t, 'piano-demo');
      await t.waitFor('G.scene.demo && G.scene.demo.i >= 4', { timeout: 6000 });
      await t.shot(tag + 'demo', '들어 보기');
      await tap(t, 'piano-demo');
      const w = await key(76);
      await press(t, w.x, w.y);
      await press(t, w.x, w.y);
      await sleep(250);
      await t.check('두 번 틀리면 건반이 알려 줌', "G.scene.miss === 2 && G.scene.i === 0");
      await t.shot(tag + 'step2', '2단계');
      await t.js("(G.scene.start(SONGS.find(s => s.id === 'silent'), 3), true)");
      await sleep(200);
      await t.shot(tag + 'step3', '3단계 오선');
      await t.js("(G.scene.i = 16, true)");
      await sleep(200);
      await t.shot(tag + 'step3b', '오선 높은 음');
    });
    await t.step('박자', async () => {
      await t.js("(G.scene.start(SONGS.find(s => s.id === 'plane'), 4), true)");
      const k = await key(67);
      // 화면 안에서 때를 맞추고 누르기는 실제 입력
      let shot = false;
      for (let i = 0; i < 26; i++) {
        await t.waitFor(`G.scene.clock >= G.scene.notes[${i}].at * G.scene.beat - 0.08`, { timeout: 9000, interval: 8 });
        await press(t, k.x, k.y);
        if (i === 6 && !shot) { shot = true; await t.shot(tag + 'step4', '박자'); }
      }
      await t.waitFor("G.scene.mode === 'result'", { timeout: 5000 });
      const hits = await t.js('G.scene.hits');
      await t.check(`${hits}/26번 맞음, 단계 저장`, 'G.scene.hits >= 18 && (G.save.piano.plane & 8) === 8');
      await t.check('포인트는 하루 한 번', 'G.save.points === 10');
      await t.js("(G.scene.start(SONGS.find(s => s.id === 'plane'), 4), G.scene.clock = 60, true)");
      await t.waitFor("G.scene.mode === 'result'", { timeout: 5000 });
      await t.check('안 누르면 다시 해 보기', 'G.scene.result.half && Speech.last.text === LINES.academy.pianoAgain');
    });
    await t.step('왼손 반주 (두 손가락) · 마음대로', async () => {
      await t.js("(G.scene.start(SONGS.find(s => s.id === 'birthday'), 5), true)");
      await t.check('건반이 노래에 맞게', 'G.scene.keys().length > 7 && G.scene.keys().every(k => k.x >= 330 && k.x + k.w <= 1261)');
      for (let i = 0; i < 25; i++) {
        const n = await t.js(`G.scene.notes[${i}]`);
        const k = await key(n.m);
        const a = await scr(t, k.x, k.y);
        if (n.ch) {
          const q = await t.js(`(() => { const r = G.scene.padRects().find(r => r.id === '${n.ch}'); return { x: r.x + 100, y: r.y + 50 }; })()`);
          const b = await scr(t, q.x, q.y);
          if (PHONE) {
            await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 1 }, { x: b.x, y: b.y, id: 2 }] });
            await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          } else { await t.clickAt(b.x, b.y); await t.clickAt(a.x, a.y); }
        } else await press(t, k.x, k.y);
        await t.waitFor(`G.scene.i === ${i + 1}`, { timeout: 3000, interval: 10 });
        if (i === 6) await t.shot(tag + 'step5', '왼손 반주');
      }
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await t.check('5단계 저장', '(G.save.piano.birthday & 16) === 16');
      await tap(t, 'piano-list');
      await sleep(200);
      await t.shot(tag + 'songs', '노래 목록');
      await tap(t, 'piano-free');
      const a = await key(60);
      const b = await key(79);
      await drag(t, a.x, a.y, b.x, b.y);
      await t.check('미끄러뜨려 치기', 'G.scene.played >= 5');
      const bk = await t.js('(() => { const k = G.scene.keys().find(k => k.m === 66); return { x: k.x + k.w / 2, y: k.y + 60 }; })()');
      await press(t, bk.x, bk.y);
      await sleep(60);
      await t.check('검은건반', 'G.scene.last === 66');
      for (const m of [60, 64, 67, 72]) { const k = await key(m); await press(t, k.x, k.y); }
      await sleep(80);
      await t.shot(tag + 'free', '마음대로 치기');
      await tap(t, 'piano-finish');
      await t.check('마침', "G.scene.mode === 'result' && G.scene.result.free");
    });
  }

  if (want('art')) {
    await t.step('미술 학원', async () => {
      await t.js("(goto('ART_ACADEMY', { from: 'note' }), G.save.points = 0, true)");
      await sleep(600);
      await t.check('빈 종이 + 밑그림 12장 + 전시실', `G.buttons.filter(b => b.key.startsWith('page-')).length === 13 && ${FIT}`);
      await t.shot(tag + 'menu', '종이 고르기');
      await tap(t, 'page-' + (await t.js('ART_PAGES[0].id')));
      await tap(t, 'paint-done');
      await t.check('빈 그림은 안 됨', "G.scene.mode === 'paint' && Gallery.all('academy').length === 0");
      const spot = await t.js('({ x: PAPER.x + PAPER.w * 0.5, y: PAPER.y + PAPER.h * 0.5 })');
      await press(t, spot.x, spot.y);
      await press(t, spot.x - 150, spot.y - 120);
      await sleep(200);
      await t.check('칠해짐', 'Paint.touched >= 1');
      await t.shot(tag + 'paint', '밑그림 색칠');
      await tap(t, 'art-quit');
      await t.check('그만하기 전에 물음', "G.scene.mode === 'paint' && G.scene.sure && Speech.last.text === LINES.academy.artQuit");
      await tap(t, 'paint-done');
      await sleep(400);
      await t.check('전시실에 걸림, 포인트 10, 학교 작품과 따로', "Gallery.all('academy').length === 1 && Gallery.all().length === 0 && G.save.points === 10 && G.save.artDay === G.save.day");
      await tap(t, 'art-wall');
      await t.check('내 방에 걸림', "Gallery.wall().img === Gallery.all('academy')[0].img");
      await t.shot(tag + 'done', '다 그림');
      await tap(t, 'art-more');
      await tap(t, 'page-free');
      await drag(t, spot.x - 200, spot.y, spot.x + 200, spot.y - 60);
      await drag(t, spot.x + 200, spot.y + 80, spot.x - 200, spot.y + 60);
      await t.check('빈 종이에 그림', 'Paint.touched === 2');
      await t.shot(tag + 'free', '마음대로 그리기');
      await tap(t, 'paint-done');
      await t.check('두 번째는 포인트 없음', "G.save.points === 10 && Gallery.all('academy').length === 2");
      await tap(t, 'art-more');
      await tap(t, 'art-show');
      await sleep(300);
      await t.check('전시실', "G.state === 'GALLERY' && G.scene.items.length === 2");
      await tap(t, 'art-0');
      await sleep(150);
      await t.shot(tag + 'show', '전시실에서 크게');
      await tap(t, 'art-wall');
      await t.check('다른 그림으로 바꿔 걺', "Gallery.wall().img === Gallery.all('academy')[1].img");
      await tap(t, 'art-small');
      await tap(t, 'gallery-close');
      await t.check('학원으로', "G.state === 'ART_ACADEMY' && G.scene.from === 'note'");
      const file = await t.js('Backup.text()');
      await t.reload();
      await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 20000 });
      await t.js("(goto('PREP'), true)");
      await t.waitFor('!!G.scene.wallArt', { timeout: 8000 });
      await sleep(500);
      await t.shot(tag + 'room', '내 방 벽');
      await t.js(`(window.f = ${JSON.stringify(file)}, Gallery.replace([], 'academy'), Gallery.setWall(null), goto('TITLE'), Backup.apply(Backup.parse(f), true, Backup.parseArt(f)), true)`);
      await t.check('진도 파일로 전시실과 벽 그림이 돌아옴', "Gallery.all('academy').length === 2 && !!Gallery.wall()");
      await t.js('(window.u = Backup.undo(), window.ua = Backup.undoArt(), Backup.apply(u, false, ua), true)');
      await t.check('되돌리기', "Gallery.all('academy').length === 0 && Gallery.wall() === null");
    });
  }

  if (want('tkd') || want('belt')) {
    const form = async (shot) => {
      await t.waitFor("G.scene.mode === 'input'", { timeout: 20000 });
      const n = await t.js('G.scene.form.length');
      for (let i = 0; i < n; i++) {
        await tap(t, 'move-' + (await t.js(`TKD_MOVES[G.scene.form[${i}]].id`)));
        if (shot && !i) await t.shot(tag + 'input', '따라 하기');
      }
    };
    if (want('tkd')) await t.step('태권도: 연습', async () => {
      await t.js("(goto('TAEKWONDO', { from: 'note' }), G.save.points = 0, true)");
      await sleep(500);
      await t.check('처음은 흰띠, 심사 단추 없음', "G.save.tkdBelt === 0 && !G.buttons.some(b => b.key === 'tkd-test')");
      await t.shot(tag + 'tkd-menu', '띠 보기');
      await tap(t, 'tkd-practice');
      await t.waitFor('G.scene.demoI === 0', { timeout: 5000 });
      await sleep(250);
      await t.shot(tag + 'demo', '사범님 시범');
      await t.waitFor("G.scene.mode === 'input'", { timeout: 15000 });
      const bad = await t.js('TKD_MOVES[[0, 1, 2, 3].find(m => m !== G.scene.form[0])].id');
      await tap(t, 'move-' + bad);
      await t.check('틀리면 다시 보여 줌', "G.scene.wrong === 1");
      await t.waitFor("G.scene.mode === 'demo'", { timeout: 3000 });
      await form(true);
      await t.waitFor('G.scene.round === 1', { timeout: 4000 });
      await form();
      await t.waitFor('G.scene.round === 2', { timeout: 4000 });
      await form();
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await sleep(300);
      await t.check('연습 1번, 포인트 10, 저장', `G.save.tkdCount === 1 && G.save.points === 10 && ${SAVED}.tkdCount === 1`);
      await t.shot(tag + 'tkd-result', '연습 성공');
    });
    if (want('belt')) await t.step('하루 한 번만 셈 · 승급 심사', async () => {
      await t.js("(G.save.tkdDay = G.save.day, G.save.tkdCount = 1, G.save.points = 10, goto('TAEKWONDO', { from: 'note' }), true)");
      await t.js('(G.scene.start(false), G.scene.round = 2, true)');
      await form();
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await t.check('같은 날 두 번째는 안 셈', 'G.save.tkdCount === 1 && G.save.points === 10');
      await tap(t, 'tkd-menu');
      await t.js('(G.save.tkdCount = 4, true)');
      await sleep(200);
      await t.shot(tag + 'tkd-ready', '심사 볼 수 있음');
      await tap(t, 'tkd-test');
      for (let k = 0; k < 3; k++) {
        await t.waitFor("G.scene.mode === 'input'", { timeout: 20000 });
        await tap(t, 'move-' + (await t.js('TKD_MOVES[[0, 1, 2, 3].find(m => m !== G.scene.form[0])].id')));
      }
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await t.check('세 번 틀리면 다시 도전, 줄지 않음', 'G.scene.result.failed && G.save.tkdBelt === 0 && G.save.tkdCount === 4');
      await tap(t, 'tkd-again');
      await form();
      await t.waitFor("G.scene.mode === 'result'", { timeout: 4000 });
      await sleep(600);
      await t.check('노란띠', `G.save.tkdBelt === 1 && ${SAVED}.tkdBelt === 1 && Speech.last.text === LINES.academy.belt.yellow`);
      await t.shot(tag + 'belt', '노란띠가 됨');
    });
    if (want('tkd')) await t.step('띠마다 · 동작마다', async () => {
      await t.js("(G.save.tkdBelt = 4, G.save.tkdCount = 41, goto('TAEKWONDO', {}), true)");
      await sleep(400);
      await t.check('품띠 뒤에는 심사 없음', "!G.buttons.some(b => b.key === 'tkd-test')");
      await t.shot(tag + 'poom', '품띠');
      await t.js("(G.scene.start(false), G.scene.form = [0, 1], G.scene.mode = 'input', G.scene.i = 0, true)");
      await sleep(100);
      await t.check('동작 8개 단추', `G.buttons.filter(b => b.key.startsWith('move-')).length === 8 && ${FIT}`);
      for (let m = 0; m < 8; m++) {
        await t.js(`(G.scene.act(G.scene.kid, ${m}), G.scene.act(G.scene.master, ${m}), true)`);
        await sleep(200);
        await t.shot(`${tag}pose-${m}`, '동작 ' + m);
        await sleep(700);
      }
    });
  }
};
