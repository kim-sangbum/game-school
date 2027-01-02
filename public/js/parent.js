'use strict';
/*
 * 부모님 화면 (HTML, plan.md v1.9): 첫 화면의 「부모님」 → 구구단 한 문제 → 열림.
 * 과목별 결과, 자주 틀린 문제, 진도를 파일로 저장·불러오기, 앱으로 설치하기.
 * 글은 모두 textContent로만 넣는다 (불러온 파일의 내용이 코드로 실행되지 않게).
 */
const BACKUP_APP = 'game-school';
const UNDO_KEY = SAVE_KEY + '.before-restore';
const UNDO_ART = ART_KEY + '.before-restore';

const Backup = {
  text: () => JSON.stringify({ app: BACKUP_APP, version: 1, savedAt: new Date().toISOString(), save: G.save, ...Backup.arts() }),
  arts: () => ({ art: Gallery.all(), academyArt: Gallery.all('academy') }), // 걸어 둔 자리는 save.show에 있다
  fileName() {
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return `두근두근1학년-${G.save.day}일째-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}.json`;
  },
  /** 휴대폰·태블릿은 공유 창(파일에 저장), 컴퓨터는 내려받기 */
  async save() {
    const file = new File([this.text()], this.fileName(), { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return '저장했어요.';
      } catch (e) {
        if (e.name === 'AbortError') return '저장을 취소했어요.';
        // 공유가 막힌 브라우저는 내려받기로
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return `「${file.name}」 파일을 내려받았어요.`;
  },
  /** 파일 글 → 저장 값. 우리 파일이 아니거나 깨졌으면 null */
  parse(text) {
    try {
      const o = JSON.parse(text);
      return o && o.app === BACKUP_APP && o.version === 1 ? Store.clean(o.save) : null;
    } catch (e) {
      return null;
    }
  },
  /** 파일에 든 그림. 그림을 담지 않던 옛 파일이면 null (지금 그림을 그대로 둔다) */
  parseArt(text) {
    try {
      const o = JSON.parse(text);
      return Array.isArray(o.art) ? { art: Gallery.clean(o.art), academyArt: Gallery.clean(o.academyArt), wallArt: Gallery.clean([o.wallArt])[0] || null } : null;
    } catch (e) {
      return null;
    }
  },
  /** 저장 값을 바꾸고 첫 화면으로. 바꾸기 전 진도는 한 번 되돌릴 수 있게 남긴다 */
  apply(save, keepUndo, art) {
    try {
      localStorage.removeItem(UNDO_ART);
      if (keepUndo) localStorage.setItem(UNDO_KEY, JSON.stringify(G.save));
      else localStorage.removeItem(UNDO_KEY);
      if (keepUndo && art) localStorage.setItem(UNDO_ART, JSON.stringify(this.arts()));
    } catch (e) {
      /* 되돌리기만 없다 */
    }
    if (art) {
      Gallery.replace(art.art);
      Gallery.replace(art.academyArt, 'academy');
    }
    G.save = save;
    if (art) Show.adoptWall(art.wallArt); // v1.21까지의 파일: 내 방에 건 한 점
    G.hits = 0;
    Store.persist();
    goto('TITLE');
  },
  undoArt: () => Backup.parseArt(localStorage.getItem(UNDO_ART)),
  undo() {
    try {
      return Store.clean(JSON.parse(localStorage.getItem(UNDO_KEY)));
    } catch (e) {
      return null;
    }
  },
};

const ParentPage = {
  root: document.getElementById('parent-page'),
  body: document.getElementById('parent-body'),
  open() {
    G.modal = true;
    G.pressed.clear();
    Voice.stop();
    this.root.hidden = false;
    this.gate();
  },
  close() {
    this.root.hidden = true;
    G.modal = false;
  },
  el(tag, cls, ...kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids);
    return e;
  },
  button(label, cls, onClick, id) {
    const b = this.el('button', 'btn ' + cls, label);
    b.type = 'button';
    if (id) b.id = id;
    b.addEventListener('click', onClick);
    return b;
  },
  show(...kids) {
    this.body.replaceChildren(...kids);
    this.root.scrollTop = 0;
  },
  /** 어른 확인: 구구단 한 문제 */
  gate() {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 3 + Math.floor(Math.random() * 7);
    const answers = U.shuffle([a * b, a * b + a, a * b - b, a * b + 1]);
    const row = this.el('div', 'parent-row', ...answers.map((n) => {
      const btn = this.button(String(n), '', () => (n === a * b ? this.home() : this.close()), n === a * b ? 'gate-ok' : null);
      return btn;
    }));
    this.show(this.el('h2', '', '부모님만 들어올 수 있어요'), this.el('p', 'parent-gate', `${a} × ${b} = ?`), row, this.el('p', 'parent-note', '답을 고르세요. 틀리면 첫 화면으로 돌아가요.'));
  },
  home(message) {
    const sv = G.save;
    this.show(
      this.el('h2', '', '부모님 화면'),
      this.el('p', '', `${sv.avatar.name} · ${Day.weekLabel(sv.day)}, ${sv.day}일째 · 스티커 ${sv.stickers.length}장 · 포인트 ${sv.points}점`),
      ...this.results(),
      ...this.missed(),
      ...this.backup(message),
      ...this.install(),
      ...this.admin(),
    );
  },
  results() {
    const { subj, done } = G.save.report;
    const rows = Object.entries(LEARN_KINDS).filter(([k]) => subj[k]).map(([k, name]) => {
      const s = subj[k];
      const pct = Math.round((s.ok / s.n) * 100);
      const recent = Math.round((s.last.reduce((a, b) => a + b, 0) / s.last.length) * 100);
      const bar = this.el('span', 'bar');
      const fill = this.el('i', pct < 60 ? 'low' : '');
      fill.style.width = pct + '%';
      bar.append(fill);
      return this.el('tr', '', this.el('th', '', name), this.el('td', '', bar), this.el('td', '', `${pct}%`), this.el('td', '', `${s.ok} / ${s.n}문제`), this.el('td', '', s.last.length >= 5 ? `최근 ${s.last.length}문제 ${recent}%` : ''));
    });
    const play = Object.entries(done).filter(([k]) => LESSON_GAMES[k]).map(([k, n]) => `${LESSON_GAMES[k].title.replace(/^중간놀이 — /, '')} ${n}번`);
    const out = [this.el('h3', '', '한 번에 맞힌 문제')];
    if (rows.length) out.push(this.el('table', '', this.el('tbody', '', ...rows)));
    else out.push(this.el('p', 'parent-note', '아직 기록이 없어요. 지금부터 푸는 국어·수학·영어 문제가 여기에 모여요.'));
    if (play.length) out.push(this.el('p', 'parent-note', '마친 활동: ' + play.join(' · ')));
    const songs = [...SONGS, { id: 'own', name: '우리 집 노래' }].filter((s) => G.save.piano[s.id]).map((s) => `${s.name} ${PIANO_STEPS.filter((_, k) => G.save.piano[s.id] & (1 << k)).length}/5`);
    const academy = [songs.length ? `피아노(${songs.join(', ')})` : '', Gallery.all('academy').length ? `미술 작품 ${Gallery.all('academy').length}점` : '', G.save.tkdCount ? `태권도 ${BELTS[G.save.tkdBelt].name}, 연습 ${G.save.tkdCount}번` : ''].filter(Boolean);
    if (academy.length) out.push(this.el('p', 'parent-note', '학원: ' + academy.join(' · ')));
    return out;
  },
  missed() {
    // 여러 번 틀린 것 먼저, 같으면 최근 것 먼저
    const list = G.save.report.missed.slice().reverse().sort((a, b) => a.ok - b.ok || b.n - a.n).slice(0, 20);
    if (!list.length) return [];
    return [
      this.el('h3', '', '틀린 문제'),
      this.el('ul', 'missed', ...list.map((m) => this.el('li', m.ok ? 'ok' : '',
        this.el('small', '', `${LEARN_KINDS[m.kind] || ''} · ${m.day}일째${m.n > 1 ? ` · ${m.n}번 틀림` : ''}${m.ok ? ' · 다시 풀어 맞힘' : ''}`),
        this.el('div', '', m.text), this.el('div', '', '정답 ', this.el('b', '', m.answer), m.wrong ? ` · 고른 답 ${m.wrong}` : '')))),
    ];
  },
  backup(message) {
    const note = this.el('p', 'parent-msg', message || '');
    note.id = 'backup-msg';
    note.setAttribute('role', 'status');
    const input = this.el('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.id = 'backup-file';
    input.hidden = true;
    input.addEventListener('change', async () => {
      const f = input.files[0];
      input.value = '';
      if (!f) return;
      const text = f.size < 2e7 ? await f.text() : '';
      const save = Backup.parse(text);
      if (save) this.confirm(save, '이 파일의 진도로 바꿀까요?', true, Backup.parseArt(text));
      else note.textContent = '이 게임에서 저장한 파일이 아니거나 파일이 깨졌어요. 진도는 그대로예요.';
    });
    const row = this.el('div', 'parent-row',
      this.button('💾 파일로 저장하기', 'primary', async () => { note.textContent = await Backup.save(); }, 'backup-save'),
      this.button('📂 저장한 파일 불러오기', '', () => input.click(), 'backup-load'));
    const undo = Backup.undo();
    if (undo) row.append(this.button('↩ 불러오기 전으로', '', () => this.confirm(undo, '불러오기 전 진도로 되돌릴까요?', false, Backup.undoArt()), 'backup-undo'));
    return [
      this.el('h3', '', '진도 지키기'),
      this.el('p', 'parent-note', '진도는 이 기기의 브라우저에만 저장돼요. 방문 기록을 지우거나 기기를 바꾸면 사라지니, 가끔 파일로 저장해 두세요. 파일에는 아이 이름과 진도, 아이가 그린 그림이 들어 있어요.'),
      row, input, note,
    ];
  },
  confirm(save, question, keepUndo, art) {
    const line = (label, s) => this.el('p', '', this.el('b', '', label + ' '), `${s.avatar.name} · ${s.day}일째 · 포인트 ${s.points}점 · 스티커 ${s.stickers.length}장`);
    this.show(this.el('h2', '', question), line('지금', G.save), line('바꾼 뒤', save), this.el('div', 'parent-row',
      this.button('네, 바꿀게요', 'primary', () => {
        Backup.apply(save, keepUndo, art);
        this.home('진도를 바꿨어요.');
      }, 'restore-ok'),
      this.button('아니요', '', () => this.home('진도는 그대로예요.'), 'restore-no')));
  },
  /** 관리자 모드: 번호를 아직 안 정했으면 먼저 정한다 */
  admin() {
    return [
      this.el('h3', '', '관리자 모드'),
      this.el('p', 'parent-note', '원하는 날짜의 수업이나 놀이를 바로 열어 볼 수 있어요. 연습장이라 아이의 진도와 점수는 바뀌지 않아요.'),
      this.el('div', 'parent-row', this.button('🛠️ 관리자 모드', 'primary', () => this.askPin(!Admin.pin()), 'admin-open'),
        ...(Admin.pin() ? [this.button('번호 다시 정하기', '', () => this.askPin(true), 'admin-reset')] : [])),
    ];
  },
  askPin(isNew) {
    const input = this.el('input', 'parent-pin');
    Object.assign(input, { type: 'password', inputMode: 'numeric', maxLength: 4, autocomplete: 'off', id: 'admin-pin' });
    input.setAttribute('aria-label', '숫자 4자리');
    const note = this.el('p', 'parent-msg', '');
    note.setAttribute('role', 'status');
    const ok = () => {
      const v = input.value.trim();
      if (isNew ? /^\d{4}$/.test(v) : v === Admin.pin()) {
        if (isNew) Admin.setPin(v);
        this.close();
        Admin.enter();
        return;
      }
      note.textContent = isNew ? '숫자 4개를 눌러 주세요.' : '번호가 달라요. 잊었으면 뒤로 가서 「번호 다시 정하기」를 누르세요.';
      input.value = '';
      input.focus();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    this.show(this.el('h2', '', isNew ? '쓸 번호 4자리를 정하세요' : '관리자 번호를 누르세요'), input,
      this.el('div', 'parent-row', this.button('들어가기', 'primary', ok, 'admin-ok'), this.button('뒤로', '', () => this.home())), note,
      this.el('p', 'parent-note', '번호는 이 기기에만 저장돼요. 다른 기기에서는 따로 정하세요.'));
    input.focus();
  },
  install() {
    const out = [this.el('h3', '', '앱처럼 쓰기')];
    if (Install.standalone()) out.push(this.el('p', 'parent-note', '지금 앱으로 열려 있어요.'));
    else if (Install.prompt) out.push(this.el('div', 'parent-row', this.button('📲 이 기기에 설치하기', 'primary', async () => {
      await Install.ask();
      this.home();
    }, 'install')));
    else if (Install.isApple()) out.push(this.el('p', 'parent-note', '사파리에서 공유 버튼(네모에 위쪽 화살표) → 「홈 화면에 추가」를 누르세요. 앱에는 진도가 따로 저장되니, 먼저 파일로 저장한 뒤 앱에서 불러오세요.'));
    else out.push(this.el('p', 'parent-note', '브라우저 메뉴에서 「앱 설치」 또는 「홈 화면에 추가」를 누르세요.'));
    out.push(this.el('p', 'parent-note', Install.offline || (navigator.serviceWorker && navigator.serviceWorker.controller) ? '인터넷이 없어도 열려요. 한 번 들은 음성은 기기에 저장되고, 처음 듣는 말은 기기 음성으로 읽어요.' : '인터넷 없이 여는 기능은 배포된 주소에서 한 번 연 뒤부터 쓸 수 있어요.'));
    return out;
  },
};
document.getElementById('parent-close').addEventListener('click', () => ParentPage.close());
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !ParentPage.root.hidden) ParentPage.close();
});
