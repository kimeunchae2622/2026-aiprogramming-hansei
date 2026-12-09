// 별빛 꼬리 마을: 모바일 가로 화면 2D 픽셀 게임 (같은 앱·같은 주소 안에서 전체 화면으로 열린다)
import * as db from '../db.js';
import { h } from '../util.js';
import { Pix, iconURL, rng } from './pixel.js';
import * as P from './props.js';
import { setAudioGuard, startAudio, stopAudio, setZone, setAudio, getAudio, sanitizeAudio, suspendAudio, resumeAudio, sfx } from './audio.js';
import { WINTER, makeFlakes, stepFlakes } from './winter.js';
import { softSprite } from './paint.js';
import { buildInterior, ROOM_PX } from './interior.js';
import { buildMine, MINERALS, RARITY, NODE_KINDS, nodeSprite, mineralIconSprite, pickIcon } from './mine.js';
import { buildWorld, boxFree, zoneAt, TS, GW, GH, GARDEN, FARM } from './world.js';
import { playerFrame, petFrame, playerFace, CHAR_SCALE, DEFAULT_LOOK, normLook, normPetLook, LOOK_PRICES } from './sprites.js';
import { runCreator } from './creator.js';
import { currentStats, levelOf, levelFloor } from '../care.js';

/* ======================= 데이터 정의 ======================= */
const ITEMS = {
  flower: { name: '꽃', sell: 3, icon: () => P.itemIcon.flower() },
  berry: { name: '열매', sell: 4, icon: () => P.itemIcon.berry() },
  stick: { name: '나뭇가지', sell: 2, icon: () => P.itemIcon.stick() },
  gem: { name: '반짝이는 조각', sell: 10, icon: () => P.itemIcon.gem() },
};
const FURN = {
  cushion: { name: '반려동물 방석', price: 40, w: 1, spr: () => P.cushion(), col: null, desc: '반려동물이 이 위에서 쉬어요' },
  pot: { name: '꽃 화분', price: 30, w: 1, spr: () => P.pot(7), col: [-5, -4, 5, 0], desc: '정원이 화사해져요' },
  bench: { name: '나무 벤치', price: 60, w: 2, spr: () => P.bench(), col: [-13, -6, 13, 0], desc: '앉아서 쉬는 자리' },
  fence: { name: '꽃 울타리', price: 45, w: 2, spr: () => P.fenceFlower(), col: [-14, -4, 14, 0], desc: '꽃이 핀 낮은 울타리' },
  lamp: { name: '작은 가로등', price: 90, w: 1, spr: () => P.streetLamp(), col: [-3, -3, 3, 0], desc: '밤에 따뜻하게 빛나요', glow: true },
  table: { name: '나무 탁자', price: 80, w: 2, spr: () => P.tableWood(), col: [-13, -6, 13, 0], desc: '꽃이 놓인 탁자' },
  rug: { name: '러그', price: 55, w: 2, spr: () => P.rug(), col: null, flat: true, desc: '밟고 지나갈 수 있어요' },
  basket: { name: '꽃바구니', price: 25, w: 1, spr: () => P.flowerBasket(), col: [-4, -3, 4, 0], desc: '귀여운 꽃바구니' },
};
const SAVE_ID = 'village';
// 물고기: tier 0 일반(65%) 1 보통(25%) 2 희귀(9%) 3 전설(1%)
const TIERS = ['일반', '보통', '희귀', '전설'], TIER_COLOR = ['#7a6a58', '#3a8f4a', '#3a6fd0', '#c0902a'], TIER_CHANCE = [.65, .25, .09, .01];
const FISH = {
  songsari: { name: '송사리', tier: 0, price: 5, c: '#9bb7c9' }, pira: { name: '피라미', tier: 0, price: 7, c: '#c3ccd4' }, crucian: { name: '붕어', tier: 0, price: 10, c: '#c9a66b' },
  carp: { name: '잉어', tier: 1, price: 12, c: '#d9893f' }, catfish: { name: '메기', tier: 1, price: 16, c: '#6f6f7c' }, mandarin: { name: '쏘가리', tier: 1, price: 20, c: '#c7b84a' },
  trout: { name: '무지개송어', tier: 2, price: 30, c: '#f09ab0' }, koi: { name: '비단잉어', tier: 2, price: 40, c: '#ff7a45' }, sturgeon: { name: '철갑상어', tier: 2, price: 50, c: '#7a8fb0' },
  moon: { name: '달빛 황금잉어', tier: 3, price: 100, c: '#ffd84a' },
};
/* ---------- 농사 ---------- */
// min: 자라는 데 걸리는 실제 시간(분). 일반 작물은 물 한 번, 희귀 작물은 하루에 한 번(24시간 동안만 자람). 물이 없으면 성장만 멈추고 시들지 않는다.
const CROPS = {
  lettuce: { name: '상추', seed: 6, sell: 8, min: 10, col: '#7ccf4f' }, carrot: { name: '당근', seed: 9, sell: 12, min: 15, col: '#ff9f43' },
  tomato: { name: '토마토', seed: 13, sell: 18, min: 20, col: '#e5384b' }, corn: { name: '옥수수', seed: 18, sell: 25, min: 30, col: '#ffd23f' },
  pumpkin: { name: '호박', seed: 60, sell: 120, min: 1440, rare: true, big: true, col: '#f08a1c' }, melon: { name: '수박', seed: 130, sell: 260, min: 2880, rare: true, big: true, col: '#3f9f4a' },
  goldberry: { name: '황금 딸기', seed: 220, sell: 450, min: 4320, rare: true, big: true, col: '#ffcf3d' },
};
const FARM_SIZES = [3, 4, 5, 6, 8], FARM_COST = { 4: 2500, 5: 6500, 6: 14000, 8: 30000 };
const FOREVER = 4e15, DAY_MS = 86400000;
const cropCache = {};
const memoC = (k, fn) => { if (!cropCache[k]) cropCache[k] = fn(); return cropCache[k]; };
const soilSprite = wet => memoC('soil' + wet, () => { const p = new Pix(16, 16); p.rect(0, 0, 16, 16, wet ? '#4d3220' : '#7a5230'); for (let y = 3; y < 16; y += 5) p.rect(0, y, 16, 2, wet ? '#3b2517' : '#5e3d22'); p.rect(0, 0, 16, 1, wet ? '#6a4630' : '#9a6a40'); p.set(3, 8, '#a97a4c'); p.set(11, 4, '#a97a4c'); return p.done(0, 16); });
const cropSprite = (id, st) => memoC(id + st, () => {
  const c = CROPS[id], p = new Pix(18, 22), L1 = '#4fa845', L2 = '#79c456';
  if (st === 0) { p.ell(9, 19, 5, 2.6, '#6b4a2f'); p.set(8, 17, '#f3e6b0'); p.set(10, 17, '#f3e6b0'); }
  else if (st === 1) { p.rect(9, 13, 1, 7, L1); p.poly([[9, 15], [4, 11], [8, 13]], L2); p.poly([[10, 14], [15, 10], [11, 13]], L2); }
  else {
    p.rect(9, 10, 2, 10, L1); p.poly([[9, 17], [2, 11], [8, 14]], L2); p.poly([[10, 16], [17, 10], [11, 13]], L2); p.poly([[9, 12], [4, 6], [9, 9]], L1); p.poly([[10, 11], [15, 5], [10, 9]], L1);
    if (st === 3) { const r = c.big ? 4.6 : 3.4; p.disc(9.5, 12.5, r, c.col); p.disc(8.2, 11.2, r * .38, mix2(c.col, .55)); p.set(9, 7 + (c.big ? 3 : 4), '#4fa845'); }
  }
  p.bevel(.14, .2).outline(.55); return softSprite(p.done(9, 21));
});
const cropIcon = id => iconURL(cropSprite(id, 3), 3);
function sanitizeFarm(f) {
  const o = { size: 3, cells: {}, seeds: {}, crops: {}, sel: null };
  const n = v => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  if (f && FARM_SIZES.includes(f.size)) o.size = f.size;
  for (const k of Object.keys(CROPS)) { o.seeds[k] = n(f && f.seeds && f.seeds[k]); o.crops[k] = n(f && f.crops && f.crops[k]); }
  if (f && f.sel && CROPS[f.sel]) o.sel = f.sel;
  if (f && f.cells && typeof f.cells === 'object') for (const [key, c] of Object.entries(f.cells)) {
    const m = /^(\d),(\d)$/.exec(key); if (!m || !c) continue;
    const cell = { t: 1, c: null };
    if (c.c && CROPS[c.c.id] && Number.isFinite(c.c.g) && Number.isFinite(c.c.r)) cell.c = { id: c.c.id, g: Math.max(0, c.c.g), r: c.c.r, w: Number.isFinite(c.c.w) ? c.c.w : 0 };
    o.cells[key] = cell;
  }
  return o;
}
// 마지막 계산 이후 "물이 닿아 있던 시간"만큼만 자란다 (접속하지 않은 시간도 정확히 반영, 시들지 않음)
function tickCrop(c, now = Date.now()) {
  const need = CROPS[c.id].min * 60000;
  if (c.g < need) { const end = Math.min(now, c.w); if (end > c.r) c.g = Math.min(need, c.g + (end - c.r)); }
  c.r = Math.max(c.r, now);
  return c;
}
const cropStage = c => { const need = CROPS[c.id].min * 60000; return c.g >= need ? 3 : Math.min(2, Math.floor(c.g / need * 3)); };
const fishIcons = {};
function fishIcon(id) { // 작은 픽셀 물고기 (색만 다르고 같은 화풍)
  if (fishIcons[id]) return fishIcons[id];
  const f = FISH[id], p = new Pix(22, 14), c = f.c;
  p.poly([[16, 7], [21, 2], [21, 12]], mix2(c, -.15)); p.ell(10, 7, 8, 4.8, c); p.ell(10, 9, 6, 2.2, mix2(c, .4)); p.rect(6, 5, 1, 1, '#2a1c18'); p.set(5, 5, '#fff');
  p.poly([[8, 3], [12, 1], [13, 4]], mix2(c, -.2)); p.line(3, 8, 4, 8, '#7a4a3a');
  if (f.tier === 3) { p.set(2, 2, '#fff'); p.set(18, 11, '#fff'); p.set(20, 0, '#fff7b0'); }
  p.bevel(.15, .2).outline(.55);
  return (fishIcons[id] = iconURL(p.done(), 3));
}
const mix2 = (hex, t) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); const m = v => Math.max(0, Math.min(255, Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t)))).toString(16).padStart(2, '0'); return `#${m(r)}${m(g)}${m(b)}`; };
function rollFish() {
  const r = Math.random(); let tier = 3, acc = 0;
  for (let i = 0; i < 4; i++) { acc += TIER_CHANCE[i]; if (r < acc) { tier = i; break; } }
  const pool = Object.keys(FISH).filter(k => FISH[k].tier === tier);
  return pool[Math.floor(Math.random() * pool.length)];
}
const BASE_SPEED = 76; // 기본 걷는 속도 (월드 픽셀/초) — 여기만 고치면 전체 속도가 바뀜
// 속도 신발: 한 켤레만 신을 수 있고 겹치지 않는다. mult는 기본 속도에 곱하는 값.
const SHOES = { t1: { name: '가벼운 신발', tier: 1, price: 300, mult: 1.25 }, t2: { name: '바람 신발', tier: 2, price: 1000, mult: 1.5 }, t3: { name: '별빛 신발', tier: 3, price: 3000, mult: 1.8 } };
const walkSpeed = () => BASE_SPEED * (SHOES[G.save.shoes.on] ? SHOES[G.save.shoes.on].mult : 1);

