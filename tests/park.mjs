// 편의점 뒤 큰 놀이터, 등교 시계, 우산, 눈 오는 날. 걷기 시험이라 단독으로 돌린다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/park.mjs --url http://localhost:3100 --out test-results/park
// ONLY=rides|friends|play|wait|time|weather 하나만, PHONE=1이면 휴대폰(조이스틱을 터치로 민다).
import { standOn } from './spot-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE, PART, DAY } = process.env; // PART=1|2: rides를 반씩
const P = 'G.scene.player';
const want = (n) => !ONLY || ONLY === n;
const DIR = { up: ['ArrowUp', 0, -105], down: ['ArrowDown', 0, 105], left: ['ArrowLeft', -105, 0], right: ['ArrowRight', 105, 0] };
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const scr = (x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
  const press = async (x, y) => {
    const p = await scr(x, y);
    if (PHONE) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
  };
  const walk = async (dir, cond, timeout = 5000) => {
    const [code, dx, dy] = DIR[dir];
    const touch = (type, p) => t.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
    if (PHONE) {
      await touch('touchStart', await scr(175, 535));
      await touch('touchMove', await scr(175 + dx, 535 + dy));
    } else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code });
    try { await t.waitFor(cond, { timeout, interval: 20 }); } finally {
      if (PHONE) await touch('touchEnd');
      else await t.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code });
    }
  };
  const open = async (day, arg = '') => {
    await t.js(`(G.save.day = ${day}, goto('COMMUTE'${arg}), G.scene.mode === 'leave' && G.scene.endLeave(), true)`);
    await sleep(300);
  };
  const at = async (x, y) => {
    await t.js(`(Object.assign(${P}, { x: ${x}, y: ${y} }), G.scene.buddy = { x: ${x + 40}, y: ${y} }, G.scene.followCamera(1), true)`);
    await sleep(150);
  };
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.clock.hurry)", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  if (want('rides')) {
    await t.step('큰 놀이터 들어가기', async () => {
      await open(1);
      const bad = await t.js(`(() => { const s = G.scene, bad = [], all = { ...Object.fromEntries(Object.keys(RIDES).map(id => [id, RIDES[id].spot])), store: STORE_SPOT }; const ids = Object.keys(all);
        for (const id of ids) { const c = all[id]; if (s.isBlocked(footBox(c.x, c.y))) bad.push(id + ' 동그라미 막힘'); if (RIDES[id] && !PLAYGROUNDS.some(P => c.x - SPOT_R > P.x && c.x + SPOT_R < P.x + P.w && c.y - SPOT_R > P.y && c.y + SPOT_R < P.y + P.h)) bad.push(id + ' 놀이터 밖');
          for (const o of ids) if (o > id && Math.hypot(c.x - all[o].x, c.y - all[o].y) < 90) bad.push(id + '~' + o + ' 가까움');
          for (const k of ['exit', 'off']) { const e = (RIDES[id] || {})[k]; if (!e) continue; if (s.isBlocked(footBox(e.x, e.y))) bad.push(id + k + ' 막힘'); if (s.spotAt(e.x, e.y)) bad.push(id + k + '→' + s.spotAt(e.x, e.y)); } }
        return bad; })()`);
      await t.check('동그라미 사이가 넓고, 내리는 자리가 막히지 않음 ' + bad.join(), String(!bad.length));
      await at(1560, 1062);
      await t.shot(tag + 'enter', '큰길에서 들어가는 길');
      await walk('down', `${P}.y > 1390`, 8000);
      await t.check('큰 놀이터 안내', 'G.scene.invited.big && (G.scene.buddySay || {}).text === LINES.ride.inviteBig');
      await t.shot(tag + 'park', '큰 놀이터');
    });
    const ids = ['slideBig', 'slideTall', 'slideSpiral', 'swingA', 'swingB', 'seesawA', 'seesawB', 'spin', 'gym', 'sand'];
    for (const [n, id] of ids.entries()) {
      if (PART && (n < 4 ? '1' : '2') !== PART) continue;
      await t.step(id, async () => {
        const R = await t.js(`RIDES['${id}']`);
        if (id === 'swingA' || id === 'sand') {
          // 동그라미를 가로질러 지나가기만 한다
          await at(R.spot.x + 90, R.spot.y + 4);
          await walk('left', `${P}.x < ${R.spot.x - 60} || G.scene.mode === 'ride'`);
          await t.check(`${id}: 지나가기만 하면 안 탐`, "G.scene.mode === 'walk'");
          await at(R.spot.x + 42, R.spot.y + 4);
          await sleep(900);
          await t.check(`${id}: 동그라미 바로 옆에 서 있어도 안 탐`, "G.scene.mode === 'walk'");
        }
        await standOn(t, id, walk);
        await t.waitFor("G.scene.mode === 'ride'", { timeout: 4000 });
        await t.check(`${id}: 동그라미 안에 서면 탐`, `G.scene.ride.id === '${id}'`);
        const marks = R.kind === 'slide' ? [1, 1 + R.climb + R.go * 0.35, ...(R.spiral ? [1 + R.climb + R.go * 0.55, 1 + R.climb + R.go * 0.68] : []), 1 + R.climb + R.go * 0.8] : R.kind === 'gym' ? [1.2, 3.2] : [R.time * 0.55];
        if (R.spiral) {
          // 내려오는 내내 아이 바로 밑에 홈통이 있고, 얼굴은 나아가는 쪽을 본다
          await t.js("(window.__sp = [], (() => { const s = G.scene, f = s.updateRide; let last = null; s.updateRide = function (dt) { f.call(this, dt); const r = this.ride, R = r && RIDES[r.id]; if (!r || r.t < 1 + R.climb + 0.2 || r.t > 1 + R.climb + R.go - 0.1) return; const p = this.avatar.root.position.clone(); const m = []; this.three.scene.traverse(o => { if (o.isMesh) m.push(o); }); let under = false; this.avatar.root.visible = false; const ray = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + 1.6, p.z), new THREE.Vector3(0, -1, 0), 0, 1.6); const mine = new Set(); this.avatar.root.traverse(o => mine.add(o)); const hit = ray.intersectObjects(m.filter(o => !mine.has(o)), false)[0]; this.avatar.root.visible = true; under = !!hit; let ok = true; if (last) { const a = Math.atan2(p.x - last.x, p.z - last.z) - this.avatar.root.rotation.y; ok = Math.cos(a) > 0.8; } last = p; __sp.push([under, ok]); }; })(), true)");
        }
        for (let i = 0; i < marks.length; i++) {
          await t.waitFor(`!G.scene.ride || G.scene.ride.t > ${marks[i]}`, { timeout: 20000, interval: 10 });
          await t.shot(`${tag}${id}-${i}`, id);
        }
        await t.waitFor("G.scene.mode === 'walk'", { timeout: 20000 });
        if (R.spiral) {
          const r = await t.js('[__sp.length, __sp.filter(x => x[0]).length, __sp.filter(x => x[1]).length]');
          await t.check(`미끄럼틀 위로 내려오고 가는 쪽을 봄 (${r})`, String(r[0] > 10 && r[1] >= r[0] * 0.95 && r[2] >= r[0] * 0.95));
        }
        await t.check(`${id}: 내려서 걸을 수 있음`, `!G.scene.ride && !G.scene.isBlocked(footBox(${P}.x, ${P}.y))`);
      });
    }
  }
  if (want('friends')) {
    await t.step('친구 8명', async () => {
      await open(1);
      await at(1850, 1470);
      await sleep(600);
      await t.check('친구 10명', 'G.scene.kids.length === 10');
      await t.shot(tag + 'friends', '친구들');
      const calls = await t.js('World3D.renderer.info.render.calls');
      await t.check(`그리기 횟수 ${calls}`, String(calls > 50 && calls < 600));
      for (const i of [7, 0]) {
        const k = await t.js(`(() => { const v = new THREE.Vector3(); new THREE.Box3().setFromObject(G.scene.kids[${i}].sprite).getCenter(v); return World3D.toHud(v, G.scene.three.camera); })()`);
        await press(k.x, k.y);
        await sleep(250);
        await t.check(`친구 ${i}에게 인사`, `G.scene.helloT > 0 && G.scene.kids[${i}].sayT > 0 && G.scene.helloText === LINES.hi`);
        await t.check(`친구 ${i}의 대답`, `G.scene.kids[${i}].text === LINES.kids[${i}]`);
        await t.shot(tag + 'hi-' + i, '인사');
        await sleep(1500);
      }
    });
  }
  if (want('play')) {
    await t.step('친구들이 저마다 놀고 있음', async () => {
      for (const day of DAY ? [+DAY] : [1, 3, 6]) {
        await open(day);
        await at(1000, 1600); // 두 놀이터가 모두 가까운 곳
        // 15초 동안 친구마다 팔다리와 자리가 움직인 폭, 놀이기구와 겹친 적이 있는지를 잰다
        await t.js(`(window.__k = G.scene.kids.map(() => ({ leg: [9, -9], arm: [9, -9], pos: [], bad: 0 })), (() => { const s = G.scene, f = s.animatePlaygrounds; s.animatePlaygrounds = function (dt) { f.call(this, dt); this.kids.forEach((k, i) => { const r = __k[i]; for (const [n, v] of [['leg', k.legs[0].rotation.x * 1.4 + k.legs[1].rotation.x], ['arm', k.arms[0].rotation.x + k.arms[0].rotation.z]]) { r[n][0] = Math.min(r[n][0], v); r[n][1] = Math.max(r[n][1], v); } const p = new THREE.Vector3(); k.sprite.getWorldPosition(p); r.pos.push([p.x, p.y, p.z]); if (!k.ride && p.y < 0.1 && !(k.r && k.r.t < RIDES[KID_SLIDE].time) && Object.values(RIDES).some(R => R.walls.some(w => U.overlap(footBox(k.x, k.y), w)))) r.bad++; }); }; })(), true)`);
        for (let i = 0; i < 5; i++) {
          await sleep(3000);
          await t.shot(`${tag}play-${day}-${i}`, '노는 친구들');
        }
        const r = await t.js(`__k.map((k) => { const d = (n) => Math.max(...k.pos.map(p => p[n])) - Math.min(...k.pos.map(p => p[n])); return { limb: +Math.max(k.leg[1] - k.leg[0], k.arm[1] - k.arm[0]).toFixed(2), move: +Math.hypot(d(0), d(1), d(2)).toFixed(2), bad: k.bad }; })`);
        for (const [i, k] of r.entries()) await t.check(`${day}일 친구 ${i}: 팔다리 ${k.limb}, 자리 ${k.move}, 겹침 ${k.bad}`, String(k.limb > 0.3 && (k.move > 0.5 || i === 4 || i === 9) && !k.bad));
        const calls = await t.js('World3D.renderer.info.render.calls');
        await t.check(`${day}일 그리기 횟수 ${calls}`, String(calls > 50 && calls < 600));
      }
    });
  }
  if (want('wait')) {
    await t.step('아이가 미끄럼틀에 서면 친구가 기다려 줌', async () => {
      await open(1);
      await at(1600, 1560);
      await t.waitFor('G.scene.kids[7].r.t >= RIDES[KID_SLIDE].time && G.scene.kids[7].r.leg === 1', { timeout: 20000 });
      await standOn(t, 'slideBig', walk);
      await t.waitFor("G.scene.mode === 'ride' && G.scene.ride.t > 3", { timeout: 8000 });
      await t.check('친구는 옆에서 기다림', 'G.scene.kids[7].r.leg === 2 && G.scene.kids[7].r.d === 0');
      await t.shot(tag + 'wait', '기다리는 친구');
      await t.waitFor("G.scene.mode === 'walk'", { timeout: 9000 });
      await at(1600, 1620);
      await t.waitFor('G.scene.kids[7].r.t > 0.5 && G.scene.kids[7].r.t < 2', { timeout: 6000 });
    });
  }
  if (want('time')) {
    await t.step('등교 시계', async () => {
      await open(1);
      await t.check('아침을 거치지 않고 오면 8시 20분에서 시작', 'G.scene.clock >= 180 && G.scene.clock < 182');
      await t.js('(G.scene.clock = SCHOOL_TIME - HURRY_TIME - 0.3, true)');
      await t.waitFor('G.scene.hurried && (G.scene.buddySay || {}).text === LINES.clock.hurry', { timeout: 4000 });
      await t.shot(tag + 'hurry', '재촉');
      await standOn(t, 'swingA', walk);
      await t.waitFor("G.scene.mode === 'ride'", { timeout: 4000 });
      await t.js('(G.scene.clock = SCHOOL_TIME - 0.5, true)');
      await t.waitFor("G.scene.mode === 'done'", { timeout: 4000 });
      await t.check('시간이 다 되면 놀다가도 학교로, 점수는 그대로', '!G.scene.ride && G.dayLog.onTime === false && (G.scene.buddySay || {}).text === LINES.clock.late && G.hits === 0');
      await t.shot(tag + 'late', '조금 늦음');
      await t.waitFor("G.state === 'SCHOOL'", { timeout: 30000 });
      await open(2);
      const z = await t.js('MAIN_GATE_ZONE');
      await at(z.x + z.w / 2, z.y + z.h + 40);
      await walk('up', "G.scene.mode !== 'walk'", 8000);
      await t.check('제시간 도착', 'G.scene.mode === "done" && G.dayLog.onTime === true && (G.scene.buddySay || {}).text === LINES.clock.onTime');
      await open(1, ', { home: true }');
      await t.js("(G.scene.leaveGate('side'), true)");
      await sleep(500);
      await t.check('하교에는 시간제한 없음', 'G.scene.clock === 0');
    });
  }
  if (want('weather')) {
    await t.step('우산과 눈', async () => {
      await open(3);
      await sleep(400);
      await t.check('비 오는 날 우산을 씀', "Day.weather(3) === 'rain' && G.scene.umbrella.visible");
      await t.shot(tag + 'umbrella', '우산');
      await walk('up', `${P}.y < 1150`);
      await t.shot(tag + 'umbrella-walk', '우산 쓰고 걷기');
      await at(1810, 1600);
      await sleep(400);
      await t.shot(tag + 'rain-park', '비 오는 놀이터');
      await open(3, ', { home: true }');
      await t.js("(G.scene.leaveGate('main'), true)");
      await sleep(400);
      await t.check('하교 때도 우산', 'G.scene.umbrella.visible');
      await t.js("(G.save.day = 6, goto('PREP'), true)");
      await sleep(700);
      await t.shot(tag + 'snow-prep', '눈 오는 날 아침');
      await open(6);
      await sleep(700);
      await t.check('눈 오는 날: 우산 없음, 중간놀이는 체육관, 패딩 추천', "!G.scene.umbrella && !!G.scene.rain && Day.schedule(6).find(s => s.id === 'recess').place === 'gym' && Wardrobe.recommend(6).top[0] === 'padding'");
      await t.shot(tag + 'snow', '눈');
      await at(1620, 1700);
      await sleep(400);
      await t.shot(tag + 'snow-park', '눈 온 놀이터');
      await t.js("(G.save.day = 5, goto('HOMEWORK_NOTE'), true)");
      await sleep(500);
      await t.check('전날 종례에 눈 안내', 'G.scene.tip.say === LINES.hwSnow && Speech.has(LINES.hwSnow)');
    });
  }
};
