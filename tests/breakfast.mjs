// 아침밥과 아침 시계: 일곱 가지를 실제로 먹기(eat), 빵에 바르기(jam), 시계가 이어지는지(clock)
// 실행: ONLY=eat|jam|clock node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/breakfast.mjs --url http://localhost:3100 --out test-results/breakfast-eat  (PHONE=1)
import { stroke } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const on = (x) => !ONLY || ONLY === x;
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.morning.table)";
  await t.waitFor(ready, { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Object.assign(G.save, { day: 3, points: 50, moodDay: 3, mood: 50, greetDay: 3, greetBits: 127 }), Store.persist(), true)");
  const at = async (x, y) => {
    const p = await t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
    if (PHONE) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
    await sleep(120);
  };
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
    await at(b.x, b.y);
  };
  const phase = (p, ms = 5000) => t.waitFor(`G.state === 'MORNING' && G.scene.ph === '${p}'`, { timeout: ms, interval: 30 });
  const meal = async () => {
    await t.js("(Object.assign(G.save, { points: 50, moodDay: 3, mood: 50, morningDay: 3, morningAt: 2, morningBits: 3, clockDay: 3, clockT: 60 }), goto('MORNING'), true)");
    await phase('table');
    await sleep(150);
  };
  const line = (a, b, n = 12) => Array.from({ length: n }, (_, i) => [a.x + ((b.x - a.x) * i) / (n - 1), a.y + ((b.y - a.y) * i) / (n - 1)]);
  const pull = async () => {
    const [a, b] = await t.js('G.scene.track()');
    await stroke(t, line(a, b));
  };
  const spread = async (shot) => {
    for (let k = 0; k < 24; k++) {
      const s = await t.js("G.scene.ph === 'spread' && G.scene.spots.find(s => s.v < 1)");
      if (!s) return;
      if (shot && k === 3) await t.shot(tag + shot, '바르는 중');
      await stroke(t, Array.from({ length: 12 }, (_, i) => [s.x - 50 + i * 9, s.y + (i % 2 ? 45 : -35)]));
    }
  };
  // 첫 입은 끌어서, 나머지는 눌러서
  const eat = async (id) => {
    await phase('eat');
    await t.waitFor('!!G.scene.mouth && !!G.scene.kidPic', { timeout: 4000 });
    const m = await t.js('({ m: G.scene.mouth, a: MEAL_AT })');
    await stroke(t, line(m.a, { x: m.m.x, y: m.m.y + 40 }));
    await t.waitFor('G.scene.left === 2', { timeout: 2000 });
    await sleep(250);
    await t.shot(`${tag}eat-${id}`, id + ' 한 입');
    await t.waitFor('!G.scene.chew', { timeout: 2000 });
    await at(m.a.x, m.a.y);
    await t.waitFor('G.scene.left === 1 && !G.scene.chew', { timeout: 3000 });
    await t.shot(`${tag}last-${id}`, id + ' 마지막 한 입');
    await at(m.a.x, m.a.y);
    await phase('done');
  };

  if (on('eat')) {
    await t.step('식탁', async () => {
      await t.check('문장마다 음성', 'Object.values(LINES.morning).concat(Object.values(LINES.clock)).every(s => Speech.has(s))');
      await meal();
      await t.check('일곱 가지가 모두 나옴', "G.buttons.filter(b => String(b.key).startsWith('meal-')).length === 7");
      await t.shot(tag + 'table', '고르기');
    });
    for (const id of ['cereal', 'cookie', 'banana', 'apple', 'soup']) {
      await t.step(id, async () => {
        await meal();
        await press('meal-' + id);
        if (id === 'cereal' || id === 'cookie' || id === 'banana') {
          const ph = { cereal: 'pour', cookie: 'dip', banana: 'peel' }[id];
          await phase(ph);
          await sleep(400);
          await t.shot(`${tag}pre-${id}`, id + ' 준비');
          await pull();
          if (id === 'cereal') {
            await sleep(700);
            await t.shot(tag + 'pour', '우유 붓기');
          }
        } else if (id === 'soup') {
          await phase('blow');
          await sleep(300);
          for (let i = 0; i < 3; i++) {
            await at(600, 470);
            if (i === 1) await t.shot(tag + 'blow', '호호');
            await sleep(450);
          }
        }
        await eat(id);
        await t.check('2점, 기분 +10', 'G.save.points === 52 && G.save.mood >= 59 && G.save.mood <= 60 && Morning.has(256)');
        await phase('door', 4000);
      });
    }
  }
  if (on('jam')) {
    await t.step('우유와 그냥 먹기', async () => {
      await meal();
      await press('meal-roll');
      await phase('jam');
      await t.check('바를 것 여섯 가지와 그냥 먹기', "G.buttons.filter(b => String(b.key).startsWith('jam-')).length === 7");
      await t.shot(tag + 'jam', '바를 것');
      await press('jam-none');
      await phase('eat');
      await t.waitFor('!!G.scene.mouth');
      await at(930, 470);
      await t.check('우유 한 모금', 'G.scene.sips === 2');
      await sleep(900);
      await eat('roll-plain');
    });
    for (const [i, id] of ['choco', 'peanut', 'strawberry', 'blueberry', 'butter', 'ketchup'].entries()) {
      await t.step('바르기 ' + id, async () => {
        await meal();
        await press(i % 2 ? 'meal-roll' : 'meal-toast');
        await press('jam-' + id);
        await phase('spread');
        await spread('spread-' + id);
        if (i < 3) await eat(id);
        else {
          await phase('eat');
          await sleep(300);
          await t.shot(tag + 'jammed-' + id, id);
        }
      });
    }
  }
  if (on('clock')) {
    await t.step('알람부터 7시 50분', async () => {
      await press('go');
      await phase('alarm');
      await t.check('7시 50분에서 시작', "SchoolClock.t < 2 && SchoolClock.label(SchoolClock.t) === '7시 50분'");
      await sleep(2000);
      await t.shot(tag + 'clock', '아침 시계');
      await t.check('시계가 감', 'SchoolClock.t > 1.5');
      await press('pause');
      const a = await t.js('SchoolClock.t');
      await sleep(900);
      await t.check('멈추면 시계도 멈춤', `SchoolClock.t === ${a}`);
      await press('resume');
      await t.js("(Guide.open('morning', () => {}), true)");
      const g = await t.js('SchoolClock.t');
      await sleep(900);
      await t.check('안내 중에도 멈춤', `SchoolClock.t === ${g}`);
      await t.js('(G.guide = null, true)');
    });
    await t.step('넘기기', async () => {
      const a = await t.js('SchoolClock.t');
      await press('skip-one');
      await phase('blanket');
      await t.check('일을 넘기면 10초', `SchoolClock.t - ${a} >= 10 && SchoolClock.t - ${a} < 11.5`);
      await press('skip-one');
      await phase('table');
      const b = await t.js('SchoolClock.t');
      await press('skip-one');
      await phase('door');
      await t.check('아침밥은 시간도 점수도 그대로', `SchoolClock.t - ${b} < 1.5 && G.save.points === 50 && (G.toast || {}).text === LINES.morning.noMeal`);
      await t.shot(tag + 'nomeal', '안 먹기');
      const c = await t.js('SchoolClock.t');
      await press('skip-all');
      await t.check('남은 셋을 모두 넘기면 30초', `G.state === 'PREP' && SchoolClock.t - ${c} >= 30 && SchoolClock.t - ${c} < 31.5`);
    });
    await t.step('등교준비와 새로고침', async () => {
      await sleep(600);
      await t.shot(tag + 'prep', '등교준비 시계');
      await t.js('(Store.persist(), true)');
      const a = await t.js('SchoolClock.t');
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await press('go');
      await t.check('이어서 감', `G.state === 'PREP' && Math.abs(SchoolClock.t - ${a}) < 2.5`);
      await t.js('(G.save.clockT = SCHOOL_TIME / 2 - 0.3, true)');
      await t.waitFor('(G.toast || {}).text === LINES.clock.half', { timeout: 3000 });
      await t.js('(G.save.clockT = HOME_TIME - 0.3, true)');
      await t.waitFor('(G.toast || {}).text === LINES.clock.go', { timeout: 3000 });
      await sleep(700);
      await t.check('집에서는 8시 35분에서 멈춤', "SchoolClock.t === HOME_TIME && SchoolClock.label(SchoolClock.t) === '8시 35분'");
      await t.shot(tag + 'late', '이제 나가자');
    });
    await t.step('등굣길로 이어짐', async () => {
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), true)");
      await sleep(500);
      await t.check('8시 35분부터, 1분 30초 남음', 'G.scene.clock >= HOME_TIME && G.scene.clock < HOME_TIME + 1.5');
      await t.js("(G.save.clockT = 120, goto('COMMUTE'), G.scene.endLeave(), true)");
      await t.waitFor('(G.scene.buddySay || {}).text === LINES.clock.early', { timeout: 20000 });
      await t.check('빨리 나오면 시간이 더 남음', 'SCHOOL_TIME - G.scene.clock > 230');
      await t.shot(tag + 'early', '빨리 준비했다');
      await t.js("(G.scene.clock = SCHOOL_TIME - 5, G.scene.update(0.01), goto('COMMUTE'), true)");
      await t.check('다 된 시계로 다시 들어와도 1분 30초', 'G.scene.clock === HOME_TIME');
      await t.js("(goto('COMMUTE', { home: true }), true)");
      await t.check('하교에는 시계 없음', 'G.scene.clock === 0');
      await t.js("(goto('GAME_OVER'), nextDay(), true)");
      await t.check('다음 날은 다시 7시 50분', "G.save.day === 4 && SchoolClock.t < 1");
      await t.check('저장 값 정리', "(() => { const s = JSON.parse(JSON.stringify(G.save)); s.clockT = 33.7; const a = Store.clean(s).clockT; s.clockT = 'x'; const b = Store.clean(s).clockT; delete s.clockT; return a === 33 && b === 0 && Store.clean(s).clockT === 0; })()");
    });
  }
};
