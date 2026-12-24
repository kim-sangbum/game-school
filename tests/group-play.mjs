// 3·4교시 5과목을 실제 입력으로 끝까지 하는 도우미 (group-lessons.mjs와 phase1-3d-flow.mjs가 같이 쓴다).
// io = { tapButton(t, key), dragL(t, from, to) }. t.js()는 상태 읽기와 대기에만 쓴다.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function doSeq(t, io, { checks, tag }) {
  const key = (await t.js("G.scene.slot.game === 'music'")) ? 'bar-' : 'move-';
  const stars0 = await t.js('G.stars');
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
      await t.check(`${tag}: ${n}번째 오답 → 별 그대로, 시범 다시`, `G.stars === ${stars0} && G.scene.seqMode === 'demo' && G.scene.wrongStreak === ${n}`);
    }
    await ready();
    await t.check(`${tag}: 2번 틀리면 힌트`, "G.scene.msg.includes('반짝')");
    await t.waitFor('G.scene.seqHint(G.scene.rounds[0][0])');
    await t.shot(`${tag}-hint`, `${tag} 힌트`);
  }
  for (let r = 0; r < 3; r++) {
    await t.waitFor(`G.scene.ri === ${r} && G.scene.seqMode === 'input'`, { timeout: 20000 });
    for (const i of await t.js(`G.scene.rounds[${r}]`)) await io.tapButton(t, key + i);
    await t.check(`${tag}: ${r + 1}번 문제 맞힘 → 별 +1`, `G.stars === ${stars0} + ${r + 1}`);
  }
  return 3;
}

async function doTidy(t, io, { checks, tag }) {
  const stars0 = await t.js('G.stars');
  const n = await t.js('G.scene.foods.length');
  const item = (i) => t.js(`(() => { const f = G.scene.foods[${i}]; return { x: f.x + 60, y: f.y + 60 }; })()`);
  const basket = (i, op) => t.js(`(() => { const c = G.scene.cells.find(c => c.cat ${op} G.scene.foods[${i}].cat); return { x: c.x + c.w / 2, y: c.y + c.h / 2 }; })()`);
  if (checks) {
    await t.check(`${tag}: 물건·바구니 수`, 'G.scene.foods.length === [4, 6, 8][G.scene.diff - 1] && G.scene.cells.length === [2, 3, 3][G.scene.diff - 1]');
    for (let k = 1; k <= 2; k++) {
      await io.dragL(t, await item(0), await basket(0, '!=='));
      await t.check(`${tag}: 틀린 바구니 ${k}번 → 제자리, 별 그대로`, `G.stars === ${stars0} && !G.scene.foods[0].placed && G.scene.foods[0].x === G.scene.foods[0].hx && G.scene.foods[0].wrong === ${k}`);
      await sleep(400);
    }
    await t.check(`${tag}: 2번 틀리면 힌트`, "G.scene.msg.includes('반짝')");
    await t.shot(`${tag}-hint`, `${tag} 힌트`);
  }
  for (let i = 0; i < n; i++) {
    if (checks && i === n - 1) await t.shot(`${tag}-almost`, `${tag} 거의 끝`);
    await io.dragL(t, await item(i), await basket(i, '==='));
    await t.check(`${tag}: ${i + 1}번째 물건 → 별 +1`, `G.scene.foods[${i}].placed && G.stars === ${stars0} + ${i + 1}`);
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

async function doArt(t, io, { checks, tag }) {
  const stars0 = await t.js('G.stars');
  if (checks) await t.check(`${tag}: 5문제`, 'G.scene.quiz.length === 5');
  for (let i = 0; i < 5; i++) {
    await t.waitFor(`G.scene.qi === ${i} && !G.scene.solved`);
    const q = await t.js('G.scene.quiz[G.scene.qi]');
    const wrong = q.type === 'fold' ? 'card-' + q.cards.findIndex((c) => c.order === 3) : 'opt-' + ((q.answer + 1) % 3);
    if (checks && i === 0) {
      for (let k = 0; k < 2; k++) {
        await io.tapButton(t, wrong);
        await sleep(400);
      }
      await t.check(`${tag}: 오답 2번 → 별 그대로 + 힌트`, `G.stars === ${stars0} && G.scene.wrongStreak === 2 && G.scene.msg.includes('반짝')`);
    }
    if (checks) await t.shot(`${tag}-q${i + 1}`, `${tag} ${i + 1}번`);
    if (q.type === 'fold') for (let o = 0; o < 4; o++) await io.tapButton(t, 'card-' + q.cards.findIndex((c) => c.order === o));
    else await io.tapButton(t, 'opt-' + q.answer);
    await t.check(`${tag}: ${i + 1}번 정답 → 별 +1`, `G.scene.solved && G.stars === ${stars0} + ${i + 1}`);
    if (checks && (i === 0 || q.type === 'fold')) await t.shot(`${tag}-done${i + 1}`, `${tag} ${i + 1}번 정답`);
    await io.tapButton(t, 'quiz-next');
  }
  return 5;
}

const PLAY = { music: doSeq, drama: doSeq, tidy: doTidy, care: doCare, art: doArt };

/** 시작 카드 → 활동 → 결과. 끝나면 결과 화면에 있다. */
export async function doGroup(t, io, { checks = true, tag = null } = {}) {
  await t.waitFor("G.state === 'LESSON' && G.scene.phase === 'intro'");
  const game = await t.js('G.scene.slot.game');
  const name = tag || game;
  if (checks) await t.shot(`${name}-intro`, `${name} 시작 카드`);
  const stars0 = await t.js('G.stars');
  const stickers0 = await t.js('G.save.stickers.length');
  await io.tapButton(t, 'lesson-start');
  await t.waitFor("G.scene.phase === 'play'");
  await t.check(`${name}: 안내 말이 미리 만든 음성`, "Speech.last && Speech.last.src.startsWith('audio/lines/') && Speech.last.text === G.scene.msg");
  const gained = await PLAY[game](t, io, { checks, tag: name });
  await t.waitFor("G.scene.phase === 'result'", { timeout: 8000 });
  await t.check(`${name}: 끝 → 별 +${gained}, 스티커 1장, 진행 기록`, `G.stars === ${stars0} + ${gained} && G.save.stickers.length === ${stickers0} + 1 && G.save.todayPeriod === 4`);
}
