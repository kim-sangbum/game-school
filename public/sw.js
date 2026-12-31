/*
 * 서비스 워커: 인터넷이 없어도 게임이 열리게 한다 (plan.md v1.9 「앱 설치」). 등록은 js/install.js, 배포된 사이트에서만.
 *  - 화면·코드·글꼴: 인터넷이 되면 늘 새것을 받고(고친 것이 바로 보이게), 안 되면 저장해 둔 것을 쓴다.
 *  - 음성(mp3): 이름이 내용에 따라 정해져 바뀌지 않으므로 한 번 들은 것은 저장한 것을 바로 쓴다.
 */
const PREFIX = 'game-school-'; // 같은 주소에 다른 게임도 있어 이름으로 구별한다
const SHELL = PREFIX + 'shell-v1';
const AUDIO = PREFIX + 'audio-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== SHELL && k !== AUDIO) await caches.delete(k);
    await self.clients.claim();
  })());
});

const inScope = (url) => url.href.startsWith(self.registration.scope);

async function save(name, key, res) {
  try {
    await (await caches.open(name)).put(key, res);
  } catch (e) {
    /* 저장 공간이 모자라면 저장하지 않고 그냥 쓴다 */
  }
}

/** 처음 열 때는 서비스 워커보다 먼저 받은 파일이 있어, 화면이 그 목록을 보내 준다 */
self.addEventListener('message', (e) => {
  if (!e.data || !Array.isArray(e.data.keep)) return;
  e.waitUntil(Promise.all(e.data.keep.map(async (u) => {
    const url = new URL(u, self.registration.scope);
    url.search = url.hash = '';
    if (!inScope(url) || url.pathname.endsWith('.mp3')) return;
    try {
      const res = await fetch(url.href);
      if (res.ok) await save(SHELL, url.href, res);
    } catch (err) {
      /* 다음에 열 때 다시 저장한다 */
    }
  })).then(() => e.source && e.source.postMessage({ kept: e.data.keep.length })));
});

async function shell(req, url) {
  const key = url.origin + url.pathname; // ?뒤의 값은 무시한다
  try {
    const res = await fetch(req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' }));
    if (res.ok) await save(SHELL, key, res.clone());
    return res;
  } catch (e) {
    const cache = await caches.open(SHELL);
    const hit = await cache.match(key) || (req.mode === 'navigate' && await cache.match(self.registration.scope));
    return hit || Response.error();
  }
}

async function audio(req, url) {
  const key = url.origin + url.pathname;
  let res = await (await caches.open(AUDIO)).match(key);
  if (!res) {
    try {
      res = await fetch(key); // 일부만 달라는 요청(Range)도 전체를 받아 저장한다
    } catch (e) {
      return Response.error();
    }
    if (!res.ok) return res;
    await save(AUDIO, key, res.clone());
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!range) return res;
  // 아이패드·아이폰은 일부 응답(206)이 아니면 재생하지 않는다
  const buf = await res.arrayBuffer();
  const from = Number(range[1]);
  const to = Math.min(range[2] ? Number(range[2]) : buf.byteLength - 1, buf.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${buf.byteLength}` },
  });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !inScope(url)) return;
  e.respondWith(url.pathname.endsWith('.mp3') ? audio(e.request, url) : shell(e.request, url));
});
