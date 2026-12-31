'use strict';
/*
 * 3D 아바타(파스텔 로우폴리, 큰 머리 비율)와 강아지 짝꿍.
 * 기준점은 발바닥 가운데, 정면은 +Z, 키는 약 2.6단위(scale 1).
 * look = { hair, hairColor, headwear, face, top, bottom, shoes, bag } (Wardrobe 아이디)
 */
const SKIN3 = '#ffd9b8';
const TOP_COLORS = {
  vest: '#ffffff', hoodie: '#ffadc6', cardigan: '#fff3bf', sport: '#2a9d8f',
  raincoat: '#ffd43b', dress: '#c77dff', safety: '#3b5bdb',
};

function buildAvatar(look, opts = {}) {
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
  const dress = top === 'dress';
  const coat = top === 'raincoat';
  const bottom = Wardrobe.item('bottom', look.bottom);
  const topColor = TOP_COLORS[top] || '#ffadc6';

  // ── 다리와 신발 ──
  const legColor = !dress && (look.bottom === 'jeans' || look.bottom === 'overalls') ? bottom.color : opts.legColor || SKIN3;
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(0.16 * s, 0.95, 0);
    hip.add(mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.8, 10), legColor, [0, -0.4, 0]));
    if (!dress && look.bottom === 'shorts') hip.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 10), bottom.color, [0, -0.12, 0]));
    hip.add(buildShoe(look.shoes, mesh));
    body.add(hip);
    return hip;
  });

  // ── 몸통 ──
  body.add(mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.64, 16), top === 'vest' ? '#ffffff' : topColor, [0, 1.27, 0]));
  if (dress) body.add(mesh(new THREE.CylinderGeometry(0.34, 0.6, 0.62, 18), topColor, [0, 0.9, 0]));
  else if (coat) body.add(mesh(new THREE.CylinderGeometry(0.36, 0.5, 0.5, 18), topColor, [0, 0.86, 0]));
  else if (look.bottom === 'skirt') body.add(mesh(new THREE.CylinderGeometry(0.33, 0.52, 0.42, 18), bottom.color, [0, 0.9, 0]));
  else body.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16), look.bottom === 'shorts' ? bottom.color : legColor, [0, 1.0, 0]));

  if (top === 'vest') {
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.2, 0.5, 0.06), '#364fc7', [0.13 * s, 1.24, 0.31]));
    body.add(mesh(new THREE.BoxGeometry(0.08, 0.3, 0.05), '#e03131', [0, 1.34, 0.35]));
  } else if (top === 'hoodie') {
    const hood = mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 18), topColor, [0, 1.6, -0.12]);
    hood.rotation.x = Math.PI / 2.4;
    body.add(hood);
    body.add(mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), '#f783ac', [0, 1.1, 0.33]));
  } else if (top === 'cardigan') {
    body.add(mesh(new THREE.BoxGeometry(0.04, 0.6, 0.04), '#e8590c', [0, 1.27, 0.355]));
    for (let i = 0; i < 3; i++) body.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), '#e8590c', [0.06, 1.12 + i * 0.15, 0.36]));
  } else if (top === 'sport') {
    body.add(mesh(new THREE.CylinderGeometry(0.345, 0.35, 0.07, 16), '#ffffff', [0, 1.3, 0]));
  } else if (coat) {
    for (let i = 0; i < 3; i++) body.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), '#e67700', [0, 0.85 + i * 0.22, 0.4 - i * 0.03]));
  } else if (top === 'safety') {
    body.add(mesh(new THREE.CylinderGeometry(0.34, 0.375, 0.48, 16), '#ffd60a', [0, 1.3, 0]));
    body.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16), '#ffffff', [0, 1.24, 0]));
  }
  if (look.bottom === 'overalls' && !dress && !coat) {
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.32, 0.06), bottom.color, [0, 1.2, 0.34]));
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.07, 0.34, 0.05), bottom.color, [0.15 * s, 1.45, 0.33]));
  }

  // ── 팔 ──
  const sleeve = top === 'vest' ? '#ffffff' : top === 'safety' ? '#3b5bdb' : topColor;
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(0.42 * s, 1.52, 0);
    sh.rotation.z = 0.14 * s;
    sh.add(mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.55, 10), sleeve, [0, -0.27, 0]));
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
    head.add(eye);
    head.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), '#ffffff', [0.18 * s + 0.03, 0.06, 0.52], { }));
    const cheek = mesh(new THREE.SphereGeometry(look.face === 'blush' ? 0.11 : 0.075, 10, 8), look.face === 'blush' ? '#ff8fab' : '#ffb3c6', [0.3 * s, -0.13, 0.4]);
    cheek.scale.z = 0.4;
    head.add(cheek);
  }
  const mouth = mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), '#c92a2a', [0, -0.15, 0.49]);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  buildHair(head, look, mesh, DS, opts);
  if (coat) {
    const hood = mesh(new THREE.SphereGeometry(0.6, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), topColor, [0, 0.02, -0.04], DS);
    hood.rotation.x = -0.55;
    head.add(hood);
  }
  buildHeadwear(head, look.headwear, mesh, opts);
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
    update(dt, moving) {
      if (moving) walkT += dt * 9;
      const k = moving ? Math.sin(walkT) : 0;
      for (let i = 0; i < 2; i++) {
        const dir = i === 0 ? 1 : -1;
        legs[i].rotation.x = U.lerp(legs[i].rotation.x, k * 0.7 * dir, Math.min(1, dt * 14));
        arms[i].rotation.x = U.lerp(arms[i].rotation.x, -k * 0.6 * dir, Math.min(1, dt * 14));
      }
      body.position.y = moving ? Math.abs(Math.sin(walkT)) * 0.06 : U.lerp(body.position.y, 0, Math.min(1, dt * 10));
    },
  };
}

