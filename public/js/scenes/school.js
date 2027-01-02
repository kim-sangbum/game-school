'use strict';
/*
 * SCHOOL (학교 1층, 3D 이동): 실제 배치도의 위치 관계를 단순화한 1600×1200 평면.
 *  - 북쪽: 민들레반 + 1학년 교실 1-1 ~ 1-5, 그 남쪽 면을 따라 복도(y 280~380). 서쪽 끝 현관, 동쪽 끝 운동장 쪽 문.
 *  - 복도 남쪽: 시청각실, 보건실·교장실·교무실(장식). 그 동쪽 통로(x 960~1060)로 바깥에 나간다.
 *  - 남서쪽: 식당(1층) + 체육관 계단 문(2층), 동쪽: 운동장(스탠드), 남동쪽: 병설유치원, 남쪽 끝: 정문.
 * 시간표(Day.schedule)의 다음 칸 장소 문에 닿으면 LESSON(2D)으로, 종례는 HOMEWORK_NOTE로 들어간다.
 */
const SW = 1600;
const SH = 1200;
const SCHOOL_SPEED = 220;
const CORRIDOR_Y = 330;
const COURT_X = 1010;
const WALL_H = 3.2;

Scenes.SCHOOL = {
  ...Walk3D,
  pausable: true,

  enter(arg = {}) {
    const N = window.NEIGHBORHOOD;
    const sv = G.save;
    if (sv.arrivedDay !== sv.day) {
      sv.arrivedDay = sv.day;
      Store.persist();
    }
    this.t = 0;
    this.mode = 'walk';
    this.speed = SCHOOL_SPEED;
    this.joy = null;
    this.camDrag = null;
    this.buddySay = null;
    this.msgCd = 0;
    this.index = School.period();
    this.slot = School.slot(this.index);

    // 방: 북쪽 줄은 교실, 복도 남쪽은 시청각실·교무 공간. door = 문 앞 바닥 판정 상자
    const my = N.myClass;
    this.rooms = [{ id: 'special', label: '민들레반', x: 220, y: 100, w: 200, h: 180, color: '#d3f9d8', say: '여기는 민들레반이에요' }];
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      this.rooms.push({
        id: n === my ? 'class' : 'class' + n, label: n === my ? `1-${n} 우리 반` : `1-${n}`, x: 440 + i * 190, y: 100, w: 180, h: 180,
        color: n === my ? '#ffe066' : '#fff3bf', say: n === my ? null : `여기는 1학년 ${n}반이에요. 우리 반은 ${my}반!`,
      });
    }
    this.rooms.push(
      { id: 'av', label: '시청각실', x: 300, y: 390, w: 400, h: 250, color: '#ffc9c9', doorSide: 'N' },
      { id: 'nurse', label: '보건실', x: 760, y: 390, w: 150, h: 100, color: '#e7f5ff', say: '보건실은 아플 때 와요', doorSide: 'N' },
      { id: 'office', label: '교무실', x: 760, y: 495, w: 150, h: 100, color: '#f1f3f5' },
      { id: 'principal', label: '교장실', x: 760, y: 600, w: 150, h: 100, color: '#f1f3f5' },
      { id: 'cafeteria', label: '식당', x: 250, y: 760, w: 400, h: 300, color: '#ffd8a8', doorSide: 'E', doorY: 1000 },
      { id: 'kinder', label: window.NEIGHBORHOOD.kinder, x: 1150, y: 1050, w: 350, h: 130, color: '#ffc8dd' },
    );
    for (const r of this.rooms) {
      if (r.y === 100) r.door = { x: r.x + r.w / 2 - 50, y: 282, w: 100, h: 26 };
      else if (r.doorSide === 'N') r.door = { x: r.x + r.w / 2 - 50, y: 352, w: 100, h: 28 };
      else if (r.doorSide === 'E') r.door = { x: r.x + r.w, y: r.doorY - 40, w: 50, h: 80 };
    }
    // 바깥 장소
    this.spots = {
      gym: { id: 'gym', label: '체육관 (2층) ↑', door: { x: 650, y: 790, w: 50, h: 80 } },
      playground: { id: 'playground', label: '운동장', door: { x: 1160, y: 660, w: 110, h: 90 } },
    };
    // 벽
    this.walls = [
      ...this.rooms.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
      { x: 200, y: 90, w: 1200, h: 10 }, // 교실 줄 뒤
      { x: 200, y: 90, w: 20, h: 190 }, // 민들레반 서쪽
      { x: 420, y: 100, w: 20, h: 180 },
      ...[0, 1, 2, 3, 4].map((i) => ({ x: 620 + i * 190, y: 100, w: 10, h: 180 })),
      { x: 200, y: 380, w: 100, h: 10 }, // 복도 남쪽 벽 (통로 x 960~1060은 열림)
      { x: 700, y: 380, w: 60, h: 10 },
      { x: 910, y: 380, w: 50, h: 10 },
      { x: 1060, y: 380, w: 340, h: 10 },
      { x: 200, y: 380, w: 20, h: 380 }, // 서쪽 벽 아래 (현관 위쪽 열림)
      { x: 1110, y: 470, w: 30, h: 170 }, // 운동장 서쪽 스탠드 (y 640~760 입구)
      { x: 1110, y: 760, w: 30, h: 170 },
      { x: 1150, y: 410, w: 380, h: 30 }, // 북쪽 스탠드
    ];
    // 시작 위치
    this.player = { x: 150, y: CORRIDOR_Y, moving: false, face: Math.PI / 2 };
    this.yaw = -Math.PI / 2;
    if (arg.from) {
      const p = this.placePoint(arg.from);
      this.player.x = p.x;
      this.player.y = p.y;
      this.player.face = 0;
      this.yaw = 0;
    } else if (arg.route === 'main') {
      this.player = { x: COURT_X, y: 1140, moving: false, face: Math.PI };
      this.yaw = 0;
    }
    this.buddy = { x: this.player.x - 40, y: this.player.y + 30 };
    if (arg.at) {
      // 스티커북에서 돌아옴: 서 있던 자리·시점 그대로
      Object.assign(this.player, arg.at.player);
      this.buddy = arg.at.buddy;
      this.yaw = arg.at.yaw;
    }
    this.build3D();
    this.setTarget();
    this.followCamera(1);
  },

  /** 장소 이름 → 그 문 앞 평면 좌표 (길잡이·돌아올 때 시작 위치) */
  placePoint(place) {
    const door = this.doorOf(place);
    if (!door) return { x: 150, y: CORRIDOR_Y };
    if (door.y < 380) return { x: door.x + door.w / 2, y: CORRIDOR_Y + 10 };
    if (place === 'playground') return { x: door.x + 50, y: door.y + door.h / 2 };
    return { x: door.x + door.w + 30, y: door.y + door.h / 2 };
  },
  doorOf(place) {
    if (this.spots[place]) return this.spots[place].door;
    const r = this.rooms.find((rm) => rm.id === place);
    return r ? r.door : null;
  },
  placeName(place) {
    return { class: `1학년 ${window.NEIGHBORHOOD.myClass}반 교실`, playground: '운동장', gym: '체육관 (2층)', av: '시청각실', cafeteria: '식당' }[place];
  },

  setTarget() {
    this.slot = School.slot(this.index);
    if (!this.slot) return;
    const door = this.doorOf(this.slot.place);
    this.target = door;
    const tp = { x: door.x + door.w / 2, y: door.y + door.h / 2 }; // 길잡이 끝 = 문 가운데
    const from = { x: this.player.x, y: this.player.y };
    // 길잡이 경로: 복도 가운데 줄과 바깥 통로(x 1010)를 지난다
    const inCorr = (pt) => pt.y < 390;
    let pts;
    if (inCorr(from) && inCorr(tp)) pts = [[from.x, from.y], [from.x, CORRIDOR_Y], [tp.x, CORRIDOR_Y], [tp.x, tp.y]];
    else if (inCorr(from)) pts = [[from.x, from.y], [from.x, CORRIDOR_Y], [COURT_X, CORRIDOR_Y], [COURT_X, tp.y], [tp.x, tp.y]];
    else if (inCorr(tp)) pts = [[from.x, from.y], [COURT_X, from.y], [COURT_X, CORRIDOR_Y], [tp.x, CORRIDOR_Y], [tp.x, tp.y]];
    else pts = [[from.x, from.y], [COURT_X, from.y], [COURT_X, tp.y], [tp.x, tp.y]];
    this.guide = pts;
    if (this.trail) {
      this.three.scene.remove(this.trail);
      this.trail.geometry.dispose();
    }
    this.trail = this.footprints(pts, '#ffb703');
    this.three.scene.add(this.trail);
    const c = w3(door.x + door.w / 2, door.y + door.h / 2);
    this.marker.position.set(c.x, 0, c.z);
    const first = this.index === 0 && this.t === 0 && this.slot.place === 'class'; // 첫 교시가 시청각실인 날도 있다
    const text = first ? `${U.callName(G.save.avatar.name)}, 우리 교실로 가 보자!` : LINES.next(this.slot);
    Guide.first('school', () => this.say(text));
  },
  guideId: () => 'school',

  say(text) {
    this.buddySay = { text, t: 3 };
  },

  // ───────── 3D ─────────
  build3D() {
    const scene = new THREE.Scene();
    const weather = Day.weather(G.save.day);
    const sky = Day.weatherInfo(G.save.day).sky;
    scene.background = new THREE.Color(sky);
    scene.fog = new THREE.Fog(sky, 60, 130);
    this.sun = World3D.addLights(scene, { sun: [16, 34, 14], shadowSize: 30, intensity: weather === 'sunny' ? 1.6 : 1.1 });
    this.sunOffset = new THREE.Vector3(16, 34, 14);
    const M = (c) => World3D.mat(c);
    const flat = (x, y, w, h, color, lift) => {
      const m = World3D.mesh(new THREE.PlaneGeometry(w / U3, h / U3), M(color), { cast: false, receive: true });
      m.rotation.x = -Math.PI / 2;
      m.position.copy(w3(x + w / 2, y + h / 2, lift));
      scene.add(m);
      return m;
    };
    const box = (r, height, color) => {
      const m = World3D.mesh(new THREE.BoxGeometry(r.w / U3, height, r.h / U3), M(color), { receive: true });
      m.position.copy(w3(r.x + r.w / 2, r.y + r.h / 2, height / 2));
      scene.add(m);
      return m;
    };
    const label = (text, x, y, h, width, color = '#2b2d42') => {
      const s = World3D.label(text, width, { size: 64, color });
      s.position.copy(w3(x, y, h));
      scene.add(s);
      return s;
    };

    // 바닥: 풀밭, 주차장, 복도, 통로, 운동장
    flat(-800, -600, SW + 1600, SH + 1200, '#b5d99c', 0);
    flat(0, 200, 200, 600, '#ced4da', 0.01);
    flat(200, 280, 1200, 100, '#f1dca7', 0.02);
    flat(COURT_X - 50, 380, 100, SH - 380, '#e9ecef', 0.015);
    flat(650, 960, 360, 80, '#e9ecef', 0.015);
    flat(650, 780, 360, 80, '#e9ecef', 0.015);
    flat(1060, 660, 120, 100, '#e9ecef', 0.015);
    flat(1140, 440, 420, 560, '#f3d9b1', 0.02);
    for (let x = 0; x < 200; x += 60) flat(x + 10, 220, 4, 100, '#ffffff', 0.02);
    label(window.NEIGHBORHOOD.school, 800, 60, 6.5, 16);
    label('현관', 210, CORRIDOR_Y, 4.6, 4);
    label(window.NEIGHBORHOOD.mainGate, COURT_X, 1185, 3.5, 4, '#e76f51');
    label('운동장', 1350, 720, 2.6, 6, '#9c6644');

    // 방 (반투명이 되는 상자)
    this.fadeMeshes = [];
    for (const r of this.rooms) {
      const big = r.id === 'cafeteria' || r.id === 'kinder';
      const m = buildBuilding({ w: r.w / U3, d: r.h / U3, h: big ? 5 : WALL_H, base: r.color, windows: '#a5d8ff', roof: r.id === 'class' ? '#ff9f1c' : '#ced4da', floors: 1 });
      const c = w3(r.x + r.w / 2, r.y + r.h / 2);
      m.position.x = c.x;
      m.position.z = c.z;
      scene.add(m);
      this.fadeMeshes.push(m);
      const d = r.door;
      if (d) {
        const dc = w3(d.x + d.w / 2, d.y + d.h / 2);
        const vertical = r.doorSide === 'E';
        const door = World3D.mesh(new THREE.BoxGeometry(vertical ? 0.2 : 2.2, 2.6, vertical ? 2.2 : 0.2), M(r.id === 'class' ? '#e76f51' : '#8d5524'));
        door.position.set(vertical ? (r.x + r.w) / U3 + 0.1 : dc.x, 1.3, vertical ? dc.z : (r.y + r.h) / U3 + 0.1);
        scene.add(door);
      }
      const lh = (big ? 5 : WALL_H) + 1.4;
      label(r.label, r.x + r.w / 2, r.y + r.h - 10, lh, r.id === 'class' ? 7 : 5.5, r.id === 'class' ? '#e8590c' : '#2b2d42');
    }
    // 벽 (방이 아닌 것)
    for (const w of this.walls.slice(this.rooms.length)) {
      const stand = w.x >= 1110;
      if (stand) {
        box(w, 1.4, '#74c0fc');
        continue;
      }
      // 벽도 카메라와 아이 사이를 가리면 반투명 (벽마다 재질 따로)
      const wm = new THREE.MeshToonMaterial({ color: '#f8f9fa', gradientMap: World3D.gradientMap, transparent: true });
      const m = World3D.mesh(new THREE.BoxGeometry(w.w / U3, WALL_H, w.h / U3), wm, { receive: true });
      m.position.copy(w3(w.x + w.w / 2, w.y + w.h / 2, WALL_H / 2));
      m.userData.fadeMats = [wm];
      scene.add(m);
      this.fadeMeshes.push(m);
    }
    // 내 작품 4점: 우리 반 문 둘레 복도 벽
    const mine = this.rooms.find((r) => r.id === 'class');
    Show.hang3D(this, 'school', [-6.6, -2.9, 2.9, 6.6].map((dx) => ({ x: (mine.x + mine.w / 2) / U3 + dx, y: 1.95, z: (mine.y + mine.h) / U3 + 0.16, w: 2.5 })), scene);
    // 체육관 계단 문
    const gd = this.spots.gym.door;
    const gdoor = World3D.mesh(new THREE.BoxGeometry(0.2, 2.6, 2.4), M('#4dabf7'));
    gdoor.position.copy(w3(650, gd.y + gd.h / 2, 1.3));
    gdoor.position.x += 0.1;
    scene.add(gdoor);
    label('체육관 2층 ↑', 680, gd.y + gd.h / 2, 3.6, 5.5, '#1c7ed6');
    // 운동장 골대·나무
    for (const x of [1180, 1520]) {
      const goal = World3D.mesh(new THREE.BoxGeometry(0.3, 2, 3), M('#ffffff'));
      goal.position.copy(w3(x, 870, 1));
      scene.add(goal);
    }
    for (const [x, y] of [[60, 900], [120, 1100], [1580, 300], [1250, 1020], [1450, 1010], [80, 60]]) {
      const tr = buildTree(1);
      tr.position.copy(w3(x, y));
      scene.add(tr);
    }
    // 주차장 차
    for (const y of [240, 420]) {
      const car = buildCar('#ffffff');
      car.scale.setScalar(0.7);
      car.position.copy(w3(70, y));
      scene.add(car);
    }
    // 길잡이: 바닥 고리 + 떠 있는 별
    this.marker = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2, 32), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.markerStar = World3D.emojiSprite('⭐', 2.6);
    this.markerStar.position.y = 5.4;
    this.marker.add(ring, this.markerStar);
    scene.add(this.marker);
    // 아이·짝꿍
    this.avatar = buildAvatar(G.save.avatar.look);
    scene.add(this.avatar.root);
    this.puppy = buildPuppy();
    scene.add(this.puppy.root);

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 300);
    this.three = { scene, camera };
  },

  // ───────── 갱신 ─────────
  update(dt) {
    this.t += dt;
    this.msgCd = Math.max(0, this.msgCd - dt);
    if (this.buddySay) {
      this.buddySay.t -= dt;
      if (this.buddySay.t <= 0) this.buddySay = null;
    }
    this.player.moving = false;
    if (this.mode === 'walk') this.walkStep(dt);
    if (this.mode === 'enter') {
      this.enterT -= dt;
      if (this.enterT <= 0) {
        if (this.slot.game === 'homework') goto('HOMEWORK_NOTE', { index: this.index });
        else goto('LESSON', { index: this.index });
        return; // 장면이 바뀌어 3D 자원이 정리됨
      }
    }
    // 짝꿍
    const p = this.player;
    const dist = Math.hypot(p.x - this.buddy.x, p.y - this.buddy.y);
    if (dist > 60) {
      const k = Math.min(1, dt * 3);
      this.buddy.x = U.lerp(this.buddy.x, p.x, k);
      this.buddy.y = U.lerp(this.buddy.y, p.y, k);
      this.puppy.root.rotation.y = Math.atan2(p.x - this.buddy.x, p.y - this.buddy.y);
    }
    this.puppy.root.position.x = this.buddy.x / U3;
    this.puppy.root.position.z = this.buddy.y / U3;
    this.puppy.update(dt, dist > 62);
    this.syncAvatar(this.avatar, dt);
    this.markerStar.position.y = 5.4 + Math.sin(this.t * 3) * 0.4;
    this.marker.children[0].scale.setScalar(1 + Math.sin(this.t * 4) * 0.08);
    this.followCamera(dt);
  },

  isBlocked(nb) {
    if (nb.x < 0 || nb.y < 0 || nb.x + nb.w > SW || nb.y + nb.h > SH) return true;
    for (const r of this.walls) if (U.overlap(nb, r)) return true;
    return false;
  },

  afterMove() {
    if (this.mode !== 'walk' || !this.slot) return;
    const box = footBox(this.player.x, this.player.y);
    if (this.target && U.overlap(box, this.target)) {
      this.mode = 'enter';
      this.enterT = 0.4;
      this.joy = null;
      Input.keys.clear();
      Sfx.good();
      return;
    }
    if (this.msgCd > 0) return;
    const doors = [...this.rooms.filter((r) => r.door), ...Object.values(this.spots)];
    for (const r of doors) {
      if (!U.overlap(box, r.door)) continue;
      this.msgCd = 2.5;
      const text = r.say || LINES.notNow(this.slot);
      this.say(text);
      return;
    }
  },

  /** 2D 책·게시판을 연다. 닫으면 서 있던 자리로 */
  openBook(scene = 'STICKER_BOOK') {
    const { x, y, face } = this.player;
    goto(scene, { back: 'SCHOOL', arg: { at: { player: { x, y, face, moving: false }, buddy: { ...this.buddy }, yaw: this.yaw } } });
  },

  // ───────── HUD ─────────
  render() {
    const sched = Day.schedule(G.save.day);
    // 오늘 시간표 칸
    sched.forEach((s, i) => {
      const x = 196 + i * 160;
      const done = i < this.index;
      const cur = i === this.index;
      D.rr(x, 104, 150, 54, 27, done ? '#b7efc5' : cur ? '#ff9f1c' : 'rgba(255,255,255,0.9)', '#2b2d42', 3);
      D.text((done ? '✔ ' : '') + s.short, x + 75, 132, { size: s.short.length > 3 ? 22 : 26, color: cur ? '#ffffff' : '#2b2d42' });
    });
    const sp = this.target && this.hudOf(this.target.x + this.target.w / 2, this.target.y + this.target.h / 2, 7);
    if (this.slot) {
      const what = this.slot.label === this.slot.name ? this.slot.name : `${this.slot.label} ${this.slot.name}`;
      const text = `다음: ${what} → ${this.placeName(this.slot.place)}`;
      ctx.font = D.font(30);
      const w = Math.min(860, ctx.measureText(text).width + 60);
      D.rr(1260 - w, 628, w, 72, 36, 'rgba(255,255,255,0.94)', '#ff9f1c', 4);
      D.text(text, 1260 - w / 2, 665, { size: 30 });
    }
    const me = this.hudOf(this.player.x, this.player.y, 0);
    if (me) D.text(G.save.avatar.name, me.x, me.y + 22, { size: 24, color: '#ffffff', outline: '#2b2d42' });
    if (this.buddySay) {
      const b = this.hudOf(this.buddy.x, this.buddy.y, 2);
      if (b) D.bubble(b.x, b.y, this.buddySay.text, { speak: true, size: 28, minX: 10, maxX: 1270 });
    }
    if (sp && this.mode === 'walk') D.text('여기!', sp.x, sp.y - 40, { size: 28, color: '#e8590c', outline: '#ffffff' });
    if (this.mode === 'walk') {
      this.drawJoystick();
      D.button({
        id: 'sticker-book', x: 1172, y: 120, w: 96, h: 96, fill: '#ffffff',
        draw: (x, y) => {
          D.emoji('📖', x + 48, y + 40, 46);
          D.text('스티커북', x + 48, y + 78, { size: 20 });
        },
        onTap: () => this.openBook(),
      });
      D.button({
        id: 'gallery', x: 1172, y: 228, w: 96, h: 96, fill: '#ffffff',
        draw: (x, y) => {
          D.emoji('🖼️', x + 48, y + 40, 46);
          D.text('내 작품', x + 48, y + 78, { size: 20 });
        },
        onTap: () => this.openBook('GALLERY'),
      });
    }
  },
};
