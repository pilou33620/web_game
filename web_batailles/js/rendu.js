// Rendu : terrain peint, figurines instanciées, ombres planaires longues, fumée.
const T3 = THREE, vue = document.getElementById('vue'), sur = document.getElementById('sur'), g2 = sur.getContext('2d');
const R = new T3.WebGLRenderer({ canvas: vue, antialias: true, stencil: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.autoClear = true;
const scene = new T3.Scene(), cam3 = new T3.PerspectiveCamera(38, 1, 1, 4000);
const E = [-400, -440, 800, 800]; // emprise du terrain : x0, z0, largeur, profondeur
const alea = s => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const borne = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, liss = (a, b, v) => { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let haut = () => 0;

// Bruit répétable 256² : sert au grain, aux nuages et à la fumée
const bruit = (() => {
  const N = 256, r = alea(7), d = new Uint8Array(N * N * 4), f = new Float32Array(N * N);
  for (const [p, a] of [[4, .5], [8, .25], [16, .13], [32, .08], [64, .04]]) {
    const g = Array.from({ length: p * p }, r), s = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * p, v = y / N * p, i = u | 0, j = v | 0, a0 = s(u - i), b0 = s(v - j), q = (m, n) => g[(n % p) * p + m % p];
      f[y * N + x] += a * mix(mix(q(i, j), q(i + 1, j), a0), mix(q(i, j + 1), q(i + 1, j + 1), a0), b0);
    }
  }
  for (let i = 0; i < N * N; i++) { const v = borne((f[i] - .25) * 2, 0, 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = new T3.DataTexture(d, N, N); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
const U = { uH: { value: null }, uN: { value: bruit }, uT: { value: 0 }, uE: { value: new T3.Vector4(...E) }, uL: { value: new T3.Vector3(-.70, .55, .30).normalize() }, uD: { value: 300 }, uFog: { value: new T3.Color(0x59605a) }, uC: { value: new T3.Vector3() }, uSol: { value: null }, uM: { value: null }, uG: { value: null }, uSolF: { value: null }, uV: { value: new T3.Vector4(0, 0, 0, 1) }, uTr: { value: null }, uPv: { value: new Float32Array(64) }, uFe: { value: null }, uF: { value: new T3.Vector3(0, 0, 0) } };
const COMMUN = `precision highp float; uniform sampler2D uH,uN; uniform float uT,uD; uniform vec4 uE; uniform vec3 uL,uFog,uC;
float H(vec2 p){return texture2D(uH,(p-uE.xy)/uE.zw).r;}`;
const FRAG = COMMUN + `
vec3 eclaire(vec3 c,vec3 n){return c*(vec3(.47,.50,.60)*(.65+.35*n.y)+vec3(1.18,1.0,.74)*max(dot(n,uL),0.));}
vec3 fini(vec3 c,vec3 w){ float n=texture2D(uN,w.xz/460.+uT*.0012).r; c*=mix(.66,1.10,smoothstep(.30,.62,n));
 float d=distance(w,uC)/uD; float f=smoothstep(1.25,4.2,d)*.85; f+=smoothstep(1.1,2.,d)*.18*texture2D(uN,w.xz/300.-uT*.002).r; c=mix(c,uFog,clamp(f,0.,1.)); return c;}`;

function distEnceinte(P, x, z) { let d = 1e9, dedans = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], ux = bx - ax, uz = bz - az, t = borne(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) dedans = !dedans; } return dedans ? d : -d; }
// Matières vues de près, 512² répétable : brins d'herbe (rouge), terre et cailloux (vert), épis et chaume (bleu)
U.uG.value = (() => {
  const N = 512, r = alea(21), d = new Uint8Array(N * N * 4).fill(255);
  const couche = (k, n, trace) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, v = r() * 255 | 0, a = r(), b = r(); for (const X of [x, x < 40 ? x + N : x - N]) for (const Y of [y, y < 40 ? y + N : y - N]) if (X > -40 && X < N + 40 && Y > -40 && Y < N + 40) trace(g, X, Y, v, a, b); }
    const I = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) d[i * 4 + k] = I[i * 4]; };
  const gris = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  couche(0, 11000, (g, x, y, v, a, b) => { const q = (a - .5) * 1.5; g.strokeStyle = gris(v, .7); g.lineWidth = 1 + b * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q * 3, y - 6 - b * 5, x + q * 10, y - 9 - b * 9); g.stroke(); });
  couche(1, 5200, (g, x, y, v, a, b) => { const q = 1 + b * b * b * 7; g.fillStyle = gris(20, .5); g.beginPath(); g.ellipse(x + q * .45, y + q * .3, q, q * .75, a * 3, 0, 7); g.fill(); g.fillStyle = gris(90 + v * .6 | 0, .85); g.beginPath(); g.ellipse(x, y, q, q * .7, a * 3, 0, 7); g.fill(); });
  couche(2, 15000, (g, x, y, v, a, b) => { g.strokeStyle = gris(v, .8); g.lineWidth = 1.5 + b * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (a - .5) * 5, y - 4 - b * 4); g.stroke(); });
  const t = new T3.DataTexture(d, N, N); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
// ---------- Terrain ----------
// Le sol peint ondule (voir le shader du terrain) : où apparaît vraiment un point peint en (x, z)
function ondule(x, z) { const d = bruit.image.data, n = (u, v) => d[((v * 256 & 255) * 256 + (u * 256 & 255)) * 4] / 255 - .5; return [x - 16 * n(x / 240, z / 240), z - 16 * n(z / 240 + .3, x / 240 + .3)]; }
const PAL = { ete: ['#3f5b31', '#4b6a35', '#35532f', '#5a7038', '#a8803e', '#b98c46', '#8f6f3e', '#6f5f37', '#476332', '#7d6a3b'], automne: ['#3c4b28', '#4a5a2c', '#56622f', '#6b6531', '#8d7038', '#a17e3f', '#63492e', '#34452a', '#77683a', '#465229'] };
const MATIERE = [0, 1, 0, 0, 2, 2, 3, 3, 1, 2]; // de chaque couleur de PAL : 0 herbe, 1 cultures en rangs, 2 blé ou chaume, 3 labour ; 4 : terre battue
function courbe(P, n = 14) { // Catmull-Rom
  const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    for (let k = 0; k < n; k++) { const t = k / n, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([q(0), q(1)]); } }
  o.push(P[P.length - 1]); return o;
}
function peindre(B) {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / E[2], r = alea(B.graine || (B.automne ? 31 : 12)), pal = B.automne ? PAL.automne : PAL.ete;
  const nappe = fond => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(k, k); g.translate(-E[0], -E[1]); g.fillStyle = fond; g.fillRect(...E); g.lineJoin = g.lineCap = 'round'; return g; }, champs = nappe('#000'), voies = nappe('#000'); // champs : sens des rangs, matière ; voies : route, rivière
  g.scale(k, k); g.translate(-E[0], -E[1]); g.fillStyle = pal[0]; g.fillRect(E[0], E[1], E[2], E[3]);
  const L = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], ds = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  (function coupe(a, b, c2, d, n) {
    const w = ds(a, b) + ds(d, c2), h = ds(a, d) + ds(b, c2);
    if (n > 3 && w * h < 9000 + r() * 24000 || n > 11) {
      const cz = (a[1] + c2[1]) / 2, or = Math.exp(-(((cz - (B.automne ? 40 : 2)) / 38) ** 2)) * .55; // blés mûrs au centre
      g.save(); g.beginPath(); for (const p of [a, b, c2, d]) g.lineTo(...p); g.closePath(); g.clip();
      const i = r() < or ? 4 + (r() * 2 | 0) : r() * pal.length | 0, an = (Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() < .5 ? 0 : Math.PI / 2) + Math.PI) % Math.PI;
      g.globalAlpha = .92; g.fillStyle = pal[i]; g.fill(); g.restore();
      champs.fillStyle = `rgb(${an / Math.PI * 255 | 0},${MATIERE[i] * 63},0)`; for (const q of [g, champs]) { q.beginPath(); for (const p of [a, b, c2, d]) q.lineTo(...p); q.closePath(); } champs.fill();
      champs.strokeStyle = '#000'; champs.lineWidth = 2.6; champs.stroke(); g.globalAlpha = .5; g.strokeStyle = pal[0]; g.lineWidth = 3; g.stroke(); g.globalAlpha = .3; g.strokeStyle = '#161d0e'; g.lineWidth = .9; g.stroke(); return; // talus d'herbe entre les parcelles
    }
    const t = .35 + r() * .3, u = borne(t + (r() - .5) * .22, .25, .75);
    if (w > h) { const p = L(a, b, t), q = L(d, c2, u); coupe(a, p, q, d, n + 1); coupe(p, b, c2, q, n + 1); } else { const p = L(a, d, t), q = L(b, c2, u); coupe(a, b, q, p, n + 1); coupe(p, q, c2, d, n + 1); }
  })([E[0], E[1] - 60], [E[0] + E[2], E[1] + 30], [E[0] + E[2], E[1] + E[3]], [E[0], E[1] + E[3]], 0);
  g.globalAlpha = 1;
  // grandes taches chaudes et sombres
  for (let i = 0; i < 260; i++) { const x = E[0] + r() * E[2], z = E[1] + r() * E[3], q = 14 + r() * 46, G = g.createRadialGradient(x, z, 0, x, z, q), s = r() < .5 ? '20,30,14' : r() < .5 ? '190,140,66' : '92,66,36'; G.addColorStop(0, `rgba(${s},.20)`); G.addColorStop(1, `rgba(${s},0)`); g.fillStyle = G; g.fillRect(x - q, z - q, 2 * q, 2 * q); }
  const trait = (P, w, s, a) => { g.globalAlpha = a; g.strokeStyle = s; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (const p of P) g.lineTo(...p); g.stroke(); };
  const profil = (P, w, canal) => { voies.globalCompositeOperation = 'lighter'; const n = 15; voies.strokeStyle = canal ? '#001100' : '#110000'; for (let i = 0; i < n; i++) { voies.lineWidth = 2 * w * (1 - i / n); voies.beginPath(); for (const p of P) voies.lineTo(...p); voies.stroke(); } }; // 1 dans l'axe, ½ au bord, 0 à une largeur
  if (B.riviere) { const P = courbe(B.riviere.slice(1)), w = B.riviere[0]; trait(P, w + 12, '#2f3c1f', .35); trait(P, w + 6, '#6b5c36', .5); trait(P, w + 2, '#1d2c33', 1); trait(P, w - 2, '#2b4654', 1); profil(P, w, 1); }
  for (const [w, ...P0] of B.routes) { const P = courbe(P0); profil(P, w, 0); trait(P, w + 3.4, '#33301a', .30); trait(P, w + 1, '#6d5233', .8); trait(P, w, '#a57f54', .95); trait(P, w * .55, '#bd9768', .55); trait(P.map(p => [p[0] - w * .2, p[1]]), .45, '#6d5233', .5); trait(P.map(p => [p[0] + w * .2, p[1]]), .45, '#6d5233', .5); }
  for (const [x, z, q, sorte] of B.villages) { const G = g.createRadialGradient(x, z, 2, x, z, 14 + q * 2); G.addColorStop(0, 'rgba(120,92,58,.75)'); G.addColorStop(1, 'rgba(120,92,58,0)'); g.globalAlpha = 1; g.fillStyle = G; g.fillRect(x - 40, z - 40, 80, 80); champs.fillStyle = '#00ff00'; champs.beginPath(); champs.arc(x, z, sorte === 'v' ? 8 + q : 13, 0, 7); champs.fill(); }
  for (const [x, z, q] of B.bois) { const G = g.createRadialGradient(x, z, 2, x, z, q * 1.5); G.addColorStop(0, 'rgba(22,32,14,.6)'); G.addColorStop(1, 'rgba(22,32,14,0)'); g.fillStyle = G; g.fillRect(x - 2 * q, z - 2 * q, 4 * q, 4 * q); }
  const M = champs.getImageData(0, 0, S, S), V = voies.getImageData(0, 0, S, S).data; for (let i = 0; i < V.length; i += 4) { M.data[i + 2] = V[i]; M.data[i + 3] = V[i + 1]; }
  U.uM.value?.dispose(); const m = U.uM.value = new T3.DataTexture(new Uint8Array(M.data.buffer), S, S); m.magFilter = m.minFilter = T3.LinearFilter; m.needsUpdate = true; champs.canvas.width = voies.canvas.width = 0; // Safari garde sinon leur mémoire
  const t = new T3.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}
