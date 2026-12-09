// 별빛 꼬리 마을의 배경음악·효과음. 외부 음원 파일 없이, 직접 작곡한 곡을 어쿠스틱 악기 소리(피아노·기타·마림바·플루트·현악·가벼운 타악기)로
// 실행 중에 합성해 들려 준다. 따뜻한 잔향(리버브)을 얹고, 지역마다 곡이 다르며 끝없이 이어진다.
// 모두 새로 만든 원곡이다(다른 게임의 선율·음원을 쓰지 않음) → 라이선스 문제 없음.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = { maj: [0, 4, 7], min: [0, 3, 7], sus: [0, 5, 7], maj7: [0, 4, 7, 11] };

// 선율 표기: "음높이(MIDI):박자" 를 마디마다 이어 쓴다(0은 쉼표). 한 마디 = 4박, 8마디가 한 바퀴.
const parse = bars => bars.map(b => { let t = 0; return b.trim().split(/\s+/).map(tok => { const [n, d] = tok.split(':').map(Number); const e = [t, n, d]; t += d; return e; }); });
const TRACKS = {
  village: { bpm: 96, mel: 'piano', comp: 'guitar', perc: 'shaker', strings: false, bass: [[48, 'maj'], [45, 'min'], [41, 'maj'], [43, 'maj'], [48, 'maj'], [45, 'min'], [38, 'min'], [43, 'sus']],
    melody: parse(['76:1.5 74:.5 72:1 76:1', '81:1.5 79:.5 76:2', '77:1.5 76:.5 74:1 72:1', '74:2 71:1 67:1', '72:1 76:1 79:1.5 76:.5', '81:1 79:1 76:1 72:1', '74:1.5 77:.5 81:1 77:1', '79:2.5 0:1.5']) },
  garden: { bpm: 80, mel: 'marimba', comp: 'guitar', perc: null, strings: true, bass: [[43, 'maj'], [40, 'min'], [48, 'maj'], [38, 'maj'], [43, 'maj'], [40, 'min'], [48, 'maj'], [38, 'sus']],
    melody: parse(['79:1 83:1 86:2', '84:1.5 83:.5 79:2', '84:1 83:1 79:1 76:1', '78:2 74:1 78:1', '79:1 83:1 86:1.5 83:.5', '88:1.5 86:.5 83:2', '84:1 88:1 84:1 79:1', '78:2.5 0:1.5']) },
  forest: { bpm: 70, mel: 'flute', comp: 'harp', perc: null, strings: true, amb: 'forest', bass: [[38, 'min'], [36, 'maj'], [34, 'maj'], [33, 'min'], [38, 'min'], [36, 'maj'], [34, 'maj'], [33, 'sus']],
    melody: parse(['74:2 77:1 76:1', '72:2 76:2', '74:1.5 70:.5 74:2', '73:3 0:1', '69:1 74:1 77:2', '79:1 77:1 76:2', '74:2 70:1 72:1', '74:3 0:1']) },
  lake: { bpm: 66, mel: 'piano', comp: 'guitar', perc: null, strings: true, amb: 'lake', bass: [[41, 'maj'], [38, 'min'], [34, 'maj'], [36, 'maj'], [41, 'maj'], [38, 'min'], [34, 'maj'], [36, 'sus']],
    melody: parse(['81:2 77:1 79:1', '74:3 72:1', '77:1.5 79:.5 82:2', '79:2 76:1 72:1', '81:1 84:1 81:1 77:1', '74:2 77:2', '82:1.5 81:.5 79:1 77:1', '77:3 0:1']) },
  mine: { bpm: 56, mel: 'marimba', comp: 'harp', perc: null, strings: true, amb: 'cave', bass: [[33, 'min'], [29, 'maj'], [26, 'min'], [28, 'maj'], [33, 'min'], [29, 'maj'], [26, 'min'], [28, 'sus']],
    melody: parse(['81:1 0:3', '76:1.5 0:2.5', '79:1 77:1 0:2', '76:2 0:2', '72:1 76:1 0:2', '74:1.5 0:2.5', '77:1 76:1 72:1 0:1', '69:3 0:1']) },
  farm: { bpm: 112, mel: 'marimba', comp: 'strum', perc: 'wood', strings: false, bass: [[43, 'maj'], [48, 'maj'], [43, 'maj'], [50, 'maj'], [43, 'maj'], [48, 'maj'], [50, 'maj'], [43, 'maj']],
    melody: parse(['83:.5 86:.5 83:.5 79:.5 83:1 86:1', '84:.5 88:.5 84:.5 79:.5 84:2', '83:.5 86:.5 83:.5 79:.5 83:1 79:1', '81:.5 83:.5 86:.5 83:.5 81:2', '79:.5 83:.5 86:.5 91:.5 90:1 86:1', '88:.5 84:.5 79:.5 84:.5 88:2', '86:.5 83:.5 79:.5 83:.5 86:1 90:1', '91:2 0:2']) },
  house: { bpm: 72, mel: 'piano', comp: 'piano', perc: null, strings: true, bass: [[36, 'maj'], [33, 'min'], [41, 'maj'], [43, 'maj'], [36, 'maj'], [33, 'min'], [41, 'maj'], [43, 'sus']],
    melody: parse(['79:2 76:1 72:1', '76:2 74:1 72:1', '77:2 76:1 74:1', '74:3 0:1', '79:1.5 81:.5 79:1 76:1', '81:2 79:1 76:1', '77:1 79:1 77:1 74:1', '72:3 0:1']) },
};
const ZONE_TRACK = { home: 'garden', plaza: 'village', forest: 'forest', mine: 'mine', lake: 'lake', farm: 'farm', house: 'house' };

