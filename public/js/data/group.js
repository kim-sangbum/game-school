'use strict';
/*
 * 3·4교시(통합교과·연극) 데이터: 음악 가락, 연극 동작, 정리할 물건, 미술(대칭·종이접기) 문제.
 * 화면과 진행은 scenes/lesson-group.js. 이 파일은 tools/guide-lines.mjs도 읽으므로 화면 코드를 넣지 않는다.
 */

// ───────── 음악: 실로폰 ─────────
const BARS = [
  { name: '도', freq: 523.25, color: '#ff6b6b' },
  { name: '레', freq: 587.33, color: '#ff9f43' },
  { name: '미', freq: 659.25, color: '#ffd93d' },
  { name: '파', freq: 698.46, color: '#51cf66' },
  { name: '솔', freq: 783.99, color: '#4dabf7' },
];
/** 가락 3개 (3·4·5음): 두 칸 안에서만 움직여 따라 치기 쉽고, 같은 음만 이어지지 않는다 */
function makeMelodies(diff) {
  return [0, 1, 2].map(() => Fresh.make('melody', () => {
    const m = [Math.floor(Math.random() * BARS.length)];
    while (m.length < diff + 2) {
      const next = m[m.length - 1] + Math.floor(Math.random() * 5) - 2;
      if (BARS[next] && !(next === m[m.length - 1] && next === m[m.length - 2])) m.push(next);
    }
    return new Set(m).size > 1 ? m : [0, 2, 4, 2, 0].slice(0, diff + 2);
  }, (m) => m.join('-')));
}

// ───────── 연극: 동작 카드 (읽는 말은 LINES.moves) ─────────
const MOVES = [
  { id: 'hop', icon: '🐰', name: '깡충깡충' },
  { id: 'stomp', icon: '🐻', name: '쿵쿵' },
  { id: 'fly', icon: '🐦', name: '훨훨' },
  { id: 'smile', icon: '😄', name: '웃는 얼굴' },
  { id: 'cry', icon: '😢', name: '우는 얼굴' },
  { id: 'angry', icon: '😠', name: '화난 얼굴' },
];
/** 동작 순서 3개 (3·4·5동작, 같은 동작이 바로 이어지지 않는다) */
function makeDrama(diff) {
  return [0, 1, 2].map(() => Fresh.make('drama', () => {
    const seq = [];
    while (seq.length < diff + 2) {
      const i = Math.floor(Math.random() * MOVES.length);
      if (i !== seq[seq.length - 1]) seq.push(i);
    }
    return seq;
  }, (seq) => seq.join('-')));
}

// ───────── 교실 정리 ─────────
const BASKETS = {
  book: { label: '책', icon: '📚', color: '#74c0fc' },
  toy: { label: '장난감', icon: '🧸', color: '#ffc078' },
  trash: { label: '쓰레기', icon: '🗑️', color: '#b2bec3' },
  clothes: { label: '옷', icon: '👕', color: '#faa2c1' },
  draw: { label: '그리기', icon: '🎨', color: '#b197fc' },
  ball: { label: '운동', icon: '⚽', color: '#8ce99a' },
};
const TIDY_ITEMS = {
  book: [['📕', '동화책'], ['📗', '그림책'], ['📘', '수학책'], ['📙', '국어책'], ['📔', '일기장'], ['📒', '공책']],
  toy: [['🧸', '곰인형'], ['🚗', '자동차'], ['🪀', '요요'], ['🤖', '로봇'], ['🧩', '퍼즐'], ['🎲', '주사위'], ['🪁', '연'], ['🚂', '기차']],
  trash: [['🍌', '바나나 껍질'], ['🧻', '쓴 휴지'], ['🥤', '빈 컵'], ['🍬', '사탕 껍질'], ['🥫', '빈 깡통'], ['📰', '헌 신문지'], ['🦴', '닭 뼈'], ['🥡', '빈 상자']],
  clothes: [['🧢', '모자'], ['🧤', '장갑'], ['🧣', '목도리'], ['🧦', '양말'], ['🧥', '겉옷'], ['👖', '바지']],
  draw: [['🖍️', '크레파스'], ['✏️', '색연필'], ['🖌️', '붓'], ['📏', '자'], ['✂️', '가위'], ['📎', '클립']],
  ball: [['⚽', '축구공'], ['🏀', '농구공'], ['🏸', '배드민턴 채'], ['⚾', '야구공'], ['🏐', '배구공'], ['🏓', '탁구채']],
};
/** 난이도별 바구니마다 넣을 물건 수: 4개 / 6개 / 8개 */
const TIDY_COUNT = { 1: [2, 2], 2: [2, 2, 2], 3: [3, 3, 2] };
/** 오늘 쓸 바구니와 물건: 같은 조합이 다시 나오지 않는다 */
function makeTidy(diff) {
  return Fresh.make('tidy', () => {
    const cats = U.shuffle(Object.keys(BASKETS)).slice(0, TIDY_COUNT[diff].length);
    return { cats, items: cats.flatMap((cat, i) => U.shuffle(TIDY_ITEMS[cat]).slice(0, TIDY_COUNT[diff][i]).map(([e, name]) => ({ e, name, cat }))) };
  }, (x) => x.items.map((it) => it.name).sort().join());
}