function terrain(B) {
  haut = B.relief; FORT.B = B; if (B.fort) { preparerFort(B); haut = (x, z) => profilFort(B, x, z)[0]; } const N = B.fort ? 1024 : 192, d = new Uint16Array(N * N * 2), demi = T3.DataUtils.toHalfFloat; // rouge : où marchent les hommes ; vert : terrain dessiné
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = E[0] + (i + .5) / N * E[2], z = E[1] + (j + .5) / N * E[3], [a, b] = B.fort ? profilFort(B, x, z) : [haut(x, z)]; d[(j * N + i) * 2] = demi(a); d[(j * N + i) * 2 + 1] = demi(b ?? a); }
  const th = new T3.DataTexture(d, N, N, T3.RGFormat, T3.HalfFloatType); th.magFilter = th.minFilter = T3.LinearFilter; th.needsUpdate = true;
  U.uH.value?.dispose(); U.uH.value = th; U.uSol.value?.dispose(); U.uSol.value = peindre(B); U.uSolF.value?.dispose(); U.uSolF.value = B.fort ? peindreFort(B) : null; U.uF.value.set(...(B.fort ? [B.fort.x - TAILLE_SOL / 2, B.fort.z - TAILLE_SOL / 2, TAILLE_SOL] : [0, 0, 0]));
  const g = new T3.PlaneGeometry(E[2], E[3], B.fort ? 330 : 160, B.fort ? 330 : 160); g.rotateX(-Math.PI / 2); g.translate(E[0] + E[2] / 2, 0, E[1] + E[3] / 2);
  if (B.fort) { const p = g.attributes.position, serrer = (v, c, a, b) => { const t = (v - a) / (b - a), u = .2, w = .8, L = c - 92, R_ = c + 92; return t < u ? mix(a, L, t / u) : t > w ? mix(R_, b, (t - w) / (1 - w)) : mix(L, R_, (t - u) / (w - u)); }; for (let i = 0; i < p.count; i++) { p.setX(i, serrer(p.getX(i), B.fort.x, E[0], E[0] + E[2])); p.setZ(i, serrer(p.getZ(i), B.fort.z, E[1], E[1] + E[3])); } } // maillage resserré autour du fort
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: U, vertexShader: COMMUN + `varying vec3 w;void main(){w=vec3(position.x,texture2D(uH,(position.xz-uE.xy)/uE.zw).g,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    extensions: { derivatives: true }, fragmentShader: FRAG + `uniform sampler2D uSol,uSolF,uM,uG,uTr;uniform vec3 uF;varying vec3 w;vec3 TR(vec2 p){return texture2D(uTr,(p-vec2(-210.,-218.))/420.).rgb;}float V(vec2 p){return texture2D(uH,(p-uE.xy)/uE.zw).g;}
    float rangs(float x,float pas,float px){return sin(x*6.2832/pas)*(1.-smoothstep(.22,.5,px/pas));} // s'efface avant de moirer
    vec3 G(vec2 p){return texture2D(uG,p/15.).rgb*.6+texture2D(uG,vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)/43.).rgb*.4;}
    float epais(float m){return m<.5?.25:m<1.5?.55:m<2.5?1.:0.;} // hauteur apparente d'une parcelle
    void main(){
     float n1=texture2D(uN,w.xz/37.).r,sec=texture2D(uN,w.zx/150.+.4).r; vec2 p=w.xz+(vec2(texture2D(uN,w.xz/240.).r,texture2D(uN,w.zx/240.+.3).r)-.5)*16.,uv=(p-uE.xy)/uE.zw,dv=fwidth(w.xz); float px=max(dv.x,dv.y);
     vec3 c=texture2D(uSol,uv).rgb,t=G(w.xz),b3=t-G(w.xz-uL.xz*.22); float fo=0.; // b3 : pente des brins et des mottes face au soleil
     if(uF.z>0.){vec2 q=(w.xz-uF.xy)/uF.z; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){vec4 f=texture2D(uSolF,q); c=mix(c,f.rgb,f.a); fo=f.a;}}
     float e=uF.z>0.?1.:2.; vec3 n=normalize(vec3(V(w.xz-vec2(e,0.))-V(w.xz+vec2(e,0.)),2.*e,V(w.xz-vec2(0.,e))-V(w.xz+vec2(0.,e)))*vec3(2.5,1.,2.5));
     vec2 bord=uv+(t.rb-.5)*1.6/uE.zw; vec4 m=texture2D(uM,(floor(bord*2048.)+.5)/2048.),v=texture2D(uM,uv); float mat=m.g*4.05,a=m.r*3.1416; vec2 dir=vec2(-sin(a),cos(a)); float x=dot(w.xz,dir)+(n1-.5)*1.2;
     vec3 d; vec2 pente=vec2(0.); // matière de la parcelle
     if(mat<.5){ d=c*(.50+1.0*t.r); d=mix(d,d*vec3(1.30,1.08,.72),smoothstep(.42,.66,sec)*.8); }
     else if(mat<1.5){ float s=rangs(x,1.5,px); d=mix(c*(.55+.9*t.r),vec3(.36,.27,.17)*(.6+.8*t.g),smoothstep(.1,.8,s+t.r-.5)*.75); pente=dir*rangs(x+.37,1.5,px)*.22; }
     else if(mat<2.5){ float s=rangs(x,1.1,px)*.6+rangs(x,7.7,px)*.5; d=c*(.52+1.0*t.b)*(1.+.16*s); }
     else if(mat<3.5){ d=c*(.55+.9*t.g); pente=dir*rangs(x,1.7,px)*.55; }
     else d=mix(c,vec3(.47,.37,.24),.6)*(.62+.76*t.g);
     d*=(.78+.44*n1)*(1.+1.3*dot(b3,mat<1.5?vec3(1.,0.,0.):mat<2.5?vec3(0.,0.,1.):vec3(0.,1.3,0.)));
     float ici=epais(mat),sol=epais(texture2D(uM,bord+uL.xz*1.5/uE.zw).g*4.05),der=epais(texture2D(uM,bord-uL.xz*.9/uE.zw).g*4.05); d*=1.-.42*max(sol-ici,0.)+.30*max(ici-sol,0.); d*=1.-.12*max(ici-der,0.); // ombre et liseré au bord des cultures hautes
     vec3 tr=TR(w.xz); float fl=min(tr.r,1.)*(.75+.5*t.r)*(mat>2.5?.5:1.); // herbe et blé couchés, puis boue
     d=mix(d,mix(c*vec3(1.02,.90,.66)*(.62+.76*t.b),vec3(.37,.29,.18)*(.55+.9*t.g),smoothstep(.55,1.05,fl)*.7),min(fl,1.)*.85); pente*=1.-.7*min(fl,1.);
     c=mix(d,c*mix(.72+.56*t.g,.66+.68*t.r,step(c.r,c.g))*(.85+.3*n1),fo); // le fort garde son sol peint, avec du grain
     float r=(v.b+(t.g-.5)*.16)*(1.-fo),ch=smoothstep(.44,.53,r); // chemin : bas-côté usé, ornières, milieu plus clair
     c=mix(c,vec3(.40,.31,.19)*(.5+t.g),smoothstep(.28,.46,r)*.45*(1.-ch));
     c=mix(c,vec3(.58,.45,.30)*(.58+.84*t.g)*(1.-.24*exp(-pow((v.b-.76)/.085,2.)))*(1.+.07*smoothstep(.86,.97,v.b)),ch);
     if(tr.g+tr.b>.02){ c=mix(c,vec3(.44,.33,.21)*(.5+1.1*t.g),min(tr.b*1.15,1.)*.85); c*=1.-.35*min(tr.g,1.); // trou de boulet et sa terre
      vec3 x0=TR(w.xz-vec2(.35,0.)),x1=TR(w.xz+vec2(.35,0.)),z0=TR(w.xz-vec2(0.,.35)),z1=TR(w.xz+vec2(0.,.35)); pente+=vec2((x0.b-x1.b)*.5-(x0.g-x1.g)*1.3,(z0.b-z1.b)*.5-(z0.g-z1.g)*1.3)*1.2; }
     n=normalize(n+vec3(pente.x,0.,pente.y)*(1.-ch*.8)*(1.-fo*.5)); c=eclaire(c*1.22,n);
     float ri=v.a*(1.-fo); if(ri>.3){ float ea=smoothstep(.485,.515,ri+(n1-.5)*.05); // rivière : berge humide, fond, rides et reflets du ciel
      c*=1.-.45*smoothstep(.3,.5,ri); vec2 q=w.xz; float f=uT*.5; // rides étirées dans le sens du courant
      vec2 o=vec2(texture2D(uN,vec2(q.x-f*2.,q.y*2.2)/11.).r-texture2D(uN,vec2(q.x-f*1.2,q.y*2.)/8.+.5).r,texture2D(uN,vec2(q.x-f,q.y*2.4)/9.+.2).r-texture2D(uN,vec2(q.x-f*1.6,q.y*2.1)/13.+.7).r);
      vec3 N=normalize(vec3(o.x*.35,1.,o.y*.5)),vu=normalize(uC-w); float fr=.04+.96*pow(1.-max(dot(N,vu),0.),4.);
      vec3 l=mix(vec3(.24,.27,.17),vec3(.09,.19,.22),smoothstep(.5,.74,ri)); l=mix(l,vec3(.42,.55,.66),clamp(fr+.20+o.y*.22+o.x*.10,0.,.8)); l+=vec3(1.,.88,.66)*pow(max(dot(reflect(-uL,N),vu),0.),60.)*.7; l+=.12*(1.-smoothstep(0.,.03,abs(ri-.525)))*smoothstep(.45,.6,t.b);
      c=mix(c,l,ea); }
     gl_FragColor=vec4(fini(c,w),1.);}` }));
  m.frustumCulled = false; m.renderOrder = 0; return m;
}

// ---------- Géométries ----------
class Geo { // accumulateur : position, normale, couleur, aP(masque teinte, membre, arme, pivot), origine
  p = []; n = []; c = []; a = []; o = []; org = [0, 0];
  tri(P, N, c, a) { const k = new T3.Color(c); for (const v of P) { this.p.push(...v); this.n.push(...N); this.c.push(k.r, k.g, k.b); this.a.push(...a); this.o.push(...this.org); } }
  face(a, b, c, d, col, A, T) { const P = [a, b, c, d].map(v => T ? T(v) : v), u = P[1].map((v, i) => v - P[0][i]), w = P[2].map((v, i) => v - P[0][i]); let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...N) || 1; N = N.map(v => v / l); this.tri([P[0], P[1], P[2]], N, col, A); if (d !== c) this.tri([P[0], P[2], P[3]], N, col, A); }
  boite(x, y, z, sx, sy, sz, col, A = [0, 0, 0, 0], T, toit) { // toit : couleur du dessus différente
    sx /= 2; sy /= 2; sz /= 2; const v = (i, j, k) => [x + i * sx, y + j * sy, z + k * sz];
    this.face(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), toit || col, A, T);
    this.face(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), col, A, T); this.face(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), col, A, T);
    this.face(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), col, A, T); this.face(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), col, A, T);
  }
  tube(y, z0, z1, r0, r1, n, col, T, x = 0) { for (let i = 0; i < n; i++) { const p = (k, r, z) => [x + Math.cos(k / n * 6.2832) * r, y + Math.sin(k / n * 6.2832) * r, z]; this.face(p(i, r0, z0), p(i, r1, z1), p(i + 1, r1, z1), p(i + 1, r0, z0), col, [0, 0, 0, 0], T); for (const [z, r] of [[z0, r0], [z1, r1]]) this.face([x, y, z], z === z0 ? p(i, r, z) : p(i + 1, r, z), z === z0 ? p(i + 1, r, z) : p(i, r, z), [x, y, z], col, [0, 0, 0, 0], T); } } // volume tourné le long de z
  fin(G = new T3.BufferGeometry()) { G.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); G.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); G.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3)); G.setAttribute('aP', new T3.Float32BufferAttribute(this.a, 4)); G.setAttribute('aO', new T3.Float32BufferAttribute(this.o, 2)); return G; }
}
const GEO = {
  inf(coiffe) { const g = new Geo, P = coiffe === 'chs' ? '#3a4650' : '#d9d6c8', ep = { gre: '#d8362a', chs: '#4fae5a' }[coiffe]; for (const s of [-1, 1]) g.boite(s * .16, .38, 0, .23, .76, .27, P, [0, s, 0, .76]);
    g.boite(0, 1.08, 0, .62, .68, .38, '#fff', [1, 0, 0, 0]); g.boite(0, 1.1, -.2, .17, .6, .04, '#e8e4d6'); g.boite(0, 1.12, .27, .44, .42, .2, '#5b4128');
    for (const s of [-1, 1]) g.boite(s * .4, 1.1, -.06, .18, .58, .24, '#fff', [1, 0, 0, 0]);
    g.boite(0, 1.55, 0, .28, .26, .28, '#d9a57c'); if (coiffe === 'gre') { g.boite(0, 1.98, 0, .5, .64, .46, '#2a1d16', undefined, undefined, '#3d2c21'); g.boite(.27, 2.15, 0, .12, .5, .14, ep); } else { g.boite(0, 1.84, 0, .38, .36, .38, '#1d1d22', undefined, undefined, '#34343c'); g.boite(0, 2.1, -.12, .11, .24, .11, ep || '#d33a2c'); }
    if (ep) for (const s of [-1, 1]) g.boite(s * .38, 1.42, 0, .28, .1, .32, ep);
    g.boite(.36, 1.55, -.12, .07, 1.5, .08, '#4c3320', [0, 0, 1, 1.1]); g.boite(.36, 2.5, -.12, .04, .5, .04, '#dfe5ea', [0, 0, 1, 1.1]); return g; },
  gre: () => GEO.inf('gre'), chs: () => GEO.inf('chs'),
  grav() { const g = new Geo, r = alea(17), C = ['#8d8069', '#a3907a', '#8e4a33', '#5b4936', '#b9a88a']; for (let i = 0; i < 11; i++) { const a = r() * 6.3, d = r() * 1.5, t = .25 + r() * .5, c = Math.cos(a * 3), s = Math.sin(a * 3), long = i > 8; g.boite(0, 0, 0, long ? 2.2 : t * 1.5, long ? .18 : t, long ? .2 : t, C[long ? 3 : i % 5], [0, 0, 0, 0], ([x, y, z]) => [Math.cos(a) * d + x * c - z * s, .15 + (1.5 - d) * .35 + y + (long ? x * .3 : 0), Math.sin(a) * d + x * s + z * c]); } return g; },
  pieu() { const g = new Geo; for (const [x, q] of [[-.3, .85], [.3, .6]]) { const c = Math.cos(q), n = Math.sin(q), T = ([X, Y, Z]) => [X + x, Y * c + Z * n, Z * c - Y * n]; g.boite(0, 1.1, 0, .17, 2.6, .17, '#8a6238', undefined, T); g.boite(0, 2.55, 0, .09, .4, .09, '#e9d3a2', undefined, T); } return g; },
  ech() { const g = new Geo, T = ([x, y, z]) => [x, y * .955 - .6, z - y * .3]; for (const s of [-1, 1]) g.boite(s * .62, 4.6, 0, .17, 10, .17, '#a87d49', undefined, T); for (let i = 0; i < 12; i++) g.boite(0, .5 + i * .78, 0, 1.3, .13, .15, '#d9b77c', undefined, T); return g; },
  cav() { const g = new Geo, B = '#5a3a24'; for (const [x, z, s] of [[-.22, -.75, 1], [.22, -.75, -1], [-.22, .75, -1], [.22, .75, 1]]) g.boite(x, .5, z, .17, 1, .2, '#3d2718', [0, s, 0, 1]);
    g.boite(0, 1.25, 0, .62, .66, 2, B, [.0, 0, 0, 0]); g.boite(0, 1.75, -1.12, .28, .85, .42, B); g.boite(0, 2.1, -1.42, .24, .3, .62, B); g.boite(0, 1.2, 1.12, .14, .75, .2, '#1f1510'); g.boite(0, 1.62, .1, .7, .12, .95, '#fff', [1, 0, 0, 0]);
    for (const s of [-1, 1]) g.boite(s * .38, 1.5, 0, .18, .62, .28, '#e6e0cf'); g.boite(0, 2.08, .05, .6, .72, .4, '#fff', [1, 0, 0, 0]); g.boite(0, 2.12, -.17, .4, .5, .06, '#d6d2c4');
    for (const s of [-1, 1]) g.boite(s * .4, 2.08, -.05, .17, .55, .22, '#fff', [1, 0, 0, 0]); g.boite(0, 2.58, .05, .28, .26, .28, '#d9a57c'); g.boite(0, 2.84, .05, .36, .32, .42, '#c9a24a', undefined, undefined, '#1b1a1e'); g.boite(0, 2.98, .2, .1, .3, .36, '#1b1a1e');
    g.boite(.42, 2.75, -.1, .05, 1.1, .07, '#e6ecef', [0, 0, 1, 2.1]); return g; },
  fut_(g, y, z, L, e, c, c2) { const T = ([a, b, w]) => [a, b - w * .06, w]; for (const [a, b, p, q, k] of [[0, .1, .2, .3, c2], [.1, .16, .34, .34, c2], [.16, .42, .3, .27, c], [.42, .47, .32, .32, c2], [.47, .9, .25, .2, c], [.9, .95, .27, .27, c2], [.95, 1, .25, .24, c]]) g.tube(y, z - b * L, z - a * L, q * e, p * e, 9, k, T); g.tube(y, z - L - .02, z - L + .01, .13 * e, .13 * e, 7, '#0e0d0c', T); g.boite(0, y, z - L * .44, .95 * e, .2, .2, c2, undefined, T); }, // culasse, renforts, volée et bouche
  can() { const g = new Geo, b = '#5f6c46', f = '#2f3029'; for (const s of [-1, 1]) { const n = 12, R_ = 1, x = s * .88; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, c = Math.cos(a), q = Math.sin(a), T = ([X, Y, Z]) => [x + X, 1 + (Y + R_ - .1) * c - Z * q, (Y + R_ - .1) * q + Z * c]; g.boite(0, 0, 0, .17, .2, .54, b, undefined, T); g.boite(0, .1, 0, .2, .05, .54, f, undefined, T); if (i % 2) g.boite(0, -.42, 0, .1, .8, .1, b, undefined, T); } g.tube(0, -.16, .16, .2, .2, 7, f, ([X, Y, Z]) => [x + Z, 1 + Y, X]); }
    g.boite(0, 1, 0, 1.7, .2, .2, f); for (const s of [-1, 1]) g.boite(0, 0, 0, .16, .5, 3.3, b, undefined, ([X, Y, Z]) => [s * .33 + X, .86 + Y - (Z + .9) * .25, Z + .9]); g.boite(0, .3, 2.45, .5, .25, .4, f); GEO.fut_(g, 1.42, 1, 2.9, 1, '#c79a3c', '#e0b95a'); return g; },
  canf() { const g = new Geo, b = '#8a5a34', f = '#2b2a28'; for (const s of [-1, 1]) { g.boite(s * .5, .75, .15, .2, .8, 2.5, b); g.boite(s * .5, 1.25, -.35, .2, .3, 1.3, b); for (const z of [-.75, 1]) g.tube(0, -.14, .14, .36, .36, 9, '#5d3d24', ([X, Y, Z]) => [s * .74 + Z, .36 + Y, z + X]); } for (const z of [-.75, 1]) g.boite(0, .4, z, 1.5, .18, .2, f); g.boite(0, .62, .5, .85, .14, 1.5, b); GEO.fut_(g, 1.5, 1.35, 3.9, 1.16, '#4a4d4c', '#63675f'); return g; },
  // Tronc, cœur sombre et bouquets de feuilles découpées sur sept boules ; aO sert de coordonnées de texture, aP.y marque les feuilles
  arbre() { const g = new Geo, r = alea(5), K = [0, 0, 0, 0], F = [1, 1, 0, 0], tige = (a, b, p, q) => { for (let i = 0; i < 6; i++) { const P = (k, [x, y, z], t) => [x + Math.cos(k * 1.0472) * t, y, z + Math.sin(k * 1.0472) * t]; g.face(P(i, a, p), P(i, b, q), P(i + 1, b, q), P(i + 1, a, p), '#5b4430', K); } };
    tige([0, -.3, 0], [.1, 3.4, 0], .36, .2); tige([0, 1.9, 0], [1.3, 3.7, .5], .15, .07); tige([0, 2.2, 0], [-1.1, 3.9, .7], .14, .06); tige([.05, 2.4, 0], [-.2, 4, -1.3], .14, .06);
    const C = [0, 4.9, 0], n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, I = new T3.IcosahedronGeometry(1, 1).attributes.position;
    for (let t = 0; t < I.count; t += 3) { const P = [0, 1, 2].map(j => [I.getX(t + j) * 1.75, 4.8 + I.getY(t + j) * 1.7, I.getZ(t + j) * 1.75]), v = .30 + .05 * (P[0][1] - 3); g.tri(P, n([P[0][0], P[0][1] - 4.3, P[0][2]]), new T3.Color(v, v, v), [1, 0, 0, 0]); }
    for (let b = 0; b < 8; b++) { const a = b * 2.4, y = b ? (b - 1) / 6 : 1.15, q = b ? 1.75 * Math.sqrt(1 - (y - .35) ** 2 * 1.2) : 0, L = [Math.cos(a) * q, 3.6 + y * 2.5, Math.sin(a) * q], t = 1.05 + r() * .4;
      for (let k = 0; k < 10; k++) { const u = r() * 2 - .85, f = r() * 6.3, w = Math.sqrt(Math.max(0, 1 - u * u)), N = n([Math.cos(f) * w, u, Math.sin(f) * w]), P = N.map((v, i) => L[i] + v * t * (.75 + r() * .3)), dehors = n(P.map((v, i) => v - C[i] + (i === 1 ? .8 : 0))), nl = n(dehors.map((v, i) => v * .7 + N[i] * .5 + (i === 1 ? .25 : 0)));
        const face = n(N.map(v => v + (r() - .5) * 1.1)), X = n([face[2] + .01, r() - .5, -face[0]]), Y = [face[1] * X[2] - face[2] * X[1], face[2] * X[0] - face[0] * X[2], face[0] * X[1] - face[1] * X[0]], e = .82 + r() * .4, v = borne(.50 + (P[1] - 3) * .13 + (r() - .5) * .22, .36, 1.12), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [P.map((p, c) => p + (X[c] * i + Y[c] * j) * e), [i / 2 + .5, j / 2 + .5]]);
        for (const T of [[0, 1, 2], [0, 2, 3]]) { g.tri(T.map(i => S[i][0]), nl, new T3.Color(v, v, v * .92), F); g.o.splice(-6, 6, ...T.flatMap(i => S[i][1])); } } } return g; },
};
const VERT = (corps, attr = '') => COMMUN + attr + `
attribute vec3 color; attribute vec4 aP; varying vec3 vC,vN,w; ${''}
void main(){ vec3 q=position,n=normal; vec2 o; vec3 c=color; ${corps}
#ifdef OMBRE
 vec2 s=o+q.xz-uL.xz/uL.y*max(q.y,0.)*ALL; w=vec3(s.x,H(s)+.04,s.y);
#else
 w=vec3(o.x+q.x,H(o)+q.y,o.y+q.z);
#endif
 vC=c; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const V_HOMME = VERT(`float ph=iB.x,a=aP.y*sin(ph)*iB.y*.75, ca=cos(a),sa=sin(a); if(aP.y!=0.){float y=q.y-aP.w; q.yz=vec2(aP.w+y*ca-q.z*sa, q.z*ca+y*sa);}
 if(aP.z>0.){float g=iB.w*1.45,y=q.y-aP.w,cg=cos(g),sg=sin(g); q.yz=vec2(aP.w+y*cg+q.z*sg, q.z*cg-y*sg);}
 q.y+=abs(sin(ph))*iB.y*.12; float f=iB.z*1.5,cf=cos(f),sf=sin(f); q.xy=vec2(q.x*cf+q.y*sf,abs(q.y*cf-q.x*sf)); n.xy=vec2(n.x*cf+n.y*sf,n.y*cf-n.x*sf);
 q*=ECH; float cy=cos(iA.z),sy=sin(iA.z); q.xz=vec2(q.x*cy-q.z*sy,q.x*sy+q.z*cy); n.xz=vec2(n.x*cy-n.z*sy,n.x*sy+n.z*cy); o=iA.xy;
 c=mix(c,iC*(.86+.14*c),aP.x); float vif=1.-abs(iB.z); c=mix(c,iC*1.12,(aP.x>0.?.5:.62)*smoothstep(190.,420.,uD)*vif*(1.-aP.z)); c*=(.96+.2*fract(iA.w*7.3))*(.55+.62*vif);`, `attribute vec4 iA,iB; attribute vec3 iC;`);
const V_ARBRE = VERT(`if(iA.w<0.)q.y-=2.3; q*=abs(iA.w); q.y*=.88+.34*fract(iA.z*5.7); vU=aO; vF=aP.y; // échelle négative : buisson sans tronc
  float cy=cos(iA.z),sy=sin(iA.z); q.xz=vec2(q.x*cy-q.z*sy,q.x*sy+q.z*cy); n.xz=vec2(n.x*cy-n.z*sy,n.x*sy+n.z*cy); q.x+=sin(uT*1.3+iA.x)*.03*q.y; o=iA.xy; c=mix(c,c*iC*(.88+.24*fract(iA.z*9.1)),aP.x);`, `attribute vec4 iA; attribute vec3 iC; attribute vec2 aO; varying vec2 vU; varying float vF;`);
const F_OBJ = FRAG + `varying vec3 vC,vN,w;void main(){gl_FragColor=vec4(fini(eclaire(vC,normalize(vN))*1.12,w),1.);}`;
const F_OMB = `precision highp float;void main(){gl_FragColor=vec4(.40,.43,.52,1.);}`;
// Feuillage : un bouquet de feuilles dessiné une fois, découpé par sa transparence
U.uFe.value = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = alea(13);
  for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 92, l = 13 + r() * 9, v = 120 + r() * 135 | 0; g.save(); g.translate(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d); g.rotate(a + (r() - .5) * 2); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .75, l, 0); g.quadraticCurveTo(0, l * .75, -l, 0); g.fill(); g.strokeStyle = `rgba(60,60,60,.35)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  const D = g.getImageData(0, 0, N, N).data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 8) D[i] = D[i + 1] = D[i + 2] = 170; const t = new T3.DataTexture(new Uint8Array(D.buffer), N, N); t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
const FEUILLE = `uniform sampler2D uFe;varying vec2 vU;varying float vF;float feuille(){vec2 d=fwidth(vU)*256.;return texture2D(uFe,vU).a*(1.+.28*max(0.,log2(max(d.x,d.y))));}`; // garde son volume de loin
const F_ARBRE = FRAG + FEUILLE + `varying vec3 vC,vN,w;void main(){vec3 c=vC;float a=1.;if(vF>.5){float f=feuille();a=clamp((f-.45)/max(fwidth(f),.001)+.5,0.,1.);if(a<.05)discard;c*=.45+.85*texture2D(uFe,vU).r;}vec3 n=normalize(vN);gl_FragColor=vec4(fini((eclaire(c,n)+c*vec3(.22,.20,.06)*max(-dot(n,uL),0.)*vF)*1.12,w),a);}`;
const F_OMB_ARBRE = `precision highp float;` + FEUILLE + `void main(){if(vF>.5&&feuille()<.45)discard;gl_FragColor=vec4(.40,.43,.52,1.);}`;
// Ombre : géométrie projetée au sol, multipliée une seule fois par pixel grâce au stencil
function paire(geo, vs, D = {}, fs = F_OBJ, fo = F_OMB) {
  const m = new T3.Mesh(geo, new T3.ShaderMaterial({ uniforms: U, defines: D, vertexShader: vs, fragmentShader: fs }));
  const o = new T3.Mesh(geo, new T3.ShaderMaterial({ uniforms: U, defines: { ALL: '1.', ...D, OMBRE: 1 }, vertexShader: vs, fragmentShader: fo, side: T3.DoubleSide, blending: T3.MultiplyBlending, depthTest: false, depthWrite: false, stencilWrite: true, stencilFunc: T3.EqualStencilFunc, stencilRef: 0, stencilZPass: T3.IncrementStencilOp }));
  m.frustumCulled = o.frustumCulled = false; m.renderOrder = 2; o.renderOrder = 1; return [m, o];
}
class Troupe { // pool d'instances de figurines
  n = 0; constructor(type, cap, ech) {
    const g = this.g = GEO[type]().fin(new T3.InstancedBufferGeometry); const at = (k, n) => { const a = new T3.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(T3.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.cap = cap; this.A = at('iA', 4); this.B = at('iB', 4); this.C = at('iC', 3); g.instanceCount = 0; this.m = paire(g, V_HOMME, { ECH: ech }); scene.add(...this.m);
  }
  neuf(coul) { const i = this.n++; if (i >= this.cap) throw Error('pool plein'); const c = new T3.Color(coul); this.C.setXYZ(i, c.r, c.g, c.b); this.C.needsUpdate = true; this.g.instanceCount = this.n; return i; }
  pose(i, x, z, yaw, ph, pas, chute, arme) { const a = this.A.array, b = this.B.array, k = i * 4; a[k] = x; a[k + 1] = z; a[k + 2] = yaw; a[k + 3] = i * .137; b[k] = ph; b[k + 1] = pas; b[k + 2] = chute; b[k + 3] = arme; this.sale = true; }
  envoi() { if (this.sale) { this.A.needsUpdate = this.B.needsUpdate = true; this.sale = false; } }
  vide() { this.n = 0; this.g.instanceCount = 0; }
}
const TR = { inf: new Troupe('inf', 7000, '1.25'), cav: new Troupe('cav', 1100, '1.3'), can: new Troupe('can', 140, '1.35'), canf: new Troupe('canf', 60, '1.25'), gre: new Troupe('gre', 1300, '1.32'), chs: new Troupe('chs', 1000, '1.22'), pieu: new Troupe('pieu', 1500, '1.3'), ech: new Troupe('ech', 240, '1.'), grav: new Troupe('grav', 700, '1.') };

// ---------- Traces du combat ----------
// Une image du sol, tamponnée au fil de la bataille. Rouge : piétiné ; vert : creux des boulets ; bleu : terre projetée.
const traces = (() => {
  const cap = 512, rt = new T3.WebGLRenderTarget(2048, 2048, { depthBuffer: false }), g = new T3.InstancedBufferGeometry().copy(new T3.PlaneGeometry(2, 2)), at = k => { const a = new T3.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(T3.DynamicDrawUsage); g.setAttribute(k, a); return a; }, A = at('iA'), B_ = at('iB'), sc = new T3.Scene(), ca = new T3.Camera(); let file = [];
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: U, blending: T3.AdditiveBlending, depthTest: false, depthWrite: false, vertexShader: `attribute vec4 iA,iB;varying vec2 u,p;varying vec4 b;varying float k;void main(){u=position.xy;b=iB;k=iA.w;float c=cos(iA.z),s=sin(iA.z);vec2 q=u*iB.xy;p=iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c);gl_Position=vec4((p-vec2(ZONE))/COTE*2.-1.,0.,1.);}`.replace('ZONE', '-210.,-218.').replace('COTE', '420.'),
    fragmentShader: `precision highp float;uniform sampler2D uN;varying vec2 u,p;varying vec4 b;varying float k;void main(){float n=texture2D(uN,p/9.).r,n2=texture2D(uN,p/31.+b.w).r;
     if(k<.5){vec2 e=(1.-abs(u))*b.xy;gl_FragColor=vec4(b.z*smoothstep(0.,1.6,min(e.x,e.y)+(n-.5)*2.)*(.55+.9*n2),0.,0.,1.);}
     else{float a=atan(u.y,u.x),r=length(u)*(1.+.9*(n-.5)),j=.78+.2*sin(a*3.+b.w*40.)*sin(a*5.+b.w*17.);gl_FragColor=vec4(0.,1.-smoothstep(.05,.45,r),(1.-smoothstep(.25,j,r))*.75,1.);}}` })); m.frustumCulled = false; sc.add(m); U.uTr.value = rt.texture;
  const dessiner = f => { const auto = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); f(); R.setRenderTarget(null); R.autoClear = auto; }, ajouter = (...v) => { if (file.length < 4096) file.push(v); };
  return {
    cible: rt,
    fouler(u) { ajouter(u.x, u.z, u.yaw, 0, u.hw + .8, u.hd + .8, .08, Math.random()); },
    trou(x, z) { const t = 2.4 + Math.random() * 1.2; ajouter(x, z, Math.random() * 6.3, 1, t, t, 1, Math.random()); },
    vider() { file = []; R.setClearColor(0, 0); dessiner(() => R.clear()); },
    envoi() { if (!file.length) return; const L = file.splice(0, cap); L.forEach((v, i) => { A.array.set(v.slice(0, 4), i * 4); B_.array.set(v.slice(4), i * 4); }); A.needsUpdate = B_.needsUpdate = true; g.instanceCount = L.length; dessiner(() => R.render(sc, ca)); },
  };
})();

// ---------- Herbe et blé en volume ----------
// Un carré de touffes qui suit la vue et se répète ; la hauteur vient de la carte des matières. Coupé de loin (voir placerCam).
const TAPIS = 150, LOIN_HERBE = [95, 150], herbe = (() => {
  const r = alea(77), P = [], g = new T3.InstancedBufferGeometry(), n = 44000, A = new Float32Array(n * 4);
  for (let i = 0; i < 6; i++) { const x = (r() - .5) * .95, z = (r() - .5) * .95, a = r() * 6.3, l = .05 + r() * .035, c = Math.cos(a) * l, s = Math.sin(a) * l, h = .7 + r() * .5; P.push(x - c, 0, z - s, x + c, 0, z + s, x + (r() - .5) * .5, h, z + (r() - .5) * .5); }
  for (let i = 0; i < n; i++) A.set([r() * TAPIS, r() * TAPIS, r() * 6.3, r()], i * 4);
  g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('iA', new T3.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: U, side: T3.DoubleSide, vertexShader: COMMUN + `uniform sampler2D uSol,uSolF,uM,uTr;uniform vec3 uF;uniform vec4 uV;attribute vec4 iA;varying vec3 vC,w;
    void main(){ gl_Position=vec4(2.,2.,2.,1.); vec2 o=uV.xy+mod(iA.xy-uV.xy,TAPIS)-TAPIS*.5; if(length(o-uV.xy)>TAPIS*.5)return; vec4 e=projectionMatrix*viewMatrix*vec4(o.x,H(o),o.y,1.); if(abs(e.x)>e.w*1.05||abs(e.y)>e.w*1.1)return; // hors de la vue : rien à calculer
     vec2 p=o+(vec2(texture2D(uN,o/240.).r,texture2D(uN,o.yx/240.+.3).r)-.5)*16.,uv=(p-uE.xy)/uE.zw; vec4 m=texture2D(uM,(floor(uv*2048.)+.5)/2048.); float mat=m.g*4.05;
     float h=mat<.5?.42:mat<1.5?.50:mat<2.5?uV.w:0.; if(h==0.||max(m.b,m.a)>.40)return; if(uF.z>0.){vec2 q=(o-uF.xy)/uF.z; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&texture2D(uSolF,q).a>.05)return;}
     vec3 c=texture2D(uSol,uv).rgb; float sec=texture2D(uN,o.yx/150.+.4).r,n1=texture2D(uN,o/37.).r;
     if(mat<.5)c=mix(c,c*vec3(1.30,1.08,.72),smoothstep(.42,.66,sec)*.8);
     else if(mat<1.5){ float a=m.r*3.1416; vec2 dir=vec2(-sin(a),cos(a)); float x=dot(o,dir)+(n1-.5)*1.2; o+=dir*((floor(x/1.5)+.25)*1.5-x+(iA.w-.5)*.35); } // en rangs
     vec3 tr=texture2D(uTr,(o-vec2(-210.,-218.))/420.).rgb; if(tr.g+tr.b>.25)return; h*=1.-.82*min(tr.r,1.); // couché là où l'on a marché, arraché par les boulets
     h*=(.7+.6*fract(iA.w*17.3))*uV.z*(1.-smoothstep(TAPIS*.38,TAPIS*.5,length(o-uV.xy))); float y=position.y,cy=cos(iA.z),sy=sin(iA.z);
     vec2 q=vec2(position.x*cy-position.z*sy,position.x*sy+position.z*cy); q+=vec2(.30,.10)*y*y*h*(.5+sin(uT*1.7-o.x*.16+o.y*.07)+.4*sin(uT*3.1+iA.w*6.3)); // le vent passe en vagues
     w=vec3(o.x+q.x,texture2D(uH,(o-uE.xy)/uE.zw).g+y*h,o.y+q.y); vC=c*(.78+.44*n1)*mix(.55,mat>1.5?1.50:1.30,min(y,1.))*(.85+.3*iA.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`.replaceAll('TAPIS', TAPIS + '.'),
    fragmentShader: FRAG + `varying vec3 vC,w;void main(){gl_FragColor=vec4(fini(eclaire(vC*1.22,normalize(vec3(-.25,1.,.1))),w),1.);}` }));
  m.frustumCulled = false; m.renderOrder = .5; scene.add(m); return m; // avant les ombres, qui la couvrent comme le sol
})();

// ---------- Décor ----------
let decor = [];
function construireDecor(B) {
  for (const m of decor) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } batis = []; decor = [terrain(B)]; U.uV.value.w = B.automne ? .65 : 1; // blé sur pied l'été, chaume haut l'automne
 
  const r = alea(B.graine || 99), A = [], V = B.automne ? [0x6c7a2e, 0x8b8a33, 0xa99a3c, 0xc9742a, 0xc2512a, 0xb78c35, 0x5c6b2c] : [0x75883a, 0x86923c, 0x64803a, 0x95963e, 0x557536, 0x7d8a3a];
  const arbre = (x, z, s) => A.push([x, z, r() * 6.3, s, V[r() * V.length | 0]]);
  const libre = (x, z) => !(B.fort && Math.max(Math.abs(x - B.fort.x), Math.abs(z - B.fort.z)) < B.fort.s + 36) && B.villages.every(v => Math.hypot(v[0] - x, v[1] - z) > 11);
  for (const [x, z, q, n] of B.bois) for (let i = 0; i < n; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * q, X = x + Math.cos(a) * d * 1.25, Z = z + Math.sin(a) * d * .8; if (libre(X, Z)) arbre(X, Z, .75 + r() * .55); }
  for (const [x, z, X, Z] of B.haies) { const n = Math.hypot(X - x, Z - z) / 2.6; for (let i = 0; i <= n; i++) arbre(mix(x, X, i / n) + r(), mix(z, Z, i / n) + r(), -.36 - r() * .2); }
  for (let i = 0; i < 90; i++) { const X = (r() - .5) * 420, Z = (r() - .5) * 460; if (!B.fort || libre(X, Z)) arbre(X, Z, .4 + r() * .5); }
  for (const [, ...P] of B.routes.slice(0, 2)) courbe(P, 30).forEach((p, i) => { if (i % 3 == 0 && r() < .5 && (!B.fort || libre(...p))) arbre(p[0] + (r() < .5 ? -6 : 6), p[1], .35 + r() * .3); });
  const M = new Macon, TO = ['tuile', 'tuile2', 'tuile3', 'ardoise', 'tuile'], MU = ['#e3d5b8', '#d8c6a2', '#e9dcc4', '#cdb894'];
  const maison = (x, z, a, w, d, h, t = TO[r() * TO.length | 0], ox = x, oz = z) => { M.g.org = [ox, oz]; chaumiere(M, x, z, a, w, d, h, t, MU[r() * MU.length | 0], r); };
  const mur = (ox, oz, x, z, w, d, m) => { M.g.org = [ox, oz]; const T = repere(ox + x, oz + z, 1, 0); M.bloc(T, 0, -.7, 0, w, 2.9, d, m); M.bloc(T, 0, 2.2, 0, w + .3, .3, d + .3, 'tuile2'); };
  const voies = B.routes.flatMap(([l, ...P]) => courbe(P, 30).map(p => [...ondule(...p), l / 2 + .6])), gene = (x, z, a, w, d) => { const c = Math.cos(a), s = Math.sin(a); for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const u = i / 3 * (w / 2 + 2), v = j / 2 * (d / 2 + 1.5), X = x + u * c - v * s, Z = z + u * s + v * c; if (dansBati(X, Z) || voies.some(p => Math.hypot(p[0] - X, p[1] - Z) < p[2])) return true; } return false; }; // ni sur une autre maison, ni sur la route
  for (const [x, z, n, k] of B.villages) { const n0 = batis.length;
    if (k == 'hougoumont' || k == 'ferme') M.clos = n0 + 1;
    if (k == 'hougoumont') { const t = 'tuile'; maison(x - 9, z, Math.PI / 2, 21, 5, 4.4, t, x, z); maison(x + 5, z - 1, Math.PI / 2, 17, 5, 4.4, t, x, z); maison(x - 2, z - 9.5, 0, 18, 5, 4.6, t, x, z); maison(x - 2, z + 9, 0, 17, 5, 4, 'tuile2', x, z); maison(x - 2.5, z, 0, 6, 4, 4.5, 'ardoise', x, z);
      mur(x, z, 17, -11, 20, .9, 'brique'); mur(x, z, 17, 10, 20, .9, 'brique'); mur(x, z, 27, -.5, .9, 21, 'brique'); for (let i = 0; i < 14; i++) arbre(x + 11 + i % 5 * 3.4, z - 7 + (i / 5 | 0) * 5.5, .3); M.clos = 0; domaine(n0, x + 8, z, 40, 24.5, 4.5); continue; } // domaine clos : un seul bloc, cour et verger compris
    if (k == 'caserne') { for (const [X, Z] of [[-17.5, -19], [-17.5, -11], [17.5, -11], [-17.5, 15], [17.5, 29], [-10, 30]]) arbre(x + X, z + Z, .62 + r() * .2); continue; }
    if (k == 'ferme') { const t = 'tuile2'; maison(x - 6, z, Math.PI / 2, 18, 4.5, 4, t, x, z); maison(x + 6, z, Math.PI / 2, 18, 4.5, 4, 'ardoise', x, z); maison(x, z - 8, 0, 13, 4.5, 4.2, t, x, z); mur(x, z, 0, 9.5, 12, .8, 'pierre2'); for (let i = 0; i < 12; i++) arbre(x - 6 + i % 4 * 4, z + 14 + (i / 4 | 0) * 4, .3); M.clos = 0; domaine(n0, x, z - .2, 17.2, 20.8, 5); continue; }
    if (n > 5) eglise(M, x - 7, z - 3);
    for (let i = 0; i < n; i++) { const t = i * 2.4 + r(), a = r() * .5 - .25 + (i % 3 == 0 ? 1.57 : 0), w = 6 + r() * 3.5, l = 4 + r() * 1.2; let d = i ? 6 + Math.sqrt(i) * 4.6 : 0, X, Z, e = 0; do { X = x + Math.cos(t + e * .7) * d * 1.15 + 6; Z = z + Math.sin(t + e * .7) * d * .85; d += .8; } while (gene(X, Z, a, w, l) && e++ < 24); if (e < 25) maison(X, Z, a, w, l, 2.8 + r()); }
    for (let i = 0; i < n; i++) arbre(x + (r() - .5) * 44, z + (r() - .5) * 36 + 4, .45 + r() * .35);
  }
  if (B.pont) { M.g.org = B.pont; const T = repere(...B.pont, 1, 0); M.bloc(T, 0, 3.3, 0, 8, 1.4, 30, 'pierre2', 'gravier'); for (const s of [-1, 1]) { M.bloc(T, s * 4, 3.1, 0, .8, 2.7, 30, 'pierre'); M.bloc(T, s * 4, 5.8, 0, 1.05, .25, 30.2, 'pierre2'); for (const k of [-1, 1]) M.bloc(T, s * 4, 3, k * 14.6, 1.4, 3.6, 1.4, 'pierre'); } for (const k of [-4.6, 4.6]) { M.bloc(T, 0, -2, k, 9.4, 5.4, 1.8, 'pierre2'); M.bloc(T, 0, 2.6, k, 8.6, .8, 3.4, 'pierre2'); } for (const k of [-12, 12]) M.bloc(T, 0, -2, k, 8.4, 5.4, 5, 'pierre2'); }
  if (B.riviere) { const eau = courbe(B.riviere.slice(1), 30), secs = A.filter(a => eau.every(p => Math.hypot(p[0] - a[0], p[1] - a[1]) > B.riviere[0] / 2 + 7)); A.length = 0; A.push(...secs); } // pas d'arbre dans l'eau
  const ga = GEO.arbre().fin(new T3.InstancedBufferGeometry), ia = new Float32Array(A.length * 4), ic = new Float32Array(A.length * 3); A.forEach((a, i) => { ia.set(a.slice(0, 4), i * 4); const c = new T3.Color(a[4]); ic.set([c.r, c.g, c.b], i * 3); });
  ga.setAttribute('iA', new T3.InstancedBufferAttribute(ia, 4)); ga.setAttribute('iC', new T3.InstancedBufferAttribute(ic, 3)); ga.instanceCount = A.length;
  const bosquet = paire(ga, V_ARBRE, {}, F_ARBRE, F_OMB_ARBRE); for (const m of bosquet) { m.material.extensions.derivatives = true; m.material.side = T3.DoubleSide; } bosquet[0].material.alphaToCoverage = true;
  decor.push(...bosquet, ...M.mesh({ VILLAGE: 1, USURE: 1 })); scene.add(...decor);
}

// ---------- Drapeaux ----------
const DRAP = {}; (() => {
  const toile = f => { const c = document.createElement('canvas'); c.width = 96; c.height = 64; f(c.getContext('2d')); return new T3.CanvasTexture(c); }, R0 = (g, c, ...a) => { g.fillStyle = c; g.fillRect(...a); };
  const D = {
    fr15: g => { R0(g, '#2450b4', 0, 0, 32, 64); R0(g, '#f6f0e2', 32, 0, 32, 64); R0(g, '#dd3326', 64, 0, 32, 64); },
    fr06: g => { R0(g, '#2450b4', 0, 0, 48, 32); R0(g, '#dd3326', 48, 0, 48, 32); R0(g, '#dd3326', 0, 32, 48, 32); R0(g, '#2450b4', 48, 32, 48, 32); g.fillStyle = '#f6f0e2'; g.beginPath(); g.moveTo(48, 2); g.lineTo(94, 32); g.lineTo(48, 62); g.lineTo(2, 32); g.fill(); },
    uk: g => { R0(g, '#26408f', 0, 0, 96, 64); for (const [c, w] of [['#fff', 14], ['#d5282e', 6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 64); g.moveTo(96, 0); g.lineTo(0, 64); g.stroke(); } for (const [c, w] of [['#fff', 22], ['#d5282e', 12]]) { R0(g, c, 48 - w / 2, 0, w, 64); R0(g, c, 0, 32 - w / 2, 96, w); } },
    pr: g => { R0(g, '#f3efe3', 0, 0, 96, 64); g.strokeStyle = '#17171b'; g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 64); g.moveTo(96, 0); g.lineTo(0, 64); g.stroke(); g.fillStyle = '#e58a24'; g.beginPath(); g.arc(48, 32, 17, 0, 7); g.fill(); g.fillStyle = '#17171b'; g.beginPath(); g.ellipse(48, 32, 5, 12, 0, 0, 7); g.fill(); R0(g, '#17171b', 35, 24, 26, 7); },
  };
  for (const k in D) {
    const g = new T3.InstancedBufferGeometry().copy(new T3.PlaneGeometry(1, 1, 8, 2)); g.instanceCount = 0; const a = new T3.InstancedBufferAttribute(new Float32Array(60 * 4), 4); g.setAttribute('iA', a);
    const mk = (pole) => { const gg = pole ? new T3.InstancedBufferGeometry().copy(new T3.PlaneGeometry(1, 1)) : g; gg.setAttribute('iA', a); const m = new T3.Mesh(gg, new T3.ShaderMaterial({ uniforms: { ...U, uF: { value: toile(D[k]) } }, side: T3.DoubleSide, defines: pole ? { POLE: 1 } : {},
      vertexShader: COMMUN + `attribute vec4 iA;varying vec2 u;varying vec3 w;varying float o;void main(){u=uv;float s=iA.w,x=position.x+.5,y=position.y+.5,h=H(iA.xy)+iA.z;
#ifdef POLE
 vec3 q=vec3((x-.5)*.13*s,y*(3.+2.9*s),0.);o=1.;
#else
 float v=sin(x*6.-uT*5.+iA.x)*x;vec3 q=vec3(x*3.3*s,3.+.8*s+y*2.1*s-x*.25*s,v*.38*s);o=.86+.2*v;
#endif
 float pen=smoothstep(60.,260.,uD)*1.25; q.z-=(q.y-2.)*pen; w=vec3(iA.x+q.x,h+q.y,iA.y+q.z);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: FRAG + `uniform sampler2D uF;varying vec2 u;varying vec3 w;varying float o;void main(){
#ifdef POLE
 vec3 c=vec3(.25,.17,.1);
#else
 vec3 c=texture2D(uF,u).rgb*o;
#endif
 gl_FragColor=vec4(fini(c,w),1.);}` })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return gg; };
    DRAP[k] = { a, n: 0, gs: [mk(0), mk(1)] };
  }
})();
function majDrapeaux(L, ech) { for (const k in DRAP) DRAP[k].n = 0; for (const [k, x, z, e, y] of L) { const d = DRAP[k]; d.a.setXYZW(d.n++, x, z, y || 0, e || ech); } for (const k in DRAP) { const d = DRAP[k]; d.a.needsUpdate = true; for (const g of d.gs) g.instanceCount = d.n; } }

