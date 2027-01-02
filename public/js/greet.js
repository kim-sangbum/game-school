'use strict';
/*
 * 예의 바른 인사 (plan.md v1.22): 하루의 일곱 순간에 인사말 단추를 띄운다. 말은 LINES.greet[id] = [아이, 어른의 대답].
 *  - Greet.start(id, done): 오늘 처음이면 단추를 띄우고 true. 누르면 1점, 아이가 꾸벅 인사하고 어른이 대답한다. 안 누르면 그냥 넘어간다.
 *  - 장면은 update에서 Greet.update(dt), 3D 아이가 있으면 Greet.pose(avatar), render 끝에서 Greet.draw(...)를 부른다.
 *  - 저절로 나오는 음성은 없다. 아이가 눌렀을 때만 인사말을 읽는다. 지나간 날 다시 하기(G.replay)에서는 나오지 않는다.
 */
const GREET_BIT = { wake: 1, eat: 2, ate: 4, leave: 8, teacher: 16, bye: 32, home: 64 };
const GREET_WAIT = 5; // 누르기를 기다리는 시간
const GREET_TIME = 2.7; // 인사하고 대답을 듣는 시간

const Greet = {
  cur: null, // { id, t, said, done }
  has(id) {
    const sv = G.save;
    return sv.greetDay === sv.day && !!(sv.greetBits & GREET_BIT[id]);
  },
  start(id, done = () => {}) {
    if (G.replay || this.has(id)) return false;
    const sv = G.save;
    if (sv.greetDay !== sv.day) Object.assign(sv, { greetDay: sv.day, greetBits: 0 });
    sv.greetBits |= GREET_BIT[id];
    Store.persist();
    this.cur = { id, t: 0, said: 0, done };
    return true;
  },
  update(dt) {
    const c = this.cur;
    if (!c) return;
    c.t += dt;
    if (c.said) c.said += dt;
    if (c.said ? c.said < GREET_TIME : c.t < GREET_WAIT) return;
    this.cur = null;
    c.done(!!c.said);
  },
  say() {
    const c = this.cur;
    if (!c || c.said) return;
    c.said = 0.001;
    addPoints(1, 640, 420);
    Voice.ask(LINES.greet[c.id][0]);
  },
  /** 허리를 숙인 정도 0~1 */
  get bow() {
    return this.cur && this.cur.said ? Math.sin(U.clamp(this.cur.said / 1.3, 0, 1) * Math.PI) : 0;
  },
  /** 3D 아이가 보는 쪽으로 꾸벅 (avatar.update 다음에 부른다) */
  pose(av, k = this.bow) {
    const r = av.root.rotation;
    if (k > 0) {
      r.order = 'YXZ';
      r.x = k * 0.62;
      for (const l of av.legs) l.rotation.x = -k * 0.62; // 다리는 곧게 선 채로
      for (const a of av.arms) a.rotation.x = -k * 0.35;
    } else if (r.order === 'YXZ') {
      r.x = 0;
      r.order = 'XYZ';
    }
  },
  /** kid·who: 말풍선 꼬리 자리. icon: 화면에 어른이 없을 때 그릴 얼굴. x·y: 단추 자리 */
  draw({ kid, who, icon, x = 390, y = 476, maxX = 1270 }) {
    const c = this.cur;
    if (!c || G.guide) return;
    const [say, reply] = LINES.greet[c.id];
    if (!c.said) {
      const k = Math.sin(c.t * 5) * 5;
      D.rr(x - 9 - k, y - 9 - k, 518 + k * 2, 126 + k * 2, 36, 'rgba(255, 214, 10, 0.75)');
      D.button({ id: 'greet', x, y, w: 500, h: 108, label: `🙇 ${say}`, size: 40, fill: '#06d6a0', color: '#ffffff', onTap: () => this.say() });
      return;
    }
    if (kid) D.bubble(kid.x, kid.y, say, { size: 36, minX: 10, maxX });
    if (c.said < 1.1 || !who) return;
    if (icon) D.emoji(icon, who.x, who.y + 56, 100);
    D.bubble(who.x, who.y, reply, { size: 36, minX: 10, maxX });
  },

  // ───────── 2D 교실: 선생님과 아이 ─────────
  /** 아이가 숙인 정도마다 한 장씩 미리 찍는다 */
  shoot(w, h, color) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(color);
    World3D.addLights(scene, { sun: [1, 2.6, 10], intensity: 1.9 }).castShadow = false;
    const kid = buildAvatar(G.save.avatar.look, {});
    const teacher = buildAvatar({ ...TEACHER_LOOK, top: 'cardigan', headwear: 'none', face: 'round', hair: 'long' }, { noBag: true, scale: 1.2 });
    kid.root.position.set(1.5, 0, 0);
    kid.root.rotation.y = -1;
    teacher.root.position.set(-1.6, 0, 0);
    teacher.root.rotation.y = 0.8;
    scene.add(kid.root, teacher.root);
    const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 60);
    cam.position.set(0, 1.9, 10.6);
    cam.lookAt(0, 1.55, 0);
    const el = World3D.ok ? World3D.renderer.domElement : { width: w, height: h };
    const k = Math.min(1.6, el.width / w, el.height / h);
    const pics = [0, 0.25, 0.5, 0.75, 1].map((b) => {
      this.pose(kid, b);
      return World3D.snapshot(scene, cam, Math.round(w * k), Math.round(h * k));
    });
    World3D.dispose({ scene });
    return pics;
  },
};
