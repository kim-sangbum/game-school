'use strict';
/*
 * 학원 세 곳(plan.md v1.14): 피아노·미술·태권도. DOM 코드를 넣지 않는다(tools/guide-lines.mjs도 읽는다).
 *  - 상가 자리와 문은 평면 px 좌표. 상가 서쪽 벽에 문이 나란히 있다.
 *  - SONGS: 저작권이 끝난 옛 노래와 이 게임을 위해 새로 지은 「노을 지는 길」의 가락만 싣는다(가사 없음).
 *    그 밖의 노래는 「우리 집 노래」(ownSong)에 아이나 부모님이 직접 넣는다. 이 기기의 저장 값(save.mySong)에만 있다.
 */
const PLAZA = { x: 2240, y: 1110, w: 150, h: 450 };
const ACADEMY_VISITS = 2; // 학원마다 하루에 들어갈 수 있는 횟수
const ACADEMIES = {
  piano: { scene: 'PIANO', name: '피아노 학원', short: '피아노', icon: '🎹', color: '#845ef7', y: 1185, day: 'pianoDay' },
  art: { scene: 'ART_ACADEMY', name: '미술 학원', short: '미술', icon: '🎨', color: '#f76707', y: 1335, day: 'artDay' },
  tkd: { scene: 'TAEKWONDO', name: '태권도장', short: '태권도', icon: '🥋', color: '#1c7ed6', y: 1485, day: 'tkdDay' },
};

/*
 * 가락: c d e f g a b = 낮은 도~시, 대문자 = 높은 도~시, r = 쉼. 뒤의 숫자는 박(없으면 1).
 * /C /F /G = 다음 음과 함께 누를 왼손 화음(도미솔·파라도·솔시레). beat = 한 박의 길이(초), bar = 한 마디의 박 수.
 */