const dayKey = (now = Date.now()) => new Date(now + 4 * 3600000).toISOString().slice(0, 10); // 매일 오전 5시(한국 시간)에 바뀜
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ======================= 픽셀 아이콘 (버튼용) ======================= */
const iconCache = {};
function pxIcon(name) {
  if (iconCache[name]) return iconCache[name];
  const mk = (w, hh, fn) => { const p = new Pix(w, hh); fn(p); return iconURL(p.done(), 4); };
  const B = '#7a4a2b';
  const t = {
    paw: () => mk(16, 16, p => { p.ell(8, 11, 4.6, 3.8, B); for (const [x, y] of [[3, 7], [6, 3.6], [10, 3.6], [13, 7]]) p.ell(x, y, 1.9, 2.4, B); }),
    heart: () => mk(14, 13, p => { p.disc(4, 4.5, 3.6, '#ef4f6c'); p.disc(9.6, 4.5, 3.6, '#ef4f6c'); p.poly([[.6, 5.6], [13, 5.6], [7, 12.4]], '#ef4f6c'); p.set(3, 3, '#ffb3c1'); p.set(4, 2, '#ffb3c1'); }),
    bag: () => mk(18, 16, p => { p.rect(6, 2, 6, 3, '#8a5230'); p.rect(7, 3, 4, 2, '#f6e3b8'); p.rect(2, 5, 14, 10, '#e8913a'); p.rect(2, 5, 14, 2, '#f5b366'); p.rect(2, 9, 14, 1, '#b4631b'); p.rect(8, 8, 2, 3, '#ffd24a'); }),
    gear: () => mk(16, 16, p => { for (let a = 0; a < 8; a++) p.disc(8 + Math.cos(a * .785) * 6, 8 + Math.sin(a * .785) * 6, 2, '#9aa0aa'); p.disc(8, 8, 5.4, '#b9bfc9'); p.disc(8, 8, 2.4, '#6b7280'); p.set(6, 6, '#e6e9ee'); }),
    coin: () => mk(14, 14, p => { p.disc(7, 7, 6, '#ffcf3d'); p.disc(7, 7, 4, '#e8a900'); p.disc(7, 7, 3, '#ffe27a'); p.set(5, 5, '#fff7c4'); }),
    basket: () => mk(18, 16, p => { p.rect(3, 6, 12, 9, '#d9a867'); p.rect(3, 6, 12, 2, '#efc98a'); for (let y = 9; y < 15; y += 3) p.rect(3, y, 12, 1, '#a8763a'); p.line(4, 6, 9, 1, '#a8763a'); p.line(14, 6, 9, 1, '#a8763a'); p.disc(7, 5, 2, '#ff8fb8'); p.disc(11, 4.6, 2, '#ffd23f'); }),
    shop: () => mk(18, 16, p => { p.rect(2, 7, 14, 8, '#f6e3b8'); p.poly([[1, 7], [17, 7], [15, 2], [3, 2]], '#ef7ea3'); for (let x = 3; x < 16; x += 4) p.rect(x, 2, 2, 5, '#fff'); p.rect(7, 10, 4, 5, '#8a5230'); }),
    home: () => mk(18, 16, p => { p.poly([[9, 1], [17, 8], [1, 8]], '#cf4640'); p.rect(3, 8, 12, 7, '#f6e3b8'); p.rect(7, 10, 4, 5, '#8a5230'); p.rect(4, 9, 2, 2, '#ffd96b'); }),
    sign: () => mk(16, 16, p => { p.rect(7, 6, 2, 9, '#7d4b29'); p.rect(2, 2, 12, 6, '#f6e3b8'); p.rect(2, 2, 12, 1, '#c98a52'); p.rect(4, 4, 8, 1, '#7d4b29'); p.rect(4, 6, 6, 1, '#7d4b29'); }),
    box: () => mk(16, 14, p => { p.rect(2, 4, 12, 9, '#c98a52'); p.rect(2, 4, 12, 2, '#e0a76e'); p.rect(7, 4, 2, 9, '#a8683a'); }),
    pick: () => pickIconURL(),
    hoe: () => mk(18, 16, p => { p.line(3, 14, 12, 4, '#8a5230', 2); p.poly([[10, 3], [16, 5], [14, 9], [10, 7]], '#9aa0aa'); }),
    can: () => mk(18, 16, p => { p.rect(3, 6, 9, 8, '#6aa0d8'); p.rect(3, 6, 9, 2, '#9cc4ee'); p.line(12, 8, 16, 4, '#6aa0d8', 2); p.rect(14, 3, 3, 2, '#9cc4ee'); p.line(4, 6, 8, 2, '#4d7fb8'); }),
    seedbag: () => mk(16, 16, p => { p.poly([[3, 14], [13, 14], [12, 5], [4, 5]], '#d9b36a'); p.rect(3, 4, 10, 2, '#a8763a'); p.disc(8, 10, 2, '#7ccf4f'); }),
    rod: () => mk(18, 16, p => { p.line(2, 14, 14, 2, '#8a5230', 2); p.line(14, 2, 16, 8, '#e8e0d0'); p.disc(16, 10, 2, '#e5384b'); p.set(15, 9, '#fff'); }),
    fish: () => mk(18, 12, p => { p.poly([[13, 6], [17, 2], [17, 10]], '#e8803a'); p.ell(8, 6, 7, 4, '#f6a55a'); p.set(4, 5, '#2a1c18'); }),
    map: () => mk(18, 16, p => { p.rect(2, 3, 14, 11, '#f6e3b8'); p.rect(2, 3, 14, 1, '#c98a52'); p.rect(2, 13, 14, 1, '#c98a52'); p.line(4, 10, 8, 6, '#6d8f3a', 2); p.line(8, 6, 12, 10, '#6d8f3a', 2); p.rect(11, 5, 3, 3, '#e5384b'); }),
    leash: () => mk(16, 16, p => { p.ell(8, 11, 4, 3.4, B); for (const [x, y] of [[4, 8], [6.4, 5], [9.6, 5], [12, 8]]) p.ell(x, y, 1.6, 2, B); p.rect(12, 1, 1, 5, '#e8913a'); p.rect(10, 3, 5, 1, '#e8913a'); }),
  };
  return (iconCache[name] = t[name]());
}
const furnIcon = id => iconURL(FURN[id].spr(), 3);
const itemIconURL = id => iconURL(ITEMS[id].icon(), 3);

/* ======================= 게임 상태 ======================= */
let G = null; // 열려 있는 동안만 존재
let opening = false, worldCache = null; // 마을 지도는 한 번만 만든다

function defaults() {
  return { id: SAVE_ID, v: 1, name: '보호자', look: { ...DEFAULT_LOOK }, petLooks: {}, setup: false, x: null, y: null, dir: 'down', companionId: null, bag: { flower: 0, berry: 0, stick: 0, gem: 0 }, gathered: {}, owned: { cushion: 0, pot: 0, bench: 0 }, placed: [], purse: 0, fish: {}, farm: null, audio: null, looksOwned: {}, shoes: { owned: {}, on: null }, minerals: {}, mined: {}, clockMax: 0, petPos: {}, seenHelp: false };
}
function sanitizeSave(raw) {
  const d = defaults(), s = { ...d, ...(raw || {}) };
  const n = v => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  s.name = typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 10) : d.name;
  s.bag = Object.fromEntries(Object.keys(ITEMS).map(k => [k, n(s.bag && s.bag[k])]));
  s.owned = Object.fromEntries(Object.keys(FURN).map(k => [k, n(s.owned && s.owned[k])]));
  s.placed = (Array.isArray(s.placed) ? s.placed : []).filter(p => p && FURN[p.type] && Number.isFinite(p.tx) && Number.isFinite(p.ty)).map(p => ({ uid: String(p.uid || Math.random().toString(36).slice(2)), type: p.type, tx: Math.floor(p.tx), ty: Math.floor(p.ty) }));
  s.look = normLook(s.look); s.setup = !!s.setup;
  s.petLooks = s.petLooks && typeof s.petLooks === 'object' ? s.petLooks : {};
  s.gathered = s.gathered && typeof s.gathered === 'object' ? s.gathered : {};
  s.petPos = s.petPos && typeof s.petPos === 'object' ? s.petPos : {};
  s.purse = n(s.purse); s.lastVisit = Number.isFinite(s.lastVisit) ? s.lastVisit : 0;
  s.fish = Object.fromEntries(Object.keys(FISH).map(k => [k, n(s.fish && s.fish[k])]));
  s.minerals = Object.fromEntries(Object.keys(MINERALS).map(k => [k, n(s.minerals && s.minerals[k])]));
  s.mined = Object.fromEntries(Object.entries(s.mined && typeof s.mined === 'object' ? s.mined : {}).filter(([k, v]) => /^n\d+$/.test(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)));
  s.clockMax = Number.isFinite(s.clockMax) ? s.clockMax : 0;
  s.farm = sanitizeFarm(s.farm);
  { const own = Object.fromEntries(Object.keys(SHOES).filter(k => s.shoes && s.shoes.owned && s.shoes.owned[k] === true).map(k => [k, true])); s.shoes = { owned: own, on: s.shoes && own[s.shoes.on] ? s.shoes.on : null }; } s.audio = sanitizeAudio(s.audio); s.looksOwned = Object.fromEntries(Object.keys(LOOK_PRICES).filter(k => s.looksOwned && s.looksOwned[k] === true).map(k => [k, true]));
  for (const l of Object.values(s.petLooks || {})) if (l && LOOK_PRICES['acc:' + l.acc]) s.looksOwned['acc:' + l.acc] = true; // 이미 쓰던 장식은 그대로 내 것
  return s;
}

/* ======================= 지갑: 모든 아이의 코인 + 마을 주머니 ======================= */
const chars = () => G.ctx.state.characters;
const wallet = () => G.save.purse + chars().reduce((a, c) => a + (c.coins || 0), 0);
async function spend(n) {
  if (wallet() < n) return false;
  sfx('coin');
  let left = n;
  const take = Math.min(G.save.purse, left); G.save.purse -= take; left -= take;
  for (const c of [...chars()].sort((a, b) => (b.coins || 0) - (a.coins || 0))) {
    if (left <= 0) break;
    const t = Math.min(c.coins || 0, left); if (!t) continue;
    c.coins -= t; left -= t;
    await db.put('characters', { ...c });
  }
  G.dirty = true; return true;
}
const earn = n => { G.save.purse += n; G.dirty = true; sfx('coin'); };

/* ======================= 열기 / 닫기 ======================= */
let escHandler = null, popHandler = null, pushed = false;

// 전체 화면 + 가로 고정 요청. 거부되거나 지원하지 않아도(예: iPhone) 게임은 그대로 열리고, 세로면 회전 안내가 뜬다.
function enterFullscreen() {
  (async () => {
    try { const el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen({ navigationUI: 'hide' }); } catch { /* 무시 */ }
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch { /* 무시 */ }
  })();
}

export function isVillageOpen() { return !!G; }
export function __debug() { return G; }
export const __rollFish = () => rollFish(); // 시험용
export const __farm = { CROPS, tickCrop, cropStage }; // 시험용
export const __mine = { MINERALS, NODE_KINDS }; // 시험용 // 시험용: 실행 중인 게임 상태를 들여다본다 (화면에는 영향 없음)

export async function openVillage(ctx) {
  if (G || opening) return;
  const pets = ctx.state.pets;
  if (!pets.length) { ctx.toast('먼저 반려동물을 등록해 주세요.'); return; }
  opening = true;
  enterFullscreen(); // 버튼을 누른 직후(사용자 조작 직후)에만 허용되므로 가장 먼저 요청한다
  const loading = h('div', { class: 'vg-loading' }, h('div', { class: 'vg-load-ico' }, '🌸'), h('p', {}, '별빛 꼬리 마을을 여는 중…'));
  document.body.append(loading);
  await new Promise(r => setTimeout(r, 40)); // 로딩 화면이 먼저 그려지도록
  let row; try { row = (await db.getAll('game')).find(r => r.id === SAVE_ID); } catch { row = null; }
  let world;
  try { world = worldCache || (worldCache = buildWorld()); } catch (e) { loading.remove(); opening = false; try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* 무시 */ } ctx.toast('마을을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
  G = { ctx, world, save: sanitizeSave(row), dirty: false, t: 0, raf: 0, last: 0, S: 2, dpr: 1, vw: 0, vh: 0, cam: { x: 0, y: 0 }, keys: {}, joy: { dx: 0, dy: 0, id: null }, particles: [], pets: [], sel: 'basket', zoneId: null, hudT: 0, saveT: 0, actKey: '', act: null, act2: null, closing: false, tags: new Map(), rot: null };
  setupPlayer(); setupPets(); setupFlies(); buildUI(); resize();
  loading.remove(); opening = false;
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', persist); window.addEventListener('pagehide', suspendAudio);
  try { history.pushState({ village: 1 }, ''); pushed = true; } catch { pushed = false; }
  popHandler = () => { if (!G || !pushed) return; if (G.modal) { G.modal.close(); try { history.pushState({ village: 1 }, ''); } catch { /* 무시 */ } return; } pushed = false; closeNow(); }; // 뒤로 가기: 열린 창부터 닫는다
  window.addEventListener('popstate', popHandler);
  resize(); setAudioGuard(() => !!G && !G.closing); startAudio(G.save.audio);
  G.last = 0; G.raf = requestAnimationFrame(frame);
  // 오랜만에 오면 반려동물이 반갑게 다가온다 (배고픔·호감도 하락 같은 벌은 전혀 없음)
  if (G.save.lastVisit && Date.now() - G.save.lastVisit > 6 * 3600000) {
    G.pets.forEach((q, i) => { q.state = 'approach'; q.target = [G.player.x + (i - (G.pets.length - 1) / 2) * 22, G.player.y + 14]; q.timer = 9; q.speed = 34; });
    setTimeout(() => { if (G) { toast('오랜만이에요! 아이들이 반갑게 달려와요 🐾'); G.pets.forEach(q => burst('heart', q.x, q.y - 18, 2)); } }, 1200);
  }
  if (!G.save.setup) openCreator(false); else if (!G.save.seenHelp) { G.save.seenHelp = true; G.dirty = true; showHelp(); }
}

function onVis() { if (!G) return; if (document.hidden) { persist(); suspendAudio(); } else resumeAudio(); }

// 설정 창 안의 '마을에서 나가기'도 바로 나가진다: 저장 → 마을 정리 → 쌓아 둔 뒤로가기 기록 한 칸 정리 → 피드로
export async function closeVillage() {
  if (!G || G.closing) return;
  const had = pushed;
  await closeNow();
  if (had) { try { history.back(); } catch { /* 무시 */ } }
}

async function closeNow() {
  if (!G || G.closing) return;
  G.closing = true;
  stopAudio(); // 나가기를 누른 즉시 소리부터 끈다 (저장이 오래 걸려도 계속 들리지 않게)
  cancelAnimationFrame(G.raf);
  await persist();
  window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
  document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey);
  document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', persist); window.removeEventListener('pagehide', suspendAudio);
  window.removeEventListener('popstate', popHandler); pushed = false;
  stopAudio(); G.root.remove();
  const ctx = G.ctx;
  G = null;
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch { /* 무시 */ }
  try { if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen(); } catch { /* 무시 */ }
  document.body.classList.remove('noscroll');
  if (ctx.onExit) ctx.onExit();
}

async function persist() {
  if (!G) return;
  G.save.lastVisit = Date.now();
  if (G.indoor) { // 집 안에서 저장돼도 다시 열면 현관 앞 바깥에서 시작한다
    const D = doorOut(); G.save.x = D.x; G.save.y = D.y; G.save.dir = 'down';
    G.save.petPos = Object.fromEntries(G.pets.map((p, i) => [p.id, [D.x + 20 + i * 16, D.y + 8]]));
  } else {
    G.save.x = Math.round(G.player.x); G.save.y = Math.round(G.player.y); G.save.dir = G.player.dir;
    G.save.petPos = Object.fromEntries(G.pets.map(p => [p.id, [Math.round(p.x), Math.round(p.y)]]));
  }
  try { await db.put('game', { ...G.save }); G.dirty = false; } catch { /* 저장 공간 부족 등: 다음에 다시 시도 */ }
}

