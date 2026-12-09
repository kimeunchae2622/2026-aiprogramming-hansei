// 겨울·크리스마스 모습 (기존 그림을 눈 색으로 바꾸는 "시각 프리셋"). 세계 배치·충돌·상호작용은 그대로 둔다.
export const WINTER = true;
const SNOW = [238, 245, 252];
const mixc = (a, b, t) => a + (b - a) * t;
function recolor(cv, fn) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { if (d[i + 3] < 8) continue; fn(d, i, x, y, w, h); }
  g.putImageData(img, 0, 0);
}
const toSnow = (d, i, t, k = 1) => { for (let c = 0; c < 3; c++) d[i + c] = mixc(d[i + c], SNOW[c] * k, t); };

// 땅: 풀밭 → 눈밭(질감은 남김), 돌길은 살짝 눈 덮임, 물은 그대로
export function winterGround(cv) {
  recolor(cv, (d, i) => {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (g > r + 8 && g > b + 8) toSnow(d, i, .8, Math.min(1.03, .8 + (g - 110) / 420));
    else if (r > b + 18 && r > 140) toSnow(d, i, .28);
  });
}
const seen = new WeakSet();
// 나무·덤불·지붕 등 물체: 초록은 눈 쌓인 느낌으로, 큰 건물의 붉은 지붕은 눈 지붕으로
export function winterSprite(spr, kind) {
  if (!spr || !spr.cv || seen.has(spr.cv)) return; seen.add(spr.cv);
  const roofKind = kind === 'house' || kind === 'shop' || kind === 'windmill';
  recolor(spr.cv, (d, i, x, y, w, h) => {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (g > r + 10 && g > b + 10) toSnow(d, i, g > 150 ? .58 : .4);
    else if (r > g + 45 && b > g + 5 && kind === 'tree') toSnow(d, i, .72); // 벚나무 꽃 → 눈꽃
    else if (roofKind && y < h * .56 && r > g + 38 && r > b + 30) toSnow(d, i, .82, .92 + (r - 150) / 900);
  });
}
export function winterizeWorld(world) {
  winterGround(world.ground);
  for (const o of world.objects) { if (o.spr.custom) continue; winterSprite(o.spr, o.kind); if (o.frames) for (const f of o.frames) winterSprite(f, o.kind); }
  for (const s of world.spots) if (s.sprites) for (const sp of Object.values(s.sprites)) winterSprite(sp, 'spot');
}

// 눈송이: 화면 크기에 맞춰 개수를 제한(모바일 성능). 실내에서는 그리지 않는다.
export const MAX_FLAKES = 70;
export function makeFlakes() { return Array.from({ length: MAX_FLAKES }, (_, i) => ({ x: ((i * 37) % 100) / 100, y: ((i * 53) % 100) / 100, v: .035 + ((i * 17) % 10) / 400, s: i % 5 === 0 ? 2 : 1, ph: i * 1.7 })); }
export function stepFlakes(fl, dt) { for (const f of fl) { f.y += f.v * dt * 3; f.x += Math.sin(f.ph + f.y * 9) * dt * .02; if (f.y > 1.02) { f.y = -.02; f.x = (f.x * 7.3 + .13) % 1; } if (f.x < 0) f.x += 1; if (f.x > 1) f.x -= 1; } }
