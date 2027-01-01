'use strict';
/*
 * 급식 식단 (plan.md v1.15 「급식」). DOM 코드는 넣지 않는다. 그림은 js/food-art.js가 art를 읽어 그린다.
 *  - tool: 먹을 때 쓰는 것 spoon / chop / hand, re: 먹었을 때 반응(LINES.meal.re의 이름)
 *  - art: [종류, 바탕색, [[조각, 색, 개수, 크기], ...]]
 *    bowl 밥그릇 · sauce 덮밥 접시(4번째가 소스 색) · soup 국그릇 · pile 반찬 더미 · noodle 면 접시 · plate 접시 위 조각 · whole 한 입씩 베어 먹는 그림 글자
 *  - 조리된 모습만 그린다: 살아 있는 물고기(🐟)·생고기·생채소 그림 글자는 쓰지 않는다.
 *  - Menu.of(day): 그날의 식단. 100일치를 한 번에 정해 두며 언제 불러도 같다.
 */
const MENU = {
  rice: [
    { name: '흰밥', re: 'chew', art: ['bowl', '#ffffff', []] },
    { name: '잡곡밥', re: 'nutty', art: ['bowl', '#e8d3c0', [['dot', '#9c6644', 12, 5], ['dot', '#7f4f6b', 9, 5], ['dot', '#f2c14e', 7, 5]]] },
    { name: '콩밥', re: 'nutty', art: ['bowl', '#f6eff5', [['bean', '#3c2a4d', 9, 9]]] },
    { name: '흑미밥', re: 'chew', art: ['bowl', '#a784b5', [['dot', '#5f3f70', 20, 4.5]]] },
    { name: '옥수수밥', re: 'sweet', art: ['bowl', '#fffdf3', [['bean', '#ffc933', 13, 7]]] },
    { name: '볶음밥', re: 'nutty', art: ['bowl', '#ffe3a0', [['cube', '#ff8c42', 7, 7], ['dot', '#5cb85c', 9, 5.5], ['cube', '#ffd23f', 5, 8], ['cube', '#f497a9', 5, 7]]] },
    { name: '김치볶음밥', re: 'spicy', art: ['bowl', '#ff9a5c', [['leaf', '#d62828', 7, 9], ['dot', '#5cb85c', 6, 5], ['dot', '#fff3b0', 8, 4]]] },
    { name: '주먹밥', re: 'chew', art: ['plate', '#ffffff', [['riceball', '#ffffff', 3, 24]]] },
    { name: '비빔밥', re: 'nutty', art: ['bibim', '#ffffff', []] },
    { name: '카레밥', re: 'yum', art: ['sauce', '#ffffff', [['cube', '#ff8c42', 4, 11], ['cube', '#ffe8a3', 4, 12], ['dot', '#5cb85c', 4, 6]], '#e0a100'] },
    { name: '짜장밥', re: 'yum', art: ['sauce', '#ffffff', [['cube', '#a47148', 4, 11], ['cube', '#f3e3b3', 4, 11], ['dot', '#7bc96f', 4, 6]], '#3d2b1f'] },
    { name: '소고기덮밥', re: 'yum', art: ['sauce', '#ffffff', [['strip', '#8a5a3b', 8, 20], ['strip', '#fff1d0', 4, 18], ['dot', '#5cb85c', 4, 5]], '#b5763f'] },
  ],
  feast: [
    { name: '스파게티', re: 'slurp', tool: 'chop', art: ['noodle', '#ffd97a', [['dot', '#a44a3f', 9, 8], ['leaf', '#4caf50', 3, 9]], '#e5482d'] },
    { name: '짜장면', re: 'slurp', tool: 'chop', art: ['noodle', '#f6dfa4', [['cube', '#8d6748', 6, 10], ['strip', '#9be07e', 7, 18]], '#3a281d'] },
    { name: '돈가스', re: 'crunch', tool: 'chop', art: ['plate', '#ffffff', [['cutlet', '#d98e3f', 6, 26]]] },
    { name: '오므라이스', re: 'soft', art: ['omelet', '#ffd43b', []] },
    { name: '김밥', re: 'nutty', tool: 'chop', art: ['plate', '#ffffff', [['gimbap', '#1f2d27', 6, 21]]] },
    { name: '햄버거', re: 'yum', tool: 'hand', art: ['whole', '🍔', []] },
    { name: '피자', re: 'stretch', tool: 'hand', art: ['whole', '🍕', []] },
    { name: '떡볶이', re: 'spicy', tool: 'chop', art: ['plate', '#ffe3dc', [['tteok', '#ee5a33', 9, 15], ['fishcake', '#f0b46c', 3, 17], ['dot', '#6cc04a', 5, 5]], '#e23d1c'] },
    { name: '유부초밥', re: 'sweet', tool: 'chop', art: ['plate', '#ffffff', [['yubu', '#dfa04d', 5, 25]]] },
    { name: '볶음우동', re: 'slurp', tool: 'chop', art: ['noodle', '#f5e0b3', [['strip', '#ff8c42', 5, 17], ['leaf', '#8bd17c', 6, 11], ['shrimp', '#ff9a76', 3, 13]], '#b9793d'] },
  ],
  soup: [
    { name: '미역국', re: 'warm', art: ['soup', '#b9cfa3', [['seaweed', '#22543d', 9, 15], ['cube', '#8a5a44', 3, 10]]] },
    { name: '된장국', re: 'nutty', art: ['soup', '#d6a558', [['tofu', '#fff8e1', 5, 13], ['ring', '#7bc96f', 6, 6], ['disc', '#dcefa9', 3, 12]]] },
    { name: '콩나물국', re: 'crisp', art: ['soup', '#eee9c5', [['sprout', '#fffef2', 11, 22], ['ring', '#7bc96f', 5, 6]]] },
    { name: '떡국', re: 'chew', art: ['soup', '#eee3c8', [['disc', '#ffffff', 8, 13], ['strip', '#ffd43b', 5, 16], ['sheet', '#26332c', 4, 8]]] },
    { name: '소고기뭇국', re: 'warm', art: ['soup', '#e2cfa6', [['tofu', '#fbfbf3', 6, 13], ['cube', '#8a5a44', 5, 11], ['ring', '#7bc96f', 5, 6]]] },
    { name: '달걀국', re: 'soft', art: ['soup', '#f4e4ad', [['cloud', '#ffd84d', 7, 15], ['cloud', '#fffbe9', 4, 12], ['ring', '#7bc96f', 6, 6]]] },
    { name: '김칫국', re: 'spicy', art: ['soup', '#ee7f54', [['leaf', '#d1301c', 6, 15], ['tofu', '#fff8e1', 4, 12], ['ring', '#7bc96f', 4, 6]]] },
    { name: '어묵국', re: 'warm', art: ['soup', '#ecd6a6', [['fishcake', '#e9ae63', 6, 18], ['ring', '#7bc96f', 6, 6]]] },
    { name: '육개장', re: 'spicy', art: ['soup', '#d9481f', [['strip', '#7a3e22', 7, 24], ['strip', '#8fce73', 6, 24], ['sprout', '#ffe9c9', 3, 18]]] },
    { name: '북엇국', re: 'warm', art: ['soup', '#f5edd2', [['strip', '#e0b973', 7, 20], ['cloud', '#ffe27a', 4, 13], ['ring', '#7bc96f', 5, 6]]] },
    { name: '감잣국', re: 'soft', art: ['soup', '#f0dfae', [['cube', '#ffe08a', 7, 16], ['ring', '#7bc96f', 6, 6]]] },
    { name: '순두부찌개', re: 'spicy', art: ['soup', '#e65a33', [['cloud', '#fffdf5', 7, 19], ['ring', '#7bc96f', 5, 6], ['dot', '#ffd43b', 1, 15]]] },
    { name: '만둣국', re: 'warm', art: ['soup', '#eddfbb', [['dumpling', '#fff6dd', 4, 21], ['strip', '#ffd43b', 4, 15], ['ring', '#7bc96f', 5, 6]]] },
    { name: '시금칫국', re: 'nutty', art: ['soup', '#cda55a', [['leaf', '#2f8f46', 9, 15], ['tofu', '#fff8e1', 2, 11]]] },
    { name: '크림수프', re: 'soft', art: ['soup', '#fff3d6', [['leaf', '#63b35c', 5, 6], ['cube', '#dba253', 5, 11]]] },
    { name: '옥수수수프', re: 'sweet', art: ['soup', '#ffe27d', [['bean', '#ffb703', 12, 7], ['leaf', '#63b35c', 4, 5]]] },
  ],
  main: [
    { name: '달걀말이', re: 'soft', art: ['pile', '', [['eggroll', '#ffd43b', 5, 23]]] },
    { name: '닭다리구이', re: 'yum', tool: 'hand', art: ['pile', '', [['emoji', '🍗', 3, 32]]] },
    { name: '생선구이', re: 'nutty', art: ['pile', '', [['fish', '#d99a4e', 3, 31]]] },
    { name: '불고기', re: 'yum', art: ['pile', '', [['meat', '#8c5230', 10, 20], ['strip', '#fff1d0', 4, 18], ['dot', '#6cc04a', 5, 5]]] },
    { name: '갈비찜', re: 'yum', art: ['pile', '', [['rib', '#8a4b2a', 4, 25], ['cube', '#ff8c42', 3, 13]]] },
    { name: '새우튀김', re: 'crunch', art: ['pile', '', [['emoji', '🍤', 3, 33]]] },
    { name: '탕수육', re: 'crunch', art: ['pile', '', [['nugget', '#f0b557', 7, 18], ['ring', '#ff8c42', 3, 9], ['leaf', '#5cb85c', 3, 9]], '#f4a63a'] },
    { name: '떡갈비', re: 'yum', art: ['pile', '', [['patty', '#8c4f2d', 4, 24]]] },
    { name: '어묵볶음', re: 'chew', art: ['pile', '', [['fishcake', '#e9ae63', 8, 21], ['strip', '#ff8c42', 4, 15], ['strip', '#6cc04a', 4, 13]]] },
    { name: '소시지볶음', re: 'pop', art: ['pile', '', [['sausage', '#e4573d', 7, 19], ['cube', '#6cc04a', 4, 11], ['cube', '#fff1d0', 3, 11]]] },
    { name: '두부조림', re: 'soft', art: ['pile', '', [['friedtofu', '#f3d48a', 4, 26], ['ring', '#6cc04a', 5, 5]]] },
    { name: '닭강정', re: 'sweet', art: ['pile', '', [['nugget', '#c8431e', 8, 18], ['dot', '#fff3b0', 14, 3]]] },
    { name: '메추리알조림', re: 'nutty', art: ['pile', '', [['quail', '#b57a45', 8, 17]]] },
    { name: '군만두', re: 'crunch', art: ['pile', '', [['dumpling', '#eebb62', 4, 26]]] },
  ],
  kimchi: [
    { name: '배추김치', re: 'spicy', art: ['pile', '', [['kimchi', '#dd3b21', 8, 20]]] },
    { name: '깍두기', re: 'spicy', art: ['pile', '', [['cube', '#f26b4e', 11, 17]], '#e5482d'] },
    { name: '백김치', re: 'crisp', art: ['pile', '', [['kimchi', '#e9f0b6', 8, 20], ['strip', '#ff8c42', 3, 12]]] },
    { name: '오이소박이', re: 'crisp', art: ['pile', '', [['cucumber', '#3f9142', 5, 22]]] },
  ],
  veg: [
    { name: '브로콜리볶음', re: 'crisp', art: ['pile', '', [['broccoli', '#57a845', 5, 24], ['strip', '#ff8c42', 3, 14], ['dot', '#fff3b0', 8, 3]]] },
    { name: '당근볶음', re: 'sweet', art: ['pile', '', [['strip', '#ff7f11', 20, 24]]] },
    { name: '오이무침', re: 'crisp', art: ['pile', '', [['disc', '#c6ec9a', 9, 16], ['dot', '#e5482d', 9, 3.5]]] },
    { name: '버섯볶음', re: 'chew', art: ['pile', '', [['mushroom', '#b98b62', 8, 20], ['strip', '#6cc04a', 3, 13]]] },
    { name: '감자조림', re: 'soft', art: ['pile', '', [['cube', '#dfa23c', 9, 20], ['dot', '#fff3b0', 8, 3]], '#b5722a'] },
    { name: '콘샐러드', re: 'sweet', art: ['pile', '', [['bean', '#ffc921', 28, 8], ['cube', '#ef6f5a', 5, 8], ['cube', '#6cc04a', 4, 8]], '#fffbe6'] },
    { name: '가지나물', re: 'soft', art: ['pile', '', [['eggplant', '#5f3a83', 10, 22], ['dot', '#fff3b0', 8, 3]]] },
    { name: '시금치나물', re: 'nutty', art: ['pile', '', [['leaf', '#2f8f46', 17, 18], ['dot', '#fff3b0', 9, 3]]] },
    { name: '콩나물무침', re: 'crisp', art: ['pile', '', [['sprout', '#fff9df', 15, 27], ['ring', '#6cc04a', 4, 5], ['dot', '#e5482d', 6, 3]]] },
    { name: '멸치볶음', re: 'crunch', art: ['pile', '', [['anchovy', '#a8895f', 17, 17], ['bean', '#dca95c', 4, 9]]] },
    { name: '김', re: 'crunch', art: ['pile', '', [['sheet', '#23352c', 6, 27]]] },
    { name: '잡채', re: 'slurp', art: ['pile', '', [['strip', '#b98a52', 18, 32], ['strip', '#ff8c42', 4, 17], ['leaf', '#2f8f46', 4, 11], ['strip', '#5b4033', 3, 15]]] },
  ],
  dessert: [
    { name: '사과', re: 'crisp', tool: 'hand', art: ['whole', '🍎', []] },
    { name: '귤', re: 'sour', tool: 'hand', art: ['whole', '🍊', []] },
    { name: '바나나', re: 'sweet', tool: 'hand', art: ['whole', '🍌', []] },
    { name: '포도', re: 'sweet', tool: 'hand', art: ['whole', '🍇', []] },
    { name: '딸기', re: 'sweet', tool: 'hand', art: ['pile', '', [['emoji', '🍓', 3, 34]]] },
    { name: '수박', re: 'cool', tool: 'hand', art: ['whole', '🍉', []] },
    { name: '복숭아', re: 'sweet', tool: 'hand', art: ['whole', '🍑', []] },
    { name: '배', re: 'cool', tool: 'hand', art: ['whole', '🍐', []] },
    { name: '파인애플', re: 'sour', tool: 'chop', art: ['pile', '', [['pineapple', '#ffd43b', 5, 23]]] },
    { name: '요구르트', re: 'sour', tool: 'spoon', art: ['yogurt', '#ffffff', []] },
  ],
};
/** 특식에 어울리는 국 */
const FEAST_SOUPS = { '스파게티': ['크림수프', '옥수수수프'], '오므라이스': ['크림수프', '옥수수수프'], '돈가스': ['크림수프', '옥수수수프'], '햄버거': ['크림수프', '옥수수수프'], '피자': ['크림수프', '옥수수수프'] };
const FEAST_SOUPS_ELSE = ['달걀국', '어묵국', '콩나물국', '된장국'];