/* ======================= 플레이어 / 반려동물 ======================= */
const canStand = (x, y, hw, hh, self) => {
  if (!boxFree(G.world, x, y, hw, hh)) return false;
  for (const f of G.furnCols) if (x + hw > f.x0 && x - hw < f.x1 && y > f.y0 && y - hh < f.y1) return false;
  return true;
};
function findFree(x, y, hw, hh) {
  if (canStand(x, y, hw, hh)) return [x, y];
  for (let r = 6; r < 90; r += 6) for (let a = 0; a < 12; a++) { const nx = x + Math.cos(a * .52) * r, ny = y + Math.sin(a * .52) * r; if (canStand(nx, ny, hw, hh)) return [nx, ny]; }
  return [x, y];
}
function rebuildFurnCols() {
  G.furnCols = [];
  for (const f of G.save.placed) {
    const def = FURN[f.type]; if (!def.col) continue;
    const cx = (f.tx + def.w / 2) * TS, cy = (f.ty + 1) * TS - 2;
    G.furnCols.push({ x0: cx + def.col[0], y0: cy + def.col[1], x1: cx + def.col[2], y1: cy + def.col[3] });
  }
}
function setupPlayer() {
  rebuildFurnCols();
  const s = G.save, w = G.world;
  const [x, y] = findFree(s.x ?? w.spawn.x, s.y ?? w.spawn.y, 5, 4);
  G.player = { x, y, dir: s.dir || 'down', t: 0, moving: false };
}
function petLook(pet) { // 게임 속 모습: 직접 고른 값 → (예전 방 게임의 캐릭터) → 종류별 기본값
  const ch = G.ctx.state.characters.find(c => c.id === pet.id);
  return normPetLook(G.save.petLooks[pet.id] || (ch ? { kind: ch.kind, color: ch.color, fur: ch.fur } : {}), pet.species);
}
function setupPets() {
  const rnd = rng(7);
  G.pets = G.ctx.state.pets.map((p, i) => {
    const saved = G.save.petPos[p.id];
    const [x, y] = findFree(saved ? saved[0] : G.player.x + 26 + i * 18, saved ? saved[1] : G.player.y + 10 + (i % 2) * 14, 6, 4);
    const look = petLook(p);
    return { id: p.id, name: p.name, species: p.species, look, x, y, dir: 'down', state: 'idle', timer: 0.5 + rnd() * 2, target: null, anim: 0, speed: 20 + rnd() * 10, trait: { wander: .35 + rnd() * .4, rest: .15 + rnd() * .3, curious: .15 + rnd() * .5 }, happyT: 0, lastPet: 0, stuck: 0, flip: false };
  });
  if (!G.pets.some(p => p.id === G.save.companionId)) G.save.companionId = null;
}

/* ======================= 입력 ======================= */
function onKey(e) {
  if (!G) return;
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const down = e.type === 'keydown';
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { G.keys[k] = down; e.preventDefault(); }
  if (down && !e.repeat) {
    if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); doMain(); }
    if (k === 'q') doSecond();
    if (k === 'escape' && !G.modal) closeVillage();
  }
}
function moveVec() {
  if (G.modal) return [0, 0]; // 창(지도·가방·상점…)이 열려 있으면 움직이지 않는다
  let dx = G.joy.dx, dy = G.joy.dy;
  const k = G.keys;
  if (k.arrowleft || k.a) dx -= 1; if (k.arrowright || k.d) dx += 1; if (k.arrowup || k.w) dy -= 1; if (k.arrowdown || k.s) dy += 1;
  const l = Math.hypot(dx, dy);
  return l > 1 ? [dx / l, dy / l] : [dx, dy];
}

/* ======================= 업데이트 ======================= */
function tryMove(e, dx, dy, hw, hh) {
  let moved = false;
  if (dx && canStand(e.x + dx, e.y, hw, hh)) { e.x += dx; moved = true; }
  if (dy && canStand(e.x, e.y + dy, hw, hh)) { e.y += dy; moved = true; }
  return moved;
}
const dirOf = (dx, dy, prev) => (Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx < 0 ? 'left' : 'right') : Math.abs(dy) > Math.abs(dx) * 1.1 ? (dy < 0 ? 'up' : 'down') : prev);

function updatePlayer(dt) {
  const p = G.player, [vx, vy] = moveVec(), len = Math.hypot(vx, vy);
  p.moving = len > .12;
  if (p.moving) {
    const sp = walkSpeed() * Math.min(1, len);
    const mx = vx * sp * dt, my = vy * sp * dt;
    const ok = tryMove(p, mx, my, 5, 4);
    p.dir = dirOf(vx, vy, p.dir);
    if (ok) { p.t += dt; p.dust = (p.dust || 0) - dt; if (p.dust <= 0) { p.dust = .22; G.particles.push({ kind: 'dust', x: p.x + (Math.random() - .5) * 4, y: p.y - 1, vy: -3, vx: -vx * 6, life: .5, age: 0 }); } } else p.t += dt * .3;
  } else p.t = 0;
}

function updatePets(dt) {
  const pl = G.player;
  for (const pet of G.pets) {
    pet.anim += dt; pet.happyT = Math.max(0, pet.happyT - dt);
    const dxp = pl.x - pet.x, dyp = pl.y - pet.y, dist = Math.hypot(dxp, dyp);
    const isComp = pet.id === G.save.companionId;
    let moving = false;
    const go = (tx, ty, speed, stopAt = 2) => {
      const dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy);
      if (d <= stopAt) return true;
      const sx = dx / d * speed * dt, sy = dy / d * speed * dt;
      const ok = tryMove(pet, sx, sy, 6, 4);
      pet.dir = dirOf(dx, dy, pet.dir); moving = true;
      pet.stuck = ok ? Math.max(0, pet.stuck - dt) : pet.stuck + dt;
      return false;
    };
    if (pet.happyT > 0) { pet.state = 'happy'; pet.dir = dirOf(dxp, dyp, pet.dir); }
    else if (isComp) {
      pet.state = 'follow';
      if (dist > 300) { const [nx, ny] = findFree(pl.x - 12, pl.y + 6, 6, 4); pet.x = nx; pet.y = ny; }
      const off = { left: [14, 2], right: [-14, 2], up: [0, 14], down: [0, -12] }[pl.dir];
      if (dist > 30) go(pl.x + off[0], pl.y + off[1], dist > 70 ? walkSpeed() * 1.12 : walkSpeed() * .85, 4);
      else if (dist < 14) go(pet.x - dxp, pet.y - dyp, 20, 1);
      else pet.dir = dirOf(dxp, dyp, pet.dir);
      if (pet.stuck > 1.2) { const [nx, ny] = findFree(pl.x, pl.y + 8, 6, 4); pet.x = nx; pet.y = ny; pet.stuck = 0; }
    } else {
      pet.timer -= dt;
      if (pet.state === 'happy' || pet.state === 'follow' || ((pet.state === 'wander' || pet.state === 'approach' || pet.state === 'toRest') && !pet.target)) { pet.state = 'idle'; pet.timer = 1 + Math.random() * 2; pet.target = null; }
      if (pet.state === 'idle' || pet.state === 'look') {
        if (dist < 38 && pet.state !== 'look' && Math.random() < dt * .6) { pet.state = 'look'; pet.timer = 1.4 + Math.random(); }
        if (pet.state === 'look') pet.dir = dirOf(dxp, dyp, pet.dir);
        if (pet.timer <= 0) {
          const r = Math.random(), cush = nearestFurn('cushion', pet.x, pet.y, 150);
          if (cush && r < pet.trait.rest * 1.3) { pet.state = 'toRest'; pet.target = [(cush.tx + .5) * TS, (cush.ty + 1) * TS - 2]; pet.timer = 14; }
          else if (r < pet.trait.rest) { pet.state = 'rest'; pet.timer = 5 + Math.random() * 5; }
          else if (dist < 130 && r < pet.trait.rest + pet.trait.curious) { pet.state = 'approach'; pet.target = [pl.x + (Math.random() - .5) * 40, pl.y + 8 + Math.random() * 14]; pet.timer = 7; }
          else if (r < pet.trait.rest + pet.trait.curious + pet.trait.wander) { pet.state = 'wander'; const a = Math.random() * 6.28, d = 20 + Math.random() * 70; pet.target = [pet.x + Math.cos(a) * d, pet.y + Math.sin(a) * d]; pet.timer = 6; }
          else { pet.state = 'idle'; pet.timer = 1 + Math.random() * 3; }
        }
      } else if (pet.state === 'rest') { if (pet.timer <= 0) { pet.state = 'idle'; pet.timer = 1 + Math.random() * 2; } }
      else { // 목표로 걸어가기
        const arrived = pet.target ? go(pet.target[0], pet.target[1], pet.speed, 3) : true;
        if (arrived || pet.stuck > .8 || pet.timer <= 0) { pet.stuck = 0; if (arrived && pet.state === 'toRest') { pet.state = 'rest'; pet.timer = 8 + Math.random() * 6; } else { pet.state = 'idle'; pet.timer = .8 + Math.random() * 2.5; } }
      }
    }
    pet.moving = moving;
  }
}
const nearestFurn = (type, x, y, maxD) => {
  let best = null, bd = maxD;
  for (const f of G.save.placed) if (f.type === type) { const d = Math.hypot((f.tx + .5) * TS - x, (f.ty + 1) * TS - y); if (d < bd) { bd = d; best = f; } }
  return best;
};

/* ---- 나비: 꽃무더기 근처를 천천히 날아다닌다 ---- */
const flyCache = {};
const flySpr = (c, open) => flyCache[c + open] || (flyCache[c + open] = P.butterfly(c, open));
function setupFlies() {
  const rnd = rng(31), blooms = G.world.objects.filter(o => o.kind === 'bloom');
  G.flies = [];
  for (let i = 0; i < 16 && blooms.length; i++) { const b = blooms[Math.floor(rnd() * blooms.length)]; G.flies.push({ hx: b.x, hy: b.y - 12, ph: rnd() * 6.28, c: ['#ffd23f', '#ffffff', '#ff9bbd', '#9fd0ff'][i % 4] }); }
}

/* ---- 효과 입자 ---- */
const heartSpr = (() => { let s; return () => s || (s = (() => { const p = new Pix(11, 10); p.disc(3.5, 3.5, 3, '#ff5a7a'); p.disc(7.5, 3.5, 3, '#ff5a7a'); p.poly([[.6, 4.6], [10.4, 4.6], [5.5, 9.6]], '#ff5a7a'); p.set(2, 2, '#ffd0da'); p.outline(.5); return p.done(5.5, 9); })()); })();
const sparkSpr = (() => { let s; return () => s || (s = (() => { const p = new Pix(9, 9); p.rect(4, 0, 1, 9, '#fff6b0'); p.rect(0, 4, 9, 1, '#fff6b0'); p.rect(3, 3, 3, 3, '#ffffff'); return p.done(4, 4); })()); })();
function burst(kind, x, y, n = 4) {
  for (let i = 0; i < n; i++) G.particles.push({ kind, x: x + (Math.random() - .5) * 14, y, vy: -14 - Math.random() * 10, vx: (Math.random() - .5) * 10, life: 1.1 + Math.random() * .3, age: -i * .08 });
}
function floatText(text, x, y) { G.particles.push({ kind: 'text', text, x, y, vy: -16, vx: 0, life: 1.2, age: 0 }); }
function updateParticles(dt) {
  for (const p of G.particles) { p.age += dt; if (p.age > 0) { p.x += p.vx * dt; p.y += p.vy * dt; } }
  G.particles = G.particles.filter(p => p.age < p.life);
  // 벚꽃잎: 화면 안의 벚나무에서 떨어진다
  G.petals = G.petals || [];
  const cx = G.cam.x, cy = G.cam.y;
  if (G.petals.length < 26 && Math.random() < dt * 14) {
    const trees = G.world.petalTrees.filter(t => t.x > cx - 30 && t.x < cx + G.vw + 30 && t.y > cy - 60 && t.y < cy + G.vh + 60);
    if (trees.length) { const t = trees[Math.floor(Math.random() * trees.length)]; G.petals.push({ x: t.x + (Math.random() - .5) * t.r * 2, y: t.y + (Math.random() - .3) * t.r, vy: 8 + Math.random() * 8, ph: Math.random() * 6.28, life: 5 + Math.random() * 2, age: 0, c: Math.random() > .5 ? '#ffc7dc' : '#ffffff' }); }
  }
  for (const p of G.petals) { p.age += dt; p.y += p.vy * dt; p.x += Math.sin(p.age * 2 + p.ph) * 8 * dt + 4 * dt; }
  G.petals = G.petals.filter(p => p.age < p.life);
}

/* ======================= 상호작용 ======================= */
const trustedNow = () => { const t = Math.max(Date.now(), G && G.save ? G.save.clockMax || 0 : 0); if (G && G.save && t > (G.save.clockMax || 0) + 1000) { G.save.clockMax = t; G.dirty = true; } return t; }; // 기기 시계를 과거로 돌려도 광맥이 되살아나지 않게
const today = () => dayKey();
const mineToday = () => dayKey(trustedNow());
const nodeActive = n => G.save.mined[n.id] !== mineToday();
const spotActive = s => G.save.gathered[s.id] !== today();
const dist = (a, x, y) => Math.hypot(a.x - x, a.y - y);

