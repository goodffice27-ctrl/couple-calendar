// 서비스 워커: 오프라인 캐시 + 백그라운드 푸시 알림
import { initializeApp } from 'firebase/app';
import { getMessaging } from 'firebase/messaging/sw';

importScripts('./config.js');

const CACHE = 'cc-__BUILD__';
const ASSETS = ['./', './index.html', './app.js', './styles.css', './vendor/leaflet.css', './config.js', './manifest.webmanifest', './icons/icon-192-v4.png', './icons/icon-512-v4.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// 네트워크 우선, 실패 시 캐시 (항상 최신 버전을 받되 오프라인에서도 열림)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // 브라우저 임시 저장분(최대 10분 묵은 파일)을 쓰지 않고 서버에 매번 최신 여부를 확인
    fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' })
      .then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});

const cfg = self.APP_CONFIG || {};
if (cfg.firebase && cfg.firebase.apiKey) {
  // 알림 메시지(webpush.notification)는 Firebase SDK가 자동으로 표시합니다.
  getMessaging(initializeApp(cfg.firebase));
}
