'use strict';
/*
 * 3D 공통 기반: WebGL 렌더러(화면 전체), 재질 캐시, 화면 좌표 변환, 광선 판정, 장면 정리.
 * 각 장면은 this.three = { scene, camera }를 가지면 게임 루프가 그려 준다.
 * 판정·HUD 좌표는 논리 1280×720이고, 3D 캔버스는 레터박스 없이 화면 전체를 채운다.
 */
const World3D = {
  ok: false,
  renderer: null,
  matCache: new Map(),
  gradientMap: null,

  init() {
    const canvas = document.getElementById('gl');
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch (e) {
      this.ok = false;
      return false;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // 카툰 느낌의 3단 명암
    const g = new Uint8Array([90, 170, 255]);
    this.gradientMap = new THREE.DataTexture(g, 3, 1, THREE.RedFormat);
    this.gradientMap.minFilter = THREE.NearestFilter;
    this.gradientMap.magFilter = THREE.NearestFilter;
    this.gradientMap.needsUpdate = true;
    this.ok = true;
    this.resize();
    return true;
  },

  resize() {
    if (!this.renderer) return;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  },

  /** 색 하나짜리 카툰 재질 (캐시해서 함께 쓴다) */
  mat(color, opts = {}) {
    const key = color + JSON.stringify(opts);
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial({ color, gradientMap: this.gradientMap, ...opts });
      m.userData.cached = true;
      this.matCache.set(key, m);
    }
    return m;
  },
  /** 빛을 받지 않는 재질 (신호등 불빛, 하늘 등) */
  basic(color, opts = {}) {
    const key = 'basic' + color + JSON.stringify(opts);
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, ...opts });
      m.userData.cached = true;
      this.matCache.set(key, m);
    }
    return m;
  },

  mesh(geo, material, { x = 0, y = 0, z = 0, cast = true, receive = false } = {}) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  },

  /**
   * 움직이지 않는 물체 묶음을 물체 하나로 굽는다 (그리기 횟수를 줄인다). 색은 꼭짓점 색으로 옮긴다.
   * 묶음은 아직 장면에 넣지 않은 것이어야 하고, 글자·그림 재질은 쓸 수 없다
   */
  bake(group) {
    group.updateMatrixWorld(true);
    const pos = [];
    const nor = [];
    const col = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      const c = o.material.color;
      for (let i = 0; i < p.length; i += 3) {
        pos.push(p[i], p[i + 1], p[i + 2]);
        nor.push(n[i], n[i + 1], n[i + 2]);
        col.push(c.r, c.g, c.b);
      }
      g.dispose();
      o.geometry.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return this.mesh(geo, this.mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), { receive: false });
  },

  /**
   * 여러 자세를 한 물체로 굽는다: 첫 자세가 기본, 나머지는 모프(morphTargetInfluences)로 섞는다.
   * 팔다리가 움직여도 한 번에 그린다. poses = 자세를 잡는 함수들
   */
  bakePoses(group, poses) {
    const shots = poses.map((set) => {
      set();
      group.updateMatrixWorld(true);
      const pos = [];
      const nor = [];
      const col = [];
      group.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        for (const v of g.attributes.position.array) pos.push(v);
        for (const v of g.attributes.normal.array) nor.push(v);
        const c = o.material.color;
        for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
        g.dispose();
      });
      return { pos, nor, col };
    });
    group.traverse((o) => o.geometry && o.geometry.dispose());
    const [base, ...rest] = shots;
    const geo = new THREE.BufferGeometry();
    const attr = (a) => new THREE.Float32BufferAttribute(a, 3);
    geo.setAttribute('position', attr(base.pos));
    geo.setAttribute('normal', attr(base.nor));
    geo.setAttribute('color', attr(base.col));
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = rest.map((s) => attr(s.pos.map((v, i) => v - base.pos[i])));
    geo.morphAttributes.normal = rest.map((s) => attr(s.nor.map((v, i) => v - base.nor[i])));
    return this.mesh(geo, this.mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), { cast: false, receive: false });
  },

  /** 기본 조명: 하늘빛 + 해 (그림자) */
  addLights(scene, { sun = [8, 14, 6], shadowSize = 14, intensity = 1.6 } = {}) {
    scene.add(new THREE.HemisphereLight(0xfff6e6, 0xb9a88f, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, intensity);
    d.position.set(...sun);
    d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    const c = d.shadow.camera;
    c.left = -shadowSize;
    c.right = shadowSize;
    c.top = shadowSize;
    c.bottom = -shadowSize;
    c.near = 0.5;
    c.far = 80;
    d.shadow.bias = -0.0008;
    scene.add(d);
    scene.add(d.target);
    return d;
  },

  /** 글자를 그린 텍스처 (이름표·표지판) */
  textTexture(text, { w = 512, h = 128, size = 64, color = '#2b2d42', bg = null, outline = '#ffffff', radius = 28, full = false } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    if (bg && full) {
      x.fillStyle = bg; // 판 전체를 칠한다 (불투명한 상자에 붙일 때 모서리가 검게 남지 않게)
      x.fillRect(0, 0, w, h);
    } else if (bg) {
      x.fillStyle = bg;
      x.beginPath();
      x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, radius) : x.rect(4, 4, w - 8, h - 8);
      x.fill();
    }
    x.font = `800 ${size}px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (outline) {
      x.lineJoin = 'round';
      x.lineWidth = size / 5;
      x.strokeStyle = outline;
      x.strokeText(text, w / 2, h / 2 + 4);
    }
    x.fillStyle = color;
    x.fillText(text, w / 2, h / 2 + 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  },

  /** 늘 카메라를 보는 이름표 */
  label(text, width, opts = {}) {
    const tex = this.textTexture(text, opts);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const h = width * ((opts.h || 128) / (opts.w || 512));
    s.scale.set(width, h, 1);
    return s;
  },

  /** 가장자리가 부드러운 흰 점 (눈송이) */
  dotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 4, 16, 16, 15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  },
  /** 이모지 그림 카드 (공원 친구 등) */
  emojiSprite(emoji, size) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d');
    x.font = `190px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(emoji, 128, 140);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
    s.scale.set(size, size, 1);
    return s;
  },

  /** 3D 위치 → 논리 HUD 좌표. 카메라 뒤면 null */
  toHud(v3, camera) {
    const v = v3.clone().project(camera);
    if (v.z > 1) return null;
    const cx = ((v.x + 1) / 2) * window.innerWidth;
    const cy = ((1 - v.y) / 2) * window.innerHeight;
    return { x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale };
  },

  /** 물체의 화면 범위(논리 좌표 상자) */
  hudRect(object, camera, pad = 0) {
    const box = new THREE.Box3().setFromObject(object);
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = this.toHud(new THREE.Vector3(x, y, z), camera);
      if (!p) continue;
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
    }
    return { x: x1 - pad, y: y1 - pad, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 };
  },

  /** 포인터(p.cx, p.cy: 화면 px)에서 광선을 쏘아 맞은 첫 물체 */
  pick(p, camera, objects) {
    const ndc = new THREE.Vector2((p.cx / window.innerWidth) * 2 - 1, -(p.cy / window.innerHeight) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObjects(objects, true)[0];
    return hit ? hit.object : null;
  },

  render(three) {
    if (!this.ok || !three) return;
    const aspect = window.innerWidth / window.innerHeight;
    if (three.camera.aspect !== aspect) {
      three.camera.aspect = aspect;
      three.camera.updateProjectionMatrix();
    }
    this.renderer.render(three.scene, three.camera);
  },

  /**
   * 작은 그림 한 장 찍기 (코디 카드). 본 화면을 그리기 직전에 부른다: 같은 캔버스 구석에 그려 복사하고, 곧 본 화면이 덮는다.
   * w·h는 결과 그림의 px
   */
  snapshot(scene, camera, w, h) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    if (!this.ok) return out;
    const R = this.renderer;
    const pr = R.getPixelRatio();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    R.setViewport(0, 0, w / pr, h / pr);
    R.setScissor(0, 0, w / pr, h / pr);
    R.setScissorTest(true);
    R.render(scene, camera);
    out.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h);
    R.setScissorTest(false);
    R.setViewport(0, 0, window.innerWidth, window.innerHeight);
    return out;
  },

  /** 장면을 떠날 때 GPU 자원 정리 (캐시 재질은 남김) */
  dispose(three) {
    if (!three) return;
    three.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (m.userData && m.userData.cached) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  },
};