function computeActions() {
  const pl = G.player, W = G.world;
  let act = null, act2 = null;
  if (G.fishing) return { act: fishAct(), act2: null };
  const pets = G.pets.map(p => [p, Math.hypot(p.x - pl.x, p.y - pl.y)]).filter(([, d]) => d < 26).sort((a, b) => a[1] - b[1]);
  const near = pets[0] && pets[0][0];
  const ft = farmTarget(), fa = ft ? farmAction(ft) : null; // 밭 앞에서는 밭 일이 우선
  const fz = W.interacts.find(i => i.kind === 'fish' && dist(i, pl.x, pl.y) < i.r);
  const hz = W.interacts.find(i => (i.kind === 'home' || i.kind === 'exit' || i.kind === 'mine') && dist(i, pl.x, pl.y) < i.r); // 문 앞에서는 출입이 우선
  let mz = null; if (G.indoor && G.area === 'mine') { let bd = 1e9; for (const nd of W.nodes) { if (!nodeActive(nd)) continue; const d = Math.hypot(nd.x - pl.x, nd.y - pl.y); if (d < nd.r && d < bd) { bd = d; mz = nd; } } } // 낚시터 안에서는 낚시가 우선 (동행하는 아이가 옆에 있어도)
  if (near) {
    if (!fz && !fa && !hz && !mz) act = { key: 'pet:' + near.id, label: `${near.name} 쓰다듬기`, icon: 'heart', run: () => petPet(near) };
    const on = G.save.companionId === near.id;
    act2 = { key: 'comp:' + near.id + on, label: on ? '동행 해제' : '산책 동행', icon: 'leash', run: () => toggleCompanion(near) };
  }
  if (fz) act = { key: 'it:' + fz.id, label: '낚시하기', icon: 'rod', run: () => useInteract(fz) };
  else if (fa) act = fa;
  else if (hz) act = { key: 'it:' + hz.id, label: hz.kind === 'home' ? '집에 들어가기' : hz.kind === 'mine' ? '광산 들어가기' : '밖으로 나가기', icon: 'home', run: () => useInteract(hz) };
  else if (mz) act = { key: 'mine:' + mz.id + (G.mining && G.mining.n === mz ? 1 : 0), label: G.mining && G.mining.n === mz ? '지금! (초록 칸에서)' : '채굴하기', icon: 'pick', run: () => mineAction(mz) };
  // 가구 놓기 모드
  const sel = G.sel;
  if (FURN[sel] && G.save.owned[sel] > 0) {
    const g = ghost();
    act = { key: 'place:' + sel + (g.ok ? 1 : 0), label: g.ok ? `${FURN[sel].name} 놓기` : '여기엔 놓을 수 없어요', icon: 'box', disabled: !g.ok, run: () => placeFurn(sel, g) };
    return { act, act2 };
  }
  if (!act) {
    let best = null, bd = 1e9;
    for (const s of W.spots) { if (!spotActive(s)) continue; const d = dist(s, pl.x, pl.y); if (d < s.r && d < bd) { bd = d; best = { key: 'gather:' + s.id, label: `${ITEMS[s.type].name} 채집`, icon: 'basket', run: () => gather(s) }; } }
    if (best) act = best;
  }
  if (!act) {
    let best = null, bd = 1e9;
    for (const it of W.interacts) { const d = dist(it, pl.x, pl.y); if (d < it.r && d < bd) { bd = d; best = it; } }
    if (best) act = { key: 'it:' + best.id, label: best.kind === 'shop' ? '상점 구경하기' : best.kind === 'home' ? '집에 들어가기' : best.kind === 'exit' ? '밖으로 나가기' : best.kind === 'wip' ? best.label + ' (준비 중)' : best.label, icon: best.kind === 'fish' ? 'rod' : best.kind === 'shop' ? 'shop' : best.kind === 'home' || best.kind === 'exit' ? 'home' : 'sign', run: () => useInteract(best) };
  }
  if (!act) {
    for (const f of G.save.placed) if (Math.hypot((f.tx + FURN[f.type].w / 2) * TS - pl.x, (f.ty + .5) * TS - pl.y) < 22) { act = { key: 'pick:' + f.uid, label: `${FURN[f.type].name} 치우기`, icon: 'box', run: () => pickFurn(f) }; break; }
  }
  return { act, act2 };
}
function doMain() { if (G && G.act && !G.act.disabled && !G.modal) G.act.run(); }
function doSecond() { if (G && G.act2 && !G.modal) G.act2.run(); }

async function petPet(pet) {
  pet.happyT = 1.6; pet.state = 'happy'; burst('heart', pet.x, pet.y - 18, 4);
  const now = Date.now();
  if (now - pet.lastPet < 6000) return;
  pet.lastPet = now;
  const ch = chars().find(c => c.id === pet.id);
  if (ch) { // 기존 친밀도(경험치)와 기분을 올린다
    ch.xp = (ch.xp || 0) + 1; // 친밀도(경험치)만 올린다. 시간이 지나도 줄어드는 수치는 마을에 없다
    try { await db.put('characters', { ...ch }); } catch { /* 저장 실패는 무시 */ }
    floatText('친밀도 +1', pet.x, pet.y - 30);
  }
}
function toggleCompanion(pet) {
  G.save.companionId = G.save.companionId === pet.id ? null : pet.id; G.dirty = true;
  toast(G.save.companionId ? `${pet.name}와(과) 함께 산책해요!` : `${pet.name}는 마을에서 쉬어요`);
  burst('heart', pet.x, pet.y - 18, 2);
}
async function gather(s) {
  if (!spotActive(s)) return;
  G.save.gathered[s.id] = today(); G.save.bag[s.type]++; G.dirty = true;
  burst('spark', s.x, s.y - 8, 5); floatText(`${ITEMS[s.type].name} +1`, s.x, s.y - 14);
  await persist();
}
function useInteract(it) {
  if (it.kind === 'mine') enterMine();
  else if (it.kind === 'home') enterHouse();
  else if (it.kind === 'exit') exitHouse();
  else if (it.kind === 'farm') openFarm();
  else if (it.kind === 'fish') startFishing(it);
  else if (it.kind === 'shop') openShop();
  else openInfo(it.label, it.text, it.kind === 'wip');
}

/* ---- 낚시: 버튼 하나로 (던지기 → 입질 → 다시 누르기) ---- */
function startFishing(it) {
  const pl = G.player; pl.dir = 'right';
  G.fishing = { phase: 'cast', t: 0, biteAt: 3 + Math.random() * 5, tx: pl.x + 34, ty: pl.y - 4, sx: pl.x + 16, sy: pl.y - 30 };
}
function fishAct() {
  const f = G.fishing, bite = f.phase === 'bite';
  return { key: 'fishing:' + f.phase, label: bite ? '지금! 당기기' : '입질을 기다려요…', icon: 'rod', run: () => { if (G.fishing && G.fishing.phase === 'bite') reelIn(); else toast('아직이에요. 물결이 움직일 때 눌러요'); } };
}
function updateFishing(dt) {
  const f = G.fishing; if (!f) return;
  const [vx, vy] = moveVec(); if (Math.hypot(vx, vy) > .3) { G.fishing = null; toast('낚시를 멈췄어요'); return; } // 움직이면 자유롭게 그만둔다
  f.t += dt;
  if (f.phase === 'cast' && f.t > .6) { f.phase = 'wait'; f.t = 0; }
  else if (f.phase === 'wait' && f.t > f.biteAt) { f.phase = 'bite'; f.t = 0; }
  else if (f.phase === 'bite' && f.t > 2) { G.fishing = null; toast('물고기가 도망갔어요… 다시 던져 봐요'); }
}
async function reelIn() {
  const id = rollFish(), fi = FISH[id];
  G.fishing = null; G.save.fish[id]++; G.dirty = true; burst('spark', G.player.x + 30, G.player.y - 8, 6);
  await persist();
  sfx('fish');
  modal('물고기를 낚았어요!', h('div', { class: 'vg-catch' }, h('img', { src: fishIcon(id), alt: fi.name }), h('b', {}, fi.name), h('span', { class: 'vg-tier', style: `background:${TIER_COLOR[fi.tier]}` }, TIERS[fi.tier]), h('p', {}, `가방에 담았어요. 상점에서 ${fi.price}코인에 팔 수 있어요.`), h('button', { class: 'vg-btn big', onclick: () => G.modal && G.modal.close() }, '좋아요')));
}
function drawFishing(g, sc) {
  const f = G.fishing; if (!f) return;
  const pl = G.player, t = G.t;
  let bx = f.tx, by = f.ty + Math.sin(t * 3) * .6, hop = 0;
  if (f.phase === 'cast') { const k = Math.min(1, f.t / .6); bx = f.sx + (f.tx - f.sx) * k; by = f.sy + (f.ty - f.sy) * k - Math.sin(k * Math.PI) * 18; }
  if (f.phase === 'bite') by += Math.sin(t * 30) * 1.2 + 1.2;
  const rx = pl.x + 7, ry = pl.y - 22; // 낚싯대: 손에서 위쪽 끝까지
  g.strokeStyle = '#7d4b29'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(rx, ry); g.lineTo(f.sx, f.sy); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = .6; g.beginPath(); g.moveTo(f.sx, f.sy); g.quadraticCurveTo((f.sx + bx) / 2, Math.min(f.sy, by) - 2, bx, by); g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(bx - 1.5, by - 2, 3, 2); g.fillStyle = '#e5384b'; g.fillRect(bx - 1.5, by, 3, 2.5);
  if (f.phase !== 'cast') { // 물결 파문
    const n = f.phase === 'bite' ? 3 : 1;
    for (let i = 0; i < n; i++) { const k = ((t * (f.phase === 'bite' ? 1.8 : .6) + i / n) % 1); g.globalAlpha = (1 - k) * .8; g.strokeStyle = '#ffffff'; g.lineWidth = .8; g.beginPath(); g.ellipse(f.tx, f.ty + 3, 3 + k * 10, 1.2 + k * 4, 0, 0, 6.29); g.stroke(); }
    g.globalAlpha = 1;
  }
  if (f.phase === 'bite') { // 느낌표
    const hx = pl.x, hy = pl.y - 46 - Math.abs(Math.sin(t * 12)) * 2;
    g.fillStyle = '#ffffff'; g.fillRect(hx - 5, hy - 12, 10, 14); g.fillStyle = '#e5384b'; g.fillRect(hx - 1, hy - 10, 2, 7); g.fillRect(hx - 1, hy - 1, 2, 2);
  }
}

