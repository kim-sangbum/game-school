// 중간놀이 6가지와 날마다 바뀌는 시간표: 안내 → 놀이 30초(실제 입력) → 별·스티커. 난이도 1·2·3
// 나눠서 동시에 돌린다: ONLY=table | ball | rope | statue | hop | bubble | bag (쉼표로 여러 개), DIFF=1|2|3이면 그 난이도만, PHONE=1이면 휴대폰 터치(난이도 1만)
// 실행: ONLY=ball node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/recess.mjs --url http://localhost:3100 --out test-results/recess-ball
import { doGroup } from './group-play.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function toScreen(t, x, y) {
  const v = await t.js('({ s: view.scale, ox: view.ox, oy: view.oy })');
  return { x: v.ox + x * v.s, y: v.oy + y * v.s };
}
async function clickL(t, x, y) {
  const p = await toScreen(t, x, y);
  if (t.device && t.device.touch) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
async function mouse(t, type, p) {
  await t.cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
}
async function touch(t, type, p) {
  await t.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y, radiusX: 4, radiusY: 4, force: 1, id: 1 }] });
}
async function dragL(t, from, to, { hold = 0, steps = 8 } = {}) {
  const a = await toScreen(t, from.x, from.y);
  const b = await toScreen(t, to.x, to.y);
  if (t.device && t.device.touch) {
    await touch(t, 'touchStart', a);
    for (let i = 1; i <= steps; i++) {
      await touch(t, 'touchMove', { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
      await sleep(16);
    }
    if (hold) await sleep(hold);
    await touch(t, 'touchEnd', b);
    await sleep(100);
    return;
  }
  await mouse(t, 'mouseMoved', a);
  await mouse(t, 'mousePressed', a);
  for (let i = 1; i <= steps; i++) {
    await mouse(t, 'mouseMoved', { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
    await sleep(16);
  }
  if (hold) await sleep(hold);
  await mouse(t, 'mouseReleased', b);
  await sleep(100);
}
/** 화면에 그려진 버튼(key)의 가운데를 누른다 (위치만 읽음) */
async function tapButton(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await clickL(t, b.x, b.y);
}

const io = { tapButton, dragL, clickL };
const { ONLY, PHONE, DIFF } = process.env;
const GAMES = ['rc-ball', 'rc-rope', 'rc-statue', 'rc-hop', 'rc-bubble', 'rc-bag'].filter((g) => !ONLY || ONLY.split(',').includes(g.slice(3)));

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.recess.chant)", { timeout: 15000 });

  if (!ONLY || ONLY === 'table') {
    await t.step('시간표 100일', async () => {
      const r = await t.js(`(() => {
        const bad = [], first = {}, play = {};
        let same = 0, before = '';
        for (let d = 1; d <= 100; d++) {
          const s = Day.schedule(d);
          if (s.map(x => x.label).join() !== '1교시,2교시,중간놀이,3·4교시,점심,종례') bad.push('label ' + d);
          if (s.map(x => x.id).sort().join() !== 'closing,korean,lunch,math,p34,recess') bad.push('id ' + d);
          for (const x of s) for (const f of ['intro', 'next', 'done', 'notNow']) if (!Speech.has(LINES[f](x))) bad.push(LINES[f](x));
          if (!Speech.has(Day.noteSpeech(d))) bad.push('note ' + d);
          for (const x of s) if (x.game !== 'homework' && (!LESSON_GAMES[x.game] || !LESSON_KINDS[LESSON_GAMES[x.game].kind])) bad.push(x.game);
          first[s[0].id] = (first[s[0].id] || 0) + 1;
          play[s[2].game] = (play[s[2].game] || 0) + 1;
          if (s[2].game === before) same++;
          before = s[2].game;
        }
        return { bad: bad.slice(0, 8), first, play, same }; })()`);
      await t.check('칸·음성·놀이 이름 모두 있음, 같은 놀이가 이틀 이어지지 않음 ' + JSON.stringify(r), String(r.bad.length === 0 && r.same === 0));
      await t.check('국어로 시작하는 날은 100일에 20일', String(r.first.korean === 20));
    });
  }

  for (const game of GAMES) {
    await t.step(game, async () => {
      // 난이도 1·2·3에서 한 번씩 (휴대폰은 1만)
      for (const from of DIFF ? [[1, 41, 81][DIFF - 1]] : PHONE ? [1] : [1, 41, 81]) {
        const day = await t.js(`[...Array(20).keys()].map(i => i + ${from}).find(d => Day.schedule(d)[2].game === '${game}')`);
        await t.js(`(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = id !== '${game}' || ${from} !== 1; }), G.save.day = ${day}, G.save.todayDay = 0, G.hits = 0, goto('LESSON', { index: 2 }), true)`);
        const tag = `${game}-${from}`;
        if (from === 1) {
          // 처음에는 안내가 먼저 나온다
          await tapButton(t, 'lesson-start');
          const pages = await t.js(`GUIDES['${game}'].length`);
          for (let i = 0; i < pages; i++) {
            await sleep(700);
            await t.shot(`${tag}-guide${i}`, `${game} 안내 ${i + 1}`);
            await tapButton(t, 'guide-next');
          }
          await t.check(`${game}: 안내 뒤 놀이 시작`, `!G.guide && G.scene.phase === 'play' && G.save.guides['${game}'] === true`);
          await tapButton(t, 'pause');
          const left = await t.js('G.scene.timeLeft');
          await sleep(500);
          await t.check(`${game}: 멈추면 시간도 멈춤`, `G.paused && G.scene.timeLeft === ${left}`);
          await tapButton(t, 'resume');
          await t.js("(goto('LESSON', { index: 2 }), true)");
        }
        await doGroup(t, io, { tag });
        if (from === 1) await t.shot(`${tag}-result`, `${game} 결과`);
      }
    });
    if (game === 'rc-ball' && !(DIFF > 1)) {
      await t.step('너무 일찍 누르면 헛손질, 마구 눌러도 소용없음', async () => {
        await t.js("(G.save.day = 1, goto('LESSON', { index: 2 }), true)");
        await tapButton(t, 'lesson-start');
        const find = (cond) => t.js(`(() => { const b = G.scene.air.find(b => !b.out && ${cond}); return b ? { x: b.x + b.vx * 0.04, y: b.y + b.vy * 0.04 } : null; })()`);
        const until = async (cond) => { for (let i = 0; i < 500; i++) { const b = await find(cond); if (b) return b; await sleep(15); } throw new Error('공 없음'); };
        let b = await until('b.y < 240 && Math.abs(b.vy) < 90');
        await clickL(t, b.x, b.y);
        await t.check('높은 공은 안 맞고 기다리라고 함', 'G.scene.count === 0 && G.scene.msg === LINES.recess.early && G.scene.whiffT > 0');
        await t.shot('rc-ball-early', '너무 일찍');
        b = await until('b.vy > 0 && b.y > G.scene.ballTop() + 20 && G.scene.whiffT === 0');
        await t.shot('rc-ball-ready', '칠 때');
        // 공이 내려오는 내내 마구 누르면 거의 못 맞힌다
        await t.js("(goto('LESSON', { index: 2 }), true)");
        await tapButton(t, 'lesson-start');
        const end = Date.now() + 9000;
        let taps = 0;
        while (Date.now() < end) { const c = await find('true'); if (c) { await clickL(t, c.x, c.y); taps++; } await sleep(40); }
        const mash = await t.js('G.scene.count');
        await t.check(`9초 동안 ${taps}번 마구 눌러 ${mash}번 맞음`, String(taps > 15 && mash <= 1));
      });
    }
    if (game === 'rc-ball' && !PHONE && !(DIFF > 1)) {
      await t.step('공을 놓쳐도 벌칙 없음', async () => {
        await t.js("(G.save.day = 1, goto('LESSON', { index: 2 }), true)");
        await tapButton(t, 'lesson-start');
        const stars = await t.js('G.hits');
        await t.waitFor('G.scene.air.some(b => b.out)', { timeout: 12000 });
        await t.check('바닥에 닿으면 위로하고 점수는 그대로', `G.scene.msg === LINES.recess.drop && G.hits === ${stars} && G.scene.phase === 'play'`);
        await sleep(250);
        await t.shot('rc-ball-drop', '공 놓침');
        await t.waitFor('G.scene.air.some(b => !b.out)', { timeout: 4000 });
        await t.check('선생님이 새 공을 띄움', 'G.scene.air.some(b => !b.out)');
      });
    }
    if (game === 'rc-statue' && !PHONE && !(DIFF > 1)) {
      await t.step('돌아볼 때 움직이면', async () => {
        await t.js("(G.save.day = 3, goto('LESSON', { index: 2 }), true)");
        await tapButton(t, 'lesson-start');
        await t.waitFor("G.scene.st.mode === 'chant'", { timeout: 5000 });
        await t.js('(G.scene.hold = 99, true)'); // 손을 떼지 않은 것과 같다
        await t.waitFor('G.scene.st.caught', { timeout: 8000 });
        const x = await t.js('G.scene.st.x');
        await sleep(300);
        await t.shot('rc-statue-caught', '움직여서 들킴');
        await t.check('그 자리에 멈추고 점수는 그대로', `G.scene.st.x === ${x} && G.scene.count === 0 && G.scene.msg === LINES.recess.moved`);
      });
    }
  }
};
