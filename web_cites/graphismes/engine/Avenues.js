// ─────────────────────────────────────────────────────────────
//  Les routes en style 'avenues' (Roads.setStyle), dessinées d'après la maquette voies.html, pour n'importe quel réseau :
//  - une case où passe un tram : une avenue, le tram au milieu sur sa pelouse (deux voies) ; une case élargie par le jeu (cell.avenue) : la même, un terre-plein planté d'arbres au milieu ; sinon une rue plus étroite ;
//  - une rue piétonne (cell.pieton) : des pavés d'un bord à l'autre, des terrasses, des arbres et une fontaine au bout ; pas de voiture ;
//  - une rue avec sa piste cyclable (cell.cyclable) : de chaque côté, entre la chaussée et le trottoir, une bande rouge et ses vélos peints, des vélos garés ; elle s'efface vers une rue qui n'en a pas ;
//  - virages en courbe, ronds-points aux carrefours, placette au bout d'une route, une rue vers chaque quartier voisin ;
//  - marches du terrain en rampe, ponts sur les fleuves ;
//  - la route et le train sur les mêmes cases : chacun de son côté ; s'ils se croisent, un passage à niveau (Passages : feux, barrières).
//  tracerAvenues(roads) remplit roads.traces (case → tracé, lu aussi par Liaisons, Vehicles et Rails) et dessine ; trajet(roads, c, a, b) : le
//  chemin d'une voiture dans la case c, de sa voisine a à sa voisine b, déjà dans sa file.
//  Un tracé : des points [x, z, y (la hauteur du sol porté), sol (celle du terrain dessous), f (de 1 : l'avenue entière, à 0 : une simple rue), p (la largeur de la piste cyclable de chaque côté, rien : 0)].
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo, STYLE } from './models.js';
import { quartierVoisin, demiLargeurRoute, BORDURE_ROUTE } from './Buildings.js';
import { routeLiee } from './hex.js';
import { SAISON, compacter, surfaceMaterial, parSecteurs } from './shared.js';
import { makeRng } from './noise.js';

const R3 = Math.sqrt(3) / 2, SIX = Math.PI / 3;
export const TRAM = 0.028; // (l'écart des deux voies du tram à l'axe)
const PLAT = 0.058, VOIE = 0.042, BORD = 0.006, TROT = 0.032, DEMI = PLAT + BORD + VOIE, ETROIT = 0.044, ROND = 0.27, PLACE = 0.12, PONT = 0.075, FLANE = 0.15, PISTE = 0.023; // (FLANE : la demi-largeur d'une rue piétonne)  (la case a un rayon de 1)
const Y1 = 0.014, Y0 = Y1 - 0.0025, Y2 = Y1 + 0.0045; // la chaussée (celle des raccords des quartiers), le trottoir dessous, la pelouse du tram
export const YTRAM = Y2 + 0.002 - 0.0081; // (la hauteur de la voie du tram, telle que ses rails, Rails.dessiner, affleurent la pelouse)
const CHAUSSEE = 0x807b76, TROTTOIR = 0xe9e4d8, LIGNE = 0xf2c84a, BLANC = 0xf4f2ea, PELOUSE = [0x8f9a62, 0x84bd4c, 0x7cb04a, 0x97a04a] /* hiver, printemps, été, automne */, PAVE = 0xc9bba4, DALLE = 0xe6d8c0, RAIL = 0xd8dce4, FEUILLES = [0x9a8a5a, 0x7ab84e, 0x5f9e3a, 0xd08a3a], ROUGE = 0xd8433a, SOMBRE = 0x4a4654, PIERRE = 0xd5cbb8, BOIS = 0x8a5e3c, CYCLE = 0xc4604a;

const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), mix = (a, b, t) => a + (b - a) * t, doux = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const n6 = (k) => [Math.cos(k * SIX), Math.sin(k * SIX)], lien = (a, b) => (a.i < b.i ? a.i + '-' + b.i : b.i + '-' + a.i), cote = (c, v) => c.n.indexOf(v);
const cotes = (P) => P.map((p, i) => { const q = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 1)], l = long(q, r) || 1; return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; }); // (vers la droite en avançant)
/** Le tracé P décalé de o (un nombre, ou une fonction de f et de p) vers la droite. */
const decale = (P, o) => { const N = cotes(P); return P.map((p, i) => { const d = o.call ? o(p[4] ?? 0, p[5] ?? 0) : o; return [p[0] + N[i][0] * d, p[1] + N[i][1] * d, p[2], p[3], p[4], p[5]]; }); };
const retour = (P) => [...P].reverse();
const lisse = (P, pas = 0.03) => { const Q = P.filter((p, i) => !i || long(p, P[i - 1]) > 0.006); if (Q.length < 2) return P; const c = new THREE.CatmullRomCurve3(Q.map(p => new THREE.Vector3(p[0], p[2], p[1])), false, 'centripetal'), n = Math.max(2, Math.ceil(c.getLength() / pas)); return c.getSpacedPoints(n).map(p => [p.x, p.z, p.y]); };
/** Où deux tracés se croisent : [{ x, z, y, r (la direction du premier), v (celle du second) }]. */
function croisements(P, Q) {
  const out = [];
  for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) {
    const a = P[i - 1], b = P[i], c = Q[j - 1], d = Q[j]; if (Math.abs(a[0] - c[0]) > 0.2 || Math.abs(a[1] - c[1]) > 0.2) continue;
    const x = b[0] - a[0], z = b[1] - a[1], u = d[0] - c[0], w = d[1] - c[1], D = x * w - z * u; if (Math.abs(D) < 1e-9) continue;
    const s = ((c[0] - a[0]) * w - (c[1] - a[1]) * u) / D, t = ((c[0] - a[0]) * z - (c[1] - a[1]) * x) / D; if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
    const l = Math.hypot(x, z), m = Math.hypot(u, w); out.push({ x: a[0] + x * s, z: a[1] + z * s, y: mix(a[2], b[2], s), r: [x / l, z / l], v: [u / m, w / m] });
  }
  return out;
}
const polyligne = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + long(P[i - 1], P[i])); return { L: s.at(-1), at(d) { d = Math.max(0, Math.min(s.at(-1), d)); let i = 1; while (i < s.length - 1 && s[i] < d) i++; const a = P[i - 1], b = P[i], l = s[i] - s[i - 1] || 1, u = (d - s[i - 1]) / l; return { x: mix(a[0], b[0], u), z: mix(a[1], b[1], u), y: mix(a[2], b[2], u), tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; } }; };

/** Ce qui change le dessin sans que les routes changent : la saison, les lignes de tram et de train (Roads le compare pour savoir s'il faut redessiner). */
export const signatureVoies = (e) => [e.rails, e.trams].map(R => (R?.lines || []).map(l => l.cells.map(c => c.i).join()).join(';')).join('|') + '|' + SAISON.v + '|' + (e.vehicles?.livrees?.cle || '');

