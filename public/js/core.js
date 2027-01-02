'use strict';
/*
 * 공통 기반: 캔버스 크기·좌표 변환, 입력, 그리기 도구, 소리·음성, 저장, 장면 전환, 게임 루프.
 * 모든 좌표는 논리 해상도 1280×720 기준이고, 화면 비율에 맞춰 레터박스로 확대·축소한다.
 */
const W = 1280;
const H = 720;
const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d'); // 잠깐 다른 종이에 그릴 때만 바꾼다 (shop-art.js stickerImage)
const view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

/** 장면 모음. 각 장면은 enter/update/render/onDown/onMove/onUp/onPause와 pausable을 가질 수 있다. */
const Scenes = {};

/** 전역 상태 */
const G = {
  state: 'TITLE',
  scene: null,
  paused: false,
  portrait: false,
  modal: false,
  save: null,
  hits: 0, // 오늘 잘한 횟수 (addPoint로 1점씩 받은 수)
  buttons: [], // 이번 프레임에 그린 버튼 (입력 판정용)
  pressed: new Map(), // pointerId → 버튼 key
  fx: [],
  toast: null, // { text, t }
  replay: null, // 지나간 날 활동을 다시 하는 중이면 { day, home: 원래 날짜 } (calendar.js)
  admin: null, // 관리자 모드(연습장)면 { save: 아이의 진짜 진도, single … } (admin.js)
  guide: null, // 짝꿍 안내 중이면 { id, i, t, done } (guide.js)
  dayLog: { bonus: false, crossings: 0, route: null }, // 하교 화면 칭찬용 오늘 기록
};

// ───────────────────────── 도구 ─────────────────────────
const U = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  inRect: (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
  overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  /** 이름 뒤 호격 조사: 받침 있으면 '아', 없으면 '야' */
  callName(name) {
    const ch = name.charCodeAt(name.length - 1);
    const batchim = ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
    return name + (batchim ? '아' : '야');
  },
};

// ───────────────────────── 저장 ─────────────────────────
const SAVE_KEY = 'hakgyo-ganeun-gil.save.v1';

