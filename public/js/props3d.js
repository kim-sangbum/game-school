'use strict';
/*
 * 3D 소품: 나무, 자동차, 건물(창문 무늬), 신호등, 울타리, 표지판, 그리고 TITLE·도착·하교 화면에서 쓰는 무대.
 */
const facadeCache = new Map();

/** 창문 무늬 텍스처 (건물 옆면) */
function facadeTexture(base, windowColor, cols, rows) {
  const key = [base, windowColor, cols, rows].join();
  if (facadeCache.has(key)) return facadeCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  const cw = 256 / cols;
  const rh = 256 / rows;
  x.fillStyle = windowColor;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) x.fillRect(i * cw + cw * 0.22, j * rh + rh * 0.25, cw * 0.56, rh * 0.5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  facadeCache.set(key, t);
  return t;
}

/** 상자 건물: w×d 바닥(단위), 높이 h. 옆면은 창문, 지붕은 단색 */
function buildBuilding({ w, d, h, base = '#f8f9fa', windows = '#a5d8ff', roof = '#ced4da', floors }) {
  const rows = floors || Math.max(2, Math.round(h / 2));
  const side = (len) => {
    const t = facadeTexture(base, windows, Math.max(2, Math.round(len / 2.2)), rows).clone();
    t.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: t, gradientMap: World3D.gradientMap, transparent: true });
  };
  const sx = side(w);
  const sz = side(d);
  const top = new THREE.MeshToonMaterial({ color: roof, gradientMap: World3D.gradientMap, transparent: true });
  const mats = [sz, sz, top, top, sx, sx];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = true;
  m.receiveShadow = true;
  m.position.y = h / 2;
  m.userData.fadeMats = [sx, sz, top];
  return m;
}

function buildTree(scale = 1) {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 7), World3D.mat('#8d5524'), { y: 0.8 }));
  const c1 = World3D.mesh(new THREE.IcosahedronGeometry(1.4, 0), World3D.mat('#51cf66'), { y: 2.6 });
  const c2 = World3D.mesh(new THREE.IcosahedronGeometry(0.9, 0), World3D.mat('#8ce99a'), { x: 0.5, y: 3.4, z: 0.3 });
  g.add(c1, c2);
  g.scale.setScalar(scale);
  return g;
}

/** 자동차 (정면 +X) */
function buildCar(color) {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.BoxGeometry(6.4, 1.3, 2.9), World3D.mat(color), { y: 1.05 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(3.6, 1.1, 2.6), World3D.mat('#e7f5ff'), { x: -0.4, y: 2.2 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(3.8, 0.2, 2.7), World3D.mat(color), { x: -0.4, y: 2.8 }));
  for (const x of [-2.1, 2.1]) {
    for (const z of [-1.45, 1.45]) {
      const wheel = World3D.mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 12), World3D.mat('#343a40'), { x, y: 0.6, z });
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
    }
  }
  g.add(World3D.mesh(new THREE.BoxGeometry(0.1, 0.35, 0.6), World3D.basic('#fff3bf'), { x: 3.2, y: 1.2, z: 0.9 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(0.1, 0.35, 0.6), World3D.basic('#fff3bf'), { x: 3.2, y: 1.2, z: -0.9 }));
  return g;
}

/** 보행 신호등. setState(green, blinkOff, hint)로 불빛을 바꾼다. */
function buildSignal() {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 8), World3D.mat('#495057'), { y: 2.1 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(1.0, 2.0, 0.8), World3D.mat('#212529'), { y: 4.6 }));
  const red = World3D.mesh(new THREE.SphereGeometry(0.34, 14, 10), World3D.basic('#ff4d4d'), { y: 5.1, z: 0.36, cast: false });
  const green = World3D.mesh(new THREE.SphereGeometry(0.34, 14, 10), World3D.basic('#2ecc71'), { y: 4.1, z: 0.36, cast: false });
  const red2 = red.clone();
  red2.position.z = -0.36;
  const green2 = green.clone();
  green2.position.z = -0.36;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.35, depthWrite: false }));
  halo.position.y = 4.6;
  g.add(red, green, red2, green2, halo);
  const OFF_R = World3D.basic('#4a1c1c');
  const OFF_G = World3D.basic('#173d27');
  const ON_R = World3D.basic('#ff4d4d');
  const ON_G = World3D.basic('#2ecc71');
  g.userData.setState = (isGreen, blinkOff, hint) => {
    const r = isGreen ? OFF_R : ON_R;
    const gg = isGreen && !blinkOff ? ON_G : OFF_G;
    red.material = r;
    red2.material = r;
    green.material = gg;
    green2.material = gg;
    halo.visible = !!hint;
  };
  return g;
}

