// 화면 점검용(흐름 시험 아님): 날짜를 바꿔 수학 칠판 종류와 3단계 급식 식판을 그려 본다.
// 상태는 t.js로 직접 바꾼다(기능 흐름은 phase1-3d-flow.mjs가 실제 입력으로 시험한다).
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/lesson-boards.mjs --url http://localhost:3100 --out test-results/lesson-boards
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(t, day, id, kindWanted) {
  const index = `Day.schedule(${day}).findIndex(s => s.id === '${id}')`;
  await t.js(`(G.save.day = ${day}, goto('LESSON', { index: ${index} }), G.scene.start(), true)`);
  if (kindWanted) {
    // 원하는 칠판 종류가 첫 문제가 되도록 문제 순서만 돌린다
    await t.js(`(() => { const q = G.scene.quiz; const i = q.findIndex(x => x.board.kind === '${kindWanted}'); if (i > 0) q.unshift(q.splice(i, 1)[0]); G.scene.qi = 0; G.scene.pad = G.scene.quiz[0].write ? G.scene.makePad(G.scene.quiz[0]) : null; return true; })()`);
  }
  await sleep(300);
}

export default async (t) => {
  await t.setDevice('1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && !!G.save");
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)"); // 짝꿍 안내는 guide.mjs에서 시험한다
  const boards = [
    [21, 'math', 'story', '계산 2단계 이야기 문제'],
    [24, 'math', 'expr', '계산 2단계 10 만들기'],
    [3, 'math', 'object', '모양 1단계 물건'],
    [23, 'math', 'shapes', '모양 2단계 세기'],
    [43, 'math', 'pattern', '모양 3단계 규칙'],
    [65, 'math', 'clock', '시계 4단계 5분'],
  ];
  for (const [day, id, kind, label] of boards) {
    await t.step(label, async () => {
      await open(t, day, id, kind);
      await t.check(`${label}: 첫 문제 칠판 종류`, `G.scene.quiz[0].board.kind === '${kind}' && Day.level(G.save.day) === ${Math.min(5, 1 + Math.floor((day - 1) / 20))}`);
      await t.shot(`board-${kind}`, label);
    });
  }
  await t.step('급식 3단계 (후식 칸)', async () => {
    await open(t, 83, 'lunch');
    await t.check('3단계 급식: 음식 6개, 칸 4개', "G.scene.foods.length === 6 && G.scene.cells.length === 4 && G.scene.foods.some(f => f.cat === 'dessert')");
    await t.shot('lunch-d3', '급식 3단계');
  });
  await t.step('체육관 중간놀이 (비 오는 날)', async () => {
    const day = await t.js("[...Array(30).keys()].map(i => i + 1).find(d => Day.weather(d) === 'rain')");
    await open(t, day, 'recess');
    await sleep(300);
    await t.check('비 오는 날 중간놀이는 체육관', "G.scene.slot.place === 'gym'");
    await t.shot('recess-gym', '체육관 중간놀이');
  });
};
