// 3·4교시 5과목을 실제 입력으로 끝까지 하는 도우미 (group-lessons.mjs와 phase1-3d-flow.mjs가 같이 쓴다).
// io = { tapButton(t, key), dragL(t, from, to) }. t.js()는 상태 읽기와 대기에만 쓴다.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function doSeq(t, io, { checks, tag }) {
  const key = (await t.js("G.scene.slot.game === 'music'")) ? 'bar-' : 'move-';
  const stars0 = await t.js('G.hits');
  const ready = () => t.waitFor("G.scene.seqMode === 'input'", { timeout: 20000 });
  if (checks) {
    await t.check(`${tag}: 문제 3개, 난이도에 맞는 길이`, 'G.scene.rounds.length === 3 && G.scene.rounds.every(r => r.length === G.scene.diff + 2)');
    await io.tapButton(t, key + '0');
    await t.check(`${tag}: 시범 중에는 눌러도 반응 없음`, "G.scene.seqMode === 'demo' && G.scene.mistakes === 0 && G.scene.filled === 0");
    await t.waitFor('G.scene.demoI >= 0 && G.scene.lit');
    await t.shot(`${tag}-demo`, `${tag} 시범`);
    for (let n = 1; n <= 2; n++) {
      await ready();
      await io.tapButton(t, key + (await t.js('(G.scene.rounds[0][0] + 1) % 5')));
      await t.check(`${tag}: ${n}번째 오답 → 점수 그대로, 시범 다시`, `G.hits === ${stars0} && G.scene.seqMode === 'demo' && G.scene.wrongStreak === ${n}`);
    }
    await ready();
    await t.check(`${tag}: 2번 틀리면 힌트`, "G.scene.msg.includes('반짝')");
    await t.waitFor('G.scene.seqHint(G.scene.rounds[0][0])');
    await t.shot(`${tag}-hint`, `${tag} 힌트`);
  }
  for (let r = 0; r < 3; r++) {
    await t.waitFor(`G.scene.ri === ${r} && G.scene.seqMode === 'input'`, { timeout: 20000 });
    for (const i of await t.js(`G.scene.rounds[${r}]`)) await io.tapButton(t, key + i);
    await t.check(`${tag}: ${r + 1}번 문제 맞힘 → 점수 +1`, `G.hits === ${stars0} + ${r + 1}`);
  }
  return 3;
}

async function doTidy(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  const n = await t.js('G.scene.foods.length');
  const item = (i) => t.js(`(() => { const f = G.scene.foods[${i}]; return { x: f.x + 60, y: f.y + 60 }; })()`);
  const basket = (i, op) => t.js(`(() => { const c = G.scene.cells.find(c => c.cat ${op} G.scene.foods[${i}].cat); return { x: c.x + c.w / 2, y: c.y + c.h / 2 }; })()`);
  if (checks) {
    await t.check(`${tag}: 물건·바구니 수`, 'G.scene.foods.length === [4, 6, 8][G.scene.diff - 1] && G.scene.cells.length === [2, 3, 3][G.scene.diff - 1]');
    for (let k = 1; k <= 2; k++) {
      await io.dragL(t, await item(0), await basket(0, '!=='));
      await t.check(`${tag}: 틀린 바구니 ${k}번 → 제자리, 점수 그대로`, `G.hits === ${stars0} && !G.scene.foods[0].placed && G.scene.foods[0].x === G.scene.foods[0].hx && G.scene.foods[0].wrong === ${k}`);
      await sleep(400);
    }
    await t.check(`${tag}: 2번 틀리면 힌트`, "G.scene.msg.includes('반짝')");
    await t.shot(`${tag}-hint`, `${tag} 힌트`);
  }
  for (let i = 0; i < n; i++) {
    if (checks && i === n - 1) await t.shot(`${tag}-almost`, `${tag} 거의 끝`);
    await io.dragL(t, await item(i), await basket(i, '==='));
    await t.check(`${tag}: ${i + 1}번째 물건 → 점수 +1`, `G.scene.foods[${i}].placed && G.hits === ${stars0} + ${i + 1}`);
  }
  return n;
}

async function doCare(t, io, { checks, tag }) {
  const before = await t.js('G.save.plantStage');
  const tapN = async (key) => {
    for (let n = 1; n <= 3; n++) {
      await t.waitFor(`G.scene.care.${key}.t === 0`);
      await io.tapButton(t, 'care-' + key);
      if (checks && n === 2) await t.shot(`${tag}-${key}`, `${tag} ${key}`);
    }
    await t.check(`${tag}: ${key} 3번`, `G.scene.care.${key}.n === 3`);
  };
  await tapN('pot');
  await sleep(900);
  await t.check(`${tag}: 화분만으로는 끝나지 않음`, "G.scene.phase === 'play' && G.scene.growT === 0");
  await tapN('ham');
  await t.waitFor('G.scene.growT > 0');
  await t.check(`${tag}: 화분 ${before} → 한 단계(최대 4)`, `G.save.plantStage === ${Math.min(4, before + 1)}`);
  await sleep(1000);
  await t.shot(`${tag}-grown`, `${tag} 자란 화분`);
  return 3;
}

