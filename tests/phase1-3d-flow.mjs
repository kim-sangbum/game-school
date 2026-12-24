// 1·2단계 시험: TITLE → PREP(알림장·자유 코디·가방) → COMMUTE(조이스틱·시점·신호·쪽문) → SCHOOL(3D 학교 1층)
//   ↔ LESSON(2D 국어·수학·중간놀이 공 잡기·급식 식판·3·4교시·쉬는 시간) → 이어 하기
//   → 종례 HOMEWORK_NOTE → 방과후 영어 / 집에 가기 → GAME_OVER
//   → 다음 날 PREP(이대로 갈래요) → COMMUTE(정문) → 휴대폰에서 학교 하루 → 화면 크기
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/phase1-3d-flow.mjs --url http://localhost:3100 --out test-results/phase1-3d
// 조작은 모두 실제 입력(마우스·키보드·터치)으로 한다. t.js()는 상태 읽기와 대기 조건에만 쓴다.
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
export async function dragL(t, from, to, { hold = 0, steps = 8 } = {}) {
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
/** 짝꿍 안내가 떠 있으면 「다음」·「알겠어요!」를 실제로 눌러 넘긴다 (안내 자체 시험은 guide.mjs) */
export async function passGuide(t) {
  for (let n = 0; n < 4 && (await t.js('!!G.guide && !G.paused')); n++) {
    await t.waitFor("G.buttons.some(b => b.key === 'guide-next')", { timeout: 5000 });
    const b = await t.js("(() => { const b = G.buttons.find(b => b.key === 'guide-next'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()");
    await clickL(t, b.x, b.y);
  }
}
/** 화면에 그려진 버튼(key)의 가운데를 누른다 (위치만 읽음). 앞뒤로 뜬 짝꿍 안내는 넘긴다 */
export async function tapButton(t, key) {
  await passGuide(t);
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
  await clickL(t, b.x, b.y);
  await passGuide(t);
}
const KEYS = { up: ['ArrowUp', 38], down: ['ArrowDown', 40], left: ['ArrowLeft', 37], right: ['ArrowRight', 39] };
async function keyDown(t, dir) {
  const [code, kc] = KEYS[dir];
  await t.cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: code, code, windowsVirtualKeyCode: kc, nativeVirtualKeyCode: kc });
}
async function keyUp(t, dir) {
  const [code, kc] = KEYS[dir];
  await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: code, code, windowsVirtualKeyCode: kc, nativeVirtualKeyCode: kc });
}
async function walkUntil(t, dir, cond, timeout = 20000) {
  await keyDown(t, dir);
  try {
    await t.waitFor(cond, { timeout, interval: 30 });
  } finally {
    await keyUp(t, dir);
  }
  await sleep(60);
}
const P = 'G.scene.player';
const phaseOf = (id) => `((G.scene.t + G.scene.crosswalks.find(c => c.id === '${id}').offset) % 8)`;

async function pickItem(t, cat, id) {
  await tapButton(t, 'tab-' + cat);
  await tapButton(t, `item-${cat}-${id}`);
}