/* ---- 집 들어가기 / 나가기: 누를 때만 이동하므로 문 앞에서 반복 입장되지 않는다 ---- */
const DOORS = { house: { x: 17.5 * 16, y: 49.2 * 16 }, mine: { x: 80.5 * 16, y: 12.9 * 16 } };
const doorOut = () => DOORS[G.area || 'house'];
function resetInput() { G.joy.dx = 0; G.joy.dy = 0; G.joy.id = null; G.keys = {}; const kn = G.root.querySelector('.vg-knob'); if (kn) kn.style.transform = ''; G.player.moving = false; G.player.t = 0; }
function placePets(cx, cy) { G.pets.forEach((q, i) => { const [x, y] = findFree(cx + (i % 2 ? 1 : -1) * (14 + i * 6), cy - 6 - (i >> 1) * 8, 6, 4); q.x = x; q.y = y; q.state = 'idle'; q.target = null; q.timer = 1 + i * .4; q.moving = false; }); }
async function enterHouse() {
  if (G.indoor || G.doorCd > 0 || G.modal) return;
  G.fishing = null; G.area = 'house'; G.outWorld = G.world; G.world = G.inWorld || (G.inWorld = buildInterior()); G.indoor = true;
  const sp = G.world.spawn; G.player.x = sp.x; G.player.y = sp.y; G.player.dir = 'up'; resetInput(); placePets(sp.x, sp.y - 34);
  G.doorCd = .8; G.zoneId = 'indoor'; showZone('우리 집'); setZone('house'); G.actKey = '@'; await persist();
}
async function exitHouse() {
  if (!G.indoor || G.doorCd > 0) return;
  const D = doorOut(); G.mining = null; G.world = G.outWorld; G.indoor = false; G.area = null; G.player.x = D.x; G.player.y = D.y; G.player.dir = 'down'; resetInput(); placePets(D.x, D.y);
  G.doorCd = .8; G.zoneId = null; G.actKey = '@'; await persist();
}
async function enterMine() {
  if (G.indoor || G.doorCd > 0 || G.modal) return;
  G.fishing = null; G.area = 'mine'; G.outWorld = G.world; G.world = G.mineWorld || (G.mineWorld = buildMine()); G.world.nodes.forEach(nd => { nd.prog = 0; }); G.indoor = true; G.mining = null;
  const sp = G.world.spawn; G.player.x = sp.x; G.player.y = sp.y; G.player.dir = 'up'; resetInput(); placePets(sp.x, sp.y - 20);
  G.doorCd = .8; G.zoneId = 'indoor'; showZone('광산'); setZone('mine'); G.actKey = '@';
  if (!G.save.seenMine) { G.save.seenMine = true; toast('곡괭이를 챙겼어요! 빛나는 돌 앞에서 "채굴하기"를 눌러요'); }
  await persist();
}
/* ---- 채굴: 버튼 한 번으로 시작해 계속 캐고, 움직이면 멈춘다. 다 캐면 한 번만 보상 ---- */
// 타이밍 채굴: 막대의 표시가 움직이고, 초록(완벽 +2)/노랑(좋아요 +1) 칸에서 버튼을 누르면 캐는 힘이 쌓인다. 틀리면 +0(쉬었다가 다시).
const PERIOD = { stone: 1.25, copper: 1.2, iron: 1.15, quartz: 1.1, amber: 1.05, emerald: 1, ruby: .95, amethyst: .9, star: .8, boulder: 1.1 };
const needPts = n => Math.max(2, Math.ceil(n.secs / 6));
const triWave = x => { const f = x - Math.floor(x); return f < .5 ? f * 2 : 2 - f * 2; };
const newZone = () => .2 + Math.random() * .6; // 초록 칸 가운데 위치(0~1)
function startMining(n) {
  if (!G.indoor || G.area !== 'mine' || !nodeActive(n)) return;
  G.mining = { n, t: 0, swing: 0, cool: 0, zone: newZone(), msgT: 0 };
  G.player.dir = (n.x < G.player.x - 4) ? 'left' : (n.x > G.player.x + 4) ? 'right' : (n.y < G.player.y ? 'up' : 'down');
}
const markerPos = m => triWave(m.t / (PERIOD[m.n.kind] || 1.1));
function mineAction(n) { // 같은 버튼: 처음엔 시작, 그다음부터는 "지금!" 판정
  const m = G.mining;
  if (!m || m.n !== n) { startMining(n); return; }
  if (m.cool > 0) return; // 연타해도 쉬는 시간 동안은 무시
  const d = Math.abs(markerPos(m) - m.zone), r = d < .07 ? 2 : d < .16 ? 1 : 0, nd = m.n;
  m.cool = r ? .4 : .55; m.swing = .35; m.result = r; m.msgT = .7;
  sfx('pick'); burst('spark', nd.x + (Math.random() - .5) * 8, nd.y - 10, r ? 3 : 1); nd.shake = .18;
  if (r) floatText(r === 2 ? '완벽!' : '좋아요', nd.x, nd.y - 30);
  else floatText('아쉬워요', nd.x, nd.y - 30);
  nd.prog += r; m.zone = newZone();
  if (nd.prog >= needPts(nd)) finishMining(nd);
}
function updateMining(dt) {
  const m = G.mining; if (!m) return;
  const n = m.n;
  if (G.modal || G.player.moving || !G.indoor || !nodeActive(n) || Math.hypot(n.x - G.player.x, n.y - G.player.y) > n.r + 8) { G.mining = null; return; }
  m.t += dt; m.cool = Math.max(0, m.cool - dt); m.swing = Math.max(0, m.swing - dt); m.msgT = Math.max(0, m.msgT - dt);
  if (n.shake) n.shake = Math.max(0, n.shake - dt);
}
async function finishMining(n) {
  G.mining = null;
  if (!nodeActive(n)) return; // 이미 캔 광맥: 보상 없음
  G.save.mined[n.id] = mineToday(); // 보상을 주기 전에 먼저 '캔 상태'로 표시 → 중복 보상 방지
  const def = NODE_KINDS[n.kind], [id, lo, hi] = def.drop, cnt = lo + Math.floor(Math.random() * (hi - lo + 1)), got = { [id]: cnt };
  if (def.extra && Math.random() < def.extra[1]) got[def.extra[0]] = (got[def.extra[0]] || 0) + 1;
  for (const [k, v] of Object.entries(got)) G.save.minerals[k] += v;
  G.dirty = true; sfx('mined');
  floatText(Object.entries(got).map(([k, v]) => `${MINERALS[k].name} +${v}`).join(' '), n.x, n.y - 24); burst('spark', n.x, n.y - 10, 6);
  G.actKey = '@'; await persist();
}
/* ---- 농사 동작: 앞의 밭 한 칸에 대해 상황에 맞는 버튼 하나 ---- */
function farmTarget() {
  const pl = G.player, F = G.save.farm, dx = { left: -1, right: 1, up: 0, down: 0 }[pl.dir], dy = { left: 0, right: 0, up: -1, down: 1 }[pl.dir];
  const cx = Math.floor((pl.x + dx * 9) / TS) - FARM.x0, cy = Math.floor((pl.y - 3 + dy * 9) / TS) - FARM.y0;
  if (cx < 0 || cy < 0 || cx >= F.size || cy >= F.size) return null;
  return { cx, cy, key: cx + ',' + cy };
}
function curSeed() { const F = G.save.farm; if (F.sel && F.seeds[F.sel] > 0) return F.sel; return Object.keys(CROPS).find(k => F.seeds[k] > 0) || null; }
function farmAction(t) {
  const F = G.save.farm, cell = F.cells[t.key], now = Date.now();
  const fx = () => burst('spark', (FARM.x0 + t.cx + .5) * TS, (FARM.y0 + t.cy + .5) * TS, 4);
  if (!cell) return { key: 'till:' + t.key, label: '땅 갈기', icon: 'hoe', run: async () => { F.cells[t.key] = { t: 1, c: null }; G.dirty = true; sfx('till'); burst('dust', (FARM.x0 + t.cx + .5) * TS, (FARM.y0 + t.cy + .7) * TS, 3); await persist(); } };
  if (!cell.c) {
    const sd = curSeed();
    if (!sd) return { key: 'noseed', label: '씨앗이 없어요 (상점에서 구매)', icon: 'seedbag', disabled: true, run: () => {} };
    return { key: 'sow:' + t.key + sd, label: `${CROPS[sd].name} 심기`, icon: 'seedbag', run: async () => { if (F.seeds[sd] <= 0 || cell.c) return; F.seeds[sd]--; cell.c = { id: sd, g: 0, r: now, w: 0 }; G.dirty = true; sfx('sow'); G.hotKey = ''; fx(); await persist(); } };
  }
  const c = tickCrop(cell.c, now), st = cropStage(c);
  if (st === 3) return { key: 'harvest:' + t.key, label: `${CROPS[c.id].name} 수확`, icon: 'basket', run: async () => { if (!cell.c || cropStage(tickCrop(cell.c)) < 3) return; const id = cell.c.id; cell.c = null; F.crops[id]++; G.dirty = true; sfx('harvest'); floatText(`${CROPS[id].name} +1`, (FARM.x0 + t.cx + .5) * TS, (FARM.y0 + t.cy) * TS); fx(); await persist(); } };
  if (c.w <= now) return { key: 'water:' + t.key, label: '물 주기', icon: 'can', run: async () => { if (!cell.c) return; const n2 = Date.now(), cc = tickCrop(cell.c, n2); cc.w = CROPS[cc.id].rare ? n2 + DAY_MS : FOREVER; cc.r = n2; G.dirty = true; sfx('water'); burst('spark', (FARM.x0 + t.cx + .5) * TS, (FARM.y0 + t.cy + .3) * TS, 4); await persist(); } };
  return null; // 자라는 중
}
function drawFarm(g, cx, cy, vw, vh) {
  const F = G.save.farm, now = Date.now(), x0 = FARM.x0 * TS, y0 = FARM.y0 * TS, w = F.size * TS;
  if (x0 + w < cx || x0 > cx + vw || y0 + w < cy || y0 > cy + vh) return;
  g.fillStyle = 'rgba(201,138,82,.55)'; g.fillRect(x0 - 1, y0 - 1, w + 2, 1); g.fillRect(x0 - 1, y0 + w, w + 2, 1); g.fillRect(x0 - 1, y0 - 1, 1, w + 2); g.fillRect(x0 + w, y0 - 1, 1, w + 2);
  for (let j = 0; j < F.size; j++) for (let i = 0; i < F.size; i++) { if ((i + j) % 2 === 0 && !F.cells[i + ',' + j]) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x0 + i * TS, y0 + j * TS, TS, TS); } }
  for (const [key, cell] of Object.entries(F.cells)) {
    const [i, j] = key.split(',').map(Number); if (i >= F.size || j >= F.size) continue;
    const tx = x0 + i * TS, ty = y0 + j * TS, c = cell.c ? tickCrop(cell.c, now) : null, wet = c && c.w > now;
    drawSpr(g, soilSprite(!!wet), tx, ty + TS);
    if (c) {
      const st = cropStage(c); drawSpr(g, cropSprite(c.id, st), tx + TS / 2, ty + TS - 1);
      if (st < 3 && !wet) { g.fillStyle = '#6aa0d8'; g.fillRect(tx + 11, ty + 1, 3, 4); g.fillStyle = '#cfe6ff'; g.fillRect(tx + 12, ty + 2, 1, 1); } // 물이 필요해요 (시들지 않음)
      if (st === 3) drawSpr(g, sparkSpr(), tx + 12, ty + 3 + Math.sin(G.t * 4 + i) * 1.5);
    }
  }
  const t = farmTarget(); if (t && !G.modal) { g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.strokeRect(x0 + t.cx * TS + .5, y0 + t.cy * TS + .5, TS - 1, TS - 1); }
}
function cycleSeed() {
  const F = G.save.farm, owned = Object.keys(CROPS).filter(k => F.seeds[k] > 0);
  if (!owned.length) { toast('씨앗이 없어요. 광장 상점에서 살 수 있어요'); return; }
  F.sel = owned[(owned.indexOf(curSeed()) + 1) % owned.length]; G.dirty = true; G.hotKey = ''; paintHud(); toast(`${CROPS[F.sel].name} 씨앗을 골랐어요`);
}
function openFarm() {
  const F = G.save.farm, next = FARM_SIZES[FARM_SIZES.indexOf(F.size) + 1], body = h('div', { class: 'vg-info' });
  const draw = () => {
    const nx = FARM_SIZES[FARM_SIZES.indexOf(F.size) + 1];
    body.replaceChildren(h('p', {}, `내 밭: ${F.size}×${F.size}칸 · 밭 앞에 서서 버튼을 눌러 땅을 갈고, 씨앗을 심고, 물을 주고, 수확해요.`),
      h('p', {}, '물을 주지 않아도 시들지 않아요. 물이 닿는 동안만 자라고, 보통 작물은 한 번, 귀한 작물은 하루에 한 번 물을 줘요.'),
      nx ? h('button', { class: 'vg-btn big', onclick: async () => { if (!(await spend(FARM_COST[nx]))) { toast('코인이 부족해요'); return; } F.size = nx; G.dirty = true; await persist(); paintHud(); toast(`밭이 ${nx}×${nx}칸으로 넓어졌어요! 심은 작물은 그대로예요`); draw(); } }, h('img', { src: pxIcon('coin'), alt: '' }), `${nx}×${nx}칸으로 넓히기 · ${FARM_COST[nx].toLocaleString('ko-KR')}코인`) : h('p', {}, '밭을 가장 넓게 넓혔어요!'));
  };
  draw(); modal('농장 안내판', body);
}
/* ---- 가구 놓기 ---- */
// 놓으면 걸어갈 수 있는 곳이 크게 줄어드는지(길이 막히는지) 검사한다. 같은 자리·같은 상태면 결과를 재사용한다.
function reachCount(extra) {
  const W = 96, H = 64, seen = new Uint8Array(W * H), cols = extra ? [...G.furnCols, extra] : G.furnCols;
  const free = (tx, ty) => {
    if (tx < 2 || ty < 2 || tx >= W - 2 || ty >= H - 2 || G.world.solid[ty * W + tx]) return false;
    const cx = tx * TS + 8, cy = ty * TS + 12;
    if (!boxFree(G.world, cx, cy, 5, 5)) return false;
    for (const c of cols) if (cx + 5 > c.x0 && cx - 5 < c.x1 && cy > c.y0 && cy - 5 < c.y1) return false;
    return true;
  };
  const q = [Math.floor(G.player.x / TS) + Math.floor(G.player.y / TS) * W]; seen[q[0]] = 1; let n = 0;
  while (q.length) { const i = q.pop(), tx = i % W, ty = (i / W) | 0; n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = tx + dx, ny = ty + dy, j = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[j] && free(nx, ny)) { seen[j] = 1; q.push(j); } } }
  return n;
}
let pathKey = '', pathBlock = false;
function blocksPath(tx, ty, def) {
  const key = `${G.sel}|${tx},${ty}|${G.furnCols.length}|${Math.floor(G.player.x / TS)},${Math.floor(G.player.y / TS)}`;
  if (key === pathKey) return pathBlock;
  const cx = (tx + def.w / 2) * TS, cy = (ty + 1) * TS - 2, extra = { x0: cx + def.col[0], y0: cy + def.col[1], x1: cx + def.col[2], y1: cy + def.col[3] };
  const before = reachCount(null), after = reachCount(extra);
  pathKey = key; return (pathBlock = before - after > def.w * 3 + 2);
}
function ghost() {
  const def = FURN[G.sel], pl = G.player;
  const dx = { left: -1, right: 1, up: 0, down: 0 }[pl.dir], dy = { left: 0, right: 0, up: -1, down: 1 }[pl.dir];
  const fx = pl.x + dx * 14, fy = pl.y + dy * 14 - (dy ? 0 : 2);
  const tx = Math.floor(fx / TS - (def.w === 2 ? 1 : 0) + (def.w === 2 ? .5 : 0)), ty = Math.floor(fy / TS);
  const rect = { x0: tx * TS, y0: ty * TS, x1: (tx + def.w) * TS, y1: (ty + 1) * TS };
  let ok = tx >= GARDEN.x0 && tx + def.w - 1 <= GARDEN.x1 && ty >= GARDEN.y0 && ty <= GARDEN.y1;
  if (ok) for (let x = tx; x < tx + def.w && ok; x++) if (G.world.solid[ty * 96 + x]) ok = false;
  if (ok) for (const c of G.world.cols) if (rect.x1 > c.x0 && rect.x0 < c.x1 && rect.y1 > c.y0 + 2 && rect.y0 < c.y1 - 2) { ok = false; break; }
  if (ok) for (const f of G.save.placed) { const w = FURN[f.type].w; if (tx < f.tx + w && tx + def.w > f.tx && ty === f.ty) { ok = false; break; } }
  if (ok && def.col && blocksPath(tx, ty, def)) ok = false;
  if (ok) for (const s of G.world.spots) if (s.x > rect.x0 - 6 && s.x < rect.x1 + 6 && s.y > rect.y0 && s.y < rect.y1 + 8) { ok = false; break; }
  return { tx, ty, ok, w: def.w };
}
async function placeFurn(type, g) {
  if (!g.ok || G.save.owned[type] <= 0) return;
  G.save.owned[type]--; G.save.placed.push({ uid: Math.random().toString(36).slice(2), type, tx: g.tx, ty: g.ty });
  rebuildFurnCols(); G.dirty = true; burst('spark', (g.tx + g.w / 2) * TS, (g.ty + 1) * TS - 4, 4); await persist();
}
async function pickFurn(f) {
  G.save.placed = G.save.placed.filter(x => x.uid !== f.uid); G.save.owned[f.type]++; G.sel = f.type; G.hotKey = ''; toast('원하는 곳에서 다시 놓아 옮길 수 있어요');
  rebuildFurnCols(); G.dirty = true; await persist();
}

/* ======================= 그리기 ======================= */
function drawSpr(g, spr, x, y, scale = 1, flip = false) {
  const w = spr.w * scale, hh = spr.h * scale, dx = x - spr.ax * scale, dy = y - spr.ay * scale;
  if (!flip) g.drawImage(spr.cv, dx, dy, w, hh);
  else { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(spr.cv, 0, 0, w, hh); g.restore(); }
}
const BIG_KINDS = { tree: 1, house: 1, shop: 1, mine: 1, windmill: 1, fountain: 1, xmas: 1 };
// 큰 물체 밑에 부드러운 그림자 (위치 정보는 그대로, 보이기만)
function softShadow(g, o) {
  const w = Math.min(60, o.spr.w * .42), h = Math.max(4, w * .26);
  const gr = g.createRadialGradient(o.x + w * .18, o.y - 1, 0, o.x + w * .18, o.y - 1, w);
  gr.addColorStop(0, 'rgba(40,36,70,.30)'); gr.addColorStop(1, 'rgba(40,36,70,0)');
  g.save(); g.translate(0, o.y - 1); g.scale(1, h / w); g.translate(0, -(o.y - 1)); g.fillStyle = gr; g.beginPath(); g.arc(o.x + w * .18, o.y - 1, w, 0, 7); g.fill(); g.restore();
}
const shadow = (g, x, y, w = 7) => { g.fillStyle = 'rgba(28,48,18,.28)'; g.fillRect(Math.round(x - w), Math.round(y - 2), w * 2, 2); g.fillRect(Math.round(x - w + 2), Math.round(y - 3), w * 2 - 4, 1); g.fillRect(Math.round(x - w + 2), Math.round(y), w * 2 - 4, 1); };

function nightAmount() {
  if (G && G.nightOverride != null) return G.nightOverride; // 시험용
  const d = new Date(), t = d.getHours() + d.getMinutes() / 60;
  if (t >= 20 || t < 5) return 1; if (t >= 18) return (t - 18) / 2; if (t < 7) return 1 - (t - 5) / 2; return 0;
}

