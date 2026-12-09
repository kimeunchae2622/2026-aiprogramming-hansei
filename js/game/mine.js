// 광산: 동굴 방 하나(1층). 같은 엔진으로 그리는 "작은 월드"를 만든다. 광물·광맥 정의와 그림도 여기에 모아 둔다.
import { Pix, rng } from './pixel.js';
import { TS, WW, WH, GW, GH } from './world.js';

// 광물 9종 (price: 상점 판매가). rarity 0 일반 / 1 보통 / 2 희귀 / 3 전설
export const MINERALS = {
  stone: { name: '돌조각', price: 2, rarity: 0, c: '#9a948a' },
  copper: { name: '구리 광석', price: 6, rarity: 0, c: '#d9824e' },
  iron: { name: '철 광석', price: 12, rarity: 0, c: '#8d99ae' },
  quartz: { name: '석영', price: 20, rarity: 1, c: '#e8e4f0' },
  amber: { name: '호박석', price: 35, rarity: 1, c: '#f0a020' },
  emerald: { name: '에메랄드', price: 60, rarity: 2, c: '#3fb06a' },
  ruby: { name: '루비', price: 110, rarity: 2, c: '#e5384b' },
  amethyst: { name: '자수정', price: 180, rarity: 2, c: '#a56be0' },
  star: { name: '별빛 결정', price: 400, rarity: 3, c: '#6ad8ff' },
};
export const RARITY = ['일반', '보통', '희귀', '전설'];
// 광맥 종류: secs = 캐는 데 걸리는 시간(초), n = 방에 놓는 개수, drop = 얻는 광물과 개수 범위, extra = 덤으로 얻을 확률
export const NODE_KINDS = {
  stone: { label: '돌', secs: 12, n: 26, drop: ['stone', 2, 3], extra: ['copper', .15] },
  copper: { label: '구리 광맥', secs: 16, n: 11, drop: ['copper', 1, 2] },
  iron: { label: '철 광맥', secs: 20, n: 9, drop: ['iron', 1, 2] },
  quartz: { label: '석영 광맥', secs: 24, n: 7, drop: ['quartz', 1, 1], extra: ['stone', .5] },
  amber: { label: '호박석 광맥', secs: 28, n: 5, drop: ['amber', 1, 1] },
  emerald: { label: '초록 광맥', secs: 32, n: 4, drop: ['emerald', 1, 1] },
  ruby: { label: '붉은 광맥', secs: 36, n: 3, drop: ['ruby', 1, 1] },
  amethyst: { label: '보라 광맥', secs: 40, n: 3, drop: ['amethyst', 1, 1] },
  star: { label: '별빛 광맥', secs: 50, n: 1, drop: ['star', 1, 1] },
  boulder: { label: '큰 바위', secs: 48, n: 6, drop: ['stone', 4, 6], extra: ['iron', .35] },
};
export const NODE_TOTAL_SECS = Object.values(NODE_KINDS).reduce((a, k) => a + k.secs * k.n, 0);

const lighten = (hex, t) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); const m = v => Math.max(0, Math.min(255, Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t)))).toString(16).padStart(2, '0'); return `#${m(r)}${m(g)}${m(b)}`; };
const cache = {};
const memo = (k, fn) => cache[k] || (cache[k] = fn());

export function mineralIconSprite(id) {
  return memo('icon' + id, () => {
    const c = MINERALS[id].c, p = new Pix(16, 14);
    if (id === 'stone') { p.ell(8, 8, 6.5, 4.6, c); p.ell(6, 6, 3, 1.8, lighten(c, .35)); }
    else if (id === 'copper' || id === 'iron') { p.ell(8, 8, 6.5, 4.8, '#8a8178'); p.ell(6, 6.5, 3, 1.8, '#b0a89d'); for (const [x, y] of [[5, 8], [9, 6], [10, 9], [7, 10]]) p.disc(x, y, 1.3, c); }
    else { p.poly([[8, 1], [13, 6], [11, 12], [5, 12], [3, 6]], c); p.poly([[8, 1], [8, 12], [5, 12], [3, 6]], lighten(c, .38)); p.poly([[8, 1], [13, 6], [8, 7]], lighten(c, .55)); if (id === 'star') { p.set(2, 2, '#fff'); p.set(13, 3, '#fff'); } }
    p.bevel(.14, .2).outline(.6); return p.done(8, 12);
  });
}
export function pickIcon() { return memo('pick', () => { const p = new Pix(18, 16); p.line(4, 14, 13, 5, '#8a5230', 2); p.poly([[6, 3], [15, 2], [17, 6], [14, 5], [9, 6]], '#aab1bc'); p.poly([[6, 3], [9, 6], [7, 6], [4, 4]], '#7d8590'); p.bevel(.12, .2).outline(.55); return p.done(); }); }

