'use strict';
/*
 * 편의점 간식 12종과 기분 (plan.md v1.16 「기분·간식」). DOM 코드를 넣지 않는다. 그림은 js/snack-art.js.
 *  mood: 다 먹으면 오르는 기분, re: 먹을 때 하는 말(LINES.meal.re), drink: 마시는 것. id는 가방(save.snacks)에 저장되므로 바꾸지 않는다.
 */
const SNACKS = [
  { id: 'gimbap', name: '삼각김밥', price: 20, mood: 20, re: 'yum', pic: '🍙' },
  { id: 'banana', name: '바나나우유', price: 15, mood: 15, re: 'sweet', drink: true },
  { id: 'bungeo', name: '붕어빵', price: 20, mood: 20, re: 'warm' },
  { id: 'ice', name: '아이스크림', price: 20, mood: 20, re: 'cool', pic: '🍦' },
  { id: 'hoppang', name: '호빵', price: 15, mood: 15, re: 'warm' },
  { id: 'hotdog', name: '핫도그', price: 25, mood: 22, re: 'yum', pic: '🌭' },
  { id: 'cookie', name: '쿠키', price: 10, mood: 10, re: 'crunch', pic: '🍪' },
  { id: 'donut', name: '도넛', price: 15, mood: 15, re: 'sweet', pic: '🍩' },
  { id: 'choco', name: '초콜릿', price: 15, mood: 15, re: 'sweet', pic: '🍫' },
  { id: 'juice', name: '사과주스', price: 10, mood: 10, re: 'fresh', drink: true },
  { id: 'popcorn', name: '팝콘', price: 15, mood: 15, re: 'nutty', pic: '🍿' },
  { id: 'pudding', name: '푸딩', price: 30, mood: 25, re: 'soft', pic: '🍮' },
].map((s) => ({ ...s, snack: true }));
const SNACK_TABS = [{ id: 'snack', name: '간식', icon: '🍙', items: SNACKS }];
const SNACK_BITES = 5;
const SNACK_BAG = 3; // 가방에 담을 수 있는 수
const SNACK_DAY = 3; // 하루에 먹을 수 있는 수
const snackOf = (id) => SNACKS.find((s) => s.id === id);
/** n번째(1부터) 입에 오르는 기분: 다 먹으면 모두 mood */
const snackMood = (s, n) => Math.round((s.mood * n) / SNACK_BITES) - Math.round((s.mood * (n - 1)) / SNACK_BITES);
/** 기분 규칙 */
const MOOD = { max: 100, floor: 20, great: 75, good: 50, low: 30, second: 30, distance: 200, ride: 10, again: 3, greet: 4, yum: 8, happy: 10 };