function render() {
  const { world, cam, vw, vh } = G, g = G.g, sc = G.sc;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = G.indoor ? '#1d1712' : '#2d5a2a'; g.fillRect(0, 0, G.cv.width, G.cv.height);
  g.imageSmoothingEnabled = false;
  const ox = Math.round(cam.x * sc), oy = Math.round(cam.y * sc), cx = ox / sc, cy = oy / sc; // 카메라는 장치 픽셀 단위로만 반올림
  g.setTransform(sc, 0, 0, sc, -ox, -oy);
  const gx = Math.floor(cx), gy = Math.floor(cy);
  g.imageSmoothingEnabled = false; g.imageSmoothingQuality = 'high';
  g.drawImage(world.ground, gx, gy, vw + 2, vh + 2, gx, gy, vw + 2, vh + 2);
  g.imageSmoothingEnabled = false;
  // 물 반짝임
  g.fillStyle = '#ffffff';
  for (const [x, y, ph] of world.waterPts) { if (x < cx - 4 || x > cx + vw + 4 || y < cy - 4 || y > cy + vh + 4) continue; const a = Math.sin(G.t * 1.6 + ph); if (a > .72) { g.globalAlpha = (a - .72) * 3; g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y - 1, 1, 1); } }
  g.globalAlpha = 1;
  if (!G.indoor) drawFarm(g, cx, cy, vw, vh);
  // 깊이 정렬
  const list = [];
  for (const o of world.objects) { const sp = o.spr; if (o.x + sp.w < cx - 8 || o.x - sp.w > cx + vw + 8 || o.y - sp.h > cy + vh + 8 || o.y + 8 < cy) continue; const hide = (o.kind === 'tree' || o.kind === 'house' || o.kind === 'shop' || o.kind === 'mine' || o.kind === 'windmill') && G.player.y < o.y && G.player.y > o.y - sp.h * .9 && Math.abs(G.player.x - o.x) < sp.w * .46; // 뒤에 서면 반투명
    list.push({ sy: o.sy, f: () => { g.imageSmoothingEnabled = false; if (BIG_KINDS[o.kind]) softShadow(g, o); const frame = o.frames ? o.frames[((Math.floor(G.t * 2) % o.frames.length) + o.frames.length) % o.frames.length] : sp; if (hide) g.globalAlpha = .5; drawSpr(g, frame, o.x, o.y); g.globalAlpha = 1; g.imageSmoothingEnabled = false; } }); }
  for (const s of world.spots) { if (s.x < cx - 20 || s.x > cx + vw + 20 || s.y < cy - 10 || s.y > cy + vh + 30) continue; const act = spotActive(s), spr = act ? s.sprites.full : s.sprites.empty; list.push({ sy: s.y, f: () => { g.imageSmoothingEnabled = false; drawSpr(g, spr, s.x, s.y); if (act) { const a = (Math.sin(G.t * 3 + s.x) + 1) / 2; if (a > .5) drawSpr(g, sparkSpr(), s.x + 8, s.y - 18 - a * 2); } } }); }
  if (!G.indoor) for (const f of G.save.placed) { const def = FURN[f.type], spr = def.spr(), x = (f.tx + def.w / 2) * TS, y = (f.ty + 1) * TS - 2; list.push({ sy: def.flat ? f.ty * TS - 1 : y, f: () => { g.imageSmoothingEnabled = false; drawSpr(g, spr, x, y); } }); }
  if (G.indoor && G.area === 'mine') for (const nd of world.nodes) {
    if (nd.x < cx - 30 || nd.x > cx + vw + 30 || nd.y < cy - 10 || nd.y > cy + vh + 50) continue;
    const act = nodeActive(nd), spr = nodeSprite(nd.kind, !act), mining = G.mining && G.mining.n === nd;
    list.push({ sy: nd.y, f: () => {
      g.imageSmoothingEnabled = false;
      drawSpr(g, spr, nd.x + (nd.shake ? Math.round(Math.sin(G.t * 60) * 1.2) : 0), nd.y);
      if (act && nd.prog > 0) { const w = 24, f = Math.min(1, nd.prog / needPts(nd)); g.fillStyle = 'rgba(30,20,10,.75)'; g.fillRect(Math.round(nd.x - w / 2) - 1, Math.round(nd.y - spr.h - 3), w + 2, 5); g.fillStyle = mining ? '#ffd24a' : '#c9a063'; g.fillRect(Math.round(nd.x - w / 2), Math.round(nd.y - spr.h - 2), Math.round(w * f), 3); }
    } });
  }
  const pl = G.player;
  list.push({ sy: pl.y + 0.1, f: () => { g.imageSmoothingEnabled = false; if (G.mining) { const sw = Math.sin(G.mining.swing / .35 * Math.PI), dx = G.mining.n.x < pl.x ? -1 : 1; g.save(); g.translate(Math.round(pl.x + dx * 7), Math.round(pl.y - 22)); g.rotate(dx * (-0.9 + sw * 1.6)); drawSpr(g, pickIcon(), 0, 0, .7, dx < 0); g.restore();
    const m = G.mining, bw = 56, bx = Math.round(pl.x - bw / 2), by = Math.round(pl.y - 50), zc = bx + m.zone * bw, pos = bx + markerPos(m) * bw;
    g.fillStyle = 'rgba(30,20,10,.85)'; g.fillRect(bx - 2, by - 2, bw + 4, 10);
    g.fillStyle = '#5a4a3a'; g.fillRect(bx, by, bw, 6);
    g.fillStyle = '#e8c04a'; g.fillRect(Math.round(zc - .16 * bw), by, Math.round(.32 * bw), 6);
    g.fillStyle = '#58d36b'; g.fillRect(Math.round(zc - .07 * bw), by, Math.round(.14 * bw), 6);
    g.fillStyle = m.cool > 0 ? '#c9a063' : '#ffffff'; g.fillRect(Math.round(pos) - 1, by - 3, 3, 12);
  } } });
  list.push({ sy: pl.y, f: () => { g.imageSmoothingEnabled = false; const fr = pl.moving ? [1, 0, 2, 0][Math.floor(pl.t / .13) % 4] : 0; const br = pl.moving ? 0 : (Math.sin(G.t * 2.3) > .55 ? -1 : 0); shadow(g, pl.x, pl.y, 8); drawSpr(g, playerFrame(pl.dir, fr, G.save.look), pl.x, pl.y + br, CHAR_SCALE, pl.dir === 'right'); } });
  for (const pet of G.pets) list.push({ sy: pet.y, f: () => { g.imageSmoothingEnabled = false; const pose = pet.state === 'rest' ? 'rest' : pet.state === 'happy' ? 'happy' : pet.moving ? (Math.floor(pet.anim / .18) % 2 ? 'walk1' : 'walk2') : 'stand'; const d = pet.state === 'rest' ? (pet.dir === 'right' ? 'right' : 'left') : pet.dir; shadow(g, pet.x, pet.y, pet.state === 'rest' ? 10 : 8); const bounce = pet.state === 'happy' ? -Math.abs(Math.sin(pet.anim * 9)) * 3 : (!pet.moving && pet.state !== 'rest' && Math.sin(G.t * 2.6 + pet.speed) > .5 ? -1 : 0); drawSpr(g, petFrame(pet.look, d, pose), pet.x, pet.y + bounce, CHAR_SCALE, d === 'right'); } });
  list.sort((a, b) => a.sy - b.sy);
  for (const it of list) it.f();
  // 놓기 미리보기
  if (!G.indoor && FURN[G.sel] && G.save.owned[G.sel] > 0) { const gh = ghost(), def = FURN[G.sel]; g.globalAlpha = .6; drawSpr(g, def.spr(), (gh.tx + def.w / 2) * TS, (gh.ty + 1) * TS - 2); g.globalAlpha = .45; g.fillStyle = gh.ok ? '#6dff8a' : '#ff6a6a'; g.fillRect(gh.tx * TS, gh.ty * TS, def.w * TS, TS); g.globalAlpha = 1; }
  drawFishing(g, sc);
  // 나비
  if (!G.indoor && nightAmount() < .5) for (const f of G.flies) { const x = f.hx + Math.sin(G.t * .8 + f.ph) * 28, y = f.hy + Math.cos(G.t * 1.1 + f.ph) * 12 + Math.sin(G.t * 5 + f.ph) * 1.5; if (x < cx - 8 || x > cx + vw + 8 || y < cy - 8 || y > cy + vh + 8) continue; drawSpr(g, flySpr(f.c, Math.floor(G.t * 7 + f.ph * 3) % 2 === 0), x, y); }
  // 굴뚝 연기
  for (const sm of world.smoke) for (let i = 0; i < 5; i++) { const ph = ((G.t * .25 + i / 5) % 1), x = sm.x + Math.sin(ph * 6 + i) * 4 + ph * 8, y = sm.y - ph * 26; g.globalAlpha = (1 - ph) * .7; g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - 2 - ph * 3), Math.round(y), 4 + ph * 6, 3 + ph * 3); }
  g.globalAlpha = 1;
  if (WINTER) G.petals = []; // 겨울에는 벚꽃잎 대신 눈
  // 벚꽃잎
  for (const p of G.petals || []) { g.globalAlpha = Math.min(1, (p.life - p.age) * 1.2); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); g.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 1, 1, 1); }
  g.globalAlpha = 1;
  // 효과 (하트·반짝임·글자)
  for (const p of G.particles) { if (p.age < 0) continue; g.globalAlpha = Math.min(1, (p.life - p.age) * 2); if (p.kind === 'heart') drawSpr(g, heartSpr(), p.x, p.y); else if (p.kind === 'spark') drawSpr(g, sparkSpr(), p.x, p.y); else if (p.kind === 'dust') { g.globalAlpha *= .5; g.fillStyle = '#f3ead2'; const sz = 2 + Math.floor(p.age * 4); g.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz - 1); } }
  g.globalAlpha = 1;
  // 크리스마스 불빛(깜빡임)
  if (WINTER && !G.indoor) for (const l of world.xmas) { if (l.x < cx - 8 || l.x > cx + vw + 8 || l.y < cy - 8 || l.y > cy + vh + 8) continue; const on = Math.sin(G.t * 3 + l.ph) > -.35; g.fillStyle = on ? l.c : '#6a5a50'; g.fillRect(Math.round(l.x), Math.round(l.y), 2, 2); if (on) { g.globalAlpha = .28; g.fillRect(Math.round(l.x) - 1, Math.round(l.y) - 1, 4, 4); g.globalAlpha = 1; } }
  // 밤 / 저녁 색감 + 등불
  const cave = G.indoor && G.area === 'mine', night = cave ? .85 : G.indoor ? 0 : nightAmount();
  if (night > 0) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = cave ? `rgba(8,5,10,${.62 * night})` : `rgba(16,24,70,${.5 * night})`; g.fillRect(0, 0, G.cv.width, G.cv.height);
    g.setTransform(sc, 0, 0, sc, -ox, -oy);
    g.globalCompositeOperation = 'lighter';
    const placedGlows = (G.indoor ? [] : G.save.placed).filter(f => FURN[f.type].glow).map(f => ({ x: (f.tx + .5) * TS, y: (f.ty + 1) * TS - 30, r: 30 }));
    for (const l of [...world.lamps, ...world.glows, ...placedGlows, ...(cave ? [{ x: pl.x, y: pl.y - 10, r: 74 }] : [])]) { if (l.x < cx - 60 || l.x > cx + vw + 60 || l.y < cy - 60 || l.y > cy + vh + 60) continue; const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); gr.addColorStop(0, `rgba(255,205,110,${.55 * night})`); gr.addColorStop(1, 'rgba(255,205,110,0)'); g.fillStyle = gr; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
    g.globalCompositeOperation = 'source-over';
  } else if (!G.indoor && new Date().getHours() === 17) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(255,150,70,.1)'; g.fillRect(0, 0, G.cv.width, G.cv.height); }
  // 눈송이 (화면 좌표, 최대 70개)
  if (WINTER && !G.indoor && G.flakes) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffffff'; g.globalAlpha = .85; const sz = Math.max(3, Math.round(sc * 1.6)); for (const f of G.flakes) { const fx = Math.round(f.x * G.cv.width), fy = Math.round(f.y * G.cv.height), z = sz * f.s; g.fillStyle = '#8fb4dc'; g.fillRect(fx - 1, fy - 1, z + 2, z + 2); g.fillStyle = '#ffffff'; g.fillRect(fx, fy, z, z); } g.globalAlpha = 1; g.setTransform(sc, 0, 0, sc, -ox, -oy); }
  // 떠오르는 글자 (DOM 대신 캔버스 위에 또렷하게)
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = `bold ${Math.round(5 * sc)}px sans-serif`; g.textAlign = 'center';
  for (const p of G.particles) if (p.kind === 'text' && p.age >= 0) { g.globalAlpha = Math.min(1, (p.life - p.age) * 2); const x = (p.x - cx) * sc, y = (p.y - cy) * sc; g.lineWidth = 3 * sc / 2; g.strokeStyle = '#3a2418'; g.strokeText(p.text, x, y); g.fillStyle = '#fff3c4'; g.fillText(p.text, x, y); }
  g.globalAlpha = 1;
  updateTags(cx, cy);
}

/* ---- 이름표 (DOM으로 또렷하게) ---- */
function updateTags(cx, cy) {
  for (const pet of G.pets) {
    let tag = G.tags.get(pet.id);
    if (!tag) { tag = h('div', { class: 'vg-tag' }, pet.name); G.tagsEl.append(tag); G.tags.set(pet.id, tag); }
    const x = (pet.x - cx) * G.S, y = (pet.y - cy - (pet.state === 'rest' ? 20 : 30)) * G.S;
    tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    tag.classList.toggle('comp', pet.id === G.save.companionId);
    tag.style.display = x < -40 || x > G.cssW + 40 || y < -20 || y > G.cssH + 20 ? 'none' : '';
  }
}

