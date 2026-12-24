// Shared helpers: palette, easing, stretch-to-fit typography.
export const BRAND = { left: 'ticket', right: 'krd' };           // wordmark: left ● right
export const C = { Y: '#FFC21A', R: '#F2381F', G: '#00694A', P: '#FF9CC8', W: '#FFFFFF', K: '#17120F', B: '#2A3BFF' };
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const E = {
  lin: (p) => p,
  out: (p) => 1 - Math.pow(1 - p, 4),
  in: (p) => p * p * p,
  io: (p) => (p < .5 ? 8 * p ** 4 : 1 - Math.pow(-2 * p + 2, 4) / 2),
  soft: (p) => p * p * (3 - 2 * p),
  back: (p) => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2),
  expo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
};
// damped spring 0 -> 1; t in beats since trigger
export const spring = (t, f = 1.4, d = 5) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * (Math.cos(2 * Math.PI * f * t) + (d / (2 * Math.PI * f)) * Math.sin(2 * Math.PI * f * t)));
export const pulse = (t, d = 6) => (t < 0 ? 0 : Math.exp(-d * t));
// keyframes [[t, value|array, ease-into-this-key]]
export function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) {
    const p = (E[ks[i][2] || 'io'])(seg(t, ks[i - 1][0], ks[i][0])), a = ks[i - 1][1], b = ks[i][1];
    return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], p)) : lerp(a, b, p);
  }
  return ks[ks.length - 1][1];
}

const WD = [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150];
export async function loadFonts() {
  const fs = WD.map((w) => new FontFace('A' + w, `url(fonts/any-900-${w}.woff2)`));
  fs.push(new FontFace('AT', 'url(fonts/any-650-100.woff2)'), new FontFace('KU', 'url(fonts/vazirmatn-arabic-900-normal.woff2)'), new FontFace('KUT', 'url(fonts/vazirmatn-arabic-700-normal.woff2)'));
  for (const f of fs) { await f.load(); document.fonts.add(f); }
}
const mc = document.createElement('canvas').getContext('2d'), cache = new Map();
function ink(str, fam) {
  const k = fam + str; if (cache.has(k)) return cache.get(k);
  mc.font = `400px ${fam}`; const m = mc.measureText(str);
  const r = { l: m.actualBoundingBoxLeft / 400, a: m.actualBoundingBoxAscent / 400, w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 400, h: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 400 };
  cache.set(k, r); return r;
}
// Fill box (x,y,w,h) exactly with a word: picks the closest width of the variable font, stretches only the remainder.
export function fit(g, str, x, y, w, h, color, fam) {
  if (w < 2 || h < 2) return;
  let best = fam, bm = fam && ink(str, fam);
  if (!fam) { let bd = 1e9; for (const wd of WD) { const m = ink(str, 'A' + wd), d = Math.abs(Math.log((m.w / m.h) / (w / h))); if (d < bd) { bd = d; best = 'A' + wd; bm = m; } } }
  const sy = h / bm.h, sx = w / bm.w;
  g.save(); g.translate(x, y); g.scale(sx / 400, sy / 400); g.font = `400px ${best}`; g.fillStyle = color; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = 'ltr';
  g.fillText(str, bm.l * 400, bm.a * 400); g.restore();
}
// natural-proportion word by height, returns width
export function word(g, str, x, y, h, color, fam = 'A100', align = 'l') {
  const m = ink(str, fam), w = m.w * h / m.h; fit(g, str, align === 'l' ? x : align === 'r' ? x - w : x - w / 2, y, w, h, color, fam); return w;
}
export function small(g, str, x, y, px, color, { fam = 'AT', align = 'left' } = {}) {
  g.font = `${px}px ${fam}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.direction = fam[0] === 'K' ? 'rtl' : 'ltr'; g.fillText(str, x, y);
}
export function sun(g, x, y, r, color, { rays = 21, rot = 0, inner = .52, width = .55 } = {}) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = color; g.beginPath(); g.arc(0, 0, r * inner, 0, 7); g.fill();
  for (let i = 0; i < rays; i++) { g.save(); g.rotate(i / rays * Math.PI * 2); const w = r * inner * Math.PI * 2 / rays * width; g.beginPath(); g.roundRect(-w / 2, -r, w, r * (1 - inner * .5), w * .25); g.fill(); g.restore(); }
  g.restore();
}
