// 아침에 일어나기: 다섯 가지를 실제로 하기(room, bath), 넘기기·이어 하기·다음 날(skip)
// 실행: ONLY=room|bath|skip node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/morning.mjs --url http://localhost:3100 --out test-results/morning  (PHONE=1)
import { stroke } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env; // ONLY: room(①②), bath(③~⑤와 등교준비), skip
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const on = (x) => !ONLY || ONLY === x;
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.morning.alarm)";
  await t.waitFor(ready, { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Object.assign(G.save, { day: 3, points: 50, moodDay: 3, mood: 50, greetDay: 3, greetBits: 127 }), Store.persist(), true)");
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    if (PHONE) await t.tapAt(b.x, b.y);
    else await t.clickAt(b.x, b.y);
    await sleep(150);
  };
  const phase = (p, ms = 6000) => t.waitFor(`G.state === 'MORNING' && G.scene.ph === '${p}'`, { timeout: ms, interval: 30 });
  // 자리마다 손가락을 좌우로 문지른다
  const rub = async (half) => {
    const n = await t.js('G.scene.spots.length');
    const ph = await t.js('G.scene.ph');
    // 컴퓨터가 바쁘면 움직임이 합쳐져 덜 문질러지므로 다 될 때까지 되풀이한다
    for (let k = 0; k < n * 4; k++) {
      const i = k % n;
      const s = await t.js(`G.scene.ph === '${ph}' && G.scene.spots && G.scene.spots[${i}]`);
      if (!s) return;
      if (s.v >= 1) continue;
      await stroke(t, Array.from({ length: 16 }, (_, k) => [s.x + (k % 2 ? 24 : -24), s.y + (k % 3) * 4]));
      if (half && k === Math.floor(n / 2)) await t.shot(tag + half, half);
    }
  };
  const pull = async (shot) => {
    const p = await t.js('G.scene.track()');
    if (shot) await t.shot(tag + shot, shot);
    await stroke(t, Array.from({ length: 12 }, (_, i) => [p[0].x + ((p[1].x - p[0].x) * i) / 11, p[0].y + ((p[1].y - p[0].y) * i) / 11]));
  };

  if (on('room')) {
    await t.step('① 일어나기', async () => {
      await t.check('문장마다 음성이 있음', 'Object.values(LINES.morning).every(s => Speech.has(s))');
      await press('go');
      await phase('alarm');
      await sleep(900);
      await t.shot(tag + '1-alarm', '알람');
      await press('alarm');
      await phase('rub');
      await sleep(900);
      await t.shot(tag + '1-rub', '눈 비비기');
      await rub();
      await phase('stretch');
      await sleep(300);
      await pull('1-stretch');
      await phase('done');
      await t.check('일어나면 2점, 기분 +2', 'G.save.points === 52 && G.save.mood === 52 && G.save.morningAt === 1');
      await sleep(400);
      await t.shot(tag + '1-up', '일어났다');
    });
    await t.step('② 이불 정리', async () => {
      await phase('blanket');
      await sleep(1100);
      await pull('2-blanket');
      await phase('pillow');
      await sleep(300);
      await pull('2-pillow');
      await phase('done');
      await sleep(400);
      await t.shot(tag + '2-done', '깔끔한 침대');
      await t.check('2점 더', 'G.save.points === 54');
    });
  }

  if (on('bath')) {
    await t.step('③ 화장실', async () => {
      // 앞의 둘을 마친 상태에서 시작
      await t.js("(Object.assign(G.save, { points: 54, mood: 54, morningDay: 3, morningAt: 3, morningBits: 3 }), goto('TITLE'), true)");
      await press('go');
      await phase('door');
      await t.check('3D 방은 치움', '!G.scene.three');
      await sleep(2300);
      await t.shot(tag + '3-door', '문');
      await press('door');
      await sleep(1000);
      await t.shot(tag + '3-pee', '쉬');
      await phase('flush');
      await sleep(200);
      await t.shot(tag + '3-flush', '물 내리기');
      await press('flush');
      await sleep(400);
      await t.shot(tag + '3-flow', '쏴아');
      await phase('soap');
      await sleep(200);
      await t.shot(tag + '3-soap', '비누');
      await rub();
      await phase('handrinse');
      await sleep(200);
      await t.shot(tag + '3-rinse', '헹구기');
      await rub();
      await phase('done');
      await t.check('2점 더', 'G.save.points === 56');
    });
    await t.step('④ 세수 ⑤ 이 닦기', async () => {
      await phase('foam');
      await sleep(300);
      await rub('4-foam');
      await phase('facerinse');
      await rub('4-rinse');
      await phase('done');
      await sleep(300);
      await t.shot(tag + '4-done', '또렷한 눈');
      await phase('brush');
      await sleep(300);
      await rub('5-brush');
      await phase('gargle');
      await t.shot(tag + '5-cup', '컵');
      await press('cup');
      await sleep(600);
      await t.shot(tag + '5-spit', '헹구기');
      await phase('done');
      await t.waitFor('G.save.points === 65', { timeout: 4000 });
      await sleep(300);
      await t.shot(tag + '5-all', '모두 했다');
      await t.check('모두 15점, 기분 +10', 'G.save.points === 65 && G.save.mood >= 57');
      await t.waitFor("G.state === 'PREP'", { timeout: 5000 });
      await sleep(700);
      await t.shot(tag + '6-prep', '등교준비');
      await t.check('정리한 이불이 그대로', 'G.scene.blanket.scale.z === 1');
    });
    await t.step('등교준비 점수와 하루 한 번', async () => {
      await press('note-open');
      await press('note-close');
      await t.check('알림장 2점', 'G.save.points === 67');
      await t.js('(G.scene.toBag(), true)');
      await t.check('옷 2점', 'G.save.points === 69');
      await t.js("(goto('TITLE'), true)");
      await press('go');
      await t.check('다시 들어오면 등교준비부터', "G.state === 'PREP'");
      await press('note-open');
      await press('note-close');
      await t.check('점수는 한 번만', 'G.save.points === 69');
    });
  }

  if (on('skip')) {
    await t.step('넘기기와 이어 하기', async () => {
      await press('go');
      await phase('alarm');
      await press('skip-one');
      await phase('blanket');
      await t.check('넘긴 것은 점수 없음', 'G.save.points === 50 && G.save.morningAt === 1 && !Morning.has(1)');
      await sleep(600);
      await t.shot(tag + 'skip', '하나 넘김');
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await press('go');
      await t.check('새로고침 뒤 이불 정리부터', "G.state === 'MORNING' && G.scene.task === 'bed'");
      for (const k of ['meal', 'toilet', 'face', 'teeth']) {
        await press('skip-one');
        await t.check('다음은 ' + k, `G.scene.task === '${k}'`);
      }
      await press('skip-one');
      await t.check('끝까지 넘기면 등교준비', "G.state === 'PREP' && G.save.points === 50");
      await sleep(700);
      await t.shot(tag + 'skip-prep', '이불이 구겨진 방');
      await t.js("(goto('GAME_OVER'), true)");
      await press('next-day');
      await t.check('다음 날은 다시 일어나기부터', "G.save.day === 4 && G.state === 'MORNING' && G.scene.task === 'wake'");
      await press('pause');
      await t.check('멈추고 계속하기', 'G.paused === true');
      await press('resume');
      await press('skip-all');
      await t.check('모두 넘기기', "G.state === 'PREP' && G.save.morningAt === 6");
      await t.js("(startFrom(4), true)");
      await t.check('그날부터 다시 하면 아침도 다시', "G.state === 'MORNING' && G.scene.i === 0");
      await t.check('옛 저장 값도 열림', "(() => { const s = JSON.parse(JSON.stringify(G.save)); for (const k of ['morningDay', 'morningAt', 'morningBits']) delete s[k]; const c = Store.clean(s); return c.morningDay === 0 && c.morningAt === 0 && c.morningBits === 0; })()");
    });
  }
};