// ───────── 미술 ─────────
const PAINTS = [
  { name: '빨강', color: '#ff6b6b' },
  { name: '주황', color: '#ff9f43' },
  { name: '노랑', color: '#ffe066' },
  { name: '초록', color: '#51cf66' },
  { name: '파랑', color: '#4dabf7' },
  { name: '보라', color: '#b197fc' },
];
const SYM_FIGURES = [
  { id: 'butterfly', parts: 2 },
  { id: 'heart', parts: 2 },
  { id: 'tree', parts: 3 },
  { id: 'house', parts: 2 },
  { id: 'cake', parts: 3 },
];
const symTip = (name) => `왼쪽이 ${name}, 오른쪽도 ${name}!`;
const SYM_TIP2 = '가운데를 접으면 같은 색이 만나요';
/** 종이접기: 접는 순서대로 4단계 이름 (그림은 lesson-group.js의 drawFold) */
const FOLDS = [
  { id: 'plane', name: '비행기', steps: ['종이 펴기', '모서리 접기', '더 뾰족하게', '날개 펴기'] },
  { id: 'boat', name: '배', steps: ['종이 펴기', '반으로 접기', '모서리 접기', '벌려서 배'] },
  { id: 'dog', name: '강아지', steps: ['종이 펴기', '반으로 접기', '두 귀 접기', '얼굴 그리기'] },
  { id: 'tulip', name: '튤립', steps: ['종이 펴기', '반으로 접기', '꽃잎 접기', '줄기 붙이기'] },
  { id: 'heart', name: '하트', steps: ['종이 펴기', '위아래 접기', '올려 접기', '둥글게 접기'] },
];
const foldTip = (name) => `${name} 완성! 순서대로 잘 접었어요`;

/** 미술 5문제: 1 대칭 그림 한 칸 / 2 대칭 무늬 두 칸 / 3 종이접기 순서 1 + 대칭 무늬 4 */
function makeArtQuiz(diff) {
  if (diff === 1) {
    return U.shuffle(SYM_FIGURES).map((fig) => {
      const { colors, blank } = Fresh.make('art', () => ({ colors: U.shuffle([0, 1, 2, 3, 4, 5]), blank: Math.floor(Math.random() * fig.parts) }), (x) => [fig.id, x.blank, ...x.colors.slice(0, fig.parts)].join('-'));
      const ans = colors[blank];
      const opts = U.shuffle([ans, colors[(blank + 1) % fig.parts], colors[5]]);
      return {
        type: 'sym', board: { kind: 'figure', id: fig.id, colors: colors.slice(0, fig.parts), blank }, ask: LINES.ask.sym1,
        options: opts.map((c) => PAINTS[c].name), swatches: opts.map((c) => [c]), answer: opts.indexOf(ans), tip: symTip(PAINTS[ans].name),
      };
    });
  }
  const grid = () => {
    const { pal, cells, blanks } = Fresh.make('art', () => {
      const pal = U.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4);
      // 왼쪽 반 3줄×2칸. 물어볼 두 칸은 색이 서로 다르다
      const cells = U.shuffle([...pal, pal[0], pal[1]]);
      const b1 = Math.floor(Math.random() * 6);
      const b2 = U.shuffle([0, 1, 2, 3, 4, 5].filter((i) => cells[i] !== cells[b1]))[0];
      const blanks = [b1, b2].sort((a, b) => a - b);
      return { pal, cells, blanks };
    }, (x) => x.cells.join('') + '-' + x.blanks.join(''));
    const [a, b] = blanks.map((i) => cells[i]);
    const other = pal.find((c) => c !== a && c !== b);
    const good = [a, b];
    const opts = U.shuffle([good, [b, a], [a, other]]);
    return {
      type: 'sym', board: { kind: 'grid', cells, blanks }, ask: LINES.ask.sym2,
      options: opts.map((o) => o.map((c) => PAINTS[c].name).join('·')), swatches: opts, answer: opts.indexOf(good), tip: SYM_TIP2,
    };
  };
  if (diff === 2) return [0, 1, 2, 3, 4].map(grid);
  const [f] = Fresh.pick('fold', FOLDS, 1, (x) => x.id);
  let order;
  do order = U.shuffle([0, 1, 2, 3]); while (order.every((v, i) => v === i)); // 처음부터 순서대로면 다시 섞는다
  const fold = { type: 'fold', fold: f, parts: f.steps, cards: order.map((o) => ({ w: f.steps[o], order: o, used: false })), ask: LINES.ask.fold, wrongLine: LINES.wrong, tip: foldTip(f.name) };
  return [fold, ...[0, 1, 2, 3].map(grid)];
}
