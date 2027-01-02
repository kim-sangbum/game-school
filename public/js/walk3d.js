'use strict';
/*
 * 3D로 걸어 다니는 장면(COMMUTE·SCHOOL)이 함께 쓰는 이동·카메라·조이스틱.
 * 판정은 평면 좌표(px)로 하고, 3D에서는 1단위 = 20px로 그린다. 북쪽(y 작음) = -Z.
 * 쓰는 장면은 { ...Walk3D, ... }로 섞고 아래 값을 가진다:
 *   this.player { x, y, moving, face }, this.yaw, this.mode('walk'일 때만 이동),
 *   this.speed(px/s), this.isBlocked(box), this.afterMove(), this.three.camera,
 *   (선택) this.camShape() → { dist, height, look } 카메라 거리·높이·바라보는 높이,
 *   (선택) this.sun·this.sunOffset, this.fadeMeshes(가리면 반투명), this.onTap(p)
 */
const U3 = 20; // 1 단위 = 20px
const JOY = { x: 175, y: 535, r: 120, knob: 55 };
const CAM_DIST = 15;
const CAM_HEIGHT = 10;

function footBox(x, y) {
  return { x: x - 24, y: y - 12, w: 48, h: 24 };
}
/** 평면 px → 3D */
function w3(x, y, h = 0) {
  return new THREE.Vector3(x / U3, h, y / U3);
}

