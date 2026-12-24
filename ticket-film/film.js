// ticket.krd — 20s film. Everything is a pure function of time: renderAt(seconds, subframes, shutter).
import * as THREE from 'three';
import { BRAND, C, hex, clamp, lerp, seg, E, spring, pulse, keys, loadFonts, fit, word, small, sun } from './lib.js';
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
const SDF = `float sd(vec2 uv){vec2 p=uv*vec2(2100.,1000.);vec2 q=abs(p-vec2(1050.,500.))-vec2(1050.,500.)+64.;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-64.;
d=max(d,62.-length(p-vec2(1540.,0.)));d=max(d,62.-length(p-vec2(1540.,1000.)));
float e=1540.+abs(fract(p.y/45.)-.5)*22.-5.;if(part>.5&&part<1.5)d=max(d,p.x-e);if(part>1.5)d=max(d,e-p.x);return d;}`;
const TG = new THREE.PlaneGeometry(4.2, 2, 48, 24);
const blank = tex(cv(4, 4).c);
function ticket() {
  const u = { a: { value: blank }, b: { value: blank }, bend: { value: 0 }, ang: { value: 0 }, sz: { value: -50 }, so: { value: new THREE.Vector2(.12, -.22) }, part: { value: 0 }, wash: { value: 0 }, wc: { value: V(1, 1, 1) }, scan: { value: -1 }, so2: { value: 1 } };
  const m = new THREE.Mesh(TG, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: VS, fragmentShader: `uniform sampler2D a,b;uniform float part,wash,scan;uniform vec3 wc;varying vec2 v;varying vec3 n,wp;${SDF}
void main(){float d=sd(v),w=max(fwidth(d),.001);float al=clamp(.5-d/w,0.,1.);if(al<.01)discard;
vec3 c=gl_FrontFacing?texture2D(a,v).rgb:texture2D(b,vec2(v.x,1.-v.y)).rgb;c=mix(c,wc,wash);
vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),E=normalize(cameraPosition-wp),L=normalize(vec3(-.35,.55,.9));
float lam=clamp(dot(N,L)/.80,0.,1.2),dk=1.-min(lam,1.);c=pow(c,vec3(1.+dk*1.1))*(1.-dk*.22)*(1.+.12*max(lam-1.,0.));float sp=pow(max(dot(N,normalize(L+E)),0.),60.);c+=vec3(.16)*sp*(1.-wash)*smoothstep(.02,.2,1.-abs(N.z));
if(scan>=0.){float q=abs(v.x-scan);c=mix(c,vec3(.16,.23,1.),smoothstep(.012,.004,q));c+=vec3(.16,.23,1.)*.35*smoothstep(.12,0.,scan-v.x)*step(v.x,scan);}
gl_FragColor=vec4(c,al);}` }));
  const s = new THREE.Mesh(TG, new THREE.ShaderMaterial({ defines: { SH: 1 }, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `uniform float part,so2;varying vec2 v;varying vec3 wp;${SDF}void main(){float w=30.+wp.z*150.;float al=smoothstep(w*.5,-w,sd(v))*.34*so2/(1.+wp.z*.7);if(al<.004)discard;gl_FragColor=vec4(.09,.04,.03,al);}` }));
  m.frustumCulled = s.frustumCulled = false; s.matrixAutoUpdate = false; s.renderOrder = 1; scene.add(m, s); m.u = u; m.sh = s; return m;
}
const TK = Array.from({ length: 21 }, ticket), A = TK[0], STUB = TK[20];
const NAMES = ['concert', 'cinema', 'football', 'theatre', 'festival'], ST = {}, LIVE = {};
const live = (name, scale, draw) => { const k = cv(TW * scale, TH * scale); k.t = tex(k.c); k.draw = (b) => { k.g.setTransform(scale, 0, 0, scale, 0, 0); draw(k.g, b); k.t.needsUpdate = true; }; k.at = -1; LIVE[name] = k; };
const QR = (() => { const q = qrcode(0, 'M'); q.addData('https://ticket.krd'); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c))); })();
let FT = 0;                                                                              // frame time in beats (textures update once per frame)
const useLive = (name, b) => { const k = LIVE[name]; if (k.at !== b) { k.draw(b); k.at = b; } return k.t; };

