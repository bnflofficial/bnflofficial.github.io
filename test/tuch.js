'use strict';
// Tuch-Szene in WebGL: ein Satintuch mit echter Stoffsimulation liegt ueber einem Logo und wird nach oben weggezogen.
// window.TUCH(canvas, {logo, wappen, frei}) -> Promise {start(), bild(t), ende()}. frei: nur das Tuch ohne Buehne, fuer das Standbild
window.TUCH = (() => {
  const NX = 77, NZ = 59, N = NX * NZ, BX = 4.9, BZ = 3.58, BODEN = -.84, F = 2;  // Gitter, Tuchmasse, Bodenhoehe, Verfeinerung beim Zeichnen
  const glatt = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, weich = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  // ---------- Stoff: Punkte mit Abstandsregeln, die Form darunter besteht aus zwei Quadern und einer Kugel
  const ruhe = (() => { const r = new Float32Array(N * 2); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 2; const a = i / (NX - 1) * 2 - 1, b = j / (NZ - 1) * 2 - 1; r[k] = a * Math.sqrt(1 - .42 * b * b) * BX / 2; r[k + 1] = b * Math.sqrt(1 - .42 * a * a) * BZ / 2; } return r; })();
  const regeln = (() => { const a = [], dazu = (i, j, k, l, s) => { if (k < NX && l < NZ && k >= 0) { const p = j * NX + i, q = l * NX + k; a.push([p, q, Math.hypot(ruhe[p * 2] - ruhe[q * 2], ruhe[p * 2 + 1] - ruhe[q * 2 + 1]), s]); } };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { dazu(i, j, i + 1, j, 1); dazu(i, j, i, j + 1, 1); dazu(i, j, i + 1, j + 1, .35); dazu(i, j, i - 1, j + 1, .35); dazu(i, j, i + 2, j, .3); dazu(i, j, i, j + 2, .3); }
    a.sort((x, y) => (y[3] === 1) - (x[3] === 1)); const n = a.length, r = {n, haupt: a.filter(x => x[3] === 1).length, a: new Uint16Array(n), b: new Uint16Array(n), l: new Float32Array(n), s: new Float32Array(n)}; a.forEach((x, i) => { r.a[i] = x[0] * 3; r.b[i] = x[1] * 3; r.l[i] = x[2]; r.s[i] = x[3]; }); return r; })();
  const QUADER = [[0, -.1, 0, .6, .7, .13, .1], [0, -.3, 0, .95, .52, .15, .1]], KUGEL = [.04, .62, 0, .235], DICK = .022;
  function neu() {
    const p = new Float32Array(N * 3); for (let k = 0; k < N; k++) { const x = ruhe[k * 2], z = ruhe[k * 2 + 1]; p[k * 3] = x; p[k * 3 + 1] = 1.02 + .012 * Math.sin(x * 9 + z * 3) + .01 * Math.cos(z * 11 - x * 2); p[k * 3 + 2] = z; }
    return {p, v: p.slice(), dt: 1 / 60, griff: null, zeit: 0};
  }
  function stoss(s, reib) {
    const p = s.p, v = s.v; for (let k = 0; k < N; k++) { const i = k * 3; let x = p[i], y = p[i + 1], z = p[i + 2], an = false;
      if (y < BODEN + DICK) { y = BODEN + DICK; an = true; }
      if (x > -1.3 && x < 1.3 && z > -.5 && z < .5 && y < 1) {
        for (const q of QUADER) { const dx = x - q[0], dy = y - q[1], dz = z - q[2], r = q[6] + DICK, ax = Math.abs(dx) - q[3], ay = Math.abs(dy) - q[4], az = Math.abs(dz) - q[5], ux = Math.max(ax, 0), uy = Math.max(ay, 0), uz = Math.max(az, 0), d = Math.sqrt(ux * ux + uy * uy + uz * uz);
          if (d >= r) continue; an = true;
          if (d > 1e-5) { const f = r / d; if (ux) x = q[0] + Math.sign(dx) * (q[3] + ux * f); if (uy) y = q[1] + Math.sign(dy) * (q[4] + uy * f); if (uz) z = q[2] + Math.sign(dz) * (q[5] + uz * f); }
          else if (ay > ax - .25 && ay > az - .12 && dy > 0) y = q[1] + q[4] + r; else if (az > ax) z = q[2] + Math.sign(dz || 1) * (q[5] + r); else x = q[0] + Math.sign(dx || 1) * (q[3] + r); }
        const dx = x - KUGEL[0], dy = y - KUGEL[1], dz = z - KUGEL[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = KUGEL[3] + DICK; if (d < r && d > 1e-5) { const f = r / d; x = KUGEL[0] + dx * f; y = KUGEL[1] + dy * f; z = KUGEL[2] + dz * f; an = true; }
      }
      if (an) { p[i] = x; p[i + 1] = y; p[i + 2] = z; v[i] += (x - v[i]) * reib; v[i + 1] += (y - v[i + 1]) * reib; v[i + 2] += (z - v[i + 2]) * reib; } }
  }
  function schritt(s, dt, mal, daempf, reib) {
    const {p, v} = s, q = dt / s.dt * daempf, g = -6.5 * dt * dt, {a, b, l, s: st, n: alle, haupt} = regeln; s.dt = dt; s.zeit += dt;
    for (let i = 0; i < N * 3; i++) { const x = p[i]; p[i] += (x - v[i]) * q + (i % 3 === 1 ? g : 0); v[i] = x; }
    const halte = () => { if (s.griff) for (const [k, x, y, z] of s.griff.l) { const i = k * 3; p[i] = x * s.griff.eng; p[i + 1] = y + s.griff.y; p[i + 2] = z * s.griff.eng + s.griff.z; } };
    for (let m = 0; m < mal; m++) {
      halte(); const um = m & 1, n = um ? alle : haupt;  // Laengs- und Querfaeden immer, Schraege und Biegung nur jedes zweite Mal
      for (let e = 0; e < n; e++) { const c = um ? n - 1 - e : e, i = a[c], j = b[c], dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - l[c]) / d * .5 * st[c]; p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f; }
      if (m % 4 === 3 || m === mal - 1) stoss(s, reib);
    } halte();
  }
  // Der Faltenwurf liegt fertig in falten.bin. Fehlt die Datei oder passt sie nicht zum Gitter, wird er einmal ausgerechnet, das laeuft in kleinen Stuecken, damit nichts stockt
  let liegt = null; const DATEI = "img/enthuellung/falten.bin", atem = () => new Promise(r => setTimeout(r, 0));
  const falte = () => liegt ||= (async () => {
    try { const r = await fetch(DATEI); if (r.ok) { const d = new Int16Array(await r.arrayBuffer()); if (d.length === N * 3) return Float32Array.from(d, x => x / 8000); } } catch {}  // sonst selbst rechnen
    const s = neu(); let t = performance.now(); for (let i = 0; i < 260; i++) { schritt(s, 1 / 60, 14, i < 200 ? .975 : .9, i < 60 ? .1 : .35); if (performance.now() - t > 9) { await atem(); t = performance.now(); } } return s.p; })();

  // ---------- Zeichnen
  const VT = 'attribute vec3 p;attribute vec3 n;attribute vec3 u;uniform mat4 M;uniform vec3 A;varying vec3 N,V;varying vec3 U;void main(){N=n;V=A-p;U=u;gl_Position=M*vec4(p,1.);}';
  const FT = `precision highp float;varying vec3 N,V;varying vec3 U;uniform sampler2D W;uniform float L,S,K;uniform vec3 G;
float kasten(vec3 r,vec3 m,vec3 a,vec3 b,vec2 s,float w){float t=dot(r,m);if(t<=0.)return 0.;vec2 q=abs(vec2(dot(r,a),dot(r,b))/t)-s;return (1.-smoothstep(-w,w,q.x))*(1.-smoothstep(-w,w,q.y));}
void main(){vec3 v=normalize(V),n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 r=reflect(-v,n);float nv=max(dot(n,v),0.);
float oben=kasten(r,normalize(vec3(-.55,.75,.5)),normalize(vec3(.8,.58,0.)),normalize(vec3(.3,-.4,.85)),vec2(.5,.28),.34);
float links=kasten(r,normalize(vec3(-.95,.1,.35)),vec3(0.,1.,0.),normalize(vec3(.35,0.,.95)),vec2(1.3,.2),.22);
float rechts=kasten(r,normalize(vec3(.95,.2,.15)),vec3(0.,1.,0.),normalize(vec3(-.15,0.,.95)),vec2(1.3,.13),.16);
float vorn=pow(max(dot(n,normalize(vec3(-.25,.45,.86))),0.),2.2);float saum=pow(1.-nv,3.5);
float ao=clamp(1.-U.z*9.,.22,1.25);
vec3 c=vec3(.022,.03,.085)*(.4+2.1*vorn)+vec3(.2,.27,.72)*(oben*.72+links*.46)+vec3(.35,.42,.85)*rechts*.45+vec3(.16,.22,.6)*saum*.6;
c+=vec3(.5,.58,1.)*pow(oben,3.)*.22;
vec2 q=(U.xy-vec2(.0,.94))/vec2(.56,.7);if(abs(q.x)<.5&&abs(q.y)<.5){vec4 w=texture2D(W,vec2(q.x+.5,q.y+.5));float h=dot(w.rgb,vec3(.3,.59,.11));c=mix(c,c*(.7+1.5*h)+vec3(.13,.16,.34)*h*(.7+1.5*vorn),w.a*.85);}
vec2 e=vec2(${(BX / 2).toFixed(3)},${(BZ / 2).toFixed(3)})-abs(U.xy);float s=1.-smoothstep(.018,.03,min(e.x,e.y));c=mix(c,vec3(.55,.6,.74)*(.18+.9*vorn+oben+links*.7),s*.9);
c*=ao*L;c+=c*S*1.6*exp(-pow((U.x*.42-K)*3.2,2.));c+=G*saum*.5*ao;
c=c/(1.+c*.35);gl_FragColor=vec4(pow(c,vec3(.72)),1.);}`;
  const VB = 'attribute vec2 p;uniform mat4 M;uniform vec4 R;uniform float Y;varying vec2 U;varying float H;void main(){U=p;vec2 q=mix(R.xy,R.zw,p);H=q.y;if(Y>0.)q.y=2.*(-.84)-q.y;gl_Position=M*vec4(q,0.,1.);}';
  const FB = `precision highp float;varying vec2 U;varying float H;uniform sampler2D T;uniform float L,S,Y;
void main(){vec2 u=vec2(U.x,1.-U.y);vec4 t=texture2D(T,u,Y>0.?3.2:0.);if(Y<=0.&&t.a<.02)discard;float h=dot(t.rgb,vec3(.3,.59,.11));
float b=exp(-pow((U.x-S)*6.5,2.));vec3 c=t.rgb*L+t.rgb*b*(.35+1.1*h)*step(-.5,S);float a=t.a;
if(Y>0.){float f=.3*pow(max(0.,1.-(H+.84)/.8),1.6);c*=f;a*=f*.0;}gl_FragColor=vec4(c,a);}`;
  const VH = 'attribute vec2 p;varying vec2 U;void main(){U=p*2.-1.;gl_Position=vec4(p*2.-1.,.999,1.);}';
  const FH = `precision highp float;varying vec2 U;uniform float L,G,A,B;uniform vec3 C;float z(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=vec2(U.x*A,U.y);float d=U.y-B;vec3 c=vec3(.004,.005,.011);
float w=exp(-dot(p*vec2(.72,.86)-vec2(0.,.06),p*vec2(.72,.86)-vec2(0.,.06))*3.1);c+=mix(vec3(.05,.07,.19),C*.3,G)*w*(L*1.05+G*.3);
if(d<0.){float f=exp(d*5.5);c=c*.35+mix(vec3(.05,.07,.18),C*.26,G)*f*exp(-p.x*p.x*1.3)*(L*.6+G*.7);}
c+=mix(vec3(.3,.38,.8),C+.25,G)*exp(-abs(d)*230.)*exp(-p.x*p.x*1.6)*(L*.5+G*.6);
c+=(z(gl_FragCoord.xy)-.5)/190.;gl_FragColor=vec4(c,1.);}`;
  const VS = `attribute vec2 p;uniform mat4 M;uniform float Z,Q;varying float H;float z(float n){return fract(sin(n*91.17)*4758.5);}
void main(){float a=z(p.x),b=z(p.x+7.3),c=z(p.x+3.1),t=Z*(.05+.07*c);vec3 q=vec3((a-.5)*4.6+sin(Z*.5+a*20.)*.06,-.84+fract(b+t)*2.9,(c-.5)*2.4);float e=fract(b+t);H=smoothstep(0.,.12,e)*(1.-smoothstep(.6,1.,e))*(.45+.55*sin(Z*2.2+c*40.));gl_Position=M*vec4(q,1.);gl_PointSize=Q*(1.1+2.6*a*a)*(6./gl_Position.w);}`;
  const FS = 'precision mediump float;varying float H;uniform vec3 C;uniform float G;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);a*=a;gl_FragColor=vec4((C*.9+.2)*a*H*G,0.);}';
  const mal = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return r; };
  const blick = (x, y, z, ty) => { let fx = -x, fy = ty - y, fz = -z; const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; let sx = -fz, sz = fx; const m = Math.hypot(sx, sz); sx /= m; sz /= m; const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy; return new Float32Array([sx, ux, -fx, 0, 0, uy, -fy, 0, sz, uz, -fz, 0, -(sx * x + sz * z), -(ux * x + uy * y + uz * z), fx * x + fy * y + fz * z, 1]); };
  const laden = src => new Promise((ok, nein) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => nein(Error('Bild fehlt')); i.src = src; });
  // Leuchtfarbe der Buehne: kraeftigster Farbton des Logos, direkt aus dem Bild gemessen
  const ton = bild => { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(bild, 0, 0, 48, 48); let r = 0, a = 0, b = 0, s = 1e-3, d; try { d = g.getImageData(0, 0, 48, 48).data; } catch { return [.5, .6, 1]; }
    for (let i = 0; i < d.length; i += 4) { const x = Math.max(d[i], d[i + 1], d[i + 2]), y = Math.min(d[i], d[i + 1], d[i + 2]), w = d[i + 3] / 255 * ((x - y) / 255) ** 2; r += d[i] * w; a += d[i + 1] * w; b += d[i + 2] * w; s += w; } const m = Math.max(r, a, b, 1); return [r / m, a / m, b / m]; };

  const tuch = async (flaeche, {logo, wappen, frei} = {}) => {
    const [bild, wp, start] = await Promise.all([logo ? laden(logo) : null, wappen ? laden(wappen).catch(() => null) : null, falte()]);
    const g = flaeche.getContext('webgl2', {antialias: true, alpha: !!frei, premultipliedAlpha: true, preserveDrawingBuffer: !!frei, powerPreference: 'high-performance'}); if (!g) throw Error('Kein WebGL');
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, q] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const s = g.createShader(t); g.shaderSource(s, q); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s)); g.attachShader(p, s); } g.linkProgram(p); const o = {p}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; o[n] = g.getUniformLocation(p, n); } for (const n of ['p', 'n', 'u']) o['_' + n] = g.getAttribLocation(p, n); return o; };
    const PT = prog(VT, FT), PB = prog(VB, FB), PH = prog(VH, FH), PS = prog(VS, FS);
    const textur = i => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (i) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE); return t; };
    const tl = textur(bild), tw = textur(wp), farbe = bild ? ton(bild) : [.5, .6, 1];
    // Feineres Netz fuers Auge: zwischen den Stoffpunkten wird weich ergaenzt
    const FX = (NX - 1) * F + 1, FZ = (NZ - 1) * F + 1, FN = FX * FZ, pos = new Float32Array(FN * 3), nor = new Float32Array(FN * 3), uvk = new Float32Array(FN * 3), idx = new Uint16Array((FX - 1) * (FZ - 1) * 6);
    for (let j = 0, o = 0; j < FZ - 1; j++) for (let i = 0; i < FX - 1; i++) { const k = j * FX + i; idx[o++] = k; idx[o++] = k + FX; idx[o++] = k + 1; idx[o++] = k + 1; idx[o++] = k + FX; idx[o++] = k + FX + 1; }
    for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) { const k = (j * FX + i) * 3; uvk[k] = (i / (FX - 1) - .5) * BX; uvk[k + 1] = (j / (FZ - 1) - .5) * BZ; }
    const puffer = (d, art = g.ARRAY_BUFFER, w = g.STATIC_DRAW) => { const b = g.createBuffer(); g.bindBuffer(art, b); g.bufferData(art, d, w); return b; }, bp = puffer(pos, g.ARRAY_BUFFER, g.DYNAMIC_DRAW), bn = puffer(nor, g.ARRAY_BUFFER, g.DYNAMIC_DRAW), bu = puffer(uvk, g.ARRAY_BUFFER, g.DYNAMIC_DRAW), bi = puffer(idx, g.ELEMENT_ARRAY_BUFFER), bq = puffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), STAUB = 170, bs = puffer(new Float32Array(Array.from({length: STAUB * 2}, (_, i) => i % 2 ? 0 : i / 2 + 1)));
    function netz(p) {
      const w = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
      for (let c = 0; c < 3; c++) {
        for (let j = 0; j < NZ; j++) { const z = j * F * FX; for (let i = 0; i < NX; i++) { const k = j * NX + i, o = (z + i * F) * 3 + c; pos[o] = p[k * 3 + c]; if (i < NX - 1) { const a = p[(k - (i > 0)) * 3 + c], d = p[(k + 1 + (i < NX - 2)) * 3 + c]; pos[o + 3] = w(a, p[k * 3 + c], p[k * 3 + 3 + c], d); } } }
        for (let j = 0; j < NZ - 1; j++) { const a = Math.max(0, j - 1) * F * FX, b = j * F * FX, e = (j + 1) * F * FX, d = Math.min(NZ - 1, j + 2) * F * FX, o = b + FX; for (let i = 0; i < FX; i++) { const q = i * 3 + c; pos[o * 3 + q] = w(pos[a * 3 + q], pos[b * 3 + q], pos[e * 3 + q], pos[d * 3 + q]); } }
      }
      for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) { const k = (j * FX + i) * 3, l = i ? k - 3 : k, r = i < FX - 1 ? k + 3 : k, o = j ? k - FX * 3 : k, u = j < FZ - 1 ? k + FX * 3 : k, ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[u] - pos[o], by = pos[u + 1] - pos[o + 1], bz = pos[u + 2] - pos[o + 2]; const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, m = Math.sqrt(x * x + y * y + z * z) || 1; nor[k] = x / m; nor[k + 1] = y / m; nor[k + 2] = z / m; }
      // Kruemmung fuer den Schatten in den Falten: weit gemessen, mit Vorzeichen nach aussen
      const R = 3; for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) { const k = (j * FX + i) * 3; if (i < R || j < R || i >= FX - R || j >= FZ - R) { uvk[k + 2] = 0; continue; } const a = k - R * 3, b = k + R * 3, c = k - R * FX * 3, d = k + R * FX * 3; uvk[k + 2] = ((pos[a] + pos[b] + pos[c] + pos[d]) * .25 - pos[k]) * nor[k] + ((pos[a + 1] + pos[b + 1] + pos[c + 1] + pos[d + 1]) * .25 - pos[k + 1]) * nor[k + 1] + ((pos[a + 2] + pos[b + 2] + pos[c + 2] + pos[d + 2]) * .25 - pos[k + 2]) * nor[k + 2]; }
      for (const [b, d] of [[bp, pos], [bn, nor], [bu, uvk]]) { g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferSubData(g.ARRAY_BUFFER, 0, d); }
    }
    const s = {p: start.slice(), v: start.slice(), dt: 1 / 60, griff: null, zeit: 0}; netz(s.p);
    const attr = (o, n, b, z) => { if (o < 0) return; g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(o); g.vertexAttribPointer(o, z, g.FLOAT, false, 0, 0); };
    let weg = false, t0 = null, vor = 0, lauf = 0, tot = false;
    const an = {licht: frei ? 1 : 0, glanz: 0, lauf: -2, logo: 0, streif: -1, glut: 0, staub: 0, nah: 0, gier: 0};
    function zeichne(t) {
      const w = flaeche.clientWidth, h = flaeche.clientHeight, q = Math.min(2, devicePixelRatio || 1), W = Math.round(w * q), H = Math.round(h * q); if (!W || !H) return; if (flaeche.width !== W || flaeche.height !== H) { flaeche.width = W; flaeche.height = H; }
      const a = W / H, D = 6.4, hoch = frei ? 1.03 : Math.max(1.5, 1.46 / a) + (Math.max(1.19, 1.1 / a) - Math.max(1.5, 1.46 / a)) * an.nah, tx = frei ? -.05 : -.14 - Math.max(0, hoch - 1.6) * .1, n = 1, fern = 20, P = new Float32Array([D / (hoch * a), 0, 0, 0, 0, D / hoch, 0, 0, 0, 0, -(fern + n) / (fern - n), -1, 0, 0, -2 * fern * n / (fern - n), 0]);
      const gx = Math.sin(an.gier) * D, gz = Math.cos(an.gier) * D, ey = tx + .5, M = mal(P, blick(gx, ey, gz, tx)); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, frei ? 0 : 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
      const horizont = (M[5] * BODEN + M[13]) / (M[7] * BODEN + M[15]);
      if (!frei) { g.useProgram(PH.p); attr(PH._p, 0, bq, 2); g.uniform1f(PH.L, an.licht); g.uniform1f(PH.G, an.glut); g.uniform1f(PH.A, a); g.uniform1f(PH.B, horizont); g.uniform3fv(PH.C, farbe); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      if (bild && an.logo > 0) { const v = bild.height / bild.width, b = v > .82 ? .82 / v : 1, hh = b * v * 2, y0 = BODEN + .015; g.useProgram(PB.p); attr(PB._p, 0, bq, 2); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tl); g.uniform1i(PB.T, 0); g.uniformMatrix4fv(PB.M, false, M); g.uniform4f(PB.R, -b, y0, b, y0 + hh); g.uniform1f(PB.L, an.logo); g.uniform1f(PB.S, an.streif); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.uniform1f(PB.Y, 1); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.enable(g.DEPTH_TEST); g.uniform1f(PB.Y, 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.BLEND); }
      if (!weg) { g.enable(g.DEPTH_TEST); g.useProgram(PT.p); attr(PT._p, 0, bp, 3); attr(PT._n, 0, bn, 3); attr(PT._u, 0, bu, 3); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, bi); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tw); g.uniform1i(PT.W, 0); g.uniformMatrix4fv(PT.M, false, M); g.uniform3f(PT.A, gx, ey, gz); g.uniform1f(PT.L, an.licht); g.uniform1f(PT.S, an.glanz); g.uniform1f(PT.K, an.lauf); g.uniform3f(PT.G, farbe[0] * an.glut, farbe[1] * an.glut, farbe[2] * an.glut); g.drawElements(g.TRIANGLES, idx.length, g.UNSIGNED_SHORT, 0); }
      if (an.staub > 0) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.useProgram(PS.p); attr(PS._p, 0, bs, 2); g.uniformMatrix4fv(PS.M, false, M); g.uniform1f(PS.Z, t); g.uniform1f(PS.Q, H / 420); g.uniform1f(PS.G, an.staub); g.uniform3fv(PS.C, farbe); g.drawArrays(g.POINTS, 0, STAUB); g.depthMask(true); g.disable(g.BLEND); }
    }
    // Ablauf in Sekunden: Licht auf dem Tuch, Griff und Zug nach oben in Zeitlupe, dann das Logo im Licht
    const ZUG = 2.5, DAUER = 2.7;
    function stand(t, dt) {
      an.licht = weich(t / 1.9); an.glanz = glatt(.3, .9, t) * (1 - glatt(1.9, 2.5, t)); an.lauf = -1.5 + 3 * weich((t - .4) / 2); an.nah = weich((t - 1) / 5.4); an.gier = .1 * (1 - weich(t / 6));
      const z = (t - ZUG) / DAUER; an.logo = z < 0 ? 0 : .1 + .9 * glatt(.3, .95, z); an.glut = glatt(.35, 1, z); an.staub = glatt(.6, 1.3, z); an.streif = z > .8 ? -.3 + 1.6 * weich((t - ZUG - DAUER * .8) / 1.7) : -1; if (an.streif > 1.25) an.streif = -1;
      if (z < 0 || weg) return;
      if (!s.griff) s.griff = {y: 0, z: 0, eng: 1, l: Array.from({length: N}, (_, k) => k).filter(k => Math.hypot(ruhe[k * 2] - .04, ruhe[k * 2 + 1]) < .17).map(k => [k, s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]])};
      const k = Math.min(1.25, z), hub = k * k * (.55 + .75 * k); s.griff.y = hub * 4.5; s.griff.z = -.25 * k * k; s.griff.eng = 1 - .45 * glatt(0, .3, z);
      const teil = Math.max(1, Math.ceil(dt / .019)); for (let i = 0; i < teil; i++) schritt(s, Math.max(.004, dt / teil), 10, .986, .04); netz(s.p);
      if (z > 1.24) weg = true;
    }
    const d = {farbe, bild: (t, dt = 1 / 60) => { stand(t, dt); zeichne(t); }, standbild: () => zeichne(0), fertig: () => weg,
      start: melde => { const male = jetzt => { if (tot) return; t0 ??= jetzt; const dt = Math.min(.05, (jetzt - t0) / 1000), t = vor += dt; t0 = jetzt; d.bild(t, dt); melde?.(t); lauf = requestAnimationFrame(male); }; lauf = requestAnimationFrame(male); },
      ende: () => { tot = true; cancelAnimationFrame(lauf); g.getExtension('WEBGL_lose_context')?.loseContext(); }};
    return d;
  };
  tuch.falte = falte; return tuch;
})();
