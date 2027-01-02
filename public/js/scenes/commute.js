'use strict';
/*
 * COMMUTE (등굣길·하굣길, 3D): 판정은 2400×1800 평면 좌표(px)로 한다. 이동·카메라·조이스틱은 walk3d.js(Walk3D).
 *  - 가운데 가로 도로 아래쪽: 우리 집(출발)·옆 동·횡단보도 앞 동·편의점
 *  - 위쪽: 아파트 한 동·공원(숲길·원형 광장)·학교(서쪽 주차장 쪽문, 남쪽 정문·병설유치원)
 *  - 횡단보도 A(공원 쪽), B(정문 쪽). 보행 신호 빨강 3초 → 초록 5초.
 *  - 길: 큰길(인도) / 산책길(101동과 103동 사이로 돌아 횡단보도 A로) → 쪽문 또는 정문.
 *  - goto('COMMUTE', { home: true })면 하굣길: 나갈 문을 고르고 같은 동네를 거꾸로 걸어 집에 닿으면 GAME_OVER.
 *  - 조작: 왼쪽 아래 가상 조이스틱(시점 기준 이동), 그 밖을 끌면 시점 회전, PC는 방향키·WASD.
 */
const CW = 2400;
const CH = 1800;
const ROAD = { x: 0, y: 860, w: CW, h: 140 };
const SPEED = 220;
const SIGNAL_RED = 3;
const SIGNAL_CYCLE = 8; // 빨강 3초 + 초록 5초
const SIGNAL_WAIT = 5; // 처음 도착한 횡단보도에서 기다리는 빨간불 (초)
const SAFE_LINES = [1004, 834]; // 횡단보도 앞 노란 안전선의 위쪽 끝 (남쪽 인도, 북쪽 인도)
const SAFE_H = 22;
const CROSS_SPEED = 0.5; // 횡단보도에서는 뛰지 않고 천천히 걷는다
const RIGHT_SHARE = 0.7; // 횡단보도를 이만큼 오른쪽으로 걸어야 점수를 준다
const WAIT_NEAR = 80; // 횡단보도에서 이만큼 안쪽 인도에 서면 도착
const CAR_STOP_FROM = 1.7; // 보행 초록 1.3초 전부터 차는 정지선에서 선다
const SIDE_GATE_ZONE = { x: 1490, y: 540, w: 40, h: 100 };
const MAIN_GATE_ZONE = { x: 1900, y: 790, w: 160, h: 32 };
const HOME_ZONE = { x: 300, y: 1260, w: 80, h: 80 }; // 하교: 101동 현관 앞
const LEAVE_TIME = 3.8; // 출발 장면: 문에서 나와 걷는 시점이 되기까지 (초)
const PARENT_AT = { x: 336, y: 1338 }; // 집 앞에서 배웅·마중하는 부모님
const HURRY_TIME = 60; // 이만큼 남으면 짝꿍이 재촉한다
const STORE_DOOR = { x: 1840, y: 1110 }; // 편의점 문 (북쪽 벽, 정문에서 집에 가는 길 쪽)
const STORE_SPOT = { x: 1840, y: 1096 }; // 문 바로 앞 동그라미. 큰길(y 1062)을 지나갈 때는 닿지 않는다
// 산책길과 큰 놀이터 사이 울타리. 남쪽 끝에 덤불로 살짝 가린 쪽문이 있다 (숨은 길)
const HEDGE = { x: 1206, y: 1330, w: 16, gate: 1728, end: 1784 };
const START = { x: 400, y: 1300 }; // 101동 동쪽 현관 앞 마당 (카메라와 아이 사이에 건물이 없도록)

