// 포인트·편의점·산 스티커, 같은 안내 음성 한 번만, 별핀. 저장 값과 시작 자리만 t.js로 넣고 걷기·누르기·끌기는 실제 입력으로 한다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/store.mjs --url http://localhost:3100 --out test-results/store
// ONLY=shop|deco|walk|points|voice|pin 하나만, PHONE=1이면 휴대폰 터치.
import { standOn } from './spot-helper.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
const want = (n) => !ONLY || ONLY === n;
const P = 'G.scene.player';
const scr = (t, x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 8000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  const p = await scr(t, b.x, b.y);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(120);
}
async function ev(t, kind, p) {
  if (PHONE) await t.cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind], touchPoints: kind === 'up' ? [] : [{ x: p.x, y: p.y, id: 1 }] });
  else await t.cdp.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[kind], x: p.x, y: p.y, button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: 1 });
}
async function drag(t, x1, y1, x2, y2) {
  const a = await scr(t, x1, y1);
  const b = await scr(t, x2, y2);
  await ev(t, 'down', a);
  for (let i = 1; i <= 8; i++) {
    await ev(t, 'move', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 });
    await sleep(16);
  }
  await ev(t, 'up', b);
  await sleep(150);
}
const DIR = { up: ['ArrowUp', 0, -105], down: ['ArrowDown', 0, 105], left: ['ArrowLeft', -105, 0], right: ['ArrowRight', 105, 0] };
async function walk(t, dir, cond, timeout = 20000) {
  const [code, dx, dy] = DIR[dir];
  if (PHONE) {
    await ev(t, 'down', await scr(t, 175, 535));
    await ev(t, 'move', await scr(t, 175 + dx, 535 + dy));
  } else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code });
  try { await t.waitFor(cond, { timeout, interval: 20 }); } finally {
    if (PHONE) await ev(t, 'up', {});
    else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code });
  }
  await sleep(60);
}
const at = (x, y) => [140 + x * 0.84, 104 + y * 0.84];
const SAVED = 'JSON.parse(localStorage.getItem(SAVE_KEY))';

