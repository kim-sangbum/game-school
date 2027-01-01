'use strict';
/*
 * TAEKWONDO (태권도장, 3D 무대): 사범님 시범(demo)을 보고 같은 순서로 동작 단추를 누른다(input).
 *  - 연습: 품새 TKD_ROUNDS개를 마치면 성공. 성공은 하루 한 번만 세고(save.tkdCount) 줄지 않는다.
 *  - 승급 심사(test): 센 횟수가 모이면 볼 수 있다. 조금 긴 품새 하나, 세 번 틀리면 다시 도전. 붙으면 띠(save.tkdBelt)가 오른다.
 * 검은띠는 만 15세부터라서 「나중에 받을 수 있는 띠」로 보여 주기만 한다.
 */
// 동작 자세: a0 오른팔·a1 왼팔 [앞뒤, 옆], l0 오른다리 [앞뒤, 옆], yaw 몸 돌리기, lean 기울기, at 기합이 터지는 자리(몸 기준)
const TKD_POSE = {
  ready: { a0: [-0.5, 0.35], a1: [-0.5, -0.35], l0: [0, 0], yaw: 0, lean: 0 },
  low: { a0: [-0.6, 0.85], a1: [0.55, 0.2], l0: [0, 0], yaw: 0, lean: 0, at: [0.1, 1.05] },
  punch: { a0: [-1.57, 0.3], a1: [0.8, 0.1], l0: [0, 0], yaw: 0.5, lean: 0, at: [0.25, 1.28] },
  high: { a0: [-2.7, -0.55], a1: [0.55, 0.2], l0: [0, 0], yaw: 0, lean: 0, at: [-0.75, 2.15] },
  kick: { a0: [-0.3, -0.5], a1: [-0.3, 0.5], l0: [-1.75, 0], yaw: 0.9, lean: 0, at: [0.75, 1.1] },
  mid: { a0: [-1.5, 0.95], a1: [0.55, 0.2], l0: [0, 0], yaw: -0.3, lean: 0, at: [-0.1, 1.32] },
  side: { a0: [-0.5, -0.9], a1: [-0.5, 0.4], l0: [0, -1.5], yaw: 0, lean: -0.35, at: [-1, 1.2] },
  knife: { a0: [-1.4, -0.9], a1: [-1.4, 0.2], l0: [0, 0], yaw: 0, lean: 0, at: [-0.7, 1.6] },
  turn: { a0: [-0.4, -0.7], a1: [-0.4, 0.7], l0: [-1.3, -0.9], yaw: 1.5, lean: -0.15, at: [0.6, 1.4] },
};
const TKD_DEMO = 1.5; // 시범 한 동작 (초)
const TKD_HOLD = 0.85; // 자세를 멈추고 있는 시간
const MASTER_LOOK = { hair: 'short', hairColor: '#1b1b1b', headwear: 'none', face: 'none', top: 'sport', bottom: 'track', shoes: 'sneakers', bag: null };

