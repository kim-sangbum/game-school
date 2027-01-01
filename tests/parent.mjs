// 부모님 화면: 어른 확인, 배움 기록, 진도 파일 저장·불러오기·되돌리기, 잘못된 파일. PHONE=1이면 휴대폰 터치
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/parent.mjs --url http://localhost:3100 --out test-results/parent
import { writeAnswer } from './write-helper.mjs';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
const hit = async (t, x, y) => {
  if (PHONE) await t.tapAt(x, y);
  else await t.clickAt(x, y);
  await sleep(120);
};
/** 캔버스 버튼 */
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  await hit(t, p.x, p.y);
}
/** HTML 버튼: 보이는 자리로 스크롤한 뒤 실제로 누른다 */
async function press(t, sel) {
  const p = await t.js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await hit(t, p.x, p.y);
}
const enter = async (t) => {
  await tap(t, 'parent');
  await press(t, '#gate-ok');
};
const body = "document.getElementById('parent-body').textContent";

export default async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'school-backup-'));
  const load = async (file) => {
    const { root } = await t.cdp.send('DOM.getDocument', {});
    const { nodeId } = await t.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#backup-file' });
    await t.cdp.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    await sleep(300);
  };
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir }); // 내 다운로드 폴더에 시험 파일이 남지 않게 맨 먼저
  await t.goto();
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.hint)";
  await t.waitFor(ready, { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  await t.step('어른 확인', async () => {
    await t.shot('title', '첫 화면 부모님 버튼');
    await tap(t, 'parent');
    await t.shot('gate', '구구단');
    await press(t, '#parent-body .btn:not(#gate-ok)');
    await t.check('틀리면 첫 화면', "document.getElementById('parent-page').hidden && !G.modal && G.state === 'TITLE'");
    await enter(t);
    await t.check('맞히면 열림, 기록이 없다는 안내', `!document.getElementById('parent-page').hidden && G.modal && ${body}.includes('아직 기록이 없어요')`);
    await press(t, '#parent-close');
    await t.check('닫으면 다시 게임', "document.getElementById('parent-page').hidden && !G.modal");
  });

  await t.step('배움 기록', async () => {
    // 1일째 국어와 21일째 수학: 첫 문제만 틀렸다가 맞힌다
    for (const [day, id] of [[1, 'korean'], [21, 'math'], [2, 'math']]) {
      await t.js(`(G.save.day = ${day}, goto('LESSON', { index: Day.schedule(${day}).findIndex(s => s.id === '${id}') }), true)`);
      await tap(t, 'lesson-start');
      for (let i = 0; i < 5; i++) {
        const q = await t.js('G.scene.quiz[G.scene.qi]');
        if (i === 0) {
          await tap(t, 'opt-' + ((q.answer + 1) % 3));
          await sleep(400);
          await tap(t, 'opt-' + ((q.answer + 1) % 3)); // 같은 문제를 두 번 틀려도 한 번으로 센다
          await sleep(400);
        }
        if (q.write) await writeAnswer(t);
        else if (q.type === 'dictation') for (let j = 0; j < q.parts.length; j++) await tap(t, 'card-' + q.cards.findIndex((c) => c.order === j));
        else await tap(t, 'opt-' + q.answer);
        await tap(t, 'quiz-next');
      }
      await t.waitFor("G.scene.phase === 'result'");
    }
    await t.check('한 번에 맞힌 문제 수', "(() => { const s = G.save.report.subj; return s.batchim.n === 2 && s.batchim.ok === 1 && s.spacing.ok === 1 && s.dictation.ok === 2 && s['math-calc'].n === 5 && s['math-calc'].ok === 4 && s['math-clock'].ok === 4; })()");
    await t.check('틀린 문제 3개, 고른 답도 남음', "G.save.report.missed.length === 3 && G.save.report.missed.every(m => m.n === 1 && m.answer && m.wrong && m.answer !== m.wrong && !/undefined|NaN/.test(m.text))");
    await t.js("(Object.assign(G.save, { day: 47, maxDay: 47, points: 321 }), Store.persist(), goto('TITLE'), true)");
    await enter(t);
    await t.check('화면에 과목과 틀린 문제', `${body}.includes('국어 — 받침') && ${body}.includes('80%') && ${body}.includes('마친 활동: ') &&  document.querySelectorAll('.missed li').length === 3`);
    await t.shot('home', '부모님 화면');
    await t.js("(document.getElementById('backup-save').scrollIntoView(), true)");
    await t.shot('home-bottom', '부모님 화면 아래');
  });

  let good;
  await t.step('파일로 저장하기', async () => {
    await press(t, '#backup-save');
    await sleep(1200);
    const f = readdirSync(dir).find((x) => x.endsWith('.json'));
    if (!f) console.error('내려받기 폴더:', dir, readdirSync(dir));
    await t.check(`파일이 내려받아짐: ${f}`, String(!!f && f.includes('47일째')));
    good = path.join(dir, f);
    const o = JSON.parse(readFileSync(good, 'utf8'));
    await t.check('파일 내용', String(o.app === 'game-school' && o.save.day === 47 && o.save.points === 321 && o.save.report.missed.length === 3));
  });

  await t.step('잘못된 파일은 진도를 바꾸지 않음', async () => {
    const before = await t.js('localStorage.getItem(SAVE_KEY)');
    const bad = { 'text.json': '안녕', 'other.json': '{"app":"x","version":1,"save":{"day":3}}', 'broken.json': '{"app":"game-school","version":1,"save":{"day":"많이"}}', 'null.json': 'null' };
    for (const [name, text] of Object.entries(bad)) {
      writeFileSync(path.join(dir, name), text);
      await t.js("(document.getElementById('backup-msg').textContent = '', true)");
      await load(path.join(dir, name));
      await t.waitFor("document.getElementById('backup-msg').textContent !== ''", { timeout: 4000 });
      await t.check(`${name}: 안내만 나옴`, `document.getElementById('backup-msg').textContent.includes('진도는 그대로') && localStorage.getItem(SAVE_KEY) === ${JSON.stringify(before)}`);
    }
  });

  await t.step('불러오기 · 되돌리기', async () => {
    await press(t, '#parent-close');
    await t.js("(G.save = defaultSave(), G.save.avatar.name = '새아이', Store.persist(), goto('TITLE'), true)");
    await enter(t);
    await load(good);
    await t.check('바꾸기 전에 묻기, 아직 그대로', `${body}.includes('47일째') && G.save.day === 1`);
    await t.shot('confirm', '바꿀까요?');
    await press(t, '#restore-no');
    await t.check('아니요: 그대로', "G.save.day === 1 && G.save.avatar.name === '새아이'");
    await load(good);
    await press(t, '#restore-ok');
    const o = JSON.parse(readFileSync(good, 'utf8')).save;
    await t.check('저장했던 것과 똑같음', `(() => { const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v); return JSON.stringify(sort(G.save)) === JSON.stringify(sort(${JSON.stringify(o)})); })()`);
    await t.reload();
    await t.waitFor(ready, { timeout: 15000 });
    await t.check('새로고침해도 유지', 'G.save.day === 47 && G.save.points === 321 && G.save.report.missed.length === 3');
    await enter(t);
    await press(t, '#backup-undo');
    await press(t, '#restore-ok');
    await t.check('불러오기 전으로 되돌림, 버튼은 한 번만', "G.save.day === 1 && G.save.avatar.name === '새아이' && !document.getElementById('backup-undo')");
  });

  await t.step('이상한 값이 든 파일', async () => {
    const evil = { app: 'game-school', version: 1, save: { day: 5, maxDay: -3, totalStars: 'x', points: 'x', plantStage: 99, avatar: { name: '<img src=x onerror=window.hacked=1>', look: { hair: '<b>', top: 'dress' } }, stickers: [{ id: '🦄', x: 1, y: 2, page: 77 }, null, { id: 5 }], used: { calc: ['a', 3] }, report: { missed: [{ key: 'k', text: '<img src=x onerror=window.hacked=1>', answer: '<b>1</b>' }] } } };
    writeFileSync(path.join(dir, 'evil.json'), JSON.stringify(evil));
    await load(path.join(dir, 'evil.json'));
    await press(t, '#restore-ok');
    await sleep(300);
    await t.check('쓸 수 있는 값만 남고 코드는 실행되지 않음', "!window.hacked && G.save.day === 5 && G.save.maxDay === 5 && G.save.points === 0 && G.save.plantStage === 4 && G.save.avatar.look.hair === 'pigtails' && G.save.avatar.look.top === 'dress' && G.save.stickers.length === 1 && G.save.stickers[0].page === 3 && G.save.used.calc.length === 1 && !document.querySelector('#parent-body img')");
    await press(t, '#parent-close');
    await t.check('첫 화면이 그려짐', "G.state === 'TITLE' && !!G.scene.three && G.buttons.some(b => b.key === 'go')");
  });

  await t.step('예전 저장 그대로 이어짐', async () => {
    await t.js(`(localStorage.setItem(SAVE_KEY, JSON.stringify({ day: 12, totalStars: 88, avatar: { name: '하늘', buddy: '몽이', look: { hair: 'bob' } }, stickers: [{ id: '🐨', x: null, y: null }, { id: '🦄', x: 300, y: 200 }], unlockedItems: ['crown'], plantStage: 2 })), true)`);
    await t.reload();
    await t.waitFor(ready, { timeout: 15000 });
    await t.check('날짜·별(→포인트)·이름·스티커 유지', "G.save.day === 12 && G.save.points === 88 && G.save.avatar.name === '하늘' && G.save.avatar.look.hair === 'bob' && G.save.avatar.look.top === 'hoodie' && G.save.stickers.length === 2 && G.save.stickers[1].x === 300 && G.save.owned.includes('headwear:crown') && G.save.owned.length === 7 && G.save.report.missed.length === 0");
  });
};
