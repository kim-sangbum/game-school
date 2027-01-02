// 예의 바른 인사: 아침(morning), 등굣길·교실·종례·집(day), 안 눌렀을 때(wait) / 학용품 정리 세 단계(tidy)
// 실행: ONLY=morning|day|wait|tidy node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/greet.mjs --url http://localhost:3100 --out test-results/greet  (PHONE=1)
import { stroke } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const want = (x) => !ONLY || ONLY === x;
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.greet.wake[0])", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), G.save.day = 2, true)");
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 8000 });
    const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    if (PHONE) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
  };
  /** 단추가 뜨면 사진, 누르고, 꾸벅, 대답 */
  const greet = async (id) => {
    await t.waitFor(`Greet.cur && Greet.cur.id === '${id}'`, { timeout: 25000 });
    await sleep(350);
    await t.shot(`${tag}${id}-1`, '단추');
    const before = await t.js('G.save.points');
    await press('greet');
    await sleep(500);
    await t.shot(`${tag}${id}-2`, '꾸벅');
    await t.check(`${id}: 1점, 인사말 음성`, `G.save.points === ${before + 1} && Speech.has(LINES.greet['${id}'][0]) && Greet.has('${id}')`);
    await sleep(800);
    await t.shot(`${tag}${id}-3`, '대답');
    await t.waitFor('!Greet.cur', { timeout: 6000 });
  };
  if (want('morning')) {
    await t.step('아침 인사', async () => {
      await t.js("(Morning.go(), G.scene.phase('rise'), true)");
      await greet('wake');
      await t.check('이불 정리로 넘어감', "G.scene.task === 'bed'");
      await t.js("(G.scene.advance(), G.scene.pickMeal(BREAKFASTS.find(b => b.first === 'eat') || BREAKFASTS[0]), G.scene.ph !== 'eat' && G.scene.phase('eat'), true)");
      const c0 = await t.js('G.save.clockT');
      await greet('eat');
      await t.check('인사하는 동안 시계가 멈춤', `G.save.clockT - ${c0} < 0.6`);
      await t.js('(G.scene.eatOne(), true)');
      await press('skip-one');
      await greet('ate');
      await t.check('화장실로 넘어감', "G.scene.task === 'toilet'");
    });
  }
  if (want('day')) {
    await t.step('나갈 때부터 집까지', async () => {
      await t.js("(goto('COMMUTE'), true)");
      await greet('leave');
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 5000 });
      await t.js("(goto('COMMUTE'), true)");
      await sleep(2500);
      await t.check('같은 날에는 다시 안 나옴', "G.scene.mode === 'leave' && !Greet.cur");
      await t.js("(goto('LESSON', { index: Day.schedule(2).findIndex(s => s.place === 'class') }), true)");
      await greet('teacher');
      await t.check('수업 시작 단추', "G.buttons.some(b => b.key === 'lesson-start')");
      await t.js("(goto('HOMEWORK_NOTE', { index: 5 }), G.scene.doneT = 0.1, true)");
      await greet('bye');
      await t.check('집에 가는 방법 고르기', 'G.scene.choose');
      await t.js("(goto('COMMUTE', { home: true }), G.scene.placeAtGate('side'), G.scene.mode = 'walk', Object.assign(G.scene.player, { x: HOME_ZONE.x + HOME_ZONE.w / 2, y: HOME_ZONE.y + HOME_ZONE.h / 2 }), G.scene.afterMove(), true)");
      await greet('home');
      await t.waitFor("G.state === 'GAME_OVER'", { timeout: 4000 });
      await t.check('하교 화면에서 또 하지 않음', '!Greet.cur');
      await t.js("(G.save.greetBits = 0, G.save.doneDay = 0, goto('GAME_OVER'), true)");
      await greet('home');
    });
  }
  if (want('wait')) {
    await t.step('안 누르면', async () => {
      const p0 = await t.js('G.save.points');
      await t.js("(goto('COMMUTE'), true)");
      await t.waitFor("Greet.cur", { timeout: 4000 });
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 25000 });
      await t.js("(goto('LESSON', { index: Day.schedule(2).findIndex(s => s.place === 'class') }), true)");
      await t.waitFor("G.buttons.some(b => b.key === 'lesson-start')", { timeout: 9000 });
      await t.check('저절로 넘어가고 점수는 그대로', `G.save.points === ${p0}`);
      await t.js("(G.save.greetBits = 0, G.replay = { day: 1, home: 2 }, window.r = Greet.start('wake'), G.replay = null, true)");
      await t.check('다시 하기에서는 안 나옴', 'window.r === false');
    });
  }
  if (want('tidy')) {
    await t.step('학용품 정리', async () => {
      for (const [d, day] of [[1, 2], [2, 50], [3, 90]]) {
        // 물건 수를 5·8·10개로 정해 놓고 본다
        await t.js(`(window.tc = window.tc || tidyCounts, tidyCounts = () => { for (;;) { const n = window.tc(); if (n[0] + n[1] + n[2] === ${[5, 8, 10][d - 1]}) return n; } }, G.save.day = ${day}, goto('LESSON', { slot: { id: 'x', label: '3교시', name: '정리', sub: '', place: 'class', game: 'tidy', icon: '' } }), G.scene.start(), true)`);
        await sleep(300);
        await t.shot(`${tag}tidy-${d}`, `${d}단계`);
        await t.check(`${d}단계에 학용품`, `G.scene.foods.length === ${[5, 8, 10][d - 1]} && G.scene.foods.some(f => ['tool', 'write', 'cut'].includes(f.cat))`);
        const n = await t.js('G.scene.foods.length');
        for (let i = 0; i < n; i++) {
          const m = await t.js(`(() => { const f = G.scene.foods.find(f => !f.placed); const c = G.scene.cells.find(c => c.cat === f.cat); const k = (x, y) => [x, y]; return [k(f.x + FOOD_SIZE / 2, f.y + FOOD_SIZE / 2), k(c.x + c.w / 2, c.y + c.h / 2)]; })()`);
          await stroke(t, Array.from({ length: 6 }, (_, j) => m[0].map((v, q) => v + ((m[1][q] - v) * j) / 5)));
          await sleep(120);
          if (i === n - 2) await t.shot(`${tag}tidy-${d}-in`, '거의 다');
        }
        await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
        await t.check(`${d}단계 끝까지 정리`, 'G.scene.mistakes === 0');
      }
      await t.check('5~10개가 고루, 겹치지 않음', `(() => { tidyCounts = window.tc; const s = new Set(); for (let i = 0; i < 300; i++) { goto('LESSON', { slot: { id: 'x', label: '', name: '', sub: '', place: 'class', game: 'tidy', icon: '' } }); G.scene.start(); const f = G.scene.foods; s.add(f.length); if (f.some((a, i) => a.x < 340 || a.x + FOOD_SIZE > 940 || a.y < 128 || a.y + FOOD_SIZE > 590 || f.some((b, j) => j > i && Math.abs(a.x - b.x) < FOOD_SIZE && Math.abs(a.y - b.y) < FOOD_SIZE))) return false; } return [...s].sort((a, b) => a - b).join() === '5,6,7,8,9,10'; })()`);
      // 그림 모두
      await t.js("(goto('LESSON', { slot: { id: 'x', label: '', name: '', sub: '', place: 'class', game: 'tidy', icon: '' } }), G.scene.render = () => { fillScreen('#ffffff'); Object.keys(TOOL_ART).forEach((k, i) => drawTidyItem('#' + k, 130 + i * 170, 360, 150)); }, true)");
      await sleep(200);
      await t.shot(`${tag}tools`, '그림');
      await t.check('조합이 모자라지 않음', "[1, 2, 3].every(d => { const s = new Set(); for (let i = 0; i < 300; i++) s.add(makeTidy(d).items.map(x => x.name).sort().join()); return s.size > 60; })");
    });
  }
};
