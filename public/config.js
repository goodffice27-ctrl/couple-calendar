// ▼ Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) 에서 복사한 값을 넣으세요.
// 비워 두면 '데모 모드'(이 기기에서만 동작하는 미리보기)로 실행됩니다.
// 이 값들은 공개되어도 안전한 식별값이며, 실제 보안은 firestore.rules가 담당합니다.
self.APP_CONFIG = {
  appName: '달력',
  firebase: {
    apiKey: 'AIzaSyCisCRfNyoKwwcIziDusOhaDiSSpB_ug0E',
    authDomain: 'couple-calendar-1209206.firebaseapp.com',
    projectId: 'couple-calendar-1209206',
    storageBucket: 'couple-calendar-1209206.firebasestorage.app',
    messagingSenderId: '346387469044',
    appId: '1:346387469044:web:15797acc39bd91a49844a1',
  },
  vapidKey: '', // Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 푸시 인증서 > 키 쌍
  // 카카오 JavaScript 키: 카카오맵 지도·주소검색·카카오내비 실행에 사용합니다.
  // (developers.kakao.com > 내 애플리케이션 > 앱 키 > JavaScript 키)
  // 비워 두면 OpenStreetMap 지도로 동작하고, 카카오내비 버튼은 카카오맵 길찾기로 대신 열립니다.
  kakaoJsKey: '7c8acf04d0cbdd6db92ebc67a6aff9e5',
};
