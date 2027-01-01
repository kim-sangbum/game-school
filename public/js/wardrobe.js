'use strict';
/*
 * 코디 목록과 오늘의 추천 코디. (design/plan.md 「코디 파츠」「오늘의 추천 코디」)
 * price가 없는 것이 기본 아이템(30개)이고, 있는 것(50개)은 편의점에서 사야 옷장에 나온다 (G.save.owned에 'cat:id').
 * 추천 코디(recommend)는 기본 아이템만으로 입을 수 있어야 한다.
 */
const Wardrobe = {
  CATS: [
    { cat: 'hair', label: '머리', icon: '💇' },
    { cat: 'headwear', label: '머리 장식', icon: '🎀' },
    { cat: 'face', label: '얼굴', icon: '👓' },
    { cat: 'top', label: '상의', icon: '👕' },
    { cat: 'bottom', label: '하의', icon: '👖' },
    { cat: 'shoes', label: '신발', icon: '👟' },
    { cat: 'bag', label: '가방', icon: '🎒' },
  ],
  ITEMS: {
    hair: [
      { id: 'long', name: '긴 생머리', icon: '👩' },
      { id: 'pigtails', name: '양갈래', icon: '👧' },
      { id: 'bob', name: '단발', icon: '🧒' },
      { id: 'bun', name: '똥머리', icon: '🍡' },
      { id: 'ponytail', name: '포니테일', icon: '🐴' },
      { id: 'braids', name: '땋은 머리', icon: '🥨' },
      { id: 'curly', name: '곱슬머리', icon: '🌀' },
      { id: 'short', name: '짧은 머리', icon: '👦' },
      { id: 'half', name: '반묶음', icon: '🎗️' },
      { id: 'buns', name: '양쪽 똥머리', icon: '🐼' },
    ],
    // cover: 머리를 덮는 모자 (솟은 머리를 내린다)
    headwear: [
      { id: 'none', name: '없음', icon: '⭕' },
      { id: 'ribbon', name: '리본 머리띠', icon: '🎀' },
      { id: 'cat', name: '고양이 귀', icon: '🐱', price: 150 },
      { id: 'bunny', name: '토끼 귀', icon: '🐰', price: 150 },
      { id: 'flower', name: '꽃 머리띠', icon: '🌼', price: 150 },
      { id: 'starpin', name: '별핀', icon: '⭐' },
      { id: 'beret', name: '베레모', icon: '🎨', cover: true, price: 250 },
      { id: 'cap', name: '야구모자', icon: '🧢', cover: true },
      { id: 'straw', name: '밀짚모자', icon: '👒', cover: true, price: 250 },
      { id: 'beanie', name: '털모자', icon: '⛄', cover: true, price: 250 },
      { id: 'phones', name: '헤드폰', icon: '🎧', price: 250 },
      { id: 'crown', name: '왕관', icon: '👑', price: 600 },
      { id: 'tiara', name: '티아라', icon: '💎', price: 600 },
      { id: 'unicorn', name: '유니콘 뿔', icon: '🦄', price: 600 },
      { id: 'berrypin', name: '딸기핀', icon: '🍓', price: 150 },
      { id: 'butterfly', name: '나비핀', icon: '🦋', price: 150 },
      { id: 'cherry', name: '체리핀', icon: '🍒', price: 150 },
      { id: 'bigbow', name: '큰 리본핀', icon: '🎀', price: 150 },
      { id: 'pearl', name: '진주 머리띠', icon: '🤍', price: 150 },
      { id: 'rainbowpin', name: '무지개핀', icon: '🌈', price: 150 },
      { id: 'sprout', name: '새싹핀', icon: '🌱', price: 150 },
      { id: 'candy', name: '사탕핀', icon: '🍬', price: 150 },
      { id: 'bear', name: '곰돌이 귀', icon: '🐻', price: 150 },
      { id: 'wizard', name: '마법사 모자', icon: '🧙', price: 250, cover: true },
      { id: 'halo', name: '천사 고리', icon: '😇', price: 600 },
    ],
    face: [
      { id: 'none', name: '없음', icon: '⭕' },
      { id: 'round', name: '동그란 안경', icon: '👓' },
      { id: 'sun', name: '선글라스', icon: '🕶️', price: 150 },
      { id: 'blush', name: '볼터치', icon: '😊' },
      { id: 'star', name: '별 안경', icon: '🌟', price: 150 },
      { id: 'freckles', name: '주근깨', icon: '🍪', price: 150 },
      { id: 'bandage', name: '반창고', icon: '🩹', price: 150 },
      { id: 'heart', name: '하트 안경', icon: '💗', price: 150 },
    ],
    // color: 원래 색, long: 하의를 가리는 옷
    top: [
      { id: 'vest', name: '조끼+셔츠', icon: '👔', color: '#364fc7' },
      { id: 'hoodie', name: '후드티', icon: '🧥', color: '#ffadc6' },
      { id: 'cardigan', name: '가디건', icon: '🧶', color: '#fff3bf', price: 300 },
      { id: 'sport', name: '체육복', icon: '🎽', color: '#2a9d8f' },
      { id: 'raincoat', name: '우비', icon: '☔', color: '#ffd43b' },
      { id: 'stripe', name: '줄무늬 티', icon: '👕', color: '#ff6b6b' },
      { id: 'heart', name: '하트 티', icon: '❤️', color: '#a5d8ff', price: 300 },
      { id: 'sailor', name: '세일러복', icon: '⚓', color: '#1d3557', price: 300 },
      { id: 'padding', name: '패딩', icon: '🧥', color: '#63e6be' },
      { id: 'dress', name: '원피스', icon: '👗', color: '#c77dff', long: true, price: 300 },
      { id: 'princess', name: '공주 드레스', icon: '👸', color: '#ffa8d5', long: true, price: 600 },
      { id: 'hanbok', name: '한복', icon: '🎎', color: '#e64980', long: true, price: 600 },
    ],
    // legs: 다리 전체를 덮는 바지
    bottom: [
      { id: 'skirt', name: '치마', color: '#ff8fab' },
      { id: 'overalls', name: '멜빵바지', color: '#5c7cfa', legs: true, price: 300 },
      { id: 'jeans', name: '청바지', color: '#3d5a80', legs: true },
      { id: 'shorts', name: '반바지', color: '#f4a261', price: 300 },
      { id: 'check', name: '체크 치마', color: '#e03131', price: 300 },
      { id: 'tutu', name: '발레 치마', color: '#fcc2d7', price: 300 },
      { id: 'leggings', name: '레깅스', color: '#845ef7', legs: true, price: 300 },
      { id: 'track', name: '체육복 바지', color: '#1c7ed6', legs: true },
    ],
    // as: 추천 코디에서 같은 신발로 본다
    shoes: [
      { id: 'sneakers', name: '운동화', icon: '👟', color: '#ffffff' },
      { id: 'maryjane', name: '메리제인', icon: '🥿', color: '#d6336c' },
      { id: 'boots', name: '장화', icon: '🥾', color: '#fab005' },
      { id: 'sandals', name: '샌들', icon: '🩴', color: '#e8590c', price: 250 },
      { id: 'high', name: '높은 운동화', icon: '👟', color: '#ff6b6b', as: 'sneakers', price: 250 },
      { id: 'fur', name: '털 부츠', icon: '👢', color: '#b08968', price: 250 },
      { id: 'glitter', name: '반짝 구두', icon: '👠', color: '#f783ac', as: 'maryjane', price: 250 },
      { id: 'rainbowshoes', name: '무지개 신발', icon: '🌈', color: '#ffffff', as: 'sneakers', price: 600 },
    ],
    bag: [
      { id: 'pink', name: '분홍 가방', color: '#ff8fab' },
      { id: 'sky', name: '하늘 가방', color: '#74c0fc' },
      { id: 'yellow', name: '노랑 가방', color: '#ffd43b' },
      { id: 'purple', name: '보라 가방', color: '#b197fc', price: 250 },
      { id: 'bunny', name: '토끼 키링', color: '#ffc9de', keyring: 'bunny', price: 250 },
      { id: 'starkey', name: '별 키링', color: '#a5d8ff', keyring: 'star', price: 250 },
      { id: 'dino', name: '공룡 가방', color: '#69db7c', price: 250 },
      { id: 'kitty', name: '고양이 가방', color: '#ffc078', price: 250 },
      { id: 'berry', name: '딸기 가방', color: '#fa5252', price: 250 },
      { id: 'rainbow', name: '무지개 가방', color: '#ff6b6b', rainbow: true, price: 250 },
      { id: 'wings', name: '날개 가방', color: '#a5d8ff', price: 250 },
    ],
  },
  HAIR_COLORS: ['#3b2416', '#7a4a2a', '#c58a4b', '#1b1b1b', '#e599c3', '#f2c94c', '#c0392b', '#74c0fc'],
  // 상의·하의·신발 색 ('auto' = 원래 색)
  COLOR_KEY: { top: 'topColor', bottom: 'bottomColor', shoes: 'shoesColor' },
  COLORS: ['auto', '#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#9775fa', '#ff8fab', '#f8f9fa'],

  DEFAULT_LOOK: { hair: 'pigtails', hairColor: '#3b2416', headwear: 'ribbon', face: 'none', top: 'hoodie', bottom: 'skirt', shoes: 'sneakers', bag: 'pink', topColor: 'auto', bottomColor: 'auto', shoesColor: 'auto' },

  item(cat, id) {
    return this.ITEMS[cat].find((i) => i.id === id) || this.ITEMS[cat][0];
  },

  /** 입은 옷의 색: 고른 색이 없으면 원래 색 */
  colorOf(look, cat) {
    const c = look[this.COLOR_KEY[cat]];
    return c && c !== 'auto' ? c : this.item(cat, look[cat]).color;
  },

  /** 가지고 있는지: 기본 아이템이거나 편의점에서 산 것 */
  owns(cat, item) {
    return !item.price || G.save.owned.includes(`${cat}:${item.id}`);
  },
  ownedItems(cat) {
    return this.ITEMS[cat].filter((it) => this.owns(cat, it));
  },

  /** 입는다: 새 옷은 원래 색부터 */
  putOn(cat, value) {
    const look = G.save.avatar.look;
    const colorKey = this.COLOR_KEY[cat];
    if (colorKey && look[cat] !== value) look[colorKey] = 'auto';
    look[cat] = value;
  },

  // 예전 저장(별 모으기): 별 수로 열던 아이템
  OLD_STARS: { 'headwear:crown': 10, 'bag:rainbow': 20, 'face:heart': 30, 'shoes:glitter': 40, 'headwear:tiara': 50, 'top:princess': 60, 'top:hanbok': 80, 'headwear:unicorn': 100, 'shoes:rainbowshoes': 120 },
  /** 예전 저장에서 산 것으로 칠 아이템: 별로 연 것과 지금 입고 있는 것 */
  ownedFromOld(stars, unlocked, look) {
    const out = Object.keys(this.OLD_STARS).filter((k) => stars >= this.OLD_STARS[k] || unlocked.includes(k.split(':')[1]));
    for (const cat in this.ITEMS) if (this.item(cat, look[cat]).price) out.push(`${cat}:${look[cat]}`);
    return [...new Set(out)];
  },

  /** 오늘의 추천 코디 */
  recommend(day) {
    if (Day.weather(day) === 'rain') return { top: ['raincoat'], shoes: ['boots'], text: '☔ 우비 + 🥾 장화' };
    if (Day.weather(day) === 'snow') return { top: ['padding'], shoes: ['fur', 'boots'], text: '🧥 패딩 + 👢 장화나 털 부츠' };
    if (Day.isActiveDay(day)) return { top: ['sport'], shoes: ['sneakers'], text: '🎽 체육복 + 👟 운동화' };
    return { topNot: ['raincoat'], shoes: ['sneakers', 'maryjane'], text: '👟 운동화나 🥿 메리제인' };
  },

  matches(day, look) {
    const r = this.recommend(day);
    if (r.top && !r.top.includes(look.top)) return false;
    if (r.topNot && r.topNot.includes(look.top)) return false;
    return r.shoes.includes(this.item('shoes', look.shoes).as || look.shoes);
  },
};

/** 편의점 「꾸미기」 진열대 갈래 (옷장의 price가 있는 아이템 50개) */
const DECO_TABS = [
  { id: 'pins', name: '머리핀', icon: '🎀', from: { headwear: (it) => it.price === 150 } },
  { id: 'hats', name: '모자', icon: '👑', from: { headwear: (it) => it.price > 150 } },
  { id: 'glasses', name: '얼굴', icon: '👓', from: { face: () => true } },
  { id: 'clothes', name: '옷', icon: '👗', from: { top: () => true, bottom: () => true } },
  { id: 'shoesbag', name: '신발·가방', icon: '👟', from: { shoes: () => true, bag: () => true } },
].map(({ from, ...tab }) => ({ ...tab, items: Object.entries(from).flatMap(([cat, ok]) => Wardrobe.ITEMS[cat].filter((it) => it.price && ok(it)).map((it) => ({ ...it, cat }))) }));