const Walk3D = {
  /** 조이스틱·키보드 입력 → 화면 기준 (sx: 오른쪽, sy: 앞쪽) */
  stick() {
    let sx = 0;
    let sy = 0;
    if (this.joy) {
      sx = this.joy.dx / JOY.r;
      sy = -this.joy.dy / JOY.r;
    }
    const k = Input.keys;
    if (k.has('left')) sx -= 1;
    if (k.has('right')) sx += 1;
    if (k.has('up')) sy += 1;
    if (k.has('down')) sy -= 1;
    const len = Math.hypot(sx, sy);
    if (len > 1) {
      sx /= len;
      sy /= len;
    }
    return len < 0.15 ? null : { sx, sy };
  },

  /** 입력대로 한 걸음. 시점 기준 → 평면: 앞 = (-sin yaw, -cos yaw), 오른쪽 = (cos yaw, -sin yaw) */
  walkStep(dt) {
    const s = this.stick();
    if (!s) return;
    const mx = -Math.sin(this.yaw) * s.sy + Math.cos(this.yaw) * s.sx;
    const my = -Math.cos(this.yaw) * s.sy - Math.sin(this.yaw) * s.sx;
    const p = this.player;
    p.moving = true;
    p.face = Math.atan2(mx, my);
    const d = this.speed * (this.walkPace ? this.walkPace() : 1) * dt;
    if (mx) this.tryMove(mx * d, 0);
    if (my && this.mode === 'walk') this.tryMove(0, my * d);
  },

  tryMove(dx, dy) {
    const p = this.player;
    const nb = footBox(p.x + dx, p.y + dy);
    if (this.isBlocked(nb)) return false;
    p.x += dx;
    p.y += dy;
    Mood.tire((Math.abs(dx) + Math.abs(dy)) / MOOD.distance);
    this.afterMove();
    return true;
  },

  /** 아바타를 평면 위치·방향에 맞춘다 */
  syncAvatar(avatar, dt) {
    const p = this.player;
    const av = avatar.root;
    av.position.copy(w3(p.x, p.y));
    let diff = p.face - av.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    av.rotation.y += diff * Math.min(1, dt * 12);
    avatar.update(dt, p.moving, Mood.gait());
  },

  /** 3인칭 카메라: 아이 뒤 위쪽에서 따라가고, 사이를 가리는 물체는 반투명 */
  followCamera(dt) {
    const cam = this.three.camera;
    const target = w3(this.player.x, this.player.y, 2.2);
    const shape = this.camShape ? this.camShape() : { dist: CAM_DIST, height: CAM_HEIGHT, look: 2.2 };
    const want = new THREE.Vector3(target.x + Math.sin(this.yaw) * shape.dist, shape.height, target.z + Math.cos(this.yaw) * shape.dist);
    if (dt >= 1) cam.position.copy(want);
    else cam.position.lerp(want, Math.min(1, dt * 6));
    cam.lookAt(target.x, shape.look, target.z);
    if (this.sun) {
      this.sun.position.copy(target).add(this.sunOffset);
      this.sun.target.position.copy(target);
    }
    if (!this.fadeMeshes) return;
    // 머리(2.2)와 발치(0.4) 두 줄로 본다: 낮은 벽은 머리 줄만으로는 안 잡힌다
    const rays = [target, w3(this.player.x, this.player.y, 0.4)].map((pt) => {
      const d = pt.clone().sub(cam.position);
      return { ray: new THREE.Ray(cam.position.clone(), d.clone().normalize()), len: d.length() };
    });
    const hitPoint = new THREE.Vector3();
    for (const m of this.fadeMeshes) {
      if (!m.userData.box) m.userData.box = new THREE.Box3().setFromObject(m);
      const blocks = rays.some(({ ray, len }) => ray.intersectBox(m.userData.box, hitPoint) && hitPoint.distanceTo(cam.position) < len);
      for (const mat of m.userData.fadeMats) {
        mat.opacity = blocks ? 0.18 : 1;
        mat.depthWrite = !blocks;
      }
    }
  },

  hudOf(x, y, h) {
    return World3D.toHud(w3(x, y, h), this.three.camera);
  },

  onPause() {
    this.joy = null;
    this.camDrag = null;
  },

  // ───────── 입력: 조이스틱 안에서 시작하면 이동, 밖이면 시점 돌리기(짧게 누르면 onTap) ─────────
  onDown(p) {
    if (this.mode !== 'walk') return;
    if (!this.joy && Math.hypot(p.x - JOY.x, p.y - JOY.y) <= JOY.r + 20) {
      this.joy = { id: p.id, dx: 0, dy: 0 };
      this.onMove(p);
      return;
    }
    if (!this.camDrag) this.camDrag = { id: p.id, x: p.x, sx: p.x, sy: p.y, moved: 0 };
  },
  onMove(p) {
    if (this.joy && p.id === this.joy.id) {
      let dx = p.x - JOY.x;
      let dy = p.y - JOY.y;
      const len = Math.hypot(dx, dy);
      if (len > JOY.r) {
        dx = (dx / len) * JOY.r;
        dy = (dy / len) * JOY.r;
      }
      this.joy.dx = dx;
      this.joy.dy = dy;
      return;
    }
    if (this.camDrag && p.id === this.camDrag.id) {
      const dx = p.x - this.camDrag.x;
      this.camDrag.x = p.x;
      this.camDrag.moved = Math.max(this.camDrag.moved, Math.hypot(p.x - this.camDrag.sx, p.y - this.camDrag.sy));
      this.yaw -= dx * 0.008;
    }
  },
  onUp(p) {
    if (this.joy && p.id === this.joy.id) {
      this.joy = null;
      return;
    }
    if (this.camDrag && p.id === this.camDrag.id) {
      const tap = this.camDrag.moved < 14;
      this.camDrag = null;
      if (tap && this.onTap) this.onTap(p);
    }
  },

  drawJoystick() {
    const on = !!this.joy;
    D.circle(JOY.x, JOY.y, JOY.r, on ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.3)', 'rgba(43,45,66,0.6)', 4);
    for (const [ax, ay, ch] of [[0, -1, '▲'], [0, 1, '▼'], [-1, 0, '◀'], [1, 0, '▶']]) {
      D.text(ch, JOY.x + ax * (JOY.r - 26), JOY.y + ay * (JOY.r - 26), { size: 26, color: 'rgba(43,45,66,0.55)' });
    }
    const kx = JOY.x + (this.joy ? this.joy.dx : 0);
    const ky = JOY.y + (this.joy ? this.joy.dy : 0);
    D.circle(kx, ky + 4, JOY.knob, 'rgba(0,0,0,0.18)');
    D.circle(kx, ky, JOY.knob, on ? '#ffd166' : '#ffffff', '#2b2d42', 4);
  },

  /** 바닥 발자국 점선 (InstancedMesh 하나) */
  footprints(pts, color) {
    const spots = [];
    let carry = 0;
    let n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1) continue;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      for (let d = carry; d < len; d += 46) {
        const side = n++ % 2 ? 1 : -1;
        spots.push([x1 + ux * d - uy * 9 * side, y1 + uy * d + ux * 9 * side, Math.atan2(ux, uy)]);
        carry = d + 46 - len;
      }
    }
    const geo = new THREE.CircleGeometry(0.4, 10);
    geo.scale(0.7, 1, 1);
    const inst = new THREE.InstancedMesh(geo, World3D.basic(color, { transparent: true, opacity: 0.85 }), Math.max(1, spots.length));
    inst.count = spots.length;
    const o = new THREE.Object3D();
    spots.forEach(([x, y, a], i) => {
      o.position.copy(w3(x, y, 0.06));
      o.rotation.set(-Math.PI / 2, 0, a);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    return inst;
  },
};