function buildShoe(type, mesh) {
  const g = new THREE.Group();
  g.position.set(0, -0.88, 0.04);
  if (type === 'boots') {
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.42, 12), '#fab005', [0, 0.2, -0.02]));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.12, 0.38), '#fab005', [0, 0.06, 0.04]));
  } else if (type === 'maryjane') {
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), '#d6336c', [0, 0.06, 0.03]));
    g.add(mesh(new THREE.BoxGeometry(0.24, 0.03, 0.05), '#a61e4d', [0, 0.13, 0.05]));
  } else if (type === 'sandals') {
    g.add(mesh(new THREE.BoxGeometry(0.24, 0.04, 0.38), '#a0522d', [0, 0.02, 0.04]));
    g.add(mesh(new THREE.BoxGeometry(0.18, 0.09, 0.3), SKIN3, [0, 0.08, 0.04]));
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), '#e8590c', [0, 0.12, 0.08]));
  } else {
    g.add(mesh(new THREE.BoxGeometry(0.25, 0.14, 0.38), '#ffffff', [0, 0.07, 0.04]));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.04, 0.4), '#4c6ef5', [0, 0.02, 0.04]));
  }
  return g;
}

function buildHair(head, look, mesh, DS, opts) {
  const c = look.hairColor || '#3b2416';
  const cap = mesh(new THREE.SphereGeometry(0.56, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), c, [0, 0, 0], DS);
  cap.rotation.x = -0.38;
  head.add(cap);
  // 앞머리
  head.add(mesh(new THREE.SphereGeometry(0.565, 24, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.22, Math.PI * 0.17), c, [0, 0, 0], DS));
  const sides = () => {
    const sd = mesh(new THREE.SphereGeometry(0.6, 24, 16, Math.PI / 2 + 0.8, Math.PI * 2 - 1.6, 0, Math.PI * 0.64), c, [0, 0, 0], DS);
    head.add(sd);
  };
  switch (look.hair) {
    case 'long': {
      sides();
      const back = mesh(new THREE.CylinderGeometry(0.56, 0.6, 1.1, 18, 1, true, Math.PI / 2, Math.PI), c, [0, -0.45, 0], DS);
      head.add(back);
      break;
    }
    case 'bob':
      sides();
      break;
    case 'bun':
      head.add(mesh(new THREE.SphereGeometry(0.25, 14, 12), c, [0, 0.55, -0.12]));
      break;
    default: // 양갈래
      for (const s of [-1, 1]) {
        head.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), c, [0.56 * s, -0.02, -0.08]));
        const tail = mesh(new THREE.ConeGeometry(0.16, 0.46, 10), c, [0.6 * s, -0.33, -0.1]);
        tail.rotation.z = Math.PI + 0.15 * s;
        head.add(tail);
      }
  }
}

