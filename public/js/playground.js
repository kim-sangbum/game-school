'use strict';
/*
 * 동네 놀이터 두 곳 (등굣길·하굣길 COMMUTE에 섞어 쓴다: { ...Walk3D, ...Playground, ... }).
 *  - 집 앞 놀이터: 기본 미끄럼틀·그네·시소
 *  - 편의점 뒤 큰 놀이터: 미끄럼틀 3가지(기본·높은·빙글), 그네 2틀, 시소 2개, 뺑뺑이, 정글짐, 모래밭, 친구 8명
 * 노란 동그라미(spot) 안에 잠깐 서 있으면 타고(mode 'ride'), 누르거나 조이스틱을 새로 밀면 내린다.
 * 편의점과 학원 문도 같은 동그라미를 쓴다(checkSpots). 좌표는 평면 px(1단위 = 20px).
 */
const SIT_H = 0.83; // 앉은 아이의 발바닥 기준점에서 엉덩이 아래까지 (단위)
const PLAYGROUNDS = [
  { id: 'home', x: 20, y: 1455, w: 345, h: 300, color: '#ffd6a5', invite: 'invite', label: ['놀이터', 215, 1470, 4.8, 7] },
  { id: 'big', x: 1290, y: 1336, w: 880, h: 444, color: '#ffe0b5', invite: 'inviteBig', label: ['큰 놀이터', 1840, 1338, 6.5, 11] },
];
// 타거나 들어가는 자리(spot): 노란 동그라미 안에 가만히 서 있으면 동그라미가 차오르고, 다 차면 시작한다
const SPOT_R = 34;
const SPOT_TIME = 0.5;
const SPIRAL = { ax: 1.1, r: 1.7, turns: 1.5 }; // 빙글 미끄럼틀: 기둥 자리(계단 기준), 반지름, 바퀴 수
/** 미끄럼틀: (x, y)는 꼭대기 아래, (fx, fy)는 내려가는 쪽. 계단은 반대쪽 */
const slideRide = (x, y, H, L, [dx, dy], more = {}) => {
  const k = Math.hypot(dx, dy);
  const fx = dx / k;
  const fy = dy / k;
  const at = (u, v = 0) => ({ x: x + u * fx - v * fy, y: y + u * fy + v * fx }); // u 앞(내려가는 쪽), v 옆 (px)
  const foot = (2.05 + H * 0.625) * 20;
  const climb = 0.75 * H;
  const go = 0.3 * L;
  const walls = [];
  const block = (u, v, r) => walls.push({ x: at(u, v).x - r, y: at(u, v).y - r, w: r * 2, h: r * 2 });
  for (let u = 14 - foot; u < (more.spiral ? 0 : (L - 0.6) * 20); u += 12) block(u, 0, 13);
  if (more.spiral) block(SPIRAL.ax * 20, 0, 45);
  return { kind: 'slide', x, y, fx, fy, H, L, climb, go, time: 1.0 + climb + go + 0.5, spot: at(-foot - 30), off: at(-foot - 74), exit: more.spiral ? at((SPIRAL.ax + SPIRAL.r) * 20, -72) : at((L + 1.2) * 20), walls, ...more };
};
const swingRide = (x, y, friend) => ({ kind: 'swing', x, y, friend, time: 6, spot: { x, y: y + 50 }, exit: { x, y: y + 104 }, walls: [{ x: x - 50, y: y - 15, w: 100, h: 30 }] });
const seesawRide = (x, y, friend) => ({ kind: 'seesaw', x, y, friend, time: 6, spot: { x: x + 84, y }, exit: { x: x - 10, y: y - 42 }, walls: [{ x: x - 50, y: y - 8, w: 100, h: 16 }] });
const RIDES = {
  slide: slideRide(298, 1596, 2, 3, [-0.26, 0.97]),
  swing: swingRide(110, 1515, 8),
  seesaw: seesawRide(95, 1690),
  // 미끄럼틀 세 개는 바깥에서 올라가 가운데로 내려온다 (각도가 모두 다르다)
  slideBig: slideRide(1680, 1455, 2, 3, [-0.62, 0.78], { colors: ['#51cf66', '#2b8a3e'] }),
  slideTall: slideRide(1447, 1611, 4, 6, [0.97, -0.24], { say: 'tall', colors: ['#ffa94d', '#e8590c'] }),
  slideSpiral: slideRide(1769, 1606, 4.2, 9, [-0.17, -0.98], { say: 'spiral', spiral: true }),
  swingA: swingRide(1890, 1390, 0),
  swingB: swingRide(2040, 1390),
  seesawA: seesawRide(1890, 1555, 1),
  seesawB: seesawRide(2050, 1555),
  gym: { kind: 'gym', x: 1890, y: 1670, friend: 3, time: 6.4, spot: { x: 1890, y: 1724 }, exit: { x: 1950, y: 1740 }, walls: [{ x: 1856, y: 1638, w: 68, h: 64 }] },
  spin: { kind: 'spin', x: 2000, y: 1665, friend: 2, time: 6.5, spot: { x: 2000, y: 1724 }, exit: { x: 2000, y: 1624 }, walls: [{ x: 1966, y: 1642, w: 68, h: 46 }] },
  sand: { kind: 'sand', x: 2110, y: 1665, friend: 4, time: 6, spot: { x: 2110, y: 1724 }, exit: { x: 2110, y: 1612 }, walls: [] },
};
// 큰 놀이터 친구들. 앞의 5명은 놀이기구에서 놀고(RIDES의 friend), 2명은 술래잡기, 1명은 미끄럼틀. 마지막 2명은 집 앞 놀이터(그네·공 튀기기). 비 오는 날은 물웅덩이 놀이
const KID_LOOKS = [
  { hair: 'ponytail', hairColor: '#3b2416', headwear: 'none', face: 'none', top: 'stripe', bottom: 'jeans', shoes: 'sneakers' },
  { hair: 'short', hairColor: '#1b1b1b', headwear: 'cap', face: 'none', top: 'sport', bottom: 'track', shoes: 'sneakers' },
  { hair: 'buns', hairColor: '#7a4a2a', headwear: 'none', face: 'blush', top: 'dress', bottom: 'skirt', shoes: 'maryjane' },
  { hair: 'short', hairColor: '#7a4a2a', headwear: 'none', face: 'round', top: 'hoodie', topColor: '#4dabf7', bottom: 'shorts', shoes: 'high' },
  { hair: 'bob', hairColor: '#c58a4b', headwear: 'flower', face: 'freckles', top: 'heart', bottom: 'overalls', shoes: 'sandals' },
  { hair: 'curly', hairColor: '#3b2416', headwear: 'none', face: 'none', top: 'cardigan', bottom: 'leggings', shoes: 'sneakers' },
  { hair: 'short', hairColor: '#3b2416', headwear: 'none', face: 'bandage', top: 'heart', topColor: '#ffd43b', bottom: 'jeans', shoes: 'high' },
  { hair: 'braids', hairColor: '#1b1b1b', headwear: 'ribbon', face: 'none', top: 'sailor', bottom: 'check', shoes: 'maryjane' },
  { hair: 'pigtails', hairColor: '#3b2416', headwear: 'none', face: 'none', top: 'hoodie', topColor: '#ffd43b', bottom: 'leggings', shoes: 'sneakers' },
  { hair: 'short', hairColor: '#3b2416', headwear: 'none', face: 'none', top: 'stripe', bottom: 'shorts', shoes: 'sneakers' },
];
const KID_FAR = 900; // 이보다 멀면 그리지 않는다 (px)
const KID_RUN = { x: 1635, y: 1690 }; // 술래잡기 하는 곳
const KID_SCALE = 0.95;
const KID_SLIDE = 'slideBig'; // 8번째 친구가 타는 미끄럼틀
const KID_SIDE = -56; // 미끄럼틀 옆으로 돌아가는 길까지의 거리 (px)
const KID_SPOTS = [[1870, 1390], [1850, 1555], [2024, 1665], [1854, 1680], [2092, 1656], [1620, 1690], [1650, 1690], [1700, 1420], [90, 1515], [205, 1600]];
const KID_RAIN = [[1600, 1660], [1670, 1720], [1540, 1730], [1800, 1480], [1970, 1480], [2120, 1470], [2130, 1580], [1560, 1420], [205, 1590], [215, 1712]]; // 비 오는 날: 짝수는 물웅덩이, 홀수는 거닐기

