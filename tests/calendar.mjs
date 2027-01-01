// 달력: 지나간 날 활동만 다시 하기, 그날부터 다시 하기. 날짜·진행·나온 문제 기록이 지켜지는지 확인한다. PHONE=1이면 휴대폰 터치
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/calendar.mjs --url http://localhost:3100 --out test-results/calendar
import { skipMorning } from './morning-helper.mjs';
import { doGroup } from './group-play.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function toScreen(t, x, y) {
  const v = await t.js('({ s: view.scale, ox: view.ox, oy: view.oy })');
  return { x: v.ox + x * v.s, y: v.oy + y * v.s };
}
async function clickL(t, x, y) {
  const p = await toScreen(t, x, y);
  if (t.device && t.device.touch) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
async function mouse(t, type, p) {
  await t.cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
}
async function touch(t, type, p) {
  await t.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y, radiusX: 4, radiusY: 4, force: 1, id: 1 }] });
}
async function dragL(t, from, to, { hold = 0, steps = 8 } = {}) {
  const a = await toScreen(t, from.x, from.y);
  const b = await toScreen(t, to.x, to.y);
  if (t.device && t.device.touch) {
    await touch(t, 'touchStart', a);
    for (let i = 1; i <= steps; i++) {
      await touch(t, 'touchMove', { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
      await sleep(16);
    }
    if (hold) await sleep(hold);
    await touch(t, 'touchEnd', b);
    await sleep(100);
    return;
  }
  await mouse(t, 'mouseMoved', a);
  await mouse(t, 'mousePressed', a);
  for (let i = 1; i <= steps; i++) {
    await mouse(t, 'mouseMoved', { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
    await sleep(16);
  }
  if (hold) await sleep(hold);
  await mouse(t, 'mouseReleased', b);
  await sleep(100);
}
/** 화면에 그려진 버튼(key)의 가운데를 누른다 (위치만 읽음) */
async function tapButton(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await clickL(t, b.x, b.y);
}

const { PHONE } = process.env;
const saved = "JSON.parse(localStorage.getItem(SAVE_KEY))";

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.calendar.start)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  const idx = (day, id) => t.js(`Day.schedule(${day}).findIndex(s => s.id === '${id}')`); // 날마다 순서가 다르다

  await t.step('예전 저장 불러오기', async () => {
    await t.js(`(() => { const s = ${saved}; s.day = 47; delete s.maxDay; localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; })()`);
    await t.reload();
    await t.waitFor("G.state === 'TITLE' && !!G.scene.three && Speech.has(LINES.calendar.start)", { timeout: 15000 });
    await t.check('가 본 날은 지금 날짜까지', 'G.save.day === 47 && G.save.maxDay === 47');
    // 46일 동안 수업을 한 것처럼 나온 문제를 쌓는다
    await t.js(`(() => {
      const V = [Voice.speak, Voice.speakAll, Speech.say];
      Voice.speak = Voice.speakAll = () => {}; Speech.say = () => true;
      for (let d = 1; d < 47; d++) { G.save.day = d; for (const i of [0, 1, 3, 4]) { goto('LESSON', { index: i }); G.scene.phase = 'play'; G.scene.act('start'); Fresh.commit(); } }
      [Voice.speak, Voice.speakAll, Speech.say] = V;
      Object.assign(G.save, { day: 47, todayDay: 47, todayPeriod: 2, arrivedDay: 47, plantStage: 2, plantDay: 43 });
      Store.persist(); goto('TITLE'); return true; })()`);
    await sleep(300);
    await t.shot('title', '첫 화면 달력 버튼');
  });

  await t.step('달력 화면', async () => {
    await tapButton(t, 'calendar');
    await t.check('이번 달이 열림', "G.state === 'CALENDAR' && G.scene.month === 2");
    await sleep(200);
    await t.shot('month', '5월 달력');
    await tapButton(t, 'day-48');
    await t.check('앞으로 올 날은 못 고름', '!G.scene.picked && G.scene.msg === LINES.calendar.locked');
    await tapButton(t, 'day-47');
    await t.check('오늘은 학교 가기로', '!G.scene.picked && G.scene.msg === LINES.calendar.today');
    await tapButton(t, 'month-0');
    await tapButton(t, 'day-20');
    await sleep(200);
    await t.shot('picked', '20일째 고르기');
  });

  await t.step('이 날만 다시 하기: 놓친 생일잔치', async () => {
    const before = await t.js('({ n: G.save.stickers.length, total: G.save.points })');
    await tapButton(t, 'replay-' + (await idx(20, 'p34')));
    await tapButton(t, 'lesson-start');
    await t.check('그날 활동이 열리고 저장된 날짜는 그대로', `G.scene.slot.game === 'sp-birthday' && G.save.day === 20 && (Store.persist(), ${saved}.day === 47)`);
    const spots = await t.js('G.scene.spots');
    for (const s of spots) await clickL(t, s.x, s.y);
    await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
    await t.check('5점(10점은 없음), 아직 없던 기념 스티커', `G.save.points === ${before.total} + 5 && G.save.stickers.length === ${before.n} + 1 && G.scene.sticker === '🎂'`);
    await t.check('오늘 진행은 그대로', 'G.save.todayDay === 47 && G.save.todayPeriod === 2');
    await tapButton(t, 'lesson-next');
    await t.check('달력의 그날로 돌아옴', "G.state === 'CALENDAR' && G.scene.picked === 20 && G.save.day === 47 && !G.replay");
    await tapButton(t, 'replay-' + (await idx(20, 'p34')));
    await tapButton(t, 'lesson-start');
    for (const s of spots) await clickL(t, s.x, s.y);
    await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
    await t.check('두 번째는 점수만', `G.scene.sticker === null && G.save.stickers.length === ${before.n} + 1`);
    await t.shot('result', '다시 해 보기 결과');
    await tapButton(t, 'lesson-next');
  });

  await t.step('국어·수학은 풀어 본 문제로', async () => {
    const r = await t.js(`(() => {
      const used = JSON.stringify(G.save.used), bad = [];
      const V = [Voice.speak, Voice.speakAll, Speech.say];
      Voice.speak = Voice.speakAll = () => {}; Speech.say = () => true;
      for (let d = 1; d < 47; d++) for (const i of [0, 1, 3, 4]) {
        Replay.start(d, i); G.scene.phase = 'play'; G.scene.act('start');
        for (const [k, keys] of Fresh.now) for (const key of keys) if (!G.save.used[k].includes(key)) bad.push(k);
        goto('CALENDAR');
      }
      [Voice.speak, Voice.speakAll, Speech.say] = V;
      return { bad: bad.length, kinds: [...new Set(bad)], finite: bad.filter(k => ['batchim', 'spacing', 'dictation', 'calc', 'clock'].includes(k)).length, same: used === JSON.stringify(G.save.used), day: G.save.day }; })()`);
    await t.check('국어·계산·시계는 모두 풀어 본 문제, 기록 그대로 ' + JSON.stringify(r), String(r.finite === 0 && r.same && r.day === 47));
  });

  await t.step('도중에 나가기 · 새로고침 · 돌봄', async () => {
    await t.js("(goto('CALENDAR', { day: 3 }), true)");
    await tapButton(t, 'replay-' + (await idx(3, 'p34')));
    await tapButton(t, 'lesson-start');
    for (let n = 0; n < 3; n++) for (const k of ['pot', 'ham']) {
      await t.waitFor(`G.scene.care.${k}.t === 0`);
      await tapButton(t, 'care-' + k);
    }
    await t.waitFor("G.scene.phase === 'result'", { timeout: 10000 });
    await t.check('돌봄을 다시 해도 화분은 자라지 않음', 'G.save.plantStage === 2 && G.save.plantDay === 43');
    await tapButton(t, 'lesson-next');
    await tapButton(t, 'replay-0');
    await tapButton(t, 'pause');
    await tapButton(t, 'to-title');
    await t.check('⏸ → 처음으로: 원래 날짜', "G.state === 'TITLE' && G.save.day === 47 && !G.replay");
    await t.js("(goto('CALENDAR', { day: 3 }), true)");
    await tapButton(t, 'replay-1');
    await t.js('(Store.persist(), true)');
    await t.reload();
    await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 15000 });
    await t.check('도중에 새로고침해도 원래 날짜', 'G.save.day === 47 && G.save.todayPeriod === 2');
  });

  await t.step('이 날부터 다시 하기', async () => {
    const before = await t.js('({ n: G.save.stickers.length, total: G.save.points, used: JSON.stringify(G.save.used) })');
    await tapButton(t, 'calendar');
    await tapButton(t, 'month-1');
    await tapButton(t, 'day-30');
    await tapButton(t, 'from-here');
    await t.check('한 번 누르면 아직 그대로', "G.state === 'CALENDAR' && G.scene.sure && G.save.day === 47");
    await sleep(200);
    await t.shot('sure', '한 번 더 누르면 시작');
    await tapButton(t, 'picked-close');
    await tapButton(t, 'day-30');
    await t.check('닫았다 열면 처음부터 다시 눌러야 함', '!G.scene.sure');
    await tapButton(t, 'from-here');
    await tapButton(t, 'from-here');
    await skipMorning(t);
    await t.check('30일째 등교준비, 별·스티커·나온 문제 그대로', `G.save.day === 30 && G.save.maxDay === 47 && G.save.arrivedDay === 0 && G.save.todayPeriod === 0 && G.save.points === ${before.total} && G.save.stickers.length === ${before.n} && JSON.stringify(G.save.used) === ${JSON.stringify(before.used)}`);
    await t.js("(goto('CALENDAR'), true)");
    await tapButton(t, 'month-2');
    await tapButton(t, 'day-47');
    await t.check('전에 간 날은 계속 열려 있음', 'G.scene.picked === 47');
    await tapButton(t, 'picked-close');
    await tapButton(t, 'day-48');
    await t.check('안 가 본 날은 잠김', '!G.scene.picked');
    await t.js("(goto('GAME_OVER'), true)");
    await tapButton(t, 'next-day');
    await skipMorning(t);
    await t.check('다음 날은 31일째', 'G.save.day === 31 && G.save.maxDay === 47');
  });
};
