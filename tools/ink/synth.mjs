/* 손글씨 흉내: 글자판의 획을 아이 글씨처럼 일그러뜨린다 (학습과 시험이 함께 쓴다) */
import fs from 'node:fs';

let seed = +process.env.SEED || 11;
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const g = () => rand() + rand() + rand() + rand() - 2;

export function loadInk() {
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace("'use strict';", '') : '');
  const korean = read('public/js/data/korean.js');
  const jamo = korean.slice(korean.indexOf('const JONG = ['), korean.indexOf('/** 다음 글자가 ㅇ일 때'));
  const twin = korean.slice(korean.indexOf('const JONG_TWIN'), korean.indexOf('const twinJong'));
  return new Function(`const U = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };\n${jamo}\n${twin}\n${read('public/js/data/ink.js')}\n${read('public/js/data/ink-net.js')}
    return { Ink, INK_DIGITS, INK_SHAPES, INK_JAMO, INK_JUNG, JONG_TWIN, CHO, JONG, splitHangul, joinHangul };`)();
}
/** 선을 잘게 나눈다 */
const dense = (s) => s.flatMap((p, i) => {
  if (!i) return [p];
  const [x0, y0] = s[i - 1];
  const n = Math.max(1, Math.ceil(Math.hypot(p[0] - x0, p[1] - y0) / 0.05));
  return Array.from({ length: n }, (_, j) => [x0 + ((p[0] - x0) * (j + 1)) / n, y0 + ((p[1] - y0) * (j + 1)) / n]);
});
/** 획 수준의 버릇: 끝이 짧거나 길게, 모서리가 둥글게 */
export function vary(strokes) {
  const soft = rand() < 0.5 ? 0 : Math.floor(rand() * 4);
  return strokes.map((s) => {
    let d = dense(s);
    const cut = Math.floor(rand() * 0.14 * d.length);
    if (d.length > 8 && rand() < 0.4) d = rand() < 0.5 ? d.slice(cut) : d.slice(0, d.length - cut);
    else if (rand() < 0.4 && d.length > 2) {
      const [a, b] = [d[d.length - 2], d[d.length - 1]];
      const k = rand() * 2.5;
      d.push([b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k]);
    }
    for (let r = 0; r < soft; r++) d = d.map((p, i) => (i && i < d.length - 1 ? [(d[i - 1][0] + p[0] + d[i + 1][0]) / 3, (d[i - 1][1] + p[1] + d[i + 1][1]) / 3] : p));
    return d;
  });
}
/** 기울기·늘이기·물결·획마다 어긋남 */
export function warp(strokes, k = 1) {
  const [a, sh, sx, sy] = [g() * 0.16 * k, g() * 0.2 * k, 1 + g() * 0.2 * k, 1 + g() * 0.2 * k];
  const p = [0, 0, 0, 0].map(() => g() * 0.055 * k);
  const q = [0, 0, 0, 0].map(() => rand() * 6);
  return strokes.map((s) => {
    const [ox, oy, tilt] = [g() * 0.05 * k, g() * 0.05 * k, g() * 0.08 * k];
    const d = dense(s);
    const [mx, my] = d[d.length >> 1];
    return d.map(([x0, y0]) => {
      const [x, y] = [x0 - (y0 - my) * tilt - 0.5, y0 + (x0 - mx) * tilt - 0.5];
      const X = (x + p[0] * Math.sin(5 * y + q[0]) + p[1] * Math.sin(5 * x + q[1]) + ox) * sx;
      const Y = (y + p[2] * Math.sin(5 * x + q[2]) + p[3] * Math.sin(5 * y + q[3]) + oy) * sy;
      return [(X + Y * sh) * Math.cos(a) - Y * Math.sin(a), (X + Y * sh) * Math.sin(a) + Y * Math.cos(a)];
    });
  });
}
/** 아무렇게나 그은 낙서 */
export const scribble = () => Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
  let [x, y, a] = [rand(), rand(), rand() * 6];
  const s = [[x, y]];
  for (let n = 8 + Math.floor(rand() * 40); n > 0; n--) {
    a += g() * 1.3;
    x += Math.cos(a) * 0.09;
    y += Math.sin(a) * 0.09;
    s.push([x, y]);
  }
  return s;
});
