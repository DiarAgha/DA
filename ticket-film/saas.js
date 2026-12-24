// ticket.krd: vertical SaaS-style product film, 1080×1920, 35 s. Pure function of time (seconds).
import * as THREE from 'three';
import { C, IMG, clamp, lerp, seg, E, keys, loadFonts, txt, width, mark, cover } from './lib.js';
import { drawTicket, TW, TH } from './tickets.js';
const W = 1080, H = 1920, PI = Math.PI, DUR = 35;
THREE.ColorManagement.enabled = false;
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), preserveDrawingBuffer: true }); R.setSize(W, H, false); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d', { willReadFrequently: true }) }; };
const tex = (c, mip = true) => { const t = new THREE.CanvasTexture(c); t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mip ? 8 : 1; t.premultiplyAlpha = true; return t; };
const smooth = (t, a, b) => { const p = seg(t, a, b); return p * p * p * (p * (6 * p - 15) + 10); }, glide = (t, a, b) => 1 - Math.pow(1 - seg(t, a, b), 5);   // calm in-out / long settle

/* ---------- compositing ---------- */
const PM = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const RT = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), ACC = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }), ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = (frag, u, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + frag, ...o })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return s; };
const bg = cv(W, H), fg = cv(W, H); bg.t = tex(bg.c, false); fg.t = tex(fg.c, false);
const qBg = quad('uniform sampler2D m;void main(){gl_FragColor=vec4(texture2D(m,v).rgb,1.);}', { m: { value: bg.t } }), qFg = quad('uniform sampler2D m;void main(){gl_FragColor=texture2D(m,v);}', { m: { value: fg.t } }, PM);
const uA = { m: { value: RT.texture }, k: { value: 1 } }, qAcc = quad('uniform sampler2D m;uniform float k;void main(){gl_FragColor=vec4(pow(texture2D(m,v).rgb,vec3(2.2))*k,1.);}', uA, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const uO = { m: { value: ACC.texture }, s: { value: 0 } }, qOut = quad('uniform sampler2D m;uniform float s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}void main(){vec3 c=pow(texture2D(m,v).rgb,vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);}', uO);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, W / H, 1, 100); cam.position.set(0, 0, 26); const dev = new THREE.Group(); scene.add(dev);

/* ---------- phone: 390×844 pt, 1 unit = 100 pt ---------- */
const K = 3, SW = 390, SH = 844, scr = cv(SW * K, SH * K);
const rr = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s; };
const lit = (c) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector3(...c) } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec3 n,w;uniform vec3 c;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float f=pow(1.-max(dot(N,V),0.),2.);float k=.55+.45*max(dot(N,normalize(vec3(-.5,.7,.6))),0.);gl_FragColor=vec4(c*k+vec3(.75,.62,.82)*f*.55,1.);}' });
const bodyG = new THREE.ExtrudeGeometry(rr(4.08, 8.62, .66), { depth: .26, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 6, curveSegments: 24 }); bodyG.translate(0, 0, -.36); dev.add(new THREE.Mesh(bodyG, lit([.12, .06, .15])));
const imgMat = (t, r = 0, sz = [1, 1]) => new THREE.ShaderMaterial({ uniforms: { m: { value: t }, o: { value: 1 }, sz: { value: new THREE.Vector2(...sz) }, r: { value: r } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;uniform float o,r;uniform vec2 sz;varying vec2 v;void main(){vec4 c=texture2D(m,v);if(r>0.){vec2 q=abs((v-.5)*sz)-sz*.5+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;c*=clamp(.5-d/max(fwidth(d),1e-4),0.,1.);}gl_FragColor=c*o;}', depthWrite: false, ...PM });
scr.t = tex(scr.c); const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 8.44), imgMat(scr.t, .56, [3.9, 8.44])); screen.position.z = .002; screen.renderOrder = 1; dev.add(screen);
const shC = cv(512, 768); { const g = shC.g; g.filter = 'blur(46px)'; g.fillStyle = 'rgba(74,18,89,.55)'; g.beginPath(); g.roundRect(130, 130, 252, 508, 60); g.fill(); } const phSh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 13.8), imgMat(tex(shC.c))); phSh.renderOrder = -1; phSh.position.set(.25, -.9, -1.6); dev.add(phSh);

