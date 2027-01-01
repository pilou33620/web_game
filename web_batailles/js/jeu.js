// Simulation, ordres, IA et interface.
const $ = i => document.getElementById(i), H = Math.hypot, rnd = Math.random, PI = Math.PI;
const TYPES = { // vitesse, mêlée, portée, cadence, moral (division des pertes), pool
  inf: { v: 4.6, m: 1, p: 26, c: 3.2, r: 1, t: 'inf', a: 15 }, gar: { v: 4.8, m: 1.7, p: 27, c: 2.7, r: 1.7, t: 'gre', a: 15 },
  gre: { v: 4.5, m: 1.6, p: 25, c: 3.2, r: 1.35, t: 'gre', a: 11, px: 2, gren: 1 }, chs: { v: 5.8, m: .85, p: 38, c: 2.8, r: 1, t: 'chs', a: 26, px: 2 }, // a : distance d'arrêt, px : rangées de pieux
  cav: { v: 11, m: 1.5, p: 0, c: 0, r: 1, t: 'cav' }, cui: { v: 10, m: 2.2, p: 0, c: 0, r: 1.25, t: 'cav' }, art: { v: 3.4, m: .35, p: 135, c: 5.5, r: 1, t: 'inf', a: 128 },
};
let B, unites, ordres, objs, T, fini, attract, rapide = 1, enPause, choisis, reserves, murs, blesses, pertes, salves, pieux, pouv, cible, script, mourants, stats, minuteur = {}, regard = false; // regard : les deux camps sont menés par l'IA, le joueur ne fait que regarder
const camp = s => unites.filter(u => u.s === s), monte = u => u.k === 'cav' || u.k === 'cui', vif = u => !u.parti && !u.fuite;

// ---------- Unités et formations ----------
const FILE = 1.5, RANG = 2.05; // écarts entre deux fantassins, côte à côte et l'un derrière l'autre
function places(u, n) { // positions relatives (x, z, orientation) ; front vers -z
  const o = [], f = u.form, c = monte(u); u.gr = null; for (const h of u.m) h.e = null;
  if (u.dans) { u.hw = u.dans.L; u.hd = u.dans.l; return []; }
  if (u.fixe) { u.hw = 15; u.hd = 12; return u.pl0.slice(0, n); }
  if (u.k === 'art') { const g = u.canons.length; for (let i = 0; i < n; i++) o.push([(i % g - (g - 1) / 2) * 6 + [-1.9, 1.9, 0][i / g % 3 | 0], [0, .4, 2.8][i / g % 3 | 0], 0]); u.hw = g * 3; u.hd = 3; return o; }
  if (f === 'carre' && !c) { let i = 0, k = Math.max(4, Math.ceil(n / 8) + 1); for (let q = 0; i < n && q < 3; q++) { const m = k - q * 2, L = (k - 1) * .62 - q * 1.35; for (let s = 0; s < 4; s++) for (let j = 0; j < m && i < n; j++, i++) { const t = m > 1 ? (j / (m - 1) * 2 - 1) * L : 0; o.push([[t, -L], [L, t], [-t, L], [-L, -t]][s].concat(s * PI / 2)); } } while (i++ < n) o.push([rnd() * 4 - 2, rnd() * 4 - 2, 0]); u.hw = u.hd = k * .62 + .6; return o; }
  const col = f === 'colonne', sx = c ? 2.1 : FILE, rg = col ? (c ? 5 : 8) : u.larg ? files(u, n, u.larg) : Math.ceil(n / (c ? 4 : 5)), sz = c ? 4 : RANG, R = Math.ceil(n / rg); u.gr = { rg, R, sx, sz };
  for (let i = 0; i < n; i++) { const r = i / rg | 0, l = Math.min(rg, n - r * rg); o.push([(i % rg - (l - 1) / 2) * sx, (r - (R - 1) / 2) * sz + .28 * Math.sin(i % rg * .55 + r * .4), 0]); } u.hw = rg * sx / 2; u.hd = R * sz / 2; return o;
}
const files = (u, n, larg) => borne(Math.round(larg / (monte(u) ? 2.1 : FILE)), Math.ceil(n / 8), Math.ceil(n / 2)); // de 2 à 8 rangs
// Batterie de rempart : une pièce par embrasure, servie par trois hommes ; elle ne bouge pas
function poster(u, n) {
  const E0 = []; for (const m of murs) for (const t of embrasures(m)) { const [x, z] = surRempart(m, t, 5.3); E0.push({ m, x, z, yaw: Math.atan2(m.nx, -m.nz), vise: 0 }); }
  u.fixe = true; u.postes = E0.filter(p => !unites.some(v => v.fixe && v.postes.some(q => q.x === p.x && q.z === p.z))).sort((a, b) => H(a.x - u.x, a.z - u.z) - H(b.x - u.x, b.z - u.z)).reduce((L, p) => L.length < n && L.every(q => H(q.x - p.x, q.z - p.z) > 6.5) ? [...L, p] : L, []); n = u.postes.length; u.canons = u.postes.map(() => TR.canf.neuf(0x45413c)); u.x = u.postes.reduce((a, p) => a + p.x, 0) / n; u.z = u.postes.reduce((a, p) => a + p.z, 0) / n; u.T.r *= 2; u.pl0 = [];
  const c = Math.cos(u.yaw), s = Math.sin(u.yaw); for (const [a, b] of [[-1.7, 1.2], [1.7, 1.2], [-.9, 3]]) for (const p of u.postes) { const X = p.x + a * Math.cos(p.yaw) - b * Math.sin(p.yaw) - u.x, Z = p.z + a * Math.sin(p.yaw) + b * Math.cos(p.yaw) - u.z; u.pl0.push([X * c + Z * s, -X * s + Z * c, p.yaw - u.yaw]); } return n * 3;
}
function tirRempart(u) { // chaque pièce choisit sa cible dans l'axe de son embrasure
  u.tir = .55 + rnd() * .35; const servies = u.postes.filter(p => p.m.pv > 0 && !p.m.gab).slice(0, Math.ceil(u.m.length / 3)).filter(p => T > (p.pret || 0)); if (!servies.length) return; const p = servies[rnd() * servies.length | 0], Pt = portee_(u), vers = v => Math.atan2(v.x - p.x, -(v.z - p.z)), champ = v => vif(v) && H(v.x - p.x, v.z - p.z) < Pt && ecartAngle(vers(v), p.yaw) < .95 && !dedans(v);
  let b = u.but && champ(u.but) ? u.but : null; if (!b) { let q = 1e9; for (const v of unites) if (v.s !== u.s && champ(v)) { const w = H(v.x - p.x, v.z - p.z) + rnd() * 45 - (v.k === 'art' ? 25 : 0); if (w < q) { q = w; b = v; } } } if (!b) return;
  p.pret = T + 8 + rnd() * 3; p.vise = borne(Math.atan2(Math.sin(vers(b) - p.yaw), Math.cos(vers(b) - p.yaw)), -.6, .6); u.bouge = 1; const [tx, tz] = viseHomme(b), d = H(tx - p.x, tz - p.z), dx = (tx - p.x) / d, dz = (tz - p.z) / d, x = p.x + dx * 2.5, z = p.z + dz * 2.5; bruitage('canon', .4); p.recul = 1;
  if (u.mun !== 'boulet' && d < (u.mun ? MITR : 44)) { bruitage('feu', .2); tirerMitraille(u.s, x, z, tx, tz); } else tirerBoulet(u.s, x, z, tx, tz); FX.canon(x, z, dx, dz);
}
function creer([s, k, nom, corps, x, z, n, role, form, tenue, vx, vz]) {
  const t = TENUES[tenue], u = { s, k, nom, corps, x, z, yaw: s ? PI : 0, form, role: role.split(':')[0], des: +(role.split(':')[1] || 0) + (T || 0), T: { ...TYPES[k], r: TYPES[k].r * B.qualite[s], m: TYPES[k].m * (1 + B.qualite[s]) / 2 }, moral: 100, hx: vx ?? x, hz: vz ?? z, d: t.d, canons: [], m: [], tir: rnd() * 3, feu: -9, ia: rnd(), elan: 0, blesse: 0, g: 1e9, vit: 0, px: TYPES[k].px || 0, lance: 2 };
  if (u.role === 'fixe') n = poster(u, n); else if (k === 'art') { for (let i = 0; i < n; i++) u.canons.push(TR.can.neuf(0x77703a)); n *= 5; }
  const pl = places(u, n), P = TR[u.T.t]; u.n0 = n; u.pl = pl;
  for (let i = 0; i < n; i++) u.m.push({ s: i, i: P.neuf(t.c), x: x + pl[i][0], z: z + (s ? -1 : 1) * pl[i][1], y: u.yaw, ph: rnd() * 6, r: rnd(), q: rnd() * 6.3, a: 0, pas: 0 });
  const L = batisPres(x, z, u.hw + u.hd + 12); if (L.length) for (const h of u.m) { const p = poste(u, h, L), q = s ? -1 : 1; [h.x, h.z] = dehors(x + q * p[0], z + q * p[1], .5, L); }
  unites.push(u); stats[s].n0 += n; if (murs.length && s === murs.G && u.role === 'hold' && Math.abs(z - murs.zf) < 16) u.face = s ? PI : 0; if (vx != null) route(u, vx, vz); return u;
}
const former = (u, f) => { if (u.form !== f && !(monte(u) && f === 'carre') && u.k !== 'art') { u.form = f; serrer(u); } };
// Resserrer les rangs : chacun reprend une place, le régiment rétrécit
function serrer(u) { u.pl = places(u, u.m.length); u.m.forEach((h, i) => h.s = i); u.serre = 0; u.bouge = 1; }
const local = (u, x, z) => { const c = Math.cos(u.yaw), s = Math.sin(u.yaw); x -= u.x; z -= u.z; return [x * c + z * s, -x * s + z * c]; };
const rayon = (u, x, z) => { const [a, b] = local(u, x, z), d = H(a, b) || 1; return Math.min(u.hw / Math.max(Math.abs(a / d), .01), u.hd / Math.max(Math.abs(b / d), .01)); };
const ecart = (a, b) => H(a.x - b.x, a.z - b.z) - rayon(a, b.x, b.z) - rayon(b, a.x, a.z);
const ecartAngle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), cap = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const bois = (x, z) => B.bois.some(b => H((x - b[0]) / 1.25, (z - b[1]) / .8) < b[2] * .8), abri = u => u.dans ? .3 : murs.length && u.s === murs.G && distEnceinte(murs.P, u.x, u.z) > -2 ? distEnceinte(murs.P, u.x, u.z) < 14 ? .36 : .6 : objs.some(o => o.camp === u.s && H(o.x - u.x, o.z - u.z) < o.r) ? .5 : bois(u.x, u.z) ? .65 : 1;

const MITR = 56, portee_ = u => u.mun === 'mitraille' ? MITR : u.T.p, arret = u => u.mun === 'mitraille' ? 46 : u.T.a; // portée et distance d'arrêt selon la munition
// ---------- Bâtiments : on les contourne ----------
const batisPres = (x, z, d) => batis.filter(b => H(b.x - x, b.z - z) < d + b.L + b.l);
function dehors(x, z, m, L = batis) { // le point libre le plus proche, hors des murs
  for (let k = 0, b; k < 4 && (b = dansBati(x, z, m, L)); k++) { const u = (x - b.x) * b.c + (z - b.z) * b.s, v = (z - b.z) * b.c - (x - b.x) * b.s, e = m + .02, S = [[b.L + e, v], [-b.L - e, v], [u, b.l + e], [u, -b.l - e]].map(([p, q]) => [b.x + p * b.c - q * b.s, b.z + p * b.s + q * b.c, H(p - u, q - v)]);
    [x, z] = S.reduce((a, c) => c[2] + (dansBati(c[0], c[1], m, L) ? 99 : 0) < a[2] + (dansBati(a[0], a[1], m, L) ? 99 : 0) ? c : a); } return [x, z]; }
function heurte(b, m, x, z, X, Z) { // part du trajet parcourue avant le mur, ou 2
  let a = 0, e = 1; for (const [p, d, l] of [[(x - b.x) * b.c + (z - b.z) * b.s, (X - x) * b.c + (Z - z) * b.s, b.L + m], [(z - b.z) * b.c - (x - b.x) * b.s, (Z - z) * b.c - (X - x) * b.s, b.l + m]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= l) return 2; continue; } const t = (-l - p) / d, v = (l - p) / d; a = Math.max(a, Math.min(t, v)); e = Math.min(e, Math.max(t, v)); } return a < e ? a : 2; }
function contourner(x, z, X, Z, m, L) { // prochain point à viser : le but, ou l'angle du mur qui barre le plus court chemin
  let b = null, q = 2; for (const o of L) { const t = heurte(o, m - .1, x, z, X, Z); if (t < q) { q = t; b = o; } } if (!b) return [X, Z];
  const A = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, k]) => { const u = i * (b.L + m + .25), v = k * (b.l + m + .25); return [b.x + u * b.c - v * b.s, b.z + u * b.s + v * b.c]; }), bouche = A.map(a => dansBati(...a, m * .6, L) ? 60 : 0);
  const voie = (x, z, n) => { if (heurte(b, m - .1, x, z, X, Z) > 1) return [H(X - x, Z - z), [X, Z]]; let r = [1e9, [X, Z]]; A.forEach((a, i) => { const d = H(a[0] - x, a[1] - z); if (d < .05 || heurte(b, m - .1, x, z, ...a) < 1) return; const t = d + bouche[i] + (n ? voie(...a, n - 1)[0] : H(X - a[0], Z - a[1])); if (t < r[0]) r = [t, a]; }); return r; }; return voie(x, z, 2)[1]; }
function avancer_(o, X, Z, pas, m, L) { if (L.length) { [X, Z] = contourner(o.x, o.z, ...dehors(X, Z, m, L), m, L); } const d = H(X - o.x, Z - o.z), k = d > pas ? pas / d : 1; o.x += (X - o.x) * k; o.z += (Z - o.z) * k; if (L.length) [o.x, o.z] = dehors(o.x, o.z, m, L); return d; }
// Place dans le rang. Si une maison l'occupe, l'homme en prend une libre au bord du régiment et la garde tant que dure l'obstacle.
function poste(u, h, L) {
  const p = u.pl[h.s] || [0, 0, 0]; if (!L.length || !u.gr) { h.e = null; return p; } const c = Math.cos(u.yaw), s = Math.sin(u.yaw), pris = ([a, b]) => dansBati(u.x + a * c - b * s, u.z + a * s + b * c, .5, L);
  if (!pris(p)) { h.e = null; return p; } if (h.e && !pris(h.e)) return h.e;
  const { rg, R, sx, sz } = u.gr, deja = new Set(u.m.map(o => o.e && o !== h ? o.e[3] : -1)); let b = null, q = 1e9;
  for (let r = -1; r < R + 4; r++) for (let i = -6; i < rg + 6; i++) { if (r >= 0 && r < R && i >= 0 && i < rg) continue; const e = [(i - (rg - 1) / 2) * sx, (r - (R - 1) / 2) * sz, 0, (r + 1) * 99 + i + 6], d = H(e[0] - p[0], e[1] - p[1]) + (r < 0 ? 9 : 0); if (d < q && !deja.has(e[3]) && !pris(e)) { q = d; b = e; } }
  return h.e = b || p; }
const ecartPiece = (u, i) => (i - (u.canons.length - 1) / 2) * 6, piece = (u, i) => dehors(u.x + ecartPiece(u, i) * Math.cos(u.yaw), u.z + ecartPiece(u, i) * Math.sin(u.yaw), 1.8); // emplacement d'un canon

// Ce qui arrête un tir : les balles toujours, les boulets seulement si leur courbe passe plus bas que le toit
function obstacle(x, z, X, Z, arc, sauf1, sauf2) { let b = null, q = 1.001; const d = H(X - x, Z - z); for (const o of batis) { if (o.pv <= 0 || o === sauf1 || o === sauf2 || H(o.x - (x + X) / 2, o.z - (z + Z) / 2) > d / 2 + o.L + o.l) continue; const t = heurte(o, -.1, x, z, X, Z); if (t < q && !(arc && 1.8 + d * d * PES / 2 / VBOULET ** 2 * t * (1 - t) > o.h)) { q = t; b = o; } } return b && { b, x: mix(x, X, q), z: mix(z, Z, q) }; }
// Part du régiment v que u peut voir, de 0 à 1
function vue_(u, v) { const d = H(v.x - u.x, v.z - u.z) || 1, px = -(v.z - u.z) / d, pz = (v.x - u.x) / d, a = Math.min(u.hw, 12) * .7, b = Math.min(v.hw, 12) * .7; let n = 0; for (const k of [-1, 0, 1]) if (!obstacle(u.x + px * a * k, u.z + pz * a * k, v.x + px * b * k, v.z + pz * b * k, u.k === 'art', u.dans, v.dans)) n++; return n / 3; }
function frapperBati(b, n, x, z, dx = 0, dz = 0) {
  if (b.pv <= 0) return; const avant = b.pv, o = garni(b); if (!b.feu && rnd() < (n > 2 ? .3 : .025 * n)) { b.feu = .05; if (o) dire('Le feu prend au bâtiment !', 1, o); } b.pv -= n; U.uPv.value[b.i] = borne(1 - b.pv / b.pv0, 0, 1); for (let i = 0; i < 3; i++) FX.add(x + rnd() * 2 - 1, haut(x, z) + 1.5 + rnd() * 2, z + rnd() * 2 - 1, 1.6, 2.6, 1.4 + rnd(), .55, .48, .38, .5, { vx: -dx * 2 + rnd() - .5, vy: 1.5 }); bruitage('canon', .1);
  if (o) { const k = rnd() * 1.5 * n | 0; if (k) tuer(o, k, x, z, { dx, dz }); o.moral -= .8 * n / o.T.r; if (avant > b.pv0 / 2 && b.pv <= b.pv0 / 2 && !o.s) dire('Le bâtiment ne tiendra plus longtemps !', 1, o); }
  if (b.pv > 0) return; U.uPv.value[b.i] = 1; bruitage('canon', .5); const A = b.L * b.l * 4, p = (k = 1.15) => { const u = (rnd() * 2 - 1) * b.L * k, v = (rnd() * 2 - 1) * b.l * k; return [b.x + u * b.c - v * b.s, b.z + u * b.s + v * b.c]; };
  for (let i = borne(A / 9, 5, 40) | 0; i--;) TR.grav.pose(TR.grav.neuf(0xffffff), ...p(), rnd() * 6, 0, 0, 0, 0); for (let i = 0; i < 9; i++) { const [X, Z] = p(); FX.add(X, haut(X, Z) + 1 + rnd() * 3, Z, 4, 5, 3 + rnd() * 2, .5, .45, .38, .6, { vy: 1.2 }); }
  if (o && vif(o)) { tuer(o, Math.ceil(o.m.length * .2), b.x, b.z); o.moral -= 12 / o.T.r; } dire(o && !o.s ? 'Le bâtiment s’effondre sur nos hommes !' : 'Un bâtiment s’effondre !', 1, { s: 1, x: b.x, z: b.z, hw: b.L, hd: b.l, yaw: Math.atan2(b.s, b.c) }); for (const u of unites) if (u.entrer === b) u.entrer = null;
}
// Un bâtiment touché peut prendre feu : les flammes le rongent et en chassent la garnison
function incendie(b, dt) {
  if (b.feu) { b.feu = Math.max(0, b.pv > 0 ? Math.min(1, b.feu + dt / 18) : b.feu - dt / 30); const o = garni(b); if (b.pv > 0) { b.pv -= dt * b.feu * b.pv0 / 45; U.uPv.value[b.i] = borne(1 - b.pv / b.pv0, 0, 1); if (b.pv <= 0) { b.pv = .01; frapperBati(b, 1, b.x, b.z); } }
    if (o && vif(o) && b.feu > .5) { o.moral -= 8 / o.T.r; evacuer(o); if (!o.s) dire('Le feu chasse nos hommes du bâtiment !', 1, o); } }
  const A = b.L * b.l * 4, ou = () => { let u = (rnd() * 2 - 1) * .9, v = (rnd() * 2 - 1) * .9; if (b.cour) rnd() < .5 ? u = Math.sign(u) * .84 : v = Math.sign(v) * .84; u *= b.L; v *= b.l; return [b.x + u * b.c - v * b.s, b.z + u * b.s + v * b.c]; }, y = b.pv > 0 ? b.h : 1.6;
  for (let n = b.feu * Math.min(70, 25 + A * .15) * dt + rnd() | 0; n--;) { const [x, z] = ou(); FX.add(x, haut(x, z) + y * (.55 + rnd() * .4), z, 1.8 + rnd() * 1.7, -1.3, .6 + rnd() * .7, 1.7, .5 + rnd() ** 3 * .7, .06, .55, { vx: .8, vy: 4 + rnd() * 3 }); }
  if (rnd() < dt * (b.feu * 7 + (b.pv < b.pv0 * .5 ? .4 : 0))) { const [x, z] = ou(); FX.add(x, haut(x, z) + y, z, 2.4, 1.5, 3.5 + rnd() * 3, .1, .09, .085, .85, { vx: .9, vy: 3.2 }); } }
