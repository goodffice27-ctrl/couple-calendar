// 지도·위치 모듈
// - 카카오 JavaScript 키(config.js의 kakaoJsKey)가 있으면 카카오맵 + 카카오 주소검색 사용 (국내 주소 정확도 높음)
// - 없으면 OpenStreetMap 지도 + Nominatim 주소검색으로 동작 (키 불필요)
// - 키가 있어도 카카오맵을 못 불러오면(도메인 미등록, 사용 설정 OFF, 사용량 초과, 장애) 자동으로 OpenStreetMap으로 전환
import L from 'leaflet';

const CFG = self.APP_CONFIG || {};
export let MAP_PROVIDER = CFG.kakaoJsKey ? 'kakao' : 'osm';

// ---------- 지역 ----------
const R1 = {
  서울특별시: '서울', 서울시: '서울', 서울: '서울',
  부산광역시: '부산', 부산: '부산', 대구광역시: '대구', 대구: '대구', 인천광역시: '인천', 인천: '인천',
  광주광역시: '광주', 광주: '광주', 대전광역시: '대전', 대전: '대전', 울산광역시: '울산', 울산: '울산',
  세종특별자치시: '세종', 세종: '세종', 경기도: '경기', 경기: '경기',
  강원특별자치도: '강원', 강원도: '강원', 강원: '강원',
  충청북도: '충북', 충북: '충북', 충청남도: '충남', 충남: '충남',
  전북특별자치도: '전북', 전라북도: '전북', 전북: '전북', 전라남도: '전남', 전남: '전남',
  경상북도: '경북', 경북: '경북', 경상남도: '경남', 경남: '경남',
  제주특별자치도: '제주', 제주도: '제주', 제주: '제주',
};
export const REGION_ORDER = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '전남', '광주', '경북', '경남', '대구', '울산', '부산', '제주'];

// "서울 성동구 서울숲2길 32" → { r1: '서울', r2: '성동구' }
// "경기 성남시 분당구 ..." → { r1: '경기', r2: '성남시' }
export function parseRegion(address) {
  const t = String(address || '').trim().split(/\s+/);
  const r1 = R1[t[0]] || '';
  if (!r1) return { r1: '', r2: '' };
  if (r1 === '세종') return { r1, r2: '' };
  const r2 = t[1] && /(시|군|구)$/.test(t[1]) ? t[1] : '';
  return { r1, r2 };
}
export const regionLabel = (p) => [p.r1, p.r2].filter(Boolean).join(' ') || '지역 미확인';

// ---------- 거리 ----------
export function distanceM(a, b) {
  const R = 6371000;
  const toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat); const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`);

// ---------- 네이버 지도 공유 문구 해석 ----------
// 예) "[네이버 지도]\n오스테리아 문\n서울 성동구 서울숲2길 32\nhttps://naver.me/xxxx"
export function parseShared(text = '', url = '', title = '') {
  const all = [title, text, url].filter(Boolean).join('\n');
  const m = all.match(/https:\/\/[^\s]+/);
  const link = m ? m[0] : '';
  const lines = all.split(/\n+/).map((x) => x.trim())
    .filter((x) => x && !/^https?:\/\//.test(x) && !/^\[?\s*네이버\s*(지도|플레이스|map)/i.test(x) && x !== link);
  const addrIdx = lines.findIndex((x) => parseRegion(x).r1);
  const address = addrIdx >= 0 ? lines[addrIdx] : '';
  const name = (lines.find((x, i) => i !== addrIdx) || '').replace(/^\[|\]$/g, '').slice(0, 60);
  return { name, address, url: link };
}

export function naverSearchUrl(p) {
  return `https://map.naver.com/p/search/${encodeURIComponent([p.name, p.r2].filter(Boolean).join(' '))}`;
}
// 카카오맵 길찾기 링크 (앱이 있으면 앱, 없으면 웹으로 열림)
export function kakaoMapRouteUrl(p) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`;
}

// ---------- 카카오내비 ----------
// 카카오 JavaScript SDK의 Kakao.Navi.start 사용. 내비 앱이 없으면 SDK가 설치 페이지로 안내합니다.
// 키가 없거나 SDK를 불러오지 못하면 카카오맵 길찾기로 대신 엽니다.
const KAKAO_SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
let kakaoSdkReady = null;
function loadKakaoSdk() {
  if (!kakaoSdkReady) {
    kakaoSdkReady = new Promise((resolve, reject) => {
      if (window.Kakao && window.Kakao.Navi) return resolve(window.Kakao);
      const s = document.createElement('script');
      s.src = KAKAO_SDK;
      s.onload = () => resolve(window.Kakao);
      s.onerror = () => { kakaoSdkReady = null; reject(new Error('카카오 SDK를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
  }
  return kakaoSdkReady;
}
export async function startKakaoNavi(p) {
  try {
    if (!CFG.kakaoJsKey) throw new Error('no key');
    const Kakao = await loadKakaoSdk();
    if (!Kakao.isInitialized()) Kakao.init(CFG.kakaoJsKey);
    Kakao.Navi.start({ name: p.name, x: Number(p.lng), y: Number(p.lat), coordType: 'wgs84' });
    return true;
  } catch {
    window.open(kakaoMapRouteUrl(p), '_blank');
    return false;
  }
}

// ---------- 카카오 SDK ----------
let kakaoReady = null;
function loadKakao() {
  if (!kakaoReady) {
    kakaoReady = new Promise((resolve, reject) => {
      const fail = (why) => { clearTimeout(timer); reject(new Error(why)); };
      const timer = setTimeout(() => fail('카카오맵 응답 지연'), 8000);
      const s = document.createElement('script');
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CFG.kakaoJsKey)}&libraries=services&autoload=false`;
      s.onload = () => {
        if (!window.kakao || !window.kakao.maps) return fail('카카오맵 초기화 실패');
        window.kakao.maps.load(() => { clearTimeout(timer); resolve(window.kakao); });
      };
      s.onerror = () => fail('카카오맵을 불러오지 못했습니다.');
      document.head.appendChild(s);
    });
  }
  return kakaoReady;
}
// 카카오맵을 쓸 수 있으면 kakao 객체, 아니면 null (이후 이 화면에서는 OpenStreetMap 사용)
async function kakaoOrNull() {
  if (MAP_PROVIDER !== 'kakao') return null;
  try {
    return await loadKakao();
  } catch (e) {
    console.warn('[지도] 카카오맵 대신 OpenStreetMap 사용:', e.message);
    MAP_PROVIDER = 'osm';
    return null;
  }
}

