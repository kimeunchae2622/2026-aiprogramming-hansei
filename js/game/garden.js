// 우리 집 정원 전용: 귀엽고 아기자기한 2D 카툰 스타일(선명한 윤곽선·둥근 형태·파스텔 색·눈 쌓임)로 직접 그린 겨울 물체.
// 기존 그림과 같은 크기·기준점으로 만들어 좌표·충돌·상호작용은 그대로 둔다. 필터·번짐·보간은 쓰지 않는다.
import { Pix, rng } from './pixel.js';
import * as P from './props.js';

const OUT = '#4d3a58';                         // 윤곽선(짙은 자주빛 회색)
const SN = '#fffdff', SN2 = '#e4ecfb', SN3 = '#c4d3ee'; // 눈: 밝은 면 / 그늘 / 깊은 그늘
const WOOD = '#b98358', WOOD_D = '#936340', WOOD_L = '#d9a679';
const memo = {};
const key = (n, ...a) => n + a.join('|');

// 기존 그림의 크기·기준점을 그대로 가져와 같은 칸에 새 그림을 그린다
function make(orig, draw) {
  const o = orig(), p = new Pix(o.w, o.h);
  draw(p, o.w, o.h);
  p.outline(.5, OUT);
  const s = p.done(o.ax, o.ay); s.custom = true; return s;
}
const cached = (k, fn) => memo[k] || (memo[k] = fn());

// 눈 더미: 둥근 윗면 + 그늘진 아랫면
function snow(p, cx, cy, rx, ry) { p.ell(cx, cy + 1, rx, ry, SN3); p.ell(cx, cy, rx, ry, SN2); p.ell(cx - rx * .12, cy - ry * .22, rx * .86, ry * .72, SN); p.ell(cx - rx * .34, cy - ry * .5, rx * .32, ry * .24, '#ffffff'); }
// 지붕·가지 위에 덮인 눈: 위는 평평, 아래 가장자리는 둥글게 물결
function snowCover(p, pts, scallopY, x0, x1, r = 4) {
  p.poly(pts, SN);
  for (let x = x0; x <= x1; x += r * 1.7) { p.disc(x, scallopY, r, SN); p.disc(x + 1, scallopY + 1.4, r * .8, SN2); p.disc(x, scallopY, r * .84, SN); }
}

