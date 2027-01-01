'use strict';
/*
 * TAEKWONDO (태권도장, 3D 무대): 태극 1~4장을 외운다 (순서는 data/academy.js TAEGEUK).
 *  - 연습: 한 장을 네 토막으로. 사범님 시범(demo)을 보고 따라 한 뒤(input), 같은 토막을 시범 없이 한 번 더(blind). 「전체」는 시범 없이 처음부터 끝까지.
 *    성공은 하루 한 번만 세고(save.tkdCount) 줄지 않는다.
 *  - 승급 심사(test): 센 횟수가 모이면 볼 수 있다. 그 띠의 태극 한 장을 시범도 힌트도 없이 끝까지. 세 번 틀리면 다시 도전. 붙으면 띠(save.tkdBelt)가 오른다.
 * 검은띠는 만 15세부터라서 「나중에 받을 수 있는 띠」로 보여 주기만 한다.
 */
// 동작 자세(오른쪽으로 할 때, 왼쪽은 거울처럼 뒤집는다): a0 쓰는 팔·a1 다른 팔 [앞뒤, 옆], l0 쓰는 다리 [앞뒤, 옆], yaw 몸 돌리기, lean 기울기, at 기합이 터지는 자리(몸 기준)
const TKD_POSE = {
  ready: { a0: [-0.5, 0.35], a1: [-0.5, -0.35], l0: [0, 0], yaw: 0, lean: 0 },
  low: { a0: [-0.6, 0.85], a1: [0.55, 0.2], yaw: 0, lean: 0, at: [0.1, 1.05] },
  punch: { a0: [-1.57, 0.3], a1: [0.8, 0.1], yaw: 0.5, lean: 0, at: [0.25, 1.28] },
  face: { a0: [-2.05, 0.25], a1: [0.8, 0.1], yaw: 0.5, lean: 0, at: [0.25, 1.9] },
  double: { a0: [-1.57, 0.3], a1: [0.8, 0.1], yaw: 0.5, lean: 0, at: [0.25, 1.28] },
  high: { a0: [-2.7, -0.55], a1: [0.55, 0.2], yaw: 0, lean: 0, at: [-0.75, 2.15] },
  kick: { a0: [-0.3, -0.5], a1: [-0.3, 0.5], l0: [-1.75, 0], yaw: 0.5, lean: 0, at: [0.4, 1.1] },
  in: { a0: [-1.5, 0.95], a1: [0.55, 0.2], yaw: -0.3, lean: 0, at: [-0.1, 1.32] },
  out: { a0: [-1.7, -0.6], a1: [0.55, 0.2], yaw: 0.2, lean: 0, at: [-0.6, 1.6] },
  side: { a0: [-0.5, -0.9], a1: [-0.5, 0.4], l0: [0, -1.5], yaw: 0, lean: -0.35, at: [-1, 1.2] },
  neck: { a0: [-1.75, 0.6], a1: [0.55, 0.2], yaw: 0.35, lean: 0, at: [0.1, 1.75] },
  hand: { a0: [-1.5, -0.95], a1: [0.55, 0.2], yaw: 0, lean: 0, at: [-0.75, 1.6] },
  guard: { a0: [-1.4, -0.9], a1: [-1.4, 0.2], yaw: 0, lean: 0, at: [-0.7, 1.6] },
  spear: { a0: [-1.5, 0.15], a1: [-1, 0.95], yaw: 0.4, lean: 0, at: [0.2, 1.25] },
  swallow: { a0: [-1.75, 0.6], a1: [-2.7, 0.55], yaw: 0.3, lean: 0, at: [0.1, 1.8] },
  back: { a0: [-2.1, 0.1], a1: [-0.9, 0.95], yaw: 0.35, lean: 0, at: [0.05, 1.95] },
};
const TKD_YAW = { F: 0, L: 1.15, R: -1.15, B: 2.5 }; // 보는 쪽. 뒤를 볼 때도 손이 보이게 덜 돈다
const TKD_DEMO = 1.25; // 시범 한 동작 (초)
const TKD_HOLD = 0.85; // 자세를 멈추고 있는 시간
const MASTER_LOOK = { hair: 'short', hairColor: '#1b1b1b', headwear: 'none', face: 'none', top: 'sport', bottom: 'track', shoes: 'sneakers', bag: null };

