// firestore.rules 를 Firebase에 배포 (GitHub Actions에서 실행)
import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.log('FIREBASE_SERVICE_ACCOUNT 미설정: 규칙 배포를 건너뜁니다.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const source = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const rs = await admin.securityRules().releaseFirestoreRulesetFromSource(source);
console.log('보안 규칙 배포 완료:', rs.name);