let ctx = null, master = null, musicBus = null, sfxBus = null, verb = null, noiseBuf = null;
let cur = null, timer = 0, S = { music: true, vol: .5, sfx: true, sfxVol: .7 }, wantZone = null, running = false;
const pluckCache = new Map();

export function defaultAudio() { return { music: true, vol: .5, sfx: true, sfxVol: .7 }; }
export function sanitizeAudio(a) {
  const d = defaultAudio(), n = v => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null);
  return { music: !a || a.music !== false, vol: n(a && a.vol) ?? d.vol, sfx: !a || a.sfx !== false, sfxVol: n(a && a.sfxVol) ?? d.sfxVol };
}
export function getAudio() { return S; }
export function setAudio(next) { S = { ...S, ...next }; applyLevels(); if (S.music) kick(); else fadeOutCurrent(); }

function buildGraph(c) {
  master = c.createGain(); master.connect(c.destination);
  musicBus = c.createGain(); sfxBus = c.createGain(); musicBus.connect(master); sfxBus.connect(master);
  // 부드러운 공간감: 1.8초짜리 잔향
  const len = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let s = 12345 + ch * 777; for (let i = 0; i < len; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = ((s / 4294967296) * 2 - 1) * Math.pow(1 - i / len, 2.6); } }
  verb = c.createConvolver(); verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .55; verb.connect(vg); vg.connect(musicBus);
  const nl = c.sampleRate * 2; noiseBuf = c.createBuffer(1, nl, c.sampleRate); const nd = noiseBuf.getChannelData(0); let q = 99; for (let i = 0; i < nl; i++) { q = (q * 1664525 + 1013904223) >>> 0; nd[i] = (q / 4294967296) * 2 - 1; }
}
function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC(); buildGraph(ctx); applyLevels(); return true;
}
function applyLevels() { if (!ctx) return; const t = ctx.currentTime; musicBus.gain.setTargetAtTime(S.music ? S.vol * .9 : 0, t, .08); sfxBus.gain.setTargetAtTime(S.sfx ? S.sfxVol : 0, t, .05); }

export function startAudio(save) { S = sanitizeAudio(save); if (!ensure()) return; applyLevels(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); running = true; if (S.music) kick(); }
export function resumeAudio() { if (ctx && running && ctx.state === 'suspended') ctx.resume().catch(() => {}); }
export function suspendAudio() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
// 소리를 즉시·완전히 끈다: 출력 연결을 끊고 멈춘 뒤 닫는다 (페이드나 지연 없이)
export function stopAudio() {
  running = false; clearInterval(timer); timer = 0; cur = null;
  if (ctx) {
    const c = ctx, m = master; ctx = null; master = musicBus = sfxBus = verb = null;
    try { m.gain.cancelScheduledValues(0); m.gain.value = 0; m.disconnect(); } catch (e) { /* 무시 */ }
    try { c.suspend().catch(() => {}); } catch (e) { /* 무시 */ }
    try { c.close().catch(() => {}); } catch (e) { /* 무시 */ }
  }
}
// 안전장치: 마을이 열려 있지 않은데 소리 장치가 살아 있으면 2초 안에 끈다. 화면을 떠날 때도 멈춘다
let guard = null;
export function setAudioGuard(fn) { guard = fn; }
setInterval(() => { if (ctx && guard && !guard()) stopAudio(); }, 2000);
window.addEventListener('pagehide', () => { if (ctx) suspendAudio(); });
export function setZone(zoneId) { wantZone = ZONE_TRACK[zoneId] || 'village'; if (ctx && S.music && running) kick(); }