export function tracerAvenues(roads) {
  const e = roads.e, grid = e.grid, W = demiLargeurRoute(), K = BORDURE_ROUTE, geo = new Geo(), lum = new Geo(), traces = roads.traces, passages = [], gares = [], HERBE = PELOUSE[SAISON.v], FEUILLE = FEUILLES[SAISON.v];
  // par quelles arêtes passent le tram, et le train à côté de la route : l'avenue d'un côté, le train de l'autre, à droite du train
  const trams = new Set(), ecRoute = new Map(), ecTrain = new Map(), NUL = [0, 0], fleuve = (c) => !!c.river;
  for (const l of e.trams?.lines || []) l.cells.forEach((c, i) => { if (i) trams.add(lien(l.cells[i - 1], c)); });
  for (const l of e.rails?.lines || []) l.cells.forEach((v, i) => { const c = l.cells[i - 1], k = c && lien(c, v); if (!c || !c.road || !v.road || ecTrain.has(k) || !(routeLiee(c, v) || trams.has(k))) return; const n = n6(cote(c, v)); ecRoute.set(k, [-n[1] * 0.17, n[0] * 0.17]); ecTrain.set(k, [n[1] * 0.26, -n[0] * 0.26]); });
  const parTram = (c, k) => !!c.n[k] && trams.has(lien(c, c.n[k])), hBord = (c, k) => (c.n[k]?.road || quartierVoisin(c, c.n[k]) ? Math.max(c.h, c.n[k].h) : c.h), haut = (c) => (fleuve(c) && !c.rail ? c.h + PONT : c.h);
  const auBord = (c, k, E) => { const n = n6(k), d = (c.n[k] && E.get(lien(c, c.n[k]))) || NUL; return [c.x + n[0] * R3 + d[0], c.z + n[1] * R3 + d[1]]; };
  /** De l'arête a à l'arête b de la case c : une courbe d'équerre aux deux bords, en rampe d'une hauteur à l'autre ; mou : plus elle est forte, plus on passe par le milieu. */
  function traverse(c, a, b, E, ym, mou = 0.46, n = 24) {
    const A = auBord(c, a, E), B = auBord(c, b, E), u = n6(a), v = n6(b), P = [A[0] - u[0] * mou, A[1] - u[1] * mou], Q = [B[0] - v[0] * mou, B[1] - v[1] * mou], ya = hBord(c, a), yb = hBord(c, b);
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = 1 - t, w = [q ** 3, 3 * q * q * t, 3 * q * t * t, t ** 3]; return [w[0] * A[0] + w[1] * P[0] + w[2] * Q[0] + w[3] * B[0], w[0] * A[1] + w[1] * P[1] + w[2] * Q[1] + w[3] * B[1], t < 0.5 ? mix(ya, ym, doux(t / 0.3)) : mix(yb, ym, doux(q / 0.3)), c.h, 1]; });
  }
  const branche = (c, k, r, n = 14) => { const u = n6(k), A = auBord(c, k, ecRoute), ya = hBord(c, k); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, d = mix(R3, r, t), f = 1 - doux(t * 1.4); return [c.x + u[0] * d + (A[0] - c.x - u[0] * R3) * f, c.z + u[1] * d + (A[1] - c.z - u[1] * R3) * f, mix(ya, haut(c), doux(t * 1.5)), c.h, 1]; }); };
  /** L'avenue se poursuit-elle de la case c par son côté k : le tram y passe, ou les deux cases ont été élargies ? */
  const parAvenue = (c, k) => parTram(c, k) || (!!c.avenue && !!c.n[k]?.avenue && routeLiee(c, c.n[k])), F0 = (ETROIT - W) / (DEMI - W); // (F0 : là où l'avenue n'est pas plus large qu'une rue)
  // vers un quartier, l'avenue se resserre en simple rue sur la fin : le tram y continue sur une seule voie ; vers une route pas élargie, à la largeur d'une rue
  const resserrer = (c, P, a, b) => { const L = polyligne(P).L; let s = 0; P.forEach((p, i) => { if (i) s += long(P[i - 1], p); for (const [k, d] of [[a, s], [b, L - s]]) if (k != null && !(c.n[k].road && parAvenue(c, k))) p[4] = Math.min(p[4], c.n[k].road ? mix(F0, 1, doux(d / 0.3)) : doux((d - 0.03) / 0.22)); }); return P; };

  // ── Le tracé de chaque case : { main (tronçon principal), sorties (côté → { P, demi, ... } du bord vers la route), rond, tram (les côtés où il passe) } ; un tronçon « tram » : une avenue
  for (const c of grid.cells) {
    if (!c.road) continue;
    const Q = [], R = []; c.n.forEach((v, k) => { if (!v) return; if (v.road ? routeLiee(c, v) || parTram(c, k) : false) R.push(k); else if (quartierVoisin(c, v) && !(c.river && v.river)) Q.push(k); }); // (pas de rue dans le lit du fleuve, vers un quartier qu'il traverse)
    const T = [...R, ...Q].filter(k => parAvenue(c, k)), M = [...R, ...Q.filter(k => T.includes(k))], S = { c, tram: T.filter(k => parTram(c, k)), sorties: new Map(), main: null, rond: null, tronçons: [], att: new Map(), pieces: [], demis: [], jonctions: [], raquette: null, ferme: false, niveaux: [], cache: new Map() };
    const ajouter = (P, demi, trot, tram, k = null) => { const o = { P, demi, trot, tram, k }; S.tronçons.push(o); return o; };
    if (M.length < 2 || T.length > 2 || (M.length > 3 && T.length < 3)) { // un rond-point, une placette au bout d'une route ou au milieu des quartiers
      const grand = T.length > 0 || !!c.avenue; S.rond = { r: grand ? ROND : M.length > 3 ? 0.17 : PLACE, l: grand ? VOIE * 1.7 : ETROIT * 1.5, tram: grand };
      for (const k of M) { const t = T.includes(k) || (!!c.avenue && M.length < 2), P = branche(c, k, S.rond.r); S.sorties.set(k, ajouter(t ? resserrer(c, P, k, null) : P, t ? DEMI : ETROIT, t ? TROT : TROT * 0.6, t, k)); }
      if (T.length === 1) S.sorties.get(T[0]).bout = true;
    } else { // une route qui traverse (le tram, sinon les deux côtés les plus opposés) ; les autres la rejoignent
      let L = T.length === 2 ? T : null; if (!L) { let m = -1; for (const a of M) for (const b of M) { const d = Math.min((b - a + 6) % 6, (a - b + 6) % 6) + (c.avenue && T.length && (T.includes(a) || T.includes(b)) ? 9 : 0); if (a < b && d > m) { m = d; L = [a, b]; } } }
      const t = T.length > 0 || !!c.avenue; S.axe = L; S.main = ajouter(traverse(c, L[0], L[1], ecRoute, haut(c)), t ? DEMI : ETROIT, t ? TROT : TROT * 0.6, t); if (t) resserrer(c, S.main.P, L[0], L[1]); else for (const p of S.main.P) p[4] = 0;
      for (const k of M) if (!L.includes(k)) S.sorties.set(k, ajouter(rejoindre(S, k, ETROIT), ETROIT, TROT * 0.6, false, k));
    }
    for (const k of Q) if (!T.includes(k)) S.sorties.set(k, Object.assign(ajouter(rejoindre(S, k, W), W, K, false, k), { rue: true }));
    if (c.pieton) for (const o of S.tronçons) if (!o.tram) { // (elle s'élargit loin des bords, sauf vers une autre rue piétonne)
      const L = polyligne(o.P).L, ouvert = (k) => k != null && !!c.n[k]?.pieton, [a, b] = o === S.main ? S.axe : [o.k, null]; let s = 0; o.pieton = true; o.P.forEach((p, i) => { if (i) s += long(o.P[i - 1], p); p[4] = o.rue ? 0 : Math.min(ouvert(a) ? 1 : doux((s - 0.04) / 0.26), b == null || ouvert(b) ? 1 : doux((L - s - 0.04) / 0.26)); });
    }
    if (c.cyclable && !c.pieton) for (const o of S.tronçons) if (!o.rue) { // (la piste : pleine largeur jusqu'à la suivante, sinon elle s'efface avant le bord)
      const L = polyligne(o.P).L, suite = (k) => k == null || !!(c.n[k]?.road && c.n[k].cyclable && !c.n[k].pieton), [a, b] = o === S.main ? S.axe : [o.k, null]; let s = 0; o.piste = true; o.P.forEach((p, i) => { if (i) s += long(o.P[i - 1], p); p[5] = PISTE * Math.min(suite(a) ? 1 : doux((s - 0.05) / 0.2), suite(b) ? 1 : doux((L - s - 0.05) / 0.2)); });
    }
    // ce que lisent le décor, la banlieue et les ruelles (Roads.decorer, Liaisons) : les axes, et la place prise de chaque côté
    for (const o of S.tronçons) { S.pieces.push(o.P.map(p => [p[0], p[1]])); S.demis.push(o.pieton && !o.rue ? FLANE : o.demi + o.trot + (o.piste ? PISTE : 0)); }
    if (S.rond) { const { r, l } = S.rond; S.pieces.push(Array.from({ length: 17 }, (_, i) => [c.x + Math.cos(i * Math.PI / 8) * r, c.z + Math.sin(i * Math.PI / 8) * r])); S.demis.push(l / 2 + (c.pieton ? 0.1 : TROT) + (c.cyclable && !c.pieton ? PISTE : 0)); if (r < 0.2) { S.pieces.push([[c.x - r, c.z], [c.x + r, c.z]]); S.demis.push(r); } }
    S.large = Math.max(...S.demis); S.pl = polyligne(S.main?.P || S.pieces[0]); for (const k of [...M, ...Q]) S.att.set(k, {}); traces.set(c, S);
  }
  /** Une rue du bord k jusqu'à la route la plus proche, qu'elle rejoint d'équerre (ou jusqu'à l'anneau du rond-point). */
  function rejoindre(S, k, demi) {
    const { c, rond } = S, u = n6(k), y0 = hBord(c, k), A = auBord(c, k, ecRoute); let B = [A[0] - u[0] * 0.3, A[1] - u[1] * 0.3], q, r;
    if (rond) { const l = rond.r + rond.l / 2; q = [c.x + u[0] * l, c.z + u[1] * l, haut(c)]; r = 0; } else { q = S.main.P.slice(3, -3).reduce((m, p) => (long(p, B) < long(m, B) ? p : m)); r = mix(W, S.main.demi, S.main.tram ? q[4] : 1); }
    const l = long(q, B) || 1, F = [q[0] + (B[0] - q[0]) / l * (r - 0.004), q[1] + (B[1] - q[1]) / l * (r - 0.004), q[2]]; if (l < r + 0.05) B = [(A[0] + F[0]) / 2, (A[1] + F[1]) / 2];
    const P = lisse([[...A, y0], [mix(A[0], B[0], 0.15), mix(A[1], B[1], 0.15), y0], [mix(A[0], B[0], 0.6), mix(A[1], B[1], 0.6), mix(y0, F[2], 0.5)], [mix(B[0], F[0], 0.3), mix(B[1], F[1], 0.3), F[2]], F]).map(p => [...p, c.h, 0]); P.pied = q; return P;
  }

  // ── Le train des cases de route : son tracé (Rails.longeRoute le suit), et ce qu'il croise
  roads.trainDans = (c, a, b) => (c.road && a && b ? traverse(c, cote(c, a), cote(c, b), ecTrain, c.h) : null);
  { const vus = new Set();
    for (const l of e.rails?.lines || []) l.cells.forEach((c, i) => {
      const S = traces.get(c), a = l.cells[i - 1], b = l.cells[i + 1], cle = c.i + ':' + [a?.i, b?.i].sort(); if (!S || !a || !b || vus.has(cle)) return; vus.add(cle); S.train = roads.trainDans(c, a, b);
      const vers = S.tronçons.map(o => [o, o.P]); if (S.rond) vers.push([{ demi: S.rond.l / 2 }, Array.from({ length: 33 }, (_, i) => [c.x + Math.cos(i * Math.PI / 16) * S.rond.r, c.z + Math.sin(i * Math.PI / 16) * S.rond.r, haut(c)])]); // (l'anneau d'un rond-point aussi)
      for (const [o, P] of vers) for (const X of croisements(P, S.train)) if (passages.every(N => Math.hypot(N.x - X.x, N.z - X.z) > 0.12)) { const N = { ...X, c, o, demi: o.demi, tram: !!o.tram && S.tram.length > 0, large: !!o.tram, piste: o.piste ? PISTE : 0 }; S.niveaux.push(N); passages.push(N); }
    }); }

  // ── Les dessins
  const quad = (A, B, C, D, col) => geo.tris(new Float32Array([...A, ...B, ...C, ...A, ...C, ...D]), col, {});
  /** Une bande le long de P, de a à b en travers (des nombres, ou des fonctions de f et de p), à la hauteur y. */
  function bande(P, a, b, y, col) {
    const N = cotes(P), T = [], S = (i, o) => { const d = o.call ? o(P[i][4] ?? 0, P[i][5] ?? 0) : o; return [P[i][0] + N[i][0] * d, P[i][2] + y, P[i][1] + N[i][1] * d]; };
    for (let i = 1; i < P.length; i++) { const A = S(i - 1, a), B = S(i - 1, b), C = S(i, b), D = S(i, a); T.push(...A, ...B, ...C, ...A, ...C, ...D); }
    geo.tris(new Float32Array(T), col, {});
  }
  function disque(x, y, z, r, col) { const T = [], c = (k) => [x + Math.sin(k * 0.6283) * r, y, z + Math.cos(k * 0.6283) * r]; for (let k = 0; k < 10; k++) T.push(x, y, z, ...c(k), ...c(k + 1)); geo.tris(new Float32Array(T), col, {}); }
  function semer(P, pas, f, debut = pas / 2) { let s = 0, k = debut; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], l = long(p, q); if (!l) continue; const tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l; while (k <= s + l) { const u = (k - s) / l; f(mix(p[0], q[0], u), mix(p[1], q[1], u), tx, tz, mix(p[2], q[2], u), mix(p[4] ?? 0, q[4] ?? 0, u), mix(p[5] ?? 0, q[5] ?? 0, u)); k += pas; } s += l; } }
  /** Ce qui porte une route plus haute que le terrain : un talus d'herbe, ou un pont (tablier, garde-corps, piles). */
  const T = { P: [], K: [], S: [] }; let sol; // (les talus d'herbe, dans la matière du terrain ; sol : le dessus de la case, Terrain.dessus)
  const talus = (c, ...q) => { for (const i of [0, 1, 2, 0, 2, 3]) {
    const [x, y, z] = q[i], a = Math.atan2(z - c.z, x - c.x) / SIX, k = Math.round(a), [nx, nz] = n6(k), r = (x - c.x) * nx + (z - c.z) * nz, u = Math.max(0, Math.min(1, r / 0.805)), v = Math.max(0, Math.min(1, ((z - c.z) * nx - (x - c.x) * nz) / Math.max(r, 1e-3) * R3 + 0.5)), A = sol.coins[(k + 6) % 6], B = sol.coins[(k + 7) % 6];
    T.P.push(x, y, z); for (const m of ['r', 'g', 'b']) T.K.push(mix(sol.top[m], mix(A[m], B[m], v), u)); T.S.push(sol.sol);
  } };
  function porter(c, P, demi, pont, autres) { // (autres : les routes qui s'ouvrent dans son garde-corps)
    const N = cotes(P), large = (i) => (demi.call ? demi(P[i][4] ?? 0, P[i][5] ?? 0) : demi); let pile = 0;
    for (let i = 1; i < P.length; i++) {
      const p = P[i - 1], q = P[i], h0 = p[2] - p[3], h1 = q[2] - q[3]; if (h0 < 0.002 && h1 < 0.002) continue;
      for (const s of [-1, 1]) {
        const B = (j, o, h) => [P[j][0] + N[j][0] * s * o, h, P[j][1] + N[j][1] * s * o], bas = pont ? [p, q].map((r, j) => Math.max(r[3], r[2] - 0.022 - 9 * Math.max(0, 0.055 - [h0, h1][j]))) : [p[3], q[3]], ev = pont ? 0 : 1.5;
        const A = B(i - 1, large(i - 1), p[2] + Y0), C = B(i, large(i), q[2] + Y0), D = B(i, large(i) + h1 * ev, bas[1]), E = B(i - 1, large(i - 1) + h0 * ev, bas[0]), q4 = s > 0 ? [A, E, D, C] : [A, C, D, E]; if (pont || !sol) quad(...q4, pont ? PIERRE : c.biome === 'beach' ? 0xd9c79a : 0x86a85a); else talus(c, ...q4);
        if (pont && !autres.some(o => o.P.some(p => Math.hypot(p[0] - (A[0] + C[0]) / 2, p[1] - (A[2] + C[2]) / 2) < o.demi + 0.012))) { geo.seg([A[0], A[1] + 0.022, A[2]], [C[0], C[1] + 0.022, C[2]], 0.0025, TROTTOIR); if (i % 2) geo.box(0.004, 0.022, 0.004, TROTTOIR, { x: A[0], y: A[1], z: A[2] }); }
      }
      if (pont && Math.min(h0, h1) > 0.05) { const F = (j, s) => [P[j][0] + N[j][0] * s * large(j), P[j][2] - 0.022, P[j][1] + N[j][1] * s * large(j)]; quad(F(i - 1, -1), F(i, -1), F(i, 1), F(i - 1, 1), 0xa89e8c); pile += long(p, q); if (pile > 0.19) { pile = 0; geo.box(0.035, q[2] - q[3] + 0.03, large(i) * 1.7, PIERRE, { x: q[0], y: q[3] - 0.05, z: q[1], ry: Math.atan2(N[i][0], N[i][1]) }); } }
    }
  }
  const tour = (P, d) => P.every(p => Math.hypot(p.x - d[0], p.z - d[1]) > p.d + 0.02);
  // les passages d'abord mesurés : d, la distance de la ligne d'arrêt à la voie
  for (const N of passages) { const sin = Math.max(0.35, Math.abs(N.r[0] * N.v[1] - N.r[1] * N.v[0])), cos = Math.min(1, Math.abs(N.r[0] * N.v[0] + N.r[1] * N.v[1])); N.sin = sin; N.d = Math.min(0.3, 0.085 / sin + N.demi * cos / sin + 0.012); }
  for (const [c, S] of traces) {
    const pont = fleuve(c), ici = (x, z) => S.niveaux.every(N => Math.hypot(N.x - x, N.z - z) > N.d + 0.02);
    sol = e.terrain?.tops?.has(c) ? e.terrain.dessus(c) : null;
    for (const o of S.tronçons) {
      if (o.pieton) { paver(c, S, o, ici); continue; }
      const { P, demi, trot } = o, D = (f) => mix(W, demi, f), l = o.tram ? D : demi, t = o.tram ? (f, p) => mix(W + K, demi + trot, f) + p : o.piste ? (f, p) => demi + trot + p : demi + trot, moins = (g) => (g.call ? (f, p) => -g(f, p) : -g);
      porter(c, P, t, pont, S.tronçons.filter(q => q !== o)); bande(P, moins(t), t, o.rue ? Y0 - 0.0004 : Y0, TROTTOIR); bande(P, moins(l), l, o.rue ? Y1 - 0.0008 : Y1, c.pieton ? DALLE : CHAUSSEE);
      if (o.tram) {
        const g = (x) => (f) => Math.max(0, mix(-0.02, x, f)); bande(P, moins(g(PLAT + BORD)), g(PLAT + BORD), Y2 - 0.0006, TROTTOIR); bande(P, moins(g(PLAT)), g(PLAT), Y2, pont ? PAVE : c.pieton ? DALLE : HERBE);
        if (!S.tram.length && !pont) semer(P, 0.17, (x, z, tx, tz, y, f) => { if (f < 0.95 || !ici(x, z)) return; geo.cyl(0.0045, 0.006, 0.05, 5, 0x7a5236, { x, y: y + Y2, z }); geo.ball(0.036, SAISON.v === 1 ? 0xf3b4cc : FEUILLE, { x, y: y + Y2 + 0.07, z }); }); // (pas de tram : des arbres au milieu)
        for (const s of [-1, 1]) semer(P, 0.075, (x, z, tx, tz, y, f) => { const o2 = s * (DEMI - 0.0045); if (f > 0.98 && ici(x, z) && [...S.sorties.values()].every(q => q === o || long(q.P.at(-1), [x - tz * o2, z + tx * o2]) > 0.06)) bande([[x - tx * 0.016, z - tz * 0.016, y], [x + tx * 0.016, z + tz * 0.016, y]], o2 - 0.0012, o2 + 0.0012, Y1 + 0.001, BLANC); });
      } else semer(P, o.rue ? 0.06 : 0.075, (x, z, tx, tz, y) => { const h = o.rue ? 0.013 : 0.016; if (ici(x, z)) bande([[x - tx * h, z - tz * h, y], [x + tx * h, z + tz * h, y]], -0.002, 0.002, Y1 + 0.001, LIGNE); }, 0.05);
      if (o.piste) pister(c, S, o, l, ici);
      if (!o.rue) for (const s of [-1, 1]) semer(P, 0.56, (x, z, tx, tz, y, f, p) => { // les lampadaires, sur le trottoir
        const d = s * (mix(o.tram ? W : demi, demi, f) + trot * 0.75 + p), a = x - tz * d, b = z + tx * d; if (o.tram && f < 0.9 || !ici(x, z) || S.tronçons.some(q => q !== o && q.P.some(p => Math.hypot(p[0] - a, p[1] - b) < q.demi + 0.03))) return;
        roads.lamps.push({ x: a, z: b, y: y + Y0, ry: Math.atan2(tz * s, -tx * s), r: 0.2, k: 0.5 }); // (r, k : une lumière plus petite, ils sont nombreux)
      }, s > 0 ? 0.16 : 0.44);
    }
    if (S.rond && c.pieton && !S.rond.tram) placette(c, S); else if (S.rond) { // l'anneau, son trottoir, l'îlot planté ; le tram au travers
      const { r, l, tram } = S.rond, y = haut(c), e0 = r + l / 2, i0 = r - l / 2, d = (R, h, col) => geo.cyl(R, R, h, 28, col, { x: c.x, y, z: c.z });
      const v = c.cyclable && !c.pieton ? PISTE : 0; d(e0 + TROT * (tram ? 1 : 0.6) + v, Y0 + 0.0004, TROTTOIR); if (v) { d(e0 + v, Y1 + 0.0003, CYCLE); d(e0 + 0.0024, Y1 + 0.0004, BLANC); } d(e0, Y1 + 0.0005, CHAUSSEE); d(i0, Y2 - 0.0005, TROTTOIR); d(i0 - 0.008, Y2, HERBE);
      const voies = tram ? S.tram.flatMap((a, i) => S.tram.slice(i + 1).map(b => axeTram(c, a, b))) : []; for (const P of voies) bande(P.filter(p => Math.hypot(p[0] - c.x, p[1] - c.z) < e0), -PLAT, PLAT, Y2 + 0.0005, PAVE);
      const n = tram ? 9 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = [c.x + Math.cos(a) * (i0 - 0.045), c.z + Math.sin(a) * (i0 - 0.045)]; if (i0 < 0.06 || voies.some(P => P.some(p => long(p, q) < PLAT + 0.03))) continue; geo.cyl(0.02, 0.022, 0.006, 8, 0x5b9440, { x: q[0], y: y + Y2, z: q[1] }); for (let j = 0; j < 5; j++) geo.ball(0.0055, [ROUGE, LIGNE, 0xe878b0, BLANC][(i + j) % 4], { x: q[0] + Math.cos(j * 1.26) * 0.012, y: y + Y2 + 0.009, z: q[1] + Math.sin(j * 1.26) * 0.012 }); }
      if (i0 >= 0.04 && !S.tram.length) { const g = tram ? 1.8 : 1; geo.cyl(0.005 * g, 0.008 * g, 0.05 * g, 5, 0x7a5236, { x: c.x, y: y + Y2, z: c.z }); geo.ball(0.04 * g, 0x6aa548, { x: c.x, y: y + Y2 + 0.075 * g, z: c.z }); }
    }
    if (S.main?.tram && S.tram.length && !pont) station(S);
  }
  /** La piste cyclable d'un tronçon, des deux côtés : l'enrobé rouge, son filet blanc côté voitures, des vélos peints et des vélos garés sur le trottoir ; l : le bord de la chaussée. */
  function pister(c, S, o, l, ici) {
    const { P } = o, B = l.call ? l : () => l, libre = (x, z, d) => ici(x, z) && S.tronçons.every(q => q === o || q.P.every(p => Math.hypot(p[0] - x, p[1] - z) > q.demi + d)), teintes = [0x3a78b8, ROUGE, 0xf2b84a, 0x3f8f6a, BLANC, 0x4a4654];
    for (const s of [-1, 1]) {
      const m = (g) => (f, p) => s * g(f, p), entre = (a, b, y, col) => (s > 0 ? bande(P, m(a), m(b), y, col) : bande(P, m(b), m(a), y, col)); entre((f) => B(f), (f, p) => B(f) + p, Y1 + 0.0003, CYCLE); entre((f) => B(f), (f, p) => B(f) + Math.min(p, 0.0024), Y1 + 0.0008, BLANC);
      let i = s > 0 ? 0 : 1; semer(P, 0.3, (x, z, tx, tz, y, f, p) => {
        i++; if (p < PISTE * 0.98) return; const sens = s, ux = tx * sens, uz = tz * sens, at = (u, v) => [x + ux * u - tz * s * (B(f) + PISTE * 0.54 + v), z + uz * u + tx * s * (B(f) + PISTE * 0.54 + v)], h = y + Y1 + 0.0009; // (le nez dans le sens de la marche ; v : vers le trottoir)
        { const [a, b] = at(0, 0); if (libre(a, b, 0.03)) { const trait = (a, b) => bande([a, b].map(q => [...at(...q), h]), -0.0007, 0.0007, 0.0007, BLANC); for (const u of [-0.0085, 0.0085]) { const [a, b] = at(u, 0.0035); disque(a, h + 0.0004, b, 0.0052, BLANC); disque(a, h + 0.0006, b, 0.0036, CYCLE); } // (à plat : seul le dessus se voit)
          trait([-0.0085, 0.0035], [-0.003, -0.0035]); trait([-0.003, -0.0035], [0.006, -0.0035]); trait([0.006, -0.0035], [0.0085, 0.0035]); trait([-0.0085, 0.0035], [0.0005, 0.0035]); trait([0.0005, 0.0035], [0.006, -0.0035]); } }
      }, 0.12 + (s > 0 ? 0 : 0.08));
      let n = -1; semer(P, 0.3 / 22, (x, z, tx, tz, y, f, p) => { // (trois vélos à leurs arceaux, à côté d'un vélo peint sur deux)
        n++; const w = s * (B(f) + PISTE + o.trot * 0.5), a = x - tz * w, b = z + tx * w; if (n % 44 < 3 && p >= PISTE * 0.98 && libre(a, b, 0.04)) garer(a, b, y + Y0 + 0.0003, Math.atan2(-tz * s, tx * s) + Math.PI / 2, teintes[(c.i + n) % 6]);
      }, s > 0 ? 0.48 : 0.11);
    }
  }
  /** Un vélo garé (dessiné à part : poserVelos), sous son arceau : ry, son nez. */
  function garer(x, z, y, ry, col) {
    const cx = Math.cos(ry) * 1.45, cz = -Math.sin(ry) * 1.45, A = (d, h, v) => [x + cx * d - cz * v, y + h * 1.45, z + cz * d + cx * v]; gares.push([x, y, z, ry, col]);
    for (const [a, b] of [[[-0.001, 0, 0.0016], [-0.001, 0.0085, 0.0016]], [[-0.001, 0.0085, 0.0016], [0.0025, 0.0085, 0.0016]], [[0.0025, 0.0085, 0.0016], [0.0025, 0, 0.0016]]]) geo.seg(A(...a), A(...b), 0.00058, RAIL, 4);
  }
  /** Une rue piétonne : ses dalles, un filet clair, puis le long des façades des arbres en pot, des terrasses, des bancs et des lampadaires. */
  function paver(c, S, o, ici) {
    const { P } = o, rng = makeRng('pietonne:' + c.i + ':' + (o.k ?? '')), L = (f) => mix(o.demi + o.trot, FLANE, f), l = (x) => (f) => L(f) - x, m = (g) => (f) => -g(f);
    porter(c, P, L, false, []); bande(P, m(L), L, o.rue ? Y1 - 0.0008 : Y1, PAVE); bande(P, m(l(0.008)), l(0.008), Y1 + (o.rue ? 0 : 0.0006), DALLE); if (o.rue) return;
    semer(P, 0.1, (x, z, tx, tz, y, f) => bande([[x - tx * 0.004, z - tz * 0.004, y, 0, f], [x + tx * 0.004, z + tz * 0.004, y, 0, f]], m(l(0.008)), l(0.008), Y1 + 0.001, PAVE)); // (un rang de pavés plus foncés)
    for (const s of [-1, 1]) { let i = s > 0 ? 0 : 2; semer(P, 0.092, (x, z, tx, tz, y, f) => {
      const w = s * (L(f) - 0.036), a = x - tz * w, b = z + tx * w; i++; if (f < 0.55 || !ici(a, b) || S.tronçons.some(q => q !== o && q.P.some(p => Math.hypot(p[0] - a, p[1] - b) < q.demi + 0.05))) return; const h = y + Y1 + 0.001;
      if (i % 4 === 1) { geo.cyl(0.013, 0.01, 0.014, 6, PIERRE, { x: a, y: h, z: b }); geo.cyl(0.004, 0.005, 0.045, 5, 0x7a5236, { x: a, y: h + 0.01, z: b }); geo.ball(0.034, FEUILLE, { x: a, y: h + 0.075, z: b }); }
      else if (i % 4 === 3) { roads.lamps.push({ x: a, z: b, y: y + Y0, ry: Math.atan2(tz * s, -tx * s), r: 0.2, k: 0.6 }); geo.box(0.05, 0.006, 0.014, BOIS, { x: a + tx * 0.04, y: h + 0.009, z: b + tz * 0.04, ry: Math.atan2(-tz, tx) }); }
      else terrasse(S, rng, a, b, h, Math.atan2(-tz, tx));
    }, 0.05 + (s > 0 ? 0 : 0.03)); }
  }
  /** Un parasol, sa table et ses deux chaises ; quelqu'un peut s'y asseoir (S.assis : [x, z, y, angle]). */
  function terrasse(S, rng, x, z, y, ry) {
    const t = rng.pick([0xd8433a, 0xf4f2ea, 0x3f8f6a, 0xf2b84a, 0x3a78b8]), u = [Math.cos(ry), -Math.sin(ry)];
    geo.cyl(0.0014, 0.0014, 0.05, 5, SOMBRE, { x, y, z }); geo.cone(0.03, 0.012, 8, t, { x, y: y + 0.044, z }); geo.cyl(0.009, 0.009, 0.0015, 8, BLANC, { x, y: y + 0.014, z });
    for (const s of [-1, 1]) { const a = x + u[0] * s * 0.019, b = z + u[1] * s * 0.019; geo.box(0.007, 0.0085, 0.007, BOIS, { x: a, y, z: b, ry }); geo.box(0.0015, 0.018, 0.007, BOIS, { x: a + u[0] * s * 0.004, y, z: b + u[1] * s * 0.004, ry }); (S.assis ||= []).push([a, b, y, Math.atan2(-u[0] * s, -u[1] * s)]); }
  }
  /** Le bout d'une rue piétonne : une placette pavée, sa fontaine, des arbres et des terrasses autour. */
  function placette(c, S) {
    const rng = makeRng('placette:' + c.i), y = haut(c), R = S.rond.r + S.rond.l / 2 + 0.1, d = (r, h, col, y0 = y) => geo.cyl(r, r, h, 28, col, { x: c.x, y: y0, z: c.z });
    d(R, Y1 + 0.0002, PAVE); d(R - 0.008, Y1 + 0.0008, DALLE); d(R * 0.62, Y1 + 0.0013, PAVE); d(R * 0.6, Y1 + 0.0018, DALLE); d(0.055, 0.012, PIERRE, y + Y1); d(0.047, 0.0128, 0x5fb4d8, y + Y1); d(0.012, 0.03, PIERRE, y + Y1); d(0.022, 0.003, PIERRE, y + Y1 + 0.03); d(0.018, 0.0036, 0x5fb4d8, y + Y1 + 0.03);
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * 6.283, x = c.x + Math.cos(a) * (R - 0.04), z = c.z + Math.sin(a) * (R - 0.04), h = y + Y1 + 0.001; if (S.tronçons.some(o => o.P.some(p => Math.hypot(p[0] - x, p[1] - z) < o.demi + 0.045))) continue; if (i % 2) { geo.cyl(0.004, 0.005, 0.05, 5, 0x7a5236, { x, y: h, z }); geo.ball(0.037, FEUILLE, { x, y: h + 0.07, z }); } else terrasse(S, rng, x, z, h, a + 1.57); }
  }
  /** L'axe du tram dans la case c, de l'arête a à l'arête b (au travers du rond-point). */
  function axeTram(c, a, b) {
    const S = traces.get(c); if (S.main?.tram) return S.axe[0] === a ? S.main.P : retour(S.main.P);
    return resserrer(c, traverse(c, a, b, ecRoute, haut(c), 0.84), a, b);
  }
  roads.tramDans = (c, a, b) => { if (!traces.has(c) || !(a || b)) return null; const ka = a && cote(c, a), kb = b && cote(c, b); if (a && b) return axeTram(c, ka, kb); const S = traces.get(c), k = a ? ka : kb, P = S.sorties.get(k)?.P; return !P ? null : a ? P : retour(P); };
  /** Une station : deux quais et leurs abris au bord des voies, là où rien ne croise. */
  function station(S) {
    const L = S.pl.L; let m = null; for (let s = 0.3; s < L - 0.3; s += 0.05) { const p = S.pl.at(s), q = [p.x, p.z], note = Math.min(0.4, ...S.tronçons.filter(o => o !== S.main).map(o => long(o.P.at(-1), q)), ...S.niveaux.map(N => Math.hypot(N.x - q[0], N.z - q[1]) - N.d)) - Math.abs(p.y - S.c.h) * 9 - Math.abs(s - L / 2) * 0.1; if (note > 0.2 && (!m || note > m.note)) m = { note, p }; }
    if (!m || ![...S.att.keys()].some(k => !S.c.n[k].road)) return; // (une station dessert un quartier)
    const { x, z, tx, tz, y } = m.p; S.station = [x, z]; S.quais = [-1, 1].flatMap(s => [-0.12, -0.075, -0.03, 0.02, 0.07, 0.115].map(u => [x + tx * u - tz * s * (PLAT + 0.005), z + tz * u + tx * s * (PLAT + 0.005), y + Y2 + 0.006, Math.atan2(tz * s, -tx * s)])); // (où attendre le tram : [x, z, y, l'angle, face aux voies])
    for (const s of [-1, 1]) {
      const nx = -tz * s, nz = tx * s, ry = Math.atan2(-tz, tx), px = x + nx * (PLAT + 0.003), pz = z + nz * (PLAT + 0.003), h = y + Y2 - 0.002; geo.box(0.3, 0.008, 0.018, 0xf2ede2, { x: px, y: h, z: pz, ry }); geo.box(0.3, 0.0085, 0.003, LIGNE, { x: px - nx * 0.0075, y: h, z: pz - nz * 0.0075, ry });
      for (const u of [-0.05, 0.05]) geo.box(0.003, 0.045, 0.003, SOMBRE, { x: px + tx * u + nx * 0.006, y: h + 0.008, z: pz + tz * u + nz * 0.006, ry });
      geo.box(0.12, 0.004, 0.02, roads.e.vehicles?.livrees?.get(S.c.i)?.tram ?? 0x2f8fd0, { x: px, y: h + 0.052, z: pz, ry }); lum.box(0.1, 0.002, 0.004, 0xffe2a8, { x: px, y: h + 0.05, z: pz, ry }); geo.box(0.06, 0.004, 0.008, BOIS, { x: px + nx * 0.003, y: h + 0.017, z: pz + nz * 0.003, ry });
      for (const dx of [-0.19, 0.19]) for (let i = 1; i <= 4; i++) { const o = s * (PLAT + BORD + i * 0.0095 - 0.003); bande([[x + tx * dx - tx * 0.014, z + tz * dx - tz * 0.014, y], [x + tx * dx + tx * 0.014, z + tz * dx + tz * 0.014, y]], o - 0.0028, o + 0.0028, Y1 + 0.0014, BLANC); }
    }
  }
  // les passages à niveau : le plancher entre les rails du train (Rails.dessiner, qui le dépassent), ceux du tram par-dessus, les poteaux et les croix
  for (const N of passages) {
    const { x, z, y, d, tram, large: av, r: [rx, rz] } = N, demi = N.demi + N.piste, u = d * 0.96, H = [[-u - 0.09, Y1 - 0.001], [-u, 0.0385], [u, 0.0385], [u + 0.09, Y1 - 0.001]].map(([s, h]) => [x + rx * s, z + rz * s, y + h]); bande(H, -demi, demi, 0.0012, 0x6d6862);
    if (tram) for (const o of [-TRAM, TRAM]) for (const q of [-1, 1]) bande(H, o + q * 0.0135 - 0.0024, o + q * 0.0135 + 0.0024, 0.0026, RAIL);
    N.poteaux = []; const t = [-rz, rx], large = demi + 0.016;
    for (const s of [-1, 1]) { // une barrière de chaque côté, à droite de qui arrive
      const bx = x + rx * s * d + t[0] * s * large, bz = z + rz * s * d + t[1] * s * large, ry = Math.atan2(rx * s, rz * s);
      if (traces.get(N.c).tronçons.some(o => o !== N.o && o.P.some(p => Math.hypot(p[0] - bx, p[1] - bz) < o.demi))) { N.poteaux.push({ x: bx, y: -9, z: bz, ry: 0, l: 0.001, feux: [[bx, -9, bz], [bx, -9, bz]] }); continue; } // (il tomberait sur une autre route : les voitures s'arrêtent quand même)
      geo.box(0.014, 0.03, 0.014, 0xd8d6d0, { x: bx, y: y + 0.012, z: bz }); geo.cyl(0.003, 0.003, 0.085, 6, 0xd8d6d0, { x: bx, y: y + 0.012, z: bz }); geo.box(0.03, 0.018, 0.004, SOMBRE, { x: bx, y: y + 0.075, z: bz, ry }); for (const q of [-1, 1]) geo.box(0.04, 0.006, 0.003, q > 0 ? BLANC : ROUGE, { x: bx, y: y + 0.099, z: bz, ry, rz: q * 0.6 });
      N.poteaux.push({ x: bx, y: y + 0.038, z: bz, ry: Math.atan2(t[1] * s, -t[0] * s), l: av ? large * 2 : large * 1.3, feux: [-1, 1].map(q => [bx + rx * s * 0.004 + t[0] * q * 0.008, y + 0.084, bz + rz * s * 0.004 + t[1] * q * 0.008]) });
    }
  }
  if (T.P.length) {
    const g = new THREE.BufferGeometry(); for (const [nom, a, n] of [['position', T.P, 3], ['normal', T.P.map((_, i) => +(i % 3 === 1)), 3], ['color', T.K, 3], ['aSoil', T.S, 1]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(a, n)); // (éclairé comme le sol à plat : on ne voit plus la pente)
    const m = new THREE.Mesh(g, roads.talusMat ||= surfaceMaterial({ snow: true, roughness: 0.92, soil: true })); m.receiveShadow = true; m.name = 'talus'; roads.group.add(m);
  }
  if (!geo.empty) { const m = new THREE.Mesh(compacter(geo.build()), roads.rueMat ||= surfaceMaterial({ snow: true, roughness: 0.9, feuilles: true })); m.castShadow = m.receiveShadow = true; m.name = 'avenues'; roads.group.add(parSecteurs(m)); }
  if (!lum.empty) roads.group.add(new THREE.Mesh(lum.build(), roads.winMat));
  (roads.passages ||= new Passages(e, roads.decorMat)).refaire(passages); poserVelos(roads, gares);
}

