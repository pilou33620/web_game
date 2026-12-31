// ─────────────────────────────────────────────────────────────
//  Un cambriolage et sa course-poursuite (routes en style 'avenues'). vol(case, { arrete }) : le voleur sort du quartier, son sac sur l'épaule, et file en voiture ; la police arrive du commissariat relié
//  le plus proche, gyrophare bleu, et le prend en chasse. arrete : elle le rattrape, deux agents le tiennent à côté de sa voiture, puis tout le monde s'en va ; sinon il la sème, et elle abandonne.
//  e.police = e.add(new Police(e)), après e.vehicles et e.accidents.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo } from './models.js';
import { demiLargeurRoute } from './Buildings.js';

const NOIR = 0x1b1e26, PEAU = 0xe8bd94, BLEU = 0x24345c, BLANC = 0xf4f4f0, SAC = 0xb8925a, CASSE = 4, PRISE = 7, FIN = 60; // (secondes : sortir avec le sac, l'arrestation ; jamais plus longtemps)
/** Un petit personnage debout (z : devant lui), à la mesure des voitures : 'voleur' (marinière, bonnet, masque, sac), 'pris' (le même, mains en l'air) ou 'agent' (uniforme, casquette, bandes claires). */
export function silhouette(g, qui, o = {}) {
  const { x = 0, y = 0, z = 0, ry = 0 } = o, co = Math.cos(ry), si = Math.sin(ry), at = (a, h, b) => ({ x: x + a * co + b * si, y: y + h, z: z - a * si + b * co, ry }), P = (a, h, b) => { const q = at(a, h, b); return [q.x, q.y, q.z]; }, agent = qui === 'agent', haut = agent ? BLEU : BLANC;
  for (const s of [-1, 1]) { g.box(0.0062, 0.026, 0.0075, agent ? BLEU : NOIR, at(s * 0.0044, 0, s * (agent ? 0 : 0.002))); g.box(0.0066, 0.004, 0.0115, NOIR, at(s * 0.0044, 0, s * (agent ? 0 : 0.002) + 0.0018)); }
  g.box(0.018, 0.0235, 0.0105, haut, at(0, 0.026, 0)); if (!agent) for (let k = 0; k < 4; k++) g.box(0.0184, 0.0026, 0.0109, NOIR, at(0, 0.0285 + k * 0.0055, 0)); else { g.box(0.0184, 0.0032, 0.0109, 0xdfe6ee, at(0, 0.0355, 0)); g.box(0.0188, 0.0036, 0.0113, NOIR, at(0, 0.026, 0)); }
  g.ball(0.0074, PEAU, at(0, 0.057, 0), 2); if (agent) { g.cyl(0.0082, 0.0072, 0.0042, 14, BLEU, at(0, 0.0605, 0)); g.box(0.0105, 0.0011, 0.006, NOIR, at(0, 0.0608, 0.0078)); g.box(0.0032, 0.0026, 0.0008, 0xe8c040, at(0, 0.0615, 0.0082)); } else { g.ball(0.0078, NOIR, { ...at(0, 0.0605, -0.0006), sy: 0.62 }, 2); g.box(0.0118, 0.0027, 0.003, NOIR, at(0, 0.0567, 0.0062)); }
  const manche = agent ? BLEU : BLANC, bras = (s, a, b) => { g.seg(P(s * 0.0098, 0.0475, 0), P(...a), 0.0026, manche, 8); g.seg(P(...a), P(...b), 0.0022, manche, 8); g.ball(0.0027, agent ? PEAU : NOIR, at(...b), 1); };
  if (qui === 'pris') for (const s of [-1, 1]) bras(s, [s * 0.0165, 0.053, 0.001], [s * 0.0135, 0.066, 0.002]);
  else if (qui === 'voleur') { bras(1, [0.0135, 0.041, -0.003], [0.0095, 0.05, 0.006]); bras(-1, [-0.0145, 0.0385, 0.004], [-0.012, 0.0345, 0.012]); g.ball(0.0125, SAC, { ...at(0.006, 0.041, -0.0145), sy: 1.15 }, 2); g.cone(0.0052, 0.009, 8, SAC, at(0.0075, 0.051, -0.0098)); g.box(0.0045, 0.0055, 0.0008, 0x6a4a20, at(0.006, 0.0385, -0.0272)); }
  else { bras(1, [0.0132, 0.039, 0.004], [0.007, 0.0425, 0.0135]); bras(-1, [-0.0132, 0.0375, 0.001], [-0.0115, 0.0285, 0.0055]); }
  return g;
}