// ---------- Balles et boulets : de vrais projectiles, soumis à la pesanteur ----------
// Ils s'arrêtent sur ce qu'ils rencontrent : hommes, murs, relief. Le boulet couche les files qu'il traverse et ricoche. (Ils passent à travers leurs propres troupes.)
const PES = 20, VBOULET = 75, MORT_BOULET = .2, MORT_BALLE = .24, MORT_GRAIN = .25; let vols = [];
const garni = b => b.occ && b.occ.dans === b && !b.occ.parti ? b.occ : null, ecart_ = () => (rnd() + rnd() + rnd() - 1.5) * 2; // écart au but : 1 = écart type
const hausse = (d, y, v) => { const q = v ** 4 - PES * (PES * d * d + 2 * y * v * v); return q < 0 ? 1 : (v * v - Math.sqrt(q)) / (PES * d); }; // pente qui fait tomber le coup à la distance d, y plus haut
function lacherCoup(x, y, z, X, Z, v, pente, o) { const d = H(X - x, Z - z) || 1, c = v / Math.hypot(1, pente); vols.push({ x, y, z, vx: (X - x) / d * c, vy: pente * c, vz: (Z - z) / d * c, t: 0, r: .5, vus: new Set, ...o }); }
function tirerBoulet(s, x, z, X, Z, dy = 1, o = {}) { const d = H(X - x, Z - z) || 1, e = ecart_() * .014, y = haut(x, z) + 1.8; lacherCoup(x, y, z, X - (Z - z) * e, Z + (X - x) * e, VBOULET * (1 + ecart_() * .012), hausse(d, haut(X, Z) + dy - y, VBOULET), { s, gros: true, r: .75, ...o }); }
function tirerMitraille(s, x, z, X, Z) { const d = H(X - x, Z - z) || 1, y = haut(x, z) + 1.8, p = hausse(d, haut(X, Z) + 1.3 - y, 95); for (let i = 0; i < 14; i++) { const e = ecart_() * .11; lacherCoup(x, y, z, X - (Z - z) * e, Z + (X - x) * e, 90 + rnd() * 10, p + ecart_() * .022, { s, grain: true, n: MORT_GRAIN }); } }
function tirerBalle(s, x, y, z, X, Z, porte, n, sauf) { const d = H(X - x, Z - z) || 1, e = ecart_() * .05; lacherCoup(x, y, z, X - (Z - z) * e, Z + (X - x) * e, porte * 3, (haut(X, Z) + 1.6 - y) / d + ecart_() * .035, { s, n, sauf }); } // visée à hauteur de poitrine : à bout de portée, la balle est tombée aux pieds
function viseHomme(b) { const v = b.m[rnd() * b.m.length | 0]; return b.dans || b.k === 'art' || !v ? [b.x + (rnd() - .5) * b.hw * 1.6, b.z + (rnd() - .5) * b.hd * 1.6] : [v.x, v.z]; }
function lob(s, x, z, X, Z, t, r, fin_) { const d = H(X - x, Z - z) || 1, y = haut(x, z) + 1.8, vy = (haut(X, Z) - y) / t + PES * t / 2; lacherCoup(x, y, z, X, Z, Math.hypot(d / t, vy), vy * t / d, { s, gros: true, obus: r, fin: fin_ }); } // obus, grenade : éclate en touchant le sol
function voler(dt) { for (let i = vols.length; i--;) if (!voler1(vols[i], dt)) { vols[i] = vols[vols.length - 1]; vols.pop(); } }
function voler1(p, dt) { // faux quand le projectile a fini sa course
  const X = p.x + p.vx * dt, Y = p.y + p.vy * dt - PES * dt * dt / 2, Z = p.z + p.vz * dt, v = H(p.vx, p.vz) || 1, dx = p.vx / v, dz = p.vz / v, l = v * dt, yA = t => mix(p.y, Y, t); let q = 1, b = null; p.t += dt; p.vy -= PES * dt; if (p.t > 6 || Math.abs(X) > 240 || Math.abs(Z) > 330) return false;
  for (const o of batis) { if (o.pv <= 0 || o === p.sauf || Math.abs(o.x - p.x) > o.L + o.l + l || Math.abs(o.z - p.z) > o.L + o.l + l) continue; const t = heurte(o, 0, p.x, p.z, X, Z); if (t < q && yA(t) < haut(o.x, o.z) + o.h) { q = t; b = o; } }
  const L = []; if (!p.obus) for (const u of unites) { if (u.s === p.s || u.parti || u.dans) continue; const m = H(u.hw, u.hd) + l + (u.fuite ? 20 : 9); if (Math.abs(u.x - p.x) > m || Math.abs(u.z - p.z) > m) continue; const t_ = monte(u) ? 3.4 : 2.5;
    for (const h of u.m) { const a = h.x - p.x, c = h.z - p.z, t = (a * dx + c * dz) / l; if (t < 0 || t >= q || Math.abs(a * dz - c * dx) > p.r) continue; const y = yA(t) - haut(h.x, h.z); if (y < t_ && y > -1.3) L.push([t, u, h]); }
    if (p.gros && u.k === 'art' && !u.fixe && u.pieces) for (const o of u.pieces) { const a = o.x - p.x, c = o.z - p.z, t = (a * dx + c * dz) / l; if (t >= 0 && t < q && Math.abs(a * dz - c * dx) < 1.3 && yA(t) - haut(o.x, o.z) < 1.9) L.push([t, u]); } }
  for (const [, u, h] of L.sort((a, b) => a[0] - b[0])) {
    if (!p.gros) { if (rnd() < p.n * abri(u)) tuer(u, 1, p.x, p.z, p.grain ? { h, dx, dz, rec: 1.7 } : { h, dx, dz }); if (p.grain) u.moral -= .12 / u.T.r; return false; }
    if (!p.vus.has(u)) { p.vus.add(u); u.moral -= 1.2 / u.T.r; } if (!h) { if (rnd() < .4) tuer(u, 1, p.x, p.z, { dx, dz, rec: 2.1 }); return false; } if (rnd() < MORT_BOULET * (abri(u) < .6 ? .5 : 1)) { tuer(u, 1, p.x, p.z, { h, dx, dz, rec: 2.1 }); p.vx *= .93; p.vz *= .93; } } // chaque homme couché ralentit le boulet
  if (b) { const x = mix(p.x, X, q), z = mix(p.z, Z, q), o = garni(b); if (p.obus) { eclat(x, z, 1 - p.s, p.obus); p.fin?.(x, z); } else if (p.gros) frapperBati(b, Math.min(1, (v / VBOULET) ** 2), x, z, dx, dz); else if (o && o.s !== p.s && rnd() < p.n * .2) tuer(o, 1, p.x, p.z, { dx, dz }); else if (rnd() < .2) FX.add(x, yA(q), z, .6, 1.5, .5, .6, .55, .45, .5); return false; } // .2 : la balle entre par une fenêtre
  const y = haut(X, Z); if (Y > y - (murs.length && !p.gros ? 1.2 : 0) || murs.length && p.t < .12) { p.x = X; p.y = Y; p.z = Z; return true; } // 1,2 : le parapet compte déjà dans abri()
  if (!p.gros) { if (rnd() < .25) FX.add(X, y + .3, Z, .5, 1.6, .5, .4, .32, .2, .5, { vy: 2 }); return false; } if (p.obus) { eclat(X, Z, 1 - p.s, p.obus); p.fin?.(X, Z); return false; }
  const m = murs.find(m => { const a = m.x2 - m.x1, c = m.z2 - m.z1, t = borne(((X - m.x1) * a + (Z - m.z1) * c) / (a * a + c * c), 0, 1); return m.pv > 0 && H(X - m.x1 - a * t, Z - m.z1 - c * t) < 4.5; }); if (m) { FX.impact(X, Z); bruitage('canon', .12); if (p.s !== murs.G) { frapper(m, 1.15); if (rnd() < .3) eclat(X - m.nx * 5, Z - m.nz * 5, murs.G, 3, -m.nx, -m.nz, true); } return false; }
  let a = haut(X - .5, Z) - haut(X + .5, Z), c = haut(X, Z - .5) - haut(X, Z + .5); const n = Math.hypot(a, 1, c), w = Math.hypot(p.vx, p.vy, p.vz), vn = Math.min(0, (p.vx * a + p.vy + p.vz * c) / n); if (p.bonds) FX.poudre(X, Z); else { FX.impact(X, Z); bruitage('canon', .12); } p.bonds = (p.bonds || 0) + 1;
  if (-vn > w * .45) return false; const k = 1.3 * vn / n; p.vx = (p.vx - k * a) * .68; p.vy = (p.vy - k) * .68; p.vz = (p.vz - k * c) * .68; p.x = X; p.y = y + .05; p.z = Z; return H(p.vx, p.vz) > 13; } // coup plongeant : le boulet s'enterre ; rasant : il ricoche, plus court à chaque bond
// ---------- S'abriter dans un bâtiment : un régiment à pied par bâtiment ----------
const libre = b => b.pv > 0 && !b.feu && !garni(b), refuge = u => batis.filter(b => libre(b) && H(b.x - u.x, b.z - u.z) < 90 && !separes(u, b) && !unites.some(v => v.entrer === b)).sort((a, b) => H(a.x - u.x, a.z - u.z) - H(b.x - u.x, b.z - u.z))[0], bord = (b, x, z, m = 1.5) => { const t = heurte(b, 0, x, z, b.x, b.z); return t > 1 ? dehors(x, z, m) : dehors(mix(x, b.x, t), mix(z, b.z, t), m); }; // point du mur face à (x, z)
const sousToit = (x, z) => dansBati(x, z, 1) || dansBati(x, z + 3, 1); // un doigt posé sur le toit vise le sol derrière la maison
function occuper(u, b) { route(u, ...bord(b, u.x, u.z)); u.entrer = b; }
function entrer(u, b) { u.porte = bord(b, u.x, u.z, .6); ordre(u, null); u.dans = b; b.occ = u; u.x = u.hx = b.x; u.z = u.hz = b.z; u.yaw = Math.atan2(b.s, b.c); u.vit = 0; u.chantier = null; u.derriere = false; serrer(u); for (const h of u.m) h.in = h.c = null; if (!u.s && !u.auto && !regard) dire('À l’abri ! Touchez le sol pour sortir.', 1, u); }
function sortir(u) { const b = u.dans, v = u.chemin?.[0] || (u.but ? [u.but.x, u.but.z] : [b.x, b.z + (u.s ? -60 : 60)]), P = bord(b, ...v); u.dans = b.occ = null; [u.x, u.z] = P; for (const h of u.m) { if (h.in) [h.x, h.z] = dehors(P[0] + rnd() * 5 - 2.5, P[1] + rnd() * 5 - 2.5, .5); h.in = h.c = null; } u.yaw = cap(u, { x: v[0], z: v[1] }); serrer(u); }
function evacuer(u) { // sortir du côté le plus dégagé, de préférence vers l'arrière
  const b = u.dans; let c, q = 1e9; for (let i = 0; i < 16; i++) { const a = i * PI / 8, r = b.L + b.l + 10, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, P = bord(b, x, z), w = (dansBati(x, z, 3) ? 60 : 0) + (murs.length && separes(u, { x, z }) ? 200 : 0) + batis.filter(o => o !== b && heurte(o, 1.2, ...P, x, z) < 2).length * 60 + (u.s ? z - b.z : b.z - z) * .5; if (w < q) { q = w; c = [x, z]; } }
  u.chemin = [c]; sortir(u); [u.hx, u.hz] = c = dehors(...c, 2); ordre(u, [[u.x, u.z], c]); }
function garnir(u, dt, arme) { // les hommes courent à la porte, puis se postent dans la cour ou derrière les fenêtres
  const b = u.dans, P = TR[u.T.t], L = batisPres(...u.porte, 45), pris = b.cour && new Set(u.m.map(h => h.c)); for (const h of u.m) {
    if (!h.in) { const d = avancer_(h, ...u.porte, 9 * (.8 + h.r * .4) * dt, .5, L); h.y = Math.atan2(u.porte[0] - h.x, -(u.porte[1] - h.z)); h.ph += dt * 10; if (d > 2) { P.pose(h.i, h.x, h.z, h.y, h.ph, 1, 0, 0); continue; } h.in = true; h.c = b.cour?.find(c => !pris.has(c)) || null; pris?.add(h.c); [h.x, h.z] = h.c || [b.x, b.z]; h.pas = 0; if (!h.c) P.pose(h.i, 9e4, 9e4, 0, 0, 0, 0, 0); }
    if (h.c) { h.y = h.c[2] + (h.r - .5) * .5; h.a += (arme - h.a) * Math.min(1, dt * 4); P.pose(h.i, h.x, h.z, h.y, h.ph, 0, 0, h.a); } } }

