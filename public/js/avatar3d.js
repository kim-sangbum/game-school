'use strict';
/*
 * 3D 아바타(파스텔 로우폴리, 큰 머리 비율)와 강아지 짝꿍.
 * 기준점은 발바닥 가운데, 정면은 +Z, 키는 약 2.6단위(scale 1).
 * look = { hair, hairColor, headwear, face, top, bottom, shoes, bag } (Wardrobe 아이디)
 */
const SKIN3 = '#ffd9b8';
/** 색을 조금 밝게(+)·어둡게(-) */
function shade3(color, k) {
  return '#' + new THREE.Color(color).offsetHSL(0, 0, k).getHexString();
}

/** opts.dobok: 도복을 입힌다. 띠 색 [색] 또는 품띠처럼 [위, 아래] */
function buildAvatar(look, opts = {}) {
  if (opts.pajama) look = { ...look, top: 'stripe', topColor: '#a5d8ff', bottom: 'track', bottomColor: '#a5d8ff', headwear: 'none', face: look.face === 'blush' ? 'blush' : 'none' };
  if (opts.dobok) look = { ...look, top: 'sport', topColor: '#f8f9fa', bottom: 'track', bottomColor: '#f8f9fa', headwear: 'none' };
  const M = (c, o) => World3D.mat(c, o);
  const DS = { side: THREE.DoubleSide };
  const mesh = (geo, color, pos = [0, 0, 0], o) => {
    const m = World3D.mesh(geo, M(color, o));
    m.position.set(...pos);
    return m;
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const top = look.top;
  const item = Wardrobe.item('top', top);
  const dress = !!item.long;
  const coat = top === 'raincoat';
  const bottom = Wardrobe.item('bottom', look.bottom);
  const mainColor = top === 'safety' ? '#3b5bdb' : Wardrobe.colorOf(look, 'top');
  const botColor = Wardrobe.colorOf(look, 'bottom');
  const whiteBody = top === 'vest' || top === 'sailor' || top === 'stripe'; // 흰 바탕에 색이 들어가는 옷
  const topColor = whiteBody ? '#ffffff' : top === 'hanbok' ? '#fff3bf' : mainColor;
  const accent = mainColor === '#f8f9fa' ? '#adb5bd' : mainColor; // 흰 바탕에서도 보이게
  const cyl = (r1, r2, h, y, color, seg = 18) => body.add(mesh(new THREE.CylinderGeometry(r1, r2, h, seg), color, [0, y, 0]));

  // ── 다리와 신발 ──
  const longLegs = !dress && bottom.legs;
  const legColor = longLegs ? botColor : opts.legColor || SKIN3;
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(0.16 * s, 0.95, 0);
    const r = longLegs && bottom.id !== 'leggings' ? 0.13 : 0.12;
    hip.add(mesh(new THREE.CylinderGeometry(r, r - 0.01, 0.8, 10), legColor, [0, -0.4, 0]));
    if (!dress && bottom.id === 'track' && !opts.dobok) hip.add(mesh(new THREE.BoxGeometry(0.03, 0.78, 0.07), botColor === '#f8f9fa' ? '#4dabf7' : '#ffffff', [0.125 * s, -0.4, 0]));
    if (!dress && bottom.id === 'shorts') hip.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 10), botColor, [0, -0.12, 0]));
    if (opts.dobok || opts.pajama) hip.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.34), SKIN3, [0, -0.83, 0.07])); // 맨발
    else hip.add(buildShoe(look, mesh));
    body.add(hip);
    return hip;
  });

  // ── 몸통 ──
  cyl(0.32, 0.36, 0.64, 1.27, topColor, 16);
  if (top === 'dress') cyl(0.34, 0.6, 0.62, 0.9, mainColor);
  else if (top === 'princess') {
    cyl(0.33, 0.7, 0.5, 0.98, mainColor);
    cyl(0.6, 0.84, 0.3, 0.66, shade3(mainColor, 0.06));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      body.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), '#ffffff', [Math.sin(a) * 0.68, 0.82, Math.cos(a) * 0.68]));
    }
    body.add(mesh(new THREE.OctahedronGeometry(0.08), '#fcc419', [0, 1.38, 0.35]));
  } else if (top === 'hanbok') {
    cyl(0.37, 0.74, 0.95, 0.85, mainColor, 20);
    cyl(0.375, 0.385, 0.07, 1.32, '#ffffff', 16);
    const tie = mesh(new THREE.BoxGeometry(0.07, 0.5, 0.03), accent, [0.08, 1.2, 0.47]);
    tie.rotation.x = -0.3;
    body.add(tie);
    const bow = mesh(new THREE.BoxGeometry(0.22, 0.08, 0.04), accent, [0.02, 1.46, 0.35]);
    bow.rotation.z = 0.4;
    body.add(bow);
  } else if (coat) cyl(0.36, 0.5, 0.5, 0.86, topColor);
  else if (bottom.id === 'skirt') cyl(0.33, 0.52, 0.42, 0.9, botColor);
  else if (bottom.id === 'check') {
    cyl(0.33, 0.52, 0.42, 0.9, botColor);
    const line = botColor === '#f8f9fa' ? '#ff8787' : '#ffffff';
    for (const y of [0.98, 0.83]) cyl(0.34 + (1.11 - y) * 0.46, 0.35 + (1.11 - y) * 0.46, 0.025, y, line);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const v = mesh(new THREE.BoxGeometry(0.03, 0.44, 0.02), line, [Math.sin(a) * 0.435, 0.9, Math.cos(a) * 0.435]);
      v.rotation.set(-0.42, a, 0, 'YXZ');
      body.add(v);
    }
  } else if (bottom.id === 'tutu') {
    cyl(0.34, 0.36, 0.14, 1.02, shade3(botColor, -0.08));
    [0.52, 0.62, 0.56].forEach((r2, i) => cyl(0.34, r2, 0.12, 0.98 - i * 0.07, i % 2 ? shade3(botColor, 0.05) : botColor));
  } else cyl(0.34, 0.34, 0.22, 1.0, bottom.id === 'shorts' ? botColor : legColor, 16);

  if (top === 'vest') {
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.2, 0.5, 0.06), mainColor, [0.13 * s, 1.24, 0.31]));
    body.add(mesh(new THREE.BoxGeometry(0.08, 0.3, 0.05), '#e03131', [0, 1.34, 0.35]));
  } else if (top === 'hoodie') {
    const hood = mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 18), topColor, [0, 1.6, -0.12]);
    hood.rotation.x = Math.PI / 2.4;
    body.add(hood);
    body.add(mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), shade3(topColor, -0.1), [0, 1.1, 0.33]));
  } else if (top === 'cardigan') {
    body.add(mesh(new THREE.BoxGeometry(0.04, 0.6, 0.04), '#e8590c', [0, 1.27, 0.355]));
    for (let i = 0; i < 3; i++) body.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), '#e8590c', [0.06, 1.12 + i * 0.15, 0.36]));
  } else if (opts.dobok) {
    // 여민 깃과 띠
    for (const s of [-1, 1]) {
      const collar = mesh(new THREE.BoxGeometry(0.07, 0.5, 0.04), opts.dobok[0] === '#212529' ? '#212529' : '#dee2e6', [0.085 * s, 1.4, 0.33]);
      collar.rotation.z = -0.36 * s;
      body.add(collar);
    }
    cyl(0.37, 0.42, 0.34, 0.92, '#f8f9fa', 16); // 저고리 자락
    const belts = opts.dobok[1] ? [[1.115, opts.dobok[0]], [1.055, opts.dobok[1]]] : [[1.085, opts.dobok[0]]];
    for (const [y, c] of belts) cyl(0.385, 0.39, 0.12 / belts.length, y, c, 20);
    body.add(mesh(new THREE.BoxGeometry(0.13, 0.13, 0.08), opts.dobok[0], [0, 1.085, 0.4]));
    for (const s of [-1, 1]) {
      const tail = mesh(new THREE.BoxGeometry(0.08, 0.34, 0.03), opts.dobok[s > 0 ? opts.dobok.length - 1 : 0], [0.08 * s, 0.9, 0.44]);
      tail.rotation.z = 0.3 * s;
      body.add(tail);
    }
  } else if (top === 'sport') {
    cyl(0.345, 0.35, 0.07, 1.3, mainColor === '#f8f9fa' ? '#ff6b6b' : '#ffffff', 16);
  } else if (coat) {
    for (let i = 0; i < 3; i++) body.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), '#e67700', [0, 0.85 + i * 0.22, 0.4 - i * 0.03]));
  } else if (top === 'stripe') {
    for (let i = 0; i < 3; i++) cyl(0.335 + i * 0.011, 0.34 + i * 0.011, 0.085, 1.47 - i * 0.18, accent, 16);
  } else if (top === 'heart') {
    const c = mainColor === '#ff6b6b' || mainColor === '#ff8fab' ? '#ffffff' : '#ff6b6b';
    for (const s of [-1, 1]) {
      const part = mesh(new THREE.CapsuleGeometry(0.062, 0.1, 4, 10), c, [0.045 * s, 1.31, 0.33]);
      part.scale.z = 0.5;
      part.rotation.z = -0.75 * s;
      body.add(part);
    }
  } else if (top === 'sailor') {
    body.add(mesh(new THREE.BoxGeometry(0.52, 0.34, 0.05), accent, [0, 1.42, -0.32]));
    const collar = mesh(new THREE.TorusGeometry(0.29, 0.06, 8, 18), accent, [0, 1.57, 0.02]);
    collar.rotation.x = Math.PI / 2;
    body.add(collar);
    for (const s of [-1, 1]) {
      const bow = mesh(new THREE.ConeGeometry(0.08, 0.17, 8), '#e03131', [0.09 * s, 1.44, 0.36]);
      bow.rotation.z = (Math.PI / 2) * s;
      body.add(bow);
    }
    body.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), '#c92a2a', [0, 1.44, 0.39]));
    cyl(0.362, 0.367, 0.04, 1.02, accent, 16);
  } else if (top === 'padding') {
    for (let i = 0; i < 4; i++) {
      const puff = mesh(new THREE.TorusGeometry(0.3, 0.115, 8, 20), i % 2 ? shade3(topColor, 0.05) : topColor, [0, 1.52 - i * 0.16, 0]);
      puff.rotation.x = Math.PI / 2;
      body.add(puff);
    }
    body.add(mesh(new THREE.BoxGeometry(0.04, 0.6, 0.03), '#ffffff', [0, 1.28, 0.415]));
  } else if (top === 'safety') {
    cyl(0.34, 0.375, 0.48, 1.3, '#ffd60a', 16);
    cyl(0.38, 0.38, 0.06, 1.24, '#ffffff', 16);
  }
  if (bottom.id === 'overalls' && !dress && !coat) {
    const z = top === 'padding' ? 0.43 : 0.34;
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.32, 0.06), botColor, [0, 1.2, z]));
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.07, 0.34, 0.05), botColor, [0.15 * s, 1.45, z - 0.01]));
  }

  // ── 팔 ──
  const armR = top === 'padding' ? 0.13 : 0.095;
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(0.42 * s, 1.52, 0);
    sh.rotation.z = 0.14 * s;
    sh.add(mesh(new THREE.CylinderGeometry(armR, armR - 0.01, 0.55, 10), topColor, [0, -0.27, 0]));
    if (top === 'stripe' || top === 'sailor' || top === 'hanbok') sh.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), accent, [0, -0.44, 0]));
    sh.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), SKIN3, [0, -0.58, 0]));
    body.add(sh);
    return sh;
  });
  if (opts.flag) {
    const stick = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), '#868e96', [0, -0.35, 0.1]);
    stick.rotation.x = -0.4;
    arms[1].add(stick);
    const flag = mesh(new THREE.BoxGeometry(0.02, 0.3, 0.42), '#ffd60a', [0, -0.05, 0.42]);
    flag.rotation.x = -0.4;
    arms[1].add(flag);
    root.userData.flag = flag;
  }

  // ── 머리 ──
  const head = new THREE.Group();
  head.position.set(0, 2.05, 0);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.52, 24, 18), SKIN3));
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.075, 12, 10), '#2b2d42', [0.18 * s, 0.02, 0.47]);
    eye.scale.z = 0.6;
    eye.name = 'eye'; // 아침에 졸린 눈 (scenes/morning.js)
    head.add(eye);
    const shine = mesh(new THREE.SphereGeometry(0.025, 6, 6), '#ffffff', [0.18 * s + 0.03, 0.06, 0.52], { });
    shine.name = 'shine';
    head.add(shine);
    const cheek = mesh(new THREE.SphereGeometry(look.face === 'blush' ? 0.11 : 0.075, 10, 8), look.face === 'blush' ? '#ff8fab' : '#ffb3c6', [0.3 * s, -0.13, 0.4]);
    cheek.scale.z = 0.4;
    head.add(cheek);
  }
  const mouth = mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), '#c92a2a', [0, -0.15, 0.49]);
  mouth.rotation.z = Math.PI;
  mouth.name = 'mouth'; // 급식에서 입을 따로 그린다 (lesson-lunch.js)
  head.add(mouth);

  // 우비 모자는 머리 장식이 없을 때만 쓰고, 있으면 등 뒤로 젖힌다
  const wear = look.headwear || 'none';
  const hoodUp = coat && wear === 'none';
  buildHair(head, look, mesh, DS, hoodUp);
  if (hoodUp) {
    const hood = mesh(new THREE.SphereGeometry(0.67, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), topColor, [0, 0.02, -0.04], DS);
    hood.rotation.x = -0.55;
    head.add(hood);
  } else if (coat) {
    const hood = mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 18), topColor, [0, 1.6, -0.12]);
    hood.rotation.x = Math.PI / 2.4;
    body.add(hood);
  }
  buildHeadwear(head, look.headwear, mesh, ['long', 'bob', 'braids', 'curly', 'short', 'half'].includes(look.hair) ? 0.61 : 0.575);
  buildFace(head, look.face, mesh);

  // ── 책가방 ──
  if (look.bag && !opts.noBag) buildBackpack(body, Wardrobe.item('bag', look.bag), mesh);

  const s = opts.scale || 1;
  root.scale.setScalar(s);
  let walkT = 0;
  return {
    root,
    head,
    arms, // [오른팔, 왼팔] (rotation.z를 키우면 손을 든다)
    legs, // (rotation.x를 -1.4로 하면 앞으로 뻗어 앉는다)
    /** mood: 1 통통 뛰듯, -1 고개를 숙이고 터벅터벅 (Mood.gait). 걷는 속도는 같다 */
    update(dt, moving, mood = 0) {
      if (moving) walkT += dt * (mood > 0 ? 10 : mood < 0 ? 6.5 : 9);
      const ease = Math.min(1, dt * 6);
      head.rotation.x = U.lerp(head.rotation.x, mood < 0 ? 0.3 : 0, ease);
      mouth.rotation.z = mood < 0 ? 0 : Math.PI;
      mouth.scale.setScalar(mood > 0 ? 1.5 : 1);
      const k = moving ? Math.sin(walkT) : 0;
      for (let i = 0; i < 2; i++) {
        const dir = i === 0 ? 1 : -1;
        legs[i].rotation.x = U.lerp(legs[i].rotation.x, k * (mood < 0 ? 0.4 : 0.7) * dir, Math.min(1, dt * 14));
        arms[i].rotation.x = U.lerp(arms[i].rotation.x, -k * (mood > 0 ? 1 : mood < 0 ? 0.25 : 0.6) * dir, Math.min(1, dt * 14));
      }
      body.position.y = moving ? Math.abs(Math.sin(walkT)) * (mood > 0 ? 0.24 : mood < 0 ? 0.02 : 0.06) : U.lerp(body.position.y, 0, Math.min(1, dt * 10));
    },
  };
}

