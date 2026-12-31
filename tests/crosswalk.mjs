// 신호등 기다리기: 언제 도착해도 빨간불에서 기다린 뒤 초록불에 건넌다. 걷기 시험이라 단독으로 돌린다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/crosswalk.mjs --url http://localhost:3100 --out test-results/crosswalk
// 횡단보도 근처까지는 t.js로 옮기고, 도착·진입·건너기는 실제 방향키로 한다.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (t, type, code) => t.cdp.send('Input.dispatchKeyEvent', { type, code, key: code });
async function walk(t, code, cond, timeout = 8000) {
  await key(t, 'keyDown', code);
  try { await t.waitFor(cond, { timeout, interval: 30 }); } finally { await key(t, 'keyUp', code); }
}
const Y = 'G.scene.player.y';
export default async (t) => {
  await t.setDevice('1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.signal.wait) && Speech.has(LINES.signal.go)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");
  for (const [id, i, x, delay] of [['A', 0, 980, 0], ['B', 1, 1980, 0], ['A', 0, 980, 4500], ['B', 1, 1980, 9000]]) {
    const cw = `G.scene.crosswalks[${i}]`;
    await t.step(`횡단보도 ${id}, ${delay / 1000}초 늦게 도착`, async () => {
      await t.js(`(goto('COMMUTE'), G.scene.endLeave(), Object.assign(G.scene.player, { x: ${x} - 180, y: 1062 }), true)`);
      await sleep(delay + 300);
      await t.check('다가가는 동안 빨간불 유지', `${cw}.wait === 'hold' && !G.scene.isGreen(${cw})`);
      if (!delay) await t.shot(`near-${id}`, '다가가는 중');
      await walk(t, 'ArrowRight', `G.scene.player.x >= ${x}`);
      await t.check('도착하면 기다리라고 안내', `${cw}.wait === 'count' && ${cw}.say === LINES.signal.wait && Speech.last.text === LINES.signal.wait`);
      const at = await t.js(`G.scene.t - (G.scene.phase(${cw}) + 2)`); // 도착한 때
      await key(t, 'keyDown', 'ArrowUp');
      await sleep(900);
      await key(t, 'keyUp', 'ArrowUp');
      await t.check('빨간불에는 못 들어감', `!G.scene.isGreen(${cw}) && ${Y} >= 1011 && ${cw}.violations === 1`);
      if (!delay) await t.shot(`wait-${id}`, '기다리는 중');
      await t.waitFor(`G.scene.isGreen(${cw})`, { timeout: 15000, interval: 20 });
      const waited = (await t.js('G.scene.t')) - at;
      await t.check(`도착 뒤 약 5초 기다림 (${waited.toFixed(1)})`, String(waited >= 4.95 && waited < 5.6));
      await t.check('초록불이 되면 건너라고 안내', `${cw}.say === LINES.signal.go`);
      const stars = await t.js('G.stars');
      await walk(t, 'ArrowUp', `${Y} < 845 || G.scene.mode !== 'walk'`);
      await t.check('건너면 별 +1', `G.stars === ${stars} + 1`);
      await t.waitFor(`G.scene.phase(${cw}) < 3 || G.state !== 'COMMUTE'`, { timeout: 12000 });
      await t.check('그다음은 평소처럼 신호가 돎', `G.state !== 'COMMUTE' || (${cw}.wait === null && !G.scene.isGreen(${cw}))`);
    });
  }
};
