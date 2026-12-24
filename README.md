# 두근두근 1학년

<!-- docs:start — 이 사이의 내용은 문서화 스킬(dev-webgame-documentation)이 다시 만든다. 직접 쓴 내용은 이 바깥에 둔다. -->
초등학교 입학을 앞둔 아이가 1학년의 하루를 미리 경험해 보는 게임입니다. 등교 준비, 안전하게 길 건너기, 수업, 급식, 알림장 쓰기를 놀이로 익힙니다.

## 실행

```bash
npm install
npm start      # http://localhost:3100
```

`file://`로 직접 열지 말고 반드시 서버를 통해 연다.
<!-- docs:end -->

## 폴더 구조

```
server.js          로컬 정적 파일 서버 (+ /vendor 연결)
vendor.config.cjs  라이브러리 연결표 (서버와 배포 빌드가 함께 읽음)
scripts/           GitHub Pages용 정적 빌드
public/            게임 (index.html, app.js, js/, audio/)
tests/             브라우저 시험
tools/             안내 음성 문장 목록 만들기
```

## 배포

`main`에 push하면 `.github/workflows/pages.yml`이 빌드해서 GitHub Pages에 올린다.
주소: https://kim-sangbum.github.io/game-school/