/* ---------- floating cards (own canvas incl. soft shadow) ---------- */
const PAD = 56, cards = {};
function card(name, w, h, draw, { k = 3, ro = 10, dyn = false } = {}) { const c = cv((w + PAD * 2) * k, (h + PAD * 2) * k); c.t = tex(c.c); const m = new THREE.Mesh(new THREE.PlaneGeometry((w + PAD * 2) / 100, (h + PAD * 2) / 100), imgMat(c.t)); m.renderOrder = ro; dev.add(m); m.draw = (t) => { const g = c.g; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 9999, 9999); g.translate(PAD, PAD); g.imageSmoothingQuality = 'high'; draw(g, t, w, h); c.t.needsUpdate = true; }; m.dyn = dyn; cards[name] = m; return m; }
const sheet = (g, x, y, w, h, r, fill = '#FFFFFF', sh = .2) => { g.save(); g.shadowColor = `rgba(74,18,89,${sh})`; g.shadowBlur = 90; g.shadowOffsetY = 42; g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.restore(); };
const put = (m, x, y, z, o = 1, s = 1, rx = 0, ry = 0, rz = 0) => { m.visible = o > .004; m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.setScalar(s); m.material.uniforms.o.value = clamp(o); };
const NAMES = ['concerts', 'stars', 'legends', 'stage', 'weekend'], ART = {};
const LG = ['en', 'ckb', 'ar'], TX = {
  en: { b: 'URBILUM 2026', h: 'Avenue Theatre - Erbil', s: 'Located in The Hanging Gardens of Babylon Park', br: 'Browse concerts' },
  ckb: { b: 'ئۆربیلوم', h: 'شانۆی ئەڤینیو – هەولێر', s: 'لە پارکی باخچە هەڵواسراوەکانی بابل', br: 'گەڕان بە کۆنسێرتەکاندا' },
  ar: { b: 'أوربيلوم', h: 'مسرح أفينيو – أربيل', s: 'في حديقة جنائن بابل المعلقة', br: 'تصفح الحفلات' } };

