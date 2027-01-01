// 방과후 영어 시험. 난이도별로 나눠 동시에 돌릴 수 있다: DIFF=1|2|3|4|5 (없으면 전부), PHONE=1이면 휴대폰 터치
// 날짜와 종례 완료 상태만 t.js로 넣고, 그다음은 「학교 가기」부터 실제 입력으로 하교까지 간다.
// 실행: DIFF=1 node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/english.mjs --url http://localhost:3100 --out test-results/english-1
import { skipMorning } from './morning-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  if (t.device && t.device.touch) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
const { DIFF, PHONE } = process.env;
const AUDIO_WAIT = 25000; // 브라우저 여러 개를 함께 켜면 첫 소리가 7~10초 늦게 시작한다 (한 개일 때는 바로)
const Q = 'G.scene.quiz[G.scene.qi]';

export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has('A')", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)"); // 짝꿍 안내는 guide.mjs에서 시험한다

  if (!DIFF || DIFF === '1') {
    await t.step('문제 만들기 점검 (요일 5 × 단계 5 × 200번)', async () => {
      const bad = await t.js(`(() => {
        const keep = G.save.day, bad = new Set(), want = { 1: [5, 0, 0, 0, 0], 2: [1, 4, 0, 0, 0], 3: [0, 1, 4, 0, 0], 4: [0, 0, 1, 4, 0], 5: [0, 0, 0, 1, 4] };
        for (let day = 1; day <= 5; day++) for (const d of [1, 2, 3, 4, 5]) for (let n = 0; n < 200; n++) {
          G.save.day = day; Fresh.begin();
          const qs = makeEnglishQuiz(d), L = qs.map(q => q.letter);
          if (qs.length !== 5 || new Set(L).size !== 5 || !L.every(c => ABC_DAYS[day % 5].includes(c))) bad.add('letters ' + day + d);
          if (['listen', 'lower', 'upper', 'word', 'pic'].some((m, i) => qs.filter(q => q.mode === m).length !== want[d][i])) bad.add('types ' + day + d);
          for (const q of qs) {
            const o = q.letters;
            if (o.length !== 3 || new Set(o).size !== 3 || o[q.answer] !== q.letter) bad.add('options ' + q.mode + q.letter);
            if (q.mode === 'pic' && (q.letter === 'X' || q.word[0].toUpperCase() !== q.letter || o.some(c => ABC[q.letter][2].includes(c)))) bad.add('pic ' + q.letter);
            if (ABC_CLASH[{ upper: 'lower', word: 'pic' }[q.mode] || q.mode].some(g => o.filter(c => g.includes(c)).length > 1)) bad.add('clash ' + o);
            if (![...q.voice, ...q.tipVoice].every(s => Speech.has(s))) bad.add('voice ' + q.letter);
          }
        }
        G.save.day = keep; return [...bad]; })()`);
      await t.check('글자 범위·문제 구성·보기·음성 모두 맞음 ' + bad.join(' / '), String(bad.length === 0));
      const miss = await t.js(`Promise.all(Object.values(Speech.items).filter(i => i.normal.includes('/english/')).map(i => fetch(i.normal).then(r => r.blob()).then(b => b.size > 3000))).then(a => a.length === 52 && a.every(Boolean))`);
      await t.check('영어 음성 52개 파일이 모두 열림', String(miss));
    });
  }

  for (const d of [1, 2, 3, 4, 5]) {
    if (DIFF && +DIFF !== d) continue;
    const day = { 1: 1, 2: 24, 3: 45, 4: 62, 5: 85 }[d]; // 월 / 목 / 금 / 화 / 금(X 포함)
    await t.step(`난이도 ${d} (${day}일째)`, async () => {
      await t.js(`(Object.assign(G.save, { day: ${day}, arrivedDay: ${day}, doneDay: 0, todayDay: ${day}, todayPeriod: 6, englishDay: 0, stickers: [] }), Store.persist(), goto('TITLE'), true)`);
      await tap(t, 'go');
      await t.check('종례까지 마친 날 다시 오면 고르는 화면', "G.state === 'HOMEWORK_NOTE' && G.scene.choose");
      await sleep(400);
      await t.shot(`choose-d${d}`, '방과후 영어 / 집에 가기');
      await tap(t, 'after-english');
      await t.check('방과후 영어 시작 카드', `G.state === 'LESSON' && G.scene.slot.game === 'english' && Day.level(G.save.day) === ${d}`);
      await t.shot(`intro-d${d}`, '시작 카드');
      if (d === 1) {
        await tap(t, 'pause');
        await tap(t, 'to-title').catch(async () => { throw new Error('일시정지 버튼: ' + (await t.js("G.buttons.map(b => b.key).join()"))); });
        await tap(t, 'go');
        await tap(t, 'after-english');
        await t.check('도중에 나가도 다시 할 수 있음', "G.state === 'LESSON'");
      }
      await tap(t, 'lesson-start');
      for (let i = 0; i < 5; i++) {
        const q = await t.js(`({ m: ${Q}.mode, a: ${Q}.answer, L: ${Q}.letter, w: ${Q}.word, s: ${Q}.replay[0] })`);
        if (i < 2) {
          await t.waitFor(`Speech.last && Speech.last.text === '${q.s}'`, { timeout: AUDIO_WAIT });
          await t.check(`한국어 안내 뒤 영어 「${q.s}」 재생`, `Speech.last.src.includes('/english/') && !!Speech.audio`);
          await t.shot(`d${d}-${q.m}`, `${q.m} 문제`);
        }
        if ((q.m === 'listen' || q.m === 'word') && i === 0) {
          await t.js('(Speech.last = null, true)');
          await tap(t, 'eng-listen');
          await t.check('다시 듣기: 글자(낱말)만 재생', `Speech.last && Speech.last.text === '${q.s}'`);
        }
        const stars = await t.js('G.hits');
        if (i === 1) {
          const wrong = (q.a + 1) % 3;
          await tap(t, 'opt-' + wrong);
          await t.check('오답: 점수 그대로, 같은 문제', `G.hits === ${stars} && !G.scene.solved && G.scene.wrongStreak === 1`);
          await tap(t, 'opt-' + wrong);
          await t.check('2번 틀리면 힌트', `G.scene.wrongStreak === 2 && G.scene.msg === LINES.hint`);
        }
        await tap(t, 'opt-' + q.a);
        await t.check(`${i + 1}번 ${q.m} ${q.L}: 점수 +1`, `G.hits === ${stars} + 1 && G.scene.solved`);
        if (i < 2 || q.L === 'X') {
          await t.waitFor(`Speech.last && Speech.last.text === '${q.w}'`, { timeout: AUDIO_WAIT });
          await sleep(500);
          await t.shot(`d${d}-${q.m}-${q.L}-solved`, `정답 뒤 ${q.L}, ${q.w}`);
        }
        await tap(t, 'quiz-next');
      }
      await t.check('스티커 1장, 오늘 한 것으로 저장', `G.scene.phase === 'result' && G.save.stickers.length === 1 && JSON.parse(localStorage.getItem(SAVE_KEY)).englishDay === ${day}`);
      await t.shot(`result-d${d}`, '결과');
      if (d === 2) {
        await t.reload(); // 결과 화면에서 꺼져도 두 번 받지 않는다
        await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 15000 });
        await tap(t, 'go');
        await t.waitFor("G.state === 'HOMEWORK_NOTE'");
        await sleep(300);
        await t.check('이미 한 날은 영어 버튼 잠김', "G.buttons.find(b => b.key === 'after-english').disabled === true");
        await t.shot('already', '오늘 했어요');
        await tap(t, 'go-home');
      } else {
        await tap(t, 'lesson-next');
        await t.check('영어 뒤 집에 가는 방법 고르기', "G.state === 'HOMEWORK_NOTE' && G.scene.choose && G.buttons.find(b => b.key === 'after-english').disabled === true");
        await tap(t, 'go-home');
      }
      await t.waitFor("G.state === 'GAME_OVER'");
      await t.check('하교 기록', `G.save.doneDay === ${day} && G.save.todayPeriod === 6`);
      await tap(t, 'next-day');
      await skipMorning(t);
      await t.check('다음 날 등교준비', `G.state === 'PREP' && G.save.day === ${day} + 1`);
    });
  }
};
