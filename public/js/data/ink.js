'use strict';
/*
 * 손글씨 알아보기 (plan.md v1.17 「손으로 써서 답하기」). 화면 코드를 넣지 않는다: 그리기와 입력은 js/write.js.
 * 쓴 선이 칸마다 어느 방향으로 얼마나 있는지를 작은 판별기(ink-net.js)에 넣어 알아본다. 모두 기기 안에서 하고 밖으로 보내지 않는다.
 *  - 글자판은 모두 가로세로 0~1. 획의 차례는 바른 쓰는 순서라서 「쓰는 순서」 그림도 이것으로 그린다.
 *  - 한글은 첫소리 → 가운뎃소리 → 받침 차례로 쓴다고 보고 획을 세 묶음으로 나눠, 묶음마다 자모를 알아본다.
 *  - Ink.judge(strokes, what, opts) → { ok } | { other: 알아본 다른 답 } | { mirror: true } | { unsure: true }
 */
/** 타원 호: a0 → a1도 (0도 = 오른쪽, 90도 = 아래) */
const inkArc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
});
const inkFit = (strokes, [x0, y0, x1, y1]) => strokes.map((s) => s.map(([x, y]) => [x0 + x * (x1 - x0), y0 + y * (y1 - y0)]));

/** 숫자마다 쓰는 꼴. 첫 번째가 따라 쓰는 본보기 */
const INK_DIGITS = {
  0: [[inkArc(0.5, 0.5, 0.33, 0.46, -90, -450, 24)]],
  1: [[[[0.5, 0.04], [0.5, 0.96]]], [[[0.25, 0.25], [0.55, 0.04], [0.55, 0.96]]], [[[0.25, 0.25], [0.55, 0.04], [0.55, 0.96]], [[0.2, 0.96], [0.85, 0.96]]]],
  2: [
    [[...inkArc(0.48, 0.29, 0.3, 0.25, -165, 30), [0.5, 0.68], [0.16, 0.95], [0.86, 0.95]]],
    [[...inkArc(0.48, 0.28, 0.3, 0.24, -165, 40), [0.4, 0.76], ...inkArc(0.28, 0.86, 0.13, 0.1, -40, -300, 8), [0.6, 0.9], [0.9, 0.94]]],
  ],
  3: [
    [[...inkArc(0.46, 0.27, 0.28, 0.23, -155, 90), ...inkArc(0.46, 0.72, 0.33, 0.24, -90, 150)]],
    [[[0.2, 0.05], [0.78, 0.05], [0.45, 0.4], ...inkArc(0.44, 0.68, 0.33, 0.27, -80, 150)]],
  ],
  4: [
    [[[0.55, 0.04], [0.12, 0.64], [0.9, 0.64]], [[0.66, 0.38], [0.66, 0.96]]],
    [[[0.2, 0.05], [0.16, 0.52], [0.86, 0.52]], [[0.76, 0.05], [0.72, 0.96]]],
    [[[0.66, 0.96], [0.66, 0.04], [0.12, 0.64], [0.9, 0.64]]],
  ],
  5: [[[[0.26, 0.06], [0.22, 0.46], ...inkArc(0.46, 0.67, 0.33, 0.28, -120, 145)], [[0.26, 0.06], [0.82, 0.06]]]],
  6: [
    [[[0.7, 0.05], [0.42, 0.22], [0.23, 0.5], ...inkArc(0.5, 0.71, 0.3, 0.24, -180, -540, 20)]],
    [[[0.35, 0.04], [0.24, 0.35], [0.2, 0.68], ...inkArc(0.48, 0.74, 0.28, 0.21, -180, -520, 20)]],
  ],
  7: [
    [[[0.2, 0.06], [0.84, 0.06], [0.58, 0.45], [0.42, 0.96]]],
    [[[0.2, 0.3], [0.2, 0.06], [0.84, 0.06], [0.58, 0.45], [0.42, 0.96]]],
    [[[0.2, 0.06], [0.84, 0.06], [0.58, 0.45], [0.42, 0.96]], [[0.3, 0.5], [0.82, 0.5]]],
  ],
  8: [
    [[...inkArc(0.5, 0.27, 0.26, 0.22, -40, -270, 14), ...inkArc(0.5, 0.73, 0.32, 0.23, -90, 270, 20), ...inkArc(0.5, 0.27, 0.26, 0.22, 90, -40, 8)]],
    [inkArc(0.5, 0.27, 0.26, 0.22, -90, -450, 18), inkArc(0.5, 0.73, 0.32, 0.23, -90, -450, 20)],
  ],
  9: [
    [[...inkArc(0.47, 0.3, 0.29, 0.25, -10, -360, 18), [0.77, 0.3], [0.72, 0.6], [0.58, 0.96]]],
    [[...inkArc(0.47, 0.3, 0.29, 0.25, -10, -360, 18), [0.76, 0.3], [0.76, 0.96]]],
    [[...inkArc(0.47, 0.3, 0.29, 0.25, -10, -360, 18), [0.77, 0.3], [0.76, 0.7], ...inkArc(0.5, 0.76, 0.26, 0.2, 0, 140, 8)]],
  ],
};
const INK_SHAPES = {
  circle: [[inkArc(0.5, 0.5, 0.44, 0.44, -90, -450, 28)]],
  triangle: [[[[0.5, 0.06], [0.06, 0.9], [0.94, 0.9], [0.5, 0.06]]]],
  square: [[[[0.08, 0.08], [0.08, 0.92], [0.92, 0.92], [0.92, 0.08], [0.08, 0.08]]]],
};