const Playground = {
  /** 충돌 상자 */
  rideWalls: () => Object.values(RIDES).flatMap((R) => R.walls),

  initRides() {
    this.ridden = new Set(); // 이번에 타 본 것 (처음 타면 기분이 더 좋아진다)
    this.ride = null; // 타는 중인 놀이기구 { id, t, free }
    this.rideLock = null; // 방금 내린 놀이기구 (조금 떨어지면 다시 탈 수 있다)
    this.rideK = 0; // 타는 동안 카메라를 가까이 (0~1)
    this.rideUp = 0; // 높은 곳에 있으면 카메라도 올린다
    this.invited = {}; // 놀이터에 들어왔다고 말했는지
    this.castle = 0.35; // 모래성 크기
    this.spot = null; // 차오르는 동그라미 { id, t }
    this.lastX = this.lastY = 0;
  },

  // ───────── 만들기 ─────────
  buildPlaygrounds({ scene, flat, label, weather }) {
    this.rideObj = {};
    const put = (obj, x, y, rot = 0) => {
      obj.position.copy(w3(x, y));
      obj.rotation.y = rot;
      scene.add(obj);
    };
    this.parkNames = [];
    for (const P of PLAYGROUNDS) {
      flat(P.x, P.y, P.w, P.h, P.color, 0.034);
      const [text, x, y, h, w] = P.label;
      this.parkNames.push(label(text, x, y, h, w, { size: 64, color: '#7f5539' }));
    }
    flat(1480, 1250, 180, 72, '#ffe0b5', 0.03); // 큰길에서 내려가는 길
    flat(1480, 1040, 180, 212, '#ffe0b5', 0.03);
    const dots = Object.values(RIDES).map((R) => R.spot);
    if (this.home) dots.push(STORE_SPOT, ...Object.values(ACADEMIES).map((A) => this.academySpot(A)));
    for (const [id, R] of Object.entries(RIDES)) {
      let o;
      if (R.kind === 'slide') o = { root: buildSlide(R.H, R.L, R.colors, R.spiral ? SPIRAL : null) };
      else if (R.kind === 'swing') o = buildSwing();
      else if (R.kind === 'seesaw') o = buildSeesaw();
      else if (R.kind === 'spin') o = buildSpinner();
      else if (R.kind === 'gym') o = { root: buildJungleGym() };
      else o = buildSandpit();
      put(o.root, R.x, R.y, R.kind === 'slide' ? Math.atan2(-R.fy, R.fx) : 0);
      this.rideObj[id] = o;
    }
    this.swing = this.rideObj.swing;
    this.seesaw = this.rideObj.seesaw;
    // 타는 곳 표시: 바닥의 노란 동그라미
    const geo = new THREE.CircleGeometry(SPOT_R / U3, 28);
    geo.rotateX(-Math.PI / 2);
    const inst = new THREE.InstancedMesh(geo, World3D.basic('#ffd43b'), dots.length);
    const mtx = new THREE.Matrix4();
    dots.forEach((d, i) => inst.setMatrixAt(i, mtx.setPosition(w3(d.x, d.y, 0.05))));
    inst.frustumCulled = false;
    scene.add(inst);
    // 서 있는 동안 차오르는 주황 동그라미
    this.spotFill = new THREE.Mesh(geo, World3D.basic('#ff922b'));
    this.spotFill.visible = false;
    scene.add(this.spotFill);
    this.buildKids(scene, weather);
  },

  /** 친구들: 몸통 하나와 팔다리 넷으로 나누어 굽는다 (가볍게 그리면서 팔다리는 움직인다) */
  buildKids(scene, weather) {
    const rain = weather === 'rain';
    this.kids = KID_LOOKS.map((base, i) => {
      const look = { ...base };
      if (weather === 'snow') Object.assign(look, { headwear: 'beanie', top: 'padding', topColor: Wardrobe.COLORS[1 + (i % 6)], bottom: 'jeans', shoes: 'fur' });
      const a = buildAvatar(look, { noBag: true });
      if (rain) holdUmbrella(a, ['#ff8fab', '#74c0fc', '#ffd43b', '#b197fc'][i % 4], false);
      a.root.scale.setScalar(KID_SCALE);
      const { root: mesh, legs, arms } = bakeFigure(a); // 그림자는 무거워서, 땅에 있는 친구만 바닥에 둥근 그림자를 둔다
      const id = rain ? null : Object.keys(RIDES).find((k) => RIDES[k].friend === i);
      const ride = id && RIDES[id];
      const [x, y] = rain ? KID_RAIN[i] : KID_SPOTS[i];
      const f = { kid: true, hello: true, x, y, h: 0, text: LINES.kids[i], sayT: 0, sprite: mesh, legs, arms, t: i * 1.7 };
      f.play = rain ? (i % 2 ? 'stroll' : 'puddle') : ride ? ride.kind : i < 7 ? 'tag' : i === 7 ? 'slide' : 'ball';
      if (!ride) {
        mesh.position.copy(w3(x, y));
        f.shade = World3D.mesh(new THREE.CircleGeometry(0.6, 16), World3D.basic('#8a6f52', { transparent: true, opacity: 0.35 }), { y: 0.06, cast: false });
        f.shade.rotation.x = -Math.PI / 2;
        mesh.add(f.shade);
        scene.add(mesh);
        if (f.play === 'puddle') {
          const water = World3D.mesh(new THREE.CircleGeometry(1.5, 24), World3D.basic('#8ecae6'), { cast: false });
          water.rotation.x = -Math.PI / 2;
          water.position.copy(w3(x, y, 0.055));
          f.ring = World3D.mesh(new THREE.RingGeometry(0.85, 1, 24), World3D.basic('#ffffff'), { cast: false });
          f.ring.rotation.x = -Math.PI / 2;
          f.ring.position.copy(w3(x, y, 0.07));
          f.water = water;
          scene.add(water, f.ring);
        }
        if (f.play === 'ball') {
          f.ball = World3D.mesh(new THREE.SphereGeometry(0.3, 14, 10), World3D.mat('#ff6b6b'), { cast: false });
          scene.add(f.ball);
        }
        if (f.play === 'slide') f.r = { t: 0, from: RIDES[KID_SLIDE].spot };
      } else {
        const o = this.rideObj[id];
        const sit = SIT_H * KID_SCALE;
        if (f.play === 'swing') {
          mesh.position.y = -3.14 - sit;
          o.seats[0].add(mesh);
        } else if (f.play === 'seesaw') {
          mesh.position.set(-2, 0.07 - sit, 0);
          mesh.rotation.y = Math.PI / 2;
          o.plank.add(mesh);
        } else if (f.play === 'spin') {
          mesh.position.set(1.2, 0.34, 0);
          mesh.rotation.y = -Math.PI / 2;
          o.disc.add(mesh);
        } else if (f.play === 'gym') {
          o.root.add(mesh);
        } else {
          mesh.position.set(-0.95, 0.12 - sit, -0.45);
          mesh.rotation.y = 0.9;
          o.root.add(mesh);
        }
        f.ride = id;
      }
      return f;
    });
    this.friends.push(...this.kids);
  },

  /** 친구 한 명의 놀이 한 순간. 인사할 때는 땅에 있는 친구가 멈춰서 손을 흔든다 */
  playKid(f, i, dt) {
    const m = f.sprite;
    const pose = (legs, arms, raise = 0.14) => {
      for (const l of f.legs) l.rotation.x = legs;
      f.arms.forEach((a, k) => a.rotation.set(arms, 0, (k ? 1 : -1) * raise));
    };
    const step = (k, amp = 0.8) => f.legs.forEach((l, n) => {
      const a = Math.sin(k) * amp * (n ? -1 : 1);
      l.rotation.x = a;
      f.arms[n].rotation.set(-a * 1.1, 0, (n ? 1 : -1) * 0.14);
    });
    const hold = () => f.arms[1].rotation.set(-1.35, 0, 0.14); // 우산 든 팔
    const wave = () => f.arms[0].rotation.set(0, 0, -2.5 + Math.sin(this.t * 12) * 0.35);
    const toMe = () => { m.rotation.y = Math.atan2(this.player.x - f.x, this.player.y - f.y); };
    const busy = this.ride && this.ride.id === f.ride;
    // 술래잡기 둘은 함께 멈춘다 (한 명만 멈추면 겹친다)
    const hi = f.play === 'tag' ? this.kids.some((k) => k.play === 'tag' && k.sayT > 0) : f.sayT > 0;
    if (!hi || f.ride || f.play === 'slide') f.t += dt;
    const t = f.t;
    const home = PLAYGROUNDS[i < 8 ? 1 : 0];
    const p = this.player;
    m.visible = Math.hypot(Math.max(home.x - p.x, 0, p.x - home.x - home.w), Math.max(home.y - p.y, 0, p.y - home.y - home.h)) < KID_FAR;
    for (const o of [f.ball, f.water, f.ring]) if (o) o.visible = m.visible;
    if (!m.visible) return;
    if (f.play === 'swing') {
      const a = this.rideObj[f.ride].seats[0].rotation.x;
      pose(-1.15 + a * 1.1, -2.75); // 앞으로 갈 때 다리를 뻗고, 뒤로 갈 때 접는다
    } else if (f.play === 'seesaw') {
      const a = this.rideObj[f.ride].plank.rotation.z;
      pose(busy ? -1.3 : -1.3 + U.clamp(0.24 - a, 0, 0.45) * 2, -1.15); // 발로 땅을 밀고 올라간다
    } else if (f.play === 'spin') {
      pose(0, -1.3);
      f.legs[1].rotation.x = 0.35 + Math.sin(t * 5) * 0.45; // 한 발로 땅을 민다
    } else if (f.play === 'gym') {
      // 서쪽 옆면으로 올라가 꼭대기에서 만세, 다시 내려온다
      const c = t % 10;
      const ease = (a, b) => { const k = U.clamp((c - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
      const up = ease(0.6, 3) * (1 - ease(6.6, 9));
      const on = ease(3, 3.5) * (1 - ease(6, 6.6));
      f.h = up * 3.36;
      m.position.set(-1.95 + on * 1.15, f.h, 0.5);
      m.rotation.y = Math.PI / 2 - on * Math.PI / 2;
      step(up > 0 && up < 1 ? t * 9 : 0, 0.55);
      if (on > 0.1) pose(0, 0, 0.14 + on * (2.2 + Math.sin(t * 9) * 0.25));
      else f.arms.forEach((a, k) => a.rotation.set(-2.2 + Math.sin(t * 9 + k * Math.PI) * 0.35, 0, (k ? 1 : -1) * 0.14));
    } else if (f.play === 'sand') {
      // 두 손으로 번갈아 모래를 퍼 올리고 토닥인다
      const pat = t % 5 > 3;
      pose(-1.5, 0);
      f.arms.forEach((a, k) => { a.rotation.x = -0.9 + Math.sin(t * (pat ? 13 : 6) + (pat ? 0 : k * Math.PI)) * (pat ? 0.25 : 0.55); });
      m.rotation.x = Math.sin(t * 6) * 0.05;
    } else if (f.play === 'tag') {
      // 술래(6)가 앞의 친구(5)를 쫓아 돈다
      const a = -t * 1.5 - (i - 5) * 2.2;
      f.x = KID_RUN.x + Math.cos(a) * 46;
      f.y = KID_RUN.y + Math.sin(a) * 50;
      m.position.copy(w3(f.x, f.y, hi ? 0 : Math.abs(Math.sin(t * 9)) * 0.18));
      m.rotation.y = Math.atan2(Math.sin(a) * 46, -Math.cos(a) * 50);
      step(t * 9, 0.95);
      if (i === 6) f.arms[0].rotation.x = -1.5; // 잡으려고 손을 뻗는다
    } else if (f.play === 'ball') {
      // 공 튀기기: 손이 내려가면 공이 바닥을 치고 올라온다
      const k = Math.abs(Math.cos(t * 4));
      m.rotation.y = 0.5;
      pose(0, 0);
      for (const [n, l] of f.legs.entries()) l.rotation.x = n ? -0.25 : 0.25;
      f.arms[0].rotation.x = -0.75 - k * 0.6;
      f.ball.position.copy(w3(f.x, f.y, 0.32 + k * 1.05)).add(new THREE.Vector3(0.05, 0, 0.85));
    } else if (f.play === 'slide') this.playSlide(f, dt, { m, step, pose, wave, toMe });
    else if (f.play === 'puddle') {
      // 물웅덩이에서 첨벙첨벙: 두 번 뛰고 잠깐 쉰다
      const c = (t * 1.5) % 3;
      const k = c < 2 ? c % 1 : 0;
      const up = Math.sin(k * Math.PI);
      m.position.copy(w3(f.x, f.y, hi ? 0 : up * 0.75));
      m.rotation.y = i * 0.9 - 1.5;
      pose(-up * 0.7, -up * 0.9);
      const w = c < 2 ? (c >= 1 ? c - 1 : 1) : c - 2; // 발이 닿을 때마다 물결이 퍼진다
      f.ring.visible = w < 0.9;
      f.ring.scale.setScalar(0.3 + w * 1.2);
      hold();
    } else {
      // 우산 쓰고 웅덩이 사이를 거닌다
      const a = t * 0.9;
      const [x, y] = KID_RAIN[i];
      f.x = x + Math.cos(a) * 26;
      f.y = y + Math.sin(a) * 26;
      m.position.copy(w3(f.x, f.y, 0));
      m.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      step(t * 6, 0.5);
      hold();
    }
    if (hi && !f.ride && f.play !== 'slide') {
      toMe();
      for (const l of f.legs) l.rotation.x = 0;
      if (f.play === 'tag') f.arms[1].rotation.set(0, 0, 0.14);
      wave();
    }
  },

  /** 미끄럼틀 타는 친구: 올라가서 내려오고, 옆으로 돌아 다시 줄을 선다. 아이가 타려고 하면 옆에서 기다려 준다 */
  playSlide(f, dt, { m, step, pose, wave, toMe }) {
    const R = RIDES[KID_SLIDE];
    const r = f.r;
    const p = this.player;
    const side = (u, v) => ({ x: R.x + u * R.fx - v * R.fy, y: R.y + u * R.fy + v * R.fx });
    const path = [R.exit, side(70, KID_SIDE), side(-110, KID_SIDE), R.spot];
    if (r.t < R.time) {
      r.t += dt;
      const ease = (a, b) => { const k = U.clamp((r.t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
      this.poseSlide(dt, r, R, { av: m, cx: R.x / U3, cz: R.y / U3, ease, sit: pose, walk: (go) => step(go ? r.t * 9 : 0, 0.6) });
      r.leg = 0;
      r.d = 0;
    } else {
      const taken = (this.ride && this.ride.id === KID_SLIDE) || (this.mode !== 'ride' && Math.hypot(p.x - R.spot.x, p.y - R.spot.y) < 120);
      const a = path[r.leg];
      const b = path[r.leg + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const wait = r.leg === 2 && r.d === 0 && taken;
      if (!wait && !(f.sayT > 0)) r.d = Math.min(len, r.d + dt * 75);
      const k = r.d / len;
      m.position.copy(w3(U.lerp(a.x, b.x, k), U.lerp(a.y, b.y, k), 0));
      m.rotation.set(0, Math.atan2(b.x - a.x, b.y - a.y), 0);
      if (wait || f.sayT > 0) {
        pose(0, 0);
        f.x = m.position.x * U3;
        f.y = m.position.z * U3;
        toMe();
        wave();
      } else step(f.t * 9, 0.8);
      if (r.d >= len) {
        r.leg++;
        r.d = 0;
        if (r.leg > 2) r.t = 0;
      }
    }
    f.h = Math.max(0, m.position.y);
    f.x = m.position.x * U3;
    f.y = m.position.z * U3;
    f.shade.visible = f.h < 0.1 && r.t >= R.time;
  },

  /** 움직이는 놀이기구와 친구 (타는 중이면 poseRide가 덮어쓴다) */
  animatePlaygrounds(dt) {
    for (const [id, R] of Object.entries(RIDES)) {
      const o = this.rideObj[id];
      const busy = this.ride && this.ride.id === id;
      const pal = R.friend !== undefined && this.kids[R.friend].ride;
      if (R.kind === 'swing') o.seats.forEach((s, i) => { s.rotation.x = Math.sin(this.t * (pal && !i ? 2.2 : 1.6) + i * 1.3) * (pal && !i ? 0.55 : 0.12); });
      else if (R.kind === 'seesaw') o.plank.rotation.z = pal ? 0.24 - Math.abs(Math.sin(this.t * 1.7)) * 0.42 : 0.2; // 혼자서는 발로 밀어 올라갔다 내려온다
      else if (R.kind === 'spin' && !busy) o.disc.rotation.y += dt * (pal ? 1.5 : 0);
      else if (R.kind === 'sand') o.castle.scale.setScalar(this.castle);
    }
    this.kids.forEach((f, i) => this.playKid(f, i, dt));
  },

  // ───────── 타기 ─────────
  /** 지금 들어가 있는 동그라미: 놀이기구 이름, 'store', 학원 이름. 없으면 null */
  spotAt(x, y) {
    const near = (c) => Math.hypot(x - c.x, y - c.y) < SPOT_R;
    return Object.keys(RIDES).find((id) => near(RIDES[id].spot)) || (near(STORE_SPOT) && 'store') || Object.keys(ACADEMIES).find((id) => near(this.academySpot(ACADEMIES[id]))) || null;
  },
  spotPos(id) {
    return id === 'store' ? STORE_SPOT : RIDES[id] ? RIDES[id].spot : this.academySpot(ACADEMIES[id]);
  },
  /** 동그라미 안에 가만히 서 있으면 탄다·들어간다. 걸어서 지나가는 동안에는 차오르지 않는다. 장면이 바뀌었으면 true */
  checkSpots(dt) {
    const p = this.player;
    for (const P of PLAYGROUNDS) {
      if (this.invited[P.id] || !U.overlap(footBox(p.x, p.y), P)) continue;
      this.invited[P.id] = true;
      this.speakBuddy(LINES.ride[P.invite]);
    }
    const still = Math.hypot(p.x - this.lastX, p.y - this.lastY) < 0.5;
    this.lastX = p.x;
    this.lastY = p.y;
    const id = this.spotAt(p.x, p.y);
    if (id !== this.rideLock) this.rideLock = null; // 방금 나온 동그라미는 한 번 벗어나야 다시 쓴다
    if (!id || id === this.rideLock || this.munch) this.spot = null;
    else if (!this.spot || this.spot.id !== id) this.spot = { id, t: 0 };
    else if (still) this.spot.t += dt;
    const k = this.spot ? Math.min(1, this.spot.t / SPOT_TIME) : 0;
    this.spotFill.visible = k > 0;
    if (k > 0) {
      const c = this.spotPos(id);
      this.spotFill.position.copy(w3(c.x, c.y, 0.07));
      this.spotFill.scale.set(k, 1, k);
    }
    if (k < 1) return false;
    this.spot = null;
    this.spotFill.visible = false;
    this.rideLock = id;
    if (id === 'store') return this.enterStore();
    if (ACADEMIES[id]) return this.enterAcademy(id);
    this.rideLock = null;
    this.mode = 'ride';
    this.ride = { id, kind: RIDES[id].kind, t: 0, free: false, said: false, from: { x: p.x, y: p.y } };
    this.camDrag = null;
    return false;
  },
  updateRide(dt) {
    const r = this.ride;
    const R = RIDES[r.id];
    r.t += dt;
    // 타러 올 때 밀던 조이스틱은 그대로 둬도 된다. 한 번 놓은 뒤 다시 밀면 내린다
    if (!this.stick()) r.free = true;
    else if (r.free && r.t > 0.5) {
      this.endRide(true);
      return;
    }
    if (!r.said && r.t > (r.kind === 'slide' ? 1.1 + R.climb : r.kind === 'gym' ? 2.4 : 0.5)) {
      r.said = true;
      this.speakBuddy(LINES.ride[R.say || r.kind]);
      Sfx.good();
      Mood.add(this.ridden.has(r.id) ? MOOD.again : MOOD.ride);
      this.ridden.add(r.id);
    }
    if (r.t >= R.time) this.endRide(false);
  },
  /** early: 타다가 내림 (미끄럼틀은 아직 내려오기 전이면 계단 앞으로) */
  endRide(early) {
    const { id, kind, t } = this.ride;
    const R = RIDES[id];
    const to = early && kind === 'slide' && t < 1 + R.climb ? R.off : R.exit;
    Object.assign(this.player, { x: to.x, y: to.y, moving: false });
    this.ride = null;
    this.rideLock = id;
    this.mode = 'walk';
    this.avatar.root.rotation.x = 0;
    this.player.face = this.avatar.root.rotation.y;
    this.buddy = { x: to.x + 46, y: to.y + 20 };
  },

  /** 타는 모습: 아이(와 짝꿍)의 자리·자세를 놀이기구에 맞춘다. 평면 위치도 함께 옮겨 카메라가 따라간다 */
  poseRide(dt) {
    const r = this.ride;
    const R = RIDES[r.id];
    const o = this.rideObj[r.id];
    const av = this.avatar.root;
    const pu = this.puppy.root;
    const cx = R.x / U3;
    const cz = R.y / U3;
    const pal = R.friend !== undefined && this.kids[R.friend].ride; // 친구가 이미 타고 있으면 짝꿍은 옆에서 본다
    const ease = (a, b) => {
      const k = U.clamp((r.t - a) / (b - a), 0, 1);
      return k * k * (3 - 2 * k);
    };
    const sit = (legs, arms) => {
      for (const l of this.avatar.legs) l.rotation.x = legs;
      for (const a of this.avatar.arms) a.rotation.x = arms;
    };
    const fromX = r.from.x / U3;
    const fromZ = r.from.y / U3;
    let puppyOn = false;
    if (r.kind === 'slide') {
      this.poseSlide(dt, r, R, { av, cx, cz, ease, sit, walk: (go) => this.avatar.update(dt, go) });
    } else if (r.kind === 'swing') {
      const amp = 0.72 * ease(0.2, 2.6) * (1 - ease(R.time - 1.3, R.time - 0.1));
      const swing = (i, obj, len, phase) => {
        const a = Math.sin(r.t * 2.9 + phase) * amp;
        o.seats[i].rotation.x = a;
        if (!obj) return a;
        const s = o.seats[i].position;
        obj.position.set(cx + s.x, s.y - Math.cos(a) * len, cz - Math.sin(a) * len);
        obj.rotation.set(a, 0, 0);
        return a;
      };
      const a = swing(1, av, 3.14 + SIT_H, 0);
      sit(-1.35 - a * 0.5, -2.75);
      if (!pal) {
        swing(0, pu, 3.14, 0.5);
        puppyOn = true;
      }
    } else if (r.kind === 'seesaw') {
      const a = Math.sin(r.t * 3.1 + Math.PI / 2) * 0.24;
      o.plank.rotation.z = a;
      const at = (obj, x, drop, rot) => {
        obj.position.set(cx + Math.cos(a) * x, 1.05 + Math.sin(a) * x + 0.07 - drop, cz);
        obj.rotation.set(0, rot, 0);
      };
      at(av, 2, SIT_H, -Math.PI / 2);
      if (!pal) {
        at(pu, -2, 0, Math.PI / 2);
        puppyOn = true;
      }
      sit(-1.3, -1.15);
    } else if (r.kind === 'spin') {
      o.disc.rotation.y += dt * 4 * ease(0.3, 2) * (1 - ease(R.time - 1.8, R.time - 0.2));
      const a = o.disc.rotation.y + Math.PI; // 친구의 맞은편
      const on = ease(0, 0.3);
      av.position.set(U.lerp(fromX, cx + Math.cos(a) * 1.2, on), 0.34 * on, U.lerp(fromZ, cz - Math.sin(a) * 1.2, on));
      av.rotation.set(0, a - Math.PI / 2, 0);
      sit(0, -1.3);
    } else if (r.kind === 'gym') {
      // 앞(남쪽)으로 올라가 꼭대기에서 만세, 다시 내려온다
      const up = ease(0.3, 2.1) * (1 - ease(4.2, 5.9));
      const on = ease(2.1, 2.5) * (1 - ease(3.8, 4.2));
      av.position.set(U.lerp(fromX, cx + 0.5, ease(0, 0.3)), up * 3.36, U.lerp(U.lerp(fromZ, cz + 1.95, ease(0, 0.3)), cz + 0.8, on));
      av.rotation.set(0, on > 0.5 ? 0 : Math.PI, 0);
      this.avatar.update(dt, on < 0.1);
      for (const a of this.avatar.arms) a.rotation.x = on > 0.1 ? 0 : -2.2 + Math.sin(r.t * 9) * 0.3;
      this.avatar.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (0.14 + on * 2.3); });
    } else {
      // 모래성: 옆에 앉아 쌓는다
      const on = ease(0, 0.4);
      av.position.set(U.lerp(fromX, cx + 0.95, on), (0.12 - SIT_H) * on, U.lerp(fromZ, cz + 0.35, on));
      av.rotation.set(0, -Math.PI / 2 - 0.4, 0);
      sit(-1.5 * on, -0.9 + Math.sin(r.t * 10) * 0.35);
      this.castle = Math.min(1.25, this.castle + dt * 0.14);
    }
    this.rideUp = Math.max(0, av.position.y);
    this.player.x = av.position.x * U3;
    this.player.y = av.position.z * U3;
    if (puppyOn) this.buddy = { x: pu.position.x * U3, y: pu.position.z * U3 };
    r.puppyOn = puppyOn;
  },
  /** u: 미끄럼틀 기준 앞(내려가는 쪽) 거리, v: 옆 거리. 방향은 R.fx, R.fy */
  poseSlide(dt, r, R, { av, cx, cz, ease, sit, walk }) {
    const { H, L, climb, go } = R;
    const t1 = 0.3 + climb;
    const t2 = t1 + 0.7;
    const t3 = t2 + go;
    const rx = r.from.x / U3 - cx;
    const rz = r.from.y / U3 - cz;
    let u;
    let v = 0;
    let h = 0;
    let face = -Math.PI / 2;
    if (r.t < t1) {
      const k0 = ease(0, 0.3);
      const c = U.clamp((r.t - 0.3) / climb, 0, 1);
      u = U.lerp(rx * R.fx + rz * R.fy, -2.05 - H * 0.625, k0) + c * H * 0.625;
      h = c * (H + 0.08);
      v = U.lerp(-rx * R.fy + rz * R.fx, 0, k0);
      walk(true);
    } else if (r.t < t2) {
      u = U.lerp(-2.05, -0.75, ease(t1, t1 + 0.5));
      const down = ease(t1 + 0.3, t2 - 0.05);
      h = H + 0.08 - SIT_H * down;
      walk(r.t < t1 + 0.3);
      if (down > 0) sit(-1.45 * down, -0.6 * down);
      if (R.spiral) face -= (down * Math.PI) / 2; // 내려갈 쪽으로 돌아앉는다
    } else {
      const k = U.clamp((r.t - t2) / go, 0, 1);
      const up = ease(t3 + 0.05, t3 + 0.4); // 다 내려와 일어선다
      if (R.spiral) {
        const kk = k * (0.45 + 0.55 * k);
        const a = Math.PI + kk * SPIRAL.turns * Math.PI * 2;
        u = SPIRAL.ax + Math.cos(a) * SPIRAL.r;
        v = -Math.sin(a) * SPIRAL.r;
        h = U.lerp(H + 0.1, 0.27, kk) - SIT_H;
        // 진행 방향
        face = a - Math.PI * 2;
        v -= up * 3.4;
      } else {
        u = -0.75 + k * k * (L + 0.25);
        h = U.lerp(H + 0.15, 0.27, U.clamp((u + 0.6) / L, 0, 1)) - SIT_H;
        u += up * 1.7;
      }
      h = U.lerp(h, 0, up);
      sit((R.spiral ? -1.25 : -1.57 + Math.atan2(H - 0.2, L)) * (1 - up), -2.6 * (1 - up)); // 두 팔 번쩍
    }
    av.position.set(cx + u * R.fx - v * R.fy, h, cz + u * R.fy + v * R.fx);
    av.rotation.set(0, face + Math.atan2(-R.fy, R.fx) - Math.PI, 0);
  },
};

// ───────── 놀이기구 모양 ─────────
/** 미끄럼틀: -X쪽 계단으로 올라가 +X쪽으로 내려온다. H 높이, L 길이, spiral이면 기둥을 돌며 내려온다 */
function buildSlide(H = 2, L = 3, [c1, c2] = ['#ff6b6b', '#fa5252'], spiral = null) {
  const g = new THREE.Group();
  const add = (geo, color, o) => {
    const m = World3D.mesh(geo, World3D.mat(color), o);
    g.add(m);
    return m;
  };
  for (const x of [-1.9, -0.7]) for (const z of [-0.6, 0.6]) add(new THREE.CylinderGeometry(0.09, 0.09, H + 3.2, 8), '#4dabf7', { x, y: (H + 3.2) / 2, z });
  add(new THREE.BoxGeometry(1.4, 0.15, 1.4), '#ffd43b', { x: -1.3, y: H });
  add(new THREE.ConeGeometry(1.25, 0.9, 4), H > 3 ? '#9775fa' : '#ff6b6b', { x: -1.3, y: H + 3.6 }).rotation.y = Math.PI / 4;
  if (H > 3) for (const z of [-0.62, 0.62]) add(new THREE.BoxGeometry(1.2, 0.7, 0.06), '#ffd43b', { x: -1.3, y: H + 0.42, z }); // 난간
  // 계단
  const run = H * 0.625;
  const n = Math.round(H * 2);
  for (let i = 0; i < n; i++) add(new THREE.BoxGeometry(0.34, 0.12, 1.05), '#ff922b', { x: -2 - run + ((i + 0.9) / n) * run, y: ((i + 0.8) / n) * H });
  for (const z of [-0.58, 0.58]) add(new THREE.BoxGeometry(0.12, Math.hypot(H + 0.3, run), 0.1), '#4dabf7', { x: -2.05 - run / 2, y: H / 2 + 0.1, z }).rotation.z = -Math.atan2(run, H);
  if (spiral) {
    add(new THREE.CylinderGeometry(0.2, 0.2, H + 1.2, 12), '#4dabf7', { x: spiral.ax, y: (H + 1.2) / 2 });
    add(new THREE.SphereGeometry(0.4, 12, 10), '#ffd43b', { x: spiral.ax, y: H + 1.4 });
    // 홈통: 단면(안쪽 벽·바닥·바깥 벽)을 나선으로 이어 만든다
    const pos = [];
    const idx = [];
    const N = 54;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const a = Math.PI + k * spiral.turns * Math.PI * 2;
      const y = H + 0.05 + (0.22 - H - 0.05) * k;
      for (const [dr, dy] of [[-0.58, 0.42], [-0.5, 0], [0.5, 0], [0.58, 0.55]]) pos.push(spiral.ax + Math.cos(a) * (spiral.r + dr), y + dy, -Math.sin(a) * (spiral.r + dr)); // 도는 쪽은 poseSlide와 같아야 한다
      if (i < N) for (let j = 0; j < 3; j++) {
        const p = i * 4 + j;
        idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    add(geo, '#f06595', {});
  } else {
    const slope = Math.atan2(H - 0.2, L);
    const len = Math.hypot(H - 0.2, L);
    for (const [w, h, z, color] of [[1.1, 0.12, 0, c1], [0.12, 0.4, -0.55, c2], [0.12, 0.4, 0.55, c2]]) {
      add(new THREE.BoxGeometry(len, h, w), color, { x: -0.6 + L / 2, y: (H + 0.3) / 2 + (h > 0.2 ? 0.14 : 0), z }).rotation.z = -slope;
    }
    if (H > 3) for (const x of [1, 3]) add(new THREE.CylinderGeometry(0.09, 0.09, H * (1 - (x + 0.6) / L), 8), '#4dabf7', { x, y: (H * (1 - (x + 0.6) / L)) / 2 });
  }
  return World3D.bake(g);
}
/** seats는 흔들리는 부분 */
function buildSwing() {
  const root = new THREE.Group();
  const g = new THREE.Group();
  for (const x of [-2.2, 2.2]) for (const s of [-1, 1]) {
    const leg = World3D.mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.3, 8), World3D.mat('#20c997'), { x, y: 2.05, z: 0.65 * s });
    leg.rotation.x = -0.31 * s;
    g.add(leg);
  }
  const bar = World3D.mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.6, 8), World3D.mat('#20c997'), { y: 4.1 });
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  root.add(World3D.bake(g));
  const seats = [-1, 1].map((s) => {
    const p = new THREE.Group();
    for (const x of [-0.45, 0.45]) p.add(World3D.mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 5), World3D.mat('#495057'), { x, y: -1.6 }));
    p.add(World3D.mesh(new THREE.BoxGeometry(1, 0.12, 0.5), World3D.mat(s < 0 ? '#ff8787' : '#ffd43b'), { y: -3.2 }));
    const seat = new THREE.Group();
    seat.add(World3D.bake(p));
    seat.position.set(s, 4.1, 0);
    root.add(seat);
    return seat;
  });
  return { root, seats };
}
function buildSeesaw() {
  const root = new THREE.Group();
  root.add(World3D.mesh(new THREE.CylinderGeometry(0.1, 0.5, 1, 4), World3D.mat('#4dabf7'), { y: 0.5 }));
  const p = new THREE.Group();
  p.add(World3D.mesh(new THREE.BoxGeometry(5, 0.14, 0.7), World3D.mat('#ff922b')));
  for (const s of [-1, 1]) {
    p.add(World3D.mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), World3D.mat('#495057'), { x: 1.4 * s, y: 0.3 }));
    p.add(World3D.mesh(new THREE.BoxGeometry(0.08, 0.08, 0.6), World3D.mat('#495057'), { x: 1.4 * s, y: 0.55 }));
  }
  const plank = new THREE.Group();
  plank.add(World3D.bake(p));
  plank.position.y = 1.05;
  plank.rotation.z = 0.2;
  root.add(plank);
  return { root, plank };
}
/** 뺑뺑이 */
function buildSpinner() {
  const root = new THREE.Group();
  root.add(World3D.mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.2, 12), World3D.mat('#868e96'), { y: 0.1 }));
  const p = new THREE.Group();
  for (let i = 0; i < 6; i++) p.add(World3D.mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.14, 8, 1, false, (i * Math.PI) / 3, Math.PI / 3), World3D.mat(['#ff6b6b', '#ffd43b', '#4dabf7'][i % 3]), { y: 0.27 }));
  p.add(World3D.mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 8), World3D.mat('#495057'), { y: 0.9 }));
  const ring = World3D.mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 24), World3D.mat('#51cf66'), { y: 1.5 });
  ring.rotation.x = Math.PI / 2;
  p.add(ring);
  for (let i = 0; i < 2; i++) {
    const bar = World3D.mesh(new THREE.BoxGeometry(1.24, 0.07, 0.07), World3D.mat('#51cf66'), { y: 1.5 });
    bar.rotation.y = (i * Math.PI) / 2;
    p.add(bar);
  }
  const disc = new THREE.Group();
  disc.add(World3D.bake(p));
  root.add(disc);
  return { root, disc };
}
function buildJungleGym() {
  const root = new THREE.Group();
  const g = new THREE.Group();
  const at = [-1.5, -0.5, 0.5, 1.5];
  for (const a of at) for (const b of at) g.add(World3D.mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.3, 6), World3D.mat('#4dabf7'), { x: a, y: 1.65, z: b }));
  for (let y = 1.1; y < 3.4; y += 1.1) for (const a of at) {
    const c = World3D.mat(['#ff6b6b', '#ffd43b', '#51cf66'][Math.round(y / 1.1) - 1]);
    g.add(World3D.mesh(new THREE.BoxGeometry(3.1, 0.1, 0.1), c, { y, z: a }), World3D.mesh(new THREE.BoxGeometry(0.1, 0.1, 3.1), c, { y, x: a }));
  }
  root.add(World3D.bake(g));
  return root;
}
function buildSandpit() {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.BoxGeometry(4.4, 0.12, 3.4), World3D.mat('#f1d48a'), { y: 0.05 }));
  for (const s of [-1, 1]) {
    g.add(World3D.mesh(new THREE.BoxGeometry(4.6, 0.26, 0.2), World3D.mat('#b08968'), { y: 0.13, z: 1.7 * s }));
    g.add(World3D.mesh(new THREE.BoxGeometry(0.2, 0.26, 3.4), World3D.mat('#b08968'), { y: 0.13, x: 2.2 * s }));
  }
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 12), World3D.mat('#ff6b6b'), { x: 1.5, y: 0.3, z: -1 }));
  root.add(World3D.bake(g));
  const c = new THREE.Group();
  const sand = World3D.mat('#dcb35c');
  c.add(World3D.mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), sand, { y: 0.25 }));
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) {
    c.add(World3D.mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.75, 10), sand, { x, y: 0.37, z }));
    c.add(World3D.mesh(new THREE.ConeGeometry(0.21, 0.3, 10), sand, { x, y: 0.88, z }));
  }
  c.add(World3D.mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), World3D.mat('#8d5524'), { y: 0.75 }), World3D.mesh(new THREE.BoxGeometry(0.26, 0.16, 0.02), World3D.mat('#ff6b6b'), { x: 0.14, y: 0.93 }));
  const castle = new THREE.Group();
  castle.add(World3D.bake(c));
  castle.position.y = 0.1;
  root.add(castle);
  return { root, castle };
}

