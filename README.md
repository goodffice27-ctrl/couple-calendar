# 우리 달력 (커플 공유 달력)

두 사람의 휴대폰에 설치해 쓰는 공유 달력입니다. 한 사람이 일정을 바꾸면 상대방 화면에 즉시 반영됩니다.

- **형태**: 웹앱(PWA). 안드로이드 크롬에서 "홈 화면에 설치"하면 일반 앱처럼 실행됩니다.
- **서버**: Google Firebase 무료 요금제(Spark). 카드 등록 없이 사용 가능합니다.
- **호스팅·알림 발송**: GitHub Pages + GitHub Actions(공개 저장소 무료).

## 기능
- 일정 등록·수정·삭제, 실시간 동기화(오프라인에서도 작성 → 연결 시 자동 전송)
- 작성자 색 구분(나 / 상대 / 함께), 색상 변경
- 반복(매주·매월·매년), 여러 날 일정, 메모, 사진 첨부(자동 압축, 일정당 최대 10장)
- 처음 만난 날 기준 D+일수, 100일 단위·주년·생일 자동 표시, 다가오는 기념일 목록
- 푸시 알림: 일정 n분 전 / 상대가 일정을 추가·수정했을 때 / 기념일 당일·7일 전
- 공휴일 표시(2026~2027)

## 최초 설정 (한 번만)

### 1. Firebase
1. https://console.firebase.google.com 에서 프로젝트 만들기 (Google 애널리틱스는 꺼도 됩니다)
2. 프로젝트 개요 → **웹 앱 추가(</>)** → 앱 등록 → 표시되는 `firebaseConfig` 값을 `public/config.js`에 입력
3. **Authentication** → 시작하기 → 로그인 방법: **Google** 사용 설정 (선택: 이메일/비밀번호)
4. **Firestore Database** → 데이터베이스 만들기 → 위치 `asia-northeast3 (서울)` → 프로덕션 모드
5. 프로젝트 설정 → **클라우드 메시징** → 웹 푸시 인증서 → **키 쌍 생성** → 값을 `public/config.js`의 `vapidKey`에 입력
6. 프로젝트 설정 → **서비스 계정** → **새 비공개 키 생성** → 내려받은 JSON 파일은 어디에도 붙여넣지 말고 아래 GitHub 비밀값에만 등록

### 2. GitHub
1. 이 코드를 공개(Public) 저장소에 올립니다.
2. 저장소 Settings → **Secrets and variables → Actions** → New repository secret
   - 이름: `FIREBASE_SERVICE_ACCOUNT` / 값: 위 JSON 파일 내용 전체
3. 저장소 Settings → **Pages** → Source: **GitHub Actions**
4. 배포가 끝나면 주소: `https://<GitHub아이디>.github.io/<저장소이름>/`
5. Firebase → Authentication → 설정 → **승인된 도메인**에 `<GitHub아이디>.github.io` 추가

### 3. 휴대폰 설치 (두 사람 모두)
1. 크롬으로 위 주소 접속 → 메뉴(⋮) → **홈 화면에 추가** (또는 앱 설정 화면의 "설치" 버튼)
2. Google 계정으로 로그인
3. 한 사람: **새 달력 만들기** → 표시되는 6자리 초대 코드를 상대에게 전달
4. 다른 사람: **초대 코드로 연결** → 코드 입력
5. 각자 설정(⚙) → **알림 켜기**

## 운영 참고
- **보안**: 연결된 두 사람만 달력을 읽고 쓸 수 있습니다(`firestore.rules`). 초대 코드는 7일간 유효하고, 연결이 끝나면 자동 폐기됩니다. 두 사람이 연결된 뒤에는 누구도 합류할 수 없습니다.
- **알림 지연**: GitHub Actions 예약 실행은 5분 간격이며, GitHub 사정에 따라 수 분~십여 분 늦어질 수 있습니다.
  정시 알림이 꼭 필요하면 Firebase Blaze 요금제 + Cloud Functions로 전환할 수 있습니다(소량 사용 시 사실상 무료, 카드 등록 필요).
- **무료 한도**: Firestore 저장 1GB(사진 약 3,000장 수준), 하루 읽기 5만 건. 두 사람 사용량으로는 충분합니다.
- **공휴일**: `src/holidays.js`. 임시공휴일 등은 직접 추가하고, 매년 말 다음 해 공휴일을 넣어 주세요.
- **데모 모드**: `config.js`의 `firebase`가 비어 있으면 기기 안에서만 동작하는 미리보기로 실행됩니다.

## 개발
```
npm install
npm run build        # public/app.js, public/sw.js 생성
npx http-server public
```