function buildShoe(look, mesh) {
  const g = new THREE.Group();
  const type = look.shoes;
  const c = Wardrobe.colorOf(look, 'shoes');
  g.position.set(0, -0.88, 0.04);
  const box = (w, h, d, color, y, z = 0.04) => g.add(mesh(new THREE.BoxGeometry(w, h, d), color, [0, y, z]));
  const tube = (r, h, color, y, z = -0.02) => g.add(mesh(new THREE.CylinderGeometry(r, r, h, 12), color, [0, y, z]));
  if (type === 'boots') {
    tube(0.15, 0.42, c, 0.2);
    box(0.26, 0.12, 0.38, c, 0.06);
  } else if (type === 'fur') {
    tube(0.15, 0.3, c, 0.16);
    box(0.27, 0.13, 0.38, c, 0.065);
    tube(0.18, 0.11, '#fff9db', 0.33);
  } else if (type === 'maryjane' || type === 'glitter') {
    box(0.22, 0.12, 0.34, c, 0.06, 0.03);
    box(0.24, 0.03, 0.05, shade3(c, -0.15), 0.13, 0.05);
    if (type === 'glitter') {
      g.add(mesh(new THREE.OctahedronGeometry(0.07), '#fff3bf', [0, 0.16, 0.15]));
      for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), '#ffffff', [0.08 * s, 0.13, 0.12]));
    }
  } else if (type === 'sandals') {
    box(0.24, 0.04, 0.38, '#a0522d', 0.02);
    box(0.18, 0.09, 0.3, SKIN3, 0.08);
    box(0.22, 0.04, 0.06, c, 0.12, 0.08);
  } else if (type === 'rainbowshoes') {
    ['#4dabf7', '#51cf66', '#ffd43b', '#ff6b6b'].forEach((k, i) => box(0.26 - i * 0.01, 0.045, 0.4 - i * 0.03, k, 0.02 + i * 0.045));
  } else if (type === 'high') {
    tube(0.14, 0.26, c, 0.2);
    box(0.25, 0.14, 0.38, c, 0.07);
    box(0.26, 0.04, 0.4, '#ffffff', 0.02);
    for (let i = 0; i < 2; i++) box(0.12, 0.025, 0.03, '#ffffff', 0.18 + i * 0.07, 0.125);
  } else {
    box(0.25, 0.14, 0.38, c, 0.07);
    box(0.26, 0.04, 0.4, c === '#4dabf7' ? '#ffffff' : '#4c6ef5', 0.02);
  }
  return g;
}

