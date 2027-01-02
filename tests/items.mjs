// 준비물: 종례 알림장에 쓴 것 → 다음 날 아침 알림장 → 가방. 비 오는 전날의 우산 안내. PHONE=1이면 휴대폰
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/items.mjs --url http://localhost:3100 --out test-results/items
import { skipMorning } from './morning-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
const scr = (t, x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 20000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  const p = await scr(t, b.x, b.y);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
async function drag(t, a, b) {
  const p = await scr(t, a.x, a.y);
  const q = await scr(t, b.x, b.y);
  if (PHONE) {
    const touch = (type, c) => t.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: c ? [{ x: c.x, y: c.y, id: 1 }] : [] });
    await touch('touchStart', p);
    await touch('touchMove', { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    await touch('touchMove', q);
    await touch('touchEnd');
  } else {
    const mouse = (type, c) => t.cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', buttons: 1, clickCount: 1 });
    await mouse('mousePressed', p);
    await mouse('mouseMoved', { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    await mouse('mouseMoved', q);
    await mouse('mouseReleased', q);
  }
  await sleep(90);
}
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.hwRain)", { timeout: 15000 });
  await t.js('(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), true)');
  await t.step('규칙: 100일 모두 전날 종례와 아침이 같음', async () => {
    const bad = await t.js(`(() => {
      const bad = [];
      for (let d = 2; d <= Day.TERM; d++) {
        const hw = Day.homework(d - 1);
        if (!Day.neededItems(d).some(i => i.id === hw.item.id) || !hw.sentence.includes(hw.item.name)) bad.push(d);
        if (Day.rainTomorrow(d - 1) !== Day.neededItems(d).some(i => i.id === 'umbrella')) bad.push('비' + d);
        if (!Speech.has(Day.noteSpeech(d)) || !Speech.has(hw.sentence)) bad.push('음성' + d);
      }
      return bad;
    })()`);
    await t.check(`어긋난 날 없음 ${bad}`, String(bad.length === 0));
    await t.check('1일째와 101일째는 기본만', 'Day.neededItems(1).length === 3 && !Day.notedItem(101) && Day.neededItems(101).every(i => i.id !== "vacation")');
    await t.check('준비물 20가지', "new Set(Object.values(Day.CLASS_ITEMS).flat().map(i => i.name)).size === 20");
  });
  // 2일째(내일 비·관찰 공책), 8일째(맑음·색종이 그림), 16일째, 29일째(소풍 도시락), 34일째(비·돋보기)
  for (const day of [2, 8, 16, 29, 34]) {
    await t.step(`${day}일째 종례 → 다음 날`, async () => {
      await t.js(`(Object.assign(G.save, { day: ${day}, doneDay: 0, arrivedDay: ${day}, todayDay: ${day}, todayPeriod: 5 }), goto('HOMEWORK_NOTE', { index: 5 }), true)`);
      const rain = await t.js('!!G.scene.tip && G.scene.tip.say === LINES.hwRain');
      await sleep(300);
      const n = await t.js('G.scene.hw.words.length');
      await t.shot(`${tag}hw-${day}`, '종례');
      for (let i = 0; i < n; i++) await tap(t, 'word-' + i);
      if (rain) await t.waitFor('Speech.last.text === LINES.hwRain', { timeout: 5000, interval: 20 });
      await t.check('비 안내는 내일이 비일 때만', `(!!G.scene.tip && G.scene.tip.say === LINES.hwRain) === (Day.weather(${day + 1}) === 'rain')`);
      const item = await t.js('G.scene.hw.item');
      await tap(t, 'go-home');
      await tap(t, 'next-day');
      await skipMorning(t);
      await t.check('다음 날 아침', `G.state === 'PREP' && G.save.day === ${day + 1}`);
      await tap(t, 'note-open');
      await sleep(250);
      await t.shot(`${tag}note-${day + 1}`, '아침 알림장');
      await tap(t, 'note-speak');
      await t.check('읽어 주는 말에 어제 준비물', `Speech.last.text.includes('어제 적어 온 ${item.name}')`);
      await tap(t, 'note-close');
      await t.js('(G.scene.toBag(), true)');
      await sleep(1300);
      await t.shot(`${tag}bag-${day + 1}`, '가방');
      const ids = await t.js('G.scene.items.filter(i => i.need).sort((a, b) => a.noted - b.noted).map(i => i.id)');
      for (const id of ids) {
        if (id === ids[ids.length - 1]) await t.check(`「${item.name}」을 안 넣으면 못 나감`, "!G.buttons.some(b => b.key === 'go-school')");
        const a = await t.js(`(() => { const i = G.scene.items.find(i => i.id === '${id}'); const r = G.scene.bagRect(); return { from: { x: i.x + 60, y: i.y + 60 }, to: { x: r.x + r.w / 2, y: r.y + r.h / 2 } }; })()`);
        await drag(t, a.from, a.to);
      }
      // 버튼은 다음 화면을 그릴 때 생긴다: 느린 기기에서는 한 장면이 0.1초를 넘는다
      const now = await t.js(`({ packed: G.scene.items.find(i => i.id === '${item.id}').packed, button: G.buttons.some(b => b.key === 'go-school') })`);
      if (!now.button) console.error('늦은 버튼', JSON.stringify(now));
      await t.waitFor("G.buttons.some(b => b.key === 'go-school')", { timeout: 3000, interval: 20 });
      await t.check('넣으면 학교 갈 수 있음', `G.scene.items.find(i => i.id === '${item.id}').packed && G.buttons.some(b => b.key === 'go-school')`);
    });
  }
};