/** Un vélo garé, nez vers +x, au cadre blanc teinté par instance ; loin : plus simple, pour l'œil à quelques cases. */
const veloGare = (loin) => {
  const g = new Geo(), A = (d, h) => [d * 1.45, h * 1.45, 0], trait = (a, b, r, k, n = 4) => g.seg(A(...a), A(...b), r * 1.45, k, n);
  for (const d of [-0.0056, 0.0056]) { const N = loin ? 6 : 10, r = (k) => [d + Math.cos(k * 2 * Math.PI / N) * 0.0039, 0.0042 + Math.sin(k * 2 * Math.PI / N) * 0.0039]; for (let k = 0; k < N; k++) if (loin) { const [a, b] = r(k), [c, f] = r(k + 1), q = (x, y, e) => [(x + (x - d) * e) * 1.45, (y + (y - 0.0042) * e) * 1.45, 0]; g.tris(new Float32Array([q(a, b, 0.13), q(c, f, 0.13), q(c, f, -0.13), q(a, b, 0.13), q(c, f, -0.13), q(a, b, -0.13), q(a, b, 0.13), q(c, f, -0.13), q(c, f, 0.13), q(a, b, 0.13), q(a, b, -0.13), q(c, f, -0.13)].flat()), SOMBRE, {}); } else { trait(r(k), r(k + 1), 0.0005, SOMBRE, 3); if (k < 5) trait(r(k), r(k + 5), 0.00012, RAIL, 3); } } // (le pneu, ses rayons)
  const cadre = [[[-0.0056, 0.0042], [-0.0015, 0.0098]], [[-0.0015, 0.0098], [0.0042, 0.0094]], [[0.0056, 0.0042], [0.0038, 0.0114]], [[0, 0.004], [0.0042, 0.0094]], [[-0.0056, 0.0042], [0, 0.004]], [[0, 0.004], [-0.0019, 0.0102]]];
  for (const [a, b] of loin ? cadre.slice(0, 4) : cadre) trait(a, b, 0.0004, 0xffffff, loin ? 3 : 4);
  g.box(0.0052, 0.0012, 0.0023, SOMBRE, { x: -0.003, y: 0.0154 }); g.box(0.0009, 0.0009, 0.009, SOMBRE, { x: 0.0054, y: 0.0168 }); return g.build(); // (la selle, le guidon)
};
let VELO, VELO_LOIN; const O = new THREE.Object3D(), TEINTE = new THREE.Color(), COIN = 5;
/** Les vélos garés L : [[x, y, z, ry, couleur]…], par morceaux de ville, entiers de près, simples de loin, absents au-delà (dessinés avec la rue, ils pesaient neuf fois la rue). */
function poserVelos(roads, L) {
  const G = roads.velos ||= new THREE.Group(); if (!G.parent) { G.name = 'velos-gares'; roads.group.parent.add(G); } for (const l of [...G.children]) { G.remove(l); for (const { object: o } of l.levels) o.dispose?.(); }
  const S = new Map(); for (const v of L) { const k = Math.floor(v[0] / COIN) + ',' + Math.floor(v[2] / COIN); (S.get(k) || S.set(k, []).get(k)).push(v); }
  for (const V of S.values()) {
    const l = new THREE.LOD(), cx = (Math.floor(V[0][0] / COIN) + 0.5) * COIN, cz = (Math.floor(V[0][2] / COIN) + 0.5) * COIN; l.position.set(cx, V[0][1], cz);
    const [a, b] = [VELO ||= veloGare(), VELO_LOIN ||= veloGare(true)].map(g => { const m = new THREE.InstancedMesh(g, roads.decorMat, V.length); m.castShadow = m.receiveShadow = true; return m; });
    V.forEach(([x, y, z, ry, col], i) => { O.position.set(x - cx, y - V[0][1], z - cz); O.rotation.y = ry; O.updateMatrix(); a.setMatrixAt(i, O.matrix); a.setColorAt(i, TEINTE.set(col)); }); b.instanceMatrix.copy(a.instanceMatrix); b.instanceColor = a.instanceColor.clone();
    l.addLevel(a, 0); l.addLevel(b, 6); l.addLevel(new THREE.Object3D(), 10); G.add(l);
  }
}