// ---------- Murailles ----------
function onglet(P, i) { const n = P.length, N = (a, b) => { const L = H(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }, p = N(P[(i + n - 1) % n], P[i]), q = N(P[i], P[(i + 1) % n]), k = 1 + p[0] * q[0] + p[1] * q[1]; return [(p[0] + q[0]) / k, (p[1] + q[1]) / k]; } // direction intérieure d'un angle
// murs.G : camp de la garnison ; murs.sens : côté d'où vient l'assaut ; murs.zf : ligne du rempart attaqué
function batir() { murs = []; if (B.fort) { const P = murs.P = enceinte(B.fort), F = B.fort; murs.G = F.camp || 0; murs.sens = murs.G ? 1 : -1; murs.zf = F.z + murs.sens * F.s; P.forEach((a, i) => { const b = P[(i + 1) % P.length], L = H(b[0] - a[0], b[1] - a[1]), n = L > 40 ? 5 : Math.max(1, Math.round(L / 15)), M0 = onglet(P, i), M1 = onglet(P, (i + 1) % P.length); for (let k = 0; k < n; k++) { const m = { x1: mix(a[0], b[0], k / n), z1: mix(a[1], b[1], k / n), x2: mix(a[0], b[0], (k + 1) / n), z2: mix(a[1], b[1], (k + 1) / n), pv: 52, pv0: 52 }; m.x = (m.x1 + m.x2) / 2; m.z = (m.z1 + m.z2) / 2; m.nx = (m.z2 - m.z1) / H(m.x2 - m.x1, m.z2 - m.z1); m.nz = -(m.x2 - m.x1) / H(m.x2 - m.x1, m.z2 - m.z1); if (distEnceinte(P, m.x + m.nx * 3, m.z + m.nz * 3) > 0) { m.nx *= -1; m.nz *= -1; } m.rep = 0; m.n = n; m.A = [m.x1, m.z1]; m.B = [m.x2, m.z2]; const N0 = [-m.nx, -m.nz]; m.MA = k ? N0 : M0; m.MB = k < n - 1 ? N0 : M1; m.coin0 = !k; m.pointe = i % 5 === 2 && !k; m.porte = L > 40 && k === 2 && Math.abs(m.x - F.x) < 3; if (m.porte) m.pv = m.pv0 = 34; m.cel = []; for (let t = 0; t <= 1; t += .1) { const x = mix(m.x1, m.x2, t), z = mix(m.z1, m.z2, t); m.cel.push(...[[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([p, q]) => cel(x + p, z + q))); } murs.push(m); } }); } construireFort(murs); if (murs.length && FORT.trous.length) { FORT.vus = FORT.trous; majBreche(murs); } }
const aPied = u => !monte(u) && u.k !== 'art', dressees = (m, s) => m.ech && m.ech.s === s;
const debout = (m, u) => m.pv > 0 && !(u && (m.porte && u.s === murs.G || dressees(m, u.s) && aPied(u))); // la porte s'ouvre pour la garnison, les échelles pour qui les a dressées
const cote = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
const coupe = (a, b, c, d, u) => { for (const m of murs) if (debout(m, u) && cote(a, b, c, d, m.x1, m.z1) * cote(a, b, c, d, m.x2, m.z2) < 0 && cote(m.x1, m.z1, m.x2, m.z2, a, b) * cote(m.x1, m.z1, m.x2, m.z2, c, d) < 0) return m; return null; };
const separes = (u, e) => murs.length > 0 && !!coupe(u.x, u.z, e.x, e.z, null);
function frapper(m, n) { if (m.pv <= 0) return; const avant = m.pv; m.pv -= n; m.vu = T; if (avant > m.pv0 / 2 && m.pv <= m.pv0 / 2) dire(m.porte ? 'La porte cède sous les coups !' : 'La muraille se fissure !', 1, lieu(m)); if (m.pv <= 0) { for (let i = 0; i < 7; i++) { const t = rnd(); FX.impact(mix(m.x1, m.x2, t), mix(m.z1, m.z2, t)); } bruitage('canon', .6); construireFort(murs); FORT.vus = [m]; majBreche(murs); dire(m.porte ? 'La porte est enfoncée !' : 'Brèche dans la muraille !', 2, lieu(m)); if (m.ech) renverser(m); m.gab = false; m.rep = 0; for (const u of unites) if (u.fixe && vif(u)) { u.bouge = 1; if (u.postes.some(p => p.m === m)) tuer(u, 3, m.x, m.z, { x: m.x, z: m.z, dx: -m.nx, dz: -m.nz, rec: 1.5 }); } else if (u.s === murs.G && vif(u) && H(u.x - m.x, u.z - m.z) < 16) tuer(u, 3, m.x, m.z, { x: m.x, z: m.z, dx: 0, dz: u.z > m.z ? 1 : -1, rec: 1.5 }); for (const u of unites) u.rev = 0; } }
const lieu = m => ({ s: 1, x: m.x, z: m.z, hw: 8, hd: 5, yaw: 0 }), ouvert = u => murs.some(m => m.pv <= 0 || u && dressees(m, u.s)), dedans = u => distEnceinte(murs.P, u.x, u.z) > 0;
// ---------- Échelles, porte et réparation ----------
let echLibres = [];
function dresser(m, s) { const yaw = Math.atan2(-m.nx, m.nz), L = H(m.x2 - m.x1, m.z2 - m.z1), tx = (m.x2 - m.x1) / L, tz = (m.z2 - m.z1) / L; m.ech = { s, pv: 1, ids: [-.3, 0, .3].map(k => { const i = echLibres.pop() ?? TR.ech.neuf(0xa87d49); TR.ech.pose(i, m.x + m.nx * 4.4 + tx * L * k, m.z + m.nz * 4.4 + tz * L * k, yaw + (rnd() - .5) * .12, 0, 0, 0, 0); return i; }) }; dire(s ? 'Échelles contre le rempart !' : 'Les échelles sont dressées !', 2, s ? lieu(m) : null); for (const u of unites) u.rev = 0; }
function renverser(m) { const e = m.ech; if (!e) return; m.ech = null; for (const i of e.ids) { TR.ech.pose(i, 9e4, 9e4, 0, 0, 0, 0, 0); echLibres.push(i); } for (let i = 0; i < 3; i++) FX.poudre(m.x + m.nx * 6, m.z + m.nz * 6); for (const u of unites) if (u.s === e.s && vif(u) && u.grimpe && H(u.x - m.x, u.z - m.z) < 12) tuer(u, 5, m.x, m.z, { dx: m.nx, dz: m.nz, rec: 1.8 }); dire(e.s === murs.G ? '' : e.s ? 'Leurs échelles sont renversées !' : 'Nos échelles sont renversées !', 1, e.s ? null : lieu(m)); }
function auPied(u, m, d) { route(u, m.x + m.nx * d, m.z + m.nz * d); return [m.x + m.nx * d, m.z + m.nz * d]; }
function escalader(u, m) { const p = auPied(u, m, m.porte ? u.hd + 4 : u.hd + 7); u.assaut = m; u.pied = p; u.pose = 0; u.entre = false; u.face = Math.atan2(-m.nx, m.nz); }
function assaillir(u, dt) { // au pied du mur : on dresse les échelles puis on franchit ; à la porte : on l'enfonce
  const m = u.assaut; if (u.fuite) { u.assaut = null; return; } const entrer = () => { const f = u.face; u.chemin = [[m.x + m.nx * 3, m.z + m.nz * 3], [m.x - m.nx * (u.hd + 10), m.z - m.nz * (u.hd + 10)]]; u.trace = true; u.face = f; u.entre = true; };
  if (u.entre) { if (!u.chemin) { u.assaut = null; u.face = null; u.entre = false; u.hx = u.x; u.hz = u.z; } else if (m.pv > 0 && !dressees(m, u.s) && !dedans(u)) escalader(u, m); return; }
  if (m.pv <= 0 || dressees(m, u.s)) { if (H(u.x - m.x, u.z - m.z) < 40) entrer(); else if (!u.chemin) escalader(u, m); return; }
  if (u.chemin || H(u.x - u.pied[0], u.z - u.pied[1]) > 9) { if (!u.chemin) auPiedEncore(u, m); return; }
  if (m.porte) frapper(m, dt * (u.T.gren || u.k === 'gar' ? 1.5 : .6)); else if ((u.pose += dt / 6) >= 1) { u.pose = 0; dresser(m, u.s); }
}
function auPiedEncore(u, m) { const pose = u.pose; escalader(u, m); u.pose = pose; }
function reparer(u, m) { const d = u.hd + 4; route(u, m.x - m.nx * d, m.z - m.nz * d); u.repare = m; u.pied = [m.x - m.nx * d, m.z - m.nz * d]; u.face = Math.atan2(m.nx, -m.nz); }
function maconner(u, dt) { const m = u.repare; if (u.fuite || m.pv >= m.pv0 * (m.gab ? .5 : 1)) { if (!u.fuite && !u.s && m.pv > 0) dire('La muraille tient de nouveau.', 1); u.repare = null; return; } if (u.chemin || H(u.x - u.pied[0], u.z - u.pied[1]) > 10 || u.e && !u.sep && u.g < 5) return;
  if (unites.some(v => v !== u && vif(v) && H(v.x - m.x, v.z - m.z) < 7)) return; m.vu = T; if (rnd() < dt * 2) FX.poudre(mix(m.x1, m.x2, rnd()), mix(m.z1, m.z2, rnd()));
  if (m.pv > 0) m.pv = Math.min(m.pv0 * (m.gab ? .5 : 1), m.pv + dt * 3); else if ((m.rep += dt / 14) >= 1) { m.rep = 0; m.gab = true; m.pv = m.pv0 * .5; construireFort(murs); FORT.vus = [m]; majBreche(murs); for (const v of unites) v.rev = 0; dire(u.s ? 'La garnison a bouché la brèche !' : 'La brèche est bouchée !', 2, lieu(m)); } }
function rempart(dt) { // la garnison toute proche renverse les échelles, sauf si l'assaillant a pris pied
  for (const m of murs) if (m.ech) { let n = 0, pris = false; for (const u of unites) { if (!vif(u) || H(u.x - m.x, u.z - m.z) > 21) continue; if (u.s === murs.G) n += aPied(u) && dedans(u) && !(u.e && !u.sep && u.g < 2) ? 1 : 0; else if (dedans(u)) pris = true; } if (n && !pris && (m.ech.pv -= dt * .03 * Math.min(2, n)) <= 0) renverser(m); } }
// Assiégeants menés par l'IA : canons sur la muraille, infanterie au pied du rempart, échelles, grenadiers sur la porte, puis ruée
function siege(u) {
  if (u.k === 'art') { if (!u.mur || u.mur.pv <= 0) { const nb = murs.filter(m => m.pv <= 0 && !m.porte).length; u.mur = nb > 1 ? null : murs.filter(m => m.pv > 0 && !m.porte && Math.abs(m.z - murs.zf) < 1).sort((a, b) => Math.abs(a.x - u.x * .4) - Math.abs(b.x - u.x * .4))[0] || null; } return true; }
  if (u.assaut) return true; if (monte(u)) return !ouvert(); if (ouvert(u) || dedans(u)) return false; if (T < u.des) return true;
  const S = murs.sens, po = murs.find(m => m.porte && (m.z - B.fort.z) * S > 0), gr = u.k === 'gre' || u.k === 'gar', x = gr ? po.x + borne(u.x * .2, -7, 7) : borne(u.hx, -62, 62), z = po.z + S * (gr ? 7 + u.hd : Math.abs(x) > 40 ? 32 : 21);
  if (gr && H(u.x - po.x, u.z - po.z) < 20) frapper(po, .55); const la = H(u.x - x, u.z - z) < 9; if (!u.chemin && !la && u.moral > 45) route(u, x, z);
  if (!gr && la && u.moral > 55 && rnd() < .018 && unites.filter(v => v.s === u.s && v.assaut).length < 2) escalader(u, murs.filter(m => m.pv > 0 && !m.porte && !m.ech && Math.abs(m.z - murs.zf) < 1).sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0] || po);
  return true;
}
// Garnison menée par l'IA : tenir le rempart, contre-attaquer dans l'enceinte, boucher les brèches
function garnison(u) {
  if (u.k === 'art') return true; if (monte(u)) return false; if (u.repare && !(u.e && !u.sep && u.g < 25)) return true;
  const intrus = unites.filter(v => v.s !== u.s && vif(v) && (dedans(v) || v.grimpe)).sort((a, b) => H(a.x - u.x, a.z - u.z) - H(b.x - u.x, b.z - u.z))[0], d = intrus ? H(intrus.x - u.x, intrus.z - u.z) : 1e9;
  if (intrus && d < (u.role === 'res' ? 130 : 42)) { if (!u.but) lancer(u, intrus, u.k !== 'chs'); return true; } if (u.role !== 'res') { if (H(u.x - u.hx, u.z - u.hz) > 8 && !u.chemin && !u.but) { route(u, u.hx, u.hz); u.face = u.s ? PI : 0; } return true; }
  const tr = murs.filter(m => m.pv <= 0 || m.ech).sort((a, b) => H(a.x - u.x, a.z - u.z) - H(b.x - u.x, b.z - u.z))[0]; if (!tr || u.chemin) return true;
  const menace = unites.some(v => v.s !== u.s && vif(v) && H(v.x - tr.x, v.z - tr.z) < 38); if (!menace && tr.pv <= 0 && !unites.some(v => v.repare === tr)) { if (rnd() < .08) reparer(u, tr); } else if (H(u.x - tr.x, u.z - tr.z) > 30 && rnd() < .2) { route(u, tr.x - tr.nx * 20 + borne(u.hx, -14, 14), tr.z - tr.nz * 20); u.face = Math.atan2(tr.nx, -tr.nz); } return true;
}
// ---------- Meilleur chemin (A*) ----------
const MA = 4, GX = -176, GZ = -202, NX = 89, NZ = 97, VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
let sol0, surRoute; const cel = (x, z) => borne(Math.round((z - GZ) / MA), 0, NZ - 1) * NX + borne(Math.round((x - GX) / MA), 0, NX - 1);
function tampon_(C, x, z, q, v, max) { const i0 = Math.ceil((x - q - GX) / MA), i1 = Math.floor((x + q - GX) / MA), j0 = Math.ceil((z - q - GZ) / MA), j1 = Math.floor((z + q - GZ) / MA); for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) if (H(GX + i * MA - x, GZ + j * MA - z) <= q) { const k = j * NX + i; C[k] = max ? Math.max(C[k], v) : C[k] + v; } }
function carteCouts() { // le terrain : routes rapides, bois lents, maisons à contourner
  sol0 = new Float32Array(NX * NZ).fill(1); surRoute = new Uint8Array(NX * NZ); for (const [, ...P] of B.routes) for (const p of courbe(P, 30)) if (Math.abs(p[0]) < 178 && p[1] > -204 && p[1] < 188) { sol0[cel(...p)] = .8; surRoute[cel(...p)] = 1; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (dansBati(GX + i * MA, GZ + j * MA, 2)) sol0[j * NX + i] = 60; else if (bois(GX + i * MA, GZ + j * MA)) sol0[j * NX + i] = 1.9; for (const [x, z, n, k] of B.villages) if (k !== 'caserne') tampon_(sol0, x, z, k === 'v' ? 7 + n * 1.3 : 15, 7, true); }
const qG = new Float32Array(NX * NZ), qD = new Int32Array(NX * NZ);
function trouver(u, x, z, but) {
  const C = sol0.slice(); for (const v of unites) if (v !== u && v !== but && vif(v)) { if (v.s !== u.s) tampon_(C, v.x, v.z, Math.min(v.hw, 16) + 15, 5); else if (!v.vit && !choisis.has(v)) tampon_(C, v.x, v.z, Math.min(v.hw, 20) + Math.min(u.hw, 16) * .8, 3); }
  for (const m of murs) { const v = debout(m, u) ? 500 : m.pv > 0 && !(m.porte && u.s === murs.G) ? 9 : 1.2; for (const c of m.cel) C[c] = v; }
  for (const m of murs) if (debout(m, u)) for (const c of m.cel) C[c] = 500;
  if (monte(u)) for (const p of pieux) if (p.s !== u.s) for (let a = -p.hw; a <= p.hw; a += 3) tampon_(C, p.x + a * Math.cos(p.yaw), p.z + a * Math.sin(p.yaw), 6, 30, true);
  const d = cel(u.x, u.z), f = cel(x, z), fx = f % NX, fz = f / NX | 0, h = k => { const a = Math.abs(k % NX - fx), b = Math.abs((k / NX | 0) - fz); return .8 * (Math.max(a, b) + .414 * Math.min(a, b)); };
  qG.fill(1e9); qG[d] = 0; qD[d] = -1; const T_ = [[h(d), d]]; // tas binaire
  const pousse = e => { let i = T_.push(e) - 1; while (i && T_[(i - 1) >> 1][0] > e[0]) { T_[i] = T_[(i - 1) >> 1]; i = (i - 1) >> 1; } T_[i] = e; }, tire = () => { const t = T_[0], e = T_.pop(), n = T_.length; if (n) { let i = 0, c; while ((c = 2 * i + 1) < n) { if (c + 1 < n && T_[c + 1][0] < T_[c][0]) c++; if (T_[c][0] >= e[0]) break; T_[i] = T_[c]; i = c; } T_[i] = e; } return t; };
  while (T_.length) { const [, k] = tire(); if (k === f) break; const i = k % NX, j = k / NX | 0; for (const [a, b, l] of VOIS) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const m = J * NX + I, g = qG[k] + l * (C[k] + C[m]) / 2; if (g < qG[m] - 1e-4) { qG[m] = g; qD[m] = k; pousse([g + h(m), m]); } } }
  const K = []; for (let k = f; k >= 0; k = qD[k]) K.unshift(k); const pt = k => [GX + k % NX * MA, GZ + (k / NX | 0) * MA], cout = (a, b) => { const n = Math.ceil(H(a[0] - b[0], a[1] - b[1]) / 3) || 1; let c = 0; for (let i = 0; i <= n; i++) c += C[cel(mix(a[0], b[0], i / n), mix(a[1], b[1], i / n))]; return c / (n + 1) * H(a[0] - b[0], a[1] - b[1]) / MA; };
  const P = [[u.x, u.z]]; for (let i = 0; i < K.length - 1;) { let j = K.length - 1; while (j > i + 1 && cout(P.at(-1), pt(K[j])) > (qG[K[j]] - qG[K[i]]) * 1.04 + .1) j--; P.push(pt(K[j])); i = j; } // coupe droit quand ce n'est pas plus long
  if (P.length > 1) P.pop(); P.push([x, z]); return P;
}
function route(u, x, z, but = null, ch = false) { ordre(u, trouver(u, x, z, but), but, ch); }
function reviser(u) { if (u.fixe || T < u.rev || u.trace || u.recul || !(u.chemin || u.but) || u.fuite) return; u.rev = T + 4 + rnd(); const c = u.but ? [u.but.x, u.but.z] : u.chemin.at(-1); if (u.but && ecart(u, u.but) < 40 && (!aPied(u) || vue_(u, u.but) > .3)) return; u.chemin = trouver(u, ...c, u.but).slice(1); } // le terrain change : on recalcule en marchant
// ---------- Ordres ----------
function ordre(u, P, but = null, charge = false) { if (u.fixe) { u.but = but; return; } u.chemin = P ? P.slice(1) : null; u.but = but; u.charge = charge; u.derriere = u.trace = u.course = false; u.face = u.assaut = u.repare = u.entrer = null; if (!u.s) u.mur = null; u.rev = T + 4 + rnd(); u.chantier = null; if (P && u.form === 'carre') former(u, 'ligne'); }
// ---------- Pieux ----------
function planter(u) { if (!u.px || u.dans || u.chantier || !vif(u) || u.g < 1.6) return; ordre(u, null); if (u.form !== 'ligne') former(u, 'ligne'); u.px--; const d = u.hd + 4.5, p = { s: u.s, x: u.x + Math.sin(u.yaw) * d, z: u.z - Math.cos(u.yaw) * d, yaw: u.yaw, hw: u.hw + 1.5, n: Math.ceil((u.hw + 1.5) * 2 / 1.5), i: 0, t: 0, vus: new Set }; pieux.push(p); u.chantier = p; u.derriere = true; }
function chantier(u, dt) { const p = u.chantier; if (u.vit || u.fuite || u.g < 1.6) { u.chantier = null; return; } p.t += dt / 7; const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  while (p.i < Math.min(1, p.t) * p.n) { const a = -p.hw + (p.i + .5) * 2 * p.hw / p.n, b = p.i % 2 * .9, x = p.x + a * c - b * s, z = p.z + a * s + b * c; p.i++; if (dansBati(x, z, .3)) continue; TR.pieu.pose(TR.pieu.neuf(0x9a7448), x, z, p.yaw + rnd() * .3 - .15, 0, 0, 0, 0); FX.poudre(x, z); } if (p.t >= 1) { u.chantier = null; if (!u.s) dire('Les pieux sont plantés.', 1, u); } }
const pret = p => p.i >= p.n * .6;
const entrePieux = (u, e) => pieux.some(p => { if (p.s !== e.s || !pret(p)) return false; const [a, b] = local(p, u.x, u.z), [c, d] = local(p, e.x, e.z); return b < 0 && d > 0 && Math.abs(a + (c - a) * b / (b - d)) < p.hw; });
function franchir(u) { let f = 1; for (const p of pieux) if (p.s !== u.s && pret(p)) { const [a, b] = local(p, u.x, u.z); if (Math.abs(b) > u.hd + 2 || Math.abs(a) > p.hw + u.hw * .5) continue; if (!monte(u)) { f = .55; continue; } f = .2;
  if (!p.vus.has(u)) { p.vus.add(u); u.elan = 0; u.moral -= 14 / u.T.r; dire(u.s ? 'La cavalerie ennemie s’empale sur les pieux !' : 'Votre cavalerie se brise sur les pieux !', 1, u.s ? null : u); tuer(u, Math.ceil(u.m.length * .22), p.x, p.z); } } return f; }