Scenes.TAEKWONDO = {
  pausable: true,
  guideLive: true, // 카메라를 update에서 맞춘다
  enter(arg = {}) {
    this.from = arg.from;
    Academy.visit('tkd');
    this.t = 0;
    this.build();
    this.menu(LINES.academy.tkdHello);
    Guide.first('tkd', () => {});
  },
  guideId: () => 'tkd',
  say(text) {
    this.msg = text;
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
    this.master.root.visible = !menu && !this.blind; // 혼자 할 때는 아이만 가운데에
    this.master.root.position.set(-1.9, 0, 0);
    this.kid.root.position.set(menu ? -3 : this.blind ? 0 : 1.9, 0, 0);
  },
  changeBelt() {
    this.three.scene.remove(this.kid.root);
    this.kid.root.traverse((o) => o.geometry && o.geometry.dispose());
    this.kid = Object.assign(buildAvatar(G.save.avatar.look, { noBag: true, dobok: BELTS[G.save.tkdBelt].colors }), { pose: 'ready', hold: 0 });
    this.three.scene.add(this.kid.root);
    this.place();
  },
  /** m: { id, side, dir } */
  act(who, m) {
    Object.assign(who, { pose: m.id, side: m.side, dir: m.dir, hold: TKD_HOLD });
    Sfx.tone(150, 0.12, 'square', 0.06);
    Sfx.tone(620, 0.1, 'triangle', 0.07, 0.05);
  },
  posture(who, dt) {
    if (who.hold > 0 && (who.hold -= dt) <= 0) who.pose = 'ready';
    const p = TKD_POSE[who.pose];
    // 두번지르기는 가운데에서 팔을 바꾼다
    const left = (who.side === 'l') !== (who.pose === 'double' && who.hold < TKD_HOLD * 0.55);
    const s = left ? -1 : 1;
    const main = left ? 1 : 0;
    const k = Math.min(1, dt * 16);
    const to = (o, axis, v) => (o.rotation[axis] = U.lerp(o.rotation[axis], v, k));
    to(who.arms[main], 'x', p.a0[0]);
    to(who.arms[main], 'z', p.a0[1] * s);
    to(who.arms[1 - main], 'x', p.a1[0]);
    to(who.arms[1 - main], 'z', p.a1[1] * s);
    // 차는 발이 없으면 쓰는 쪽 발이 조금 앞
    const step = who.pose === 'ready' ? 0 : 0.28;
    const [lx, lz] = p.l0 || [-step, 0];
    to(who.legs[main], 'x', lx);
    to(who.legs[main], 'z', lz * s);
    to(who.legs[1 - main], 'x', p.l0 ? 0 : step);
    to(who.legs[1 - main], 'z', 0);
    to(who.root, 'y', (TKD_YAW[who.dir] || 0) + p.yaw * s);
    to(who.root, 'z', p.lean * s);
    who.root.position.y = who.pose === 'ready' ? Math.abs(Math.sin(this.t * 3)) * 0.04 : 0;
  },

  // ───────── 진행 ─────────
  /** 관리자 모드의 「넘기기」 */
  adminSkip() {
    if (this.mode === 'menu' || this.mode === 'result') Academy.leave('tkd', this.from);
    else {
      this.endT = 0;
      this.finish();
    }
  },
  menu(msg) {
    this.mode = 'menu';
    if (!(this.pick <= G.save.tkdBelt)) this.pick = Math.min(G.save.tkdBelt, 3); // 보고 있는 태극
    this.msg = msg;
    this.place();
  },
  /** cfg: { form: 0~3, part: 0~3 토막 / 4 전체, test } */
  start(cfg) {
    Sfx.tap();
    this.cfg = cfg;
    this.test = !!cfg.test;
    this.form = taegeuk(cfg.form, cfg.part);
    this.moves = taegeukMoves(cfg.form);
    this.round = 0;
    this.lives = TKD_LIVES;
    this.wrong = 0;
    if (this.test || cfg.part === 4) this.alone();
    else this.demo();
  },
  startForm(test) {
    this.start({ form: Math.min(G.save.tkdBelt, 3), part: 4, test });
  },
  face(dir = 'F') {
    for (const a of [this.master, this.kid]) Object.assign(a, { dir, pose: 'ready', hold: 0 });
  },
  demo() {
    this.mode = 'demo';
    this.blind = false;
    this.demoI = -1;
    this.demoT = this.wrong ? 1.2 : 1.8;
    this.place();
    this.face(this.form[0].dir);
    this.say(this.wrong ? LINES.academy.tkdAgain : LINES.academy.tkdWatch);
  },
  /** 시범 없이 혼자 */
  alone() {
    this.mode = 'input';
    this.blind = true;
    this.i = 0;
    this.demoI = -1;
    this.wrong = 0;
    this.place();
    this.face(this.form[0].dir);
    this.say(this.test ? LINES.academy.tkdTest : LINES.academy.tkdAlone);
  },
  press(id) {
    if (this.mode !== 'input') return;
    const want = this.form[this.i];
    const ok = id === want.id;
    this.act(this.kid, ok ? want : { id, side: want.side, dir: want.dir });
    if (!ok) {
      this.wrong++;
      this.bad = { m: id, t: 0.5 };
      Sfx.bad();
      if (this.test && --this.lives <= 0) {
        this.endT = 1;
        this.mode = 'fail';
      } else if (!this.blind) {
        this.mode = 'wait';
        this.endT = 0.9; // 자세를 보여 준 뒤 시범을 다시
      }
      return;
    }
    if (this.blind) this.wrong = 0;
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
          this.face(this.form[0].dir);
          this.say(LINES.yourTurn);
        } else {
          this.demoT = TKD_DEMO;
          this.act(this.master, this.form[this.demoI]);
          Voice.speak(TKD_MOVES[this.form[this.demoI].id] + '!');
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
      if (!this.blind) {
        this.round = 1;
        this.alone();
      } else this.finish();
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
      const k = U.clamp((sv.tkdCount - now.need) / (next.need - now.need), 0, 1);
      const left = Math.max(0, next.need - sv.tkdCount);
      D.text(left ? `${next.name}까지 연습 ${left}번 더! (하루에 한 번씩)` : `${next.name} 심사를 볼 수 있어요!`, 830, 348, { size: 27, color: left ? '#2b2d42' : '#e8590c' });
      D.rr(560, 368, 620, 20, 10, '#e9ecef', '#ced4da', 2);
      if (k > 0) D.rr(560, 368, Math.max(20, 620 * k), 20, 10, next.colors[0], '#868e96', 1);
    } else D.text('품띠까지 모두 땄어요! 정말 멋져요', 860, 366, { size: 30, color: '#e8590c' });
    TAEGEUK.forEach((T, i) => {
      const open = i <= sv.tkdBelt;
      D.button({ id: 'form-' + i, x: 520 + i * 182, y: 398, w: 174, h: 60, label: open ? T.name : `🔒 ${i + 1}장`, size: 27, disabled: !open, fill: i === this.pick ? '#4dabf7' : '#ffffff', color: i === this.pick ? '#ffffff' : '#2b2d42', onTap: () => { Sfx.tap(); this.pick = i; } });
    });
    const ready = canPromote(sv);
    const w = ready ? 104 : 138;
    const today = sv.tkdCount % 4; // 날마다 다음 토막을 권한다
    for (let k = 0; k < 5; k++) D.button({
      id: 'part-' + k, x: 520 + k * (w + 7), y: 468, w, h: 108, fill: k === today && this.pick === Math.min(sv.tkdBelt, 3) ? '#ffe066' : '#ffffff',
      draw: (x, y) => {
        D.text(k < 4 ? `${k + 1}` : '🥋', x + w / 2, y + 38, { size: 42, color: '#1864ab' });
        D.text(k < 4 ? '토막' : '전체', x + w / 2, y + 82, { size: 26 });
      },
      onTap: () => this.start({ form: this.pick, part: k }),
    });
    if (ready) D.button({ id: 'tkd-test', x: 1078, y: 468, w: 168, h: 108, fill: '#e8590c', draw: (x, y) => {
      D.text('🏅 승급', x + 84, y + 36, { size: 32, color: '#ffffff' });
      D.text('심사', x + 84, y + 78, { size: 32, color: '#ffffff' });
    }, onTap: () => this.startForm(true) });
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'academy-leave', x: 1000, y: 612, w: 256, h: 96, label: '나가기', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => Academy.leave('tkd', this.from) });
  },
  renderPlay() {
    const cam = this.three.camera;
    for (const [who, name] of [[this.master, '사범님'], [this.kid, G.save.avatar.name]]) {
      if (!who.root.visible) continue;
      const s = who === this.master ? 1.18 : 1;
      const p = who.root.position;
      const foot = World3D.toHud(new THREE.Vector3(p.x, 0, 0.6), cam);
      if (foot) D.text(name, foot.x - 120, foot.y - 24, { size: 26, color: '#ffffff', outline: '#2b2d42' });
      let at = TKD_POSE[who.pose].at;
      if (!at || who.hold < TKD_HOLD - 0.6) continue;
      // 몸이 돈 만큼 기합 자리도 돈다
      const yaw = TKD_YAW[who.dir] || 0;
      at = [at[0] * (who.side === 'l' ? -1 : 1), at[1]];
      const q = World3D.toHud(new THREE.Vector3(p.x + (at[0] * Math.cos(yaw) + 0.6 * Math.sin(yaw)) * s, at[1] * s, 0.5 * Math.cos(yaw)), cam);
      if (q) D.emoji('💥', q.x, q.y, 74);
      const head = World3D.toHud(new THREE.Vector3(p.x, 2.7 * s, 0), cam);
      if (head) D.bubble(head.x + 165, Math.max(268, head.y + 60), TKD_MOVES[who.pose] + '!', { size: 32 });
    }
    // 순서 칸: 한 줄 열다섯 개, 넘으면 두 줄
    const n = this.form.length;
    const demo = this.mode === 'demo';
    const done = demo ? this.demoI + 1 : this.mode === 'clear' || this.mode === 'result' ? n : this.i || 0;
    const cols = Math.min(n, 15);
    const gap = n > 10 ? 42 : 52;
    const two = n > 15;
    const rad = two ? 13 : 19;
    const cx = n > 10 ? 560 : 640;
    D.rr(cx - (cols * gap) / 2 - 16, 108, cols * gap + 32, 70, 30, 'rgba(255,255,255,0.95)', '#2b2d42', 3);
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / 15);
      const x = cx + ((k % 15) - (cols - 1) / 2) * gap;
      const y = two ? 127 + row * 32 : 143;
      const on = k < done;
      D.circle(x, y, rad, on ? (demo ? '#74c0fc' : '#51cf66') : '#e9ecef', k === done && !demo ? '#e8590c' : '#2b2d42', k === done && !demo ? 4 : 2);
      D.text(String(k + 1), x, y + 1, { size: two ? 15 : 21, color: on ? '#ffffff' : '#868e96' });
    }
    if (this.test) D.text('❤️'.repeat(Math.max(0, this.lives)) + '🤍'.repeat(TKD_LIVES - Math.max(0, this.lives)), 1130, 146, { size: 36 });
    else D.text(`${TAEGEUK[this.cfg.form].name} ${this.cfg.part < 4 ? this.cfg.part + 1 + '토막' : '전체'}`, 1100, 146, { size: 30, color: '#1864ab', outline: '#ffffff' });
    // 동작 단추: 7개까지 한 줄, 넘으면 두 줄
    const list = this.moves;
    const rows = list.length > 7 ? 2 : 1;
    const per = Math.ceil(list.length / rows);
    const w = Math.min(210, (1240 - (per - 1) * 10) / per);
    const h = rows === 2 ? 72 : 138;
    const input = this.mode === 'input';
    list.forEach((id, m) => {
      const row = Math.floor(m / per);
      const inRow = Math.min(per, list.length - row * per);
      const x0 = 640 - (inRow * w + (inRow - 1) * 10) / 2;
      const hint = input && !this.test && this.wrong >= 2 && id === this.form[this.i].id && Math.sin(this.t * 10) > -0.3;
      const bad = this.bad && this.bad.m === id;
      const name = TKD_MOVES[id];
      D.button({
        id: 'move-' + id, x: x0 + (m % per) * (w + 10) + (bad ? Math.sin(this.bad.t * 50) * 8 : 0), y: 458 + row * (h + 6), w, h,
        fill: hint ? '#ffe066' : input ? '#ffffff' : '#e9ecef', stroke: bad ? '#e63946' : hint ? '#e8590c' : '#74c0fc',
        draw: (x, y) => {
          if (rows === 2) {
            drawMove(id, x + 44, y + 35, 0.62);
            D.text(name, x + 78 + (w - 86) / 2, y + 38, { size: name.length > 5 ? 20 : 25 });
          } else {
            drawMove(id, x + w / 2, y + 54, 1);
            D.text(name, x + w / 2, y + 118, { size: name.length > 5 ? 23 : 27 });
          }
        },
        onTap: () => this.press(id),
      });
    });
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
    if (!r.failed && !r.belt) D.text(`${TAEGEUK[this.cfg.form].name} ${this.cfg.part < 4 ? this.cfg.part + 1 + '토막' : '전체'}을 외웠어요`.replace('전체을', '전체를'), c, 440, { size: 24, color: '#1864ab' });
    const go = (id, label, bx, w, fill, color, onTap) => D.button({ id, x: bx, y: 462, w, h: 100, label, size: 36, fill, color, onTap });
    go('tkd-again', r.failed ? '다시 도전' : '더 하기', x + 40, 300, '#4dabf7', '#ffffff', () => this.start(r.belt ? { form: Math.min(sv.tkdBelt, 3), part: 0 } : this.cfg));
    go('tkd-menu', '띠 보기', x + 360, 300, '#ffffff', '#2b2d42', () => { Sfx.tap(); this.menu(LINES.academy.tkdHello); });
  },
};