async function doPrep(t, { variant, shots = true }) {
  // ① 알림장: 열기 전에는 코디가 안 된다
  await clickL(t, 902, 152);
  await t.check('알림장 전에는 코디 불가', "G.scene.step === 'note' && !G.buttons.some(b => String(b.key).startsWith('tab-'))");
  await tapButton(t, 'note-open');
  await t.waitFor('G.scene.noteOpen');
  if (shots) await t.shot('note', '3D 방 + 알림장');
  await tapButton(t, 'note-close');
  await t.waitFor("G.scene.step === 'dress'");
  await sleep(900); // 카메라 이동

  const day = await t.js('G.save.day');
  const rec = await t.js(`Wardrobe.recommend(${day})`);
  const goodTop = rec.top ? rec.top[0] : 'vest';
  const badTop = rec.top ? (rec.top[0] === 'raincoat' ? 'hoodie' : 'raincoat') : 'raincoat';
  const stars0 = await t.js('G.stars');

  if (variant === 'bonus') {
    // 자유 코디: 머리 모양·머리색·장식 바꾸기
    await pickItem(t, 'hair', 'bun');
    await tapButton(t, 'haircolor-2');
    await pickItem(t, 'headwear', 'cat');
    await pickItem(t, 'face', 'round');
    await t.check('코디가 저장되고 3D 아바타에 반영', "G.save.avatar.look.hair === 'bun' && G.save.avatar.look.headwear === 'cat' && G.save.avatar.look.face === 'round' && G.save.avatar.look.hairColor === Wardrobe.HAIR_COLORS[2] && G.scene.avatar.root.parent === G.scene.three.scene");
    await t.check('잠긴 왕관은 고를 수 없음', "G.save.avatar.look.headwear !== 'crown'");
    await pickItem(t, 'headwear', 'crown');
    await t.check('왕관(별 10) 누르면 안내만', "G.save.avatar.look.headwear === 'cat' && G.scene.msg.includes('별 10')");
    // 360° 돌리기
    const spin0 = await t.js('G.scene.spin');
    await dragL(t, { x: 200, y: 400 }, { x: 420, y: 400 });
    await t.check('아바타를 끌면 돈다', `Math.abs(G.scene.spin - ${spin0}) > 2`);
    await sleep(400);
    if (shots) await t.shot('dress-rotated', '코디 + 돌린 아바타');
    // 추천과 다른 코디 → 별 없음, 「이대로 갈래요」
    await pickItem(t, 'top', badTop);
    await tapButton(t, 'dress-done');
    await t.check('추천과 다름: 별 없이 안내 + 이대로 갈래요', `G.stars === ${stars0} && G.scene.offer && G.buttons.some(b => b.key === 'dress-anyway')`);
    if (shots) await t.shot('dress-offer', '추천과 다른 코디');
    // 추천 코디 → 보너스 별
    await pickItem(t, 'top', goodTop);
    await pickItem(t, 'shoes', rec.shoes[0]);
    await tapButton(t, 'dress-done');
    await t.check('추천 코디: 보너스 별 +1', `G.stars === ${stars0} + 1 && G.save.bonusDay === ${day}`);
    await t.waitFor("G.scene.step === 'bag'", { timeout: 4000 });
  } else {
    await pickItem(t, 'top', badTop);
    await pickItem(t, 'bag', 'starkey');
    await tapButton(t, 'dress-done');
    await t.waitFor('G.scene.offer');
    await tapButton(t, 'dress-anyway');
    await t.check('이대로 갈래요: 별 없이 가방 단계로', `G.scene.step === 'bag' && G.stars === ${stars0} && G.save.avatar.look.top === '${badTop}'`);
  }
  await passGuide(t);
  await sleep(1200); // 카메라가 가방으로

  // ③ 가방 (3D 책가방의 화면 범위로 놓기)
  const stars1 = await t.js('G.stars');
  const items = await t.js('G.scene.items.map(i => ({ id: i.id, need: i.need, x: i.hx + 60, y: i.hy + 60 }))');
  const bag = await t.js('(() => { const r = G.scene.bagRect(); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; })()');
  const wrong = items.find((i) => !i.need);
  await dragL(t, wrong, bag);
  await t.check('필요 없는 물건은 가방에 안 들어감', `!G.scene.items.find(i => i.id === '${wrong.id}').packed && G.stars === ${stars1}`);
  await t.waitFor(`!G.scene.items.find(i => i.id === '${wrong.id}').returning && G.scene.items.find(i => i.id === '${wrong.id}').shake <= 0`);
  await t.check('거절된 물건은 제자리로', `(() => { const i = G.scene.items.find(i => i.id === '${wrong.id}'); return i.x === i.hx && i.y === i.hy; })()`);
  await t.check('준비물이 다 들어가기 전에는 출발 버튼 없음', "!G.buttons.some(b => b.key === 'go-school')");
  const need = items.filter((i) => i.need);
  for (const it of need) await dragL(t, it, bag);
  await t.check('준비물을 모두 3D 가방에 넣음', `G.scene.packed === ${need.length} && G.stars === ${stars1 + need.length}`);
  if (shots) await t.shot('bag-done', '가방 챙기기 완료');
  await tapButton(t, 'go-school');
  await t.waitFor("G.state === 'COMMUTE'");
  await sleep(500);
}