/**
 * 머리. hood = 우비 모자를 쓴 상태.
 * 덮는 모자(cover)나 우비 모자를 쓰면 솟은 머리(똥머리·묶은 머리)를 모자 아래 뒤·옆으로 내린다.
 * 머리 반지름은 0.6까지, 모자는 0.64부터라서 머리가 모자를 뚫지 않는다.
 */
function buildHair(head, look, mesh, DS, hood) {
  const c = look.hairColor || '#3b2416';
  const wear = look.headwear || 'none';
  const low = hood || wear === 'navycap' || !!Wardrobe.item('headwear', wear).cover;
  const ears = wear === 'cat' || wear === 'bunny' || wear === 'bear' || wear === 'phones'; // 옆·위쪽 자리를 쓰는 장식
  const onTop = ears || wear === 'crown' || wear === 'tiara' || wear === 'unicorn' || wear === 'flower' || wear === 'bigbow' || wear === 'sprout';
  const add = (geo, pos, scale) => {
    const m = mesh(geo, c, pos, DS);
    if (scale) m.scale.set(...scale);
    head.add(m);
    return m;
  };
  const ball = (r, x, y, z, scale) => add(new THREE.SphereGeometry(r, 14, 12), [x, y, z], scale);
  const cap = add(new THREE.SphereGeometry(0.56, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), [0, 0, 0]);
  cap.rotation.x = -0.38;
  // 앞머리
  add(new THREE.SphereGeometry(0.565, 24, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.22, Math.PI * 0.17), [0, 0, 0]);
  const sides = (end = 0.64) => add(new THREE.SphereGeometry(0.6, 24, 16, Math.PI / 2 + 0.8, Math.PI * 2 - 1.6, 0, Math.PI * end), [0, 0, 0]);
  const back = (len) => add(new THREE.CylinderGeometry(0.56, 0.6, len, 18, 1, true, Math.PI / 2, Math.PI), [0, 0.1 - len / 2, 0]);
  const tie = (x, y, z) => head.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), '#ff6b9e', [x, y, z]));
  switch (look.hair) {
    case 'long':
      sides();
      back(1.1);
      break;
    case 'bob':
      sides();
      break;
    case 'bun':
      if (hood) break; // 우비 모자 안에 넣는다
      if (low) ball(0.2, 0, -0.3, -0.55);
      else if (onTop) ball(0.25, 0, 0.34, -0.5);
      else ball(0.25, 0, 0.55, -0.12);
      break;
    case 'ponytail': {
      if (hood) break;
      const y = low ? -0.22 : 0.26;
      ball(0.15, 0, y, -0.58);
      tie(0, y, -0.6);
      const tail = ball(0.19, 0, y - 0.32, -0.72, [0.95, 2.1, 0.8]);
      tail.rotation.x = 0.25;
      break;
    }
    case 'braids':
      sides(0.55);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) ball(0.125 - i * 0.012, (0.5 + (i % 2) * 0.035) * s, -0.26 - i * 0.15, 0.06 + i * 0.03);
        tie(0.5 * s, -0.84, 0.15);
      }
      break;
    case 'curly':
      // 덮는 모자를 쓰면 모자 아래로 내려온 곱슬만 남긴다
      for (const [n, y, ring, r] of [[5, 0.46, 0.3, 0.2], [9, 0.2, 0.5, 0.19], [9, -0.12, 0.53, 0.18], [7, -0.38, 0.42, 0.17]]) {
        if (hood || ((low || wear !== 'none') && y > 0)) continue;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + (y > 0.4 ? 0.3 : 0);
          if (y < 0.3 && Math.cos(a) > 0.45) continue; // 얼굴 앞은 비운다
          if (wear === 'phones' && y > -0.3 && Math.abs(Math.sin(a)) > 0.8) continue;
          ball(r, Math.sin(a) * ring, low ? y - 0.1 : y, Math.cos(a) * ring - 0.03);
        }
      }
      sides(0.5);
      break;
    case 'short':
      add(new THREE.SphereGeometry(0.585, 24, 14, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.54), [0, 0, 0]);
      if (!low && wear === 'none') {
        const tuft = add(new THREE.ConeGeometry(0.07, 0.2, 8), [0.06, 0.6, 0.02]);
        tuft.rotation.z = -0.5;
      }
      break;
    case 'half':
      sides();
      back(0.85);
      if (!low) {
        ball(0.15, 0, 0.3, -0.6);
        for (const s of [-1, 1]) {
          const bow = mesh(new THREE.ConeGeometry(0.1, 0.22, 8), '#ff6b9e', [0.13 * s, 0.3, -0.7]);
          bow.rotation.z = (Math.PI / 2) * s;
          head.add(bow);
        }
      }
      break;
    case 'buns':
      for (const s of hood ? [] : [-1, 1]) {
        if (low) ball(0.17, 0.46 * s, -0.3, -0.26);
        else if (ears) ball(0.19, 0.42 * s, 0.22, -0.42);
        else ball(0.21, 0.4 * s, 0.46, -0.1);
      }
      break;
    default: {
      // 양갈래: 모자·헤드폰이 있으면 묶는 자리를 내린다
      const d = low || wear === 'phones' ? 0.27 : 0;
      for (const s of [-1, 1]) {
        ball(0.2 - d * 0.15, (0.56 - d * 0.2) * s, -0.02 - d, -0.08 - d * 0.4);
        const tail = add(new THREE.ConeGeometry(0.16, 0.46, 10), [(0.6 - d * 0.2) * s, -0.33 - d, -0.1 - d * 0.4]);
        tail.rotation.z = Math.PI + 0.15 * s;
      }
    }
  }
}

