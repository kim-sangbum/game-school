'use strict';
/*
 * 두근두근 1학년 서버
 *  - public/ 정적 파일 제공 (no-cache: 브라우저 새로고침만으로 반영)
 *  - /vendor/... → node_modules, /<추가 폴더>/ → 프로젝트 폴더 (vendor.config.cjs)
 *  - /health: 상태 확인. CORS 허용이라 다른 주소(예: GitHub Pages)에서 잠든 서버를 깨울 때도 쓴다.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const SITE = require('./vendor.config.cjs');

const PORT = Number(process.env.PORT) || 3100;
const PUBLIC = path.join(__dirname, 'public');
const NM = path.join(__dirname, 'node_modules');
// 연결표는 vendor.config.cjs 한 곳에서 관리한다 (정적 배포 빌드도 같은 파일을 읽음).
const ROUTES = [
  ...Object.entries(SITE.vendor || {}).map(([name, dir]) => [`/vendor/${name}/`, path.join(NM, ...dir.split('/'))]),
  ...(SITE.extraDirs || []).map((d) => [`/${d}/`, path.join(__dirname, d)]),
];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.glb': 'model/gltf-binary',
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    return res.end();
  }
  if (pathname === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    // server.stats는 온라인 방 엔진이 붙으면 등록된다 (방 수·접속자 수)
    return res.end(JSON.stringify({ ok: true, uptime: Math.round(process.uptime()), ...(server.stats ? server.stats() : {}) }));
  }
  // '/docs' → '/docs/' (폴더 안의 상대 경로가 맞도록)
  if (ROUTES.some(([prefix]) => pathname === prefix.slice(0, -1))) {
    res.writeHead(301, { Location: pathname + '/' });
    return res.end();
  }
  if (pathname.endsWith('/')) pathname += 'index.html';

  let root = PUBLIC;
  let rel = pathname;
  for (const [prefix, dir] of ROUTES) {
    if (pathname.startsWith(prefix)) {
      root = dir;
      rel = pathname.slice(prefix.length - 1);
      break;
    }
  }
  const file = path.join(root, rel);
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});


server.listen(PORT, () => console.log(`두근두근 1학년 → http://localhost:${PORT}`));
