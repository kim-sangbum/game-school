// 급식: 100일 식단 규칙, 음식 그림 전부, 담기 → 먹기(뜨거운 국·매운 음식·골고루 상) → 식판 돌려주기.
// 실행: ONLY=menu|eat|quick node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/lunch.mjs --url http://localhost:3100 --out test-results/lunch  (PHONE=1, DAY=3)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE, ONLY } = process.env;
const want = (k) => !ONLY || ONLY.split(',').includes(k);
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && !!G.save && World3D.ok && Speech.has(LINES.meal.eat)", { timeout: 20000 });
  await t.js('(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)');
  const real = (p) => t.js(`({ x: view.ox + ${p.x} * view.scale, y: view.oy + ${p.y} * view.scale })`);
  const click = async (p) => {
    const q = await real(p);
    if (PHONE) await t.tapAt(q.x, q.y);
    else await t.clickAt(q.x, q.y);
    await sleep(120);
  };
  const drag = async (a, b) => {
    const [p, q] = [await real(a), await real(b)];
    const send = (type, x, y) => PHONE
      ? t.cdp.send('Input.dispatchTouchEvent', { type: { mousePressed: 'touchStart', mouseMoved: 'touchMove', mouseReleased: 'touchEnd' }[type], touchPoints: type === 'mouseReleased' ? [] : [{ x, y }] })
      : t.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await send('mousePressed', p.x, p.y);
    for (let i = 1; i <= 5; i++) { await send('mouseMoved', p.x + ((q.x - p.x) * i) / 5, p.y + ((q.y - p.y) * i) / 5); await sleep(20); }
    await send('mouseReleased', q.x, q.y);
    await sleep(120);
  };
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}')`, { timeout: 5000 });
    await click(await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`));
  };
  const open = (day) => t.js(`(G.save.day = ${day}, goto('LESSON', { index: Day.schedule(${day}).findIndex(s => s.id === 'lunch') }), true)`);
  /** 담기: 모두 알맞은 칸으로 */
  const pack = async () => {
    const n = await t.js('G.scene.foods.length');
    for (let i = 0, sides = 0; i < n; i++) {
      const m = await t.js('(() => { const f = G.scene.foods.find(f => !f.placed); const c = G.scene.cells.find(c => c.cat === f.cat); return { a: { x: f.x + 75, y: f.y + 75 }, b: { x: c.x + c.w / 2, y: c.y + c.h / 2 }, side: f.cat === "side" }; })()');
      if (m.side) m.b.x = 430 + sides++ * 140;
      await drag(m.a, m.b);
    }
    await t.check('모두 담음', 'G.scene.lunchReady');
  };
  const pos = (name) => t.js(`(() => { const f = G.scene.foods.find(f => f.name === '${name}'); return { x: f.ex, y: f.ey }; })()`);
  const mouth = () => t.js('({ x: G.scene.mouth.x, y: G.scene.mouth.y + 30 })');

  if (want('menu')) {
    await t.step('100일 식단', async () => {
      const r = await t.js(`(() => {
        const bad = [], seen = new Set(), names = new Set();
        const key = (m) => m.map(f => f.name).sort().join();
        const all = [...Array(100)].map((_, i) => Menu.of(i + 1));
        all.forEach((m, i) => {
          const day = i + 1;
          if (seen.has(key(m))) bad.push(day + '일 같은 식단'); seen.add(key(m));
          m.forEach(f => names.add(f.name));
          for (let g = 1; g <= 5; g++) if (i >= g) for (const q of [0, 1]) if (all[i - g][q].name === m[q].name) bad.push(day + '일 ' + m[q].name);
          if (i) for (const f of m) if (all[i - 1].some(x => x.name === f.name)) bad.push(day + '일 전날과 같은 ' + f.name);
          if (!!m[0].feast !== (day % 5 === 3)) bad.push(day + '일 특식');
          const want = { 1: 5, 2: 6, 3: 6 }[Day.difficulty(day)];
          if (m.length !== want || m.some(f => !LINES.meal.re[f.re] || !f.tool)) bad.push(day + '일 구성');
        });
        const total = Object.values(MENU).flat().length;
        return { bad: bad.slice(0, 10), used: names.size, total, uniq: new Set(Object.values(MENU).flat().map(f => f.name)).size };
      })()`);
      console.error(JSON.stringify(r));
      await t.check('같은 밥·국은 5일, 반찬은 전날과 안 겹침, 똑같은 식단 없음, 수요일 특식', String(r.bad.length === 0));
      await t.check(`음식 ${r.total}가지가 모두 나오고 이름이 다름`, String(r.used === r.total && r.uniq === r.total));
      await t.check('반응 음성 파일이 모두 있음', '[LINES.meal.re, LINES.meal].every(o => Object.values(o).filter(v => typeof v === "string").every(v => Speech.has(v)))');
    });
    await t.step('음식 그림', async () => {
      // 모든 음식: 담기 전 · 한 입 · 두 입 · 다 먹음 · 떠 올린 모습
      for (const cat of ['rice', 'feast', 'soup', 'main', 'kimchi', 'veg', 'dessert']) {
        await t.js(`(() => {
          Scenes.__SHEET = { enter() {}, update() {}, render() {
            fillScreen('#fff4e6');
            MENU['${cat}'].forEach((f, i) => {
              const c = i % 4, r = Math.floor(i / 4), x = 90 + c * 315, y = 90 + r * 175;
              const g = { tool: '${cat}' === 'rice' || '${cat}' === 'feast' || '${cat}' === 'soup' ? 'spoon' : '${cat}' === 'dessert' ? 'hand' : 'chop', ...f };
              FoodArt.draw(g, x, y, 150, 3); FoodArt.draw(g, x + 100, y - 30, 80, 2); FoodArt.draw(g, x + 100, y + 40, 80, 1);
              FoodArt.bite(g, x + 170, y); D.text(f.name, x + 20, y + 80, { size: 22 });
            });
          } };
          goto('__SHEET'); return true; })()`);
        await sleep(350);
        await t.shot(tag + 'food-' + cat, cat);
      }
    });
  }

  for (const day of process.env.DAY ? process.env.DAY.split(',').map(Number) : [1, 8, 83]) {
    if (!want('eat')) break;
    await t.step(`${day}일째 담기 → 먹기 → 돌려주기`, async () => {
      await open(day);
      await sleep(250);
      await t.check('시작 카드에 오늘의 메뉴', 'G.scene.game.menu === Menu.of(G.save.day).map(f => f.name).join(", ")');
      await t.shot(`${tag}d${day}-intro`, '오늘의 메뉴');
      await press('lesson-start');
      await sleep(200);
      await t.shot(`${tag}d${day}-pack`, '담기');
      await pack();
      await t.shot(`${tag}d${day}-packed`, '다 담음');
      const stars = await t.js('G.hits');
      await press('lunch-done');
      await t.waitFor("G.scene.meal === 'eat' && !!G.scene.mouth");
      await sleep(250);
      await t.shot(`${tag}d${day}-eat`, '먹기 시작');
      const foods = await t.js('G.scene.foods.map(f => ({ name: f.name, cat: f.cat, re: f.re }))');
      const first = foods.find((f) => f.cat === 'side');
      // 식탁에 내려놓으면 그대로
      await drag(await pos(first.name), { x: 640, y: 590 });
      await t.check('입이 아닌 곳에 놓으면 그대로', `!G.scene.bite && G.scene.foods.find(f => f.name === '${first.name}').left === 3`);
      let spicy = false;
      for (const f of foods) {
        await drag(await pos(f.name), await mouth());
        if (f.cat === 'soup') {
          await t.check('첫 국은 뜨거움 → 후~', "G.scene.bite.blow === 3 && G.buttons.some(b => b.key === 'lunch-blow')");
          await t.shot(`${tag}d${day}-hot`, '후~ 불기');
          for (let i = 0; i < 3; i++) { await press('lunch-blow'); await sleep(450); }
        }
        await t.check(`${f.name}: 한 입 먹음`, `!G.scene.bite && G.scene.foods.find(f => f.name === '${f.name}').left === 2`);
        if (f.re === 'spicy' && !spicy) {
          spicy = true;
          await t.check('매우면 빨간 얼굴', 'G.scene.spicy > 0');
          await t.shot(`${tag}d${day}-spicy`, '매워');
          await sleep(700);
          await click({ x: 1140, y: 470 });
          await t.waitFor('G.scene.drink === 0 && G.scene.spicy === 0', { timeout: 4000 });
          await t.check('물을 마시면 나음', 'true');
        } else if (f.cat === 'rice') await t.shot(`${tag}d${day}-chew`, '오물오물');
      }
      await t.check('모두 맛보면 골고루 상 점수 +1', `G.scene.yum && G.hits === ${stars} + 1`);
      // 들고 있는 모습
      const a = await real(await pos(foods.find((f) => f.cat === 'rice').name));
      const m = await t.js('({ x: G.scene.mouth.x + 90, y: G.scene.mouth.y + 90 })');
      const b = await real(m);
      const type = (k) => (PHONE ? ['Input.dispatchTouchEvent', { type: ['touchStart', 'touchMove', 'touchEnd'][k] }] : ['Input.dispatchMouseEvent', { type: ['mousePressed', 'mouseMoved', 'mouseReleased'][k], button: 'left', buttons: k === 2 ? 0 : 1, clickCount: 1 }]);
      const send = (k, p) => t.cdp.send(type(k)[0], PHONE ? { ...type(k)[1], touchPoints: k === 2 ? [] : [p] } : { ...type(k)[1], ...p });
      await send(0, a);
      await send(1, b);
      await sleep(150);
      await t.shot(`${tag}d${day}-hold`, '입 벌림');
      await t.js('(pause(), true)');
      await t.check('일시정지하면 내려놓음', '!G.scene.bite');
      await send(2, b);
      await t.js('(resume(), true)');
      await sleep(150);
      // 끝까지 먹기
      for (const f of foods) for (let i = 0; i < 2; i++) await drag(await pos(f.name), await mouth());
      await t.check('싹싹 다 먹음', 'G.scene.foods.every(f => f.left === 0)');
      await t.shot(`${tag}d${day}-empty`, '빈 식판');
      await press('lunch-full');
      await sleep(200);
      await t.shot(`${tag}d${day}-clear`, '식판 돌려주기');
      await drag({ x: 340, y: 370 }, { x: 400, y: 450 });
      await t.check('다른 곳에 놓으면 제자리', "G.scene.meal === 'clear' && G.scene.tray.x === 340 && !G.scene.tray.gone");
      await drag({ x: 340, y: 370 }, { x: 960, y: 340 });
      await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
      await t.check('잘 먹었습니다 → 결과, 점수 그대로', `G.scene.msg === LINES.meal.thanks && G.hits === ${stars} + 1`);
    });
  }

  if (want('quick')) {
    await t.step('안 먹어도 끝낼 수 있음 · 안내 · 다시 하기', async () => {
      await t.js("(delete G.save.guides['lunch-eat'], true)");
      await open(2);
      await sleep(200);
      await press('lesson-start');
      await pack();
      const stars = await t.js('G.hits');
      await press('lunch-done');
      await t.check('먹기 안내가 처음 한 번', "G.guide && G.guide.id === 'lunch-eat'");
      await sleep(300);
      await t.shot(tag + 'guide', '먹기 안내');
      await press('guide-next');
      await press('guide-next');
      await t.check('안내 뒤 먹기', "!G.guide && G.scene.meal === 'eat'");
      await press('lunch-full');
      await drag({ x: 340, y: 370 }, { x: 960, y: 340 });
      await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
      await t.check('벌칙 없음', `G.hits === ${stars}`);
      // 교실 정리는 그대로 (끌기 코드를 같이 쓴다)
      await t.js("(goto('LESSON', { slot: { id: 'x', label: '3교시', name: '정리', sub: '', place: 'class', game: 'tidy', icon: '' } }), G.scene.start(), true)");
      await sleep(300);
      await t.check('급식 뒤 교실 정리도 정상', "G.scene.foods.length > 0 && !G.scene.foods[0].size");
    });
  }
};
