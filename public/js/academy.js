'use strict';
/*
 * 학원 공통 (자료는 data/academy.js).
 *  - Academy: 들어가고 나오기, 하루 한 번 포인트
 *  - AcademyStreet: COMMUTE에 섞는다. 편의점 옆 ㄱ자 상가와 문 세 개
 */
const Academy = {
  /** 오늘 들어간 횟수. 학원마다 하루 두 번까지 (실수로 나와도 한 번 더) */
  visits: (id) => (G.save.academyDay === G.save.day ? G.save[id + 'In'] : 0),
  left: (id) => (G.admin ? ACADEMY_VISITS : ACADEMY_VISITS - Academy.visits(id)),
  /** 학원 장면이 시작될 때 */
  visit(id) {
    const sv = G.save;
    if (sv.academyDay !== sv.day) Object.assign(sv, { academyDay: sv.day, pianoIn: 0, artIn: 0, tkdIn: 0 });
    sv[id + 'In']++;
    Store.persist();
  },
  doneToday: (id) => G.save[ACADEMIES[id].day] === G.save.day,
  /** 활동 하나를 마쳤다. 포인트는 학원마다 하루 한 번. 오늘 처음이면 true */
  finish(id) {
    if (this.doneToday(id)) return false;
    G.save[ACADEMIES[id].day] = G.save.day;
    addPoints(POINTS.academy, 1036, 150); // 포인트 칸 아래. 저장도 한다
    return true;
  },
  /** from: 'note' 종례 화면에서 골라 옴, 아니면 거리에서 걸어 들어옴 */
  leave(id, from) {
    if (from === 'note') goto('HOMEWORK_NOTE', { done: true });
    else goto('COMMUTE', { home: true, at: id });
  },
  /** 학원 이름 칸 */
  title(id, text) {
    const A = ACADEMIES[id];
    D.rr(560, 12, 340, 80, 22, 'rgba(255,255,255,0.95)', A.color, 4);
    D.text(`${A.icon} ${text || A.name}`, 730, 54, { size: 32 });
  },
};