function fleche(P, s, t = 6) { if (ordres.filter(o => o.s === s && !o.L).length > 1) return; ordres.push({ P, s, t, t0: t }); }
function repli(u) { const z = borne(u.z + (u.s ? -60 : 60), -195, 175); murs.length ? route(u, u.x, z) : ordre(u, [[u.x, u.z], [u.x, z]]); u.recul = 1; }
// effet : { dx, dz } sens du coup, { x, z } point touché (le boulet couche une file), rec : recul des corps
function tuer(u, n, sx, sz, ef = {}) {
  n = Math.min(n, u.m.length); if (!n) return; const P = TR[u.T.t], d = H(u.x - sx, u.z - sz) || 1, dx = ef.dx ?? (u.x - sx) / d, dz = ef.dz ?? (u.z - sz) / d; stats[1 - u.s].pertes += n; noter(u, n);
  const note = ef.x != null ? h => Math.abs((h.x - ef.x) * dz - (h.z - ef.z) * dx) + H(h.x - ef.x, h.z - ef.z) * .15 : h => H(h.x - sx, h.z - sz);
  for (let k = n; k--;) { let j = ef.h ? u.m.indexOf(ef.h) : rnd() * u.m.length | 0, q = note(u.m[j]); if (!ef.h) for (let e = ef.x != null ? 22 : 3; e--;) { const c = rnd() * u.m.length | 0, w = note(u.m[c]); if (w < q) { q = w; j = c; } }
    const h = u.m.splice(j, 1)[0]; h.mort = 1; if (!ef.rec && !monte(u) && blesses.length < 160 && rnd() < .2) { if (h.in) [h.x, h.z] = dehors(h.x, h.z, .6); blesses.push({ h, P, s: u.s, v: 1.6 + rnd() }); } else if (!h.in || h.c) mourants.push({ h, P, dans: h.in, t: -rnd() * .25, dx, dz, rec: (ef.rec || .5) * (.6 + rnd() * .8) }); u.moral -= 165 / u.n0 / u.T.r; }
  u.feu = T; u.bouge = 1; u.serre ||= T + 7; if (u.m.length < u.pl.length * .68) serrer(u);
  if (!u.m.length) { u.parti = true; choisis.delete(u); } else if (u.moral < 18 && !u.fuite) deroute(u);
}
function noter(u, n) { const p = pertes.find(p => p.u === u && p.t > 1.5); if (p) p.n += n; else pertes.push({ u, n, t: 2.2, x: u.x, z: u.z }); }
function deroute(u) { if (u.fixe) { u.moral = 20; return; } // les canonniers du rempart meurent sur leurs pièces
  u.fuite = true; u.chemin = u.but = null; u.charge = false; u.bouge = 1; choisis.delete(u); for (const v of unites) if (v.s === u.s && v !== u && vif(v) && H(v.x - u.x, v.z - u.z) < 38) v.moral -= 6 / v.T.r; dire(u.s ? 'Débandade chez l’ennemi !' : 'Un de vos régiments lâche pied !', 1, u); }

// ---------- Pas de simulation ----------
function pas(dt) {
  T += dt; for (const u of unites) { if (u.parti) continue; if ((u.ia -= dt) < 0) { u.ia = .35 + rnd() * .15; voir(u); reviser(u); if (u.vit || u.g < 1.65 && !u.sep && !u.dans) traces.fouler(u); if (!u.fuite) { if (u.s || attract || regard || u.auto) ia(u); } } if (u.chantier) chantier(u, dt); if (u.serre && T > u.serre && !u.fuite) serrer(u);
    if (!u.fuite && u.moral < 42 && T - u.feu < 5 && u.k !== 'art' && rnd() < dt * .5) { const h = u.m.pop(); if (h) { if (h.in) [h.x, h.z] = dehors(h.x, h.z, .6); blesses.push({ h, P: TR[u.T.t], s: u.s, v: monte(u) ? 7 : 3.4 }); stats[1 - u.s].pertes++; noter(u, 1); u.serre ||= T + 7; u.bouge = 1; if (!u.m.length) { u.parti = true; choisis.delete(u); continue; } } } // un régiment ébranlé s'effiloche
    if (u.assaut) assaillir(u, dt); if (u.repare) maconner(u, dt); bouger(u, dt); if (!u.parti && !u.fuite) combattre(u, dt); }
  if (murs.length) rempart(dt);
  for (const b of batis) if (b.feu || b.pv < b.pv0) incendie(b, dt); voler(dt);
  for (const o of objs) { let n = [0, 0]; for (const u of unites) if (vif(u) && H(u.x - o.x, u.z - o.z) < o.r + 4) n[u.s] += u.m.length; const e = 1 - o.camp;
    if (n[e] > n[1 - e] * 1.6 && n[e] > 15) { if (B.fort && !o.p) dire(e ? 'L’ennemi est dans la cour !' : 'Nos hommes sont dans la cour !', 2, { s: 1, x: o.x, z: o.z, hw: 12, hd: 9, yaw: 0 }); if ((o.p += dt / (B.fort ? 15 : 7)) >= 1) { o.camp = e; o.p = 0; for (const u of camp(1 - e)) u.moral -= 4; dire(e ? `${o.n} est perdu.` : `${o.n} est à nous !`, 2, { s: 1, x: o.x, z: o.z, hw: 8, hd: 6, yaw: 0 }); } } else o.p = Math.max(0, o.p - dt / 5); }
  const dus = salves.filter(x => x.t <= T); if (dus.length) { salves = salves.filter(x => x.t > T); for (const x of dus) x.f(); }
  for (const e of script) if (!e.fait && T >= e[0]) { e.fait = 1; if (!regard || e[2]) dire(e[1], 2); (e[2] || []).forEach(creer); }
  if (pouv.tirs.length && T > pouv.tirs[0].t) { const c = pouv.tirs.shift(), x0 = c.x + (rnd() - .5) * 60, z0 = c.z + 110; bruitage('canon', .5); lob(0, x0, z0, c.x, c.z, 1.5, 5, () => { if (murs.G) for (const m of murs) if (H(m.x - c.x, m.z - c.z) < 9) frapper(m, 1.6); }); }
  for (const p of pertes) p.t -= dt; pertes = pertes.filter(p => p.t > 0);
  if (regard) general(); bilan();
}
function voir(u) { u.g = 1e9; u.e = null; for (const v of unites) if (v.s !== u.s && vif(v)) { const g = ecart(u, v) + (murs.length && separes(u, v) ? 12 : 0); if (g < u.g) { u.g = g; u.e = v; } } u.sep = !!u.e && separes(u, u.e); if (u.sep) u.g = Math.max(1.7, u.g - 12);
  u.ct = u.e; u.vue = u.e && u.g < Math.max(u.T.p, 20) + 5 ? vue_(u, u.e) : 1; if (u.vue < .3 && u.k !== 'art' && u.T.p) { let q = u.T.p; for (const v of unites) if (v.s !== u.s && v !== u.e && vif(v)) { const g = ecart(u, v); if (g < q && vue_(u, v) > .3) { q = g; u.ct = v; } } } } // ct : l'ennemi le plus proche qui ne soit pas masqué par une maison
function bouger(u, dt) {
  if (u.dans) { if (u.dans.pv <= 0 || u.fuite || u.chemin || u.but) sortir(u); else { u.vit = 0; if (T - u.feu > 6) u.moral = Math.min(100, u.moral + dt * 1.6); return; } }
  if (u.entrer && !u.fuite) { if (!libre(u.entrer)) u.entrer = null; else if (dansBati(u.x, u.z, 3.5, [u.entrer])) return entrer(u, u.entrer); } // le chemin s'arrête à 1,5 du mur, à 1,6 près
  if (u.fixe) { u.vit = 0; if (T - u.feu > 6) u.moral = Math.min(100, u.moral + dt * 1.6); return; }
  const V = u.T.v * (u.form === 'colonne' ? 1.35 : 1) * (bois(u.x, u.z) ? .6 : surRoute[cel(u.x, u.z)] ? 1.2 : 1) * (u.course ? 1.4 : 1); let vx = 0, vz = 0, v = V, vise = null, loin = 30;
  if (u.fuite) { v = V * 1.7; const d = u.e && u.g < 70 ? u.e : null; vz = (u.s ? -1 : 1); vx = d ? borne((u.x - d.x) / 60, -.6, .6) : 0; u.moral += dt * (u.g > 55 ? 4.5 : .8); if (murs.length && u.s === murs.G && dedans(u)) { const dx = B.fort.x - u.x, dz = B.fort.z - murs.sens * 24 - u.z, q = H(dx, dz); vx = q > 6 ? dx / q : 0; vz = q > 6 ? dz / q : 0; u.moral += dt * 1.5; } vise = Math.atan2(vx, -vz);
    if (u.moral > 52 && (u.g > 45 || murs.length && u.s === murs.G && u.sep) && u.m.length > u.n0 * .3) { u.fuite = false; serrer(u); u.hx = u.x; u.hz = u.z; if (!u.s) dire('Un régiment se rallie.', 0, u); }
    if (Math.abs(u.z) > 215) { u.parti = true; for (const h of u.m) TR[u.T.t].pose(h.i, 9e4, 9e4, 0, 0, 0, 0, 0); return; }
  } else {
    if (T - u.feu > 6) u.moral = Math.min(100, u.moral + dt * 1.6);
    if (u.course && u.vit) u.moral -= dt * 2.4; const contact = u.e && u.g < 1.2 && !u.sep; if (u.but && !vif(u.but)) { u.but = null; u.charge = false; if (monte(u)) u.chemin = null; }
    let c = u.chemin && u.chemin[0]; const parDessus = u.k === 'art' || u.s === murs.G && !u.charge && !monte(u) && u.but && ecart(u, u.but) < u.T.p; // à portée, on tire par-dessus le mur sans sortir
    if (u.but && !(murs.length && !parDessus && u.chemin?.length && separes(u, u.but)) && (!u.chemin?.length || ecart(u, u.but) < Math.max(26, arret(u) || 0) && (!aPied(u) || vue_(u, u.but) > .3))) { u.chemin = null; c = [u.but.x, u.but.z]; const g = ecart(u, u.but); if (!monte(u) && !u.charge && g < arret(u) && (u.k === 'art' || vue_(u, u.but) > .3) || g < .6) { c = null; vise = cap(u, u.but); } }
    if (c && contact && !u.recul) { c = null; vise = cap(u, u.e); } // engagé : on ne traverse pas l'ennemi
    else if (c && u.e && !u.charge && !monte(u) && u.k !== 'art' && !u.recul && !u.sep && !u.entrer && u.vue > .3 && u.g < 13 && ecartAngle(cap(u, u.e), Math.atan2(c[0] - u.x, -(c[1] - u.z))) < 1.1) { c = null; vise = cap(u, u.e); }
    if (c && batis.length) c = dehors(...c, 1.5);
    if (c) { const dx = c[0] - u.x, dz = c[1] - u.z, d = H(dx, dz); if (d < 1.6 && u.chemin) { u.chemin.shift(); if (!u.chemin.length) { u.chemin = null; u.recul = 0; u.course = false; if (!u.but) { u.hx = u.x; u.hz = u.z; } } } else { vx = dx / d; vz = dz / d; loin = d; if (u.but && (u.charge || monte(u)) && ecart(u, u.but) < 45) { v *= monte(u) ? 1.55 : 1.4; u.elan = 3.5; } const a = Math.atan2(vx, -vz); vise = u.recul || u.k === 'art' || d < 14 && ecartAngle(a, u.yaw) > 1 && !u.but ? u.yaw : a; } }
    else if (vise == null && u.mur && u.mur.pv > 0) vise = cap(u, u.mur);
    else if (vise == null && u.face != null && !(u.e && !u.sep && u.g < 22 && ecartAngle(cap(u, u.e), u.face) > 1)) vise = u.face; // front déployé : on garde l'orientation voulue
    else if (vise == null && u.e && u.g < 75 && u.form !== 'carre' && !u.derriere) vise = cap(u, u.ct || u.e);
  }
  if (pieux.length && (vx || vz) && !u.fuite) { v *= franchir(u); if (u.parti || u.fuite) return; }
  if (u.elan > 0) u.elan -= dt * (vx || vz ? .1 : 1);
  if (vise != null) { const d = Math.atan2(Math.sin(vise - u.yaw), Math.cos(vise - u.yaw)), m = dt * (u.form === 'colonne' || monte(u) || u.fuite ? 1.8 : .75); if (Math.abs(d) > .01) { u.yaw += borne(d, -m, m); u.bouge = 1; } if (!u.fuite && Math.abs(d) > 1) v *= .35; }
  if (murs.length && (vx || vz)) { // au passage d'une porte ou d'une brèche, on se met en colonne ; un mur debout arrête
    u.grimpe = aPied(u) && Math.abs(distEnceinte(murs.P, u.x, u.z)) < 5 && murs.some(m => m.pv > 0 && dressees(m, u.s) && H(m.x - u.x, m.z - u.z) < 13); if (u.grimpe) v *= .3;
    if (!u.fuite && coupe(u.x, u.z, u.x + vx * 2, u.z + vz * 2, u)) { vx = vz = 0; u.chemin = null; u.rev = Math.min(u.rev, T + 1); }
    else if (!monte(u) && u.k !== 'art' && !u.fuite) { const pres = murs.some(m => (m.pv <= 0 || m.porte && u.s === murs.G) && H(m.x - u.x, m.z - u.z) < 20) && u.chemin?.length; if (pres && u.form === 'ligne') { u.goulot = true; former(u, 'colonne'); } else if (!pres && u.goulot) { u.goulot = false; former(u, 'ligne'); } } }
  else if (u.goulot) { u.goulot = false; if (u.form === 'colonne') former(u, 'ligne'); } if (!u.vit && u.grimpe && !u.chemin) u.grimpe = false;
  if (vx || vz) { const L = batisPres(u.x, u.z, 30); if (L.length) { const [X, Z] = contourner(u.x, u.z, u.x + vx * loin, u.z + vz * loin, 1.2, L), d = H(X - u.x, Z - u.z) || 1; vx = (X - u.x) / d; vz = (Z - u.z) / d; } }
  if ((vx || vz) && !u.fuite && !murs.length && !(T < u.passe)) { let c = 0; for (const w of unites) if (w !== u && w.s === u.s && vif(w) && !w.dans && Math.abs(w.x - u.x) < 60 && Math.abs(w.z - u.z) < 60) { const g = ecart(u, w), a = w.x - u.x, b = w.z - u.z; if (g > 7 || a * vx + b * vz < 0 || w.vit && Math.cos(w.cap - Math.atan2(vx, -vz)) > .7) continue; const k = vx * b - vz * a; c -= (k < 0 ? -1 : 1) * (1 - Math.max(0, g) / 7); } u.gene = c ? (u.gene || 0) + dt : Math.max(0, (u.gene || 0) - dt); if (u.gene > 4) { u.gene = 0; u.passe = T + 6; } // pas de place pour contourner : on passe entre les rangs
    if (c) { c = borne(c, -1, 1) * .9; const a = vx - vz * c, b = vz + vx * c, d = H(a, b); vx = a / d; vz = b / d; } }
  u.cap = Math.atan2(vx, -vz); u.vit = vx || vz ? v : 0; if (u.vit) { u.x = borne(u.x + vx * v * dt, -175, 175); u.z += vz * v * dt; if (!u.fuite) u.z = borne(u.z, -200, 184); u.bouge = 1; }
  else if (!u.fuite) for (const w of unites) if (w !== u && w.s === u.s && vif(w) && !w.vit && !w.dans && Math.abs(w.x - u.x) < 50 && Math.abs(w.z - u.z) < 30) { const g = ecart(u, w); if (g < (murs.length ? -1.5 : -.2)) { const d = H(u.x - w.x, u.z - w.z) || 1; u.x += (u.x - w.x + .01) / d * dt * 2.5; u.z += (u.z - w.z) / d * dt * 2.5; u.bouge = 1; } }
  if (batis.length) [u.x, u.z] = dehors(u.x, u.z, 1.2);
}
function combattre(u, dt) {
  const e = u.e; if (!e || !vif(e)) return; const sf = u.form, ef = e.form; u.tir -= dt;
  if (u.g < 1.6 && !u.sep) { // mêlée
    const flanc = ef !== 'carre' && !e.dans && ecartAngle(cap(e, u), e.yaw) > 1.7, ch = u.elan > 0 ? (monte(u) ? 3.2 : 1.6) : 1, h = borne((haut(u.x, u.z) - haut(e.x, e.z)) * .05, -.2, .25);
    let k = Math.min(u.m.length, 46) * .024 * u.T.m * ch * (flanc ? 1.8 : 1) * (1 + h) * (abri(e) < .6 ? .55 : 1) * (u.recul ? .3 : 1) * (e.grimpe ? 1.4 : 1) * (u.grimpe ? .7 : 1); if (e.dans) k *= monte(u) ? .12 : .75; if (monte(u) && ef === 'carre') k *= .12; if (sf === 'carre' && monte(e)) k *= 1.9; if (pieux.length && entrePieux(u, e)) k *= monte(u) ? .2 : .6;
    e.blesse += k * dt; if (e.blesse >= 1) { const n = e.blesse | 0; e.blesse -= n; for (let i = n; i--;) { const D = e.m.filter(h => h.duel && h.adv), h = D[rnd() * D.length | 0]; if (!h) { tuer(e, 1, u.x, u.z); continue; } const a = h.adv, d = H(h.x - a.x, h.z - a.z) || 1; a.coup = T; tuer(e, 1, a.x, a.z, { h, dx: (h.x - a.x) / d, dz: (h.z - a.z) / d }); } if (flanc) e.moral -= n * .8; } if (ch > 1 && ef !== 'carre') e.moral -= dt * 3 / e.T.r; if (monte(u) && ef === 'carre') u.moral -= dt * 5;
    if (rnd() < dt * 2) FX.poudre((u.x + e.x) / 2 + rnd() * 16 - 8, (u.z + e.z) / 2 + rnd() * 4 - 2); if (rnd() < dt * 2) bruitage('fer', .1); u.bouge = e.bouge = 1; return;
  }
  if (u.chantier || u.grimpe || u.repare && u.repare.vu === T) return;
  if (u.T.gren && (u.lance -= dt) < 0 && u.g < 14 && !u.vit) { u.lance = 7 + rnd() * 2; for (let i = 0; i < 4; i++) { const h = u.m[rnd() * u.m.length | 0], c = e.m[rnd() * e.m.length | 0]; if (h && c) lob(u.s, h.x, h.z, c.x, c.z, 1.1, 2.5); } if (!u.s && !B.gren) { B.gren = 1; dire('Grenades !', 1, u); } }
  if (!u.T.p || u.tir > 0) return;
  if (u.fixe) return tirRempart(u);
  if (u.k === 'art' && u.mur && u.mur.pv > 0 && !u.vit && ecartAngle(cap(u, u.mur), u.yaw) < .35 && H(u.mur.x - u.x, u.mur.z - u.z) < u.T.p) { const m = u.mur; u.tir = u.T.c * (.85 + rnd() * .3); const nb = Math.ceil(u.canons.length * u.m.length / u.n0);
    for (let i = 0; i < nb; i++) salves.push({ t: T + i * .17 + rnd() * .09, f() { if (!vif(u)) return; const [x, z] = piece(u, i), t = .15 + rnd() * .7, tx = mix(m.x1, m.x2, t), tz = mix(m.z1, m.z2, t), d = H(tx - x, tz - z); FX.canon(x, z, (tx - x) / d, (tz - z) / d); bruitage('canon', .35); tirerBoulet(u.s, x, z, tx, tz, -1.5); } }); return; }
  if (u.k === 'art') { if (u.vit) return; const Pt = portee_(u); let b = null, q = 1e9; for (const v of unites) if (v.s !== u.s && vif(v)) { const g = ecart(u, v); if (g < Pt && ecartAngle(cap(u, v), u.yaw) < 1.3) { const w = g - v.m.length * .2 - (v.form === 'ligne' ? 0 : 25) + (1 - vue_(u, v)) * 80 + rnd() * 40 - (g < 40 ? 200 : 0); if (w < q) { q = w; b = v; } } } if (u.but && ecart(u, u.but) < Pt) { b = u.but; if (ecartAngle(cap(u, b), u.yaw) > .3) return; } if (!b) return; // la batterie pivote avant de tirer sur sa cible
    u.tir = u.T.c * (.85 + rnd() * .3); const nb = Math.ceil(u.canons.length * u.m.length / u.n0), mit = u.mun !== 'boulet' && ecart(u, b) < (u.mun ? MITR : 42);
    for (let i = 0; i < nb; i++) salves.push({ t: T + i * .17 + rnd() * .09, f() { if (!vif(u) || !vif(b)) return; const [x, z] = piece(u, i), [tx, tz] = viseHomme(b), d = H(tx - x, tz - z), dx = (tx - x) / d, dz = (tz - z) / d; bruitage('canon', .35);
      FX.canon(x, z, dx, dz); if (mit) { bruitage('feu', .2); tirerMitraille(u.s, x, z, tx, tz); } else tirerBoulet(u.s, x, z, tx, tz); } }); return; }
  const c = u.ct && vif(u.ct) ? u.ct : e, g = c === e ? u.g : ecart(u, c), vu = u.g > 1.6 ? c === e ? u.vue : vue_(u, c) : 1; if (!vu || g > u.T.p || u.vit > 0 || ecartAngle(cap(u, c), u.yaw) > (u.derriere || u.face != null ? 1.1 : .7) && sf !== 'carre' && !u.dans) return;
  u.tir = u.T.c * (.85 + rnd() * .3); u.arme = T; const fr = Math.min(u.m.length, Math.ceil(u.m.length * (u.dans ? .32 : sf === 'ligne' ? .42 : sf === 'colonne' ? .12 : .22)));
  const F = sf === 'carre' && !u.dans ? u.m.filter(h => ecartAngle(h.y, cap(h, c)) < 1) : u.m, n = MORT_BALLE * (u.k === 'gar' ? 1.4 : 1) * (1 + B.qualite[u.s]) / 2 * (.6 + .4 * u.moral / 100); // au carré, seule la face tournée vers l'ennemi tire
  for (let i = 0; i < fr; i += 2) { const h = F[i], [X, Z] = viseHomme(c); if (!h || rnd() >= .55 || u.dans && !h.in) continue; const [x, z] = u.dans && !h.c ? bord(u.dans, X, Z, .1) : [h.x, h.z], d = H(X - x, Z - z) || 1; // à l'abri : aux fenêtres, face à l'ennemi
    FX.tir(x, z, (X - x) / d, (Z - z) / d); tirerBalle(u.s, x, haut(x, z) + 1.6 + (u.dans ? rnd() * 2 : 0), z, X, Z, u.T.p, n, u.dans); } bruitage('feu', .16);
}
function eclat(x, z, s, r, dx, dz, rebond) { const m = dansBati(x, z, 1); if (m) frapperBati(m, r > 4 ? 2.5 : .6, x, z, dx, dz); if (!rebond) { FX.impact(x, z); bruitage('canon', .12); } for (const u of unites) if (u.s === s && vif(u)) { const [a, b] = local(u, x, z); if (Math.abs(a) < u.hw + r * .5 && Math.abs(b) < u.hd + r * .5) { const n = (rnd() * (u.form === 'ligne' ? 2.1 : 3.6) * (rebond ? .7 : 1) + (r > 4 ? 1.5 : .2)) * (abri(u) < .6 ? .5 : 1) | 0; if (n) tuer(u, n, x, z, { x, z, dx, dz, rec: 2.1 }); u.moral -= (rebond ? .4 : 1.2) / u.T.r; } } }
function bilan() {
  const R0 = [0, 1].map(s => { let v = 0; for (const u of unites) if (u.s === s && !u.parti) v += u.m.length * (u.fuite ? .35 : 1); const k = B.rupture[s]; v = (v / stats[s].n0 - k) / (1 - k); for (const o of objs) if (o.camp0 !== o.camp) v += o.camp === s ? .05 : o.cle && s ? -.35 : -.06; return borne(v, 0, 1); }); stats.moral = R0;
  if (fini) return; if (B.fort && objs[0].camp !== murs.G) { fin(murs.G === 1, murs.G ? '' : B.perdTemps); return; } if (B.fort && !murs.G && script.some(e => e[2] && !e.fait)) R0[1] = Math.max(R0[1], .02);
  if (R0[1] <= 0) fin(true); else if (R0[0] <= 0) fin(false); else if (T > B.duree) { const ok = B.temps && objs[0].camp === 0; fin(ok, ok ? B.finTemps : B.perdTemps); }
}

