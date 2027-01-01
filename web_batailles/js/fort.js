// Le fort : relief, sol peint, maçonnerie et bâtiments, dans l'esprit des places de Vauban.
// d = distance à la ligne du rempart, positive vers l'intérieur.
const FORT = { trous: [] }, CASERNES = [[-28, -15], [28, -15], [-28, 11], [28, 11]];
const tourner = (Q0, { x, z }) => { const P = []; for (let k = 0; k < 4; k++) for (const [a, c] of Q0) { let u = a, v = c; for (let i = 0; i < k; i++) [u, v] = [-v, u]; P.push([x + u, z + v]); } return P; };
function preparerFort(B) {
  const F = B.fort, s = F.s; FORT.F = F; FORT.P = enceinte(F); FORT.Q = tourner([[0, -s - 19], [s + 16, -s - 31], [s + 31, -s - 16]], F); FORT.base = B.relief(F.x, F.z); FORT.trous = []; effacer(fortFixe); // Q : bord extérieur du fossé
}
const AXE = 6, FOND = -3.2, TERRE = 4.25; // demi-passage des portes, fond du fossé, hauteur du chemin de ronde
// Renvoie [hauteur où marchent les hommes, hauteur du terrain dessiné (enfoui sous la maçonnerie)]
function profilFort(B, x, z) {
  const { F, P, Q, base, trous } = FORT, ax = Math.abs(x - F.x), az = Math.abs(z - F.z), q = Math.max(ax, az), loin = B.relief(x, z); if (q > F.s + 70) return [loin, loin];
  const h0 = mix(base, loin, liss(F.s + 34, F.s + 70, q)); if (q > F.s + 48) return [h0, h0];
  const dq = distEnceinte(Q, x, z); if (dq <= 0) { const g = h0 + .9 * (1 - liss(0, 20, -dq)); return [g, dq > -4.6 && !(ax < AXE - 1) ? base + FOND : g]; }
  const d = distEnceinte(P, x, z), axe = ax < AXE && az > F.s - 18; let u, v;
  if (axe) { u = base + .35; v = d > -2.4 ? base + .05 : base + FOND; }
  else if (d < -1.2) { u = mix(FOND, 5.3, liss(-3.2, -1.2, d)) + base; u = mix(base + .9, u, liss(0, 2.4, dq)); v = base + FOND; }
  else { u = base + (d < 4.2 ? 5.3 : mix(TERRE, 0, liss(10.5, 16, d))); v = d < 6.6 ? base + FOND : u; }
  if (d > 4.2 && !axe) { const k = TERRE * liss(0, 6, Math.min(ax, az) - (F.s - 27)); u = Math.max(u, base + k); if (d >= 6.6) v = u; } // bastions pleins
  for (const m of trous) { const L = m.L / 2, tx = (m.x2 - m.x1) / m.L, tz = (m.z2 - m.z1) / m.L, t = Math.abs((x - m.x) * tx + (z - m.z) * tz), e = -((x - m.x) * m.nx + (z - m.z) * m.nz); if (t < L + 1 && e > -10 && e < 12) { const r = base + (e < 1 ? mix(FOND, 1.6, liss(-9, 1, e)) : mix(1.6, TERRE, liss(1, 9, e))); u = mix(r, u, liss(L - 1, L + 1, t)); } } // brèche : un talus de décombres
  return [u, v];
}
function majBreche(murs) { FORT.trous = murs.filter(m => m.pv <= 0 && !m.porte).map(m => ({ ...m, L: Math.hypot(m.x2 - m.x1, m.z2 - m.z1) })); const t = U.uH.value, N = t.image.width, d = t.image.data, B = FORT.B, F = B.fort, a = v => (v - E[0]) / E[2] * N, b = v => (v - E[1]) / E[3] * N, q = F.s + 16;
  for (let j = a(0) && Math.floor(b(F.z - q)); j < b(F.z + q); j++) for (let i = Math.floor(a(F.x - q)); i < a(F.x + q); i++) { const x = E[0] + (i + .5) / N * E[2], z = E[1] + (j + .5) / N * E[3]; if (FORT.vus.some(m => Math.hypot(x - m.x, z - m.z) < 18)) d[(j * N + i) * 2] = T3.DataUtils.toHalfFloat(profilFort(B, x, z)[0]); } t.needsUpdate = true; }