/** 우산을 든 모습. clear면 안이 비치는 우산(내 아이: 뒤에서도 머리가 보이게) */
function holdUmbrella(avatar, color, clear) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1.35, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.36);
  geo.scale(1, 0.75, 1);
  const top = World3D.mesh(geo, World3D.mat(color, { side: THREE.DoubleSide, ...(clear ? { transparent: true, opacity: 0.5, depthWrite: false } : {}) }), { y: 2.85 - 0.25 });
  g.add(top);
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6), World3D.mat('#495057'), { y: 2.55 }));
  g.add(World3D.mesh(new THREE.SphereGeometry(0.06, 8, 6), World3D.mat('#495057'), { y: 3.62 }));
  g.position.set(0.5, 0, 0.45);
  g.rotation.set(-0.1, 0, 0.1);
  avatar.root.add(g);
  avatar.arms[1].rotation.x = -1.35;
  return g;
}
/** 눈사람 */
function buildSnowman() {
  const g = new THREE.Group();
  const white = World3D.mat('#ffffff');
  g.add(World3D.mesh(new THREE.SphereGeometry(0.95, 16, 12), white, { y: 0.8 }), World3D.mesh(new THREE.SphereGeometry(0.65, 16, 12), white, { y: 2.05 }));
  for (const s of [-1, 1]) {
    g.add(World3D.mesh(new THREE.SphereGeometry(0.07, 8, 6), World3D.mat('#2b2d42'), { x: 0.2 * s, y: 2.2, z: 0.59 }));
    const arm = World3D.mesh(new THREE.CylinderGeometry(0.04, 0.05, 1, 6), World3D.mat('#8d5524'), { x: 1.15 * s, y: 1.25 });
    arm.rotation.z = -0.9 * s;
    g.add(arm);
  }
  const nose = World3D.mesh(new THREE.ConeGeometry(0.08, 0.45, 8), World3D.mat('#ff922b'), { y: 2.05, z: 0.8 });
  nose.rotation.x = Math.PI / 2;
  const scarf = World3D.mesh(new THREE.TorusGeometry(0.5, 0.12, 8, 20), World3D.mat('#e03131'), { y: 1.55 });
  scarf.rotation.x = Math.PI / 2;
  g.add(nose, scarf);
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 14), World3D.mat('#343a40'), { y: 2.85 }), World3D.mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.07, 16), World3D.mat('#343a40'), { y: 2.6 }));
  return World3D.bake(g);
}
