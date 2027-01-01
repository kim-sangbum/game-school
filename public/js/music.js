'use strict';
/*
 * 배경음악 (plan.md v1.19): data/music.js의 악보를 Web Audio로 그 자리에서 연주한다.
 *  - Music.want()가 지금 화면에 맞는 곡을 고르고, 바뀌면 작아졌다가 새 곡을 시작한다. 듣고 집중하는 수업(국어·수학·영어·음악·피아노)에는 없다.
 *  - 말이 나오는 동안은 저절로 작아지고, 멈춤·화면 숨김이면 멎는다.
 *  - 켜고 끄기(음악·음성)는 아이의 진도가 아니라 이 기기의 설정이라 save가 아닌 따로 저장한다 (SoundSet).
 */
const SOUND_KEY = 'hakgyo-ganeun-gil.sound.v1';
const SoundSet = {
  music: true,
  voice: true,
  load() {
    try {
      const v = JSON.parse(localStorage.getItem(SOUND_KEY)) || {};
      this.music = v.music !== false;
      this.voice = v.voice !== false;
    } catch (e) { /* 처음이거나 못 읽으면 둘 다 켬 */ }
  },
  toggle(k) {
    this[k] = !this[k];
    try { localStorage.setItem(SOUND_KEY, JSON.stringify({ music: this.music, voice: this.voice })); } catch (e) { /* 이번 실행 동안만 */ }
    if (k === 'voice' && !this.voice) Voice.stop();
    Sfx.tap();
  },
};
SoundSet.load();

const MUSIC_VOL = 0.34;
const MUSIC_FORM = ['a', 'a2', 'b', 'a2'];
/** 악기: [배음, 크기, 길이(초) …] 모양, 사라지는 시간, 시작하는 시간 */
const MUSIC_TONES = {
  bell: { parts: [['sine', 1, 1], ['sine', 3, 0.22], ['sine', 5.4, 0.07]], ring: 0.9, up: 0.004 },
  box: { parts: [['sine', 2, 0.9], ['sine', 4, 0.2], ['sine', 8, 0.05]], ring: 0.75, up: 0.003 },
  wood: { parts: [['sine', 1, 1], ['sine', 4, 0.3]], ring: 0.28, up: 0.003 },
  pluck: { parts: [['triangle', 1, 1], ['sine', 2, 0.25]], ring: 0.3, up: 0.004 },
  whistle: { parts: [['sine', 2, 0.8], ['triangle', 2, 0.18]], ring: 0.1, up: 0.025, hold: true },
  reed: { parts: [['triangle', 1, 0.9], ['sine', 3, 0.16]], ring: 0.09, up: 0.02, hold: true },
  bass: { parts: [['triangle', 1, 1], ['sine', 2, 0.25]], ring: 0.26, up: 0.006 },
};
const musicHz = (m) => 440 * 2 ** ((m - 69) / 12);

