'use strict';
/*
 * 동네를 오가는 사람들 (COMMUTE에 섞어 쓴다). 등교 때와 하교 때 다른 사람 6명이 정해진 길을 걷는다.
 *  - 가볍게: 한 사람은 여러 자세를 한 물체로 구워(World3D.bakePoses) 한 번에 그리고, WALK_FAR보다 멀면 그리지 않는다.
 *  - 횡단보도에서는 빨간불에 기다렸다가 초록불에 건넌다. 아이나 다른 사람과 마주치면 비켜 간다.
 */
const WALK_FAR = 850; // 이보다 멀면 그리지 않는다 (px)
const WALK_PASS = 34; // 비켜 갈 때의 사이 (px)
const ELDER = { headwear: 'none', hairColor: '#ced4da', bottom: 'track' };
/**
 * pts 길(px), speed 걷는 빠르기, at 처음 있는 곳(길을 따라 px), turn이면 끝에서 되돌아오고 아니면 처음부터 다시.
 * who: 함께 걷는 사람들. side = 옆으로 떨어진 거리(+ 왼쪽), hold = 잡고 있는 팔 { 팔 번호: [x, z] }, item = 손에 든 것
 */
const WALK_GROUPS = {
  school: [
    { pts: [[-30, 1056], [1020, 1056], [1020, 1042], [1020, 848], [1000, 690], [1130, 625], [1250, 590], [1490, 590]], speed: 92, at: 250, who: [{ id: 'kidA', scale: 0.95, look: { hair: 'short', hairColor: '#1b1b1b', top: 'hoodie', topColor: '#51cf66', bottom: 'jeans', shoes: 'sneakers', bag: 'sky' } }] },
    { pts: [[2430, 1056], [2040, 1056], [2040, 1042], [2040, 850], [1985, 838]], speed: 88, at: 60, who: [{ id: 'kidB', scale: 0.95, look: { hair: 'ponytail', hairColor: '#3b2416', top: 'heart', bottom: 'skirt', shoes: 'maryjane', bag: 'yellow' } }] },
    { pts: [[-30, 1066], [2002, 1066], [2002, 1042], [2002, 854], [1980, 853]], speed: 78, at: 820, who: [
      { id: 'mom', adult: true, scale: 1.3, side: -14, hold: { 1: [0, 0.75] }, look: { hair: 'bob', hairColor: '#4a2f20', top: 'cardigan', topColor: '#b197fc', bottom: 'jeans', shoes: 'sandals' } },
      { id: 'tot', scale: 0.78, side: 18, hold: { 0: [0, -1.9] }, look: { hair: 'buns', hairColor: '#4a2f20', top: 'dress', bottom: 'skirt', shoes: 'maryjane' } },
    ] },
    { pts: [[1250, 590], [1130, 625], [1000, 690], [935, 820], [935, 1042], [935, 1070], [2430, 1070]], speed: 104, at: 0, who: [{ id: 'uncle', adult: true, scale: 1.34, item: 'case', look: { hair: 'short', hairColor: '#1b1b1b', top: 'cardigan', topColor: '#495057', bottom: 'jeans', shoes: 'sneakers' } }] },
    { pts: [[430, 1640], [960, 1640], [960, 1130]], speed: 52, at: 120, turn: true, who: [{ id: 'grandma', adult: true, scale: 1.18, item: 'cane', look: { ...ELDER, hair: 'bob', face: 'round', top: 'cardigan', topColor: '#f783ac', shoes: 'sandals' } }] },
  ],
  home: [
    { pts: [[1470, 590], [1250, 590], [1130, 625], [1000, 690], [935, 820], [935, 1042], [935, 1056], [-30, 1056]], speed: 88, at: 90, who: [{ id: 'kidA', scale: 0.95, look: { hair: 'short', hairColor: '#1b1b1b', top: 'hoodie', topColor: '#51cf66', bottom: 'jeans', shoes: 'sneakers', bag: 'sky' } }] },
    { pts: [[1965, 818], [1935, 820], [1935, 1042], [1935, 1056], [2430, 1056]], speed: 84, at: 0, who: [{ id: 'kidB', scale: 0.95, look: { hair: 'ponytail', hairColor: '#3b2416', top: 'heart', bottom: 'skirt', shoes: 'maryjane', bag: 'yellow' } }] },
    { pts: [[2430, 1070], [1025, 1070], [1025, 1042], [1025, 848], [1025, 820], [-30, 820]], speed: 80, at: 500, who: [{ id: 'aunt', adult: true, scale: 1.28, item: 'bag', look: { hair: 'curly', hairColor: '#4a2f20', top: 'heart', topColor: '#ffa94d', bottom: 'leggings', shoes: 'sandals' } }] },
    { pts: [[800, 420], [990, 520], [985, 690], [985, 815]], speed: 70, at: 60, turn: true, who: [
      { id: 'dogMan', adult: true, scale: 1.34, side: 12, hold: { 0: [-0.5, -0.3] }, look: { hair: 'short', hairColor: '#3b2416', headwear: 'cap', top: 'sport', topColor: '#4dabf7', bottom: 'track', shoes: 'sneakers' } },
      { id: 'dog', dog: true, scale: 0.9, side: -20 },
    ] },
    { pts: [[430, 1640], [960, 1640], [960, 1130]], speed: 52, at: 420, turn: true, who: [{ id: 'grandpa', adult: true, scale: 1.22, item: 'cane', look: { ...ELDER, hair: 'short', face: 'round', top: 'cardigan', topColor: '#74b816', shoes: 'sneakers' } }] },
  ],
};

