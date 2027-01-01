'use strict';
/*
 * PREP (등교준비, 3D 내 방): ① 알림장 확인 → ② 자유 코디(추천 코디면 보너스 별) → ③ 가방 챙기기 → COMMUTE
 * 판정·HUD는 논리 1280×720, 3D 물체의 화면 범위는 World3D.hudRect로 구한다.
 */
const PREP_ITEM = 120; // 준비물 카드 크기
const DRESS_X = 540; // 코디 HUD 시작 x
const AVATAR_POS = [-1.6, 0, 0.6];
const BAG_POS = [3.4, 0, -0.6];
// 코디 카드 그림: 어디를(y, 높이) 어느 방향에서 찍는지
const CLOSET_PAGE = 15; // 옷장 한 쪽에 보이는 카드 수 (5열 3줄)

Scenes.PREP = {
  pausable: true,
  guideLive: true, // 안내 중에도 카메라가 다음 자리로 움직인다

  enter() {
    this.day = G.save.day;
    this.t = 0;
    this.step = 'note'; // note → dress → bag
    this.noteOpen = false;
    this.openTab('top');
    this.dressDone = 0; // 다음 단계로 넘어가기까지 남은 시간
    this.offer = false; // 추천과 달라 「이대로 갈래요」를 보여 주는 중
    this.spin = 0; // 아바타 방향 (끌어서 돌림)
    this.spinDrag = null;
    this.drag = null;
    this.hintT = 0;
    this.packed = 0;
    this.bagPop = 0;
    this.wallArt = null;
    this.buildItems();
    this.buildRoom();
    this.say(`${U.callName(G.save.avatar.name)}, 알림장을 눌러 봐!`);
    Guide.first('note', () => {
      if (!Guide.seen('mood')) Guide.first('mood', () => {});
      else if (!Morning.begun()) showToast(`${Mood.face()} ${Mood.reason(this.day)}`); // 기분 이야기는 일어날 때 봤다
    });
  },
  guideId() {
    return this.dressDone > 0 ? null : this.step;
  },

  // ───────── 3D 방 ─────────
  buildRoom() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#fdf0d5');
    World3D.addLights(scene, { sun: [4, 10, 8], shadowSize: 9, intensity: 1.3 });
    const M = (c) => World3D.mat(c);
    const add = (geo, color, x, y, z, o = {}) => {
      const m = World3D.mesh(geo, M(color), { x, y, z, ...o });
      scene.add(m);
      return m;
    };
    // 바닥·벽
    const floor = add(new THREE.PlaneGeometry(16, 14), '#e9c46a', 0, 0, 0, { cast: false, receive: true });
    floor.rotation.x = -Math.PI / 2;
    for (let i = -7; i <= 7; i += 1.6) add(new THREE.BoxGeometry(0.04, 0.01, 14), '#ddb45b', i, 0.005, 0, { cast: false });
    add(new THREE.BoxGeometry(16, 8, 0.3), '#ffe8d6', 0, 4, -5.2, { cast: false, receive: true });
    add(new THREE.BoxGeometry(0.3, 8, 14), '#ffd6e0', -7, 4, 0, { cast: false, receive: true });
    add(new THREE.BoxGeometry(16, 0.4, 0.34), '#f4a261', 0, 0.2, -5.0, { cast: false });
    // 러그
    const rug = add(new THREE.CylinderGeometry(2.2, 2.2, 0.04, 32), '#cdb4db', AVATAR_POS[0], 0.02, AVATAR_POS[2], { cast: false, receive: true });
    rug.receiveShadow = true;
    // 창문 (오늘 날씨)
    const weather = Day.weather(this.day);
    const skyColor = { sunny: '#74c0fc', cloudy: '#adb5bd', rain: '#5c7cfa', snow: '#b6cbe0' }[weather];
    add(new THREE.BoxGeometry(3.6, 2.6, 0.2), '#ffffff', -2.2, 3.6, -5.0, { cast: false });
    const sky = World3D.mesh(new THREE.PlaneGeometry(3.2, 2.2), World3D.basic(skyColor), { x: -2.2, y: 3.6, z: -4.88, cast: false });
    scene.add(sky);
    add(new THREE.BoxGeometry(0.08, 2.2, 0.1), '#ffffff', -2.2, 3.6, -4.84, { cast: false });
    this.rain = [];
    if (weather === 'sunny') {
      scene.add(World3D.mesh(new THREE.CircleGeometry(0.45, 20), World3D.basic('#ffd43b'), { x: -1.2, y: 4.2, z: -4.86, cast: false }));
    } else {
      for (const [x, y] of [[-3, 4.2], [-1.6, 4.3]]) scene.add(World3D.mesh(new THREE.CircleGeometry(0.4, 16), World3D.basic('#f1f3f5'), { x, y, z: -4.86, cast: false }));
      if (weather === 'rain' || weather === 'snow') {
        for (let i = 0; i < 14; i++) {
          const d = World3D.mesh(weather === 'snow' ? new THREE.CircleGeometry(0.06, 8) : new THREE.BoxGeometry(0.03, 0.22, 0.01), World3D.basic(weather === 'snow' ? '#ffffff' : '#dbe4ff'), { x: -3.6 + Math.random() * 2.8, y: 2.6 + Math.random() * 2, z: -4.85, cast: false });
          scene.add(d);
          this.rain.push(d);
        }
      }
    }
    // 커튼
    for (const x of [-4.2, -0.2]) add(new THREE.BoxGeometry(0.5, 3, 0.15), '#ff8fab', x, 3.6, -4.8, { cast: false });
    // 침대
    add(new THREE.BoxGeometry(3, 0.7, 5), '#b197fc', -5.3, 0.35, -2.3);
    add(new THREE.BoxGeometry(2.8, 0.3, 4.8), '#ffffff', -5.3, 0.85, -2.3);
    this.pillow = add(new THREE.BoxGeometry(1.6, 0.35, 0.9), '#fff3bf', -5.3, 1.15, -4.1);
    // 이불: 이불 정리를 안 했으면 구겨져 있다
    this.blanket = new THREE.Group();
    this.blanket.add(World3D.mesh(new THREE.BoxGeometry(2.96, 0.24, 3.4), M('#74c0fc')), World3D.mesh(new THREE.BoxGeometry(2.98, 0.26, 0.5), M('#ffffff'), { z: -1.5 }));
    this.lumps = [[-0.8, 0.3, 0.5], [0.5, 0.45, 0.1], [0.1, 0.3, 0.9]].map(([x, y, z]) => World3D.mesh(new THREE.SphereGeometry(0.62, 14, 10), M('#74c0fc'), { x, y, z }));
    this.blanket.add(...this.lumps);
    scene.add(this.blanket);
    this.poseBlanket(Morning.has(2) ? 1 : 0);
    add(new THREE.BoxGeometry(3, 1.6, 0.3), '#9775fa', -5.3, 0.8, -4.85);
    // 책상과 의자
    add(new THREE.BoxGeometry(3.6, 0.2, 1.8), '#b08968', 2.6, 1.5, -3.9);
    for (const [x, z] of [[1, -4.6], [4.2, -4.6], [1, -3.2], [4.2, -3.2]]) add(new THREE.BoxGeometry(0.18, 1.5, 0.18), '#7f5539', x, 0.75, z);
    add(new THREE.BoxGeometry(1.2, 0.15, 1.2), '#e76f51', 2.2, 0.9, -2.4);
    add(new THREE.BoxGeometry(1.2, 1.2, 0.15), '#e76f51', 2.2, 1.5, -1.85);
    // 책꽂이 책
    ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b'].forEach((c, i) => add(new THREE.BoxGeometry(0.2, 0.7, 0.55), c, 3.6 + i * 0.22, 1.95, -4.5));
    this.hangArt(scene);
    // 알림장 (반짝임)
    this.note = new THREE.Group();
    this.note.position.set(1.9, 1.62, -3.7);
    this.note.add(World3D.mesh(new THREE.BoxGeometry(1.1, 0.08, 0.8), M('#ffe066')));
    this.note.add(World3D.mesh(new THREE.BoxGeometry(0.06, 0.09, 0.8), M('#e09f3e'), { x: -0.5 }));
    this.noteGlow = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.3, depthWrite: false }));
    this.note.add(this.noteGlow);
    scene.add(this.note);
    // 아바타·짝꿍
    this.avatar = buildAvatar(G.save.avatar.look);
    this.avatar.root.position.set(...AVATAR_POS);
    scene.add(this.avatar.root);
    this.puppy = buildPuppy();
    this.puppy.root.position.set(AVATAR_POS[0] + 1.6, 0, AVATAR_POS[2] + 0.8);
    this.puppy.root.rotation.y = -0.4;
    scene.add(this.puppy.root);
    // 책가방 (바닥, 열린 모양)
    this.bag = new THREE.Group();
    this.bag.position.set(...BAG_POS);
    scene.add(this.bag);
    this.buildBag();

    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
    this.cam = { pos: new THREE.Vector3(0.5, 5, 9.5), look: new THREE.Vector3(0.5, 1.6, -1.5) };
    camera.position.copy(this.cam.pos);
    camera.lookAt(this.cam.look);
    this.three = { scene, camera };
  },

  /** 이불 모양: k 0 구겨짐 → 1 반듯함, cover 1이면 아이를 덮고 있다 */
  poseBlanket(k, cover = 0) {
    const b = this.blanket;
    b.position.set(-5.3, 1.08 + cover * 0.4, U.lerp(-0.75, -1.5, k));
    b.rotation.y = (1 - k) * 0.3;
    b.scale.set(U.lerp(0.85, 1, k), 1 + cover * 3.2, U.lerp(0.45, 1, k));
    for (const l of this.lumps) {
      l.visible = k < 0.98;
      l.scale.set(1, Math.max(0.01, 1 - k), 1 / b.scale.z * 0.8);
    }
  },

  /** 전시실에서 고른 내 그림 한 점을 책상 위 벽에 건다 */
  hangArt(scene) {
    const work = Gallery.wall();
    if (!work) return;
    const im = new Image();
    im.onload = () => {
      if (!this.three || this.three.scene !== scene) return; // 벌써 방을 떠났다
      const tex = new THREE.Texture(im);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      scene.add(World3D.mesh(new THREE.BoxGeometry(2.9, 1.76, 0.12), World3D.mat('#a47148'), { x: 2.5, y: 3.9, z: -5, cast: false }));
      this.wallArt = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 1.54), new THREE.MeshBasicMaterial({ map: tex }));
      this.wallArt.position.set(2.5, 3.9, -4.92);
      scene.add(this.wallArt);
    };
    im.src = work.img;
  },
  buildBag() {
    while (this.bag.children.length) {
      const c = this.bag.children.pop();
      c.traverse((o) => o.geometry && o.geometry.dispose());
    }
    const item = Wardrobe.item('bag', G.save.avatar.look.bag);
    const color = item.color;
    const body = World3D.mesh(new THREE.BoxGeometry(1.6, 1.7, 0.8), World3D.mat(color), { y: 0.85 });
    const pocket = World3D.mesh(new THREE.BoxGeometry(1.1, 0.6, 0.2), World3D.mat('#ffffff'), { y: 0.55, z: 0.48 });
    const flap = World3D.mesh(new THREE.BoxGeometry(1.6, 0.12, 0.85), World3D.mat(color), { y: 1.75, z: -0.4 });
    flap.rotation.x = -1.1;
    const inside = World3D.mesh(new THREE.BoxGeometry(1.4, 0.04, 0.6), World3D.mat('#495057'), { y: 1.71, cast: false });
    this.bag.add(body, pocket, flap, inside);
    if (item.rainbow) {
      ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7'].forEach((c, i) => this.bag.add(World3D.mesh(new THREE.BoxGeometry(1.62, 0.12, 0.82), World3D.mat(c), { y: 1.5 - i * 0.28 })));
    }
    this.bagBody = body;
  },

  buildItems() {
    const noted = Day.notedItem(this.day);
    const need = Day.neededItems(this.day).map((i) => ({ ...i, need: true, noted: i === noted }));
    const extra = U.shuffle(Day.DISTRACTORS).slice(0, Day.distractorCount(this.day)).map((i) => ({ ...i, need: false }));
    this.items = U.shuffle([...need, ...extra]).map((it, i) => {
      const hx = 150 + (i % 3) * 145;
      const hy = 120 + Math.floor(i / 3) * 145;
      return { ...it, hx, hy, x: hx, y: hy, packed: false, wrong: 0, shake: 0, returning: false };
    });
    this.needTotal = need.length;
  },

  say(text) {
    this.msg = text;
  },

  // ───────── 카메라 ─────────
  /** focus(3D)가 HUD 좌표 hudX에 보이도록 카메라 목표를 정한다. */
  aim(focus, hudX, dist, height, lookH) {
    const cam = this.three.camera;
    const aspect = window.innerWidth / window.innerHeight;
    const fx = (view.ox + hudX * view.scale) / window.innerWidth;
    const halfW = Math.tan((cam.fov * Math.PI) / 360) * dist * aspect;
    const off = (0.5 - fx) * 2 * halfW;
    this.cam.pos.set(focus[0] + off, height, focus[2] + dist);
    this.cam.look.set(focus[0] + off, lookH, focus[2]);
  },

  update(dt) {
    this.t += dt;
    this.hintT = Math.max(0, this.hintT - dt);
    this.bagPop = Math.max(0, this.bagPop - dt);
    if (this.dressDone > 0) {
      this.dressDone -= dt;
      if (this.dressDone <= 0) this.toBag();
    }
    // 카메라 목표
    if (this.step === 'note') {
      this.cam.pos.set(0.4, 5.2, 9.6);
      this.cam.look.set(0.6, 1.6, -1.6);
    } else if (this.step === 'dress') {
      this.aim(AVATAR_POS, 270, 7.2, 2.6, 1.4);
    } else {
      this.aim(BAG_POS, 960, 7, 3.4, 1.0);
    }
    const cam = this.three.camera;
    const k = Math.min(1, dt * 4);
    cam.position.lerp(this.cam.pos, k);
    if (!this.curLook) this.curLook = this.cam.look.clone();
    this.curLook.lerp(this.cam.look, k);
    cam.lookAt(this.curLook);
    // 아바타
    const av = this.avatar.root;
    if (this.step === 'dress') {
      av.rotation.y = U.lerp(av.rotation.y, this.spin, Math.min(1, dt * 12));
    } else {
      const target = this.step === 'bag' ? 0.6 : 0.3;
      av.rotation.y = U.lerp(av.rotation.y, target, Math.min(1, dt * 5));
      this.spin = av.rotation.y;
    }
    this.avatar.update(dt, false);
    this.puppy.update(dt, false);
    if (this.step === 'dress' && !this.noteOpen) DressCard.next(this.closet().map((it) => ({ cat: this.tab, id: it.id })));
    // 알림장 반짝임, 비, 가방 통통
    this.noteGlow.visible = this.step === 'note';
    this.noteGlow.scale.setScalar(1 + Math.sin(this.t * 5) * 0.12);
    this.note.position.y = 1.62 + (this.step === 'note' ? Math.abs(Math.sin(this.t * 3)) * 0.12 : 0);
    for (const d of this.rain) {
      d.position.y -= dt * (Day.weather(this.day) === 'snow' ? 0.6 : 2.4);
      if (d.position.y < 2.6) d.position.y = 4.6;
    }
    const pop = this.bagPop > 0 ? 1 + Math.sin(this.bagPop * 20) * 0.08 : 1;
    this.bag.scale.setScalar(pop);
    // 준비물 카드 되돌아가기
    for (const it of this.items) {
      if (it.shake > 0) {
        it.shake -= dt;
        if (it.shake <= 0) it.returning = true;
      } else if (it.returning) {
        const kk = Math.min(1, dt * 12);
        it.x = U.lerp(it.x, it.hx, kk);
        it.y = U.lerp(it.y, it.hy, kk);
        if (Math.hypot(it.x - it.hx, it.y - it.hy) < 2) {
          it.x = it.hx;
          it.y = it.hy;
          it.returning = false;
        }
      }
    }
  },

  onPause() {
    if (this.drag) {
      this.drag.it.returning = true;
      this.drag = null;
    }
    this.spinDrag = null;
  },

  // ───────── 그리기 ─────────
  render() {
    this.drawSteps();
    if (this.step === 'note') this.renderNoteStep();
    else if (this.step === 'dress') this.renderDress();
    else this.renderBag();
    D.msgBar(this.msg, 20, this.step === 'dress' ? 480 : 740);
    if (this.step !== 'note') D.button({ id: 'note-reopen', x: 20, y: 470, w: 110, h: 100, label: '📒', size: 56, onTap: () => this.openNote() });
    if (this.noteOpen) this.renderNote();
  },

  drawSteps() {
    const steps = [['note', '① 알림장'], ['dress', '② 코디'], ['bag', '③ 가방']];
    const idx = steps.findIndex((s) => s[0] === this.step);
    steps.forEach(([, label], i) => {
      const x = 560 + i * 196;
      const cur = i === idx;
      D.rr(x, 20, 180, 64, 32, cur ? '#ff9f1c' : i < idx ? '#95d5b2' : '#ffffff', '#2b2d42', 3);
      D.text(i < idx ? '✔ ' + label.slice(2) : label, x + 90, 53, { size: 28, color: cur ? '#ffffff' : '#2b2d42' });
    });
  },

  // ① 알림장
  renderNoteStep() {
    const cam = this.three.camera;
    const r = World3D.hudRect(this.note.children[0], cam, 30);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const w = Math.max(160, r.w);
    const h = Math.max(140, r.h);
    G.buttons.push({ x: cx - w / 2, y: cy - h / 2, w, h, key: 'note-open', onTap: () => this.openNote() });
    D.emoji('👆', cx + 40, cy + 80 + Math.sin(this.t * 6) * 6, 60);
    D.text('알림장', cx, cy - 70, { size: 34, color: '#7f5539', outline: '#ffffff' });
  },

  openNote() {
    this.noteOpen = true;
    Sfx.tap();
  },

  closeNote() {
    this.noteOpen = false;
    Voice.stop();
    if (this.step === 'note') {
      this.step = 'dress';
      Morning.reward(MORNING_BIT.note, 640, 250);
      this.say('마음에 드는 옷을 골라 입어요');
      Guide.first('dress', () => {});
    }
  },

  renderNote() {
    const day = this.day;
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(190, 70, 900, 600, 28, '#fffbe6', '#e09f3e', 5);
    ctx.strokeStyle = '#f1dca7';
    ctx.lineWidth = 2;
    for (let y = 186; y < 540; y += 52) {
      ctx.beginPath();
      ctx.moveTo(220, y);
      ctx.lineTo(1060, y);
      ctx.stroke();
    }
    const wi = Day.weatherInfo(day);
    D.text(`📒 ${Day.weekdayName(day)} · ${wi.icon} ${wi.name}${Day.special(day) ? ` · ${Day.special(day).icon} ${Day.special(day).name}` : ''}`, 640, 126, { size: Day.special(day) ? 38 : 44 });
    D.text('오늘 시간표', 410, 210, { size: 30, color: '#e76f51' });
    Day.periods(day).forEach((p, i) => D.text(`${p.label}  ${p.name}`, 240, 262 + i * 52, { size: 28, align: 'left' }));
    D.text('준비물', 860, 210, { size: 30, color: '#e76f51' });
    const noted = Day.notedItem(day);
    const basics = Day.neededItems(day).filter((it) => it !== noted);
    const gap = basics.length > 3 ? 39 : 48;
    basics.forEach((it, i) => {
      drawItemIcon(it, 760, 254 + i * gap, 36);
      D.text(it.name, 795, 256 + i * gap, { size: 28, align: 'left' });
    });
    if (noted) {
      D.rr(716, 398, 344, 108, 20, '#fff3bf', '#f59f00', 3);
      D.text('✏️ 어제 적어 온 준비물', 888, 424, { size: 24, color: '#e8590c' });
      drawItemIcon(noted, 760, 470, 46);
      D.text(noted.name, 800, 472, { size: 34, align: 'left' });
    }
    D.rr(230, 516, 820, 50, 25, '#fff3bf');
    D.text(`오늘의 추천 코디: ${Wardrobe.recommend(day).text}`, 640, 542, { size: 28, color: '#7f5539' });
    if (Voice.ok) D.button({ id: 'note-speak', x: 250, y: 578, w: 240, h: 96, label: '🔊 읽어 줘', size: 34, onTap: () => Voice.ask(Day.noteSpeech(day)) });
    D.button({ id: 'note-close', x: 700, y: 578, w: 340, h: 96, label: '다 읽었어요 ✔', fill: '#06d6a0', color: '#ffffff', size: 36, onTap: () => this.closeNote() });
  },

  // ② 자유 코디
  setLook(cat, value) {
    Wardrobe.putOn(cat, value);
    Store.persist();
    this.avatar = replaceAvatar(this.three.scene, this.avatar, G.save.avatar.look);
    this.avatar.root.rotation.y = this.spin;
    if (cat === 'bag') this.buildBag();
    this.offer = false;
    Sfx.tap();
  },

  /** 지금 탭의 아이템 (가진 것만) */
  closet() {
    return Wardrobe.ownedItems(this.tab);
  },
  openTab(cat) {
    this.tab = cat;
    this.page = Math.floor(Math.max(0, this.closet().findIndex((it) => it.id === G.save.avatar.look[cat])) / CLOSET_PAGE);
  },

  renderDress() {
    const look = G.save.avatar.look;
    const rec = Wardrobe.recommend(this.day);
    D.rr(20, 104, 500, 56, 28, 'rgba(255,255,255,0.9)', '#f59f00', 3);
    D.text(`추천: ${rec.text}`, 270, 133, { size: 26, color: '#7f5539' });
    D.text('↔ 끌어서 돌려 보기', 270, 580, { size: 24, color: '#7f5539', outline: '#ffffff' });
    // 파츠 탭 (한 줄 7칸)
    Wardrobe.CATS.forEach((c, i) => {
      const x = DRESS_X + i * 104;
      const on = this.tab === c.cat;
      D.button({
        id: 'tab-' + c.cat, x, y: 104, w: 100, h: 96, fill: on ? '#ff9f1c' : '#ffffff',
        draw: (bx, by) => {
          D.emoji(c.icon, bx + 50, by + 36, 38);
          D.text(c.label, bx + 50, by + 76, { size: c.label.length > 3 ? 17 : 20, color: on ? '#ffffff' : '#2b2d42' });
        },
        onTap: () => {
          this.openTab(c.cat);
          Sfx.tap();
        },
      });
    });
    // 아이템 카드 (5열 3줄, 넘으면 다음 쪽)
    const all = this.closet();
    const pages = Math.ceil(all.length / CLOSET_PAGE);
    const list = all.slice(this.page * CLOSET_PAGE, (this.page + 1) * CLOSET_PAGE);
    list.forEach((it, i) => {
      const on = look[this.tab] === it.id;
      const thumb = DressCard.get(this.tab, it.id);
      D.button({
        id: `item-${this.tab}-${it.id}`, x: DRESS_X + (i % 5) * 147, y: 208 + Math.floor(i / 5) * 100, w: 142, h: 96, fill: '#ffffff', r: 18,
        draw: (bx, by) => {
          if (thumb) ctx.drawImage(thumb, bx + 6, by + 5, 130, 64);
          else if (it.icon) D.emoji(it.icon, bx + 71, by + 36, 40);
          if (on) D.rr(bx, by, 142, 96, 18, null, '#ff9f1c', 7);
          D.text(it.name, bx + 71, by + 80, { size: 19, color: '#2b2d42' });
        },
        onTap: () => {
          if (this.dressDone <= 0) this.setLook(this.tab, it.id);
        },
      });
    });
    // 색 고르기: 머리색, 또는 상의·하의·신발 색 (첫 칸은 원래 색)
    const colorKey = this.tab === 'hair' ? 'hairColor' : Wardrobe.COLOR_KEY[this.tab];
    if (pages > 1) {
      for (const [id, label, x, step] of [['closet-prev', '◀', DRESS_X + 150, -1], ['closet-next', '▶', DRESS_X + 460, 1]]) {
        D.button({
          id, x, y: 510, w: 120, h: 96, label, size: 40, disabled: this.page + step < 0 || this.page + step >= pages,
          onTap: () => {
            this.page += step;
            Sfx.tap();
          },
        });
      }
      D.text(`${this.page + 1} / ${pages}`, DRESS_X + 365, 560, { size: 34 });
    } else if (!colorKey) D.text('🏪 편의점에서 더 살 수 있어요', DRESS_X + 365, 560, { size: 26, color: '#7f5539', outline: '#ffffff' });
    if (colorKey) {
      (this.tab === 'hair' ? Wardrobe.HAIR_COLORS : Wardrobe.COLORS).forEach((c, i) => {
        const on = (look[colorKey] || 'auto') === c;
        D.button({
          id: (this.tab === 'hair' ? 'haircolor-' : 'color-') + i, x: DRESS_X + i * 92, y: 510, w: 90, h: 96, fill: '#ffffff', r: 18,
          draw: (bx, by) => {
            D.circle(bx + 45, by + (c === 'auto' ? 36 : 48), c === 'auto' ? 24 : 30, c === 'auto' ? Wardrobe.item(this.tab, look[this.tab]).color : c, '#adb5bd', 2);
            if (c === 'auto') D.text('원래 색', bx + 45, by + 78, { size: 19 });
            if (on) D.rr(bx, by, 90, 96, 18, null, '#ff9f1c', 7);
          },
          onTap: () => {
            if (this.dressDone <= 0) this.setLook(colorKey, c);
          },
        });
      });
    }
    if (this.offer) {
      D.button({ id: 'dress-anyway', x: 612, y: 610, w: 260, h: 96, label: '이대로 갈래요', fill: '#4dabf7', color: '#ffffff', size: 30, onTap: () => this.toBag() });
    }
    D.button({ id: 'dress-done', x: 884, y: 610, w: 380, h: 96, label: '다 입었어요', fill: '#ff9f1c', color: '#ffffff', size: 38, disabled: this.dressDone > 0, onTap: () => this.checkDress() });
  },

  checkDress() {
    const ok = Wardrobe.matches(this.day, G.save.avatar.look);
    if (ok) {
      if (G.save.bonusDay !== this.day) {
        G.save.bonusDay = this.day;
        G.dayLog.bonus = true;
        addPoint(270, 300);
        this.say(LINES.dress.bonus);
      } else {
        this.say(LINES.dress.fine);
        Sfx.good();
      }
      this.offer = false;
      this.dressDone = 1.4;
    } else {
      this.offer = true;
      this.say(LINES.dress.more);
    }
  },

  toBag() {
    this.dressDone = 0;
    this.offer = false;
    this.step = 'bag';
    Morning.reward(MORNING_BIT.dress, 270, 300);
    this.say('알림장 준비물을 가방에 넣어요');
    Guide.first('bag', () => {});
  },

  // ③ 가방 챙기기
  bagRect() {
    return World3D.hudRect(this.bagBody, this.three.camera, 40);
  },

  renderBag() {
    const b = this.bagRect();
    const over = this.drag && U.inRect({ x: this.drag.it.x + PREP_ITEM / 2, y: this.drag.it.y + PREP_ITEM / 2 }, b);
    if (over) D.rr(b.x, b.y, b.w, b.h, 30, 'rgba(255, 214, 10, 0.35)', '#ffd43b', 5);
    // 가방에 넣은 것
    const packed = this.items.filter((i) => i.packed);
    packed.forEach((it, i) => drawItemIcon(it, b.x + b.w / 2 - (packed.length - 1) * 26 + i * 52, b.y - 30, 44));
    D.text(`${this.packed} / ${this.needTotal}`, b.x + b.w / 2, b.y + b.h / 2 + 20, { size: 44, color: '#ffffff', outline: 'rgba(0,0,0,0.45)' });

    const dragging = this.drag && this.drag.it;
    for (const it of this.items) {
      if (it.packed || it === dragging) continue;
      this.drawItemCard(it);
    }
    if (dragging) this.drawItemCard(dragging, true);
    if (this.packed >= this.needTotal) {
      D.button({ id: 'go-school', x: 900, y: 610, w: 360, h: 96, label: '학교 가자! 🚶', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => goto('COMMUTE') });
    }
  },

  drawItemCard(it, lifted) {
    const sx = it.shake > 0 ? Math.sin(it.shake * 50) * 8 : 0;
    const x = it.x + sx;
    const y = it.y - (lifted ? 6 : 0);
    if (this.hintT > 0 && it.need && Math.sin(this.t * 10) > -0.3) D.rr(x - 8, y - 8, PREP_ITEM + 16, PREP_ITEM + 16, 26, 'rgba(255, 214, 10, 0.75)');
    D.rr(x, y + (lifted ? 8 : 4), PREP_ITEM, PREP_ITEM, 20, 'rgba(0,0,0,0.15)');
    D.rr(x, y, PREP_ITEM, PREP_ITEM, 20, '#ffffff', it.shake > 0 ? '#e63946' : '#2b2d42', 3);
    drawItemIcon(it, x + 60, y + 48, 52);
    D.text(it.name, x + 60, y + 100, { size: it.name.length > 5 ? 17 : 22 });
  },

  // ───────── 입력 ─────────
  onDown(p) {
    if (this.noteOpen) return;
    if (this.step === 'dress') {
      if (p.x < DRESS_X - 10 && p.y > 170 && p.y < 600) this.spinDrag = { id: p.id, x: p.x };
      return;
    }
    if (this.step !== 'bag' || this.drag) return;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.packed || it.returning || it.shake > 0) continue;
      if (U.inRect(p, { x: it.x, y: it.y, w: PREP_ITEM, h: PREP_ITEM })) {
        this.drag = { it, id: p.id, dx: p.x - it.x, dy: p.y - it.y };
        Sfx.tap();
        return;
      }
    }
  },

  onMove(p) {
    if (this.spinDrag && p.id === this.spinDrag.id) {
      this.spin += (p.x - this.spinDrag.x) * 0.015;
      this.spinDrag.x = p.x;
      return;
    }
    if (!this.drag || p.id !== this.drag.id) return;
    this.drag.it.x = U.clamp(p.x - this.drag.dx, 0, W - PREP_ITEM);
    this.drag.it.y = U.clamp(p.y - this.drag.dy, 0, H - PREP_ITEM);
  },

  onUp(p, cancelled) {
    if (this.spinDrag && p.id === this.spinDrag.id) {
      this.spinDrag = null;
      return;
    }
    if (!this.drag || p.id !== this.drag.id) return;
    const it = this.drag.it;
    this.drag = null;
    const center = { x: it.x + PREP_ITEM / 2, y: it.y + PREP_ITEM / 2 };
    if (cancelled || !U.inRect(center, this.bagRect())) {
      it.returning = true;
      return;
    }
    if (it.need) {
      it.packed = true;
      this.packed++;
      this.bagPop = 0.4;
      addPoint(center.x, center.y);
      if (this.packed >= this.needTotal) {
        Morning.reward(MORNING_BIT.bag, 640, 300);
        this.say('준비 끝! 학교 가자!');
      }
      else this.say(it.noted ? `어제 적어 온 ${it.name}, 챙겼어요!` : `${it.name} 챙겼어요!`);
    } else {
      it.wrong++;
      it.shake = 0.3;
      Sfx.bad();
      if (it.wrong >= 2) {
        this.hintT = 3;
        this.say('반짝이는 준비물만 넣어요');
      } else {
        this.say('그건 학교에 안 가져가요!');
      }
    }
  },
};
