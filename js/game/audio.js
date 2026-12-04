// 별빛 꼬리 마을의 배경음악·효과음. 외부 음원 없이 Web Audio로 코드가 직접 만든다(저작권·라이선스 문제 없음).
// 지역마다 음계·빠르기·악기가 다른 짧은 곡이 끝없이 이어지고, 지역을 옮기면 2초에 걸쳐 부드럽게 바뀐다.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const MAJ = [0, 4, 7, 12], MIN = [0, 3, 7, 12], SUS = [0, 5, 7, 12], MAJ7 = [0, 4, 7, 11];

// root: MIDI 번호, ch: 화음, 한 마디 = 4박
const TRACKS = {
  village: { bpm: 84, lead: 'triangle', pad: 'sine', dens: .55, oct: 12, prog: [[60, MAJ], [57, MIN], [65, MAJ], [67, MAJ]], scale: [0, 2, 4, 7, 9] },
  garden: { bpm: 76, lead: 'sine', pad: 'sine', dens: .5, oct: 12, prog: [[62, MAJ], [59, MIN], [67, MAJ], [64, MIN]], scale: [0, 2, 4, 7, 9] },
  forest: { bpm: 68, lead: 'sine', pad: 'triangle', dens: .42, oct: 12, prog: [[57, MIN], [65, MAJ], [60, MAJ], [64, MIN]], scale: [0, 3, 5, 7, 10] },
  mine: { bpm: 52, lead: 'sine', pad: 'sine', dens: .3, oct: 24, prog: [[57, MIN], [56, SUS], [53, MAJ7], [55, MIN]], scale: [0, 2, 3, 7, 8], bell: true },
  lake: { bpm: 60, lead: 'sine', pad: 'sine', dens: .4, oct: 12, prog: [[65, MAJ7], [62, MIN], [60, MAJ], [67, MAJ]], scale: [0, 2, 4, 7, 9], bell: true },
  farm: { bpm: 108, lead: 'triangle', pad: 'triangle', dens: .7, oct: 12, prog: [[67, MAJ], [60, MAJ], [62, MAJ], [64, MIN]], scale: [0, 2, 4, 7, 9] },
};
const ZONE_TRACK = { home: 'garden', plaza: 'village', forest: 'forest', mine: 'mine', lake: 'lake', farm: 'farm' };

let ctx = null, master = null, musicBus = null, sfxBus = null;
let cur = null; // { id, bus, t: track, beat, next }
let timer = 0, S = { music: true, vol: .5, sfx: true, sfxVol: .7 }, wantZone = null, running = false;

export function defaultAudio() { return { music: true, vol: .5, sfx: true, sfxVol: .7 }; }
export function sanitizeAudio(a) {
  const d = defaultAudio(), n = v => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null);
  return { music: !a || a.music !== false, vol: n(a && a.vol) ?? d.vol, sfx: !a || a.sfx !== false, sfxVol: n(a && a.sfxVol) ?? d.sfxVol };
}
export function getAudio() { return S; }
export function setAudio(next) { S = { ...S, ...next }; applyLevels(); if (S.music) kick(); else fadeOutCurrent(); }

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master);
  applyLevels(); return true;
}
function applyLevels() { if (!ctx) return; const t = ctx.currentTime; musicBus.gain.setTargetAtTime(S.music ? S.vol * .5 : 0, t, .08); sfxBus.gain.setTargetAtTime(S.sfx ? S.sfxVol : 0, t, .05); }

export function startAudio(save) {
  S = sanitizeAudio(save); if (!ensure()) return;
  applyLevels(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); running = true; if (S.music) kick();
}
export function resumeAudio() { if (ctx && running && ctx.state === 'suspended') ctx.resume().catch(() => {}); }
export function suspendAudio() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
export function stopAudio() {
  running = false; clearInterval(timer); timer = 0; fadeOutCurrent(); cur = null;
  if (ctx) { const c = ctx; ctx = null; master = musicBus = sfxBus = null; setTimeout(() => c.close().catch(() => {}), 800); }
}
export function setZone(zoneId) { wantZone = ZONE_TRACK[zoneId] || 'village'; if (ctx && S.music && running) kick(); }

