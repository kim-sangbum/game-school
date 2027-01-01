'use strict';
/*
 * 날짜별 규칙: 요일, 날씨, 난이도, 시간표, 준비물, 하교 알림장 문장. (추천 코디는 wardrobe.js)
 * 기획서 design/plan.md의 「오늘의 시간표」「등교준비」 절과 같은 내용이다.
 */
const Day = {
  // 한 학기 = 100일(20주). 한 달은 4주(20일), 달마다 난이도 한 단계
  TERM: 100,
  MONTHS: ['3월', '4월', '5월', '6월', '7월'],
  // day % 5 → 요일 (1=월 … 4=목, 0=금)
  WEEK: ['금', '월', '화', '수', '목'],
  WEATHER: {
    sunny: { icon: '☀️', name: '맑음', sky: '#a5d8ff' },
    cloudy: { icon: '☁️', name: '흐림', sky: '#ced4da' },
    rain: { icon: '🌧️', name: '비', sky: '#9fb3c8' },
    snow: { icon: '❄️', name: '눈', sky: '#dbe7f0' },
  },
  SNOW_DAYS: [6, 10, 14, 22], // 이른 봄에 눈 오는 날 (자유 등교에서는 5일마다)
  // 요일별 수학 단원과 3·4교시 (금요일은 시청각실 특별 수업)
  TIMETABLE: {
    1: { math: '계산', group: '즐거운 생활', subject: '음악' },
    2: { math: '시계 보기', group: '바른 생활', subject: '교실 정리' },
    3: { math: '모양', group: '슬기로운 생활', subject: '돌봄' },
    4: { math: '계산', group: '즐거운 생활', subject: '미술' },
    0: { math: '시계 보기', group: '특별 수업', subject: '연극' },
  },
  // 국어(k)·수학(m)·요일 과목(g)을 하는 차례: 홀수 주 / 짝수 주. 앞의 둘은 1·2교시, 마지막은 3·4교시
  ORDER: [
    { 1: 'gkm', 2: 'mgk', 3: 'gmk', 4: 'kgm', 0: 'gkm' },
    { 1: 'mkg', 2: 'gmk', 3: 'kgm', 4: 'gkm', 0: 'mkg' },
  ],
  // 중간놀이 6가지: 하루씩 돌아가며 나온다 (활동은 scenes/lesson-recess.js)
  RECESS: [
    { game: 'rc-ball', sub: '공 띄우기' },
    { game: 'rc-rope', sub: '줄넘기' },
    { game: 'rc-statue', sub: '무궁화 꽃' },
    { game: 'rc-hop', sub: '사방치기' },
    { game: 'rc-bubble', sub: '비눗방울' },
    { game: 'rc-bag', sub: '콩주머니' },
  ],
  BASE_ITEMS: [
    { id: 'note', icon: '📒', name: '알림장' },
    { id: 'pencil', icon: '✏️', name: '필통' },
    { id: 'water', icon: '🥤', name: '물통' },
  ],
  // 전날 종례에서 불러 주는 준비물: 그 요일 3·4교시 과목에 맞춘 4가지를 주마다 돌려 쓴다
  CLASS_ITEMS: {
    1: [{ id: 'mallet', icon: '🥢', name: '실로폰 채' }, { id: 'bell', icon: '🔔', name: '작은 종' }, { id: 'songbook', icon: '🎼', name: '노래책' }, { id: 'drum', icon: '🥁', name: '작은북' }],
    2: [{ id: 'wipes', icon: '🧻', name: '물티슈' }, { id: 'gloves', icon: '🧤', name: '장갑' }, { id: 'broom', icon: '🧹', name: '작은 빗자루' }, { id: 'box', icon: '📦', name: '정리 상자' }],
    3: [{ id: 'journal', icon: '📗', name: '관찰 공책' }, { id: 'lens', icon: '🔍', name: '돋보기' }, { id: 'seed', icon: '🌱', name: '꽃씨' }, { id: 'carrot', icon: '🥕', name: '당근 간식' }],
    4: [{ id: 'crayon', icon: '🖍️', name: '크레파스' }, { id: 'paper', icon: null, name: '색종이' }, { id: 'scissors', icon: '✂️', name: '가위' }, { id: 'glue', icon: null, name: '풀' }],
    0: [{ id: 'shoes', icon: '🥿', name: '실내화' }, { id: 'mask', icon: '🎭', name: '종이 가면' }, { id: 'hat', icon: '🎩', name: '연극 모자' }, { id: 'scarf', icon: '🧣', name: '목도리' }],
  },
  // 3·4교시가 특별 수업인 날
  SPECIAL_DAY_ITEMS: {
    20: { id: 'card', icon: '💌', name: '생일 카드' },
    30: { id: 'lunchbox', icon: '🍱', name: '도시락' },
    35: { id: 'lens', icon: '🔍', name: '돋보기' },
    65: { id: 'helmet', icon: '⛑️', name: '안전모' },
    75: { id: 'book', icon: '📖', name: '읽을 책' },
    100: { id: 'shoebag', icon: '👝', name: '실내화 주머니' },
  },
  UMBRELLA: { id: 'umbrella', icon: '☂️', name: '우산' },
  DISTRACTORS: [
    { id: 'teddy', icon: '🧸', name: '곰인형' },
    { id: 'console', icon: '🎮', name: '게임기' },
    { id: 'pillow', icon: null, name: '베개' },
    { id: 'candy', icon: '🍭', name: '사탕' },
    { id: 'toycar', icon: '🚗', name: '장난감 차' },
  ],
  weekday(day) {
    return day % 5;
  },
  weekdayName(day) {
    return this.WEEK[day % 5] + '요일';
  },
  weather(day) {
    if (day > this.TERM ? day % 5 === 0 : this.SNOW_DAYS.includes(day)) return 'snow';
    const m = day % 4;
    if (m === 3) return 'rain';
    if (m === 1) return 'cloudy';
    return 'sunny';
  },
  weatherInfo(day) {
    return this.WEATHER[this.weather(day)];
  },
  /** 학습 단계 1~5 (수학) */
  level(day) {
    return Math.min(5, 1 + Math.floor((day - 1) / 20));
  },
  /** 놀이 난이도 1~3: 3·4월 / 5·6월 / 7월 */
  difficulty(day) {
    return [1, 1, 2, 2, 3][this.level(day) - 1];
  },
  /** 「3월 1주」. 한 학기가 지나면 「자유 등교」 */
  weekLabel(day) {
    if (day > this.TERM) return '자유 등교';
    return `${this.MONTHS[Math.floor((day - 1) / 20)]} ${Math.floor(((day - 1) % 20) / 5) + 1}주`;
  },
  timetable(day) {
    return this.TIMETABLE[day % 5];
  },
  /** 특별한 날이면 그날 정보 (data/special.js), 아니면 null */
  special(day) {
    return SPECIAL_DAYS[day] || null;
  },
  /** 알림장에 쓰는 오늘의 5칸 */
  periods(day) {
    return this.schedule(day).slice(0, 5).map((s) => ({ label: s.label, name: s.sub ? `${s.name} (${s.sub})` : s.name }));
  },
  /**
   * 오늘 학교에서 할 일 6칸: 5교시 + 종례(알림장 쓰기).
   * place: class(우리 교실) | playground(운동장) | gym(2층 체육관) | av(시청각실) | cafeteria(식당)
   */
  schedule(day) {
    const t = this.timetable(day);
    const MATH = { '계산': 'math-calc', '시계 보기': 'math-clock', '모양': 'math-shape' };
    const P34 = { '음악': 'music', '교실 정리': 'tidy', '돌봄': 'care', '미술': 'art', '연극': 'drama' };
    const drama = t.subject === '연극';
    const subject = {
      k: { id: 'korean', name: '국어', sub: '받침·띄어쓰기·받아쓰기', short: '국어', place: 'class', game: 'korean' },
      m: { id: 'math', name: '수학', sub: t.math, short: '수학', place: 'class', game: MATH[t.math] },
      g: { id: 'p34', name: drama ? '연극 수업' : t.group, sub: drama ? '강사 선생님' : t.subject, short: drama ? '연극' : t.subject, place: drama ? 'av' : 'class', game: P34[t.subject] },
    };
    const [first, second, third] = [...this.ORDER[Math.floor((day - 1) / 5) % 2][day % 5]].map((k, i) => ({ label: ['1교시', '2교시', '3·4교시'][i], ...subject[k] }));
    const slots = [
      first,
      second,
      { id: 'recess', label: '중간놀이', name: '중간놀이', short: '중간놀이', place: ['rain', 'snow'].includes(this.weather(day)) ? 'gym' : 'playground', ...this.RECESS[(day - 1) % this.RECESS.length] },
      third,
      { id: 'lunch', label: '점심', name: '급식', sub: '', short: '급식', place: 'cafeteria', game: 'lunch' },
      { id: 'closing', label: '종례', name: '알림장 쓰기', sub: '', short: '종례', place: 'class', game: 'homework' },
    ];
    const sp = this.special(day);
    if (sp) {
      const s = slots.find((x) => x.id === sp.at);
      Object.assign(s, { name: sp.name, sub: sp.sub, short: sp.name, place: sp.place || s.place, game: 'sp-' + sp.id, icon: sp.icon, special: true });
    }
    return slots;
  },
  /** 종례 뒤 하고 싶을 때만 하는 방과후 영어 (시간표 6칸에는 들어가지 않는다) */
  AFTER_ENGLISH: { id: 'english', label: '방과후 영어', name: '방과후 영어', sub: '', short: '영어', place: 'after', game: 'english' },
  /** 즐거운 생활이 있는 날 (추천 코디: 체육복·운동화) */
  isActiveDay(day) {
    return this.timetable(day).group === '즐거운 생활';
  },
  /** 그날 수업에 쓰는 준비물 (전날 종례에서 불러 준다) */
  classItem(day) {
    const list = this.CLASS_ITEMS[day % 5];
    return this.SPECIAL_DAY_ITEMS[day] || list[Math.floor((day - 1) / 5) % list.length];
  },
  /** 전날 종례 알림장에 적어 온 준비물. 1일째와 방학식 다음 날은 없다 */
  notedItem(day) {
    return day <= 1 || day - 1 === this.TERM ? null : this.homework(day - 1).item;
  },
  /** 종례에서 우산도 챙기라고 알려 주는 날 */
  rainTomorrow(day) {
    return day !== this.TERM && this.weather(day + 1) === 'rain';
  },
  snowTomorrow(day) {
    return day !== this.TERM && this.weather(day + 1) === 'snow';
  },
  /** 아침에 챙길 것: 기본 3개 + 비 오는 날 우산 + 어제 적어 온 준비물 */
  neededItems(day) {
    const items = this.BASE_ITEMS.slice();
    if (this.weather(day) === 'rain') items.push(this.UMBRELLA);
    const noted = this.notedItem(day);
    if (noted) items.push(noted);
    return items;
  },
  distractorCount(day) {
    return this.difficulty(day) >= 3 ? 3 : 2;
  },
  /** 받침이 있으면 '을', 없으면 '를' */
  objParticle(word) {
    const ch = word.charCodeAt(word.length - 1);
    const batchim = ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
    return word + (batchim ? '을' : '를');
  },
  /** 주마다 다른 알림장 문장. *는 「준비물+을/를」 카드, 띄어쓰기로 카드를 나눈다 */
  HOMEWORK: [
    '내일은 * 가져오세요', '내일 * 챙기세요', '* 꼭 가져오세요', '* 가방에 넣으세요',
    '내일은 * 꼭 챙기세요', '가방에 * 꼭 넣으세요', '내일 쓸 * 챙기세요', '이름을 쓴 * 가져오세요',
    '* 미리 가방에 넣으세요', '오늘 저녁에 * 챙기세요', '내일 수업에 * 가져오세요', '* 잊지 말고 가져오세요',
    '아침에 * 다시 확인하세요', '가족과 함께 * 챙기세요', '자기 전에 * 확인하세요', '깨끗한 * 꼭 가져오세요',
    '* 빠뜨리지 말고 챙기세요', '내일 아침에 * 챙기세요', '집에서 * 꼭 챙기세요', '마지막으로 * 꼭 확인하세요',
  ],
  /** 하교 알림장 쓰기: 내일 준비물 문장과 낱말 카드 (3~4장). 방학식 날은 방학 인사 */
  homework(day) {
    if (day === this.TERM) {
      const sentence = '방학 동안 건강하게 지내세요';
      return { title: '여름방학', item: { id: 'vacation', icon: '🏖️', name: '방학' }, words: sentence.split(' '), sentence };
    }
    const item = this.classItem(day + 1);
    const form = this.HOMEWORK[Math.floor((day - 1) / 5) % this.HOMEWORK.length];
    const words = form.split(' ').map((w) => (w === '*' ? this.objParticle(item.name) : w));
    return { title: '내일 준비물', item, words, sentence: words.join(' ') };
  },
  /** 알림장을 읽어 주는 문장 */
  noteSpeech(day) {
    const w = this.weatherInfo(day).name;
    const sp = this.special(day);
    const names = this.schedule(day).slice(0, 5).map((s) => s.name).join(', ');
    const noted = this.notedItem(day);
    const items = this.neededItems(day).filter((i) => i !== noted).map((i) => i.name).join(', ');
    return `${this.weekdayName(day)}, 날씨는 ${w}. ${sp ? `오늘은 특별한 날! ` : ''}오늘은 ${names}이 있어요. 준비물은 ${items}.${noted ? ` 어제 적어 온 ${noted.name}도 챙겨요.` : ''}`;
  },
};