function buildHeadwear(head, type, mesh) {
  if (!type || type === 'none') return;
  const band = (color) => {
    const b = mesh(new THREE.TorusGeometry(0.565, 0.045, 8, 28, Math.PI), color);
    b.rotation.x = -0.25;
    head.add(b);
  };
  switch (type) {
    case 'ribbon': {
      band('#ff6b9e');
      for (const s of [-1, 1]) {
        const bow = mesh(new THREE.ConeGeometry(0.13, 0.26, 10), '#ff6b9e', [0.3 + 0.14 * s, 0.47, 0.08]);
        bow.rotation.z = (-Math.PI / 2) * s;
        head.add(bow);
      }
      head.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), '#e64980', [0.3, 0.47, 0.08]));
      break;
    }
    case 'cat':
      band('#495057');
      for (const s of [-1, 1]) {
        const ear = mesh(new THREE.ConeGeometry(0.16, 0.32, 4), '#495057', [0.3 * s, 0.5, -0.05]);
        ear.rotation.z = -0.3 * s;
        head.add(ear);
        const inner = mesh(new THREE.ConeGeometry(0.08, 0.18, 4), '#ffadc6', [0.3 * s, 0.48, 0.03]);
        inner.rotation.z = -0.3 * s;
        head.add(inner);
      }
      break;
    case 'starpin':
      for (const [x, y, r] of [[0.36, 0.3, 0.13], [0.22, 0.43, 0.08]]) {
        const st = mesh(new THREE.CylinderGeometry(r, r, 0.05, 5), '#fcc419', [x, y, 0.32]);
        st.rotation.x = Math.PI / 2;
        head.add(st);
      }
      break;
    case 'beret': {
      const b = mesh(new THREE.SphereGeometry(0.46, 20, 12), '#e03131', [0.08, 0.42, -0.04]);
      b.scale.y = 0.35;
      b.rotation.z = -0.25;
      head.add(b);
      head.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6), '#c92a2a', [0.12, 0.58, -0.04]));
      break;
    }
    case 'cap': {
      const cp = mesh(new THREE.SphereGeometry(0.575, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#4dabf7', [0, 0.06, 0]);
      cp.rotation.x = -0.15;
      head.add(cp);
      head.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.36), '#1c7ed6', [0, 0.18, 0.56]));
      break;
    }
    case 'crown':
      head.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 8, 1, true), '#fcc419', [0, 0.6, 0], { side: THREE.DoubleSide }));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), i % 2 ? '#ff6b6b' : '#fcc419', [Math.sin(a) * 0.3, 0.74, Math.cos(a) * 0.3]));
      }
      break;
    case 'navycap': {
      const cp = mesh(new THREE.SphereGeometry(0.575, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#1d3557', [0, 0.06, 0]);
      head.add(cp);
      head.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.34), '#1d3557', [0, 0.16, 0.55]));
      break;
    }
    default:
  }
}

function buildFace(head, type, mesh) {
  if (!type || type === 'none' || type === 'blush') return;
  const frame = type === 'heart' ? '#e64980' : '#343a40';
  for (const s of [-1, 1]) {
    if (type === 'round') {
      head.add(mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 18), frame, [0.18 * s, 0.02, 0.5]));
    } else {
      const lens = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, type === 'heart' ? 3 : 16), type === 'heart' ? '#ff8fab' : '#212529', [0.18 * s, 0.02, 0.51]);
      lens.rotation.x = Math.PI / 2;
      if (type === 'heart') lens.rotation.y = Math.PI;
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
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.24, 0.08), '#ffffff', [0, -0.16, -0.17]));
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

const TEACHER_LOOK = { hair: 'bob', hairColor: '#2b2b2b', headwear: 'navycap', face: 'none', top: 'safety', bottom: 'jeans', shoes: 'sneakers', bag: null };
/** 부모님 (등굣길 집 앞) */
const PARENT_LOOK = { hair: 'bob', hairColor: '#4a2f20', headwear: 'none', face: 'none', top: 'cardigan', bottom: 'jeans', shoes: 'sandals', bag: null };
function buildParent() {
  return buildAvatar(PARENT_LOOK, { noBag: true, scale: 1.35 });
}
function buildTeacher() {
  return buildAvatar(TEACHER_LOOK, { flag: true, noBag: true, scale: 1.2 });
}
