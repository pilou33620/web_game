// ─────────────────────────────────────────────────────────────
//  Ce qui relie deux quartiers : l'eau d'une station d'épuration (un petit canal de pierre : des roseaux dans la campagne, un quai contre un quartier, une rangée d'arbres le long d'une route, un pont où une rue le traverse), la chaleur d'une usine (un tuyau enterré :
//  la tranchée refermée, ses plaques, un peu de vapeur l'hiver), le digesteur d'une ferme qui fait du gaz, et les lignes à haute tension.
//  Tout suit les bords des cases, où il n'y a ni rue ni maison ; un pylône se dresse tous les deux coins.
//  set({ tuyaux: [{ de, vers: [cases], id: 'chaleur' | 'eau' | 'gaz' }], lignes: [[case, case]] })
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { CORNERS } from './hex.js';
import { CATALOG, banlieue, rueDeBanlieue, voie } from './Buildings.js';
import { roseau, touffe } from './Rivers.js';
import { makeRng } from './noise.js';
import { SAISON, saisonne } from './shared.js';

const O = new THREE.Object3D(), C = new THREE.Color(), PI3 = Math.PI / 3, GRIS = 0xaeb6bd, PIERRE = 0xc9bfa8, BOIS = 0x7a5638;
const doux = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, lin = (hex, k = 1) => { C.set(hex); return [C.r * k, C.g * k, C.b * k]; };
const EAU = 0.036, BORD = 0.05, ROND = 0.18, SOL = 0.004; // (demi-largeur de l'eau, puis avec la margelle ; rayon des virages ; juste au-dessus de l'herbe)

