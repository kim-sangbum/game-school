'use strict';
/*
 * 반복 없는 문제 (plan.md v1.7): 마친 수업에서 나온 문제를 save.used에 { 종류: [문제 이름, 나온 순서대로] }로 기억한다.
 * 아직 안 나온 것부터 고르고, 다 나왔으면 가장 오래전에 나온 것부터 다시 낸다.
 * 지나간 날 다시 하기(G.replay)는 거꾸로 이미 나온 문제에서 고른다. 앞으로 나올 문제를 미리 쓰지 않는다.
 * 고른 것은 now에만 적어 두고 수업을 마칠 때(commit) 저장하므로, 도중에 나가면 나온 것으로 치지 않는다.
 */
const Fresh = {
  now: new Map(), // 이번 수업에서 고른 것: 종류 → Set(문제 이름)
  begin() {
    this.now.clear();
  },
  note(kind, key) {
    if (!this.now.has(kind)) this.now.set(kind, new Set());
    this.now.get(kind).add(key);
  },
  /** 지금 내기 좋은 문제인지: 평소에는 안 나온 것, 다시 하기에서는 나온 것 */
  fits(kind, key) {
    return (G.save.used[kind] || []).includes(key) === !!G.replay;
  },
  /** 정해진 목록에서 n개 */
  pick(kind, list, n, keyOf = String) {
    const used = new Map((G.save.used[kind] || []).map((k, i) => [k, i]));
    const now = this.now.get(kind);
    const age = (x) => {
      const k = keyOf(x);
      if (now && now.has(k)) return Infinity;
      if (G.replay) return used.has(k) ? 0 : 1;
      return used.has(k) ? used.get(k) : -1;
    };
    const out = U.shuffle(list).map((x) => [age(x), x]).sort((a, b) => (a[0] === b[0] ? 0 : a[0] - b[0])).slice(0, n).map(([, x]) => x);
    for (const x of out) this.note(kind, keyOf(x));
    return out;
  },
  /** 그때그때 만드는 문제: 안 나온 것이 나올 때까지 다시 만든다 */
  make(kind, fn, keyOf = String) {
    const used = new Set(G.save.used[kind] || []);
    const now = this.now.get(kind);
    let x;
    for (let i = 0; i < (G.replay ? 400 : 80); i++) {
      x = fn();
      const k = keyOf(x);
      if (used.has(k) === !!G.replay && !(now && now.has(k))) break;
    }
    this.note(kind, keyOf(x));
    return x;
  },
  /** 수업을 마쳤을 때 (저장은 부르는 쪽에서 Store.persist) */
  commit() {
    for (const [kind, keys] of this.now) {
      // 다시 하기: 순서는 그대로 두고, 어쩌다 나온 새 문제만 더한다
      if (G.replay) G.save.used[kind] = [...new Set([...(G.save.used[kind] || []), ...keys])];
      else G.save.used[kind] = [...(G.save.used[kind] || []).filter((k) => !keys.has(k)), ...keys];
    }
    this.now.clear();
  },
};