function defaultSave() {
  return {
    day: 1,
    maxDay: 1, // 가 본 날 가운데 가장 뒤 (달력에서 여기까지 다시 할 수 있다)
    arrivedDay: 0, // 등굣길을 마친 날 (같은 날 다시 시작하면 도착 화면으로)
    doneDay: 0, // 하교까지 마친 날
    todayDay: 0, // todayPeriod가 가리키는 날
    todayPeriod: 0, // 오늘 마친 칸 수 (Day.schedule 순서, 같은 날 다시 오면 이어 하기)
    bonusDay: 0, // 추천 코디 보너스를 받은 날 (하루 한 번)
    avatar: { name: '친구', buddy: '토토', look: { ...Wardrobe.DEFAULT_LOOK } },
    owned: [], // 편의점에서 산 꾸미기 아이템 '갈래:이름' (wardrobe.js)
    show: {}, // 걸어 둔 작품 { 자리: 'a:그림' 또는 'b:도화지 번호' } (show.js). null이면 옛 저장이라 처음 볼 때 채운다
    stickers: [], // { id, x, y, page, size, rot } (sticker-book.js), x가 null이면 상자 안
    bookPage: 0, // 스티커북에서 마지막으로 본 도화지
    plantStage: 0, // 돌봄 화분: 0 씨앗 → 1 새싹 → 2 잎 → 3 꽃봉오리 → 4 꽃
    englishDay: 0, // 방과후 영어를 마친 날 (하루 한 번)
    mood: 60, // 오늘의 기분 0~100 (mood.js)
    morningDay: 0, // 아래 둘이 가리키는 날 (scenes/morning.js)
    greetDay: 0, // greetBits가 가리키는 날 (greet.js)
    greetBits: 0, // 오늘 나온 인사
    clockDay: 0, // clockT가 가리키는 날
    clockT: 0, // 아침 시계: 일어난 뒤 쓴 시간 (초, school-clock.js)
    morningAt: 0, // 아침에 일어나기에서 마치거나 넘긴 일의 수 (6이면 등교준비로)
    morningBits: 0, // 오늘 점수를 받은 아침 일 (비트)
    moodDay: 0, // mood가 가리키는 날
    happyDay: 0, // 좋은 기분으로 집에 온 포인트를 받은 날
    snacks: [], // 가방에 담은 간식 id (data/snack.js), 3개까지
    snackDay: 0, // snackN이 가리키는 날
    snackN: 0, // 오늘 먹은 간식 수
    points: 0, // 모은 포인트: 잘할 때마다 1점(addPoint), 수업을 마치면 10점 (data/shop.js)
    onTimeDay: 0, // 제시간 등교 포인트를 받은 날 (하루 한 번)
    piano: {}, // 피아노 학원에서 마친 단계 { 노래: 비트 (1단계 = 1, 2단계 = 2, 3단계 = 4 …) }
    mySong: [], // 피아노 「우리 집 노래」 [[건반 번호, 박 수], …] (data/academy.js ownSong)
    academyDay: 0, // 아래 세 숫자가 가리키는 날
    pianoIn: 0, // 오늘 학원에 들어간 횟수 (하루 두 번까지)
    artIn: 0,
    tkdIn: 0,
    pianoDay: 0, // 학원 포인트를 받은 날 (학원마다 하루 한 번)
    artDay: 0,
    tkdDay: 0,
    tkdCount: 0, // 태권도 연습에 성공한 날 수 (줄지 않는다)
    tkdBelt: 0, // 지금 띠 (data/academy.js BELTS의 차례)
    plantDay: 0, // 화분이 마지막으로 자란 날 (하루 한 번)
    myColors: [], // 그림 그릴 때 만든 색 (최근 것이 앞, paint.js)
    used: {}, // 수업에서 이미 나온 문제 { 종류: [이름, 나온 순서대로] } (fresh.js)
    guides: {}, // 이미 본 짝꿍 안내 { 안내 이름: true } (guide.js)
    report: { subj: {}, done: {}, missed: [] }, // 부모님 화면에 보이는 배움 기록 (learn-log.js)
  };
}

