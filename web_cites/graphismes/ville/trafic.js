// ─────────────────────────────────────────────────────────────
//  Le trafic carrefour par carrefour (option « vie ») : chaque matin, les habitants vont travailler et les camions livrent, par le chemin le plus court. Leurs trajets s'additionnent rue par rue ;
//  une rue où passent plus de voitures qu'elle n'en laisse passer se bouche, et d'abord à ses carrefours ; une partie des conducteurs passe alors par une autre rue, si elle est plus rapide. Le matin et le soir, les rues
//  sont pleines ; la nuit, vides. La part des trajets pris dans un bouchon multiplie les bouchons de la ville (t.congestion).
//  État : ile.feux = [cases] (les carrefours à feux intelligents). t.rues : { flux : Map case → { n, cap, g, k, part, carrefour, feux }, bloques : la part des trajets pris dans un bouchon, detours : celle qui a changé de rue }
//  (g, k et e : ce que les habitants, les camions et les parents d'élèves remplissent de la rue ; part : remplie à la pire heure, 1 : pleine).
//  L'école : on y va à pied depuis ses voisins (ECOLE.pied cases) ; de plus loin, les parents conduisent les enfants à la plus proche, à 8 h et à 16 h.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { budgetDe, efficacite } from './gestion.js';
import { dist } from './simulation.js';

/** debit : ce qu'une rue laisse passer ; avenue, velos, travaux, accident, carrefour, feux : ce qu'il en reste (ou en plus) ; bus, tram, train : les habitants à côté d'une ligne qui laissent leur voiture ; camion : les trajets d'un point de camions ;
 *  libre et dur : ce que vaut la ville aux yeux de t.congestion quand rien n'est bouché, et ce qu'ajoutent les bouchons. */
export const TRAFIC = { debit: 4500, avenue: 2.2, velos: 0.95, travaux: 0.5, accident: 0.55, carrefour: 0.75, feux: 0.92, bus: 0.12, tram: 0.25, camion: 120, libre: 0.85, dur: 0.5, bouche: 1 };
export const ECOLE = { pied: 1, voiture: 0.6 }; // (voiture : les trajets par enfant qui habite trop loin)
export const FEUX = { nom: 'Feux intelligents', icone: '🚦', cout: 400, entretien: 5 };
/** Ce qui roule à chaque heure (0 à 23), par rapport à ce que la rue laisse passer dans le mois : les habitants vont et reviennent du travail, les camions livrent le jour. */
const GENS = [0.05, 0.05, 0.05, 0.05, 0.1, 0.3, 0.7, 1.1, 1.2, 0.95, 0.7, 0.65, 0.75, 0.7, 0.65, 0.75, 0.95, 1.15, 1.2, 0.9, 0.6, 0.4, 0.25, 0.1], CAMIONS = GENS.map((_, h) => (h > 5 && h < 20 ? 1 : 0.2)), JOUR = GENS.reduce((a, b) => a + b),
  CLASSE = GENS.map((_, h) => ({ 7: 0.5, 8: 1.2, 16: 1.1, 17: 0.4 })[h] || 0), CLASSES = CLASSE.reduce((a, b) => a + b);
/** La rue f à l'heure h : 0 vide, 1 pleine, plus : bouchée. */
export const remplie = (f, h) => f.g * GENS[h] + f.k * CAMIONS[h] + (f.e || 0) * CLASSE[h];
/** Les heures (0 à 23) où la rue f est bouchée. */
export const heuresBouchees = (f) => GENS.map((_, h) => h).filter(h => remplie(f, h) > TRAFIC.bouche);
/** À l'heure la plus chargée, la part des voitures de la rue f qui vont à l'école. */
export const partEcole = (f) => (f.e ? f.e * CLASSE[8] / remplie(f, 8) : 0);
/** La part des voitures qu'on voit rouler à l'heure h (1 : l'heure de pointe). */
export const presence = (h) => Math.max(0.07, GENS[h] / GENS[8]);
const PAS = { avenue: 2, rue: 3, quartier: 7, bouchon: 4 }; // (le temps de traverser une case : on prend l'avenue, on évite les rues d'un quartier ; bouchon : jusqu'à combien de fois ce temps en plus)

/** Les cases de l'île où l'on peut aller depuis c. */
const issues = (C, t, routes, Q, c) => C[c].v.filter(n => t.serv.has(n) && (routes.has(n) || Q.has(n)));
/** La rue c est un carrefour : trois rues ou quartiers au moins s'y rejoignent. */
export const carrefour = (m, ile, c) => { const occ = new Set([...ile.routes, ...ile.quartiers.map(q => q.c)]); return ile.routes.includes(c) && m.carte.cases[c].v.filter(n => occ.has(n)).length >= 3; };
export const feux = (ile) => (ile.feux || []).filter(c => ile.routes.includes(c));

