// 라이브러리·정적 폴더 연결표.
// server.js(로컬·서버 실행)와 정적 배포 빌드(scripts/build-pages.mjs)가 함께 읽으므로 여기 한 곳에서만 고친다.
module.exports = {
  // '/vendor/<이름>/...' → 'node_modules/<경로>/...'
  vendor: {
    pretendard: 'pretendard/dist/web',
    three: 'three',
  },
  // 정적 빌드의 자동 수집이 못 찾는 vendor 파일 (예: 문자열을 조합해 부르는 파일). 'three/examples/jsm/...' 형태
  extra: [],
  // public/ 외에 사이트에 함께 넣을 폴더 (없으면 건너뜀). 서버는 '/<폴더>/'로 제공한다.
  extraDirs: ['docs'],
  // extraDirs 안에서 배포에서 뺄 폴더 이름
  exclude: ['tools'],
  // 실행 환경 설정 전역 변수 이름 (public/config.js)
  configGlobal: 'APP_CONFIG',
};