// ───────── 한글 자모 (한 자모가 칸을 꽉 채운 꼴) ─────────
const inkSiot = (y) => [[[0.5, y], [0.38, y + (1 - y) * 0.45], [0, 1]], [[0.46, y + (1 - y) * 0.35], [1, 1]]];
const inkJieut = (y) => [[[0.04, y], [0.94, y], [0.5, y + (1 - y) * 0.45], [0, 1]], [[0.53, y + (1 - y) * 0.42], [1, 1]]];
const INK_JAMO = {
  'ㄱ': [[[[0, 0], [1, 0], [0.96, 1]]], [[[0, 0], [1, 0], [0.8, 0.5], [0.15, 1]]]],
  'ㄴ': [[[[0, 0], [0, 1], [1, 1]]]],
  'ㄷ': [[[[0, 0], [1, 0]], [[0, 0], [0, 1], [1, 1]]]],
  'ㄹ': [[[[0, 0], [1, 0], [1, 0.5]], [[0, 0.5], [1, 0.5]], [[0, 0.5], [0, 1], [1, 1]]]],
  'ㅁ': [[[[0, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 1]]]],
  'ㅂ': [[[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]], [[0, 1], [1, 1]]]],
  'ㅅ': [inkSiot(0)],
  'ㅇ': [[inkArc(0.5, 0.5, 0.5, 0.5, -90, -450, 24)]],
  'ㅈ': [inkJieut(0)],
  'ㅊ': [[[[0.36, 0], [0.64, 0.06]], ...inkJieut(0.26)], [[[0.5, 0], [0.5, 0.18]], ...inkJieut(0.26)]],
  'ㅋ': [[[[0, 0], [1, 0], [0.96, 1]], [[0, 0.48], [0.96, 0.44]]], [[[0, 0], [1, 0], [0.8, 0.5], [0.15, 1]], [[0.05, 0.45], [0.85, 0.4]]]],
  'ㅌ': [[[[0, 0], [1, 0]], [[0, 0.5], [0.95, 0.5]], [[0, 0], [0, 1], [1, 1]]]],
  'ㅍ': [[[[0, 0], [1, 0]], [[0.3, 0], [0.34, 1]], [[0.7, 0], [0.66, 1]], [[0, 1], [1, 1]]]],
  'ㅎ': [[[[0.36, 0], [0.64, 0.05]], [[0, 0.26], [1, 0.26]], inkArc(0.5, 0.7, 0.32, 0.3, -90, -450, 20)], [[[0.5, 0], [0.5, 0.18]], [[0, 0.26], [1, 0.26]], inkArc(0.5, 0.7, 0.32, 0.3, -90, -450, 20)]],
};
// 겹자음·겹받침은 둘을 나란히
for (const [k, a, b] of ['ㄲㄱㄱ', 'ㄸㄷㄷ', 'ㅃㅂㅂ', 'ㅆㅅㅅ', 'ㅉㅈㅈ', 'ㄳㄱㅅ', 'ㄵㄴㅈ', 'ㄶㄴㅎ', 'ㄺㄹㄱ', 'ㄻㄹㅁ', 'ㄼㄹㅂ', 'ㄽㄹㅅ', 'ㄾㄹㅌ', 'ㄿㄹㅍ', 'ㅀㄹㅎ', 'ㅄㅂㅅ']) {
  INK_JAMO[k] = INK_JAMO[b].map((v) => [...inkFit(INK_JAMO[a][0], [0, 0, 0.44, 1]), ...inkFit(v, [0.56, 0, 1, 1])]);
}
/** 가운뎃소리 (splitHangul의 jung 번호 순서): h = 아래에 눕는 부분, v = 오른쪽에 서는 부분 */
const INK_V = {
  'ㅏ': [[[0.25, 0], [0.25, 1]], [[0.25, 0.45], [0.95, 0.45]]],
  'ㅐ': [[[0.1, 0.04], [0.1, 0.94]], [[0.1, 0.46], [0.8, 0.46]], [[0.8, 0], [0.8, 1]]],
  'ㅑ': [[[0.25, 0], [0.25, 1]], [[0.25, 0.34], [0.95, 0.34]], [[0.25, 0.6], [0.95, 0.6]]],
  'ㅒ': [[[0.1, 0.04], [0.1, 0.94]], [[0.1, 0.36], [0.8, 0.36]], [[0.1, 0.6], [0.8, 0.6]], [[0.8, 0], [0.8, 1]]],
  'ㅓ': [[[0.05, 0.45], [0.75, 0.45]], [[0.75, 0], [0.75, 1]]],
  'ㅔ': [[[0, 0.46], [0.5, 0.46]], [[0.5, 0.04], [0.5, 0.94]], [[0.95, 0], [0.95, 1]]],
  'ㅕ': [[[0.05, 0.34], [0.75, 0.34]], [[0.05, 0.6], [0.75, 0.6]], [[0.75, 0], [0.75, 1]]],
  'ㅖ': [[[0, 0.36], [0.5, 0.36]], [[0, 0.6], [0.5, 0.6]], [[0.5, 0.04], [0.5, 0.94]], [[0.95, 0], [0.95, 1]]],
  'ㅣ': [[[0.5, 0], [0.5, 1]]],
};
const INK_H = {
  'ㅗ': [[[0.5, 0], [0.5, 0.95]], [[0, 1], [1, 1]]],
  'ㅛ': [[[0.33, 0], [0.33, 0.95]], [[0.67, 0], [0.67, 0.95]], [[0, 1], [1, 1]]],
  'ㅜ': [[[0, 0], [1, 0]], [[0.5, 0.05], [0.5, 1]]],
  'ㅠ': [[[0, 0], [1, 0]], [[0.33, 0.05], [0.33, 1]], [[0.67, 0.05], [0.67, 1]]],
  'ㅡ': [[[0, 0.5], [1, 0.5]]],
};
const INK_JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'];