/* ---- 광맥 그림 ---- */
export function nodeSprite(kind, depleted) {
  return memo('node' + kind + depleted, () => {
    const big = kind === 'boulder', W = big ? 46 : 28, H = big ? 40 : 26, p = new Pix(W, H);
    const rock = '#7b756c', rockD = '#5a544d', rockL = '#a39c91';
    if (depleted) {
      p.ell(W / 2, H - 6, big ? 15 : 9, big ? 5 : 3.4, '#4a443d'); for (const [x, y, r] of [[-5, -7, 3], [3, -6, 2.4], [8, -5, 1.8], [-1, -5, 1.6]]) p.disc(W / 2 + x * (big ? 1.6 : 1), H + y * (big ? 1.2 : 1) + (big ? -2 : 0), r * (big ? 1.4 : 1), '#8b8379');
      p.bevel(.14, .2).outline(.6); return p.done(W / 2, H - 2);
    }
    p.ell(W / 2, H - 5, W * .42, H * .2, '#2f2a25');
    p.poly(big ? [[4, 32], [2, 20], [9, 8], [22, 3], [37, 7], [44, 20], [42, 33], [22, 37]] : [[3, 21], [2, 13], [8, 5], [15, 3], [23, 6], [26, 14], [25, 21], [14, 24]], rock);
    p.poly(big ? [[9, 8], [22, 3], [26, 12], [14, 16]] : [[8, 5], [15, 3], [18, 9], [10, 11]], rockL);
    p.poly(big ? [[4, 32], [2, 20], [12, 22], [14, 34]] : [[3, 21], [2, 13], [8, 15], [9, 22]], rockD);
    const M = MINERALS[kind], c = M ? M.c : null;
    if (kind === 'stone') { p.line(11, 10, 14, 15, rockD); p.line(18, 12, 16, 17, rockD); }
    else if (kind === 'copper' || kind === 'iron') { for (const [x, y] of [[8, 14], [14, 9], [19, 15], [12, 18], [18, 8]]) { p.disc(x, y, 1.7, c); p.set(x - 1, y - 1, lighten(c, .5)); } }
    else if (kind !== 'boulder') {
      const cr = (x, y, h, w) => { p.poly([[x, y], [x + w, y - h * .55], [x + w * .5, y - h], [x - w * .1, y - h * .6]], c); p.poly([[x, y], [x - w * .1, y - h * .6], [x + w * .5, y - h]], lighten(c, .42)); };
      cr(8, 17, 11, 6); cr(14, 18, 14, 7); cr(19, 17, 9, 5);
      if (kind === 'star') { p.set(5, 6, '#fff'); p.set(22, 8, '#fff'); p.set(14, 2, '#fff'); }
    } else { p.line(14, 12, 18, 22, rockD); p.line(30, 14, 27, 24, rockD); p.ell(20, 12, 5, 2.4, rockL); }
    p.bevel(.14, .2).outline(.6); return p.done(W / 2, H - 3);
  });
}
const post = () => memo('post', () => { const p = new Pix(36, 52); p.rect(5, 6, 5, 44, '#7a4a2a'); p.rect(26, 6, 5, 44, '#7a4a2a'); p.rect(5, 6, 1, 44, '#a8703c'); p.rect(26, 6, 1, 44, '#a8703c'); p.rect(1, 3, 34, 6, '#8a5230'); p.rect(1, 3, 34, 1, '#b8803f'); p.rect(14, 9, 8, 3, '#5a3a1e'); p.bevel(.12, .2).outline(.6); return p.done(18, 50); });
const lantern = () => memo('lantern', () => { const p = new Pix(14, 22); p.rect(6, 0, 2, 5, '#3a3744'); p.rect(3, 5, 8, 2, '#3a3744'); p.rect(4, 7, 6, 10, '#ffd96b'); p.rect(5, 8, 4, 8, '#fff2ad'); p.rect(3, 17, 8, 2, '#3a3744'); p.bevel(.1, .2).outline(.55); return p.done(7, 21); });
const rubble = () => memo('rubble', () => { const p = new Pix(22, 12); for (const [x, y, r] of [[5, 8, 3.4], [11, 6, 4], [17, 8, 3], [8, 4, 2]]) { p.disc(x, y, r, '#6c665e'); p.set(x - 1, y - 1, '#9a948a'); } p.bevel(.14, .2).outline(.6); return p.done(11, 11); });

export const MINE_ROOM = { x0: 26, x1: 72, y0: 20, y1: 47, wallTop: 15 };
const EX = 50; // 출구 가운데 타일
export const MINE_SPAWN = { x: EX * TS, y: 44.2 * TS };
export const MINE_EXIT = { x: EX * TS, y: 47.7 * TS };