const SONGS = [
  { id: 'plane', name: '비행기', icon: '✈️', beat: 0.5, notes: '/C e d c d /C e e e2 /G d d d2 /C e g g2 /C e d c d /C e e e e /G d d e d /C c4' },
  { id: 'star', name: '작은 별', icon: '⭐', beat: 0.5, notes: '/C c c g g /F a a /C g2 /F f f /C e e /G d d /C c2 /C g g /F f f /C e e /G d2 /C g g /F f f /C e e /G d2 /C c c g g /F a a /C g2 /F f f /C e e /G d d /C c2' },
  { id: 'butterfly', name: '나비야', icon: '🦋', beat: 0.45, notes: '/C g e e2 /G f d d2 /C c d e f /C g g g2 /C g e e e /G f d d d /C c e g g /C e e e2 /G d d d d /G d e f2 /C e e e e /C e f g2 /C g e e2 /G f d d2 /C c e g g /C e e e2' },
  { id: 'bridge', name: '런던 다리', icon: '🌉', beat: 0.45, notes: '/C g1.5 a.5 g f /C e f g2 /G d e f2 /C e f g2 /C g1.5 a.5 g f /C e f g2 /G d2 g2 /C e c3' },
  { id: 'joy', name: '기쁨의 노래', icon: '😊', beat: 0.5, notes: '/C e e f g /G g f e d /C c c d e /G e1.5 d.5 d2 /C e e f g /G g f e d /C c c d e /G d1.5 c.5 /C c2' },
  { id: 'bell', name: '자크 형제', icon: '🔔', beat: 0.5, notes: '/G g a b g /G g a b g /G b C D2 /G b C D2 /G D.5 E.5 D.5 C.5 b g /G D.5 E.5 D.5 C.5 b g /G g d g2 /G g d g2' },
  { id: 'boat', name: '노를 저어라', icon: '🚣', beat: 0.27, bar: 6, notes: '/C c3 c3 /C c2 d e3 /C e2 d e2 f /C g6 /C C C C g g g /C e e e c c c /G g2 f e2 d /C c6' },
  { id: 'jingle', name: '징글벨', icon: '🛷', beat: 0.42, notes: '/C e e e2 /C e e e2 /C e g c1.5 d.5 /C e4 /F f f f1.5 f.5 /C f e e e.5 e.5 /G e d d e /G d2 g2 /C e e e2 /C e e e2 /C e g c1.5 d.5 /C e4 /F f f f1.5 f.5 /C f e e e.5 e.5 /G g g f d /C c4' },
  { id: 'farm', name: '할아버지의 농장', icon: '🐮', beat: 0.42, notes: '/C C C C g /F a a /C g2 /C E E /G D D /C C3 g /C C C C g /F a a /C g2 /C E E /G D D /C C2 r g.5 g.5 /C C C C g.5 g.5 /C C C C2 /C C C C g /F a a /C g2 /C E E /G D D /C C4' },
  { id: 'saints', name: '성자의 행진', icon: '🎺', beat: 0.4, lead: 3, notes: 'c e f /C g4 r c e f /C g4 r c e f /C g2 e2 /C c2 e2 /G d4 /C e2 e d /C c3 c /C e2 g g /F f2 e f /C g2 e2 /G c2 d2 /C c4' },
  { id: 'birthday', name: '생일 축하', icon: '🎂', beat: 0.5, bar: 3, lead: 1, notes: 'g.5 g.5 /C a g C /G b2 g.5 g.5 /G a g D /C C2 g.5 g.5 /C G E C /F b a F.5 F.5 /C E C /G D /C C3' },
  { id: 'silent', name: '고요한 밤', icon: '🌙', beat: 0.5, bar: 3, notes: '/C g1.5 a.5 g /C e3 /C g1.5 a.5 g /C e3 /G D2 D /G b3 /C C2 C /C g3 /F a2 a /F C1.5 b.5 a /C g1.5 a.5 g /C e3 /F a2 a /F C1.5 b.5 a /C g1.5 a.5 g /C e3 /G D2 D /G F1.5 D.5 b /C C3 /C E3 /C C1.5 g.5 e /G g1.5 f.5 d /C c3' },
  { id: 'sunset', name: '노을 지는 길', icon: '🌅', beat: 0.5, notes: '/C e g g a /C g2 e2 /F f a a g /C e4 /C e g C b /F a2 g2 /G f e d e /C c4 /F a C C b /C g2 e2 /F a C C D /G b4 /C E D C b /F a2 g a /G g f d e /C c4' },
];
const DEGREE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** 가락 글 → [{ m: 건반 번호(60 = 가운데 도), d: 박 수, at: 시작 박, ch: 화음 }] */
function parseSong(song) {
  if (song.raw) return rawNotes(song.raw);
  const out = [];
  let at = 0;
  let ch = null;
  for (const tok of song.notes.split(' ')) {
    if (tok[0] === '/') {
      ch = tok[1];
      continue;
    }
    const d = Number(tok.slice(1)) || 1;
    const low = tok[0].toLowerCase();
    if (low !== 'r') {
      out.push({ m: 60 + DEGREE[low] + (tok[0] === low ? 0 : 12), d, at, ch });
      ch = null;
    }
    at += d;
  }
  return out;
}
const OWN_MAX = 64; // 우리 집 노래의 음 수
const OWN_MIN = 4;
const OWN_LENGTHS = [[0.5, '짧게', '♪'], [1, '보통', '♩'], [2, '길게', '♩—']];
/** 우리 집 노래: [[건반 번호, 박 수], …] → SONGS와 같은 모양. 없으면 null */
const ownSong = (raw) => (raw.length >= OWN_MIN ? { id: 'own', name: '우리 집 노래', icon: '🏠', beat: 0.5, raw } : null);
/** 네 박마다 그 마디의 음이 가장 많이 든 화음을 골라 붙인다 */
function rawNotes(raw) {
  const TRIAD = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2] };
  let at = 0;
  const out = raw.map(([m, d]) => {
    const n = { m, d, at, ch: null };
    at += d;
    return n;
  });
  for (let b = 0; b < at; b += 4) {
    const bar = out.filter((n) => n.at >= b && n.at < b + 4);
    if (!bar.length) continue;
    const score = (c) => bar.reduce((s, n, i) => s + (TRIAD[c].includes(n.m % 12) ? n.d * (i ? 1 : 1.5) : 0), 0);
    bar[0].ch = ['C', 'F', 'G'].reduce((a, c) => (score(c) > score(a) ? c : a));
  }
  return out;
}
const PIANO_STEPS = [
  { name: '반짝 건반', icon: '✨', ask: '반짝이는 건반을 차례로 눌러요' },
  { name: '계이름', icon: '도', ask: '계이름을 보고 눌러요' },
  { name: '오선 악보', icon: '🎼', ask: '악보를 보고 눌러요' },
  { name: '박자', icon: '🥁', ask: '동그라미에 올 때 아무 건반이나 눌러요' },
  { name: '왼손 반주', icon: '🤲', ask: '왼손은 화음, 오른손은 가락을 눌러요' },
];

