// 3·4교시 5과목 × 난이도 3단계 시험. 날짜만 t.js로 바꾸고, 활동은 실제 마우스·터치 입력으로 끝까지 한다.
// 과목별로 나눠 동시에 돌릴 수 있다: ONLY=music|tidy|care|art|drama (없으면 전부), PHONE=1이면 휴대폰 터치
// 실행: ONLY=music node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/group-lessons.mjs --url http://localhost:3100 --out test-results/group-music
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

const DAY = { music: 6, tidy: 2, care: 3, art: 4, drama: 5 };
const { ONLY, PHONE } = process.env;

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE'");
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)"); // 짝꿍 안내는 guide.mjs에서 시험한다
  await clickL(t, 640, 330); // 빈 곳을 한 번 눌러 소리 허용
  await t.js("(Sfx.init(), true)");

  if (!ONLY || ONLY === 'art') {
    await t.step('문제 만들기 점검 (단계마다 300번)', async () => {
      await t.check('미술 대칭: 보기 3개가 서로 다르고 정답 색이 그림과 같음', `(() => {
        for (const d of [1, 2]) for (let n = 0; n < 300; n++) for (const q of makeArtQuiz(d)) {
          if (new Set(q.options).size !== 3 || q.answer < 0) return false;
          const b = q.board, want = d === 1 ? [b.colors[b.blank]] : b.blanks.map(i => b.cells[i]);
          if (q.swatches.filter(s => s.join() === want.join()).length !== 1 || q.swatches[q.answer].join() !== want.join()) return false;
        }
        return true; })()`);
      await t.check('종이접기: 카드 4장이 섞여 나옴', "[...Array(300)].every(() => makeArtQuiz(3).slice(0, 1).every(q => q.type === 'fold' && q.cards.map(c => c.order).sort().join() === '0,1,2,3' && q.cards.some((c, i) => c.order !== i)))");
      await t.check('연극: 같은 동작이 이어지지 않음', '[...Array(300)].every(() => [1, 2, 3].every(d => makeDrama(d).every(s => s.length === d + 2 && s.every((v, i) => v !== s[i - 1]))))');
    });
  }
  for (const [game, base] of Object.entries(DAY)) {
    if (ONLY && ONLY !== game) continue;
    for (const d of [1, 2, 3]) {
      if (PHONE && d !== 3) continue;
      await t.step(`${game} 난이도 ${d}`, async () => {
        await t.js(`(G.save.day = ${base + (d - 1) * 40}, G.save.todayDay = 0, G.stars = 0, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'p34') }), true)`);
        await t.check(`${game}: 요일 과목·난이도`, `G.scene.slot.game === '${game}' && G.scene.diff === ${d}`);
        await doGroup(t, { tapButton, dragL }, { tag: `${game}-d${d}` });
        if (d === 1) await t.shot(`${game}-result`, `${game} 결과`);
        await tapButton(t, 'lesson-next');
        // 다음 교시는 날마다 다르다: 같은 곳이면 쉬는 시간, 다른 곳이면 학교에서 그곳으로 안내
        const next = await t.js("(() => { const l = Day.schedule(G.save.day); const i = l.findIndex(s => s.id === 'p34'); return { id: l[i + 1].id, same: l[i + 1].place === l[i].place }; })()");
        if (next.same) await t.check(`${game}: 끝나면 쉬는 시간 뒤 ${next.id}`, `G.state === 'LESSON' && G.scene.phase === 'break' && School.slot(G.scene.index + 1).id === '${next.id}'`);
        else {
          await t.waitFor("G.state === 'SCHOOL'");
          await t.check(`${game}: 끝나면 학교에서 ${next.id} 안내`, `G.scene.slot.id === '${next.id}'`);
        }
      });
    }
  }
  if (!PHONE && (!ONLY || ONLY === 'care')) {
    await t.step('화분: 4단계에서 멈춤 · 같은 날 두 번 안 자람 · 저장', async () => {
      for (const [day, want] of [[83, 3], [88, 4], [93, 4]]) {
        await t.js(`(G.save.day = ${day}, G.save.todayDay = 0, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'p34') }), true)`);
        await tapButton(t, 'lesson-start');
        for (let n = 0; n < 3; n++) for (const k of ['pot', 'ham']) {
          await t.waitFor(`G.scene.care.${k}.t === 0`);
          await tapButton(t, 'care-' + k);
        }
        await t.waitFor('G.scene.growT > 0');
        await sleep(1000);
        await t.check(`${day}일째 화분 ${want}단계`, `G.save.plantStage === ${want}`);
        await t.shot(`plant-day${day}`, `${day}일째 화분`);
      }
      await t.reload();
      await t.waitFor("G.state === 'TITLE'");
      await t.check('새로고침해도 화분 유지', 'G.save.plantStage === 4');
    });
  }
  if (!PHONE && (!ONLY || ONLY === 'music')) {
    await t.step('음악 시범 중 일시정지', async () => {
      await t.js("(G.save.day = 6, G.save.todayDay = 0, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'p34') }), true)");
      await tapButton(t, 'lesson-start');
      await t.waitFor('G.scene.demoI === 0');
      await tapButton(t, 'pause');
      const at = await t.js('G.scene.demoT');
      await sleep(900);
      await t.check('일시정지 중 시범이 멈춤', `G.paused && G.scene.demoT === ${at}`);
      await tapButton(t, 'resume');
      await t.waitFor("G.scene.seqMode === 'input'");
    });
  }
};
