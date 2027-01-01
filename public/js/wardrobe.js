'use strict';
/*
 * 코디 목록과 오늘의 추천 코디. (design/plan.md 「코디 파츠」「오늘의 추천 코디」)
 * 기본 아이템은 처음부터 열려 있고, stars가 있는 스페셜 아이템은 누적 별로 해금된다.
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
      { id: 'cat', name: '고양이 귀', icon: '🐱' },
      { id: 'bunny', name: '토끼 귀', icon: '🐰' },
      { id: 'flower', name: '꽃 머리띠', icon: '🌼' },
      { id: 'starpin', name: '별핀', icon: '⭐' },
      { id: 'beret', name: '베레모', icon: '🎨', cover: true },
      { id: 'cap', name: '야구모자', icon: '🧢', cover: true },
      { id: 'straw', name: '밀짚모자', icon: '👒', cover: true },
      { id: 'beanie', name: '털모자', icon: '⛄', cover: true },
      { id: 'phones', name: '헤드폰', icon: '🎧' },
      { id: 'crown', name: '왕관', icon: '👑', stars: 10 },
      { id: 'tiara', name: '티아라', icon: '💎', stars: 50 },
      { id: 'unicorn', name: '유니콘 뿔', icon: '🦄', stars: 100 },
    ],
    face: [
      { id: 'none', name: '없음', icon: '⭕' },
      { id: 'round', name: '동그란 안경', icon: '👓' },
      { id: 'sun', name: '선글라스', icon: '🕶️' },
      { id: 'blush', name: '볼터치', icon: '😊' },
      { id: 'star', name: '별 안경', icon: '🌟' },
      { id: 'freckles', name: '주근깨', icon: '🍪' },
      { id: 'bandage', name: '반창고', icon: '🩹' },
      { id: 'heart', name: '하트 안경', icon: '💗', stars: 30 },
    ],
    // color: 원래 색, long: 하의를 가리는 옷
    top: [
      { id: 'vest', name: '조끼+셔츠', icon: '👔', color: '#364fc7' },
      { id: 'hoodie', name: '후드티', icon: '🧥', color: '#ffadc6' },
      { id: 'cardigan', name: '가디건', icon: '🧶', color: '#fff3bf' },
      { id: 'sport', name: '체육복', icon: '🎽', color: '#2a9d8f' },
      { id: 'raincoat', name: '우비', icon: '☔', color: '#ffd43b' },
      { id: 'stripe', name: '줄무늬 티', icon: '👕', color: '#ff6b6b' },
      { id: 'heart', name: '하트 티', icon: '❤️', color: '#a5d8ff' },
      { id: 'sailor', name: '세일러복', icon: '⚓', color: '#1d3557' },
      { id: 'padding', name: '패딩', icon: '🧥', color: '#63e6be' },
      { id: 'dress', name: '원피스', icon: '👗', color: '#c77dff', long: true },
      { id: 'princess', name: '공주 드레스', icon: '👸', color: '#ffa8d5', long: true, stars: 60 },
      { id: 'hanbok', name: '한복', icon: '🎎', color: '#e64980', long: true, stars: 80 },
    ],
    // legs: 다리 전체를 덮는 바지
    bottom: [
      { id: 'skirt', name: '치마', color: '#ff8fab' },
      { id: 'overalls', name: '멜빵바지', color: '#5c7cfa', legs: true },
      { id: 'jeans', name: '청바지', color: '#3d5a80', legs: true },
      { id: 'shorts', name: '반바지', color: '#f4a261' },
      { id: 'check', name: '체크 치마', color: '#e03131' },
      { id: 'tutu', name: '발레 치마', color: '#fcc2d7' },
      { id: 'leggings', name: '레깅스', color: '#845ef7', legs: true },
      { id: 'track', name: '체육복 바지', color: '#1c7ed6', legs: true },
    ],
    // as: 추천 코디에서 같은 신발로 본다
    shoes: [
      { id: 'sneakers', name: '운동화', icon: '👟', color: '#ffffff' },
      { id: 'maryjane', name: '메리제인', icon: '🥿', color: '#d6336c' },
      { id: 'boots', name: '장화', icon: '🥾', color: '#fab005' },
      { id: 'sandals', name: '샌들', icon: '🩴', color: '#e8590c' },
      { id: 'high', name: '높은 운동화', icon: '👟', color: '#ff6b6b', as: 'sneakers' },
      { id: 'fur', name: '털 부츠', icon: '👢', color: '#b08968' },
      { id: 'glitter', name: '반짝 구두', icon: '👠', color: '#f783ac', as: 'maryjane', stars: 40 },
      { id: 'rainbowshoes', name: '무지개 신발', icon: '🌈', color: '#ffffff', as: 'sneakers', stars: 120 },
    ],
    bag: [
      { id: 'pink', name: '분홍 가방', color: '#ff8fab' },
      { id: 'sky', name: '하늘 가방', color: '#74c0fc' },
      { id: 'yellow', name: '노랑 가방', color: '#ffd43b' },
      { id: 'purple', name: '보라 가방', color: '#b197fc' },
      { id: 'bunny', name: '토끼 키링', color: '#ffc9de', keyring: 'bunny' },
      { id: 'starkey', name: '별 키링', color: '#a5d8ff', keyring: 'star' },
      { id: 'dino', name: '공룡 가방', color: '#69db7c' },
      { id: 'kitty', name: '고양이 가방', color: '#ffc078' },
      { id: 'berry', name: '딸기 가방', color: '#fa5252' },
      { id: 'rainbow', name: '무지개 가방', color: '#ff6b6b', stars: 20, rainbow: true },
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

  isUnlocked(item) {
    return !item.stars || G.save.totalStars >= item.stars;
  },

  /** 누적 별이 늘었을 때 새로 열린 스페셜 아이템을 저장하고 돌려준다. */
  checkUnlocks() {
    const fresh = [];
    for (const cat in this.ITEMS) {
      for (const it of this.ITEMS[cat]) {
        if (it.stars && this.isUnlocked(it) && !G.save.unlockedItems.includes(it.id)) {
          G.save.unlockedItems.push(it.id);
          fresh.push(it);
        }
      }
    }
    return fresh;
  },

  /** 오늘의 추천 코디 */
  recommend(day) {
    if (Day.weather(day) === 'rain') return { top: ['raincoat'], shoes: ['boots'], text: '☔ 우비 + 🥾 장화' };
    if (Day.weather(day) === 'snow') return { top: ['padding'], shoes: ['fur', 'boots'], text: '🧥 패딩 + 👢 털 부츠' };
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