function kick() {
  if (!ctx || !wantZone) return;
  if (!cur || cur.id !== wantZone) crossfadeTo(wantZone);
  if (!timer) timer = setInterval(schedule, 120);
}
function crossfadeTo(id) {
  const old = cur, bus = ctx.createGain(), t = ctx.currentTime;
  bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + 2); bus.connect(musicBus);
  if (old) { old.bus.gain.cancelScheduledValues(t); old.bus.gain.setValueAtTime(old.bus.gain.value, t); old.bus.gain.linearRampToValueAtTime(0, t + 2); const ob = old.bus; setTimeout(() => { try { ob.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 2600); }
  cur = { id, bus, t: TRACKS[id], bar: 0, step: 0, next: t + .15, seed: 7 + id.length * 13 };
}
function fadeOutCurrent() {
  if (!ctx || !cur) return; const t = ctx.currentTime, b = cur.bus;
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + .6);
  cur = null; clearInterval(timer); timer = 0;
}
const rnd = o => { o.seed = (o.seed * 1664525 + 1013904223) >>> 0; return o.seed / 4294967296; };

// 8분음표 단위로 앞서 예약한다(화면이 멈춰도 끊기지 않게 120ms마다 0.4초 앞까지)
function schedule() {
  if (!ctx || !cur || !S.music) return;
  const T = cur.t, eighth = 60 / T.bpm / 2;
  while (cur.next < ctx.currentTime + .4) {
    const [root, ch] = T.prog[cur.bar % T.prog.length], when = cur.next;
    if (cur.step === 0) { for (const iv of ch.slice(0, 3)) tone(root - 12 + iv, when, eighth * 8.2, T.pad, .09, cur.bus, .5); tone(root - 24, when, eighth * 3.5, 'sine', .12, cur.bus, .02); }
    if (cur.step % 2 === 0 && rnd(cur) < T.dens) {
      const pool = T.scale.map(s => root + T.oct + s - (rnd(cur) < .3 ? 12 : 0));
      const note = ch.length && rnd(cur) < .55 ? root + T.oct + ch[Math.floor(rnd(cur) * 3)] : pool[Math.floor(rnd(cur) * pool.length)];
      tone(note, when, eighth * (T.bell ? 4 : 1.8), T.bell ? 'sine' : T.lead, T.bell ? .13 : .1, cur.bus, .01);
    }
    cur.next += eighth; cur.step++; if (cur.step >= 8) { cur.step = 0; cur.bar++; }
  }
}
function tone(midi, when, dur, type, vol, bus, attack = .02) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = mtof(midi);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + Math.max(.005, attack)); g.gain.setTargetAtTime(0, when + dur * .55, dur * .22);
  o.connect(g); g.connect(bus); o.start(when); o.stop(when + dur + .5);
}

/* ---- 효과음 (음악과 따로 켜고 끈다) ---- */
const SFX = {
  tap: [[84, 0, .07]], coin: [[88, 0, .08], [95, .07, .16]], water: [[72, 0, .05], [76, .05, .05], [79, .1, .08]],
  till: [[52, 0, .09], [48, .06, .1]], sow: [[76, 0, .06], [72, .06, .08]], harvest: [[79, 0, .08], [84, .08, .08], [91, .16, .18]],
  fish: [[91, 0, .08], [96, .09, .2]], ok: [[79, 0, .08], [86, .09, .16]],
};
export function sfx(name) {
  if (!ctx || !S.sfx || !SFX[name]) return; const t0 = ctx.currentTime + .01;
  for (const [m, dt, d] of SFX[name]) tone(m, t0 + dt, d, name === 'till' ? 'triangle' : 'sine', .35, sfxBus, .004);
}
