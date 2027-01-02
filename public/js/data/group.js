'use strict';
/*
 * 3·4교시(통합교과·연극) 데이터: 음악 가락, 연극 동작, 정리할 물건. (미술은 data/art-pages.js)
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
  tool: { label: '학용품', icon: '✏️', color: '#ffe066' },
  write: { label: '쓰는 것', icon: '✏️', color: '#ffe066' },
  cut: { label: '오려 붙이기', icon: '✂️', color: '#a5d8ff' },
  ball: { label: '운동', icon: '⚽', color: '#8ce99a' },
};
// '#'으로 시작하는 그림은 lesson-group.js의 TOOL_ART가 그린다
const TIDY_ITEMS = {
  tool: [['✏️', '연필'], ['#colors', '색연필'], ['#pen', '볼펜'], ['#marker', '사인펜'], ['#eraser', '지우개'], ['#glue', '풀'], ['📏', '자'], ['✂️', '가위']],
  write: [['✏️', '연필'], ['#colors', '색연필'], ['#pen', '볼펜'], ['#marker', '사인펜']],
  cut: [['✂️', '가위'], ['#glue', '풀'], ['#wglue', '물풀'], ['#tape', '테이프']],
  book: [['📕', '동화책'], ['📗', '그림책'], ['📘', '수학책'], ['📙', '국어책'], ['📔', '일기장'], ['📒', '공책']],
  toy: [['🧸', '곰인형'], ['🚗', '자동차'], ['🪀', '요요'], ['🤖', '로봇'], ['🧩', '퍼즐'], ['🎲', '주사위'], ['🪁', '연'], ['🚂', '기차']],
  trash: [['🍌', '바나나 껍질'], ['🧻', '쓴 휴지'], ['🥤', '빈 컵'], ['🍬', '사탕 껍질'], ['🥫', '빈 깡통'], ['📰', '헌 신문지'], ['🦴', '닭 뼈'], ['🥡', '빈 상자']],
  clothes: [['🧢', '모자'], ['🧤', '장갑'], ['🧣', '목도리'], ['🧦', '양말'], ['🧥', '겉옷'], ['👖', '바지']],
  draw: [['🖍️', '크레파스'], ['🖌️', '붓'], ['🎨', '팔레트'], ['🖼️', '그림']],
  ball: [['⚽', '축구공'], ['🏀', '농구공'], ['🏸', '배드민턴 채'], ['⚾', '야구공'], ['🏐', '배구공'], ['🏓', '탁구채']],
};
const TIDY_MIN = 5;
const TIDY_MAX = 10;
/** 물건 5~10개를 세 칸에 무작위로 나눈다: 한 칸에 1~4개, 첫 칸(학용품)은 2개부터 */
function tidyCounts() {
  const n = [2, 1, 1];
  const total = TIDY_MIN + Math.floor(Math.random() * (TIDY_MAX - TIDY_MIN + 1));
  while (n[0] + n[1] + n[2] < total) {
    const i = Math.floor(Math.random() * 3);
    if (n[i] < 4) n[i]++;
  }
  return n;
}
/** 오늘 쓸 칸과 물건: 같은 조합이 다시 나오지 않는다 */
function makeTidy(diff) {
  return Fresh.make('tidy', () => {
    const count = tidyCounts();
    // 오른쪽 책장에는 언제나 책, 왼쪽 정리함에는 나머지
    // 학용품은 언제나 나온다. 3단계에서는 둘로 나눈다
    const cats = diff === 3 ? ['write', 'cut', 'book'] : ['tool', U.shuffle(['toy', 'trash', 'clothes', 'draw', 'ball'])[0], 'book'];
    return { cats, items: cats.flatMap((cat, i) => U.shuffle(TIDY_ITEMS[cat]).slice(0, count[i]).map(([e, name]) => ({ e, name, cat }))) };
  }, (x) => x.items.map((it) => it.name).sort().join());
}
