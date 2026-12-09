// 배경 그림을 "도트가 두드러지지 않는 부드러운 일러스트"처럼 보이게 다듬는다.
// (캐릭터·반려동물은 건드리지 않고 또렷한 도트 그대로 둔다.) 그림의 위치·크기·충돌은 바꾸지 않고 안쪽 픽셀 이미지만 바꾼다.
const done = new WeakSet();
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// 2배로 부드럽게 키운 뒤, 살짝 번지게(작게 줄였다 다시 키움) 섞어 가장자리를 둥글게 만든다
export function softCanvas(src, k = 2, mix = .55) {
  const w = src.width, h = src.height, hi = mkCanvas(w * k, h * k), g = hi.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w * k, h * k);
  const half = mkCanvas(w, h), gh = half.getContext('2d'); gh.imageSmoothingEnabled = true; gh.drawImage(hi, 0, 0, w, h);
  const blur = mkCanvas(w * k, h * k), gb = blur.getContext('2d'); gb.imageSmoothingEnabled = true; gb.drawImage(half, 0, 0, w * k, h * k);
  // 흐린 층 위에 또렷한 층을 얹어 윤곽은 남기고 계단은 지운다
  const out = mkCanvas(w * k, h * k), go = out.getContext('2d'); go.imageSmoothingEnabled = true;
  go.globalAlpha = .35; go.drawImage(blur, 0, 0); go.globalAlpha = 1; go.drawImage(hi, 0, 0); // 윤곽은 또렷하게, 계단만 부드럽게
  return out;
}
export function softSprite(spr, k = 2) {
  if (!spr || !spr.cv || done.has(spr.cv)) return spr;
  const out = softCanvas(spr.cv, k); done.add(out); spr.cv = out; return spr;
}
// 땅: 도트 무늬를 녹이고 아주 낮은 주파수의 명암(빛 번짐)을 얹는다
export function softGround(cv, blurPx = 1.1) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, tmp = mkCanvas(w, h), gt = tmp.getContext('2d');
  gt.drawImage(cv, 0, 0);
  const small = mkCanvas(w / 2, h / 2), gs = small.getContext('2d'); gs.imageSmoothingEnabled = true; gs.drawImage(tmp, 0, 0, w / 2, h / 2);
  g.imageSmoothingEnabled = true; g.globalAlpha = .16; g.drawImage(small, 0, 0, w, h); g.globalAlpha = 1;
  // 따뜻한 빛과 서늘한 그늘이 번갈아 나타나는 큰 얼룩
  for (let i = 0; i < 70; i++) {
    const x = ((i * 7919) % 997) / 997 * w, y = ((i * 6007) % 991) / 991 * h, r = 90 + (i * 37) % 140, warm = i % 2 === 0;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, warm ? 'rgba(255,240,215,.05)' : 'rgba(150,170,215,.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
export function softWorld(world, keep = []) {
  const g = world.ground.getContext('2d'), saved = keep.map(k => g.getImageData(k.x, k.y, k.w, k.h));
  softGround(world.ground, world.indoor ? .8 : 1.1);
  keep.forEach((k, i) => g.putImageData(saved[i], k.x, k.y)); // 지정한 구역은 처리 전 그대로
  for (const o of world.objects) { if (o.spr.custom) continue; softSprite(o.spr); if (o.frames) for (const f of o.frames) softSprite(f); }
  for (const s of world.spots) if (s.sprites) for (const sp of Object.values(s.sprites)) softSprite(sp);
}