/** Les trottoirs, pour les passants (src/modeles/gens.js) : [{ c, tram, P : [x, z, y]… }], deux par case traversée, prolongés sur les deux cases suivantes ; ils s'arrêtent
 *  avant un passage à niveau, un rond-point et la rue étroite qui entre dans un quartier. */
export function trottoirs(roads) {
  const W = demiLargeurRoute(), K = BORDURE_ROUTE, out = [];
  for (const [c0, S0] of roads.traces) if (S0.main) for (const s of [-1, 1]) {
    const P = []; let c = c0, S = S0, a = S0.axe[0], b = S0.axe[1];
    for (let n = 0; n < 3; n++) {
      const o = S.main, axe = decale(S.axe[0] === a ? o.P : retour(o.P), o.tram ? (f, p) => s * (mix(W + K * 0.5, o.demi + o.trot * 0.45, f) + p) : o.pieton ? s * 0.035 : (f, p) => s * (o.demi + o.trot * 0.5 + p)); let fini = false;
      for (let i = 0; i < axe.length; i += i + 3 < axe.length || i === axe.length - 1 ? 3 : axe.length - 1 - i) { const p = axe[i]; if ((o.tram && p[4] < 0.5) || S.niveaux.some(N => Math.hypot(N.x - p[0], N.z - p[1]) < N.d + 0.05)) { if (P.length > 2) { fini = true; break; } P.length = 0; continue; } P.push([p[0], p[1], p[2] + Y0 + 0.001]); }
      const v = c.n[b], T = v?.road && roads.traces.get(v), k = T ? v.n.indexOf(c) : -1; if (fini || !T?.main || !T.axe.includes(k) || T.main.tram !== o.tram) break;
      c = v; S = T; a = k; b = T.axe[0] === k ? T.axe[1] : T.axe[0];
    }
    if (P.length > 2) out.push({ c: c0, tram: S0.main.tram, pieton: c0.pieton, P });
  }
  for (const [c, S] of roads.traces) if (c.pieton && S.rond && !S.rond.tram) for (const r of [0.09, 0.15]) out.push({ c, pieton: true, P: Array.from({ length: 13 }, (_, i) => [c.x + Math.cos(i * SIX / 2) * r, c.z + Math.sin(i * SIX / 2) * r, haut0(S) + Y1 + 0.002]) }); // (autour de la fontaine)
  return out;
}

