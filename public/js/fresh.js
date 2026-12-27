'use strict';
/*
 * 반복 없는 문제 (plan.md v1.7): 마친 수업에서 나온 문제를 save.used에 { 종류: [문제 이름, 나온 순서대로] }로 기억한다.
 * 아직 안 나온 것부터 고르고, 다 나왔으면 가장 오래전에 나온 것부터 다시 낸다.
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
  isNew(kind, key) {
    return !(G.save.used[kind] || []).includes(key);
  },
  /** 정해진 목록에서 n개 */
  pick(kind, list, n, keyOf = String) {
    const used = new Map((G.save.used[kind] || []).map((k, i) => [k, i]));
    const now = this.now.get(kind);
    const age = (x) => {
      const k = keyOf(x);
      return now && now.has(k) ? Infinity : used.has(k) ? used.get(k) : -1;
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
    for (let i = 0; i < 80; i++) {
      x = fn();
      const k = keyOf(x);
      if (!used.has(k) && !(now && now.has(k))) break;
    }
    this.note(kind, keyOf(x));
    return x;
  },
  /** 수업을 마쳤을 때 (저장은 부르는 쪽에서 Store.persist) */
  commit() {
    for (const [kind, keys] of this.now) G.save.used[kind] = [...(G.save.used[kind] || []).filter((k) => !keys.has(k)), ...keys];
    this.now.clear();
  },
};
