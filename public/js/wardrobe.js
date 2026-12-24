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
    ],
    headwear: [
      { id: 'none', name: '없음', icon: '⭕' },
      { id: 'ribbon', name: '리본 머리띠', icon: '🎀' },
      { id: 'cat', name: '고양이 귀', icon: '🐱' },
      { id: 'starpin', name: '별핀', icon: '⭐' },
      { id: 'beret', name: '베레모', icon: '🎨' },
      { id: 'cap', name: '야구모자', icon: '🧢' },
      { id: 'crown', name: '왕관', icon: '👑', stars: 10 },
    ],
    face: [
      { id: 'none', name: '없음', icon: '⭕' },
      { id: 'round', name: '동그란 안경', icon: '👓' },
      { id: 'sun', name: '선글라스', icon: '🕶️' },
      { id: 'blush', name: '볼터치', icon: '😊' },
      { id: 'heart', name: '하트 안경', icon: '💗', stars: 30 },
    ],
    top: [
      { id: 'vest', name: '조끼+셔츠', icon: '👔' },
      { id: 'hoodie', name: '후드티', icon: '🧥' },
      { id: 'cardigan', name: '가디건', icon: '🧶' },
      { id: 'sport', name: '체육복', icon: '🎽' },
      { id: 'raincoat', name: '우비', icon: '☔' },
      { id: 'dress', name: '원피스', icon: '👗' },
    ],
    bottom: [
      { id: 'skirt', name: '치마', color: '#ff8fab' },
      { id: 'overalls', name: '멜빵바지', color: '#5c7cfa' },
      { id: 'jeans', name: '청바지', color: '#3d5a80' },
      { id: 'shorts', name: '반바지', color: '#f4a261' },
    ],
    shoes: [
      { id: 'sneakers', name: '운동화', icon: '👟' },
      { id: 'maryjane', name: '메리제인', icon: '🥿' },
      { id: 'boots', name: '장화', icon: '🥾' },
      { id: 'sandals', name: '샌들', icon: '🩴' },
    ],
    bag: [
      { id: 'pink', name: '분홍 가방', color: '#ff8fab' },
      { id: 'sky', name: '하늘 가방', color: '#74c0fc' },
      { id: 'yellow', name: '노랑 가방', color: '#ffd43b' },
      { id: 'purple', name: '보라 가방', color: '#b197fc' },
      { id: 'bunny', name: '토끼 키링', color: '#ffc9de', keyring: 'bunny' },
      { id: 'starkey', name: '별 키링', color: '#a5d8ff', keyring: 'star' },
      { id: 'rainbow', name: '무지개 가방', color: '#ff6b6b', stars: 20, rainbow: true },
    ],
  },
  HAIR_COLORS: ['#3b2416', '#7a4a2a', '#c58a4b', '#1b1b1b', '#e599c3'],

  DEFAULT_LOOK: { hair: 'pigtails', hairColor: '#3b2416', headwear: 'ribbon', face: 'none', top: 'hoodie', bottom: 'skirt', shoes: 'sneakers', bag: 'pink' },

  item(cat, id) {
    return this.ITEMS[cat].find((i) => i.id === id) || this.ITEMS[cat][0];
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
    if (Day.isActiveDay(day)) return { top: ['sport'], shoes: ['sneakers'], text: '🎽 체육복 + 👟 운동화' };
    return { topNot: ['raincoat'], shoes: ['sneakers', 'maryjane'], text: '👟 운동화나 🥿 메리제인' };
  },

  matches(day, look) {
    const r = this.recommend(day);
    if (r.top && !r.top.includes(look.top)) return false;
    if (r.topNot && r.topNot.includes(look.top)) return false;
    return r.shoes.includes(look.shoes);
  },
};
