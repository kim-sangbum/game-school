// 동네를 오가는 사람들과 집 앞 친구: ONLY=load(그리기 횟수가 v1.20 이하)|road(벽·신호)|close(가까이 찍기)|greet(인사·비켜 가기·사진), PHONE=1
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
const want = (n) => !ONLY || ONLY === n;
// v1.20에서 잰 그리기 횟수 (등교, 1일·3일). 이보다 늘면 실패한다
const SPOTS = { 집앞: [400, 1280, 396, 424], 산책길: [620, 1640, 543, 560], 큰길: [700, 1062, 397, 408], 건널목A: [980, 1040, 458, 469], 건널목B: [1980, 1062, 441, 448], 집놀이터: [200, 1740, 437, 455], 큰놀이터: [1760, 1740, 471, 461] };
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three", { timeout: 20000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), true)");
  const open = async (day, home) => t.js(`(G.save.day = ${day}, goto('COMMUTE'${home ? ', { home: true }' : ''}), ${home ? "G.scene.leaveGate('side')" : 'G.scene.endLeave()'}, true)`);
  const at = async (x, y) => {
    await t.js(`(Object.assign(G.scene.player, { x: ${x}, y: ${y} }), G.scene.buddy = { x: ${x + 40}, y: ${y} }, G.scene.followCamera(1), true)`);
    await sleep(250);
  };
  if (want('load')) {
    for (const [d, day] of [1, 3].entries()) {
      await t.step(`${day}일: 그리기 횟수`, async () => {
        const ms = await t.js(`(() => { G.save.day = ${day}; const a = performance.now(); goto('COMMUTE'); return Math.round(performance.now() - a); })()`);
        await t.js('(G.scene.endLeave(), true)');
        await t.check(`만드는 시간 ${ms}ms`, String(ms < 600));
        for (const [n, [x, y, ...max]] of Object.entries(SPOTS)) {
          await at(x, y);
          const r = await t.js(`(() => { const s = G.scene; let most = 0, tri = 0; const c = []; for (let i = 0; i < 24; i++) { const a = performance.now(); for (let k = 0; k < 15; k++) s.update(1 / 30); c.push((performance.now() - a) / 15); World3D.render(s.three); most = Math.max(most, World3D.renderer.info.render.calls); tri = Math.max(tri, World3D.renderer.info.render.triangles); } return [most, tri, +c.sort((p, q) => p - q)[12].toFixed(2)]; })()`);
          await t.check(`${n}: ${r[0]}번 (v1.20 ${max[d]}번), 삼각형 ${Math.round(r[1] / 1000)}k, 계산 ${r[2]}ms`, String(r[0] <= max[d] && r[2] < 3));
        }
      });
    }
  }
  if (want('road')) {
    for (const home of [false, true]) {
      await t.step(home ? '하교: 벽과 신호' : '등교: 벽과 신호', async () => {
        await open(1, home);
        const r = await t.js(`(() => { const s = G.scene, bad = {}, cross = new Set(), far = {}; s.player.x = 60; s.player.y = 1760; for (const c of s.crosswalks) c.wait = null;
          for (let i = 0; i < 30 * 150; i++) { s.t += 1 / 30; s.updateWalkers(1 / 30); s.syncWalkers(1 / 30);
            for (const g of s.walkGroups) { if (g.rest > 0) continue; for (const f of g.who) { far[f.id] = Math.max(far[f.id] || 0, Math.hypot(f.x - g.pts[0][0], f.y - g.pts[0][1]));
              const b = footBox(f.x, f.y); if (f.x > 30 && f.x < CW - 30 && s.walls.some(w => U.overlap(b, w))) bad[f.id + ' 벽 ' + Math.round(f.x / 20) * 20 + ',' + Math.round(f.y / 20) * 20] = 1;
              if (f.y > 862 && f.y < 998) { const c = s.crosswalks.find(c => f.x > c.x && f.x < c.x + c.w); if (!c) bad[f.id + ' 횡단보도 밖'] = 1; else { cross.add(f.id); if (!s.isGreen(c)) bad[f.id + ' 빨간불'] = 1; } } } } }
          return { bad: Object.keys(bad), cross: [...cross], far: Object.values(far).every(v => v > 200) }; })()`);
        await t.check(`벽·빨간불에 걸린 적 없음 ${r.bad.join(' / ')}`, String(!r.bad.length));
        await t.check(`길을 건넌 사람 ${r.cross.join()}`, String(r.cross.length >= 3 && r.far));
        // 처음에는 아이가 올 때까지 빨간불이라, 모두 건널목 앞에서 기다린다
        await open(1, home);
        const w = await t.js(`(() => { const s = G.scene; s.player.x = 60; s.player.y = 1760; for (let i = 0; i < 30 * 40; i++) { s.t += 1 / 30; s.updateWalkers(1 / 30); } return s.walkGroups.filter(g => g.waiting && !g.moving).length; })()`);
        await t.check(`빨간불에 기다리는 무리 ${w}`, String(w >= 2));
      });
    }
  }
  if (want('close')) {
    await t.step('가까이에서 본 모습', async () => {
      for (const home of [false, true]) for (const day of [1, 3]) {
        await open(day, home);
        // 모두 한 줄로 세워 가까이에서 찍는다
        await t.js(`(() => { const s = G.scene; s.updateWalkers = () => {}; s.player.x = 700; s.player.y = 1180; let x = 575; for (const g of s.walkGroups) { Object.assign(g, { x, y: 1062, dx: 0.35, dy: 0.94, face: null, moving: true, step: 1.2, turn: true, off: 0, rest: 0 }); x += g.who.length > 1 ? 62 : 48; } s.followCamera = () => { s.three.camera.position.copy(w3(680, 1200, 3)); s.three.camera.lookAt(w3(680, 1062, 1.6)); }; s.parent.root.visible = false; s.avatar.root.visible = false; for (const b of s.buildingMeshes) b.visible = false; s.followCamera(1); })()`);
        await sleep(400);
        await t.shot(`close-${home ? 'home' : 'go'}-${day}`, '가까이');
      }
    });
  }
  if (want('greet')) {
    for (const [day, home] of [[1, false], [3, false], [6, false], [1, true], [3, true]]) {
      await t.step(`${day}일 ${home ? '하교' : '등교'}`, async () => {
        await open(day, home);
        await t.check('동네 사람 6명', 'G.scene.walkers.length === 6');
        for (const id of home ? ['aunt', 'dogMan', 'grandpa'] : ['mom', 'uncle', 'kidA', 'grandma']) {
          // 그 사람의 앞쪽 비스듬한 곳에 서서 본다
          await t.js(`(() => { const s = G.scene, f = s.walkers.find(w => w.id === '${id}'), g = s.walkGroups.find(g => g.who.includes(f)); if (['uncle', 'aunt'].includes('${id}')) { g.leg = g.pts.length - 2; g.d = ${id === 'aunt' ? 300 : 200}; s.placeGroup(g); } s.player.x = g.x + g.dx * 130 - g.dy * 60; s.player.y = g.y + g.dy * 130 + g.dx * 60; s.yaw = Math.atan2(s.player.x - g.x, s.player.y - g.y); s.followCamera(1); })()`);
          await sleep(350);
          await t.shot(`${tag}${home ? 'home' : 'go'}-${day}-${id}`, id);
          if (day !== 1) continue;
          const k = await t.js(`(() => { const f = G.scene.walkers.find(w => w.id === '${id}'), v = new THREE.Vector3(f.sprite.position.x, 1.5 * f.sprite.scale.y, f.sprite.position.z), q = World3D.toHud(v, G.scene.three.camera); return { x: view.ox + q.x * view.scale, y: view.oy + q.y * view.scale }; })()`);
          if (PHONE) await t.tapAt(k.x, k.y); else await t.clickAt(k.x, k.y);
          await sleep(500);
          await t.check(`${id}에게 인사하면 멈춰서 손을 흔듦`, `(() => { const f = G.scene.walkers.find(w => w.id === '${id}'); return f.sayT > 0 && G.scene.helloT > 0 && !G.scene.walkGroups.find(g => g.who.includes(f)).moving; })()`);
          await sleep(1700);
          await t.shot(`${tag}hi-${id}`, '인사');
        }
        if (day === 1 && !home) {
          const r = await t.js(`(() => { const s = G.scene, g = s.walkGroups[0]; g.leg = 0; g.d = 300; g.off = 0; s.placeGroup(g); for (const o of s.walkGroups) if (o !== g) o.rest = 99; for (const f of s.walkers) f.sayT = 0; s.player.x = g.x + 90; s.player.y = g.y; let min = 999, stop = 0; for (let i = 0; i < 200; i++) { s.t += 1 / 30; s.updateWalkers(1 / 30); s.syncWalkers(1 / 30); min = Math.min(min, Math.hypot(g.who[0].x - s.player.x, g.who[0].y - s.player.y)); if (!g.moving) stop++; } return [Math.round(min), stop, g.x > s.player.x + 60]; })()`);
          await t.check(`길을 막아도 비켜서 지나감 (가장 가까울 때 ${r[0]}px, 기다린 장면 ${r[1]})`, String(r[0] > 22 && r[2]));
        }
        await at(200, 1690);
        await t.shot(`${tag}yard-${day}-${home ? 'h' : 'g'}`, '집 앞 놀이터');
      });
    }
  }
};
