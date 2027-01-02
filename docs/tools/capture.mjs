// 설명서(README, docs/index.html)용 화면 캡처. 하루 순서대로 12장.
// 실행: npm start 뒤에
//   node ~/.claude/skills/dev-webgame-documentation/scripts/tool.mjs capture docs/tools/capture.mjs --url http://localhost:3100 --project .
// 장면은 바로 열고(하루를 다 하면 오래 걸린다), 그 안에서는 실제 클릭·끌기로 한다. 이름은 기본값 「친구」, 동네·학교 이름은 가명.
import { stroke, writeCells } from '../../tests/write-helper.mjs';

export default async (t) => {
  await t.setColorScheme('light');
  await t.setDevice('1280x720');
  await t.goto();
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.greet.wake[0])";
  await t.waitFor(ready, { timeout: 20000 });
  const js = (code) => t.js(`((() => { ${code} })(), true)`);
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 10000 });
    const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    await (t.device && t.device.touch ? t.tapAt(p.x, p.y) : t.clickAt(p.x, p.y));
    await t.sleep(250);
  };
  const drag = (a, b) => stroke(t, Array.from({ length: 10 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 9, a[1] + ((b[1] - a[1]) * i) / 9]));
  const shot = async (name, text) => {
    await js('G.toast = null;');
    await t.sleep(80);
    await t.shot(name, text);
  };
  // 예시로 쓸 하루: 8일째(수요일, 맑음). 처음 안내는 본 것으로, 인사는 하나만 찍는다
  const setup = () => js(`
    Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; });
    Object.assign(G.save, { day: 8, maxDay: 8, points: 128, moodDay: 8, mood: 76, greetDay: 8, greetBits: 127 - GREET_BIT.leave, onTimeDay: 0 });
    G.save.stickers = []; G.save.show = {};
    const soft = ['#ff8787', '#ffd43b', '#8ce99a', '#74c0fc', '#b197fc', '#ffc078', '#faa2c1', '#a5d8ff'];
    for (const i of [0, 1, 2, 3, 4, 6, 7]) {
      Paint.open(ART_PAGES[i], false);
      for (let k = 0; k < 60; k++) Paint.fill({ x: 20 + ((k * 397) % 960), y: 20 + ((k * 211) % 540) }, soft[(k + i * 3) % soft.length]);
      G.save.day = i + 1;
      Gallery.add(ART_PAGES[i].name, Paint.toImage(), i < 4 ? 'school' : 'academy');
    }
    Paint.close();
    G.save.day = 8;
    ['🦋', '🌈', '🐰', '🌻', '🐬', '🎈'].forEach((id, i) => STICKERS.includes(id) && G.save.stickers.push({ id, x: 140 + i * 145, y: 190 + (i % 2) * 170, page: 0, size: 2, rot: 0 }));
    const all = Show.all();
    Show.hang(all[0], 'room-0'); Show.hang('a:' + Gallery.all('academy')[0].id, 'room-1'); Show.hang('a:' + Gallery.all('academy')[1].id, 'kitchen-0');
    Store.persist();`);
  await setup();

  // 1) 첫 화면
  await js("goto('TITLE');");
  await t.sleep(900);
  await shot('title', '첫 화면. 「학교 가기」를 누르면 하루가 시작돼요');

  // 2) 아침밥
  await js("Object.assign(G.save, { morningDay: 8, morningAt: 2, morningBits: 3, clockDay: 8, clockT: 30 }); goto('MORNING');");
  await press('meal-toast');
  await press('jam-' + (await t.js("SPREADS.find(s => s.name.includes('딸기')).id")));
  for (let k = 0; k < 14; k++) {
    const s = await t.js("G.scene.ph === 'spread' && G.scene.spots.find(s => s.v < 1)");
    if (!s) break;
    if (k === 2) await shot('breakfast', '아침밥. 빵에 잼을 직접 발라 먹어요');
    await stroke(t, Array.from({ length: 12 }, (_, i) => [s.x - 50 + i * 9, s.y + (i % 2 ? 45 : -35)]));
  }

  // 3) 내 방에서 등교 준비: 알림장 → 옷 입기
  await js("Object.assign(G.save, { morningAt: 6 }); goto('PREP');");
  await press('note-open');
  await press('note-close');
  await t.waitFor("G.scene.step === 'dress'");
  await t.sleep(1500);
  await shot('prep', '등교 준비. 날씨에 맞는 옷을 고르고 가방을 챙겨요');

  // 4) 인사
  await js("goto('COMMUTE');");
  await press('greet');
  await t.sleep(950);
  await shot('greet', '집을 나서며 인사. 단추를 누르면 아이가 꾸벅 인사해요');

  // 5) 횡단보도에서 기다리기 (도착한 자리에 서서 본다)
  await js("G.scene.mode === 'leave' && G.scene.endLeave(); const c = G.scene.crosswalks[0], p = G.scene.player; Object.assign(p, { x: c.x + c.w / 2 + 40, y: 1046, face: Math.PI }); G.scene.buddy = { x: p.x - 50, y: p.y + 20 }; G.scene.yaw = 0; G.scene.followCamera(1);");
  await t.sleep(1700);
  await js('G.scene.buddySay = null; G.scene.dragTipT = 0;');
  await shot('crosswalk', '횡단보도. 초록불이 될 때까지 멈춰서 기다려요');

  // 6) 놀이터: 그네
  await js("Object.assign(G.scene.player, { x: 1890, y: 1444 }); G.scene.buddy = { x: 1940, y: 1460 }; G.scene.rideLock = null; G.scene.followCamera(1);");
  await t.waitFor("G.scene.mode === 'ride'", { timeout: 8000 });
  await t.waitFor('!G.scene.ride || G.scene.ride.t > 3.2', { timeout: 8000, interval: 15 });
  await shot('playground', '편의점 뒤 큰 놀이터. 친구들과 그네와 미끄럼틀을 타요');

  // 7) 손으로 쓰기
  await js("goto('LESSON', { slot: { id: 'x', label: '1교시', name: '수학', sub: '', place: 'class', game: 'math-calc', icon: '' } });");
  await press('lesson-start');
  await press('opt-' + (await t.js('G.scene.quiz[0].answer')));
  await press('quiz-next');
  await t.waitFor('!!G.scene.pad');
  await writeCells(t);
  await t.sleep(150);
  await shot('write', '수학 시간. 답을 손으로 써요. 벽에는 내가 그린 그림이 걸려요');

  // 8) 교실 정리
  await js("window.__n = tidyCounts; tidyCounts = () => [3, 2, 3]; goto('LESSON', { slot: { id: 'x', label: '3교시', name: '바른 생활', sub: '', place: 'class', game: 'tidy', icon: '' } }); G.scene.start(); tidyCounts = window.__n;");
  for (let i = 0; i < 4; i++) {
    const m = await t.js('(() => { const f = G.scene.foods.find(f => !f.placed); const c = G.scene.cells.find(c => c.cat === f.cat); return [[f.x + 60, f.y + 60], [c.x + c.w / 2, c.y + c.h / 2]]; })()');
    await drag(...m);
    await t.sleep(120);
  }
  await t.sleep(1200);
  await shot('tidy', '바른 생활 시간. 학용품과 책을 제자리에 정리해요');

  // 9) 급식: 담고 먹기
  await js("goto('LESSON', { slot: { ...Day.schedule(8).find(s => s.id === 'lunch') } }); G.scene.start();");
  const n = await t.js('G.scene.foods.length');
  for (let i = 0, sides = 0; i < n; i++) {
    const m = await t.js("(() => { const f = G.scene.foods.find(f => !f.placed); const c = G.scene.cells.find(c => c.cat === f.cat); return { a: [f.x + 75, f.y + 75], b: [c.x + c.w / 2, c.y + c.h / 2], side: f.cat === 'side' }; })()");
    if (m.side) m.b[0] = 430 + sides++ * 140;
    await drag(m.a, m.b);
  }
  await press('lunch-done');
  await t.waitFor("G.scene.meal === 'eat' && !!G.scene.mouth");
  await t.sleep(700);
  await shot('lunch', '급식 시간. 식판에 담고 골고루 먹어요');

  // 10) 태권도 학원
  await js("goto('TAEKWONDO', { from: 'note' });");
  await t.sleep(900);
  await shot('academy', '태권도 학원. 피아노와 미술 학원도 있어요');

  // 11) 내 작품
  await js("goto('GALLERY', { back: 'TITLE', place: 'room' });");
  await t.sleep(400);
  await shot('my-art', '내 작품. 그림을 어디에 걸지 고르고, 휴지통에 버릴 수도 있어요');

  // 12) 휴대폰: 등굣길
  await t.setDevice({ width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true });
  await t.reload();
  await t.waitFor(ready, { timeout: 20000 });
  await js("goto('COMMUTE'); G.scene.endLeave(); G.scene.buddySay = null;");
  await t.sleep(900);
  await js('G.scene.buddySay = null; G.scene.dragTipT = 0;');
  await shot('walk-phone', '휴대폰 화면. 왼쪽 조이스틱으로 걸어요');
};