const Store = {
  load() {
    try {
      return Store.clean(JSON.parse(localStorage.getItem(SAVE_KEY))) || defaultSave();
    } catch (e) {
      return defaultSave(); // 저장 값이 깨졌으면 처음부터
    }
  },
  /** 저장 값(옛 형식·불러온 파일 포함)을 지금 형식으로 맞춘다. 모르는 값은 버리고, 우리 저장 값이 아니면 null */
  clean(s) {
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const list = (v) => (Array.isArray(v) ? v : []);
    const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const count = (v, max = 1e7) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
    if (!s || typeof s !== 'object' || !Number.isInteger(s.day) || s.day < 1 || s.day > 99999) return null;
    const d = defaultSave();
    for (const k in d) if (typeof d[k] === 'number' && Number.isInteger(s[k]) && s[k] >= 0) d[k] = s[k];
    d.maxDay = Math.max(d.maxDay, d.day);
    d.bookPage = Math.min(d.bookPage, 3);
    d.plantStage = Math.min(d.plantStage, 4);
    d.tkdBelt = Math.min(d.tkdBelt, BELTS.length - 1);
    d.mood = Math.min(d.mood, MOOD.max);
    d.clockT = Number.isFinite(s.clockT) ? U.clamp(Math.floor(s.clockT), 0, SCHOOL_TIME) : 0;
    d.snacks = list(s.snacks).filter((x) => snackOf(x)).slice(0, SNACK_BAG);
    for (const [k, v] of Object.entries(obj(s.piano))) if (k === 'own' || SONGS.some((x) => x.id === k)) d.piano[k] = count(v, 31);
    d.mySong = list(s.mySong).filter((n) => Array.isArray(n) && n[0] >= 60 && n[0] <= 84 && [0, 2, 4, 5, 7, 9, 11].includes(n[0] % 12) && OWN_LENGTHS.some(([v]) => v === n[1])).slice(0, OWN_MAX).map(([m, v]) => [m, v]);
    const avatar = obj(s.avatar);
    for (const k of ['name', 'buddy']) d.avatar[k] = text(avatar[k], 6).trim() || d.avatar[k];
    for (const k in d.avatar.look) if (/^#?[\w-]{1,20}$/.test(text(obj(avatar.look)[k], 99))) d.avatar.look[k] = avatar.look[k];
    if (Array.isArray(s.owned)) {
      const known = (x) => typeof x === 'string' && Object.keys(Wardrobe.ITEMS).some((cat) => Wardrobe.ITEMS[cat].some((it) => it.price && x === `${cat}:${it.id}`));
      d.owned = [...new Set(s.owned.filter(known))];
    } else {
      // v1.15까지의 저장: 모은 별은 1개를 1점으로, 별로 연 아이템은 산 것으로 바꾼다
      d.points += count(s.totalStars);
      d.owned = Wardrobe.ownedFromOld(count(s.totalStars), list(s.unlockedItems), d.avatar.look);
    }
    d.show = s.show === undefined ? null : Show.clean(obj(s.show));
    d.stickers = list(s.stickers).filter((x) => x && text(x.id, 99) && x.id.length <= 16).map((x) => {
      const out = { id: x.id, x: null, y: null };
      if (Number.isFinite(x.x) && Number.isFinite(x.y)) Object.assign(out, { x: x.x, y: x.y });
      for (const [k, max] of [['page', 3], ['size', 2], ['rot', 7]]) if (Number.isInteger(x[k])) out[k] = U.clamp(x[k], 0, max);
      return out;
    });
    d.myColors = list(s.myColors).filter((x) => /^#[0-9a-f]{6}$/.test(x)).slice(0, 5);
    for (const [k, v] of Object.entries(obj(s.used))) d.used[k] = list(v).filter((x) => typeof x === 'string');
    for (const [k, v] of Object.entries(obj(s.guides))) if (v) d.guides[k] = true;
    const r = obj(s.report);
    for (const [k, v] of Object.entries(obj(r.subj))) {
      const n = count(obj(v).n);
      if (n) d.report.subj[k] = { n, ok: count(v.ok, n), last: list(v.last).map((x) => (x ? 1 : 0)).slice(-10) };
    }
    for (const [k, v] of Object.entries(obj(r.done))) d.report.done[k] = count(v);
    d.report.missed = list(r.missed).filter((m) => m && text(m.key, 9)).slice(-60).map((m) => ({
      key: text(m.key, 300), kind: text(m.kind, 20), text: text(m.text, 200), answer: text(m.answer, 100), wrong: text(m.wrong, 100), n: count(m.n) || 1, day: count(m.day), ok: !!m.ok,
    }));
    return d;
  },
  persist() {
    if (G.admin) return; // 연습장에서는 저장하지 않는다
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(G.replay ? { ...G.save, day: G.replay.home } : G.save));
    } catch (e) {
      /* 저장 공간을 못 쓰는 브라우저: 이번 실행 동안만 유지 */
    }
  },
};

