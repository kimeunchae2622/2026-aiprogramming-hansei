// 동물병원 지도: Leaflet(지도 화면) + OpenStreetMap(지도 이미지) + 공공데이터(data/hospitals.json)
// 지도 라이브러리는 지도 탭을 처음 열 때만 불러온다 (앱 시작을 느리게 하지 않기 위해).
import { h } from './util.js';
import { iconEl as ic } from './icons.js';

const url = path => new URL('../' + path, import.meta.url).href;
const KOREA = { center: [36.35, 127.8], zoom: 7 };

let map = null;
let generation = 0;           // 탭을 떠났다가 돌아올 때 이전 작업을 무시하기 위한 번호
let view = { ...KOREA };      // 마지막으로 보던 위치 (탭을 다녀와도 유지)
let libPromise = null;
let dataPromise = null;

function loadCss(path) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url(path);
  document.head.append(link);
}
function loadScript(path) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url(path);
    s.onload = resolve;
    s.onerror = () => reject(new Error('script'));
    document.head.append(s);
  });
}
function ensureLib() {
  if (!libPromise) {
    libPromise = (async () => {
      loadCss('lib/leaflet/leaflet.css');
      loadCss('lib/leaflet/MarkerCluster.css');
      loadCss('lib/leaflet/MarkerCluster.Default.css');
      await loadScript('lib/leaflet/leaflet.js');
      await loadScript('lib/leaflet/leaflet.markercluster.js');
    })();
    libPromise.catch(() => { libPromise = null; document.querySelectorAll('link[href*="lib/leaflet"]').forEach(l => l.remove()); });
  }
  return libPromise;
}
function loadHospitals() {
  if (!dataPromise) {
    dataPromise = fetch(url('data/hospitals.json')).then(r => {
      if (!r.ok) throw new Error('data');
      return r.json();
    });
    dataPromise.catch(() => { dataPromise = null; });
  }
  return dataPromise;
}

export function destroyMap() {
  generation++;
  if (map) { map.remove(); map = null; }
}

