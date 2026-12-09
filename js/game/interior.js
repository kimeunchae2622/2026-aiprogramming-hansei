// 우리 집 안 (작은 방 하나). 바깥 월드와 같은 모양의 "작은 월드"를 만들어 같은 엔진으로 그린다.
import { Pix, rng } from './pixel.js';
import * as P from './props.js';
import { TS, WW, WH, GW, GH } from './world.js';
import { softWorld } from './paint.js';

export const ROOM = { x0: 41, x1: 55, wallY: 25, y0: 28, y1: 35 }; // 타일 (바닥은 x0..x1-1, y0..y1-1)
const T = v => Math.round(v * TS);
export const ROOM_PX = { x0: T(ROOM.x0), x1: T(ROOM.x1), y0: T(ROOM.wallY), y1: T(ROOM.y1) };
export const DOOR_IN = { x: T(48), y: T(34.4) }; // 들어와서 서는 자리

function sprite(w, h, draw, ay = h - 2) { const p = new Pix(w, h); draw(p); p.bevel(.14, .2).outline(.6); return p.done(w / 2, ay); }
const bed = () => sprite(34, 30, p => { p.rect(2, 6, 30, 22, '#8a5230'); p.rect(4, 8, 26, 18, '#fff7e8'); p.rect(4, 15, 26, 11, '#e5586f'); p.rect(4, 15, 26, 2, '#f78ca1'); p.ell(11, 12, 6, 3.4, '#ffffff'); p.ell(23, 12, 6, 3.4, '#ffffff'); p.rect(2, 2, 30, 5, '#a8683a'); });
const shelf = () => sprite(30, 40, p => { p.rect(1, 2, 28, 36, '#a8683a'); for (const y of [4, 15, 26]) { p.rect(3, y, 24, 9, '#6e4528'); let x = 4; for (let i = 0; i < 6; i++) { const w = 3 + (i % 3); p.rect(x, y + 1 + (i % 2), w, 7 - (i % 2), ['#e5384b', '#3f8fe0', '#ffd23f', '#3fb06a', '#b99cf5', '#ff9f43'][i]); x += w + 1; } } });
const fire = (t) => sprite(36, 34, p => { p.rect(1, 4, 34, 28, '#b9a487'); p.rect(1, 2, 34, 4, '#8a5230'); p.rect(8, 12, 20, 20, '#2a1c18'); p.poly([[18, 14 + t], [24, 30], [12, 30]], '#ff7a2a'); p.poly([[18, 20 + t], [22, 30], [14, 30]], '#ffd23f'); p.rect(8, 30, 20, 2, '#6a5a50'); p.rect(0, 0, 36, 3, '#a8683a'); p.disc(6, -1, 0, '#fff'); });

