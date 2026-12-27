'use strict';
/*
 * 특별한 날 10개 (plan.md v1.7): 그날은 중간놀이(recess)나 3·4교시(p34)가 특별 활동으로 바뀌고 기념 스티커를 받는다.
 * day.js의 schedule()이 at 자리에 넣고, 활동은 SPECIAL_GAMES의 kind에 따라 lesson.js가 연다.
 *   quiz(고르기) · spots(톡톡 누르기) · recess(움직이는 것 잡기) · tidy(끌어 놓기) · ceremony(방학식 수료증)
 * tools/guide-lines.mjs도 읽으므로 DOM 코드를 넣지 않는다. place를 비우면 원래 장소를 쓴다.
 */
const SPECIAL_DAYS = {
  1: { id: 'enter', icon: '🏫', name: '입학식', sub: '학교 약속', at: 'p34', place: 'av' },
  20: { id: 'birthday', icon: '🎂', name: '내 생일잔치', sub: '촛불 끄기', at: 'p34', place: 'class' },
  30: { id: 'picnic', icon: '🧺', name: '봄 소풍', sub: '보물찾기', at: 'p34', place: 'playground' },
  35: { id: 'science', icon: '🔬', name: '과학의 날', sub: '색 섞기', at: 'p34', place: 'class' },
  45: { id: 'children', icon: '🎁', name: '어린이날 잔치', sub: '풍선 잡기', at: 'recess' },
  55: { id: 'sports', icon: '🏅', name: '운동회', sub: '박 터뜨리기', at: 'recess' },
  65: { id: 'safety', icon: '⛑️', name: '안전 체험', sub: '안전한 행동', at: 'p34', place: 'av' },
  75: { id: 'library', icon: '📚', name: '도서관의 날', sub: '책꽂이 정리', at: 'p34', place: 'class' },
  90: { id: 'water', icon: '🏖️', name: '물놀이', sub: '장난감 잡기', at: 'recess' },
  100: { id: 'finish', icon: '🎓', name: '여름방학식', sub: '수료증', at: 'p34', place: 'av' },
};
/** 기념 스티커 (특별한 날의 그림) */
const SPECIAL_STICKERS = Object.values(SPECIAL_DAYS).map((s) => s.icon);

// ───────── 고르기: [그림, 질문, 정답 설명, [정답 그림, 글], [오답], [오답]] ─────────
const SPECIAL_QUIZ = {
  enter: [
    ['👩‍🏫', '선생님을 만나면 어떻게 할까요?', '선생님을 만나면 인사해요', ['👋', '인사해요'], ['🙈', '숨어요'], ['🏃', '도망가요']],
    ['💬', '말하고 싶을 때는 어떻게 할까요?', '말하고 싶을 때는 손을 들어요', ['✋', '손을 들어요'], ['📢', '소리쳐요'], ['😴', '잠을 자요']],
    ['🏫', '복도에서는 어떻게 할까요?', '복도에서는 천천히 걸어요', ['🚶', '천천히 걸어요'], ['🏃', '마구 뛰어요'], ['🤸', '굴러가요']],
    ['🚻', '화장실에 가고 싶으면 어떻게 할까요?', '화장실에 가고 싶으면 선생님께 말해요', ['🙋', '선생님께 말해요'], ['🤐', '꾹 참아요'], ['😭', '울기만 해요']],
    ['🧒', '친구와는 어떻게 놀까요?', '친구와는 사이좋게 놀아요', ['🤝', '사이좋게 놀아요'], ['😠', '밀어요'], ['🙅', '혼자만 해요']],
  ],
  safety: [
    ['🔥', '불이 나면 어떻게 할까요?', '불이 나면 밖으로 나가 119에 알려요', ['🚪', '밖으로 나가요'], ['🫣', '옷장에 숨어요'], ['👀', '구경해요']],
    ['💨', '연기가 나면 어떻게 할까요?', '연기가 나면 입과 코를 막고 몸을 낮춰요', ['🤧', '입과 코를 막아요'], ['😮', '크게 숨 쉬어요'], ['😴', '잠을 자요']],
    ['🏚️', '땅이 흔들리면 어떻게 할까요?', '땅이 흔들리면 책상 아래로 들어가요', ['🪑', '책상 아래로 가요'], ['🪟', '창문으로 가요'], ['🏃', '마구 뛰어요']],
    ['🚗', '차에 타면 어떻게 할까요?', '차에 타면 안전띠를 매요', ['💺', '안전띠를 매요'], ['🤸', '일어나서 놀아요'], ['👋', '창밖에 손을 내밀어요']],
    ['🧍', '모르는 사람이 가자고 하면 어떻게 할까요?', '모르는 사람은 따라가지 않아요', ['🙅', '싫다고 말해요'], ['🚶', '따라가요'], ['🍬', '사탕을 받아요']],
  ],
};
// ───────── 과학: [색 1, 색 2, 섞은 색] ─────────
const MIX_COLORS = {
  '빨강': '#ff4d4d', '노랑': '#ffe066', '파랑': '#3b82f6', '하양': '#ffffff', '검정': '#2b2d42',
  '주황': '#ff9f43', '초록': '#40c057', '보라': '#9b5de5', '분홍': '#ffa8c5', '회색': '#adb5bd',
};
const MIXES = [['빨강', '노랑', '주황'], ['노랑', '파랑', '초록'], ['빨강', '파랑', '보라'], ['빨강', '하양', '분홍'], ['검정', '하양', '회색']];
const mixAsk = ([a, b]) => `${a}과 ${b}을 섞으면 무슨 색일까요?`;
const mixTip = ([a, b, c]) => `${a}과 ${b}을 섞으면 ${c}!`;