/** bandR: 머리띠 반지름 (옆머리가 있으면 조금 크다) */
function buildHeadwear(head, type, mesh, bandR) {
  if (!type || type === 'none') return;
  const DS = { side: THREE.DoubleSide };
  const put = (geo, color, pos = [0, 0, 0], rot, o) => {
    const m = mesh(geo, color, pos, o);
    if (rot) m.rotation.set(...rot);
    head.add(m);
    return m;
  };
  const band = (color, tube = 0.045) => put(new THREE.TorusGeometry(bandR, tube, 8, 28, Math.PI), color, [0, 0, 0], [-0.25, 0, 0]);
  /** 핀: 머리 겉면 (x, y, z)에 붙어 바깥과 앞쪽 사이를 본다 */
  const pin = (x, y, z, k = 1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z).multiplyScalar(1.04);
    g.lookAt(x * 2.4, y * 1.7, z * 3);
    g.scale.setScalar(k);
    head.add(g);
    return g;
  };
  const dome = (color, r, y, tilt, end = 0.5) => put(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * end), color, [0, y, 0], [tilt, 0, 0], DS);
  switch (type) {
    case 'ribbon':
      band('#ff6b9e');
      for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.13, 0.26, 10), '#ff6b9e', [0.32 + 0.14 * s, 0.54, 0.1], [0, 0, (Math.PI / 2) * s]);
      put(new THREE.SphereGeometry(0.07, 10, 8), '#e64980', [0.32, 0.54, 0.1]);
      break;
    case 'cat':
      band('#495057');
      for (const s of [-1, 1]) {
        put(new THREE.ConeGeometry(0.16, 0.32, 4), '#495057', [0.32 * s, 0.62, -0.06], [0, 0, -0.3 * s]);
        put(new THREE.ConeGeometry(0.08, 0.18, 4), '#ffadc6', [0.32 * s, 0.6, 0.03], [0, 0, -0.3 * s]);
      }
      break;
    case 'bunny':
      band('#ffffff');
      for (const s of [-1, 1]) {
        const ear = put(new THREE.CapsuleGeometry(0.1, 0.42, 4, 10), '#ffffff', [0.22 * s, 0.9, -0.1], [0, 0, -0.16 * s]);
        ear.scale.z = 0.6;
        const inner = put(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), '#ffadc6', [0.22 * s, 0.9, -0.05], [0, 0, -0.16 * s]);
        inner.scale.z = 0.6;
      }
      break;
    case 'flower':
      band('#51cf66', 0.04);
      [-0.95, -0.48, 0, 0.48, 0.95].forEach((a, i) => {
        const g = new THREE.Group();
        g.position.set(Math.sin(a) * 0.63, Math.cos(a) * 0.61, Math.cos(a) * 0.16);
        g.rotation.set(-0.5, 0, -a);
        for (let k = 0; k < 5; k++) {
          const t = (k / 5) * Math.PI * 2;
          g.add(mesh(new THREE.SphereGeometry(0.055, 8, 6), ['#ff8fab', '#ffffff', '#ffd43b', '#ffffff', '#b197fc'][i], [Math.sin(t) * 0.07, Math.cos(t) * 0.07, 0.03]));
        }
        g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), i === 2 ? '#e8590c' : '#fab005', [0, 0, 0.06]));
        head.add(g);
      });
      break;
    case 'starpin':
      // 오각별 두 개: 머리 겉면에 붙어 바깥을 보고, 작은 빛이 번갈아 반짝인다
      for (const [x, y, z, r, i] of [[0.4, 0.36, 0.42, 0.21, 0], [0.16, 0.56, 0.4, 0.13, 1]]) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.lookAt(x * 2.4, y * 1.7, z * 3); // 앞에서도 별이 보이게 조금 앞쪽으로 돌린다
        const back = mesh(starGeometry(r * 1.22, 0.03), '#ffffff', [0, 0, 0]);
        const star = mesh(starGeometry(r, 0.07), '#ffc300', [0, 0, 0.02]);
        const glint = new THREE.Mesh(starGeometry(r * 0.62, 0.01, 4, 0.22), World3D.basic('#ffffff'));
        glint.position.set(r * 0.42, r * 0.42, 0.12);
        glint.onBeforeRender = () => glint.scale.setScalar(0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 420 + i * 1.6)));
        g.add(back, star, glint);
        head.add(g);
      }
      break;
    case 'berrypin':
      for (const [x, y, z, k] of [[0.42, 0.34, 0.4, 1], [0.17, 0.54, 0.38, 0.75]]) {
        const g = pin(x, y, z, k);
        const fruit = mesh(new THREE.SphereGeometry(0.17, 14, 12), '#f03e3e', [0, 0, 0]);
        fruit.scale.set(1, 1.2, 0.6);
        g.add(fruit);
        for (const [sx, sy] of [[-0.07, 0.05], [0.07, 0.05], [0, -0.03], [-0.06, -0.1], [0.06, -0.1]]) g.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), '#ffe066', [sx, sy, 0.1]));
        for (const a of [-0.9, 0, 0.9]) {
          const leaf = mesh(new THREE.ConeGeometry(0.05, 0.15, 6), '#40c057', [Math.sin(a) * 0.07, 0.19, 0.03]);
          leaf.rotation.z = -a * 1.3;
          g.add(leaf);
        }
      }
      break;
    case 'butterfly': {
      const g = pin(0.38, 0.42, 0.4, 1.15);
      for (const s of [-1, 1]) {
        for (const [x, y, r, c] of [[0.13, 0.08, 0.14, '#9775fa'], [0.1, -0.1, 0.1, '#f783ac']]) {
          const wing = mesh(new THREE.SphereGeometry(r, 12, 10), c, [x * s, y, 0]);
          wing.scale.set(1, 1.15, 0.25);
          wing.rotation.y = -0.45 * s;
          g.add(wing, mesh(new THREE.SphereGeometry(r * 0.35, 8, 6), '#fff3bf', [x * s, y, 0.045]));
        }
        const feeler = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5), '#495057', [0.04 * s, 0.2, 0.02]);
        feeler.rotation.z = -0.4 * s;
        g.add(feeler);
      }
      g.add(mesh(new THREE.CapsuleGeometry(0.03, 0.2, 4, 8), '#495057', [0, 0, 0.03]));
      break;
    }
    case 'cherry': {
      const g = pin(0.42, 0.4, 0.38, 1.1);
      for (const s of [-1, 1]) {
        g.add(mesh(new THREE.SphereGeometry(0.11, 14, 12), '#e03131', [0.11 * s, -0.1, 0.02]), mesh(new THREE.SphereGeometry(0.025, 6, 5), '#ffffff', [0.11 * s - 0.03, -0.06, 0.115]));
        const stem = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), '#2b8a3e', [0.055 * s, 0.07, 0.02]);
        stem.rotation.z = 0.42 * s;
        g.add(stem);
      }
      const leaf = mesh(new THREE.SphereGeometry(0.09, 10, 8), '#51cf66', [0.08, 0.18, 0.02]);
      leaf.scale.set(1.2, 0.55, 0.3);
      g.add(leaf);
      break;
    }
    case 'bigbow':
      for (const s of [-1, 1]) {
        const loop = put(new THREE.SphereGeometry(0.2, 14, 12), '#e03131', [0.22 * s, 0.68, 0.06], [0, 0, 0.35 * s]);
        loop.scale.set(1.25, 0.95, 0.5);
        const tail = put(new THREE.ConeGeometry(0.1, 0.34, 8), '#c92a2a', [0.15 * s, 0.5, -0.02 + 0.2], [0.5, 0, 0.5 * s]);
        tail.scale.z = 0.4;
        for (const [x, y] of [[0.22, 0.74], [0.32, 0.66], [0.17, 0.63]]) put(new THREE.SphereGeometry(0.03, 8, 6), '#ffffff', [x * s, y, 0.155]);
      }
      put(new THREE.SphereGeometry(0.085, 12, 10), '#c92a2a', [0, 0.66, 0.12]);
      break;
    case 'pearl':
      band('#f1f3f5', 0.025);
      for (let i = 0; i < 13; i++) {
        const a = (i / 12 - 0.5) * 2.5;
        put(new THREE.SphereGeometry(i % 2 ? 0.05 : 0.07, 12, 10), i % 2 ? '#ffe3ec' : '#ffffff', [Math.sin(a) * (bandR + 0.02), Math.cos(a) * (bandR + 0.02) * 0.97, Math.cos(a) * 0.15]);
      }
      break;
    case 'rainbowpin': {
      const g = pin(0.38, 0.38, 0.42, 1.1);
      ['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#9775fa'].forEach((c, i) => g.add(mesh(new THREE.TorusGeometry(0.2 - i * 0.032, 0.018, 6, 20, Math.PI), c, [0, -0.06, 0.02])));
      for (const s of [-1, 1]) for (const [x, y, r] of [[0.14, -0.07, 0.07], [0.21, -0.09, 0.055]]) g.add(mesh(new THREE.SphereGeometry(r, 10, 8), '#ffffff', [x * s, y, 0.03]));
      break;
    }
    case 'sprout':
      put(new THREE.CylinderGeometry(0.022, 0.028, 0.26, 8), '#37b24d', [0, 0.68, 0.1]);
      for (const s of [-1, 1]) {
        const leaf = put(new THREE.SphereGeometry(0.14, 12, 10), '#69db7c', [0.13 * s, 0.85, 0.1], [0.2, 0, 0.5 * s]);
        leaf.scale.set(1.15, 0.42, 0.75);
      }
      break;
    case 'candy': {
      const g = pin(0.4, 0.38, 0.4, 1.1);
      const ball = mesh(new THREE.SphereGeometry(0.12, 14, 12), '#ff8fab', [0, 0, 0]);
      ball.scale.z = 0.7;
      g.add(ball);
      for (const x of [-0.05, 0.05]) {
        const line = mesh(new THREE.TorusGeometry(0.108, 0.016, 6, 20), '#ffffff', [x, 0, 0]);
        line.rotation.y = Math.PI / 2;
        line.scale.x = 0.75;
        g.add(line);
      }
      for (const s of [-1, 1]) {
        const wrap = mesh(new THREE.ConeGeometry(0.1, 0.15, 8), '#74c0fc', [0.17 * s, 0, 0]);
        wrap.rotation.z = (Math.PI / 2) * s;
        wrap.scale.z = 0.5;
        g.add(wrap);
      }
      g.rotation.z += 0.5;
      break;
    }
    case 'bear':
      band('#8d5524');
      for (const s of [-1, 1]) {
        const ear = put(new THREE.SphereGeometry(0.19, 14, 12), '#a47148', [0.4 * s, 0.58, 0], [0, 0, 0]);
        ear.scale.z = 0.55;
        const inner = put(new THREE.SphereGeometry(0.11, 12, 10), '#ffd8a8', [0.4 * s, 0.57, 0.07]);
        inner.scale.z = 0.5;
      }
      break;
    case 'wizard': {
      dome('#5f3dc4', 0.645, 0.06, -0.12);
      put(new THREE.CylinderGeometry(0.95, 0.98, 0.05, 28), '#5f3dc4', [0, 0.16, 0], [-0.12, 0, 0]);
      put(new THREE.ConeGeometry(0.56, 1.05, 24), '#5f3dc4', [0, 0.86, -0.1], [-0.16, 0, 0]);
      put(new THREE.CylinderGeometry(0.64, 0.65, 0.1, 24, 1, true), '#fcc419', [0, 0.23, -0.01], [-0.12, 0, 0], DS);
      const star = put(starGeometry(0.17, 0.05), '#ffd43b', [0, 0.66, 0.46], [-0.5, 0, 0]);
      star.castShadow = false;
      for (const [x, y, z] of [[0.3, 0.72, 0.24], [-0.26, 0.9, 0.2], [0.12, 1.08, 0.19]]) put(new THREE.SphereGeometry(0.035, 8, 6), '#fff3bf', [x, y, z]);
      break;
    }
    case 'halo':
      put(new THREE.TorusGeometry(0.4, 0.05, 10, 32), '#ffd43b', [0, 0.98, -0.02], [Math.PI / 2 - 0.3, 0, 0]);
      put(new THREE.TorusGeometry(0.4, 0.022, 8, 32), '#fff9db', [0, 1.02, -0.02], [Math.PI / 2 - 0.3, 0, 0]);
      break;
    case 'beret': {
      const b = put(new THREE.SphereGeometry(0.68, 24, 14), '#e03131', [0.05, 0.37, -0.05], [-0.1, 0, -0.16]);
      b.scale.y = 0.46;
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), '#c92a2a', [0.1, 0.7, -0.07]);
      break;
    }
    case 'cap':
      dome('#4dabf7', 0.65, 0.05, -0.15);
      put(new THREE.SphereGeometry(0.05, 8, 6), '#1c7ed6', [0, 0.7, -0.1]);
      put(new THREE.BoxGeometry(0.56, 0.04, 0.36), '#1c7ed6', [0, 0.18, 0.72]);
      break;
    case 'straw':
      dome('#f1c56d', 0.64, 0.08, -0.12);
      put(new THREE.CylinderGeometry(1, 1.02, 0.05, 28), '#f5d48a', [0, 0.16, 0], [-0.12, 0, 0]);
      put(new THREE.CylinderGeometry(0.645, 0.65, 0.11, 24, 1, true), '#e64980', [0, 0.25, -0.01], [-0.12, 0, 0], DS);
      break;
    case 'beanie':
      dome('#ff8787', 0.65, 0.05, -0.2);
      put(new THREE.TorusGeometry(0.62, 0.085, 10, 28), '#ffffff', [0, 0.1, 0], [Math.PI / 2 - 0.2, 0, 0]);
      put(new THREE.SphereGeometry(0.16, 12, 10), '#ffffff', [0, 0.78, -0.14]);
      break;
    case 'phones':
      put(new THREE.TorusGeometry(0.67, 0.05, 8, 28, Math.PI), '#343a40', [0, 0, -0.02]);
      for (const s of [-1, 1]) {
        put(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 18), '#9775fa', [0.64 * s, -0.02, -0.02], [0, 0, Math.PI / 2]);
        put(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 14), '#ffffff', [0.65 * s, -0.02, -0.02], [0, 0, Math.PI / 2]);
      }
      break;
    case 'crown':
      put(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8, 1, true), '#fcc419', [0, 0.63, 0], null, DS);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        put(new THREE.SphereGeometry(0.055, 8, 6), i % 2 ? '#ff6b6b' : '#fcc419', [Math.sin(a) * 0.34, 0.78, Math.cos(a) * 0.34]);
      }
      break;
    case 'tiara':
      put(new THREE.TorusGeometry(0.6, 0.03, 8, 28, Math.PI), '#dee2e6', [0, 0.06, 0.08], [0.35, 0, 0]);
      [-0.5, -0.25, 0, 0.25, 0.5].forEach((a, i) => {
        const h = [0.1, 0.15, 0.22, 0.15, 0.1][i];
        put(new THREE.ConeGeometry(0.05, h * 1.6, 6), '#e9ecef', [Math.sin(a) * 0.6, Math.cos(a) * 0.56 + 0.06 + h * 0.6, 0.29]);
        put(new THREE.OctahedronGeometry(i === 2 ? 0.085 : 0.05), i === 2 ? '#f06595' : '#74c0fc', [Math.sin(a) * 0.6, Math.cos(a) * 0.56 + 0.1, 0.35]);
      });
      break;
    case 'unicorn':
      band('#ffffff');
      put(new THREE.ConeGeometry(0.11, 0.55, 12), '#fff3bf', [0, 0.8, 0.24], [0.3, 0, 0]);
      for (let i = 0; i < 3; i++) put(new THREE.TorusGeometry(0.095 - i * 0.027, 0.014, 6, 14), '#fab005', [0, 0.66 + i * 0.13, 0.2 + i * 0.04], [Math.PI / 2 + 0.3, 0, 0]);
      for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.09, 0.2, 8), '#fcc2d7', [0.34 * s, 0.6, 0], [0, 0, -0.35 * s]);
      break;
    case 'navycap':
      dome('#1d3557', 0.65, 0.06, 0);
      put(new THREE.BoxGeometry(0.56, 0.04, 0.34), '#1d3557', [0, 0.16, 0.72]);
      break;
    default:
  }
}

