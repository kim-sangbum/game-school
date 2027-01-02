// 한 학기 100일: 수학이 한 번도 반복되지 않고 정답이 맞는지, 나온 문제 기억하기, 단계별 칠판 화면.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/semester.mjs --url http://localhost:3100 --out test-results/semester
import { writeAnswer } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  await t.clickAt(p.x, p.y);
  await sleep(90);
}
export default async (t) => {
  await t.setDevice('1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.ask.hole)", { timeout: 15000 });
  await t.shot('title', '타이틀 날짜');
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  await t.step('달력과 단계', async () => {
    const got = await t.js("[1, 20, 21, 41, 61, 81, 100, 101].map(d => `${Day.weekLabel(d)}/${Day.level(d)}/${Day.difficulty(d)}`).join(' ')");
    await t.check('날짜 이름·단계: ' + got, String(got === '3월 1주/1/1 3월 4주/1/1 4월 1주/2/1 5월 1주/3/2 6월 1주/4/2 7월 1주/5/3 7월 4주/5/3 자유 등교/5/3'));
  });

  await t.step('수학 100일 × 20학기', async () => {
    const bad = await t.js(`(() => {
      const keep = G.save.used, bad = new Set();
      const val = (s) => s.replace(/−/g, '-').split(' ').reduce((v, x, i, a) => (i % 2 ? v : i === 0 ? +x : a[i - 1] === '+' ? v + +x : v - +x), 0);
      for (let run = 0; run < 20; run++) {
        G.save.used = {};
        const seen = new Set();
        for (let day = 1; day <= 100; day++) {
          const unit = { '계산': 'calc', '시계 보기': 'clock', '모양': 'shape' }[Day.timetable(day).math], lv = Day.level(day);
          Fresh.begin();
          const qs = makeMathQuiz(unit, lv);
          if (qs.length !== 5) bad.add('count ' + day);
          const keys = [...Fresh.now.values()].flatMap(s => [...s]).map(k => unit + k);
          if (keys.length !== 5) bad.add('same day ' + unit + lv);
          for (const k of keys) { if (seen.has(k)) bad.add('repeat ' + k); seen.add(k); }
          Fresh.commit();
          for (const q of qs) {
            const b = q.board, ans = q.options[q.answer];
            if (q.options.length !== 3 || new Set(q.options).size !== 3 || q.options.some(o => /undefined|NaN/.test(o))) bad.add('options ' + unit + lv);
            if (!Speech.has(q.ask)) bad.add('voice ' + q.ask);
            if (/undefined|NaN/.test(q.tip + q.read)) bad.add('text ' + q.tip);
            if (b.kind === 'expr') { const [l, r] = b.text.replace('?', ans).split(' = '); if (val(l) !== +r) bad.add('calc ' + b.text + ans); }
            if (b.kind === 'story') { const [x, y] = b.text.match(/\\d+/g).map(Number); if (+ans !== (/남을까요/.test(b.text) ? x - y : x + y)) bad.add('story ' + b.text + ans); }
            if (b.kind === 'clock') {
              const by = { '1시간 뒤': 60, '1시간 전': -60, '30분 뒤': 30, '30분 전': -30 }[b.shift] || 0;
              const v = ((b.h % 12) * 60 + b.m + by + 720) % 720, h = Math.floor(v / 60) || 12, m = v % 60;
              if (ans !== (m ? h + '시 ' + m + '분' : h + '시')) bad.add('clock ' + b.h + ':' + b.m + b.shift + ans);
            }
            if (b.kind === 'shapes') {
              const n = Object.fromEntries(SHAPE_IDS.map(s => [s, b.items.filter(i => i.s === s).length]));
              if (b.items.some(i => !(i.x > 200 && i.x < 1080))) bad.add('place');
              const c = Math.max(...Object.values(n)), f = Math.min(...Object.values(n));
              const want = q.ask === LINES.ask.most ? shapeLabel(SHAPE_IDS.find(s => n[s] === c)) : q.ask === LINES.ask.least ? shapeLabel(SHAPE_IDS.find(s => n[s] === f)) : String(n[SHAPE_IDS[LINES.ask.count.indexOf(q.ask)]]);
              if (ans !== want) bad.add('shapes ' + q.ask + ans);
            }
            if (b.kind === 'pattern') {
              const full = b.seq.map(s => s || SHAPE_IDS.find(id => shapeLabel(id) === ans));
              if (b.seq.filter(s => !s).length !== 1 || ![2, 3, 4].some(p => full.every((s, i) => i < p || s === full[i - p]))) bad.add('pattern ' + full);
            }
          }
        }
      }
      G.save.used = keep; Fresh.begin();
      return [...bad].slice(0, 12); })()`);
    await t.check('반복 0, 정답·보기·음성 모두 맞음 ' + bad.join(' / '), String(bad.length === 0));
  });

  await t.step('모든 과목 100일 (실제 시간표대로 수업을 열어 문제를 모은다)', async () => {
    const got = await t.js(`(() => {
      const keep = { ...G.save }, V = { speak: Voice.speak, speakAll: Voice.speakAll, say: Speech.say };
      Voice.speak = Voice.speakAll = () => {}; Speech.say = () => true;
      const bad = new Set(), count = {}, hw = new Set();
      try {
        G.save.used = {}; G.save.stickers = []; G.save.todayDay = 0;
        const seen = new Set();
        for (let day = 1; day <= 100; day++) {
          G.save.day = day;
          const h = Day.homework(day);
          if (hw.has(h.sentence) || !Speech.has(h.sentence) || h.words.length > 4 || h.words.length < 3) bad.add('homework ' + h.sentence);
          hw.add(h.sentence);
          for (const arg of [0, 1, 3, 4, 'en']) {
            goto('LESSON', arg === 'en' ? { slot: Day.AFTER_ENGLISH } : { index: arg });
            G.scene.phase = 'play'; G.scene.act('start');
            for (const [kind, keys] of Fresh.now) for (const k of keys) {
              count[kind] = (count[kind] || 0) + 1;
              if (seen.has(kind + k)) bad.add('repeat ' + kind + ' ' + k);
              seen.add(kind + k);
            }
            for (const q of G.scene.quiz && G.scene.game.kind === 'quiz' ? G.scene.quiz : []) {
              if (q.options && (new Set(q.options).size !== 3 || q.answer < 0)) bad.add('options ' + q.type + q.options);
              for (const s of [q.ask, ...(q.tipVoice || [])]) if (!Speech.has(Voice.clean(s))) bad.add('voice ' + s);
              if (q.type === 'dictation' && (!Speech.items[q.say].slow || q.cards.length > 8 || new Set(q.cards.map(c => c.w)).size !== q.cards.length || !q.cards.some(c => c.order < 0))) bad.add('cards ' + q.say);
              if (q.type === 'spacing' && !q.options.every(o => o.replace(/ /g, '') === q.options[q.answer].replace(/ /g, ''))) bad.add('spacing ' + q.say);
            }
            Fresh.commit();
          }
        }
        count.homework = hw.size;
        count.saveKB = Math.round(JSON.stringify(G.save).length / 1024);
      } finally { Object.assign(G.save, keep); Voice.speak = V.speak; Voice.speakAll = V.speakAll; Speech.say = V.say; Fresh.begin(); goto('TITLE'); }
      return { bad: [...bad].slice(0, 15), n: bad.size, count }; })()`);
    await t.check('반복 0, 보기·음성·카드 모두 맞음 ' + JSON.stringify(got), String(got.n === 0));
  });

  await t.step('나온 문제 기억하기', async () => {
    await t.js("(G.save.used = {}, G.save.day = 1, G.save.todayDay = 0, G.hits = 0, G.save.greetDay = 1, G.save.greetBits = 127, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'math') }), true)");
    await tap(t, 'lesson-start');
    await t.js("(goto('TITLE'), true)");
    await t.check('도중에 나가면 기억하지 않음', "!G.save.used.calc");
    await t.js("(goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'math') }), true)");
    await tap(t, 'lesson-start');
    for (let i = 0; i < 5; i++) {
      const a = await t.js('G.scene.quiz[G.scene.qi].answer');
      if (await t.js('!!G.scene.pad')) await writeAnswer(t);
      else await tap(t, 'opt-' + a);
      await t.check(`${i + 1}번 정답`, 'G.scene.solved');
      const next = await t.js("(G.buttons.find(b => /next/.test(b.key)) || {}).key");
      await tap(t, next);
    }
    await t.check('마치면 5문제 저장', "G.scene.phase === 'result' && JSON.parse(localStorage.getItem(SAVE_KEY)).used.calc.length === 5");
    await t.reload();
    await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 15000 });
    await t.check('새로고침해도 유지', 'G.save.used.calc.length === 5');
  });

  await t.step('단계별 칠판', async () => {
    // [날, 고를 문제 조건, 이름]
    for (const [day, cond, name] of [
      [21, "x.board.kind === 'expr' && x.board.text.startsWith('10') === false && x.board.text.length < 11", 'calc2-ten'], [24, 'x.board.text.length > 12', 'calc2-three'],
      [84, "x.board.kind === 'expr'", 'calc5'], [2, 'x.board.shift', 'clock1-after'], [82, 'x.board.shift', 'clock5-before'],
      [63, "x.board.kind === 'shapes'", 'shape4'], [83, "x.board.kind === 'pattern'", 'shape5'], [43, "x.board.kind === 'pattern'", 'shape3'],
    ]) {
      await t.js(`(G.save.day = ${day}, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'math') }), (() => { const q = G.scene.quiz; const i = q.findIndex(x => ${cond}); if (i > 0) q.unshift(q.splice(i, 1)[0]); })(), G.scene.start(), true)`);
      await sleep(250);
      await t.shot(name, name);
    }
    // 국어·영어 단계별 화면: [날, 문제 종류, 영어인지]
    for (const [day, type, en] of [[1, 'spacing'], [21, 'batchim'], [41, 'dictation'], [61, 'batchim'], [81, 'dictation'], [83, 'spacing'], [99, 'batchim'], [45, 'upper', 1], [62, 'word', 1]]) {
      await t.js(`(G.save.day = ${day}, goto('LESSON', ${en ? '{ slot: Day.AFTER_ENGLISH }' : "{ index: Day.schedule(G.save.day).findIndex(s => s.id === 'korean') }"}), (() => { const q = G.scene.quiz; const i = q.findIndex(x => (x.mode || x.type) === '${type}'); if (i > 0) q.unshift(q.splice(i, 1)[0]); })(), G.scene.start(), true)`);
      await sleep(250);
      await t.shot(`${type}-day${day}`, `${day}일째 ${type}`);
      if (type === 'batchim') {
        await tap(t, 'opt-' + (await t.js('G.scene.quiz[0].answer')));
        await t.shot(`${type}-day${day}-solved`, '정답 설명');
      }
    }
    await t.js("(G.save.day = 1, goto('LESSON', { index: 4 }), G.scene.start(), true)");
    await sleep(250);
    await t.shot('lunch', '급식');
    await t.js("(G.save.day = 82, goto('LESSON', { index: Day.schedule(G.save.day).findIndex(s => s.id === 'p34') }), G.scene.start(), true)");
    await sleep(250);
    await t.shot('tidy', '교실 정리 3단계');
    await t.js("(G.save.day = 65, goto('HOMEWORK_NOTE'), true)");
    await sleep(400);
    await t.shot('homework', '알림장 13주');
    await t.js("(G.save.day = 47, goto('GAME_OVER', { already: true }), true)");
    await sleep(300);
    await t.shot('over', '한 학기 막대');
  });
};