/* ======================= 프레임 루프 ======================= */
function frame(ts) {
  if (!G || G.closing) return;
  if (!G.last) G.last = ts;
  const dt = clamp((ts - G.last) / 1000, 0, .1); G.last = ts; // 시계가 거꾸로 가도 음수가 되지 않게
  if (!document.hidden && !G.portrait) {
   try {
    G.t += dt;
    const steps = Math.ceil(dt / .034); for (let i = 0; i < steps; i++) { updatePlayer(dt / steps); updatePets(dt / steps); }
    updateMining(dt); // 프레임이 느려도 같은 속도·충돌 유지
    updateParticles(dt); updateFishing(dt); if (WINTER && !G.indoor) { G.flakes = G.flakes || makeFlakes(); stepFlakes(G.flakes, dt); }
    // 카메라
    G.doorCd = Math.max(0, (G.doorCd || 0) - dt);
    let tx, ty;
    if (G.indoor) { // 방이 화면보다 작으면 가운데에 두고, 크면 방 안에서만 따라간다
      const R = G.world.roomPx || ROOM_PX, fit = (p, lo, hi, v) => (hi - lo <= v ? (lo + hi) / 2 - v / 2 : clamp(p - v / 2, lo, hi - v));
      tx = fit(G.player.x, R.x0, R.x1, G.vw); ty = fit(G.player.y, R.y0, R.y1, G.vh);
    } else { tx = clamp(G.player.x - G.vw / 2, 0, GW - G.vw); ty = clamp(G.player.y - G.vh * .58, 0, GH - G.vh); }
    G.cam.x = tx; G.cam.y = ty;
    // 구역 이름
    const z = G.indoor ? null : zoneAt(G.player.x, G.player.y);
    if (z && z.id !== G.zoneId) { G.zoneId = z.id; showZone(z.name); setZone(z.id); }
    // 행동 버튼
    const { act, act2 } = computeActions();
    if ((act ? act.key : '') !== G.actKey || (act2 ? act2.key : '') !== G.act2Key) { G.actKey = act ? act.key : ''; G.act2Key = act2 ? act2.key : ''; G.act = act; G.act2 = act2; paintActions(); } else { G.act = act; G.act2 = act2; }
    G.hudT -= dt; if (G.hudT <= 0) { G.hudT = .3; paintHud(); }
    G.saveT += dt; if (G.saveT > 6) { G.saveT = 0; if (G.dirty || G.player.moving) persist(); }
    render();
   } catch (e) { // 한 프레임의 오류가 게임 전체를 멈추지 않도록
    G.errs = (G.errs || 0) + 1; if (G.errs === 1) console.error('마을 오류:', e);
    if (G.errs > 120) { toast('문제가 생겨 마을을 닫아요'); closeVillage(); return; }
   }
  }
  G.raf = requestAnimationFrame(frame);
}

/* ======================= 화면 크기 ======================= */
function resize() {
  if (!G) return;
  const W = window.innerWidth, H = window.innerHeight;
  G.portrait = H > W * 1.05;
  G.rot.style.display = G.portrait ? 'flex' : 'none';
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const base = Math.min(W / 400, H / 187);
  const S = 2 * Math.max(1, Math.round(base / 2));
  G.S = S; G.dpr = dpr; G.sc = S * dpr; G.cssW = W; G.cssH = H;
  G.cv.width = Math.floor(W * dpr); G.cv.height = Math.floor(H * dpr);
  G.cv.style.width = W + 'px'; G.cv.style.height = H + 'px';
  G.vw = Math.ceil(G.cv.width / G.sc); G.vh = Math.ceil(G.cv.height / G.sc);
  G.g = G.cv.getContext('2d'); G.g.imageSmoothingEnabled = false;
  if (!G.cam.init) { G.cam.x = clamp(G.player.x - G.vw / 2, 0, GW - G.vw); G.cam.y = clamp(G.player.y - G.vh / 2, 0, GH - G.vh); G.cam.init = true; }
  G.root.style.setProperty('--u', Math.max(.8, Math.min(1.35, H / 400)));
}

/* ======================= UI (HTML 겹치기) ======================= */
function buildUI() {
  const cv = h('canvas', { class: 'vg-canvas' });
  const tags = h('div', { class: 'vg-tags' });
  const faceImg = h('img', { class: 'vg-face', src: iconURL(playerFace(G.save.look), 3), alt: '' }); G.faceImg = faceImg;
  G.nameEl = h('div', { class: 'vg-name' }); G.lvEl = h('div', { class: 'vg-lv' });
  G.heartBar = h('i', {}); G.starBar = h('i', {});
  const prof = h('div', { class: 'vg-panel vg-prof' }, h('div', { class: 'vg-face-wrap' }, faceImg),
    h('div', { class: 'vg-prof-text' }, G.nameEl, G.lvEl,
      h('div', { class: 'vg-bar heart', title: '친밀도' }, h('img', { src: pxIcon('heart'), alt: '친밀도' }), h('span', {}, G.heartBar)),
      h('div', { class: 'vg-bar star', title: '오늘 채집' }, h('b', {}, '★'), h('span', {}, G.starBar))));
  G.coinEl = h('span', {}, '0');
  const coin = h('div', { class: 'vg-panel vg-coin' }, h('img', { src: pxIcon('coin'), alt: '' }), G.coinEl);
  const bagBtn = h('button', { class: 'vg-panel vg-round', 'aria-label': '가방', onclick: () => openBag() }, h('img', { src: pxIcon('bag'), alt: '' }));
  const gearBtn = h('button', { class: 'vg-panel vg-round', 'aria-label': '설정', onclick: () => openSettings() }, h('img', { src: pxIcon('gear'), alt: '' }));
  const mapBtn = h('button', { class: 'vg-panel vg-round', 'aria-label': '전체 지도', onclick: () => openMap() }, h('img', { src: pxIcon('map'), alt: '' }));
  const musicBtn = h('button', { class: 'vg-panel vg-round vg-music', 'aria-label': '배경음악 켜기/끄기' }, getAudio().music ? '🎵' : '🔇');
  musicBtn.addEventListener('click', () => { const on = !getAudio().music; setAudio({ music: on }); G.save.audio = { ...getAudio() }; G.dirty = true; musicBtn.textContent = on ? '🎵' : '🔇'; toast(on ? '배경음악을 켰어요' : '배경음악을 껐어요'); });
  G.musicBtn = musicBtn;
  const tr = h('div', { class: 'vg-tr' }, coin, musicBtn, mapBtn, bagBtn, gearBtn);
  G.actImg = h('img', { src: pxIcon('paw'), alt: '' }); G.actLabel = h('span', { class: 'vg-act-label' });
  G.actBtn = h('button', { class: 'vg-act', 'aria-label': '행동', onclick: () => doMain() }, G.actImg);
  G.actWrap = h('div', { class: 'vg-act-wrap' }, G.actLabel, G.actBtn);
  G.act2Img = h('img', { src: pxIcon('leash'), alt: '' }); G.act2Label = h('span', { class: 'vg-act2-label' });
  G.act2Btn = h('button', { class: 'vg-act2', 'aria-label': '보조 행동', onclick: () => doSecond() }, G.act2Img);
  G.act2Wrap = h('div', { class: 'vg-act2-wrap' }, G.act2Label, G.act2Btn);
  const knob = h('div', { class: 'vg-knob' });
  const joy = h('div', { class: 'vg-joy', 'aria-label': '이동 조이스틱' }, h('i', { class: 'u' }), h('i', { class: 'd' }), h('i', { class: 'l' }), h('i', { class: 'r' }), knob);
  bindJoystick(joy, knob);
  G.hotbar = h('div', { class: 'vg-panel vg-hotbar', role: 'toolbar', 'aria-label': '도구와 아이템' });
  G.zoneEl = h('div', { class: 'vg-zone' });
  G.toastEl = h('div', { class: 'vg-toast', role: 'status' });
  G.rot = h('div', { class: 'vg-rotate' }, h('div', { class: 'vg-rot-ico' }, '📱↻'), h('p', {}, '폰을 가로로 돌려 주세요'), h('button', { class: 'vg-btn', onclick: () => closeVillage() }, '← 돌아가기'));
  G.root = h('div', { class: 'vg-root' }, cv, tags, prof, tr, joy, G.act2Wrap, G.actWrap, G.hotbar, G.zoneEl, G.toastEl, G.rot);
  document.body.append(G.root); document.body.classList.add('noscroll');
  G.cv = cv; G.tagsEl = tags;
  paintHud(); paintActions();
}

function bindJoystick(el, knob) {
  const R = 38;
  const set = (e) => {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy);
    if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.hypot(dx, dy) / R;
    G.joy.dx = m < .18 ? 0 : dx / R; G.joy.dy = m < .18 ? 0 : dy / R;
  };
  el.addEventListener('pointerdown', e => { G.joy.id = e.pointerId; el.setPointerCapture(e.pointerId); set(e); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (G.joy.id === e.pointerId) set(e); });
  const end = e => { if (G && G.joy.id === e.pointerId) { G.joy.id = null; G.joy.dx = 0; G.joy.dy = 0; knob.style.transform = ''; } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
}

function toast(msg) {
  if (!G) return;
  G.toastEl.textContent = msg; G.toastEl.classList.add('show');
  clearTimeout(G.toastT); G.toastT = setTimeout(() => G && G.toastEl.classList.remove('show'), 2400);
}
function showZone(name) {
  G.zoneEl.textContent = name; G.zoneEl.classList.remove('show'); void G.zoneEl.offsetWidth; G.zoneEl.classList.add('show');
}

function paintActions() {
  const a = G.act, b = G.act2;
  G.actWrap.style.display = a ? '' : 'none';
  if (a) { G.actImg.src = pxIcon(a.icon); G.actLabel.textContent = a.label; G.actBtn.disabled = !!a.disabled; G.actBtn.classList.toggle('off', !!a.disabled); }
  G.act2Wrap.style.display = b ? '' : 'none';
  if (b) { G.act2Img.src = pxIcon(b.icon); G.act2Label.textContent = b.label; }
}

function focusPet() {
  return G.pets.find(p => p.id === G.save.companionId) || G.pets.map(p => [p, Math.hypot(p.x - G.player.x, p.y - G.player.y)]).sort((a, b) => a[1] - b[1])[0][0];
}
function paintHud() {
  if (!G) return;
  G.nameEl.textContent = G.save.name;
  const fp = focusPet(), ch = chars().find(c => c.id === fp.id);
  const xp = ch ? (ch.xp || 0) : 0, lv = levelOf(xp);
  G.lvEl.textContent = ch ? `${fp.name} · 친밀도 Lv.${lv}` : `${fp.name}`;
  G.heartBar.style.width = (ch ? Math.round(((xp - levelFloor(lv)) / (levelFloor(lv + 1) - levelFloor(lv))) * 100) : 0) + '%'; // 친밀도: 시간이 지나도 줄지 않는다
  const done = G.world.spots.filter(s => !spotActive(s)).length;
  G.starBar.style.width = (G.indoor ? 0 : Math.round(done / G.world.spots.length * 100)) + '%'; // 오늘 채집 진행
  G.coinEl.textContent = wallet().toLocaleString('ko-KR');
  // 핫바
  const slots = [['basket', '바구니', null, null], ...Object.keys(ITEMS).map(k => [k, ITEMS[k].name, G.save.bag[k], itemIconURL(k)]), ...Object.keys(FURN).filter(k => G.save.owned[k] > 0 || G.sel === k).map(k => [k, FURN[k].name, G.save.owned[k], furnIcon(k)]), ['seed', curSeed() ? CROPS[curSeed()].name + ' 씨앗' : '씨앗', curSeed() ? G.save.farm.seeds[curSeed()] : 0, curSeed() ? cropIcon(curSeed()) : iconURL(new Pix(1, 1).done(), 1)]];
  const key = JSON.stringify(slots.map(s => [s[0], s[2]])) + G.sel + curSeed();
  if (G.hotKey === key) return;
  G.hotKey = key;
  G.hotbar.replaceChildren(...slots.map(([id, name, count, src]) => h('button', {
    class: 'vg-slot' + (G.sel === id ? ' sel' : '') + (count === 0 ? ' empty' : ''), type: 'button', 'aria-label': name, 'aria-pressed': String(G.sel === id), title: name,
    onclick: () => { if (id === 'seed') { cycleSeed(); return; } if (FURN[id] && !count) { toast(`${name}이(가) 없어요. 상점에서 살 수 있어요`); return; } G.sel = G.sel === id && id !== 'basket' ? 'basket' : id; G.hotKey = ''; paintHud(); if (FURN[G.sel]) toast(`${name}: 놓을 자리에 서서 '놓기'를 눌러요`); },
  }, id === 'basket' ? h('img', { src: pxIcon('basket'), alt: '' }) : h('img', { src, alt: '' }), count == null ? null : h('b', { class: 'cnt' }, count))));
}