/** 미술: 아무것도 안 하고 누르기 → 도구·색 고르기 → 칠하기 → 되돌리기 → 완성 (별 5개, 우리 작품) */
async function doArt(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  const works = await t.js('Gallery.all().length');
  const mode = await t.js('G.scene.game.mode');
  if (checks) {
    await io.tapButton(t, 'paint-done');
    await t.check(`${tag}: 안 칠하면 끝나지 않음`, "G.scene.phase === 'play' && G.scene.msg === LINES.art.empty");
    await t.shot(`${tag}-blank`, `${tag} 시작`);
  }
  if (mode === 'mirror') {
    await io.dragL(t, { x: 250, y: 300 }, { x: 400, y: 400 });
    await t.check(`${tag}: 왼쪽 반은 칠해지지 않음`, 'Paint.touched === 0 && G.scene.msg === LINES.art.left');
  }
  for (const [i, tool] of ['pen', 'crayon', 'brush', 'rainbow'].entries()) {
    await io.tapButton(t, 'tool-' + tool);
    if (tool !== 'rainbow') await io.tapButton(t, 'color-' + [4, 9, 12][i]);
    await io.dragL(t, { x: 620, y: 180 + i * 90 }, { x: 940, y: 210 + i * 90 });
    if (checks) await t.check(`${tag}: ${tool} 선이 그려짐`, `Paint.touched === ${i + 1} && Paint.cx.getImageData(${Math.round((780 - 150) / 0.85)}, ${Math.round((195 + i * 90 - 106) / 0.85)}, 1, 1).data[3] > ${tool === 'crayon' ? -1 : 200}`);
  }
  await io.tapButton(t, 'tool-fill');
  await io.tapButton(t, 'color-7');
  await io.dragL(t, { x: 960, y: 125 }, { x: 960, y: 125 }, { steps: 1 });
  await io.tapButton(t, 'tool-stamp');
  await io.tapButton(t, 'stamp-5');
  await io.dragL(t, { x: 880, y: 500 }, { x: 880, y: 500 }, { steps: 1 });
  await t.check(`${tag}: 채우기·도장`, "Paint.touched === 6 && Paint.cx.getImageData(953, 22, 1, 1).data[3] === 255");
  await io.tapButton(t, 'paint-undo');
  await t.check(`${tag}: 되돌리기`, 'Paint.touched === 5');
  await io.tapButton(t, 'tool-eraser');
  await io.dragL(t, { x: 700, y: 560 }, { x: 800, y: 560 });
  if (checks) await t.shot(`${tag}-painted`, `${tag} 칠한 뒤`);
  await io.tapButton(t, 'paint-done');
  await t.check(`${tag}: 점수 +5, 우리 작품에 걸림`, `G.hits === ${stars0} + 5 && Gallery.all().length === ${Math.min(24, works + 1)} && Gallery.all().slice(-1)[0].title === G.scene.game.page.name`);
  return 5;
}