// ---------- 주소 → 좌표 ----------
// 반환: { lat, lng, r1, r2, address } 또는 null
export async function geocode({ address, name }) {
  const kakao = await kakaoOrNull();
  if (kakao) {
    const geocoder = new kakao.maps.services.Geocoder();
    const places = new kakao.maps.services.Places();
    const pick = (x) => {
      const a = x.road_address || x.address || {};
      const addr = x.road_address_name || x.address_name || a.address_name || address;
      const reg = parseRegion(addr);
      return { lat: Number(x.y), lng: Number(x.x), r1: R1[a.region_1depth_name] || reg.r1, r2: reg.r2, address: addr };
    };
    if (address) {
      const r = await new Promise((res) => geocoder.addressSearch(address, (d, st) => res(st === kakao.maps.services.Status.OK ? d : null)));
      if (r && r[0]) return pick(r[0]);
    }
    const q = [name, address && parseRegion(address).r2].filter(Boolean).join(' ') || address;
    if (q) {
      const r = await new Promise((res) => places.keywordSearch(q, (d, st) => res(st === kakao.maps.services.Status.OK ? d : null)));
      if (r && r[0]) return pick(r[0]);
    }
    return null;
  }
  // OpenStreetMap Nominatim (초당 1회 이내 사용)
  const tryQ = async (q) => {
    if (!q) return null;
    const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=kr&accept-language=ko&limit=1&q=${encodeURIComponent(q)}`;
    const r = await fetch(u).then((x) => (x.ok ? x.json() : [])).catch(() => []);
    return r[0] ? { lat: Number(r[0].lat), lng: Number(r[0].lon) } : null;
  };
  const tokens = String(address || '').split(/\s+/).filter(Boolean);
  const hit = (await tryQ(address)) || (tokens.length > 3 && (await tryQ(tokens.slice(0, 4).join(' ')))) || (await tryQ(name));
  if (!hit) return null;
  return { ...hit, ...parseRegion(address), address };
}

// 좌표 → 주소 (카카오 지도). 실패하면 빈 문자열
export async function reverseGeocode(lat, lng) {
  try {
    const kakao = await kakaoOrNull();
    if (!kakao) return '';
    const geocoder = new kakao.maps.services.Geocoder();
    const r = await new Promise((res) => geocoder.coord2Address(lng, lat, (d, st) => res(st === kakao.maps.services.Status.OK ? d : null)));
    const x = r && r[0];
    return x ? ((x.road_address && x.road_address.address_name) || (x.address && x.address.address_name) || '') : '';
  } catch { return ''; }
}

// ---------- 지도 어댑터 ----------
// 공통 인터페이스: setView, panTo, setMe, setMarkers, setCircle, setLine, fit, destroy
const pinHtml = (label, color, dim, icon) => (icon
  ? `<div class="map-ic${dim ? ' dim' : ''}" title="${label}" aria-label="${label}"><svg viewBox="0 0 30 40" width="30" height="40"><path d="M15 1.5C7.5 1.5 1.5 7.4 1.5 14.7c0 9.6 11.2 21.6 12.6 23.1a1.2 1.2 0 0 0 1.8 0c1.4-1.5 12.6-13.5 12.6-23.1C28.5 7.4 22.5 1.5 15 1.5z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="#fff"/></svg></div>`
  : `<div class="map-pin${dim ? ' dim' : ''}" style="--c:${color}"><span>${label}</span></div>`);
const meHtml = '<div class="map-me"><span></span></div>';
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function createMap(el, { lat, lng, zoom = 14 }) {
  const kakao = await kakaoOrNull();
  if (kakao) {
    const K = kakao.maps;
    const level = (z) => Math.max(1, Math.min(14, 20 - z));
    const map = new K.Map(el, { center: new K.LatLng(lat, lng), level: level(zoom) });
    let me = null; let circle = null; let line = null; let pins = [];
    return {
      setView(a, b, z) { map.setCenter(new K.LatLng(a, b)); if (z) map.setLevel(level(z)); },
      panTo(a, b) { map.panTo(new K.LatLng(a, b)); },
      setMe(a, b) {
        if (!me) me = new K.CustomOverlay({ position: new K.LatLng(a, b), content: meHtml, zIndex: 5 });
        me.setPosition(new K.LatLng(a, b)); me.setMap(map);
      },
      setMarkers(list, onClick) {
        pins.forEach((p) => p.setMap(null));
        pins = list.map((m) => {
          const div = document.createElement('div');
          div.innerHTML = pinHtml(escHtml(m.label), m.color, m.dim, m.icon);
          div.onclick = () => onClick && onClick(m.id);
          const o = new K.CustomOverlay({ position: new K.LatLng(m.lat, m.lng), content: div, yAnchor: 1, zIndex: 3 });
          o.setMap(map);
          return o;
        });
      },
      setCircle(a, b, r) {
        if (circle) circle.setMap(null);
        circle = r ? new K.Circle({ center: new K.LatLng(a, b), radius: r, strokeWeight: 1, strokeColor: '#4C6EF5', strokeOpacity: 0.6, fillColor: '#4C6EF5', fillOpacity: 0.06 }) : null;
        if (circle) circle.setMap(map);
      },
      setLine(from, to) {
        if (line) line.setMap(null);
        line = from && to ? new K.Polyline({ path: [new K.LatLng(from.lat, from.lng), new K.LatLng(to.lat, to.lng)], strokeWeight: 4, strokeColor: '#191b1f', strokeOpacity: 0.7, strokeStyle: 'shortdash' }) : null;
        if (line) line.setMap(map);
      },
      fit(points) {
        if (!points.length) return;
        const b = new K.LatLngBounds();
        points.forEach((p) => b.extend(new K.LatLng(p.lat, p.lng)));
        map.setBounds(b, 40, 40, 40, 40);
      },
      relayout() { map.relayout(); },
      destroy() { el.innerHTML = ''; },
    };
  }

  const map = L.map(el, { zoomControl: false, attributionControl: true, zoomSnap: 0.25 }).setView([lat, lng], zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  let me = null; let circle = null; let line = null; let pins = [];
  return {
    setView(a, b, z) { map.setView([a, b], z || map.getZoom()); },
    panTo(a, b) { map.panTo([a, b], { animate: true }); },
    setMe(a, b) {
      if (!me) me = L.marker([a, b], { icon: L.divIcon({ html: meHtml, className: '', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000, interactive: false }).addTo(map);
      me.setLatLng([a, b]);
    },
    setMarkers(list, onClick) {
      pins.forEach((p) => p.remove());
      pins = list.map((m) => L.marker([m.lat, m.lng], {
        icon: L.divIcon({ html: pinHtml(escHtml(m.label), m.color, m.dim, m.icon), className: '', iconSize: null, iconAnchor: [0, 0] }),
      }).on('click', () => onClick && onClick(m.id)).addTo(map));
    },
    setCircle(a, b, r) {
      if (circle) circle.remove();
      circle = r ? L.circle([a, b], { radius: r, color: '#4C6EF5', weight: 1, opacity: 0.6, fillOpacity: 0.06 }).addTo(map) : null;
    },
    setLine(from, to) {
      if (line) line.remove();
      line = from && to ? L.polyline([[from.lat, from.lng], [to.lat, to.lng]], { color: '#191b1f', weight: 4, opacity: 0.7, dashArray: '6 8' }).addTo(map) : null;
    },
    fit(points) { if (points.length) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [16, 16], maxZoom: 16 }); },
    relayout() { map.invalidateSize(); },
    destroy() { map.remove(); },
  };
}

// ---------- 현재 위치 ----------
export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('이 기기에서는 위치 기능을 쓸 수 없습니다.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? '위치 권한을 허용해 주세요. (휴대폰 설정 → 앱 → 크롬 → 위치)' : '현재 위치를 확인하지 못했습니다.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}
