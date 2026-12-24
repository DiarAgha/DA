// Ticket artwork (2100×1000). Photos, wording and colours come from ticket.krd.
import { C, IMG, txt, width, sizeFor, mark, badge, cover, spring, pulse, lerp, seg, clamp, E } from './lib.js';
export const TW = 2100, TH = 1000, PERF = 1540;
const T = Math.PI * 2;
export const DESIGNS = {
  concerts: { en: 'Concerts', ku: 'کۆنسێرتەکان', im: 'hero2', crop: [76, 0, 928], stub: C.P, ink: '#FFFFFF' },
  stars: { en: 'Global stars', ku: 'ئەستێرە جیهانییەکان', im: 'hero1', crop: [330, 270, 620], stub: C.U, ink: '#FFFFFF' },
  legends: { en: 'Local legends', ku: 'ئەفسانە ناوخۆییەکان', im: 'hero1', crop: [545, 105, 720], stub: C.T, ink: C.P },
  stage: { en: 'One stage', ku: 'یەک شانۆ', im: 'hero2', crop: [255, 330, 570], stub: C.P, ink: '#FFFFFF' },
  weekend: { en: 'Every weekend', ku: 'هەموو کۆتایی هەفتەیەک', stub: C.U, ink: '#FFFFFF' },
};
function perf(g, color) { g.fillStyle = color; for (let y = 95; y < 940; y += 45) { g.beginPath(); g.arc(PERF, y, 9, 0, T); g.fill(); } }
function bars(g, ink, y, h) { g.fillStyle = ink; for (let i = 0, x = 1630; x < 2006; i++) { const w = 6 + (i * 37 % 5) * 5; g.fillRect(x, y, Math.min(w, 2010 - x), h); x += w + 8 + (i * 53 % 3) * 5; } }
function stub(g, d) { g.fillStyle = d.stub; g.fillRect(PERF, 0, TW - PERF, TH); mark(g, 1820, 270, 330, d.ink); txt(g, 'Avenue Theatre', 1820, 530, 52, d.ink, { f: 'DM', w: 700, align: 'center' }); txt(g, 'Erbil · هەولێر'.split(' · ')[0], 1820, 596, 46, d.ink, { f: 'DM', w: 500, align: 'center' }); bars(g, d.ink, 700, 190); perf(g, d.ink); }
export function drawTicket(g, name, b = 0) {
  const d = DESIGNS[name]; g.save(); g.imageSmoothingQuality = 'high'; g.save(); g.beginPath(); g.rect(0, 0, PERF, TH); g.clip();
  if (d.im) { const z = 1.03 + .05 * Math.sin(b * .5), [x, y, w] = d.crop; cover(g, IMG[d.im], 0, 0, PERF, TH, [x + w * (1 - 1 / z) / 2, y + w * .649 * (1 - 1 / z) / 2, w / z]);
    const gr = g.createLinearGradient(0, 420, 0, 1000); gr.addColorStop(0, 'rgba(20,8,24,0)'); gr.addColorStop(1, 'rgba(20,8,24,.92)'); g.fillStyle = gr; g.fillRect(0, 0, PERF, TH); }
  else { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, PERF, TH);                          // the site's calendar icon, grown into a month: Fri + Sat lit
    const cw = 1360 / 7; for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { const on = c > 4, p = on ? 1 + .05 * pulse(((b - r * .15) % 1 + 1) % 1, 5) : 1, x = 90 + (c + .5) * cw, y = 340 + r * 145; g.fillStyle = on ? C.P : C.T; g.beginPath(); g.roundRect(x - 82 * p, y - 58 * p, 164 * p, 116 * p, 30); g.fill(); } }
  const ink = d.im ? '#FFFFFF' : C.K, px = Math.min(230, sizeFor(g, d.en, 1340)); txt(g, d.en, 86, 905, px, ink); badge(g, d.ku, 90, d.im ? 905 - px * .78 - 190 : 80, d.im ? 66 : 74, C.P, '#FFFFFF'); g.restore();
  stub(g, d); g.restore();
}
// Opening: written on the logo mark itself. Visible area at full zoom: x 738–1708, y 200–745 of the ticket plane
export function drawTonight(g, b) {
  g.fillStyle = C.P; g.fillRect(0, 0, TW, TH); const cx = 1223, L = 782, W = 882;
  const s0 = spring(b + .1, 1.3, 6), s1 = spring(b - .92, 1.3, 6), s2 = spring(b - 1.92, 1.3, 6), pA = sizeFor(g, 'What’s', W), pB = sizeFor(g, 'What’s on', W), pC = sizeFor(g, 'tonight?', W);
  const px = lerp(pA, pB, s1), y1 = lerp(472 + px * .26, 415, s2); g.save(); g.translate(L, y1); g.scale(1, .2 + .8 * s0); txt(g, 'What’s', 0, 0, px, '#FFFFFF'); g.restore();
  if (b > .85) { const w = width(g, 'What’s ', px, 'BG', 800); g.save(); g.beginPath(); g.rect(0, y1 - px, TW, px * 1.25); g.clip(); txt(g, 'on', L + w, y1 + (1 - s1) * px * 1.1, px, '#FFFFFF'); g.restore(); }
  if (b > 1.85) { const hit = 1 + .06 * pulse(b - 2.95, 7) * Math.sin((b - 2.95) * 20) * (b > 2.95 ? 1 : 0); g.save(); g.translate(cx, 668 + (1 - s2) * 330); g.scale(hit, hit); txt(g, 'tonight?', L - cx, 0, pC, C.U); g.restore(); }
}
export function drawPass(g, b, qr, on) {                          // concert ticket with live QR
  drawTicket(g, 'concerts', b); g.fillStyle = '#FFFFFF'; g.fillRect(PERF, 0, 700, TH); const n = qr.length, cell = 430 / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr[r][c]) { const d = Math.hypot(r - n / 2, c - n / 2) / n, p = E.back(seg(on, d * 1.1, d * 1.1 + .35)); if (p <= 0) continue; g.fillStyle = C.K; const s = cell * p * (p >= 1 ? 1.03 : 1); g.fillRect(1615 + (c + .5) * cell - s / 2, 110 + (r + .5) * cell - s / 2, s, s); }
  txt(g, 'Seat', 1615, 690, 62, C.M, { f: 'DM', w: 600 }); txt(g, 'F12', 1608, 880, 215, C.P); perf(g, C.P);
}