// ───────── 태권도 ─────────
/** need: 승급 심사를 볼 수 있는 연습 횟수. 다음 띠로 가려면 지금 띠의 태극(흰띠 = 1장 … 빨간띠 = 4장)을 외워야 한다 */
const BELTS = [
  { id: 'white', name: '흰띠', colors: ['#ffffff'], need: 0 },
  { id: 'yellow', name: '노란띠', colors: ['#ffd43b'], need: 4 },
  { id: 'blue', name: '파란띠', colors: ['#1c7ed6'], need: 12 },
  { id: 'red', name: '빨간띠', colors: ['#e03131'], need: 24 },
  { id: 'poom', name: '품띠', colors: ['#e03131', '#212529'], need: 40 },
];
const TKD_MOVES = {
  low: '아래막기', punch: '몸통지르기', in: '몸통막기', high: '얼굴막기', kick: '앞차기', face: '얼굴지르기', double: '두번지르기', neck: '손날 목치기', hand: '한손날막기',
  guard: '손날막기', spear: '편손끝찌르기', swallow: '제비품치기', side: '옆차기', out: '바깥막기', back: '등주먹치기',
};
/*
 * 태극 품새: 한 칸이 한 품. 앞 글자 = 보는 쪽(F 앞, L 왼쪽, R 오른쪽, B 처음 자리 쪽), 동작.쓰는 쪽(l 왼, r 오른), +는 한 품에서 이어 하는 동작.
 * 공개 자료 두 곳(taekwondonation.com, Yong Gi Taekwondo)의 순서를 맞춰 보고 옮겼다. 동작 수는 20·23·30·27. parts = 연습 토막의 첫 품.
 */
const TAEGEUK = [
  { name: '태극 1장', parts: [1, 5, 11, 15], seq: 'L:low.l L:punch.r R:low.r R:punch.l F:low.l F:punch.r R:in.l R:punch.r L:in.r L:punch.l F:low.r F:punch.l L:high.l L:kick.r+punch.r R:high.r R:kick.l+punch.l B:low.l B:punch.r' },
  { name: '태극 2장', parts: [1, 7, 11, 15], seq: 'L:low.l L:punch.r R:low.r R:punch.l F:in.r F:in.l L:low.l L:kick.r+face.r R:low.r R:kick.l+face.l F:high.l F:high.r R:in.r L:in.l B:low.l B:kick.r+punch.r B:kick.l+punch.l B:kick.r+punch.r' },
  { name: '태극 3장', parts: [1, 5, 11, 17], seq: 'L:low.l L:kick.r+double.r R:low.r R:kick.l+double.l F:neck.r F:neck.l L:hand.l L:punch.r R:hand.r R:punch.l F:in.r F:in.l R:low.l R:kick.r+double.r L:low.r L:kick.l+double.l B:low.l+punch.r B:low.r+punch.l B:kick.l+low.l+punch.r B:kick.r+low.r+punch.l' },
  { name: '태극 4장', parts: [1, 5, 9, 14], seq: 'L:guard.l L:spear.r R:guard.r R:spear.l F:swallow.r F:kick.r+punch.l F:side.l F:side.r+guard.r R:out.l R:kick.r+in.r L:out.r L:kick.l+in.l B:swallow.r B:kick.r+back.r R:in.l R:punch.r L:in.r L:punch.l B:in.l+double.r B:in.r+double.l' },
];
const TKD_LIVES = 3; // 심사에서 이만큼 틀리면 다시 도전
/** 품새 → [{ id, side, dir, n: 몇째 품 }]. part 0~3이면 그 토막만, 없으면 전체 */
function taegeuk(form, part) {
  const T = TAEGEUK[form];
  const all = T.seq.split(' ').flatMap((u, i) => {
    const [dir, moves] = u.split(':');
    return moves.split('+').map((m) => ({ id: m.split('.')[0], side: m.split('.')[1], dir, n: i + 1 }));
  });
  if (!(part >= 0 && part < 4)) return all;
  return all.filter((m) => m.n >= T.parts[part] && m.n < (T.parts[part + 1] || 99));
}
/** 그 품새에 나오는 동작들 (단추 차례) */
const taegeukMoves = (form) => Object.keys(TKD_MOVES).filter((id) => taegeuk(form).some((m) => m.id === id));
/** 지금 승급 심사를 볼 수 있는지 */
const canPromote = (save) => save.tkdBelt < BELTS.length - 1 && save.tkdCount >= BELTS[save.tkdBelt + 1].need;