/** 간판 그림 (800×400, 바깥은 투명). 피아노: 건반과 음표, 미술: 팔레트와 붓, 태권도: 도복과 띠·발차기 */
function academySign(id, A) {
  const cv = Object.assign(document.createElement('canvas'), { width: 800, height: 400 });
  const c = cv.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = c.lineCap = 'round';
  const shape = (fill, stroke, w, draw) => {
    c.beginPath();
    draw();
    c.fillStyle = fill;
    c.fill();
    if (!stroke) return;
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  };
  const box = (x, y, w, h, r, fill, stroke, lw) => shape(fill, stroke, lw, () => c.roundRect(x, y, w, h, r));
  const dot = (x, y, r, fill, stroke, lw) => shape(fill, stroke, lw, () => c.arc(x, y, r, 0, Math.PI * 2));
  const name = (x, y, size, fill, line) => {
    c.font = `900 ${size}px Pretendard, sans-serif`;
    c.lineWidth = size * 0.2;
    c.strokeStyle = line;
    c.strokeText(A.name, x, y);
    c.fillStyle = fill;
    c.fillText(A.name, x, y);
  };
  if (id === 'piano') {
    // 뚜껑이 열린 피아노 모양
    shape('#3b2a7a', '#241a52', 10, () => {
      c.moveTo(40, 250);
      c.lineTo(40, 130);
      c.bezierCurveTo(60, 20, 330, 10, 430, 80);
      c.bezierCurveTo(530, 150, 690, 60, 760, 160);
      c.lineTo(760, 250);
      c.closePath();
    });
    name(400, 176, 104, '#ffffff', '#845ef7');
    box(30, 246, 740, 140, 16, '#ffffff', '#241a52', 10);
    for (let i = 1; i < 14; i++) box(30 + i * 52.8 - 2, 250, 4, 132, 0, '#adb5bd');
    for (let i = 0; i < 13; i++) if (![2, 6, 9].includes(i)) box(30 + (i + 1) * 52.8 - 15, 248, 30, 82, 5, '#241a52');
    const note = (x, y, s, color) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      for (const k of [0, 44]) {
        shape(color, '#ffffff', 5, () => c.ellipse(k, k ? -8 : 0, 15, 11, -0.4, 0, Math.PI * 2));
        box(k + 10, k ? -74 : -66, 7, k ? 66 : 66, 2, color);
      }
      shape(color, null, 0, () => { c.moveTo(10, -72); c.lineTo(61, -84); c.lineTo(61, -66); c.lineTo(10, -54); c.closePath(); });
      c.restore();
    };
    note(596, 92, 0.95, '#ffd43b');
    note(74, 96, 0.8, '#ff8fab');
  } else if (id === 'art') {
    // 나무 팔레트
    shape('#f3c98b', '#8a5a36', 12, () => {
      c.moveTo(70, 210);
      c.bezierCurveTo(40, 40, 330, -5, 520, 30);
      c.bezierCurveTo(760, 70, 800, 300, 620, 372);
      c.bezierCurveTo(540, 400, 560, 320, 480, 326);
      c.bezierCurveTo(400, 332, 420, 392, 300, 384);
      c.bezierCurveTo(150, 372, 84, 300, 70, 210);
    });
    [[178, 104, '#ff4d4f'], [284, 68, '#ff922b'], [396, 62, '#ffd43b'], [508, 76, '#51cf66'], [612, 118, '#339af0'], [676, 196, '#9775fa'], [128, 190, '#ff8fab']].forEach(([x, y, color], i) => {
      dot(x, y, 34, color);
      dot(x + 22, y + 16, 17, color);
      dot(x - 11, y - 12, 8, 'rgba(255,255,255,0.75)');
      if (i % 3 === 0) dot(x - 30, y + 24, 9, color);
    });
    name(392, 214, 104, '#ffffff', '#d9480f');
    // 큰 붓
    c.save();
    c.translate(500, 330);
    c.rotate(-0.16);
    box(-10, -14, 250, 28, 14, '#e8590c', '#8a5a36', 6);
    box(-52, -19, 52, 38, 6, '#ced4da', '#868e96', 6);
    shape('#339af0', '#1864ab', 6, () => { c.moveTo(-52, -20); c.quadraticCurveTo(-112, -30, -150, 8); c.quadraticCurveTo(-100, 30, -52, 20); c.closePath(); });
    c.restore();
  } else {
    // 도복 윗도리 모양에 띠
    shape('#ffffff', '#1c3a6e', 10, () => {
      c.moveTo(250, 22);
      c.lineTo(50, 92);
      c.lineTo(20, 236);
      c.lineTo(150, 262);
      c.lineTo(150, 384);
      c.lineTo(650, 384);
      c.lineTo(650, 262);
      c.lineTo(780, 236);
      c.lineTo(750, 92);
      c.lineTo(550, 22);
      c.closePath();
    });
    shape('#1c3a6e', null, 0, () => { c.moveTo(262, 20); c.lineTo(310, 20); c.lineTo(400, 124); c.lineTo(490, 20); c.lineTo(538, 20); c.lineTo(400, 180); c.closePath(); });
    name(400, 222, 112, '#1c7ed6', '#ffffff');
    box(150, 296, 500, 48, 6, '#e03131', '#8a1c1c', 7);
    box(154, 322, 492, 20, 2, '#212529');
    for (const k of [-1, 1]) shape(k < 0 ? '#e03131' : '#212529', '#8a1c1c', 6, () => { c.moveTo(400, 318); c.lineTo(400 + k * 54, 392); c.lineTo(400 + k * 92, 378); c.lineTo(400 + k * 22, 306); c.closePath(); });
    box(372, 290, 56, 60, 10, '#e03131', '#8a1c1c', 7);
  }
  return cv;
}
/** 문 옆 작은 장식 (앞 = +Z) */
const ACADEMY_DECO = {
  /** 작은 그랜드 피아노 */
  piano() {
    const g = new THREE.Group();
    const add = (geo, color, o) => g.add(World3D.mesh(geo, World3D.mat(color), o));
    for (const [x, z] of [[-0.6, 0.35], [0.6, 0.35], [0, -0.5]]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), '#241a52', { x, y: 0.4, z });
    add(new THREE.BoxGeometry(1.6, 0.34, 1), '#3b2a7a', { y: 0.95 });
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 14), '#3b2a7a', { x: -0.18, y: 0.95, z: -0.5 });
    add(new THREE.BoxGeometry(1.5, 0.1, 0.3), '#ffffff', { y: 0.96, z: 0.58 });
    for (let i = 0; i < 6; i++) if (i !== 2) add(new THREE.BoxGeometry(0.1, 0.07, 0.17), '#241a52', { x: -0.58 + i * 0.23, y: 1.04, z: 0.52 });
    add(new THREE.BoxGeometry(1.5, 0.06, 1.2), '#5f3dc4', { y: 1.5, z: -0.5 });
    add(new THREE.BoxGeometry(0.05, 0.55, 0.05), '#241a52', { x: 0.6, y: 1.3, z: -0.1 });
    return g;
  },
  /** 이젤에 놓인 그림과 커다란 붓 */
  art() {
    const g = new THREE.Group();
    const add = (geo, color, o) => {
      const m = World3D.mesh(geo, World3D.mat(color), o);
      g.add(m);
      return m;
    };
    for (const k of [-1, 1]) add(new THREE.BoxGeometry(0.09, 2.2, 0.09), '#a47148', { x: k * 0.4, y: 1.05 }).rotation.z = k * -0.14;
    add(new THREE.BoxGeometry(1.4, 1.1, 0.08), '#ffffff', { y: 1.35, z: 0.1 });
    add(new THREE.BoxGeometry(1.3, 0.4, 0.04), '#8ce99a', { y: 1.05, z: 0.15 });
    add(new THREE.BoxGeometry(1.3, 0.56, 0.04), '#a5d8ff', { y: 1.54, z: 0.15 });
    add(new THREE.SphereGeometry(0.15, 10, 8), '#ffd43b', { x: 0.4, y: 1.62, z: 0.17 });
    add(new THREE.SphereGeometry(0.2, 10, 8), '#ff8fab', { x: -0.25, y: 1.22, z: 0.17 });
    add(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), '#e8590c', { x: 1.05, y: 1.1 });
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 8), '#ced4da', { x: 1.05, y: 2.3 });
    add(new THREE.ConeGeometry(0.15, 0.5, 8), '#339af0', { x: 1.05, y: 2.7 });
    return g;
  },
  /** 발차기하는 아이 */
  tkd() {
    const kid = buildAvatar({ hair: 'short', hairColor: '#1b1b1b', headwear: 'none', face: 'none', top: 'sport', bottom: 'track', shoes: 'sneakers' }, { noBag: true, scale: 0.95, dobok: ['#e03131', '#212529'] });
    kid.legs[0].rotation.x = -1.5;
    kid.arms[0].rotation.x = -0.9;
    kid.arms[1].rotation.x = -1.3;
    kid.root.rotation.y = 0.9;
    const g = new THREE.Group();
    g.add(kid.root);
    g.children[0].position.y = 0.3;
    g.add(World3D.mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.3, 16), World3D.mat('#1c7ed6'), { y: 0.15 }));
    return g;
  },
};

