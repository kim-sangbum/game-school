// 스티커북 시험: 저장 값(스티커 목록)만 t.js로 넣고, 붙이기·옮기기·크기·돌리기·떼기는 실제 마우스/터치로 한다. PHONE=1이면 휴대폰 터치.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/sticker-book.mjs --url http://localhost:3100 --out test-results/sticker-book
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
const scr = (t, x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
async function press(t, x, y) {
  const p = await scr(t, x, y);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await press(t, b.x, b.y);
}
async function ev(t, kind, p) {
  if (PHONE) await t.cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind], touchPoints: kind === 'up' ? [] : [{ x: p.x, y: p.y, id: 1 }] });
  else await t.cdp.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[kind], x: p.x, y: p.y, button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: 1 });
}
/** (x1,y1)에서 (x2,y2)로 끌기. before: 놓기 직전에 할 일 */
async function drag(t, x1, y1, x2, y2, before) {
  const a = await scr(t, x1, y1);
  const b = await scr(t, x2, y2);
  await ev(t, 'down', a);
  for (let i = 1; i <= 8; i++) {
    await ev(t, 'move', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 });
    await sleep(16);
  }
  if (before) await before();
  await ev(t, 'up', b);
  await sleep(100);
}
const TX = 1210;
const slotY = (i) => 118 + i * 104 + 52;
const S = (id) => `G.save.stickers.find(s => s.id === '${id}' && s.x != null)`;
const near = (id, x, y) => `Math.abs(${S(id)}.x - ${x}) <= 3 && Math.abs(${S(id)}.y - ${y}) <= 3`;
const saved = 'JSON.parse(localStorage.getItem(SAVE_KEY)).stickers';

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.book.start)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)"); // 짝꿍 안내는 guide.mjs에서 시험한다
  const tag = PHONE ? 'phone-' : '';

  await t.step('빈 스티커북', async () => {
    await t.shot(tag + 'title', '타이틀');
    await tap(t, 'sticker-book');
    await t.check('타이틀에서 열림, 빈 안내', "G.state === 'STICKER_BOOK' && G.scene.msg === LINES.book.empty");
    await tap(t, 'book-close');
    await t.check('닫으면 타이틀', "G.state === 'TITLE'");
  });

  await t.step('붙이기 · 옮기기', async () => {
    // 옛 저장 형식 그대로 (page·size·rot 없음). 최근 것이 상자 맨 위: 🦄 🐬 🦊 🐼 / 🐨
    await t.js("(G.save.stickers = ['🐨','🐼','🦊','🐬','🦄','🦄'].map(id => ({ id, x: null, y: null })), Store.persist(), true)");
    await tap(t, 'sticker-book');
    await t.check('같은 스티커는 ×2로 묶임, 종류 수', "G.scene.trayGroups().length === 5 && G.scene.trayGroups()[0].length === 2 && G.scene.trayPages() === 2");
    await drag(t, TX, slotY(0), 440, 300);
    await t.check('상자 → 도화지: 놓은 자리에 붙고 저장', `${near('🦄', 300, 200)} && ${saved}.filter(s => s.x != null).length === 1`);
    await t.check('한 장은 상자에 남음', "G.scene.trayGroups().find(g => g[0].id === '🦄').length === 1");
    await drag(t, 440, 300, 700, 400);
    await t.check('붙인 스티커 옮기기', near('🦄', 560, 300));
    await drag(t, 700, 400, 60, 690);
    await t.check('도화지 밖에 놓으면 제자리', near('🦄', 560, 300));
    await drag(t, 700, 400, 1136, 656);
    await t.check('가장자리에서는 잘리지 않게 안쪽으로', near('🦄', 952, 512));
    await t.check('가장자리에서도 도구 버튼이 도화지 안', "G.buttons.filter(b => ['book-bigger','book-smaller','book-rotate'].includes(b.key)).every(b => b.x >= 140 && b.x + b.w <= 1140 && b.y >= 100 && b.y + b.h <= 660)");
    await drag(t, 1092, 612, 500, 330);
    await drag(t, TX, slotY(1), 260, 180); // 🐬 (남은 🦄이 첫 칸)
    await t.check('두 번째 스티커', near('🐬', 120, 80));
  });

  await t.step('크게 · 작게 · 돌리기', async () => {
    await press(t, 900, 200);
    await t.check('빈 곳을 누르면 선택 해제', "!G.scene.selected && G.scene.msg === LINES.book.start && !G.buttons.some(b => b.key === 'book-rotate')");
    await press(t, 500, 330);
    await t.check('누르면 선택 (자리 그대로)', `G.scene.selected === ${S('🦄')} && ${near('🦄', 360, 230)}`);
    await tap(t, 'book-bigger');
    await tap(t, 'book-rotate');
    await t.check('크게 + 45° 저장', `${S('🦄')}.size === 2 && ${S('🦄')}.rot === 1 && ${saved}.some(s => s.size === 2 && s.rot === 1)`);
    await t.check('가장 크면 크게 버튼 잠김', "G.buttons.find(b => b.key === 'book-bigger').disabled");
    await t.shot(tag + 'edit', '크게·작게·돌리기');
    await tap(t, 'book-smaller');
    await tap(t, 'book-smaller');
    await t.check('작게 2번 → 가장 작음', `${S('🦄')}.size === 0 && G.buttons.find(b => b.key === 'book-smaller').disabled`);
    for (let i = 0; i < 7; i++) await tap(t, 'book-rotate');
    await t.check('8번 돌리면 처음 방향', `${S('🦄')}.rot === 0`);
  });

  await t.step('도화지 넘기기 · 상자 더 보기 · 떼기', async () => {
    for (let i = 1; i < 4; i++) {
      await tap(t, 'book-page-' + i);
      await t.check(`${i + 1}번 도화지는 비어 있음`, `G.scene.page === ${i} && G.scene.placed().length === 0`);
      await drag(t, TX, slotY(0), 300 + i * 150, 420);
      await t.check(`${i + 1}번 도화지에 붙음`, `G.scene.placed().length === 1 && G.scene.placed()[0].page === ${i}`);
      await press(t, 1000, 160);
      await t.shot(`${tag}page-${i + 1}`, `${i + 1}번 도화지`);
    }
    await tap(t, 'book-page-0');
    await t.check('첫 도화지는 그대로', 'G.scene.placed().length === 2');
    const n = await t.js('G.save.stickers.length');
    await drag(t, 260, 180, TX, 400, () => t.shot(tag + 'peel', '떼는 중'));
    await t.check('상자로 떼기: 사라지지 않음', `!${S('🐬')} && G.save.stickers.length === ${n} && G.scene.trayGroups()[0][0].id === '🐬'`);
    await t.js("(G.save.stickers.push(...STICKERS.slice(5).map(id => ({ id, x: null, y: null }))), true)");
    const pages = await t.js('G.scene.trayPages()');
    await tap(t, 'tray-next');
    await t.check('더 보기: 다음 4종', 'G.scene.trayPage === 1');
    const second = await t.js('G.scene.trayGroups()[4][0].id');
    await drag(t, TX, slotY(0), 800, 500);
    await t.check('둘째 쪽 스티커 붙이기', near(second, 660, 400));
    for (let i = 1; i < pages; i++) await tap(t, 'tray-next');
    await t.check('더 보기는 처음으로 돌아옴', 'G.scene.trayPage === 0');
    await t.shot(tag + 'full', '30종');
  });

  await t.step('일시정지 · 새로고침', async () => {
    const at = await t.js(`JSON.stringify(G.save.stickers)`);
    const a = await scr(t, 500, 330);
    const b = await scr(t, 900, 200);
    await ev(t, 'down', a);
    await ev(t, 'move', b);
    await t.js('(pause(), true)'); // 끄는 중에 화면이 숨겨진 상황
    await ev(t, 'up', b);
    await t.check('끄는 중 일시정지 → 제자리', `G.paused && !G.scene.drag && JSON.stringify(G.save.stickers) === ${JSON.stringify(at)}`);
    await tap(t, 'resume');
    await tap(t, 'book-page-2');
    await t.reload();
    await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 15000 });
    await tap(t, 'sticker-book');
    await t.check('새로고침해도 자리·도화지 유지', `G.scene.page === 2 && G.scene.placed().length === 1 && G.save.stickers.some(s => s.id === '🦄' && s.x === 360 && s.y === 230 && s.size === 0)`);
    await tap(t, 'book-close');
  });

  await t.step('학교에서 열고 닫기', async () => {
    await t.js("(Object.assign(G.save, { arrivedDay: G.save.day, todayDay: G.save.day, todayPeriod: 2 }), goto('SCHOOL', {}), true)");
    await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'ArrowUp', key: 'ArrowUp' });
    await sleep(700);
    await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ArrowUp', key: 'ArrowUp' });
    await sleep(200);
    const p = await t.js('({ x: G.scene.player.x, y: G.scene.player.y, yaw: G.scene.yaw })');
    await t.check('걸어서 움직였음', `${p.x} > 160`);
    await t.shot(tag + 'school', '학교 스티커북 버튼');
    await tap(t, 'sticker-book');
    await t.check('학교에서 열림', "G.state === 'STICKER_BOOK'");
    await tap(t, 'book-close');
    await t.check('서 있던 자리로 돌아옴', `G.state === 'SCHOOL' && G.scene.index === 2 && Math.abs(G.scene.player.x - ${p.x}) < 1 && Math.abs(G.scene.player.y - ${p.y}) < 1 && G.scene.yaw === ${p.yaw}`);
  });

  await t.step('하교 화면에서 열고 닫기', async () => {
    await t.js("(G.stars = 7, goto('GAME_OVER'), true)");
    const praise = await t.js('G.scene.praise');
    await sleep(300);
    await t.shot(tag + 'gameover', '하교 화면');
    await tap(t, 'sticker-book');
    await tap(t, 'book-close');
    await t.check('하교 화면으로 돌아오고 별·칭찬 그대로', `G.state === 'GAME_OVER' && G.stars === 7 && G.scene.praise === ${JSON.stringify(praise)}`);
  });
};
