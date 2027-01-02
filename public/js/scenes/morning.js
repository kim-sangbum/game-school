'use strict';
/*
 * MORNING (아침에 일어나기, plan.md v1.18): 일어나기 → 이불 정리 → 아침밥(js/breakfast.js) → 화장실 → 세수 → 이 닦기 → PREP.
 * 앞의 둘은 PREP의 3D 내 방을 같이 쓰고, 아침밥부터는 2D로 크게 그린다. 어느 단계에서나 하나 또는 모두를 넘길 수 있다.
 *  - this.i: 지금 하는 일(MORNING_TASKS 차례), this.ph: 그 안의 작은 단계, this.rest: 다 하고 칭찬받는 시간
 *  - 문지르기는 this.spots(자리마다 v 0→1), 끌기는 this.pull(k 0→1)
 */
const MORNING_TASKS = [
  { id: 'wake', icon: '⏰', bit: 1 },
  { id: 'bed', icon: '🛏️', bit: 2 },
  { id: 'meal', icon: '🥣', bit: 256 }, // 보너스(다섯 가지)에는 들지 않는다
  { id: 'toilet', icon: '🚽', bit: 4 },
  { id: 'face', icon: '🧼', bit: 8 },
  { id: 'teeth', icon: '🦷', bit: 16 },
];
const MORNING_POINT = 2;
const MORNING_ALL = 5;
const BED_X = -5.3;
const FACE_BOX = { x: 410, y: 116, w: 460, h: 480 };
const TEETH_BOX = { x: 640, y: 360, rx: 330, ry: 196 };

/** 아침 점수와 어디까지 했는지 (하루 단위, 저장) */
const Morning = {
  sync() {
    const sv = G.save;
    if (sv.morningDay !== sv.day) Object.assign(sv, { morningDay: sv.day, morningAt: 0, morningBits: 0 });
  },
  /** 오늘 아침을 하나라도 지났다 */
  begun() {
    this.sync();
    return G.save.morningAt > 0;
  },
  has(bit) {
    this.sync();
    return !!(G.save.morningBits & bit);
  },
  /** 아침 일 하나를 해냈다: 하루 한 번만 점수와 기분이 오른다 */
  reward(bit, x, y) {
    if (this.has(bit)) return false;
    G.save.morningBits |= bit;
    Mood.add(2);
    addPoints(MORNING_POINT, x, y);
    return true;
  },
  /** 아침을 시작하거나 이어 한다 */
  go() {
    this.sync();
    goto(G.save.morningAt < MORNING_TASKS.length ? 'MORNING' : 'PREP');
  },
};
// 등교준비의 점수 자리 (나머지 비트는 MORNING_TASKS)
const MORNING_BIT = { note: 32, dress: 64, bag: 128 };

