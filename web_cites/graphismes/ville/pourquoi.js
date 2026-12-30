// ─────────────────────────────────────────────────────────────
//  Pourquoi ça baisse ? Pour chaque chiffre de la barre du haut (l'île du joueur), ce qui l'a fait bouger depuis trois mois, cause par cause. Un relevé par mois, gardé quatre mois : m.suivi = [{ mois, bonheur, tresor, pop… : { x : le chiffre, p : { cause: sa part } } }].
//  Le bonheur suit sa cible d'un quart par mois : chaque cause est lissée pareil (ile.humeur), si bien que leurs écarts font exactement celui du bonheur.
// ─────────────────────────────────────────────────────────────
import { SENSIBILITE, TYPES } from './donnees.js';
import { popVisee } from './simulation.js';

export const SUIVI = 3; // (mois)
const NOMS = {
  bonheur: { borne: '', base: 'L’élan des débuts', reste: 'Les malades et les événements', cadre: 'Le voisinage des logements', loisirs: 'Les loisirs', impots: 'Les impôts', courant: 'Le manque de courant', eau: 'Le manque d’eau', dechets: 'Les poubelles qui débordent', chomage: 'Le chômage', bouchons: 'Les bouchons', produits: 'Les produits dans les magasins', bonus: 'Les lois, les fêtes et les monuments', soins: 'Un hôpital à portée', billet: 'Le prix du billet de bus', services: 'Les écoles, les médecins et les demandes', touristes: 'La foule des touristes', vivres: 'Les privations',
    g_pollution: 'L’air pollué près des logements', g_bruit: 'Le bruit près des logements', g_odeurs: 'Les odeurs près des logements', g_trafic: 'Les camions près des logements', g_risque: 'Un voisin dangereux', g_securite: 'La sécurité', g_sante: 'Les soins à côté', g_education: 'Les écoles à côté', g_nature: 'La nature à côté', g_prestige: 'Un beau voisinage', g_train: 'Le train à côté' },
  tresor: { impots: 'Les impôts', tourisme: 'Les touristes', ventes: 'Les ventes au marché libre', contrats: 'Les contrats', entretien: 'L’entretien de la ville', billets: 'Les billets de bus', lignes: 'Les frais des bus et des trams', interets: 'Les intérêts de la dette', emprunts: 'Les emprunts', lois: 'Les lois', conseil: 'Le conseil de l’archipel', choix: 'Vos choix', prime: 'La prime d’étape', espace: 'Le satellite', sejour: 'La taxe de séjour', robots: 'La taxe sur les robots', mine: 'La mine sous la mer', mines: 'Les ventes de vos mines', combustible: 'Le combustible des centrales', licences: 'Les découvertes', rues: 'Les rues refaites', neige: 'Le chasse-neige', vols: 'Les lignes aériennes', reserves: 'Les réserves de secours', fermiers: 'Les fermiers dédommagés', vaccin: 'La vaccination', armee: 'L’armée', tribut: 'Les tributs', grand: 'Le grand événement' },
  pop: { logement: 'Les logements', emplois: 'Le travail', bonheur: 'Le bonheur' },
  trafic: { voitures: 'Les habitants et les camions', places: 'Les transports et les rues', carrefours: 'Les carrefours bouchés' },
  touristes: { lits: 'Les lits', attrait: 'Ce qu’il y a à voir', saison: 'La saison', autres: 'Le bonheur, les vols et les autres îles' },
};
const r1 = (x) => Math.round(x * 10) / 10, RESEAUX = ['elec', 'eau', 'dechets'];

/** Le voisinage des logements, nuisance par nuisance : le même total que h.cadre. */
function voisinage(ile, h) {
  const t = ile._t, L = t.actifs.filter(q => TYPES[q.type].genre === 'habitat'), n = L.reduce((s, q) => s + t.V.get(q).logement, 0), brut = {}; if (!n) return;
  for (const q of L) for (const [g, k] of Object.entries(SENSIBILITE.habitat)) brut[g] = (brut[g] || 0) + k * (g === 'sante' ? 1 + (ile.bonus.sante || 0) : 1) * Math.min(q.recu[g] || 0, 8) * t.V.get(q).logement / n * 1.2;
  for (const g in brut) { h['g_' + g] = brut[g]; h.cadre -= brut[g]; }
}
/** Le mois d'une île : ses causes de bonheur, lissées comme lui. h : simulation.js, humeur ; avant : le bonheur du mois d'avant. */
export function suivre(ile, h, avant) { voisinage(ile, h); { const x = Object.values(h).reduce((s, x) => s + x, 0); h.borne = Math.max(0, Math.min(100, x)) - x; } // (le bonheur ne sort pas de 0 à 100 : ce qui dépasse ne se dit pas)
  const L = (ile.humeur ??= { ...h, base: h.base + avant - Object.values(h).reduce((s, x) => s + x, 0) }); for (const k of new Set([...Object.keys(L), ...Object.keys(h)])) L[k] = Math.round(((L[k] || 0) + ((h[k] || 0) - (L[k] || 0)) * 0.25) * 100) / 100; }