// ───────────────────────── 음성·효과음 ─────────────────────────
const Voice = {
  ok: 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined',
  /** 한국어 기기 음성이 있는지 */
  hasKorean() {
    if (!this.ok) return false;
    return speechSynthesis.getVoices().some((x) => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith('ko'));
  },
  /** 문장 읽기: 미리 만든 음성 파일(Speech)이 있으면 그것을, 없으면 기기 음성 */
  speak(text, { rate = 0.95, asked = false } = {}) {
    const clean = Voice.clean(text);
    if (!asked && !SoundSet.voice && /[가-힣]/.test(clean)) return; // 음성을 껐으면 영어 소리만
    if (!clean) return;
    if (Speech.say(clean)) return;
    this.synth(clean, rate);
  },
  /** 🔊를 눌러 달라고 한 것: 음성을 꺼 두었어도 읽는다 */
  ask(text) {
    if (Array.isArray(text)) this.speakAll(text, { asked: true });
    else this.speak(text, { asked: true });
  },
  /** 여러 토막을 차례로 읽기 (한국어 안내 + 영어 글자·낱말). 파일이 하나라도 없으면 모두 기기 음성 */
  speakAll(parts, { asked = false } = {}) {
    const list = parts.map((p) => Voice.clean(p)).filter((p) => p && (asked || SoundSet.voice || !/[가-힣]/.test(p)));
    if (!list.length) return;
    if (list.every((p) => Speech.has(p))) Speech.sayAll(list);
    else list.forEach((p, i) => this.synth(p, 0.9, { queue: i > 0, lang: /[가-힣]/.test(p) ? 'ko' : 'en' }));
  },
  clean(text) {
    return text.replace(/\p{Extended_Pictographic}|️/gu, '').replace(/\s+/g, ' ').trim();
  },
  synth(clean, rate = 0.95, { queue = false, lang = 'ko' } = {}) {
    Speech.stop();
    if (!this.ok) return;
    try {
      if (!queue) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = lang === 'en' ? 'en-US' : 'ko-KR';
      u.rate = rate;
      u.pitch = 1.1;
      const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith(lang === 'en' ? 'en-us' : 'ko'));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {
      /* 음성 미지원 */
    }
  },
  stop() {
    Speech.stop();
    if (this.ok) speechSynthesis.cancel();
  },
};

/**
 * 미리 만든 음성 파일 (dev-korean-tts-generator 스킬, edge-tts).
 * audio/<묶음>/manifest.json: 원문 → { normal, slow } mp3. 받아쓰기(dictation), 고정 안내 말(lines), 영어 글자·낱말(english) 세 묶음.
 */
const Speech = {
  banks: ['dictation', 'lines', 'english'],
  items: {}, // 원문 → { normal: 경로, slow: 경로 }
  audio: null,
  last: null, // 시험용: 마지막으로 재생한 { text, slow, src }
  async load() {
    await Promise.all(this.banks.map(async (bank) => {
      try {
        const res = await fetch(`audio/${bank}/manifest.json`, { cache: 'no-cache' });
        if (!res.ok) return;
        const items = (await res.json()).items || {};
        for (const [text, it] of Object.entries(items)) {
          if (!it.slow && this.items[text] && this.items[text].slow) continue; // 받아쓰기에도 있는 말은 느린 음성이 있는 쪽을 쓴다
          this.items[text] = { normal: `audio/${bank}/${it.normal}`, slow: it.slow ? `audio/${bank}/${it.slow}` : null };
        }
      } catch (e) {
        /* 파일이 없으면 기기 음성 */
      }
    }));
  },
  has(text) {
    return !!this.items[text];
  },
  /** 파일이 있으면 재생하고 true, 없으면 false (소리 없음) */
  say(text, { slow = false } = {}) {
    const it = this.items[text];
    if (!it) return false;
    if (Voice.ok) speechSynthesis.cancel();
    this.stop();
    const src = slow && it.slow ? it.slow : it.normal;
    const a = new Audio(src);
    this.audio = a;
    // 인터넷이 없고 저장해 둔 것도 없으면 기기 음성으로 읽는다
    a.onerror = () => {
      if (this.audio === a) Voice.synth(this.last.text, slow ? 0.6 : 0.95, { lang: /[가-힣]/.test(this.last.text) ? 'ko' : 'en' });
    };
    this.last = { text, slow, src };
    a.play().catch(() => {});
    return true;
  },
  /** 이어 읽는 중이고 text를 아직 끝까지 못 읽었다 */
  waiting(text) {
    const a = this.audio;
    return !!a && !a.error && this.has(text) && !(this.last.text === text && a.ended);
  },
  /** 여러 파일을 이어서 재생. 휴대폰이 막지 않도록 오디오 하나로 이어 간다 */
  sayAll(list) {
    if (!this.say(list[0])) return;
    const a = this.audio;
    let i = 0;
    a.onended = () => {
      if (this.audio !== a || ++i >= list.length) return;
      this.last = { text: list[i], slow: false, src: this.items[list[i]].normal };
      a.src = this.last.src;
      a.play().catch(() => {});
    };
  },
  stop() {
    if (this.audio) this.audio.pause();
    this.audio = null;
  },
};