/* ---------- the redesigned site ---------- */
const PX = 300, PG = cv(2880, 1800); let pageTex, pageAt = -1;
const page = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6), new THREE.ShaderMaterial({ uniforms: { m: { value: null } }, alphaToCoverage: true, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;varying vec2 v;void main(){vec2 p=v*vec2(2880.,1800.);vec2 q=abs(p-vec2(1440.,900.))-vec2(1440.,900.)+56.;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-56.;float al=clamp(.5-d/max(fwidth(d),.001),0.,1.);if(al<.01)discard;gl_FragColor=vec4(texture2D(m,v).rgb,al);}' })); scene.add(page);
const SLOT = [[2.32, .86, 0, 1], [-3.225, -1.72, 0, .488], [-1.075, -1.72, 0, .488], [1.075, -1.72, 0, .488], [3.225, -1.72, 0, .488]];
const CITY = [['ERBIL', 'هەولێر'], ['SLEMANI', 'سلێمانی'], ['DUHOK', 'دهۆک'], ['HALABJA', 'هەڵەبجە']], CB = [12, 14, 15, 16];
function drawPage(b) {
  const g = PG.g; g.fillStyle = C.W; g.fillRect(0, 0, 2880, 1800);
  let x = 150; x += word(g, BRAND.left, x, 72, 62, C.K, 'A110') + 14; sun(g, x + 24, 112, 27, C.R); x += 60; word(g, BRAND.right, x, 72, 62, C.K, 'A110');
  ['Events', 'Venues', 'Organisers'].forEach((s, i) => small(g, s, 960 + i * 290, 132, 46, C.K));
  small(g, 'کوردی', 2030, 130, 46, C.K, { fam: 'KUT' }); small(g, 'عربي', 2200, 130, 46, C.K, { fam: 'KUT' }); small(g, 'EN', 2330, 132, 46, C.R);
  g.fillStyle = C.K; g.beginPath(); g.roundRect(2470, 66, 260, 92, 46); g.fill(); small(g, 'My tickets', 2600, 126, 38, C.W, { align: 'center' });
  fit(g, 'TONIGHT IN', 150, 270, 1240, 170, C.K);
  g.save(); g.beginPath(); g.rect(150, 480, 1240, 340); g.clip();                        // rolling city, stretched to one measure
  CITY.forEach(([en], i) => { const p = i ? spring(b - CB[i] + .1, 1.2, 6) : 1, q = i < 3 ? spring(b - CB[i + 1] + .1, 1.2, 6) : 0; if (p > .001 && q < .999) { const top = 480 + 340 * (1 - p), h = 320 * (1 - q) * Math.min(1, p + .15); fit(g, en, 150, top, 1240, h, [C.R, C.G, C.B, C.G][i]); } }); g.restore();
  const ci = CB.filter((c) => b >= c).length - 1; small(g, CITY[Math.max(0, ci)][1], 1390, 925, 84, C.K, { fam: 'KU', align: 'right' }); small(g, 'Pick a night out', 150, 925, 52, C.K);
  const chips = ['Tonight', 'This weekend', 'Concerts', 'Cinema', 'Football', 'Theatre', 'Family']; x = 150; const act = b < 14.5 ? 0 : b < 15.5 ? 1 : 2;
  chips.forEach((s, i) => { g.font = '46px AT'; const w = g.measureText(s).width + 84; const on = i === act; g.lineWidth = 5; g.strokeStyle = C.K; g.beginPath(); g.roundRect(x, 1030, w, 96, 48); if (on) { g.fillStyle = C.Y; g.fill(); } g.stroke(); small(g, s, x + w / 2, 1093, 46, C.K, { align: 'center' }); x += w + 26; });
  const cap = [['Late screening', '8,000 IQD'], ['Derby day', '10,000 IQD'], ['Opening night', '15,000 IQD'], ['Spring weekend', '20,000 IQD']];
  cap.forEach(([a, z], i) => { const cx = (SLOT[i + 1][0] + 4.8) * PX - 300; small(g, a, cx, 1642, 44, C.K); small(g, z, cx + 600, 1642, 40, C.K, { align: 'right' }); });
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
const risers = Array.from({ length: 13 }, (_, r) => { const a = 5 + r * .82, sh = new THREE.Shape(), i = a - .45, o = a + (r === 12 ? .6 : .38), s0 = PI / 2 - 1.17, s1 = PI / 2 + 1.17; sh.absarc(0, 0, o, s0, s1, false); sh.absarc(0, 0, i, s1, s0, true); const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 72 }); g.rotateX(PI / 2); g.translate(0, 1, 0); return solid(g, C.P); });
const stage = solid(new THREE.CylinderGeometry(3, 3, .5, 64, 1, false, -PI / 2, PI).translate(0, .25, 0), C.K), wall = solid(rbox(7.4, 4.1, .16, .02, 0, -.12), C.K);
const eq = Array.from({ length: 15 }, (_, i) => solid(rbox(.27, 1, .1, .03, 0, 0, .01).translate((i - 7) * .4, 0, .1), [C.Y, C.R, C.W][i % 3]));
const blob = solid(new THREE.CylinderGeometry(.24, .24, .9, 24).translate(0, .95, 1.1), C.P), head = solid(new THREE.SphereGeometry(.21, 24, 16).translate(0, 1.72, 1.1), C.P);
const beams = [-2.4, -1.2, 0, 1.2, 2.4].map((x, i) => { const g = new THREE.ConeGeometry(1.5, 16, 32, 1, true).rotateX(PI).translate(0, 8, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...hex(i % 2 ? C.W : C.Y)), transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x * 1.5, .3, -.5); hall.add(m); return m; });