/* ======================= 창(모달) ======================= */
function modal(title, body, { wide = false, locked = false, map = false } = {}) {
  const close = () => { back.remove(); G && (G.modal = null); };
  const back = h('div', { class: 'vg-back', onclick: e => { if (!locked && e.target === back) close(); } },
    h('div', { class: 'vg-panel vg-modal' + (wide ? ' wide' : '') + (map ? ' map' : ''), role: 'dialog', 'aria-label': title },
      h('div', { class: 'vg-modal-head' }, h('strong', {}, title), locked ? null : h('button', { class: 'vg-x', 'aria-label': '닫기', onclick: close }, '✕')),
      h('div', { class: 'vg-modal-body' }, body)));
  G.root.append(back); G.modal = { close }; G.fishing = null;
  G.joy.dx = 0; G.joy.dy = 0; G.joy.id = null; G.keys = {}; const kn = G.root.querySelector('.vg-knob'); if (kn) kn.style.transform = ''; // 남아 있는 조이스틱 입력 해제
  return close;
}
function openInfo(title, text, wip) { modal(title, h('div', { class: 'vg-info' }, wip ? h('div', { class: 'vg-wip' }, '🚧 준비 중') : null, h('p', {}, text))); }
function applyLooks() { for (const pet of G.pets) pet.look = petLook(pet); if (G.faceImg) G.faceImg.src = iconURL(playerFace(G.save.look), 3); }
function openCreator(editing) {
  runCreator({ modal, save: G.save, pets: G.ctx.state.pets, editing, autosave: () => { applyLooks(); G.dirty = true; persist(); }, buy: async (key, price) => { if (!(await spend(price))) { toast('코인이 부족해요'); return false; } G.save.looksOwned[key] = true; G.dirty = true; await persist(); paintHud(); toast('샀어요! 바로 입어 볼게요'); return true; }, onDone: () => { applyLooks(); G.dirty = true; persist(); if (!G.save.seenHelp) { G.save.seenHelp = true; showHelp(); } } });
}
function showHelp() {
  modal('별빛 꼬리 마을에 오신 걸 환영해요', h('div', { class: 'vg-info' },
    h('p', {}, '🕹️ 왼쪽 조이스틱으로 움직여요'), h('p', {}, '🐾 반려동물 가까이 가면 쓰다듬거나 산책에 데려갈 수 있어요'),
    h('p', {}, '🧺 반짝이는 꽃·열매·나뭇가지·조각을 모아 보세요'), h('p', {}, '🛍️ 광장 상점에서 정원 가구를 사서 우리 집 정원에 놓을 수 있어요'),
    h('button', { class: 'vg-btn big', onclick: () => G.modal && G.modal.close() }, '시작하기')));
}
const MAP_LABELS = [['집과 정원', 17.5, 54, 'home'], ['마을 광장·상점', 52, 53.5, 'plaza'], ['속삭이는 숲', 30, 9, 'forest'], ['호수', 88, 31, 'lake'], ['낚시터', 75, 36, 'pier'], ['농장', 80, 57.5, 'farm'], ['광산 입구', 80.5, 6, 'mine']];
function openMap() { // 실제 월드 데이터를 그대로 줄여서 보여 준다 (확인용, 순간이동 없음)
  const W = GW, Hh = GH, k = .5, cv = h('canvas', { class: 'vg-mapcv', width: W * k, height: Hh * k });
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const MW = G.indoor ? G.outWorld : G.world; // 집 안에서도 지도는 바깥 마을을 보여 준다
  g.drawImage(MW.ground, 0, 0, W * k, Hh * k);
  for (const o of MW.objects) { const s = o.spr; g.drawImage(s.cv, (o.x - s.ax) * k, (o.y - s.ay) * k, s.w * k, s.h * k); }
  const me = h('div', { class: 'vg-me' }, h('i', {}));
  const wrap = h('div', { class: 'vg-mapwrap' }, cv, ...MAP_LABELS.map(([name, tx, ty]) => h('span', { class: 'vg-maplabel', style: `left:${tx / 96 * 100}%;top:${ty / 64 * 100}%` }, name)), me);
  const place = () => { const mp = G.indoor ? doorOut() : G.player; me.style.left = (mp.x / GW * 100) + '%'; me.style.top = (mp.y / GH * 100) + '%'; };
  place();
  const close = modal('마을 전체 지도', h('div', {}, wrap, h('p', { class: 'vg-note' }, '깜빡이는 빨간 점이 지금 내 위치예요. 지도는 보기만 할 수 있어요.')), { wide: true, map: true });
}
function openBag() {
  const grid = h('div', { class: 'vg-grid' },
    ...Object.keys(ITEMS).map(k => h('div', { class: 'vg-cell' }, h('img', { src: itemIconURL(k), alt: '' }), h('b', {}, ITEMS[k].name), h('span', {}, `${G.save.bag[k]}개`))),
    ...Object.keys(FURN).map(k => h('div', { class: 'vg-cell' }, h('img', { src: furnIcon(k), alt: '' }), h('b', {}, FURN[k].name), h('span', {}, `보관 ${G.save.owned[k]} · 정원 ${G.save.placed.filter(p => p.type === k).length}`))));
  for (const [id, f] of Object.entries(FISH)) if (G.save.fish[id]) grid.append(h('div', { class: 'vg-cell' }, h('img', { src: fishIcon(id), alt: '' }), h('b', {}, f.name), h('span', {}, `${TIERS[f.tier]} · ${G.save.fish[id]}마리`)));
  for (const [id, mn] of Object.entries(MINERALS)) if (G.save.minerals[id]) grid.append(h('div', { class: 'vg-cell' }, h('img', { src: mineralIcon(id), alt: '' }), h('b', {}, mn.name), h('span', {}, `${RARITY[mn.rarity]} · ${G.save.minerals[id]}개`)));
  for (const [id, sh] of Object.entries(SHOES)) if (G.save.shoes.owned[id]) grid.append(h('div', { class: 'vg-cell' }, h('img', { src: shoeIcon(sh.tier), alt: '' }), h('b', {}, sh.name), h('span', {}, G.save.shoes.on === id ? `신는 중 · ${sh.mult}배` : '보유 (상점에서 신기)')));
  for (const [id, c] of Object.entries(CROPS)) { const F = G.save.farm; if (F.crops[id]) grid.append(h('div', { class: 'vg-cell' }, h('img', { src: cropIcon(id), alt: '' }), h('b', {}, c.name), h('span', {}, `수확 ${F.crops[id]}개`))); if (F.seeds[id]) grid.append(h('div', { class: 'vg-cell' }, h('img', { src: cropIcon(id), alt: '' }), h('b', {}, `${c.name} 씨앗`), h('span', {}, `${F.seeds[id]}개`))); }
  modal('가방', h('div', {}, grid, h('p', { class: 'vg-note' }, '가구는 아래 칸에서 골라 정원에 놓아요. 채집한 물건은 광장 상점에서 팔 수 있어요.')), { wide: true });
}
function audioRows() {
  const A = getAudio(), save = () => { G.save.audio = { ...getAudio() }; G.dirty = true; };
  const tog = (key, on, off) => { const b = h('button', { class: 'vg-btn', onclick: () => { setAudio({ [key]: !getAudio()[key] }); if (key === 'music' && G.musicBtn) G.musicBtn.textContent = getAudio().music ? '🎵' : '🔇'; b.textContent = getAudio()[key] ? on : off; save(); sfx('tap'); } }, A[key] ? on : off); return b; };
  const rng = (key, label) => h('label', { class: 'vg-lab' }, label, h('input', { type: 'range', min: 0, max: 100, value: Math.round(A[key] * 100), 'aria-label': label, oninput: e => { setAudio({ [key]: e.target.value / 100 }); save(); }, onchange: () => sfx('tap') }));
  return h('div', { class: 'vg-info' }, tog('music', '🎵 배경음악 켜짐', '🔇 배경음악 꺼짐'), rng('vol', '음악 크기'), tog('sfx', '🔔 효과음 켜짐', '🔕 효과음 꺼짐'), rng('sfxVol', '효과음 크기'));
}
function openSettings() {
  const input = h('input', { class: 'vg-input', maxLength: 10, value: G.save.name, 'aria-label': '내 이름' });
  modal('설정', h('div', { class: 'vg-info' },
    h('label', { class: 'vg-lab' }, '내 이름', input),
    audioRows(),
    h('button', { class: 'vg-btn', onclick: () => { const v = input.value.trim().slice(0, 10); if (!v) { toast('이름을 입력해 주세요'); return; } G.save.name = v; G.dirty = true; paintHud(); toast('이름을 저장했어요'); G.modal && G.modal.close(); } }, '이름 저장'),
    h('button', { class: 'vg-btn', onclick: () => { G.modal && G.modal.close(); openCreator(true); } }, '캐릭터·반려동물 외모 바꾸기'),
    h('button', { class: 'vg-btn', onclick: () => { G.modal && G.modal.close(); showHelp(); } }, '도움말'),
    h('button', { class: 'vg-btn danger', onclick: () => closeVillage() }, '마을에서 나가기')));
}
const pickIconURL = () => iconURL(pickIcon(), 3);
const mineralIcon = id => iconURL(mineralIconSprite(id), 3);
const shoeIcon = tier => memoC('shoe' + tier, () => iconURL((() => { const p = new Pix(18, 14), c = ['#c98a52', '#4f8fe0', '#f0a020'][tier - 1]; p.poly([[2, 4], [9, 4], [10, 8], [16, 9], [16, 12], [2, 12]], c); p.rect(2, 11, 14, 2, '#5a3a1e'); p.rect(3, 5, 5, 1, '#fff'); if (tier > 1) p.poly([[0, 3], [4, 4], [0, 6]], '#fff'); if (tier > 2) p.set(14, 8, '#fff'); p.bevel(.15, .2).outline(.55); return p.done(); })(), 3));
function shoeRow(id, sh, redraw) {
  const S = G.save.shoes, own = S.owned[id], on = S.on === id;
  const btn = !own ? h('button', { class: 'vg-btn small', onclick: async () => { if (G.save.shoes.owned[id]) { toast('이미 가지고 있어요'); return; } if (!(await spend(sh.price))) { toast('코인이 부족해요'); return; } G.save.shoes.owned[id] = true; G.save.shoes.on = id; G.dirty = true; await persist(); paintHud(); toast(`${sh.name}을 샀고 바로 신었어요!`); redraw(); } }, h('img', { src: pxIcon('coin'), alt: '' }), sh.price.toLocaleString('ko-KR'))
    : h('button', { class: 'vg-btn small', onclick: async () => { G.save.shoes.on = on ? null : id; G.dirty = true; await persist(); toast(on ? '신발을 벗었어요 (기본 속도)' : `${sh.name}을 신었어요`); redraw(); } }, on ? '벗기' : '신기');
  return h('div', { class: 'vg-row' }, h('img', { src: shoeIcon(sh.tier), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, `${sh.name} ${sh.tier}단계`), h('span', {}, `속도 ${sh.mult}배 · ${own ? (on ? '신는 중' : '보유') : '미보유'}`)), btn);
}
function openShop() {
  let tab = 'buy';
  const body = h('div', {});
  const draw = () => {
    const wal = h('div', { class: 'vg-wallet' }, '보유 코인', h('b', {}, h('img', { src: pxIcon('coin'), alt: '' }), wallet().toLocaleString('ko-KR')));
    const tabs = h('div', { class: 'vg-tabs' }, ['buy', 'sell'].map(t => h('button', { class: tab === t ? 'on' : '', onclick: () => { tab = t; draw(); } }, t === 'buy' ? '사기' : '팔기')));
    let rows;
    if (tab === 'buy') rows = Object.entries(FURN).map(([id, f]) => h('div', { class: 'vg-row' }, h('img', { src: furnIcon(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, f.name), h('span', {}, f.desc)),
      h('button', { class: 'vg-btn small', onclick: async () => { if (!(await spend(f.price))) { toast('코인이 부족해요'); return; } G.save.owned[id]++; G.dirty = true; await persist(); toast(`${f.name}을(를) 샀어요! 아래 칸에서 골라 놓아요`); G.hotKey = ''; paintHud(); draw(); } }, h('img', { src: pxIcon('coin'), alt: '' }), f.price)));
    else rows = Object.entries(ITEMS).map(([id, it]) => h('div', { class: 'vg-row' }, h('img', { src: itemIconURL(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, it.name), h('span', {}, `가방 ${G.save.bag[id]}개 · 개당 ${it.sell}코인`)),
      h('button', { class: 'vg-btn small', disabled: !G.save.bag[id], onclick: async () => { const n = G.save.bag[id]; if (!n) return; G.save.bag[id] = 0; earn(n * it.sell); await persist(); toast(`${it.name} ${n}개를 팔아 ${n * it.sell}코인을 받았어요`); G.hotKey = ''; paintHud(); draw(); } }, '모두 팔기')));
    if (tab === 'sell') for (const [id, f] of Object.entries(FISH)) if (G.save.fish[id]) rows.push(h('div', { class: 'vg-row' }, h('img', { src: fishIcon(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, f.name), h('span', {}, `${TIERS[f.tier]} · ${G.save.fish[id]}마리 · 개당 ${f.price}코인`)),
      h('button', { class: 'vg-btn small', onclick: async () => { const n = G.save.fish[id]; if (!n) return; G.save.fish[id] = 0; earn(n * f.price); await persist(); toast(`${f.name} ${n}마리를 팔아 ${n * f.price}코인을 받았어요`); G.hotKey = ''; paintHud(); draw(); } }, '모두 팔기')));
    if (tab === 'sell') for (const [id, mn] of Object.entries(MINERALS)) if (G.save.minerals[id]) rows.push(h('div', { class: 'vg-row' }, h('img', { src: mineralIcon(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, mn.name), h('span', {}, `${RARITY[mn.rarity]} · ${G.save.minerals[id]}개 · 개당 ${mn.price}코인`)),
      h('button', { class: 'vg-btn small', onclick: async () => { const k = G.save.minerals[id]; if (!k) return; G.save.minerals[id] = 0; earn(k * mn.price); await persist(); toast(`${mn.name} ${k}개를 팔아 ${k * mn.price}코인을 받았어요`); paintHud(); draw(); } }, '모두 팔기')));
    if (tab === 'buy') for (const [id, sh] of Object.entries(SHOES)) rows.push(shoeRow(id, sh, draw));
    if (tab === 'buy') for (const [id, c] of Object.entries(CROPS)) rows.push(h('div', { class: 'vg-row' }, h('img', { src: cropIcon(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, `${c.name} 씨앗`), h('span', {}, `${c.rare ? `약 ${c.min / 1440}일 · 매일 물` : `약 ${c.min}분 · 물 한 번`} · 수확 ${c.sell}코인 · 보유 ${G.save.farm.seeds[id]}`)),
      ...[1, 5].map(q => h('button', { class: 'vg-btn small', onclick: async () => { if (!(await spend(c.seed * q))) { toast('코인이 부족해요'); return; } G.save.farm.seeds[id] += q; G.save.farm.sel = G.save.farm.sel || id; G.dirty = true; await persist(); G.hotKey = ''; paintHud(); toast(`${c.name} 씨앗 ${q}개를 샀어요`); draw(); } }, h('img', { src: pxIcon('coin'), alt: '' }), `${q}개 ${c.seed * q}`))));
    if (tab === 'sell') for (const [id, c] of Object.entries(CROPS)) if (G.save.farm.crops[id]) rows.push(h('div', { class: 'vg-row' }, h('img', { src: cropIcon(id), alt: '' }), h('div', { class: 'vg-row-t' }, h('b', {}, c.name), h('span', {}, `${G.save.farm.crops[id]}개 · 개당 ${c.sell}코인`)),
      h('button', { class: 'vg-btn small', onclick: async () => { const n = G.save.farm.crops[id]; if (!n) return; G.save.farm.crops[id] = 0; earn(n * c.sell); await persist(); toast(`${c.name} ${n}개를 팔아 ${n * c.sell}코인을 받았어요`); paintHud(); draw(); } }, '모두 팔기')));
    body.replaceChildren(wal, tabs, ...rows);
  };
  draw();
  modal('마을 상점', body, { wide: true });
}