export function buildMine() {
  const world = { TS, WW, WH, GW, GH, objects: [], cols: [], spots: [], interacts: [], lamps: [], petalTrees: [], smoke: [], glows: [], sparkles: [], anim: [], xmas: [], waterPts: [], nodes: [], indoor: true, area: 'mine' };
  const r = rng(424242), g = new Pix(GW, GH), R = MINE_ROOM;
  g.rect(0, 0, GW, GH, '#0b0807');
  const hsh = (a, b) => { let n = (a * 374761393 + b * 668265263) >>> 0; n = ((n ^ (n >>> 13)) * 1274126177) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const bump = (i, s) => Math.floor(hsh(i, s) * 3.2);
  const floorAt = (tx, ty) => {
    if (tx >= EX - 2 && tx <= EX + 1 && ty >= R.y1 - 1 && ty < R.y1 + 2) return true;     // 출구 통로
    if (ty < R.y0 + bump(tx, 1) * (hsh(tx, 9) > .5 ? 1 : 0) || ty >= R.y1) return false;
    return tx >= R.x0 + bump(ty, 2) && tx < R.x1 - bump(ty, 3) - 1;
  };
  const solid = new Uint8Array(WW * WH).fill(1);
  for (let ty = R.wallTop; ty < R.y1 + 3; ty++) for (let tx = R.x0 - 4; tx < R.x1 + 4; tx++) if (floorAt(tx, ty)) solid[ty * WW + tx] = 0;
  world.solid = solid;
  const isFloor = (tx, ty) => tx >= 0 && ty >= 0 && tx < WW && ty < WH && !solid[ty * WW + tx];
  // 바닥과 벽 그림
  for (let ty = R.wallTop - 2; ty < R.y1 + 4; ty++) for (let tx = R.x0 - 5; tx < R.x1 + 5; tx++) {
    const X = tx * TS, Y = ty * TS;
    if (isFloor(tx, ty)) {
      const n = hsh(tx, ty), base = n < .33 ? '#5b4d42' : n < .66 ? '#54463c' : '#615246';
      g.rect(X, Y, TS, TS, base);
      for (let i = 0; i < 5; i++) { const px = X + Math.floor(hsh(tx * 7 + i, ty) * 15), py = Y + Math.floor(hsh(tx, ty * 5 + i) * 15); g.set(px, py, hsh(i, tx + ty) > .5 ? '#6f5f52' : '#41362e'); }
      if (hsh(tx + 3, ty + 8) > .86) { g.disc(X + 8, Y + 9, 2, '#3f352d'); g.set(X + 7, Y + 8, '#7a6a5c'); }
      if (!isFloor(tx, ty - 1)) { g.rect(X, Y, TS, 4, 'rgba(0,0,0,.28)'); g.rect(X, Y + 4, TS, 2, 'rgba(0,0,0,.14)'); }
      if (!isFloor(tx - 1, ty)) g.rect(X, Y, 3, TS, 'rgba(0,0,0,.2)'); if (!isFloor(tx + 1, ty)) g.rect(X + TS - 3, Y, 3, TS, 'rgba(0,0,0,.2)');
    } else {
      const n = hsh(tx, ty), face = isFloor(tx, ty + 1);
      g.rect(X, Y, TS, TS, face ? (n < .5 ? '#6b5d52' : '#74655a') : (n < .5 ? '#2a2320' : '#322a26'));
      if (face) { g.rect(X, Y + TS - 4, TS, 4, '#4a3e36'); g.rect(X, Y, TS, 2, '#85766a'); for (let i = 0; i < 3; i++) g.rect(X + Math.floor(hsh(tx + i, ty) * 12), Y + 3 + i * 4, 3, 1, '#5a4d43'); }
      else for (let i = 0; i < 3; i++) g.set(X + Math.floor(hsh(tx, ty + i) * 15), Y + Math.floor(hsh(tx + i, ty) * 15), '#3d332d');
    }
  }
  // 출구 쪽 은은한 빛
  g.rect((EX - 2) * TS, (R.y1 + 1) * TS, 4 * TS, 2 * TS, '#c9a063'); g.rect((EX - 2) * TS + 3, (R.y1 + 1) * TS + 3, 4 * TS - 6, 2 * TS - 3, '#ffe9b0');
  for (let tx = EX - 2; tx <= EX + 1; tx++) for (let ty = R.y1 - 1; ty < R.y1 + 1; ty++) { g.rect(tx * TS, ty * TS, TS, TS, (tx + ty) % 2 ? '#6a5c4f' : '#64564a'); }
  world.ground = g.cv;

  const add = (spr, x, y, col, o = {}) => { const ob = { spr, x, y, sy: y + (o.sort || 0), kind: o.kind || 'prop', frames: null }; world.objects.push(ob); if (col) world.cols.push({ x0: x + col[0], y0: y + col[1], x1: x + col[2], y1: y + col[3] }); return ob; };
  // 나무 버팀목 + 등불
  for (const tx of [32, 40, 48, 56, 64]) { const y = (R.y0 + 1.1) * TS; add(post(), tx * TS, y, [-14, -6, 14, 0]); const lp = add(lantern(), tx * TS, y - 22, null, { sort: 40 }); world.glows.push({ x: lp.x, y: lp.y - 10, r: 62 }); }
  for (const [tx, ty] of [[31, 40], [67, 32], [40, 42], [34, 28], [60, 40], [50, 30]]) { const lp = add(lantern(), tx * TS, ty * TS, [-4, -4, 4, 0]); world.glows.push({ x: lp.x, y: lp.y - 10, r: 54 }); }
  world.glows.push({ x: EX * TS, y: (R.y1 + 0.5) * TS, r: 70 });

  // 광맥 놓기: 서로 3칸 이상, 출구 근처와 가장자리는 비움
  const placed = [], free = (tx, ty, big) => { for (let dy = -1; dy <= (big ? 2 : 1); dy++) for (let dx = -1; dx <= (big ? 2 : 1); dx++) if (!isFloor(tx + dx, ty + dy)) return false; return true; };
  // 입구(0)에서 안쪽(1)으로 갈수록 값비싼 광물: 종류별로 나올 수 있는 깊이 범위
  const DEPTH = { stone: [0, .5], copper: [0, .55], iron: [.2, .65], quartz: [.3, .62], amber: [.5, .85], emerald: [.6, .95], ruby: [.7, 1], amethyst: [.75, 1], star: [.88, 1], boulder: [.15, .9] };
  const order = ['star', 'amethyst', 'ruby', 'emerald', 'amber', 'stone', 'copper', 'boulder', 'iron', 'quartz']; // 좁은 깊은 구역의 귀한 광물부터 자리를 잡는다
  let idn = 0;
  for (const kind of order) {
    const def = NODE_KINDS[kind], big = kind === 'boulder';
    for (let k = 0; k < def.n; k++) {
      for (let tries = 0; tries < 400; tries++) {
        const tx = big ? 52 + Math.floor(r() * 17) : R.x0 + 3 + Math.floor(r() * (R.x1 - R.x0 - 6)), ty = R.y0 + 2 + Math.floor(r() * (R.y1 - R.y0 - 5));
        if (!free(tx, ty, big)) continue;
        const dep = Math.min(1, Math.hypot(tx - EX, ty - R.y1) / 34), [lo, hi] = DEPTH[kind]; // 입구에서 멀수록 깊은 곳
        const mg = tries < 250 ? 0 : tries < 330 ? .08 : .2; if (dep < lo - mg || dep > hi + mg) continue;
        if (tx >= EX - 5 && tx <= EX + 5 && ty >= 41 && !big) continue;           // 출구 앞
        if (tx >= EX - 5 && tx <= EX + 6 && ty >= 40 && big) continue;
        if (placed.some(q => Math.hypot(q[0] - tx, q[1] - ty) < (big || q[2] ? 3.2 : 2.3))) continue;
        placed.push([tx, ty, big]);
        const x = (tx + (big ? 1 : .5)) * TS, y = (ty + (big ? 2 : 1)) * TS - 2, nd = { id: 'n' + (idn++), kind, x, y, r: big ? 36 : 26, secs: def.secs, prog: 0 };
        world.nodes.push(nd); world.cols.push(big ? { x0: x - 16, y0: y - 9, x1: x + 16, y1: y } : { x0: x - 7, y0: y - 5, x1: x + 7, y1: y });
        break;
      }
    }
  }
  world.interacts.push({ id: 'mine-exit', kind: 'exit', x: MINE_EXIT.x, y: MINE_EXIT.y, r: 30, label: '밖으로 나가기' });
  world.colGrid = new Map();
  world.cols.forEach((c, i) => { for (let ty = Math.floor(c.y0 / TS); ty <= Math.floor(c.y1 / TS); ty++) for (let tx = Math.floor(c.x0 / TS); tx <= Math.floor(c.x1 / TS); tx++) { const k = ty * WW + tx; if (!world.colGrid.has(k)) world.colGrid.set(k, []); world.colGrid.get(k).push(i); } });
  world.pathMask = new Uint8Array(WW * WH);
  world.objects.sort((a, b) => a.sy - b.sy);
  world.spawn = { ...MINE_SPAWN };
  world.roomPx = { x0: (R.x0 - 1) * TS, x1: (R.x1 + 1) * TS, y0: (R.wallTop + 1) * TS, y1: (R.y1 + 3) * TS };
  void rubble;
  return world;
}
