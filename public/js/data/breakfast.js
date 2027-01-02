'use strict';
/*
 * 아침밥 일곱 가지와 빵에 바를 것 (plan.md v1.22). DOM 코드를 넣지 않는다. 그림은 js/breakfast.js의 MealArt.
 *  first: 고른 뒤 먼저 하는 일(MORNING의 단계 이름), re: 먹을 때 하는 말(LINES.meal.re), spoon: 숟가락으로 떠먹는다
 *  상표 이름은 쓰지 않는다.
 */
const BREAKFASTS = [
  { id: 'cereal', name: '우유 시리얼', first: 'pour', re: 'crunch', spoon: true },
  { id: 'toast', name: '식빵', first: 'jam', re: 'yum' },
  { id: 'roll', name: '모닝빵', first: 'jam', re: 'soft' },
  { id: 'cookie', name: '초코 쿠키', first: 'dip', re: 'crunch' },
  { id: 'banana', name: '바나나', first: 'peel', re: 'sweet' },
  { id: 'apple', name: '사과', first: 'eat', re: 'crisp' },
  { id: 'soup', name: '콘수프', first: 'blow', re: 'warm', spoon: true },
];
/** dot: 잼 속 알갱이 색 */
const SPREADS = [
  { id: 'choco', name: '초코잼', color: '#5c3317', re: 'sweet' },
  { id: 'peanut', name: '땅콩버터잼', color: '#c98a3c', dot: '#8f5a1e', re: 'nutty' },
  { id: 'strawberry', name: '딸기잼', color: '#d9263f', dot: '#ffd166', re: 'sweet' },
  { id: 'blueberry', name: '블루베리잼', color: '#4b2a86', dot: '#24114d', re: 'sour' },
  { id: 'butter', name: '버터', color: '#ffe066', re: 'soft' },
  { id: 'ketchup', name: '케첩', color: '#e8310c', re: 'sour' },
];
const MEAL_BITES = 3;
/** 한 입마다 오르는 기분 (다 먹은 상의 +2와 더해 10) */
const MEAL_MOOD = [3, 3, 2];