export function house() {
  return cached('house', () => make(P.house, (p, W, H) => {
    const wall = '#fff1de', wallD = '#efd9bf';
    // 굴뚝 (지붕 뒤)
    p.rect(80, 4, 13, 24, '#c7a592'); for (const y of [9, 15, 21]) p.rect(80, y, 13, 1, '#a98a78'); p.rect(80, 4, 3, 24, '#dcc0ae'); snow(p, 86.5, 4, 9, 3.4);
    // 벽
    p.rect(12, 46, 88, 36, wall); p.rect(12, 74, 88, 8, wallD);
    for (const x of [12, 40, 70, 97]) { p.rect(x, 46, 3, 36, WOOD); p.rect(x, 46, 1, 36, WOOD_L); }
    p.rect(12, 62, 88, 3, WOOD); p.rect(12, 62, 88, 1, WOOD_L);
    // 돌 기단
    p.rect(11, 80, 90, 9, '#c4b5d0'); for (let x = 12; x < 100; x += 9) { p.rect(x + ((x / 9) % 2) * 4, 82, 6, 3, '#a898b8'); p.rect(x, 80, 8, 1, '#ddd1e6'); }
    snow(p, 56, 80.5, 46, 2.6);
    // 문
    p.rect(46, 61, 20, 28, WOOD_D); p.ell(56, 62, 10, 8, WOOD_D); p.rect(47, 62, 18, 26, '#b4784e'); p.ell(56, 62.5, 9, 7, '#b4784e');
    for (const x of [50, 55, 60]) p.rect(x, 58, 1, 30, '#97633f'); p.disc(61, 76, 1.4, '#ffd86a');
    p.rect(42, 88, 28, 4, '#d8cde4'); p.rect(42, 88, 28, 1, '#ece4f4'); snow(p, 56, 88, 15, 2);
    // 창문 + 눈 쌓인 꽃상자
    for (const wx of [20, 78]) {
      p.rect(wx - 2, 54, 18, 22, WOOD); p.ell(wx + 7, 54.5, 9, 5.5, WOOD);
      p.rect(wx, 57, 14, 16, '#ffe493'); p.ell(wx + 7, 57.5, 7, 5, '#ffe493'); p.rect(wx + 1, 59, 5, 6, '#fff6c6'); p.rect(wx + 6, 56, 2, 17, WOOD); p.rect(wx, 64, 14, 2, WOOD);
      snow(p, wx + 7, 53, 9, 3.2);
      p.rect(wx - 3, 73, 20, 6, '#b46a6a'); p.rect(wx - 3, 73, 20, 1, '#d48a8a');
      snow(p, wx + 7, 73, 10, 2.4); for (let i = 0; i < 5; i++) p.disc(wx - 1 + i * 4, 72, 1.5, ['#ff8fb5', '#ffffff', '#c3a8ff'][i % 3]);
    }
    // 지붕: 파스텔 장밋빛 기와 + 두툼한 눈
    p.poly([[22, 10], [90, 10], [112, 49], [0, 49]], '#e08fa2'); p.poly([[0, 49], [112, 49], [112, 52], [0, 52]], '#a85a74');
    for (let y = 16; y < 48; y += 6) { const o = (y / 6) % 2 ? 0 : 4; for (let x = -4; x < 116; x += 8) p.rect(x + o, y, 7, 1, '#c97690'); }
    p.poly([[22, 10], [56, 10], [34, 49], [0, 49]], 'rgba(255,255,255,.10)');
    snowCover(p, [[20, 9], [92, 9], [108, 36], [4, 36]], 36, 7, 105, 4.5);
    snow(p, 56, 9, 34, 4.6);
    p.rect(2, 49, 108, 1, '#ffeaf0');
    for (const x of [8, 20, 34, 50, 64, 80, 94, 104]) { p.poly([[x, 52], [x + 3, 52], [x + 1.5, 52 + 4 + (x % 5)]], '#e8f4ff'); }
    // 다락 창
    p.rect(46, 22, 20, 18, wallD); p.ell(56, 22, 10, 8, wallD); p.rect(49, 24, 14, 13, '#ffe493'); p.ell(56, 24.5, 7, 5.5, '#ffe493'); p.rect(55, 21, 2, 16, WOOD); p.rect(49, 30, 14, 2, WOOD); snow(p, 56, 38, 10, 2.2);
  }));
}

export function pine(seed = 1) {
  return cached(key('pine', seed), () => make(() => P.pine(seed), (p, W, H) => {
    const cx = W / 2;
    p.rect(cx - 3, H - 12, 6, 11, WOOD_D); p.rect(cx - 3, H - 12, 2, 11, WOOD);
    const tiers = [[H - 14, 15.5, '#58a583'], [H - 25, 12.5, '#66b690'], [H - 36, 9.5, '#76c49d'], [H - 46, 6.5, '#86d1aa']];
    for (const [y, r, c] of tiers) {
      p.poly([[cx, y - r * 1.1], [cx + r, y + 3], [cx - r, y + 3]], c); p.ell(cx - r * .5, y + 2.5, r * .6, 3, c); p.ell(cx + r * .5, y + 2.5, r * .6, 3, c);
      p.poly([[cx, y - r * 1.1], [cx - r * .2, y - r * .2], [cx - r, y + 3]], 'rgba(255,255,255,.12)');
      snow(p, cx - 1, y - r * .45, r * .62, r * .34); p.disc(cx - r * .62, y + 3.2, 2, SN); p.disc(cx + r * .62, y + 3.2, 2, SN2);
    }
    p.disc(cx, 3.5, 2, SN);
  }));
}

export function treeRound(seed = 1, big = false) {
  return cached(key('round', seed, big), () => make(() => P.treeGreen(seed, big), (p, W, H) => {
    const cx = W / 2, r = rng(seed * 31 + 5), tw = big ? 8 : 6;
    p.rect(cx - tw / 2, H - 20, tw, 19, WOOD_D); p.rect(cx - tw / 2, H - 20, 2, 19, WOOD); p.ell(cx, H - 2, tw, 2, WOOD_D);
    const R = big ? 19 : 15, cy = H - 20 - R * .55;
    for (const [dx, dy, rr, c] of [[-R * .55, 3, R * .72, '#5ea585'], [R * .55, 3, R * .72, '#5ea585'], [0, -1, R * .9, '#6bb593'], [-R * .1, -R * .3, R * .62, '#7bc4a0']]) p.disc(cx + dx, cy + dy, rr, c);
    p.ell(cx - R * .3, cy - R * .5, R * .35, R * .22, 'rgba(255,255,255,.18)');
    snowCover(p, [[cx - R * .85, cy - R * .6], [cx + R * .85, cy - R * .6], [cx + R * .78, cy - R * .08], [cx - R * .78, cy - R * .08]], cy - R * .08, cx - R * .78, cx + R * .78, 3.4);
    snow(p, cx, cy - R * .78, R * .72, R * .34);
    for (let i = 0; i < 4; i++) p.disc(cx - R + r() * R * 2, cy + R * .45 + r() * 3, 1.4, i % 2 ? SN : '#ff9fb8');
    snow(p, cx, H - 2, tw * 1.3, 2);
  }));
}

