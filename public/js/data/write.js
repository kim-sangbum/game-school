'use strict';
/*
 * 손으로 써서 답하는 문제 (plan.md v1.17): 수학·국어 5문제 가운데 2문제를 쓰기로 바꾼다.
 * 문제의 내용·보기·정답은 그대로 두고 q.write만 붙인다 (이 파일은 화면 코드를 넣지 않는다).
 *  q.write = { rows: [{ cells: [{ kind: 'digit'|'shape'|'hangul', text }], unit }], faint, line, sub }
 *   - faint: 처음부터 흐리게 보여 줄 부분 ('all' = 글자 전체, ['cho','jung'] = 받침만 빼고, null = 없음)
 *   - line: 빈칸(WRITE_BLANK)이 든 문장, sub: 그 위의 작은 설명 (국어만)
 */
const WRITE_AT = { math: [1, 3], korean: [1, 4] };
const WRITE_BLANK = '\u25A2';

const Writing = {
  math(quiz) {
    return quiz.map((q, i) => (WRITE_AT.math.includes(i) ? this.mathOne(q) : q));
  },
  mathOne(q) {
    const ans = q.options[q.answer];
    const digits = (s) => [...s].map((text) => ({ kind: 'digit', text }));
    const kind = q.board.kind;
    if (kind === 'clock') { // 「1시간 뒤」 문제는 3·5번째라 쓰기에 걸리지 않는다
      const [, h, m] = ans.match(/^(\d+)시(?: (\d+)분)?$/);
      const rows = [{ cells: digits(h), unit: '시' }, ...(m ? [{ cells: digits(m), unit: '분' }] : [])];
      return { ...q, ask: LINES.write.clock, write: { rows } };
    }
    if (/^\d+$/.test(ans)) return { ...q, ask: q.count ? q.ask : LINES.write.number, write: { rows: [{ cells: digits(ans) }] } };
    const id = SHAPE_IDS.find((s) => shapeLabel(s) === ans);
    return { ...q, ask: LINES.write[kind] || q.ask, write: { rows: [{ cells: [{ kind: 'shape', text: id }] }] } };
  },

  korean(quiz, level) {
    return quiz.map((q, i) => (WRITE_AT.korean.includes(i) ? this.koreanOne(q, level) : q));
  },
  koreanOne(q, level) {
    const easy = level <= 2; // 처음 두 달은 흐린 글자를 따라 쓴다
    const cell = (text) => [{ cells: [{ kind: 'hangul', text }] }];
    const blank = (s, k) => s.slice(0, k) + WRITE_BLANK + s.slice(k + 1);
    if (q.type === 'batchim') {
      const ans = q.options[q.answer];
      const k = [...ans].findIndex((ch) => splitHangul(ch).jong === q.jong && twinJong(ch).length);
      const at = k < 0 ? [...ans].findIndex((ch) => splitHangul(ch).jong === q.jong) : k;
      const word = blank(ans, at);
      const inLine = q.prompt && q.prompt.includes('___');
      const ask = easy ? LINES.write.batchim : LINES.write.letter;
      return {
        ...q, ask, voice: [ask, q.say], replay: [ask, q.say],
        write: { rows: cell(ans[at]), faint: easy ? ['cho', 'jung'] : null, line: inLine ? q.prompt.replace('___', word) : word, sub: inLine ? '' : q.prompt },
      };
    }
    // 받아쓰기: 받침을 헷갈리기 쉬운 글자를 비운다
    const s = q.say;
    const all = [...s].map((ch, i) => [ch, i]).filter(([ch]) => /[가-힣]/.test(ch));
    const hard = all.filter(([ch]) => twinJong(ch).length);
    const jong = all.filter(([ch]) => splitHangul(ch).jong);
    const [ch, i] = pickOne(hard.length ? hard : jong.length ? jong : all);
    const ask = easy ? LINES.write.copy : LINES.write.dictation;
    return { ...q, ask, voice: [ask, s], write: { rows: cell(ch), faint: easy ? 'all' : null, line: blank(s, i), sub: '' } };
  },
};