/** Les tours que font les cyclistes (src/modeles/gens.js) : [{ c, P : [x, z, y]… }], une boucle par case à piste cyclable : quelques cases à droite, le tour de la dernière, puis le retour par l'autre côté. */
export function boucles(roads, rng) {
  const out = [], suite = (c, de) => c.n.filter(v => v && v !== de && v.road && v.cyclable && !v.pieton && roads.traces.has(v) && routeLiee(c, v));
  for (const [c0, S0] of roads.traces) if (c0.cyclable && !c0.pieton) {
    const R = [c0]; while (R.length < 5) { const L = suite(R.at(-1), R.at(-2)).filter(v => !R.includes(v)); if (!L.length) break; R.push(rng.pick(L)); }
    const droite = VOIE / 2 + PISTE / 2, P = [], pose = (Q) => { for (const p of Q) if (!P.length || long(P.at(-1), p) > 0.012) P.push([p[0], p[1], p[2] + Y1 + 0.001]); };
    const tour = (c, v) => { const S = roads.traces.get(c); if (S.rond) return pose(decale(trajet(roads, c, v, v).P, droite)); const M = trajet(roads, c, null, v).P, file = S.main.tram ? PLAT + BORD + VOIE / 2 : S.main.demi / 2; pose(retour(decale(M, -(2 * file + droite)))); pose(decale(M, droite)); }; // (au bout : on traverse, et on repart de l'autre côté)
    if (R.length > 1) { for (let i = 1; i < R.length - 1; i++) pose(decale(trajet(roads, R[i], R[i - 1], R[i + 1]).P, droite)); tour(R.at(-1), R.at(-2)); for (let i = R.length - 2; i > 0; i--) pose(decale(trajet(roads, R[i], R[i + 1], R[i - 1]).P, droite)); tour(c0, R[1]); }
    else if (S0.main) { const o = (f, p) => S0.main.demi + p / 2, M = S0.main.P.filter(p => p[5] > PISTE * 0.9); if (M.length > 3) { pose(decale(M, o)); pose(retour(decale(M, (f, p) => -o(f, p)))); } }
    if (P.length > 3) { P.push(P[0]); out.push({ c: c0, velo: true, P }); }
  }
  return out;
}