Scenes.COMMUTE = {
  ...Walk3D,
  ...Playground,
  ...Walkers,
  ...AcademyStreet,
  ...SnackWalk,
  pausable: true,

  enter(arg = {}) {
    const N = window.NEIGHBORHOOD;
    this.t = 0;
    this.home = !!arg.home; // 하굣길
    this.mode = this.home ? 'gate' : 'leave'; // (등교: leave 집에서 나오는 장면, 하교: gate 나갈 문 고르기 →) walk → check(쪽문 좌우 살피기) → done
    this.leaveT = 0;
    this.bade = 0; // 배웅 인사: 1 단추로 인사, 2 오늘 벌써 했음
    this.dragTipT = 0;
    this.speed = SPEED;
    this.route = null;
    this.doneT = 0;
    this.look = { left: false, right: false };
    this.player = { x: START.x, y: START.y, crossing: null, from: null, moving: false, face: Math.PI };
    this.buddy = { x: START.x - 50, y: START.y + 40 };
    this.buddySay = null;
    this.roadCd = 0;
    this.joy = null; // { id, dx, dy }
    this.camDrag = null; // { id, x, sx, sy, moved }
    this.initRides();
    this.munch = null; // 걸으면서 먹는 간식 (mood.js)
    this.cheerCd = 12; // 기분이 처졌을 때 짝꿍이 권하는 말
    this.greeted = new Set();
    this.yaw = 0; // 0 = 북쪽을 바라봄
    this.academySaid = false;
    this.foundGate = false;
    this.storeSaid = arg.at === 'store'; // 하굣길에 「들렀다 갈까?」는 한 번만
    if (arg.at === 'store') {
      // 편의점에서 나옴: 문 앞에서 집 쪽(서쪽)을 본다
      this.mode = 'walk';
      Object.assign(this.player, { x: STORE_DOOR.x, y: 1064, face: -Math.PI / 2 });
      this.buddy = { x: STORE_DOOR.x + 50, y: 1060 };
      this.yaw = Math.PI / 2;
    } else if (ACADEMIES[arg.at]) this.placeAtAcademy(arg.at);
    else if (arg.at === 'parkHome' || arg.at === 'parkBig') {
      // 관리자 모드에서 놀이터로 바로
      this.mode = 'walk';
      Object.assign(this.player, arg.at === 'parkBig' ? { x: 1560, y: 1420 } : { x: 300, y: 1740 });
      this.buddy = { x: this.player.x + 40, y: this.player.y };
      this.yaw = arg.at === 'parkBig' ? Math.PI : 0;
    }
    else if (this.home) this.placeAtGate('side');
    else {
      Object.assign(this.player, { x: 312, face: Math.PI / 2 });
      this.buddy = { x: 300, y: START.y - 8 };
    }
    this.cars = [];
    this.carTimer = [1, 2.5];

    this.buildings = [
      { kind: 'apt', label: N.buildings.home, x: 60, y: 1260, w: 240, h: 180, start: true },
      { kind: 'apt', label: N.buildings.neighbor, x: 520, y: 1100, w: 280, h: 130 },
      { kind: 'apt', label: N.buildings.trail, x: 480, y: 1400, w: 280, h: 160 },
      { kind: 'apt', label: N.buildings.south, x: 1120, y: 1130, w: 300, h: 200 },
      // ㄱ자 상가: 편의점과 그 동쪽의 학원 건물
      { kind: 'store', label: N.store, x: 1700, y: 1110, w: 340, h: 140 },
      { kind: 'plaza', label: N.plaza, ...PLAZA },
      { kind: 'apt', label: N.buildings.north, x: 200, y: 380, w: 360, h: 180 },
      { kind: 'school', label: N.school, x: 1760, y: 170, w: 540, h: 280 },
      { kind: 'kinder', label: N.kinder, x: 2180, y: 560, w: 150, h: 220 },
    ];
    // 학교 울타리 (쪽문 y 540~640, 정문 x 1900~2060은 비워 둠)
    this.fences = [
      { x: 1500, y: 120, w: 860, h: 16 },
      { x: 2344, y: 120, w: 16, h: 700 },
      { x: 1500, y: 120, w: 16, h: 420 },
      { x: 1500, y: 640, w: 16, h: 180 },
      { x: 1500, y: 804, w: 400, h: 16 },
      { x: 2060, y: 804, w: 300, h: 16 },
    ];
    this.trees = [
      [700, 330], [820, 300], [700, 470], [760, 720], [900, 320], [860, 580], [1200, 330], [1350, 300],
      [1330, 450], [1180, 740], [1380, 740], [1160, 450], [80, 320], [100, 690], [620, 250], [380, 690],
      [620, 1320], [850, 1260], [1070, 1420], [2330, 1650], [2240, 1640],
      [40, 1750], [1480, 1200], [2350, 1745],
      // 산책길 가로수
      [480, 1740], [620, 1730], [770, 1740], [860, 1500], [860, 1380], [1070, 1560], [1060, 1700], [1070, 1290],
    ];
    this.walls = [
      ...this.buildings.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
      ...this.fences,
      ...this.trees.map(([x, y]) => ({ x: x - 16, y: y - 10, w: 32, h: 20 })),
      { x: 1516, y: 136, w: 828, h: 668 }, // 학교 안쪽 (문으로 도착하면 끝나므로 막아 둠)
      // 집 앞 화단·자전거
      { x: 302, y: 1356, w: 26, h: 84 },
      { x: 506, y: 1286, w: 28, h: 96 },
      ...this.rideWalls(),
      { x: HEDGE.x, y: HEDGE.y, w: HEDGE.w, h: HEDGE.gate - HEDGE.y },
      { x: HEDGE.x, y: HEDGE.end, w: HEDGE.w, h: CH - HEDGE.end },
    ];
    this.crosswalks = [
      { id: 'A', x: 900, y: 860, w: 160, h: 140, offset: 0, wait: 'hold', violations: 0, cd: 0, hintT: 0, sayT: 0, say: '', whistleT: 0 },
      { id: 'B', x: 1900, y: 860, w: 160, h: 140, offset: 4, wait: 'hold', violations: 0, cd: 0, hintT: 0, sayT: 0, say: '', whistleT: 0 },
    ];
    this.roadBlocks = [
      { x: 0, y: ROAD.y, w: 900, h: ROAD.h },
      { x: 1060, y: ROAD.y, w: 840, h: ROAD.h },
      { x: 2060, y: ROAD.y, w: CW - 2060, h: ROAD.h },
    ];
    this.friends = [
      { icon: '🐿️', x: 800, y: 640, text: '학교 잘 다녀와!', sayT: 0 },
      { icon: '🌷', x: 1220, y: 700, text: '오늘도 화이팅!', sayT: 0 },
      { icon: '🐦', x: 1260, y: 390, text: '짹짹! 안녕!', sayT: 0 },
      // 산책길: hello면 아이가 먼저 인사하고 이웃이 대답한다
      { icon: '👵', x: 600, y: 1584, text: this.home ? LINES.walk.neighborHome : LINES.walk.neighbor, hello: true, sayT: 0 },
      { icon: '🐈', x: 1040, y: 1610, text: LINES.walk.cat, sayT: 0 },
      { icon: '🌸', x: 870, y: 1190, text: LINES.walk.flower, sayT: 0 },
    ];
    // 횡단보도는 가는 방향의 오른쪽으로 건넌다 (우측통행)
    const right = this.home ? -40 : 40;
    this.routeShared = [[400, 1280], [400, 1062], [980 + right, 1062]];
    this.routeA = [[980 + right, 820], [980, 700], [1060, 560], [1250, 590], [1480, 590]];
    this.routeB = [[980 + right, 1062], [1980 + right, 1062]]; // 횡단보도 위는 초록 길이 안내한다
    this.routeTrail = [[400, 1330], [400, 1640], [960, 1640], [960, 1090]];
    if (this.home) for (const r of [this.routeShared, this.routeA, this.routeB, this.routeTrail]) r.reverse();
    this.crossK = 0; // 손 들고 좌우 살피기 (0~1)
    this.crossT = 0;
    this.justCrossed = false; // 막 건너와 아직 안전선 위
    this.lineCd = 0;
    this.rightCd = 0;
    this.laneT = 0; // 이번에 건너며 걸은 시간과 그중 오른쪽으로 걸은 시간
    this.laneR = 0;
    this.helloT = 0; // 아이가 인사하는 말풍선
    this.helloText = LINES.hello;
    this.clock = this.home ? 0 : SchoolClock.leave(); // 일어난 뒤 쓴 시간 (초, 집에서 쓴 시간부터 이어진다)
    this.hurried = false;

    this.build3D();
    this.tipT = 4;
    this.followCamera(1);
    if (this.mode === 'walk') Voice.stop(); // 가게·학원에서 나와 이어 걷는다
    else if (this.home) Guide.first('commute', () => {});
    else {
      this.leaveCamera();
    }
  },

  // ───────── 출발 장면 ─────────
  updateLeave(dt) {
    if (this.stick()) {
      this.endLeave(); // 방향키를 누르면 바로 출발
      return;
    }
    this.leaveT += dt;
    if (!this.bade && this.leaveT >= 1.6) this.bade = Greet.start('leave') ? 1 : 2;
    Greet.update(dt);
    if (Greet.cur) this.leaveT = Math.min(this.leaveT, 2.2); // 인사가 끝날 때까지 문 앞에 선다
    const p = this.player;
    const k = U.clamp((this.leaveT - 0.5) / 1.7, 0, 1);
    p.x = U.lerp(312, START.x, k);
    p.moving = k > 0 && k < 1;
    p.face = k < 1 ? Math.PI / 2 : Math.PI;
    if (this.leaveT >= LEAVE_TIME) this.endLeave();
  },
  endLeave() {
    this.mode = 'walk';
    Greet.cur = null;
    Object.assign(this.player, { x: START.x, y: START.y, face: Math.PI, moving: false });
    this.buddy = { x: START.x - 50, y: START.y + 40 };
    this.dragTipT = 6;
    this.tipT = 4;
    this.followCamera(1);
    Voice.stop();
    Guide.first('commute', () => this.speakBuddy(`${U.callName(G.save.avatar.name)}, 학교까지 가 보자!`));
  },
  /** 문 앞을 옆에서 보다가, 끝날 때쯤 아이 뒤로 돌아간다 */
  leaveCamera() {
    const cam = this.three.camera;
    this.followCamera(1); // 걷는 시점의 자리(끝 자리)와 그림자를 먼저 맞춘다
    let k = U.clamp((this.leaveT - 2.3) / (LEAVE_TIME - 2.3), 0, 1);
    k = k * k * (3 - 2 * k);
    const shape = this.camShape();
    const from = w3(482, 1376, 3.4);
    const look = w3(U.lerp(332, this.player.x, k), U.lerp(1306, this.player.y, k), U.lerp(2.5, shape.look, k));
    cam.position.lerpVectors(from, cam.position.clone(), k);
    cam.lookAt(look);
  },
  /** 집 앞에서는 가깝고 낮게, 멀어지면 원래대로 */
  camShape() {
    let k = U.clamp((Math.hypot(this.player.x - START.x, this.player.y - START.y) - 130) / 260, 0, 1);
    k = k * k * (3 - 2 * k);
    const r = this.rideK;
    const up = this.rideUp;
    return { dist: U.lerp(U.lerp(9, CAM_DIST, k), 11, r), height: U.lerp(U.lerp(4.4, CAM_HEIGHT, k), 6 + up, r), look: U.lerp(U.lerp(2.9, 2.2, k), 2.5 + up * 0.8, r) };
  },
  /** 누르면 출발 장면을 건너뛴다. 조이스틱을 민 손가락은 그대로 이어져 바로 걷는다 */
  onDown(p) {
    if (this.mode === 'leave') this.endLeave();
    if (this.ride) {
      if (this.ride.t < 0.5) return;
      this.endRide(true);
    }
    if (!G.guide) Walk3D.onDown.call(this, p);
  },

  /** 하교: 고른 문 앞에 남쪽(집 쪽)을 보고 선다 */
  placeAtGate(gate) {
    const [x, y] = gate === 'main' ? [1940, 818] : [1440, 590];
    Object.assign(this.player, { x, y, face: 0 });
    this.buddy = { x: x - 50, y: y - 10 };
    this.yaw = Math.PI;
  },
  leaveGate(gate) {
    this.placeAtGate(gate);
    this.followCamera(1);
    this.mode = 'walk';
    this.tipT = 4;
    this.dragTipT = 6;
    this.speakBuddy(LINES.home.start);
  },
  guideId: () => 'commute',

  // ───────── 횡단보도: 노란 안전선, 우측통행 화살표, 손 들고 좌우 살피기 ─────────
  /** 바닥 그림은 흰 줄과 한 덩어리로 굽는다. 반짝이는 판 하나만 따로 두고 평소에는 숨긴다 */
  paintCrossings(lines, scene) {
    const shape = (pts, color, lift) => { // pts: 평면 px
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x / U3, -y / U3)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), World3D.mat(color));
      m.rotation.x = -Math.PI / 2;
      m.position.y = lift;
      lines.add(m);
    };
    const oval = (x, y, rx, ry, color) => shape(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * Math.PI / 6) * rx, y + Math.sin(i * Math.PI / 6) * ry]), color, 0.08);
    const up = this.home ? -1 : 1; // 1: 북쪽(학교)으로 건넌다
    for (const cw of this.crosswalks) {
      for (const y of SAFE_LINES) {
        shape([[cw.x, y], [cw.x + cw.w, y], [cw.x + cw.w, y + SAFE_H], [cw.x, y + SAFE_H]], '#ffd43b', 0.06);
        for (let x = cw.x + 2; x + 18 <= cw.x + cw.w; x += 20) shape([[x + 10, y], [x + 18, y], [x + 8, y + SAFE_H], [x, y + SAFE_H]], '#f08c00', 0.08);
      }
      const x = cw.x + cw.w / 2 + up * 40;
      // 여기 서서 기다려요: 안전선 바로 뒤의 두 발자국
      const fy = up > 0 ? 1044 : 818;
      for (const s of [-1, 1]) {
        oval(x + s * 9, fy - up * 4, 6, 8, '#1971c2');
        oval(x + s * 8, fy + up * 9, 4.5, 4.5, '#1971c2');
      }
      // 우측통행 길: 가는 방향의 오른쪽 절반을 옅은 초록으로 칠하고 진한 화살표를 그린다
      shape([[x - 40, cw.y + 5], [x + 40, cw.y + 5], [x + 40, cw.y + cw.h - 1], [x - 40, cw.y + cw.h - 1]], '#4f8f63', 0.06);
      for (let y = cw.y + 8; y < cw.y + cw.h - 6; y += 22) shape([[x - 40, y], [x + 40, y], [x + 40, y + 12], [x - 40, y + 12]], '#b2f2bb', 0.07); // 흰 줄이 초록 아래로 비쳐 보이는 색
      for (const ay of [974, 930, 886]) {
        const p = (dx, dy) => [x + dx, ay - up * dy];
        shape([p(0, 15), p(20, -3), p(8, -3), p(8, -14), p(-8, -14), p(-8, -3), p(-20, -3)], '#087f3a', 0.085);
      }
    }
    this.lineGlow = World3D.mesh(new THREE.PlaneGeometry(160 / U3, SAFE_H / U3), World3D.basic('#fff3bf'), { cast: false });
    this.lineGlow.rotation.x = -Math.PI / 2;
    this.lineGlow.visible = false;
    scene.add(this.lineGlow);
  },
  /** 아이가 밟고 있는 안전선 { cw, y } */
  safeLineAt() {
    const p = this.player;
    for (const cw of this.crosswalks) {
      if (p.x < cw.x || p.x > cw.x + cw.w) continue;
      for (const y of SAFE_LINES) if (p.y > y - 4 && p.y < y + SAFE_H + 4) return { cw, y };
    }
    return null;
  },
  updateCrossing(dt) {
    const p = this.player;
    this.lineCd = Math.max(0, this.lineCd - dt);
    this.rightCd = Math.max(0, this.rightCd - dt);
    const on = this.mode === 'walk' ? this.safeLineAt() : null;
    if (p.crossing) this.justCrossed = true;
    else if (!on) this.justCrossed = false;
    // 빨간불에 안전선을 밟으면 선이 반짝이고 짝꿍이 글로 알려 준다
    const warn = !!on && !p.crossing && !this.justCrossed && !this.isGreen(on.cw);
    if (warn && this.lineCd <= 0) {
      this.lineCd = 4;
      this.speakBuddy(LINES.signal.line);
    }
    if (on && this.isGreen(on.cw) && this.buddySay && this.buddySay.text === LINES.signal.line) this.buddySay = null;
    this.lineGlow.visible = warn && Math.sin(this.t * 12) > 0;
    if (warn) this.lineGlow.position.copy(w3(on.cw.x + on.cw.w / 2, on.y + SAFE_H / 2, 0.1));
    // 우측통행: 왼쪽으로 건너면 알려 준다 (막지 않는다)
    if (p.crossing && this.mode === 'walk') {
      const mid = p.crossing.x + p.crossing.w / 2;
      const side = (p.x - mid) * (p.from === 'S' ? 1 : -1);
      if (p.moving) {
        this.laneT += dt;
        if (side >= -14) this.laneR += dt;
      }
      if (side < -14 && this.rightCd <= 0) {
        this.rightCd = 5;
        this.speakBuddy(LINES.signal.right);
      }
    }
    // 초록불에 안전선을 밟을 때부터 다 건널 때까지 손을 들고 왼쪽·오른쪽을 살핀다
    const act = this.mode === 'walk' && (!!p.crossing || (!!on && !this.justCrossed && this.isGreen(on.cw)));
    if (act && this.crossK < 0.02) this.crossT = 0;
    this.crossT += dt;
    this.crossK = U.lerp(this.crossK, act ? 1 : 0, Math.min(1, dt * 9));
    if (!act && this.crossK < 0.01) this.crossK = 0;
  },
  walkPace() {
    return this.player.crossing ? CROSS_SPEED : 1;
  },
  poseCrossing() {
    const k = this.crossK;
    if (!k && !this.crossPosed) return;
    this.crossPosed = k > 0;
    const arm = this.avatar.arms[0];
    arm.rotation.z = U.lerp(-0.14, -2.65, k);
    arm.rotation.x *= 1 - k;
    this.avatar.head.rotation.y = Math.sin(this.crossT * 4) * 0.95 * k; // 왼쪽부터
  },

  // ───────── 3D 월드 만들기 ─────────
  build3D() {
    const N = window.NEIGHBORHOOD;
    const weather = Day.weather(G.save.day);
    const scene = new THREE.Scene();
    const sky = Day.weatherInfo(G.save.day).sky;
    const snow = weather === 'snow';
    scene.background = new THREE.Color(sky);
    scene.fog = new THREE.Fog(sky, 60, 140);
    this.sun = World3D.addLights(scene, { sun: [20, 40, 18], shadowSize: 34, intensity: weather === 'sunny' ? 1.7 : 1.1 });
    this.sunOffset = new THREE.Vector3(20, 40, 18);

    const M = (c) => World3D.mat(c);
    const SNOWY = { '#b5d99c': '#f4f8fb', '#ece4d4': '#eef2f5', '#c5e1a5': '#f8fbfd', '#a7d68a': '#f8fbfd', '#ffd6a5': '#f3ead9', '#ffe0b5': '#f6efe2', '#f3d9b1': '#f6efe2' };
    const flat = (x, y, w, h, color, lift = 0.01) => {
      const m = World3D.mesh(new THREE.PlaneGeometry(w / U3, h / U3), M((snow && SNOWY[color]) || color), { cast: false, receive: true });
      m.rotation.x = -Math.PI / 2;
      m.position.copy(w3(x + w / 2, y + h / 2, lift));
      scene.add(m);
      return m;
    };
    const box = (x, y, w, h, height, color, base = 0) => {
      const m = World3D.mesh(new THREE.BoxGeometry(w / U3, height, h / U3), M(color), { receive: true });
      m.position.copy(w3(x + w / 2, y + h / 2, base + height / 2));
      scene.add(m);
      return m;
    };
    const label = (text, x, y, h, width, opts) => {
      const s = World3D.label(text, width, opts);
      s.position.copy(w3(x, y, h));
      scene.add(s);
      return s;
    };

    // 땅
    flat(-1200, -800, CW + 2400, CH + 1600, '#b5d99c', 0);
    flat(0, 1040, CW, CH - 1040, '#ece4d4');
    flat(2044, 1090, 194, 480, '#f8f0fc', 0.02); // 상가 앞마당
    flat(270, 1590, 860, 200, '#c5e1a5', 0.015); // 산책길 풀밭
    flat(820, 1110, 290, 480, '#c5e1a5', 0.015);
    label(N.trail, 700, 1770, 3.5, 9, { size: 60, color: '#2d6a4f' });
    flat(640, 250, 810, 570, '#a7d68a', 0.015);
    flat(1516, 136, 828, 668, '#e7ecef', 0.015);
    flat(1516, 136, 230, 668, '#ced4da', 0.02);
    flat(1780, 480, 380, 300, '#f3d9b1', 0.025);
    label(N.park, 1045, 290, 4.5, 12, { size: 60, color: '#2d6a4f' });
    label('주차장', 1630, 470, 3, 6, { size: 60, color: '#495057' });
    label('운동장', 1970, 630, 2.5, 6, { size: 60, color: '#9c6644' });
    const parked = new THREE.Group(); // 서 있는 차 넉 대 (한 덩어리)
    for (const [x, y] of [[1590, 215], [1590, 355], [1590, 565], [1590, 705]]) {
      const car = buildCar(['#74c0fc', '#ffa94d', '#ffffff', '#e599f7'][Math.floor(y / 200) % 4]);
      car.position.copy(w3(x, y));
      car.scale.setScalar(0.8);
      parked.add(car);
    }
    scene.add(World3D.bake(parked));
    const lines = new THREE.Group(); // 주차선과 횡단보도 흰 줄 (한 덩어리로 그린다)
    for (let y = 180; y < 800; y += 70) lines.add(flat(1530, y, 120, 4, '#ffffff', 0.03));
    const put = (obj, x, y, rot = 0) => {
      obj.position.copy(w3(x, y));
      obj.rotation.y = rot;
      scene.add(obj);
      return obj;
    };
    this.buildPlaygrounds({ scene, flat, label, weather });
    this.buildHedge(scene);
    // 집 앞: 화단·우편함·자전거
    const yard = new THREE.Group();
    for (const [o, x, y] of [[buildFlowerBed(1.1, 2), 316, 1377], [buildFlowerBed(1.3, 4.6), 520, 1334], [buildMailbox(), 312, 1346], [buildBicycle(), 318, 1420]]) {
      o.position.copy(w3(x, y));
      yard.add(o);
    }
    scene.add(World3D.bake(yard));

    // 도로·인도·횡단보도
    flat(0, 820, CW, 40, '#e9ecef', 0.03);
    flat(0, 1000, CW, 40, '#e9ecef', 0.03);
    box(0, 856, CW, 4, 0.15, '#ced4da');
    box(0, 1000, CW, 4, 0.15, '#ced4da');
    flat(ROAD.x, ROAD.y, ROAD.w, ROAD.h, '#5c636e', 0.025);
    flat(0, 926, CW, 3, '#ffd60a', 0.035);
    flat(0, 932, CW, 3, '#ffd60a', 0.035);
    label(N.road, 400, 912, 0.3, 10, { size: 64, color: 'rgba(255,255,255,0.7)', outline: null });
    for (const cw of this.crosswalks) {
      for (let y = cw.y + 8; y < cw.y + cw.h - 6; y += 22) lines.add(flat(cw.x, y, cw.w, 12, '#ffffff', 0.04));
      lines.add(flat(cw.x - 30, 932, 6, 68, '#ffffff', 0.04), flat(cw.x + cw.w + 24, 860, 6, 66, '#ffffff', 0.04));
    }
    this.paintCrossings(lines, scene);
    const lineMesh = World3D.bake(lines);
    lineMesh.castShadow = false;
    lineMesh.receiveShadow = true;
    scene.add(lineMesh);

    // 공원 숲길과 원형 광장
    const strip = (pts, width, color, lift) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const m = World3D.mesh(new THREE.PlaneGeometry(width / U3, (len + width) / U3), M(color), { cast: false, receive: true });
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(x2 - x1, y2 - y1);
        m.position.copy(w3((x1 + x2) / 2, (y1 + y2) / 2, lift));
        scene.add(m);
      }
    };
    strip([[980, 820], [980, 700], [1060, 560], [1250, 590], [1500, 590]], 64, '#e6ccb2', 0.03);
    strip([[1060, 560], [760, 400]], 64, '#e6ccb2', 0.03);
    strip([[310, 1300], [400, 1300], [400, 1070], [2380, 1070]], 60, '#ddd2bd', 0.03);
    strip([[400, 1300], [400, 1640], [960, 1640], [960, 1070]], 64, '#e6ccb2', 0.032);
    const wild = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      // 길가 꽃 (걷는 데 걸리지 않음)
      const [x, y] = i < 16 ? [450 + i * 30, i % 2 ? 1690 : 1592] : [i % 2 ? 1008 : 912, 1150 + (i - 16) * 42];
      const fl = World3D.mesh(new THREE.SphereGeometry(0.26, 8, 6), M(['#ff8fab', '#ffd43b', '#ffffff', '#b197fc'][i % 4]), { cast: false });
      fl.position.copy(w3(x, y, 0.3));
      wild.add(fl);
    }
    const wildMesh = World3D.bake(wild);
    wildMesh.castShadow = false;
    scene.add(wildMesh);
    const plaza = World3D.mesh(new THREE.CircleGeometry(110 / U3, 32), M('#ede0d4'), { cast: false, receive: true });
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.copy(w3(1060, 560, 0.04));
    scene.add(plaza);
    const fountain = World3D.mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.6, 20), M('#adb5bd'), { receive: true });
    fountain.position.copy(w3(1060, 560, 0.3));
    scene.add(fountain);
    const water = World3D.mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 20), World3D.basic('#74c0fc'), { cast: false });
    water.position.copy(w3(1060, 560, 0.62));
    scene.add(water);
    this.fountainJet = World3D.mesh(new THREE.ConeGeometry(0.35, 1.8, 10), World3D.basic('#d0ebff'), { cast: false });
    this.fountainJet.position.copy(w3(1060, 560, 1.4));
    scene.add(this.fountainJet);

    // 발자국 길잡이
    scene.add(this.footprints(this.routeShared, '#ffffff'), this.footprints(this.routeA, '#ffb703'), this.footprints(this.routeB, '#4dabf7'), this.footprints(this.routeTrail, '#2b9348'));

    // 건물
    this.buildingMeshes = [];
    this.nearSigns = []; // 카메라가 바로 앞을 지날 때 줄여서 화면을 가리지 않게 할 팻말
    const STYLE = {
      apt: { base: '#f8f9fa', windows: '#a5d8ff', roof: '#ced4da', h: 13 },
      store: { base: '#ffffff', windows: '#b2f2bb', roof: '#ff9f1c', h: 4.5, floors: 1 },
      plaza: { base: '#fff4e6', windows: '#ffd8a8', roof: '#845ef7', h: 7, floors: 2 },
      school: { base: '#ffe5b4', windows: '#a5d8ff', roof: '#e76f51', h: 9, floors: 3 },
      kinder: { base: '#ffc8dd', windows: '#ffffff', roof: '#ff8fab', h: 4.5, floors: 2 },
    };
    for (const b of this.buildings) {
      const st = STYLE[b.kind];
      const m = buildBuilding({ w: b.w / U3, d: b.h / U3, h: st.h, base: st.base, windows: st.windows, roof: st.roof, floors: st.floors });
      const c = w3(b.x + b.w / 2, b.y + b.h / 2);
      m.position.x = c.x;
      m.position.z = c.z;
      scene.add(m);
      this.buildingMeshes.push(m);
      const name = label(b.label, b.x + b.w / 2, b.y + b.h / 2, st.h + 2.2, b.kind === 'school' ? 16 : 10, { size: 66 });
      if (b.kind === 'plaza') {
        this.plazaName = name;
        this.buildAcademies(scene);
      }
      if (b.kind === 'store') {
        this.storeName = name;
        const awn = World3D.mesh(new THREE.BoxGeometry(b.w / U3, 0.3, 1.4), M('#2b9348'));
        awn.position.copy(w3(b.x + b.w / 2, b.y - 10, 3.2));
        scene.add(awn);
        put(this.buildStoreDoor(), STORE_DOOR.x, STORE_DOOR.y, Math.PI);
      }
      if (b.start) {
        // 현관: 어두운 안쪽, 처마, 여닫는 문(경첩은 북쪽)
        const inside = World3D.mesh(new THREE.BoxGeometry(0.1, 3, 2.4), M('#5c4033'), { cast: false });
        inside.position.copy(w3(b.x + b.w + 1, START.y, 1.5));
        const eave = World3D.mesh(new THREE.BoxGeometry(1.4, 0.2, 3.2), M('#e76f51'));
        eave.position.copy(w3(b.x + b.w + 14, START.y, 3.25));
        this.door = new THREE.Group();
        this.door.position.copy(w3(b.x + b.w + 3, START.y - 24));
        this.door.add(World3D.mesh(new THREE.BoxGeometry(0.16, 2.9, 2.3), M('#a47148'), { y: 1.45, z: 1.2 }));
        this.door.add(World3D.mesh(new THREE.SphereGeometry(0.12, 8, 6), M('#ffd43b'), { x: 0.15, y: 1.4, z: 2 }));
        scene.add(inside, eave, this.door);
        const plate = buildSignpost([['🏠 우리 집', '#fff3bf', '#c2410c']], 80);
        // 하교 때는 북쪽에서 오므로 부모님을 가리지 않게 벽 쪽에 붙인다
        if (this.home) put(plate, 308, 1240, Math.PI);
        else put(plate, 346, 1236);
        this.nearSigns.push({ obj: plate, scale: this.home ? 0.75 : 0.85 });
      }
    }
    // 울타리와 문
    for (const f of this.fences) box(f.x, f.y, f.w, f.h, 1.6, '#868e96');
    for (const y of [534, 634]) box(1490, y, 36, 12, 3, '#2b9348');
    label(N.sideGate, 1440, 590, 4.6, 8, { size: 56, color: '#2b9348' });
    for (const x of [1884, 2056]) box(x, 792, 24, 30, 4, '#e76f51');
    const arch = box(1884, 800, 196, 14, 0.8, '#e76f51', 4);
    arch.castShadow = true;
    label(N.mainGate, 1980, 806, 6, 6, { size: 66, color: '#e76f51' });

    // 표지판
    const putSign = (x, y, boards, size, scale = 1) => {
      const sign = buildSignpost(boards, size);
      this.nearSigns.push({ obj: sign, scale });
      sign.position.copy(w3(x, y));
      if (this.home) sign.rotation.y = Math.PI; // 하교 때는 북쪽에서 내려오며 읽는다
      scene.add(sign);
    };
    const YEL = ['#ffb703', '#2b2d42'];
    const BLU = ['#4dabf7', '#ffffff'];
    const GRN = ['#2b9348', '#ffffff'];
    if (this.home) putSign(1080, 1150, [['↑ 산책길', ...GRN], ['큰길 →', '#ffffff', '#2b2d42']]);
    else {
      putSign(860, 1112, [['↑ 쪽문 지름길', ...YEL], ['정문 길 →', ...BLU]]);
      putSign(486, 1240, [['↑ 🚦 큰길', '#ffffff', '#2b2d42'], ['↓ 🌳 산책길', ...GRN]], 82, 1.15);
    }
    // 나무
    for (const [x, y] of this.trees) {
      const t = World3D.bake(buildTree(0.9 + ((x * 7 + y) % 5) * 0.08, snow));
      t.position.copy(w3(x, y));
      scene.add(t);
    }
    // 공원 친구 (그림 카드)
    for (const f of this.friends) {
      if (f.kid) continue;
      f.sprite = World3D.emojiSprite(f.icon, 3);
      f.sprite.position.copy(w3(f.x, f.y, 1.8));
      scene.add(f.sprite);
    }
    // 신호등과 교통지도 선생님
    for (const cw of this.crosswalks) {
      cw.signals = [[cw.x - 18, 1000], [cw.x + cw.w + 18, 860]].map(([x, y]) => {
        const s = buildSignal();
        s.position.copy(w3(x, y));
        scene.add(s);
        return s;
      });
      cw.teacher = bakeFigure(buildTeacher(), true);
      cw.teacher.root.position.copy(w3(cw.x + cw.w + 50, 1030));
      cw.teacher.root.rotation.y = -Math.PI / 2 - 0.5;
      scene.add(cw.teacher.root);
    }
    // 아이와 짝꿍
    this.avatar = buildAvatar(G.save.avatar.look);
    scene.add(this.avatar.root);
    this.puppy = buildPuppy();
    scene.add(this.puppy.root);
    // 집 앞의 부모님 (등교 배웅, 하교 마중)
    const parent = buildParent();
    if (weather === 'rain') holdUmbrella(parent, '#4c6ef5', false);
    this.parent = bakeFigure(parent, true);
    put(this.parent.root, PARENT_AT.x, PARENT_AT.y, Math.PI / 2);
    this.buildWalkers(scene, weather);
    // 비와 눈
    this.rain = null;
    this.umbrella = null;
    if (snow) {
      put(buildSnowman(), 338, 1452, 0.9);
      put(buildSnowman(), 1520, 1722, 0.4);
      put(buildSnowman(), 1160, 480, 0.2);
    }
    if (weather === 'rain') {
      // 가방에 챙긴 우산을 쓴다
      this.umbrella = holdUmbrella(this.avatar, Wardrobe.item('bag', G.save.avatar.look.bag).color, true);
      for (const [x, y, r] of [[440, 1350, 1.3], [366, 1212, 0.9], [420, 1440, 1.1]]) {
        const puddle = World3D.mesh(new THREE.CircleGeometry(r, 24), World3D.basic('#8ec5e8', { transparent: true, opacity: 0.75 }), { cast: false });
        puddle.rotation.x = -Math.PI / 2;
        puddle.scale.y = 0.65;
        puddle.position.copy(w3(x, y, 0.05));
        scene.add(puddle);
      }
    }
    if (this.umbrella || snow) {
      const n = snow ? 700 : 500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = U.rand(-25, 25);
        pos[i * 3 + 1] = U.rand(0, 20);
        pos[i * 3 + 2] = U.rand(-25, 25);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rain = new THREE.Points(geo, new THREE.PointsMaterial({ color: snow ? '#ffffff' : '#e7f5ff', size: snow ? 0.34 : 0.18, map: snow ? World3D.dotTexture() : null, depthWrite: false, transparent: true, opacity: 0.8 }));
      scene.add(this.rain);
    }
    this.carGroup = new THREE.Group();
    scene.add(this.carGroup);

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 300);
    this.three = { scene, camera };
    this.fadeMeshes = this.buildingMeshes;
  },


  /** 편의점 유리문: 정면이 +Z (놓을 때 북쪽으로 돌린다) */
  buildStoreDoor() {
    const g = new THREE.Group();
    const solid = new THREE.Group(); // 한 덩어리로 합쳐 그리기 횟수를 줄인다
    const add = (w, h, d, color, x, y, z) => solid.add(World3D.mesh(new THREE.BoxGeometry(w, h, d), World3D.mat(color), { x, y, z }));
    add(4.4, 3.3, 0.16, '#2b9348', 0, 1.65, 0.08);
    for (const k of [-1, 1]) {
      add(1.85, 2.9, 0.1, '#e7f9ff', k * 0.98, 1.5, 0.16);
      add(0.1, 0.9, 0.1, '#868e96', k * 0.2, 1.5, 0.26);
    }
    const mat = World3D.mesh(new THREE.PlaneGeometry(4, 1.5), World3D.mat('#ced4da'), { cast: false, receive: true });
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(0, 0.05, 1);
    solid.add(mat);
    // 문 옆 진열창에 붙은 별·하트 스티커 그림
    for (const [x, icon] of [[-3.3, '💖'], [3.3, '⭐']]) {
      add(1.7, 1.9, 0.1, '#fff3bf', x, 1.7, 0.08);
      const s = World3D.emojiSprite(icon, 1.3);
      s.position.set(x, 1.7, 0.4);
      g.add(s);
    }
    this.storeSign = World3D.label(this.home ? '구경하고 가요 ▼' : '학교 끝나고 와요', 5.4, { size: 58, color: this.home ? '#d9480f' : '#868e96' });
    this.storeSign.position.set(0, 4.9, 1);
    g.add(World3D.bake(solid), this.storeSign);
    return g;
  },

  // ───────── 신호 ─────────
  /**
   * 기다리는 연습: 신호는 아이가 횡단보도 앞에 처음 도착할 때까지 빨간불에 멈춰 있고(hold),
   * 도착하면 SIGNAL_WAIT초를 센 뒤(count) 초록불이 된다. 그다음(null)부터는 빨강 3초·초록 5초 반복.
   */
  updateWait(cw) {
    if (!cw.wait) return;
    const p = this.player;
    const near = U.overlap(footBox(p.x, p.y), { x: cw.x, y: cw.y - WAIT_NEAR, w: cw.w, h: cw.h + WAIT_NEAR * 2 });
    if (cw.wait === 'hold') {
      if (!near) return;
      cw.wait = 'count';
      cw.offset = SIGNAL_RED - SIGNAL_WAIT - this.t; // 음수에서 시작해 빨간불이 그만큼 길다
      this.teacherSay(cw, LINES.signal.wait, true);
    } else if (this.isGreen(cw)) {
      cw.wait = null;
      if (near) this.teacherSay(cw, LINES.signal.go, true);
    }
  },
  phase(cw) {
    if (cw.wait === 'hold') return SIGNAL_RED - SIGNAL_WAIT;
    return (this.t + cw.offset) % SIGNAL_CYCLE;
  },
  isGreen(cw) {
    return this.phase(cw) >= SIGNAL_RED;
  },

  /** speak: 꼭 들어야 하는 말(차 조심)만 소리 내어 읽는다. 나머지는 말풍선을 누르면 읽어 준다 */
  speakBuddy(text, speak) {
    this.buddySay = { text, t: 3 };
    if (speak) Voice.speak(text);
  },
  teacherSay(cw, text, speak) {
    cw.say = text;
    cw.sayT = 3;
    if (speak) Voice.speak(text);
  },

  // ───────── 갱신 ─────────
  update(dt) {
    this.t += dt;
    this.roadCd = Math.max(0, this.roadCd - dt);
    if (this.buddySay) {
      this.buddySay.t -= dt;
      if (this.buddySay.t <= 0) this.buddySay = null;
    }
    this.helloT = Math.max(0, this.helloT - dt);
    this.dragTipT = Math.max(0, this.dragTipT - dt);
    if (this.tipT > 0 && this.mode !== 'leave') {
      this.tipT -= dt;
      if (this.tipT <= 0 && this.mode === 'walk') this.speakBuddy(!this.home && SCHOOL_TIME - this.clock > 190 ? LINES.clock.early : '발자국을 따라가 봐!');
    }
    for (const cw of this.crosswalks) {
      cw.cd = Math.max(0, cw.cd - dt);
      cw.hintT = Math.max(0, cw.hintT - dt);
      cw.sayT = Math.max(0, cw.sayT - dt);
      cw.whistleT = Math.max(0, cw.whistleT - dt);
      if (this.mode === 'walk') this.updateWait(cw);
    }
    for (const f of this.friends) f.sayT = Math.max(0, f.sayT - dt);

    this.player.moving = false;
    if (this.mode === 'leave') this.updateLeave(dt);
    this.updateClock(dt);
    if (this.mode === 'ride') this.updateRide(dt);
    else if (this.mode === 'walk') {
      this.walkStep(dt);
      this.munchUpdate(dt);
      if (this.mode === 'walk') this.cheerUp(dt);
      if (this.mode === 'walk') {
        this.inviteShops();
        if (this.checkSpots(dt)) return; // 가게로 들어가 3D 자원이 정리됨
      } else this.spotFill.visible = false;
    }
    this.updateCrossing(dt);
    if (!this.ride) this.rideUp = U.lerp(this.rideUp, 0, Math.min(1, dt * 3));
    this.rideK = U.lerp(this.rideK, this.ride ? 1 : 0, Math.min(1, dt * 3));
    if (this.mode === 'done') {
      Greet.update(dt);
      if (!Greet.cur) this.doneT -= dt;
      if (this.doneT <= 0) {
        if (this.home) goto('GAME_OVER');
        else goto('SCHOOL', { route: this.route });
        return; // 장면이 바뀌어 3D 자원이 정리됨
      }
    }
    this.updateCars(dt);
    this.updateWalkers(dt);
    // 짝꿍은 뒤따라온다
    const p = this.player;
    const bx = this.buddy.x;
    const by = this.buddy.y;
    const dist = Math.hypot(p.x - bx, p.y - by);
    if (dist > 60 && !this.ride) {
      const k = Math.min(1, dt * 3);
      this.buddy.x = U.lerp(bx, p.x, k);
      this.buddy.y = U.lerp(by, p.y, k);
    }
    this.buddyMoving = dist > 62 && !this.ride;
    if (this.buddyMoving) this.buddyFace = Math.atan2(p.x - bx, p.y - by);
    this.sync3D(dt);
    if (this.mode === 'leave') this.leaveCamera();
    else this.followCamera(dt);
  },




  /** 등교 시간: 걷거나 노는 동안 흐른다. 다 되면 조금 늦게 학교로 간다 (벌칙은 없다) */
  updateClock(dt) {
    if (this.home || (this.mode !== 'walk' && this.mode !== 'ride')) return;
    this.clock += dt;
    SchoolClock.keep(this.clock);
    const left = SCHOOL_TIME - this.clock;
    if (!this.hurried && left <= HURRY_TIME) {
      this.hurried = true;
      this.speakBuddy(LINES.clock.hurry);
    }
    if (left > 0) return;
    if (this.ride) this.endRide(true);
    this.route = 'main';
    this.finish(LINES.clock.late, null, true);
    this.doneT = 3.6;
  },

  /** 산책길과 놀이터 사이 나무 울타리와 숨은 쪽문 */
  buildHedge(scene) {
    const g = new THREE.Group();
    const add = (geo, color, x, y, h) => {
      const m = World3D.mesh(geo, World3D.mat(color));
      m.position.copy(w3(x, y, h));
      g.add(m);
      return m;
    };
    const X = HEDGE.x + HEDGE.w / 2;
    const bush = (x, y, r, color = '#69a84f') => add(new THREE.IcosahedronGeometry(r, 1), color, x, y, r * 0.55);
    for (const h of [0.7, 1.5]) add(new THREE.BoxGeometry(0.12, 0.16, (HEDGE.gate - HEDGE.y) / U3), '#a47148', X, (HEDGE.y + HEDGE.gate) / 2, h);
    for (let y = HEDGE.y + 8; y < HEDGE.gate; y += 15) add(new THREE.BoxGeometry(0.2, 2, 0.5), '#c98f5a', X, y, 1);
    for (let y = HEDGE.y + 30, i = 0; y < HEDGE.gate - 40; y += 46, i++) bush(X + (i % 2 ? 11 : -11), y, 0.62 + (i % 3) * 0.1, i % 2 ? '#69a84f' : '#7fb96b');
    // 쪽문: 덩굴이 덮인 낮은 아치. 산책길 쪽은 큰 덤불이 반쯤 가린다
    for (const y of [HEDGE.gate, HEDGE.end]) add(new THREE.BoxGeometry(0.3, 2.9, 0.3), '#8a5a36', X, y, 1.45);
    add(new THREE.BoxGeometry(0.5, 0.25, (HEDGE.end - HEDGE.gate) / U3 + 0.5), '#8a5a36', X, (HEDGE.gate + HEDGE.end) / 2, 2.9);
    for (let i = 0; i < 6; i++) add(new THREE.IcosahedronGeometry(0.42, 1), i % 2 ? '#69a84f' : '#7fb96b', X, HEDGE.gate + i * 11, 3.05 + (i % 2) * 0.12);
    for (const [y, h, c] of [[HEDGE.gate + 4, 2.7, '#ff8fab'], [HEDGE.gate + 30, 3.3, '#ffd43b'], [HEDGE.end - 6, 2.8, '#ff8fab']]) add(new THREE.SphereGeometry(0.16, 8, 6), c, X - 9, y, h);
    bush(X - 24, HEDGE.gate - 10, 1.35);
    bush(X - 58, HEDGE.gate + 8, 0.9);
    bush(X - 44, HEDGE.gate - 2, 0.7, '#7fb96b');
    bush(X + 24, HEDGE.gate - 16, 1);
    scene.add(World3D.bake(g));
  },
  /** 가게 가까이 가면 짝꿍이 한 번 권한다. 숨은 쪽문을 처음 지나면 놀란다 */
  inviteShops() {
    const p = this.player;
    if (!this.foundGate && p.y > HEDGE.gate && Math.abs(p.x - HEDGE.x - HEDGE.w / 2) < 22) {
      this.foundGate = true;
      Sfx.good();
      this.speakBuddy(LINES.walk.secret);
    }
    if (this.home && !this.storeSaid && Math.hypot(p.x - STORE_DOOR.x, p.y - STORE_DOOR.y) < 170) {
      this.storeSaid = true;
      this.speakBuddy(LINES.store.invite);
    }
    this.inviteAcademy();
  },
  /** 편의점 문: 하굣길에는 들어가고 아침에는 나중에 오라고 한다. 들어갔으면 true */
  enterStore() {
    if (this.home) {
      Sfx.good();
      goto('STORE');
      return true;
    }
    this.speakBuddy(LINES.store.later);
    return false;
  },

  isBlocked(nb) {
    if (nb.x < 0 || nb.y < 0 || nb.x + nb.w > CW || nb.y + nb.h > CH) return true;
    for (const r of this.walls) if (U.overlap(nb, r)) return true;
    for (const r of this.roadBlocks) {
      if (U.overlap(nb, r)) {
        this.roadWarn();
        return true;
      }
    }
    const cur = footBox(this.player.x, this.player.y);
    for (const cw of this.crosswalks) {
      if (U.overlap(nb, cw) && !U.overlap(cur, cw) && !this.isGreen(cw)) {
        this.violation(cw);
        return true;
      }
    }
    return false;
  },

  afterMove() {
    const p = this.player;
    const box = footBox(p.x, p.y);
    for (const cw of this.crosswalks) {
      const on = U.overlap(box, cw);
      const side = p.y > cw.y + cw.h / 2 ? 'S' : 'N';
      if (on && p.crossing !== cw) {
        p.crossing = cw;
        p.from = side;
        this.laneT = 0;
        this.laneR = 0;
      } else if (!on && p.crossing === cw) {
        p.crossing = null;
        if (side !== p.from) this.crossed(cw);
      }
    }
    if (this.mode !== 'walk') return;
    if (this.home) {
      if (U.overlap(box, HOME_ZONE)) {
        this.finish(LINES.home.done, LINES.home.parent);
        p.face = Math.atan2(PARENT_AT.x - p.x, PARENT_AT.y - p.y); // 부모님을 본다
        Greet.start('home', (said) => { this.doneT = said ? 0.4 : 2.1; }); // 대답을 들었으면 바로, 아니면 부모님이 먼저 말한다
      }
      return;
    }
    if (U.overlap(box, SIDE_GATE_ZONE)) {
      this.route = 'side';
      this.mode = 'check';
      this.joy = null;
      Input.keys.clear();
      Voice.speak('주차장 차 조심! 왼쪽, 오른쪽을 살펴요');
    } else if (U.overlap(box, MAIN_GATE_ZONE)) {
      this.route = 'main';
      this.finish(LINES.clock.onTime);
    }
  },

  /** reply: 이어서 부모님이 하는 말 (하교), late: 등교 시간이 지남 */
  finish(text, reply, late = false) {
    this.mode = 'done';
    this.doneT = reply ? 4.2 : 2.4;
    this.joy = null;
    Input.keys.clear();
    if (!this.home) Object.assign(G.dayLog, { route: this.route, onTime: !late });
    if (!this.home && !late && G.save.onTimeDay !== G.save.day) {
      G.save.onTimeDay = G.save.day;
      addPoints(POINTS.onTime, 640, 300);
    }
    this.speakBuddy(text);
    if (reply) this.buddySay.t = 2.2;
    Sfx.good();
  },

  roadWarn() {
    if (this.roadCd > 0) return;
    this.roadCd = 2;
    this.speakBuddy('차도는 위험해요!', true);
  },

  violation(cw) {
    if (cw.cd > 0) return;
    cw.cd = 2;
    cw.violations++;
    cw.whistleT = 1;
    Sfx.whistle();
    if (cw.violations >= 2) {
      cw.hintT = 3;
      this.teacherSay(cw, '초록불에 건너요!', false);
      Voice.speak('빨간불이에요. 신호등을 보고 초록불에 건너요');
    } else {
      this.teacherSay(cw, '빨간불! 초록불을 기다려요', true);
    }
  },

  crossed(cw) {
    cw.violations = 0;
    G.dayLog.crossings++;
    if (this.laneR < this.laneT * RIGHT_SHARE) {
      this.teacherSay(cw, LINES.signal.left, false); // 점수는 오른쪽으로 건넜을 때만
      return;
    }
    const sp = this.hudOf(this.player.x, this.player.y, 3) || { x: 640, y: 300 };
    addPoint(sp.x, sp.y);
    this.teacherSay(cw, '안전하게 잘 건넜어요!', true);
  },

  // ───────── 자동차 ─────────
  updateCars(dt) {
    const lanes = [
      { dir: 1, y: 965 }, // 아래 차선: 동쪽으로
      { dir: -1, y: 895 }, // 위 차선: 서쪽으로
    ];
    lanes.forEach((lane, li) => {
      this.carTimer[li] -= dt;
      if (this.carTimer[li] <= 0) {
        this.carTimer[li] = U.rand(2.6, 4.6);
        const x = lane.dir > 0 ? -160 : CW + 20;
        const blocked = this.cars.some((c) => c.lane === li && Math.abs(c.x - x) < 220);
        if (!blocked) {
          const colors = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#8338ec', '#ffffff'];
          const c = { lane: li, dir: lane.dir, x, y: lane.y, w: 140, h: 62 };
          c.mesh = World3D.bake(buildCar(colors[Math.floor(Math.random() * colors.length)]));
          c.mesh.rotation.y = lane.dir > 0 ? 0 : Math.PI;
          this.carGroup.add(c.mesh);
          this.cars.push(c);
        }
      }
    });
    const p = this.player;
    const pbox = footBox(p.x, p.y);
    for (const c of this.cars) {
      let stop = false;
      const front = c.dir > 0 ? c.x + c.w : c.x;
      for (const cw of this.crosswalks) {
        const line = c.dir > 0 ? cw.x - 24 : cw.x + cw.w + 24;
        const dist = (line - front) * c.dir;
        const mustStop = this.phase(cw) >= CAR_STOP_FROM || p.crossing === cw;
        if (dist >= 0 && dist < 40 && mustStop) stop = true;
      }
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane) continue;
        const gap = c.dir > 0 ? o.x - (c.x + c.w) : c.x - (o.x + o.w);
        if (gap >= 0 && gap < 36) stop = true;
      }
      const ahead = { x: c.dir > 0 ? c.x + c.w : c.x - 60, y: c.y - c.h / 2, w: 60, h: c.h };
      if (U.overlap(ahead, pbox)) stop = true;
      if (!stop) c.x += c.dir * 240 * dt;
      c.mesh.position.copy(w3(c.x + c.w / 2, c.y));
    }
    const keep = [];
    for (const c of this.cars) {
      if (c.x > -260 && c.x < CW + 120) keep.push(c);
      else {
        this.carGroup.remove(c.mesh);
        c.mesh.traverse((o) => o.geometry && o.geometry.dispose());
      }
    }
    this.cars = keep;
  },

  // ───────── 3D 맞추기 ─────────
  sync3D(dt) {
    if (!this.ride) this.syncAvatar(this.avatar, dt);
    const av = this.avatar.root;
    const pu = this.puppy.root;
    pu.position.x = this.buddy.x / U3;
    pu.position.z = this.buddy.y / U3;
    if (this.buddyFace !== undefined) pu.rotation.y = this.buddyFace;
    this.puppy.update(dt, this.buddyMoving);
    pu.rotation.x = 0;
    this.poseCrossing();
    Greet.pose(this.avatar);
    // 부모님: 가까이 있으면 아이를 보며 손을 흔든다
    const pr = this.parent;
    const near = Math.hypot(this.player.x - PARENT_AT.x, this.player.y - PARENT_AT.y) < 260;
    if (near) pr.root.rotation.y = Math.atan2(this.player.x - PARENT_AT.x, this.player.y - PARENT_AT.y);
    pr.arms[0].rotation.z = near ? -2.1 + Math.sin(this.t * 9) * 0.35 : -0.14;
    const open = this.mode === 'leave' ? 1 - U.clamp((this.leaveT - 2.2) / 0.8, 0, 1) : 0;
    this.door.rotation.y = open * 1.7;
    for (const s of this.nearSigns) {
      const cam = this.three.camera.position;
      const d = Math.hypot(cam.x - s.obj.position.x, cam.z - s.obj.position.z);
      s.obj.scale.setScalar(s.scale * U.clamp((d - 5) / 2.5, 0.001, 1));
    }
    const eye = this.three.camera.position;
    for (const s of [this.storeName, this.plazaName, ...this.parkNames]) s.visible = eye.distanceTo(s.position) > 16; // 바로 앞에서는 커다란 이름표가 길을 가린다
    this.animatePlaygrounds(dt);
    this.syncWalkers(dt);
    if (this.ride) this.poseRide(dt);
    if (this.umbrella) {
      this.umbrella.visible = !this.ride && (this.mode !== 'leave' || this.leaveT > 1.3);
      if (this.umbrella.visible) this.avatar.arms[1].rotation.x = -1.35;
      pr.arms[1].rotation.x = -1.35;
    }
    for (const cw of this.crosswalks) {
      const green = this.isGreen(cw);
      const blinkOff = green && this.phase(cw) > SIGNAL_CYCLE - 1.5 && Math.sin(this.t * 18) < 0;
      const hint = cw.hintT > 0 && Math.sin(this.t * 12) > 0;
      for (const s of cw.signals) s.userData.setState(green, blinkOff, hint);
      cw.teacher.flag.rotation.z = cw.whistleT > 0 ? Math.sin(this.t * 20) * 0.6 : 0;
    }
    for (const f of this.friends) if (!f.kid) f.sprite.position.y = 1.8 + Math.abs(Math.sin(this.t * 2 + f.x)) * (f.sayT > 0 ? 0.8 : 0.25);
    this.fountainJet.scale.y = 1 + Math.sin(this.t * 6) * 0.15;
    if (this.rain) {
      const pos = this.rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * (this.umbrella ? 22 : 2.6);
        if (y < 0) y += 20;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      this.rain.position.set(av.position.x, 0, av.position.z);
    }
  },



  onTap(p) {
    const hit = World3D.pick(p, this.three.camera, this.friends.filter((f) => f.sprite.visible).map((f) => f.sprite));
    const f = hit && this.friends.find((fr) => fr.sprite === hit || fr.sprite === hit.parent); // 친구는 팔다리가 따로 있다
    if (!f) return;
    f.sayT = 2.5;
    Sfx.tap();
    if (!this.greeted.has(f)) {
      this.greeted.add(f);
      Mood.add(MOOD.greet);
    }
    if (f.hello) {
      f.sayT = 4;
      this.helloT = 2;
      this.helloText = f.kid && !f.adult ? LINES.hi : LINES.hello;
      this.buddySay = null; // 인사 말풍선과 겹치지 않게
    }
  },


  render() {
    // 말풍선 (3D 위치를 화면에 옮겨서)
    for (const cw of this.crosswalks) {
      const sp = this.hudOf(cw.x + cw.w + 50, 1030, 4.2);
      if (!sp) continue;
      if (cw.whistleT > 0) D.text('삐익!', sp.x + 60, sp.y - 90, { size: 32, color: '#e63946', outline: '#ffffff' });
      if (cw.sayT > 0) D.bubble(sp.x, sp.y, cw.say, { size: 28, minX: 10, maxX: 1270 });
    }
    for (const f of this.friends) {
      if (f.sayT <= 0 || (f.hello && this.helloT > 0)) continue; // 이웃은 아이가 인사한 다음 대답한다
      const sp = this.hudOf(f.x, f.y, f.kid ? 3.1 + f.h : 3.8);
      if (sp) D.bubble(sp.x, sp.y, f.text, { speak: true, size: 28, minX: 10, maxX: 1270 });
    }
    const me = this.hudOf(this.player.x, this.player.y, 0);
    if (me) D.text(G.save.avatar.name, me.x, me.y + 22, { size: 24, color: '#ffffff', outline: '#2b2d42' });
    if (this.helloT > 0) {
      const sp = this.hudOf(this.player.x, this.player.y, 3.4);
      if (sp) D.bubble(sp.x, sp.y, this.helloText, { size: 30, minX: 10, maxX: 1270 });
    }
    if (this.buddySay) {
      const sp = this.hudOf(this.buddy.x, this.buddy.y, this.ride && this.ride.puppyOn ? 4 : 2);
      // 아이 머리를 가리지 않게 짝꿍이 있는 쪽으로 비켜 그린다
      const left = sp && me && sp.x <= me.x;
      if (sp && me) D.bubble(left ? Math.min(sp.x, me.x - 90) : Math.max(sp.x, me.x + 90), sp.y, this.buddySay.text, { speak: true, size: 30, minX: left ? 10 : me.x + 60, maxX: left ? me.x - 60 : 1270 });
    }
    this.drawHomeTalk();
    this.drawSignalPanel();
    if (!this.home && this.mode !== 'leave') this.drawClock();
    if (this.mode === 'walk') {
      this.drawJoystick();
      if (this.dragTipT > 0) D.text('화면을 끌면 둘러봐요 ↔', 1000, 560, { size: 26, color: '#ffffff', outline: '#2b2d42' });
    }
    this.munchDraw();
    if (this.ride) D.text('누르면 내려요', 640, 682, { size: 30, color: '#ffffff', outline: '#2b2d42' });
    if (this.mode === 'check') this.drawGateCheck();
    if (this.mode === 'gate') this.drawGatePick();
  },
  /** 집 앞 인사 말풍선: 출발(부모님 → 아이), 도착(부모님) */
  drawHomeTalk() {
    const leave = this.mode === 'leave';
    const back = this.home && this.mode === 'done' && this.doneT < 2.1 && this.doneT > 0.4;
    const say = (x, y, h, text) => {
      const sp = this.hudOf(x, y, h);
      if (sp) D.bubble(sp.x, Math.max(sp.y, 196), text, { size: 38, minX: 10, maxX: 1270 });
    };
    if (Greet.cur) {
      const at = (x, y, h) => {
        const sp = this.hudOf(x, y, h);
        return sp && { x: sp.x, y: Math.max(sp.y, 196) };
      };
      Greet.draw({ kid: Greet.cur.said < 1.1 && at(this.player.x, this.player.y, 3), who: at(PARENT_AT.x, PARENT_AT.y, 3.9) });
    }
    if (back) say(PARENT_AT.x, PARENT_AT.y, 3.9, LINES.home.parent);
    if (!leave) return;
    if (this.leaveT < 1.6) say(PARENT_AT.x, PARENT_AT.y, 3.9, LINES.leave.parent);
    else if (this.leaveT < 3.4 && this.bade === 2) say(this.player.x, this.player.y, 3, LINES.leave.child);
    D.text('누르면 바로 출발해요', 640, 682, { size: 28, color: '#ffffff', outline: '#2b2d42' });
  },
  /** 하교: 나갈 문 고르기 */
  drawGatePick() {
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(240, 130, 800, 460, 36, '#fffdf7', '#2b2d42', 4);
    D.text(LINES.home.gate, 640, 215, { size: 48 });
    for (const [id, x, icon, name, sub, fill, color] of [
      ['side', 290, '🌳', window.NEIGHBORHOOD.sideGate, '공원 앞으로 가요', '#ffb703', '#2b2d42'],
      ['main', 660, '🏪', window.NEIGHBORHOOD.mainGate, '편의점·학원 앞으로', '#4dabf7', '#ffffff'],
    ]) {
      D.button({
        id: 'gate-' + id, x, y: 290, w: 330, h: 240, fill,
        draw: (bx, by) => {
          D.emoji(icon, bx + 165, by + 75, 84);
          D.text(name, bx + 165, by + 155, { size: 40, color });
          D.text(sub, bx + 165, by + 202, { size: 28, color });
        },
        onTap: () => {
          Sfx.tap();
          this.leaveGate(id);
        },
      });
    }
  },

  /** 등교 시계: 8시 50분까지 (school-clock.js) */
  drawClock() {
    const k = U.clamp(this.clock / SCHOOL_TIME, 0, 1);
    const hurry = SCHOOL_TIME - this.clock <= HURRY_TIME;
    const color = hurry ? '#e63946' : '#2b9348';
    D.rr(876, 12, 284, 96, 24, 'rgba(255,255,255,0.95)', hurry && Math.sin(this.t * 6) > 0 ? '#ff6b6b' : '#2b2d42', hurry ? 6 : 3);
    D.text('⏰ ' + SchoolClock.label(this.clock), 1018, 44, { size: 34, color: hurry ? '#e63946' : '#2b2d42' });
    D.rr(896, 74, 210, 18, 9, '#e9ecef');
    D.rr(896, 74, Math.max(18, 210 * (1 - k)), 18, 9, color);
    D.emoji('🏫', 1132, 82, 30);
  },

  /** 가까운 횡단보도의 신호를 화면 위쪽에 크게 보여 준다. */
  drawSignalPanel() {
    const p = this.player;
    let near = null;
    for (const cw of this.crosswalks) {
      const d = Math.hypot(p.x - (cw.x + cw.w / 2), p.y - (cw.y + cw.h / 2));
      if (d < 330) near = cw;
    }
    if (!near) return;
    const green = this.isGreen(near);
    const ph = this.phase(near);
    const left = green ? Math.ceil(SIGNAL_CYCLE - ph) : Math.ceil(SIGNAL_RED - ph);
    D.rr(560, 12, 300, 96, 24, 'rgba(33,37,41,0.92)', green ? '#2ecc71' : '#ff4d4d', 5);
    drawPedIcon(612, 64, 1.5, green);
    D.text(green ? `건너요 ${left}` : near.wait === 'hold' ? '빨간불!' : `기다려요 ${left}`, 740, 60, { size: 34, color: green ? '#2ecc71' : '#ff6b6b' });
  },


  drawGateCheck() {
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(240, 130, 800, 480, 36, '#fffdf7', '#2b2d42', 4);
    D.text('🚗 주차장 차 조심!', 640, 210, { size: 48 });
    D.text('왼쪽, 오른쪽을 살펴요', 640, 278, { size: 36, color: '#495057' });
    const sides = [
      { key: 'left', x: 320, label: '⬅ 👀' },
      { key: 'right', x: 700, label: '👀 ➡' },
    ];
    for (const s of sides) {
      const done = this.look[s.key];
      D.button({
        id: 'look-' + s.key, x: s.x, y: 340, w: 260, h: 180, fill: done ? '#b7efc5' : '#ffffff', size: 56,
        label: done ? '✔' : s.label, color: done ? '#2b9348' : '#2b2d42',
        onTap: () => {
          if (this.look[s.key]) return;
          this.look[s.key] = true;
          Sfx.tap();
          if (this.look.left && this.look.right) this.finish(LINES.clock.onTime);
        },
      });
    }
  },
};
