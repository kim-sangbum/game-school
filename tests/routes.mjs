// 산책길 등교, 걸어서 하교(쪽문·정문)를 처음부터 끝까지 실제 방향키로 걷는다. 걷기 시험이라 단독으로 돌린다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/routes.mjs --url http://localhost:3100 --out test-results/routes
// ONLY=leave|ride|trail|trail-main|home-side|home-main 하나만, PHONE=1이면 휴대폰(조이스틱을 터치로 민다).
import { standOn } from './spot-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
const P = 'G.scene.player';
const scr = (t, x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  const p = await scr(t, b.x, b.y);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
const DIR = { up: ['ArrowUp', 0, -105], down: ['ArrowDown', 0, 105], left: ['ArrowLeft', -105, 0], right: ['ArrowRight', 105, 0] };
async function walk(t, dir, cond, timeout = 20000) {
  const [code, dx, dy] = DIR[dir];
  const touch = (type, p) => t.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
  if (PHONE) {
    await touch('touchStart', await scr(t, 175, 535));
    await touch('touchMove', await scr(t, 175 + dx, 535 + dy));
  } else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code });
  try { await t.waitFor(cond, { timeout, interval: 20 }); } finally {
    if (PHONE) await touch('touchEnd');
    else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code });
  }
  await sleep(60);
}
const green = (i) => `G.scene.isGreen(G.scene.crosswalks[${i}]) && G.scene.phase(G.scene.crosswalks[${i}]) < 4.5`;
const want = (n) => !ONLY || ONLY === n;

