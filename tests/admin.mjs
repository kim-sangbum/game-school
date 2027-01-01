// 관리자 모드: 번호, 연습장(아이 기록 그대로), 날짜·내용 바로 열기, 넘기기·목록. PHONE=1이면 휴대폰 터치
// ONLY=pin|open|flow
// 실행: ONLY=pin node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/admin.mjs --url http://localhost:3100 --out test-results/admin
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE, ONLY } = process.env;
const KEY = 'hakgyo-ganeun-gil.save.v1';
export async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 6000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  await (PHONE ? t.tapAt(p.x, p.y) : t.clickAt(p.x, p.y));
  await sleep(140);
}
async function press(t, sel) {
  const p = await t.js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await (PHONE ? t.tapAt(p.x, p.y) : t.clickAt(p.x, p.y));
  await sleep(140);
}
const type = async (t, text) => { await t.cdp.send('Input.insertText', { text }); await sleep(80); };
async function enter(t) {
  await tap(t, 'parent');
  await press(t, '#gate-ok');
  await press(t, '#admin-open');
  await type(t, '2580');
  await press(t, '#admin-ok');
  await t.waitFor("G.state === 'ADMIN'");
}
export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE'", { timeout: 30000 });
  await t.js("(() => { G.save.day = 7; G.save.maxDay = 9; G.save.points = 33; G.save.tkdBelt = 1; Store.persist(); })()");
  const before = await t.js(`localStorage.getItem('${KEY}')`);
  const same = async (name) => t.check(name, `localStorage.getItem('${KEY}') === ${JSON.stringify(before)}`);

  if (!ONLY || ONLY === 'pin') {
    await tap(t, 'parent');
    await press(t, '#gate-ok');
    await t.js("document.querySelector('#admin-open').scrollIntoView({ block: 'center' })");
    await t.shot('parent', '부모님 화면의 관리자 모드');
    await press(t, '#admin-open');
    await type(t, '12');
    await press(t, '#admin-ok');
    await t.check('번호는 숫자 4자리여야 한다', "!G.admin && document.getElementById('parent-body').textContent.includes('숫자 4개')");
    await type(t, '2580');
    await press(t, '#admin-ok');
    await t.check('처음에는 번호를 정하고 들어간다', "G.state === 'ADMIN' && !!G.admin && Admin.pin() === '2580'");
    await sleep(300);
    await t.shot('admin', '관리자 모드 목록');
    await tap(t, 'admin-exit');
    await t.check('나가면 아이의 진도 그대로', "G.state === 'TITLE' && !G.admin && G.save.day === 7 && G.save.points === 33");
    await tap(t, 'parent');
    await press(t, '#gate-ok');
    await press(t, '#admin-open');
    await type(t, '1111');
    await press(t, '#admin-ok');
    await t.check('번호가 다르면 못 들어간다', "!G.admin && document.getElementById('parent-body').textContent.includes('번호가 달라요')");
    await type(t, '2580');
    await press(t, '#admin-ok');
    await t.check('맞는 번호로 다시 들어간다', "G.state === 'ADMIN'");
    await same('저장된 진도는 그대로');
  }
  if (!ONLY || ONLY === 'open') {
    await enter(t);
    await tap(t, 'month-3');
    await tap(t, 'day-64');
    await t.check('아직 안 간 날도 고른다', 'G.save.day === 64');
    // 모든 단추: 열기 → 바로 목록으로
    const keys = await t.js("G.buttons.filter(b => b.key.startsWith('go-')).map(b => b.key)");
    const bad = [];
    for (const k of keys) {
      await tap(t, k);
      await sleep(120);
      const st = await t.js("({ s: G.state, d: G.save.day, g: G.scene.slot && G.scene.slot.game })");
      if (st.s === 'ADMIN' || st.d !== 64 || (k.startsWith('go-sub-') && st.g !== k.slice(7)) || (k.startsWith('go-rc') && st.g !== k.slice(3))) bad.push(k + JSON.stringify(st));
      await tap(t, 'admin-list');
      await t.waitFor("G.state === 'ADMIN'");
    }
    await t.check(`단추 ${keys.length}개가 모두 그 내용을 연다 ${bad.join(' ')}`, String(keys.length >= 38 && !bad.length));
    await same('저장된 진도는 그대로');
  }
  if (!ONLY || ONLY === 'flow') {
    await enter(t);
    await tap(t, 'day-4');
    // 하루를 넘기기만으로 끝까지
    await tap(t, 'go-morning');
    const seen = [];
    for (let i = 0; i < 50; i++) {
      const s = await t.js("G.state + (G.state === 'LESSON' ? G.scene.index + G.scene.phase[0] : '')");
      if (seen[seen.length - 1] !== s) seen.push(s);
      if (s === 'COMMUTE' && seen.length < 4) await t.shot('bar', '길에서 목록·넘기기 단추');
      if (s === 'LESSON0i') await t.shot('bar-lesson', '수업에서 목록·넘기기 단추');
      if (s === 'GAME_OVER') break;
      await tap(t, 'admin-skip');
    }
    await t.check(`넘기기만으로 하루 끝까지: ${seen.join('>')}`, String(seen.at(-1) === 'GAME_OVER' && [0, 1, 2, 3, 4].every((i) => seen.includes(`LESSON${i}i`))));
    await tap(t, 'admin-skip');
    await t.check('집에서 넘기면 다음 날 아침', "G.state === 'MORNING' && G.save.day === 5");
    await tap(t, 'admin-list');
    // 하나만 고른 수업은 목록으로 돌아온다. 그림도 아이의 작품에 들어가지 않는다
    const arts = await t.js('G.admin.art && JSON.stringify(localStorage.getItem(ART_KEY))');
    await tap(t, 'go-sub-korean');
    await tap(t, 'admin-skip');
    await tap(t, 'lesson-next');
    await t.check('고른 수업이 끝나면 목록으로', "G.state === 'ADMIN'");
    await t.check('작품 저장소도 그대로', `JSON.stringify(localStorage.getItem(ART_KEY)) === ${JSON.stringify(arts)}`);
    await same('저장된 진도는 그대로');
    // 놀던 중에 새로고침해도 아이의 진도로
    await t.goto();
    await t.waitFor("G.state === 'TITLE'", { timeout: 30000 });
    await t.check('새로고침하면 아이의 진도', '!G.admin && G.save.day === 7 && G.save.points === 33 && G.save.tkdBelt === 1');
  }
};
