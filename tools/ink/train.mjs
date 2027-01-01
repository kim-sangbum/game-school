/*
 * 손글씨 판별기 학습: public/js/data/ink-net.js를 만든다. (글자판 js/data/ink.js를 바꾸면 다시 돌린다)
 *   node tools/ink/train.mjs <pendigits 폴더> <digit|shape|jamo|vowel> <결과.json>   네 가지를 나란히 돌릴 수 있다
 *   node tools/ink/train.mjs pack <결과 폴더>                                         ink-net.js로 묶기
 * 숫자는 UCI 「Pen-Based Recognition of Handwritten Digits」(CC BY 4.0)의 실제 글씨 + 글자판을 흔든 것,
 * 모양·자모는 글자판을 여러 가지로 일그러뜨린 것으로 배운다. 자료는 저장소에 넣지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadInk, warp, scribble, vary, rand } from './synth.mjs';

const [a1, a2, a3] = process.argv.slice(2);
if (a1 === 'pack') {
  const nets = Object.fromEntries(['digit', 'shape', 'jamo', 'vowel'].map((n) => [n, JSON.parse(fs.readFileSync(path.join(a2, n + '.json'), 'utf8'))]));
  const q = (w) => {
    const s = Math.max(...w.map(Math.abs)) / 127;
    return [+s.toPrecision(5), Buffer.from(Int8Array.from(w, (v) => Math.round(v / s)).buffer).toString('base64')];
  };
  const body = Object.entries(nets).map(([n, { names, W }]) => `  ${n}: { names: ${JSON.stringify(names)}, w: ${JSON.stringify(W.map(q))} },`).join('\n');
  fs.writeFileSync('public/js/data/ink-net.js', `'use strict';\n/* 손글씨 판별기의 값. tools/ink/train.mjs가 만든다. 손으로 고치지 않는다.\n * 숫자 학습 자료: UCI ML Repository, Pen-Based Recognition of Handwritten Digits (E. Alpaydin, F. Alimoglu), CC BY 4.0 */\nconst INK_NET = {\n${body}\n};\n`);
  process.exit();
}
const kind = a2;
const { Ink, INK_DIGITS, INK_SHAPES, INK_JAMO, INK_JUNG, CHO, JONG, joinHangul } = loadInk();
const rows = [];
const add = (k, s) => rows.push([k, Ink.feature(s)]);
const forms = kind === 'digit' ? INK_DIGITS : kind === 'shape' ? INK_SHAPES : kind === 'jamo' ? INK_JAMO : Object.fromEntries(INK_JUNG.map((n, i) => [n, [Ink.jungStrokes(i, false), Ink.jungStrokes(i, true)]]));
const names = [...Object.keys(forms), '?'];
const H = { digit: 32, shape: 10, jamo: 48, vowel: 32 }[kind];
if (kind === 'digit') {
  const z = execFileSync('gzip', ['-dc', path.join(a1, 'pendigits-orig.tra.Z')], { maxBuffer: 1e9 }).toString();
  for (const seg of z.split('.SEGMENT DIGIT').slice(1)) {
    const s = Ink.tidy(seg.split('.PEN_DOWN').slice(1).map((q) => q.split('.PEN_UP')[0].trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((p) => p.length === 2 && !p.some(isNaN)).map(([x, y]) => [x, -y])).filter((q) => q.length));
    if (!s.length) continue;
    const b = Ink.box(s);
    const m = Math.max(b.w, b.h);
    const k = +seg.match(/"(\d)"/)[1];
    add(k, s);
    add(k, warp(s.map((q) => q.map(([x, y]) => [(x - b.x) / m, (y - b.y) / m])), 0.8));
  }
}
const per = { digit: 700, shape: 1500, jamo: 1000, vowel: 1100 }[kind];
const any = (list) => list[Math.floor(rand() * list.length)];
/** 글자 하나를 일그러뜨려 쓴 뒤 그 가운데 한 부분만 떼어 낸다 (실제로 견줄 때와 같은 모습) */
function inLetter(name) {
  let [cho, jung, jong] = [any(CHO), Math.floor(rand() * 21), rand() < 0.55 ? any(JONG.slice(1)) : ''];
  let part = 'jung';
  if (kind === 'vowel') jung = INK_JUNG.indexOf(name);
  else {
    part = !CHO.includes(name) || (JONG.includes(name) && rand() < 0.55) ? 'jong' : 'cho';
    if (part === 'cho') cho = name;
    else jong = name;
  }
  const model = Ink.hangul(joinHangul({ cho, jung, jong }));
  const k = 0.4 + rand() * 0.8;
  return warp(vary(model.map((m) => m.pts)), k).filter((_, i) => model[i].part === part);
}
names.slice(0, -1).forEach((n, k) => {
  for (let i = 0; i < per; i++) add(k, INK_JUNG.includes(n) || INK_JAMO[n] ? inLetter(n) : warp(vary(forms[n][i % forms[n].length]), 0.5 + rand() * 1.1));
});
for (let i = 0; i < (kind === 'digit' ? 2500 : per * 2); i++) add(names.length - 1, scribble());

// ── 한 층짜리 판별기, Adam ──
const D = 101;
const K = names.length;
const nr = () => (rand() + rand() + rand() + rand() - 2) * 1.7;
const W = [new Float64Array(D * H).map(() => nr() * 0.12), new Float64Array(H), new Float64Array(H * K).map(() => nr() * 0.2), new Float64Array(K)];
const [M, V, G] = [0, 0, 0].map(() => W.map((w) => new Float64Array(w.length)));
const h = new Float64Array(H);
const p = new Float64Array(K);
const fw = (f) => {
  h.set(W[1]);
  for (let i = 0; i < D; i++) if (f[i]) for (let j = 0; j < H; j++) h[j] += f[i] * W[0][i * H + j];
  p.set(W[3]);
  for (let j = 0; j < H; j++) if (h[j] > 0) for (let k = 0; k < K; k++) p[k] += h[j] * W[2][j * K + k];
  const m = Math.max(...p);
  let s = 0;
  for (let k = 0; k < K; k++) s += p[k] = Math.exp(p[k] - m);
  for (let k = 0; k < K; k++) p[k] /= s;
};
const E = kind === 'jamo' ? 18 : 14;
const gh = new Float64Array(H);
let t = 0;
const t0 = Date.now();
for (let e = 0; e < E && Date.now() - t0 < 70000; e++) {
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  const lr = 0.004 * (1 - e / E) + 0.0002;
  for (let b = 0; b < rows.length; b += 64) {
    G.forEach((g) => g.fill(0));
    const batch = rows.slice(b, b + 64);
    for (const [y, f] of batch) {
      fw(f);
      gh.fill(0);
      for (let k = 0; k < K; k++) {
        const g = (p[k] - 0.02 / K - (k === y ? 0.98 : 0)) / batch.length;
        G[3][k] += g;
        for (let j = 0; j < H; j++) if (h[j] > 0) { G[2][j * K + k] += h[j] * g; gh[j] += g * W[2][j * K + k]; }
      }
      for (let j = 0; j < H; j++) G[1][j] += gh[j];
      for (let i = 0; i < D; i++) if (f[i]) for (let j = 0; j < H; j++) G[0][i * H + j] += f[i] * gh[j];
    }
    t++;
    const [c1, c2] = [1 - 0.9 ** t, 1 - 0.999 ** t];
    W.forEach((w, z) => {
      for (let i = 0; i < w.length; i++) {
        const g = G[z][i] + 1e-4 * w[i];
        M[z][i] = 0.9 * M[z][i] + 0.1 * g;
        V[z][i] = 0.999 * V[z][i] + 0.001 * g * g;
        w[i] -= (lr * (M[z][i] / c1)) / (Math.sqrt(V[z][i] / c2) + 1e-8);
      }
    });
  }
}
let ok = 0;
for (const [y, f] of rows) { fw(f); if (p.indexOf(Math.max(...p)) === y) ok++; }
console.log(kind, rows.length, `train ${((ok / rows.length) * 100).toFixed(1)}%`, `${(Date.now() - t0) / 1000}s`);
fs.writeFileSync(a3, JSON.stringify({ names, W: W.map((w) => Array.from(w)) }));
