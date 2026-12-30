// ─────────────────────────────────────────────────────────────
//  Le trafic carrefour par carrefour (option « vie ») : chaque matin, les habitants vont travailler et les camions livrent, par le chemin le plus court. Leurs trajets s'additionnent rue par rue ;
//  une rue où passent plus de voitures qu'elle n'en laisse passer se bouche, et d'abord à ses carrefours. La part des trajets pris dans un bouchon multiplie les bouchons de la ville (t.congestion).
//  État : ile.feux = [cases] (les carrefours à feux intelligents). t.rues : { flux : Map case → { n, cap, part, carrefour, feux } , bloques : la part des trajets pris dans un bouchon }.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { budgetDe, efficacite } from './gestion.js';

/** debit : ce qu'une rue laisse passer ; avenue, velos, travaux, carrefour, feux : ce qu'il en reste (ou en plus) ; bus, tram, train : les habitants à côté d'une ligne qui laissent leur voiture ; camion : les trajets d'un point de camions ;
 *  libre et dur : ce que vaut la ville aux yeux de t.congestion quand rien n'est bouché, et ce qu'ajoutent les bouchons. */
export const TRAFIC = { debit: 4500, avenue: 2.2, velos: 0.95, travaux: 0.5, carrefour: 0.75, feux: 0.92, bus: 0.12, tram: 0.25, camion: 120, libre: 0.85, dur: 0.35, bouche: 1 };
export const FEUX = { nom: 'Feux intelligents', icone: '🚦', cout: 400, entretien: 5 };
const PAS = { avenue: 2, rue: 3, quartier: 7 }; // (le temps de traverser une case : on prend l'avenue, on évite les rues d'un quartier)

/** Les cases de l'île où l'on peut aller depuis c. */
const issues = (C, t, routes, Q, c) => C[c].v.filter(n => t.serv.has(n) && (routes.has(n) || Q.has(n)));
/** La rue c est un carrefour : trois rues ou quartiers au moins s'y rejoignent. */
export const carrefour = (m, ile, c) => { const occ = new Set([...ile.routes, ...ile.quartiers.map(q => q.c)]); return ile.routes.includes(c) && m.carte.cases[c].v.filter(n => occ.has(n)).length >= 3; };
export const feux = (ile) => (ile.feux || []).filter(c => ile.routes.includes(c));

/** Les trajets d'une ville pleine, rue par rue : { gens, camions } (Map case → trajets). Ne change que si la ville change : gardé d'un calcul à l'autre. */
function trajets(m, ile, t, lignes) {
  const C = m.carte.cases, L = t.actifs.map(q => { const v = t.V.get(q); return { c: q.c, l: Math.round(v.logement / 50) * 50, e: Math.round(v.emplois / 50) * 50, k: Math.round(Math.max(0, v.voisinage.trafic?.[0] || 0) * 2) / 2, b: lignes(q) }; });
  const cle = JSON.stringify([L, ile.routes, ile.avenues, ile.pietonnes, t.serv.size]); if (ile._trajets?.cle === cle) return ile._trajets;
  const routes = new Set(ile.routes), av = new Set(ile.avenues), pi = new Set(ile.pietonnes), Q = new Map(L.map(x => [x.c, x])), gens = new Map(), camions = new Map(), voisins = new Map(), buts = L.filter(x => x.e);
  const suite = (c) => { let v = voisins.get(c); if (!v) voisins.set(c, v = issues(C, t, routes, Q, c).filter(n => !pi.has(n))); return v; }, pas = (c) => (av.has(c) ? PAS.avenue : routes.has(c) ? PAS.rue : PAS.quartier);
  for (const o of L) if (o.l || o.k) {
    // les plus courts chemins depuis ce quartier : à égalité, on se partage entre eux (files par temps de trajet : les pas sont de petits entiers)
    const D = new Map([[o.c, 0]]), S = new Map([[o.c, 1]]), avant = new Map(), ordre = [], files = [[o.c]];
    for (let d = 0; d < files.length; d++) for (const c of files[d] || []) {
      if (D.get(c) !== d || avant.get(c)?.vu) continue; (avant.get(c) || avant.set(c, []).get(c)).vu = true; ordre.push(c);
      for (const n of suite(c)) { const e = d + pas(n), x = D.get(n); if (x === undefined || e < x) { D.set(n, e); S.set(n, S.get(c)); avant.set(n, [c]); (files[e] ??= []).push(n); } else if (e === x) { S.set(n, S.get(n) + S.get(c)); avant.get(n).push(c); } }
    }
    let tot = 0; const W = new Map(); for (const b of buts) if (b.c !== o.c && D.has(b.c)) { const w = b.e / (4 + D.get(b.c)); W.set(b.c, w); tot += w; } if (!tot) continue;
    const soi = o.e / 4, dehors = tot / (tot + soi), G = o.l * dehors * (1 - o.b), K = o.k * TRAFIC.camion, R = new Map(); // (ceux qui travaillent dans leur quartier ne prennent pas la rue)
    for (const [c, w] of W) R.set(c, w / tot);
    for (let i = ordre.length - 1; i > 0; i--) { const c = ordre[i], r = R.get(c); if (!r) continue; if (routes.has(c)) { if (G) gens.set(c, (gens.get(c) || 0) + G * r); if (K) camions.set(c, (camions.get(c) || 0) + K * r); } for (const p of avant.get(c)) R.set(p, (R.get(p) || 0) + r * S.get(p) / S.get(c)); }
  }
  return (ile._trajets = { cle, gens, camions });
}

