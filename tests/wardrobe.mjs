// 코디: 새 옷·머리·모자 카드, 색 바꾸기, 모자와 머리가 겹치지 않는지(머리 중심 거리로 계산 + 모든 조합 그림).
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/wardrobe.mjs --url http://localhost:3100 --out test-results/wardrobe
// PHONE=1이면 휴대폰(터치)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(90);
}
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), G.save.day = 2, G.save.owned = Object.entries(Wardrobe.ITEMS).flatMap(([c, l]) => l.filter(i => i.price && i.id !== 'hanbok').map(i => c + ':' + i.id)), goto('PREP'), true)");
  await tap(t, 'note-open');
  await sleep(200);
  await tap(t, 'note-close');
  await t.waitFor("G.scene.step === 'dress'");
  for (const cat of ['hair', 'headwear', 'face', 'top', 'bottom', 'shoes', 'bag']) {
    await t.step(cat, async () => {
      await tap(t, 'tab-' + cat);
      await t.waitFor(`Wardrobe.ownedItems('${cat}').every(i => i.id === 'none' || DressCard.get('${cat}', i.id))`, { timeout: 15000 });
      await sleep(150);
      await t.check('카드가 화면 안, 서로 겹치지 않음', `(() => { const bs = G.buttons.filter(b => /^(item|haircolor|color|dress|tab|closet)-/.test(b.key)); return bs.length >= Math.min(15, Wardrobe.ownedItems('${cat}').length) + 8 && bs.every((a, i) => a.x >= 530 && a.x + a.w <= 1280 && a.y + a.h <= 720 && bs.every((b, j) => i === j || !U.overlap(a, b))); })()`);
      await t.shot(tag + cat, cat);
      const ids = await t.js(`Wardrobe.ownedItems('${cat}').map(i => i.id)`);
      const bad = [];
      for (const id of ids) {
        while (await t.js("G.buttons.some(b => b.key === 'closet-prev' && !b.disabled)") && ids.indexOf(id) === 0) await tap(t, 'closet-prev');
        if (!(await t.js(`G.buttons.some(b => b.key === 'item-${cat}-${id}')`))) {
          await tap(t, 'closet-next');
          await t.shot(`${tag}${cat}-2`, '다음 쪽');
        }
        await tap(t, `item-${cat}-${id}`);
        if (!(await t.js(`G.save.avatar.look.${cat} === '${id}'`))) bad.push(id);
      }
      await t.check(`모두 눌러 입어짐 ${bad}`, String(bad.length === 0));
    });
  }
  await t.step('색과 잠금', async () => {
    await tap(t, 'tab-top');
    await tap(t, 'item-top-hoodie');
    await tap(t, 'color-4');
    await t.check('색이 바뀜', "G.save.avatar.look.topColor === Wardrobe.COLORS[4] && Wardrobe.colorOf(G.save.avatar.look, 'top') === Wardrobe.COLORS[4]");
    await tap(t, 'item-top-stripe');
    await t.check('다른 옷은 원래 색부터', "G.save.avatar.look.topColor === 'auto'");
    await t.check('안 산 한복은 옷장에 없음', "!G.buttons.some(b => b.key === 'item-top-hanbok')");
    await t.check('기본 30개 + 편의점 50개', "(() => { const all = Object.values(Wardrobe.ITEMS).flat().filter(i => i.id !== 'none'); return all.filter(i => !i.price).length === 30 && all.filter(i => i.price).length === 50 && DECO_TABS.flatMap(x => x.items).length === 50; })()");
    await t.check('100일 모두 기본 아이템으로 추천 코디를 입을 수 있음', "(() => { const free = c => Wardrobe.ITEMS[c].filter(i => !i.price).map(i => i.id); for (let d = 1; d <= 100; d++) if (!free('top').some(top => free('shoes').some(shoes => Wardrobe.matches(d, { top, shoes })))) return false; return true; })()");
    await t.check('처음 모습은 모두 기본 아이템', "Object.keys(Wardrobe.ITEMS).every(c => !Wardrobe.item(c, Wardrobe.DEFAULT_LOOK[c]).price)");
    await t.check('높은 운동화는 추천 운동화로 봄', "Wardrobe.matches(2, { top: 'hoodie', shoes: 'high' })");
    await t.check('예전 저장: 별 45개 → 45점, 별로 연 것과 입은 것은 산 것', "(() => { const s = Store.clean({ day: 3, totalStars: 45, points: 20, unlockedItems: ['crown'], avatar: { look: { top: 'dress', headwear: 'cat' } } }); const o = s.owned.sort().join(); return s.points === 65 && o === 'bag:rainbow,face:heart,headwear:cat,headwear:crown,shoes:glitter,top:dress' && Store.clean(JSON.parse(JSON.stringify(s))).points === 65; })()");
    await t.check('예전 저장에 없던 색은 원래 색', "(() => { const s = Store.clean({ day: 3, avatar: { look: { hair: 'bob', top: 'dress' } } }); return s.avatar.look.topColor === 'auto' && s.avatar.look.top === 'dress'; })()");
  });
  await t.step('모자와 머리 조합', async () => {
    // 덮는 모자를 쓴 10가지 머리: 귀보다 위(중심 위 0.28부터)의 머리카락은 모두 모자 아래에 있어야 한다
    const bad = await t.js(`(() => {
      const bad = [];
      const v = new THREE.Vector3();
      for (const top of ['heart', 'raincoat']) for (const h of Wardrobe.ITEMS.hair) for (const w of Wardrobe.ITEMS.headwear) {
        const hood = top === 'raincoat' && w.id === 'none';
        if (!w.cover && !hood) continue;
        const head = buildAvatar({ ...Wardrobe.DEFAULT_LOOK, top, hair: h.id, hairColor: '#123456', headwear: w.id }).head;
        head.updateMatrixWorld(true);
        const inv = head.matrixWorld.clone().invert();
        const hairMat = World3D.mat('#123456', { side: THREE.DoubleSide });
        const hats = [], hair = [];
        head.traverse(o => { if (o.isMesh) (o.material === hairMat ? hair : hats).push(o); });
        // 머리카락의 점마다 곧장 위에 모자가 있어야 한다 (없으면 모자 위로 나온 것)
        const rc = new THREE.Raycaster();
        let out = 0;
        for (const m of hair) {
          const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            const local = v.clone().applyMatrix4(inv);
            if (local.y < 0.28) continue;
            rc.set(new THREE.Vector3(v.x, v.y + 5, v.z), new THREE.Vector3(0, -1, 0)); // 위에서 내려다보면 모자가 먼저
            const hit = rc.intersectObjects(hats, false)[0];
            if (!hit || hit.distance > 5) out++;
          }
        }
        if (out) bad.push(top + '/' + h.id + '/' + w.id + ':' + out);
      }
      return bad;
    })()`);
    await t.check(`모자 위로 나온 머리 없음 ${bad.join(' ')}`, String(bad.length === 0));
    if (PHONE) return;
    for (const [name, side] of [['front', -0.5], ['back', 2.6]]) {
      const url = await t.js(`(() => {
        const H = Wardrobe.ITEMS.hair, W2 = [...Wardrobe.ITEMS.headwear.map(w => [w.id, 'heart']), ['none', 'raincoat']];
        const cw = 110, ch = 110, c = document.createElement('canvas');
        c.width = cw * W2.length; c.height = ch * H.length;
        const x = c.getContext('2d');
        H.forEach((h, r) => W2.forEach(([w, top], k) => {
          const s = new THREE.Scene(); s.background = new THREE.Color('#ffffff');
          World3D.addLights(s, { sun: [3, 6, 8], intensity: 1.3 }).castShadow = false;
          const a = buildAvatar({ ...Wardrobe.DEFAULT_LOOK, hair: h.id, hairColor: '#7a4a2a', headwear: w, top, bag: null }); a.root.rotation.y = ${side}; s.add(a.root);
          const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50); cam.position.set(0, 2.9, 5.2); cam.lookAt(0, 2.1, 0);
          x.drawImage(World3D.snapshot(s, cam, cw, ch), k * cw, r * ch);
          World3D.dispose({ scene: s });
        }));
        document.body.insertAdjacentHTML('beforeend', '<img id="combo" style="position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#fff;z-index:9999">');
        document.getElementById('combo').src = c.toDataURL();
        return c.width + 'x' + c.height;
      })()`);
      await t.setDevice('1660x1110');
      await sleep(500);
      await t.shot('combo-' + name, url);
      await t.js("(document.getElementById('combo').remove(), true)");
    }
  });
};