// ---------- Fumée, éclairs, terre, boulets ----------
const FX = (() => {
  const cap = 900, g = new T3.InstancedBufferGeometry().copy(new T3.PlaneGeometry(1, 1)), A = new T3.InstancedBufferAttribute(new Float32Array(cap * 4), 4), C = new T3.InstancedBufferAttribute(new Float32Array(cap * 4), 4); A.setUsage(T3.DynamicDrawUsage); C.setUsage(T3.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iC', C); g.instanceCount = 0;
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor,
    vertexShader: COMMUN + `attribute vec4 iA,iC;varying vec2 u;varying vec4 c;varying float s;void main(){s=fract(iA.x*3.7+iA.w*.01);u=uv-.5;c=iC;vec4 p=viewMatrix*vec4(iA.xyz,1.);p.xy+=position.xy*iA.w;p.z+=iA.w*.25;gl_Position=projectionMatrix*p;}`,
    fragmentShader: COMMUN + `varying vec2 u;varying vec4 c;varying float s;void main(){float n=texture2D(uN,u*.42+c.r*3.).r,r=length(u)*2.;float a=smoothstep(1.,.15,r+(n-.5)*.75);gl_FragColor=vec4(c.rgb*(.72+.5*n)*a,c.a*a);}` }));
  m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
  const P = [], B = [];
  const add = (x, y, z, s, ds, L, r, v, b, a, o = {}) => { if (P.length < cap - 60) P.push({ x, y, z, s, ds, L, l: 0, r, g: v, b, a, vx: 1.1, vy: .7, vz: -.3, ...o }); };
  return {
    P, B, add,
    tir(x, z, dx, dz) { const y = haut(x, z) + 2; add(x + dx * 1.5, y, z + dz * 1.5, 1.7, 0, .13, 1.5, 1.1, .5, .2, { vx: 0 }); add(x + dx * 2, y, z + dz * 2, 2 + Math.random() * 1.6, 1.3, 4 + Math.random() * 3.5, .88, .86, .80, .42, { vx: 1 + dx * .8, vz: dz * .8 }); },
    canon(x, z, dx, dz) { const y = haut(x, z) + 1.8; add(x + dx * 3, y, z + dz * 3, 5.5, 0, .16, 1.6, 1.15, .55, .2, { vx: 0 }); for (let i = 0; i < 4; i++) add(x + dx * (2 + i * 1.5), y, z + dz * (2 + i * 1.5), 2.8 + i * .5, 1.9, 5 + Math.random() * 4, .84, .82, .76, .5, { vx: 1 + dx * (3 - i) * .6, vz: dz * (3 - i) * .6 }); },
    mitraille(x, z, dx, dz, D) { const y = haut(x, z) + 1.8; this.canon(x, z, dx, dz); for (let i = 0; i < 15; i++) { const a = (Math.random() - .5) * .42, c = Math.cos(a), s = Math.sin(a), v = 80 + Math.random() * 30; add(x + dx * 3, y + Math.random() * .6, z + dz * 3, .55 + Math.random() * .3, 0, D / v * (.8 + Math.random() * .4), 1.3, 1.05, .6, .3, { vx: (dx * c - dz * s) * v, vy: -1, vz: (dx * s + dz * c) * v }); } },
    giclee(x, z) { const y = haut(x, z); for (let i = 0; i < 5; i++) add(x + (Math.random() - .5) * 9, y + .5, z + (Math.random() - .5) * 7, .7, 1.9, .5 + Math.random() * .4, .36, .27, .16, .7, { vy: 2.5 + Math.random() * 2 }); },
    impact(x, z) { traces.trou(x, z); const y = haut(x, z); add(x, y + 1, z, 4.5, 3, .2, 1.5, .8, .3, .1, { vx: 0 }); for (let i = 0; i < 5; i++) add(x + (Math.random() - .5) * 3, y + 1, z + (Math.random() - .5) * 3, 1.8, 2.6, 1.1 + Math.random() * .8, .25, .18, .11, .8, { vx: (Math.random() - .5) * 5, vy: 3 + Math.random() * 3, vz: (Math.random() - .5) * 5 }); add(x, y + 1.5, z, 3.5, 1.6, 4, .45, .41, .36, .4); },
    poudre(x, z) { add(x, haut(x, z) + .6, z, 1.6, 2.2, 1.5, .62, .5, .34, .26); },
    boulet(x0, z0, x1, z1, fin, grenade) { const d = Math.hypot(x1 - x0, z1 - z0); B.push({ x0, z0, x1, z1, t: 0, T: grenade ? 1.1 : d / 75, h: grenade ? 4 : d * .07, fin }); },
    pas(dt) { for (let i = P.length; i--;) { const p = P[i]; p.l += dt; if (p.l > p.L) { P[i] = P[P.length - 1]; P.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.ds * dt; }
      for (let i = B.length; i--;) { const b = B[i]; b.t += dt; if (b.t >= b.T) { B.splice(i, 1); b.fin(); } } },
    envoi() { let n = 0; const a = A.array, c = C.array, w = (x, y, z, s, r, v, b, al) => { if (n >= cap) return; a.set([x, y, z, s], n * 4); c.set([r, v, b, al], n * 4); n++; };
      for (const p of P) { const k = (1 - p.l / p.L) * Math.min(1, p.l * 12 + .3), al = p.a * k; if (p.r > 1) w(p.x, p.y, p.z, p.s, p.r * k, p.g * k, p.b * k, al); else w(p.x, p.y, p.z, p.s, p.r * al, p.g * al, p.b * al, al); }
      for (const b of B) { const t = b.t / b.T, x = mix(b.x0, b.x1, t), z = mix(b.z0, b.z1, t); w(x, haut(x, z) + 1.5 + b.h * 4 * t * (1 - t), z, 1.5, .03, .03, .03, 1); }
      g.instanceCount = n; A.needsUpdate = C.needsUpdate = true; },
    vide() { P.length = B.length = 0; },
  };
})();