// ---------- IA ----------
// Spectateur : l'IA française use aussi des renforts, du ralliement et de la grande batterie
function general() {
  if (pouv.reserve && (T > B.duree * .4 || stats.moral && stats.moral[0] < .7)) renforcer();
  if (pouv.ralli && camp(0).filter(u => vif(u) && u.moral < 45).length > 2) rallier();
  if (pouv.canon && T > 40 * (4 - pouv.canon)) { const v = camp(1).filter(u => vif(u) && !u.vit).sort((a, b) => b.m.length - a.m.length)[0]; if (v) bombarder(v.x, v.z); }
}
const bombarder = (x, z) => { for (let i = 0; i < 16; i++) pouv.tirs.push({ t: T + .5 + i * .32, x: x + (rnd() - .5) * 30, z: z + (rnd() - .5) * 20 }); pouv.tirs.sort((a, b) => a.t - b.t); pouv.canon--; dire('La grande batterie ouvre le feu.', 2); };
const rallier = () => { pouv.ralli--; for (const u of camp(0)) if (!u.parti) u.moral = Math.min(100, u.moral + 35); dire('« Soldats, l’Empereur vous regarde ! »', 2); };
const renforcer = () => { pouv.reserve = 0; const L = reserves[2].map(creer); dire(reserves[1], 2, L[0]); };
function ia(u) {
  if (u.dans || u.entrer) return;
  if (u.but && !vif(u.but)) { u.but = null; u.charge = false; } const loin = H(u.x - u.hx, u.z - u.hz), cv = unites.find(v => v.s !== u.s && vif(v) && monte(v) && (v.but === u || v.vit > 9) && ecart(u, v) < 42);
  if (!monte(u) && u.k !== 'art') { if (u.px && !u.derriere && !u.but && !u.vit && u.g > 25 && u.form !== 'carre' && unites.some(v => v.s !== u.s && vif(v) && monte(v) && ecart(u, v) < 95)) { u.yaw = cap(u, u.e); planter(u); return; }
    if (cv && !(u.derriere && ecartAngle(cap(u, cv), u.yaw) < .9) && u.form !== 'carre' && u.g > 4 && rnd() < .35) { ordre(u, null); former(u, 'carre'); return; } if (u.form === 'carre') { if (!unites.some(v => v.s !== u.s && vif(v) && monte(v) && ecart(u, v) < 48)) former(u, 'ligne'); return; } if (u.form === 'colonne' && u.g < 60) former(u, 'ligne'); }
  if (murs.length && (u.s === murs.G ? garnison(u) : siege(u))) return; if (u.recul || u.k === 'art') return;
  if (monte(u)) { if (u.but) return; if (loin > 75 && u.g > 12) { route(u, u.hx, u.hz); u.recul = u.g < 30 ? 1 : 0; return; } if (u.moral < 60 || T < u.des || T < 14) return; let b = null, q = 75; for (const v of unites) if (v.s !== u.s && vif(v)) { const g = ecart(u, v) + (murs.length && separes(u, v) ? 40 : 0) + (v.form === 'carre' || v.dans ? 70 : 0) + (pieux.length && entrePieux(u, v) ? 60 : 0) - (v.moral < 60 ? 20 : 0) - (v.k === 'art' ? 15 : 0) + (v.g < 20 ? -10 : 12); if (g < q) { q = g; b = v; } } if (b && rnd() < .2) { lancer(u, b, true); u.des = T + 25; } return; }
  if (u.role === 'att') { if (T < u.des) return; if (!u.but && !(u.g < 18 && !u.sep)) { let b = null, q = 1e9; for (const v of unites) if (v.s !== u.s && vif(v)) { const g = Math.abs(v.z - u.z) + Math.abs(v.x - u.x) * 1.6; if (g < q) { q = g; b = v; } } if (b) lancer(u, b, (murs.length > 0 || b.dans) && rnd() < .6); } else baionnette(u); return; }
  if (u.role === 'res') { const o = objs.find(o => o.camp !== o.camp0 && o.camp !== u.s && H(o.x - u.x, o.z - u.z) < 130), p = unites.find(v => v.s === u.s && v.role === 'hold' && (v.fuite || v.parti) && !v.releve); if (o && rnd() < .05 || p && rnd() < .08) { if (p) { p.releve = 1; u.role = 'hold'; u.hx = p.hx; u.hz = p.hz; route(u, p.hx, p.hz); fleche([[u.x, u.z], [p.hx, p.hz]], u.s); } else { u.role = 'att'; u.des = T; } } else if (stats.moral && stats.moral[u.s] < .45) { u.role = 'att'; u.des = T + rnd() * 20; } return; }
  if (u.role === 'hold' && baionnette(u)) return;
  if (u.g > 18 && u.g < 120 && u.role === 'hold' && rnd() < .15) { const b = batis.filter(b => libre(b) && H(b.x - u.hx, b.z - u.hz) < 24 && !unites.some(v => v.entrer === b)).sort((a, b) => b.L * b.l - a.L * a.l)[0]; if (b) return occuper(u, b); } // l'ennemi approche : on se retranche
  if (loin > 18 && u.g > 30 && !u.chemin && !u.but) route(u, u.hx, u.hz);
}
// Après quelques salves, l'infanterie de l'IA aborde à la baïonnette, d'autant plus volontiers qu'elle a l'avantage ; qui tient un poste ne sort que sur un ennemi ébranlé
function baionnette(u) {
  const e = u.e; if (!aPied(u) || u.k === 'chs' || u.charge || !e || u.sep || u.g > 20 || u.g < 1.65 || e.dans || u.moral < 60 || u.form === 'carre' || u.derriere || u.vue < .3 || pieux.length && entrePieux(u, e)) return false;
  const a = (u.moral - e.moral) / 100 + Math.log(u.m.length * u.T.m / (e.m.length * e.T.m)) * .6; if (u.role === 'hold' ? a < .4 || rnd() > .1 : rnd() > .025 + Math.max(0, a) * .2) return false;
  ordre(u, null, e, true); if (u.s && !u.auto && !(T < pouv.alerte)) { pouv.alerte = T + 20; dire('L’ennemi charge à la baïonnette !', 1, u); } return true; }
function lancer(u, b, ch) { route(u, b.x, b.z, b, ch); fleche(courbe([[u.x, u.z], ...u.chemin], 8), u.s); if (ch && u.s && monte(u) && !attract) dire('Charge de cavalerie ennemie !', 1, b); }

// ---------- Chaque homme tient sa place : collisions et corps à corps ----------
const CG = 2.1, GC = 200, GR = 230, tete = new Int32Array(GC * GR), suiv = new Int32Array(12000); let gens = []; // grille de voisinage, refaite à chaque pas
const colG = x => borne((x + 210) / CG | 0, 0, GC - 1), ligG = z => borne((z + 240) / CG | 0, 0, GR - 1);
function ranger() { tete.fill(-1); gens = []; const met = (h, r, u) => { const c = ligG(h.z) * GC + colG(h.x), i = gens.length; h.ray = r; h.u = u; gens.push(h); suiv[i] = tete[c]; tete[c] = i; };
  for (const u of unites) if (!u.parti && !u.dans) { const r = monte(u) ? .85 : !u.fuite && u.g < 1.65 && !u.sep && u.form !== 'carre' ? .62 : .45; for (const h of u.m) met(h, r, u); if (u.k === 'art' && !u.fixe && u.pieces) for (const o of u.pieces) met(o, 1.2, u); } }
function autour(x, z, n, f) { const a = colG(x), b = ligG(z); for (let j = Math.max(0, b - n); j <= Math.min(GR - 1, b + n); j++) for (let i = Math.max(0, a - n); i <= Math.min(GC - 1, a + n); i++) for (let k = tete[j * GC + i]; k >= 0; k = suiv[k]) f(gens[k]); }
function ecarter(h, max) { // deux corps ne se recouvrent pas ; chacun serre un peu à droite, pour se croiser sans se bloquer
  let px = 0, pz = 0; const a0 = colG(h.x), b0 = ligG(h.z); for (let j = Math.max(0, b0 - 1); j <= b0 + 1 && j < GR; j++) for (let i = Math.max(0, a0 - 1); i <= a0 + 1 && i < GC; i++) for (let n = tete[j * GC + i]; n >= 0; n = suiv[n]) {
    const o = gens[n]; if (o === h) continue; let a = h.x - o.x, b = h.z - o.z; const R = h.ray + o.ray, q = a * a + b * b; if (q >= R * R) continue; let d = Math.sqrt(q); if (d < .02) { a = Math.cos(h.q); b = Math.sin(h.q); d = 1; } const k = (R - Math.min(d, R * .98)) / d * .5; px += (a - b * .35) * k; pz += (b + a * .35) * k; if (o.u !== h.u) o.u.bouge = 1; }
  const d = Math.sqrt(px * px + pz * pz); if (d < .004) return false; const k = Math.min(1, max / d); h.x += px * k; h.z += pz * k; return d > .02; }
function adversaire(h, u) { let b = null, q = 64; autour(h.x, h.z, 4, o => { if (o.u.s === u.s || o.q == null || !vif(o.u)) return; const d = (o.x - h.x) ** 2 + (o.z - h.z) ** 2 + (o.duel && o.adv !== h ? 5 : 0); if (d < q) { q = d; b = o; } }); return b; } // o.q : un homme, pas un canon

// ---------- Figurines ----------
function figurines(dt) {
  ranger();
  for (const u of unites) { if (u.parti) continue; const P = TR[u.T.t], cv = monte(u), mel = !u.fuite && u.g < 1.65 && !u.sep && u.e, c = Math.cos(u.yaw), s = Math.sin(u.yaw), arme = u.fuite ? 0 : u.chantier ? 0 : cv ? (u.elan > 0 || mel ? 1 : 0) : mel || u.g < u.T.p && !u.vit && u.k !== 'art' ? 1 : 0;
    if (u.dans) { garnir(u, dt, u.ct && u.g < u.T.p ? 1 : 0); continue; }
    if (!u.bouge && !mel && !u.actif && u.arme0 === arme) continue; u.bouge = 0; u.arme0 = arme; let act = false; const vmax = (u.vit || u.T.v) * 1.5 + 1;
    const tenue = u.form === 'carre' || mel && (u.e.form === 'carre' || pieux.length && entrePieux(u, u.e)) ? .15 : 1; // carré et pieux gardent l'ennemi dehors
    const L = batisPres(u.x, u.z, u.hw + u.hd + 20);
    let ex = 0, ez = 0; if (mel) { const d = H(u.e.x - u.x, u.e.z - u.z) || 1; ex = (u.e.x - u.x) / d; ez = (u.e.z - u.z) / d; }
    for (let i = 0; i < u.m.length; i++) { const h = u.m[i], p = poste(u, h, u.fuite ? [] : L); let a = p[0], b = p[1];
      if (u.fuite) { a = a * 1.5 + Math.cos(h.q) * h.r * 13; b = b * 1.9 + Math.sin(h.q) * h.r * 15; } else if (cv && u.vit > 12) { a += Math.cos(h.q) * .8; b += Math.sin(h.q) * 2.2; }
      let X = u.x + a * c - b * s, Z = u.z + a * s + b * c; if (mel) { const k = (h.r * (cv ? 8 : 4.5) + Math.sin(T * 2.3 + h.q) * .9) * tenue; X += ex * k; Z += ez * k; }
      let face = null; h.duel = false; if (mel && !u.fixe && !u.e.dans) { // chacun cherche son homme, s'approche à longueur d'arme et croise le fer
        if (!h.adv || h.adv.mort || h.adv.u.dans || T > h.vu) { h.vu = T + .4 + rnd() * .5; h.adv = adversaire(h, u); } const o = h.adv;
        if (o) { const A_ = o.x - h.x, B_ = o.z - h.z, D = H(A_, B_) || 1,  p = h.ray + o.ray + .5; h.duel = D < p + .6; if (u.form !== 'carre' || h.duel) face = Math.atan2(A_, -B_); if (tenue === 1) { X = o.x - A_ / D * p; Z = o.z - B_ / D * p; } } } else h.adv = null;
      if (L.length) [X, Z] = contourner(h.x, h.z, ...dehors(X, Z, .5, L), .5, L);
      const dx = X - h.x, dz = Z - h.z, d = H(dx, dz), v = Math.min(d / Math.max(dt, .001) * .35, vmax * (.8 + h.r * .4)), m = Math.min(d, v * dt); if (d > .001) { h.x += dx / d * m; h.z += dz / d * m; if (L.length) [h.x, h.z] = dehors(h.x, h.z, .5, L); }
      h.loin = d > 5 && !mel ? (h.loin || 0) + dt : 0; // coincé loin de son rang : il se faufile
      if (h.loin < 3 && ecarter(h, (u.vit || u.T.v) * 1.1 * dt)) { act = true; if (L.length) [h.x, h.z] = dehors(h.x, h.z, .5, L); }
      const marche = d > (face == null ? .12 : .5) ? 1 : 0, y = face != null ? face : d > 2.5 && !mel ? Math.atan2(dx, -dz) : u.yaw + p[2]; h.y += borne(Math.atan2(Math.sin(y - h.y), Math.cos(y - h.y)), -6 * dt, 6 * dt); h.pas += (marche - h.pas) * Math.min(1, dt * 7); h.ph += dt * (cv ? 9 : 8) * (.4 + Math.min(1.4, v / 7)); h.a += (arme - h.a) * Math.min(1, dt * (3 + h.r * 5));
      if (marche || h.pas > .02 || Math.abs(arme - h.a) > .02 || ecartAngle(y, h.y) > .03) act = true;
      P.pose(h.i, h.x, h.z, h.y, h.ph, h.pas, 0, !h.duel ? h.a : cv ? h.a * (.5 + .5 * Math.sin(T * 6 + h.q)) : h.a * (.8 + Math.max(T - h.coup < .25 ? 1 : 0, Math.max(0, Math.sin(T * (2.4 + h.r) + h.q)) ** 6))); }
    u.actif = act; if (u.fixe) u.canons.forEach((k, i) => { const p = u.postes[i], mort = p.m.pv <= 0 || p.m.gab; TR.canf.pose(k, p.x - Math.sin(p.yaw) * (p.recul || 0) * 1.3, p.z + Math.cos(p.yaw) * (p.recul || 0) * 1.3, p.yaw + p.vise, 0, 0, mort ? .8 : 0, 0); if (p.recul > 0) { p.recul = Math.max(0, p.recul - dt * .8); u.bouge = 1; } }); else if (!u.fuite) u.canons.forEach((k, i) => { const X = ecartPiece(u, i), x = u.x + X * c, z = u.z + X * s, o = (u.pieces ||= [])[i] ||= { x, z }; if (avancer_(o, x, z, 15 * dt, 1.8, L) > .1) u.actif = true; TR.can.pose(k, o.x, o.z, u.yaw, 0, 0, 0, 0); });
    if (cv && u.vit > 8 && rnd() < dt * 7) FX.poudre(u.x + (rnd() - .5) * u.hw * 2, u.z + (rnd() - .5) * 4); }
  for (let i = mourants.length; i--;) { const d = mourants[i], h = d.h; d.t += dt * 2.6; const f = borne(d.t, 0, 1), y = Math.atan2(d.dz, d.dx), g = f * f; if (f && f < 1) { h.x += d.dx * d.rec * dt * 3; h.z += d.dz * d.rec * dt * 3; if (!d.dans) [h.x, h.z] = dehors(h.x, h.z, .5); } d.P.pose(h.i, h.x, h.z, h.y + Math.atan2(Math.sin(y - h.y), Math.cos(y - h.y)) * f * (d.rec > 1 ? 1 : .4) + (h.r - .5) * f, h.ph, 0, d.rec > 1 || h.r > .3 ? g : -g, .6); if (f === 1) { mourants[i] = mourants[mourants.length - 1]; mourants.pop(); } }
  for (let i = blesses.length; i--;) { const b = blesses[i], h = b.h; avancer_(h, h.x + Math.sin(h.q) * 7, h.z + (b.s ? -20 : 20), b.v * dt, .5, batisPres(h.x, h.z, 22)); h.ph += dt * (b.v > 5 ? 11 : 5); h.y += borne(Math.atan2(Math.sin((b.s ? 0 : PI) - h.y), Math.cos((b.s ? 0 : PI) - h.y)), -3 * dt, 3 * dt); const fini_ = Math.abs(h.z) > 212; b.P.pose(h.i, fini_ ? 9e4 : h.x, h.z, h.y, h.ph, b.v < 3 ? .55 : 1, 0, 0); if (fini_) blesses.splice(i, 1); } // blessés et traînards regagnent l'arrière
  for (const k in TR) TR[k].envoi();
}