/** Le trafic du mois : pose t.rues et rend de combien il multiplie les bouchons de la ville. lignes(q) : la part de ses habitants qui prennent le bus, le tram ou le train ; camions(c) : ce qui reste des camions là ; travaux(c) : la rue est en travaux. */
// (offre : les places des pôles de transports, des ports et des arrêts ; plus il y en a, moins on prend sa voiture)
export function rouler(m, ile, t, { lignes, camions, travaux }) {
  const T = trajets(m, ile, t, lignes), plein = t.logement ? Math.min(1, ile.pop / t.logement) : 0, offre = t.actifs.reduce((s, q) => s + t.V.get(q).transport, 0), k = ile.pop ? plein * (1 - Math.min(0.9, t.velos / ile.pop)) * ile.pop / (ile.pop + offre) : 0, av = new Set(ile.avenues), cy = new Set(ile.cyclables), fe = new Set(ile.feux), occ = new Set([...ile.routes, ...ile.quartiers.map(q => q.c)]), C = m.carte.cases, b = efficacite(budgetDe(ile, 'transports'));
  const flux = new Map(); let total = 0, pris = 0;
  for (const c of ile.routes) {
    if (!t.serv.has(c) || ile.pietonnes?.includes(c)) continue; let v = 0; for (const n of C[c].v) if (occ.has(n)) v++;
    const n = (T.gens.get(c) || 0) * k + (T.camions.get(c) || 0) * camions(c), x = v >= 3, cap = TRAFIC.debit * b * (av.has(c) ? TRAFIC.avenue : 1) * (cy.has(c) ? TRAFIC.velos : 1) * (x ? fe.has(c) ? TRAFIC.feux : TRAFIC.carrefour : 1) * (travaux(c) ? TRAFIC.travaux : 1), part = n / cap;
    flux.set(c, { n: Math.round(n), cap: Math.round(cap), part, carrefour: x, feux: fe.has(c) }); total += n; if (part > TRAFIC.bouche) pris += n * Math.min(1, (part - TRAFIC.bouche) * 2);
  }
  const bloques = total ? pris / total : 0; t.rues = { flux, bloques }; return TRAFIC.libre + TRAFIC.dur * bloques;
}
/** Le bruit des bouchons à côté de la case c : la pire des rues voisines. */
export const klaxons = (C, rues, c) => Math.min(1.5, Math.max(0, ...C[c].v.map(n => (rues.flux.get(n)?.part || 0) - TRAFIC.bouche)));
/** L'attente à la rue c, en minutes : rien tant que ça roule, puis de plus en plus. */
export const attente = (f) => (f ? Math.round(Math.min(15, Math.max(0, f.part - 0.7) * 6) * (f.carrefour && !f.feux ? 1.2 : 1) * 10) / 10 : 0);
/** Les rues bouchées, la pire d'abord : [{ c, …flux }]. */
export const bouchons = (ile) => [...(ile._t.rues?.flux || [])].map(([c, f]) => ({ c, ...f })).filter(f => f.part > TRAFIC.bouche).sort((a, b) => b.part - a.part || a.c - b.c);
/** '' si la rue c peut recevoir des feux intelligents, sinon ce qui l'empêche. */
export const refusFeux = (m, ile, c) => (!ile.routes.includes(c) ? 'Il faut une route de votre île' : ile.feux?.includes(c) ? 'Déjà des feux intelligents' : ile.pietonnes?.includes(c) ? 'Pas de voitures dans cette rue piétonne' : !carrefour(m, ile, c) ? 'Il faut un carrefour : trois rues ou quartiers qui se rejoignent' : ile.tresor < FEUX.cout ? 'Pas assez d’argent' : '');
export function poserFeux(m, ile, c) { const r = refusFeux(m, ile, c); if (r) return r; ile.tresor -= FEUX.cout; ile.feux = [...feux(ile), c]; return ''; }
export function retirerFeux(ile, c) { if (!ile.feux?.includes(c)) return 'Pas de feux ici'; ile.feux = ile.feux.filter(x => x !== c); return ''; }