function kick() {
  if (!ctx || !wantZone) return;
  if (!cur || cur.id !== wantZone) crossfadeTo(wantZone);
  if (!timer) timer = setInterval(schedule, 150);
}
function crossfadeTo(id) {
  const old = cur, bus = ctx.createGain(), t = ctx.currentTime;
  bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + 2.2); bus.connect(musicBus); bus.connect(verb);
  if (old) { old.bus.gain.cancelScheduledValues(t); old.bus.gain.setValueAtTime(old.bus.gain.value, t); old.bus.gain.linearRampToValueAtTime(0, t + 2.2); const ob = old.bus; setTimeout(() => { try { ob.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 5200); }
  cur = { id, bus, t: TRACKS[id], bar: 0, next: t + .2, seed: 11 + id.length * 17, ambNext: t + 1 };
}
function fadeOutCurrent() {
  if (!ctx || !cur) return; const t = ctx.currentTime, b = cur.bus;
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + .6);
  cur = null; clearInterval(timer); timer = 0;
}
const rnd = o => { o.seed = (o.seed * 1664525 + 1013904223) >>> 0; return o.seed / 4294967296; };

/* ---------- 악기 (모두 out 으로 보낸다) ---------- */
function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel); }
function osc(type, f, t, dur, out, peak, a = .005, rel = .2, det = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
  env(g, t, a, peak, dur * .3, rel); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + rel * 6 + .1);
}
function lp(out, hz) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; f.Q.value = .4; f.connect(out); return f; }
function piano(m, t, dur, v, out) { // 부드러운 피아노: 배음 몇 개가 빨리 줄어든다
  const f = mtof(m), to = lp(out, 2600 + m * 8), r = Math.max(.25, .9 - (m - 40) * .008);
  [[1, 1, 'triangle'], [2, .38, 'sine'], [3, .16, 'sine'], [4, .07, 'sine']].forEach(([k, a, ty], i) => osc(ty, f * k, t, dur * .5, to, v * a * .5, .004, r / (1 + i * .55)));
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(f * 3, 3000); const g = ctx.createGain(); env(g, t, .002, v * .05, .004, .02); n.connect(bp); bp.connect(g); g.connect(to); n.start(t, 0, .1);
}
function pluckBuf(m) { // 어쿠스틱 기타 줄 튕김(카플러스-스트롱)
  const sr = ctx.sampleRate, key = m + '@' + sr; if (pluckCache.has(key)) return pluckCache.get(key);
  const f = mtof(m), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 1.6), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
  let s = m * 31 + 7; for (let i = 0; i < N; i++) { s = (s * 1664525 + 1013904223) >>> 0; ring[i] = (s / 4294967296) * 2 - 1; }
  for (let i = 0, p = 0; i < len; i++) { const nx = (p + 1) % N; d[i] = ring[p]; ring[p] = (ring[p] + ring[nx]) * .4985; p = nx; }
  pluckCache.set(key, buf); return buf;
}
function guitar(m, t, v, out) { const b = ctx.createBufferSource(); b.buffer = pluckBuf(m); const g = ctx.createGain(); g.gain.value = v * .9; const f = lp(out, 2400); b.connect(g); g.connect(f); b.start(t); }
function marimba(m, t, v, out) { const f = mtof(m); osc('sine', f, t, .25, out, v * .9, .002, .12); osc('sine', f * 4, t, .1, out, v * .22, .002, .03); osc('sine', f * 10, t, .05, out, v * .05, .001, .015); }
function flute(m, t, dur, v, out) {
  const f = mtof(m), o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5; lg.gain.value = f * .004; lfo.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .75, t + .12); g.gain.setTargetAtTime(0, t + dur * .75, .12);
  const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = .06; o2.connect(g2); g2.connect(g);
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2; const ng = ctx.createGain(); ng.gain.value = .05; n.connect(bp); bp.connect(ng); ng.connect(g);
  o.connect(g); g.connect(out); o.start(t); o2.start(t); lfo.start(t); n.start(t); const e = t + dur + 1; o.stop(e); o2.stop(e); lfo.stop(e); n.stop(e);
}
function strings(m, t, dur, v, out) { const to = lp(out, 900); [-7, 7].forEach(d => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .12, t + dur * .35); g.gain.setTargetAtTime(0, t + dur * .8, .5); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + 3); }); }
function shaker(t, v, out) { const n = ctx.createBufferSource(); n.buffer = noiseBuf; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; const g = ctx.createGain(); env(g, t, .004, v * .1, .01, .03); n.connect(hp); hp.connect(g); g.connect(out); n.start(t, Math.random(), .15); }
function wood(t, v, out) { osc('sine', 900, t, .04, out, v * .22, .001, .018); osc('sine', 1350, t, .03, out, v * .1, .001, .012); }
function bird(t, out, o) { const f0 = 2400 + rnd(o) * 1200, a = ctx.createOscillator(), g = ctx.createGain(); a.type = 'sine'; a.frequency.setValueAtTime(f0, t); a.frequency.exponentialRampToValueAtTime(f0 * 1.35, t + .09); a.frequency.exponentialRampToValueAtTime(f0 * .95, t + .18); env(g, t, .02, .035, .06, .05); a.connect(g); g.connect(out); a.start(t); a.stop(t + .5); }
function drip(t, out, o) { const f = 1300 + rnd(o) * 900, a = ctx.createOscillator(), g = ctx.createGain(); a.type = 'sine'; a.frequency.setValueAtTime(f * 1.5, t); a.frequency.exponentialRampToValueAtTime(f, t + .06); env(g, t, .004, .07, .02, .09); a.connect(g); g.connect(out); a.start(t); a.stop(t + .6); }
function wind(t, dur, out, hz) { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hz; bp.Q.value = .6; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.02, t + dur * .5); g.gain.linearRampToValueAtTime(0, t + dur); n.connect(bp); bp.connect(g); g.connect(out); n.start(t); n.stop(t + dur + .1); }

