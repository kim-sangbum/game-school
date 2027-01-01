// 배경음악과 음성 줄이기: 악보 검사·실제로 소리를 만들어 재기(score), 화면마다 맞는 곡과 켜고 끄기(play)
// 실행: ONLY=score|play node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/sound.mjs --url http://localhost:3100 --out test-results/sound  (PHONE=1)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  const ready = "G.state === 'TITLE' && !!G.scene.three && Speech.has(LINES.morning.alarm)";
  await t.waitFor(ready, { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Object.assign(G.save, { day: 4, points: 500 }), Store.persist(), true)");
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    if (PHONE) await t.tapAt(b.x, b.y);
    else await t.clickAt(b.x, b.y);
    await sleep(150);
  };

  if (!ONLY || ONLY === 'score') await t.step('악보와 소리', async () => {
    const bad = await t.js(`(() => {
      const bad = [];
      for (const [id, m] of Object.entries(MUSIC)) for (const part of ['a', 'a2', 'b']) {
        if (m[part].length !== 4) bad.push(id + part);
        m[part].forEach(([c, tune], i) => {
          const at = id + ' ' + part + i;
          if (tune.split(' ').length !== 8) bad.push(at + ' 칸 수');
          const tones = musicChord(c).map(d => d % 7).concat(c === 5 ? 3 : []);
          for (const x of musicBar(tune)) {
            if (x.at % 4 === 0 && !tones.includes(((x.d % 7) + 7) % 7)) bad.push(at + ' 센박 ' + x.at);
            const p = m.key + musicStep(x.d);
            if (p < 55 || p > 88) bad.push(at + ' 음높이 ' + p);
          }
        });
      }
      return bad;
    })()`);
    await t.check('모든 마디 여덟 칸, 센박은 화음에 맞음, 음높이 범위 ' + bad.join(), String(bad.length === 0));
    // 곡마다 48마디(세 번 도는 모양 전부)의 앞뒤를 실제로 만들어 크기를 잰다
    const r = await t.js(`(async () => {
      const out = {};
      for (const id of Object.keys(MUSIC)) {
        const bars = [0, 1, 8, 16, 17, 24, 32, 33];
        const len = bars.length * 240 / MUSIC[id].bpm;
        const ac = new OfflineAudioContext(1, Math.ceil(len * 22050) + 22050, 22050);
        const g = ac.createGain(); g.gain.value = MUSIC_VOL; g.connect(ac.destination);
        let at = 0.05; for (const n of bars) at = Music.playBar(ac, g, id, n, at);
        const d = (await ac.startRendering()).getChannelData(0);
        let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
        out[id] = { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
      }
      Music.noise = null;
      return out;
    })()`);
    const v = Object.values(r);
    console.error(JSON.stringify(r));
    await t.check('찌그러지지 않고 크기가 고름 ' + JSON.stringify(r), String(v.every((x) => x.peak < 0.9 && x.rms > 0.008) && Math.max(...v.map((x) => x.rms)) / Math.min(...v.map((x) => x.rms)) < 3));
    await t.check('집에 가는 길이 가장 경쾌함 (빠르기와 통통 튀는 정도)', "MUSIC.gohome.bpm > MUSIC.toschool.bpm && Object.values(MUSIC).every(m => m === MUSIC.gohome || m.bpm * (1 + m.swing) < MUSIC.gohome.bpm * (1 + MUSIC.gohome.swing))");
  });

  if (!ONLY || ONLY === 'play') {
    await t.step('화면마다 맞는 곡', async () => {
      await press('title-music');
      await press('title-music');
      const on = async (id, ms = 5000) => { await t.waitFor(`Music.id === ${id ? `'${id}'` : null}`, { timeout: ms }); };
      await on('title');
      await t.check('첫 화면: 첫 터치 뒤 연주', "Sfx.ac.state === 'running' && Music.out.gain.value > 0");
      await t.shot('title', '첫 화면의 음악 단추');
      const go = async (js, id, name) => {
        await t.js(`(${js}, true)`);
        await sleep(id ? 0 : 1200);
        await on(id);
        await t.check(`${name}: ${id || '음악 없음'}`, `Music.id === ${id ? `'${id}'` : null}`);
      };
      await go("goto('MORNING')", 'morning', '아침');
      await go("(goto('COMMUTE'), G.scene.endLeave())", 'toschool', '등굣길');
      await t.js("(Speech.last = null, Object.assign(G.scene.player, { x: 190, y: 1600 }), true)");
      await on('play');
      await sleep(1500);
      await t.check('놀이터: 신나는 곡, 말은 안 함', "Music.id === 'play' && G.scene.invited.home && !Speech.last");
      await t.js("(goto('COMMUTE', { home: true }), G.scene.leaveGate('side'), true)");
      await on('gohome');
      await t.check('집에 가는 길: 말 없이 가장 경쾌한 곡', '!Speech.last');
      await t.js("(G.save.day = 3, goto('COMMUTE', { home: true }), G.scene.leaveGate('side'), true)");
      await t.js("(Music.start(null), true)");
      await on('gohome');
      await t.check('비 오는 날은 잔잔하게', "Day.weather(3) === 'rain' && Music.soft === true");
      await go("(G.save.day = 4, goto('SCHOOL'))", 'hall', '학교');
      const les = (id) => `goto('LESSON', { index: Day.schedule(4).findIndex(s => s.id === '${id}') })`;
      await go(les('recess'), 'recess', '중간놀이');
      await go(les('korean'), null, '국어');
      await go(les('lunch'), 'meal', '급식');
      await go("goto('STORE')", 'shop', '편의점');
      await go("goto('PIANO', { from: 'note' })", null, '피아노');
      await go("goto('GAME_OVER', { already: true })", 'home', '집');
    });
    await t.step('말할 때 작아짐, 말풍선 누르면 읽기, 켜고 끄기', async () => {
      await t.js("(goto('COMMUTE'), G.scene.endLeave(), true)");
      await t.waitFor("Music.id === 'toschool'");
      await sleep(900);
      const loud = await t.js('Music.out.gain.value');
      await t.js('(Voice.speak(LINES.signal.wait), true)');
      await sleep(600);
      await t.check('말하는 동안 작아짐', `Music.talking() && Music.out.gain.value < ${loud} * 0.6`);
      await t.js("(Voice.stop(), Speech.last = null, G.scene.speakBuddy(LINES.store.later), true)");
      await sleep(200);
      await t.check('짝꿍 말은 글자로만', '!Speech.last && !!G.scene.buddySay');
      await t.shot('bubble', '말풍선의 스피커');
      await press('bubble-speak');
      await t.check('말풍선을 누르면 읽음', 'Speech.last && Speech.last.text === LINES.store.later');
      await press('pause');
      await sleep(300);
      await t.check('멈추면 음악도 멎음', 'Music.id === null');
      await t.shot('pause', '소리 단추');
      await press('music-toggle');
      await press('voice-toggle');
      await press('resume');
      await sleep(1000);
      await t.check('끈 음악은 안 나옴', 'Music.id === null && !SoundSet.music && !SoundSet.voice');
      await t.js("(Voice.stop(), Speech.last = null, Voice.speak(LINES.signal.wait), true)");
      await t.check('끈 음성은 안 읽음', '!Speech.last');
      await t.js("(Voice.ask(LINES.signal.wait), true)");
      await t.check('눌러서 달라고 하면 읽음', 'Speech.last.text === LINES.signal.wait');
      await t.js("(Voice.speakAll([LINES.signal.wait, 'apple']), true)");
      await t.check('영어 소리는 음성을 꺼도 들림', "Speech.last.text === 'apple'");
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await t.check('새로고침 뒤에도 그대로', '!SoundSet.music && !SoundSet.voice');
      await press('title-music');
      await t.check('첫 화면에서 다시 켬', 'SoundSet.music');
      await t.js("(goto('PREP'), SoundSet.toggle('voice'), true)");
      await press('pause');
      await sleep(200);
      await t.shot('pause-help', '방법 보기가 있는 멈춤 화면');
    });
  }
};