/** 두 줄 표지판 (쪽문 지름길 / 정문 길) */
/** 표지판: boards = 위에서부터 [글, 바탕색, 글자색] */
function buildSignpost(boards, size = 60) {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), World3D.mat('#8d5524'), { y: 2.2 }));
  const board = (text, bg, color, y) => {
    const tex = World3D.textTexture(text, { w: 512, h: 128, size, bg, color, outline: null, full: true });
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const m = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.2, 0.15), [World3D.mat(bg), World3D.mat(bg), World3D.mat(bg), World3D.mat(bg), mat, mat]);
    m.position.set(0, y, 0.22); // 기둥이 글자를 가리지 않게 앞에 단다
    m.castShadow = true;
    return m;
  };
  boards.forEach(([text, bg, color], i) => g.add(board(text, bg, color, 4.2 - i * 1.4)));
  return g;
}

/** 화단: 흙 상자와 꽃 (가운데 기준, w×d 단위) */
function buildFlowerBed(w, d) {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.BoxGeometry(w, 0.5, d), World3D.mat('#b08968'), { y: 0.25, receive: true }));
  const long = Math.max(w, d);
  const n = Math.max(3, Math.round(long / 0.6));
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n - 0.5) * long * 0.92;
    const off = (i % 2 ? 1 : -1) * Math.min(w, d) * 0.2;
    const [x, z] = w > d ? [at, off] : [off, at];
    g.add(World3D.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), World3D.mat('#2b9348'), { x, y: 0.7, z, cast: false }));
    g.add(World3D.mesh(new THREE.SphereGeometry(0.24, 8, 6), World3D.mat(['#ff8fab', '#ffd43b', '#ffffff', '#b197fc'][i % 4]), { x, y: 1.02, z, cast: false }));
  }
  return g;
}

/** 우편함 (정면 +X) */
function buildMailbox() {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 8), World3D.mat('#868e96'), { y: 0.65 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(0.7, 0.8, 0.9), World3D.mat('#e03131'), { y: 1.6 }));
  g.add(World3D.mesh(new THREE.BoxGeometry(0.05, 0.1, 0.6), World3D.mat('#ffffff'), { x: 0.36, y: 1.75, cast: false }));
  return g;
}

/** 어린이 자전거 (Z 방향으로 세워 둠) */
function buildBicycle() {
  const g = new THREE.Group();
  for (const z of [-0.62, 0.62]) {
    const wheel = World3D.mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 20), World3D.mat('#343a40'), { y: 0.48, z });
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
  }
  const bar = (y1, z1, y2, z2, color) => {
    const m = World3D.mesh(new THREE.CylinderGeometry(0.06, 0.06, Math.hypot(y2 - y1, z2 - z1), 6), World3D.mat(color), { y: (y1 + y2) / 2, z: (z1 + z2) / 2, cast: false });
    m.rotation.x = Math.atan2(z2 - z1, y2 - y1);
    g.add(m);
  };
  bar(0.48, -0.62, 1.0, -0.25, '#4dabf7');
  bar(0.48, 0, 1.0, -0.25, '#4dabf7');
  bar(0.48, 0, 1.0, 0.45, '#4dabf7');
  bar(1.0, -0.25, 1.0, 0.45, '#4dabf7');
  bar(0.48, 0.62, 1.35, 0.4, '#4dabf7');
  g.add(World3D.mesh(new THREE.BoxGeometry(0.22, 0.12, 0.4), World3D.mat('#e64980'), { y: 1.12, z: -0.28, cast: false }));
  g.add(World3D.mesh(new THREE.BoxGeometry(0.8, 0.08, 0.08), World3D.mat('#343a40'), { y: 1.36, z: 0.4, cast: false }));
  g.add(World3D.mesh(new THREE.BoxGeometry(0.42, 0.32, 0.32), World3D.mat('#ffe066'), { y: 1.15, z: 0.68 }));
  return g;
}