/** 특별한 날: 고르기 (입학식·과학·안전) */
async function doSpecialQuiz(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  for (let i = 0; i < 5; i++) {
    await t.waitFor(`G.scene.qi === ${i} && !G.scene.solved`);
    const a = await t.js('G.scene.quiz[G.scene.qi].answer');
    if (checks && i === 0) {
      for (let k = 0; k < 2; k++) {
        await io.tapButton(t, 'opt-' + ((a + 1) % 3));
        await sleep(400);
      }
      await t.check(`${tag}: 오답 2번 → 점수 그대로 + 힌트`, `G.hits === ${stars0} && G.scene.wrongStreak === 2 && G.scene.msg === LINES.hint`);
    }
    if (checks && i < 2) await t.shot(`${tag}-q${i + 1}`, `${tag} ${i + 1}번`);
    await io.tapButton(t, 'opt-' + a);
    await t.check(`${tag}: ${i + 1}번 정답 → 점수 +1, 설명 음성`, `G.scene.solved && G.hits === ${stars0} + ${i + 1} && Speech.has(G.scene.quiz[${i}].tip) && Speech.has(G.scene.quiz[${i}].ask)`);
    if (checks && i === 0) await t.shot(`${tag}-solved`, `${tag} 정답`);
    await io.tapButton(t, 'quiz-next');
  }
  return 5;
}
/** 특별한 날: 톡톡 누르기 (생일 촛불·보물찾기·박) */
async function doSpots(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  const spots = await t.js('G.scene.spots');
  if (checks) await t.shot(`${tag}-start`, `${tag} 시작`);
  const order = spots.map((s, i) => i).sort((a, b) => !!spots[a].prize - !!spots[b].prize); // 빈 나무부터
  let stars = 0;
  for (const i of order) {
    for (let n = 0; n < spots[i].need; n++) await io.clickL(t, spots[i].x, spots[i].y);
    if (spots[i].prize) stars++;
    await t.check(`${tag}: ${i + 1}번 ${spots[i].prize ? '→ 점수 +1' : '빈 나무 → 점수 그대로'}`, `G.scene.spots[${i}].hits === ${spots[i].need} && G.hits === ${stars0} + ${stars}`);
    if (checks && stars === 2 && spots[i].prize) await t.shot(`${tag}-mid`, `${tag} 중간`);
  }
  await sleep(700);
  if (checks) await t.shot(`${tag}-all`, `${tag} 모두 끝`);
  return stars;
}
/** 특별한 날: 풍선·물놀이 장난감 잡기 (30초) */
async function doCatch(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  let shot = !checks;
  while (await t.js("G.scene.phase === 'play'")) {
    const b = await t.js('(() => { const b = (G.scene.balls || []).filter(b => b.x > 80 && b.x < 1150 && b.y > 180 && b.y < 570)[0]; return b ? { x: b.x + b.vx * 0.05, y: b.y + b.vy * 0.05, n: G.scene.caught } : null; })()');
    if (!b) {
      await sleep(60);
      continue;
    }
    if (!shot && b.n >= 2) {
      shot = true;
      await t.shot(`${tag}-play`, `${tag} 놀이`);
      continue;
    }
    await io.clickL(t, b.x, b.y);
  }
  await t.check(`${tag}: 움직이는 것을 잡아 별을 받음 (최대 5)`, `G.scene.caught >= 6 && G.hits - ${stars0} === Math.min(5, Math.floor(G.scene.caught / 3))`);
  return t.js(`G.hits - ${stars0}`);
}
async function doShelf(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  if (checks) await t.shot(`${tag}-start`, `${tag} 시작`);
  for (let i = 0; i < 8; i++) {
    const p = await t.js(`(() => { const f = G.scene.foods[${i}], c = G.scene.cells.find(c => c.cat === f.cat); return { a: { x: f.x + 60, y: f.y + 60 }, b: { x: c.x + c.w / 2, y: c.y + c.h / 2 } }; })()`);
    await io.dragL(t, p.a, p.b);
    await t.check(`${tag}: ${i + 1}번째 책 → 점수 +1`, `G.scene.foods[${i}].placed && G.hits === ${stars0} + ${i + 1}`);
    if (checks && i === 5) await t.shot(`${tag}-mid`, `${tag} 중간`);
  }
  return 8;
}
async function doCeremony(t, io, { tag }) {
  await sleep(300);
  await t.shot(`${tag}-certificate`, '수료증');
  await io.tapButton(t, 'cert-take');
  return 1;
}