const Menu = {
  DAYS: 100,
  plan: null,
  /** 100일치 식단 [{ rice, soup, sides: [고기·달걀, 김치, 채소, 채소], dessert }]. 정해진 씨앗으로 뽑아 늘 같다 */
  build() {
    let s = 20270302;
    const rnd = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const last = new Map(); // 음식 → 마지막으로 나온 날
    const times = new Map();
    /** 최근 gap일 안에 안 나온 것 가운데 가장 적게 나온 것 */
    const pick = (list, day, gap, taken = []) => {
      const ok = list.filter((f) => !taken.includes(f) && day - (last.has(f) ? last.get(f) : -99) > gap);
      const least = Math.min(...ok.map((f) => times.get(f) || 0));
      const few = ok.filter((f) => (times.get(f) || 0) === least);
      const f = few[Math.floor(rnd() * few.length)];
      last.set(f, day);
      times.set(f, least + 1);
      return f;
    };
    const plan = [];
    for (let day = 1; day <= this.DAYS; day++) {
      const feast = day % 5 === 3; // 수요일
      const rice = feast ? pick(MENU.feast, day, 40) : pick(MENU.rice, day, 7);
      const western = (f) => f.name.endsWith('수프');
      // 수프는 수요일에만, 수요일 국은 특식에 맞춰 고른다
      const soups = feast ? MENU.soup.filter((f) => (FEAST_SOUPS[rice.name] || FEAST_SOUPS_ELSE).includes(f.name)) : MENU.soup.filter((f) => !western(f));
      const soup = pick(soups, day, 5);
      const main = pick(MENU.main, day, 5);
      const kimchi = pick(MENU.kimchi, day, 1);
      const v1 = pick(MENU.veg, day, 2);
      const v2 = pick(MENU.veg, day, 2, [v1]);
      plan.push({ rice: { ...rice, feast }, soup, sides: [main, kimchi, v1, v2], dessert: pick(MENU.dessert, day, 4) });
    }
    return plan;
  },
  /** 그날 식판에 담을 음식 (diff 1: 반찬 3 / 2: 반찬 4 / 3: 반찬 3 + 후식) */
  of(day, diff = Day.difficulty(day)) {
    if (!this.plan) this.plan = this.build();
    const m = this.plan[(day - 1) % this.DAYS];
    const item = (f, cat, tool) => ({ tool, ...f, cat });
    return [
      item(m.rice, 'rice', 'spoon'), item(m.soup, 'soup', 'spoon'),
      ...m.sides.slice(0, diff === 2 ? 4 : 3).map((f) => item(f, 'side', 'chop')),
      ...(diff === 3 ? [item(m.dessert, 'dessert', 'hand')] : []),
    ];
  },
};