// 한 마디씩 앞서 예약한다(화면이 멈춰도 끊기지 않게, 0.4초 앞까지 보고 다음 마디를 채운다)
function schedule() {
  if (!ctx || !cur || !S.music) return;
  while (cur.next < ctx.currentTime + .6) playBar(cur, cur.next);
}
function playBar(c, t0) {
  const T = c.t, beat = 60 / T.bpm, bi = c.bar % 8, [bass, ty] = T.bass[bi], tones = CH[ty].map(x => bass + 12 + x), out = c.bus;
  // 선율
  for (const [b, n, d] of T.melody[bi]) { if (!n) continue; const t = t0 + b * beat + (T.mel === 'piano' ? 0 : 0), dur = d * beat; if (T.mel === 'piano') piano(n, t, dur, .34, out); else if (T.mel === 'marimba') marimba(n, t, .36, out); else if (T.mel === 'flute') flute(n, t, dur, .3, out); else guitar(n, t, .5, out); }
  // 반주
  if (T.comp === 'guitar') for (let i = 0; i < 8; i++) guitar([tones[0] - 12 + 12, tones[1], tones[2], tones[1], tones[2] + 0, tones[1], tones[2], tones[1]][i] - (i === 0 ? 12 : 0), t0 + i * beat * .5, i === 0 ? .42 : .26, out);
  else if (T.comp === 'harp') for (let i = 0; i < 6; i++) guitar(tones[i % 3] + (i > 2 ? 12 : 0) - 12, t0 + i * beat * (4 / 6), .24, out);
  else if (T.comp === 'piano') for (let i = 0; i < 4; i++) { piano(tones[i % 3] - 12 + (i === 3 ? 12 : 0), t0 + i * beat, beat * 1.5, .17, out); }
  else if (T.comp === 'strum') for (let i = 0; i < 4; i++) { if (i % 2 === 0) guitar(bass, t0 + i * beat, .42, out); else tones.forEach((m, k) => guitar(m, t0 + i * beat + k * .012, .2, out)); }
  // 현악 (길게 깔리는 소리)
  if (T.strings) tones.slice(0, 3).forEach(m => strings(m - 12, t0, beat * 4.2, .5, out));
  // 가벼운 타악기
  if (T.perc === 'shaker') for (let i = 0; i < 8; i++) shaker(t0 + i * beat * .5, i % 2 ? .6 : 1, out);
  if (T.perc === 'wood') { for (let i = 1; i < 4; i += 2) wood(t0 + i * beat, 1, out); for (let i = 0; i < 8; i++) shaker(t0 + i * beat * .5, i % 2 ? .5 : .8, out); }
  // 자연 소리
  if (T.amb === 'forest') { wind(t0, beat * 4, out, 700); if (rnd(c) < .6) bird(t0 + rnd(c) * beat * 3, out, c); if (rnd(c) < .3) bird(t0 + rnd(c) * beat * 3, out, c); }
  if (T.amb === 'lake') wind(t0, beat * 4, out, 380);
  if (T.amb === 'cave') { wind(t0, beat * 4, out, 240); if (rnd(c) < .75) drip(t0 + rnd(c) * beat * 3.5, out, c); if (rnd(c) < .4) drip(t0 + rnd(c) * beat * 3.5, out, c); }
  c.next = t0 + beat * 4; c.bar++;
}