/** 점에서 선분까지의 거리 */
const inkGap = (x, y, [x0, y0], [x1, y1]) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const k = U.clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - x0 - dx * k, y - y0 - dy * k);
};
const INK_POINTS = 64; // 한 글자를 나타내는 점의 수
const INK_PAD = { hangul: [0.12, 0.1, 0.88, 0.9], shape: [0.16, 0.16, 0.84, 0.84], digit: [0.26, 0.12, 0.74, 0.88] }; // 쓰는 칸 안에서 흐린 글자가 놓이는 자리

const Ink = {
  // ───────── 글자판 ─────────
  /** 가운뎃소리의 획 (0~1 칸) */
  jungStrokes(jung, jong) {
    const [a, b] = [...INK_JUNG[jung]];
    if (b) return [...inkFit(INK_H[a], jong ? [0, 0.52, 0.62, 0.9] : [0, 0.56, 0.62, 0.84]), ...inkFit(INK_V[b], [0.68, 0, 1, 1])];
    return INK_H[a] || INK_V[a];
  },
  /** 글자 하나의 본보기 획: [{ part: 'cho'|'jung'|'jong', pts }], 쓰는 순서대로 */
  hangul(ch) {
    const { cho, jung, jong } = splitHangul(ch);
    const name = INK_JUNG[jung];
    const mixed = name.length > 1;
    const flat = !mixed && !!INK_H[name];
    const wide = name === 'ㅗ' || name === 'ㅛ' || name === 'ㅜ' || name === 'ㅠ';
    let box;
    if (jong) {
      if (flat) box = { cho: [0.27, 0.04, 0.73, 0.3], jung: wide ? [0.06, 0.37, 0.94, 0.56] : [0.06, 0.4, 0.94, 0.54], jong: [0.24, 0.68, 0.76, 0.96] };
      else if (mixed) box = { cho: [0.14, 0.05, 0.5, 0.29], jung: [0.05, 0.02, 0.92, 0.58], jong: [0.26, 0.69, 0.84, 0.96] };
      else box = { cho: [0.1, 0.07, 0.5, 0.5], jung: [0.58, 0.02, 0.9, 0.58], jong: [0.26, 0.68, 0.86, 0.96] };
    } else if (flat) box = { cho: [0.24, 0.07, 0.76, 0.48], jung: wide ? [0.05, 0.6, 0.95, 0.88] : [0.05, 0.62, 0.95, 0.82] };
    else if (mixed) box = { cho: [0.12, 0.08, 0.54, 0.46], jung: [0.04, 0.03, 0.94, 0.97] };
    else box = { cho: [0.08, 0.16, 0.5, 0.78], jung: [0.6, 0.03, 0.94, 0.97] };
    const shapes = INK_JAMO[cho];
    const first = !flat && !mixed && (cho === 'ㄱ' || cho === 'ㅋ') ? shapes[1] : shapes[0]; // 가, 카의 첫소리는 비스듬히
    const out = [...inkFit(first, box.cho).map((pts) => ({ part: 'cho', pts })), ...inkFit(this.jungStrokes(jung, jong), box.jung).map((pts) => ({ part: 'jung', pts }))];
    if (jong) out.push(...inkFit(INK_JAMO[jong][0], box.jong).map((pts) => ({ part: 'jong', pts })));
    return out;
  },
  /** 따라 쓸 본보기 (쓰는 칸 안의 자리로): what = { kind: 'digit'|'shape'|'hangul', text } */
  model({ kind, text }) {
    const list = kind === 'hangul' ? this.hangul(text) : (kind === 'digit' ? INK_DIGITS : INK_SHAPES)[text][0].map((pts) => ({ part: 'all', pts }));
    return list.map((m) => ({ ...m, pts: inkFit([m.pts], INK_PAD[kind])[0] }));
  },

  // ───────── 알아보기 ─────────
  box(strokes) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const s of strokes) for (const [x, y] of s) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  },
  /** 획을 고른 간격의 점 [x, y, 방향]으로: 가운데를 0에 놓고 크기를 1로 맞춘다. 아주 좁거나 납작하면 억지로 늘이지 않는다 */
  cloud(strokes) {
    const b = this.box(strokes);
    const m = Math.max(b.w, b.h, 1e-6);
    const sx = Math.max(b.w, m * 0.4);
    const sy = Math.max(b.h, m * 0.4);
    const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
    const ss = strokes.map((s) => s.map(([x, y]) => [(x - cx) / sx, (y - cy) / sy]));
    const len = ss.reduce((n, s) => n + s.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), 0);
    const step = Math.max(len / INK_POINTS, 1e-4);
    const pts = [];
    for (const s of ss) {
      let left = step / 2;
      for (let i = 1; i < s.length; i++) {
        const [[x0, y0], [x1, y1]] = [s[i - 1], s[i]];
        const d = Math.hypot(x1 - x0, y1 - y0);
        if (!d) continue;
        const a = Math.atan2(y1 - y0, x1 - x0);
        for (; left <= d; left += step) pts.push([x0 + ((x1 - x0) * left) / d, y0 + ((y1 - y0) * left) / d, a]);
        left -= d;
      }
    }
    return { pts, aspect: Math.log(Math.max(b.w, m * 0.12) / Math.max(b.h, m * 0.12)) };
  },
  /** 특징 101개: 5×5칸마다 네 방향(가로·세로·빗금 둘)의 선이 얼마나 있는지 + 가로세로비. 획의 순서와 방향은 보지 않는다 */
  feature(strokes) {
    const g = 5;
    const { pts, aspect } = this.cloud(strokes);
    const f = new Float32Array(g * g * 4 + 1);
    const at = (v) => U.clamp((v + 0.5) * (g - 1), 0, g - 1.001);
    for (const [x, y, a] of pts) {
      const [gx, gy] = [at(x), at(y)];
      const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
      const t = (((a % Math.PI) + Math.PI) % Math.PI) / (Math.PI / 4);
      const k = Math.floor(t);
      for (let c = 0; c < 8; c++) {
        const [dx, dy, dk] = [c & 1, (c >> 1) & 1, c >> 2];
        const w = (dx ? gx - ix : 1 - gx + ix) * (dy ? gy - iy : 1 - gy + iy) * (dk ? t - k : 1 - t + k);
        f[((iy + dy) * g + ix + dx) * 4 + ((k + dk) % 4)] += w;
      }
    }
    for (let i = 0; i < f.length - 1; i++) f[i] = Math.sqrt(f[i] / (pts.length || 1)) * 3;
    f[f.length - 1] = aspect;
    return f;
  },
  nets: {},
  /** 작은 판별기(INK_NET, 한 층)에 넣어 이름마다 확률을 얻는다. 이름 '?'는 글자가 아닌 것 */
  guess(name, strokes) {
    const net = (this.nets[name] = this.nets[name] || {
      ...INK_NET[name],
      w: INK_NET[name].w.map(([scale, b64]) => Float32Array.from(atob(b64), (c) => ((c.charCodeAt(0) << 24) >> 24) * scale)),
    });
    const { names, w: [w1, b1, w2, b2] } = net;
    const f = this.feature(strokes);
    const H = b1.length;
    const K = names.length;
    const h = Float32Array.from(b1);
    f.forEach((x, i) => { if (x) for (let j = 0; j < H; j++) h[j] += x * w1[i * H + j]; });
    const z = Array.from(b2);
    for (let j = 0; j < H; j++) if (h[j] > 0) for (let k = 0; k < K; k++) z[k] += h[j] * w2[j * K + k];
    const top = Math.max(...z);
    const e = z.map((v) => Math.exp(v - top));
    const sum = e.reduce((p, q) => p + q);
    return Object.fromEntries(names.map((n, k) => [n, e[k] / sum]));
  },
  /** 선의 길이를 글자 크기로 나눈 값 */
  long(strokes) {
    const b = this.box(strokes);
    return strokes.reduce((n, s) => n + s.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), 0) / Math.max(b.w, b.h, 1e-6);
  },
  flip: (strokes) => strokes.map((s) => s.map(([x, y]) => [-x, y])),
  /** 점만 찍힌 획을 버린다 */
  tidy(strokes) {
    const b = this.box(strokes);
    const big = Math.max(b.w, b.h);
    return strokes.filter((s) => {
      const q = this.box([s]);
      return s.length > 1 && Math.max(q.w, q.h) > big * 0.05;
    });
  },

  // ───────── 채점 ─────────
  /** what: 답. opts: { trace: 칸에 흐린 글자가 보이는 중, size: 쓰는 칸 한 변(쓴 좌표의 단위, 칸의 왼쪽 위가 0) } */
  judge(raw, what, { trace, size = 1 } = {}) {
    const strokes = raw.length ? this.tidy(raw) : raw;
    if (!strokes.length) return { unsure: true };
    const b = this.box(strokes);
    if (Math.max(b.w, b.h) < size * 0.2) return { unsure: true }; // 너무 작다
    if (this.long(strokes) > Math.max(1.4, this.long(this.model(what).map((m) => m.pts))) * 1.75 + 0.6) return { unsure: true }; // 마구 그은 낙서
    if (trace && this.traced(strokes, what, size)) return { ok: true };
    return what.kind === 'hangul' ? this.judgeHangul(strokes, what.text) : this.judgeSimple(strokes, what);
  },
  /** 흐린 글자 위에 겹쳐 썼는지: 본보기의 거의 모든 곳이 덮이고, 쓴 선도 거의 본보기 가까이에 있다 */
  traced(strokes, what, size) {
    const dots = (list) => list.flatMap((s) => s.slice(1).flatMap((p, i) => {
      const n = Math.max(1, Math.ceil(Math.hypot(p[0] - s[i][0], p[1] - s[i][1]) / 0.03));
      return Array.from({ length: n }, (_, k) => [s[i][0] + ((p[0] - s[i][0]) * k) / n, s[i][1] + ((p[1] - s[i][1]) * k) / n]);
    }));
    const model = dots(this.model(what).map((m) => m.pts));
    const ink = dots(strokes.map((s) => s.map(([x, y]) => [x / size, y / size])));
    const near = (P, Q) => P.filter(([x, y]) => Q.some(([u, v]) => Math.hypot(x - u, y - v) < 0.09)).length / P.length;
    return near(model, ink) > 0.88 && near(ink, model) > 0.85;
  },
  judgeSimple(strokes, { kind, text }) {
    const p = this.guess(kind, strokes);
    if (p[text] >= 0.15) return { ok: true };
    const [other, q] = Object.entries(p).filter(([n]) => n !== '?').sort((a, b) => b[1] - a[1])[0];
    if (kind === 'digit' && '2345679'.includes(text) && q < 0.9 && this.guess(kind, this.flip(strokes))[text] > 0.6) return { mirror: true };
    return q >= 0.8 ? { other } : { unsure: true };
  },
  /** 순서를 섞어 쓴 글자(ㅏ의 가로획을 맨 나중에 긋는 등): 획을 본보기에서 가장 가까운 부분에 넣어 본다 */
  byPlace(strokes, text) {
    const model = this.hangul(text);
    const [a, b] = [this.box(strokes), this.box(model.map((m) => m.pts))];
    const groups = {};
    for (const s of strokes) {
      const pts = s.map(([x, y]) => [b.x + ((x - a.x) / (a.w || 1)) * b.w, b.y + ((y - a.y) / (a.h || 1)) * b.h]);
      const far = (m) => pts.reduce((n, [x, y]) => n + Math.min(...m.pts.slice(1).map((q, i) => inkGap(x, y, m.pts[i], q))), 0);
      const near = model.map((m) => [far(m), m.part]).sort((p, q) => p[0] - q[0])[0][1];
      (groups[near] = groups[near] || []).push(s);
    }
    const { cho, jung, jong } = splitHangul(text);
    const need = [['cho', 'jamo', cho], ['jung', 'vowel', INK_JUNG[jung]], ...(jong ? [['jong', 'jamo', jong]] : [])];
    return Math.min(...need.map(([part, net, name]) => (groups[part] ? this.guess(net, groups[part])[name] : 0)));
  },
  /** 쓴 획을 첫소리·가운뎃소리·받침으로 나누는 모든 방법 가운데 답에 가장 가까운 것과 가장 그럴듯한 것을 찾는다 */
  judgeHangul(strokes, text) {
    if (strokes.length > 18) return { unsure: true };
    const want = splitHangul(text);
    const memo = {};
    const part = (net, a, b) => {
      const key = `${net}${a}-${b}`;
      return (memo[key] = memo[key] || { p: this.guess(net, strokes.slice(a, b)), b: this.box(strokes.slice(a, b)) });
    };
    const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
    const best = (p, ok) => Object.entries(p).filter(([n]) => ok(n)).sort((x, y) => y[1] - x[1])[0];
    let mine = 0;
    let top = { score: 0 };
    const n = strokes.length;
    for (let i = 1; i < n; i++) {
      for (let j = i + 1; j <= n; j++) {
        const c = part('jamo', 0, i);
        const v = part('vowel', i, j);
        const t = j < n ? part('jamo', j, n) : null;
        const [[cx, cy], [vx, vy]] = [mid(c.b), mid(v.b)];
        const placed = (name) => (INK_H[name] ? vy > cy : INK_V[name] ? vx > cx : vx > cx || vy > cy);
        if (t && mid(t.b)[1] <= Math.max(cy, v.b.y + v.b.h * 0.5)) continue; // 받침은 아래에
        if (!t === !want.jong) {
          const name = INK_JUNG[want.jung];
          const ps = [c.p[want.cho], placed(name) ? v.p[name] : 0, ...(t ? [t.p[want.jong]] : [])];
          mine = Math.max(mine, Math.min(...ps));
        }
        const bc = best(c.p, (x) => CHO.includes(x));
        const bv = best(v.p, (x) => x !== '?' && placed(x));
        const bt = t ? best(t.p, (x) => JONG.includes(x)) : ['', 1];
        if (!bc || !bv || !bt) continue;
        const score = Math.min(bc[1], bv[1], bt[1]);
        if (score > top.score) top = { score, ch: joinHangul({ cho: bc[0], jung: INK_JUNG.indexOf(bv[0]), jong: bt[0] }) };
      }
    }
    if (mine >= 0.12 && (top.ch === text || mine >= top.score * 0.25)) return { ok: true };
    if (this.byPlace(strokes, text) >= 0.3) return { ok: true };
    return top.score >= 0.8 && mine < 0.03 && top.ch !== text ? { other: top.ch } : { unsure: true };
  },
};