function buildFace(head, type, mesh) {
  if (!type || type === 'none' || type === 'blush') return;
  if (type === 'freckles') {
    for (const s of [-1, 1]) for (const [x, y] of [[0.2, -0.1], [0.27, -0.06], [0.28, -0.13]]) {
      head.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), '#b5651d', [x * s, y, Math.sqrt(0.276 - x * x - y * y)]));
    }
    return;
  }
  if (type === 'bandage') {
    const b = new THREE.Group();
    b.position.set(-0.27, -0.12, 0.445);
    b.rotation.set(0.2, -0.55, 0.5);
    b.add(mesh(new THREE.BoxGeometry(0.22, 0.08, 0.03), '#f4a261', [0, 0, 0]));
    b.add(mesh(new THREE.BoxGeometry(0.08, 0.075, 0.035), '#ffe8cc', [0, 0, 0.003]));
    head.add(b);
    return;
  }
  const frame = type === 'heart' ? '#e64980' : type === 'star' ? '#f59f00' : '#343a40';
  for (const s of [-1, 1]) {
    if (type === 'round') {
      head.add(mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 18), frame, [0.18 * s, 0.02, 0.5]));
    } else if (type === 'star') {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const q = i % 2 ? 0.09 : 0.18;
        sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q);
      }
      head.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), '#ffd43b', [0.19 * s, 0.02, 0.52]));
    } else if (type === 'heart') {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.15);
      sh.bezierCurveTo(-0.2, -0.02, -0.17, 0.15, -0.07, 0.14);
      sh.bezierCurveTo(-0.03, 0.14, 0, 0.11, 0, 0.07);
      sh.bezierCurveTo(0, 0.11, 0.03, 0.14, 0.07, 0.14);
      sh.bezierCurveTo(0.17, 0.15, 0.2, -0.02, 0, -0.15);
      head.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), '#ff6b9e', [0.18 * s, 0.02, 0.52]));
    } else {
      const lens = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), '#212529', [0.18 * s, 0.02, 0.51]);
      lens.rotation.x = Math.PI / 2;
      head.add(lens);
    }
  }
  head.add(mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), frame, [0, 0.04, 0.52]));
}