// ---------- Calque : flèches, étiquettes, ellipses ----------
let marques = []; // anneau bref autour d'une troupe ou d'un lieu signalé
const etiq = (u, t) => { marques = marques.filter(l => l.u !== u); marques.push({ u, t }); };
const COUL = s => s ? B.accent : '#6ccbff';
function dessFleche(P, col, al = 1, ech = 1) {
  const S = P.map(p => ecran(p[0], p[1], 2)); let L = 0; const q = [S[0]]; for (let i = 1; i < S.length; i++) { const d = H(S[i][0] - q[q.length - 1][0], S[i][1] - q[q.length - 1][1]); if (d > 4) { q.push(S[i]); L += d; } } if (L < 26 || q.length < 2) return;
  const tete = Math.min(21 * ech, L * .45); let n = q.length - 1, r = 0; while (n > 1 && r < tete) { r += H(q[n][0] - q[n - 1][0], q[n][1] - q[n - 1][1]); n--; } const fin_ = q[q.length - 1], b = q.length > 2 ? q[n] : [fin_[0] - (fin_[0] - q[0][0]) * tete / L, fin_[1] - (fin_[1] - q[0][1]) * tete / L], ax = fin_[0] - b[0], ay = fin_[1] - b[1], al_ = H(ax, ay) || 1, ux = ax / al_, uy = ay / al_, bx = fin_[0] - ux * tete, by = fin_[1] - uy * tete;
  const C = q.slice(0, n + 1).filter((p, i) => i === 0 || H(p[0] - fin_[0], p[1] - fin_[1]) > tete); C.push([bx, by]); const G = [], D = [];
  C.forEach((p, i) => { const a = C[Math.max(0, i - 1)], c = C[Math.min(C.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], d = H(dx, dy) || 1, w = (2.2 + 2.6 * i / (C.length - 1)) * ech; G.push([p[0] - dy / d * w, p[1] + dx / d * w]); D.unshift([p[0] + dy / d * w, p[1] - dx / d * w]); });
  const w = tete * .56; g2.globalAlpha = al; g2.beginPath(); for (const p of [...G, [bx - uy * w, by + ux * w], [fin_[0], fin_[1]], [bx + uy * w, by - ux * w], ...D]) g2.lineTo(p[0], p[1]); g2.closePath(); g2.lineJoin = 'round'; g2.lineWidth = 4; g2.strokeStyle = '#0d1218'; g2.stroke(); g2.fillStyle = col; g2.fill(); g2.globalAlpha = 1;
}
function ellipse(u, col) { const P = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI, X = Math.cos(a) * (u.hw + 3.5), Z = Math.sin(a) * (u.hd + 4.5), c = Math.cos(u.yaw), s = Math.sin(u.yaw); P.push(ecran(u.x + X * c - Z * s, u.z + X * s + Z * c, 1)); } for (const [k, w] of [['#0d121899', 5], [col, 2.4]]) { g2.strokeStyle = k; g2.lineWidth = w; g2.beginPath(); for (const p of P) g2.lineTo(p[0], p[1]); g2.closePath(); g2.stroke(); } }
function calque(dt) {
  g2.clearRect(0, 0, LW, LH); if (!B || fini) return;
  const tr = geste?.trace && !geste.annule, L = [...choisis].filter(vif);
  if (!tr && L.length < 7) for (const u of L) portee(u);
  for (const u of L) { ellipse(u, '#ffe2a0'); if (u.k === 'art' && L.length < 4) { if (u.but && vif(u.but)) viseur(u.but); else if (u.mur && u.mur.pv > 0) viseur(u.mur); } }
  for (const u of enPause ? camp(0) : L) if (u.chemin && vif(u) && H(u.chemin.at(-1)[0] - u.x, u.chemin.at(-1)[1] - u.z) > 8 && !ordres.some(o => o.L?.includes(u))) dessFleche([[u.x, u.z], ...u.chemin], COUL(0), .6, .6);
  for (const o of ordres) { const a = enPause ? .9 : Math.min(1, o.t, (o.t0 - o.t) * 5 + .2); if (o.F) for (const f of o.F) fantome(f, COUL(0), a * .8); dessFleche(o.P, COUL(o.s), a, o.s ? .75 : o.fin_ ? .45 : .9); if (!enPause) o.t -= dt; } ordres = ordres.filter(o => o.t > 0);
  if (tr) { const P = [...geste.P, geste.fin], v = geste.ennemi; if (!v) { const F = arrivees(groupe(geste.u), P); if (F.length < 7) for (const f of F) portee(f.u, f); for (const f of F) fantome(f, COUL(0), 1); } dessFleche(P, v ? '#ffd35c' : COUL(0), 1, 1.1); const t = !v && aPied(geste.u) && sousToit(...geste.fin); if (t && libre(t)) poly([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, k]) => ecran(t.x + i * t.L * t.c - k * t.l * t.s, t.z + i * t.L * t.s + k * t.l * t.c, 1)), '#ffe2a0', '#ffe2a033', 3); if (v) { ellipse(v, '#ffd35c'); } }
  if (geste?.front && geste.bouge && H(geste.fin[0] - geste.p[0], geste.fin[1] - geste.p[1]) > 6) { for (const f of front(L, geste.p, geste.fin)) fantome(f, '#ffe2a0', 1); const a = ecran(...geste.p), b = ecran(...geste.fin); for (const [c, w] of [['#0d1218', 7], ['#ffe2a0', 3]]) { g2.strokeStyle = c; g2.lineWidth = w; g2.lineCap = 'round'; g2.beginPath(); g2.moveTo(a[0], a[1]); g2.lineTo(b[0], b[1]); g2.stroke(); } }
  if (geste?.cadre) { const g = geste, x = Math.min(g.x0, g.cx), y = Math.min(g.y0, g.cy), w = Math.abs(g.cx - g.x0), h = Math.abs(g.cy - g.y0); g2.fillStyle = '#ffe2a022'; g2.strokeStyle = '#ffe2a0'; g2.lineWidth = 2; if (w + h < 24) { g2.beginPath(); g2.arc(g.x0, g.y0, 24, 0, 7); g2.fill(); g2.stroke(); } else { g2.fillRect(x, y, w, h); g2.strokeRect(x, y, w, h); } }
  if (attract) { marques = []; return; }
  for (const m of murs) if ((m.pv < m.pv0 || m.rep) && T - m.vu < 7) { const rep = m.pv <= 0; if (rep && !m.rep) continue; const [x, y] = ecran(m.x, m.z, 5); g2.fillStyle = '#0d1218d0'; g2.fillRect(x - 17, y - 3, 34, 7); g2.fillStyle = rep ? '#6ccbff' : '#f2d489'; g2.fillRect(x - 16, y - 2, 32 * (rep ? m.rep : m.pv / m.pv0), 5); }
  for (const u of camp(0)) if (!u.parti && (u.fuite || u.moral < 45)) jaugeMoral(u); // seuls les régiments ébranlés se signalent
  g2.font = '900 14px "Nunito Sans",Avenir,sans-serif'; g2.textAlign = 'center'; for (const p of pertes) if (choisis.has(p.u) || L.some(u => u.but === p.u || u.e === p.u)) { const [x, y] = ecran(p.x, p.z, 5), t = `−${p.n * 20}`; g2.globalAlpha = Math.min(1, p.t); g2.lineWidth = 4; g2.strokeStyle = '#0d1218'; g2.strokeText(t, x, y - 10 - (2.2 - p.t) * 12); g2.fillStyle = p.u.s ? '#fff3d0' : '#ff9a76'; g2.fillText(t, x, y - 10 - (2.2 - p.t) * 12); } g2.globalAlpha = 1; g2.textAlign = 'left';
  for (const o of objs) borneObj(o);
  for (const l of marques) { l.t -= dt; if (l.u.parti) l.t = 0; ellipse(l.u, COUL(l.u.s)); } marques = marques.filter(l => l.t > 0);
}
const poly = (P, trait, fond, w = 2) => { g2.beginPath(); for (const p of P) g2.lineTo(p[0], p[1]); g2.closePath(); if (fond) { g2.fillStyle = fond; g2.fill(); } g2.strokeStyle = trait; g2.lineWidth = w; g2.stroke(); };
function fantome({ u, x, z, yaw, hw, hd }, col, al) { const c = Math.cos(yaw), s = Math.sin(yaw), p = (a, b) => ecran(x + a * c - b * s, z + a * s + b * c, 1), w = hw || u.hw, d = (hd || u.hd) + .5; g2.globalAlpha = al; poly([p(-w, -d), p(0, -d - 2.5), p(w, -d), p(w, d), p(-w, d)], col, '#6ccbff38'); g2.globalAlpha = 1; } // pointe = front
// Zone de tir, pour le régiment tel qu'il est ou là où il va (f) ; les maisons la découpent
const METRES = 5.8, PORTES = { art: 'Boulet', gar: 'Fusil', inf: 'Fusil', gre: 'Fusil', chs: 'Carabine' };
function portee(u, f = u) { if (!u.T.p) return; const arc = (P, O, col, fond, nom, D) => { poly([...P, ...O.reverse()], '#0000', fond); for (const [c, w] of [['#0d121880', 4.5], [col, 2]]) { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); for (const p of P) g2.lineTo(p[0], p[1]); g2.stroke(); } const [x, y] = P[P.length >> 1]; g2.font = '800 13px "Nunito Sans",Avenir,sans-serif'; g2.textAlign = 'center'; g2.lineWidth = 4; g2.strokeStyle = '#0d1218'; const t = `${nom} ${Math.round(D * METRES / 10) * 10} m`; g2.strokeText(t, x, y - 7); g2.fillStyle = col; g2.fillText(t, x, y - 7); g2.textAlign = 'left'; };
  const zone = (D, A, col, fond, nom, clip, x0 = f.x, z0 = f.z, yaw = f.yaw, hw = f.hw || u.hw, hd = f.hd || u.hd) => { const O = [], P = [], n = 24, c = Math.cos(yaw), s = Math.sin(yaw); for (let i = -n; i <= n; i++) { const k = i / n, a = yaw + k * A, [p, q] = A > 3 ? [Math.sin(k * A) * rayon(u, u.x + Math.sin(a), u.z - Math.cos(a)), -Math.cos(k * A) * rayon(u, u.x + Math.sin(a), u.z - Math.cos(a))] : [k * hw, -hd], x = x0 + p * c - q * s, z = z0 + p * s + q * c, X = x + Math.sin(a) * D, Z = z - Math.cos(a) * D, o = clip && obstacle(x, z, X, Z, false, u.dans); O.push(ecran(x, z)); P.push(o ? ecran(o.x, o.z) : ecran(X, Z)); } arc(P, O, col, fond, nom, D); };
  if (u.fixe) { const V_ = []; for (const p of u.postes) if (!V_.some(q => Math.abs(q.yaw - p.yaw) < .1)) { V_.push(p); zone(portee_(u), .95, '#ffe2a0', '#8fd6ff24', u.mun === 'mitraille' ? 'Mitraille' : 'Boulet', false, p.x, p.z, p.yaw, 1, 1); } return; }
  if (u.k !== 'art') return zone(u.T.p, f === u && (u.form === 'carre' || u.dans) ? PI : .7, '#ffe2a0', '#8fd6ff3d', PORTES[u.k], true);
  if (u.mun !== 'mitraille') zone(u.T.p, 1.3, '#ffe2a0', '#8fd6ff24', 'Boulet', false); if (u.mun !== 'boulet') zone(u.mun ? MITR : 42, 1.3, '#ffb05a', '#ffb05a40', 'Mitraille', true); }
function viseur(v) { const [x, y] = ecran(v.x, v.z); for (const [c, w] of [['#0d1218', 6], ['#ffd35c', 2.5]]) { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); g2.arc(x, y, 15, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g2.moveTo(x + a * 9, y + b * 9); g2.lineTo(x + a * 23, y + b * 23); } g2.stroke(); } }
function jaugeMoral(u) { const [x, y] = ecran(u.x, u.z, 7); g2.fillStyle = '#0d1218d0'; g2.fillRect(x - 15, y - 3, 30, 6); g2.fillStyle = u.fuite ? '#fff' : '#ff8a5c'; g2.fillRect(x - 14, y - 2, 28 * borne(u.moral, 0, 100) / 100, 4); }
function borneObj(o) { // pastille à la couleur du camp ; l'arc montre la prise en cours
  const [x, y] = ecran(o.x, o.z, 9); if (y < 60) return; g2.beginPath(); g2.arc(x, y, 7, 0, 7); g2.fillStyle = COUL(o.camp); g2.fill(); g2.lineWidth = 3; g2.strokeStyle = '#0d1218'; g2.stroke();
  if (o.p > .03) for (const [c, w] of [['#0d1218', 7], [COUL(1 - o.camp), 4]]) { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); g2.arc(x, y, 13, -PI / 2, -PI / 2 + 2 * PI * o.p); g2.stroke(); }
}

