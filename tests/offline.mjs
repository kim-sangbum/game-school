// 오프라인: 배포용으로 만든 사이트를 하위 경로에서 한 번 연 뒤, 인터넷을 끊고 새로 열어 수업까지 해 본다.
// 배포판(_site)을 내주는 서버를 시험이 직접 켜고, 「인터넷 끊기」는 그 서버를 실제로 끈다(화면 쪽 연결만 막으면 서비스 워커는 계속 서버에 닿는다).
// 실행: npm run build:pages 뒤에
//   node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/offline.mjs --url http://localhost:3100 --out test-results/offline --allow "ERR_|Failed to fetch"
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = '/game-school/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const serve = () => new Promise((ok) => {
  const s = http.createServer(async (req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]);
    const rel = p.startsWith(BASE) ? p.slice(BASE.length) || 'index.html' : null;
    try {
      if (rel === null || rel.includes('..')) throw new Error('없음');
      const body = await readFile(path.join('_site', rel));
      res.writeHead(200, { 'Content-Type': MIME[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(body); // GitHub Pages와 같은 캐시 규칙
    } catch (e) {
      res.writeHead(404).end();
    }
  });
  s.listen(0, '127.0.0.1', () => ok(s));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  await t.clickAt(p.x, p.y);
  await sleep(100);
}
export default async (t) => {
  const server = await serve();
  await t.setDevice('1280x720');
  await t.goto(`http://127.0.0.1:${server.address().port}${BASE}`);
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.hint)";
  await t.waitFor(ready, { timeout: 15000 });
  await t.step('설치 정보', async () => {
    const m = await t.js("fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json()).then(async m => ({ name: m.name, display: m.display, icons: await Promise.all(m.icons.map(async i => { const b = await createImageBitmap(await (await fetch(i.src)).blob()); return b.width + 'x' + b.height === i.sizes; })) }))");
    await t.check('이름·전체 화면·아이콘 크기 ' + JSON.stringify(m), String(m.name === '두근두근 1학년' && m.display === 'fullscreen' && m.icons.length === 3 && m.icons.every(Boolean)));
    const err = await t.cdp.send('Page.getInstallabilityErrors');
    await t.check('브라우저가 설치할 수 있다고 봄 ' + JSON.stringify(err.installabilityErrors), String(err.installabilityErrors.filter((e) => e.errorId !== 'in-incognito').length === 0));
  });
  await t.step('저장', async () => {
    await t.waitFor('Install.offline', { timeout: 20000 });
    await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");
    // 음성 하나를 들어 둔다 (일부 요청도 확인)
    await t.js("(window.heard = LINES.wrong, Speech.say(heard))");
    await t.waitFor('Speech.audio && (Speech.audio.ended || Speech.audio.currentTime > 0)', { timeout: 8000 }).catch(async (e) => {
      throw new Error(e.message + ' ' + await t.js("JSON.stringify({ last: Speech.last, src: Speech.audio && Speech.audio.currentSrc, rs: Speech.audio && Speech.audio.readyState, ns: Speech.audio && Speech.audio.networkState, paused: Speech.audio && Speech.audio.paused, err: Speech.audio && Speech.audio.error && Speech.audio.error.message, ctl: !!navigator.serviceWorker.controller })"));
    });
    await t.waitFor("caches.open('game-school-audio-v1').then(c => c.keys()).then(k => k.length === 1)", { timeout: 5000 });
    const r = await t.js("fetch(Speech.items[heard].normal, { headers: { Range: 'bytes=0-1' } }).then(async r => [r.status, r.headers.get('content-range'), (await r.arrayBuffer()).byteLength])");
    await t.check('일부 요청에는 일부만 답함 ' + r, String(r[0] === 206 && /^bytes 0-1\/\d+$/.test(r[1]) && r[2] === 2));
  });
  await t.step('인터넷 없이 열기', async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await t.reload();
    await t.waitFor(ready, { timeout: 15000 });
    const net = await t.js("fetch('README-not-cached.txt', { cache: 'no-store' }).then(r => 'status ' + r.status, () => '끊김')");
    await t.check(`정말 끊긴 상태: ${net}`, String(net === '끊김'));
    await t.check('글꼴도 저장됨', "document.fonts.check('700 32px \"Pretendard Variable\"', '두근두근')");
    await t.shot('title', '오프라인 첫 화면');
    await t.js("(Speech.say(LINES.wrong), true)");
    await t.waitFor('Speech.audio && Speech.audio.currentTime > 0', { timeout: 5000 });
    await t.check('들었던 음성은 재생됨', '!Speech.audio.error');
    await t.js("(window.synth = [], Voice.synth = (x) => { synth.push(x); }, Speech.say(LINES.hintDrop), true)");
    await t.waitFor('synth.length > 0', { timeout: 5000 });
    await t.check('안 들은 음성은 기기 음성으로', 'synth[0] === LINES.hintDrop');
    await t.js("(G.save.day = 2, goto('LESSON', { index: 2 }), true)");
    await tap(t, 'lesson-start');
    await t.check('놀이가 시작됨', "G.scene.phase === 'play'");
    await t.js("(goto('SCHOOL', {}), true)");
    await sleep(500);
    await t.check('3D 학교도 열림', "G.state === 'SCHOOL' && !!G.scene.three");
    await t.shot('school', '오프라인 학교');
  });
};