/* ---------- screens (pt) ---------- */
const circ = (g, x, y) => { g.beginPath(); g.arc(x, y, 21, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#ECE4EA'; g.stroke(); };
const stroke = (g, d, x, y, s = 20 / 24, c = C.K) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(new Path2D(d)); g.restore(); };
function status(g, ink = C.K) { txt(g, '9:41', 52, 37, 16, ink, { f: 'DM', w: 700, align: 'center' }); g.fillStyle = ink; [4, 6, 8, 10].forEach((h, i) => { g.beginPath(); g.roundRect(304 + i * 5, 37 - h, 3.4, h, 1); g.fill(); }); g.globalAlpha *= .4; g.lineWidth = 1.2; g.strokeStyle = ink; g.beginPath(); g.roundRect(332, 26, 24, 11.5, 3.5); g.stroke(); g.globalAlpha /= .4; g.beginPath(); g.roundRect(334, 28, 17, 7.5, 2); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.roundRect(140, 13, 110, 32, 16); g.fill(); }
function home(g, t, lang) {
  const rtl = lang !== 'en', c = TX[lang], al = rtl ? 'right' : 'left', X = (x) => (rtl ? SW - x : x), sc = smooth(t, 7.0, 9.4) * 214 - smooth(t, 10.2, 11.4) * 214;
  g.fillStyle = C.W; g.fillRect(0, 0, SW, SH); g.save(); g.translate(0, -sc);
  const hy = 134, sl = smooth(t, 5.4, 6.7) - smooth(t, 10, 11), one = (im, crop, o, k) => { g.save(); g.translate(o * SW, 0); cover(g, IMG[im], 28, hy, 334, 187, crop); const q = g.createLinearGradient(0, hy + 60, 0, hy + 187); q.addColorStop(0, 'rgba(20,8,24,0)'); q.addColorStop(1, 'rgba(20,8,24,.86)'); g.fillStyle = q; g.fillRect(28, hy, 334, 187); const T3 = k ? c : { b: 'OCT - NOV 2026', h: 'URBILUM — Autumn Concert Series', s: 'Global stars & local legends. every weekend' };
    const bw = width(g, T3.b, 10, 'DM', 700) + 20; g.fillStyle = C.P; g.beginPath(); g.roundRect(rtl ? SW - 46 - bw : 46, hy + 91, bw, 21, 10.5); g.fill(); txt(g, T3.b, (rtl ? SW - 46 - bw : 46) + bw / 2, hy + 105.2, 10, '#FFF', { f: 'DM', w: 700, align: 'center' }); txt(g, T3.h, X(46), hy + 138, 18, '#FFF', { w: 700, align: al }); txt(g, T3.s, X(46), hy + 164, 13, '#EADFEA', { f: 'DM', w: 400, align: al }); g.restore(); };
  g.save(); g.beginPath(); g.roundRect(28, hy, 334, 187, 18); g.clip(); one('hero1', [0, 0, 1433], -sl, 1); if (sl > 0) one('hero2', [0, 0, 1080], 1 - sl, 0); g.restore();
  [0, 1].forEach((i) => { const on = i ? sl : 1 - sl; g.fillStyle = on > .5 ? C.P : '#ECE4EA'; g.beginPath(); g.roundRect(181 + (i ? lerp(23, 11, sl) : 0), 334, lerp(6, 18, on), 6, 3); g.fill(); });
  txt(g, c.br, X(28), 392, 28, C.K, { align: al });
  ['concerts', 'legends', 'stage', 'weekend'].forEach((n, i) => { const p = glide(t, 4.2 + i * .28, 5.8 + i * .28), y = 414 + i * 177 + (1 - p) * 60; g.save(); g.globalAlpha *= p; g.shadowColor = 'rgba(74,18,89,.16)'; g.shadowBlur = 24 * K; g.shadowOffsetY = 8 * K; g.drawImage(ART[n].c, 28, y, 334, 159); g.restore(); });
  g.restore(); const veil = (smooth(t, 6.3, 7.8) - smooth(t, 9.6, 10.8)) * .66; if (veil > 0) { g.fillStyle = `rgba(250,250,250,${veil})`; g.fillRect(0, 0, SW, SH); }
  const hd = g.createLinearGradient(0, 108, 0, 126); hd.addColorStop(0, 'rgba(250,250,250,1)'); hd.addColorStop(1, 'rgba(250,250,250,0)'); g.fillStyle = C.W; g.fillRect(0, 0, SW, 109); g.fillStyle = hd; g.fillRect(0, 108, SW, 18);
  circ(g, X(49), 84); circ(g, X(341), 84); stroke(g, 'M4 6h16M4 12h16M4 18h16', X(49) - 10, 74); stroke(g, 'M6 7h12l1 14H5L6 7ZM9 7V6a3 3 0 0 1 6 0v1', X(341) - 10, 74); g.drawImage(IMG.logo, 121, 71, 148, 26);
}
// seat layout shared by the map layer and the tap targets
const MAP = [334, 330], SEATS = []; for (let r = 0; r < 9; r++) { const rad = 108 + r * 25.5, sp = .52, n = Math.floor(rad * sp * 2 / 20.5); for (let i = 0; i < n; i++) { const a = -sp + (i + .5) * 2 * sp / n; if (Math.abs(Math.abs(a) - .19) < 6.6 / rad) continue; SEATS.push({ r, a, x: 167 + Math.sin(a) * rad, y: -26 + Math.cos(a) * rad, taken: ((r * 131 + i * 57 + (r * i) % 7 * 13) % 10) < 4 }); } }
const PICK = SEATS.filter((s) => s.r === 5).sort((a, b) => Math.abs(a.a) - Math.abs(b.a)).slice(0, 2).sort((a, b) => a.a - b.a); PICK.forEach((s, i) => { s.p = i + 1; s.taken = false; });
const TAP = [18.4, 19.5];
function seatScreen(g, t) {
  g.fillStyle = C.W; g.fillRect(0, 0, SW, SH); circ(g, 49, 84); stroke(g, 'M15 5l-7 7 7 7', 39, 74); txt(g, 'Avenue Theatre', 195, 84, 19, C.K, { w: 700, align: 'center' }); txt(g, 'URBILUM · Erbil', 195, 104, 13, C.M, { f: 'DM', w: 500, align: 'center' });
  g.fillStyle = '#FCF1F7'; g.strokeStyle = '#F5E3EE'; g.lineWidth = 1; g.beginPath(); g.roundRect(18, 134, 354, 372, 26); g.fill(); g.stroke();
  [['Available', '#C9A9D6'], ['Taken', '#EDE4EF'], ['Yours', C.P]].forEach(([s, c], i) => { const x = 62 + i * 104; g.fillStyle = c; g.beginPath(); g.roundRect(x, 527, 14, 14, 4.5); g.fill(); txt(g, s, x + 21, 539, 13.5, C.M, { f: 'DM', w: 500 }); });
  const n = t > TAP[1] ? 2 : t > TAP[0] ? 1 : 0, up = glide(t, TAP[0] + .1, TAP[0] + 1.5), y = lerp(SH + 10, 578, up); g.save(); g.shadowColor = 'rgba(74,18,89,.14)'; g.shadowBlur = 40 * K; g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(0, y, SW, 320, [30, 30, 0, 0]); g.fill(); g.restore();
  g.fillStyle = '#ECE4EA'; g.beginPath(); g.roundRect(175, y + 12, 40, 5, 2.5); g.fill(); txt(g, n === 2 ? 'Seats F12, F13' : 'Seat F12', 28, y + 60, 25, C.K); txt(g, n === 2 ? '2 seats together, row F' : '1 seat, row F', 28, y + 86, 15, C.M, { f: 'DM', w: 500 });
  const by = y + 116, press = 1 - .04 * Math.exp(-(((t - 22.2) / .16) ** 2)), ld = smooth(t, 22.35, 22.95), dn = smooth(t, 23.75, 24.2), bw = lerp(334, 58, ld); g.save(); g.translate(195, by + 29); g.scale(press, press); g.fillStyle = C.P; g.beginPath(); g.roundRect(-bw / 2, -29, bw, 58, 29); g.fill(); g.globalAlpha = 1 - clamp(ld * 2.2); txt(g, 'Continue', 0, 6.5, 18, '#FFF', { f: 'DM', w: 700, align: 'center' }); g.globalAlpha = 1;
  if (ld > .6 && dn < 1) { g.globalAlpha = seg(ld, .6, 1) * (1 - dn); g.lineWidth = 3.4; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.stroke(); g.strokeStyle = '#FFF'; g.beginPath(); g.arc(0, 0, 12, t * 5.5, t * 5.5 + 1.7); g.stroke(); g.globalAlpha = 1; }
  if (dn > 0) check(g, 0, 0, 13, dn, '#FFF', 3.6); g.restore();
}
function check(g, x, y, s, p, c, lw) { const pts = [[-.75, .05], [-.2, .58], [.8, -.55]]; g.save(); g.translate(x, y); g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.beginPath(); g.moveTo(pts[0][0] * s, pts[0][1] * s); const a = seg(p, 0, .4), b = seg(p, .4, 1); g.lineTo(lerp(pts[0][0], pts[1][0], a) * s, lerp(pts[0][1], pts[1][1], a) * s); if (b > 0) g.lineTo(lerp(pts[1][0], pts[2][0], b) * s, lerp(pts[1][1], pts[2][1], b) * s); g.stroke(); g.restore(); }
function passScreen(g) { g.fillStyle = C.T; g.fillRect(0, 0, SW, SH); circ(g, 49, 84); stroke(g, 'M15 5l-7 7 7 7', 39, 74); txt(g, 'My tickets', 195, 92, 21, C.K, { w: 700, align: 'center' }); }
function drawScreen(t) {
  const g = scr.g; g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = 'high';
  if (t < 16.4) { const a = smooth(t, 11.9, 13.0), b = smooth(t, 13.4, 14.5), cur = t < 13.4 ? ['en', 'ckb', a, 1] : ['ckb', 'ar', b, -1]; home(g, t, cur[0]); if (cur[2] > 0) { g.save(); g.beginPath(); const w = SW * cur[2]; g.rect(cur[3] > 0 ? SW - w : 0, 0, w, SH); g.clip(); home(g, t, cur[1]); g.restore(); } }
  const p = smooth(t, 15.2, 16.4); if (p > 0 && t < 25.6) { g.save(); g.translate((1 - p) * SW, 0); g.shadowColor = 'rgba(74,18,89,.2)'; seatScreen(g, t); g.restore(); }
  const q = smooth(t, 24.4, 25.5); if (q > 0) { g.save(); g.translate(0, (1 - q) * SH); passScreen(g); g.restore(); }
  status(g); g.fillStyle = C.K; g.beginPath(); g.roundRect(128, 829, 134, 5, 2.5); g.fill(); scr.t.needsUpdate = true;
}

/* ---------- backdrop + headlines ---------- */
const HL = [[2.7, 5.1, 'Your night out,', 'in a few taps.'], [5.5, 10.0, 'Every concert,', 'in one place.'], [10.4, 15.0, 'Speaks your', 'language.'], [15.5, 22.6, 'Pick your', 'exact seat.'], [23.2, 29.6, 'Your ticket,', 'ready to scan.']];
function backdrop(t) {
  const g = bg.g; g.globalAlpha = 1; g.fillStyle = C.W; g.fillRect(0, 0, W, H); const blob = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.5, `rgba(${c},${a * .42})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  blob(180 + 130 * Math.sin(t * .22), 1500 + 90 * Math.cos(t * .19), 900, '232,39,138', .26); blob(960 + 110 * Math.cos(t * .2), 760 + 140 * Math.sin(t * .17), 820, '150,84,190', .2); blob(560 + 160 * Math.sin(t * .15 + 2), 1820, 700, '249,178,94', .16);
  HL.forEach(([a, z, l1, l2]) => { if (t < a || t > z + .7) return; [l1, l2].forEach((l, j) => { const px = 124; let x = W / 2 - width(g, l, px, 'BG', 800) / 2; l.split(' ').forEach((wd, i, arr) => { const p = glide(t, a + (j * 2 + i) * .13, a + 1.2 + (j * 2 + i) * .13), o = smooth(t, z + j * .06, z + .6 + j * .06); g.globalAlpha = p * (1 - o); txt(g, wd, x, 310 + j * 122 + (1 - p) * 54 - o * 40, px, j ? C.P : C.K); x += width(g, wd + (i < arr.length - 1 ? ' ' : ''), px, 'BG', 800); }); }); }); g.globalAlpha = 1; bg.t.needsUpdate = true;
}
const WM = cv(1024, 180), LET = [[292, 366], [376, 392], [404, 488], [498, 576], [585, 648], [656, 730], [737, 759], [772, 852], [859, 935], [945, 1022]]; let fgOn = false;
function lockup(g, t0, t, cy, Z, out = 0) {                       // mark settles, wordmark wipes up
  const x0 = (W - 1024 * Z) / 2, m = smooth(t, t0 + .9, t0 + 2.0), p = glide(t, t0, t0 + 1.4); g.save(); g.globalAlpha = 1 - out; g.imageSmoothingQuality = 'high';
  LET.forEach(([a, z], i) => { const q = glide(t, t0 + 1.25 + i * .05, t0 + 2.3 + i * .05); if (q <= 0) return; g.save(); g.beginPath(); g.rect(0, cy - 62 * Z, W, 112 * Z); g.clip(); g.drawImage(WM.c, a - 2, 0, z - a + 4, 180, x0 + (a - 2) * Z, cy - 90 * Z + (1 - q) * 120 * Z, (z - a + 4) * Z, 180 * Z); g.restore(); });
  g.globalAlpha *= clamp(p * 1.6); mark(g, lerp(W / 2, x0 + 124.5 * Z, m), cy, 249 * Z * lerp(1.9, 1, m) * lerp(.72, 1, p), C.P, (1 - p) * -.35); g.restore();
}
function overlay(t) {
  const g = fg.g; fgOn = t < 3.4 || t > 30; if (!fgOn) return; g.clearRect(0, 0, W, H);
  if (t < 3.4) { const o = smooth(t, 2.35, 3.1); lockup(g, .15, t, 900 - o * 120, .84, o); }
  if (t > 30) { lockup(g, 30.25, t, 800, .84);
    const a = glide(t, 32.3, 33.5); g.globalAlpha = a; txt(g, 'See you there.', W / 2, 1010 + (1 - a) * 40, 84, C.K, { align: 'center' });
    const b = glide(t, 32.7, 33.9); g.globalAlpha = b; txt(g, 'لەوێ دەتبینین', W / 2 + 40, 1108 + (1 - b) * 40, 46, C.M, { w: 600, align: 'left' }); txt(g, 'نلتقي هناك', W / 2 - 40, 1108 + (1 - b) * 40, 46, C.M, { w: 600, align: 'right' }); g.globalAlpha = 1; }
  fg.t.needsUpdate = true;
}

/* ---------- choreography ---------- */
function world(t) {
  const S = (ks) => keys(t, ks), fl = Math.sin(t * .9), fl2 = Math.cos(t * .7);
  const pos = S([[2.6, [0, -15, 0]], [5.0, [0, -1.78, 0], 'out'], [10.0, [0, -1.78, 0]], [11.6, [0, -1.9, .3], 'soft'], [15.2, [0, -1.9, .3]], [17.6, [-.1, -1.35, .4], 'soft'], [20.9, [-.1, -1.35, .4]], [22.2, [0, -1.78, 0], 'soft'], [29.4, [0, -1.78, 0]], [31.0, [0, -16, 0], 'in']]);
  const rot = S([[2.6, [-.75, .5, .16]], [5.2, [-.07, .2, .02], 'out'], [7.4, [-.04, -.2, -.015], 'soft'], [10, [-.04, -.24, -.02], 'soft'], [11.6, [0, 0, 0], 'soft'], [15.2, [0, .04, 0], 'soft'], [17.6, [-.68, .1, .3], 'soft'], [20.9, [-.6, .02, .22], 'lin'], [22.2, [0, 0, 0], 'soft'], [25.6, [-.03, .12, .01], 'soft'], [29.4, [-.03, -.12, -.01], 'soft'], [31, [-.5, -.3, -.1], 'in']]);
  dev.position.set(pos[0], pos[1] + fl * .05, pos[2]); dev.rotation.set(rot[0] + fl2 * .008, rot[1] + fl * .012, rot[2]); dev.scale.setScalar(1.1); dev.visible = t > 2.55 && t < 31.1;
  // scene 2: tickets lift out of the list
  NAMES.slice(1).forEach((n, i) => { const a = 6.3 + i * .32, p = smooth(t, a, a + 1.9) - smooth(t, 9.3 + i * .1, 10.6 + i * .1), P = [[-.95, 2.3, 1.9, -.05], [1.05, .5, 2.5, .04], [-.95, -1.3, 2.2, .035], [1.0, -3.05, 1.7, -.04]][i]; put(cards['t' + n], P[0] * p, P[1] - (1 - p) * .5 + Math.sin(t * 1.1 + i * 1.7) * .06, .05 + P[2] * p, seg(p, 0, .25), lerp(.8, .88, p), 0, 0, P[3] * p); });
  // scene 3: language control
  { const p = glide(t, 10.9, 12.2) * (1 - smooth(t, 14.9, 15.6)); put(cards.lang, 0, -2.35 - (1 - p) * .8, 1.6 * p + .1, p, lerp(.9, 1.12, p)); }
  // scene 4: exploded seat map
  { const vis = smooth(t, 16.2, 16.9) * (1 - smooth(t, 24.4, 24.8)), lift = smooth(t, 16.6, 18.0) - smooth(t, 21.1, 22.2), go = smooth(t, 24.4, 25.5) * 8.44; put(cards.mapbase, 0, 1.02 + go, .02 + lift * .55, vis * (lift > .001 ? clamp(lift * 3) : 0)); put(cards.map, 0, 1.02 + go, .03 + lift * 1.15, vis);
    const c = (PICK[0].x + PICK[1].x) / 2, sx = (x) => (x - 167) / 100, sy = (y) => 1.02 + (165 - y) / 100, k = glide(t, TAP[0] + .15, TAP[0] + 1.3) * (1 - smooth(t, 21, 21.7)); put(cards.tip, sx(lerp(PICK[0].x, c, smooth(t, TAP[1], TAP[1] + .6))), sy(PICK[0].y) + .72 + (1 - k) * -.2, .03 + lift * 1.15 + .7 * k, k, lerp(1, 1.3, k));
    const f = smooth(t, 17.6, 18.2) * (1 - smooth(t, 19.9, 20.5)), hop = smooth(t, 18.65, 19.35), dip = (a) => Math.exp(-(((t - a) / .14) ** 2)), ff = smooth(t, 21.5, 22.0) * (1 - smooth(t, 22.4, 22.9)); if (ff > 0) put(cards.tap, .3, lerp(-3.4, -3.01, smooth(t, 21.5, 22.1)), .3, ff, 1 - .2 * dip(22.2)); else put(cards.tap, sx(lerp(PICK[0].x, PICK[1].x, hop)) + (1 - smooth(t, 17.6, 18.3)) * .8, sy(PICK[0].y) - (1 - smooth(t, 17.6, 18.3)) * .9, .06 + lift * 1.15, f, 1 - .2 * dip(TAP[0]) - .2 * dip(TAP[1])); }
  // scene 5: pass + toast
  { const p = glide(t, 24.7, 26.6), z = smooth(t, 25.6, 27.2), y = lerp(-7, -.32, p); put(cards.pass, 0, y, .05 + z * 1.5, seg(p, 0, .15), lerp(1, 1.1, z), 0, 0, 0); const q = glide(t, 28.0, 29.2); put(cards.toast, 0, 3.05 + (1 - q) * .9, 2.6, q, lerp(.85, 1.12, q)); }
}
window.renderAt = (sec, sub = 1, shutter = .5, fps = 60) => {
  backdrop(sec); overlay(sec); if (sec > 2.4 && sec < 31.2) { drawScreen(sec); for (const m of Object.values(cards)) if (m.dyn && sec > m.dyn[0] && sec < m.dyn[1]) m.draw(sec); }
  R.setRenderTarget(ACC); R.setClearColor(0, 0); R.clear(); const n = sec < 2.4 || sec > 31.2 ? 1 : sub; uA.k.value = 1 / n;
  for (let i = 0; i < n; i++) { world(sec + i / n * shutter / fps); R.setRenderTarget(RT); R.clear(); R.render(qBg, ocam); R.clearDepth(); R.render(scene, cam); if (fgOn) R.render(qFg, ocam); R.setRenderTarget(ACC); R.render(qAcc, ocam); }
  uO.s.value = sec * 60 % 97; R.setRenderTarget(null); R.render(qOut, ocam);
};
const QR = (() => { const q = qrcode(0, 'M'); q.addData('https://ticket.krd'); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c))); })();
window.ready = (async () => {
  await loadFonts(); WM.g.drawImage(IMG.logo, 0, 0); WM.g.globalCompositeOperation = 'source-in'; WM.g.fillStyle = C.U; WM.g.fillRect(0, 0, 1024, 180);
  const outline = (g, w, h) => { const s = w / 2100; g.beginPath(); const r = 64 * s, q = 1540 * s, n = 62 * s; g.moveTo(r, 0); g.lineTo(q - n, 0); g.arc(q, 0, n, PI, 0, true); g.lineTo(w - r, 0); g.arc(w - r, r, r, -PI / 2, 0); g.lineTo(w, h - r); g.arc(w - r, h - r, r, 0, PI / 2); g.lineTo(q + n, h); g.arc(q, h, n, 0, PI, true); g.lineTo(r, h); g.arc(r, h - r, r, PI / 2, PI); g.lineTo(0, r); g.arc(r, r, r, PI, PI * 1.5); g.closePath(); };
  NAMES.forEach((n) => { const big = cv(TW, TH); drawTicket(big.g, n, 0); const c = cv(1002, 477); c.g.imageSmoothingQuality = 'high'; outline(c.g, 1002, 477); c.g.clip(); c.g.drawImage(big.c, 0, 0, 1002, 477); ART[n] = c;
    if (n !== 'concerts') card('t' + n, 334, 159, (g) => { g.save(); g.shadowColor = 'rgba(74,18,89,.32)'; g.shadowBlur = 100; g.shadowOffsetY = 50; g.drawImage(c.c, 0, 0, 334, 159); g.restore(); }).draw(0); });
  card('lang', 330, 66, (g, t) => { sheet(g, 0, 0, 330, 66, 33); const i = smooth(t, 11.75, 12.45) + smooth(t, 13.25, 13.95); g.fillStyle = C.P; g.beginPath(); g.roundRect(7 + i * 105.3, 7, 105.3, 52, 26); g.fill(); ['English', 'کوردی', 'العربية'].forEach((s, j) => { const on = clamp(1 - Math.abs(i - j)); txt(g, s, 59.6 + j * 105.3, 40, 18, on > .5 ? '#FFFFFF' : C.M, { f: 'DM', w: 700, align: 'center' }); }); }, { dyn: [10.8, 15.7] });
  card('mapbase', 354, 372, (g) => { sheet(g, 0, 0, 354, 372, 26, 'rgba(255,255,255,.92)', .26); }, { ro: 8 }).draw(0);
  card('map', ...MAP, (g, t) => { const st = glide(t, 16.3, 17.3); g.globalAlpha = st; g.fillStyle = C.A; g.beginPath(); g.roundRect(77, 4, 180, 34, 12); g.fill(); txt(g, 'Stage', 167, 27, 15, C.K, { f: 'DM', w: 700, align: 'center' });
    SEATS.forEach((s) => { const p = glide(t, 16.4 + s.r * .09 + Math.abs(s.a) * .3, 17.3 + s.r * .09 + Math.abs(s.a) * .3), k = s.p ? glide(t, TAP[s.p - 1], TAP[s.p - 1] + .7) : 0; if (p <= 0) return; g.save(); g.globalAlpha = p; g.translate(s.x, s.y + (1 - p) * 8); g.rotate(-s.a); const z = 7.9 * (1 + .26 * k); g.fillStyle = s.taken ? '#EDE4EF' : '#C9A9D6'; g.beginPath(); g.roundRect(-z, -z, z * 2, z * 2, 5.2); g.fill(); if (k) { g.globalAlpha = k; g.fillStyle = C.P; g.fill(); const w = seg(t, TAP[s.p - 1], TAP[s.p - 1] + 1.1); if (w < 1) { g.globalAlpha = (1 - w) * .5; g.lineWidth = 2; g.strokeStyle = C.P; g.beginPath(); g.arc(0, 0, 8 + 26 * E.out(w), 0, 7); g.stroke(); } } g.restore(); }); }, { ro: 9, dyn: [16.1, 24.9] });
  card('tip', 178, 62, (g, t) => { sheet(g, 0, 0, 178, 62, 20, '#FFFFFF', .28); g.fillStyle = '#FFF'; g.beginPath(); g.moveTo(79, 61); g.lineTo(99, 61); g.lineTo(89, 72); g.fill(); mark(g, 32, 31, 34, C.P); const two = t > TAP[1] + .1; txt(g, two ? 'F12, F13' : 'F12', 58, 30, 20, C.K); txt(g, two ? '2 seats' : '1 seat', 58, 48, 13, C.M, { f: 'DM', w: 500 }); }, { ro: 12, dyn: [18, 21.8] });
  card('tap', 46, 46, (g) => { g.fillStyle = 'rgba(20,8,24,.2)'; g.beginPath(); g.arc(23, 23, 21, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); }, { ro: 13 }).draw(0);
  card('pass', 322, 610, (g, t) => { const w = 322, h = 610, py = 372; g.save(); g.shadowColor = 'rgba(74,18,89,.3)'; g.shadowBlur = 110; g.shadowOffsetY = 50; g.fillStyle = '#FFF'; const cr = 28, nr = 13; g.beginPath(); g.moveTo(cr, 0); g.lineTo(w - cr, 0); g.arc(w - cr, cr, cr, -PI / 2, 0); g.lineTo(w, py - nr); g.arc(w, py, nr, -PI / 2, PI / 2, true); g.lineTo(w, h - cr); g.arc(w - cr, h - cr, cr, 0, PI / 2); g.lineTo(cr, h); g.arc(cr, h - cr, cr, PI / 2, PI); g.lineTo(0, py + nr); g.arc(0, py, nr, PI / 2, -PI / 2, true); g.lineTo(0, cr); g.arc(cr, cr, cr, PI, PI * 1.5); g.closePath(); g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(0, 0, w, 210, [28, 28, 0, 0]); g.clip(); cover(g, IMG.hero2, 0, 0, w, 210, [90, 10, 900]); g.restore();
    txt(g, 'Autumn Concert Series', 24, 252, 24, C.K); [['Venue', 'Avenue Theatre', 24], ['Seats', 'F12, F13', 206]].forEach(([a, b, x]) => { txt(g, a, x, 290, 13.5, C.M, { f: 'DM', w: 500 }); txt(g, b, x, 313, 17.5, C.K, { f: 'DM', w: 700 }); }); g.drawImage(IMG.logo, 24, 334, 108, 19);
    g.setLineDash([5, 7]); g.lineWidth = 1.6; g.strokeStyle = '#E3D3E1'; g.beginPath(); g.moveTo(24, py); g.lineTo(w - 24, py); g.stroke(); g.setLineDash([]);
    const n = QR.length, sz = 186, c = sz / n, x0 = (w - sz) / 2, y0 = 398; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (QR[r][q]) { const p = glide(t, 25.8 + (r + q) / n * .45, 26.5 + (r + q) / n * .45); if (p <= 0) continue; g.globalAlpha = p; g.fillStyle = C.K; const s = c * lerp(.4, 1.04, p); g.fillRect(x0 + (q + .5) * c - s / 2, y0 + (r + .5) * c - s / 2, s, s); } g.globalAlpha = 1;
    const sp = smooth(t, 27.0, 28.1); if (sp > 0 && sp < 1) { const y = y0 - 8 + (sz + 16) * sp, gr = g.createLinearGradient(0, y - 60, 0, y); gr.addColorStop(0, 'rgba(232,39,138,0)'); gr.addColorStop(1, 'rgba(232,39,138,.28)'); g.save(); g.globalAlpha = Math.sin(sp * PI) ** .4; g.beginPath(); g.rect(x0 - 14, y0 - 8, sz + 28, sz + 16); g.clip(); g.fillStyle = gr; g.fillRect(x0 - 14, y - 60, sz + 28, 60); g.fillStyle = C.P; g.beginPath(); g.roundRect(x0 - 14, y - 1.5, sz + 28, 3, 1.5); g.fill(); g.restore(); } }, { ro: 14, dyn: [24.6, 31.2] });
  card('toast', 250, 74, (g, t) => { sheet(g, 0, 0, 250, 74, 24, '#FFFFFF', .3); g.fillStyle = C.P; g.beginPath(); g.arc(40, 37, 21, 0, 7); g.fill(); check(g, 40, 37, 11, smooth(t, 28.4, 29.1), '#FFF', 3.6); txt(g, 'You’re in!', 74, 36, 21, C.K); txt(g, 'Enjoy the show', 74, 56, 14, C.M, { f: 'DM', w: 500 }); }, { ro: 16, dyn: [27.9, 31.2] });
  if (!navigator.webdriver) { const t0 = performance.now(); const loop = () => { window.renderAt(((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); }; loop(); }
})();