// ---------- Sol peint à part, dix fois plus fin que la campagne ----------
const TAILLE_SOL = 200;
function peindreFort(B) {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / TAILLE_SOL, { F, P, Q } = FORT, r = alea(44), s = F.s;
  g.scale(k, k); g.translate(TAILLE_SOL / 2 - F.x, TAILLE_SOL / 2 - F.z); g.lineJoin = 'round';
  const voie = p => { g.beginPath(); for (const a of p) g.lineTo(...a); g.closePath(); }, bande = (p, w, col, al = 1) => { voie(p); g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w * 2; g.stroke(); g.globalAlpha = 1; }, plein = (p, col) => { voie(p); g.fillStyle = col; g.fill(); };
  const dans = (p, x, z) => distEnceinte(p, x, z) > 0, grain = (n, q, test, cols, t0, t1) => { for (let i = 0; i < n; i++) { const x = F.x + (r() - .5) * 2 * q, z = F.z + (r() - .5) * 2 * q; if (!test(x, z)) continue; g.globalAlpha = .12 + r() * .3; g.fillStyle = cols[r() * cols.length | 0]; const t = t0 + r() * (t1 - t0); g.beginPath(); g.ellipse(x, z, t, t * (.4 + r() * .6), r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
  for (let i = 9; i > 0; i--) bande(Q, 7 + i * 1.5, '#66733a', .12); // glacis
  bande(Q, 6.6, '#8d7850', .9); bande(Q, 6.9, '#4f5a2d', .35); bande(Q, 4.2, '#9c865d', .8); // chemin couvert
  // fossé
  plein(Q, '#48562a'); g.save(); voie(Q); g.clip(); bande(Q, 5, '#2e381d', .28); bande(Q, 2.6, '#232b17', .4); bande(P, 12, '#505f2e', .6); bande(P, 9.4, '#2f3919', .6); bande(P, 8.9, '#35494d', .95); bande(P, 7.5, '#4b592c', 1); bande(P, 5.5, '#2c351b', .3); bande(P, 3.4, '#1d2413', .45);
  grain(14000, s + 32, (x, z) => dans(Q, x, z) && !dans(P, x, z), ['#66763a', '#36431e', '#7c7a42', '#45532a'], .12, .6); g.restore();
  // intérieur
  plein(P, '#8d774f'); g.save(); voie(P); g.clip();
  grain(11000, s + 16, (x, z) => dans(P, x, z), ['#a48f66', '#77623d', '#8b7449', '#b09c73', '#665333'], .12, .7);
  bande(P, 17.4, '#56652e', .95); bande(P, 16.2, '#647437', .8); bande(P, 11.4, '#94805a', 1); bande(P, 11.7, '#59652f', .25);
  grain(5000, s + 18, (x, z) => { const d = distEnceinte(P, x, z); return d > 10.5 && d < 17.5; }, ['#788842', '#485726', '#8b8c4a', '#5a6a2e'], .12, .55);
  grain(2600, s + 18, (x, z) => { const d = distEnceinte(P, x, z); return d > 4 && d < 11; }, ['#ab966c', '#75613d', '#8b754d'], .1, .4);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { g.save(); g.translate(F.x + i * 52, F.z + j * 52); g.rotate(Math.PI / 4); const G = g.createRadialGradient(0, 0, 4, 0, 0, 24); G.addColorStop(0, '#8f7c56'); G.addColorStop(.7, '#857649'); G.addColorStop(1, 'rgba(110,108,60,0)'); g.fillStyle = G; g.fillRect(-26, -26, 52, 52); g.restore(); } grain(4000, s + 18, (x, z) => Math.min(Math.abs(x - F.x), Math.abs(z - F.z)) > s - 22 && dans(P, x, z), ['#a8946a', '#6f7a3e', '#76623f', '#5f6c33'], .12, .6);
  const dalle = (x0, z0, x1, z1, px, pz, test = () => true) => { for (let z = z0, j = 0; z < z1; z += pz, j++) for (let x = x0 - (j % 2) * px / 2; x < x1; x += px) { if (!test(x + px / 2, z + pz / 2)) continue; const v = 112 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v * .9 | 0},${v * .72 | 0})`; g.globalAlpha = .55 + r() * .4; g.fillRect(x + .06, z + .06, px - .12, pz - .12); } g.globalAlpha = 1; };
  const X = F.x, Z = F.z; g.fillStyle = '#6f5d3f'; g.globalAlpha = .55; g.fillRect(X - 4.3, Z - s - 4, 8.6, 2 * s + 8); g.fillRect(X - 34, Z - 4.3 - 2, 68, 6.6); g.beginPath(); g.arc(X, Z, 13.4, 0, 7); g.fill(); g.globalAlpha = 1;
  dalle(X - 4, Z - s - 4, X + 4, Z + s + 4, 1.5, .95); dalle(X - 34, Z - 6, X + 34, Z, 1.5, .95, (x, z) => Math.abs(x - X) > 4);
  for (let a = 2; a < 13; a += 1.15) for (let t = 0, n = Math.round(a * 4.4); t < n; t++) { const v = 116 + r() * 46 | 0; g.globalAlpha = .6 + r() * .35; g.fillStyle = `rgb(${v},${v * .9 | 0},${v * .72 | 0})`; g.save(); g.translate(X, Z); g.rotate((t + (a * 7 % 1)) / n * 2 * Math.PI); g.fillRect(a, -.58, 1.02, 1.16); g.restore(); } g.globalAlpha = 1;
  for (const [x, z] of CASERNES) { g.save(); g.shadowColor = 'rgba(40,28,12,.75)'; g.shadowBlur = 26; g.fillStyle = '#6a5636'; g.fillRect(X + x - 4.6, Z + z - 10, 9.2, 20); g.restore(); dalle(X + x - 5.4, Z + z - 10.6, X + x + 5.4, Z + z + 10.6, 1.3, .9, (a, b) => Math.abs(a - X - x) > 4 || Math.abs(b - Z - z) > 9.2); }
  for (let i = 0; i < 26; i++) { g.globalAlpha = .1 + r() * .12; g.strokeStyle = '#6b5433'; g.lineWidth = .35; g.beginPath(); const x = X + (r() - .5) * 50, z = Z + (r() - .5) * 60; g.moveTo(x, z); g.quadraticCurveTo(x + (r() - .5) * 20, z + (r() - .5) * 20, x + (r() - .5) * 34, z + (r() - .5) * 34); g.stroke(); }
  g.restore(); g.globalAlpha = 1; const t = new T3.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

// ---------- Maçonnerie ----------
// aP.x : matière (1 brique, 2 pierre de taille, 3 tuile ou ardoise, 4 gazon, 5 gravier ou terre, 6 bois)
// VILLAGE : chaque bâtiment se pose sur le terrain à son origine aO, au lieu du niveau unique du fort
const V_FORT = COMMUN + `uniform float uB;attribute vec3 color;attribute vec4 aP;uniform float uPv[64];attribute vec2 aO;varying vec3 vC,vN,w;varying float vM,vB,vD;void main(){vec3 q=position;vB=uB;vD=uPv[int(aP.y+.5)];
#ifdef VILLAGE
 vB=H(aO);
#endif
#ifdef OMBRE
 if(vD>.99)q.y=min(q.y,2.2);
#ifdef VILLAGE
 vec2 s=q.xz-uL.xz/uL.y*max(q.y,0.);w=vec3(s.x,H(s)+.04,s.y);
#else
 vec2 L=uL.xz/uL.y,s=q.xz-L*max(q.y-4.25,0.);float y=4.3;if(H(s)-uB<3.6||H(q.xz-L*.8*max(q.y-4.25,0.)-L*.6)-uB<3.6){s=q.xz-L*max(q.y,0.);y=.06;}w=vec3(s.x,uB+y,s.y);
#endif
#else
 w=vec3(q.x,vB+q.y,q.z);
#endif
 vC=color;vN=normal;vM=aP.x;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const F_FORT = FRAG + `varying vec3 vC,vN,w;varying float vM,vB,vD;
float hasard(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5);}
vec3 appareil(vec3 c,vec2 p,vec2 t,vec3 joint,float j,float k){p/=t;p.x+=.5*mod(floor(p.y),2.);vec2 f=fract(p);float m=max(step(f.x,j*t.y/t.x),step(f.y,j));c*=mix(1.,.80+.40*hasard(p),k);return mix(c,joint,m*k*.55);}
void main(){vec3 n=normalize(vN),c=vC;if(!gl_FrontFacing)n=-n;float k=1.-smoothstep(230.,520.,uD),u=dot(w.xz,vec2(-n.z,n.x)),y=w.y-vB;if(abs(n.y)>.9)u=w.x;
 float g1=texture2D(uN,w.xz*.061).r,g2=texture2D(uN,vec2(u,y)*.043).r;
 if(vD>.04){if(!gl_FrontFacing||vM<.5&&n.y>.9)c*=vec3(.34,.29,.25);float t=texture2D(uN,w.xz*.11).r*.6+texture2D(uN,vec2(w.x+y,w.z-y)*.27).r*.4; // toit troué, puis murs écroulés
  if(vM>2.5&&vM<3.5&&t<.28+.3*vD)discard; if(vD>.99&&y>.9+4.4*smoothstep(.38,.66,texture2D(uN,w.xz*.07).r)+.5*t)discard; c*=1.-.6*vD*smoothstep(.62,.35,t);}
 if(vM<.5){} else if(vM<1.5){c=appareil(c,vec2(u,y),vec2(1.15,.42),vec3(.80,.69,.54),.15,k);c*=.80+.40*g2;}
 else if(vM<2.5){c=appareil(c,abs(n.y)>.9?w.xz:vec2(u,y),vec2(1.9,.8),vec3(.52,.45,.33),.09,k*.9);c*=.84+.32*g2;}
 else if(vM<3.5){c=appareil(c,vec2(u,y/max(.25,1.-n.y*.6)),vec2(.62,.5),c*.55,.16,k);c*=.82+.36*g2;}
 else if(vM<4.5){c*=.62+.5*g1+.35*texture2D(uN,w.xz*.27).r;}
 else if(vM<5.5){c*=.74+.3*g1+.24*texture2D(uN,w.xz*.33).r;}
 else {c*=.74+.5*hasard(abs(n.y)>.9?vec2(w.z*1.23,3.):vec2(u*1.9,3.))*k+.2*(1.-k);}
 if(vM>.5&&vM<2.5&&n.y<.7)c*=mix(.55,1.,smoothstep(-3.6,1.6,y))*mix(1.,.86,smoothstep(.55,.75,texture2D(uN,vec2(u*.03,y*.006)).r)); // pied humide, coulures
 gl_FragColor=vec4(fini(eclaire(c,n)*1.12,w),1.);}`;
const C_ = { brique: '#b05a3b', pierre: '#c3b491', pierre2: '#a39475', ardoise: '#5a6a7a', tuile: '#c15a35', tuile2: '#a5482c', tuile3: '#cc7245', gazon: '#6f7f3d', gravier: '#a08a62', bois: '#6f5334', bois2: '#4b3522', terre: '#7d6440', crepi: '#d9cba9', osier: '#a5834f' }, M_ = { brique: 1, pierre: 2, pierre2: 2, ardoise: 3, tuile: 3, tuile2: 3, tuile3: 3, gazon: 4, gravier: 5, terre: 5, osier: 6, bois: 6, bois2: 6, crepi: 0 };
class Macon { // ajoute des pans orientés vers « dehors », en coordonnées du monde
  g = new Geo;
  pan(a, b, c, d, m, dehors) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (n[0] * dehors[0] + n[1] * dehors[1] + n[2] * dehors[2] < 0) [a, b, c, d] = d.every((v, i) => Math.abs(v - c[i]) < 1e-4) ? [a, c, b, b] : [d, c, b, a]; this.g.face(a, b, c, d, C_[m] || m, [M_[m] || 0, this.clos || this.id || 0, 0, 0]); } // clos, id : numéro du bâtiment
  bloc(T, x, y0, z, sx, h, sz, m, toit) { const P = (i, j, k) => T([x + i * sx / 2, y0 + j * h, z + k * sz / 2]), o = T([0, 0, 0]), v = a => T(a).map((q, i) => q - o[i]); this.pan(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), toit || m, [0, 1, 0]); for (const s of [-1, 1]) { this.pan(P(-1, 0, s), P(1, 0, s), P(1, 1, s), P(-1, 1, s), m, v([0, 0, s])); this.pan(P(s, 0, -1), P(s, 0, 1), P(s, 1, 1), P(s, 1, -1), m, v([s, 0, 0])); } }
  fut(x, z, y0, y1, r0, r1, n, m) { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, p = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], A = p(a, r0, y0), D = p(b, r0, y0), C = p(b, r1, y1); this.pan(A, D, C, r1 ? p(a, r1, y1) : C, m, [Math.cos((a + b) / 2), .2, Math.sin((a + b) / 2)]); if (r1) this.pan(p(a, r1, y1), C, [x, y1, z], [x, y1, z], m, [0, 1, 0]); } }
  mesh(D = {}) { const u = { ...U, uB: { value: FORT.base } }, p = paire(this.g.fin(), V_FORT, D, F_FORT); for (const m of p) m.material.uniforms = u; if (D.USURE) p[0].material.side = T3.DoubleSide; return p; } // USURE : on voit l'intérieur par les trous
}
const repere = (x, z, tx, tz) => ([X, Y, Z]) => [x + X * tx - Z * tz, Y, z + X * tz + Z * tx]; // Z local vers la gauche de la direction (tx, tz)
// Emprise au sol des bâtiments : rectangles que les troupes ne traversent pas (L, l : demi-côtés)
let batis = [];
const emprise = (x, z, a, L, l, h) => batis.push({ x, z, c: Math.cos(a), s: Math.sin(a), L: L / 2, l: l / 2, h, i: batis.length + 1, pv0: borne(12 + L * l * .3, 20, 120) }); // i : rang dans uPv, l'usure lue par le shader
const dansBati = (x, z, m = 0, L = batis) => L.find(b => Math.abs((x - b.x) * b.c + (z - b.z) * b.s) < b.L + m && Math.abs((z - b.z) * b.c - (x - b.x) * b.s) < b.l + m);
// Bâtiment : deux niveaux, chaînes d'angle, fenêtres encadrées, toit à croupes, lucarnes, cheminées
function batiment(M, x, z, a, L, l, h, toit, o = {}) {
  M.id = batis.length + 1; emprise(x, z, a, L, l, h + l * .3);
  const T0 = repere(x, z, Math.cos(a), Math.sin(a)), T = ([u, v, w]) => T0([u, v + (o.y || 0), w]), dir = v => T(v).map((q, i) => q - T([0, 0, 0])[i]), X = L / 2, Z = l / 2, e = .55, f = h + l * .46, r = o.pignon ? 0 : l * .42;
  M.bloc(T, 0, 0, 0, L + .3, .9, l + .3, 'pierre2'); M.bloc(T, 0, .9, 0, L, h - .9, l, 'crepi'); M.bloc(T, 0, h - .45, 0, L + .5, .45, l + .5, 'pierre'); if (h > 4.6) M.bloc(T, 0, h * .52, 0, L + .16, .3, l + .16, 'pierre');
  for (const i of [-1, 1]) for (const j of [-1, 1]) M.bloc(T, i * (X - .3), .9, j * (Z - .3), .9, h - 1.3, .9, 'pierre');
  const A = [-X - e, h, Z + e], B_ = [X + e, h, Z + e], C = [X + e, h, -Z - e], D = [-X - e, h, -Z - e], G = [-X + r, f, 0], H_ = [X - r, f, 0]; M.pan(T(A), T(B_), T(H_), T(G), toit, dir([0, 1, 1])); M.pan(T(C), T(D), T(G), T(H_), toit, dir([0, 1, -1])); M.pan(T(B_), T(C), T(H_), T(H_), o.pignon ? 'crepi' : toit, dir([1, .6, 0])); M.pan(T(D), T(A), T(G), T(G), o.pignon ? 'crepi' : toit, dir([-1, .6, 0]));
  const n = Math.max(2, Math.round(L / 2.9)); for (const j of [-1, 1]) for (let i = 0; i < n; i++) { const px = (i + .5) / n * L - X; for (const [y, t] of h > 4.6 ? [[1.15, 1.45], [h * .58, 1.3]] : [[1.3, 1.3]]) { const porte = y < 1.2 && i === n >> 1; M.bloc(T, px, porte ? .1 : y, j * Z, porte ? 1.75 : 1.25, porte ? 2.6 : t + .25, .22, 'pierre'); M.bloc(T, px, porte ? .1 : y + .12, j * Z, porte ? 1.25 : .8, porte ? 2.3 : t, .34, porte ? 'bois2' : '#33414c'); } if (!o.pignon && i % 2 && i < n - 1) { const y = h + .5, zz = j * (Z - .7); M.bloc(T, px, y, zz, 1.1, 1.15, 1.3, 'crepi', toit); M.bloc(T, px, y + .2, zz + j * .62, .62, .75, .12, '#33414c'); } }
  for (const i of [-.3, .3]) { M.bloc(T, i * L, f - 1.1, .5, .95, 2.3, .8, 'brique'); M.bloc(T, i * L, f + 1.1, .5, 1.15, .25, 1, 'pierre'); }
  M.id = 0;
}
// Maison de village : soubassement, crépi ou colombages, volets, porte, toit débordant à deux pentes, cheminée, parfois un appentis
function chaumiere(M, x, z, a, L, l, h, toit, mur, r) {
  const T = repere(x, z, Math.cos(a), Math.sin(a)), dir = v => T(v).map((q, i) => q - T([0, 0, 0])[i]), X = L / 2, Z = l / 2, f = h + l * .5, bois = r() < .4, volet = ['#5f7f86', '#6d7f4d', '#8c4a38', '#7a6a50'][r() * 4 | 0], n = Math.max(2, Math.round(L / 2.3)), po = r() * n | 0; M.id = batis.length + 1;
  M.bloc(T, 0, -1.2, 0, L + .25, 1.9, l + .25, 'pierre2'); M.bloc(T, 0, .7, 0, L, h - .7, l, mur);
  for (const s of [-1, 1]) { M.pan(T([s * X, h, Z]), T([s * X, h, -Z]), T([s * X, f, 0]), T([s * X, f, 0]), mur, dir([s, 0, 0])); M.bloc(T, s * X, h + .35, 0, .12, .9, .7, '#2f3a42'); }
  const e = .55, yb = h - e * .5, p = (i, y, k) => T([i * (X + .45), y, k]); for (const s of [-1, 1]) { const b = s * (Z + e); M.pan(p(-1, yb + .2, b), p(1, yb + .2, b), p(1, f + .2, 0), p(-1, f + .2, 0), toit, dir([0, 1, s])); M.pan(p(-1, yb, b), p(1, yb, b), p(1, yb + .2, b), p(-1, yb + .2, b), 'bois2', dir([0, 0, s])); for (const i of [-1, 1]) M.pan(p(i, yb, b), p(i, yb + .2, b), p(i, f + .2, 0), p(i, f, 0), 'bois2', dir([i, 0, 0])); }
  M.bloc(T, 0, f + .08, 0, L + .9, .22, .42, toit);
  if (bois) for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) M.bloc(T, mix(-X + .12, X - .12, i / n), .7, s * Z, .22, h - .7, .14, 'bois2'); for (const y of [.7, h * .55, h - .25]) M.bloc(T, 0, y, s * Z, L, .2, .16, 'bois2'); for (const k of [-1, 0, 1]) M.bloc(T, s * X, .7, k * (Z - .12), .14, h - .7 + (k ? 0 : l * .42), .22, 'bois2'); M.bloc(T, s * X, h - .2, 0, .16, .2, l, 'bois2'); }
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const px = (i + .5) / n * L - X; if (s > 0 && i === po) { M.bloc(T, px, 0, Z, 1.35, 2.2, .2, 'pierre'); M.bloc(T, px, 0, Z, 1, 2, .3, 'bois2'); M.bloc(T, px, -.6, Z + .45, 1.5, .75, .9, 'pierre2'); continue; } const y = Math.min(1.25, h - 1.75); M.bloc(T, px, y, s * Z, .78, 1.15, .2, 'bois'); M.bloc(T, px, y + .1, s * Z, .6, .95, .26, '#2f3a42'); for (const k of [-1, 1]) M.bloc(T, px + k * .62, y, s * Z, .42, 1.15, .24, volet); }
  const c = (r() < .5 ? -1 : 1) * L * .3; M.bloc(T, c, f - 1, 0, .85, 2, .75, 'brique'); M.bloc(T, c, f + 1, 0, 1.05, .2, .95, 'pierre2');
  let e0 = 0; if (L > 6.5 && L < 10 && r() < .55) { const s = r() < .5 ? -1 : 1, w = 2.4, q = (i, y, k) => T([s * (X + i * w), y, k * Z * .8]); M.bloc(T, s * (X + w / 2), -.8, 0, w, 2.5, l * .75, 'bois'); M.pan(q(0, h - .1, -1), q(0, h - .1, 1), q(1.2, 1.6, 1), q(1.2, 1.6, -1), toit, dir([s * .5, 1, 0])); for (const k of [-1, 1]) M.pan(q(0, 1.6, k * .92), q(1, 1.6, k * .92), q(0, h - .2, k * .92), q(0, h - .2, k * .92), 'bois', dir([0, 0, k])); e0 = s * w; }
  const o = T([e0 / 2, 0, 0]); emprise(o[0], o[2], a, L + .3 + Math.abs(e0), l + .3, h + l * .35); M.id = 0;
}
function eglise(M, x, z) { // nef d'ardoise, clocher de pierre, flèche et croix
  const n0 = batis.length; M.clos = n0 + 1; M.g.org = [x, z]; batiment(M, x + 1, z, 0, 11, 5.6, 5.2, 'ardoise', { pignon: true }); const X = x - 6, T = repere(X, z, 1, 0); M.bloc(T, 0, -1.4, 0, 4.6, 2.2, 4.6, 'pierre2'); M.bloc(T, 0, .8, 0, 4, 10.4, 4, 'pierre'); for (const y of [4.6, 7.9, 11]) M.bloc(T, 0, y, 0, 4.4, .35, 4.4, 'pierre2');
  for (const [w, d] of [[4.12, 1.1], [1.1, 4.12]]) M.bloc(T, 0, 8.6, 0, w, 1.9, d, '#2b2622'); M.bloc(T, 0, 6, 0, 1.3, 1.3, 4.1, '#e9e2cf'); M.bloc(T, 0, 0, 0, 1.5, 2.6, 4.2, 'bois2'); M.g.org = [x, z];
  const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [X + i * 2.5, 11.3, z + k * 2.5]); P.forEach((p, i) => { const q = P[(i + 1) % 4]; M.pan(p, q, [X, 19.5, z], [X, 19.5, z], 'ardoise', [(p[0] + q[0]) / 2 - X, .4, (p[2] + q[2]) / 2 - z]); }); M.bloc(T, 0, 19.2, 0, .14, 1.9, .14, '#c9a24a'); M.bloc(T, 0, 20.2, 0, .9, .14, .14, '#c9a24a'); M.clos = 0; batis.length = n0; emprise(x - .85, z, 0, 14.9, 5.9, 7.5);
}
// Domaine clos (ferme) : un seul bloc ; b.cour : les postes des défenseurs, au plus près des murs
function domaine(n0, x, z, L, l, h) { const D = batis.splice(n0), P = []; for (let a = -L / 2 + 1.5; a < L / 2 - 1.4; a += 1.25) for (let b = -l / 2 + 1.5; b < l / 2 - 1.4; b += 1.5) if (!dansBati(x + a, z + b, .5, D)) { const u = L / 2 - Math.abs(a), v = l / 2 - Math.abs(b); P.push([x + a, z + b, u < v ? Math.sign(a) * Math.PI / 2 : b < 0 ? 0 : Math.PI, Math.min(u, v)]); } emprise(x, z, 0, L, l, h); batis[n0].cour = P.sort((p, q) => p[3] - q[3]); }
function porteFort(M, m, ruine) { // façade de pierre, arc, fronton et toit d'ardoise, sur l'épaisseur du rempart
  const T = repere(m.x, m.z, -m.nz, m.nx), dir = v => T(v).map((q, i) => q - T([0, 0, 0])[i]), h = ruine ? 5.4 : 8.2, o = 3.7; // Z local positif : dehors
  const S = T([0, 0, 1]), s = (S[0] - m.x) * m.nx + (S[2] - m.z) * m.nz > 0 ? 1 : -1;
  for (const i of [-1, 1]) { M.bloc(T, i * 5.8, -3.4, -s * 5.2, 4.2, h + 3.4, 14, 'pierre'); M.bloc(T, i * 4.5, 0, s * 2.2, .9, h - .3, .8, 'pierre2'); M.bloc(T, i * 7.3, 0, s * 2.2, .9, h - .3, .8, 'pierre2'); for (const y of [1.6, 4.6]) M.bloc(T, i * 5.9, y, s * 1.85, .7, 1.5, .3, '#2b2622'); }
  M.bloc(T, 0, -.2, -s * 5.2, 7.4, .3, 14, 'pierre2');
  if (ruine) { const r = alea(8); for (let i = 0; i < 12; i++) M.bloc(repere(m.x + (r() - .5) * 9, m.z + (r() - .5) * 9, Math.cos(i), Math.sin(i)), 0, 0, 0, 1 + r() * 1.6, .5 + r(), .7 + r(), i % 3 ? 'pierre2' : 'bois2'); return; }
  M.bloc(T, 0, 5.3, -s * 5.2, 7.5, h - 5.3, 14, 'pierre'); for (let i = 0; i < 9; i++) { const a = Math.PI * (i + .5) / 9; M.bloc(T, Math.cos(a) * 3.9, 3.1 + Math.sin(a) * 2.3, s * 1.9, .95, .95, .5, 'pierre2'); }
  M.bloc(T, 0, h - .5, -s * 5.1, 16.4, .6, 15, 'pierre2'); for (const z of [1.95, -12.4]) { const y = h + .1, k = s * z, D = dir([0, 0, z > 0 ? s : -s]); M.pan(T([-4.9, y, k]), T([4.9, y, k]), T([0, y + 2.3, k]), T([0, y + 2.3, k]), 'pierre', D); M.bloc(T, 0, y + .3, k, 1.3, 1.2, .35, '#c9a24a'); }
  const y = h + .1, a = [-8.4, y, s * 2.1], b = [8.4, y, s * 2.1], c = [8.4, y, -s * 12.6], d = [-8.4, y, -s * 12.6], e = [-3.4, y + 3.6, -s * 5.2], f = [3.4, y + 3.6, -s * 5.2]; M.pan(T(a), T(b), T(f), T(e), 'ardoise', dir([0, 1, s])); M.pan(T(c), T(d), T(e), T(f), 'ardoise', dir([0, 1, -s])); M.pan(T(b), T(c), T(f), T(f), 'ardoise', dir([1, .7, 0])); M.pan(T(d), T(a), T(e), T(e), 'ardoise', dir([-1, .7, 0]));
  for (const z of [.6, -11.4]) { for (const i of [-1, 1]) { M.bloc(T, i * 1.85, 0, s * z, 3.6, 5.3, .5, 'bois'); for (const q of [.9, 2.6, 4.3]) M.bloc(T, i * 1.85, q, s * z, 3.5, .28, .66, '#2e2a28'); } M.bloc(T, 0, 0, s * z, .22, 5.3, .7, '#2e2a28'); }
}
const embrasures = m => m.porte ? [] : Math.hypot(m.B[0] - m.A[0], m.B[1] - m.A[1]) > 15 ? [.27, .73] : m.n > 1 ? [.5] : [.3, .7];
const surRempart = (m, t, d) => [mix(m.A[0] + m.MA[0] * d, m.B[0] + m.MB[0] * d, t), mix(m.A[1] + m.MA[1] * d, m.B[1] + m.MB[1] * d, t)];
let fort3d = [], fortFixe = [];
function effacer(L) { for (const m of L) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } L.length = 0; }
// Un pan : profil complet du rempart (talus, cordon, parapet gazonné, chemin de ronde), coupé selon t
function panneau(M, m, t0, t1, haut_, creneau) {
  const pt = (t, d, y) => [mix(m.A[0] + m.MA[0] * d, m.B[0] + m.MB[0] * d, t), y, mix(m.A[1] + m.MA[1] * d, m.B[1] + m.MB[1] * d, t)], ext = [m.nx, .1, m.nz], top = [0, 1, 0], int = [-m.nx, .1, -m.nz], y = TERRE + haut_;
  const R0 = [[-1.9, FOND - .3, -1.55, -1.5, 'pierre2', ext], [-1.55, -1.5, -.55, 3.3, 'brique', ext], [-.95, 3.3, -.95, 3.75, 'pierre', ext], [-.55, 3.3, -.95, 3.3, 'pierre', [0, -1, 0]], [-.95, 3.75, -.5, 3.8, 'pierre', top], [-.5, 3.8, -.45, y - .25, 'brique', ext], [-.7, y - .25, -.7, y, 'pierre', ext], [-.7, y, .5, y + .02, 'pierre', top], [.5, y + .02, 3.5, y - .3, creneau ? 'gravier' : 'gazon', top], [3.5, y - .3, 3.75, TERRE - .05, 'brique', int], [3.75, TERRE, 4.9, TERRE + .01, 'pierre2', top], [4.9, TERRE + .03, 8.6, TERRE + .03, 'gravier', top]];
  for (const [d0, y0, d1, y1, mat, n] of R0) { if (creneau && d0 === 3.5) continue; M.pan(pt(t0, d0, y0), pt(t1, d0, y0), pt(t1, d1, y1), pt(t0, d1, y1), mat, n); }
  return pt;
}
function joues(M, m, t, dh0, dh1, sens) { const pt = (d, y) => [mix(m.A[0] + m.MA[0] * d, m.B[0] + m.MB[0] * d, t), y, mix(m.A[1] + m.MA[1] * d, m.B[1] + m.MB[1] * d, t)], tx = (m.B[0] - m.A[0]) * sens, tz = (m.B[1] - m.A[1]) * sens; M.pan(pt(-.7, TERRE + dh0), pt(3.5, TERRE + dh0 - .3), pt(3.5, TERRE + dh1 - .3), pt(-.7, TERRE + dh1), 'pierre', [tx, 0, tz]); }
function tranche(M, m, t, sens) { const pt = (d, y) => [mix(m.A[0] + m.MA[0] * d, m.B[0] + m.MB[0] * d, t), y, mix(m.A[1] + m.MA[1] * d, m.B[1] + m.MB[1] * d, t)], n = [(m.B[0] - m.A[0]) * sens, 0, (m.B[1] - m.A[1]) * sens]; M.pan(pt(-1.9, FOND), pt(3.6, FOND), pt(3.6, 5.2), pt(-.6, 5.3), 'terre', n); M.pan(pt(3.6, FOND), pt(9, FOND), pt(9, TERRE), pt(3.6, TERRE), 'terre', n); } // intérieur du rempart mis à nu
function construireFort(murs) {
  effacer(fort3d); if (!murs.length) { effacer(fortFixe); return; } const M = new Macon, r = alea(3), nu = m => m.pv <= 0 || m.porte;
  murs.forEach((m, i) => {
    const av = murs[(i + murs.length - 1) % murs.length], ap = murs[(i + 1) % murs.length], L = Math.hypot(m.x2 - m.x1, m.z2 - m.z1); if (m.porte) { porteFort(M, m, m.pv <= 0); return; }
    if (m.pv <= 0) { // décombres praticables
      const T = repere(m.x, m.z, (m.x2 - m.x1) / L, (m.z2 - m.z1) / L), S = T([0, 0, 1]), s = (S[0] - m.x) * m.nx + (S[2] - m.z) * m.nz > 0 ? 1 : -1, W = L / 2 + 1, pr = [[10, FOND - .2], [5, -1.4], [-.5, 1.5], [-5, 3.1], [-10, TERRE - .1]]; for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { const q = (a, b) => T([(a / 4 - .5) * 2 * W, pr[b][1] + (Math.sin(a * 5 + b * 3 + i) * .35), s * pr[b][0]]); M.pan(q(j, k), q(j + 1, k), q(j + 1, k + 1), q(j, k + 1), 'terre', [0, 1, 0]); }
      for (let k = 0; k < 46; k++) { const x = (r() - .5) * L * 1.05, z = 9 - r() * 15, y = z > 5 ? mix(-1.4, FOND, (z - 5) / 5) : z > -.5 ? mix(1.5, -1.4, (z + .5) / 5.5) : mix(1.5, 3.1, (-z - .5) / 4.5), t = .35 + r() * r() * 1.5, a = r() * 6, P = T([x, 0, s * z]); M.bloc(repere(P[0], P[2], Math.cos(a), Math.sin(a)), 0, y - .2, 0, t * 1.5, t * .8, t, r() < .6 ? 'brique' : 'pierre'); } return; }
    if (m.gab) { const pt = panneau(M, m, 0, 1, -.35, true); for (const [d, n, y] of [[-1.5, 7, 1.2], [.6, 7, TERRE - .4], [2.4, 6, TERRE - .4]]) for (let k = 0; k < n; k++) { const p = pt((k + .5) / n, d, 0); M.fut(p[0], p[2], y, y + 2.1, .82, .92, 8, 'osier'); M.fut(p[0], p[2], y + 2.05, y + 2.35, .7, .25, 6, 'terre'); } for (let k = 0; k < 9; k++) { const p = pt(r(), -2.6 - r() * 2, 0), a = r() * 6; M.bloc(repere(p[0], p[2], Math.cos(a), Math.sin(a)), 0, FOND, 0, 1.2, .7, .8, 'brique'); } }
    else { const E0 = embrasures(m), w = 1.9 / L; let t = 0; for (const e of E0) { const a = e - w / 2, b = e + w / 2; panneau(M, m, t, a, 1.3); panneau(M, m, a, b, .3, true); joues(M, m, a, .3, 1.3, 1); joues(M, m, b, .3, 1.3, -1); t = b; } panneau(M, m, t, 1, 1.3);
      for (let k = m.coin0 ? 0 : 1; k < 1; k++) for (let y = -1.5, j = 0; y < 3.2; y += .85, j++) { const f = (y + 1.5) / 4.8, d0 = mix(-1.55, -.55, f) - .12, l = (j % 2 ? 1.5 : .95), nx = m.nx, nz = m.nz, tx = (m.x2 - m.x1) / L, tz = (m.z2 - m.z1) / L, A = [m.A[0] + m.MA[0] * d0, m.A[1] + m.MA[1] * d0]; M.pan([A[0], y, A[1]], [A[0] + tx * l, y, A[1] + tz * l], [A[0] + tx * l, y + .8, A[1] + tz * l], [A[0], y + .8, A[1]], 'pierre', [nx, .1, nz]); } }
    if (av.pv <= 0) tranche(M, m, 0, -1); if (ap.pv <= 0) tranche(M, m, 1, 1);
    if (m.pointe) { const k = -1.7, x = m.A[0] + m.MA[0] * k, z = m.A[1] + m.MA[1] * k; M.fut(x, z, 1.6, 4.1, .25, 1.55, 8, 'pierre2'); M.fut(x, z, 4.1, 7.6, 1.5, 1.5, 8, 'pierre'); M.fut(x, z, 7.5, 7.8, 1.85, 1.85, 8, 'pierre2'); M.fut(x, z, 7.8, 10.2, 1.8, 0, 8, 'ardoise'); M.fut(x, z, 10, 10.9, .22, .22, 5, '#c9a24a'); for (let a = 0; a < 4; a++) M.bloc(repere(x, z, Math.cos(a * 1.57), Math.sin(a * 1.57)), 0, 5.4, 1.42, .4, 1.2, .2, '#241f1c'); } // échauguette
  });
  fort3d = M.mesh(); scene.add(...fort3d); if (!fortFixe.length) amenager();
}
function amenager() { // tout ce qui ne bouge pas : contrescarpe, ponts, bâtiments, mobilier
  const M = new Macon, { F, Q } = FORT, r = alea(21), X = F.x, Z = F.z, T = repere(X, Z, 1, 0);
  const n = Q.length, N_ = Q.map((a, i) => { const b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let x = (b[1] - a[1]) / L, z = -(b[0] - a[0]) / L; if (distEnceinte(Q, (a[0] + b[0]) / 2 + x, (a[1] + b[1]) / 2 + z) > 0) { x = -x; z = -z; } return [x, z]; }), O = Q.map((a, i) => { const p = N_[(i + n - 1) % n], q = N_[i], k = 1 + p[0] * q[0] + p[1] * q[1]; return [(p[0] + q[0]) / k, (p[1] + q[1]) / k]; });
  Q.forEach((a, i) => { const j = (i + 1) % n, p = (k, d, y) => [Q[k][0] + O[k][0] * d, y, Q[k][1] + O[k][1] * d], int = [-N_[i][0], .1, -N_[i][1]], pan = (d0, y0, d1, y1, m, o) => M.pan(p(i, d0, y0), p(j, d0, y0), p(j, d1, y1), p(i, d1, y1), m, o); pan(-.7, FOND - .3, 0, .75, 'pierre2', int); pan(-.15, .75, -.15, 1.05, 'pierre', int); pan(-.15, 1.05, .9, 1.05, 'pierre', [0, 1, 0]); pan(.9, 1.05, .9, .9, 'pierre', N_[i]); pan(.9, .98, 5.6, 1.06, 'gravier', [0, 1, 0]); pan(5.6, 1.06, 6.1, .5, 'terre', N_[i]); });
  for (const s of [-1, 1]) { const z0 = Z + s * (F.s + 1.5), z1 = Z + s * (F.s + 19.5), P = repere(X, 0, 1, 0), L = Math.abs(z1 - z0); for (let i = 0; i < 24; i++) M.bloc(P, (r() - .5) * .3, .12 + r() * .06, mix(z0, z1, (i + .5) / 24), 8.6, .22, L / 24 - .1, 'bois'); M.bloc(P, 0, -.4, (z0 + z1) / 2, 7.4, .5, L, 'bois2'); for (const i of [-1, 1]) { M.bloc(P, i * 4.2, 1.15, (z0 + z1) / 2, .22, .2, L, 'bois2'); for (let k = 0; k <= 8; k++) M.bloc(P, i * 4.2, .1, mix(z0, z1, k / 8), .26, 1.3, .26, 'bois2'); } M.bloc(P, 0, .2, Z + s * (F.s + 21.5), 10.6, .9, 7, 'pierre2', 'gravier'); for (const k of [.35, .72]) M.bloc(P, 0, FOND - .2, mix(z0, z1, k), 8.2, 2.8, 1.3, 'pierre2'); }
  CASERNES.forEach(([x, z], i) => batiment(M, X + x, Z + z, Math.PI / 2, 18, 7.4, i % 2 ? 5.9 : 6.3, i === 1 || i === 2 ? 'tuile' : 'ardoise'));
  // chapelle et poudrière adossées aux bastions sud et nord
  const g = F.camp ? 1 : -1; batiment(M, X - 15.5, Z - g * 27, 0, 9, 5.2, 4.4, 'ardoise', { pignon: true }); M.bloc(repere(X - 21, Z - g * 27, 1, 0), 0, 0, 0, 3.4, 8.2, 3.4, 'pierre'); M.bloc(repere(X - 21, Z - g * 27, 1, 0), 0, 8.2, 0, 3.9, .35, 3.9, 'pierre2'); M.fut(X - 21, Z - g * 27, 8.5, 13.4, 2.3, 0, 4, 'ardoise'); M.bloc(repere(X - 21, Z - g * 27, 1, 0), 0, 6, 0, 1.3, 1.5, 3.55, '#2b2622');
  const p = [X + 46, Z - g * 46]; batiment(M, p[0], p[1], Math.PI / 4, 7, 5.4, 3.4, 'pierre2', { pignon: true, y: TERRE });
  // puits, tas de boulets, tonneaux, chariot, caisses, mât
  M.fut(X + 13.5, Z + 9, 0, 1.15, 1.5, 1.5, 10, 'pierre2'); M.fut(X + 13.5, Z + 9, 1.15, 1.2, 1.05, 1.05, 10, '#20292c'); for (const i of [-1, 1]) M.bloc(T, 13.5 + i * 1.35, 1, 9, .25, 2.5, .25, 'bois2'); M.bloc(T, 13.5, 3.4, 9, 3.3, .25, 1.9, 'tuile');
  for (const [x, z] of [[-40, -35], [40, -35], [-36, -40], [36, -40], [-9, 22], [16, -18]]) for (let y = 0; y < 3; y++) for (let a = 0; a < 3 - y; a++) for (let b = 0; b < 3 - y; b++) { const px = X + x + (a + y / 2) * .8, pz = Z + z * (F.camp ? -1 : 1) + (b + y / 2) * .8, h0 = Math.abs(x) > 30 ? TERRE : 0; M.fut(px, pz, h0 + y * .62, h0 + y * .62 + .66, .4, .26, 6, '#2c2d31'); }
  for (const [x, z] of [[-22.5, 1], [-21.6, 2.1], [-22.9, 2.4], [22, -3], [23, -2.2], [21.6, 22.5], [20.6, 23]]) { M.fut(X + x, Z + z, 0, .65, .48, .6, 8, 'bois'); M.fut(X + x, Z + z, .65, 1.3, .6, .48, 8, 'bois'); }
  for (const [x, z, t] of [[18, 2, 1.3], [19.5, 2.4, 1], [18.5, 3.6, 1.1], [-17, 24, 1.3], [-18.6, 24.4, 1]]) M.bloc(repere(X + x, Z + z, Math.cos(x), Math.sin(x)), 0, 0, 0, t * 1.3, t, t, 'bois');
  for (const [x, z, a] of [[-15, 9, .4], [17, 18, 2.2]]) { const C = repere(X + x, Z + z, Math.cos(a), Math.sin(a)); M.bloc(C, 0, .95, 0, 4.2, .2, 1.9, 'bois'); for (const i of [-1, 1]) { M.bloc(C, 0, 1.1, i * .95, 4.2, .6, .12, 'bois2'); for (const k of [-1.3, 1.3]) for (let q = 0; q < 4; q++) { const t = q * Math.PI / 4, W = ([u, v, w]) => C([k + u * Math.cos(t) - v * Math.sin(t), .85 + u * Math.sin(t) + v * Math.cos(t), i * 1.15 + w]); M.bloc(W, 0, -.85, 0, .16, 1.7, .14, 'bois2'); } } M.bloc(C, 3.4, .9, 0, 2.8, .14, .14, 'bois2'); M.bloc(C, -.4, 1.1, 0, 2.6, .9, 1.5, '#cdbb8f'); }
  M.fut(X - 7.5, Z - 9, 0, .8, 1.5, 1.2, 8, 'pierre'); FORT.mat = [X - 7.5, Z - 9];
  fortFixe = M.mesh({ USURE: 1 }); scene.add(...fortFixe);
}