/** Le sol au bord de la case c : celui d'un quartier est un peu plus haut que l'herbe. */
const quartier = (c) => { const d = CATALOG[c?.building?.type]; return d?.cat === 'quartiers' && d.quartier !== 'agricole' && d.quartier !== 'reserve'; };
/** La demi-largeur de la rue qui va de la case r vers v (trottoirs compris). */
const large = (r, v, T) => { const S = T?.get(r), k = r.n.indexOf(v), o = S?.tronçons?.find(o => (o === S.main ? S.axe.includes(k) : o.k === k)); return o ? o.demi + o.trot : 0; };
/** Une rue passe-t-elle de c à d ? (T : le tracé des routes, qui dit vers quels côtés chacune va) */
const traverse = (c, d, T) => {
  if (!c || !d) return false; const vers = (r, v) => T.get(r).att.has(r.n.indexOf(v));
  if (c.road || d.road) return [[c, d], [d, c]].every(([r, v]) => !r.road || (T?.get(r)?.att ? vers(r, v) : v.road || v.building));
  return voie(c, d) || [[c, d], [d, c]].some(([v, l]) => !l.building && banlieue(l) && rueDeBanlieue(l, v));
};
const sol = (c) => (c ? Math.max(0.01, c.h) + (c.building ? 0.018 : 0) : 0.01);
/** Un bassin rond, où un canal se partage, commence ou finit. */
const bassin = () => geoDe(g => g.add(new THREE.LatheGeometry([[0.074, -0.08], [0.072, 0.022], [0.056, 0.022], [0.056, 0.002]].map(p => new THREE.Vector2(...p)), 18), PIERRE));
/** La vanne au bout du canal : deux poteaux, la pelle de bois et sa roue. */
const vanne = () => geoDe(g => { for (const s of [-1, 1]) g.box(0.008, 0.07, 0.008, BOIS, { x: s * 0.044 }); g.box(0.104, 0.008, 0.011, BOIS, { y: 0.066 }); g.box(0.078, 0.03, 0.004, 0x94694a, { y: 0.012 }); g.box(0.004, 0.034, 0.004, GRIS, { y: 0.04 }); g.cyl(0.013, 0.013, 0.003, 10, 0x3f6f9a, { y: 0.076 }); });
/** L'entrée du canal sous une rue (vers z) : un petit mur de pierre et son arche sombre. */
const arche = () => geoDe(g => { g.box(0.15, 0.036, 0.012, PIERRE, { y: 0.002, z: -0.006 }); g.box(0.158, 0.006, 0.018, 0xb3a88f, { y: 0.038, z: -0.006 }); g.box(EAU * 1.7, 0.012, 0.002, 0x1d2428, { y: 0.008, z: 0.001 }); g.add(new THREE.CircleGeometry(EAU * 0.85, 12, 0, Math.PI).scale(1, 0.36, 1), 0x1d2428, { y: 0.02, z: 0.002 }); });
/** Un iris au bord de l'eau, haut de 1. */
const iris = (c) => () => geoDe(g => { for (const [x, z, h] of [[0, 0, 0.8], [0.2, 0.1, 0.62], [-0.14, 0.18, 0.7]]) { g.cyl(0.018, 0.024, h, 3, 0x5f9a45, { x, z }); g.ball(0.1, c, { x, y: h + 0.05, z, sy: 0.8 }, 0); g.ball(0.045, 0xffe27a, { x, y: h + 0.12, z }, 0); } });
/** La plaque d'un tuyau enterré, dans son carré de béton. */
const plaque = () => geoDe(g => { g.box(0.062, 0.003, 0.062, 0xb9b6ad); g.cyl(0.024, 0.024, 0.002, 16, 0x54585e, { y: 0.003 }); g.cyl(0.018, 0.018, 0.0012, 12, 0x6d727a, { y: 0.005 }); for (const a of [0, 1]) g.box(0.03, 0.0008, 0.003, 0x54585e, { y: 0.0062, ry: a * Math.PI / 2 }); });
/** Le quai : un banc face à l'eau (vers z), un arbre d'alignement (tronc, houppier haut de 1), le pont de dalles et la passerelle entre deux quais. */
const banc = () => geoDe(g => { for (const s of [-1, 1]) g.box(0.003, 0.009, 0.012, 0x3f454b, { x: s * 0.018 }); g.box(0.046, 0.0025, 0.013, 0xa8794c, { y: 0.009 }); g.box(0.046, 0.01, 0.0025, 0xa8794c, { y: 0.012, z: -0.007 }); });
const tronc = () => geoDe(g => { g.cyl(0.02, 0.02, 0.002, 10, 0x6b5a45); g.cyl(0.0055, 0.008, 0.075, 6, 0x8a7355); });
const houppier = () => geoDe(g => { g.ball(0.044, 0xffffff, { y: 0.098, sy: 1.1 }, 1); g.ball(0.028, 0xf0f0f0, { x: 0.022, y: 0.078, z: 0.012 }, 1); });
const tablier = () => geoDe(g => { g.box(0.24, 0.016, 0.15, 0xcfc6b4); for (let k = 0; k < 6; k++) g.box(0.036, 0.0165, 0.146, k % 2 ? 0xd8d0c0 : 0xc4baa6, { x: (k - 2.5) * 0.04 }); });
const passerelle = () => geoDe(g => { const n = 8, y = (k) => 0.022 + 0.026 * Math.sin(k / n * Math.PI), x = (k) => (k / n - 0.5) * 0.17; for (let k = 0; k < n; k++) { g.box(0.023, 0.004, 0.046, 0x9a7048, { x: x(k + 0.5), y: y(k + 0.5) }); for (const s of [-1, 1]) { g.seg([x(k), y(k) + 0.024, s * 0.022], [x(k + 1), y(k + 1) + 0.024, s * 0.022], 0.0022, 0x3f6f5a); g.seg([x(k + 0.5), y(k + 0.5), s * 0.022], [x(k + 0.5), y(k + 0.5) + 0.024, s * 0.022], 0.0016, 0x3f6f5a); } } });
/** Le petit local où la chaleur arrive. */
const local = () => geoDe(g => { g.box(0.07, 0.042, 0.046, 0xf0ebe0, { y: 0.004 }); g.box(0.076, 0.006, 0.052, 0x8a939b, { y: 0.046 }); g.box(0.016, 0.028, 0.003, 0xc9826a, { x: -0.016, y: 0.004, z: 0.024 }); g.cyl(0.006, 0.006, 0.034, 8, GRIS, { x: 0.02, y: 0.05 }); });
const digesteur = () => geoDe(g => { // deux cuves à bâche bombée, la torchère, le petit local
  for (const [x, r, c] of [[-0.075, 0.066, 0x5fa85a], [0.07, 0.05, 0x78bd6a]]) { g.cyl(r, r, 0.036, 20, 0xe6e0d2, { x }); g.add(new THREE.SphereGeometry(r * 1.02, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), c, { x, y: 0.036 }); g.cyl(r * 1.03, r * 1.03, 0.006, 20, 0x3f7a42, { x, y: 0.033 }); }
  g.seg([-0.075, 0.02, 0.066], [0.07, 0.02, 0.066], 0.006, 0xf2c23a); g.box(0.05, 0.034, 0.03, 0xd8d2c4, { x: 0.0, z: 0.09 }); g.box(0.056, 0.006, 0.036, 0x3f7a42, { x: 0.0, y: 0.034, z: 0.09 }); g.cyl(0.005, 0.005, 0.12, 6, GRIS, { x: 0.14 }); g.cone(0.009, 0.026, 6, 0xffb03a, { x: 0.14, y: 0.12 });
});
const pylone = () => geoDe(g => { // les bras le long de x, les fils partent le long de z
  const C = 0x8f99a3, w = 0.05; g.box(0.13, 0.25, 0.13, 0xb8b2a6, { y: -0.23 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.seg([x * w, 0.02, z * w], [x * 0.01, 0.62, z * 0.01], 0.0055, C);
  for (const y of [0.16, 0.3, 0.43]) { const k = w * (1 - y / 0.75); for (const s of [-1, 1]) { g.seg([-k, y, s * k], [k, y, s * k], 0.004, C); g.seg([s * k, y, -k], [s * k, y, k], 0.004, C); } } for (const s of [-1, 1]) for (const [y0, y1] of [[0.02, 0.16], [0.16, 0.3], [0.3, 0.43]]) { const a = w * (1 - y0 / 0.75), b = w * (1 - y1 / 0.75); g.seg([-a, y0, s * a], [b, y1, s * b], 0.0032, C); g.seg([s * a, y0, a], [s * b, y1, -b], 0.0032, C); }
  for (const [y, l] of [[0.5, 0.15], [0.59, 0.11]]) { g.seg([-l, y, 0], [l, y, 0], 0.006, C); for (const s of [-1, 1]) { g.seg([s * l, y, 0], [0, y + 0.045, 0], 0.0035, C); g.cyl(0.006, 0.006, 0.035, 6, 0x4f7f6a, { x: s * l * 0.95, y: y - 0.037 }); } } g.cone(0.012, 0.05, 4, C, { y: 0.62 });
});

export class Reseaux {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'reseaux'; engine.scene.add(this.group); this.geos = {}; this.vu = ''; this.plaques = []; this.suivis = new Set(); /* les cases dont le dessin dépend */ this.bords = new Map(); /* case → les côtés où passe un canal : maisons et décor lui laissent la place (Buildings.rive) */ this.matFil = new THREE.LineBasicMaterial({ color: 0x3a424a, transparent: true, opacity: 0.75 }); for (const ev of ['roads', 'buildings']) engine.on?.(ev, () => { this.sale = true; }); }
  lots(nom, faire, L, mat = this.mat) { if (!L.length) return; const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), mat, L.length); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; L.forEach(([x, y, z, ry, rx = 0, s = 1, c], i) => { O.position.set(x, y, z); O.rotation.set(rx, ry, 0, 'YXZ'); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (c != null) m.setColorAt(i, C.set(c)); }); this.group.add(m); }
  /** Le coin k de la case c : { x, z, y, cases } (partagé par trois cases, posé sur la plus haute). */
  coin(c, k) { const V = [c, c.n[(k + 5) % 6], c.n[k]].filter(Boolean); return { x: c.x + CORNERS[k][0], z: c.z + CORNERS[k][1], y: Math.max(0.01, ...V.map(v => v.h)), V, cle: Math.round((c.x + CORNERS[k][0]) * 40) + ',' + Math.round((c.z + CORNERS[k][1]) * 40) }; }
  /** Le plus court chemin de bord en bord, d'un coin de a à un coin de b : [coins] (vide : trop loin, ou coupé par la mer ou la montagne). */
  chemin(a, b, mer = false, sec = false) { // (sec : sans couper une rivière)
    const buts = new Set(CORNERS.map((_, k) => this.coin(b, k).cle)), vus = new Map(), file = []; for (let k = 0; k < 6; k++) { const s = this.coin(a, k); s.de = null; if (!vus.has(s.cle)) { vus.set(s.cle, s); file.push(s); } }
    for (let i = 0; i < file.length && i < 6000; i++) {
      const s = file[i]; if (buts.has(s.cle)) { const L = []; for (let x = s; x; x = x.de) L.push(x); return L.reverse(); }
      for (const c of s.V) for (let k = 0; k < 6; k++) { const o = this.coin(c, k), d = Math.hypot(o.x - s.x, o.z - s.z); if (d > 1.02 || d < 0.5 || vus.has(o.cle)) continue; if (!mer && o.V.some(v => v.h < 0) && o.V.filter(v => v.h < 0).length > 1) continue; if (o.V.every(v => v.mont) || (sec && s.V.filter(v => v.river && o.V.includes(v)).length > 1)) continue; o.de = s; vus.set(o.cle, o); file.push(o); }
    }
    return [];
  }
  set({ tuyaux = [], lignes = [] } = {}) {
    this.demande = { tuyaux, lignes }; const G = this.e.grid, cle = () => (tuyaux.length || lignes.length ? JSON.stringify([tuyaux, lignes, SAISON.v]) + [...this.suivis].map(c => (c.road ? 'r' + (this.e.roads?.traces.get(c)?.large ?? '') + [...(this.e.roads?.traces.get(c)?.att?.keys() || [])] : c.building ? c.building.type + c.building.variant : '-')).join() : ''); if (cle() === this.vu) return; // (une rue de plus : un pont de plus ; une saison : d'autres roseaux)
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } this.plaques = []; this.suivis = new Set(); if (!G) return; const B = this.e.buildings; this.mat = B.bodyMat.userData.plain || B.bodyMat;
    const avant = JSON.stringify([...this.bords]), bords = this.bords = new Map(), eau = this.cours(tuyaux.filter(t => t.id === 'eau'), bords), chaud = this.cours(tuyaux.filter(t => t.id === 'chaleur')); if (JSON.stringify([...bords]) !== avant) { if (this.e.roads) this.e.roads.decorSale = true; if (this.e.liaisons) { this.e.liaisons.dirty = true; this.e.liaisons.attente = 3; } } if (eau.L.length) this.canal(eau); if (chaud.L.length) this.tranchee(chaud);
    this.lots('gaz', digesteur, tuyaux.filter(t => t.id === 'gaz').map(t => { const c = G.cells[t.de], gene = (v) => (!v ? 0 : v.road ? 2 : v.building ? 1 : 0); let k = 0; for (let j = 1; j < 6; j++) if (gene(c.n[j]) < gene(c.n[k])) k = j; const a = k * PI3; return [c.x + Math.cos(a) * 0.8 - Math.sin(a) * 0.31, c.h + 0.026, c.z + Math.sin(a) * 0.8 + Math.cos(a) * 0.31, -a - Math.PI / 2, 0, 0.75]; }));
    this.tendre(lignes); this.vu = cle();
  }
  /** Les cours à dessiner, sans repasser deux fois au même bord : { L: [points d'un bout à l'autre], noeuds: les coins où ils se rejoignent, bouts }. */
  cours(T, bords) {
    const G = this.e.grid, faits = new Set(), R = [], vus = new Set(), noeuds = new Map(), bouts = [], poses = new Set();
    const fin = (c, s) => { const l = Math.hypot(c.x - s.x, c.z - s.z), p = { x: s.x + (c.x - s.x) / l * 0.17, z: s.z + (c.z - s.z) / l * 0.17, y: sol(c), cle: c.i + ':' + s.cle, base: sol(c) }; if (poses.has(p.cle)) return null; poses.add(p.cle); bouts.push({ ...p, a: Math.atan2(c.x - s.x, c.z - s.z) }); return p; };
    for (const t of T) for (const i of t.vers) {
      const a = G.cells[t.de], b = G.cells[i], droit = this.chemin(a, b), sec = bords ? this.chemin(a, b, false, true) : [], L = (sec.length && sec.length <= droit.length + 3 ? sec : droit).map(s => ({ ...s, y: Math.max(...s.V.map(sol)) })); if (!L.length) continue; for (const s of L) for (const v of s.V) this.suivis.add(v); const D = fin(a, L[0]), F = fin(b, L.at(-1)); let run = D ? [D, { ...L[0], base: D.base }] : [L[0]]; if (!D) noeuds.set(L[0].cle, L[0]);
      const clore = () => { if (run.length > 1) { R.push(run); for (const s of run) vus.add(s.cle); } };
      for (let k = 1; k < L.length; k++) {
        const s = L[k - 1], o = L[k], e = [s.cle, o.cle].sort().join(); if (faits.has(e)) { clore(); run = [o]; noeuds.set(o.cle, o); continue; } if (vus.has(o.cle)) noeuds.set(o.cle, o); faits.add(e);
        const [c, d] = s.V.filter(v => o.V.includes(v)), rue = traverse(c, d, this.e.roads?.traces), riv = !bords && c?.river && d?.river, demi = riv ? 0.24 : rue ? 0.03 + Math.max(0.045, large(c, d, this.e.roads?.traces), large(d, c, this.e.roads?.traces)) : 0;
        run.push({ ...o, base: Math.max(sol(c), sol(d)), rue: demi, pave: !!(c?.building && d?.building), riv, c, d }); if (bords && c && d) for (const [u, w] of [[c, d], [d, c]]) bords.set(u.i, (bords.get(u.i) || new Set()).add(u.n.indexOf(w)));
      }
      if (F) run.push({ ...F }); else noeuds.set(L.at(-1).cle, L.at(-1)); clore();
    }
    return { L: R.map(r => this.arrondir(r, noeuds)), noeuds: [...noeuds.values()], bouts };
  }
  /** Le tracé P (coins ; base et rue : du bord qui y mène) en points serrés, virages arrondis sauf aux noeuds : [{ x, y, z, nx, nz, d, rue }]. */
  arrondir(P, noeuds) {
    const S = [], h = (e, l, t) => { const u = Math.min(t, l - t), s = t < l / 2 ? P[e - 1] : P[e]; return P[e].base + (s.y - P[e].base) * (1 - doux(0, 0.115, u)); };
    for (let e = 1; e < P.length; e++) {
      const a = P[e - 1], b = P[e], l = Math.hypot(b.x - a.x, b.z - a.z), rond = (k) => k > 0 && k < P.length - 1 && !noeuds.has(P[k].cle), r = Math.min(ROND, l * 0.45), t0 = rond(e - 1) ? Math.min(r, Math.hypot(a.x - P[e - 2].x, a.z - P[e - 2].z) * 0.45) : 0, t1 = rond(e) ? Math.min(r, Math.hypot(P[e + 1].x - b.x, P[e + 1].z - b.z) * 0.45) : 0, rue = b.rue || 0, C2 = this.cotes(a, b), C3 = this.cotes(b, P[e + 1]);
      const T = new Set([t0, l - t1, l / 2]), n = Math.max(1, Math.round((l - t0 - t1) / 0.05)); for (let k = 1; k < n; k++) T.add(t0 + (l - t0 - t1) * k / n); if (rue) for (const s of [-rue, rue]) T.add(l / 2 + s);
      for (const t of [...T].sort((x, y) => x - y)) S.push({ x: a.x + (b.x - a.x) * t / l, z: a.z + (b.z - a.z) * t / l, y: h(e, l, t), rue: rue && Math.abs(t - l / 2) < rue - 1e-6 ? 2 : rue && Math.abs(t - l / 2) < rue + 1e-6 ? 1 : 0, cotes: C2, mi: Math.abs(t - l / 2), pave: b.pave ? rue : 0, riv: b.riv });
      if (t1) { const c = P[e + 1], m = Math.hypot(c.x - b.x, c.z - b.z), A = S.at(-1), B = { x: b.x + (c.x - b.x) * t1 / m, z: b.z + (c.z - b.z) * t1 / m }; for (let k = 1; k < 6; k++) { const u = k / 6, v = 1 - u; S.push({ x: v * v * A.x + 2 * u * v * b.x + u * u * B.x, z: v * v * A.z + 2 * u * v * b.z + u * u * B.z, y: u < 0.5 ? h(e, l, l - t1 * (1 - 2 * u)) : h(e + 1, m, t1 * (2 * u - 1)), rue: 0, cotes: u < 0.5 ? C2 : C3, mi: 1 }); } }
    }
    let d = 0; S.forEach((p, i) => { const u = S[Math.max(0, i - 1)], v = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(v.x - u.x, v.z - u.z) || 1; p.nx = (v.z - u.z) / l; p.nz = -(v.x - u.x) / l; if (i) d += Math.hypot(p.x - u.x, p.z - u.z); p.d = d; }); return S;
  }
  /** Ce qui borde le tracé de a à b, à sa gauche puis à sa droite : 'quai' (un quartier), 'route', ou '' (la campagne). */
  cotes(a, b) { const l = (v) => (quartier(v) ? 'quai' : v?.road && !b.rue ? 'route' : ''); if (!b?.c) return ['', '']; const { c, d } = b, k = (c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x) > 0; return k ? [l(d), l(c)] : [l(c), l(d)]; }
  /** Ajoute une bande de points (rangs de même longueur : [x, y, z, ...attributs]) ; un rang nul la coupe. */
  bande(rangs, attrs, mat, ordre = 0) {
    const P = [], N = attrs.map(() => []), I = []; let avant = 0;
    for (const R of rangs) { if (!R) { avant = 0; continue; } const n = P.length / 3, m = R.length; for (const v of R) { P.push(v[0], v[1], v[2]); let k = 3; attrs.forEach(([, t], i) => { for (let j = 0; j < t; j++) N[i].push(v[k++]); }); } if (avant) for (let k = 0; k < m - 1; k++) { const a = n - m + k, b = n + k; I.push(a, b, a + 1, a + 1, b, b + 1); } avant = 1; }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); attrs.forEach(([nom, t], i) => g.setAttribute(nom, new THREE.Float32BufferAttribute(N[i], t))); g.setIndex(I); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.renderOrder = ordre; o.userData.noAO = true; this.group.add(o);
  }
  /** L'eau nettoyée : un petit canal bordé de pierre, l'eau qui coule (celle des rivières), l'herbe, les roseaux et les iris de ses rives ; contre un quartier, un quai ; il passe sous les rues. */
  canal({ L, noeuds, bouts }) {
    const Ri = this.e.rivers, eau = [], rives = { '-1': [], 1: [] }, quai = { banc: [], tronc: [], houppier: [], passerelle: [], tablier: [], mat: [], lampe: [] }, P = [], K = [], murs = [], pl = { roseau: [], touffe: [], jaune: [], violet: [] }, S = SAISON.v, HERBE = [0xb5a878, 0x9fd35a, 0x8fbf4a, 0xb5a555][S];
    const face = (a, b, c, d, k) => { for (const p of [a, b, c, a, c, d]) { P.push(...p); K.push(...k); } }, plant = (nom, p, s, e, t, c) => pl[nom].push([p.x + p.nx * s * e, p.y + SOL - 0.004, p.z + p.nz * s * e, p.d * 40 % 6.28, 0, t, c]);
    for (const M of L) {
      const rng = makeRng('canal' + Math.round(M[0].x * 40) + ',' + Math.round(M[0].z * 40)); eau.push(null); rives[-1].push(null); rives[1].push(null); const pas = { '-1': 0.08, 1: 0.08 };
      M.forEach((p, i) => {
        const q = M[i + 1], at = (o, s, e, y) => [o.x + o.nx * s * e, o.y + SOL + y, o.z + o.nz * s * e]; if (p.rue > 1) { eau.push(null); rives[-1].push(null); rives[1].push(null); } else {
          eau.push([-1, 0, 1].map(s => [...at(p, s, EAU, 0.007), p.d, s, 0, 0, 0]));
          for (const s of [-1, 1]) rives[s].push(p.cotes[(s + 1) / 2] === 'quai' ? null : [[0.1, 0, 0], [0.072, 0.007, 0.9], [BORD, 0.012, 1]].map(([e, y, o], k) => [...at(p, s, e, y), ...lin(k ? HERBE : 0x8fa050, 0.85 + 0.2 * Math.sin(p.d * 9 + k * s)), o])); }
        if (p.mi < 0.01 && !p.rue && p.cotes[0] === 'quai' && p.cotes[1] === 'quai') quai.passerelle.push([p.x, p.y + SOL, p.z, Math.atan2(-p.nz, p.nx)]);
        if (p.mi < 0.01 && p.pave) quai.tablier.push([p.x, p.y + SOL, p.z, Math.atan2(-p.nz, p.nx)]);
        if (p.rue === 1) murs.push([p.x, p.y + SOL, p.z, Math.atan2(-p.nz, p.nx) + (q?.rue > 1 ? Math.PI : 0)]);
        if (!q || p.rue > 1 || q.rue > 1) return;
        for (const s of [-1, 1]) { const k = lin(rng.pick([PIERRE, 0xbdb39c, 0xd4cab4, 0xb0a790]), 0.92 + rng() * 0.14), F = (a, b, c, d) => (s > 0 ? face(a, b, c, d, k) : face(d, c, b, a, k)); // (la margelle : dessus, côté eau, côté rive)
          F(at(p, s, EAU, 0.018), at(q, s, EAU, 0.018), at(q, s, BORD, 0.018), at(p, s, BORD, 0.018)); F(at(p, s, EAU, -0.02), at(q, s, EAU, -0.02), at(q, s, EAU, 0.018), at(p, s, EAU, 0.018)); F(at(p, s, BORD, 0.018), at(q, s, BORD, 0.018), at(q, s, BORD, -0.1), at(p, s, BORD, -0.1));
          const bord = p.cotes[(s + 1) / 2], alea = p.cotes[(s + 1) / 2] === 'quai';
          if (alea) { const D = lin(rng.pick([0xd8d0c0, 0xcfc6b4, 0xe0d9ca]), 0.96 + rng() * 0.08), H = (a, b, c, d) => (s > 0 ? face(a, b, c, d, D) : face(d, c, b, a, D)); H(at(p, s, BORD, 0.014), at(q, s, BORD, 0.014), at(q, s, 0.108, 0.014), at(p, s, 0.108, 0.014)); H(at(p, s, 0.108, 0.014), at(q, s, 0.108, 0.014), at(q, s, 0.108, -0.06), at(p, s, 0.108, -0.06)); }
          if (p.rue || q.rue) continue;
          if (bord) { // (le quai : arbre, banc, arbre, réverbère… ; le long d'une route : une rangée d'arbres dans l'herbe)
            if (p.d < pas[s]) continue; const n = Math.round(pas[s] / (alea ? 0.11 : 0.19)), y = alea ? 0.014 : 0.004, ry = Math.atan2(-p.nx * s, -p.nz * s), O2 = at(p, s, alea ? 0.09 : 0.082, y); pas[s] = p.d + (alea ? 0.11 : 0.19);
            if (alea && n % 4 === 1) quai.banc.push([...at(p, s, 0.074, y), ry]); else if (alea && n % 4 === 3) { quai.mat.push([...O2, ry, 0, 0.42]); quai.lampe.push([...O2, ry, 0, 0.42]); } else { const [c, k] = saisonne('round', { color: rng.pick([0x6aa548, 0x7fb04a, 0x5f9a44]), dx: rng(), dz: 0.3, s: 1 }), t = 0.9 + rng() * 0.25; quai.tronc.push([...O2, rng() * 6, 0, t]); quai.houppier.push([...O2, rng() * 6, 0, t * (0.55 + 0.45 * k), c]); }
            if (alea) continue;
          }
          const dru = doux(-0.1, 0.7, Math.sin(p.d * 5.3 + s * 1.7) + 0.4 * Math.sin(p.d * 13 + s)), e = () => BORD + 0.008 + rng() * 0.026, teinte = (genre, c) => saisonne(genre, { color: c, dx: rng(), dz: 0, s: 1 }); // (les roseaux vont par bouquets)
          for (let n = 0; n < 2; n++) if (rng() < dru * 0.75) { const [c, k] = teinte('reed', 0x86a848); plant('roseau', p, s, e(), (0.05 + rng() * 0.05) * (0.6 + 0.4 * k), c); }
          if (rng() < 0.45) { const [c, k] = teinte('tuft', 0x7fae45); plant('touffe', p, s, e() + 0.012, (0.03 + rng() * 0.02) * k, c); }
          const [, f] = saisonne('flower', { color: 0, dx: 0, dz: 0, s: 1 }); if (f && rng() < (1 - dru) * 0.4) plant(rng() < 0.6 ? 'jaune' : 'violet', p, s, e(), (0.04 + rng() * 0.018) * f, null); }
      });
    }
    for (const c of [...noeuds, ...bouts]) { eau.push(null); for (const s of [-1, -0.5, 0, 0.5, 1]) { const w = Math.sqrt(1 - s * s * 0.999) * 0.058; eau.push([-1, 0, 1].map(k => [c.x + w * k, c.y + SOL + 0.0075, c.z + s * 0.058, s * 0.058, k * 0.5, 0, 0, 0])); } }
    this.bande(eau, [['aFlow', 2], ['aVif', 3]], Ri.waterMat, 2.5); for (const s of [-1, 1]) this.bande(s > 0 ? rives[s].map(R => R && [...R].reverse()) : rives[s], [['color', 4]], Ri.bankMat, -2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, Ri.decorMat); m.receiveShadow = m.castShadow = true; this.group.add(m);
    this.lots('bassin', bassin, [...noeuds, ...bouts].map(c => [c.x, c.y + SOL, c.z, 0])); this.lots('vanne', vanne, bouts.map(b => [b.x, b.y + SOL, b.z, b.a])); this.lots('arche', arche, murs);
    const Ro = this.e.roads; this.lots('banc', banc, quai.banc); this.lots('tronc', tronc, quai.tronc); this.lots('houppier', houppier, quai.houppier, Ri.decorMat); this.lots('tablier', tablier, quai.tablier); this.lots('passerelle', passerelle, quai.passerelle); if (Ro) { this.lots('mat', () => Ro.poleGeo.clone(), quai.mat); this.lots('lampe', () => Ro.headGeo.clone(), quai.lampe, Ro.winMat); }
    this.lots('roseau', roseau, pl.roseau, Ri.decorMat); this.lots('touffe', touffe, pl.touffe, Ri.decorMat); this.lots('irisJaune', iris(0xf4cf3a), pl.jaune, Ri.decorMat); this.lots('irisViolet', iris(0x8a6fd0), pl.violet, Ri.decorMat);
  }
  /** La chaleur : un tuyau enterré. La terre remuée où l'herbe repousse (du bitume neuf en travers des rues ; rien sur une rivière : il passe dessous), une plaque de temps en temps. */
  tranchee({ L, bouts }) {
    const Ri = this.e.rivers, terre = [], bitume = [], HERBE = lin([0x9c9468, 0x8fbf4a, 0x8ab048, 0xa8984e][SAISON.v]), TERRE = lin(0x8a6a48);
    for (const M of L) {
      terre.push(null); bitume.push(null); let n = 0.25;
      for (const p of M) {
        const at = (e, y) => [p.x + p.nx * e, p.y + SOL + y, p.z + p.nz * e], u = 0.5 + 0.5 * Math.sin(p.d * 8.3) * Math.sin(p.d * 21 + 1), k = TERRE.map((x, i) => x + (HERBE[i] - x) * u * 0.75), l = 0.03 + 0.007 * Math.sin(p.d * 31);
        if (p.rue < 2) terre.push([[-l - 0.02, 0, 0], [-l, 0.004, 0.85], [0, 0.007, 0.95], [l, 0.004, 0.85], [l + 0.02, 0, 0]].map(([e, y, o]) => [...at(e, y), ...k, o])); else terre.push(null); if (p.rue && !p.riv) bitume.push([-1, 1].map(s => [...at(s * 0.03, 0.004), ...lin(0x34373d), 0.8])); else bitume.push(null);
        if (!p.rue && p.d > n) { n = p.d + 0.55; this.plaques.push([p.x, p.y + SOL + 0.006, p.z, Math.atan2(-p.nz, p.nx)]); }
      }
    }
    this.bande(terre, [['color', 4]], Ri.bankMat, -2); this.bande(bitume, [['color', 4]], Ri.bankMat, -2); this.lots('plaque', plaque, this.plaques); this.lots('local', local, bouts.map(b => [b.x, b.y + SOL + 0.004, b.z, b.a]));
  }
  /** Les lignes à haute tension : un pylône tous les deux coins (et aux deux bouts), quatre fils qui pendent entre eux. */
  tendre(lignes) {
    const G = this.e.grid, pyl = new Map(), F = [], tendus = new Set();
    for (const [i, j] of lignes) {
      const L = this.chemin(G.cells[i], G.cells[j], true); if (!L.length) continue; const P = L.filter((_, k) => k % 2 === 0 || k === L.length - 1); if (P.length === 1) { pyl.set(P[0].cle, pyl.get(P[0].cle) || { ...P[0], a: 0 }); continue; }
      P.forEach((s, k) => { const u = P[Math.max(0, k - 1)], v = P[Math.min(P.length - 1, k + 1)]; if (!pyl.has(s.cle)) pyl.set(s.cle, { ...s, a: Math.atan2(v.x - u.x, v.z - u.z) }); });
      for (let k = 1; k < P.length; k++) { const a = pyl.get(P[k - 1].cle), b = pyl.get(P[k].cle), t = [a.cle, b.cle].sort().join(); if (tendus.has(t)) continue; tendus.add(t); const sens = Math.cos(a.a - b.a) < 0 ? -1 : 1;
        for (const [h, l] of [[0.463, 0.142], [0.553, 0.105]]) for (const s of [-1, 1]) { const A = [a.x + Math.cos(a.a) * l * s, a.y + h, a.z - Math.sin(a.a) * l * s], B = [b.x + Math.cos(b.a) * l * s * sens, b.y + h, b.z - Math.sin(b.a) * l * s * sens]; let p = A; for (let n = 1; n <= 6; n++) { const u = n / 6, q = [0, 1, 2].map(x => A[x] + (B[x] - A[x]) * u); q[1] -= 4 * u * (1 - u) * 0.09; F.push(...p, ...q); p = q; } } }
    }
    this.lots('pylone', pylone, [...pyl.values()].map(p => [p.x, p.y + 0.01, p.z, p.a])); if (F.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); this.group.add(new THREE.LineSegments(g, this.matFil)); }
  }
  update(dt = 0) {
    const d = this.e.rig?.dist ?? 0; this.group.visible = d < 130; if (this.vu && (this.sale || this.saison !== SAISON.v)) { this.sale = false; this.saison = SAISON.v; this.set(this.demande); }
    if (this.plaques.length && SAISON.v === 0 && d < 40 && Math.random() < dt * Math.min(6, this.plaques.length * 0.35)) { const p = this.plaques[Math.floor(Math.random() * this.plaques.length)]; this.e.particles?.emit('exhaust', p[0], p[1] + 0.01, p[2], 0, -0.25); } // (un peu de vapeur, l'hiver)
  }
}
