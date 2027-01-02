'use strict';
/* TITLE: 3D 무대 위 아바타와 짝꿍. 이름·짝꿍 이름을 정하고 「학교 가기」로 하루를 시작한다. (코디는 PREP에서) */
Scenes.TITLE = {
  pausable: false,
  enter() {
    this.t = 0;
    Show.adopt();
    this.three = buildStage('sky', G.save.avatar.look);
  },
  update(dt) {
    this.t += dt;
    const st = this.three;
    st.avatar.root.rotation.y = Math.sin(this.t * 0.6) * 0.5;
    st.avatar.update(dt, false);
    st.puppy.update(dt, false);
    aimStage(st, 340, 9);
  },
  render() {
    const sv = G.save;
    const bounce = Math.sin(this.t * 2) * 4;
    D.text('두근두근 1학년', 640, 86 + bounce, { size: 92, color: '#ffffff', outline: '#1d6fa5' });
    D.text('미리 해 보는 학교 하루', 470, 172, { size: 38, color: '#1d3557', outline: '#ffffff' });
    D.rr(760, 140, 460, 60, 30, 'rgba(255,255,255,0.85)');
    D.text(`${Day.weekLabel(sv.day)} · ${sv.day}일째 ${Day.weekdayName(sv.day)} ${Day.weatherInfo(sv.day).icon} · ${sv.points}점`, 990, 172, { size: 28, color: '#1d3557' });
    D.button({ id: 'name', x: 760, y: 230, w: 460, h: 96, label: `✏️ 내 이름: ${sv.avatar.name}`, size: 36, onTap: () => openNameModal('name') });
    D.button({ id: 'buddy', x: 760, y: 342, w: 460, h: 96, label: `🐶 짝꿍: ${sv.avatar.buddy}`, size: 36, onTap: () => openNameModal('buddy') });
    D.button({ id: 'go', x: 760, y: 470, w: 460, h: 120, label: '🎒 학교 가기', fill: '#ff9f1c', color: '#ffffff', size: 50, onTap: startDay });
    D.button({
      id: 'sticker-book', x: 760, y: 608, w: 148, h: 96, label: '📖 스티커북', size: 24,
      onTap: () => {
        Sfx.init();
        goto('STICKER_BOOK', { back: 'TITLE' });
      },
    });
    D.button({
      id: 'my-art', x: 916, y: 608, w: 148, h: 96, label: '🖼️ 내 작품', size: 25,
      onTap: () => {
        Sfx.init();
        goto('GALLERY', { back: 'TITLE' });
      },
    });
    D.button({
      id: 'calendar', x: 1072, y: 608, w: 148, h: 96, label: '📅 달력', size: 28,
      onTap: () => {
        Sfx.init();
        goto('CALENDAR');
      },
    });
    D.button({
      id: 'parent', x: 1120, y: 16, w: 144, h: 96, fill: 'rgba(255,255,255,0.85)',
      draw: (x, y) => {
        D.emoji('🔒', x + 72, y + 34, 34);
        D.text('부모님', x + 72, y + 72, { size: 28, color: '#1d3557' });
      },
      onTap: () => ParentPage.open(),
    });
    D.button({
      id: 'title-music', x: 16, y: 16, w: 144, h: 96, fill: 'rgba(255,255,255,0.85)',
      draw: (x, y) => {
        D.emoji(SoundSet.music ? '🎵' : '🔇', x + 72, y + 34, 34);
        D.text(SoundSet.music ? '음악 켜짐' : '음악 꺼짐', x + 72, y + 72, { size: 25, color: '#1d3557' });
      },
      onTap: () => SoundSet.toggle('music'),
    });
    const sp = Day.special(sv.day);
    if (sp) {
      D.rr(120, 640, 420, 66, 33, '#fff3bf', '#f59f00', 4);
      D.text(`오늘은 ${sp.icon} ${sp.name}!`, 330, 675, { size: 32, color: '#1d3557' });
    } else D.text('옷은 집에서 갈아입어요', 330, 680, { size: 26, color: '#1d3557' });
  },
};

function startDay() {
  Sfx.init();
  G.hits = 0;
  G.dayLog = { bonus: false, crossings: 0, route: null };
  const sv = G.save;
  if (sv.doneDay === sv.day) goto('GAME_OVER', { already: true });
  else if (School.period() >= Day.schedule(sv.day).length) goto('HOMEWORK_NOTE', { done: true }); // 종례까지 마침 → 영어 / 집에 가기
  else if (sv.arrivedDay === sv.day) goto('SCHOOL', { resume: true });
  else Morning.go();
}

// ───────── 이름 입력창 (HTML) ─────────
let nameTarget = 'name';
const nameModal = document.getElementById('name-modal');
const nameInput = document.getElementById('name-input');

function openNameModal(which) {
  nameTarget = which;
  document.getElementById('name-label').textContent = which === 'name' ? '내 이름 (1~6글자)' : '짝꿍 이름 (1~6글자)';
  nameInput.value = G.save.avatar[which];
  nameModal.hidden = false;
  G.modal = true;
  G.pressed.clear();
  setTimeout(() => nameInput.focus(), 30);
}

function closeNameModal(apply) {
  if (apply) {
    const v = nameInput.value.trim().slice(0, 6);
    if (v) {
      G.save.avatar[nameTarget] = v;
      Store.persist();
    }
  }
  nameModal.hidden = true;
  G.modal = false;
  nameInput.blur();
}

document.getElementById('name-form').addEventListener('submit', (e) => {
  e.preventDefault();
  closeNameModal(true);
});
document.getElementById('name-cancel').addEventListener('click', () => closeNameModal(false));