const phoneOf = d => (d.p || '').replace(/[^\d+\-]/g, '');
const kakaoNav = d => `https://map.kakao.com/link/to/${encodeURIComponent(d.n)},${d.y},${d.x}`;
const googleNav = d => `https://www.google.com/maps/dir/?api=1&destination=${d.y},${d.x}`;
// 두 지점 사이 거리(m)
function meters(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180, dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]);
  const q = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(q));
}
const distText = m => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`);

export function renderMapTab(toast) {
  const myGen = ++generation;
  if (map) { map.remove(); map = null; }

  const status = h('p', { class: 'map-status', role: 'status' }, '지도를 불러오는 중…');
  const mapEl = h('div', { class: 'map-box', role: 'region', 'aria-label': '동물병원 지도' });
  const input = h('input', {
    class: 'input', type: 'search', placeholder: '병원 이름이나 동네로 찾기 (예: 강남)',
    'aria-label': '병원 찾기', autocomplete: 'off',
  });
  const locBtn = h('button', { class: 'btn soft', type: 'button', disabled: true }, ic('locate-fixed', { size: 18 }), '내 주변');
  const results = h('div', { class: 'map-results', role: 'list' });
  const detail = h('section', { class: 'card place-card', 'aria-live': 'polite' }, h('p', { class: 'muted' }, '지도의 빨간 점이나 아래 목록에서 병원을 고르면 자세한 정보가 여기에 나와요.'));
  const listTitle = h('h2', { class: 'list-title' }, '지도 속 병원');
  const list = h('div', { class: 'place-list', role: 'list' });
  const root = h('div', { class: 'page mapview' },
    h('section', { class: 'card map-tools' }, h('div', { class: 'map-search' }, input, locBtn), results),
    mapEl, status, detail,
    h('section', { class: 'card' }, listTitle, list),
    h('p', { class: 'map-note' },
      '병원 정보: 행정안전부 지방행정인허가 데이터(공공데이터포털, 2025년 11월 기준). 폐업·이전 등으로 실제와 다를 수 있어요. 운영 시간·후기는 제공하지 않아요. 내 위치는 저장되거나 전송되지 않아요.'));

  async function init() {
    let hospitals;
    try {
      [hospitals] = await Promise.all([loadHospitals(), ensureLib()]);
    } catch {
      if (myGen !== generation) return;
      status.replaceChildren('지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. ',
        h('button', { class: 'btn small primary', onclick: () => { status.textContent = '지도를 불러오는 중…'; init(); } }, '다시 시도'));
      return;
    }
    if (myGen !== generation || !mapEl.isConnected) return; // 그 사이 다른 탭으로 이동함

    const L = window.L;
    map = L.map(mapEl, { preferCanvas: true, zoomControl: true }).setView(view.center, view.zoom);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    let tileFailed = false;
    tiles.on('tileerror', () => { if (tileFailed) return; tileFailed = true; status.textContent = '지도 그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; });
    tiles.on('tileload', () => { if (tileFailed) { tileFailed = false; status.textContent = summary; } });

    const cluster = L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 50, showCoverageOnHover: false });
    const items = hospitals.map(d => {
      const m = L.circleMarker([d.y, d.x], { radius: 9, color: '#fff', weight: 2, fillColor: '#e8574a', fillOpacity: 1 });
      const it = { d, m, key: `${d.n} ${d.a}`.toLowerCase(), ll: [d.y, d.x] };
      m.on('click', () => select(it, { pan: false }));
      return it;
    });
    cluster.addLayers(items.map(i => i.m));
    map.addLayer(cluster);
    const summary = `전국 동물병원 ${hospitals.length.toLocaleString('ko-KR')}곳 · 빨간 점이나 목록에서 골라 보세요`;
    status.textContent = summary;
    setTimeout(() => map && map.invalidateSize(), 100);

    let here = null, hereMarker = null, selected = null, selMarker = null, listItems = [];
    const dist = it => (here ? meters(here, it.ll) : null);

    // 선택된 병원: 큰 파란 표시를 군집 위에 따로 얹어 항상 보이게 한다
    function select(it, { pan = true } = {}) {
      selected = it;
      if (selMarker) selMarker.remove();
      selMarker = L.marker(it.ll, { icon: L.divIcon({ className: 'sel-pin', html: '<i></i>', iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 2000, interactive: false }).addTo(map);
      if (pan) map.setView(it.ll, Math.max(map.getZoom(), 15));
      drawDetail(); markList();
      detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function drawDetail() {
      if (!selected) return;
      const d = selected.d, ph = phoneOf(d), dm = dist(selected);
      detail.replaceChildren(
        h('div', { class: 'place-head' }, h('span', { class: 'place-pin', 'aria-hidden': 'true' }, ic('map-pin', { size: 22 })),
          h('div', {}, h('strong', { class: 'place-name' }, d.n), dm != null && h('small', { class: 'dist' }, `내 위치에서 ${distText(dm)}`))),
        h('p', { class: 'place-addr' }, d.a || '주소 정보 없음'),
        ph ? h('p', { class: 'place-phone' }, ic('phone', { size: 16 }), ph) : h('p', { class: 'muted' }, '전화번호 정보가 없어요.'),
        h('div', { class: 'place-actions' },
          h('a', { class: 'btn primary', href: kakaoNav(d), target: '_blank', rel: 'noopener' }, ic('navigation', { size: 18 }), '길 안내 (카카오맵)'),
          ph && h('a', { class: 'btn soft', href: `tel:${ph}` }, ic('phone', { size: 18 }), '전화'),
          h('a', { class: 'btn soft', href: googleNav(d), target: '_blank', rel: 'noopener' }, '구글 지도')));
    }
    function markList() { list.querySelectorAll('.place-row').forEach((el, i) => el.classList.toggle('active', listItems[i] === selected)); }
    function rowFor(it) {
      const dm = dist(it);
      return h('button', { class: 'place-row' + (it === selected ? ' active' : ''), role: 'listitem', type: 'button', onclick: () => { select(it); mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        h('span', { class: 'place-row-t' }, h('strong', {}, it.d.n), h('small', {}, it.d.a || '주소 정보 없음')),
        dm != null && h('span', { class: 'dist' }, distText(dm)));
    }
    // 지도에 보이는 병원 목록 (내 위치가 있으면 가까운 순, 없으면 지도 가운데에서 가까운 순)
    let lt;
    function refreshList() {
      if (!map) return;
      const z = map.getZoom();
      if (z < 11) { listItems = []; listTitle.textContent = '지도 속 병원'; list.replaceChildren(h('p', { class: 'muted' }, '지도를 확대하면(또는 "내 주변"을 누르면) 가까운 병원 목록이 나와요.')); return; }
      const b = map.getBounds(), c = here || [map.getCenter().lat, map.getCenter().lng];
      listItems = items.filter(i => b.contains(i.ll)).map(i => [i, meters(c, i.ll)]).sort((a, b2) => a[1] - b2[1]).slice(0, 30).map(x => x[0]);
      listTitle.textContent = `${here ? '내 주변' : '지도 속'} 병원 ${listItems.length}곳${listItems.length >= 30 ? ' (가까운 30곳)' : ''}`;
      list.replaceChildren(...(listItems.length ? listItems.map(rowFor) : [h('p', { class: 'muted' }, '이 지역에는 등록된 병원이 없어요. 지도를 옮겨 보세요.')]));
    }
    map.on('moveend', () => { const c = map.getCenter(); view = { center: [c.lat, c.lng], zoom: map.getZoom() }; clearTimeout(lt); lt = setTimeout(refreshList, 200); });
    refreshList();

    // 병원 찾기
    let timer;
    const showResults = () => {
      const q = input.value.trim().toLowerCase();
      results.replaceChildren();
      if (!q) return;
      const hits = items.filter(i => i.key.includes(q))
        .sort((a, b) => (b.d.n.toLowerCase().includes(q) ? 1 : 0) - (a.d.n.toLowerCase().includes(q) ? 1 : 0)).slice(0, 20);
      if (!hits.length) { results.append(h('p', { class: 'muted pad' }, '찾는 병원이 없어요. 다른 이름이나 동네로 검색해 보세요.')); return; }
      results.append(h('p', { class: 'muted pad result-count' }, `검색 결과 ${hits.length}곳${hits.length >= 20 ? ' 이상 (위 20곳)' : ''}`),
        ...hits.map(i => h('button', {
          class: 'result-row', role: 'listitem',
          onclick: () => { results.replaceChildren(); input.blur(); select(i); mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
        }, h('strong', {}, i.d.n), h('small', {}, i.d.a))));
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(showResults, 150); });

    // 내 주변: 허용하지 않아도 지도 탐색은 그대로 쓸 수 있다
    locBtn.disabled = false;
    const resetBtn = () => { locBtn.disabled = false; locBtn.replaceChildren(ic('locate-fixed', { size: 18 }), '내 주변'); };
    const fail = msg => { resetBtn(); status.replaceChildren(msg + ' 지도에서 직접 찾거나 위 검색창을 써도 돼요. ', h('button', { class: 'btn small soft', onclick: () => { status.textContent = summary; } }, '닫기')); };
    locBtn.addEventListener('click', () => {
      if (!navigator.geolocation) { fail('이 브라우저에서는 내 위치를 쓸 수 없어요.'); return; }
      if (!window.isSecureContext) { fail('보안 연결(https)에서만 내 위치를 쓸 수 있어요.'); return; }
      locBtn.disabled = true; locBtn.replaceChildren('위치 찾는 중…'); status.textContent = '내 위치를 찾는 중… (허용 창이 뜨면 "허용"을 눌러 주세요)';
      navigator.geolocation.getCurrentPosition(pos => {
        resetBtn();
        if (myGen !== generation || !map) return;
        here = [pos.coords.latitude, pos.coords.longitude];
        if (hereMarker) hereMarker.remove();
        hereMarker = L.circleMarker(here, { radius: 9, color: '#fff', weight: 3, fillColor: '#3b78d8', fillOpacity: 1, interactive: false }).addTo(map);
        map.setView(here, 14); status.textContent = summary; refreshList(); drawDetail();
        toast('내 주변 병원을 보여 드려요');
      }, err => {
        fail(err && err.code === 1 ? '위치 사용이 꺼져 있어요. 폰(브라우저) 설정에서 이 사이트의 위치를 허용하면 가까운 병원을 볼 수 있어요.'
          : err && err.code === 3 ? '위치를 찾는 데 시간이 너무 오래 걸렸어요. 잠시 뒤 다시 눌러 주세요.' : '내 위치를 찾지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    });
  }

  setTimeout(init, 0); // 화면에 붙은 뒤에 지도를 만들어야 크기를 알 수 있다
  return root;
}
