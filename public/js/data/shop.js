'use strict';
/*
 * 편의점에서 포인트로 사는 스티커 60종 (plan.md v1.12 「하굣길 가게와 학원」). DOM 코드를 넣지 않는다. 그림은 js/shop-art.js.
 * id는 '#'으로 시작한다: 저장된 스티커가 산 것인지 이것으로 안다. 이미 산 것은 저장에 남으므로 id를 바꾸거나 빼지 않는다.
 * scale = 붙였을 때 보통 스티커의 몇 배로 큰지.
 */
const POINTS = { lesson: 10, onTime: 10, academy: 10 };
const SHOP_TABS = [
  {
    id: 'word', name: '글자', icon: '#w-best', price: 20,
    items: [
      { id: '#w-best', name: '최고!', lines: ['최고!'], style: 'burst', fill: '#ffd43b', ink: '#c92a2a' },
      { id: '#w-good', name: '참 잘했어요', lines: ['참', '잘했어요'], style: 'stamp', fill: '#ffffff', ink: '#e03131' },
      { id: '#w-love', name: '사랑해', lines: ['사랑해'], style: 'heart', fill: '#ff8fab', ink: '#ffffff' },
      { id: '#w-thanks', name: '고마워', lines: ['고마워'], style: 'bubble', fill: '#b2f2bb', ink: '#2b8a3e' },
      { id: '#w-go', name: '힘내!', lines: ['힘내!'], style: 'burst', fill: '#ff922b', ink: '#ffffff' },
      { id: '#w-wow', name: '우와!', lines: ['우와!'], style: 'burst', fill: '#9775fa', ink: '#fff3bf' },
      { id: '#w-haha', name: '하하하', lines: ['하하하'], style: 'cloud', fill: '#fff3bf', ink: '#e8590c' },
      { id: '#w-hi', name: '안녕!', lines: ['안녕!'], style: 'bubble', fill: '#a5d8ff', ink: '#1864ab' },
      { id: '#w-like', name: '좋아!', lines: ['좋아!'], style: 'ribbon', fill: '#20c997', ink: '#ffffff' },
      { id: '#w-bday', name: '생일 축하해', lines: ['생일', '축하해'], style: 'cloud', fill: '#fcc2d7', ink: '#a61e4d' },
      { id: '#w-yaho', name: '야호!', lines: ['야호!'], style: 'ribbon', fill: '#4c6ef5', ink: '#ffec99' },
      { id: '#w-friend', name: '우리는 친구', lines: ['우리는', '친구'], style: 'bubble', fill: '#ffd8a8', ink: '#862e9c' },
    ],
  },
  {
    id: 'pattern', name: '무늬', icon: '#p-bear', price: 20,
    items: [
      { id: '#p-heart', name: '물방울 하트', shape: 'heart', pattern: 'dots', a: '#ff6b81', b: '#ffe3e8' },
      { id: '#p-star', name: '줄무늬 별', shape: 'star', pattern: 'stripes', a: '#ffd43b', b: '#fff3bf' },
      { id: '#p-flower', name: '체크 꽃', shape: 'flower', pattern: 'checks', a: '#f783ac', b: '#ffdeeb' },
      { id: '#p-cloud', name: '무지개 구름', shape: 'cloud', pattern: 'rainbow' },
      { id: '#p-moon', name: '별무늬 달', shape: 'moon', pattern: 'stars', a: '#5c7cfa', b: '#fff3bf' },
      { id: '#p-crown', name: '줄무늬 왕관', shape: 'crown', pattern: 'stripes', a: '#e64980', b: '#ffdeeb' },
      { id: '#p-cat', name: '체크 고양이', shape: 'cat', pattern: 'checks', a: '#ffc078', b: '#fff4e6', face: true },
      { id: '#p-bear', name: '물방울 곰', shape: 'bear', pattern: 'dots', a: '#c08457', b: '#f3d9b1', face: true },
      { id: '#p-bunny', name: '줄무늬 토끼', shape: 'bunny', pattern: 'stripes', a: '#eebefa', b: '#ffffff', face: true },
      { id: '#p-fish', name: '물방울 물고기', shape: 'fish', pattern: 'dots', a: '#22b8cf', b: '#e3fafc', eye: true },
      { id: '#p-house', name: '무지개 집', shape: 'house', pattern: 'rainbow' },
      { id: '#p-balloon', name: '별무늬 풍선', shape: 'balloon', pattern: 'stars', a: '#12b886', b: '#fff9db' },
    ],
  },
  {
    id: 'glitter', name: '반짝이', icon: '#g-gem', price: 40,
    items: [
      { id: '#g-heart', name: '반짝 하트', shape: 'heart', colors: ['#ff8fab', '#ff2e63', '#ffb3c6'] },
      { id: '#g-star', name: '황금 별', shape: 'star', colors: ['#fff3bf', '#fab005', '#ffe066'] },
      { id: '#g-moon', name: '은빛 달', shape: 'moon', colors: ['#f8f9fa', '#adb5bd', '#e9ecef'] },
      { id: '#g-gem', name: '파란 보석', shape: 'gem', colors: ['#a5f3fc', '#228be6', '#99e9f2'] },
      { id: '#g-crown', name: '황금 왕관', shape: 'crown', colors: ['#ffec99', '#f08c00', '#ffe066'] },
      { id: '#g-flower', name: '보라 꽃', shape: 'flower', colors: ['#e5dbff', '#7048e8', '#d0bfff'] },
      { id: '#g-butterfly', name: '오로라 나비', shape: 'butterfly', colors: ['#96f2d7', '#845ef7', '#fcc2d7'] },
      { id: '#g-drop', name: '초록 물방울', shape: 'drop', colors: ['#d3f9d8', '#2f9e44', '#8ce99a'] },
      { id: '#g-fish', name: '무지갯빛 물고기', shape: 'fish', colors: ['#ffc9c9', '#4dabf7', '#ffec99'], eye: true },
      { id: '#g-cloud', name: '솜사탕 구름', shape: 'cloud', colors: ['#ffdeeb', '#b197fc', '#c5f6fa'] },
    ],
  },
  {
    // [그림, x, y, 크기] (가운데가 0, 반지름 50)
    id: 'big', name: '큰 그림', icon: '#b-sea', price: 40,
    items: [
      { id: '#b-sea', name: '바닷속 나라', bg: ['#a5d8ff', '#1c7ed6'], ground: '#ffe8a3', dots: '#d0ebff', art: [['🐳', 2, -14, 40], ['🐠', -26, 12, 20], ['🐙', 24, 22, 24], ['🐚', -12, 33, 14]] },
      { id: '#b-space', name: '우주 여행', bg: ['#1b1f5e', '#5f3dc4'], ground: '#adb5bd', dots: '#ffe066', art: [['🚀', 4, -6, 42], ['🌍', -27, -18, 20], ['👽', 24, 27, 20], ['🛸', -22, 24, 20]] },
      { id: '#b-dino', name: '공룡 나라', bg: ['#fff3bf', '#ffc078'], ground: '#69db7c', art: [['🌋', 19, -18, 34], ['🦕', -17, 6, 42], ['🦖', 22, 22, 28], ['🌿', -28, 33, 14]] },
      { id: '#b-farm', name: '신나는 농장', bg: ['#d0ebff', '#a5d8ff'], ground: '#8ce99a', art: [['🏡', 0, -17, 36], ['🐮', -24, 17, 25], ['🐷', 3, 26, 23], ['🐔', 27, 15, 21]] },
      { id: '#b-party', name: '생일 파티', bg: ['#ffdeeb', '#faa2c1'], ground: '#fff0f6', dots: '#ffffff', art: [['🎂', 0, 12, 44], ['🎈', -27, -16, 24], ['🎉', 26, -16, 24], ['🎁', 29, 24, 19]] },
      { id: '#b-park', name: '놀이공원', bg: ['#c5f6fa', '#66d9e8'], ground: '#ffd8a8', art: [['🎡', 0, -13, 46], ['🎠', -23, 23, 25], ['🎪', 24, 21, 26]] },
      { id: '#b-forest', name: '숲속 친구들', bg: ['#d3f9d8', '#8ce99a'], ground: '#a9794d', art: [['🌳', -22, -16, 34], ['🌲', 23, -14, 34], ['🐻', 0, 11, 28], ['🦊', -24, 24, 22], ['🦉', 24, 24, 20]] },
      { id: '#b-candy', name: '과자 나라', bg: ['#fff0f6', '#fcc2d7'], ground: '#d9a066', art: [['🍭', -21, -14, 32], ['🍦', 21, -15, 32], ['🧁', 0, 11, 30], ['🍩', -25, 25, 21], ['🍪', 25, 25, 20]] },
      { id: '#b-snow', name: '눈 나라', bg: ['#d0ebff', '#74c0fc'], ground: '#ffffff', dots: '#ffffff', art: [['🏔️', 12, -15, 40], ['⛄', -20, 10, 36], ['🐧', 21, 20, 27]] },
      { id: '#b-castle', name: '무지개 성', bg: ['#e5dbff', '#b197fc'], ground: '#b2f2bb', art: [['🌈', 0, -18, 46], ['🏰', 9, 3, 38], ['🦄', -21, 22, 28]] },
    ].map((it) => ({ ...it, scale: 1.8 })),
  },
  {
    id: 'move', name: '움직이는', icon: '#m-pinwheel', price: 80,
    items: [
      { id: '#m-butterfly', name: '팔랑팔랑 나비', move: 'flap' },
      { id: '#m-pinwheel', name: '빙글빙글 바람개비', move: 'pinwheel' },
      { id: '#m-dino', name: '폴짝 공룡', move: 'jump', icon: '🦖' },
      { id: '#m-car', name: '부릉부릉 자동차', move: 'drive', icon: '🚙' },
      { id: '#m-rocket', name: '슝슝 로켓', move: 'rocket' },
      { id: '#m-firework', name: '펑펑 불꽃놀이', move: 'firework' },
      { id: '#m-penguin', name: '춤추는 펭귄', move: 'dance', icon: '🐧' },
      { id: '#m-fish', name: '헤엄치는 물고기', move: 'swim' },
      { id: '#m-heart', name: '콩닥콩닥 하트', move: 'beat' },
      { id: '#m-bell', name: '딸랑딸랑 종', move: 'bell' },
      { id: '#m-ghost', name: '둥둥 유령', move: 'float', icon: '👻' },
      { id: '#m-star', name: '무지개 별', move: 'hue' },
      { id: '#m-chick', name: '알에서 나온 병아리', move: 'hatch' },
      { id: '#m-globe', name: '눈 내리는 유리공', move: 'globe' },
      { id: '#m-train', name: '칙칙폭폭 기차', move: 'train' },
      { id: '#m-ball', name: '통통 튀는 공', move: 'bounce', icon: '🏀' },
    ],
  },
];
/** id → 살 것 정보 (값과 갈래 포함) */
const SHOP_BY_ID = Object.fromEntries(SHOP_TABS.flatMap((tab) => tab.items.map((it) => [it.id, { ...it, tab: tab.id, price: tab.price }])));
const isShopSticker = (id) => id[0] === '#';