function makeSpecialQuiz(id) {
  if (id === 'science') {
    return U.shuffle(MIXES).map((m) => {
      const others = U.shuffle(MIXES.map((x) => x[2]).filter((c) => c !== m[2])).slice(0, 2);
      const options = U.shuffle([m[2], ...others]);
      return { type: 'special', mix: m, ask: mixAsk(m), tip: mixTip(m), options, answer: options.indexOf(m[2]) };
    });
  }
  return SPECIAL_QUIZ[id].map(([pic, ask, tip, ...cards]) => {
    const mixed = U.shuffle(cards);
    return { type: 'special', pic, ask, tip, icons: mixed.map((c) => c[0]), options: mixed.map((c) => c[1]), answer: mixed.indexOf(cards[0]) };
  });
}

// ───────── 도서관: 책꽂이 칸과 책 ─────────
const SHELVES = {
  animal: { label: '동물', icon: '🐾', color: '#8ce99a' },
  space: { label: '우주', icon: '🚀', color: '#74c0fc' },
  tale: { label: '옛이야기', icon: '🏰', color: '#ffc078' },
};
const SHELF_BOOKS = {
  animal: [['🦁', '사자 책'], ['🐧', '펭귄 책'], ['🐘', '코끼리 책']],
  space: [['🪐', '별나라 책'], ['👩‍🚀', '우주인 책'], ['🌙', '달나라 책']],
  tale: [['👸', '공주 책'], ['🐉', '용 책']],
};
const makeShelf = () => ({ cats: Object.keys(SHELVES), items: Object.entries(SHELF_BOOKS).flatMap(([cat, list]) => list.map(([e, name]) => ({ e, name, cat }))) });

// ───────── 활동 정의 ─────────
/** 활동 중 읽는 말: ask 시작할 때, end 끝났을 때 */
const SPECIAL_LINES = {
  birthday: { ask: '촛불을 톡톡 눌러서 꺼요', end: '생일 축하해요! 촛불을 다 껐어요' },
  picnic: { ask: '나무 뒤에서 보물 다섯 개를 찾아요', end: '보물을 모두 찾았어요! 즐거운 소풍이에요' },
  children: { ask: '올라가는 풍선을 톡톡 잡아요!', end: '어린이날 축하해요! 신나게 놀았어요' },
  sports: { ask: '박을 여러 번 눌러 터뜨려요!', end: '박이 모두 터졌어요! 운동회 최고!' },
  library: { ask: '책을 알맞은 칸에 꽂아요', end: '책꽂이 정리 끝! 읽고 싶은 책이 많아요' },
  water: { ask: '떠가는 장난감을 톡톡 잡아요!', end: '물놀이 끝! 몸을 따뜻하게 닦아요' },
  finish: { ask: '한 학기 동안 정말 잘했어요! 수료증을 받아요', end: '수료증을 받았어요! 즐거운 여름방학이에요' },
};
const SPECIAL_GAMES = {
  'sp-enter': { kind: 'quiz', title: '입학식 — 학교 약속', sub: '학교에서는 어떻게 할까요?', make: () => makeSpecialQuiz('enter') },
  'sp-birthday': { kind: 'spots', title: '내 생일잔치', sub: '케이크 촛불을 꺼요', ...SPECIAL_LINES.birthday },
  'sp-picnic': { kind: 'spots', title: '봄 소풍 — 보물찾기', sub: '나무 뒤에 보물이 숨어 있어요', ...SPECIAL_LINES.picnic },
  'sp-science': { kind: 'quiz', title: '과학의 날 — 색 섞기', sub: '두 색을 섞으면 어떻게 될까요?', make: () => makeSpecialQuiz('science') },
  'sp-children': { kind: 'recess', title: '어린이날 잔치 — 풍선 잡기', sub: '올라가는 풍선을 잡아요', move: 'up', toys: ['🎈'], ...SPECIAL_LINES.children },
  'sp-sports': { kind: 'spots', title: '운동회 — 박 터뜨리기', sub: '콩 주머니로 박을 터뜨려요', ...SPECIAL_LINES.sports },
  'sp-safety': { kind: 'quiz', title: '안전 체험의 날', sub: '안전한 행동을 골라요', make: () => makeSpecialQuiz('safety') },
  'sp-library': { kind: 'tidy', title: '도서관의 날 — 책꽂이 정리', sub: '책을 알맞은 칸에 꽂아요', make: makeShelf, baskets: SHELVES, unit: '칸', ...SPECIAL_LINES.library },
  'sp-water': { kind: 'recess', title: '물놀이의 날', sub: '떠가는 장난감을 잡아요', move: 'side', toys: ['🦆', '⛵', '🐢', '🐠'], ...SPECIAL_LINES.water },
  'sp-finish': { kind: 'ceremony', title: '여름방학식', sub: '한 학기를 모두 마쳤어요', ...SPECIAL_LINES.finish },
};