// ---------- Gestes ----------
let empire = false; try { empire = localStorage.getItem('batailles.empire') === '1'; } catch { }
let geste = null, vx = 0, vz = 0; const doigts = new Map(), LONG = 340;
const sous = (x, z, s, px = 20) => { let b = null, q = 1e9; for (const u of unites) if (u.s === s && !u.parti && (s || !u.fuite)) { const [a, c] = local(u, x, z), m = cam.cw / LW * px, d = Math.max(Math.abs(a) - u.hw, Math.abs(c) - u.hd); if (d < m && d + H(a, c) * .05 < q) { q = d + H(a, c) * .05; b = u; } } return b; };
const milieu = L => [L.reduce((a, u) => a + u.x, 0) / L.length, L.reduce((a, u) => a + u.z, 0) / L.length], actifs = () => [...choisis].filter(vif);
const choisir = L => { visee = false; choisis.clear(); if (!regard) for (const u of L) choisis.add(u); majUI(); };
let visee = false;
function viser(v) { visee = false; const L = actifs().filter(u => u.k === 'art'), loin = L.filter(u => !u.fixe && ecart(u, v) > arret(u)), vain = L.every(u => u.fixe && !u.postes.some(p => H(v.x - p.x, v.z - p.z) < portee_(u) && ecartAngle(Math.atan2(v.x - p.x, -(v.z - p.z)), p.yaw) < .95)); for (const u of L) { u.auto = false; route(u, v.x, v.z, v); } etiq(v, 3); dire(vain ? 'Ces canons ne peuvent pas l’atteindre.' : loin.length ? 'Cible hors de portée, la batterie avance.' : 'Feu !', 2); majUI(); }
const sousMur = (x, z, px = 15) => { let b = null, q = cam.cw / LW * px; for (const m of murs) { const ux = m.x2 - m.x1, uz = m.z2 - m.z1, t = borne(((x - m.x1) * ux + (z - m.z1) * uz) / (ux * ux + uz * uz), 0, 1), d = H(x - m.x1 - ux * t, z - m.z1 - uz * t); if (d < q) { q = d; b = m; } } return b; };
const abime = m => m.pv <= 0 || m.pv < m.pv0 * (m.gab ? .5 : 1);
function surMur(L, m) { // toucher un mur : canon dessus, échelles ou haches ; chez soi, on répare
  const art = L.filter(u => u.k === 'art' && !u.fixe), pied = L.filter(aPied); visee = false;
  if (!murs.G) { if (!pied.length || !abime(m)) return false; const u = pied.reduce((a, b) => H(a.x - m.x, a.z - m.z) < H(b.x - m.x, b.z - m.z) ? a : b); u.auto = false; reparer(u, m); montrer([u], null); dire('Un régiment va réparer le mur.', 2); return true; }
  if (m.pv <= 0 || !art.length && !pied.length) return false; for (const u of art) { u.auto = false; if (H(u.x - m.x, u.z - m.z) > u.T.p - 6) { const k = (u.T.p - 12) / H(u.x - m.x, u.z - m.z); route(u, mix(m.x, u.x, k), mix(m.z, u.z, k)); } else ordre(u, null); u.mur = m; }
  const rang = murs.filter(w => w.pv > 0 && !w.porte).sort((a, b) => H(a.x - m.x, a.z - m.z) - H(b.x - m.x, b.z - m.z)); if (!art.length || pied.length && !art.length) pied.forEach((u, i) => { u.auto = false; escalader(u, m.porte ? m : rang[Math.min(i, rang.length - 1, 4)]); });
  etiq(lieu(m), 1.6); if (!art.length) montrer(pied, null); else majUI(); dire(art.length ? 'Feu sur la muraille !' : m.porte ? 'À la porte ! Enfoncez-la !' : 'Aux échelles !', 2); return true;
}
const groupe = u => choisis.has(u) ? actifs() : [u];
vue.addEventListener('pointerdown', e => {
  if (!B || attract || fini) return; try { vue.setPointerCapture(e.pointerId); } catch { } doigts.set(e.pointerId, [e.clientX, e.clientY]); cam.souple = 0; vx = vz = 0; clearTimeout(geste?.long);
  if (doigts.size === 2) { const [a, b] = [...doigts.values()]; geste = { vue: 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), d: H(a[0] - b[0], a[1] - b[1]), w: cam.cw, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; } if (doigts.size > 2) return;
  const dep = actifs().length && !cible && !visee && (e.button === 2 || empire && e.button === 0);
  const p = sol(e.clientX, e.clientY), u = e.button === 2 || cible || visee || regard ? null : sous(...p, 0, 12), g = geste = { u, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, p, P: u ? [[u.x, u.z]] : null, t: performance.now() };
  if (dep && !u) { g.front = 1; g.fin = p; } else if (e.shiftKey && !u && !regard) g.cadre = 1; else if (!cible && !visee) g.long = setTimeout(() => geste === g && tenir(g), LONG);
});
function tenir(g) { if (regard || g.bouge || g.tenu || g.cadre) return; g.tenu = 1; if (g.u) { choisis.has(g.u) ? choisis.delete(g.u) : choisis.add(g.u); majUI(); } else g.cadre = 1; navigator.vibrate?.(12); }
function suivre(px, py) { const p = sol(px, py), d = geste.P.at(-1); if (H(p[0] - d[0], p[1] - d[1]) > cam.cw * .012) geste.P.push(p); geste.fin = p; geste.ennemi = sous(...p, 1); const u = geste.u, [a, c] = local(u, ...p); geste.annule = Math.abs(a) < u.hw + 2 && Math.abs(c) < u.hd + 3; }
vue.addEventListener('pointermove', e => {
  if (!doigts.has(e.pointerId) || !geste) return; doigts.set(e.pointerId, [e.clientX, e.clientY]);
  if (geste.vue) { if (doigts.size < 2) return; const [a, b] = [...doigts.values()], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, p = sol(geste.mx, geste.my), an = Math.atan2(b[1] - a[1], b[0] - a[0]), da = Math.atan2(Math.sin(an - geste.a), Math.cos(an - geste.a));
    zoomer(geste.w * geste.d / Math.max(1, H(a[0] - b[0], a[1] - b[1]))); if (geste.tourne || Math.abs(da) > .15) { if (geste.tourne) virer(cam.a + da); geste.tourne = 1; geste.a = an; } // un pincement un peu de travers ne tourne pas la vue
    placerCam(0); const q = sol(mx, my); cam.x += p[0] - q[0]; cam.z += p[1] - q[1]; placerCam(0); geste.mx = mx; geste.my = my; return; }
  geste.cx = e.clientX; geste.cy = e.clientY; if (geste.cadre) return;
  if (!geste.bouge && H(e.clientX - geste.x, e.clientY - geste.y) < 10) return; geste.bouge = 1; clearTimeout(geste.long);
  if (geste.front) { geste.fin = sol(e.clientX, e.clientY); return; }
  if (geste.u && !geste.u.fixe) { geste.trace = 1; if (geste.tenu) choisis.add(geste.u); suivre(e.clientX, e.clientY); return; }
  const p = sol(e.clientX, e.clientY), q = sol(geste.x, geste.y), t = performance.now(), dt = Math.max(8, t - geste.t) / 1000; cam.x += q[0] - p[0]; cam.z += q[1] - p[1]; vx = mix(vx, (q[0] - p[0]) / dt, .5); vz = mix(vz, (q[1] - p[1]) / dt, .5); geste.x = e.clientX; geste.y = e.clientY; geste.t = t;
});
const virer = a => { cam.a = Math.atan2(Math.sin(a), Math.cos(a)); $('rose').style.transform = `rotate(${cam.a}rad)`; };
// Boussole : la couronne tourne la vue (un toucher remet le nord en haut), la boule du centre la déplace
let manche = null; { const C = $('cap'), ou = e => { const r = C.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; }, rond = (x, y) => { $('boule').style.transform = `translate(${x}px,${y}px)`; };
  const fin_ = e => { if (!manche) return; if (e.type === 'pointerup' && !manche.bouge && !manche.boule) manche = { nord: 1 }; else manche = null; rond(0, 0); };
  C.onpointerdown = e => { try { C.setPointerCapture(e.pointerId); } catch { } const [x, y] = ou(e); cam.souple = 0; vx = vz = 0; manche = { boule: H(x, y) < 25, a: Math.atan2(y, x), x: 0, y: 0 }; };
  C.onpointermove = e => { if (!manche || manche.nord) return; const [x, y] = ou(e); if (manche.boule) { const k = Math.min(1, 24 / (H(x, y) || 1)); manche.x = x * k / 24; manche.y = y * k / 24; rond(x * k, y * k); return; } const a = Math.atan2(y, x), d = Math.atan2(Math.sin(a - manche.a), Math.cos(a - manche.a)); if (!manche.bouge && Math.abs(d) < .06) return; manche.bouge = 1; manche.a = a; virer(cam.a + d); };
  C.onpointerup = C.onpointercancel = fin_; C.onkeydown = e => { const k = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (k) virer(cam.a + k); else if (e.key === 'Home') manche = { nord: 1 }; }; }
function guider(dt) { // boussole, défilement au bord pendant le tracé, puis inertie de la caméra
  if (manche?.nord) { virer(cam.a * Math.exp(-dt * 9)); if (Math.abs(cam.a) < .01) { virer(0); manche = null; } } else if (manche?.boule) glisser(manche.x * cam.cw * .8 * dt, manche.y * cam.cw * .8 * dt);
  if (geste?.trace) { const m = 46, { cx, cy } = geste, x = cx < m ? cx - m : cx > LW - m ? cx - LW + m : 0, y = cy < m + 30 ? cy - m - 30 : cy > LH - 90 ? Math.min(cy - LH + 90, m) : 0; if (x || y) { glisser(x / m * cam.cw * .55 * dt, y / m * cam.cw * .8 * dt); placerCam(0); suivre(cx, cy); } }
  else if (!doigts.size && H(vx, vz) > 1) { cam.x += vx * dt; cam.z += vz * dt; const k = Math.exp(-dt * 5); vx *= k; vz *= k; }
}
const lacher = e => {
  if (!doigts.delete(e.pointerId) || !geste) return; const g = geste; clearTimeout(g.long); if (g.vue) { if (!doigts.size) geste = null; return; } geste = null; if (e.type === 'pointercancel') return; if (!cible && !visee && !g.front && performance.now() - g.t > LONG) tenir(g); // minuteur en retard si l'image rame
  if (g.cadre) { const [x, X] = [g.x0, g.cx].sort((a, b) => a - b), [y, Y] = [g.y0, g.cy].sort((a, b) => a - b); if (X - x > 12 || Y - y > 12) choisir(camp(0).filter(u => { const p = ecran(u.x, u.z); return vif(u) && p[0] > x && p[0] < X && p[1] > y && p[1] < Y; })); return; }
  if (g.front && g.bouge) { if (H(g.fin[0] - g.p[0], g.fin[1] - g.p[1]) > 6) deployer(actifs(), g.p, g.fin); return; }
  if (g.trace) { if (!g.annule) { const L = groupe(g.u); if (!choisis.has(g.u)) choisir([g.u]); donner(L, lisser([...g.P, g.fin]), g.ennemi); } return; } if (g.bouge) { if (performance.now() - g.t > 60) vx = vz = 0; return; } if (g.tenu) return;
  if (cible) { bombarder(...g.p); cible = false; majUI(); return; }
  const net = murs.length && murs.G && actifs().length && sousMur(...g.p, 9); if (net && !cible && surMur(actifs(), net)) return; // mur touché en plein : il passe avant la troupe juste derrière
  if (visee) { const v = sous(...g.p, 1, 34); if (v) viser(v); else if (!(murs.length && sousMur(...g.p, 26) && surMur(actifs(), sousMur(...g.p, 26)))) dire('Touchez une troupe ou un mur ennemi.', 2); return; }
  const L = actifs(), v = sous(...g.p, 1), u = g.u || (L.length ? null : sous(...g.p, 0, 24));
  if (v && (!u || L.length)) { etiq(v, 3.5); if (L.length && L.every(u => u.k === 'art')) viser(v); else if (L.length) { const dbl = minuteur.v === v && g.t - minuteur.t < 380; minuteur = { v, t: g.t }; marcher(L, [v.x, v.z], v, dbl); } return; }
  if (u) { const dbl = minuteur.u === u && g.t - minuteur.t < 380; minuteur = { u, t: g.t }; if (dbl) choisirCorps(u.corps, false); else choisir(choisis.has(u) && L.length === 1 ? [] : [u]); return; }
  if (L.length && murs.length) { const m = sousMur(...g.p); if (m && surMur(L, m)) return; }
  if (L.length && L.every(u => u.fixe)) { dire('Les canons du rempart ne bougent pas. Touchez une cible.', 2); return; }
  if (L.length) { const dbl = minuteur.sol && g.t - minuteur.t < 380 && H(g.x - minuteur.x, g.y - minuteur.y) < 30; minuteur = { sol: 1, t: g.t, x: g.x, y: g.y }; marcher(L, g.p, null, dbl); }
};
vue.addEventListener('contextmenu', e => e.preventDefault());
vue.addEventListener('pointerup', lacher); vue.addEventListener('pointercancel', lacher);
vue.addEventListener('wheel', e => { e.preventDefault(); if (attract) return; cam.souple = 0; const p = sol(e.clientX, e.clientY); zoomer(cam.cw * Math.exp(e.deltaY * .0012)); placerCam(0); const q = sol(e.clientX, e.clientY); cam.x += p[0] - q[0]; cam.z += p[1] - q[1]; }, { passive: false });
addEventListener('keydown', e => { if (attract || fini || !B) return; if (e.key === ' ' && e.target === document.body) { e.preventDefault(); (T ? $('pause') : $('go')).click(); } if (e.key === 'Escape') { cible = false; choisir([]); } });
function lisser(P) { for (let k = 0; k < 3; k++) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p); return P; }
// Le groupe garde son dispositif : chaque régiment suit le tracé, décalé de sa place par rapport au départ
function arrivees(L, P) { const [a, b] = [P[0], P.at(-1)], av = P.at(-Math.min(4, P.length)), cap_ = Math.atan2(b[0] - av[0], -(b[1] - av[1])); return L.map(u => ({ u, x: borne(u.x + b[0] - a[0], -172, 172), z: borne(u.z + b[1] - a[1], -195, 180), yaw: cap_ })); }
function donner(L, P, v) {
  const F = arrivees(L, P), E1 = camp(1).filter(vif);
  F.forEach(({ u, x, z }) => { if (v && u.k === 'art') { u.auto = false; route(u, v.x, v.z, v); return; } const dx = u.x - P[0][0], dz = u.z - P[0][1], b = v && (L.length === 1 ? v : E1.reduce((m, o) => H(o.x - x, o.z - z) < H(m.x - x, m.z - z) ? o : m, v)); u.auto = false; ordre(u, [[u.x, u.z], ...P.slice(1, -1).map(p => [borne(p[0] + dx, -172, 172), borne(p[1] + dz, -195, 180)]), [x, z]], b, !!b && monte(u)); u.trace = true; if (murs.length && u.chemin.some((p, i) => coupe(...(i ? u.chemin[i - 1] : [u.x, u.z]), ...p, u))) route(u, x, z, b, !!b && (monte(u) || aPied(u) && !!course)); const t = !b && aPied(u) && sousToit(x, z); if (t && libre(t)) u.entrer = t; u.recul = !b && u.e && u.g < 14 && ecartAngle(cap(u, u.e), Math.atan2(x - u.x, -(z - u.z))) > 1.6 ? 1 : 0; });
  ordres = ordres.filter(o => o.s || !o.L || !o.L.some(u => L.includes(u))); fleche(P, 0, 5); Object.assign(ordres.at(-1), { L, F: v ? null : F }); if (!B.appris) { B.appris = 1; dire('Ordre transmis.', 1); } majUI();
}
// Toucher : chaque régiment trouve seul son chemin. Deux fois : au pas de course.
function marcher(L, [x, z], v, course) {
  for (const u of L) if (u.fixe && v) ordre(u, null, v); L = L.filter(u => !u.fixe); if (!L.length) return;
  const t = !v && sousToit(x, z), e = t && L.filter(u => aPied(u) && u.dans !== t).sort((a, b) => H(a.x - t.x, a.z - t.z) - H(b.x - t.x, b.z - t.z))[0]; // toit touché : le plus proche s'y abrite
  if (e) { if (libre(t)) { e.auto = false; occuper(e, t); e.course = !!course; if (L.length === 1) { montrer(L, null); return; } L = L.filter(u => u !== e); } else dire(t.pv > 0 ? t.feu ? 'Ce bâtiment brûle !' : 'Ce bâtiment est déjà occupé.' : 'Ce n’est plus qu’une ruine.', 1); }
  const m = milieu(L), E1 = camp(1).filter(vif), F = L.map(u => ({ u, x: borne(x + (L.length > 1 ? u.x - m[0] : 0), -172, 172), z: borne(z + (L.length > 1 ? u.z - m[1] : 0), -195, 180) }));
  for (const f of F) { const { u } = f, b = v && (L.length === 1 ? v : E1.reduce((a, o) => H(o.x - f.x, o.z - f.z) < H(a.x - f.x, a.z - f.z) ? o : a, v)); u.auto = false; const pres = u.e && u.g < 14 && ecartAngle(cap(u, u.e), Math.atan2(f.x - u.x, -(f.z - u.z))) > 1.6; b ? route(u, b.x, b.z, b, monte(u)) : route(u, f.x, f.z); u.recul = !b && pres ? 1 : 0; u.course = !!course; const P = u.chemin; f.yaw = P.length > 1 ? Math.atan2(P.at(-1)[0] - P.at(-2)[0], -(P.at(-1)[1] - P.at(-2)[1])) : Math.atan2(f.x - u.x, -(f.z - u.z)); }
  montrer(L, v ? null : F); if (course) dire(v ? 'À la baïonnette !' : 'Au pas de course !', 1);
}
function montrer(L, F) { ordres = ordres.filter(o => o.s || !o.L || !o.L.some(u => L.includes(u))); const m = milieu(L), g = L.reduce((a, b) => H(a.x - m[0], a.z - m[1]) < H(b.x - m[0], b.z - m[1]) ? a : b); L.forEach(u => { if (u.chemin) ordres.push({ P: courbe([[u.x, u.z], ...u.chemin], 6), s: 0, t: 4, t0: 4, L: [u], fin_: u !== g, F: F && F.filter(f => f.u === u) }); }); majUI(); }
// Tirer une ligne au sol : elle devient le front. On tire de la gauche vers la droite des troupes.
function front(L, A, Z) {
  const D = H(Z[0] - A[0], Z[1] - A[1]) || 1, tx = (Z[0] - A[0]) / D, tz = (Z[1] - A[1]) / D, yaw = Math.atan2(tz, tx), fx = Math.sin(yaw), fz = -Math.cos(yaw), F = []; let recul = 0;
  for (const G of [L.filter(u => u.k !== 'art' && !monte(u)), L.filter(u => u.k === 'art'), L.filter(monte)]) { if (!G.length) continue; G.sort((a, b) => (a.x - b.x) * tx + (a.z - b.z) * tz);
    const art = G[0].k === 'art', sx = monte(G[0]) ? 2.1 : FILE, mini = Math.max(...G.map(u => art ? u.canons.length * 6 : Math.ceil(u.m.length / 8) * sx)) + 3, par = borne(Math.floor((D + 3) / mini), 1, G.length);
    for (let i = 0; i < G.length; i += par) { const R0 = G.slice(i, i + par), l = D / R0.length; let prof = 0; R0.forEach((u, j) => { const n = u.m.length, c = files(u, n, Math.max(mini - 3, l - 3)), hw = art ? u.hw : c * sx / 2, hd = art ? 3 : Math.ceil(n / c) * (monte(u) ? 4 : RANG) / 2, t = l * (j + .5), r0 = recul + hd; prof = Math.max(prof, hd * 2); F.push({ u, yaw, hw, hd, larg: art ? 0 : c * sx, x: borne(A[0] + tx * t - fx * r0, -172, 172), z: borne(A[1] + tz * t - fz * r0, -195, 180) }); }); recul += prof + 7; } }
  return F;
}
function deployer(L, A, Z) { L = L.filter(u => !u.fixe); if (!L.length) return; const F = front(L, A, Z); for (const f of F) { const u = f.u; u.auto = false; if (u.k !== 'art') { u.form = 'ligne'; u.larg = f.larg; serrer(u); } route(u, f.x, f.z); u.face = f.yaw; } montrer(L, F); dire('Déploiement en ligne.'); }
const ARMES = { inf: 'Infanterie', gre: 'Grenadiers', gar: 'Garde', chs: 'Chasseurs', cav: 'Cavalerie', cui: 'Cavalerie', art: 'Artillerie' }, arme = u => ARMES[u.k];
function choisirCorps(c, centre = true, cle = u => u.corps) { const L = camp(0).filter(u => (!c || cle(u) === c) && vif(u)); choisir(L); if (L.length && centre && c) { const [x, z] = milieu(L); Object.assign(cam, { souple: 4, x, z: z - 8 }); } }
function aller(u) { Object.assign(cam, { souple: 4, x: u.x, z: u.z }); if (!u.s && vif(u)) choisir([u]); else etiq(u, 3); }

