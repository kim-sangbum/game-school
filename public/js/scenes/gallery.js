'use strict';
/*
 * 내가 그린 그림의 저장소. 어디에 걸지와 「내 작품」 화면은 js/show.js.
 *  - 그림은 커서 진도(save)와 다른 열쇠에 둔다(진도는 점수를 받을 때마다 통째로 저장하므로).
 *    방(room)이 둘이다: school(미술 시간)과 academy(미술 학원). id는 그림 내용으로 만든 이름이라 저장하지 않아도 늘 같다.
 */
const ART_KEY = 'hakgyo-ganeun-gil.art.v1';
const ART_KEYS = { school: ART_KEY, academy: 'hakgyo-ganeun-gil.academy-art.v1' };
const WALL_KEY = 'hakgyo-ganeun-gil.wall-art.v1'; // v1.21까지 내 방에 건 한 점 (show.js가 한 번 옮기고 지운다)
const ART_MAX = 24;

const Gallery = {
  lists: {}, // 방 → [{ id, day, title, img }] 최근 것이 뒤
  pics: new Map(), // img 글자 → Image
  idOf(img) {
    let a = 5381;
    let b = 52711;
    for (let i = 0; i < img.length; i++) {
      const c = img.charCodeAt(i);
      a = (a * 33) ^ c;
      b = (b * 31) ^ c;
    }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
  },
  /** 저장 값·불러온 파일에서 그림만 골라낸다 */
  clean(v) {
    if (!Array.isArray(v)) return [];
    return v.filter((a) => a && typeof a.img === 'string' && a.img.length < 400000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(a.img))
      .map((a) => ({ id: this.idOf(a.img), day: Number.isInteger(a.day) && a.day > 0 ? a.day : 1, title: String(a.title || '').slice(0, 20), img: a.img })).slice(-ART_MAX);
  },
  read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  },
  all(room = 'school') {
    return (this.lists[room] = this.lists[room] || this.clean(this.read(ART_KEYS[room])));
  },
  find(id) {
    for (const room in ART_KEYS) {
      const a = this.all(room).find((x) => x.id === id);
      if (a) return a;
    }
    return null;
  },
  /** 가장 오래된 그림 하나를 뺀다. 벽에 건 그림은 건드리지 않는다 */
  dropOldest(list) {
    const i = list.findIndex((a, k) => k < list.length - 1 && !Show.slotOf('a:' + a.id));
    list.splice(Math.max(0, i), 1);
  },
  remove(id) {
    for (const room in ART_KEYS) {
      const list = this.all(room);
      const i = list.findIndex((a) => a.id === id);
      if (i < 0) continue;
      list.splice(i, 1);
      this.save(room);
    }
  },
  /** 저장 공간이 모자라면 오래된 그림부터 뺀다 */
  save(room = 'school') {
    const list = this.all(room);
    while (!G.admin) {
      try {
        localStorage.setItem(ART_KEYS[room], JSON.stringify(list));
        return;
      } catch (e) {
        if (list.length < 2) return; // 이번 실행 동안만 유지
        this.dropOldest(list);
      }
    }
  },
  add(title, img, room = 'school') {
    const list = this.all(room);
    const work = { id: this.idOf(img), day: G.save.day, title, img };
    list.push(work);
    Show.autoHang(room, work);
    while (list.length > ART_MAX) this.dropOldest(list);
    this.save(room);
    return work;
  },
  replace(list, room = 'school') {
    this.lists[room] = this.clean(list);
    this.pics.clear();
    this.save(room);
  },
  /** 그림의 Image (다음 프레임부터 보일 수 있다) */
  pic(a) {
    if (!this.pics.has(a.img)) this.pics.set(a.img, Object.assign(new Image(), { src: a.img }));
    return this.pics.get(a.img);
  },
  /** 액자에 넣어 그린다. a: 그림, 또는 { canvas } */
  frame(a, x, y, w, color = '#a47148') {
    const h = w * 0.58;
    const im = a.canvas || this.pic(a);
    const b = Math.max(4, w * 0.03);
    D.rr(x - b, y - b + 4, w + b * 2, h + b * 2, 6, 'rgba(0,0,0,0.2)');
    D.rr(x - b, y - b, w + b * 2, h + b * 2, 6, color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    if (a.canvas || (im.complete && im.naturalWidth)) ctx.drawImage(im, x, y, w, h);
  },
};