Scenes.TAEKWONDO = {
  pausable: true,
  guideLive: true, // 카메라를 update에서 맞춘다
  enter(arg = {}) {
    this.from = arg.from;
    this.t = 0;
    this.build();
    this.menu(LINES.academy.tkdHello);
    Guide.first('tkd', () => Voice.speak(this.msg));
  },
  guideId: () => 'tkd',
  say(text) {
    this.msg = text;
    Voice.speak(text);
  },

  // ───────── 3D 도장 ─────────
  build() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e7f5ff');
    World3D.addLights(scene, { sun: [4, 10, 8], shadowSize: 9, intensity: 1.3 });
    const room = new THREE.Group();
    const add = (w, h, d, color, x, y, z) => room.add(World3D.mesh(new THREE.BoxGeometry(w, h, d), World3D.mat(color), { x, y, z }));
    for (let i = -6; i < 6; i++) for (let j = -3; j < 3; j++) add(1.96, 0.1, 1.96, (i + j) % 2 ? '#4dabf7' : '#ffa8a8', i * 2 + 1, -0.05, j * 2 + 1); // 매트
    add(30, 9, 0.3, '#fff9db', 0, 4, -5);
    add(30, 0.5, 0.36, '#c98f5a', 0, 0.25, -4.95);
    // 벽에 걸린 띠
    ['#ffffff', '#ffd43b', '#1c7ed6', '#e03131', '#212529'].forEach((c, i) => add(1.3, 0.16, 0.1, c, 6.2, 2.5 - i * 0.32, -4.75));
    add(0.5, 2.2, 0.5, '#e03131', -6.4, 1.1, -3.4); // 샌드백
    const baked = World3D.bake(room);
    baked.castShadow = false;
    baked.receiveShadow = true;
    scene.add(baked);
    this.master = buildAvatar(MASTER_LOOK, { noBag: true, scale: 1.18, dobok: ['#212529'] });
    this.kid = buildAvatar(G.save.avatar.look, { noBag: true, dobok: BELTS[G.save.tkdBelt].colors });
    for (const a of [this.master, this.kid]) {
      scene.add(a.root);
      a.pose = 'ready';
      a.hold = 0;
    }
    this.three = { scene, camera: new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100) };
    this.place();
  },
  /** 메뉴에서는 아이만 왼쪽에, 연습에서는 사범님 왼쪽·아이 오른쪽 */
  place() {
    const menu = this.mode === 'menu' || !this.mode;
    this.master.root.visible = !menu;
    this.master.root.position.set(-1.9, 0, 0);
    this.kid.root.position.set(menu ? -3 : 1.9, 0, 0);
  },
  changeBelt() {
    this.three.scene.remove(this.kid.root);
    this.kid.root.traverse((o) => o.geometry && o.geometry.dispose());
    this.kid = Object.assign(buildAvatar(G.save.avatar.look, { noBag: true, dobok: BELTS[G.save.tkdBelt].colors }), { pose: 'ready', hold: 0 });
    this.three.scene.add(this.kid.root);
    this.place();
  },
  act(who, m) {
    who.pose = TKD_MOVES[m].id;
    who.hold = TKD_HOLD;
    Sfx.tone(150, 0.12, 'square', 0.06);
    Sfx.tone(620, 0.1, 'triangle', 0.07, 0.05);
  },
  posture(who, dt) {
    if (who.hold > 0 && (who.hold -= dt) <= 0) who.pose = 'ready';
    const p = TKD_POSE[who.pose];
    const k = Math.min(1, dt * 16);
    const to = (o, axis, v) => (o.rotation[axis] = U.lerp(o.rotation[axis], v, k));
    to(who.arms[0], 'x', p.a0[0]);
    to(who.arms[0], 'z', p.a0[1]);
    to(who.arms[1], 'x', p.a1[0]);
    to(who.arms[1], 'z', p.a1[1]);
    to(who.legs[0], 'x', p.l0[0]);
    to(who.legs[0], 'z', p.l0[1]);
    to(who.root, 'y', p.yaw);
    to(who.root, 'z', p.lean);
    who.root.position.y = who.pose === 'ready' ? Math.abs(Math.sin(this.t * 3)) * 0.04 : 0;
  },

  // ───────── 진행 ─────────
  menu(msg) {
    this.mode = 'menu';
    this.msg = msg;
    this.place();
  },
  start(test) {
    Sfx.tap();
    this.test = test;
    this.round = 0;
    this.lives = TKD_LIVES;
    this.newForm();
  },
  newForm() {
    const belt = G.save.tkdBelt;
    this.form = makeForm(belt, this.test ? BELTS[belt].len + 1 : BELTS[belt].len);
    this.wrong = 0;
    this.demo();
  },
  demo() {
    this.mode = 'demo';
    this.demoI = -1;
    this.demoT = this.round || this.wrong ? 1.2 : 2;
    this.place();
    this.say(this.wrong ? LINES.academy.tkdAgain : LINES.academy.tkdWatch);
  },
  press(m) {
    if (this.mode !== 'input') return;
    this.act(this.kid, m);
    if (m !== this.form[this.i]) {
      this.wrong++;
      this.bad = { m, t: 0.5 };
      Sfx.bad();
      if (this.test && --this.lives <= 0) {
        this.endT = 1;
        this.mode = 'fail';
        return;
      }
      this.mode = 'wait';
      this.endT = 0.9; // 자세를 보여 준 뒤 시범을 다시
      return;
    }
    Voice.speak(TKD_MOVES[m].say);
    if (++this.i < this.form.length) return;
    this.mode = 'clear';
    this.endT = 1.3;
  },
  finish() {
    if (this.test) {
      G.save.tkdBelt++;
      Store.persist();
      this.changeBelt();
      this.result = { belt: BELTS[G.save.tkdBelt], fresh: Academy.finish('tkd') };
      this.say(LINES.academy.belt[this.result.belt.id]);
    } else {
      const counted = !Academy.doneToday('tkd');
      if (counted) G.save.tkdCount++;
      this.result = { counted, fresh: Academy.finish('tkd') };
      this.say(canPromote(G.save) ? LINES.academy.tkdReady : LINES.academy.tkdDone);
    }
    this.mode = 'result';
    Sfx.good();
  },
  update(dt) {
    this.t += dt;
    if (this.bad && (this.bad.t -= dt) <= 0) this.bad = null;
    if (this.mode === 'demo') {
      this.demoT -= dt;
      if (this.demoT <= 0) {
        this.demoI++;
        if (this.demoI >= this.form.length) {
          this.mode = 'input';
          this.i = 0;
          this.demoI = -1;
          this.say(LINES.yourTurn);
        } else {
          this.demoT = TKD_DEMO;
          this.act(this.master, this.form[this.demoI]);
          Voice.speak(TKD_MOVES[this.form[this.demoI]].say);
        }
      }
    } else if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.after();
    }
    for (const a of [this.master, this.kid]) this.posture(a, dt);
    this.aim();
  },
  /** 잠깐 멈춘 뒤 */
  after() {
    if (this.mode === 'wait') this.demo();
    else if (this.mode === 'fail') {
      this.result = { failed: true };
      this.mode = 'result';
      this.say(LINES.academy.tkdFail);
    } else if (this.mode === 'clear') {
      if (!this.test && ++this.round < TKD_ROUNDS) this.newForm();
      else this.finish();
    }
  },
  /** 화면 비율이 달라도 두 사람이 늘 같은 HUD 자리에 보이게 */
  aim() {
    const cam = this.three.camera;
    const k = window.innerHeight / (H * view.scale);
    cam.position.set(0, 2, 9.4 * k);
    cam.lookAt(0, 0.75, 0);
  },

  // ───────── 그리기 ─────────
  render() {
    Academy.title('tkd');
    if (this.mode === 'menu') this.renderMenu();
    else this.renderPlay();
    if (this.mode === 'result') this.renderResult();
  },
  /** 띠 그림 */
  belt(x, y, w, colors) {
    const h = w * 0.2;
    D.rr(x - w / 2, y - h / 2, w, h, 5, colors[0], '#2b2d42', 3);
    if (colors[1]) D.rr(x - w / 2 + 2, y, w - 4, h / 2 - 1, 3, colors[1]);
    for (const k of [-1, 1]) poly([[x, y + h * 0.3], [x + k * w * 0.12, y + h * 1.7], [x + k * w * 0.25, y + h * 1.5], [x + k * w * 0.06, y - h * 0.1]], colors[1] && k > 0 ? colors[1] : colors[0]);
    D.rr(x - w * 0.08, y - h * 0.65, w * 0.16, h * 1.3, 5, colors[0], '#2b2d42', 3);
  },
  renderMenu() {
    const sv = G.save;
    const now = BELTS[sv.tkdBelt];
    const next = BELTS[sv.tkdBelt + 1];
    D.rr(500, 112, 760, 478, 30, 'rgba(255,253,247,0.97)', '#2b2d42', 4);
    D.text(`나는 ${now.name}!`, 880, 158, { size: 42 });
    BELTS.forEach((b, i) => {
      const x = 572 + i * 123;
      const got = i <= sv.tkdBelt;
      D.rr(x - 56, 192, 112, 124, 18, i === sv.tkdBelt ? '#fff3bf' : '#f8f9fa', i === sv.tkdBelt ? '#e8590c' : '#dee2e6', i === sv.tkdBelt ? 5 : 2);
      ctx.globalAlpha = got ? 1 : 0.4;
      this.belt(x, 236, 84, b.colors);
      ctx.globalAlpha = 1;
      D.text(b.name, x, 292, { size: 24, color: got ? '#2b2d42' : '#868e96' });
    });
    // 검은띠는 보여 주기만
    const bx = 572 + 5 * 123;
    D.rr(bx - 52, 192, 112, 124, 18, '#e9ecef', '#ced4da', 2);
    ctx.globalAlpha = 0.35;
    this.belt(bx + 4, 236, 80, ['#212529']);
    ctx.globalAlpha = 1;
    D.text('검은띠', bx + 4, 292, { size: 24, color: '#868e96' });
    D.text('나중에 받아요', bx - 14, 334, { size: 20, color: '#868e96' });
    if (next) {
      const from = now.need;
      const k = U.clamp((sv.tkdCount - from) / (next.need - from), 0, 1);
      const left = Math.max(0, next.need - sv.tkdCount);
      D.text(left ? `${next.name}까지 연습 ${left}번 더!` : `${next.name} 심사를 볼 수 있어요!`, 830, 364, { size: 32, color: left ? '#2b2d42' : '#e8590c' });
      D.rr(560, 390, 620, 30, 15, '#e9ecef', '#ced4da', 2);
      if (k > 0) D.rr(560, 390, Math.max(30, 620 * k), 30, 15, next.colors[0]);
      D.text(Academy.doneToday('tkd') ? '오늘 연습은 셌어요. 더 해도 좋아요' : '연습은 하루에 한 번 세요', 880, 444, { size: 24, color: '#868e96' });
    } else D.text('품띠까지 모두 땄어요! 정말 멋져요', 880, 390, { size: 34, color: '#e8590c' });
    const ready = canPromote(sv);
    D.button({ id: 'tkd-practice', x: 530, y: 474, w: ready ? 330 : 700, h: 98, label: '🥋 품새 연습', size: 38, fill: '#4dabf7', color: '#ffffff', onTap: () => this.start(false) });
    if (ready) D.button({ id: 'tkd-test', x: 880, y: 474, w: 350, h: 98, label: '🏅 승급 심사', size: 38, fill: '#e8590c', color: '#ffffff', onTap: () => this.start(true) });
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'academy-leave', x: 1000, y: 612, w: 256, h: 96, label: '나가기', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => Academy.leave('tkd', this.from) });
  },
  renderPlay() {
    const cam = this.three.camera;
    for (const [who, name] of [[this.master, '사범님'], [this.kid, G.save.avatar.name]]) {
      const s = who === this.master ? 1.18 : 1;
      const p = who.root.position;
      const foot = World3D.toHud(new THREE.Vector3(p.x, 0, 0.6), cam);
      if (foot) D.text(name, foot.x - 120, foot.y - 24, { size: 26, color: '#ffffff', outline: '#2b2d42' });
      const at = TKD_POSE[who.pose].at;
      if (!at || who.hold < TKD_HOLD - 0.6) continue;
      const q = World3D.toHud(new THREE.Vector3(p.x + at[0] * s, at[1] * s, 0.5), cam);
      if (q) D.emoji('💥', q.x, q.y, 74);
      const head = World3D.toHud(new THREE.Vector3(p.x, 2.7 * s, 0), cam);
      if (head) D.bubble(head.x + 165, Math.max(268, head.y + 60), TKD_MOVES.find((m) => m.id === who.pose).name + '!', { size: 32 });
    }
    // 순서 칸
    const n = this.form.length;
    const gap = n > 5 ? 48 : 58;
    D.rr(640 - (n * gap) / 2 - 16, 112, n * gap + 32, 62, 31, 'rgba(255,255,255,0.95)', '#2b2d42', 3);
    for (let k = 0; k < n; k++) {
      const demo = this.mode === 'demo';
      const on = demo ? k <= this.demoI : this.mode === 'clear' || this.mode === 'result' || k < this.i;
      D.circle(640 + (k - (n - 1) / 2) * gap, 143, 20, on ? (demo ? '#74c0fc' : '#51cf66') : '#e9ecef', '#2b2d42', 3);
      D.text(String(k + 1), 640 + (k - (n - 1) / 2) * gap, 145, { size: 22, color: on ? '#ffffff' : '#868e96' });
    }
    if (this.test) D.text('❤️'.repeat(Math.max(0, this.lives)) + '🤍'.repeat(TKD_LIVES - Math.max(0, this.lives)), 1130, 146, { size: 36 });
    else D.text(`품새 ${Math.min(this.round + 1, TKD_ROUNDS)} / ${TKD_ROUNDS}`, 1130, 146, { size: 30, color: '#1864ab', outline: '#ffffff' });
    // 동작 단추
    const moves = BELTS[G.save.tkdBelt].moves;
    const w = Math.min(190, (1240 - (moves - 1) * 10) / moves);
    const x0 = 640 - (moves * w + (moves - 1) * 10) / 2;
    const input = this.mode === 'input';
    for (let m = 0; m < moves; m++) {
      const hint = input && this.wrong >= 2 && m === this.form[this.i] && Math.sin(this.t * 10) > -0.3;
      const bad = this.bad && this.bad.m === m;
      D.button({
        id: 'move-' + TKD_MOVES[m].id, x: x0 + m * (w + 10) + (bad ? Math.sin(this.bad.t * 50) * 8 : 0), y: 462, w, h: 138,
        fill: hint ? '#ffe066' : input ? '#ffffff' : '#e9ecef', stroke: bad ? '#e63946' : hint ? '#e8590c' : '#74c0fc',
        draw: (x, y) => {
          drawMove(TKD_MOVES[m].id, x + w / 2, y + 54, 1);
          D.text(TKD_MOVES[m].name, x + w / 2, y + 118, { size: w < 155 ? 25 : 28 });
        },
        onTap: () => this.press(m),
      });
    }
    D.msgBar(this.msg, 20, 740);
    if (this.mode !== 'result') D.button({ id: 'tkd-stop', x: 1000, y: 612, w: 256, h: 96, label: '그만', size: 38, onTap: () => { Sfx.tap(); this.endT = 0; this.menu(LINES.academy.tkdHello); } });
  },
  renderResult() {
    const r = this.result;
    const sv = G.save;
    fillScreen('rgba(20, 24, 40, 0.35)');
    D.blocker();
    // 띠를 딴 날에는 아이가 보이게 왼쪽으로 비킨다
    const x = r.belt ? 40 : 290;
    D.rr(x, 120, 700, 470, 36, '#fffdf7', '#2b2d42', 4);
    const c = x + 350;
    if (r.belt) {
      this.belt(c, 210, 220, r.belt.colors);
      D.text(`${r.belt.name}가 되었어요!`, c, 326, { size: 50 });
    } else {
      D.emoji(r.failed ? '💪' : '🥋', c, 200, 100);
      D.text(r.failed ? '괜찮아요! 다시 해 봐요' : '품새 연습 성공!', c, 300, { size: 46 });
    }
    const next = BELTS[sv.tkdBelt + 1];
    if (!r.failed && !r.belt && next) D.text(canPromote(sv) ? `${next.name} 심사를 볼 수 있어요!` : `${next.name}까지 ${next.need - sv.tkdCount}번 남았어요`, c, 360, { size: 32, color: '#e8590c' });
    if (!r.failed) D.text(r.fresh ? `오늘 학원 포인트 +${POINTS.academy}` : '오늘 포인트는 이미 받았어요', c, 406, { size: 28, color: r.fresh ? '#d9480f' : '#868e96' });
    const go = (id, label, bx, w, fill, color, onTap) => D.button({ id, x: bx, y: 462, w, h: 100, label, size: 36, fill, color, onTap });
    go('tkd-again', r.failed ? '다시 도전' : '더 하기', x + 40, 300, '#4dabf7', '#ffffff', () => this.start(!!r.failed));
    go('tkd-menu', '띠 보기', x + 360, 300, '#ffffff', '#2b2d42', () => { Sfx.tap(); this.menu(LINES.academy.tkdHello); });
  },
};