const AcademyStreet = {
  /** 문 바로 앞 동그라미 (놀이기구와 같은 방식으로 들어간다: playground.js checkSpots) */
  academySpot: (A) => ({ x: PLAZA.x - 36, y: A.y }),
  buildAcademies(scene) {
    const solid = new THREE.Group();
    const add = (w, h, d, color, x, y, hh) => {
      const m = World3D.mesh(new THREE.BoxGeometry(w, h, d), World3D.mat(color));
      m.position.copy(w3(x, y, hh));
      solid.add(m);
    };
    for (const [id, A] of Object.entries(ACADEMIES)) {
      // 유리문과 창, 차양, 발판
      add(0.16, 3, 3.6, A.color, PLAZA.x - 1, A.y, 1.5);
      for (const k of [-16, 16]) add(0.12, 2.6, 1.45, '#e7f9ff', PLAZA.x - 3, A.y + k, 1.4);
      add(1.5, 0.22, 6.6, A.color, PLAZA.x - 14, A.y, 3.3);
      for (const k of [-54, 54]) add(0.1, 1.6, 1.5, '#fff3bf', PLAZA.x - 1, A.y + k, 1.7);
      // 간판: 학원마다 모양이 다른 그림 (academySign) + 문 옆 입체 장식
      const tex = new THREE.CanvasTexture(academySign(id, A));
      tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05 }));
      sign.rotation.y = -Math.PI / 2;
      sign.position.copy(w3(PLAZA.x - 16, A.y, 5.1));
      scene.add(sign);
      const deco = ACADEMY_DECO[id]();
      deco.position.copy(w3(PLAZA.x - 20, A.y + 54));
      deco.rotation.y = -Math.PI / 2;
      deco.updateMatrixWorld(true);
      solid.add(deco);
    }
    scene.add(World3D.bake(solid));
    this.academySign = World3D.label(this.home ? '학원 놀러 와요 ▶' : '학교 끝나고 와요', 6, { size: 56, color: this.home ? '#5f3dc4' : '#868e96' });
    this.academySign.position.copy(w3(2180, 1120, 2.6));
    scene.add(this.academySign);
  },
  /** 학원에서 나옴: 문 앞에서 큰길(북쪽)을 본다 */
  placeAtAcademy(id) {
    this.mode = 'walk';
    Object.assign(this.player, { x: 2160, y: ACADEMIES[id].y, face: Math.PI });
    this.buddy = { x: 2124, y: ACADEMIES[id].y + 30 };
    this.yaw = 0;
    this.academySaid = true;
  },
  inviteAcademy() {
    const p = this.player;
    if (this.home && !this.academySaid && p.x > 2040 && p.y > 1090 && p.y < 1560) {
      this.academySaid = true;
      this.speakBuddy(LINES.academy.invite);
    }
  },
  /** 학원 문 앞 동그라미에 섰다. 들어갔으면 true */
  enterAcademy(id) {
    const A = ACADEMIES[id];
    if (this.home && Academy.left(id) > 0) {
      Sfx.good();
      goto(A.scene, {});
      return true;
    }
    this.speakBuddy(this.home ? LINES.academy.enough : LINES.academy.later);
    return false;
  },
};