export function cherryWinter(seed = 1, size = 'l') {
  return cached(key('cherry', seed, size), () => make(() => P.cherryTree(seed, size), (p, W, H) => {
    const big = size === 'l', cx = W / 2, tw = big ? 9 : 7;
    p.poly([[cx - tw / 2, H - 1], [cx + tw / 2, H - 1], [cx + tw * .3, H * .55], [cx - tw * .3, H * .55]], WOOD_D); p.rect(cx - tw / 2, H * .6, 2, H * .4 - 1, WOOD);
    p.line(cx, H * .58, cx - W * .3, H * .36, WOOD_D, 3); p.line(cx, H * .55, cx + W * .3, H * .34, WOOD_D, 3); p.line(cx, H * .5, cx, H * .22, WOOD_D, 3);
    const rr = rng(seed * 17 + 3), puffs = big ? 9 : 6;
    for (let i = 0; i < puffs; i++) {
      const a = i / puffs * Math.PI * 2, x = cx + Math.cos(a) * W * .28 * (.6 + rr() * .6), y = H * .34 + Math.sin(a) * H * .2 * (.7 + rr() * .5), R = (big ? 10 : 8) * (.8 + rr() * .4);
      p.disc(x, y + 1.5, R, '#f4a9c2'); p.disc(x, y, R * .92, i % 2 ? '#f9c3d6' : '#f6b4cb'); p.disc(x - R * .25, y - R * .28, R * .34, '#ffe0ea');
    }
    p.disc(cx, H * .3, big ? 11 : 8, '#f9c3d6'); p.disc(cx - 2, H * .27, big ? 5 : 4, '#ffe0ea');
    for (let i = 0; i < puffs; i++) { const a = i / puffs * Math.PI * 2, x = cx + Math.cos(a) * W * .26, y = H * .26 + Math.sin(a) * H * .16; snow(p, x, y - 3, big ? 6.5 : 5, 2.6); }
    snow(p, cx, H * .12 + 6, big ? 12 : 9, 4); snow(p, cx, H - 2, tw * 1.3, 2);
  }));
}

export function fenceH() {
  return cached('fenceH', () => make(() => P.fenceH(false), (p, W, H) => {
    p.rect(0, 12, W, 3, '#f3e3cc'); p.rect(0, 12, W, 1, '#fff6ea'); p.rect(0, 14, W, 1, '#d8c3a6');
    for (const x of [1, 6, 11]) { p.rect(x, 7, 4, 13, '#fff6e6'); p.ell(x + 2, 7, 2.2, 2.8, '#fff6e6'); p.rect(x + 3, 7, 1, 13, '#e3d1b8'); snow(p, x + 2, 5.6, 3, 1.7); }
    p.ell(8, H - 2, 8, 2.2, SN2); p.ell(7, H - 2.8, 6.5, 1.6, SN);
  }));
}
export function fenceV() {
  return cached('fenceV', () => make(() => P.fenceV(false), (p, W, H) => {
    p.rect(6, 2, 4, 14, '#fff6e6'); p.ell(8, 2.4, 2.2, 2.6, '#fff6e6'); p.rect(9, 2, 1, 14, '#e3d1b8');
    for (const y of [6, 12]) { p.rect(4, y, 8, 2, '#f3e3cc'); p.rect(4, y, 8, 1, '#fff6ea'); }
    snow(p, 8, 1.8, 3.4, 1.6); p.ell(8, H - 1.6, 5.5, 1.8, SN2); p.ell(7.6, H - 2.3, 4.5, 1.2, SN);
  }));
}

