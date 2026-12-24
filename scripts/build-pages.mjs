/*
 * 정적 사이트 빌드 → _site/  (GitHub Pages 등 서버 없는 호스팅용)
 *
 *  1) public/ 과 vendor.config.cjs의 extraDirs(예: docs/)를 복사한다. exclude 폴더는 뺀다.
 *  2) 페이지가 실제로 참조하는 vendor 파일만 node_modules에서 골라 _site/vendor/ 에 복사한다.
 *     HTML의 src/href·import map, JS의 import·'vendor/...' 문자열, CSS의 url()·@import를 따라가며,
 *     복사한 vendor 파일 안의 상대 import와 url()도 계속 따라간다. 못 찾는 파일은 extra 목록에 적는다.
 *  3) 쓰인 패키지의 LICENSE를 _site/vendor/licenses/<패키지>/ 에 복사한다.
 *  4) config.js 끝에 배포 설정을 덧붙인다: onlineServer(ONLINE_SERVER_URL 환경변수), staticSite: true
 *  5) .nojekyll을 만든다 (밑줄로 시작하는 파일도 그대로 제공).
 *  6) _site 안의 모든 상대 참조가 실제 파일을 가리키는지 검사한다. 없으면 실패로 끝난다.
 *
 *   ONLINE_SERVER_URL=https://<서버 주소> npm run build:pages
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const OUT = path.join(ROOT, process.env.SITE_DIR || '_site');
const NM = path.join(ROOT, 'node_modules');
const SITE = createRequire(import.meta.url)(path.join(ROOT, 'vendor.config.cjs'));
const VENDOR = SITE.vendor || {};
const EXCLUDE = new Set(SITE.exclude || []);
const CONFIG_GLOBAL = SITE.configGlobal || 'APP_CONFIG';
const P = path.posix;

const errors = [];
const warnings = [];

// ---------------------------------------------------------------- 파일 복사
function copyTree(src, dst) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (s) => !path.relative(src, s).split(path.sep).some((seg) => EXCLUDE.has(seg)),
  });
}

function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}

// ---------------------------------------------------------------- 참조 추출
const RE = {
  attr: /\b(?:src|href)\s*=\s*(['"])([^'"]+)\1/g,
  script: /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
  importStatic: /\b(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?(['"])([^'"\n]+)\1/g,
  importDynamic: /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
  workerish: /\b(?:importScripts|new\s+(?:Shared)?Worker)\s*\(\s*(['"])([^'"\n]+)\1/g,
  vendorString: /(['"`])((?:\.{1,2}\/)*vendor\/[^'"`\s]+)\1/g,
  cssUrl: /url\(\s*(['"]?)([^'")]+)\1\s*\)/g,
  cssImport: /@import\s+(['"])([^'"]+)\1/g,
};
const all = (re, text) => [...text.matchAll(re)].map((m) => m[2].trim());
// 주석 속 예시 코드를 참조로 오인하지 않도록 JS 주석을 지운다 ('https://' 같은 문자열 속 // 는 남김).
const stripJsComments = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

/** 파일 하나에서 { kind, spec } 목록을 뽑는다. kind: 'url'(상대 URL) | 'module'(import 지정자) */
function extractRefs(sitePath, text) {
  const ext = P.extname(sitePath).toLowerCase();
  const refs = [];
  const add = (kind, list) => list.forEach((spec) => refs.push({ kind, spec }));
  if (ext === '.html' || ext === '.htm') {
    add('url', all(RE.attr, text));
    for (const m of text.matchAll(RE.script)) {
      if (/type\s*=\s*['"]importmap['"]/i.test(m[1])) continue;
      const code = stripJsComments(m[2]);
      add('module', all(RE.importStatic, code));
      add('module', all(RE.importDynamic, code));
      add('url', all(RE.workerish, code));
      add('url', all(RE.vendorString, code));
    }
  } else if (ext === '.js' || ext === '.mjs') {
    text = stripJsComments(text);
    add('module', all(RE.importStatic, text));
    add('module', all(RE.importDynamic, text));
    add('url', all(RE.workerish, text));
    add('url', all(RE.vendorString, text));
  } else if (ext === '.css') {
    add('url', all(RE.cssUrl, text));
    add('url', all(RE.cssImport, text));
  }
  return refs;
}

// import map: { 지정자 → 사이트 경로 } (값은 map을 선언한 HTML 기준 상대 경로)
const importMap = [];
function collectImportMaps(sitePath, text) {
  for (const m of text.matchAll(RE.script)) {
    if (!/type\s*=\s*['"]importmap['"]/i.test(m[1])) continue;
    let json;
    try {
      json = JSON.parse(m[2]);
    } catch (e) {
      errors.push(`${sitePath}: import map JSON 오류 (${e.message})`);
      continue;
    }
    for (const [key, value] of Object.entries(json.imports || {})) {
      const target = resolveUrl(value, sitePath, { quiet: true });
      if (target != null) importMap.push({ key, target: value.endsWith('/') ? target + '/' : target });
    }
  }
}

/** 상대 URL → 사이트 경로. 외부 주소·data:·#은 null. */
function resolveUrl(spec, fromSitePath, { quiet = false } = {}) {
  const clean = spec.split('#')[0].split('?')[0];
  if (!clean || /^[a-z][a-z0-9+.-]*:/i.test(clean) || clean.startsWith('//')) return null;
  if (clean.startsWith('/')) {
    if (!quiet) warnings.push(`${fromSitePath}: 절대 경로 "${spec}"는 하위 경로(/<저장소>/)에서 깨집니다. 상대 경로로 바꾸세요`);
    return null;
  }
  const joined = P.normalize(P.join(P.dirname(fromSitePath), clean));
  if (joined.startsWith('..')) {
    if (!quiet) warnings.push(`${fromSitePath}: "${spec}"는 사이트 밖을 가리켜 검사하지 않습니다`);
    return null;
  }
  return clean.endsWith('/') && !joined.endsWith('/') ? joined + '/' : joined;
}

/** import 지정자 → 사이트 경로 (상대 경로 또는 import map) */
function resolveModule(spec, fromSitePath, origin) {
  if (/^(\.{1,2}\/|\/|[a-z][a-z0-9+.-]*:)/i.test(spec)) return resolveUrl(spec, fromSitePath);
  const exact = importMap.find((e) => e.key === spec);
  if (exact) return exact.target;
  const prefix = importMap
    .filter((e) => e.key.endsWith('/') && spec.startsWith(e.key))
    .sort((a, b) => b.key.length - a.key.length)[0];
  if (prefix) return P.normalize(prefix.target + spec.slice(prefix.key.length));
  (origin === 'vendor' ? warnings : errors).push(`${fromSitePath}: import "${spec}"를 import map에서 찾지 못했습니다`);
  return null;
}

// ---------------------------------------------------------------- vendor 수집
function vendorSource(sitePath) {
  const [, name, ...rest] = sitePath.split('/');
  if (!(name in VENDOR)) return null;
  return path.join(NM, ...VENDOR[name].split('/'), ...rest);
}

function packageDirOf(file) {
  const segs = path.relative(NM, file).split(path.sep);
  return segs[0].startsWith('@') ? segs.slice(0, 2) : segs.slice(0, 1);
}

const copiedVendor = new Set();
const packages = new Map();
const pendingChecks = []; // 비 vendor 파일에서 나온 참조 → 마지막에 존재 검사

function queueVendor(sitePath, from, origin) {
  if (sitePath.endsWith('/') || copiedVendor.has(sitePath)) return;
  const src = vendorSource(sitePath);
  const report = origin === 'vendor' ? warnings : errors;
  if (!src) return report.push(`${from}: "${sitePath}"의 vendor 이름이 vendor.config.cjs에 없습니다`);
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) {
    return report.push(`${from}: "${sitePath}" → ${path.relative(ROOT, src)} 파일이 없습니다 (npm install 했는지 확인)`);
  }
  copiedVendor.add(sitePath);
  const dst = path.join(OUT, ...sitePath.split('/'));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  const pkg = packageDirOf(src);
  packages.set(pkg.join('/'), path.join(NM, ...pkg));
  if (/\.(m?js|css)$/i.test(src)) scan(sitePath, fs.readFileSync(src, 'utf8'), 'vendor');
}

function scan(sitePath, text, origin) {
  for (const { kind, spec } of extractRefs(sitePath, text)) {
    const target = kind === 'module' ? resolveModule(spec, sitePath, origin) : resolveUrl(spec, sitePath);
    if (target == null) continue;
    if (target.startsWith('vendor/')) queueVendor(target, sitePath, origin);
    else if (origin !== 'vendor') pendingChecks.push({ from: sitePath, spec, target });
  }
}

// ---------------------------------------------------------------- 빌드
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyTree(PUBLIC, OUT);
const extraDirs = [];
for (const d of SITE.extraDirs || []) {
  const src = path.join(ROOT, d);
  if (fs.existsSync(src)) {
    copyTree(src, path.join(OUT, d));
    extraDirs.push(d);
  }
}

// config.js: 원래 내용 + 배포 설정 덧붙임
const online = (process.env.ONLINE_SERVER_URL || '').trim().replace(/\/+$/, '');
const cfgPath = path.join(OUT, 'config.js');
const base = fs.existsSync(cfgPath) ? fs.readFileSync(cfgPath, 'utf8').trimEnd() + '\n\n' : '';
fs.writeFileSync(cfgPath, `${base}// 정적 배포 빌드에서 덧붙임 (scripts/build-pages.mjs)\n` +
  `window.${CONFIG_GLOBAL} = Object.assign(window.${CONFIG_GLOBAL} || {}, ` +
  `${JSON.stringify({ onlineServer: online, staticSite: true })});\n`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

const siteFiles = walk(OUT).filter((f) => !f.startsWith('vendor/'));
const texts = siteFiles.filter((f) => /\.(html?|m?js|css)$/i.test(f))
  .map((f) => [f, fs.readFileSync(path.join(OUT, ...f.split('/')), 'utf8')]);
for (const [f, t] of texts) if (/\.html?$/i.test(f)) collectImportMaps(f, t);
for (const [f, t] of texts) scan(f, t, 'site');
for (const rel of SITE.extra || []) queueVendor(P.join('vendor', rel), 'vendor.config.cjs extra', 'site');

for (const [name, dir] of packages) {
  const dstDir = path.join(OUT, 'vendor', 'licenses', ...name.split('/'));
  const files = fs.readdirSync(dir).filter((f) => /^(licen[cs]e|copying|ofl|notice)/i.test(f));
  fs.mkdirSync(dstDir, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(dir, f), path.join(dstDir, f));
  if (!files.length) {
    // 라이선스 파일이 없는 패키지: package.json의 license 값을 남긴다
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch {}
    fs.writeFileSync(path.join(dstDir, 'LICENSE-NOTE.txt'),
      `${meta.name || name}@${meta.version || '?'}\nlicense: ${meta.license || '(package.json에 없음)'}\n` +
      `${meta.homepage || meta.repository?.url || ''}\n`);
    if (!meta.license) warnings.push(`${name}: 라이선스 정보를 찾지 못했습니다. 배포해도 되는지 확인하세요`);
  }
}

// ---------------------------------------------------------------- 참조 검사
const exists = (sitePath) => {
  const p = path.join(OUT, ...sitePath.split('/').filter(Boolean));
  if (sitePath.endsWith('/') || (fs.existsSync(p) && fs.statSync(p).isDirectory())) {
    return fs.existsSync(path.join(p, 'index.html'));
  }
  return fs.existsSync(p);
};
for (const { from, spec, target } of pendingChecks) {
  if (!exists(target)) errors.push(`${from}: "${spec}" → ${target} 파일이 없습니다`);
}

const summary = {
  ok: errors.length === 0,
  out: path.relative(ROOT, OUT) || '.',
  files: walk(OUT).length,
  vendorFiles: copiedVendor.size,
  packages: [...packages.keys()],
  extraDirs,
  onlineServer: online || null,
  warnings: [...new Set(warnings)],
  errors: [...new Set(errors)],
};
console.log(JSON.stringify(summary, null, 2));
if (!summary.ok) process.exit(1);
