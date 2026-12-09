// IndexedDB 저장소: 모든 기록은 사용자 폰(브라우저) 안에만 저장된다.
const DB_NAME = 'pet-memories';
const DB_VERSION = 4;
export const STORES = ['pets', 'posts', 'events', 'characters', 'game', 'meta'];
// 백업에 포함할 저장소 (기능이 늘어나면 여기에 추가)
export const BACKUP_STORES = ['pets', 'posts', 'events', 'characters', 'game'];

let dbPromise;
function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = req.result;
      // 버전별로 필요한 저장소만 추가한다 (이미 쓰던 기록은 그대로 유지)
      if (e.oldVersion < 1) {
        db.createObjectStore('pets', { keyPath: 'id' });
        db.createObjectStore('posts', { keyPath: 'id' });
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (e.oldVersion < 2) db.createObjectStore('events', { keyPath: 'id' });
      if (e.oldVersion < 3) db.createObjectStore('characters', { keyPath: 'id' }); // id = 반려동물 id
      if (e.oldVersion < 4) db.createObjectStore('game', { keyPath: 'id' });       // 마을 게임 저장 (id = 'village')
    };
    req.onsuccess = () => {
      const db = req.result;
      // 다른 창이 더 새 버전으로 올리려 하면 이 연결을 닫아 길을 비켜 준다 (업그레이드가 막히지 않도록)
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    // 다른 창이 예전 버전을 붙잡고 있으면 잠깐(4초) 기다려 본다. 그래도 안 되면 그때 실패 처리
    req.onblocked = () => setTimeout(() => reject(new Error('blocked')), 4000);
  });
  return dbPromise;
}

function reqValue(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll(store) {
  const db = await open();
  return reqValue(db.transaction(store).objectStore(store).getAll());
}

export async function put(store, obj) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(obj);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(obj);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}

// 지정한 저장소의 내용을 한 번에(전부 성공하거나 전부 취소) 비운다. 다른 저장소는 건드리지 않는다
export async function clearStores(stores) {
  const db = await open();
  const tx = db.transaction(stores, 'readwrite');
  for (const s of stores) tx.objectStore(s).clear();
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}

export async function remove(store, id) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// 반려동물과 그 아이의 추억·일정을 한 번에 삭제
export async function removePetWithPosts(petId) {
  const db = await open();
  const tx = db.transaction(['pets', 'posts', 'events', 'characters'], 'readwrite');
  tx.objectStore('pets').delete(petId);
  tx.objectStore('characters').delete(petId);
  for (const name of ['posts', 'events']) {
    const cur = tx.objectStore(name).openCursor();
    cur.onsuccess = () => {
      const c = cur.result;
      if (!c) return;
      if (c.value.petId === petId) c.delete();
      c.continue();
    };
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}

export async function getMeta(key) {
  const db = await open();
  const row = await reqValue(db.transaction('meta').objectStore('meta').get(key));
  return row ? row.value : undefined;
}

export function setMeta(key, value) {
  return put('meta', { key, value });
}

// 백업 복원: 지정한 저장소의 내용을 통째로 교체 (실패하면 기존 데이터 유지)
export async function replaceAll(data) {
  const db = await open();
  const tx = db.transaction(BACKUP_STORES, 'readwrite');
  for (const name of BACKUP_STORES) {
    const store = tx.objectStore(name);
    store.clear();
    for (const row of data[name] || []) store.put(row);
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}