export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.home.done)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  if (want('leave')) {
    await t.step('출발 장면', async () => {
      await t.js("(goto('COMMUTE'), true)");
      await t.check('집 문 앞에서 시작, 말은 글자로만', "G.scene.mode === 'leave' && G.scene.player.x < 320 && !(Speech.audio && !Speech.audio.paused && !Speech.audio.ended)");
      await t.waitFor('G.scene.leaveT > 1');
      await t.shot(tag + 'leave', '배웅');
      await sleep(300);
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 15000 });
      await t.check('끝나면 걷기 시작 자리와 시점', 'G.scene.player.x === START.x && G.scene.player.y === START.y && G.scene.yaw === 0 && !!G.scene.buddySay');
      await t.check('짝꿍 말풍선·아이·표지판이 화면 안', "[G.scene.player, G.scene.buddy, { x: 486, y: 1240 }].every(p => { const s = G.scene.hudOf(p.x, p.y, 2); return s && s.x > 0 && s.x < 1280 && s.y > 0 && s.y < 720; })");
      await t.js("(goto('COMMUTE'), true)");
      await sleep(300);
      const p = await scr(t, 900, 300);
      if (PHONE) await t.tapAt(p.x, p.y);
      else await t.clickAt(p.x, p.y);
      await t.check('누르면 바로 건너뜀', "G.scene.mode === 'walk' && G.scene.leaveT < 3");
      await t.js("(goto('COMMUTE'), true)");
      await walk(t, 'up', `G.scene.mode === 'walk' && ${P}.y < 1270`, 3000);
      await t.check('방향키·조이스틱으로도 건너뛰고 걸어짐', "G.scene.mode === 'walk'");
      // 무거워지지 않았는지: 초당 그림 수는 시험 PC 상태에 따라 흔들리므로 그리기 횟수로 본다
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), true)");
      await sleep(500);
      const calls = await t.js('World3D.renderer.info.render.calls');
      await t.check(`집 앞 그리기 횟수 ${calls}`, String(calls > 100 && calls < 600));
    });
  }
  if (want('ride')) {
    await t.step('놀이터: 미끄럼틀·그네·시소', async () => {
      const at = async (x, y) => { // 놀이터 안 시작 자리로 옮긴 뒤 실제로 걸어간다
        await t.js(`(G.scene.mode === 'leave' && G.scene.endLeave(), Object.assign(${P}, { x: ${x}, y: ${y} }), G.scene.buddy = { x: ${x + 40}, y: ${y} }, G.scene.followCamera(1), true)`);
        await sleep(150);
      };
      await t.js("(goto('COMMUTE'), true)");
      const go = (d, c, ms = 4000) => walk(t, d, c, ms);
      const ride = async (id) => { await standOn(t, id, go); await t.waitFor("G.scene.mode === 'ride'", { timeout: 4000 }); };
      await at(400, 1560);
      await walk(t, 'left', `${P}.x < 372`, 4000);
      await t.check('놀이터 안내', 'G.scene.invited.home && (G.scene.buddySay || {}).text === LINES.ride.invite');
      await ride('slide');
      await t.check('동그라미에 서면 탐', "G.scene.ride.id === 'slide'");
      await t.waitFor('G.scene.ride.t > 1.2', { interval: 10 });
      await t.shot(tag + 'slide-climb', '올라가기');
      await t.waitFor('G.scene.ride.t > 2.4', { interval: 10 });
      await t.shot(tag + 'slide-top', '꼭대기');
      await t.waitFor('G.scene.ride.t > 3', { interval: 10 });
      await t.shot(tag + 'slide-down', '내려오기');
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 15000 });
      await t.check('아래쪽 끝에 내려 걸을 수 있음', `Math.hypot(${P}.x - RIDES.slide.exit.x, ${P}.y - RIDES.slide.exit.y) < 1 && !G.scene.isBlocked(footBox(${P}.x, ${P}.y)) && G.scene.avatar.root.rotation.x === 0`);
      await ride('swing');
      await t.check('그네', "G.scene.ride.id === 'swing'");
      await t.waitFor('G.scene.ride.t > 3.2', { interval: 10 });
      await t.shot(tag + 'swing', '그네');
      const hi = await t.js("new Promise(r => { let m = 0; const n = setInterval(() => { if (!G.scene.ride || G.scene.ride.t > 4.6) { clearInterval(n); r(m); } else m = Math.max(m, Math.abs(G.scene.swing.seats[1].rotation.x)); }, 15); })");
      await t.check(`높이 흔들림 ${hi.toFixed(2)}`, String(hi > 0.5));
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 15000 });
      await sleep(400);
      await t.check('내린 자리에서 바로 다시 타지 않음', "G.scene.mode === 'walk'");
      await ride('swing');
      await t.waitFor('G.scene.ride.t > 0.7', { interval: 20 });
      const p = await scr(t, 900, 300);
      if (PHONE) await t.tapAt(p.x, p.y);
      else await t.clickAt(p.x, p.y);
      await t.check('떨어졌다 가면 또 타고, 누르면 내림', "G.scene.mode === 'walk' && !G.scene.ride");
      await ride('seesaw');
      await t.check('시소', "G.scene.ride.id === 'seesaw'");
      await t.waitFor('G.scene.ride.t > 1.5', { interval: 20 });
      await t.shot(tag + 'seesaw', '시소');
      await walk(t, 'right', "G.scene.mode === 'walk'", 3000);
      await t.check('조이스틱·방향키를 새로 밀면 내려서 걸음', `!G.scene.ride && G.hits === 0`);
      await sleep(600);
      await t.js("(goto('COMMUTE', { home: true }), G.scene.leaveGate('side'), true)");
      await ride('seesaw');
      await t.check('하교 때도 탐', "G.scene.home && G.scene.ride.id === 'seesaw'");
      await sleep(900);
      await t.shot(tag + 'seesaw-home', '하교 시소');
    });
  }
  if (want('hedge')) {
    await t.step('산책길과 큰 놀이터 사이 울타리', async () => {
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), true)");
      const put = (x, y) => t.js(`(Object.assign(${P}, { x: ${x}, y: ${y} }), G.scene.buddy = { x: ${x - 40}, y: ${y} }, G.scene.yaw = 0, G.scene.followCamera(1), true)`);
      const leak = await t.js('(() => { const out = []; for (let y = 1340; y < 1788; y += 2) if (!G.scene.isBlocked(footBox(HEDGE.x + 8, y))) out.push(y); return out; })()');
      await t.check(`지나갈 수 있는 곳은 남쪽 끝 쪽문뿐 (${leak[0]}~${leak.at(-1)})`, String(leak.length > 8 && leak[0] >= 1740));
      await put(1130, 1560);
      await walk(t, 'right', 'false', 1500).catch(() => {});
      await t.check('울타리에 막힘', `${P}.x < 1206`);
      await put(1130, 1757);
      await walk(t, 'right', `${P}.x > 1340`, 5000);
      await t.check('쪽문으로 놀이터에 들어감, 짝꿍이 놀람', 'G.scene.foundGate && G.scene.invited.big');
      await t.shot(tag + 'hedge', '쪽문을 지난 뒤');
    });
  }
  const trail = async () => {
    await t.js("(goto('COMMUTE'), true)");
    await sleep(400);
    await t.shot(tag + 'start', '집 앞 표지판');
    await walk(t, 'down', `${P}.y >= 1500`);
    await t.check('101동과 103동 사이를 지남', `${P}.x > 300 && ${P}.x < 480`);
    await t.check('놀이터가 가는 길 오른쪽(서쪽)', `G.scene.swing.root.position.x * 20 < ${P}.x && G.scene.swing.root.position.z * 20 > 1440`);
    await t.shot(tag + 'between', '두 동 사이');
    await walk(t, 'down', `${P}.y >= 1640`);
    await walk(t, 'right', `${P}.x >= 520`);
    const n = await t.js("(() => { const f = G.scene.friends.find(f => f.hello); return World3D.toHud(f.sprite.position, G.scene.three.camera); })()");
    const p = await scr(t, n.x, n.y);
    if (PHONE) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
    await sleep(200);
    await t.check('이웃에게 인사', 'G.scene.helloT > 0 && G.scene.helloText === LINES.hello');
    await t.shot(tag + 'hello', '이웃에게 인사');
    await walk(t, 'right', `${P}.x >= 960`);
    await t.shot(tag + 'trail', '산책길');
    await walk(t, 'up', `${P}.y <= 1062`);
    await t.check('횡단보도 A 앞에서 기다림', "G.scene.crosswalks[0].wait === 'count'");
  };
  if (want('trail')) {
    await t.step('등교: 산책길 → 쪽문', async () => {
      await trail();
      await t.waitFor(green(0), { timeout: 15000, interval: 20 });
      await walk(t, 'up', `${P}.y <= 595`);
      await walk(t, 'right', "G.scene.mode !== 'walk'");
      await t.check('쪽문 도착', "G.scene.mode === 'check' && G.scene.route === 'side'");
    });
  }
  if (want('trail-main')) {
    await t.step('등교: 산책길 → 정문', async () => {
      await trail();
      await walk(t, 'right', `${P}.x >= 1980`);
      await t.waitFor(green(1), { timeout: 15000, interval: 20 });
      await walk(t, 'up', "G.scene.mode !== 'walk'");
      await t.check('정문 도착', "G.scene.route === 'main'");
      await t.waitFor("G.state === 'SCHOOL'", { timeout: 20000 });
    });
  }
  const choose = async () => {
    await t.js("(Object.assign(G.save, { arrivedDay: G.save.day, doneDay: 0, todayDay: G.save.day, todayPeriod: 6 }), G.hits = 0, goto('HOMEWORK_NOTE', { done: true }), true)");
    await sleep(400);
    await t.shot(tag + 'choose', '집에 가는 방법');
    await tap(t, 'walk-home');
    await t.check('나갈 문 고르기', "G.state === 'COMMUTE' && G.scene.home && G.scene.mode === 'gate'");
    await sleep(200);
    await t.shot(tag + 'gate', '나갈 문');
  };
  const arrived = async () => {
    await t.check('집에 도착', "G.scene.mode === 'done' && G.scene.buddySay.text === LINES.home.done");
    await t.shot(tag + 'home', '집 도착');
    await sleep(2300);
    await t.check('부모님이 맞아 줌', 'G.scene.doneT > 0');
    await t.waitFor("G.state === 'GAME_OVER'", { timeout: 20000 });
    await t.check('하교 기록, 건넌 만큼 별 1', 'G.save.doneDay === G.save.day && G.hits === 1');
  };
  // 하교는 남쪽을 보고 시작: 앞(up) = 남쪽, 오른쪽 = 서쪽
  if (want('home-side')) {
    await t.step('하교: 쪽문 → 산책길 → 집', async () => {
      await choose();
      await tap(t, 'gate-side');
      await sleep(400);
      await t.shot(tag + 'side-start', '쪽문에서 출발');
      await walk(t, 'right', `${P}.x <= 980`);
      await walk(t, 'up', `${P}.y >= 790`);
      await t.check('북쪽에서도 빨간불에 기다림', "G.scene.crosswalks[0].wait === 'count' && !G.scene.isGreen(G.scene.crosswalks[0])");
      await t.shot(tag + 'north-wait', '공원 쪽에서 기다림');
      await t.waitFor(green(0), { timeout: 15000, interval: 20 });
      await walk(t, 'up', `${P}.y >= 1062`);
      await sleep(300);
      await t.shot(tag + 'home-sign', '하교 표지판');
      await walk(t, 'up', `${P}.y >= 1640`);
      await walk(t, 'right', `${P}.x <= 400`);
      await walk(t, 'down', "G.scene.mode !== 'walk'");
      await arrived();
    });
  }
  if (want('home-main')) {
    await t.step('하교: 정문 → 큰길 → 집', async () => {
      await choose();
      await tap(t, 'gate-main');
      await sleep(400);
      await t.shot(tag + 'main-start', '정문에서 출발');
      await t.check('정문 앞 신호도 빨간불', '!G.scene.isGreen(G.scene.crosswalks[1])');
      await t.waitFor(green(1), { timeout: 15000, interval: 20 });
      await walk(t, 'up', `${P}.y >= 1062`);
      await walk(t, 'right', `${P}.x <= 400`);
      await walk(t, 'up', "G.scene.mode !== 'walk'");
      await arrived();
    });
  }
};
