// 횡단보도 예절: 노란 안전선, 우측통행 안내, 손 들고 좌우 살피기 (등교·하교). 걷기 시험이라 단독으로 돌린다. (PHONE=1)
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/crossing-manners.mjs --url http://localhost:3100 --out test-results/crossing-manners
// 횡단보도 앞까지는 t.js로 옮기고, 안전선을 밟고 건너는 것은 실제 방향키로 한다.
const key = (t, type, code) => t.cdp.send('Input.dispatchKeyEvent', { type, code, key: code });
async function walk(t, code, cond, timeout = 8000) {
  await key(t, 'keyDown', code);
  try { await t.waitFor(cond, { timeout, interval: 20 }); } finally { await key(t, 'keyUp', code); }
}
const S = 'G.scene';
export default async (t) => {
  await t.setDevice(process.env.PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.signal.line) && Speech.has(LINES.signal.right)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), G.save.day = 8, Store.persist(), true)");
  for (const [name, home, i, x, lane] of [['등교 A', 0, 0, 1020, '오른쪽'], ['등교 B', 0, 1, 1940, '왼쪽'], ['하교 A', 1, 0, 940, '오른쪽'], ['하교 B', 1, 1, 2020, '왼쪽']]) {
    const cw = `${S}.crosswalks[${i}]`;
    const id = `${home ? 'home' : 'go'}-${i ? 'B' : 'A'}`;
    await t.step(name, async () => {
      await t.js(`(goto('COMMUTE', ${home ? '{ home: true }' : ''}), ${home ? `${S}.leaveGate('main')` : `${S}.endLeave()`}, Object.assign(${S}.player, { x: ${x}, y: ${home ? 812 : 1060} }), ${S}.followCamera(1), true)`);
      await t.waitFor(`${cw}.wait === 'count'`, { timeout: 3000 });
      await t.check('안전선 뒤에서는 반짝이지 않음', `!${S}.safeLineAt() && ${S}.lineCd === 0 && ${S}.crossK === 0`);
      await t.shot(`${id}-wait`, '안전선 뒤에서 기다리기');
      await walk(t, 'ArrowUp', `!!${S}.safeLineAt()`);
      await t.waitFor(`${S}.lineGlow.visible`, { timeout: 2000, interval: 15 });
      await t.check('안전선을 밟으면 글로 알려 줌', `${S}.buddySay && ${S}.buddySay.text === LINES.signal.line && ${cw}.violations === 0 && !(Speech.last && Speech.last.text === LINES.signal.line)`);
      await t.shot(`${id}-line`, '빨간불에 안전선 밟음');
      await t.check('손은 아직 내림', `${S}.crossK === 0`);
      await t.waitFor(`${S}.isGreen(${cw})`, { timeout: 9000, interval: 20 });
      await t.waitFor(`${S}.crossK > 0.9 && ${S}.avatar.head.rotation.y > 0.5`, { timeout: 2000, interval: 15 });
      await t.check('초록불이 되면 손을 들고 왼쪽부터 봄, 선은 안 반짝임', `${S}.avatar.arms[0].rotation.z < -2.2 && !${S}.lineGlow.visible`);
      const hits = await t.js('G.hits');
      await key(t, 'keyDown', 'ArrowUp');
      try {
        await t.waitFor(`!!${S}.player.crossing && ${S}.avatar.head.rotation.y < -0.5`, { timeout: 4000, interval: 15 });
        await t.check('건너면서 오른쪽도 봄', `${S}.avatar.arms[0].rotation.z < -2.2`);
        await t.check(`${lane}으로 건널 때 안내`, `!!(${S}.buddySay && ${S}.buddySay.text === LINES.signal.right) === ${lane === '왼쪽'}`);
        await key(t, 'keyUp', 'ArrowUp'); // 사진은 잠깐 멈춰서 찍는다
        await t.shot(`${id}-cross`, `${lane}으로 건너는 중`);
        await key(t, 'keyDown', 'ArrowUp');
        await t.waitFor(`G.state !== 'COMMUTE' || (!${S}.player.crossing && (${home} ? ${S}.player.y > 1014 : ${S}.player.y < 846))`, { timeout: 5000, interval: 15 });
      } finally { await key(t, 'keyUp', 'ArrowUp'); }
      await t.check(lane === '오른쪽' ? '오른쪽으로 건너면 1점' : '왼쪽으로 건너면 점수 없음', `G.hits === ${hits} + ${lane === '오른쪽' ? 1 : 0}`);
      await t.waitFor(`G.state !== 'COMMUTE' || ${S}.crossK === 0`, { timeout: 3000 });
      await t.check('다 건너면 손을 내리고 앞을 봄', `G.state !== 'COMMUTE' || (Math.abs(${S}.avatar.head.rotation.y) < 0.02 && Math.abs(${S}.avatar.arms[0].rotation.z + 0.14) < 0.03)`);
    });
  }
};
