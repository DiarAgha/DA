// Shared helpers: brand (sampled from ticket.krd), easing, typography.
export const C = { P: '#E8278A', U: '#4A1259', K: '#140818', W: '#FAFAFA', T: '#FDE9F3', A: '#F9B25E', N: '#1B0A22', M: '#6B5C70' };
// logo mark, traced from the site's logo (249×179 box)
export const MARK = [[249, 0], [172, 26], [170, 0], [0, 48], [63, 100], [6, 179], [119, 147], [123, 174], [241, 136]];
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

export const IMG = {};
export async function loadFonts() {
  const fs = [new FontFace('BG', 'url(fonts/bricolage.woff2)', { weight: '200 800' }), new FontFace('DM', 'url(fonts/dm-sans.woff2)', { weight: '100 1000' }), new FontFace('KU', 'url(fonts/noto-arabic.ttf)', { weight: '100 900' })];
  for (const f of fs) { await f.load(); document.fonts.add(f); }
  for (const n of ['logo.png', 'hero1.jpg', 'hero2.jpg']) { const im = new Image(); im.src = 'brand/' + n; await im.decode(); IMG[n.split('.')[0]] = im; }
}
const isAr = (s) => /[\u0600-\u06ff]/.test(s);
export function font(g, str, px, f = 'BG', w = 800) { const ar = isAr(str); g.font = `${w} ${px}px ${ar ? 'KU' : f}`; g.letterSpacing = !ar && f === 'BG' ? `${-.035 * px}px` : '0px'; g.direction = ar ? 'rtl' : 'ltr'; g.textBaseline = 'alphabetic'; }
export function txt(g, str, x, y, px, color, { f = 'BG', w = 800, align = 'left' } = {}) { font(g, str, px, f, w); g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y); }
export function width(g, str, px, f, w) { font(g, str, px, f, w); return g.measureText(str).width; }
export const sizeFor = (g, str, w, f, wt) => 100 * w / width(g, str, 100, f, wt);
export function mark(g, cx, cy, w, color, rot = 0) { const s = w / 249; g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(s, s); g.translate(-124.5, -89.5); g.beginPath(); MARK.forEach((p) => g.lineTo(...p)); g.closePath(); g.restore(); if (color) { g.fillStyle = color; g.fill(); } }
export function badge(g, str, x, y, px, bg, ink, align = 'left') { const w = width(g, str, px, 'DM', 700) + px * 1.5, h = px * 1.95, x0 = align === 'right' ? x - w : x; g.fillStyle = bg; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.fill(); txt(g, str, x0 + w / 2, y + h * .665, px, ink, { f: 'DM', w: 700, align: 'center' }); }
export function cover(g, im, x, y, w, h, [sx, sy, sw]) { g.drawImage(im, sx, sy, sw, sw * h / w, x, y, w, h); }