/** 지금 시점(yaw)에서 평면 방향(dx, dy)으로 가려면 누를 방향키 */
async function keyToward(t, dx, dy) {
  const yaw = await t.js('G.scene.yaw');
  const f = [-Math.sin(yaw), -Math.cos(yaw)];
  const r = [Math.cos(yaw), -Math.sin(yaw)];
  const sf = dx * f[0] + dy * f[1];
  const sr = dx * r[0] + dy * r[1];
  if (Math.abs(sf) >= Math.abs(sr)) return sf > 0 ? 'up' : 'down';
  return sr > 0 ? 'right' : 'left';
}
/** 학교: 길잡이 발자국(G.scene.guide)을 따라 방향키로 걸어 다음 장소 문에 들어간다 */
export async function walkGuide(t) {
  await passGuide(t);
  const pts = await t.js('G.scene.guide');
  const state0 = await t.js('G.state');
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const pos = await t.js(`({ x: ${P}.x, y: ${P}.y })`);
    const dx = x - pos.x;
    const dy = y - pos.y;
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) continue;
    const horiz = Math.abs(dx) > Math.abs(dy);
    const key = await keyToward(t, horiz ? Math.sign(dx) : 0, horiz ? 0 : Math.sign(dy));
    const last = i === pts.length - 1;
    const reach = horiz ? (dx > 0 ? `${P}.x >= ${x - 3}` : `${P}.x <= ${x + 3}`) : dy > 0 ? `${P}.y >= ${y - 3}` : `${P}.y <= ${y + 3}`;
    await walkUntil(t, key, last ? `G.scene.mode !== 'walk'` : `(${reach}) || G.scene.mode !== 'walk'`, 15000);
    if (await t.js("G.scene.mode !== 'walk'")) break;
  }
  await t.waitFor(`G.state !== '${state0}'`, { timeout: 5000 });
}
/** 국어: 받침 2 · 띄어쓰기 1 · 받아쓰기 2 (오답·힌트·함정 카드 확인 후 모두 정답) */
async function doKorean(t, { checks = true } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  await tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  const stars0 = await t.js('G.stars');
  const voice = await t.js('Object.keys(Speech.items).length > 0 || Voice.hasKorean()');
  if (checks) {
    await t.check(`국어 구성 (받아쓰기 음성 ${voice ? '있음' : '없음'})`, voice
      ? "G.scene.quiz.map(q => q.type).join() === 'batchim,batchim,spacing,dictation,dictation'"
      : "G.scene.quiz.map(q => q.type).join() === 'batchim,batchim,spacing,batchim,batchim'");
    await t.check('선택형 보기 3개, 서로 다르고 정답 1개', "G.scene.quiz.filter(q => q.type !== 'dictation').every(q => q.options.length === 3 && new Set(q.options).size === 3 && q.answer >= 0)");
    await t.check('받침 보기: 글자 수가 같고 받침만 다름(난이도 1)', "G.scene.quiz.filter(q => q.type === 'batchim').every(q => q.options.every(o => o.length === q.options[q.answer].length))");
    await t.check('띄어쓰기 보기: 띄어쓰기만 다름', "G.scene.quiz.filter(q => q.type === 'spacing').every(q => q.options.every(o => o.replace(/ /g, '') === q.options[q.answer].replace(/ /g, '')))");
    const wrong = await t.js('(G.scene.quiz[0].answer + 1) % 3');
    await tapButton(t, 'opt-' + wrong);
    await t.check('받침: 오답이면 별 그대로', `G.stars === ${stars0} && G.scene.qi === 0 && !G.scene.solved`);
    await sleep(400);
    await tapButton(t, 'opt-' + wrong);
    await t.check('받침: 2연속 오답 → 힌트', 'G.scene.wrongStreak >= 2 && G.scene.msg.includes("반짝")');
    await t.shot('korean-batchim', '국어 받침 + 힌트');
  }
  for (let i = 0; i < 5; i++) {
    await t.waitFor(`G.scene.qi === ${i} && !G.scene.solved`);
    const q = await t.js('G.scene.quiz[G.scene.qi]');
    if (q.type === 'dictation') {
      if (checks && i === 3) {
        await t.check('받아쓰기: 미리 만든 음성 파일 재생', `Speech.last && Speech.last.text === ${JSON.stringify(q.say)} && !Speech.last.slow && Speech.last.src.endsWith('.mp3')`);
        await sleep(700);
        await t.check('받아쓰기 음성이 실제로 재생 중(또는 끝남)', '!!Speech.audio && (Speech.audio.currentTime > 0 || Speech.audio.ended) && !Speech.audio.error');
        await tapButton(t, 'dict-slow');
        await t.check('🐢 천천히: 느린 파일 재생', `Speech.last.slow === true && Speech.last.src !== '' && Speech.items[${JSON.stringify(q.say)}].slow && Speech.last.src.endsWith(Speech.items[${JSON.stringify(q.say)}].slow)`);
        await tapButton(t, 'dict-listen');
        await t.check('🔊 다시 듣기: 보통 파일', `Speech.last.slow === false && Speech.last.src.endsWith(Speech.items[${JSON.stringify(q.say)}].normal)`);
        await t.shot('korean-dictation', '받아쓰기 (빈칸 + 카드)');
        const trap = q.cards.findIndex((c) => c.order === -1);
        await tapButton(t, 'card-' + trap);
        await t.check('받아쓰기: 함정 카드는 흔들리기만', 'G.scene.filled === 0 && G.scene.shake > 0 && !G.scene.quiz[3].cards.some(c => c.used)');
        await sleep(400);
      }
      for (let j = 0; j < q.parts.length; j++) await tapButton(t, 'card-' + q.cards.findIndex((c) => c.order === j));
    } else {
      if (checks && q.type === 'spacing') await t.shot('korean-spacing', '띄어쓰기 문제');
      await tapButton(t, 'opt-' + q.answer);
    }
    await t.waitFor('G.scene.solved');
    if (checks && i === 0) {
      await t.check('정답 뒤 받침 설명', "G.scene.quiz[0].tip.includes('받침')");
      await t.check('정답 설명: 미리 만든 안내 음성으로 읽음', 'Speech.last && Speech.last.src.startsWith("audio/lines/") && Speech.last.text.includes(G.scene.quiz[0].tip.slice(0, 6))');
      await t.shot('korean-tip', '정답 + 설명');
    }
    if (checks && i === 4 && voice) await t.shot('korean-dictation-done', '받아쓰기 완성');
    await tapButton(t, 'quiz-next');
  }
  await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
  if (checks) await t.check('국어: 5문제 정답 → 별 +5, 스티커 1장', `G.stars === ${stars0} + 5 && G.save.stickers.length >= 1 && G.save.todayPeriod === 1`);
}
/** 수학: 5문제 (첫 문제는 오답 1번 확인) */
async function doMath(t, { checks = true, shot = null } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  await tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  const stars0 = await t.js('G.stars');
  const unit = await t.js('G.scene.slot.game');
  if (checks) {
    await t.check(`수학(${unit}): 선택형 5문제, 보기 3개·서로 다름`, "G.scene.quiz.length === 5 && G.scene.quiz.every(q => q.type === 'choice' && q.options.length === 3 && new Set(q.options).size === 3 && q.answer >= 0)");
    await t.check('수학 안내: 미리 만든 음성', "Speech.last && Speech.last.src.startsWith('audio/lines/') && Speech.last.text === G.scene.quiz[0].ask");
    const wrong = await t.js('(G.scene.quiz[0].answer + 1) % 3');
    await tapButton(t, 'opt-' + wrong);
    await t.check('수학: 오답이면 별 그대로', `G.stars === ${stars0} && !G.scene.solved && G.scene.mistakes === 1`);
    await sleep(400);
  }
  for (let i = 0; i < 5; i++) {
    await t.waitFor(`G.scene.qi === ${i} && !G.scene.solved`);
    if (shot && i === 0) await t.shot(shot, `수학 문제 (${unit})`);
    if (checks && i === 3) await t.shot('math-story', '수학 문제 4번');
    await tapButton(t, 'opt-' + (await t.js('G.scene.quiz[G.scene.qi].answer')));
    await t.waitFor('G.scene.solved');
    if (checks && i === 0) await t.shot('math-tip', '수학 정답 + 설명');
    await tapButton(t, 'quiz-next');
  }
  await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
  if (checks) await t.check('수학: 5문제 정답 → 별 +5', `G.stars === ${stars0} + 5`);
}
/** 중간놀이: 30초 동안 떨어지는 공을 실제 터치/클릭으로 잡는다 */
async function doRecess(t, { checks = true } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  if (checks) await t.shot('recess-intro', '중간놀이 시작 카드');
  await tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  const stars0 = await t.js('G.stars');
  let paused = false;
  let shot = false;
  while (await t.js("G.scene.phase === 'play'")) {
    // 화면 가운데쯤 내려온 공 하나의 화면 좌표 (조금 앞을 내다봄). 아래 말풍선·🔊 버튼 자리는 피한다.
    const p = await t.js(`(() => { const b = G.scene.balls.filter(b => b.y > 200 && b.y < 520).sort((a, c) => c.y - a.y)[0];
      return b ? { x: view.ox + b.x * view.scale, y: view.oy + (b.y + b.vy * 0.06) * view.scale } : null; })()`);
    if (p) {
      if (t.device && t.device.touch) await t.tapAt(p.x, p.y);
      else await t.clickAt(p.x, p.y);
    }
    await sleep(p ? 120 : 60);
    if (checks && !shot && (await t.js('G.scene.caught >= 2 && G.scene.balls.length >= 2'))) {
      shot = true;
      await t.shot('recess', '중간놀이 공 잡기');
    }
    if (checks && !paused && (await t.js("G.scene.phase === 'play' && G.scene.timeLeft < 20"))) {
      paused = true;
      await tapButton(t, 'pause');
      const left = await t.js('G.scene.timeLeft');
      await sleep(800);
      await t.check('중간놀이: 일시정지 중 시간이 멈춤', `G.paused && Math.abs(G.scene.timeLeft - ${left}) < 0.001`);
      await tapButton(t, 'resume');
    }
  }
  await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
  const caught = await t.js('G.scene.caught');
  if (checks) {
    await t.check(`중간놀이: 공 ${caught}개 잡음 (6개 이상)`, 'G.scene.caught >= 6');
    await t.check('중간놀이: 공 3개마다 별 +1 (최대 5)', `G.stars - ${stars0} === Math.min(5, Math.floor(G.scene.caught / 3))`);
  }
}
/** 급식: 음식을 알맞은 칸으로 끌어 놓는다 (처음 음식은 틀린 칸 2번 → 힌트) */
async function doLunch(t, { checks = true } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  await tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  const stars0 = await t.js('G.stars');
  const n = await t.js('G.scene.foods.length');
  const center = (sel) => t.js(`(() => { const c = ${sel}; return { x: c.x + (c.w || 120) / 2, y: c.y + (c.h || 120) / 2 }; })()`);
  if (checks) {
    await t.check(`급식: 음식 ${n}개 (난이도 1은 밥·국·반찬)`, "G.scene.foods.map(f => f.cat).sort().join() === 'rice,side,soup' && G.scene.cells.length === 3");
    await t.shot('lunch', '급식 식판');
    const f0 = await center('G.scene.foods[0]');
    const wrongCell = await center('G.scene.cells.find(c => c.cat !== G.scene.foods[0].cat)');
    await dragL(t, f0, wrongCell);
    await t.check('급식: 틀린 칸이면 제자리로, 별 그대로', `G.stars === ${stars0} && !G.scene.foods[0].placed && G.scene.foods[0].x === G.scene.foods[0].hx && G.scene.foods[0].wrong === 1`);
    await sleep(450);
    await dragL(t, f0, wrongCell);
    await t.check('급식: 같은 음식 2번 틀리면 맞는 칸 반짝', 'G.scene.foods[0].wrong === 2 && G.scene.msg.includes("반짝")');
    await sleep(150);
    await t.shot('lunch-hint', '급식 힌트 (맞는 칸 반짝)');
    await sleep(350);
  }
  for (let i = 0; i < n; i++) {
    const from = await center(`G.scene.foods[${i}]`);
    const to = await center(`G.scene.cells.find(c => c.cat === G.scene.foods[${i}].cat)`);
    await dragL(t, from, to);
    if (i < n - 1) await t.check(`급식: ${i + 1}번째 음식 담김`, `G.scene.foods[${i}].placed`);
  }
  await t.waitFor("G.scene.phase === 'result'", { timeout: 5000 });
  if (checks) await t.check(`급식: 모두 담으면 별 +${n}`, `G.stars === ${stars0} + ${n}`);
}
/** 학교 하루를 끝까지: 국어 → (쉬는 시간) 수학 → 운동장/체육관 … 종례 알림장 */
async function doSchoolDay(t, { checks = true, from = 0 } = {}) {
  for (let i = from; i < 6; i++) {
    const slot = await t.js(`Day.schedule(G.save.day)[${i}]`);
    if (await t.js("G.state === 'SCHOOL'")) {
      await t.check(`학교: ${slot.label} 장소(${slot.place}) 안내`, `G.scene.index === ${i} && G.scene.slot.place === '${slot.place}'`);
      await walkGuide(t);
    }
    if (slot.game === 'homework') return;
    await t.check(`${slot.label} ${slot.name} 화면`, `G.state === 'LESSON' && G.scene.index === ${i}`);
    if (slot.game === 'korean') {
      await doKorean(t, { checks });
      if (checks) await t.shot('korean-result', '국어 끝 + 스티커');
      await tapButton(t, 'lesson-next');
    } else if (slot.game.startsWith('math-')) {
      await doMath(t, { checks });
      await tapButton(t, 'lesson-next');
    } else if (slot.game === 'recess') {
      await doRecess(t, { checks });
      if (checks) await t.shot('recess-result', '중간놀이 끝');
      await tapButton(t, 'lesson-next');
    } else if (slot.game === 'lunch') {
      await doLunch(t, { checks });
      await tapButton(t, 'lesson-next');
    } else {
      await doGroup(t, { tapButton, dragL }, { checks });
      await tapButton(t, 'lesson-next');
    }
    const next = await t.js(`Day.schedule(G.save.day)[${i + 1}]`);
    if (next.place === slot.place && next.game !== 'homework') {
      await t.waitFor("G.scene.phase === 'break'");
      if (checks && i === 0) await t.shot('break', '쉬는 시간 카드');
      await tapButton(t, 'break-next');
    } else {
      await t.waitFor("G.state === 'SCHOOL'");
      await sleep(300);
    }
  }
}

