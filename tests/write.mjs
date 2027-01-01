// 손으로 써서 답하기: 한 학기 모든 쓰기 문제(data), 칠판 종류마다 써 보기(boards), 틀림·못 알아봄·거꾸로·따라 쓰기(flow)
// 실행: ONLY=data|boards|flow node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/write.mjs --url http://localhost:3100 --out test-results/write  (PHONE=1)
import { stroke, writeCells, writeAnswer } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE, PART } = process.env; // PART=1|2: boards를 반씩
export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && !!G.save");
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), true)");
  const press = async (key) => {
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return b && { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    if (!b) throw new Error('버튼 없음: ' + key);
    if (PHONE) await t.tapAt(b.x, b.y);
    else await t.clickAt(b.x, b.y);
    await sleep(250);
  };
  /** 그날 수업의 쓰기 문제를 연다 */
  const open = async (day, id, cond = 'true') => {
    await t.js(`(() => { G.save.day = ${day}; for (let k = 0; k < 400; k++) { goto('LESSON', { index: Day.schedule(${day}).findIndex(s => s.id === '${id}') }); const i = G.scene.quiz.findIndex(q => q.write && (${cond})); if (i >= 0) { G.scene.start(); G.scene.qi = i; G.scene.askQuestion(); return true; } } throw new Error('문제 없음'); })()`);
    await sleep(200);
  };

  if (!ONLY || ONLY === 'data') {
    await t.step('한 학기 쓰기 문제', async () => {
      const r = await t.js(`(() => { const bad = new Set(); let n = 0; const kinds = {}; const V = [Voice.speak, Voice.speakAll]; Voice.speak = Voice.speakAll = () => {};
        for (let day = 1; day <= 100; day++) for (const id of ['math', 'korean']) {
          G.save.day = day; const i = Day.schedule(day).findIndex(s => s.id === id); if (i < 0) continue;
          goto('LESSON', { index: i }); const s = G.scene; if (s.game.kind !== 'quiz' || s.slot.special) continue; s.phase = 'play';
          if (s.quiz.map((q, k) => q.write ? k : '').join('') !== (id === 'math' ? '13' : '14')) bad.add('count ' + day + id);
          s.quiz.forEach((q, k) => { if (!q.write) return; n++; s.qi = k; s.askQuestion();
            if (!Speech.has(q.ask)) bad.add('voice ' + q.ask);
            const ans = q.options ? q.options[q.answer] : q.say;
            const line = q.write.line ? q.write.line.replace(WRITE_BLANK, q.write.rows[0].cells[0].text) : s.wroteText(s.pad.cells.map(c => c.text));
            if (!(q.write.line ? (q.prompt && q.prompt.includes('___') ? q.prompt.replace('___', ans) : ans) === line : line === ans)) bad.add('answer ' + ans + '/' + line);
            if (q.write.line && q.write.line.split(WRITE_BLANK).length !== 2) bad.add('blank ' + q.write.line);
            if (q.type === 'batchim' && splitHangul(s.pad.cells[0].text).jong !== q.jong) bad.add('jong ' + ans);
            for (const c of s.pad.cells) { kinds[c.kind] = (kinds[c.kind] || 0) + 1;
              if (c.x < 636 || c.x + c.w > 1092 || c.y + c.h > 504) bad.add('cell ' + c.text);
              if (!Ink.judge(Ink.model(c).map(m => m.pts), c).ok) bad.add('glyph ' + c.text); }
            for (const h of TeacherHint.quiz(q, 0)) if (!h || /undefined/.test(h)) bad.add('hint ' + h); });
        }
        [Voice.speak, Voice.speakAll] = V; goto('TITLE'); return { n, kinds, bad: [...bad].slice(0, 12), m: bad.size }; })()`);
      await t.check('수업마다 2문제, 글자판·음성·정답 모두 맞음 ' + JSON.stringify(r), String(r.m === 0 && r.n > 250));
    });
  }

  if (!ONLY || ONLY === 'boards') {
    for (const [day, id, cond, name] of [
      [1, 'korean', "q.type === 'batchim'", 'batchim1'], [1, 'korean', "q.type === 'dictation'", 'dictation1'], [41, 'korean', "q.type === 'batchim'", 'batchim3'], [81, 'korean', "q.type === 'dictation'", 'dictation5'],
      [61, 'korean', "q.type === 'batchim'", 'batchim4'], [21, 'math', "q.board.kind === 'story'", 'story'], [84, 'math', "q.board.kind === 'expr'", 'expr'], [62, 'math', 'q.board.m', 'clock'], [2, 'math', '!q.board.m', 'clock1'],
      [3, 'math', 'true', 'object'], [23, 'math', 'true', 'count'], [43, 'math', 'true', 'pattern'], [83, 'math', 'true', 'pattern5'],
    ].filter((_, i) => !PART || i % 2 === PART - 1)) {
      await t.step(name, async () => {
        await open(day, id, cond);
        const hits = await t.js('G.hits');
        await t.shot(name, name);
        await writeCells(t);
        await t.shot(name + '-ink', name + ' 쓴 뒤');
        await press('write-done');
        await t.check(`${name}: 쓰면 정답, 1점`, `G.scene.solved && G.hits === ${hits} + 1 && G.scene.mistakes === 0`);
        await sleep(1500);
        await t.shot(name + '-done', name + ' 정답');
      });
    }
  }

  if (!ONLY || ONLY === 'flow') {
    await t.step('수학: 빈칸 → 낙서 → 거꾸로 → 다른 답 → 따라 쓰기', async () => {
      await open(1, 'math', "q.board.kind === 'expr' && /^[2-9]$/.test(q.options[q.answer]) && !/[0168]/.test(q.options[q.answer])");
      const ans = await t.js('G.scene.pad.cells[0].text');
      await press('write-done');
      await t.check('빈칸으로 누르면 틀린 것이 아님', 'G.scene.msg === LINES.write.empty && G.scene.mistakes === 0 && G.scene.pad.tries === 0');
      await stroke(t, [[760, 200], [960, 260], [780, 300], [980, 340], [770, 380], [930, 210], [800, 400], [970, 240], [860, 390]]);
      await press('write-wipe');
      await t.check('지우기', 'G.scene.pad.cells[0].strokes.length === 0');
      await stroke(t, [[760, 200], [960, 260], [780, 300], [980, 340], [770, 380], [930, 210], [800, 400], [970, 240], [860, 390]]);
      await press('write-done');
      await t.check('낙서: 다시 써 볼까요, 오답 아님', 'G.scene.msg === LINES.write.again && G.scene.mistakes === 0 && G.scene.missN === 0 && G.scene.pad.tries === 1 && !G.scene.faintOf(G.scene.pad.cells[0])');
      await t.shot('flow-again', '못 알아봄');
      await open(1, 'math', "q.board.kind === 'expr' && /^[3]$/.test(q.options[q.answer])");
      await writeAnswer(t, { mirror: true });
      await t.check('거꾸로 쓴 3: 방향만 알려 줌', 'G.scene.msg === LINES.write.mirror && G.scene.mistakes === 0');
      await open(1, 'math', "q.board.kind === 'expr' && /^[3-9]$/.test(q.options[q.answer])");
      const real = await t.js('G.scene.pad.cells[0].text');
      await writeAnswer(t, { texts: ['2'] });
      await t.check(`정답 ${real}에 2를 쓰면 오답, 기록에 쓴 답`, "!G.scene.solved && G.scene.mistakes === 1 && G.scene.msg === LINES.write.wrong && G.save.report.missed.slice(-1)[0].wrong === '2'");
      await writeAnswer(t, { texts: ['2'] });
      await t.check('두 번 틀리면 흐린 답과 선생님 힌트', "G.scene.faintOf(G.scene.pad.cells[0]) === 'all' && !!G.scene.hintText() && G.scene.msg === LINES.write.follow");
      await sleep(900);
      await t.shot('flow-faint', '흐린 답 + 힌트');
      await writeAnswer(t, { wob: 0.02 });
      await t.check('따라 쓰면 정답', 'G.scene.solved && G.scene.hintText() === null');
    });
    await t.step('국어: 다른 받침 → 따라 쓰기', async () => {
      await open(41, 'korean', "q.type === 'batchim' && ['ㄷ','ㅌ','ㅍ','ㅂ','ㄱ','ㄲ'].includes(q.jong)");
      const [ans, other] = await t.js('(() => { const c = G.scene.pad.cells[0].text; return [c, twinJong(c)[0]]; })()');
      await writeAnswer(t, { texts: [other], wob: 0.004 });
      await t.check(`「${ans}」에 「${other}」를 쓰면 정답이 아님`, '!G.scene.solved && G.scene.pad.tries === 1');
      await writeAnswer(t, { texts: [other], wob: 0.004 });
      await sleep(900);
      await t.shot('flow-hangul-faint', '국어 흐린 글자 + 힌트');
      await writeAnswer(t);
      await t.check('따라 쓰면 정답', 'G.scene.solved');
    });
    await t.step('두 자리·시계: 맞은 칸은 남는다', async () => {
      await open(81, 'math', "/^[1-5]3$/.test(q.options[q.answer]) || /^[1-5][4579]$/.test(q.options[q.answer])");
      const a = await t.js('G.scene.pad.cells.map(c => c.text)');
      await writeAnswer(t, { texts: [a[0], a[1] === '2' ? '3' : '2'] });
      await t.check('앞 칸만 맞음', 'G.scene.pad.cells[0].ok && !G.scene.pad.cells[1].ok && G.scene.pad.cells[0].strokes.length > 0');
      await t.shot('flow-half', '한 칸만 맞음');
      await writeAnswer(t);
      await t.check('나머지 칸을 쓰면 정답', 'G.scene.solved');
    });
    await t.step('처음 한 번 짝꿍 안내', async () => {
      await t.js('(G.save.guides.write = false, true)');
      await open(1, 'math');
      await t.check('쓰기 안내가 뜸', "!!G.guide && G.guide.id === 'write'");
      await sleep(1900);
      await t.shot('guide-1', '안내 1');
      await press('guide-next');
      await sleep(900);
      await t.shot('guide-2', '안내 2');
      await press('guide-next');
      await t.check('안내가 끝나면 문제', "!G.guide && G.save.guides.write === true && G.scene.guideId() === 'write'");
    });
  }
};