/* ---------- backgrounds: ticket-shaped wipes, frame-filling words ---------- */
function tpath(g, cx, cy, w, rot = 0) {                                                  // ticket silhouette
  const h = w / 2.1, s = w / 2100; g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(s, s); g.translate(-1050, -500); g.beginPath(); g.moveTo(64, 0); g.lineTo(1478, 0); g.arc(1540, 0, 62, PI, 0, true); g.lineTo(2036, 0); g.arc(2036, 64, 64, -PI / 2, 0); g.lineTo(2100, 936); g.arc(2036, 936, 64, 0, PI / 2); g.lineTo(1602, 1000); g.arc(1540, 1000, 62, 0, PI, true); g.lineTo(64, 1000); g.arc(64, 936, 64, PI / 2, PI); g.lineTo(0, 64); g.arc(64, 64, 64, PI, PI * 1.5); g.closePath(); g.restore();
}
const FLIP = [[5, 'concert', C.B, '#1626D9'], [7, 'cinema', C.P, '#F583B6'], [9, 'football', C.Y, '#F2AE00'], [10, 'theatre', C.G, '#005A3E'], [11, 'festival', C.R, '#DC2A12']];
function bigWord(g, str, col, p, b) { const h = 1000 * p; if (h > 4) fit(g, str, 30, 40 + (1000 - h) / 2, 1860, h, col); }
function background(b) {
  const g = bg.g; let col = C.R;
  if (b < 5) { g.fillStyle = C.R; g.fillRect(0, 0, W, H); }
  if (b >= 4.6 && b < 12.6) {
    if (b < 5.6) { g.fillStyle = C.R; g.fillRect(0, 0, W, H); }
    FLIP.forEach(([at, name, c, dk], i) => { const t = b - at + .35, nx = FLIP[i + 1]; if (t < 0 || (nx && b > nx[0] + .8)) return; const p = E.io(seg(t, 0, .75)); g.save(); if (p < 1) { tpath(g, 960, 540, 60 + 4600 * p, (1 - p) * -.5); g.clip(); } g.fillStyle = c; g.fillRect(0, 0, W, H); const kill = i === 4 ? 1 - E.io(seg(b, 11.75, 12.3)) : 1; bigWord(g, DESIGNS[name].en, dk, clamp(spring(t - .25, 1.3, 6), 0, 1.07) * kill, b); g.restore(); });
    return;
  }
  if (b < 18.9) col = C.R; else if (b < 27.5) col = C.P; else if (b < 34.6) col = C.B; else col = C.R;
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  if (b >= 29.9 && b < 32.1) { const s = clamp(spring(b - 30.0, 1.3, 6), 0, 1.06) * (1 - E.io(seg(b, 31.5, 32.05))); fit(g, 'YOU’RE', 40, 40, 1840, 480 * s, C.Y); fit(g, 'IN!', 40, 1040 - 480 * s, 1840, 480 * s, C.Y); }
  if (b >= 33.7 && b < 34.6) { const p = E.io(seg(b, 33.7, 34.55)); g.fillStyle = C.R; g.beginPath(); g.arc(W / 2, H / 2, 1150 * p, 0, T); g.fill(); }
}