/** Le milieu de la chaussée, du milieu de la case de route c jusque dans sa voisine v : { L, at(d) → x, z, y, tx, tz, demi : la plus petite demi-largeur } (Travaux, Hiver). */
export function axeVers(roads, c, v) {
  let large = Infinity; const demi = (o, k) => { const S = roads.traces.get(o); if (!S) return null; const i = S.axe ? S.axe.indexOf(k) : -1; const o1 = i < 0 ? S.sorties?.get(k) : S.main; if (!o1) return null; large = Math.min(large, o1.demi); if (i < 0) return o1.P; const M = o1.P; return (i ? retour(M) : M).slice(0, (M.length >> 1) + 1); }; // (du bord vers le milieu)
  const A = demi(c, cote(c, v)), B = v.road && demi(v, cote(v, c)), P = A ? retour(A) : [[c.x, c.z, c.h], [(c.x + v.x) / 2, (c.z + v.z) / 2, c.h]]; if (B) P.push(...B.slice(1));
  const a = P.at(-2), b = P.at(-1), l = long(a, b) || 1; P.push([b[0] + (b[0] - a[0]) / l, b[1] + (b[1] - a[1]) / l, b[2]]); return { ...polyligne(P), demi: Math.min(large, 0.06) }; // (vers un quartier, sa rue continue tout droit)
}