export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.store.hello)", { timeout: 20000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { if (id !== 'store') G.save.guides[id] = true; }), Store.persist(), true)");

  if (want('shop')) {
    await t.step('편의점: 진열과 사기', async () => {
      await t.check('60종, 이름이 겹치지 않음, 기존 스티커와 다름', "(() => { const a = Object.keys(SHOP_BY_ID); return a.length === 60 && SHOP_TABS.flatMap(x => x.items).length === 60 && new Set(Object.values(SHOP_BY_ID).map(x => x.name)).size === 60 && a.every(id => id.length <= 16 && !STICKERS.includes(id)); })()");
      await t.check('값은 20·40·80', "[...new Set(SHOP_TABS.map(x => x.price))].join() === '20,40,80'");
      await t.js("(G.save.points = 50, G.save.stickers = [{ id: '🦄', x: null, y: null }], goto('STORE'), true)");
      await sleep(300);
      await t.check('처음 오면 짝꿍 안내', "G.guide && G.guide.id === 'store'");
      await t.shot(tag + 'guide', '편의점 안내');
      await tap(t, 'guide-next');
      await tap(t, 'guide-next');
      const tabs = await t.js('SHOP_TABS.map(x => x.id)');
      await t.js("(window.__txt = new Set(), (() => { const f = D.text; D.text = (s, ...a) => { __txt.add(String(s)); return f(s, ...a); }; })(), true)");
      for (const id of tabs) {
        await t.js('(__txt.clear(), true)');
        await tap(t, 'shop-tab-' + id);
        await sleep(400);
        await t.check(id + ' 칸에 값이 바르게 보임', `__txt.has(SHOP_TABS[G.scene.tab].price + '점') && ![...__txt].some(x => /undefined|NaN/.test(x))`);
        await t.shot(`${tag}tab-${id}`, id);
      }
      await t.check('모든 단추가 서로 겹치지 않고 화면 안', "G.buttons.every((a, i) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 1280 && a.y + a.h <= 720 && G.buttons.every((b, j) => i === j || !U.overlap(a, b)))");
      await tap(t, 'shop-#m-pinwheel');
      await t.check('모자라면 못 삼', "G.buttons.find(b => b.key === 'shop-buy').disabled && G.scene.msg === LINES.store.short");
      await t.shot(tag + 'short', '포인트 모자람');
      await tap(t, 'shop-no');
      await tap(t, 'shop-tab-word');
      for (let i = 1; i <= 2; i++) {
        await tap(t, 'shop-#w-best');
        if (i === 1) await t.shot(tag + 'pick', '살까요');
        await tap(t, 'shop-buy');
        await t.check(`${i}장째 삼: 포인트 ${50 - i * 20}, 저장됨`, `G.save.points === ${50 - i * 20} && ${SAVED}.points === ${50 - i * 20} && ${SAVED}.stickers.filter(s => s.id === '#w-best').length === ${i}`);
      }
      await t.js("(G.save.points = 300, true)");
      await tap(t, 'shop-tab-big');
      await tap(t, 'shop-#b-sea');
      await tap(t, 'shop-buy');
      await sleep(600);
      await t.shot(tag + 'sold', '산 스티커가 스티커북으로');
      await tap(t, 'shop-tab-move');
      await tap(t, 'shop-#m-firework');
      await tap(t, 'shop-buy');
      await t.check('남은 포인트 180', 'G.save.points === 180');
    });
    await t.step('산 스티커 붙이기 · 떼기', async () => {
      await tap(t, 'sticker-book');
      await t.check('편의점에서 스티커북 열림, 모은 수에는 안 셈', "G.state === 'STICKER_BOOK' && G.scene.trayGroups().length === 4");
      const slot = (i) => [1041 + (i % 3) * 90, 166 + Math.floor(i / 3) * 88];
      await drag(t, ...slot(0), ...at(250, 300)); // 불꽃놀이
      await t.check('붙으면 상자에서 사라짐', "G.save.stickers.filter(s => s.id === '#m-firework' && s.x === 250).length === 1 && G.scene.trayGroups().length === 3 && G.scene.msg === LINES.book.shop");
      await drag(t, ...slot(0), ...at(620, 300)); // 큰 그림
      await t.check('큰 그림은 1.8배', "G.scene.sizeOf(G.scene.selected) === 96 * 1.8 && G.scene.selected.id === '#b-sea'");
      await tap(t, 'book-bigger');
      await tap(t, 'book-rotate');
      await drag(t, ...slot(0), ...at(880, 120)); // 최고!
      await t.shot(tag + 'book', '산 스티커를 붙인 스티커북');
      const n = await t.js('G.save.stickers.length');
      await drag(t, ...at(250, 300), 1130, 400);
      await t.check('떼기 전에 묻고, 아직 그대로', `G.scene.peel && G.save.stickers.length === ${n} && G.scene.peel.x === 250 && G.scene.msg === LINES.book.peel`);
      await t.shot(tag + 'peel', '뗄까요');
      await tap(t, 'peel-no');
      await t.check('그대로 둘래요', `!G.scene.peel && G.save.stickers.length === ${n}`);
      await drag(t, ...at(250, 300), 1130, 400);
      await tap(t, 'peel-yes');
      await t.check('뗄래요: 사라지고 저장됨', `G.save.stickers.length === ${n - 1} && !${SAVED}.stickers.some(s => s.id === '#m-firework')`);
      await t.js("(G.scene.trayPage = 0, true)");
      const gi = await t.js("G.scene.trayGroups().findIndex(g => g[0].id === '🦄')");
      await drag(t, ...slot(gi), ...at(150, 450));
      await drag(t, ...at(150, 450), 1130, 400);
      await t.check('모은 스티커는 전처럼 상자로', "!G.scene.peel && G.save.stickers.some(s => s.id === '🦄' && s.x === null)");
      await tap(t, 'book-close');
      await t.check('닫으면 보던 칸으로', "G.state === 'STORE' && G.scene.shelf().id === 'move' && !G.guide");
      await t.reload();
      await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 20000 });
      await t.check('새로고침해도 포인트·산 스티커 유지', "G.save.points === 180 && G.save.stickers.filter(s => s.id === '#w-best').length === 2 && G.save.stickers.some(s => s.id === '#b-sea' && s.size === 2 && s.rot === 1)");
    });
    await t.step('60종 모두 그려짐', async () => {
      for (const ids of ['word,pattern', 'glitter,big', 'move']) {
        await t.js(`(() => { const list = SHOP_TABS.filter(x => '${ids}'.split(',').includes(x.id)).flatMap(x => x.items); G.save.stickers = list.map((it, i) => ({ id: it.id, x: 90 + (i % 6) * 164, y: 75 + Math.floor(i / 6) * 135, page: 0, size: it.scale ? 0 : 1, rot: 0 })); G.save.bookPage = 0; goto('STICKER_BOOK', {}); return true; })()`);
        await sleep(700);
        await t.shot(`${tag}all-${ids.replace(',', '-')}`, ids);
      }
      const ms = await t.js("(() => { const t0 = performance.now(); for (let i = 0; i < 30; i++) { G.scene.t += 0.03; render(); } ctx.getImageData(0, 0, 1, 1); return (performance.now() - t0) / 30; })()");
      await t.check(`움직이는 16장 한 번 그리기 ${ms.toFixed(1)}ms`, String(ms < 60));
    });
  }

  if (want('deco')) {
    await t.step('꾸미기 진열대', async () => {
      await t.js("(G.save.guides.store = true, G.save.points = 1000, G.save.owned = [], goto('STORE'), true)");
      await tap(t, 'dept-deco');
      for (const id of await t.js('DECO_TABS.map(x => x.id)')) {
        await tap(t, 'shop-tab-' + id);
        await t.waitFor('G.scene.shelf().items.every(i => DressCard.get(i.cat, i.id))', { timeout: 15000 });
        await sleep(200);
        await t.check(id + ': 단추가 겹치지 않고 화면 안', "G.buttons.every((a, i) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 1280 && a.y + a.h <= 720 && G.buttons.every((b, j) => i === j || !U.overlap(a, b)))");
        await t.shot(`${tag}deco-${id}`, id);
      }
      await tap(t, 'shop-tab-pins');
      await tap(t, 'shop-headwear-berrypin');
      await t.check('사기 전에 입은 모습', 'G.scene.look && G.scene.msg === LINES.store.askDeco');
      await t.shot(tag + 'deco-pick', '입어 본 모습');
      await tap(t, 'shop-buy');
      await t.check('150점, 내 것, 저장됨, 아직 안 입음', `G.save.points === 850 && ${SAVED}.owned.join() === 'headwear:berrypin' && G.save.avatar.look.headwear === 'ribbon'`);
      await t.shot(tag + 'deco-bought', '샀어요');
      await tap(t, 'deco-wear');
      await t.check('바로 입음', `${SAVED}.avatar.look.headwear === 'berrypin' && !G.scene.pick`);
      await sleep(200);
      await t.shot(tag + 'deco-mine', '있어요 표시');
      await tap(t, 'shop-headwear-berrypin');
      await t.check('또 사지 않음', "!G.buttons.some(b => b.key === 'shop-buy') && G.scene.msg === LINES.store.have");
      await tap(t, 'deco-later');
      await tap(t, 'shop-tab-clothes');
      await tap(t, 'shop-top-princess');
      await tap(t, 'shop-buy');
      await tap(t, 'deco-later');
      await t.check('나중에: 샀지만 안 입음', "G.save.points === 250 && G.save.owned.includes('top:princess') && G.save.avatar.look.top === 'hoodie'");
      await tap(t, 'shop-top-hanbok');
      await t.check('모자라면 못 삼', "G.buttons.find(b => b.key === 'shop-buy').disabled && G.scene.msg === LINES.store.short");
      await tap(t, 'shop-no');
      await tap(t, 'sticker-book');
      await tap(t, 'book-close');
      await t.check('스티커북에 다녀와도 보던 진열대', "G.scene.shelf().id === 'clothes'");
      await t.js("(G.save.guides.dress = true, goto('PREP'), G.scene.step = 'dress', true)");
      await tap(t, 'tab-top');
      await t.check('옷장에 드레스가 나옴', "G.buttons.some(b => b.key === 'item-top-princess') && !G.buttons.some(b => b.key === 'item-top-hanbok')");
    });
  }

  if (want('walk')) {
    await t.step('걸어서 편의점에', async () => {
      const go = (dir, cond, ms) => walk(t, dir, cond, ms);
      await t.js("(G.save.guides.store = true, goto('COMMUTE'), G.scene.endLeave(), Object.assign(G.scene.player, { x: 1840, y: 1050 }), G.scene.buddy = { x: 1800, y: 1050 }, G.scene.yaw = Math.PI, G.scene.followCamera(1), true)");
      await sleep(300);
      await t.shot(tag + 'store-morning', '아침 편의점 문');
      await standOn(t, 'store', go);
      await t.waitFor('(G.scene.buddySay || {}).text === LINES.store.later', { timeout: 4000 });
      await t.check('아침에는 안 들어감', "G.state === 'COMMUTE' && G.scene.mode === 'walk'");
      await t.js("(goto('COMMUTE', { home: true }), true)");
      await tap(t, 'gate-main');
      await t.waitFor('G.scene.isGreen(G.scene.crosswalks[1]) && G.scene.phase(G.scene.crosswalks[1]) < 4.5', { timeout: 20000, interval: 20 });
      await walk(t, 'up', `${P}.y >= 1055`);
      await t.shot(tag + 'store-front', '길을 건너면 보이는 편의점');
      await t.check('지나가기만 하면 안 들어감', "G.state === 'COMMUTE'");
      await walk(t, 'right', `${P}.x <= 1740`);
      await sleep(700);
      await t.check('가게 앞 큰길을 지나가고 서 있어도 안 들어감', "G.state === 'COMMUTE' && !G.scene.spot");
      await t.check('짝꿍이 구경하자고 함', '(G.scene.buddySay || {}).text === LINES.store.invite');
      await standOn(t, 'store', go);
      await t.waitFor("G.state === 'STORE'", { timeout: 4000 });
      await tap(t, 'store-leave');
      await t.check('나오면 문 앞, 집 쪽을 봄', `G.state === 'COMMUTE' && G.scene.home && G.scene.mode === 'walk' && ${P}.x === STORE_SPOT.x && !G.scene.isBlocked(footBox(${P}.x, ${P}.y))`);
      await sleep(500);
      await t.shot(tag + 'store-out', '편의점에서 나옴');
      const n = await t.js('World3D.renderer.info.render.calls');
      await t.check(`그리기 횟수 ${n}`, String(n > 100 && n < 600));
      await walk(t, 'up', `${P}.x <= 400`, 40000);
      await walk(t, 'left', "G.scene.mode !== 'walk'", 20000);
      await t.check('집까지 걸어감', "G.scene.mode === 'done' && G.scene.buddySay.text === LINES.home.done");
    });
  }

  if (want('points')) {
    await t.step('포인트 받기', async () => {
      await t.js("(G.save.points = 0, G.save.onTimeDay = 0, G.dayLog = { crossings: 0 }, goto('COMMUTE'), G.scene.endLeave(), Object.assign(G.scene.player, { x: 1980, y: 850 }), G.scene.followCamera(1), true)");
      await walk(t, 'up', "G.scene.mode === 'done'", 8000);
      await t.check('제시간 등교 +10', 'G.save.points === 10 && G.dayLog.onTime && G.dayLog.points === 10');
      await t.shot(tag + 'on-time', '+10');
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), G.scene.route = 'main', G.scene.finish(LINES.clock.onTime), true)");
      await t.check('같은 날 두 번은 안 받음', 'G.save.points === 10');
      await t.js("(G.save.day = 2, goto('COMMUTE'), G.scene.endLeave(), G.scene.clock = SCHOOL_TIME, true)");
      await t.waitFor("G.scene.mode === 'done'");
      await t.check('늦으면 없음 (뺏지도 않음)', 'G.save.points === 10 && G.dayLog.onTime === false');
      await t.js("(Object.assign(G.save, { arrivedDay: 2, todayDay: 2, todayPeriod: 0 }), goto('LESSON', { index: 0 }), G.scene.finish(), true)");
      await sleep(500);
      await t.check('수업 +10', 'G.save.points === 20');
      await t.shot(tag + 'lesson', '수업 결과 +10');
      await t.js("(goto('LESSON', { slot: Day.AFTER_ENGLISH }), G.scene.finish(), true)");
      await t.check('방과후 영어 +10', 'G.save.points === 30');
      await t.js("(goto('GAME_OVER'), true)");
      await sleep(400);
      await t.check('하교 화면: 오늘 번 포인트', 'G.dayLog.points === 30');
      await t.shot(tag + 'over', '하교 화면');
      await t.js("(G.replay = { day: 1, home: G.save.day }, G.save.day = 1, goto('LESSON', { index: 0 }), G.scene.finish(), true)");
      await t.check('지나간 날 다시 하기는 포인트 없음', 'G.save.points === 30');
      await t.js("(goto('TITLE'), true)");
    });
  }

  if (want('voice')) {
    await t.step('수업마다 같은 안내 음성은 한 번만', async () => {
      await t.js("(window.__said = [], ['say', 'synth'].forEach(k => { const o = k === 'say' ? Speech : Voice; const f = o[k]; o[k] = function (x, ...a) { const r = f.call(this, x, ...a); if (k === 'synth' || r) __said.push(x); return r; }; }), (() => { const f = Speech.sayAll; Speech.sayAll = function (l) { __said.push(...l.slice(1)); return f.call(this, l); }; })(), true)");
      for (const [game, day] of [['korean', 1], ['korean', 50], ['math-calc', 1], ['math-calc', 90], ['math-clock', 30], ['math-shape', 30], ['english', 1], ['english', 90]]) {
        const r = await t.js(`(() => {
          G.save.day = ${day}; goto('LESSON', { slot: { id: 'x', game: '${game}', name: '시험', label: '1교시', sub: '', place: 'class' } });
          const s = G.scene; __said.length = 0; s.start();
          const asks = new Set();
          while (s.phase === 'play') {
            const q = s.quiz[s.qi]; asks.add(q.ask);
            for (let k = 0; k < 3; k++) q.options ? s.pick((q.answer + 1) % q.options.length, 0, 0) : s.tapCard(q.cards.findIndex(c => !c.used && c.order !== s.filled), 0, 0);
            if (q.options) s.pick(q.answer, 0, 0); else for (let g = 0; g < 9 && !s.solved; g++) s.tapCard(q.cards.findIndex(c => c.order === s.filled), 0, 0);
            s.nextQuestion();
          }
          const ko = __said.filter(x => /[가-힣]/.test(x));
          const dict = s.quiz.filter(q => q.type === 'dictation').map(q => q.say);
          return { dup: [...new Set(ko.filter((x, i) => ko.indexOf(x) !== i && !dict.includes(x)))], first: [...asks].filter(a => !ko.includes(a)).length, en: __said.filter(x => !/[가-힣]/.test(x)).length, n: s.quiz.length };
        })()`);
        await t.check(`${game} ${day}일: 겹친 말 ${JSON.stringify(r.dup)}`, String(r.dup.length === 0));
        if (game === 'english') await t.check('영어 소리는 문제마다 들려줌', String(r.en >= r.n));
      }
      await t.js("(G.save.day = 1, goto('LESSON', { slot: { id: 'x', game: 'math-calc', name: '수학', label: '2교시', sub: '', place: 'class' } }), __said.length = 0, G.scene.start(), true)");
      await sleep(300);
      await tap(t, 'lesson-speak');
      await tap(t, 'lesson-speak');
      await t.check('🔊를 누르면 언제나 다시 읽음', '__said.length >= 3');
      await t.js("(goto('TITLE'), true)");
    });
  }

  if (want('pin')) {
    await t.step('별핀', async () => {
      await t.js("(G.save.day = 1, Object.assign(G.save, { arrivedDay: 0, doneDay: 0 }), true)");
      for (const hair of ['pigtails', 'short', 'long', 'buns']) {
        await t.js(`(() => { const s = new THREE.Scene(); s.background = new THREE.Color('#d0ebff'); World3D.addLights(s, { sun: [4, 8, 8], shadowSize: 6, intensity: 1.6 }); const a = buildAvatar({ ...G.save.avatar.look, hair: '${hair}', headwear: 'starpin' }); s.add(a.root); const c = new THREE.PerspectiveCamera(20, 16 / 9, 0.1, 50); c.position.set(1.2, 3.1, 6.5); c.lookAt(0, 2.45, 0); G.scene.three = { ...G.scene.three, scene: s, camera: c, avatar: a }; G.scene.render = () => {}; G.scene.update = () => {}; return true; })()`);
        await sleep(350);
        await t.shot(tag + 'pin-' + hair, hair);
      }
      await t.check('그려짐', 'World3D.ok');
    });
  }
};
