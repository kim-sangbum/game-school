'use strict';
/*
 * 꾸미기 아이템의 작은 그림: 실제로 입힌 아바타를 찍어 둔다 (옷장 PREP과 편의점 STORE가 함께 쓴다).
 * 한 번 찍은 것은 게임을 끌 때까지 남는다. 여러 장을 한꺼번에 찍으면 멈칫하므로 한 프레임에 하나씩(next) 찍는다.
 */
const DressCard = {
  W: 260,
  H: 128,
  // 갈래마다 [바라보는 높이, 보이는 세로 길이, 아이를 돌리는 각도]
  VIEWS: { hair: [2.02, 1.8, -1.15], headwear: [2.35, 1.75, -0.35], face: [2.04, 1.15, 0], top: [1.15, 1.7, -0.3], bottom: [0.72, 1.3, -0.3], shoes: [0.2, 0.62, -0.7], bag: [1.32, 1.15, Math.PI - 0.5] },
  cards: {},

  /** 머리 모양은 지금 머리색으로 찍는다 */
  key: (cat, id) => `${cat}-${id}${cat === 'hair' ? G.save.avatar.look.hairColor : ''}`,
  get(cat, id) {
    return this.cards[this.key(cat, id)];
  },
  /** 아직 없는 카드를 하나 찍는다. list: [{ cat, id }] */
  next(list) {
    const it = list.find((x) => x.id !== 'none' && !this.get(x.cat, x.id));
    if (!it) return;
    const look = { ...Wardrobe.DEFAULT_LOOK, hair: 'bob', hairColor: it.cat === 'hair' ? G.save.avatar.look.hairColor : '#7a4a2a', headwear: 'none', top: 'heart', bottom: 'jeans', bag: null, [it.cat]: it.id };
    const [y, tall, rot] = this.VIEWS[it.cat];
    this.cards[this.key(it.cat, it.id)] = this.shoot(look, y, tall, rot, this.W, this.H);
  },
  /** 내 캐릭터가 입어 본 온몸 모습. 가방은 뒤에서 본다 */
  tryOn(cat, id) {
    const look = { ...G.save.avatar.look, [cat]: id };
    const color = Wardrobe.COLOR_KEY[cat];
    if (color) look[color] = 'auto';
    if (cat === 'bottom' && Wardrobe.item('top', look.top).long) look.top = 'hoodie'; // 긴 옷은 하의를 가린다
    return this.shoot(look, 1.5, 3.3, cat === 'bag' ? Math.PI - 0.6 : -0.3, 420, 480, '#e7f5ff');
  },
  shoot(look, y, tall, rot, w, h, bg = '#ffffff') {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bg);
    World3D.addLights(scene, { sun: [3, 6, 8], intensity: 1.3 }).castShadow = false;
    const av = buildAvatar(look);
    av.root.rotation.y = rot;
    scene.add(av.root);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    const dist = tall / 2 / Math.tan((12 * Math.PI) / 180);
    cam.position.set(0, y + dist * 0.12, dist);
    cam.lookAt(0, y, 0);
    const out = World3D.snapshot(scene, cam, w, h);
    World3D.dispose({ scene });
    return out;
  },
};