/* ---------- timeline (beats, 120 bpm) ---------- */
const hide = () => { for (const t of TK) { t.visible = t.sh.visible = false; t.u.bend.value = t.u.ang.value = t.u.part.value = t.u.wash.value = 0; t.u.scan.value = -1; t.u.sz.value = -50; t.u.so2.value = 1; t.scale.setScalar(1); t.rotation.set(0, 0, 0); t.position.set(0, 0, 0); t.rotation.order = 'XYZ'; } page.visible = cursor.visible = hall.visible = false; };
const show = (t, a, b, shadow) => { t.visible = true; t.u.a.value = a; t.u.b.value = b || a; if (shadow !== undefined) { t.sh.visible = true; t.u.sz.value = shadow; } };
const proj = (v) => { const p = v.clone().project(cam); return [(p.x + 1) * W / 2, (1 - p.y) * H / 2]; };
let fgOn = false;

function world(b) {
  hide(); fgOn = false; const g = fg.g; g.clearRect(0, 0, W, H); const kick = pulse(((b % 1) + 1) % 1, 5);
  if (b < 12) {                                                                          // 1 · the screen is a ticket → 2 · flips
    const drift = Math.max(0, b - 4) * .02;
    const pb = E.io(seg(b, 2.9, 4.35)), d = lerp(3.065 - .05 * b * .3, 7.0, pb) - drift * 2 - (b > 4.6 ? .12 * kick : 0), cx = lerp(-.56, 0, pb);
    look([cx + Math.sin(pb * PI) * 1.6, -Math.sin(pb * PI) * 1.1, d], [cx, 0, 0], Math.sin(pb * PI) * .16);
    let rot = 0, last = 0, n = 0, z = 0; FLIP.forEach(([at], i) => { const p = E.back(seg(b, at - .42, at + .5)), q = seg(b, at - .42, at + .5); rot += PI * p; if (q >= .42) n = i + 1; z += Math.sin(PI * q) * 1.1; A.u.bend.value += Math.sin(PI * q * 2) * .3; if (q > 0) last = i; });
    const order = ['tonight', ...FLIP.map((f) => f[1])], lb = (nm) => (nm === 'tonight' ? useLive(nm, FT) : useLive(nm, FT));
    const cur = Math.floor(rot / PI + .5), a = clamp(cur, 0, 5), other = clamp(rot / PI > cur ? cur + 1 : cur - 1, 0, 5), f = lb(order[a]), bk = lb(order[other]);
    show(A, a % 2 ? bk : f, a % 2 ? f : bk, pb > .2 ? -1.2 : undefined); A.u.so2.value = seg(pb, .2, 1);
    A.rotation.order = 'YXZ'; A.rotation.x = -rot; A.rotation.z = Math.sin(b * 1.3) * .05 * pb * (a % 2 ? -1 : 1); A.rotation.y = Math.sin(b * .9 + 1) * .16 * pb; A.position.z = z; A.u.ang.value = .5;
    A.u.bend.value += pb * .1 * Math.sin(b * 2) + Math.sin(pb * PI) * .22; const sq = 1 + .02 * kick * pb; A.scale.setScalar(sq);
  } else if (b < 19.6) {                                                                 // 3 · the site assembles
    const up = E.out(seg(b, 11.95, 13.3)); page.visible = true; if (pageAt !== FT) { drawPage(FT); pageTex.needsUpdate = true; pageAt = FT; } page.position.set(0, lerp(-7.5, 0, up), 0);
    const zoom = E.io(seg(b, 18.1, 19.55));
    const P = keys(b, [[12, [0, 0, 7.5]], [13.3, [-3.4, -5.6, 7.4], 'soft'], [15.4, [0, .0, 11.25], 'io'], [18.1, [.05, .04, 11.0], 'lin']]), L = keys(b, [[12, [0, 0, 0]], [13.3, [-.5, .25, 0], 'soft'], [15.4, [0, 0, 0], 'io'], [18.1, [.05, .04, 0], 'lin']]);
    look(P, L, keys(b, [[12, 0], [13.3, -.3, 'soft'], [15.4, 0, 'io']]));
    NAMES.forEach((nm, i) => { const t = TK[i], k = [0, 1, 2, 3, 4].indexOf(i), delay = i === 4 ? 0 : .1 + i * .13, p = seg(b, 12 + delay, 13.15 + delay), e = E.io(p), S = SLOT[i]; const arc = Math.sin(PI * e);
      show(t, i === 0 && b > 15 ? useLive('concert', FT) : ST[nm], ST[nm], b > 12.35 ? .012 : -1.2); if (i < 4 && p <= 0) { t.visible = t.sh.visible = false; }
      t.position.set(lerp(0, S[0], e) + arc * (i % 2 ? -1 : 1) * .5, lerp(0, S[1], e) + arc * .5, lerp(.02 + i * .01, .03, e) + arc * (1.6 + i * .15)); t.scale.setScalar(lerp(1, S[3], e)); t.rotation.set(p >= 1 ? 0 : -T * E.io(p), arc * .3, arc * (i % 2 ? .5 : -.5)); t.u.bend.value = arc * .4; t.u.ang.value = .4;
      const land = pulse(b - 13.15 - delay, 5) * (b > 13.15 + delay ? 1 : 0); t.scale.multiplyScalar(1 + .06 * land);
      if (i > 0 && b > 14) { const hv = 0; t.position.z += .02; }
      if (i === 0) { const h = spring(b - 16.75, 1.1, 5), cl = pulse(Math.abs(b - 18), 9); t.position.z += h * .5 * (1 - .5 * cl); t.rotation.x += h * -.13; t.rotation.y += h * -.12; t.u.bend.value += h * .05;
        if (zoom > 0) { t.position.lerp(V(.1, .05, 9.3), zoom); t.rotation.x *= 1 - zoom; t.rotation.y *= 1 - zoom; t.rotation.z = Math.sin(zoom * PI) * -.35; t.u.wash.value = E.soft(seg(b, 18.75, 19.35)); t.u.wc.value.set(...hex(C.P)); t.sh.visible = zoom < .7; } } });
    if (b > 15.2 && b < 18.6) { cursor.visible = true; const c = keys(b, [[15.2, [3.4, -3.6]], [15.75, [-1.75, .98 - 1.6], 'io'], [16.0, [-1.75, .98 - 1.6], 'lin'], [16.9, [2.2, .55], 'io'], [18, [2.35, .5], 'lin']]); cursor.position.set(c[0], c[1], .7); cursor.scale.setScalar((1 - .22 * pulse(Math.abs(b - 18), 9) - .22 * pulse(Math.abs(b - 15.8), 9)) * (1 - seg(b, 18.3, 18.6)));
      }
    if (b > 18 && b < 18.7) { fgOn = true; const [x, y] = proj(V(2.35, .5, .7)), p = E.out(seg(b, 18, 18.7)); g.lineWidth = 22 * (1 - p); g.strokeStyle = C.W; g.beginPath(); g.arc(x, y, 20 + 190 * p, 0, T); if (p < 1) g.stroke(); }
  } else if (b < 27.5) {                                                                   // 4 · map → auditorium → your seats
    hall.visible = true; const rise = E.io(seg(b, 22, 24)), fk = 1 - rise, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), col = sGeo.attributes.col, white = hex(C.R), tk = hex('#F07DB2'), blue = hex(C.B);
    sMat.uniforms.flatK.value = fk; [stage, wall, ...eq, blob, head, ...risers].forEach((o) => { o.material.uniforms.flatK.value = fk; });
    const rowH = (r) => r * .42 * rise; risers.forEach((o, r) => { o.visible = rise > .005; o.scale.y = Math.max(.001, rowH(r)); });
    seats.forEach((s, i) => { const t0 = 19.35 + s.r * .1 + Math.abs(s.a) * .35, p = spring(b - t0, 1.3, 6); let y = rowH(s.r) + .22 * Math.max(0, Math.sin((b - 22.6) * 5 - s.rad * 1.1)) * seg(b, 22.6, 23.2) * (1 - seg(b, 24, 25)), sc = p, c = s.taken ? tk : white, yaw = s.a, px = s.x, pz = s.z, tilt = 0;
      if (s.pick) { const at = 24.5 + (s.pick - 1) * .5, k = seg(b, at, at + .12), h = spring(b - at, 1.4, 5); c = white.map((v, j) => lerp(v, blue[j], k)); y += h * .32; sc *= 1 + .28 * h; const fly = E.in(seg(b, 26.35, 27.4)); y += fly * 5; yaw += fly * 5 * (s.pick === 1 ? -1 : 1); px += fly * (s.pick === 1 ? -.6 : .6); }
      q.setFromAxisAngle(up, yaw); m.compose(V(px, y, pz), q, V(sc, sc * lerp(.3, 1, rise), sc)); sMesh.setMatrixAt(i, m); col.setXYZ(i, ...c); }); sMesh.instanceMatrix.needsUpdate = true; col.needsUpdate = true;
    const sp = E.back(seg(b, 19.3, 20.1)); stage.scale.set(sp, lerp(.05, 1, rise), sp); wall.scale.set(1, Math.max(.001, rise), 1); wall.position.z = eq[0].position.z = 0; wall.visible = rise > .01;
    eq.forEach((o, i) => { o.visible = rise > .3; o.scale.y = Math.max(.01, seg(rise, .3, 1) * (.4 + 2.9 * Math.abs(Math.sin(FT * 2.3 + i * .9) * Math.cos(FT * 1.1 + i * 2.1)) * (.6 + .5 * kick))); o.position.y = .52; });
    blob.visible = head.visible = rise > .5; const hop = .16 * Math.abs(Math.sin(b * PI)) * seg(b, 23, 23.5); blob.position.y = hop; head.position.y = hop * 1.25;
    beams.forEach((o, i) => { o.visible = b > 23.6; o.material.opacity = .26 * seg(b, 23.6 + i * .1, 24 + i * .1); o.rotation.set(-.25, 0, -(i - 2) * .22 + .32 * Math.sin(b * PI / 2 + i * 1.3)); o.scale.setScalar(E.out(seg(b, 23.6 + i * .1, 24.4 + i * .1)) + .001); });
    const Pp = keys(b, [[19.5, [-3.4, 38, 7.2]], [21.8, [-3.0, 35.5, 7.2], 'soft'], [23.7, [13.5, 12.5, 19.5], 'io'], [24.5, [12.2, 11.6, 18.8], 'lin'], [26, [.5, 6.5, 14.2], 'io'], [27.7, [.1, 6.0, 13.3], 'lin']]), Ll = keys(b, [[19.5, [-3.4, 0, 7.19]], [21.8, [-3.0, 0, 7.19], 'soft'], [23.7, [0, 1.4, 5.6], 'io'], [24.5, [0, 1.5, 5.6], 'lin'], [26, [0, 2.5, 4.2], 'io'], [27.7, [0, 2.6, 3.5], 'lin']]);
    const u = E.io(seg(b, 21.8, 23.7)); look(Pp, Ll, 0, [0, u, -(1 - u) - .0001]);
    fgOn = true; const o = E.io(seg(b, 21.4, 22.1)); // headline stays out of the map's way: left column
    const ti = (s, y, h, d) => { const p = E.expo(seg(b, 19.9 + d, 20.7 + d)); g.save(); g.beginPath(); g.rect(0, y - 6, 700, h + 12); g.clip(); fit(g, s, 70, y + (1 - p) * h * 1.1 - o * h * 1.1, 320, h, C.K); g.restore(); };
    if (b < 22.2) { ti('PICK', 80, 150, 0); ti('YOUR', 250, 150, .1); ti('SEAT', 420, 150, .2); }
    if (b > 24.5 && b < 26.7) { const s = F[1], [x, y] = proj(V((F[0].x + F[1].x) / 2, rowH(5) + 1.45, s.z)), p = clamp(spring(b - 24.8, 1.3, 6), 0, 1.1) * (1 - E.in(seg(b, 26.35, 26.65))); if (p > .01) { g.save(); g.translate(x, y); g.scale(p, p); g.fillStyle = C.W; g.beginPath(); g.moveTo(-22, -26); g.lineTo(22, -26); g.lineTo(0, 0); g.fill(); tpath(g, 0, -100, 330); g.fill(); fit(g, 'F12', -138, -146, 96, 60, C.K); fit(g, b > 25.1 ? 'F13' : '…', -22, b > 25.1 ? -146 : -100, b > 25.1 ? 82 : 60, b > 25.1 ? 60 : 14, C.K); small(g, b > 25.1 ? '50,000 IQD' : '25,000 IQD', -138, -46, 32, C.K); small(g, b > 25.1 ? '×2' : '×1', 121, -82, 46, C.R, { align: 'center' }); g.restore(); } }
    if (b > 26.8) { const p = E.io(seg(b, 26.8, 27.6)), [x, y] = proj(V(0, rowH(5) + 1.1, F[0].z)); tpath(g, lerp(x, 960, p), lerp(y, 540, p), 4700 * p, .7 * (1 - p)); g.fillStyle = C.B; g.fill(); }
  } else if (b < 32) {                                                                   // 5 · pass, scan, tear
    look([lerp(-.5, .3, seg(b, 28, 32)), -.25, keys(b, [[29.8, 7.4], [30.4, 8.9, 'out'], [31.3, 8.7, 'lin'], [32, 8.2, 'io']]) - .1 * kick], [0, 0, 0], lerp(.03, -.02, seg(b, 28, 32)));
    const pass = useLive('pass', FT); const land = (d) => spring(b - 27.3 - d, .95, 4.6); const tear = seg(b, 31, 31.85), pull = E.in(seg(b, 30.75, 31.05));
    [[A, 0], [TK[1], .22]].forEach(([t, d], i) => { const p = land(d); show(t, i ? ST.concert : pass, ST.concert, -.9); t.position.set(i ? .35 : 0, lerp(4.6, i ? .42 : 0, p), i ? -.5 : 0); t.rotation.set(lerp(-5.2, 0, p), i ? .05 : .06 * Math.sin(b), lerp(.7, i ? .12 : -.05, p)); t.u.bend.value = .5 * (1 - p) + .07 * Math.sin(b * 2 + i); t.u.ang.value = .35; });
    if (b > 29.95 && b < 30.7) A.u.scan.value = lerp(.7, 1.05, E.soft(seg(b, 29.95, 30.6)));
    A.scale.setScalar(1 + .05 * pulse(b - 30, 5) * (b > 30 ? 1 : 0)); 
    if (pull > 0) { A.u.part.value = 1; show(STUB, pass, ST.concert, -.9); STUB.u.part.value = 2; STUB.position.copy(A.position); STUB.rotation.copy(A.rotation); STUB.u.bend.value = A.u.bend.value; STUB.u.ang.value = A.u.ang.value;
      const f = E.in(tear) , o = .05 * pull; STUB.position.x += o + 1.2 * E.out(tear) + f * 1.5; STUB.position.y += -.02 * pull + .5 * E.out(tear) - f * 2; STUB.position.z += E.out(tear) * 1.7 + f * 1; STUB.rotation.z -= .06 * pull + 1.3 * tear; STUB.rotation.y += tear * 1.6; STUB.u.bend.value += .5 * Math.sin(tear * PI); A.position.x -= .06 * pull + .15 * E.out(tear); A.rotation.z += .05 * pull; }
    const sh = E.io(seg(b, 31.45, 32)); if (sh > 0) { A.position.lerp(V(0, 0, 0), sh); A.scale.setScalar(lerp(1, .5, sh)); A.rotation.z = lerp(A.rotation.z, PI / 2, sh); TK[1].position.lerp(V(0, 0, -.1), sh); TK[1].scale.setScalar(lerp(1, .5, sh)); TK[1].rotation.z = lerp(TK[1].rotation.z, PI / 2, sh); }
  } else {                                                                               // 6 · 21 tickets → the sun → 7 · the dot
    const fan = E.io(seg(b, 32, 33.6)), flat = E.io(seg(b, 33.4, 35)), col = E.io(seg(b, 35.05, 35.95)), spin = -.25 * (b - 32) - E.io(seg(b, 34.9, 36)) * 2.2;
    const P = keys(b, [[32, [0, 0, 8.2]], [33.4, [1.2, -7.9, 9.4], 'io'], [35, [0, 0, 13.2], 'io']]); look(P, [0, 0, 0], keys(b, [[32, 0], [33.4, .25, 'io'], [35, 0, 'io']]));
    const k = 1 - col;
    if (k > .02) for (let i = 0; i < 21; i++) { const t = TK[i], th = PI / 2 - i / 21 * T * fan + spin * fan, nm = NAMES[i % 5], fl = E.io(seg(b, 33.6 + i * .035, 34.35 + i * .035)); show(t, i === 0 && fan < .01 ? ST.concert : ST[nm], LIVE.sunray.t, -1.6);
        const s = lerp(.5, .62, fan) * k, rr = lerp(0, lerp(2.12, 2.22, fl) + .14 * kick, E.back(seg(b, 32.1, 33.5))) * k; t.scale.set(s * lerp(1, .6, fl), s * lerp(1, .21, fl), s); t.position.set(Math.cos(th) * rr, Math.sin(th) * rr - rr * (1 - fan), (20 - i) * .012 * lerp(1, .3, flat) + Math.sin(fl * PI) * .7); t.rotation.order = 'ZXY'; t.rotation.set(-PI * fl, 0, th); t.u.bend.value = .5 * Math.sin(fan * PI) + .3 * Math.sin(fl * PI); t.u.so2.value = .55; if (fl > .5) { t.u.wash.value = seg(fl, .5, .95); t.u.wc.value.set(...hex(C.Y)); } }
    fgOn = true; const cx0 = 960, cy0 = 540, pxu = H / (2 * Math.tan(PI / 12) * cam.position.length());
    if (b > 34 && k > .02) { const r = E.back(seg(b, 33.7, 34.5)) * 1.22 * pxu * k * (1 + .05 * kick); g.fillStyle = C.Y; g.beginPath(); g.arc(cx0, cy0, Math.max(0, r), 0, T); g.fill(); }
    const o = clamp(spring(b - 35.85, 1.25, 5.5), 0, 1.2);                               // wordmark springs out of the dot
    if (b > 35.6) { const hT = 236, tm = 846, km = 520, dotR = 74, gap = 34, total = tm + km + dotR * 2 + gap * 2, x0 = (W - total) / 2, dx = lerp(960, x0 + tm + gap + dotR, clamp(o, 0, 1.1)), base = 590;
      const dy = lerp(540, base - dotR, clamp(o, 0, 1.1)); sun(g, dx, dy, lerp(150, dotR, clamp(o, 0, 1)) * E.out(seg(b, 35.6, 35.9)) * (1 + .1 * kick * seg(b, 36, 36.1)), C.Y, { rot: spin + b * .1, inner: .55, width: .62 });
      if (o > .02) { fit(g, BRAND.left, dx - dotR - gap - tm * o, base - hT, tm * o, hT, C.W); fit(g, BRAND.right, dx + dotR + gap, base - hT, km * o, hT, C.W); }
      const tag = [['See you there.', 'AT', 0], ['لەوێ دەتبینین', 'KUT', 1], ['نلتقي هناك', 'KUT', 2]]; const xs = [x0 + 4, 960 + 20, x0 + total - 4], al = ['left', 'center', 'right'];
      tag.forEach(([s, f, i]) => { const p = E.expo(seg(b, 36.9 + i * .22, 37.7 + i * .22)); if (p <= 0) return; g.save(); g.beginPath(); g.rect(0, 655, W, 100); g.clip(); small(g, s, xs[i], 722 + (1 - p) * 100, 54, C.W, { fam: f, align: al[i] }); g.restore(); }); }
  }
}
window.renderAt = (sec, sub = 1, shutter = .5, fps = 60) => {
  FT = sec * 2; R.setRenderTarget(ACC); R.setClearColor(0, 0); R.clear();
  uAcc.k.value = 1 / sub;
  for (let i = 0; i < sub; i++) {
    const b = (sec + (i / sub) * shutter / fps) * 2; background(b); bg.t.needsUpdate = true; world(b); if (fgOn) fg.t.needsUpdate = true;
    R.setRenderTarget(RT); R.clear(); R.render(qBg, ocam); R.clearDepth(); R.render(scene, cam); if (fgOn) R.render(qFg, ocam);
    R.setRenderTarget(ACC); R.render(qAcc, ocam);
  }
  uOut.s.value = (sec * 60 % 97); R.setRenderTarget(null); R.render(qOut, ocam);
};
// shadows follow their ticket's matrix
scene.onBeforeRender = () => {}; const _r = R.render.bind(R); R.render = (s, c) => { if (s === scene) { scene.updateMatrixWorld(); for (const t of TK) { t.sh.matrix.copy(t.matrixWorld); t.sh.matrixWorld.copy(t.matrixWorld); t.sh.matrixWorldNeedsUpdate = false; } } _r(s, c); };
window.ready = (async () => {
  await loadFonts();
  live('tonight', 1.5, drawTonight); NAMES.forEach((n) => { live(n, 1, (g, b) => drawTicket(g, n, b)); const k = cv(TW, TH); drawTicket(k.g, n, n === 'theatre' ? 10.6 : 0); ST[n] = tex(k.c); });
  live('pass', 1, (g, b) => drawPass(g, b, QR, seg(b, 28.7, 29.8) * 1.2)); live('sunray', .5, (g) => { g.fillStyle = C.Y; g.fillRect(0, 0, TW, TH); }); LIVE.sunray.draw(0);
  pageTex = tex(PG.c); page.material.uniforms.m.value = pageTex;
  if (!navigator.webdriver) { const t0 = performance.now(); const loop = () => { window.renderAt(((performance.now() - t0) / 1000) % 20); requestAnimationFrame(loop); }; loop(); }
})();
