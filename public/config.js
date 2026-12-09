// ▼ Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) 에서 복사한 값을 넣으세요.
// 비워 두면 '데모 모드'(이 기기에서만 동작하는 미리보기)로 실행됩니다.
// 이 값들은 공개되어도 안전한 식별값이며, 실제 보안은 firestore.rules가 담당합니다.
self.APP_CONFIG = {
  appName: '우리 달력',
  firebase: null,
  // firebase: {
  //   apiKey: '',
  //   authDomain: '',
  //   projectId: '',
  //   storageBucket: '',
  //   messagingSenderId: '',
  //   appId: '',
  // },
  vapidKey: '', // Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 푸시 인증서 > 키 쌍
  // 카카오 JavaScript 키 (선택). 넣으면 카카오맵·카카오 주소검색으로 국내 주소 정확도가 높아집니다.
  // 비워 두면 OpenStreetMap 지도로 동작합니다.
  kakaoJsKey: '',
};