/** 동작 그림: 도복 입은 아이 (가운데 x, y, 높이 약 84) */
function drawMove(id, x, y, k) {
  // [오른손, 왼손, 오른발, 왼발] 몸 기준
  const P = {
    low: [[-20, 24], [16, 2], [-20, 42], [14, 42]], punch: [[-46, -6], [16, 4], [-20, 42], [14, 42]], high: [[-4, -48], [16, 4], [-20, 42], [14, 42]], kick: [[-20, 6], [18, 6], [-48, 6], [6, 42]],
    mid: [[-10, -12], [16, 4], [-14, 42], [14, 42]], side: [[-22, -14], [20, 2], [-50, 18], [14, 42]], knife: [[-36, -22], [-16, -4], [-14, 42], [14, 42]], turn: [[-16, -16], [26, 0], [-50, -14], [14, 42]],
  }[id];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineCap = ctx.lineJoin = 'round';
  const limb = (x1, y1, [x2, y2], w, color) => {
    for (const [lw, c] of [[w + 5, '#2b2d42'], [w, color]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  };
  const main = ['kick', 'side', 'turn'].includes(id) ? 2 : 0; // 힘주는 손·발
  limb(6, 14, P[3], 11, '#ffffff');
  limb(-6, 14, P[2], 11, main === 2 ? '#ffe3e3' : '#ffffff');
  D.rr(-13, -16, 26, 34, 8, '#ffffff', '#2b2d42', 2.5);
  D.rr(-13, 6, 26, 7, 2, BELTS[G.save.tkdBelt].colors[0], '#2b2d42', 1.5);
  limb(9, -10, P[1], 9, '#ffffff');
  limb(-9, -10, P[0], 9, main === 0 ? '#ffe3e3' : '#ffffff');
  D.circle(0, -30, 14, '#ffd9b8', '#2b2d42', 2.5);
  const [hx, hy] = P[main];
  D.circle(hx, hy, 8, '#ff6b6b', '#2b2d42', 2.5);
  ctx.restore();
}