// ---------- Interface ----------
const IC = { abri: '<path d="M2 10 12 2l10 8M5 9v8h14V9M10 17v-5h4v5"/>', ligne: '<path d="M2 6h20M2 11h20" stroke-dasharray="3 2.6" stroke-width="3" stroke-linecap="butt"/>', colonne: '<path d="M8 2h8M8 7h8M8 12h8M8 17h8" stroke-dasharray="3 2.5" stroke-width="3" stroke-linecap="butt"/>', carre: '<path d="M5 2h14v14H5z" stroke-width="3" stroke-dasharray="3 1.66"/>', charge: '<path d="M4 15 19 3M12 3h7v7"/>', mixte: '<circle cx="7" cy="9" r="4" fill="currentColor"/><path d="M15 5h.1M19 8h.1M15 12h.1M20 13h.1" stroke-width="3"/>', boulet: '<circle cx="12" cy="9" r="6" fill="currentColor"/>', mitraille: '<path d="M5 9h.1M10 5h.1M10 13h.1M15 9h.1M15 2h.1M15 16h.1M20 5h.1M20 13h.1" stroke-width="3.4"/>', pieux: '<path d="M3 16 8 3M9 16 14 3M15 16 20 3"/>', viser: '<circle cx="12" cy="9" r="6"/><path d="M12 1v5M12 12v5M4 9h5M15 9h5"/>', echelles: '<path d="M8 2v15M16 2v15M8 5h8M8 9.5h8M8 14h8"/>', reparer: '<path d="M3 15h18M3 9h18M3 3h18M8 3v6M15 9v6M3 3v12M21 3v12"/>', halte: '<path d="M6 4h12v11H6z" fill="currentColor"/>', deployer: '<path d="M3 15h18M3 15v-4M21 15v-4M12 11V3M8 6l4-4 4 4"/>', repli: '<path d="M12 2v13M6 9l6 6 6-6"/>', auto: '<path d="M12 2l3 5 6 1-4 4 1 5-6-2-6 2 1-5-4-4 6-1z"/>' };
const MUN = { mixte: undefined, boulet: 'boulet', mitraille: 'mitraille' };
const ORD = [[['mixte', 'Au mieux'], ['boulet', 'Boulet'], ['mitraille', 'Mitraille'], ['ligne', 'Ligne'], ['colonne', 'Colonne'], ['carre', 'Carré'], ['abri', 'S’abriter'], ['pieux', 'Pieux'], ['echelles', 'Échelles'], ['reparer', 'Réparer']], [['viser', 'Viser'], ['charge', 'Charger'], ['halte', 'Halte'], ['repli', 'Repli'], ['deployer', 'Déployer'], ['auto', 'Auto']]];
$('ordres').innerHTML = ORD.map(R0 => `<div>${R0.map(([k, n]) => `<button data-o="${k}"><svg width="24" height="19">${IC[k]}</svg><span>${n}</span></button>`).join('')}</div>`).join('');
$('droite').innerHTML = [['canon', 'Bombarder', '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'], ['ralli', 'Rallier', '<path d="M6 22V3M6 4h13l-4 4 4 4H6"/>'], ['reserve', 'Réserve', '<path d="M12 21V4M5 11l7-7 7 7"/>']].map(([k, n, s]) => `<button data-a="${k}" aria-label="${n}"><b>${n}</b><span><svg width="24" height="24">${s}</svg></span><em></em></button>`).join('');
$('ordres').onclick = e => { const k = e.target.closest('button')?.dataset.o, L = actifs(); if (!k) return; if (k === 'deployer') { empire = !empire; try { localStorage.setItem('batailles.empire', empire ? '1' : '0'); } catch { } if (empire) dire('Tirez une ligne au sol, elle devient le front.', 2); majUI(); return; } if (k === 'viser') { visee = !visee; if (visee) dire('Touchez la troupe à viser.', 2); majUI(); return; } if (k === 'echelles') { const P = L.filter(aPied), c = milieu(P), m = murs.filter(m => m.pv > 0 && !m.porte).sort((a, b) => H(a.x - c[0], a.z - c[1]) - H(b.x - c[0], b.z - c[1]))[0]; if (m) surMur(P, m); return; }
  if (k === 'abri') { const P = L.filter(aPied), S = P.every(u => u.dans); let n = 0; for (const u of P) { if (S) evacuer(u); else if (!u.dans) { const b = refuge(u); if (!b) continue; occuper(u, b); n++; } u.auto = false; } if (!S) { dire(n ? n > 1 ? 'Ils courent s’abriter.' : 'Il court s’abriter.' : 'Aucun bâtiment libre à proximité.', 2); if (n) { montrer(P.filter(u => u.entrer), null); return; } } majUI(); return; }
  if (k === 'reparer') { const P = L.filter(aPied), c = milieu(P), m = murs.filter(abime).sort((a, b) => (a.pv > 0) - (b.pv > 0) || H(a.x - c[0], a.z - c[1]) - H(b.x - c[0], b.z - c[1]))[0]; if (m) surMur(P, m); return; }
  if (k in MUN) { for (const u of L) if (u.k === 'art') { u.mun = MUN[k]; u.bouge = 1; } if (k === 'mitraille') dire('Mitraille : terrible, mais de près seulement.', 2); majUI(); return; } const au = k === 'auto' && !L.every(u => u.auto); for (const u of L) {
  if (k === 'auto') { u.auto = au; if (au) { ordre(u, null); u.hx = u.x; u.hz = u.z; u.des = T; if (u.role === 'res') u.role = 'att'; } continue; } u.auto = false;
  if (k === 'pieux') { planter(u); continue; } if (k === 'halte') ordre(u, null); else if (k === 'repli') repli(u); else if (k === 'charge') { const b = u.but || camp(1).filter(vif).reduce((m, v) => !m || ecart(u, v) < ecart(u, m) ? v : m, null); if (b && u.k !== 'art') { route(u, b.x, b.z, b, true); fleche(courbe([[u.x, u.z], ...u.chemin], 6), 0, 3); } } else { if (k === 'carre') ordre(u, null); if (k === 'ligne' && u.larg) { u.larg = 0; serrer(u); } former(u, k); } }
  if (k === 'charge') dire('À la baïonnette ! En avant !'); if (au) dire('Le général prend l’initiative.', 1); majUI(); };
$('droite').onclick = e => { const k = e.target.closest('button')?.dataset.a; if (!k) return; if (k === 'canon') { cible = !cible; if (cible) dire('Touchez la zone à bombarder.', 2); } if (k === 'ralli') rallier(); if (k === 'reserve') renforcer(); majUI(); };
$('corps').onclick = e => { const b = e.target.closest('button'); if (b) choisirCorps(b.dataset.c, true, arme); };
$('fermer').onclick = () => choisir([]); $('dit').onclick = () => { if (ditU) aller(ditU); };
function majUI() {
  if (!B || attract) return; const L = actifs(), c0 = camp(0), cs = [...new Set(Object.values(ARMES))].filter(a => c0.some(u => vif(u) && arme(u) === a)), mn = B.h0 + (B.h1 - B.h0) * T / B.duree | 0, J = $('jeu').classList; J.toggle('plan', !T); J.toggle('arret', enPause && T > 0);
  $('heure').textContent = `${mn / 60 | 0} h ${String(mn % 60).padStart(2, '0')}`; for (const s of [0, 1]) $('m' + s).style.width = (stats.moral?.[s] ?? 1) * 100 + '%';
  const sig = B.id + cs.join(); if ($('corps').dataset.s !== sig) { $('corps').dataset.s = sig; $('corps').innerHTML = (cs.length > 1 ? '<button data-c="">Tous</button>' : '') + cs.map(c => `<button data-c="${c}">${c}<p class="barre"><s></s><i></i></p></button>`).join(''); }
  for (const b of $('corps').children) if (b.dataset.c) { const U0 = c0.filter(u => arme(u) === b.dataset.c); const w = U0.filter(vif).reduce((a, u) => a + u.m.length, 0) / U0.reduce((a, u) => a + u.n0, 0) * 100 + '%'; for (const e of b.lastChild.children) e.style.width = w; }
  $('corps').classList.toggle('cache', L.length > 0); $('panneau').classList.toggle('cache', !L.length);
  if (L.length) { const u = L[0], mo = L.reduce((a, v) => a + v.moral, 0) / L.length, art = L.every(v => v.k === 'art'), cv = L.every(v => monte(v) || v.k === 'art'), un = new Set(L.map(arme)).size === 1;
    $('qui').textContent = (un ? arme(u) : 'Groupe') + (L.length > 1 ? `, ${L.length} unités` : ''); const nh = L.reduce((a, v) => a + v.m.length, 0), n0 = L.reduce((a, v) => a + v.n0, 0), sig2 = L.map(v => unites.indexOf(v)).join(); $('effectif').textContent = `${(nh * 20).toLocaleString('fr')} / ${(n0 * 20).toLocaleString('fr')} h`; const j = $('fmoral').firstChild, f = $('force'); f.classList.toggle('net', f.dataset.s !== sig2); f.dataset.s = sig2; for (const e of f.children) e.style.width = nh / n0 * 100 + '%'; j.style.width = mo + '%'; j.style.background = mo < 45 ? '#ff8a5c' : '';
    const sap = L.filter(v => v.T.px), reste = Math.max(0, ...sap.map(v => v.px)), menace = L.some(v => !monte(v) && v.k !== 'art' && v.form !== 'carre' && camp(1).some(e => vif(e) && monte(e) && ecart(v, e) < 55));
    for (const b of $('ordres').querySelectorAll('button')) { const k = b.dataset.o, fixes = L.every(v => v.fixe); b.classList.toggle('on', k === 'auto' ? L.every(v => v.auto) : k in MUN ? L.every(v => v.mun === MUN[k]) : k === 'echelles' ? L.some(v => v.assaut) : k === 'reparer' ? L.some(v => v.repare) : k === 'viser' ? visee : k === 'deployer' ? empire : k === 'abri' ? L.some(v => v.entrer) : k === 'pieux' ? sap.some(v => v.chantier) : L.every(v => v.form === k)); b.classList.toggle('cache', k === 'viser' || k in MUN ? !art : k === 'echelles' ? !(murs.G && L.some(aPied)) : k === 'reparer' ? !(murs.length && !murs.G && L.some(aPied)) 
      : k === 'abri' ? !L.some(v => v.dans || v.entrer || aPied(v) && refuge(v)) : k === 'pieux' ? !sap.length : art && !/halte|repli|deployer/.test(k) || cv && k === 'carre'); if (fixes && /repli|deployer/.test(k)) b.classList.add('cache'); b.classList.toggle('alerte', k === 'carre' && menace); if (k === 'reparer') b.disabled = !murs.some(abime); if (k === 'charge') b.lastChild.textContent = L.every(aPied) ? 'Baïonnette' : 'Charger'; if (k === 'abri') b.lastChild.textContent = L.filter(aPied).every(v => v.dans) ? 'Sortir' : 'S’abriter'; if (k === 'pieux') { b.disabled = !reste; b.lastChild.textContent = `Pieux ${reste}`; } }
    if (art && u !== dernierArt && !visee) dire('Touchez un ennemi pour le viser.'); dernierArt = art ? u : null; }
  for (const b of $('droite').children) { const k = b.dataset.a; b.classList.toggle('cache', !pouv[k]); b.classList.toggle('on', k === 'canon' && !!cible); b.querySelector('em').textContent = pouv[k]; }
  $('ip').setAttribute('d', enPause ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14');
}
let dernierArt = null, file = [], ditT = 0, ditU = null;
function dire(t, prio = 0, u = null) { if (attract || fini) return; if (prio < 2 && file.length || !prio && ditT > 0) return; if (prio === 2) file = file.filter(f => f.p === 2); file.push({ t, p: prio, u }); if (ditT > 1.2 && prio && !ditU) ditT = 1.2; }
function soustitre(dt) { const d = $('dit'); ditT -= dt; if (ditT <= 0 && file.length) { const f = file.shift(); ditU = f.u; d.textContent = f.t; d.classList.toggle('lien', !!f.u); d.style.visibility = 'visible'; d.style.opacity = 1; ditT = 1.8 + f.t.length * .045; } else if (ditT < .3) { d.style.opacity = 0; if (ditT < 0) { d.style.visibility = 'hidden'; ditU = null; } } }

// ---------- Son synthétisé ----------
let AC = null, muet = false, tampon, dernier = {};
function audio() { if (AC) { AC.resume(); return; } try { AC = new AudioContext(); tampon = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = tampon.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; } catch { AC = null; } }
function bruitage(k, v) { if (!AC || muet || attract) return; const t = AC.currentTime; if (t - (dernier[k] || 0) < (k === 'canon' ? .09 : .13)) return; dernier[k] = t; const f = AC.createBiquadFilter(), g = AC.createGain(); f.connect(g).connect(AC.destination); f.type = k === 'fer' ? 'highpass' : 'lowpass'; f.frequency.value = k === 'canon' ? 190 : k === 'feu' ? 1900 : 3800; const n = k === 'feu' ? 7 : 1, L = k === 'canon' ? 1.1 : .09; for (let i = 0; i < n; i++) { const s = AC.createBufferSource(); s.buffer = tampon; s.connect(f); s.start(t + i * (.03 + rnd() * .05), rnd() * .5, L); } g.gain.setValueAtTime(v * (.6 + 40 / (40 + cam.cw)), t); g.gain.exponentialRampToValueAtTime(.0005, t + L + n * .06); }

// ---------- Déroulé ----------
function charger(id, demo) {
  B = BATAILLES[id]; B.id = id; attract = demo; for (const k in TR) TR[k].vide(); FX.vide(); traces.vider(); unites = []; ordres = []; marques = []; mourants = []; file = []; ditT = 0; choisis = new Set; T = 0; fini = false; cible = false; stats = [{ n0: 0, pertes: 0 }, { n0: 0, pertes: 0 }]; salves = []; vols = []; blesses = []; pertes = []; pieux = []; visee = false; B.gren = 0; pouv = { canon: 3, ralli: 2, reserve: 1, tirs: [] }; reserves = B.reserve;
  if (charger.decor !== B) { construireDecor(B); charger.decor = B; } scene.background.set(B.automne ? 0x6b6f6c : 0x7b8288); U.uFog.value.set(B.automne ? 0x555c50 : 0x5d6a66);
  murs = []; echLibres = []; batir(); carteCouts(); U.uPv.value.fill(0); for (const b of batis) { b.pv = b.pv0; b.occ = null; b.feu = 0; } objs = B.objectifs.map(([n, x, z, r, c], i) => ({ n, x, z, r, camp: c, camp0: c, p: 0, cle: n === 'Mont-Saint-Jean' })); script = B.script.map(e => [...e]); B.unites.forEach(creer); enPause = !demo; rapide = 1; $('vit').textContent = '×1'; geste = null; doigts.clear(); vx = vz = 0;
  for (let i = 0; i < (B.automne ? 16 : 7); i++) FX.add((rnd() - .5) * 320, 9, -60 - rnd() * 130, 60 + rnd() * 40, 1.2, 60 + rnd() * 50, .74, .76, .74, .17, { vx: 1.2, vy: 0 }); // brume matinale
  const [x, z] = demo ? B.menu : B.depart; Object.assign(cam, { x, z, cx: x, cz: z, cw: cam.base }); virer(0); manche = null; figurines(.02);
  if (!demo) { dire(B.script[0][1], 2); script[0].fait = 1; $('sur1').textContent = B.sur; $('nom').textContent = B.nom; $('date').textContent = B.date; for (const s of [0, 1]) $('n' + s).textContent = B.camps[s]; $('m1').style.background = B.accent; majUI(); }
}
function jouer(id) { audio(); $('jeu').classList.toggle('regard', regard); charger(id, false); $('acc').classList.add('cache'); $('fin').classList.add('cache'); $('jeu').classList.remove('cache'); }
function menu() { $('jeu').classList.add('cache'); $('fin').classList.add('cache'); $('acc').classList.remove('cache'); charger(B?.id || 'auerstedt', true); }
function fin(ok, txt) { fini = true; geste = null; choisis.clear(); if (attract) { setTimeout(() => attract && charger(B.id, true), 4000); return; } setTimeout(() => { const k = (s) => (stats[1 - s].pertes * 20).toLocaleString('fr'); $('fin').innerHTML = `<small>${B.nom}</small><h2>${regard ? 'Victoire : ' + B.camps[ok ? 0 : 1] : ok ? 'Victoire' : 'Défaite'}</h2><div class="filet"><i></i></div><p>${txt || B.texte[ok ? 0 : 1]}</p><table><tr><th></th><th>Pertes</th></tr><tr><th>${B.camps[0]}</th><td>${k(0)}</td></tr><tr><th>${B.camps[1]}</th><td>${k(1)}</td></tr></table><button id="re">Rejouer</button>${B.graine ? '<button id="ne">Nouvelle carte</button>' : ''}<button id="me">Choisir une autre bataille</button>`; $('fin').classList.remove('cache'); $('jeu').classList.add('cache'); $('re').onclick = () => jouer(B.id); if (B.graine) $('ne').onclick = tirer; $('me').onclick = menu; }, 3200); }
$('go').onclick = () => { audio(); enPause = false; T = .001; majUI(); }; $('pause').onclick = () => { enPause = !enPause; if (!enPause && !T) T = .001; majUI(); };
$('vit').onclick = () => { rapide = { 1: 2, 2: 4, 4: 1 }[rapide]; $('vit').textContent = '×' + rapide; }; $('menu').onclick = menu; $('son').onclick = () => { muet = !muet; $('son').textContent = muet ? 'Remettre le son' : 'Couper le son'; }; $('baide').onclick = () => $('aide').classList.remove('cache'); $('faide').onclick = () => $('aide').classList.add('cache');
const tirer = () => { BATAILLES.hasard = hasard(); if (regard) BATAILLES.hasard.qualite = [.8, 1]; /* mesuré : les Français gagnent une à deux fois sur trois */ jouer('hasard'); };
$('choix').innerHTML = '<div id="mode" role="group" aria-label="Qui commande ?"><button data-r="" aria-pressed="true">Je commande</button><button data-r="1" aria-pressed="false">Les IA s’affrontent</button></div>' + Object.entries(BATAILLES).map(([k, b]) => `<button data-b="${k}"><b>${b.nom}</b><span>${b.date}. ${b.accroche}</span></button>`).join('') + '<button data-b="hasard"><b>Carte au hasard</b><span>Terrain, armées et mission inédits à chaque partie.</span></button>';
$('choix').onclick = e => { const { b: k, r } = e.target.closest('button')?.dataset || {}; if (r != null) { regard = !!r; for (const o of $('mode').children) o.setAttribute('aria-pressed', o.dataset.r === r); } if (k) k === 'hasard' ? tirer() : jouer(k); };
let t0 = 0, tui = 0;
function image(t) {
  const dt = Math.min(.05, (t - t0) / 1000 || .016); t0 = t; U.uT.value = t / 1000;
  const lent = geste?.trace || geste?.cadre || geste?.front && geste.bouge, n = attract || lent ? 1 : rapide, d = lent ? dt * .25 : dt; // le temps ralentit pendant qu'on donne un ordre
  if (!enPause) { for (let i = 0; i < n; i++) { pas(d); FX.pas(d); } figurines(d * n); } else figurines(dt);
  guider(dt);
  if (attract) { cam.x = B.menu[0] + Math.sin(t / 9000) * 18; }
  placerCam(dt); const L = []; for (const u of unites) if (!u.parti && !u.fuite && u.d && u.k !== 'art') { const c = Math.cos(u.yaw), s = Math.sin(u.yaw); L.push(u.dans ? [u.d, u.x, u.z, 0, u.dans.h - 1] : [u.d, ...dehors(u.x + u.hd * .4 * s, u.z - u.hd * .4 * c, .5)]); } if (murs.length) L.push([objs[0].camp ? 'pr' : 'fr15', ...FORT.mat, 2]); majDrapeaux(L, 1.35);
  FX.envoi(vols); traces.envoi(); R.render(scene, cam3); calque(dt); soustitre(dt); if (t - tui > 250) { tui = t; majUI(); } requestAnimationFrame(image);
}
charger('auerstedt', true); requestAnimationFrame(image);