/** 동작 그림: 도복 입은 아이 (가운데 x, y, 높이 약 84) */
function drawMove(id, x, y, k) {
  // [오른손, 왼손, 오른발, 왼발] 몸 기준
  const P = {
    low: [[-20, 24], [16, 2], [-20, 42], [14, 42]], punch: [[-46, -6], [16, 4], [-20, 42], [14, 42]], high: [[-4, -48], [16, 4], [-20, 42], [14, 42]], kick: [[-20, 6], [18, 6], [-48, 6], [6, 42]],
    in: [[-10, -12], [16, 4], [-14, 42], [14, 42]], side: [[-22, -14], [20, 2], [-50, 18], [14, 42]], guard: [[-36, -22], [-16, -4], [-14, 42], [14, 42]],
    face: [[-44, -32], [16, 4], [-20, 42], [14, 42]], double: [[-46, -12], [-40, 10], [-20, 42], [14, 42]], neck: [[-38, -22], [16, 4], [-20, 42], [14, 42]], hand: [[-34, -6], [16, 4], [-14, 42], [14, 42]],
    spear: [[-50, -4], [-22, 10], [-20, 42], [14, 42]], swallow: [[-38, -18], [6, -50], [-20, 42], [14, 42]], out: [[-28, -32], [16, 4], [-14, 42], [14, 42]], back: [[-30, -44], [-12, 2], [-20, 42], [14, 42]],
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
  const main = ['kick', 'side'].includes(id) ? 2 : 0; // 힘주는 손·발
  limb(6, 14, P[3], 11, '#ffffff');
  limb(-6, 14, P[2], 11, main === 2 ? '#ffe3e3' : '#ffffff');
  D.rr(-13, -16, 26, 34, 8, '#ffffff', '#2b2d42', 2.5);
  D.rr(-13, 6, 26, 7, 2, BELTS[G.save.tkdBelt].colors[0], '#2b2d42', 1.5);
  limb(9, -10, P[1], 9, '#ffffff');
  limb(-9, -10, P[0], 9, main === 0 ? '#ffe3e3' : '#ffffff');
  D.circle(0, -30, 14, '#ffd9b8', '#2b2d42', 2.5);
  const [hx, hy] = P[main];
  const blade = ['neck', 'hand', 'guard', 'spear', 'swallow'].includes(id); // 손을 편 동작은 손날 모양
  const hands = id === 'double' || id === 'guard' || id === 'swallow' ? [P[0], P[1]] : [[hx, hy]];
  for (const [x1, y1] of hands) {
    if (!blade) {
      D.circle(x1, y1, 8, '#ff6b6b', '#2b2d42', 2.5);
      continue;
    }
    ctx.beginPath();
    ctx.ellipse(x1, y1, 12, 5, id === 'spear' ? 0 : -1, 0, Math.PI * 2);
    ctx.fillStyle = '#ff6b6b';
    ctx.fill();
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}