Scenes.MORNING = {
  pausable: true,
  guideLive: true,
  morningClock: true,
  ...BreakfastTime,
  buildRoom: Scenes.PREP.buildRoom,
  buildBag: Scenes.PREP.buildBag,
  poseBlanket: Scenes.PREP.poseBlanket,

  enter() {
    Morning.sync();
    this.day = G.save.day;
    this.kidPic = null;
    this.t = 0;
    this.rest = 0;
    this.idle = 0; // 아무것도 안 한 시간 (손가락 그림으로 알려 준다)
    this.hold = null;
    this.ringT = 0;
    this.stars = [];
    this.wallArt = null;
    this.i = Math.min(G.save.morningAt, MORNING_TASKS.length - 1);
    if (this.i < 2) this.openRoom();
    this.begin();
    Guide.first('morning', () => {
      Guide.first('clock', () => {
        if (this.i === 0) showToast(`${Mood.face()} ${Mood.reason(this.day)}`);
        if (this.task === 'meal') Guide.first('breakfast', () => {});
      });
    });
  },
  guideId() {
    return this.task === 'meal' ? 'breakfast' : 'morning';
  },
  get task() {
    return MORNING_TASKS[this.i].id;
  },
  say(key) {
    this.msg = LINES.morning[key];
  },

  // ───────── 단계 ─────────
  begin() {
    this.rest = 0;
    this.hold = null;
    this.spots = null;
    this.pull = null;
    const first = { wake: 'alarm', bed: 'blanket', meal: 'table', toilet: 'door', face: 'foam', teeth: 'brush' }[this.task];
    if (this.task === 'bed') this.standUp();
    if (this.i >= 2 && this.three) this.closeRoom();
    if (this.task === 'face') this.takeFace(0.5);
    this.phase(first);
    if (this.task === 'meal' && !G.guide && Guide.seen('clock')) Guide.first('breakfast', () => {});
  },
  phase(ph) {
    this.ph = ph;
    this.pt = 0;
    this.idle = 0;
    this.hold = null;
    this.spots = null;
    this.pull = null;
    const rows = (list, need, r) => (this.spots = list.map(([x, y]) => ({ x, y, r, need, v: 0 })));
    const hands = [[530, 330], [600, 400], [680, 400], [750, 330], [640, 320]];
    const face = [[552, 345], [728, 345], [566, 432], [714, 432], [640, 370], [640, 462]];
    if (ph === 'rub') rows([[0, 0], [0, 0]], 260, 78);
    else if (['blanket', 'pillow', 'stretch', 'pour', 'dip', 'peel'].includes(ph)) this.pull = { k: 0 };
    else if (ph === 'eat') {
      this.repaint();
      Greet.start('eat', () => { this.idle = 0; });
    }
    else if (ph === 'spread') rows(SPREAD_SPOTS, 230, 80);
    else if (ph === 'soap') rows(hands, 200, 74);
    else if (ph === 'handrinse') rows(hands, 130, 80);
    else if (ph === 'foam') rows(face, 200, 74);
    else if (ph === 'facerinse') rows(face, 130, 80);
    else if (ph === 'brush') {
      const list = [];
      for (const y of [270, 450]) for (const x of [450, 576, 704, 830]) list.push([x, y]);
      rows(list, 190, 72);
    }
    const line = { pee: 'pee', alarm: 'alarm', rub: 'rub', stretch: 'stretch', blanket: 'blanket', pillow: 'pillow', door: 'door', flush: 'flush', soap: 'soap', handrinse: 'rinse', foam: 'foam', facerinse: 'rinseFace', brush: 'brush', gargle: 'gargle', table: 'table', jam: 'jam', spread: 'spread', pour: 'pour', dip: 'dip', peel: 'peel', blow: 'blow', eat: 'eat' }[ph];
    if (line) this.say(line);
  },
  /** 작은 단계를 마쳤다 */
  next() {
    const to = { alarm: 'rub', rub: 'stretch', stretch: 'rise', blanket: 'pillow', door: 'pee', pee: 'flush', flush: 'flow', flow: 'soap', soap: 'handrinse', foam: 'facerinse', brush: 'gargle', gargle: 'spit', spread: 'eat', pour: 'pouring', pouring: 'eat', dip: 'eat', peel: 'eat', blow: 'eat' }[this.ph];
    if (to) {
      Sfx.good();
      this.phase(to);
    } else this.finish();
  },
  finish() {
    this.ph = 'done';
    this.spots = this.pull = this.hold = null;
    this.rest = 1.9;
    this.say(this.task);
    if (this.task === 'face') this.takeFace(1);
    Morning.reward(MORNING_TASKS[this.i].bit, 640, 250);
    G.save.morningAt = this.i + 1;
    Store.persist();
    this.sparkle();
    Sfx.good();
    if (this.i === MORNING_TASKS.length - 1 && (G.save.morningBits & 31) === 31) {
      // 다섯 가지를 모두 했다 (이 닦기 점수를 이미 받은 날에는 여기까지 다시 오지 않는다)
      this.rest = 4;
      this.bonus = 1.6;
    }
  },
  /** 한 가지를 마치면 인사하고 다음으로 (일어난 뒤, 아침을 먹은 뒤) */
  greetOn() {
    const id = { wake: 'wake', meal: 'ate' }[this.task];
    if (!id || !Greet.start(id, () => this.advance())) {
      this.advance();
      return;
    }
    this.react = null;
    this.say(this.task);
  },
  /** 넘기기: 점수가 없고, 아침밥이 아니면 시계가 조금 간다 */
  skipOne() {
    if (this.ph === 'eat' && this.left < MEAL_BITES) {
      this.ph = 'done'; // 먹다가 그만둬도 인사는 한다
      this.hold = null;
      this.greetOn();
      return;
    }
    if (this.task === 'meal') showToast(LINES.morning.noMeal);
    else SchoolClock.skip(1);
    this.advance();
  },
  /** 다음 일로 */
  advance() {
    G.save.morningAt = Math.max(G.save.morningAt, this.i + 1);
    Store.persist();
    if (this.i + 1 >= MORNING_TASKS.length) {
      goto('PREP');
      return;
    }
    this.i++;
    this.begin();
  },
  skipAll() {
    SchoolClock.skip(MORNING_TASKS.slice(this.i).filter((m) => m.id !== 'meal').length);
    G.save.morningAt = MORNING_TASKS.length;
    Store.persist();
    goto('PREP');
  },
  sparkle() {
    for (let i = 0; i < 9; i++) this.stars.push({ x: 420 + Math.random() * 440, y: 180 + Math.random() * 330, t: -i * 0.08 });
  },

  // ───────── 3D 내 방 ─────────
  openRoom() {
    this.rain = [];
    this.buildRoom();
    this.noteGlow.visible = false;
    this.three.scene.remove(this.avatar.root);
    this.avatar = buildAvatar(G.save.avatar.look, { pajama: true, noBag: true });
    this.three.scene.add(this.avatar.root);
    if (this.i === 0) {
      this.avatar.root.position.set(BED_X, 1.5, -2);
      this.avatar.root.rotation.x = -Math.PI / 2;
      this.poseBlanket(1, 1);
      this.openEyes(0.12);
      this.puppy.root.position.set(-2.9, 0, -1.4);
      this.puppy.root.rotation.y = -1.2;
    }
    this.aimRoom(1);
  },
  closeRoom() {
    World3D.dispose(this.three);
    this.three = null;
    this.avatar = this.puppy = null;
  },
  /** 눈을 뜬 만큼 0~1 */
  openEyes(k, av = this.avatar) {
    av.head.traverse((o) => {
      if (o.name === 'eye') o.scale.y = k;
      else if (o.name === 'shine') o.visible = k > 0.8;
    });
  },
  /** 이불 정리 자리: 아이는 침대 옆에 서고, 이불은 구겨지고 베개는 떨어져 있다 */
  standUp() {
    const r = this.avatar.root;
    r.position.set(-2.2, 0, -0.4);
    r.rotation.set(0, -1.2, 0);
    for (const a of this.avatar.arms) a.rotation.z = 0;
    this.openEyes(0.6);
    this.poseBlanket(0);
    this.posePillow(0);
  },
  posePillow(k) {
    this.pillow.position.set(U.lerp(-3.1, BED_X, k), U.lerp(0.25, 1.15, k) + Math.sin(k * Math.PI) * 0.9, U.lerp(0.6, -4.1, k));
    this.pillow.rotation.y = (1 - k) * 0.6;
  },
  aimRoom(k) {
    const [p, l] = this.i === 0
      ? this.ph === 'rise' || this.ph === 'done' ? [[-0.2, 4.2, 6.4], [-3.4, 1.3, -1.6]] : [[-4.5, 5, -1.3], [-4.9, 1.6, -4.15]]
      : [[-1.9, 5.8, 5.2], [-3.9, 0.2, -1.7]];
    const cam = this.three.camera;
    if (!this.look) this.look = new THREE.Vector3(...l);
    cam.position.lerp(new THREE.Vector3(...p), k);
    this.look.lerp(new THREE.Vector3(...l), k);
    cam.lookAt(this.look);
  },
  hud(x, y, z) {
    return World3D.toHud(new THREE.Vector3(x, y, z), this.three.camera) || { x: 640, y: 360 };
  },
  /** 끌기: 시작 → 끝 (HUD 좌표) */
  track() {
    if (this.ph === 'stretch') return [{ x: 900, y: 480 }, { x: 900, y: 250 }];
    if (MEAL_TRACK[this.ph]) return MEAL_TRACK[this.ph];
    if (this.ph === 'blanket') return [this.hud(-4.7, 1.3, -0.5), this.hud(-4.7, 1.3, -3.2)];
    return [this.hud(-3.1, 0.4, 0.6), this.hud(BED_X, 1.3, -4.1)];
  },
  handle() {
    const [a, b] = this.track();
    return { x: U.lerp(a.x, b.x, this.pull.k), y: U.lerp(a.y, b.y, this.pull.k) };
  },

  // ───────── 진행 ─────────
  update(dt) {
    this.t += dt;
    this.pt += dt;
    this.idle += dt;
    Greet.update(dt);
    if (this.rest <= 0 && !Greet.cur) SchoolClock.tick(dt);
    if (this.task === 'meal') this.updateMeal(dt);
    for (const s of this.stars) s.t += dt;
    this.stars = this.stars.filter((s) => s.t < 1);
    if (this.three) this.updateRoom(dt);
    if (this.bonus > 0) {
      this.bonus -= dt;
      if (this.bonus <= 0) {
        addPoints(MORNING_ALL, 640, 250);
        this.sparkle();
        this.say('all');
      }
    }
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.greetOn();
      return;
    }
    if (this.ph === 'alarm' && dt > 0) {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = 1.1;
        for (let i = 0; i < 4; i++) Sfx.tone(i % 2 ? 880 : 1100, 0.09, 'square', 0.025, i * 0.11);
      }
    } else if (this.ph === 'pee') {
      this.ringT -= dt;
      if (this.ringT <= 0 && this.pt > 0.4 && this.pt < 2.6) {
        this.ringT = 0.07;
        Sfx.tone(1500 + Math.random() * 900, 0.09, 'sine', 0.014);
      }
      if (this.pt > 3.2) this.next();
    } else if (this.ph === 'flow' && this.pt > 1.5) this.next();
    else if (this.ph === 'spit' && this.pt > 1.8) this.next();
    else if (this.ph === 'rise' && this.pt > 1.9) this.next();
  },
  updateRoom(dt) {
    this.aimRoom(Math.min(1, dt * 4));
    this.avatar.update(dt, false);
    this.puppy.update(dt, false);
    for (const d of this.rain) {
      d.position.y -= dt * (Day.weather(this.day) === 'snow' ? 0.6 : 2.4);
      if (d.position.y < 2.6) d.position.y = 4.6;
    }
    const { root, arms } = this.avatar;
    if (this.ph === 'rub') this.openEyes(0.12 + ((this.spots[0].v + this.spots[1].v) / 2) * 0.48);
    else if (this.ph === 'stretch') arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * this.pull.k * 2.6; });
    else if (this.ph === 'rise') {
      // 이불을 걷고 침대 옆으로 폴짝
      const k = U.clamp((this.pt - 0.3) / 1.2, 0, 1);
      const e = k * k * (3 - 2 * k);
      root.position.set(U.lerp(BED_X, -2.4, e), U.lerp(1.5, 0, e) + Math.sin(e * Math.PI) * 0.9, U.lerp(-2, -0.6, e));
      root.rotation.set((-Math.PI / 2) * (1 - e), 0.4 * e, 0);
      arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * (1 - e) * 2.6; });
      this.poseBlanket(1 - e, 1 - e);
    } else if (this.ph === 'blanket') this.poseBlanket(this.pull.k);
    else if (this.ph === 'pillow') this.posePillow(this.pull.k);
    if (this.ph === 'done') root.position.y = Greet.cur ? 0 : Math.abs(Math.sin(this.t * 7)) * 0.25;
    Greet.pose(this.avatar);
    if (this.ph === 'rub') {
      const c = this.avatar.head.getWorldPosition(new THREE.Vector3());
      this.spots.forEach((s, i) => Object.assign(s, this.hud(c.x + (i ? 0.27 : -0.27), c.y + 0.45, c.z)));
    }
  },

  // ───────── 입력 ─────────
  onDown(p) {
    if (this.rest > 0 || this.hold || Greet.cur) return;
    if (this.ph === 'eat') {
      this.mealDown(p);
      return;
    }
    if (this.pull) {
      const h = this.handle();
      if (Math.hypot(p.x - h.x, p.y - h.y) > 130) return;
      this.hold = { id: p.id, x: p.x, y: p.y, k: this.pull.k, sx: p.x, sy: p.y };
      Sfx.tap();
    } else if (this.spots) {
      this.hold = { id: p.id, x: p.x, y: p.y };
      if (this.ph === 'spread') this.smear(p, p);
      this.scrub(p, 70); // 톡톡 눌러도 된다
    }
  },
  onMove(p) {
    const h = this.hold;
    if (!h || h.id !== p.id) return;
    if (this.ph === 'eat') {
      this.mealMove(p);
      return;
    }
    if (this.pull) {
      const [a, b] = this.track();
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const moved = ((p.x - h.sx) * dx + (p.y - h.sy) * dy) / (dx * dx + dy * dy);
      this.pull.k = U.clamp(h.k + moved, 0, 1);
      this.idle = 0;
      if (this.pull.k >= 0.96) {
        this.pull.k = 1;
        if (this.three) this.updateRoom(0);
        this.next();
      }
      return;
    }
    if (!this.spots) return;
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (this.ph === 'spread') this.smear(h, p);
    h.x = p.x;
    h.y = p.y;
    this.scrub(p, Math.min(d, 120));
  },
  onUp(p) {
    if (!this.hold || this.hold.id !== p.id) return;
    if (this.ph === 'eat') this.mealUp();
    this.hold = null;
  },
  onPause() {
    this.hold = null;
  },
  /** p 둘레를 d만큼 문질렀다 */
  scrub(p, d) {
    let hit = false;
    for (const s of this.spots) {
      if (s.v >= 1 || Math.hypot(p.x - s.x, p.y - s.y) > s.r) continue;
      s.v = Math.min(1, s.v + d / s.need);
      hit = true;
      if (s.v >= 1) Sfx.tone(700 + Math.random() * 300, 0.1, 'sine', 0.06);
    }
    if (!hit) return;
    this.idle = 0;
    if (this.t - (this.scrubT || 0) > 0.12) {
      this.scrubT = this.t;
      Sfx.tone(this.ph === 'brush' ? 1900 : 380 + Math.random() * 160, 0.05, 'triangle', 0.03);
    }
    if (this.spots.every((s) => s.v >= 1)) this.next();
  },

  // ───────── 그리기 ─────────
  render() {
    if (this.task === 'meal') this.drawMeal();
    else if (this.i >= 2) {
      this.drawBath();
      if (this.task === 'toilet') this.drawToilet();
      else if (this.task === 'face') this.drawFace();
      else this.drawTeeth();
    } else this.drawBedHud();
    for (const s of this.stars) if (s.t > 0) D.emoji('✨', s.x, s.y - s.t * 30, 64 * Math.sin(s.t * Math.PI) + 4);
    this.drawSteps();
    D.msgBar(this.msg, 20, 650);
    if (this.task === 'meal') Greet.draw({ kid: this.mouth && { x: this.mouth.x + 190, y: this.mouth.y + 6 }, who: { x: 330, y: 400 }, icon: '👩🏻' });
    else if (this.three && Greet.cur) {
      const { x, z } = this.avatar.root.position;
      const head = this.hud(x, 3.3, z);
      Greet.draw({ kid: head, who: { x: head.x + 330, y: head.y + 110 }, icon: '👩🏻' });
    }
    if (this.rest <= 0 && !G.guide && !Greet.cur) {
      D.button({ id: 'skip-one', x: 800, y: 622, w: 220, h: 80, label: this.task !== 'meal' ? '이것만 넘기기' : this.ph === 'eat' ? '그만 먹을래요' : '안 먹을래요', size: 28, onTap: () => this.skipOne() });
      D.button({ id: 'skip-all', x: 1036, y: 622, w: 228, h: 80, label: '모두 넘기기 ⏭️', size: 28, onTap: () => this.skipAll() });
    }
  },
  drawSteps() {
    MORNING_TASKS.forEach((m, i) => {
      const x = 582 + i * 98;
      const done = Morning.has(m.bit);
      const cur = i === this.i;
      D.circle(x, 52, 38, cur ? '#ffe066' : done ? '#95d5b2' : '#ffffff', '#2b2d42', cur ? 5 : 3);
      D.emoji(m.icon, x, 54, 42);
      if (done) D.text('✔', x + 28, 80, { size: 30, color: '#2b8a3e', outline: '#ffffff' });
    });
  },
  /** 한동안 가만히 있으면 손가락으로 알려 준다 */
  drawHand(x, y, dx = 0, dy = 0) {
    if (this.idle < 2 || this.hold || G.guide) return;
    const k = (this.t % 1.6) / 1.6;
    D.emoji('👆', x + dx * k + 18, y + dy * k + 46, 76);
  },
  rubHint(wide = 60) {
    const s = this.spots && this.spots.find((o) => o.v < 1);
    if (s) this.drawHand(s.x + Math.sin(this.t * 7) * wide * 0.5, s.y);
  },

  drawBedHud() {
    if (this.ph === 'alarm') {
      const a = Math.sin(this.t * 34) * (this.t % 1.1 < 0.6 ? 0.14 : 0.02);
      ctx.save();
      ctx.translate(960, 350);
      ctx.rotate(a);
      D.circle(0, 0, 128, '#fff3bf', '#f59f00', 5);
      D.emoji('⏰', 0, 4, 170);
      ctx.restore();
      if (this.t % 1.1 < 0.6) D.text('따르릉!', 960, 196, { size: 48, color: '#e8590c', outline: '#ffffff' });
      G.buttons.push({ x: 820, y: 210, w: 280, h: 280, key: 'alarm', onTap: () => this.next() });
      this.drawHand(960, 390);
      D.text('Z z z', this.hud(BED_X + 1, 2.6, -4.3).x, 200 + Math.sin(this.t * 2) * 10, { size: 46, color: '#5f3dc4', outline: '#ffffff' });
    } else if (this.ph === 'rub') {
      for (const s of this.spots) {
        D.circle(s.x, s.y, 56, 'rgba(255,224,102,0.28)', s.v >= 1 ? '#40c057' : '#f59f00', 5);
        if (s.v >= 1) D.text('✔', s.x, s.y - 62, { size: 42, color: '#2b8a3e', outline: '#ffffff' });
      }
      if (this.hold) D.emoji('✊', this.hold.x, this.hold.y, 90);
      this.rubHint(90);
    } else if (this.pull) this.drawPull();
  },
  drawPull() {
    const [a, b] = this.track();
    const h = this.handle();
    ctx.save();
    ctx.setLineDash([16, 14]);
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
    D.circle(b.x, b.y, 34 + Math.sin(this.t * 5) * 4, 'rgba(255,224,102,0.5)', '#f59f00', 4);
    D.circle(h.x, h.y, 54, '#ffffff', '#ff9f1c', 6);
    D.emoji(this.ph === 'stretch' ? '🙌' : '✋', h.x, h.y + 2, 62);
    if (this.ph === 'stretch') D.text('쭉~!', b.x, b.y - 66, { size: 44, color: '#e8590c', outline: '#ffffff' });
    this.drawHand(a.x, a.y, b.x - a.x, b.y - a.y);
  },

  // ── 화장실 ──
  drawBath() {
    fillScreen('#e3fafc');
    const left = -view.ox / view.scale;
    const right = W - left;
    ctx.strokeStyle = '#c5f0f4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = Math.floor(left / 92) * 92; x < right; x += 92) { ctx.moveTo(x, -400); ctx.lineTo(x, 560); }
    for (let y = -354; y < 560; y += 92) { ctx.moveTo(left, y); ctx.lineTo(right, y); }
    ctx.stroke();
    ctx.fillStyle = '#99d5dd';
    ctx.fillRect(left, 560, right - left, 800);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left, 552, right - left, 12);
  },
  drawToilet() {
    if (this.ph === 'door' || this.ph === 'pee') {
      const busy = this.ph === 'pee';
      D.rr(466, 126, 348, 440, 14, '#a9743f');
      D.rr(488, 148, 304, 418, 8, '#d8a066', '#8a5a2b', 4);
      for (const y of [176, 380]) D.rr(524, y, 232, 160, 10, null, '#b98046', 5);
      D.circle(760, 362, 17, '#ffd43b', '#8a5a2b', 4);
      D.rr(552, 212, 176, 86, 18, busy ? '#ff8787' : '#ffffff', '#2b2d42', 4);
      D.text(busy ? '사용 중' : '🚻 화장실', 640, 257, { size: 32, color: busy ? '#ffffff' : '#2b2d42' });
      if (busy) {
        if (this.pt > 0.4 && this.pt < 2.9) {
          D.text('쉬~', 890 + Math.sin(this.t * 3) * 8, 250, { size: 62, color: '#1c7ed6', outline: '#ffffff' });
          ['🎵', '🎶'].forEach((e, i) => D.emoji(e, 380 - i * 70, 330 - ((this.pt * 50 + i * 60) % 150), 54));
        }
      } else {
        G.buttons.push({ x: 466, y: 126, w: 348, h: 440, key: 'door', onTap: () => this.next() });
        this.drawHand(740, 372);
      }
    } else if (this.ph === 'flush' || this.ph === 'flow') {
      // 뚜껑을 덮은 변기: 물통의 단추를 누른다
      D.rr(480, 140, 320, 190, 24, '#ffffff', '#adb5bd', 5);
      const press = this.ph === 'flow' ? 5 : 0;
      D.circle(640, 232 + press, 58, '#4dabf7', '#1864ab', 6);
      D.emoji('💧', 640, 234 + press, 62);
      D.rr(560, 480, 160, 96, 18, '#f1f3f5', '#adb5bd', 5);
      ctx.beginPath();
      ctx.ellipse(640, 410, 190, 98, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 5;
      ctx.stroke();
      if (this.ph !== 'flow') {
        ctx.beginPath();
        ctx.ellipse(640, 404, 158, 74, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#dee2e6';
        ctx.stroke();
      }
      if (this.ph === 'flow') {
        ctx.strokeStyle = '#4dabf7';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(640, 410, 140 - i * 42, 66 - i * 20, 0, this.t * 7 + i, this.t * 7 + i + 3.4);
          ctx.stroke();
        }
        D.text('쏴아~', 900, 330, { size: 58, color: '#1c7ed6', outline: '#ffffff' });
      } else {
        G.buttons.push({ x: 480, y: 130, w: 320, h: 380, key: 'flush', onTap: () => { this.next(); for (let i = 0; i < 12; i++) Sfx.tone(700 - i * 40, 0.14, 'triangle', 0.03, i * 0.1); } });
        this.drawHand(640, 262);
      }
    } else this.drawHands();
  },
  drawHands() {
    // 세면대와 수도꼭지
    D.rr(330, 440, 620, 150, 60, '#ffffff', '#adb5bd', 5);
    D.rr(612, 116, 56, 86, 16, '#ced4da', '#868e96', 4);
    const water = this.ph === 'handrinse';
    if (water) {
      ctx.fillStyle = 'rgba(77,171,247,0.55)';
      ctx.fillRect(618 + Math.sin(this.t * 30) * 2, 200, 44, 290);
    }
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(640 + s * 76, 372);
      ctx.scale(s, 1);
      ctx.rotate(0.12);
      D.rr(-58, 60, 92, 150, 34, '#a5d8ff', '#2b2d42', 3); // 잠옷 소매
      for (let i = 0; i < 4; i++) D.rr(-62 + i * 28, -128 + Math.abs(i - 1.4) * 14, 27, 110, 14, SKIN3, '#d9a878', 3);
      D.rr(38, -44, 30, 92, 15, SKIN3, '#d9a878', 3);
      D.rr(-62, -46, 114, 124, 36, SKIN3, '#d9a878', 3);
      ctx.restore();
    }
    this.drawFoam(water || this.ph === 'done', 58);
    if (this.ph === 'done') return;
    this.drawTool(water ? '💧' : '🧼');
    this.rubHint();
  },
  /** 거품: 내는 중에는 v만큼 생기고, 헹구는 중에는 v만큼 없어진다 */
  drawFoam(rinse, size) {
    if (!this.spots) return;
    this.spots.forEach((s, n) => {
      const k = rinse ? 1 - s.v : s.v;
      if (!k) D.circle(s.x, s.y, 15 + Math.sin(this.t * 5 + n) * 3, 'rgba(255,255,255,0.55)', '#74c0fc', 3);
      else {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + n;
          D.circle(s.x + Math.cos(a) * size * 0.6, s.y + Math.sin(a) * size * 0.52, size * (0.4 + (i % 3) * 0.1) * k, 'rgba(255,255,255,0.93)', '#bde0fe', 2);
        }
        D.circle(s.x - size * 0.2, s.y - size * 0.2, size * 0.14 * k, '#d0ebff');
      }
    });
  },
  drawTool(icon) {
    if (this.hold) D.emoji(icon, this.hold.x, this.hold.y, 84);
    else D.emoji(icon, 1060, 400 + Math.sin(this.t * 3) * 6, 120);
  },

  /** 잠옷 입은 얼굴을 찍어 둔다 (eye: 눈을 뜬 만큼) */
  takeFace(eye) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d0ebff');
    World3D.addLights(scene, { sun: [1, 2.6, 10], intensity: 1.9 }).castShadow = false;
    const av = buildAvatar(G.save.avatar.look, { pajama: true, noBag: true });
    this.openEyes(eye, av);
    scene.add(av.root);
    const { w, h } = FACE_BOX;
    const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 50);
    cam.position.set(0, 2.05, 0.9 / Math.tan((10 * Math.PI) / 180));
    cam.lookAt(0, 2.05, 0);
    const el = World3D.ok ? World3D.renderer.domElement : { width: w, height: h };
    const k = Math.min(1.6, el.width / w, el.height / h);
    this.facePic = World3D.snapshot(scene, cam, Math.round(w * k), Math.round(h * k));
    World3D.dispose({ scene });
  },
  drawFace() {
    const f = FACE_BOX;
    // 거울 속 내 얼굴
    D.rr(f.x - 16, f.y - 12, f.w + 32, f.h + 20, 40, '#ffffff', '#74c0fc', 6);
    ctx.save();
    D.path(f.x, f.y, f.w, f.h - 8, 28);
    ctx.clip();
    if (this.facePic) ctx.drawImage(this.facePic, f.x, f.y, f.w, f.h);
    ctx.restore();
    const rinse = this.ph === 'facerinse';
    this.drawFoam(rinse, 54);
    if (!this.spots) return;
    this.drawTool(rinse ? '💧' : '🧼');
    this.rubHint();
  },

  // ── 이 닦기 ──
  drawTeeth() {
    const m = TEETH_BOX;
    const spit = this.ph === 'spit';
    D.rr(230, 116, 820, 490, 120, SKIN3, '#e5b88f', 5);
    for (const s of [-1, 1]) D.circle(640 + s * 372, 330, 30, '#ffb3c6');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8a1c1c';
    ctx.fill();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 170, 180, 90, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8787';
    ctx.fill();
    for (const up of [true, false]) {
      D.rr(300, up ? 120 : 496, 680, 100, 20, '#ffa8a8');
      for (let i = 0; i < 8; i++) D.rr(390 + i * 63, up ? 206 : 396, 61, 112, 18, '#ffffff', '#dee2e6', 3);
    }
    if (spit) {
      ctx.fillStyle = 'rgba(116,192,252,0.6)';
      ctx.fillRect(300, 380 + Math.sin(this.t * 12) * 16, 680, 300);
      for (let i = 0; i < 9; i++) D.circle(380 + i * 66, 420 + ((i * 53 + this.t * 160) % 110), 13, 'rgba(255,255,255,0.8)');
    }
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8708a';
    ctx.lineWidth = 16;
    ctx.stroke();
    if (spit) D.text('오글오글~ 퉤!', 640, 300, { size: 56, color: '#1c7ed6', outline: '#ffffff' });
    if (this.ph === 'brush') {
      this.spots.forEach((s, i) => {
        if (s.v > 0) for (let n = 0; n < 4; n++) D.circle(s.x - 34 + n * 23, s.y + (n % 2 ? 14 : -14), 19 * s.v, 'rgba(255,255,255,0.92)', '#bde0fe', 2);
        if (s.v < 1) {
          ctx.globalAlpha = 1 - s.v * 0.7;
          D.emoji('🦠', s.x + Math.sin(this.t * 6 + i) * 5, s.y, 62 * (1 - s.v * 0.5));
          ctx.globalAlpha = 1;
        }
      });
      const h = this.hold;
      this.drawBrush(h ? h.x : 1010, h ? h.y : 480);
      this.rubHint(70);
    } else if (this.ph === 'gargle') {
      D.rr(1000, 330, 130, 170, 22, '#74c0fc', '#1864ab', 6);
      D.rr(1012, 352, 106, 30, 12, '#d0ebff');
      D.emoji('💧', 1065, 436, 66);
      G.buttons.push({ x: 960, y: 290, w: 210, h: 250, key: 'cup', onTap: () => { this.next(); for (let i = 0; i < 9; i++) Sfx.tone(260 + (i % 2) * 90, 0.1, 'sine', 0.05, i * 0.13); } });
      this.drawHand(1065, 440);
    }
  },
  /** 칫솔: 솔 가운데가 (x, y) */
  drawBrush(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.12);
    D.rr(30, 12, 250, 26, 13, '#ff922b', '#d9480f', 3);
    D.rr(-52, 8, 106, 30, 12, '#ff922b', '#d9480f', 3);
    for (let i = 0; i < 6; i++) D.rr(-47 + i * 16, -24, 14, 34, 4, i % 2 ? '#a5d8ff' : '#ffffff', '#74c0fc', 2);
    ctx.restore();
  },
};