function relever(m, j) {
  const t = j._t, F = j.finances, S = { mois: m.mois }, dire = (k, x, p) => { S[k] = { x: r1(x), p: Object.fromEntries(Object.entries(p).filter(([, y]) => y).map(([c, y]) => [c, Math.round(y * 100) / 100])) }; };
  dire('bonheur', j.bonheur, j.humeur || {}); dire('tresor', Object.values(F).reduce((s, x) => s + (x || 0), 0), F); dire('pop', j.pop, { logement: t.logement, emplois: t.emplois, bonheur: j.bonheur });
  for (const r of RESEAUX) { // (par genre de quartier ; ce qui n'en vient pas : les contrats, les accus, les pertes)
    const p = {}; let s = 0; for (const q of t.actifs) { const v = t.V.get(q), x = (v.prod[r] || 0) * (r === 'elec' ? 1 + (j.bonus.energie || 0) : 1) - (v.conso[r] || 0) * (r === 'dechets' ? 1 : Math.max(0.3, 1 + (j.bonus.conso || 0))); if (x) { p[q.type] = (p[q.type] || 0) + x; s += x; } }
    const b = j.bilan[r], x = b.prod + b.imp - b.conso - b.exp; p.contrats = b.imp - b.exp; p.autres = x - s - p.contrats; dire(r, x, p);
  }
  dire('trafic', t.congestion * 100, { voitures: Math.max(0, j.pop - t.velos + t.trafic * 250), places: t.transport, carrefours: t.rues?.bloques || 0 });
  dire('touristes', j.touristes, { lits: t.hotel, attrait: t.attrait, saison: j._meteo.tourisme }); return S;
}
export function mois(m, j) { m.suivi = [...(m.suivi || []), relever(m, j)].slice(-SUIVI - 1); }

/** Pourquoi le chiffre `quoi` a bougé : { x : aujourd'hui, d : l'écart, mois : depuis combien, causes : [{ nom, d }] de la plus forte à la plus faible, poids : [{ nom, d }] ce qui le fait aujourd'hui (ce qui s'additionne), vers : la population où va la ville } ; null si on ne sait pas encore. */
export function pourquoi(m, quoi) {
  const L = m.suivi || [], b = L.at(-1)?.[quoi], a = L[0]?.[quoi]; if (!b || L.length < 2) return null;
  const nom = (k) => NOMS[quoi]?.[k] ?? (k === 'contrats' ? 'Les achats et les ventes aux autres îles' : k === 'autres' ? 'Le réseau (batteries, pertes, habitants)' : TYPES[k]?.nom || k), d = r1(b.x - a.x), min = quoi === 'bonheur' ? 0.15 : quoi === 'tresor' ? 5 : 0.5;
  // (le bonheur, l'argent et les réseaux s'additionnent ; ailleurs, on change une chose à la fois, de l'ancienne ville à la nouvelle)
  const F = { trafic: (p) => (p.voitures || 0) / Math.max(1, p.places || 0) * (0.85 + 0.35 * (p.carrefours || 0)) * 100, touristes: (p) => (p.attrait || 0) * (p.saison || 0) }[quoi], K = [...new Set([...Object.keys(a.p), ...Object.keys(b.p)])];
  if (quoi === 'pop') { // (la ville va vers ce que permet le plus juste des trois : il fait monter ou baisser)
    const { logement = 0, emplois = 0, bonheur = 0 } = b.p, k = popVisee({ logement, emplois: 1e9 }, bonheur) > emplois * 2.2 + 1500 ? 'emplois' : bonheur < 67 ? 'bonheur' : 'logement'; return { x: b.x, d, mois: L.at(-1).mois - L[0].mois, vers: Math.round(popVisee({ logement, emplois }, bonheur)), causes: d ? [{ nom: NOMS.pop[k], k, d }] : [], poids: [] };
  }
  let C; if (!F) C = K.map(k => ({ k, d: (b.p[k] || 0) - (a.p[k] || 0) }));
  else { let p = { ...a.p }, x = F(p); C = K.filter(k => k !== 'lits').map(k => { p = { ...p, [k]: b.p[k] || 0 }; const y = F(p), e = y - x; x = y; return { k, d: e }; }); const s = C.reduce((n, c) => n + c.d, 0); if (quoi === 'touristes') { if (b.x >= (b.p.lits || 0) - 1) C = [{ k: 'lits', d }]; else C.push({ k: 'autres', d: d - s }); } }
  if (quoi === 'bonheur') C.push({ k: 'reste', d: d - C.reduce((s, c) => s + c.d, 0) });
  const ranger = (l) => l.filter(c => nom(c.k) && Math.abs(c.d) >= min).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).map(c => ({ nom: nom(c.k), k: c.k, d: r1(c.d) }));
  return { x: b.x, d, mois: L.at(-1).mois - L[0].mois, causes: ranger(C), poids: F ? [] : ranger(K.filter(k => k !== 'base').map(k => ({ k, d: b.p[k] || 0 }))) };
}
