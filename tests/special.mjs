// 특별한 날 10개와 학기 끝: 활동을 실제 입력으로 끝까지 하고, 기념 스티커·음성·하교 화면의 학기 고르기를 확인한다.
// 나눠서 동시에 돌릴 수 있다: ONLY=1,20,30 처럼 날짜를 고르고(없으면 전부), ONLY=end는 학기 끝, PHONE=1이면 휴대폰 터치
// 실행: ONLY=1,20,30 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/special.mjs --url http://localhost:3100 --out test-results/special-a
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

const io = { tapButton, dragL, clickL };
const { ONLY, PHONE } = process.env;
const days = [1, 20, 30, 35, 45, 55, 65, 75, 90, 100].filter((d) => !ONLY || ONLY.split(',').includes(String(d)));

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(SPECIAL_LINES.finish.ask)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");
  await clickL(t, 640, 330);
  await t.js('(Sfx.init(), true)');

  for (const day of days) {
    await t.step(`${day}일째`, async () => {
      await t.js(`(G.save.day = ${day}, G.save.todayDay = 0, G.hits = 0, goto('TITLE'), true)`);
      await sleep(300);
      if (!PHONE) await t.shot(`title-${day}`, `${day}일째 첫 화면`);
      const i = await t.js(`Day.schedule(${day}).findIndex(s => s.special)`);
      await t.check(`${day}일째: 특별 활동 1개, 아침 알림장·안내 음성 있음`, `Day.schedule(${day}).filter(s => s.special).length === 1 && Speech.has(Day.noteSpeech(${day})) && [LINES.intro, LINES.next, LINES.done].every(f => Speech.has(f(Day.schedule(${day})[${i}])))`);
      await t.js(`(goto('LESSON', { index: ${i} }), true)`);
      await doGroup(t, io, { tag: 'sp' + day });
      await t.check(`${day}일째: 기념 스티커`, `G.save.stickers[G.save.stickers.length - 1].id === Day.special(${day}).icon`);
      await t.shot(`result-${day}`, `${day}일째 결과`);
      await tapButton(t, 'lesson-next');
      await t.check(`${day}일째: 다음 칸으로 이어짐`, "G.state === 'SCHOOL' || G.scene.phase === 'break'");
    });
  }

  if (!ONLY || ONLY === 'end') {
    await t.step('아침 알림장·전날 알림', async () => {
      await t.js("(G.save.day = 30, goto('PREP'), true)");
      await sleep(500);
      await tapButton(t, 'note-open');
      await sleep(300);
      await t.shot('note-30', '소풍날 알림장');
      await t.js("(G.save.day = 29, goto('GAME_OVER'), true)");
      await sleep(400);
      await t.check('29일째는 학기 고르기가 없음', "G.buttons.some(b => b.key === 'next-day') && !G.buttons.some(b => b.key === 'restart-term')");
      await t.shot('over-29', '내일은 봄 소풍');
    });
    await t.step('100일째 알림장 → 자유롭게 다니기', async () => {
      await t.js("(G.save.day = 100, G.save.todayDay = 100, G.save.todayPeriod = 5, goto('HOMEWORK_NOTE', { index: 5 }), true)");
      await sleep(400);
      await t.check('방학 인사 문장', "G.scene.hw.sentence === '방학 동안 건강하게 지내세요' && Speech.has(G.scene.hw.sentence)");
      await t.shot('homework-100', '방학식 날 알림장');
      await t.js("(goto('GAME_OVER'), true)");
      await sleep(400);
      await t.shot('over-100', '학기 끝');
      await tapButton(t, 'next-day');
      await skipMorning(t);
      await t.check('101일째로 이어짐 (5단계, 자유 등교)', "G.save.day === 101 && Day.level(101) === 5 && Day.weekLabel(101) === '자유 등교' && !Day.special(101)");
    });
    await t.step('1일째부터 다시', async () => {
      await t.js("(G.save.used = { calc: ['a'] }, G.save.points = 321, G.save.plantStage = 4, G.save.stickers = [{ id: '🎓', x: null, y: null }], G.save.owned = ['headwear:crown'], goto('GAME_OVER'), true)");
      await tapButton(t, 'restart-term');
      await sleep(300);
      await t.check('한 번 누르면 아직 그대로', "G.state === 'GAME_OVER' && G.save.day === 101 && G.scene.sure && Speech.has(LINES.restart)");
      await t.shot('over-confirm', '한 번 더 누르면 시작');
      await tapButton(t, 'restart-term');
      await skipMorning(t);
      await t.reload();
      await t.waitFor("G.state === 'TITLE'");
      await t.check('1일째, 나온 문제·화분은 처음으로, 포인트·스티커·옷은 그대로', "G.save.day === 1 && Object.keys(G.save.used).length === 0 && G.save.plantStage === 0 && G.save.arrivedDay === 0 && G.save.doneDay === 0 && G.save.points === 321 && G.save.stickers.length === 1 && G.save.owned.includes('headwear:crown')");
    });
  }
};