// ---------- Caméra ----------
const ZOOM_PRES = 67, ZOOM_LOIN = 330; // largeurs de vue mesurées sur les captures de référence
const cam = { x: 0, z: 0, w: 260, cx: 0, cz: 0, cw: 260, souple: 0 };
let LW = 1, LH = 1;
function taille() { LW = innerWidth; LH = innerHeight; R.setSize(LW, LH, false); const k = Math.min(devicePixelRatio, 2); sur.width = LW * k; sur.height = LH * k; g2.setTransform(k, 0, 0, k, 0, 0); cam3.aspect = LW / LH; }
addEventListener('resize', taille); taille();
function placerCam(dt) {
  cam.w = borne(cam.w, ZOOM_PRES, ZOOM_LOIN); cam.x = borne(cam.x, -170, 170); cam.z = borne(cam.z, -190, 190);
  const k = cam.souple ? 1 - Math.exp(-dt * cam.souple) : 1; cam.cx = mix(cam.cx, cam.x, k); cam.cz = mix(cam.cz, cam.z, k); cam.cw = mix(cam.cw, cam.w, k);
  const a = Math.min(cam3.aspect, 1.15), d = cam.cw / (2 * Math.tan(19 * Math.PI / 180) * a), inc = mix(23, 60, liss(28, 120, cam.cw)) * Math.PI / 180, y = haut(cam.cx, cam.cz);
  cam3.position.set(cam.cx, y + d * Math.sin(inc), cam.cz + d * Math.cos(inc)); cam3.lookAt(cam.cx, y, cam.cz); cam3.near = d * .08; cam3.far = d * 9; cam3.updateProjectionMatrix(); cam3.updateMatrixWorld(); U.uD.value = d; U.uC.value.copy(cam3.position);
  const pres = 1 - liss(...LOIN_HERBE, cam.cw); herbe.visible = pres > .02; U.uV.value.set(cam.cx, cam.cz - cam.cw * .25, pres, U.uV.value.w);
}
const _v = new T3.Vector3();
function ecran(x, z, h = 1.5) { _v.set(x, haut(x, z) + h, z).project(cam3); return [(_v.x + 1) / 2 * LW, (1 - _v.y) / 2 * LH, _v.z < 1]; }
function sol(px, py) { _v.set(px / LW * 2 - 1, 1 - py / LH * 2, .5).unproject(cam3).sub(cam3.position).normalize(); const o = cam3.position, dy = Math.min(_v.y, -.02); let y = 0, t; for (let i = 0; i < 4; i++) { t = (y - o.y) / dy; y = haut(o.x + _v.x * t, o.z + _v.z * t); } return [o.x + _v.x * t, o.z + _v.z * t]; }
scene.background = new T3.Color(0x6d7378);
