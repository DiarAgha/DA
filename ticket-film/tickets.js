// Ticket artwork (2100×1000 design units). Sample listings only: no real events, venues or prices.
import { C, fit, word, small, sun, spring, pulse, lerp, seg, E } from './lib.js';
export const TW = 2100, TH = 1000, PERF = 1540;
const T = Math.PI * 2;
export const DESIGNS = {
  concert: { en: 'CONCERT', ku: 'کۆنسێرت', bg: C.P, ink: C.K, when: 'FRI 21:00', stub: C.R, stubInk: C.W },
  cinema: { en: 'CINEMA', ku: 'سینەما', bg: C.K, ink: C.Y, when: 'SAT 19:30', stub: C.R, stubInk: C.W },
  football: { en: 'FOOTBALL', ku: 'تۆپی پێ', bg: C.G, ink: C.W, when: 'SUN 18:00', stub: C.P, stubInk: C.K },
  theatre: { en: 'THEATRE', ku: 'شانۆ', bg: C.R, ink: C.W, when: 'THU 20:00', stub: C.K, stubInk: C.P },
  festival: { en: 'FESTIVAL', ku: 'فێستیڤاڵ', bg: C.Y, ink: C.K, when: 'ALL DAY', stub: C.G, stubInk: C.Y },
};
const ART = {
  concert(g, b) {            // sound rings pushed out by the kick
    const cx = 1130, cy = 380, k = pulse(b % 1, 4);
    for (let i = 7; i >= 0; i--) { g.fillStyle = i % 2 ? C.P : C.R; g.beginPath(); g.arc(cx, cy, 58 + i * (62 + 14 * k) + 10 * Math.sin(b * 3 - i), 0, T); g.fill(); }
    g.fillStyle = C.K; g.beginPath(); g.arc(cx, cy, 52 + 22 * k, 0, T); g.fill();
  },
  cinema(g, b) {             // projector beam sweeping, reel turning
    const a = Math.sin(b * 1.1) * .1; g.save(); g.translate(1230, 330); g.rotate(a);
    g.fillStyle = C.Y; g.beginPath(); g.moveTo(0, -20); g.lineTo(-1700, -560); g.lineTo(-1700, 330); g.lineTo(0, 20); g.fill(); g.restore();
    g.save(); g.translate(1250, 330); g.rotate(b * .8); g.fillStyle = C.R; g.beginPath(); g.arc(0, 0, 215, 0, T); g.fill(); g.fillStyle = C.K;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * T / 5) * 125, Math.sin(i * T / 5) * 125, 50, 0, T); g.fill(); } g.beginPath(); g.arc(0, 0, 26, 0, T); g.fill(); g.restore();
  },
  football(g, b) {           // pitch lines, ball crossing
    g.strokeStyle = '#2C8A69'; g.lineWidth = 14; g.strokeRect(70, 70, 1400, 860); g.beginPath(); g.moveTo(770, 70); g.lineTo(770, 930); g.stroke(); g.beginPath(); g.arc(770, 500, 190, 0, T); g.stroke();
    g.strokeRect(1210, 270, 260, 460); g.strokeRect(70, 270, 260, 460);
    const x = 1060 + 60 * Math.sin(b * 1.6), y = 330 - 40 * Math.abs(Math.cos(b * Math.PI)); g.save(); g.translate(x, y); g.rotate(b * 1.4);
    g.fillStyle = C.W; g.beginPath(); g.arc(0, 0, 180, 0, T); g.fill(); g.save(); g.clip(); g.fillStyle = C.K;
    const pent = (px, py, r, o) => { g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(px + r * Math.cos(o + i * T / 5), py + r * Math.sin(o + i * T / 5)); g.closePath(); g.fill(); };
    pent(0, 0, 66, -Math.PI / 2); g.strokeStyle = C.K; g.lineWidth = 12;
    for (let i = 0; i < 5; i++) { const o = -Math.PI / 2 + i * T / 5; pent(168 * Math.cos(o), 168 * Math.sin(o), 62, o + Math.PI); g.beginPath(); g.moveTo(60 * Math.cos(o), 60 * Math.sin(o)); g.lineTo(120 * Math.cos(o), 120 * Math.sin(o)); g.stroke(); } g.restore(); g.restore();
  },
  theatre(g, b) {            // curtain folds parting on a spotlight
    const open = .5 - .5 * Math.cos((b - 9.6) * 3); g.fillStyle = C.K; g.fillRect(0, 0, PERF, TH); g.fillStyle = C.Y; g.beginPath(); g.ellipse(770, 640, 420, 130, 0, 0, T); g.fill();
    g.beginPath(); g.moveTo(690, 0); g.lineTo(850, 0); g.lineTo(1190, 640); g.lineTo(350, 640); g.fill();
    for (let s of [-1, 1]) for (let i = 0; i < 6; i++) { const w = 128 - 26 * open, x = s < 0 ? i * w : PERF - (i + 1) * w; g.fillStyle = i % 2 ? '#C6230E' : C.R; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w + 1, 0); g.quadraticCurveTo(x + w + s * -14, 500, x + w + 1, 1000); g.lineTo(x, 1000); g.quadraticCurveTo(x + s * -14, 500, x, 0); g.fill(); }
  },
  festival(g, b) { sun(g, 1090, 390, 520 + 24 * pulse(b % 1, 4), C.R, { rot: b * .12, inner: .46 }); },
};
export function drawTicket(g, name, b = 0) {
  const d = DESIGNS[name]; g.save(); g.fillStyle = d.bg; g.fillRect(0, 0, TW, TH);
  g.save(); g.beginPath(); g.rect(0, 0, PERF, TH); g.clip(); ART[name](g, b);
  const plate = name === 'theatre' ? C.W : d.ink;
  fit(g, d.en, 90, 690, 1360, 220, plate); g.restore();
  const w = (() => { g.font = '118px KU'; return g.measureText(d.ku).width; })();
  g.fillStyle = d.stub; g.beginPath(); g.roundRect(90, 90, w + 90, 170, 85); g.fill(); small(g, d.ku, 90 + w + 45, 212, 118, d.stubInk, { fam: 'KU', align: 'right' });
  stub(g, d.stub, d.stubInk, d.when.split(' ')); g.restore();
}
function perf(g, color) { g.fillStyle = color; for (let y = 95; y < 940; y += 45) { g.beginPath(); g.arc(PERF, y, 9, 0, T); g.fill(); } }
function stub(g, bg, ink, [a, z]) {
  g.fillStyle = bg; g.fillRect(PERF, 0, TW - PERF, TH); fit(g, a, 1630, 110, 380, 270, ink); fit(g, z, 1630, 430, 380, 150, ink);
  for (let i = 0, x = 1630; x < 2006; i++) { const w = 6 + (i * 37 % 5) * 5; g.fillStyle = ink; g.fillRect(x, 690, Math.min(w, 2010 - x), 200); x += w + 8 + (i * 53 % 3) * 5; } perf(g, ink);
}
// Opening: three words fight for the frame, each arrival squeezes the others
export function drawTonight(g, b) {
  g.fillStyle = C.Y; g.fillRect(0, 0, TW, TH); const X = 90, W = 1360, top = 142, H = 716, gap = 26;
  const s1 = spring(b - .92, 1.5, 6), s2 = spring(b - 1.92, 1.5, 6), hit = .05 * pulse(b - 2.95, 7) * Math.sin((b - 2.95) * 20);
  const a0 = 1, a1 = s1 * 1, a2 = s2 * 1.15 + hit, sum = a0 + a1 + a2, n = seg(a1, 0, .2) + seg(a2, 0, .2), u = (H - gap * n);
  const h0 = u * a0 / sum, h1 = u * a1 / sum, h2 = u * a2 / sum, in0 = E.expo(seg(b, -.25, .5));
  let y = top; fit(g, "WHAT’S", X, y + (1 - in0) * h0, W, h0 * in0, C.K); y += h0 + gap * seg(a1, 0, .2);
  const wOn = lerp(W, 640, seg(s1, .0, 1) * E.io(seg(b, 1.3, 2.1))); fit(g, 'ON', X, y, wOn, h1, C.R);
  if (b > 1.3) { const p = E.back(seg(b, 1.6, 2.4)); const r = Math.min(h1, 640) * .5; if (p > 0 && wOn < 900) { g.save(); g.beginPath(); g.rect(X + wOn + 30, y, W - wOn - 30, h1); g.clip(); const bars = 13; for (let i = 0; i < bars; i++) { const bw = (W - wOn - 40) / bars, hh = h1 * p * (.3 + .7 * Math.abs(Math.sin(b * 4.2 + i * 1.1))); g.fillStyle = C.K; g.fillRect(X + wOn + 40 + i * bw, y + (h1 - hh), bw * .62, hh); } g.restore(); } }
  y += h1 + gap * seg(a2, 0, .2); fit(g, 'TONIGHT?', X, y, W, h2, C.K);
  stub(g, C.K, C.Y, ['ADMIT', 'ONE']);
}
export function drawPass(g, b, qr, on) {                          // concert ticket with seat + live QR
  drawTicket(g, 'concert', b); g.fillStyle = C.W; g.fillRect(PERF + 14, 0, 700, TH); const n = qr.length, cell = 430 / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr[r][c]) { const d = Math.hypot(r - n / 2, c - n / 2) / n, p = E.back(seg(on, d * 1.1, d * 1.1 + .35)); if (p <= 0) continue; g.fillStyle = C.K; const s = cell * p * (p >= 1 ? 1.03 : 1); g.fillRect(1615 + (c + .5) * cell - s / 2, 110 + (r + .5) * cell - s / 2, s, s); }
  fit(g, 'F12', 1615, 640, 430, 250, C.K); perf(g, C.K);
}