export function buildInterior() {
  const world = { TS, WW, WH, GW, GH, objects: [], cols: [], spots: [], interacts: [], lamps: [], petalTrees: [], smoke: [], glows: [], sparkles: [], anim: [], xmas: [], waterPts: [], indoor: true };
  const r = rng(99), g = new Pix(GW, GH), { x0, x1, wallY, y0, y1 } = ROOM;
  g.rect(0, 0, GW, GH, '#1d1712');
  // 나무 마루
  for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) { const c = (tx + ty) % 2 ? '#c98f58' : '#bf8450'; g.rect(tx * TS, ty * TS, TS, TS, c); g.rect(tx * TS, ty * TS, TS, 1, '#9a6a3c'); g.rect(tx * TS + ((ty * 5) % 11) + 2, ty * TS, 1, TS, '#9a6a3c'); }
  // 벽(벽지 + 아랫부분 판자) + 창문
  for (let ty = wallY; ty < y0; ty++) for (let tx = x0; tx < x1; tx++) { g.rect(tx * TS, ty * TS, TS, TS, ty === y0 - 1 ? '#a8683a' : '#f2dcb4'); if (ty < y0 - 1) { g.rect(tx * TS + 7, ty * TS + 3, 2, 2, '#e5c58f'); } }
  g.rect(x0 * TS, y0 * TS - 2, (x1 - x0) * TS, 2, '#7a4a28');
  for (const wx of [43.2, 51.2]) { const X = T(wx), Y = T(wallY + .5); g.rect(X - 2, Y - 2, 36, 32, '#8a5230'); g.rect(X, Y, 32, 28, '#bfe3ff'); g.rect(X + 15, Y, 2, 28, '#8a5230'); g.rect(X, Y + 13, 32, 2, '#8a5230'); g.rect(X + 2, Y + 2, 6, 3, '#ffffff'); for (let i = 0; i < 6; i++) g.rect(X + 3 + i * 5, Y + 6 + (i * 7) % 18, 2, 2, '#ffffff'); }
  g.rect(x0 * TS - 4, wallY * TS - 4, (x1 - x0) * TS + 8, 4, '#5a3a1e'); g.rect(x0 * TS - 4, wallY * TS, 4, (y1 - wallY) * TS, '#5a3a1e'); g.rect(x1 * TS, wallY * TS, 4, (y1 - wallY) * TS, '#5a3a1e'); g.rect(x0 * TS - 4, y1 * TS, (x1 - x0) * TS + 8, 4, '#5a3a1e');
  // 출입문 깔개
  g.rect(T(47), T(y1) - 6, 32, 6, '#e5586f'); g.rect(T(47) + 2, T(y1) - 4, 28, 2, '#f78ca1');
  world.ground = g.cv;
  // 충돌 격자: 바닥만 걸을 수 있다
  const solid = new Uint8Array(WW * WH).fill(1);
  for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) solid[ty * WW + tx] = 0;
  world.solid = solid;
  const add = (spr, tx, ty, col, o = {}) => { const x = T(tx), y = T(ty); world.objects.push({ spr, x, y, sy: y + (o.sort || 0), kind: o.kind || 'prop', frames: o.frames || null }); if (col) world.cols.push({ x0: x + col[0], y0: y + col[1], x1: x + col[2], y1: y + col[3] }); return world.objects[world.objects.length - 1]; };
  add(P.rug(), 48, 32.4, null, { sort: -2000 });
  add(shelf(), 42.6, y0 + .15, [-14, -8, 14, 0]);
  const f = add(fire(0), 47.2, y0 + .1, [-17, -8, 17, 0], { frames: [fire(0), fire(2)] }); world.anim.push(f);
  world.glows.push({ x: f.x, y: f.y - 14, r: 30 });
  add(bed(), 53.2, y0 + .45, [-16, -10, 16, 0]);
  add(P.tableWood(), 44.4, 32.6, [-13, -6, 13, 0]);
  add(P.pot(3), 54, 33.9, [-5, -4, 5, 0]);
  add(P.xmasTree(), 41.9, 34.4, [-10, -6, 10, 0]);
  add(P.cushion(), 50.2, 33.6, null);
  world.xmas = [];
  world.interacts.push({ id: 'home-exit', kind: 'exit', x: T(48) + 16, y: T(y1) - 6, r: 30, label: '밖으로 나가기' });
  // 충돌 칸 색인
  world.colGrid = new Map();
  world.cols.forEach((c, i) => { for (let ty = Math.floor(c.y0 / TS); ty <= Math.floor(c.y1 / TS); ty++) for (let tx = Math.floor(c.x0 / TS); tx <= Math.floor(c.x1 / TS); tx++) { const k = ty * WW + tx; if (!world.colGrid.has(k)) world.colGrid.set(k, []); world.colGrid.get(k).push(i); } });
  world.pathMask = new Uint8Array(WW * WH);
  softWorld(world);
  world.objects.sort((a, b) => a.sy - b.sy);
  world.spawn = { x: DOOR_IN.x, y: DOOR_IN.y };
  world.roomPx = ROOM_PX;
  return world;
}