const Sfx = {
  ac: null,
  init() {
    // 휴대폰은 첫 터치 이후에만 소리를 낼 수 있어 「학교 가기」에서 켠다.
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ac = new AC();
    }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },
  tone(freq, dur, type = 'sine', vol = 0.12, delay = 0) {
    if (!this.ac) return;
    const t0 = this.ac.currentTime + delay;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  },
  tap() { this.tone(520, 0.08, 'triangle', 0.08); },
  good() { this.tone(660, 0.12); this.tone(990, 0.2, 'sine', 0.12, 0.1); },
  bad() { this.tone(240, 0.22, 'triangle', 0.1); },
  whistle() { this.tone(2100, 0.14, 'square', 0.05); this.tone(2100, 0.3, 'square', 0.05, 0.18); },
};

// ───────────────────────── 그리기 ─────────────────────────
const D = {
  font(size, weight = 700) {
    return `${weight} ${size}px ${FONT}`;
  },
  path(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
  rr(x, y, w, h, r, fill, stroke, lw = 3) {
    D.path(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  },
  circle(x, y, r, fill, stroke, lw = 3) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  },
  text(s, x, y, o = {}) {
    const { size = 32, color = '#2b2d42', align = 'center', weight = 700, base = 'middle', outline = null } = o;
    ctx.font = D.font(size, weight);
    ctx.textAlign = align;
    ctx.textBaseline = base;
    if (outline) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, size / 5);
      ctx.strokeStyle = outline;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  },
  emoji(e, x, y, size) {
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(e, x, y);
  },
  /** 버튼을 그리고 이번 프레임 입력 판정 목록에 넣는다. */
  button(b) {
    const key = b.id || b.label;
    const down = [...G.pressed.values()].includes(key);
    const fill = b.disabled ? '#ced4da' : b.fill || '#ffffff';
    const dy = down ? 4 : 0;
    D.rr(b.x, b.y + 6, b.w, b.h, b.r || 22, 'rgba(0,0,0,0.18)');
    D.rr(b.x, b.y + dy, b.w, b.h, b.r || 22, fill, b.stroke || 'rgba(0,0,0,0.12)', 3);
    if (b.draw) b.draw(b.x, b.y + dy);
    else if (b.label) D.text(b.label, b.x + b.w / 2, b.y + dy + b.h / 2 + 2, { size: b.size || 36, color: b.disabled ? '#868e96' : b.color || '#2b2d42' });
    G.buttons.push({ ...b, key });
  },
  /** 아래쪽 안내 줄: 짝꿍 + 문장 + 🔊 */
  msgBar(text, x = 20, w = 740) {
    D.emoji('🐶', x + 44, 656, 64);
    D.rr(x + 90, 612, w - 90, 92, 26, 'rgba(255,255,255,0.95)', '#2b2d42', 3);
    let size = 32;
    ctx.font = D.font(size);
    while (size > 22 && ctx.measureText(text).width > w - 120) ctx.font = D.font(--size);
    D.text(text, x + 90 + (w - 90) / 2, 659, { size });
    if (Voice.ok) D.button({ id: 'speak-msg', x: x + w + 12, y: 610, w: 96, h: 96, label: '🔊', size: 44, onTap: () => Voice.ask(text) });
  },
  /** 화면 전체를 덮어 아래 버튼·입력을 막는다 (오버레이용). */
  blocker() {
    G.buttons.push({ x: 0, y: 0, w: W, h: H, key: '__blocker' });
  },
  /** 말풍선: 꼬리 끝이 (x, y)이고 풍선은 위쪽에 그린다. */
  /** o.speak: 누르면 읽어 준다 (🔊 표시) */
  bubble(x, y, text, o = {}) {
    const say = text;
    if (o.speak && Voice.ok) text += ' 🔊';
    const size = o.size || 30;
    ctx.font = D.font(size);
    const tw = ctx.measureText(text).width;
    const w = tw + 44;
    const h = size + 34;
    let bx = x - w / 2;
    if (o.minX !== undefined) bx = Math.max(o.minX, bx);
    if (o.maxX !== undefined) bx = Math.min(o.maxX - w, bx);
    const by = y - 16 - h;
    D.rr(bx, by, w, h, 18, o.fill || '#ffffff', o.stroke || '#2b2d42', 3);
    ctx.beginPath();
    ctx.moveTo(x - 12, by + h - 2);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 12, by + h - 2);
    ctx.closePath();
    ctx.fillStyle = o.fill || '#ffffff';
    ctx.fill();
    ctx.strokeStyle = o.stroke || '#2b2d42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, by + h);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 12, by + h);
    ctx.stroke();
    D.text(text, bx + w / 2, by + h / 2 + 2, { size, color: o.color || '#2b2d42' });
    // 조이스틱과 겹치는 쪽은 걷기가 먼저다
    const cut = by + h > 390 ? Math.max(0, 320 - bx) : 0;
    if (o.speak && Voice.ok && !G.paused && !G.guide && w - cut > 50) G.buttons.unshift({ x: bx + cut, y: by - 8, w: w - cut, h: h + 24, key: 'bubble-speak', onTap: () => Voice.ask(say) });
  },
};