/* ---- 효과음 (음악과 따로 켜고 끈다) ---- */
const SFX = {
  tap: [[84, 0, .07]], coin: [[88, 0, .08], [95, .07, .16]], water: [[72, 0, .05], [76, .05, .05], [79, .1, .08]],
  till: [[52, 0, .09], [48, .06, .1]], sow: [[76, 0, .06], [72, .06, .08]], harvest: [[79, 0, .08], [84, .08, .08], [91, .16, .18]],
  fish: [[91, 0, .08], [96, .09, .2]], pick: [[100, 0, .035], [88, .012, .09]], mined: [[79, 0, .08], [86, .08, .08], [91, .16, .2]], ok: [[79, 0, .08], [86, .09, .16]],
};
export function sfx(name) {
  if (!ctx || !S.sfx || !SFX[name]) return; const t0 = ctx.currentTime + .01;
  for (const [m, dt, d] of SFX[name]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = name === 'till' ? 'triangle' : 'sine'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0, t0 + dt); g.gain.linearRampToValueAtTime(.35, t0 + dt + .004); g.gain.setTargetAtTime(0, t0 + dt + d * .55, d * .22); o.connect(g); g.connect(sfxBus); o.start(t0 + dt); o.stop(t0 + dt + d + .5); }
}

// 시험용: 소리 없이(오프라인) 곡을 그려 보고 크기·끊김·밝기를 잰다
export async function __renderTrack(id, bars = 16) {
  const T = TRACKS[id], sr = 22050, dur = bars * 4 * 60 / T.bpm + 3, oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
  const keep = { ctx, master, musicBus, sfxBus, verb, noiseBuf };
  ctx = oc; buildGraph(oc); musicBus.gain.value = .45; const bus = oc.createGain(); bus.connect(musicBus); bus.connect(verb);
  const c = { id, bus, t: T, bar: 0, next: .1, seed: 11 + id.length * 17 };
  for (let i = 0; i < bars; i++) playBar(c, c.next);
  const buf = await oc.startRendering(); ({ ctx, master, musicBus, sfxBus, verb, noiseBuf } = keep); pluckCache.clear();
  const d = buf.getChannelData(0); let peak = 0, sum = 0, zc = 0; const seg = Math.floor(sr * .05);
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; if (i && (d[i] >= 0) !== (d[i - 1] >= 0)) zc++; }
  const barLen = Math.floor(sr * 4 * 60 / T.bpm), loopStart = Math.floor(sr * .1), rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
  const midBars = Math.floor(sr * (bars * 4 * 60 / T.bpm)), tailWin = rms(midBars - seg + loopStart, midBars + loopStart), headWin = rms(loopStart + barLen * 8, loopStart + barLen * 8 + seg);
  return { id, seconds: +(d.length / sr).toFixed(1), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(3), zcrHz: Math.round(zc / (d.length / sr) / 2), loopSeamRms: [+tailWin.toFixed(3), +headWin.toFixed(3)] };
}