/** Le chemin d'une voiture dans la case de route c, de sa voisine a (null : elle part de là) à sa voisine b, dans la file de droite : { P : [x, z, y]…, s, L }. */
export function trajet(roads, c, a, b) {
  const S = roads.traces.get(c); if (!S) return null; const ka = a ? cote(c, a) : -1, kb = cote(c, b), cle = ka + ',' + kb; if (S.cache.has(cle)) return S.cache.get(cle);
  const W = demiLargeurRoute(), file = (o) => (o.tram ? (f) => mix(W / 2, PLAT + BORD + VOIE / 2, f) : o.demi / 2), entre = (k) => { const o = S.sorties.get(k); return o && decale(o.P, file(o)); }, sort = (k) => { const o = S.sorties.get(k); return o && decale(retour(o.P), file(o)); };
  let P;
  if (S.rond) { // par l'anneau, dans le sens de la circulation
    const { r } = S.rond, y = haut0(S), A = entre(ka), B = sort(kb), ang = (p) => Math.atan2(p[1] - c.z, p[0] - c.x), a0 = A ? ang(A.at(-1)) : kb * SIX + 2, a1 = B ? ang(B[0]) : kb * SIX; let t = (a0 - a1) % 6.2832; if (t <= 0.05) t += 6.2832; if (t < 0) t += 6.2832;
    const n = Math.max(2, Math.ceil(t * r / 0.05)), arc = Array.from({ length: n + 1 }, (_, i) => { const x = a0 - t * i / n; return [c.x + Math.cos(x) * r, c.z + Math.sin(x) * r, y]; }); P = [...(A ? A.slice(0, -2) : []), ...arc.slice(A ? 1 : 0, B ? -1 : undefined), ...(B ? B.slice(2) : [])];
  } else {
    const { main, axe } = S, M = main.P, n = M.length - 1, pied = (k) => { const p = S.sorties.get(k)?.P.pied; return p ? Math.max(1, M.indexOf(p)) : k === axe[0] ? 0 : k === axe[1] ? n : -1; };
    const ib = Math.max(0, pied(kb)), ia = a ? Math.max(0, pied(ka)) : n >> 1, seg = ia <= ib ? M.slice(ia, ib + 1) : retour(M.slice(ib, ia + 1)), A = a && entre(ka), B = sort(kb);
    let X = seg.length > 1 ? decale(seg, file(main)) : []; if (A) X = X.slice(3); if (B) X = X.slice(0, -3); P = [...(A || []), ...X, ...(B || [])]; if (P.length < 2) P = seg.length > 1 ? seg : [M[0], M[1]];
  }
  P = lisse(P.map(p => [p[0], p[1], p[2]]), 0.04); const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + long(P[i - 1], P[i])); const R = { P, s, L: s.at(-1) || 1e-3, arrets: [] };
  // arrets : là où ce chemin croise la voie, [distance de la ligne d'arrêt, distance où la voie est franchie, le passage à niveau, son côté] ; jamais de ligne entre deux croisements proches
  if (S.train && S.niveaux.length) for (const X of croisements(P, S.train)) {
    const i = P.reduce((m, p, i) => (long(p, [X.x, X.z]) < long(P[m], [X.x, X.z]) ? i : m), 0), N = S.niveaux.reduce((m, N) => (Math.hypot(N.x - X.x, N.z - X.z) < Math.hypot(m.x - X.x, m.z - X.z) ? N : m)), av = R.arrets.at(-1), pres = (p) => S.train.some(q => long(p, q) < 0.14);
    let a = i, z = i; while (a > 0 && (pres(P[a]) || s[i] - s[a] < N.d)) a--; while (z < P.length - 1 && pres(P[z])) z++; // (un chemin en biais s'arrête plus tôt : jamais contre la voie)
    if (av && s[a] < av[1] + 0.03) av[1] = s[z]; else R.arrets.push([Math.max(0.005, s[a]), s[z], N, N.r[0] * X.r[0] + N.r[1] * X.r[1] > 0 ? 0 : 1]);
  }
  const X = roads.carrefours?.get(c), N = X && a && X.E.get(ka); // (des feux : la ligne d'arrêt de ce côté ; Carrefours.js)
  if (N) { const i = devant(X, P); if (i > 1) R.arrets.push([Math.max(0.005, s[i] - 0.03), s[i] + 0.02, N, 0]); }
  S.cache.set(cle, R); return R;
}
/** Le rang du premier point du chemin P dans le carrefour X (X.J : là où ses rues se rejoignent ; -1 : aucun). */
export const devant = (X, P) => P.findIndex(p => X.J.some(j => Math.hypot(p[0] - j[0], p[1] - j[1]) < X.r));
const haut0 = (S) => (S.c.river && !S.c.rail ? S.c.h + PONT : S.c.h);
export const YAUTO = Y1 + 0.002;