const Walkers = {
  buildWalkers(scene, weather) {
    this.walkers = [];
    this.walkGroups = WALK_GROUPS[this.home ? 'home' : 'school'].map((G0) => {
      const g = { ...G0, leg: 0, d: 0, off: 0, yieldT: 0, waiting: false, rest: 0, step: 0, face: null };
      g.who = G0.who.map((w) => {
        const mesh = w.dog ? bakeWalkDog(w) : bakeWalker(w, weather, this.walkers.length);
        scene.add(mesh);
        const f = { kid: true, adult: !!w.adult, hello: true, id: w.id, side: w.side || 0, x: 0, y: 0, h: Math.max(0, w.scale - 0.95) * 2.6, scale: w.scale, text: LINES.people[w.id + (this.home && w.id.startsWith('kid') ? 'Home' : '')], sayT: 0, sprite: mesh };
        this.walkers.push(f);
        this.friends.push(f);
        return f;
      });
      // 처음 있는 곳까지 옮긴다
      let left = G0.at;
      while (left > this.legLength(g)) {
        left -= this.legLength(g);
        g.leg++;
      }
      g.d = left;
      this.placeGroup(g);
      return g;
    });
    // 발밑 그림자: 모두 한 번에 그린다
    const geo = new THREE.CircleGeometry(0.62, 14);
    geo.rotateX(-Math.PI / 2);
    this.walkShade = new THREE.InstancedMesh(geo, World3D.basic('#495057', { transparent: true, opacity: 0.25, depthWrite: false }), this.walkers.length);
    this.walkShade.frustumCulled = false;
    scene.add(this.walkShade);
  },

  legLength(g) {
    const [a, b] = [g.pts[g.leg], g.pts[g.leg + 1]];
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  },
  placeGroup(g) {
    const [a, b] = [g.pts[g.leg], g.pts[g.leg + 1]];
    const len = this.legLength(g);
    g.dx = (b[0] - a[0]) / len;
    g.dy = (b[1] - a[1]) / len;
    g.x = a[0] + g.dx * g.d;
    g.y = a[1] + g.dy * g.d;
  },
  /** 이번 구간이 횡단보도를 건너는 길이면 그 횡단보도 */
  legCrossing(g) {
    const [a, b] = [g.pts[g.leg], g.pts[g.leg + 1]];
    if ((a[1] - 930) * (b[1] - 930) > 0) return null;
    return this.crosswalks.find((c) => a[0] > c.x && a[0] < c.x + c.w);
  },

  updateWalkers(dt) {
    for (const g of this.walkGroups) {
      if (g.rest > 0) { // 학교나 길 끝으로 들어갔다. 조금 뒤에 다시 나온다
        g.rest -= dt;
        continue;
      }
      const cw = this.legCrossing(g);
      const len = this.legLength(g);
      // 건너기 전에 신호를 본다: 초록불이고, 끝까지 건널 시간이 남았을 때만 간다
      g.waiting = !!cw && g.d < 1 && !(this.isGreen(cw) && SIGNAL_CYCLE - this.phase(cw) > len / g.speed + 0.3);
      const greet = !(cw && g.d >= 1) && g.who.some((f) => f.sayT > 0);
      // 앞에 있는 아이·다른 사람을 비켜 간다
      let want = 0;
      let close = false;
      const look = (x, y, me) => {
        const u = (x - g.x) * g.dx + (y - g.y) * g.dy;
        const v = (x - g.x) * g.dy - (y - g.y) * g.dx;
        const r = WALK_PASS + (g.who.length > 1 ? 16 : 0);
        if (u < -24 || u > 110 || Math.abs(v) > r) return;
        want = v > 0 ? v - r : v + r;
        if (me && u > 0 && u < 62 && Math.abs(v - g.off) < 26) close = true;
      };
      for (const o of this.walkGroups) if (o !== g && !(o.rest > 0)) look(o.x, o.y, false);
      look(this.player.x, this.player.y, true);
      // 아이 바로 앞이면 잠깐 기다려 준다 (횡단보도 위에서는 서지 않는다)
      if (close && !cw && g.yieldT < 1.5) g.yieldT += dt;
      else if (!close) g.yieldT = Math.max(0, g.yieldT - dt);
      const hold = close && !cw && g.yieldT < 1.5;
      const off = g.off + U.clamp(want - g.off, -60 * dt, 60 * dt);
      const hit = (v) => [0, 50, 100].some((u) => u <= len - g.d && g.who.some((f) => {
        const b = footBox(g.x + g.dx * u + g.dy * (f.side + v), g.y + g.dy * u - g.dx * (f.side + v));
        return this.walls.some((w) => U.overlap(b, w));
      }));
      if (Math.abs(off) > 0.5) g.off = hit(off) ? g.off * (1 - Math.min(1, dt * 5)) : off; // 벽 쪽으로는 비키지 않는다
      else g.off = off;
      g.moving = !g.waiting && !greet && !hold;
      if (!g.moving) continue;
      g.d += g.speed * dt;
      g.step += dt * g.speed * 0.085;
      if (g.d >= len) {
        g.d = 0;
        g.leg++;
        if (g.leg >= g.pts.length - 1) {
          g.leg = 0;
          if (g.turn) g.pts = [...g.pts].reverse();
          else g.rest = 5;
        }
      }
      this.placeGroup(g);
    }
  },

  syncWalkers(dt) {
    const mtx = this.walkMtx || (this.walkMtx = new THREE.Matrix4());
    const p = this.player;
    let n = 0;
    for (const g of this.walkGroups) {
      const dir = Math.atan2(g.dx, g.dy);
      if (g.face === null) g.face = dir;
      g.face += Math.atan2(Math.sin(dir - g.face), Math.cos(dir - g.face)) * Math.min(1, dt * 7);
      const sx = Math.cos(g.face);
      const sy = -Math.sin(g.face);
      for (const f of g.who) {
        f.x = g.x + sx * (f.side + g.off);
        f.y = g.y + sy * (f.side + g.off);
        const m = f.sprite;
        m.visible = !(g.rest > 0) && Math.hypot(f.x - p.x, f.y - p.y) < WALK_FAR;
        if (!m.visible) continue;
        // 학교 문이나 길 끝에서는 작아지며 들어가고, 커지며 나온다
        const last = g.leg === g.pts.length - 2 ? this.legLength(g) - g.d : 99;
        m.scale.setScalar(f.scale * (g.turn ? 1 : U.clamp(Math.min(last, g.leg ? 99 : g.d) / 22, 0.05, 1)));
        const hi = f.sayT > 0 && !g.moving;
        const s = g.moving ? Math.sin(g.step * (f.id === 'tot' ? 1.5 : 1)) : 0;
        const k = m.morphTargetInfluences;
        k[0] = Math.max(0, s);
        k[1] = Math.max(0, -s);
        const hand = g.moving && f.id.startsWith('kid') && this.legCrossing(g); // 아이들은 손을 들고 건넌다
        k[2] += ((hand ? 0.9 : hi ? 0.85 + Math.sin(this.t * 12) * 0.15 : 0) - k[2]) * Math.min(1, dt * 10);
        m.position.copy(w3(f.x, f.y, g.moving ? Math.abs(s) * 0.06 : 0));
        m.rotation.y = hi ? Math.atan2(p.x - f.x, p.y - f.y) : g.face;
        this.walkShade.setMatrixAt(n++, mtx.setPosition(w3(f.x, f.y, 0.065)));
      }
    }
    this.walkShade.count = n;
    this.walkShade.instanceMatrix.needsUpdate = true;
  },
};

