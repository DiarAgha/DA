// ticket.krd — 20s film. Everything is a pure function of time: renderAt(seconds, subframes, shutter).
import * as THREE from 'three';
import { C, MARK, IMG, hex, clamp, lerp, seg, E, spring, pulse, keys, loadFonts, txt, width, sizeFor, mark, badge, cover } from './lib.js';
import { DESIGNS, drawTicket, drawTonight, drawPass, TW, TH, PERF } from './tickets.js';
const W = 1920, H = 1080, PI = Math.PI, T = PI * 2;
THREE.ColorManagement.enabled = false;
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, preserveDrawingBuffer: true });
R.setSize(W, H, false); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); return { c, g }; };
const tex = (c, mip = true) => { const t = new THREE.CanvasTexture(c); t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mip ? 8 : 1; return t; };

/* ---------- compositing: bg canvas → 3D → fg canvas → linear-light accumulation (motion blur) ---------- */
const bg = cv(W, H), fg = cv(W, H); bg.t = tex(bg.c, false); fg.t = tex(fg.c, false); fg.t.premultiplyAlpha = true;
const RT = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), ACC = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
const ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = (frag, u, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + frag, ...o })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return s; };
const qBg = quad('uniform sampler2D m;void main(){gl_FragColor=vec4(texture2D(m,v).rgb,1.);}', { m: { value: bg.t } });
const qFg = quad('uniform sampler2D m;void main(){gl_FragColor=texture2D(m,v);}', { m: { value: fg.t } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const uAcc = { m: { value: RT.texture }, k: { value: 1 } };
const qAcc = quad('uniform sampler2D m;uniform float k;void main(){gl_FragColor=vec4(pow(texture2D(m,v).rgb,vec3(2.2))*k,1.);}', uAcc, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const uOut = { m: { value: ACC.texture }, s: { value: 0 } };
const qOut = quad('uniform sampler2D m;uniform float s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}void main(){vec3 c=pow(texture2D(m,v).rgb,vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)*.022;gl_FragColor=vec4(c,1.);}', uOut);

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, .05, 200);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function look(p, l, roll = 0, up = [0, 1, 0]) { cam.position.set(...p); cam.up.set(...up); cam.lookAt(...l); cam.rotateZ(roll); cam.updateMatrixWorld(true); }

/* ---------- ticket: bendable paper, die-cut in the shader, projected soft shadow ---------- */
const VS = `uniform float bend,ang,sz;uniform vec2 so;varying vec2 v;varying vec3 n,wp;
void main(){v=uv;vec2 d=vec2(cos(ang),sin(ang));float s=dot(position.xy,d);float c=abs(bend)<1e-4?1e-4:bend;
vec3 p=vec3(position.xy-s*d+d*sin(c*s)/c,-(1.-cos(c*s))/c);vec3 nn=vec3(d*sin(c*s),cos(c*s));
vec4 w=modelMatrix*vec4(p,1.);n=normalize(mat3(modelMatrix)*nn);wp=w.xyz;
#ifdef SH
float h=max(w.z-sz,0.);w.xy+=so*(h+.06);w.z=sz;wp.z=h;
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
const SDF = `uniform float shape;float poly(vec2 p){vec2 q[9]=vec2[9](vec2(1749.1,1000.0),vec2(1318.9,854.7),vec2(1307.7,1000.0),vec2(358.0,731.8),vec2(710.0,441.3),vec2(391.5,-0.0),vec2(1022.8,178.8),vec2(1045.2,27.9),vec2(1704.4,240.2));float d=dot(p-q[0],p-q[0]),s=1.;for(int i=0;i<9;i++){int j=i==0?8:i-1;vec2 e=q[j]-q[i],w=p-q[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=q[i].y,p.y<q[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}float sd(vec2 uv){if(shape>.5)return poly(vec2(uv.x,gl_FrontFacing?uv.y:1.-uv.y)*vec2(2100.,1000.));vec2 p=uv*vec2(2100.,1000.);vec2 q=abs(p-vec2(1050.,500.))-vec2(1050.,500.)+64.;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-64.;
d=max(d,62.-length(p-vec2(1540.,0.)));d=max(d,62.-length(p-vec2(1540.,1000.)));
float e=1540.+abs(fract(p.y/45.)-.5)*22.-5.;if(part>.5&&part<1.5)d=max(d,p.x-e);if(part>1.5)d=max(d,e-p.x);return d;}`;
const TG = new THREE.PlaneGeometry(4.2, 2, 48, 24);
const blank = tex(cv(4, 4).c);
function ticket() {
  const u = { a: { value: blank }, b: { value: blank }, bend: { value: 0 }, ang: { value: 0 }, sz: { value: -50 }, so: { value: new THREE.Vector2(.12, -.22) }, part: { value: 0 }, wash: { value: 0 }, wc: { value: V(1, 1, 1) }, scan: { value: -1 }, shape: { value: 0 }, so2: { value: 1 } };
  const m = new THREE.Mesh(TG, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: VS, fragmentShader: `uniform sampler2D a,b;uniform float part,wash,scan;uniform vec3 wc;varying vec2 v;varying vec3 n,wp;${SDF}
void main(){float d=sd(v),w=max(fwidth(d),.001);float al=clamp(.5-d/w,0.,1.);if(al<.01)discard;
vec3 c=gl_FrontFacing?texture2D(a,v).rgb:texture2D(b,vec2(v.x,1.-v.y)).rgb;c=mix(c,wc,wash);
vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),E=normalize(cameraPosition-wp),L=normalize(vec3(-.35,.55,.9));
float lam=clamp(dot(N,L)/.80,0.,1.2),dk=1.-min(lam,1.);c=pow(c,vec3(1.+dk*1.1))*(1.-dk*.22)*(1.+.12*max(lam-1.,0.));float sp=pow(max(dot(N,normalize(L+E)),0.),60.);c+=vec3(.16)*sp*(1.-wash)*smoothstep(.02,.2,1.-abs(N.z));
if(scan>=0.){float q=abs(v.x-scan);c=mix(c,vec3(.91,.15,.54),smoothstep(.012,.004,q));c+=vec3(.91,.15,.54)*.35*smoothstep(.12,0.,scan-v.x)*step(v.x,scan);}
gl_FragColor=vec4(c,al);}` }));
  const s = new THREE.Mesh(TG, new THREE.ShaderMaterial({ defines: { SH: 1 }, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `uniform float part,so2;varying vec2 v;varying vec3 wp;${SDF}void main(){float w=30.+wp.z*150.;float al=smoothstep(w*.5,-w,sd(v))*.34*so2/(1.+wp.z*.7);if(al<.004)discard;gl_FragColor=vec4(.09,.04,.03,al);}` }));
  m.frustumCulled = s.frustumCulled = false; s.matrixAutoUpdate = false; s.renderOrder = 1; scene.add(m, s); m.u = u; m.sh = s; return m;
}
const TK = Array.from({ length: 21 }, ticket), A = TK[0], STUB = TK[20];
const NAMES = ['concerts', 'stars', 'legends', 'stage', 'weekend'], ST = {}, LIVE = {};
const live = (name, scale, draw) => { const k = cv(TW * scale, TH * scale); k.t = tex(k.c); k.draw = (b) => { k.g.setTransform(scale, 0, 0, scale, 0, 0); draw(k.g, b); k.t.needsUpdate = true; }; k.at = -1; LIVE[name] = k; };
const QR = (() => { const q = qrcode(0, 'M'); q.addData('https://ticket.krd'); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c))); })();
let FT = 0, HOLD = 0, RB = 0;                                                                              // frame time in beats (textures update once per frame)
const useLive = (name, b) => { const k = LIVE[name]; if (k.at !== b) { k.draw(b); k.at = b; } return k.t; };

/* ---------- ticket.krd, rebuilt from the live page (1440×900 @2x); m = 0 English/LTR … 1 Kurdish/RTL ---------- */
const PG = cv(2880, 1800); let pageTex, pageAt = -1;
const page = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6), new THREE.ShaderMaterial({ uniforms: { m: { value: null } }, alphaToCoverage: true, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;varying vec2 v;void main(){vec2 p=v*vec2(2880.,1800.);vec2 q=abs(p-vec2(1440.,900.))-vec2(1440.,900.)+56.;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-56.;float al=clamp(.5-d/max(fwidth(d),.001),0.,1.);if(al<.01)discard;gl_FragColor=vec4(texture2D(m,v).rgb,al);}' })); scene.add(page);
const RTL = (b) => spring(b - 15.02, .8, 5.5);
const SLOT = (i, m) => { const x = [2.24, -3.19, -1.063, 1.063, 3.19][i]; return [x * (1 - 2 * m), i ? -1.55 : 1.05, 0, i ? .475 : .8]; };
const COPY = { nav: [['Home', 'سەرەتا'], ['Browse concerts', 'گەڕان بە کۆنسێرتەکاندا'], ['My tickets', 'بلیتەکانم']], lang: ['English', 'کوردی'], sign: ['Sign in', 'چوونەژوورەوە'],
  h1: [['URBILUM 2026', 'ئۆربیلوم'], ['Avenue Theatre - Erbil', 'شانۆی ئەڤینیو – هەولێر'], ['Located in The Hanging Gardens of Babylon Park', 'لە پارکی باخچە هەڵواسراوەکانی بابل']],
  h2: [['OCT - NOV 2026'], ['URBILUM — Autumn Concert Series'], ['Global stars & local legends. every weekend']], eyebrow: ['BROWSE CONCERTS', 'کۆنسێرتەکان'], all: ['Browse concerts', 'گەڕان بە کۆنسێرتەکاندا'] };
function drawPage(b) {
  const g = PG.g, m = RTL(b), k = m > .5 ? 1 : 0, W0 = 1440; g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = C.W; g.fillRect(0, 0, W0, 900);
  const X = (x, w) => lerp(x, W0 - x - w, m), al = k ? 'right' : 'left';
  const T1 = (s, x, y, px, col, o = {}) => { const w = width(g, s, px, o.f || 'BG', o.w || 800); const x0 = X(x, w); txt(g, s, k ? x0 + w : x0, y, px, col, { ...o, align: al }); return w; };
  g.drawImage(IMG.logo, X(92, 159), 31, 159, 28);
  let x = 283; COPY.nav.forEach((n, i) => { const s = n[k], w = width(g, s, 14, 'DM', 600) + 28; if (i === 0) { g.fillStyle = '#F8E2EE'; g.beginPath(); g.roundRect(X(x, w), 28, w, 34, 17); g.fill(); } T1(s, x + 14, 50, 14, i ? C.M : C.U, { f: 'DM', w: 600 }); x += w + 4; });
  const pill = (x, y, w, h) => { g.beginPath(); g.roundRect(X(x, w), y, w, h, h / 2); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#ECE4EA'; g.stroke(); };
  const lk = spring(b - 14.95, 1.4, 6) * (1 - seg(b, 15.6, 16)); pill(1120, 28, 92, 34); if (lk > .01) { g.save(); g.globalAlpha = clamp(lk); g.lineWidth = 3; g.strokeStyle = C.P; g.stroke(); g.restore(); } txt(g, COPY.lang[k], X(1131, 48) + 24, 50, 13, C.K, { f: 'DM', w: 600, align: 'center' }); g.fillStyle = C.M; g.beginPath(); const ax = X(1191, 9); g.moveTo(ax, 43); g.lineTo(ax + 9, 43); g.lineTo(ax + 4.5, 48); g.fill();
  pill(1220, 27, 78, 36); txt(g, COPY.sign[k], X(1220, 78) + 39, 50, k ? 11.5 : 14, C.K, { f: 'DM', w: 600, align: 'center' }); pill(1306, 24, 42, 42); g.save(); g.translate(X(1317, 20), 35); g.scale(20 / 24, 20 / 24); g.lineWidth = 2; g.strokeStyle = C.K; g.lineJoin = 'round'; g.stroke(new Path2D('M6 7h12l1 14H5L6 7Z')); g.stroke(new Path2D('M9 7V6a3 3 0 0 1 6 0v1')); g.restore();
  const HX = 92, HY = 95, HW = 1256, HH = 420, sl = E.io(seg(b, 13.7, 14.4)); g.save(); g.beginPath(); g.roundRect(HX, HY, HW, HH, 20); g.clip();   // hero carousel
  [['hero2', [0, 235, 1080], COPY.h2, 0], ['hero1', [60, 215, 1330], COPY.h1, 1]].forEach(([im, c, cp, i]) => { const ox = (i - sl) * HW; if (Math.abs(ox) >= HW) return; g.save(); g.translate(ox, 0); cover(g, IMG[im], HX, HY, HW, HH, c); const gr = g.createLinearGradient(0, HY + 160, 0, HY + HH); gr.addColorStop(0, 'rgba(20,8,24,0)'); gr.addColorStop(1, 'rgba(20,8,24,.85)'); g.fillStyle = gr; g.fillRect(HX, HY, HW, HH);
    const t = (j) => cp[j][k] || cp[j][0]; const bw = width(g, t(0), 10.5, 'DM', 700) + 20; g.fillStyle = C.P; g.beginPath(); g.roundRect(X(121, bw), 402, bw, 22, 11); g.fill(); txt(g, t(0), X(121, bw) + bw / 2, 417, 10.5, '#FFFFFF', { f: 'DM', w: 700, align: 'center' }); T1(t(1), 121, 454, 25, '#FFFFFF', { w: 700 }); T1(t(2), 121, 482, 14.5, '#EADFEA', { f: 'DM', w: 400 }); g.restore(); }); g.restore();
  [0, 1].forEach((i) => { const on = i === 0 ? 1 - sl : sl, w = lerp(6, 18, on); g.fillStyle = on > .5 ? C.P : '#ECE4EA'; g.beginPath(); g.roundRect(W0 / 2 - 15 + (i ? lerp(24, 12, sl) : 0), 527, w, 6, 3); g.fill(); });
  T1(COPY.all[k], 92, 583, 32, C.K); { const s = k ? 'هەموو کۆتایی هەفتەیەک' : 'Every weekend at Avenue Theatre', w = width(g, s, 14, 'DM', 500); txt(g, s, X(1348 - w, w) + (k ? w : 0), 580, 14, C.M, { f: 'DM', w: 500, align: al }); }
  g.fillStyle = '#FCF1F7'; g.fillRect(0, 800, W0, 100); g.fillStyle = '#F0DDE8'; g.fillRect(0, 800, W0, 1); g.drawImage(IMG.logo, X(92, 200), 832, 200, 35); txt(g, '© 2026 Ticket.krd', X(1348 - 120, 120), 855, 13, C.M, { f: 'DM', w: 500 });
}
const cur = cv(128, 160); (() => { const g = cur.g; g.lineJoin = 'round'; g.beginPath(); [[14, 10], [14, 122], [44, 96], [64, 146], [90, 134], [70, 86], [110, 84]].forEach((p) => g.lineTo(...p)); g.closePath(); g.lineWidth = 16; g.strokeStyle = C.W; g.stroke(); g.fillStyle = C.K; g.fill(); })();
const cursor = new THREE.Mesh(new THREE.PlaneGeometry(.34, .425).translate(.13, -.18, 0), new THREE.MeshBasicMaterial({ map: tex(cur.c), transparent: true, depthTest: false })); cursor.renderOrder = 5; scene.add(cursor);

/* ---------- auditorium ---------- */
const hall = new THREE.Group(); scene.add(hall);
const litVS = `attribute vec3 col;varying vec3 vc,vn;varying float vy;void main(){vc=col;vy=position.y;vec4 w=vec4(position,1.);vec3 nn=normal;
#ifdef USE_INSTANCING
w=instanceMatrix*w;nn=mat3(instanceMatrix)*nn;
#endif
vn=normalize(mat3(modelMatrix)*nn);gl_Position=projectionMatrix*modelViewMatrix*w;}`;
const lit = () => new THREE.ShaderMaterial({ vertexShader: litVS, fragmentShader: 'varying vec3 vc,vn;varying float vy;uniform float flatK;void main(){vec3 N=normalize(vn);float s=.72+.28*clamp(N.y,0.,1.)+.12*clamp(N.z,0.,1.)-.08*clamp(N.x,0.,1.);s=mix(s,1.,flatK);gl_FragColor=vec4(pow(vc,vec3(1.+(1.-s)*2.2))*mix(s,1.,.45),1.);}', uniforms: { flatK: { value: 1 } } });
const rbox = (w, h, d, r, y, z, e = .03) => { const s = new THREE.Shape(), a = w / 2, c = d / 2; s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, -c + r); s.lineTo(a, c - r); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-PI / 2); g.translate(0, y, z); return g; };
const merge = (gs) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const arr = gs.map((g) => g.attributes[k].array), out = new Float32Array(arr.reduce((a, x) => a + x.length, 0)); let i = 0; for (const a of arr) { out.set(a, i); i += a.length; } o.setAttribute(k, new THREE.BufferAttribute(out, 3)); } return o; };
const seats = []; for (let r = 0; r < 13; r++) { const rad = 5 + r * .82, span = 1.12, n = Math.floor(rad * span * 2 / .66); for (let i = 0; i < n; i++) { const a = -span + (i + .5) * 2 * span / n; if (Math.abs(Math.abs(a) - .42) < .3 / rad * 1.35) continue; seats.push({ r, rad, a, x: Math.sin(a) * rad, z: Math.cos(a) * rad, taken: ((r * 131 + i * 57 + (r * i) % 7 * 13) % 10) < 4 }); } }
const F = seats.filter((s) => s.r === 5).sort((p, q) => Math.abs(p.a) - Math.abs(q.a)).slice(0, 2).sort((p, q) => p.a - q.a); F.forEach((s, i) => { s.pick = i + 1; s.taken = false; });
const sGeo = merge([rbox(.46, .13, .42, .1, 0, 0), rbox(.46, .5, .07, .03, .12, .22)]), sMat = lit();
const sMesh = new THREE.InstancedMesh(sGeo, sMat, seats.length); sMesh.frustumCulled = false; sGeo.setAttribute('col', new THREE.InstancedBufferAttribute(new Float32Array(seats.length * 3), 3)); hall.add(sMesh);
const solid = (g, c) => { const geo = g.index ? g.toNonIndexed() : g, n = geo.attributes.position.count, a = new Float32Array(n * 3), h = hex(c); for (let i = 0; i < n; i++) a.set(h, i * 3); geo.setAttribute('col', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(geo, lit()); m.frustumCulled = false; hall.add(m); return m; };
const risers = Array.from({ length: 13 }, (_, r) => { const a = 5 + r * .82, sh = new THREE.Shape(), i = a - .45, o = a + (r === 12 ? .6 : .38), s0 = PI / 2 - 1.17, s1 = PI / 2 + 1.17; sh.absarc(0, 0, o, s0, s1, false); sh.absarc(0, 0, i, s1, s0, true); const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 72 }); g.rotateX(PI / 2); g.translate(0, 1, 0); return solid(g, '#2E1238'); });
const box = (w, h, d, x, y, z, c) => solid(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const stone = '#C98B57', stoneD = '#8F5A44';
const court = solid(new THREE.CylinderGeometry(4.3, 4.3, .06, 72, 1, false, -PI / 2, PI).translate(0, .03, 0), '#3A1846');
const stage = box(8.6, .42, 2.3, 0, 0, .1, C.A), SET = [box(5.2, 3.3, .3, 0, 0, -1.6, stone), box(1.5, 2.7, .3, -3.2, 0, -1.4, stoneD), box(1.5, 2.7, .3, 3.2, 0, -1.4, stoneD), box(2.5, 2.1, .3, -4.9, 0, -1.0, stone), box(2.5, 2.1, .3, 4.9, 0, -1.0, stone)];
const signC = cv(1024, 820), sign = [-4.9, 4.9].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.84), new THREE.MeshBasicMaterial({ transparent: true })); m.position.set(x, 1.12, -.83); hall.add(m); return m; });
const FIG = [[0, .95, C.P, 1.12], [-1.5, .1, C.K, 1], [-2.7, .25, C.K, 1], [1.5, .1, C.K, 1], [2.7, .25, C.K, 1]].map(([x, z, c, h]) => { const o = [solid(new THREE.CapsuleGeometry(.17, .62, 6, 18).translate(0, .5, 0), c), solid(new THREE.SphereGeometry(.15, 20, 14).translate(0, 1.16, 0), c)]; o.forEach((m) => { m.position.set(x, .42, z); m.scale.setScalar(h); }); return o; });
const steps = []; for (let r = 0; r < 13; r++) for (const s of [-1, 1]) { const rad = 5 + r * .82, o = solid(new THREE.BoxGeometry(.75, .12, .14), '#FFC98A'); o.position.set(Math.sin(s * .42) * rad, 0, Math.cos(.42) * rad - .3 * 0); o.rotation.y = s * .42; o.r = r; o.material.uniforms.flatK.value = 1; steps.push(o); }
const beams = Array.from({ length: 9 }, (_, i) => { const g = new THREE.ConeGeometry(1.0, 15, 32, 1, true).rotateX(PI).translate(0, 7.5, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float h;void main(){h=position.y/15.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform float o;void main(){gl_FragColor=vec4(vec3(.98,.62,.30)*pow(1.-h,1.6),1.)*o;}' })); m.position.set((i - 4) * .62, .5, -1.3); hall.add(m); return m; });

/* ---------- backgrounds: ticket-shaped wipes, frame-filling words ---------- */
const FLIP = [[5, 'concerts', C.U, '#5A1C6B'], [7, 'stars', C.T, '#FBD9EA'], [9, 'legends', C.P, '#F03D9A'], [10, 'stage', C.U, '#5A1C6B'], [11, 'weekend', C.P, '#F03D9A']];
const wipe = (g, x, y, p, rot, col) => { mark(g, x + 780 * p * 0 - lerp(0, 700, p), y + lerp(0, 120, p), 30 + 6200 * p, null, rot * (1 - p)); g.fillStyle = col; g.fill(); };
function rows(g, str, col, p, b) { const px = 400, w = width(g, str + '  ', px, 'BG', 800); for (let r = 0; r < 3; r++) { const dir = r % 2 ? 1 : -1, off = ((dir * (b * 90) + r * w * .37) % w + w) % w; for (let x = off - w; x < W + w; x += w) txt(g, str, x, 315 + r * 365 + (1 - p) * (r - 1) * 500, px, col); } }
let bgKey = '';
function background(b) {
  const g = bg.g; let col = C.W;
  if (b >= 4.6 && b < 12.6) {
    bgKey = ''; if (b < 5.6) { g.fillStyle = C.W; g.fillRect(0, 0, W, H); }
    FLIP.forEach(([at, name, c, dk], i) => { const t = b - at + .35, nx = FLIP[i + 1]; if (t < 0 || (nx && b > nx[0] + .8)) return; const p = E.io(seg(t, 0, .75)); g.save(); if (p < 1) { mark(g, 960 - 700 * p, 540 + 120 * p, 30 + 6200 * p, null, (1 - p) * -.6); g.clip(); } g.fillStyle = c; g.fillRect(0, 0, W, H); if (p > .3) { g.globalAlpha = i === 4 ? 1 - E.io(seg(b, 11.7, 12.2)) : 1; rows(g, DESIGNS[name].en, dk, clamp(spring(t - .2, 1.1, 6), 0, 1.04), b); } g.restore(); });
    return true;
  }
  if (b >= 12) { if (b < 18.9) col = C.P; else if (b < 27.5) col = C.N; else if (b < 32.2) col = C.U; }
  const busy = b >= 29.9 && b < 32.2; if (!busy && bgKey === col) return false; bgKey = busy ? '' : col;
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  if (busy) { const o = 1 - E.io(seg(b, 31.4, 31.9)), a = spring(b - 30, 1.2, 6), c = spring(b - 30.25, 1.2, 6), px = 640; txt(g, 'You’re', 30 - (1 - a * o) * 2000, 500, px, '#FFFFFF'); txt(g, 'in!', 1890 + (1 - c * o) * 1200, 1010, px, C.P, { align: 'right' }); }
  if (b >= 31.4) wipe(g, 960, 540, E.io(seg(b, 31.4, 32.15)), -.5, C.W);
  return true;
}

/* ---------- timeline (beats, 120 bpm) ---------- */
const hide = () => { for (const t of TK) { t.visible = t.sh.visible = false; t.u.bend.value = t.u.ang.value = t.u.part.value = t.u.wash.value = t.u.shape.value = 0; t.u.scan.value = -1; t.u.sz.value = -50; t.u.so2.value = 1; t.scale.setScalar(1); t.rotation.set(0, 0, 0); t.position.set(0, 0, 0); t.rotation.order = 'XYZ'; } page.visible = cursor.visible = hall.visible = false; };
const show = (t, a, b, shadow) => { t.visible = true; t.u.a.value = a; t.u.b.value = b || a; if (shadow !== undefined) { t.sh.visible = true; t.u.sz.value = shadow; } };
const proj = (v) => { const p = v.clone().project(cam); return [(p.x + 1) * W / 2, (1 - p.y) * H / 2]; };
let fgOn = false, CUR = [9, 9];

function world(b) {
  hide(); fgOn = false; const g = fg.g; g.clearRect(0, 0, W, H); const kick = pulse(((b % 1) + 1) % 1, 5);
  if (b < 12) {                                                                          // 1 · the screen is a ticket → 2 · flips
    const drift = Math.max(0, b - 4) * .02;
    const pb = E.io(seg(b, 2.9, 4.35)), d = keys(b, [[0, 2.02], [2.9, 1.96, 'lin'], [4.35, 5.7, 'io'], [5.4, 7.0, 'io']]) - drift * 2 - (b > 4.6 ? .12 * kick : 0), cx = lerp(.346, 0, pb), cy = lerp(.055, 0, pb);
    look([cx + Math.sin(pb * PI) * 1.6, cy - Math.sin(pb * PI) * 1.1, d], [cx, cy, 0], Math.sin(pb * PI) * .16);
    let rot = 0, last = 0, n = 0, z = 0; FLIP.forEach(([at], i) => { const p = E.back(seg(b, at - .42, at + .5)), q = seg(b, at - .42, at + .5); rot += PI * p; if (q >= .42) n = i + 1; z += Math.sin(PI * q) * 1.1; A.u.bend.value += Math.sin(PI * q * 2) * .3; if (q > 0) last = i; });
    const order = ['tonight', ...FLIP.map((f) => f[1])], lb = (nm) => (nm === 'tonight' ? useLive(nm, FT) : useLive(nm, FT));
    const cur = Math.floor(rot / PI + .5), a = clamp(cur, 0, 5), other = clamp(rot / PI > cur ? cur + 1 : cur - 1, 0, 5), f = lb(order[a]), bk = lb(order[other]);
    show(A, a % 2 ? bk : f, a % 2 ? f : bk, pb > .2 ? -1.2 : undefined); A.u.shape.value = a === 0 ? 1 : 0; A.u.so2.value = seg(pb, .2, 1);
    A.rotation.order = 'YXZ'; A.rotation.x = -rot; A.rotation.z = Math.sin(b * 1.3) * .05 * pb * (a % 2 ? -1 : 1); A.rotation.y = Math.sin(b * .9 + 1) * .16 * pb; A.position.z = z; A.u.ang.value = .5;
    A.u.bend.value += pb * .1 * Math.sin(b * 2) + Math.sin(pb * PI) * .22; const sq = 1 + .02 * kick * pb; A.scale.setScalar(sq);
  } else if (b < 19.6) {                                                                 // 3 · the site assembles
    const up = E.out(seg(b, 11.95, 13.3)); page.visible = true; if (pageAt !== FT) { drawPage(FT); pageTex.needsUpdate = true; pageAt = FT; } page.position.set(0, lerp(-7.5, 0, up), 0);
    const zoom = E.io(seg(b, 18.1, 19.55));
    const P = keys(b, [[12, [0, 0, 7.5]], [13.3, [-3.4, -5.6, 7.4], 'soft'], [15.4, [0, .0, 11.25], 'io'], [18.1, [.05, .04, 11.0], 'lin']]), L = keys(b, [[12, [0, 0, 0]], [13.3, [-.5, .25, 0], 'soft'], [15.4, [0, 0, 0], 'io'], [18.1, [.05, .04, 0], 'lin']]);
    look(P, L, keys(b, [[12, 0], [13.3, -.3, 'soft'], [15.4, 0, 'io']]));
    CUR = [9, 9]; if (b > 14.1 && b < 18.6) { cursor.visible = true; const c = keys(b, [[14.1, [4.6, -1.2]], [14.85, [2.98, 2.66], 'io'], [15.35, [2.98, 2.66], 'lin'], [16.8, [-2.1, .8], 'io'], [18, [-2.0, .78], 'lin']]); if (b >= 15.35 && b < 18.1) { const st = E.io(seg(HOLD, .3, 1)) + E.io(seg(HOLD, 1.3, 2)) + E.io(seg(HOLD, 2.3, 3)); const q = RB >= 16 && HOLD < 4 ? [3.0 - 2.06 * st, -1.62] : b < 16 ? keys(b, [[15.35, [2.98, 2.66]], [16, [3.0, -1.62], 'io']]) : keys(b, [[16, [-3.18, -1.62]], [16.8, [-2.1, .8], 'io'], [18, [-2.0, .78], 'lin']]); c[0] = q[0]; c[1] = q[1]; } CUR = c; cursor.position.set(c[0], c[1], .8); cursor.scale.setScalar((1 - .22 * pulse(Math.abs(b - 18), 9) - .22 * pulse(Math.abs(b - 15), 9)) * (1 - seg(b, 18.3, 18.6))); }
    NAMES.forEach((nm, i) => { const t = TK[i], k = [0, 1, 2, 3, 4].indexOf(i), delay = i === 4 ? 0 : .1 + i * .13, p = seg(b, 12 + delay, 13.15 + delay), e = E.io(p), S = SLOT(i, RTL(b)); const arc = Math.sin(PI * e);
      show(t, i === 0 && b > 15 ? useLive('concerts', FT) : ST[nm], ST[nm], b > 12.35 ? .012 : -1.2); if (i < 4 && p <= 0) { t.visible = t.sh.visible = false; }
      const x1 = Math.sin(PI * clamp(RTL(b))) * (b > 15 ? 1 : 0); t.position.set(lerp(0, S[0], e) + arc * (i % 2 ? -1 : 1) * .5, lerp(0, S[1], e) + arc * .5, lerp(.02 + i * .01, .03, e) + arc * (1.6 + i * .15)); t.scale.setScalar(lerp(1, S[3], e)); t.rotation.set(p >= 1 ? 0 : -T * E.io(p), arc * .3, arc * (i % 2 ? .5 : -.5)); t.u.bend.value = arc * .4; t.u.ang.value = .4;
      const land = pulse(b - 13.15 - delay, 5) * (b > 13.15 + delay ? 1 : 0); t.scale.multiplyScalar(1 + .06 * land);
      if (i > 0 && b > 15.7 && b < 16.6) { const q = Math.exp(-(((CUR[0] - .1 - t.position.x) / .75) ** 2)) * seg(b, 15.7, 15.98) * (1 - seg(b, 16.1, 16.5)); t.position.z += .55 * q; t.rotation.x -= .16 * q; t.scale.multiplyScalar(1 + .07 * q); } t.position.z += x1 * (.25 + i * .12); t.rotation.y += x1 * .35; t.rotation.z += x1 * .06;
      if (i === 0) { const h = spring(b - 16.75, 1.1, 5), cl = pulse(Math.abs(b - 18), 9); t.position.z += h * .5 * (1 - .5 * cl); t.rotation.x += h * -.13; t.rotation.y += h * -.12; t.u.bend.value += h * .05;
        if (zoom > 0) { t.position.lerp(V(.1, .05, 9.3), zoom); t.rotation.x *= 1 - zoom; t.rotation.y *= 1 - zoom; t.rotation.z = Math.sin(zoom * PI) * .35; t.u.wash.value = E.soft(seg(b, 18.75, 19.35)); t.u.wc.value.set(...hex(C.N)); t.sh.visible = zoom < .7; } } });
    if (b > 18 && b < 18.7) { fgOn = true; const [x, y] = proj(V(-2.0, .78, .7)), p = E.out(seg(b, 18, 18.7)); g.lineWidth = 22 * (1 - p); g.strokeStyle = C.W; g.beginPath(); g.arc(x, y, 20 + 190 * p, 0, T); if (p < 1) g.stroke(); }
  } else if (b < 27.5) {                                                                   // 4 · map → auditorium → your seats
    hall.visible = true; const rise = E.io(seg(b, 22, 24)), fk = 1 - rise, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), col = sGeo.attributes.col, white = hex('#8A4A9E'), tk = hex('#40204C'), blue = hex(C.P);
    sMat.uniforms.flatK.value = fk; [stage, court, ...SET, ...FIG.flat(), ...risers].forEach((o) => { o.material.uniforms.flatK.value = fk; });
    const rowH = (r) => r * .42 * rise; risers.forEach((o, r) => { o.visible = rise > .005; o.scale.y = Math.max(.001, rowH(r)); });
    seats.forEach((s, i) => { const t0 = 19.35 + s.r * .1 + Math.abs(s.a) * .35, p = spring(b - t0, 1.3, 6); let y = rowH(s.r) + .22 * Math.max(0, Math.sin((b - 22.6) * 5 - s.rad * 1.1)) * seg(b, 22.6, 23.2) * (1 - seg(b, 24, 25)), sc = p, c = s.taken ? tk : white, yaw = s.a, px = s.x, pz = s.z, tilt = 0;
      if (s.pick) { const at = 24.5 + (s.pick - 1) * .5, k = seg(b, at, at + .12), h = spring(b - at, 1.4, 5); c = white.map((v, j) => lerp(v, blue[j], k)); y += h * .32; sc *= 1 + .28 * h; const fly = E.in(seg(b, 26.35, 27.4)); y += fly * 5; yaw += fly * 5 * (s.pick === 1 ? -1 : 1); px += fly * (s.pick === 1 ? -.6 : .6); }
      q.setFromAxisAngle(up, yaw); m.compose(V(px, y, pz), q, V(sc, sc * lerp(.3, 1, rise), sc)); sMesh.setMatrixAt(i, m); col.setXYZ(i, ...c); }); sMesh.instanceMatrix.needsUpdate = true; col.needsUpdate = true;
    const sp = E.back(seg(b, 19.3, 20.1)), low = Math.max(.02, rise); stage.scale.set(sp, low, sp); court.scale.set(sp, 1, sp); SET.forEach((o, i) => { const q = E.back(seg(b, 22.3 + i * .12, 23.5 + i * .12)); o.visible = q > .01; o.scale.y = Math.max(.001, q); }); sign.forEach((m) => { m.visible = b > 23.9; m.material.opacity = seg(b, 23.9, 24.1); });
    FIG.forEach((f, i) => f.forEach((m) => { m.visible = rise > .4; const q = E.back(seg(b, 23.2 + i * .1, 23.8 + i * .1)); m.scale.setScalar(Math.max(.001, q * (i ? 1 : 1.12))); m.position.y = .42 + (i ? .06 : .13) * Math.abs(Math.sin(b * PI + i)) * seg(b, 23.5, 24); }));
    steps.forEach((o) => { o.visible = rise > .3; o.position.y = rowH(o.r) + .04; o.scale.setScalar(Math.max(.001, seg(b, 22.8 + o.r * .07, 23 + o.r * .07))); });
    beams.forEach((o, i) => { const q = seg(b, 23.9, 24.1); o.visible = q > 0; o.material.uniforms.o.value = q * (.55 + .35 * kick); o.rotation.set(-.12, 0, -(i - 4) * .17 + .07 * Math.sin(b * PI / 2 + i * 1.3)); o.scale.setScalar(E.out(seg(b, 23.9, 24.6)) + .001); });
    const Pp = keys(b, [[19.5, [-3.4, 38, 7.2]], [21.8, [-3.0, 35.5, 7.2], 'soft'], [23.7, [13.5, 12.5, 19.5], 'io'], [24.5, [12.2, 11.6, 18.8], 'lin'], [26, [.5, 6.5, 14.2], 'io'], [27.7, [.1, 6.0, 13.3], 'lin']]), Ll = keys(b, [[19.5, [-3.4, 0, 7.19]], [21.8, [-3.0, 0, 7.19], 'soft'], [23.7, [0, 1.4, 5.6], 'io'], [24.5, [0, 1.5, 5.6], 'lin'], [26, [0, 2.5, 4.2], 'io'], [27.7, [0, 2.6, 3.5], 'lin']]);
    const u = E.io(seg(b, 21.8, 23.7)); look(Pp, Ll, 0, [0, u, -(1 - u) - .0001]);
    fgOn = true; const o = E.io(seg(b, 21.4, 22.1)); // headline stays out of the map's way: left column
    const ti = (s, y, d, c) => { const p = E.expo(seg(b, 19.9 + d, 20.7 + d)); g.save(); g.beginPath(); g.rect(0, y - 128, 700, 168); g.clip(); txt(g, s, 84, y + (1 - p) * 180 - o * 190, 158, c); g.restore(); };
    if (b < 22.2) { ti('Pick', 210, 0, '#FFFFFF'); ti('your', 350, .1, '#FFFFFF'); ti('seat', 490, .2, C.P); }
    if (b > 24.5 && b < 26.7) { const s = F[1], [x, y] = proj(V((F[0].x + F[1].x) / 2, rowH(5) + 1.45, s.z)), p = clamp(spring(b - 24.8, 1.3, 6), 0, 1.1) * (1 - E.in(seg(b, 26.35, 26.65))); if (p > .01) { const two = b > 25.1; g.save(); g.translate(x, y); g.scale(p, p); g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(-20, -30); g.lineTo(20, -30); g.lineTo(0, 0); g.fill(); g.beginPath(); g.roundRect(-165, -150, 330, 122, 28); g.fill(); mark(g, -108, -89, 70, C.P); txt(g, two ? 'F12, F13' : 'F12', -58, -86, 44, C.K); txt(g, two ? '2 seats' : '1 seat', -57, -52, 25, C.M, { f: 'DM', w: 600 }); g.restore(); } }
    if (b > 26.75) { const [x, y] = proj(V(0, rowH(5) + 1.1, F[0].z)); [[0, C.P], [.14, C.U]].forEach(([d, c]) => { const p = E.io(seg(b, 26.75 + d, 27.42 + d * .5)); if (p > 0) wipe(g, lerp(x, 960, p), lerp(y, 540, p), p, .7, c); }); }
  } else if (b < 32) {                                                                   // 5 · pass, scan, tear
    look([lerp(-.5, .3, seg(b, 28, 32)), -.25, keys(b, [[29.8, 7.4], [30.4, 8.9, 'out'], [31.3, 8.7, 'lin'], [32, 8.2, 'io']]) - .1 * kick], [0, 0, 0], lerp(.03, -.02, seg(b, 28, 32)));
    const pass = useLive('pass', FT); const land = (d) => spring(b - 27.3 - d, .95, 4.6); const tear = seg(b, 31, 31.85), pull = E.in(seg(b, 30.75, 31.05));
    [[A, 0], [TK[1], .22]].forEach(([t, d], i) => { const p = land(d); show(t, i ? ST.concerts : pass, ST.concerts, -.9); const mv = E.io(seg(b, 29.75, 30.4)); t.position.set((i ? .35 : 0) - 1.42 * mv, lerp(4.6, i ? .42 : 0, p) - (i ? 1.02 : .98) * mv, i ? -.5 : 0); t.rotation.set(lerp(-5.2, 0, p), i ? .05 : .06 * Math.sin(b), lerp(.7, i ? .12 : -.05, p)); t.u.bend.value = .5 * (1 - p) + .07 * Math.sin(b * 2 + i); t.u.ang.value = .35; });
    if (b > 29.95 && b < 30.7) A.u.scan.value = lerp(.7, 1.05, E.soft(seg(b, 29.95, 30.6)));
    A.scale.setScalar(1 + .05 * pulse(b - 30, 5) * (b > 30 ? 1 : 0)); 
    if (pull > 0) { A.u.part.value = 1; show(STUB, pass, ST.concerts, -.9); STUB.u.part.value = 2; STUB.position.copy(A.position); STUB.rotation.copy(A.rotation); STUB.u.bend.value = A.u.bend.value; STUB.u.ang.value = A.u.ang.value;
      const f = E.in(tear) , o = .05 * pull; STUB.position.x += o + 1.2 * E.out(tear) + f * 1.5; STUB.position.y += -.02 * pull + .5 * E.out(tear) - f * 2; STUB.position.z += E.out(tear) * 1.7 + f * 1; STUB.rotation.z -= .06 * pull + 1.3 * tear; STUB.rotation.y += tear * 1.6; STUB.u.bend.value += .5 * Math.sin(tear * PI); A.position.x -= .06 * pull + .15 * E.out(tear); A.rotation.z += .05 * pull; }
    const sh = E.io(seg(b, 31.45, 32)); if (sh > 0) { A.position.lerp(V(0, 0, 0), sh); A.scale.setScalar(lerp(1, .5, sh)); A.rotation.z = lerp(A.rotation.z, PI / 2, sh); TK[1].position.lerp(V(0, 0, -.1), sh); TK[1].scale.setScalar(lerp(1, .5, sh)); TK[1].rotation.z = lerp(TK[1].rotation.z, PI / 2, sh); }
  } else {                                                                               // 6 · 21 tickets → the sun → 7 · the dot
    const fan = E.io(seg(b, 32, 33.6)), flat = E.io(seg(b, 33.4, 35)), col = E.io(seg(b, 35.05, 35.95)), spin = -.25 * (b - 32) - E.io(seg(b, 34.9, 36)) * 2.2;
    const P = keys(b, [[32, [0, 0, 8.2]], [33.4, [1.2, -7.9, 9.4], 'io'], [35, [0, 0, 13.2], 'io']]); look(P, [0, 0, 0], keys(b, [[32, 0], [33.4, .25, 'io'], [35, 0, 'io']]));
    const k = 1 - col;
    if (k > .02) for (let i = 0; i < 21; i++) { const t = TK[i], th = PI / 2 - i / 21 * T * fan + spin * fan, nm = NAMES[i % 5], fl = E.io(seg(b, 33.6 + i * .035, 34.35 + i * .035)); show(t, ST[nm], ST[nm], -1.6);
        const s = lerp(.5, .62, fan) * k, rr = lerp(0, lerp(2.12, 2.22, fl) + .14 * kick, E.back(seg(b, 32.1, 33.5))) * k; t.scale.setScalar(s * lerp(1, .62, fl)); t.position.set(Math.cos(th) * rr, Math.sin(th) * rr - rr * (1 - fan), (20 - i) * .012 * lerp(1, .3, flat) + Math.sin(fl * PI) * .7); t.rotation.order = 'ZXY'; t.rotation.set(-PI * fl, 0, th); t.u.bend.value = .5 * Math.sin(fan * PI) + .3 * Math.sin(fl * PI); t.u.so2.value = .55; if (fl > .5) { t.u.shape.value = 1; t.u.wash.value = 1; t.u.wc.value.set(...hex([C.P, C.U, '#F58FC2'][i % 3])); } }
    if (b > 35.45) { fgOn = true; const Z = 1.2, x0 = (W - 1024 * Z) / 2, y0 = 395, o = clamp(spring(b - 35.95, 1.0, 5.5), 0, 1.1), p = E.back(seg(b, 35.45, 36));   // the mark lands, letters slide out from behind it
      if (o > .01) LET.forEach(([a, z], i) => { const q = clamp(spring(b - 36.02 - i * .045, 1.1, 6), 0, 1.2); if (q <= .01) return; const w = z - a + 4, xT = x0 + (a - 2) * Z; g.save(); g.beginPath(); g.rect(0, y0 + 30 * Z, W, 110 * Z); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(WM.c, a - 2, 0, w, 180, xT, y0 + (1 - q) * 130 * Z, w * Z, 180 * Z); g.restore(); });
      mark(g, lerp(960, x0 + 124.5 * Z, o), y0 + 89.5 * Z, 249 * Z * lerp(1.9, 1, o) * p * (1 + .03 * kick * seg(b, 36.9, 37)), C.P, (1 - p) * -2.2 + (1 - o) * -.12);
      [['See you there.', 0], ['لەوێ دەتبینین', 1], ['نلتقي هناك', 2]].forEach(([s, i]) => { const q = E.expo(seg(b, 36.9 + i * .22, 37.7 + i * .22)); if (q <= 0) return; g.save(); g.beginPath(); g.rect(0, 670, W, 90); g.clip(); txt(g, s, [x0 + 4, 960, x0 + 1024 * Z - 4][i], 727 + (1 - q) * 90, 46, i === 1 ? C.P : C.U, { f: 'DM', w: 600, align: ['left', 'center', 'right'][i] }); g.restore(); }); }
  }
}
const LET = [[292, 366], [376, 392], [404, 488], [498, 576], [585, 648], [656, 730], [737, 759], [772, 852], [859, 935], [945, 1022]], WM = cv(1024, 180);
window.renderAt = (sec, sub = 1, shutter = .5, fps = 60) => {
  const au = (rb) => (rb < 16 ? rb : rb < 20 ? 16 : rb - 4); FT = au(sec * 2); R.setRenderTarget(ACC); R.setClearColor(0, 0); R.clear();
  uAcc.k.value = 1 / sub;
  for (let i = 0; i < sub; i++) {
    RB = (sec + (i / sub) * shutter / fps) * 2; HOLD = clamp(RB - 16, 0, 4); const b = au(RB); if (background(b)) bg.t.needsUpdate = true; world(b); if (fgOn) fg.t.needsUpdate = true;
    R.setRenderTarget(RT); R.clear(); R.render(qBg, ocam); R.clearDepth(); R.render(scene, cam); if (fgOn) R.render(qFg, ocam);
    R.setRenderTarget(ACC); R.render(qAcc, ocam);
  }
  uOut.s.value = (sec * 60 % 97); R.setRenderTarget(null); R.render(qOut, ocam);
};
// shadows follow their ticket's matrix
scene.onBeforeRender = () => {}; const _r = R.render.bind(R); R.render = (s, c) => { if (s === scene) { scene.updateMatrixWorld(); for (const t of TK) { t.sh.matrix.copy(t.matrixWorld); t.sh.matrixWorld.copy(t.matrixWorld); t.sh.matrixWorldNeedsUpdate = false; } } _r(s, c); };
window.ready = (async () => {
  await loadFonts();
  WM.g.drawImage(IMG.logo, 0, 0); WM.g.globalCompositeOperation = 'source-in'; WM.g.fillStyle = C.U; WM.g.fillRect(0, 0, 1024, 180);
  mark(signC.g, 512, -999, 1, C.W); { const g = signC.g; g.fillStyle = '#FFE2B8'; txt(g, 'AVENUE THEATRE', 512, 560, 104, '#FFE2B8', { f: 'DM', w: 600, align: 'center' }); for (let i = 0; i < 9; i++) { const a = PI + (i + .5) * PI / 9; g.save(); g.translate(512, 420); g.rotate(a); g.fillRect(90, -9, 95, 18); g.restore(); } g.beginPath(); g.arc(512, 420, 66, PI, 0); g.fill(); const t = tex(signC.c); sign.forEach((m) => { m.material.map = t; m.material.needsUpdate = true; }); }
  live('tonight', 2, drawTonight); NAMES.forEach((n) => { live(n, 1, (g, b) => drawTicket(g, n, b)); const k = cv(TW, TH); drawTicket(k.g, n, 0); ST[n] = tex(k.c); });
  live('pass', 1, (g, b) => drawPass(g, b, QR, seg(b, 28.7, 29.8) * 1.2));
  pageTex = tex(PG.c); page.material.uniforms.m.value = pageTex;
  if (!navigator.webdriver) { const t0 = performance.now(); const loop = () => { window.renderAt(((performance.now() - t0) / 1000) % 24); requestAnimationFrame(loop); }; loop(); }
})();