function buildBackpack(body, item, mesh) {
  const g = new THREE.Group();
  g.position.set(0, 1.28, -0.4);
  if (item.rainbow) {
    ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(0.64, 0.11, 0.3), c, [0, 0.28 - i * 0.11, 0])));
  } else {
    g.add(mesh(new THREE.BoxGeometry(0.64, 0.68, 0.3), item.color));
  }
  if (item.id === 'wings') {
    for (const s of [-1, 1]) for (const [x, y, len, a] of [[0.5, 0.2, 0.36, 0.75], [0.48, 0.02, 0.3, 0.35], [0.42, -0.13, 0.22, 0]]) {
      const f = mesh(new THREE.SphereGeometry(1, 12, 10), '#ffffff', [x * s, y, -0.08]);
      f.scale.set(len, 0.11, 0.07);
      f.rotation.z = a * s;
      g.add(f);
    }
  } else if (item.id === 'dino') {
    for (let i = 0; i < 4; i++) {
      const sp = mesh(new THREE.ConeGeometry(0.09, 0.2, 4), '#ffa94d', [0, 0.3 - i * 0.18, -0.22]);
      sp.rotation.x = -Math.PI / 2;
      g.add(sp);
    }
  } else if (item.id === 'kitty') {
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.ConeGeometry(0.11, 0.2, 4), item.color, [0.2 * s, 0.42, 0]));
      g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), '#2b2d42', [0.14 * s, 0.14, -0.15]));
    }
    g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), '#ff6b9e', [0, 0.05, -0.16]));
  } else if (item.id === 'berry') {
    for (const [x, y] of [[-0.2, 0.15], [0, 0.06], [0.2, 0.15], [-0.2, -0.22], [0.2, -0.22], [0, -0.2]]) g.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), '#ffec99', [x, y, -0.16]));
    for (let i = -1; i <= 1; i++) {
      const leaf = mesh(new THREE.ConeGeometry(0.1, 0.26, 4), '#40c057', [0.16 * i, 0.36, -0.1]);
      leaf.rotation.z = Math.PI + 0.4 * i;
      g.add(leaf);
    }
  }
  if (item.id !== 'dino' && item.id !== 'berry') g.add(mesh(new THREE.BoxGeometry(0.44, 0.24, 0.08), '#ffffff', [0, -0.16, -0.17]));
  if (item.keyring === 'bunny') {
    g.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), '#ffffff', [0.36, -0.22, -0.06]));
    for (const s of [-1, 1]) g.add(mesh(new THREE.CapsuleGeometry(0.025, 0.1, 4, 6), '#ffffff', [0.36 + 0.04 * s, -0.08, -0.06]));
  } else if (item.keyring === 'star') {
    const st = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 5), '#fcc419', [0.37, -0.2, -0.06]);
    st.rotation.z = Math.PI / 2;
    g.add(st);
  }
  body.add(g);
  for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.07, 0.5, 0.05), item.color, [0.2 * s, 1.32, 0.33]));
}