/** 한 사람: 서 있기 + (왼발 앞, 오른발 앞, 손 흔들기) 모프 */
function bakeWalker(w, weather, i) {
  const look = { headwear: 'none', face: 'none', ...w.look };
  if (weather === 'snow') Object.assign(look, { headwear: 'beanie', top: 'padding', bottom: 'jeans', shoes: 'fur' });
  const a = buildAvatar(look, { noBag: !look.bag });
  const hold = { ...w.hold };
  const box = (w1, h, d, color, x, y, z) => World3D.mesh(new THREE.BoxGeometry(w1, h, d), World3D.mat(color), { x, y, z });
  if (w.item === 'case') a.arms[0].add(box(0.14, 0.42, 0.62, '#8d5524', 0, -0.88, 0));
  if (w.item === 'bag') {
    a.arms[0].add(box(0.26, 0.46, 0.5, '#fff3bf', 0, -0.98, 0), box(0.1, 0.5, 0.1, '#51cf66', 0, -0.7, 0.12), box(0.1, 0.34, 0.1, '#ffa94d', 0.02, -0.72, -0.1));
  }
  if (w.item === 'cane') a.arms[0].add(World3D.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), World3D.mat('#8d5524'), { y: -0.5 - 0.47, z: 0.05 }));
  if (weather === 'rain') {
    const arm = hold[1] ? 0 : 1; // 손을 잡지 않은 쪽 손으로 든다
    if (w.id !== 'tot') { // 꼬마는 엄마 우산을 함께 쓴다
      const u = holdUmbrella(a, ['#ff8fab', '#74c0fc', '#ffd43b', '#b197fc', '#63e6be'][i % 5], false);
      if (arm === 0) {
        u.position.x *= -1;
        u.rotation.z *= -1;
      }
      hold[arm] = [-1.35, arm ? 0.14 : -0.14];
    }
  }
  const pose = (k, wave) => () => {
    a.legs.forEach((l, n) => { l.rotation.x = k * (n ? -1 : 1) * 0.62; });
    a.arms.forEach((m, n) => {
      const h = hold[n];
      m.rotation.set(h ? h[0] : -k * (n ? -1 : 1) * (w.item && !n ? 0.15 : 0.5), 0, h ? h[1] : n ? 0.14 : -0.14);
    });
    const free = [0, 1].find((n) => !hold[n] && !(w.item && !n));
    if (wave && free !== undefined) a.arms[free].rotation.set(0, 0, free ? 2.5 : -2.5);
  };
  const m = World3D.bakePoses(a.root, [pose(0), pose(1), pose(-1), pose(0, true)]);
  m.scale.setScalar(w.scale);
  return m;
}

/** 산책하는 강아지: 꼬리를 흔들며 깡충거린다. 줄은 주인(왼쪽) 손까지 */
function bakeWalkDog(w) {
  const d = buildPuppy();
  const tail = d.root.children[d.root.children.length - 1];
  const leash = World3D.mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.35, 5), World3D.mat('#e03131'), { x: 0.5, y: 1.2, z: 0.3 });
  leash.rotation.z = -1.0;
  d.root.add(leash);
  const pose = (k, up) => () => {
    tail.rotation.z = k * 0.6;
    d.root.position.y = up;
  };
  const m = World3D.bakePoses(d.root, [pose(0, 0), pose(1, 0.12), pose(-1, 0.12), pose(1, 0.3)]);
  m.scale.setScalar(w.scale);
  return m;
}