export function doghouse() {
  return cached('doghouse', () => make(P.doghouse, (p, W, H) => {
    p.rect(6, 19, 32, 19, '#e0aa74'); p.rect(6, 19, 32, 2, '#f0c796'); p.rect(34, 19, 4, 19, '#c4905c');
    for (const x of [14, 22, 30]) p.rect(x, 21, 1, 17, '#c4905c');
    p.ell(22, 30, 8.5, 9, '#4d3a3a'); p.rect(13.5, 30, 17, 8, '#4d3a3a'); p.ell(22, 36, 6, 2.6, '#ff9fb8'); p.rect(16, 36, 12, 2, '#ff9fb8');
    p.poly([[1, 21], [22, 3], [43, 21]], '#ec7a7a'); p.poly([[1, 21], [22, 3], [22, 21]], 'rgba(255,255,255,.14)'); p.rect(1, 20, 42, 2, '#b85a5a');
    snowCover(p, [[7, 14], [22, 3], [37, 14], [37, 15], [7, 15]], 14.5, 8, 37, 3.4); snow(p, 22, 5, 9, 3);
    p.disc(22, 11, 2.2, '#fff6e6'); p.disc(20.8, 10.4, .8, '#e8a0a0'); p.disc(23.2, 10.4, .8, '#e8a0a0'); p.disc(22, 12, .8, '#e8a0a0');
    snow(p, 22, H - 2, 18, 2);
  }));
}

export function mailbox() {
  return cached('mailbox', () => make(P.mailbox, (p, W, H) => {
    p.rect(7, 14, 3, 14, WOOD_D); p.rect(7, 14, 1, 14, WOOD);
    p.ell(8, 9.5, 7, 6, '#ee7f8e'); p.rect(1, 9, 14, 6, '#ee7f8e'); p.ell(8, 8, 5.5, 3.6, '#f7a0ab'); p.rect(1, 14, 14, 1, '#c05a68');
    p.rect(10, 1, 2, 7, '#ffd66a'); p.rect(10, 1, 4, 3, '#ffd66a'); p.rect(5, 12, 5, 1, '#fff0f0');
    snow(p, 8, 4.4, 6.5, 2.2); snow(p, 8, H - 2, 6, 1.8);
  }));
}

export function lamp() {
  return cached('lamp', () => make(P.lamp, (p, W, H) => {
    p.rect(6, 16, 3, 22, '#5a5170'); p.rect(6, 16, 1, 22, '#7a7192'); p.ell(7.5, 37, 5, 2.4, '#5a5170'); p.rect(5, 15, 5, 2, '#5a5170');
    p.ell(7.5, 10, 5.4, 6.2, '#fff0b0'); p.ell(7.5, 10.5, 4, 4.8, '#ffe07a'); p.ell(6.4, 8.6, 1.6, 2.2, '#fffbe0');
    p.rect(2, 3, 11, 2, '#5a5170'); p.ell(7.5, 3, 5.2, 2.4, '#5a5170'); p.rect(2, 15, 11, 1, '#5a5170');
    snow(p, 7.5, 2.4, 6, 2.4); snow(p, 7.5, H - 2, 5, 1.6);
  }));
}

function shrub(orig, id, flowers, spike = false) {
  return cached('shrub' + id, () => make(orig, (p, W, H) => {
    const cx = W / 2, r = rng(id.length * 53 + 7);
    p.ell(cx, H - 6.5, W * .46, H * .3, '#58a583'); p.ell(cx - W * .15, H - 9.5, W * .3, H * .24, '#68b594'); p.ell(cx + W * .18, H - 8.5, W * .26, H * .2, '#62ad8c');
    p.ell(cx - W * .15, H - 11, W * .16, H * .09, 'rgba(255,255,255,.2)');
    for (let i = 0; i < 6; i++) { const x = 4 + r() * (W - 8), y = H - 11 + r() * 6, c = flowers[i % flowers.length]; if (spike) { p.rect(x, y - 5, 2, 7, c); p.rect(x, y - 5, 2, 2, '#ffffff'); } else { p.disc(x, y, 2.4, c); p.disc(x - .6, y - .7, .9, '#ffffff'); } }
    snow(p, cx, H * .42, W * .36, H * .2); snow(p, cx - W * .22, H * .56, W * .18, H * .1); snow(p, cx, H - 2, W * .4, 2);
  }));
}
export const hydrangea = () => shrub(() => P.hydrangea(1), 'hy', ['#8fb6ff', '#b4a2ff', '#a9c6ff']);
export const lavender = () => shrub(() => P.lavender(1), 'la', ['#b99cf5', '#d0b8ff', '#a888ee'], true);
export const tulips = () => shrub(() => P.tulips(1), 'tu', ['#ff8fb5', '#ffd66a', '#ff9bbd']);