const Music = {
  id: null, // 지금 연주하는 곡
  soft: false, // 비·눈: 같은 곡을 잔잔하게
  out: null, // 지금 곡의 음량
  next: 0, // 다음 마디가 시작하는 시각
  bar: 0,
  held: null, // 곧 바꿀 곡 { id, t }
  noise: null,

  /** 지금 화면에 맞는 곡 이름 (없으면 null) */
  want() {
    const s = G.scene;
    if (!s) return null;
    switch (G.state) {
      case 'TITLE': return 'title';
      case 'MORNING': case 'PREP': return 'morning';
      case 'COMMUTE': {
        const at = s.player && footBox(s.player.x, s.player.y);
        if (s.mode === 'ride' || (at && PLAYGROUNDS.some((P) => U.overlap(at, P)))) return 'play';
        return s.home ? 'gohome' : 'toschool';
      }
      case 'SCHOOL': return 'hall';
      case 'LESSON': {
        if (s.slot.id === 'recess') return 'recess';
        return { lunch: 'meal', paint: 'calm', tidy: 'calm', care: 'calm', spots: 'recess', recess: 'recess', ceremony: 'title' }[s.game.kind] || null;
      }
      case 'HOMEWORK_NOTE': return s.choose ? 'hall' : null; // 선생님 말씀을 듣고 쓰는 동안은 조용히
      case 'GAME_OVER': return 'home';
      case 'STORE': case 'STICKER_BOOK': case 'CALENDAR': case 'GALLERY': case 'ADMIN': return 'shop';
      case 'SNACK': return 'meal';
      case 'ART_ACADEMY': return 'calm';
      case 'TAEKWONDO': return 'recess';
      default: return null;
    }
  },
  talking: () => !!(Speech.audio && !Speech.audio.paused && !Speech.audio.ended) || (Voice.ok && speechSynthesis.speaking),

  /** 게임 루프에서 부른다 */
  tick(dt) {
    const ac = Sfx.ac;
    if (!ac || ac.state !== 'running') return;
    const id = SoundSet.music && !G.paused && !document.hidden && !G.modal ? this.want() : null;
    const soft = id && G.state === 'COMMUTE' && ['rain', 'snow'].includes(Day.weather(G.save.day));
    if (id !== this.id) {
      // 놀이터 가장자리를 스칠 때마다 바뀌지 않게, 잠깐 지켜본 뒤 바꾼다
      if (!this.held || this.held.id !== id) this.held = { id, t: 0 };
      this.held.t += dt;
      if (!this.id || G.paused || this.held.t > 0.7) this.start(id, !!soft);
    } else this.held = null;
    if (!this.id) return;
    this.out.gain.setTargetAtTime(MUSIC_VOL * (this.talking() ? 0.28 : 1), ac.currentTime, 0.12);
    if (this.next < ac.currentTime) this.next = ac.currentTime + 0.05; // 오래 멈췄다 왔을 때
    while (this.next < ac.currentTime + 0.5) this.next = this.playBar(ac, this.out, this.id, this.bar++, this.next, this.soft);
  },
  start(id, soft) {
    const ac = Sfx.ac;
    if (this.out) {
      const old = this.out;
      old.gain.cancelScheduledValues(ac.currentTime);
      old.gain.setTargetAtTime(0, ac.currentTime, 0.12);
      setTimeout(() => old.disconnect(), 900); // 미리 걸어 둔 마디까지 끊는다
    }
    this.id = id;
    this.soft = soft;
    this.held = null;
    this.out = null;
    if (!id) return;
    this.out = ac.createGain();
    this.out.gain.value = 0;
    this.out.connect(ac.destination);
    this.bar = 0;
    this.next = ac.currentTime + 0.15;
  },

  // ───────── 연주 ─────────
  /** n번째 마디를 t부터 걸어 두고, 다음 마디가 시작하는 시각을 돌려준다 (ac는 시험에서 OfflineAudioContext) */
  playBar(ac, out, id, n, t, soft = false) {
    const m = MUSIC[id];
    const e = 30 / (m.bpm * (soft ? 0.84 : 1)); // 8분음표
    const when = (k) => t + e * (k + (k % 1 === 0 && k % 2 ? m.swing : 0));
    const [chord, tune] = m[MUSIC_FORM[Math.floor(n / 4) % 4]][n % 4];
    const pass = Math.floor(n / 16) % 3; // 세 번에 한 번은 반주 위에 작게, 나머지는 번갈아 다른 악기로
    const style = soft ? 'arp' : m.style;
    const lead = soft ? 'box' : pass === 1 ? { bell: 'pluck', box: 'bell', wood: 'whistle', whistle: 'wood', pluck: 'reed', reed: 'pluck' }[m.lead] : m.lead;
    for (const x of musicBar(tune)) {
      this.note(ac, out, lead, m.key + musicStep(x.d), when(x.at), x.len * e, pass === 2 ? 0.13 : 0.22);
      if (pass === 1 && x.at % 4 === 0) this.note(ac, out, 'box', m.key + musicStep(x.d - 2), when(x.at), e, 0.05); // 3도 아래 화음
    }
    const tri = musicChord(chord).map((d) => m.key + musicStep(d));
    const low = tri[0] - (tri[0] > 62 ? 24 : 12);
    if (style === 'arp') {
      this.note(ac, out, 'bass', low, when(0), e * 4, 0.17);
      [0, 1, 2, 1, 0, 1, 2, 1].forEach((i, k) => k && this.note(ac, out, 'pluck', tri[i] - 12, when(k), e, 0.055));
    } else if (style === 'bounce') {
      // 쿵짝쿵짝
      [[0, low], [4, low + 7 - (chord === 7 ? 1 : 0)]].forEach(([k, p]) => this.note(ac, out, 'bass', p, when(k), e, 0.24));
      for (const k of [2, 6]) tri.forEach((p) => this.note(ac, out, 'pluck', p - 12, when(k), e, 0.06));
    } else {
      // 통통 튀는 엇박
      [[0, low], [3, low], [4, low + 7], [7, low + 12]].forEach(([k, p]) => this.note(ac, out, 'bass', p, when(k), e * 0.7, k === 3 || k === 7 ? 0.13 : 0.23));
      for (const k of [1, 2, 5, 6]) tri.forEach((p) => this.note(ac, out, 'pluck', p - 12, when(k), e * 0.5, k % 2 ? 0.035 : 0.06));
    }
    if (m.drum && !soft) {
      const hit = (k, type, vol) => this.drum(ac, out, type, when(k), vol);
      for (const k of m.drum === 'soft' ? [2, 6] : [1, 2, 3, 5, 6, 7]) hit(k, 'shake', k % 2 ? 0.03 : 0.06);
      if (m.drum !== 'soft') {
        hit(0, 'kick', 0.3);
        hit(4, 'kick', 0.26);
        for (const k of [2, 6]) hit(k, m.drum === 'clap' ? 'clap' : 'snare', m.drum === 'clap' ? 0.17 : 0.09);
        if (n % 4 === 3) hit(7, m.drum === 'clap' ? 'clap' : 'snare', 0.1);
      }
    }
    return t + e * 8;
  },
  note(ac, out, tone, midi, t, len, vol) {
    const T = MUSIC_TONES[tone];
    const end = T.hold ? t + Math.max(0.08, len * 0.88) + T.ring : t + Math.max(T.ring, Math.min(len, T.ring * 2));
    for (const [type, mul, amp] of T.parts) {
      const f = musicHz(midi) * mul;
      if (f > 9000) continue;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * amp, t + T.up);
      if (T.hold) g.gain.setValueAtTime(vol * amp * 0.8, Math.max(t + T.up + 0.01, end - T.ring));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(end + 0.02);
    }
  },
  drum(ac, out, type, t, vol) {
    const g = ac.createGain();
    g.connect(out);
    if (type === 'kick') {
      const o = ac.createOscillator();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.18);
      return;
    }
    if (!this.noise || this.noise.sampleRate !== ac.sampleRate) {
      this.noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = { shake: 7000, snare: 2400, clap: 1500 }[type];
    f.Q.value = type === 'clap' ? 1.4 : 0.8;
    const long = { shake: 0.05, snare: 0.1, clap: 0.13 }[type];
    g.gain.setValueAtTime(vol, t);
    if (type === 'clap') for (const d of [0.012, 0.024]) { g.gain.setValueAtTime(vol * 0.3, t + d - 0.003); g.gain.setValueAtTime(vol, t + d); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(f).connect(g);
    s.start(t);
    s.stop(t + long + 0.02);
  },
};
