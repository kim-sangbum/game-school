'use strict';
/*
 * 배움 기록 (부모님 화면용, plan.md v1.9): save.report에만 두고 밖으로 보내지 않는다.
 *  - subj: { 종류: { n: 푼 문제, ok: 한 번에 맞힌 문제, last: 최근 10문제 [1|0] } }
 *  - done: { 활동: 마친 횟수 }
 *  - missed: [{ key, kind, text, answer, wrong: 고른 답, n: 틀린 횟수, day, ok: 나중에 한 번에 맞혔는지 }], 최근 60개까지
 */
const LEARN_KINDS = {
  batchim: '국어 — 받침', spacing: '국어 — 띄어쓰기', dictation: '국어 — 받아쓰기',
  'math-calc': '수학 — 계산', 'math-clock': '수학 — 시계 보기', 'math-shape': '수학 — 모양', english: '방과후 영어',
};
const MISSED_MAX = 60;

const LearnLog = {
  empty: () => ({ subj: {}, done: {}, missed: [] }),
  /** 문제 하나를 부모님이 읽을 글로. 기록하지 않는 활동은 null */
  describe(game, q) {
    const kind = game === 'korean' ? q.type : game;
    if (!LEARN_KINDS[kind]) return null;
    const answer = q.options ? q.options[q.answer] : q.say;
    let text = '';
    if (kind === 'batchim') text = `${q.pic} ${q.prompt ? q.prompt.replace('___', '＿＿') : '그림에 맞는 낱말'}`;
    else if (kind === 'spacing') text = '바르게 띄어 쓴 문장 고르기';
    else if (kind === 'dictation') text = '듣고 쓰기';
    else if (kind === 'english') text = { listen: `${q.letter} 듣고 고르기`, lower: `${q.letter}의 소문자`, upper: `${q.letter.toLowerCase()}의 대문자`, word: `${q.word} 듣고 그림 고르기`, pic: `${q.pic} ${q.word}의 첫 글자` }[q.mode];
    else {
      const b = q.board;
      const mark = (s) => (s ? { circle: '○', triangle: '△' }[s] || '□' : '?');
      text = { expr: b.text, story: b.text, clock: `시계 ${b.h}시${b.m ? ` ${b.m}분` : ''}${b.shift ? ` → ${b.shift}` : ' 읽기'}`, object: `${b.pic} ${b.name}의 모양`, shapes: q.ask, pattern: b.seq ? b.seq.map(mark).join(' ') : '' }[b.kind];
    }
    return { kind, text, answer, key: `${kind}|${text}|${answer}` };
  },
  /** 처음 틀렸을 때 */
  wrong(game, q, picked) {
    const d = this.describe(game, q);
    if (!d) return;
    const list = G.save.report.missed;
    const i = list.findIndex((m) => m.key === d.key);
    const old = i >= 0 ? list.splice(i, 1)[0] : { n: 0 };
    list.push({ ...d, wrong: typeof picked === 'string' ? picked : '', n: old.n + 1, day: G.save.day, ok: false });
    if (list.length > MISSED_MAX) list.shift();
  },
  /** 맞혔을 때 (first: 한 번에 맞혔는지) */
  right(game, q, first) {
    const d = this.describe(game, q);
    if (!d) return;
    // 달력에서 다시 하기는 이미 풀어 본 문제라 정답률에는 넣지 않는다
    if (!G.replay) {
      const s = (G.save.report.subj[d.kind] = G.save.report.subj[d.kind] || { n: 0, ok: 0, last: [] });
      s.n++;
      if (first) s.ok++;
      s.last = [...s.last, first ? 1 : 0].slice(-10);
    }
    const m = first && G.save.report.missed.find((x) => x.key === d.key);
    if (m) m.ok = true;
  },
  finish(game) {
    if (G.replay) return;
    const { done } = G.save.report;
    done[game] = (done[game] || 0) + 1;
  },
};
