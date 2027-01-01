// 짝꿍 안내 시험: 처음 한 번만 나오는지, 안내 중 멈추는지, 다시 보기, 저장, 19가지 화면. PHONE=1이면 휴대폰 터치.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/guide.mjs --url http://localhost:3100 --out test-results/guide
// 장면 이동은 t.js로 하고, 안내 넘기기·일시정지·다시 보기는 실제 입력으로 한다.
import { skipMorning } from './morning-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
async function press(t, x, y) {
  const p = await t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await press(t, b.x, b.y);
}
async function key(t, type, code) {
  await t.cdp.send('Input.dispatchKeyEvent', { type, code, key: code });
}
const saved = 'JSON.parse(localStorage.getItem(SAVE_KEY)).guides';
const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(GUIDES.note[0].text)";

/** 출발 장면을 화면을 눌러 건너뛴다 */
async function skipLeave(t) {
  await t.waitFor("G.state === 'COMMUTE' && G.scene.mode === 'leave'");
  const p = await t.js('({ x: view.ox + 900 * view.scale, y: view.oy + 300 * view.scale })');
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await t.waitFor("G.scene.mode === 'walk'", { timeout: 2000 });
}
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor(ready, { timeout: 15000 });

  await t.step('문장·음성·연결', async () => {
    await t.check('수업마다 안내가 있음', 'Object.keys(LESSON_GAMES).every(id => GUIDES[id] || LESSON_GAMES[id].kind === "ceremony") && Object.keys(GUIDES).length === 42');
    await t.check('1~2장, 빈칸 빼고 15자 이내, 그림 있음', "Object.values(GUIDES).every(ps => ps.length >= 1 && ps.length <= 2 && ps.every(p => p.text.replace(/ /g, '').length <= 15 && GUIDE_DEMOS[p.demo]))");
    await t.check('문장이 말풍선 안에 들어감', 'Object.values(GUIDES).flat().every(p => { ctx.font = D.font(48); return ctx.measureText(p.text).width < 810; })');
    const ok = await t.js("Promise.all(Object.values(GUIDES).flat().map(p => Speech.has(p.text) ? fetch(Speech.items[p.text].normal).then(r => r.blob()).then(b => b.size > 3000) : false)).then(a => a.every(Boolean))");
    await t.check('모든 문장의 음성 파일이 열림', String(ok));
  });

  await t.step('옛 저장 값(guides 없음, 8일째)에서도 처음 한 번', async () => {
    await t.js("(() => { const s = JSON.parse(JSON.stringify(G.save)); delete s.guides; s.day = 8; localStorage.setItem(SAVE_KEY, JSON.stringify(s)); })()");
    await t.reload();
    await t.waitFor(ready, { timeout: 15000 });
    await tap(t, 'go');
    await t.check('아침 첫 안내', "G.state === 'MORNING' && G.guide.id === 'morning'");
    await skipMorning(t);
    await t.check('등교준비 첫 안내', "G.state === 'PREP' && G.guide.id === 'note' && G.guide.i === 0");
    await t.check('미리 만든 음성으로 읽음', "Speech.last.text === GUIDES.note[0].text && Speech.last.src.startsWith('audio/lines/')");
    const b = await t.js("(() => { const b = G.buttons.find(b => b.key === 'note-open'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()");
    await press(t, b.x, b.y);
    await t.check('안내 뒤의 버튼은 눌리지 않음', '!G.scene.noteOpen && !!G.guide');
    await tap(t, 'guide-next');
    await t.check('다음 장', "G.guide.i === 1 && !G.save.guides.note && Speech.last.text === GUIDES.note[1].text");
    await tap(t, 'guide-speak');
    await tap(t, 'guide-next');
    await t.check('알겠어요 → 저장, 이어서 기분 안내', `G.guide.id === 'mood' && ${saved}.note === true`);
    await sleep(1800);
    await t.shot(tag + 'mood', '기분 안내');
    await tap(t, 'guide-next');
    await t.check('기분 안내도 닫힘', `!G.guide && ${saved}.mood === true`);
    await tap(t, 'note-open');
    await tap(t, 'note-close');
    await t.check('코디 안내', "G.guide.id === 'dress'");
    await sleep(900);
    await t.shot(tag + 'dress', '코디 안내');
    await tap(t, 'guide-next');
    await tap(t, 'guide-next');
    await t.check('닫으면 코디를 할 수 있음', "!G.guide && G.scene.step === 'dress' && G.buttons.some(b => b.key === 'dress-done' && !b.disabled)");
  });

  await t.step('등굣길: 멈춤 · 도중에 나가기', async () => {
    await t.js("(goto('COMMUTE'), true)");
    await t.check('출발 장면 중에는 안내가 아직 안 나옴', "!G.guide && G.scene.mode === 'leave'");
    await skipLeave(t);
    await sleep(200);
    const s = await t.js("({ t: G.scene.t, x: G.scene.player.x, y: G.scene.player.y })");
    await key(t, 'keyDown', 'ArrowUp');
    await sleep(700);
    await key(t, 'keyUp', 'ArrowUp');
    await t.check('안내 중 신호 시간·아이가 멈춤', `G.guide.id === 'commute' && G.scene.t === ${s.t} && G.scene.player.y === ${s.y}`);
    await t.check('안내 중에는 ⏸ 버튼 없음', "!G.buttons.some(b => b.key === 'pause')");
    await t.shot(tag + 'commute', '등굣길 안내');
    await tap(t, 'guide-next');
    await t.js('(pause(), true)'); // 탭 숨김과 같은 상황
    await sleep(100);
    await t.check('안내 중 일시정지: 방법 보기 버튼은 없음', "G.paused && !G.buttons.some(b => b.key === 'guide-replay')");
    await tap(t, 'resume');
    await t.check('계속하면 안내가 이어짐', 'G.guide && G.guide.i === 1 && !G.paused');
    await t.js('(pause(), true)');
    await tap(t, 'to-title');
    await t.check('도중에 나가면 저장 안 됨', "G.state === 'TITLE' && !G.guide && !G.save.guides.commute");
    await t.js("(goto('COMMUTE'), true)");
    await skipLeave(t);
    await t.check('다시 들어오면 처음부터', "G.guide.id === 'commute' && G.guide.i === 0");
    await tap(t, 'guide-next');
    await tap(t, 'guide-next');
    await key(t, 'keyDown', 'ArrowUp');
    const walked = await t.waitFor(`!G.guide && G.scene.player.y < ${s.y} - 30`, { timeout: 8000 }).then(() => true, () => false);
    await key(t, 'keyUp', 'ArrowUp');
    await t.check('안내 뒤에는 걸어짐', String(walked));
  });

  await t.step('중간놀이: 시작 · 다시 보기', async () => {
    await t.js("(G.save.day = 7, Store.persist(), goto('LESSON', { index: 2 }), true)");
    await tap(t, 'lesson-start');
    await t.check('시작을 누르면 안내 먼저', "G.guide.id === 'rc-ball' && G.scene.phase === 'intro'");
    await tap(t, 'guide-next');
    await tap(t, 'guide-next');
    await t.check('안내 뒤 놀이 시작', "!G.guide && G.scene.phase === 'play'");
    await t.waitFor('G.scene.air.length > 0');
    await tap(t, 'pause');
    await sleep(100);
    await t.shot(tag + 'pause', '방법 보기가 있는 일시정지 화면');
    await tap(t, 'guide-replay');
    const at = await t.js('JSON.stringify([G.scene.timeLeft, G.scene.air.map(b => b.y)])');
    await sleep(800);
    await t.check('다시 보는 동안 시간·공이 멈춤', `G.guide.id === 'rc-ball' && !G.paused && JSON.stringify([G.scene.timeLeft, G.scene.air.map(b => b.y)]) === ${JSON.stringify(at)}`);
    await tap(t, 'guide-next');
    await tap(t, 'guide-next');
    await sleep(300);
    await t.check('닫으면 하던 놀이가 이어짐', `!G.guide && G.scene.phase === 'play' && G.scene.timeLeft < ${JSON.parse(at)[0]} && G.scene.timeLeft > 20`);
  });

  await t.step('새로고침 뒤 다시 안 나옴 · 스티커북', async () => {
    await t.reload();
    await t.waitFor(ready, { timeout: 15000 });
    await t.js("(goto('COMMUTE'), true)");
    await skipLeave(t);
    await t.check('본 안내는 다시 안 나옴', '!G.guide');
    await t.js("(goto('LESSON', { index: 2 }), true)");
    await tap(t, 'lesson-start');
    await t.check('바로 놀이 시작', "!G.guide && G.scene.phase === 'play'");
    await t.js("(G.save.stickers = [], goto('STICKER_BOOK', { back: 'TITLE' }), true)");
    await t.check('빈 스티커북에서는 안내 없음', '!G.guide && !G.save.guides.book');
    await t.js("(G.save.stickers = [{ id: '🦄', x: null, y: null }], goto('STICKER_BOOK', { back: 'TITLE' }), true)");
    await t.check('스티커가 있으면 안내', "G.guide.id === 'book'");
    await t.js("(goto('HOMEWORK_NOTE', { index: 5 }), true)");
    await sleep(300);
    await t.check('알림장 쓰기 안내', "G.guide.id === 'homework'");
    await t.shot(tag + 'homework', '알림장 쓰기 안내');
  });

  if (!PHONE) {
    await t.step('안내 화면 모두', async () => {
      await t.js("(goto('LESSON', { index: 0 }), true)");
      for (const id of await t.js('Object.keys(GUIDES)')) {
        const n = await t.js(`GUIDES['${id}'].length`);
        for (let i = 0; i < n; i++) {
          await t.js(`(Guide.open('${id}'), G.guide.i = ${i}, G.guide.t = 1, true)`);
          await sleep(60);
          await t.shot(`all-${id}-${i + 1}`, `${id} ${i + 1}`);
        }
      }
    });
  }
};