// ───────────────────────── 장면·일시정지 ─────────────────────────
function goto(name, arg) {
  if (G.replay && name !== 'LESSON') Replay.end(); // 다시 하기는 수업 화면 안에서만
  if (G.admin) name = Admin.route(name);
  Greet.cur = null;
  Show.sheets = {}; // 스티커북이 바뀌었을 수 있으니 도화지 그림을 새로 만든다
  const prev = G.scene;
  if (prev && prev.three) {
    World3D.dispose(prev.three);
    prev.three = null;
  }
  G.state = name;
  G.scene = Scenes[name];
  G.paused = false;
  G.guide = null;
  G.fx = [];
  G.pressed.clear();
  Input.keys.clear();
  if (G.scene.enter) G.scene.enter(arg);
}

function pause() {
  if (!G.scene || !G.scene.pausable || G.paused) return;
  G.paused = true;
  G.pressed.clear();
  Input.keys.clear();
  Voice.stop();
  if (G.scene.onPause) G.scene.onPause();
}

function resume() {
  if (G.portrait) return;
  G.paused = false;
  lastTime = performance.now();
}

/** 잘했을 때 1점: (sx, sy) 화면 위치에서 포인트 칸으로 동전이 날아간다. 10점씩 받는 것은 addPoints (shop-art.js) */
function addPoint(sx, sy) {
  G.hits++;
  G.save.points++;
  G.dayLog.points = (G.dayLog.points || 0) + 1;
  Store.persist();
  G.fx.push({ x: sx, y: sy, t: 0 });
  Sfx.good();
}

function showToast(text) {
  G.toast = { text, t: 3 };
}

// ───────────────────────── 입력 ─────────────────────────
const Input = { keys: new Set() };

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  const cx = e.clientX - r.left;
  const cy = e.clientY - r.top;
  return { id: e.pointerId, cx, cy, x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale };
}

function topButtonAt(p) {
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    if (U.inRect(p, G.buttons[i])) return G.buttons[i];
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Sfx.init(); // 브라우저는 첫 터치 뒤에야 소리를 허락한다
  if (G.modal) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  const p = toLogical(e);
  const b = topButtonAt(p);
  if (b) {
    G.pressed.set(e.pointerId, b.key);
    return;
  }
  if (!G.paused && G.scene.onDown) G.scene.onDown(p);
});