/** 누르고 있기 / 떼기 */
async function press(t, x, y) {
  const v = await t.js('({ s: view.scale, ox: view.ox, oy: view.oy })');
  const p = { x: v.ox + x * v.s, y: v.oy + y * v.s };
  const touch = t.device && t.device.touch;
  const mouse = (type) => t.cdp.send('Input.dispatchMouseEvent', { type, ...p, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
  if (touch) await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, radiusX: 4, radiusY: 4, force: 1, id: 1 }] });
  else await mouse('mousePressed');
  return () => (touch ? t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : mouse('mouseReleased'));
}
/** 중간놀이 6가지: 30초 동안 실제로 놀고, 성공한 횟수만큼 별을 받는지 본다 */
async function doRecess(t, io, { checks, tag }) {
  const stars0 = await t.js('G.hits');
  const playing = () => t.js("G.scene.phase === 'play'");
  const kind = await t.js('G.scene.game.kind');
  const step = {
    ball: async () => {
      const b = await t.js('(() => { const b = G.scene.air.filter(b => !b.out && b.vy > 0 && b.y > 300).sort((a, c) => c.y - a.y)[0]; return b ? { x: b.x + b.vx * 0.05, y: b.y + b.vy * 0.05 } : null; })()');
      if (b) await io.clickL(t, b.x, b.y);
      else await sleep(30);
    },
    rope: async () => {
      const s = await t.js("(() => { const r = G.scene.rope; return { soon: G.scene.ropeSoon(), can: r.jump < 0 && r.stop <= 0 && !r.trick && !r.did && r.a < 2.6, n: r.bonus }; })()");
      if (s.can) {
        await io.clickL(t, 966 + (s.n % 2) * 196, 660); // 빙글 돌기 · 땅 짚기
        if (s.n < 2) { await new Promise((r) => setTimeout(r, 130)); await t.shot(`${tag}-trick${s.n}`, '줄넘기 동작'); }
      }
      if (s.soon) await io.clickL(t, 640, 400);
      else await sleep(25);
    },
    statue: async () => {
      if (await t.js("G.scene.st.mode !== 'chant' || G.scene.st.t > G.scene.st.dur - 0.8")) return sleep(40);
      const release = await press(t, 1135, 655);
      await t.waitFor("G.scene.phase !== 'play' || G.scene.st.mode !== 'chant' || G.scene.st.t > G.scene.st.dur - 0.4", { timeout: 6000, interval: 30 });
      await release();
    },
    hop: async () => {
      const c = await t.js('(() => { const h = G.scene.hop, c = HOP_CELLS.find(c => c.n === h.order[h.i]); return c && !(h.clear > 0) ? { x: c.x + 60, y: c.y + 60 } : null; })()');
      if (c) await io.clickL(t, c.x, c.y);
      await sleep(c ? 250 : 60);
    },
    bubble: async () => {
      const b = await t.js('(() => { const b = G.scene.bubbles.filter(b => b.x > 230 && b.y > 185 && b.y < 570)[0]; return b ? { x: b.x + b.vx * 0.04, y: b.y + b.vy * 0.04 } : null; })()');
      if (b) await io.clickL(t, b.x, b.y);
      await sleep(b ? 200 : 60);
    },
    bag: async () => {
      if (await t.js('!!G.scene.bag.fly')) return sleep(40);
      const n = (step.n = (step.n || 0) + 1);
      const b = await t.js(`(() => { const b = G.scene.baskets[${n % 3}]; return { x: b.x, y: b.y, v: b.v }; })()`);
      if (n % 2) await io.clickL(t, b.x + b.v * 0.5, b.y);
      else await io.dragL(t, { x: 640, y: 545 }, { x: b.x + b.v * 0.75, y: b.y });
    },
  }[kind];
  let mid = !checks;
  while (await playing()) {
    await step();
    if (!mid && (await t.js('G.scene.count >= 3 || G.scene.timeLeft < 12'))) {
      mid = true;
      await t.shot(`${tag}-play`, `${tag} 놀이`);
    }
  }
  const n = await t.js('G.scene.count');
  const min = { ball: 6, rope: 6, statue: 3, hop: 15, bubble: 12, bag: 6 }[kind];
  await t.check(`${tag}: ${n}번 성공 (${min}번 이상), 정한 횟수마다 점수 +1 (최대 5)${kind === 'rope' ? ', 동작 점수 따로 (최대 5)' : ''}`, `G.scene.count >= ${min} && ${kind === 'rope' ? 'G.scene.rope.bonus >= 2 && G.scene.rope.bonus <= 5 && G.hits - G.scene.rope.bonus' : 'G.hits'} - ${stars0} === Math.min(5, Math.floor(G.scene.count / G.scene.game.per))`);
  return t.js(`G.hits - ${stars0}`);
}

const PLAY = {
  'rc-ball': doRecess, 'rc-rope': doRecess, 'rc-statue': doRecess, 'rc-hop': doRecess, 'rc-bubble': doRecess, 'rc-bag': doRecess,
  music: doSeq, drama: doSeq, tidy: doTidy, care: doCare, art: doArt,
  'sp-enter': doSpecialQuiz, 'sp-science': doSpecialQuiz, 'sp-safety': doSpecialQuiz,
  'sp-birthday': doSpots, 'sp-picnic': doSpots, 'sp-sports': doSpots,
  'sp-children': doCatch, 'sp-water': doCatch, 'sp-library': doShelf, 'sp-finish': doCeremony,
};

/** 시작 카드 → 활동 → 결과. 끝나면 결과 화면에 있다. */
export async function doGroup(t, io, { checks = true, tag = null } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  const game = await t.js('G.scene.slot.game');
  const name = tag || game;
  if (checks) await t.shot(`${name}-intro`, `${name} 시작 카드`);
  const stars0 = await t.js('G.hits');
  const stickers0 = await t.js('G.save.stickers.length');
  await io.tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  if (await t.js("G.scene.slot.id === 'recess'")) await t.check(`${name}: 안내는 글자로만`, '!!G.scene.msg');
  else await t.check(`${name}: 안내 말이 미리 만든 음성`, "Speech.last && Speech.last.src.startsWith('audio/lines/') && Speech.last.text === G.scene.msg");
  const gained = await PLAY[game](t, io, { checks, tag: name });
  await t.waitFor("G.scene.phase === 'result'", { timeout: 8000 });
  await t.check(`${name}: 끝 → 점수 +${gained}, 스티커 1장, 진행 기록`, `G.hits === ${stars0} + ${gained} && G.save.stickers.length === ${stickers0} + 1 && G.save.todayPeriod === G.scene.index + 1`);
}
