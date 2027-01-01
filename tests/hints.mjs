// 선생님 힌트: 같은 문제를 두 번째 틀리면 방법, 세 번째부터 자세한 설명. 실제로 눌러 보고, 모든 문제의 글귀·폭을 훑는다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/hints.mjs --url http://localhost:3100 --out test-results/hints  (PHONE=1)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async (t) => {
  await t.setDevice(process.env.PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && !!G.save");
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), true)");
  const at = async (x, y) => {
    const p = await t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
    if (t.device && t.device.touch) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
  };
  const press = async (key) => {
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}' || b.id === '${key}'); return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
    if (!b) throw new Error('버튼 없음: ' + key);
    await at(b.x, b.y);
    await sleep(450);
  };
  // 실제로 틀려 보기: 수학(고르기), 국어 받아쓰기(카드)
  const wrongKey = `(() => { const s = G.scene, q = s.quiz[s.qi]; return q.options ? 'opt-' + ((q.answer + 1) % 3) : 'card-' + q.cards.findIndex(c => !c.used && c.order !== s.filled); })()`;
  const cases = [[24, 'math', 'choice'], [21, 'math', 'choice'], [2, 'math', 'choice'], [43, 'math', 'choice'], [23, 'math', 'choice'], [1, 'korean', 'batchim'], [1, 'korean', 'spacing'], [1, 'korean', 'dictation'], [81, 'korean', 'dictation']];
  for (const [day, id, type] of cases) {
    const name = `${day}일 ${id} ${type}`;
    await t.step(name, async () => {
      await t.js(`(G.save.day = ${day}, goto('LESSON', { index: Day.schedule(${day}).findIndex(s => s.id === '${id}') }), G.scene.start(), (() => { const s = G.scene; const i = s.quiz.findIndex(q => q.type === '${type}'); s.qi = i; s.askQuestion(); })(), true)`);
      await sleep(250);
      await press(await t.js(wrongKey));
      await t.check(`${name}: 한 번 틀리면 아직 없음`, 'G.scene.missN === 1 && G.scene.hintText() === null');
      await press(await t.js(wrongKey));
      const h1 = await t.js('G.scene.hintText()');
      await t.check(`${name}: 두 번째 → ${h1}`, '!!G.scene.hintText()');
      await t.shot(`h-${day}-${type}-1`, name);
      await press(await t.js(wrongKey));
      await t.check(`${name}: 세 번째 → 다른 설명`, `G.scene.hintText() && G.scene.hintText() !== ${JSON.stringify(h1)}`);
      await t.shot(`h-${day}-${type}-2`, name);
      if (type === 'choice') {
        await press(await t.js("'opt-' + G.scene.quiz[G.scene.qi].answer"));
        await t.check(`${name}: 맞히면 사라짐`, 'G.scene.solved && G.scene.hintText() === null');
      }
    });
  }
  // 화면만: 나머지 종류
  const show = async (label, open) => {
    await t.js(`(${open}, true)`);
    await sleep(300);
    await t.check(`${label}: 힌트 있음`, '!!G.scene.hintText()');
    await t.shot(`s-${label}`, label);
  };
  const go = (game, day) => `G.save.day = ${day}, goto('LESSON', { slot: { id: 'x', label: '3교시', name: '시험', sub: '', place: 'class', game: '${game}', icon: '' } }), G.scene.start()`;
  await t.step('나머지 수업', async () => {
    await show('music', `${go('music', 90)}, G.scene.missN = 2, G.scene.seqMode = 'input', G.scene.filled = 1`);
    await show('drama', `${go('drama', 90)}, G.scene.missN = 2, G.scene.seqMode = 'input', G.scene.filled = 1`);
    await show('tidy', `${go('tidy', 90)}, G.scene.foods[0].wrong = 2`);
    await show('lunch', `${go('lunch', 90)}, G.scene.foods[0].wrong = 2`);
    await show('fold', `${go('art', 90)}, G.scene.missN = 2, G.scene.filled = 1`);
    await show('grid', `${go('art', 90)}, G.scene.qi = 2, G.scene.missN = 3`);
    await show('figure', `${go('art', 5)}, G.scene.missN = 2`);
    for (const [lv, d] of [[1, 1], [3, 41], [5, 81]]) await show(`english${lv}`, `G.save.day = ${d}, goto('LESSON', { slot: Day.AFTER_ENGLISH }), G.scene.start(), G.scene.qi = 2, G.scene.missN = ${lv === 1 ? 2 : 3}`);
    await show('special', `${go('sp-safety', 65)}, G.scene.missN = 3`);
  });
  // 모든 날의 모든 문제: 글귀가 온전하고 두 줄 안에 들어간다
  await t.step('100일 모든 문제', async () => {
    const r = await t.js(`(() => {
      const bad = [], seen = {}; let n = 0;
      const look = (q, where) => { const len = q.parts ? q.parts.length : 1;
        for (let f = 0; f < len; f++) for (const s of TeacherHint.quiz(q, f)) { n++;
          ctx.font = D.font(22);
          if (!s || /undefined|NaN|null|\\[object/.test(s) || G.scene.splitLines(s, 760).length > 1) bad.push(where + ': ' + s);
          const k = (q.board ? q.board.kind : q.mode || q.type); (seen[k] = seen[k] || []).length < 400 && seen[k].push(s); } };
      Fresh.begin();
      for (let d = 1; d <= 100; d++) { G.save.day = d; const L = Day.level(d);
        for (const u of ['calc', 'clock', 'shape']) makeMathQuiz(u, L).forEach(q => look(q, d + u));
        makeKoreanQuiz(L).forEach(q => look(q, d + 'ko')); makeEnglishQuiz(L).forEach(q => look(q, d + 'en')); makeArtQuiz(Day.difficulty(d)).forEach(q => look(q, d + 'art')); }
      for (const id of ['enter', 'safety', 'science']) makeSpecialQuiz(id).forEach(q => look(q, id));
      return { n, bad: bad.slice(0, 15), sample: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...new Set(v)].filter((_, i, a) => i % Math.ceil(a.length / 12) === 0)])) };
    })()`);
    console.error(JSON.stringify(r.sample, null, 1));
    await t.check(`힌트 ${r.n}개 글귀 이상 없음 ${r.bad.join(' | ')}`, `${r.bad.length} === 0`);
  });
};