canvas.addEventListener('pointermove', (e) => {
  if (G.modal || G.pressed.has(e.pointerId)) return;
  const p = toLogical(e);
  if (!G.paused && G.scene.onMove) G.scene.onMove(p);
});

function pointerEnd(e, cancelled) {
  const p = toLogical(e);
  if (G.pressed.has(e.pointerId)) {
    const key = G.pressed.get(e.pointerId);
    G.pressed.delete(e.pointerId);
    const b = topButtonAt(p);
    if (!cancelled && b && b.key === key && !b.disabled && b.onTap) b.onTap();
    return;
  }
  if (!G.paused && G.scene.onUp) G.scene.onUp(p, cancelled);
}
canvas.addEventListener('pointerup', (e) => pointerEnd(e, false));
canvas.addEventListener('pointercancel', (e) => pointerEnd(e, true));

const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
window.addEventListener('keydown', (e) => {
  if (G.modal) return;
  if (KEYMAP[e.code]) {
    e.preventDefault();
    if (!G.paused && !G.guide) Input.keys.add(KEYMAP[e.code]);
  }
  if (e.code === 'Escape') (G.paused ? resume : pause)();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) Input.keys.delete(KEYMAP[e.code]);
});
window.addEventListener('blur', () => Input.keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// ───────────────────────── 화면 크기·방향 ─────────────────────────
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  canvas.width = Math.round(iw * dpr);
  canvas.height = Math.round(ih * dpr);
  canvas.style.width = iw + 'px';
  canvas.style.height = ih + 'px';
  const s = Math.min(iw / W, ih / H);
  view.scale = s;
  view.ox = (iw - W * s) / 2;
  view.oy = (ih - H * s) / 2;
  view.dpr = dpr;
  World3D.resize();
  const portrait = ih > iw;
  G.portrait = portrait;
  document.getElementById('rotate').hidden = !portrait;
  if (portrait) pause();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);