/** Les trajets d'une ville pleine, rue par rue : { gens, camions, eleves } (Map case → trajets). ecoles : leurs cases ; detour : le temps en plus dans les rues chargées (Map), au tour-ième essai. Ne change que si la ville change : gardé d'un calcul à l'autre. */
function trajets(m, ile, t, lignes, ecoles, tour = 0, detour = new Map()) {
  const C = m.carte.cases, L = t.actifs.map(q => { const v = t.V.get(q); return { c: q.c, l: Math.round(v.logement / 50) * 50, s: ecoles.length && !ecoles.some(e => dist(C[e], C[q.c]) <= ECOLE.pied) ? Math.round(v.logement * (q.ages?.[0] ?? 0.2) * ECOLE.voiture / 20) * 20 : 0, e: Math.round(v.emplois / 50) * 50, k: Math.round(Math.max(0, v.voisinage.trafic?.[0] || 0) * 2) / 2, b: lignes(q) }; });
  const cle = JSON.stringify([L, ile.routes, ile.avenues, ile.pietonnes, ecoles, t.serv.size, [...detour]]), gardes = (ile._trajets ??= []); if (gardes[tour]?.cle === cle) return gardes[tour];
  const routes = new Set(ile.routes), av = new Set(ile.avenues), pi = new Set(ile.pietonnes), Q = new Map(L.map(x => [x.c, x])), gens = new Map(), camions = new Map(), eleves = new Map(), voisins = new Map(), buts = L.filter(x => x.e);
  const suite = (c) => { let v = voisins.get(c); if (!v) voisins.set(c, v = issues(C, t, routes, Q, c).filter(n => !pi.has(n))); return v; }, pas = (c) => (av.has(c) ? PAS.avenue : routes.has(c) ? PAS.rue : PAS.quartier + (tour && PAS.rue * PAS.bouchon)) + (detour.get(c) || 0); // (on ne coupe pas à travers les quartiers pour éviter un bouchon)
  for (const o of L) if (o.l || o.k) {
    // les plus courts chemins depuis ce quartier : à égalité, on se partage entre eux (files par temps de trajet : les pas sont de petits entiers)
    const D = new Map([[o.c, 0]]), S = new Map([[o.c, 1]]), avant = new Map(), ordre = [], files = [[o.c]];
    for (let d = 0; d < files.length; d++) for (const c of files[d] || []) {
      if (D.get(c) !== d || avant.get(c)?.vu) continue; (avant.get(c) || avant.set(c, []).get(c)).vu = true; ordre.push(c);
      for (const n of suite(c)) { const e = d + pas(n), x = D.get(n); if (x === undefined || e < x) { D.set(n, e); S.set(n, S.get(c)); avant.set(n, [c]); (files[e] ??= []).push(n); } else if (e === x) { S.set(n, S.get(n) + S.get(c)); avant.get(n).push(c); } }
    }
    /** Ceux qui partent d'ici vers les cases de W (case → leur part), rue par rue, en remontant les plus courts chemins. */
    const partager = (W, tot, cartes) => {
      const R = new Map(); for (const [c, w] of W) R.set(c, w / tot);
      for (let i = ordre.length - 1; i > 0; i--) { const c = ordre[i], r = R.get(c); if (!r) continue; if (routes.has(c)) for (const [M, n] of cartes) if (n) M.set(c, (M.get(c) || 0) + n * r); for (const p of avant.get(c)) R.set(p, (R.get(p) || 0) + r * S.get(p) / S.get(c)); }
    };
    if (o.s) { const e = ecoles.filter(c => D.has(c)).sort((a, b) => D.get(a) - D.get(b) || a - b)[0]; if (e != null) partager([[e, 1]], 1, [[eleves, o.s * (1 - o.b)]]); }
    let tot = 0; const W = new Map(); for (const b of buts) if (b.c !== o.c && D.has(b.c)) { const w = b.e / (4 + D.get(b.c)); W.set(b.c, w); tot += w; } if (!tot) continue;
    const soi = o.e / 4, dehors = tot / (tot + soi); partager(W, tot, [[gens, o.l * dehors * (1 - o.b)], [camions, o.k * TRAFIC.camion]]); // (ceux qui travaillent dans leur quartier ne prennent pas la rue)
  }
  return (gardes[tour] = { cle, gens, camions, eleves });
}