/** Les barrières et les feux des passages à niveau ; N.clos : un train arrive ou passe ; N.ferme (0 à 1) : les barrières. */
export class Passages {
  constructor(e, mat) { this.e = e; this.mat = mat; this.liste = []; this.v = 0; }
  refaire(liste) {
    for (const m of [this.bras, this.feux]) if (m) { this.e.scene.remove(m); m.geometry.dispose(); m.dispose(); } this.bras = this.feux = null; const avant = this.liste; this.liste = liste; this.v++;
    for (const N of liste) { const A = avant.find(M => Math.hypot(M.x - N.x, M.z - N.z) < 0.05); N.ferme = A?.ferme || 0; N.clos = A?.clos || false; N.files = [[], []]; N.vu = -1; }
    if (!liste.length) return; const g = new Geo(), n = 12; for (let i = 0; i < n; i++) g.box(1 / n * 0.98, 0.006, 0.005, i % 2 ? BLANC : ROUGE, { x: (i + 0.5) / n, y: -0.003 }); g.box(0.09, 0.012, 0.009, SOMBRE, { x: -0.05, y: -0.006 });
    this.bras = new THREE.InstancedMesh(g.build(), this.mat, liste.length * 2); this.bras.castShadow = true; this.feux = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), liste.length * 4);
    const m = new THREE.Matrix4(), c = new THREE.Color(0x551a16); liste.forEach((N, i) => N.poteaux.forEach((p, j) => p.feux.forEach((f, k) => { const n = i * 4 + j * 2 + k; this.feux.setMatrixAt(n, m.makeTranslation(...f)); this.feux.setColorAt(n, c); })));
    for (const x of [this.bras, this.feux]) { x.frustumCulled = false; x.name = 'passages'; this.e.scene.add(x); }
  }
  update(dt, t, trains) {
    if (!this.liste.length) return; const m = Passages.m ||= new THREE.Matrix4(), q = Passages.q ||= new THREE.Quaternion(), E = Passages.E ||= new THREE.Euler(), p = Passages.p ||= new THREE.Vector3(), s = Passages.s ||= new THREE.Vector3(), c = Passages.c ||= new THREE.Color(); let bouge = false, feu = false;
    for (const N of this.liste) { if (!N.clos && !N.ferme && N.files.some(F => F.length) && (N.vide = (N.vide || 0) + dt) > 8) { N.files = [[], []]; N.vide = 0; } N.clos = false; } // (une voiture retirée du jeu ne garde pas sa place dans la file)
    for (const tr of trains) if (tr.genre !== 'tram') { const u = tr.u * tr.L, l = tr.long || 0; for (const [N, d] of croisees(this, tr)) { const devant = tr.dir > 0 ? d - u : u - l - d; if ((devant > 0 && devant < 1.9) || (d > u - l - 0.2 && d < u + 0.2)) N.clos = true; } }
    this.liste.forEach((N, i) => {
      const but = N.clos ? 1 : 0; if (N.ferme !== but || N.vu < 0) { N.ferme += Math.sign(but - N.ferme) * Math.min(dt * 0.9, Math.abs(but - N.ferme)); bouge = true; N.poteaux.forEach((o, j) => { q.setFromEuler(E.set(0, o.ry, (1 - N.ferme) * 1.35, 'YXZ')); this.bras.setMatrixAt(i * 2 + j, m.compose(p.set(o.x, o.y, o.z), q, s.set(o.l, 1, 1))); }); }
      const vu = N.clos ? 1 + (Math.sin(t * 7) > 0) : 0; if (vu !== N.vu) { N.vu = vu; feu = true; for (let k = 0; k < 4; k++) this.feux.setColorAt(i * 4 + k, c.setHex(vu && k % 2 === vu - 1 ? 0xff3a2a : 0x551a16)); }
    });
    if (bouge) this.bras.instanceMatrix.needsUpdate = true; if (feu) this.feux.instanceColor.needsUpdate = true;
  }
}
/** Les passages à niveau [N, distance depuis le début de la ligne] sur la voie du train ou du tram tr. */
export function croisees(P, tr) {
  if (tr.croix?.v === P.v && tr.croix.curve === tr.curve) return tr.croix.l; const n = Math.ceil(tr.L / 0.04), pts = tr.curve.getSpacedPoints(n), l = [];
  for (const N of P.liste) { let d = 0.07, s = -1; pts.forEach((p, i) => { const q = Math.hypot(p.x - N.x, p.z - N.z); if (q < d) { d = q; s = i / n * tr.L; } }); if (s >= 0) l.push([N, s]); }
  tr.croix = { v: P.v, curve: tr.curve, l }; return l;
}