// ───────────────────────── HUD·오버레이 ─────────────────────────
function drawHud() {
  D.rr(14, 12, 150, 80, 22, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
  drawCoin(48, 52, 23);
  const pts = String(G.save.points);
  D.text(pts, 116, 54, { size: pts.length > 4 ? 25 : pts.length > 3 ? 31 : 38, color: '#2b2d42' });
  Mood.drawHud();
  const day = G.save.day;
  if (G.scene.morningClock) SchoolClock.drawHud();
  else {
    D.rr(330, 12, 196, 80, 22, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`${day}일째`, 428, 35, { size: 29 });
    D.text(`${Day.weekdayName(day)} ${Day.weatherInfo(day).icon}`, 428, 69, { size: 26, color: '#495057' });
  }
  if (!G.paused && !G.guide) {
    D.button({
      id: 'pause', x: 1172, y: 12, w: 96, h: 96, fill: '#ffffff',
      draw: (x, y) => {
        D.rr(x + 30, y + 26, 12, 44, 4, '#2b2d42');
        D.rr(x + 54, y + 26, 12, 44, 4, '#2b2d42');
      },
      onTap: pause,
    });
  }
}

/** 레터박스 바깥까지 화면 전체를 덮는 사각형 (논리 좌표) */
function fillScreen(color) {
  ctx.fillStyle = color;
  ctx.fillRect(-view.ox / view.scale, -view.oy / view.scale, window.innerWidth / view.scale, window.innerHeight / view.scale);
}

function drawPauseOverlay() {
  fillScreen('rgba(20, 24, 40, 0.6)');
  D.blocker();
  const help = Guide.current(); // 이 장면에 다시 볼 안내가 있으면 버튼 한 줄 더
  const top = help ? 50 : 100;
  D.rr(340, top, 600, help ? 626 : 520, 36, '#fffdf7', '#2b2d42', 4);
  D.text(G.portrait ? '화면을 옆으로 돌려 주세요' : '잠깐 쉬어요', 640, top + 62, { size: 48 });
  if (help) D.button({ id: 'guide-replay', x: 440, y: 280, w: 400, h: 96, label: '❓ 방법 보기', fill: '#ffe066', size: 36, disabled: G.portrait, onTap: () => Guide.replay() });
  D.button({ id: 'resume', x: 440, y: top + 114, w: 400, h: 100, label: '▶ 계속하기', fill: '#06d6a0', color: '#fff', size: 40, disabled: G.portrait, onTap: resume });
  D.button({ id: 'to-title', x: 440, y: help ? 392 : 330, w: 400, h: 96, label: '처음으로', size: 36, onTap: () => goto('TITLE') });
  const y = help ? 510 : 450;
  [['music', '🎵 음악'], ['voice', '💬 음성']].forEach(([k, label], i) => {
    const on = SoundSet[k];
    D.button({ id: k + '-toggle', x: 440 + i * 206, y, w: 194, h: 104, label: '', fill: on ? '#d3f9d8' : '#e9ecef', disabled: G.portrait, onTap: () => SoundSet.toggle(k), draw: (x, yy) => {
      D.text(label, x + 97, yy + 34, { size: 32, color: on ? '#2b2d42' : '#868e96' });
      D.text(on ? '켜짐 ✔' : '꺼짐', x + 97, yy + 76, { size: 27, color: on ? '#2b8a3e' : '#868e96' });
    } });
  });
}

function updateFx(dt) {
  if (G.toast) {
    G.toast.t -= dt;
    if (G.toast.t <= 0) G.toast = null;
  }
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter((f) => f.t < (f.life || 0.8));
}

function drawToast() {
  if (!G.toast) return;
  ctx.font = D.font(32);
  const w = ctx.measureText(G.toast.text).width + 60;
  const y = (G.scene.toastY && G.scene.toastY()) || 118; // 장면이 문제를 가리지 않는 자리를 줄 수 있다
  D.rr(640 - w / 2, y, w, 70, 35, '#fff9db', '#f59f00', 4);
  D.text(G.toast.text, 640, y + 37, { size: 32 });
}

function drawFx() {
  for (const f of G.fx) {
    if (f.mood) {
      D.text(`기분 +${f.mood}`, f.x, f.y - 14 * Math.min(1, f.t / 0.4), { size: 27, color: '#e8590c', outline: '#ffffff' });
      continue;
    }
    if (f.points) {
      // 포인트: 제자리에서 떠오른다
      const y = f.y - 70 * Math.min(1, f.t / 0.6);
      drawCoin(f.x - 46, y, 26);
      D.text('+' + f.points, f.x + 24, y + 2, { size: 46, color: '#d9480f', outline: '#ffffff' });
      continue;
    }
    const k = Math.min(1, f.t / 0.8);
    const e = 1 - (1 - k) * (1 - k);
    const x = U.lerp(f.x, 56, e);
    const y = U.lerp(f.y, 53, e) - Math.sin(k * Math.PI) * 80;
    drawCoin(x, y, 30 - 6 * k);
  }
}

// ───────────────────────── 루프 ─────────────────────────
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!G.paused) {
    if (G.guide) G.guide.t += dt;
    // 짝꿍 안내 중에는 장면의 시간이 멈춘다 (dt 0). 카메라를 맞춰야 하는 장면만 guideLive
    if (G.scene.update) G.scene.update(G.guide && !G.scene.guideLive ? 0 : dt);
    if (G.scene.pausable && !G.guide) Mood.tick(dt);
    updateFx(dt);
  }
  Music.tick(dt);
  World3D.render(G.scene.three);
  render();
  requestAnimationFrame(frame);
}

function render() {
  // 2D 캔버스는 투명한 HUD 층이다 (아래에 3D 캔버스가 있음)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = view.dpr * view.scale;
  ctx.setTransform(k, 0, 0, k, view.dpr * view.ox, view.dpr * view.oy);
  G.buttons = [];
  G.scene.render();
  if (G.scene.pausable) drawHud();
  if (G.guide) Guide.render();
  drawFx();
  drawToast();
  if (G.paused) drawPauseOverlay();
  if (G.admin) Admin.drawBar();
}
