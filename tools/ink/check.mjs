/* 손글씨 판별기 재 보기: node tools/ink/check.mjs <pendigits 폴더> <digit|hangul|other>  (학습에 쓰지 않은 사람의 숫자 / 흉내 낸 한글) */
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadInk, warp, scribble, vary, rand } from './synth.mjs';

const [dir, what] = process.argv.slice(2);
const { Ink, INK_DIGITS, INK_SHAPES, JONG_TWIN, splitHangul, joinHangul } = loadInk();
const pc = (a, b) => ((a / b) * 100).toFixed(2) + '%';
function report(label, list) {
  const c = { ok: 0, unsure: 0, other: 0, mirror: 0 };
  const bad = {};
  for (const [r, name] of list) {
    const k = Object.keys(r)[0];
    c[k]++;
    if ((k === 'ok') === /wrong|other final|unrelated/.test(label)) bad[name + (r.other || '?')] = (bad[name + (r.other || '?')] || 0) + 1;
  }
  console.log(label.padEnd(26), list.length, Object.entries(c).map(([k, v]) => `${k} ${pc(v, list.length)}`).join('  '), ' ', Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, 10).map((x) => x.join('×')).join(' '));
}
if (what === 'digit') {
  const z = execFileSync('gzip', ['-dc', path.join(dir, 'pendigits-orig.tes.Z')], { maxBuffer: 1e9 }).toString();
  const real = z.split('.SEGMENT DIGIT').slice(1).map((seg) => [seg.match(/"(\d)"/)[1], seg.split('.PEN_DOWN').slice(1).map((q) => q.split('.PEN_UP')[0].trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((p) => p.length === 2 && !p.some(isNaN)).map(([x, y]) => [x, -y])).filter((q) => q.length)]);
  const J = (s, text) => Ink.judge(s, { kind: 'digit', text });
  report('real digit, right answer', real.map(([d, s]) => [J(s, d), d]));
  report('real digit, wrong answer', real.map(([d, s], i) => { const w = String((+d + 1 + (i % 9)) % 10); return [J(s, w), d + '≠' + w]; }));
  report('real digit mirrored', real.filter(([d]) => '234567 9'.includes(d)).map(([d, s]) => [J(Ink.flip(s), d), d]));
} else if (what === 'hangul') {
  const src = fs.readFileSync('public/js/data/korean.js', 'utf8');
  const all = [...new Set(src.slice(0, src.indexOf('// ───────── 한글 자모')).match(/[가-힣]/g))];
  const J = (ch, as, k) => Ink.judge(warp(vary(Ink.hangul(ch).map((m) => m.pts)), k), { kind: 'hangul', text: as });
  const pick = Array.from({ length: 1500 }, () => all[Math.floor(rand() * all.length)]);
  for (const k of [0.7, 1.1, 1.5]) report(`hangul warp ${k}`, pick.slice(0, 900).map((c) => [J(c, c, k), c]));
  const pairs = pick.flatMap((c) => (JONG_TWIN[splitHangul(c).jong] || []).map((jong) => [joinHangul({ ...splitHangul(c), jong }), c]));
  const mix = (a) => a.map((s) => [rand(), s]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  report('strokes out of order', pick.slice(0, 700).map((c) => [Ink.judge(mix(warp(vary(Ink.hangul(c).map((m) => m.pts)), 0.9)), { kind: 'hangul', text: c }), c]));
  report('tracing roughly', pick.slice(0, 400).map((c) => [Ink.judge(mix(vary(Ink.model({ kind: 'hangul', text: c }).map((m) => m.pts.map(([x, y]) => [x + 0.02, y - 0.02])))), { kind: 'hangul', text: c }, { trace: true }), c]));
  report('other final consonant', pairs.slice(0, 900).map(([w, c]) => [J(w, c, 0.9), `${w}≠${c}`]));
  report('final left out', pick.filter((c) => splitHangul(c).jong).slice(0, 500).map((c) => [J(joinHangul({ ...splitHangul(c), jong: '' }), c, 0.9), c]));
  report('unrelated letter', pick.slice(0, 700).map((c, i) => [J(pick[(i * 7 + 3) % pick.length], c, 0.9), c]).filter((_, i) => pick[i] !== pick[(i * 7 + 3) % pick.length]));
  report('scribble', pick.slice(0, 500).map((c) => [Ink.judge([...scribble(), ...scribble()], { kind: 'hangul', text: c }), c]));
} else {
  for (const [kind, table] of [['digit', INK_DIGITS], ['shape', INK_SHAPES]]) {
    const ids = Object.keys(table);
    const mk = (id, i) => warp(vary(table[id][i % table[id].length]), 1.1);
    report(kind + ' right', ids.flatMap((id) => Array.from({ length: 300 }, (_, i) => [Ink.judge(mk(id, i), { kind, text: id }), id])));
    report(kind + ' wrong', ids.flatMap((id) => ids.filter((w) => w !== id).flatMap((w) => Array.from({ length: 60 }, (_, i) => [Ink.judge(mk(id, i), { kind, text: w }), `${id}≠${w}`]))));
    report(kind + ' scribble', Array.from({ length: 600 }, (_, i) => [Ink.judge(scribble(), { kind, text: ids[i % ids.length] }), '']));
  }
}