/** 강아지 짝꿍 (정면 +Z) */
function buildPuppy() {
  const mesh = (geo, color, pos) => {
    const m = World3D.mesh(geo, World3D.mat(color));
    m.position.set(...pos);
    return m;
  };
  const root = new THREE.Group();
  const bodyM = mesh(new THREE.SphereGeometry(0.4, 14, 12), '#d9a066', [0, 0.55, 0]);
  bodyM.scale.set(0.9, 0.8, 1.25);
  root.add(bodyM);
  root.add(mesh(new THREE.SphereGeometry(0.36, 16, 14), '#e0aa70', [0, 1.0, 0.42]));
  root.add(mesh(new THREE.SphereGeometry(0.16, 12, 10), '#fff3e0', [0, 0.92, 0.72]));
  root.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), '#2b2d42', [0, 0.98, 0.86]));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.15, 10, 8), '#8d5524', [0.3 * s, 1.08, 0.36]);
    ear.scale.set(0.5, 1.3, 0.8);
    root.add(ear);
    root.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), '#2b2d42', [0.13 * s, 1.08, 0.72]));
    for (const z of [-0.3, 0.3]) root.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.35, 8), '#d9a066', [0.2 * s, 0.18, z]));
  }
  const tail = mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.4, 6), '#d9a066', [0, 0.8, -0.5]);
  tail.rotation.x = -0.8;
  root.add(tail);
  let t = 0;
  return {
    root,
    update(dt, moving) {
      t += dt;
      tail.rotation.z = Math.sin(t * 14) * 0.5;
      root.position.y = moving ? Math.abs(Math.sin(t * 12)) * 0.12 : 0;
    },
  };
}