/**
 * 놀이기구: 미끄럼틀·그네·시소 (commute.js에서 아이가 탄다. 타는 자리 값은 거기 RIDES와 맞춘다).
 * 미끄럼틀은 -X쪽 계단으로 올라가 +X쪽으로 내려온다. 그네 seats와 시소 plank는 흔들리는 부분
 */
function buildSlide() {
  const g = new THREE.Group();
  for (const x of [-1.9, -0.7]) for (const z of [-0.6, 0.6]) g.add(World3D.mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.2, 8), World3D.mat('#4dabf7'), { x, y: 2.6, z }));
  g.add(World3D.mesh(new THREE.BoxGeometry(1.4, 0.15, 1.4), World3D.mat('#ffd43b'), { x: -1.3, y: 2 }));
  const roof = World3D.mesh(new THREE.ConeGeometry(1.25, 0.9, 4), World3D.mat('#ff6b6b'), { x: -1.3, y: 5.6 });
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  // 계단: 디딤판 4개와 손잡이
  for (let i = 0; i < 4; i++) g.add(World3D.mesh(new THREE.BoxGeometry(0.34, 0.12, 1.05), World3D.mat('#ff922b'), { x: -3 + i * 0.27, y: 0.4 + i * 0.42, cast: false }));
  for (const z of [-0.58, 0.58]) {
    const rail = World3D.mesh(new THREE.BoxGeometry(0.12, 2.5, 0.1), World3D.mat('#4dabf7'), { x: -2.5, y: 1.1, z });
    rail.rotation.z = -0.57;
    g.add(rail);
  }
  const slope = Math.atan2(1.8, 3);
  for (const [w, h, z, color] of [[1.1, 0.12, 0, '#ff6b6b'], [0.12, 0.4, -0.55, '#fa5252'], [0.12, 0.4, 0.55, '#fa5252']]) {
    const m = World3D.mesh(new THREE.BoxGeometry(3.5, h, w), World3D.mat(color), { x: 0.9, y: 1.15 + (h > 0.2 ? 0.14 : 0), z });
    m.rotation.z = -slope;
    g.add(m);
  }
  return g;
}
function buildSwing() {
  const g = new THREE.Group();
  for (const x of [-2.2, 2.2]) {
    for (const s of [-1, 1]) {
      const leg = World3D.mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.3, 8), World3D.mat('#20c997'), { x, y: 2.05, z: 0.65 * s });
      leg.rotation.x = -0.31 * s;
      g.add(leg);
    }
  }
  const bar = World3D.mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.6, 8), World3D.mat('#20c997'), { y: 4.1 });
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  const seats = [-1, 1].map((s) => {
    const seat = new THREE.Group();
    seat.position.set(s, 4.1, 0);
    for (const x of [-0.45, 0.45]) seat.add(World3D.mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 5), World3D.mat('#495057'), { x, y: -1.6, cast: false }));
    seat.add(World3D.mesh(new THREE.BoxGeometry(1, 0.12, 0.5), World3D.mat(s < 0 ? '#ff8787' : '#ffd43b'), { y: -3.2 }));
    g.add(seat);
    return seat;
  });
  return { root: g, seats };
}
function buildSeesaw() {
  const g = new THREE.Group();
  g.add(World3D.mesh(new THREE.CylinderGeometry(0.1, 0.5, 1, 4), World3D.mat('#4dabf7'), { y: 0.5 }));
  const plank = new THREE.Group();
  plank.position.y = 1.05;
  plank.add(World3D.mesh(new THREE.BoxGeometry(5, 0.14, 0.7), World3D.mat('#ff922b')));
  for (const s of [-1, 1]) {
    plank.add(World3D.mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), World3D.mat('#495057'), { x: 1.4 * s, y: 0.3, cast: false }));
    plank.add(World3D.mesh(new THREE.BoxGeometry(0.08, 0.08, 0.6), World3D.mat('#495057'), { x: 1.4 * s, y: 0.55, cast: false }));
  }
  plank.rotation.z = 0.2;
  g.add(plank);
  return { root: g, plank };
}

