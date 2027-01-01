'use strict';
/*
 * 학원 공통 (자료는 data/academy.js).
 *  - Academy: 들어가고 나오기, 하루 한 번 포인트
 *  - AcademyStreet: COMMUTE에 섞는다. 편의점 옆 ㄱ자 상가와 문 세 개
 */
const Academy = {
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
    drawPointBox(912, 12, 248);
  },
};

const AcademyStreet = {
  /** 문 바로 앞 칸 */
  academyZone: (A) => ({ x: PLAZA.x - 14, y: A.y - 40, w: 14, h: 80 }),
  buildAcademies(scene) {
    const solid = new THREE.Group();
    const add = (w, h, d, color, x, y, hh) => {
      const m = World3D.mesh(new THREE.BoxGeometry(w, h, d), World3D.mat(color));
      m.position.copy(w3(x, y, hh));
      solid.add(m);
    };
    for (const A of Object.values(ACADEMIES)) {
      // 유리문과 창, 차양, 발판
      add(0.16, 3, 3.6, A.color, PLAZA.x - 1, A.y, 1.5);
      for (const k of [-16, 16]) add(0.12, 2.6, 1.45, '#e7f9ff', PLAZA.x - 3, A.y + k, 1.4);
      add(1.5, 0.22, 6.6, A.color, PLAZA.x - 14, A.y, 3.3);
      add(1.4, 0.06, 3.4, '#ffe066', PLAZA.x - 16, A.y, 0.05);
      for (const k of [-54, 54]) add(0.1, 1.6, 1.5, '#fff3bf', PLAZA.x - 1, A.y + k, 1.7);
      // 간판
      const tex = World3D.textTexture(`${A.name}`, { size: 76, color: '#ffffff', outline: null, bg: A.color, full: true });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.65), new THREE.MeshBasicMaterial({ map: tex }));
      sign.rotation.y = -Math.PI / 2;
      sign.position.copy(w3(PLAZA.x - 5, A.y, 4.3));
      const icon = World3D.emojiSprite(A.icon, 1.9);
      icon.position.copy(w3(PLAZA.x - 12, A.y, 6));
      scene.add(sign, icon);
    }
    scene.add(World3D.bake(solid));
    this.academySign = World3D.label(this.home ? '학원 놀러 와요 ▶' : '학교 끝나고 와요', 6, { size: 56, color: this.home ? '#5f3dc4' : '#868e96' });
    this.academySign.position.copy(w3(2180, 1120, 2.6));
    scene.add(this.academySign);
  },
  /** 학원에서 나옴: 문 앞에서 큰길(북쪽)을 본다 */
  placeAtAcademy(id) {
    this.mode = 'walk';
    Object.assign(this.player, { x: 2186, y: ACADEMIES[id].y, face: Math.PI });
    this.buddy = { x: 2150, y: ACADEMIES[id].y + 30 };
    this.yaw = 0;
    this.academySaid = true;
  },
  /** 학원 문에 닿았는지. 들어갔으면 true */
  checkAcademy() {
    const p = this.player;
    if (this.home && !this.academySaid && p.x > 2040 && p.y > 1090 && p.y < 1560) {
      this.academySaid = true;
      this.speakBuddy(LINES.academy.invite, true);
    }
    const A = Object.values(ACADEMIES).find((a) => U.overlap(footBox(p.x, p.y), this.academyZone(a)));
    if (!A) return false;
    if (this.home) {
      Sfx.good();
      goto(A.scene, {});
      return true;
    }
    if (!this.storeCd) {
      this.storeCd = 6;
      this.speakBuddy(LINES.academy.later, true);
    }
    return false;
  },
};