/** Le trafic du mois : pose t.rues et rend de combien il multiplie les bouchons de la ville. lignes(q) : la part de ses habitants qui prennent le bus, le tram ou le train ; camions(c) : ce qui reste des camions là ; travaux(c) : la rue est en travaux ; accident(c) : une voie y est bloquée ; ecoles : leurs cases. */
// (offre : les places des pôles de transports, des ports et des arrêts ; plus il y en a, moins on prend sa voiture)
export function rouler(m, ile, t, { lignes, camions, travaux, accident = () => false, ecoles = [] }) {
  const plein = t.logement ? Math.min(1, ile.pop / t.logement) : 0, offre = t.actifs.reduce((s, q) => s + t.V.get(q).transport, 0), k = ile.pop ? plein * (1 - Math.min(0.9, t.velos / ile.pop)) * ile.pop / (ile.pop + offre) : 0, av = new Set(ile.avenues), cy = new Set(ile.cyclables), fe = new Set(ile.feux), occ = new Set([...ile.routes, ...ile.quartiers.map(q => q.c)]), C = m.carte.cases, b = efficacite(budgetDe(ile, 'transports'));
  const flux = new Map(), gene = () => { let s = 0; for (const f of flux.values()) s += f.cap * Math.max(0, f.part - TRAFIC.bouche); return s; };
  for (const c of ile.routes) {
    if (!t.serv.has(c) || ile.pietonnes?.includes(c)) continue; let v = 0; for (const n of C[c].v) if (occ.has(n)) v++; const x = v >= 3;
    flux.set(c, { n: 0, cap: TRAFIC.debit * b * (av.has(c) ? TRAFIC.avenue : 1) * (cy.has(c) ? TRAFIC.velos : 1) * (x ? fe.has(c) ? TRAFIC.feux : TRAFIC.carrefour : 1) * (travaux(c) ? TRAFIC.travaux : 1) * (accident(c) ? TRAFIC.accident : 1), g: 0, k: 0, e: 0, part: 0, carrefour: x, feux: fe.has(c) });
  }
  // au premier tour, chacun prend le plus court ; puis un tiers des conducteurs, deux fois, reprend le plus rapide avec les bouchons du tour d'avant (sans bouchon, ou si c'est pire, on s'arrête là)
  const avant = new Map(); let total = 0, pris = 0, ailleurs = 0;
  for (let tour = 0; tour < 3; tour++) {
    const detour = new Map(); if (tour) { for (const [c, f] of flux) { const d = Math.round((av.has(c) ? PAS.avenue : PAS.rue) * Math.min(PAS.bouchon, Math.max(0, f.part - 0.8) * 2)); if (d) detour.set(c, d); } if (!detour.size) break; }
    const T = trajets(m, ile, t, lignes, ecoles, tour, detour), u = 1 / (tour + 1);
    const pire = gene(), garde = tour && [...flux.values()].map(f => ({ ...f }));
    for (const [c, f] of flux) { f.g += ((T.gens.get(c) || 0) * k / f.cap - f.g) * u; f.k += ((T.camions.get(c) || 0) * camions(c) / f.cap - f.k) * u; f.e += ((T.eleves.get(c) || 0) * k / f.cap - f.e) * u; f.part = Math.max(remplie(f, 8), remplie(f, 16), remplie(f, 18)); if (!tour) avant.set(c, f.g + f.k + f.e); }
    if (tour && gene() > pire) { let i = 0; for (const f of flux.values()) Object.assign(f, garde[i++]); break; }
  }
  for (const [c, f] of flux) { const x = f.g + f.k + f.e; f.n = Math.round(x * f.cap); total += x * f.cap; ailleurs += Math.max(0, x - avant.get(c)) * f.cap; for (let h = 0; h < 24; h++) { const p = remplie(f, h); if (p > TRAFIC.bouche) pris += ((f.g + f.k) * GENS[h] / JOUR + f.e * CLASSE[h] / CLASSES) * f.cap * Math.min(1, (p - TRAFIC.bouche) * 2); } f.cap = Math.round(f.cap); }
  const bloques = total ? pris / total : 0; t.rues = { flux, bloques, detours: total ? ailleurs / total : 0 }; return TRAFIC.libre + TRAFIC.dur * bloques;
}
/** Le bruit des bouchons à côté de la case c : la pire des rues voisines. */
export const klaxons = (C, rues, c) => Math.min(1.5, Math.max(0, ...C[c].v.map(n => (rues.flux.get(n)?.part || 0) - TRAFIC.bouche)));
/** L'attente dans la rue f à l'heure de pointe, en minutes : rien tant que ça roule, puis de plus en plus. */
export const attente = (f) => (f ? Math.round(Math.min(15, Math.max(0, f.part - 0.7) * 6) * (f.carrefour && !f.feux ? 1.2 : 1) * 10) / 10 : 0);
/** Les rues bouchées, la pire d'abord : [{ c, …flux }]. */
export const bouchons = (ile) => [...(ile._t.rues?.flux || [])].map(([c, f]) => ({ c, ...f })).filter(f => f.part > TRAFIC.bouche).sort((a, b) => b.part - a.part || a.c - b.c);
/** '' si la rue c peut recevoir des feux intelligents, sinon ce qui l'empêche. */
export const refusFeux = (m, ile, c) => (!ile.routes.includes(c) ? 'Il faut une route de votre île' : ile.feux?.includes(c) ? 'Déjà des feux intelligents' : ile.pietonnes?.includes(c) ? 'Pas de voitures dans cette rue piétonne' : !carrefour(m, ile, c) ? 'Il faut un carrefour : trois rues ou quartiers qui se rejoignent' : ile.tresor < FEUX.cout ? 'Pas assez d’argent' : '');
export function poserFeux(m, ile, c) { const r = refusFeux(m, ile, c); if (r) return r; ile.tresor -= FEUX.cout; ile.feux = [...feux(ile), c]; return ''; }
export function retirerFeux(ile, c) { if (!ile.feux?.includes(c)) return 'Pas de feux ici'; ile.feux = ile.feux.filter(x => x !== c); return ''; }