/** 아바타를 몸통 하나와 팔다리 넷으로 굽는다: 가볍게 그리면서 팔다리는 움직인다 (표정은 바뀌지 않는다) */
function bakeFigure(a, cast = false) {
  const scale = a.root.scale.x;
  a.root.scale.setScalar(1);
  const flag = a.root.userData.flag;
  const limb = (g) => {
    const at = g.position.clone();
    const rot = g.rotation.clone();
    if (flag && flag.parent === g) g.remove(flag);
    g.removeFromParent();
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    const m = World3D.bake(g);
    m.castShadow = cast;
    m.position.copy(at);
    m.rotation.copy(rot);
    return m;
  };
  const legs = a.legs.map(limb);
  const arms = a.arms.map(limb);
  if (flag) arms[1].add(flag);
  const root = World3D.bake(a.root);
  root.castShadow = cast;
  root.add(...legs, ...arms);
  root.scale.setScalar(scale);
  return { root, legs, arms, flag };
}

/** 아바타를 새 코디로 바꿔 끼운다 (위치·방향 유지). */
function replaceAvatar(parent, old, look, opts) {
  let pos = null;
  let rotY = 0;
  if (old) {
    pos = old.root.position.clone();
    rotY = old.root.rotation.y;
    parent.remove(old.root);
    old.root.traverse((o) => o.geometry && o.geometry.dispose());
  }
  const a = buildAvatar(look, opts);
  if (pos) a.root.position.copy(pos);
  a.root.rotation.y = rotY;
  parent.add(a.root);
  return a;
}

/** 별 모양 판 (points = 뾰족한 끝의 수, inner = 안쪽 반지름 비율) */
function starGeometry(r, depth, points = 5, inner = 0.5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points + Math.PI / 2;
    const q = i % 2 ? r * inner : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

const TEACHER_LOOK = { hair: 'bob', hairColor: '#2b2b2b', headwear: 'navycap', face: 'none', top: 'safety', bottom: 'jeans', shoes: 'sneakers', bag: null };
/** 부모님 (등굣길 집 앞) */
const PARENT_LOOK = { hair: 'bob', hairColor: '#4a2f20', headwear: 'none', face: 'none', top: 'cardigan', bottom: 'jeans', shoes: 'sandals', bag: null };
function buildParent() {
  return buildAvatar(PARENT_LOOK, { noBag: true, scale: 1.35 });
}
function buildTeacher() {
  return buildAvatar(TEACHER_LOOK, { flag: true, noBag: true, scale: 1.2 });
}