async function doHomework(t) {
  await t.waitFor("G.state === 'HOMEWORK_NOTE'");
  await passGuide(t);
  const words = await t.js('G.scene.hw.words');
  const before = await t.js('G.stars');
  // 틀린 카드 먼저
  const wrongIdx = await t.js('G.scene.cards.find(c => c.word !== G.scene.hw.words[0]).index');
  await tapButton(t, 'word-' + wrongIdx);
  await t.check('알림장: 틀린 카드는 흔들리고 안 채워짐', 'G.scene.filled === 0 && G.scene.cards.some(c => c.shake > 0)');
  for (let i = 0; i < words.length; i++) await tapButton(t, 'word-' + i);
  await t.check('알림장 문장 완성: 별 +1', `G.scene.filled === ${words.length} && G.stars === ${before} + 1`);
  await t.waitFor('G.scene.choose', { timeout: 5000 });
  return words;
}

export default async (t) => {
  await t.setDevice('1280x720');
  await t.goto();
  await t.js('localStorage.clear(), location.reload(), true');
  await sleep(1000);
  await t.waitFor("G.state === 'TITLE'");

  await t.step('TITLE: 3D 무대 + 이름', async () => {
    await t.waitFor('World3D.ok && !!G.scene.three', { timeout: 10000 }); // G.state는 처음부터 TITLE이라 3D 준비를 따로 기다린다
    await t.check('WebGL 3D 준비됨', 'World3D.ok && !!G.scene.three');
    await t.shot('title', '타이틀 (3D)');
    await tapButton(t, 'name');
    await t.waitFor('!document.getElementById("name-modal").hidden');
    await t.click('#name-input');
    await t.js('document.getElementById("name-input").select(), true'); // 전체 선택 후 입력 = 사용자가 덮어쓰기
    await t.cdp.send('Input.insertText', { text: '하늘' });
    await t.click('#name-form button[type="submit"]');
    await t.check('이름이 저장됨', "G.save.avatar.name === '하늘'");
  });

  await t.step('PREP (1일째 월·흐림): 추천 코디 보너스', async () => {
    await tapButton(t, 'go');
    await t.waitFor("G.state === 'PREP'");
    await t.check('학교 가기 → PREP, 별 0', 'G.stars === 0');
    await doPrep(t, { variant: 'bonus' });
  });

  await t.step('COMMUTE: 조이스틱·시점·충돌', async () => {
    await t.shot('commute-start', '3D 등굣길 출발');
    await keyDown(t, 'left');
    await sleep(700);
    await keyUp(t, 'left');
    await t.check('건물(101동)을 통과하지 못함', `${P}.x >= 300 + 24 && ${P}.x < 390`);
    const y0 = await t.js(`${P}.y`);
    await dragL(t, { x: 175, y: 535 }, { x: 175, y: 430 }, { hold: 500 });
    await t.check('조이스틱 위로 → 앞(북쪽)으로 이동', `${P}.y < ${y0} - 30`);
    const yaw0 = await t.js('G.scene.yaw');
    await dragL(t, { x: 900, y: 300 }, { x: 700, y: 300 });
    await t.check('화면을 끌면 시점이 돈다', `Math.abs(G.scene.yaw - ${yaw0}) > 1`);
    await sleep(400);
    await t.shot('commute-rotated', '시점 돌린 모습');
    await dragL(t, { x: 700, y: 300 }, { x: 900, y: 300 });
    await t.check('시점 되돌림', `Math.abs(G.scene.yaw - ${yaw0}) < 0.01`);


    await walkUntil(t, 'up', `${P}.y <= 1062`);
    await walkUntil(t, 'right', `${P}.x >= 600`);
    await keyDown(t, 'up');
    await sleep(700);
    await keyUp(t, 'up');
    await t.check('횡단보도 밖 차도로 못 들어감', `${P}.y >= 1011 && G.scene.buddySay && G.scene.buddySay.text.includes('차도')`);
    await walkUntil(t, 'right', `${P}.x >= 980`);
  });

  await t.step('COMMUTE: 신호 (횡단보도 A)', async () => {
    await t.waitFor(`${phaseOf('A')} < 1.5`, { timeout: 25000, interval: 30 });
    await keyDown(t, 'up');
    await sleep(500);
    await keyUp(t, 'up');
    await t.check('빨간불: 횡단보도에 못 들어감', `${P}.y >= 1011 && !${P}.crossing`);
    await t.check('빨간불: 교통지도 선생님 안내', "G.scene.crosswalks[0].sayT > 0 && G.scene.crosswalks[0].say.includes('빨간불')");
    await t.shot('red-light', '빨간불 안내 (3D)');
    const before = await t.js('G.stars');
    await t.waitFor(`${phaseOf('A')} >= 3 && ${phaseOf('A')} < 4.5`, { timeout: 25000, interval: 30 });
    await walkUntil(t, 'up', `${P}.y < 845`);
    await t.check('초록불: 건너면 별 +1', `G.stars === ${before} + 1`);
    await t.shot('crossed', '횡단보도 건넘');
  });

  await t.step('COMMUTE: 쪽문 길 → 도착', async () => {
    await walkUntil(t, 'up', `${P}.y <= 595`);
    await t.shot('park', '공원 길');
    await walkUntil(t, 'right', "G.scene.mode !== 'walk'");
    await t.check('쪽문 도착 → 좌우 살피기', "G.scene.mode === 'check' && G.scene.route === 'side'");
    await t.shot('gate-check', '좌우 살피기');
    await tapButton(t, 'look-left');
    await t.check('한쪽만 보면 아직 진행 안 됨', "G.scene.mode === 'check'");
    await tapButton(t, 'look-right');
    await t.waitFor("G.state === 'SCHOOL'", { timeout: 5000 });
    await passGuide(t);
    await t.check('학교 1층 도착, 등교 기록', "G.save.arrivedDay === 1 && !!G.scene.three && G.scene.index === 0");
    await sleep(800);
    await t.shot('school-start', '3D 학교 현관 + 시간표');
  });

  await t.step('SCHOOL: 벽·다른 문', async () => {
    const y0 = await t.js(`${P}.y`);
    await walkUntil(t, await keyToward(t, 0, -1), `${P}.y < 200`, 1200).catch(() => {});
    await t.check('주차장에서 북쪽 학교 밖으로 이동만 (벽 통과 없음)', `${P}.y >= 0`);
    await walkUntil(t, await keyToward(t, 0, 1), `${P}.y >= ${y0} - 2`, 5000);
    // 1-1반 문 앞으로 가면 안내만
    await walkUntil(t, await keyToward(t, 1, 0), `${P}.x >= 530`, 8000);
    await walkUntil(t, await keyToward(t, 0, -1), "G.scene.buddySay && G.scene.buddySay.text.includes('1학년 1반')", 5000);
    await t.check('다른 반 문: 안내만, 들어가지 않음', "G.state === 'SCHOOL' && G.scene.mode === 'walk'");
    await t.check('교실 벽을 통과하지 못함', `${P}.y >= 280 + 12`);
    await t.shot('school-other-door', '다른 반 문 안내');
  });

  await t.step('수학 문제 만들기 점검 (3단원 × 3단계 × 300번)', async () => {
    await t.check('수학: 모든 단원·단계에서 정답이 맞고 보기 3개가 서로 다름', `(() => {
      for (const u of ['calc', 'clock', 'shape']) for (let d = 1; d <= 3; d++) for (let n = 0; n < 300; n++) {
        const qs = makeMathQuiz(u, d);
        if (qs.length !== 5) return false;
        for (const q of qs) {
          if (q.options.length !== 3 || new Set(q.options).size !== 3 || q.answer < 0) return false;
          const b = q.board, a = q.options[q.answer];
          if (b.kind === 'expr') { const m = b.text.match(/(\\d+) (.) (\\d+)/); const r = m[2] === '+' ? +m[1] + +m[3] : m[2] === '−' ? m[1] - m[3] : m[1] * m[3]; if (+a !== r) return false; }
          if (b.kind === 'clock' && a !== (b.m ? b.h + '시 ' + b.m + '분' : b.h + '시')) return false;
          if (b.kind === 'shapes' && +a !== b.items.filter(i => q.ask.startsWith(SHAPES[i.s].name)).length) return false;
        }
      }
      return true; })()`);
    await t.check('수학 단계: 1단계 덧셈은 받아올림 없음, 2단계는 이야기 2문제, 3단계는 구구단', `(() => {
      for (let n = 0; n < 300; n++) {
        if (makeMathQuiz('calc', 1).some(q => { const m = q.board.text.match(/(\\d+) \\+ (\\d+)/); return m && (m[1] % 10) + +m[2] >= 10; })) return false;
        if (makeMathQuiz('calc', 2).filter(q => q.board.kind === 'story').length !== 2) return false;
        if (!makeMathQuiz('calc', 3).every(q => q.tip.includes('곱하기'))) return false;
      }
      return true; })()`);
  });

  await t.step('SCHOOL → 국어 → 수학 → 중간놀이 → 급식 → 종례', async () => {
    await doSchoolDay(t, { checks: true, from: 0 }).catch((e) => { throw e; });
  });

  await t.step('하교: 종례 알림장 → 하교 화면', async () => {
    await t.check('하루 시간표 6칸을 모두 지나 종례', "G.state === 'HOMEWORK_NOTE' && G.save.todayPeriod === 5");
    await doHomework(t);
    await sleep(300);
    await t.shot('homework', '알림장 완성 → 방과후 영어 / 집에 가기');
    await t.check('종례 뒤 자동으로 넘어가지 않음', "G.state === 'HOMEWORK_NOTE' && G.save.todayPeriod === 6");
    await t.check('방과후 영어를 고를 수 있음 (수업 시험은 english.mjs)', "G.buttons.some(b => b.key === 'after-english' && !b.disabled)");
    await tapButton(t, 'go-home');
    await t.waitFor("G.state === 'GAME_OVER'", { timeout: 5000 });
    await t.check('하교 기록', 'G.save.doneDay === 1 && G.save.todayPeriod === 6');
    await sleep(500);
    await t.shot('gameover', '하교 화면');
  });

  await t.step('다음 날 + 일시정지', async () => {
    await tapButton(t, 'next-day');
    await t.waitFor("G.state === 'PREP'");
    await t.check('내일 또 가기 → 2일째 PREP, 별 0', "G.save.day === 2 && G.stars === 0");
    await tapButton(t, 'pause');
    await t.check('⏸ → 일시정지', 'G.paused === true');
    await t.shot('paused', '일시정지');
    await tapButton(t, 'resume');
    await t.check('계속하기 → 재개', 'G.paused === false');
  });

  await t.step('새로고침 후 저장 유지 → 이대로 갈래요', async () => {
    await t.reload();
    await sleep(800);
    await t.waitFor("G.state === 'TITLE'");
    await t.check('저장 복원 (이름·코디·별)', "G.save.day === 2 && G.save.avatar.name === '하늘' && G.save.avatar.look.hair === 'bun' && G.save.totalStars >= 6");
    await tapButton(t, 'go');
    await t.waitFor("G.state === 'PREP'");
    await doPrep(t, { variant: 'anyway', shots: false });
  });

  await t.step('COMMUTE: 정문 길 (횡단보도 B)', async () => {
    await walkUntil(t, 'up', `${P}.y <= 1062`);
    await walkUntil(t, 'right', `${P}.x >= 1980`, 25000);
    await t.waitFor(`${phaseOf('B')} >= 3 && ${phaseOf('B')} < 4.5`, { timeout: 25000, interval: 30 });
    const before = await t.js('G.stars');
    await walkUntil(t, 'up', "G.scene.mode !== 'walk'");
    await t.check('횡단보도 B 건너면 별 +1', `G.stars === ${before} + 1`);
    await t.check('정문 도착', "G.scene.route === 'main'");
    await t.check('누적 별 10 → 왕관 해금', "G.save.totalStars >= 10 && G.save.unlockedItems.includes('crown')");
    await t.waitFor("G.state === 'SCHOOL'", { timeout: 5000 });
    await t.check('정문으로 오면 정문 앞에서 시작', `${P}.y > 1000`);
    await sleep(600);
    await t.shot('school-main-gate', '정문에서 시작');
    await walkGuide(t);
    await doKorean(t, { checks: false });
    await tapButton(t, 'lesson-next');
    await tapButton(t, 'break-next');
    await doMath(t, { checks: false, shot: 'math-clock' });
    await t.check('2일째(화) 수학은 시계 보기', "G.scene.slot.game === 'math-clock'");
    await tapButton(t, 'lesson-next');
    await t.waitFor("G.state === 'SCHOOL'");
    await t.check('2교시 뒤 학교로 돌아와 중간놀이 안내', `G.scene.index === 2 && ['playground','gym'].includes(G.scene.slot.place)`);
    await sleep(500);
    await t.shot('school-recess', '중간놀이 장소 안내');
  });

  await t.step('휴대폰 844×390', async () => {
    await t.setDevice({ width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true });
    await t.reload();
    await sleep(1000);
    await t.waitFor("G.state === 'TITLE'");
    await t.shot('phone-title', '휴대폰 타이틀');
    await tapButton(t, 'go');
    await t.waitFor("G.state === 'SCHOOL'"); // 2일째는 이미 등교함 → 마친 교시 다음부터
    await t.check('이어 하기: 중간놀이부터', 'G.scene.index === 2 && G.save.todayPeriod === 2');
    await sleep(600);
    await t.shot('phone-school', '휴대폰 학교');
    await doSchoolDay(t, { checks: false, from: 2 });
    await t.waitFor("G.state === 'HOMEWORK_NOTE'");
    await t.shot('phone-homework', '휴대폰 알림장 쓰기');
    await doHomework(t);
    await tapButton(t, 'go-home');
    await t.waitFor("G.state === 'GAME_OVER'", { timeout: 5000 });
    await tapButton(t, 'next-day');
    await t.waitFor("G.state === 'PREP'");
    await t.check('휴대폰: 터치로 3일째 PREP', 'G.save.day === 3');
    await tapButton(t, 'note-open');
    await tapButton(t, 'note-close');
    await sleep(900);
    await pickItem(t, 'headwear', 'crown');
    await t.check('휴대폰: 해금된 왕관 착용', "G.save.avatar.look.headwear === 'crown'");
    await t.shot('phone-dress', '휴대폰 코디');
  });

  await t.step('태블릿 1024×768 · 세로', async () => {
    await t.setDevice({ width: 1024, height: 768, deviceScaleFactor: 2, mobile: true, touch: true });
    await t.reload();
    await sleep(1000);
    await t.waitFor("G.state === 'TITLE'");
    await t.shot('tablet-title', '태블릿 타이틀');
    await t.setDevice('phone');
    await t.reload();
    await sleep(800);
    await t.check('세로 화면: 회전 안내', '!document.getElementById("rotate").hidden');
    await t.shot('phone-portrait', '세로 화면 안내');
  });
};