/**
 * 무대: TITLE·도착·알림장 쓰기·하교 화면의 배경과 아바타.
 * kind: 'sky'(풀밭과 구름) | 'school'(학교 건물 앞)
 */
function buildStage(kind, look) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(kind === 'school' ? '#bde0fe' : '#a5d8ff');
  scene.fog = new THREE.Fog(scene.background, 30, 70);
  World3D.addLights(scene, { sun: [6, 12, 8], shadowSize: 10 });
  const ground = World3D.mesh(new THREE.CircleGeometry(40, 40), World3D.mat('#b2f2bb'), { cast: false, receive: true });
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const disc = World3D.mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.3, 32), World3D.mat('#fff3bf'), { y: 0.15, receive: true });
  scene.add(disc);
  for (const [x, y, z, s] of [[-12, 9, -18, 1.6], [10, 11, -22, 2], [2, 13, -26, 1.3]]) {
    const cl = new THREE.Group();
    for (const [dx, dy, r] of [[0, 0, 1.6], [1.6, 0.3, 1.3], [-1.5, 0.1, 1.2]]) cl.add(World3D.mesh(new THREE.SphereGeometry(r, 12, 10), World3D.mat('#ffffff'), { x: dx, y: dy, cast: false }));
    cl.position.set(x, y, z);
    cl.scale.setScalar(s);
    scene.add(cl);
  }
  if (kind === 'school') {
    const school = buildBuilding({ w: 22, d: 6, h: 9, base: '#ffe5b4', windows: '#a5d8ff', roof: '#e76f51', floors: 3 });
    school.position.set(3, 4.5, -10);
    scene.add(school);
    const sign = World3D.label(window.NEIGHBORHOOD.school, 9, { size: 70 });
    sign.position.set(3, 11, -9);
    scene.add(sign);
    for (const x of [-7, 13]) scene.add(World3D.mesh(new THREE.BoxGeometry(1, 3.2, 1), World3D.mat('#e76f51'), { x, y: 1.6, z: -3 }));
  } else {
    for (const [x, z, s] of [[-9, -8, 1.1], [9, -10, 1.3], [-14, -14, 1.5], [14, -6, 1]]) {
      const t = buildTree(s);
      t.position.set(x, 0, z);
      scene.add(t);
    }
  }
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  const avatar = buildAvatar(look);
  avatar.root.position.y = 0.3;
  scene.add(avatar.root);
  const puppy = buildPuppy();
  puppy.root.position.set(2.1, 0.3, 0.6);
  puppy.root.rotation.y = -0.5;
  scene.add(puppy.root);
  return { scene, camera, avatar, puppy };
}

/** 무대 카메라: 아바타(원점)가 HUD 좌표 hudX(0~1280)에 보이도록 */
function aimStage(stage, hudX = 400, dist = 9.5) {
  const cam = stage.camera;
  const aspect = window.innerWidth / window.innerHeight;
  const fx = (view.ox + hudX * view.scale) / window.innerWidth;
  const halfW = Math.tan((cam.fov * Math.PI) / 360) * dist * aspect;
  const offset = (0.5 - fx) * 2 * halfW;
  cam.position.set(offset, 2.6, dist);
  cam.lookAt(offset, 1.6, 0);
}