export class Police {
  constructor(engine) { this.e = engine; this.liste = []; this.geos = {}; }
  mesh(qui) { const V = this.e.vehicles, m = new THREE.Mesh(this.geos[qui] ||= silhouette(new Geo(), qui).build(), V.bodyMat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(demiLargeurRoute() / 0.105); m.visible = false; this.e.scene.add(m); return m; }
  /** La fuite : des rues ouvertes aux voitures, au plus n, en s'éloignant de loinDe ; sans passer deux fois au même endroit. */
  fuite(c, loinDe, sauf = [], n = 18) {
    const V = this.e.vehicles, L = [c]; for (let k = 0; k < n; k++) { const a = L.at(-1), l = a.n.filter(v => v?.road && !L.includes(v) && !sauf.includes(v) && V.passe(a, v) && !this.e.accidents?.en.has(v)); if (!l.length) break; const d = (v) => (loinDe ? Math.hypot(v.x - loinDe.x, v.z - loinDe.z) : Math.hypot(v.x - c.x, v.z - c.z)) + ((v.i * 7 + c.i) % 5) * 0.2; L.push(l.reduce((p, v) => (d(v) > d(p) ? v : p))); }
    return L;
  }
  /** Le cambriolage du quartier c ; faux si aucune rue n'en part (ou n'y mène la police qui doit l'arrêter), ou s'il y en a déjà un. */
  vol(c, { arrete = false } = {}) {
    const e = this.e, V = e.vehicles; if (e.roads?.style !== 'avenues' || !c?.building || this.liste.some(X => X.c === c)) return false;
    const V8 = (L) => (L.length > 9 ? L.slice(-9) : L), auto = (qui, ligne, t, guide) => { const v = { a: ligne[0], b: ligne[1], ligne, pas: 0, dir: 1, k: 1, t, speed: 1.8, urgence: qui, guide, vu: 1, g: V.voiture(V.modele(qui)) }; V.cars.push(v); return v; };
    // la police vient du commissariat relié (jamais montrée de plus loin que huit rues) ; la voiture du voleur attend dans la rue par où elle arrivera, ou dans une autre rue du quartier
    const venue = V.route(c, 'securite'); if (arrete && !venue) return false; // (aucune rue ne l'amène ici : plutôt rien qu'une fuite, le journal dira l'arrestation)
    const rue = venue?.at(-2)?.road && venue.at(-2), rues = rue ? [rue] : c.n.filter(v => v?.road && V.passe(c, v)), L = rues.map(v => this.fuite(v, rue ? venue.at(-3) : c, [c, ...(rue ? venue : [])])).sort((x, y) => y.length - x.length)[0]; if (!L || L.length < 4) return false;
    const X = { c, L, t: 0, arrete, phase: 'casse', voleur: this.mesh('voleur'), pris: null }; X.A = auto('voleur', L, 0.08, () => X.vA ?? 0); X.B = venue && auto('police', [...V8(rue ? venue.slice(0, -2) : venue), ...L], 0.5, () => X.vB ?? 0); this.liste.push(X); return true;
  }
  /** Le personnage m à côté de la voiture v : cote (droite), long (devant), à l'échelle des voitures ; il regarde vers ry de plus que la voiture. */
  poser(m, v, cote, long, ry = 0) { const a = v.g.rotation.y, k = demiLargeurRoute() / 0.105, p = v.g.position; m.visible = true; m.position.set(p.x + (Math.sin(a) * long - Math.cos(a) * cote) * k, p.y, p.z + (Math.cos(a) * long + Math.sin(a) * cote) * k); m.rotation.y = a + ry; }
  retirer(X) { for (const m of [X.voleur, ...(X.pris || [])]) this.e.scene.remove(m); for (const v of [X.A, X.B]) if (v) v.parti = true; this.liste.splice(this.liste.indexOf(X), 1); }
  clear() { for (const X of [...this.liste]) this.retirer(X); }
  update(dt) {
    for (const X of [...this.liste]) {
      X.t += dt; const { A, B } = X; if (X.t > FIN || !X.c.building) { this.retirer(X); continue; } const p = A.g.position, d = B ? Math.hypot(p.x - B.g.position.x, p.z - B.g.position.z) : 99, k = demiLargeurRoute() / 0.105, bout = A.pas >= Math.max(1, A.ligne.length - (X.arrete ? 5 : 2));
      const ou = (v) => v.pas + (v.ch ? v.d / v.ch.L : 0), ecart = B ? ou(A) + B.ligne.length - A.ligne.length - ou(B) : 99; // (de combien de cases elle est derrière lui, par les rues)
      const part = (v) => { v.rang = 9; if (v.vu === 0) v.parti = true; }; // (elle s'efface en une seconde)
      if (X.phase === 'casse') { // il court de la porte à sa voiture ; il part quand il est dedans et que la sirène approche
        X.vA = 0; X.vB = ecart > 1.2 ? 2.3 : ecart > 0.4 ? 0.7 : 0; const u = Math.min(1, X.t / CASSE); if (u < 1) { const dx = X.c.x - p.x, dz = X.c.z - p.z, l = Math.hypot(dx, dz) || 1, D = 0.06 * k + (1 - u) * 0.34; X.voleur.visible = true; X.voleur.position.set(p.x + dx / l * D, p.y + Math.abs(Math.sin(X.t * 11)) * 0.006 * k, p.z + dz / l * D); X.voleur.rotation.y = Math.atan2(-dx, -dz); } else X.voleur.visible = false;
        if (u >= 1 && (!B || ecart < 1.4 || X.t > 9)) X.phase = 'fuite';
      } else if (X.phase === 'fuite') {
        X.vA = X.arrete ? (A.pas >= A.ligne.length - 2 ? 0 : bout || X.t > 24 ? 0.5 : 1.6) : 2.3; X.vB = X.arrete ? (ecart < 0.2 ? X.vA + 0.3 : 1.95) : Math.max(0.6, 1.9 - (X.t - 4) * 0.06);
        if (X.arrete && ecart < 0.2 && d < 0.215 * k + 0.02) { X.phase = 'pris'; X.t0 = X.t; X.vA = X.vB = 0; X.pris = [this.mesh('pris'), this.mesh('agent'), this.mesh('agent')]; }
        else if (!X.arrete && bout) { X.fini ??= X.t; X.vA = 1; part(A); if (B) { X.vB = 0.7; if (X.t > X.fini + 3) part(B); } if (A.parti && (!B || B.parti)) this.retirer(X); }
      } else if (X.phase === 'pris') {
        const u = X.t - X.t0; this.poser(X.pris[0], A, 0.082, -0.01, -Math.PI / 2); this.poser(X.pris[1], A, 0.088, -0.048, 0); this.poser(X.pris[2], A, 0.088, 0.03, Math.PI); // (sur le trottoir d'à côté, l'agent de chaque côté)
        if (u > PRISE) { for (const m of X.pris) m.visible = false; part(A); X.vB = u > PRISE + 1.2 ? 1.1 : 0; if (u > PRISE + 4 || B.pas >= B.ligne.length - 2) part(B); if (B.parti) this.retirer(X); }
      }
    }
  }
}
