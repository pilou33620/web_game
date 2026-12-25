// ─────────────────────────────────────────────────────────────
//  Les merveilles : un chantier géant, une seule par île. Celles d'une ville ne se bâtissent que chez elle ; les uniques (ville : null) sont
//  une course : la première île qui finit la gagne, les autres récupèrent la moitié de leur argent.
//  Une merveille est un quartier (TYPES[id], cat 'merveilles') ; en chantier : q.etape (1 à 4), q.mois (ce qui reste de l'étape ; 0 : elle est
//  finie, la suivante attend qu'on la paie), q.paye (l'argent mis). m.merveilles : [{ type, ile, c, mois }], celles qui sont achevées.
//  En ajouter une : une ligne dans MERVEILLES ci-dessous (son dessin existe déjà dans src/modeles/merveilles.js : 17 modèles).
// ─────────────────────────────────────────────────────────────
import { RES, TYPES, CATEGORIES, BONUS_ILE } from './donnees.js';
import { alea, changer, calculer, construire, desservis, dist, noter, occupation, peutConstruire, poserRoute } from './simulation.js';
import { dirigeantDe, penser, reserve, revenuNet } from './ia/dirigeants.js';

/** Les étapes : la part du prix, et ce que le chantier consomme chaque mois ; s'il en manque, il attend. */
export const ETAPES = [
  { nom: 'Fondations', fin: 'les fondations sont terminées', part: 0.15, elec: 10, biens: 4 }, { nom: 'Gros œuvre', fin: 'le gros œuvre est terminé', part: 0.25, elec: 20, biens: 8 },
  { nom: 'Élévation', fin: 'l’élévation est terminée', part: 0.3, elec: 30, biens: 12 }, { nom: 'Finitions', part: 0.3, elec: 20, biens: 8 }];
export const MOIS_ETAPE = 9; // (quatre étapes : trois ans)

/** effets : bonus (de l'île, voir BONUS_ILE), couvre (la ressource dont elle fournit toute la consommation de l'île), et ce que lisent aLaMerveille(…). */
export const MERVEILLES = {
  louvre: { nom: 'Le Louvre et sa pyramide', icone: '🏛️', ville: 'Paris', prix: 80000, entretien: 250, valeurs: { emplois: 300, attrait: 40, recherche: 5 }, bonus: { recherche: 0.2, tourisme: 0.25 }, effet: 'recherche +20 % et tourisme +25 %, un grand musée' },
  observatoire: { nom: 'L’observatoire', icone: '🔭', ville: 'Nice', prix: 80000, entretien: 200, valeurs: { emplois: 100, attrait: 10, recherche: 6 }, bonus: { recherche: 0.25 }, effet: 'recherche +25 %, et les tempêtes sont vues un mois plus tôt' },
  pontdugard: { nom: 'Le pont du Gard', icone: '🌉', ville: 'Montpellier', prix: 80000, entretien: 150, enjambe: true, valeurs: { attrait: 25 }, couvre: 'eau', effet: 'l’eau de toute l’île, sans électricité' },
  phare: { nom: 'Le grand phare', icone: '🗼', ville: 'Bayonne', prix: 80000, entretien: 150, cote: true, valeurs: { emplois: 50, attrait: 20 }, effet: 'lignes de ferry deux fois moins chères, et une tempête sur deux épargne la côte' },
  millau: { nom: 'Le viaduc de Millau', icone: '🌁', ville: null, prix: 140000, entretien: 300, valeurs: { attrait: 15 }, bonus: { bouchons: -0.4 }, effet: 'bouchons −40 % sur toute l’île' },
  iter: { nom: 'Le réacteur à fusion', icone: '⚛️', ville: null, prix: 200000, entretien: 500, tech: 'fusion', valeurs: { emplois: 400, recherche: 4 }, couvre: 'elec', effet: 'l’électricité de toute l’île, sans pollution' },
};
CATEGORIES.merveilles = 'Merveilles'; BONUS_ILE.bouchons = 'Bouchons (négatif : moins)';
for (const [id, M] of Object.entries(MERVEILLES)) TYPES[id] = { nom: M.nom, cat: 'merveilles', merveille: true, genre: 'equipement', cout: Math.round(M.prix * ETAPES[0].part), entretien: M.entretien, unique: true, cote: M.cote, enjambe: M.enjambe, tech: M.tech, niveaux: [M.valeurs],
  desc: `${M.ville ? `La merveille de ${M.ville}` : 'Unique dans l’archipel : la première île qui l’achève la garde'} : ${M.effet}. Quatre étapes, trois ans, ${M.prix.toLocaleString('fr-FR')} € en tout.` };

export const coutEtape = (type, n) => Math.round(MERVEILLES[type].prix * ETAPES[n - 1].part);
/** La merveille de l'île (son quartier, en chantier ou achevée), ou undefined. */
export const merveilleDe = (ile) => ile.quartiers.find(q => TYPES[q.type].merveille);
/** L'île a-t-elle cette merveille en service (achevée, reliée, intacte) ? */
export const aLaMerveille = (ile, type) => ile.quartiers.some(q => q.type === type && q.etat === 'actif' && !(q.degats > 0) && ile._t?.serv.has(q.c) !== false);
/** Celles que cette île peut viser : la sienne, et les uniques. */
export const possibles = (ile) => Object.keys(MERVEILLES).filter(id => !MERVEILLES[id].ville || MERVEILLES[id].ville === ile.nom);
/** L'avancement d'un chantier, de 0 à 1. */
export const avancement = (q) => (q.etat === 'actif' ? 1 : (q.etape - q.mois / MOIS_ETAPE) / 4);
const gagnee = (m, type) => !MERVEILLES[type].ville && (m.merveilles || []).find(f => f.type === type);
/** La course d'une unique : { gagnant: { ile, mois } ou null, chantiers: [{ ile, q, part }] du plus avancé au moins avancé }. */
export const course = (m, type) => ({ gagnant: gagnee(m, type) || null, chantiers: m.iles.flatMap(i => i.quartiers.filter(q => q.type === type && q.etat === 'chantier').map(q => ({ ile: i.id, q, part: avancement(q) }))).sort((a, b) => b.part - a.part) });

/** '' si l'île a droit à cette merveille (le terrain, la recherche et l'argent : peutConstruire). */
export function refus(m, ile, type) {
  const M = MERVEILLES[type], g = gagnee(m, type), deja = merveilleDe(ile);
  if (M.ville && M.ville !== ile.nom) return `Seulement à ${M.ville}`;
  if (g) return `Déjà achevée par ${m.iles[g.ile].nom}`;
  return deja ? `Une seule merveille par île (${MERVEILLES[deja.type].nom})` : '';
}
/** Ouvre le chantier (après peutConstruire) : la première étape est payée. */
export function fonder(m, ile, type, c) {
  const cout = TYPES[type].cout; ile.tresor -= cout;
  ile.quartiers.push({ type, c, niveau: 1, etat: 'chantier', etape: 1, mois: MOIS_ETAPE, paye: cout, specs: [], bon: 0, malus: 0 });
  changer(m); calculer(m, ile); return '';
}
/** '' si l'étape suivante peut être lancée, sinon la raison. */
export function peutPoursuivre(ile, q) {
  if (!q || q.etat !== 'chantier' || !q.etape) return 'Pas de chantier';
  if (q.mois > 0) return `${ETAPES[q.etape - 1].nom} : encore ${q.mois} mois de travaux`;
  return ile.tresor < coutEtape(q.type, q.etape + 1) ? 'Pas assez d’argent' : '';
}
/** Paie et lance l'étape suivante du chantier de l'île. */
export function poursuivre(m, ile) {
  const q = merveilleDe(ile), raison = peutPoursuivre(ile, q); if (raison) return raison;
  const cout = coutEtape(q.type, ++q.etape); ile.tresor -= cout; q.paye += cout; q.mois = MOIS_ETAPE; calculer(m, ile); return '';
}

// ── Dans le bilan de l'île (simulation.js, calculer) ─────────
export function ajouterBonus(actifs, bonus) {
  for (const q of actifs) if (!(q.degats > 0)) for (const [b, x] of Object.entries(MERVEILLES[q.type]?.bonus || {})) bonus[b] = (bonus[b] || 0) + x;
}
/** Le chantier se sert (l'électricité en trop, les biens produits ou importés) ou attend (q._manque) ; l'aqueduc et le réacteur couvrent toute l'île. */
export function ressources(ile, actifs, t, imp, exp) {
  for (const q of actifs) { const r = !(q.degats > 0) && MERVEILLES[q.type]?.couvre; if (r) t.prod[r] += Math.ceil((t.conso[r] + t.besoin[r]) * 1.1); }
  const q = merveilleDe(ile); if (!q) return; q._manque = [];
  if (q.etat !== 'chantier' || !(q.mois > 0)) return;
  const E = ETAPES[q.etape - 1], libre = { elec: t.prod.elec + imp.elec - exp.elec - t.conso.elec - t.besoin.elec, biens: t.prod.biens + imp.biens - exp.biens };
  q._manque = ['elec', 'biens'].filter(r => libre[r] < E[r]); if (!t.serv.has(q.c)) q._manque.push('route');
  if (!q._manque.length) for (const r of ['elec', 'biens']) t.conso[r] += E[r];
}
export const manqueTxt = (q) => (q._manque || []).map(r => (r === 'route' ? 'une route jusqu’au chantier' : `${ETAPES[q.etape - 1][r]} ${RES[r].icone} ${RES[r].nom.toLowerCase()} par mois`)).join(' et ');
/** Le prix d'une ligne de ferry entre deux îles : moitié prix si l'une a le grand phare. */
export const prixFerry = (m, a, b) => (aLaMerveille(m.iles[a], 'phare') || aLaMerveille(m.iles[b], 'phare') ? 0.5 : 1);
/** La tempête épargne-t-elle cette côte (une fois sur deux avec le grand phare) ? */
export const phareProtege = (m, ile) => aLaMerveille(ile, 'phare') && hasard(m) < 0.5;

// ── Le mois ──────────────────────────────────────────────────
const hasard = (m) => alea(m.aleaMerveilles ??= { alea: m.alea }); // (son propre hasard : le reste de la partie n'en est pas changé)
/** Les chantiers avancent, les îles de l'IA décident (après IA.mois). */
export function mois(m) {
  m.merveilles ??= [];
  const n = m.iles.length; for (let k = 0; k < n; k++) { // (chaque mois une autre île passe la première : à égalité, la course ne favorise personne)
    const ile = m.iles[(k + m.mois) % n], q = merveilleDe(ile);
    if (q?.etat === 'chantier' && q.mois > 0 && !q._manque?.length && --q.mois <= 0) {
      if (q.etape >= 4) achever(m, ile, q);
      else if (!ile.ia) noter(m, `${MERVEILLES[q.type].nom} : ${ETAPES[q.etape - 1].fin}, l’étape suivante attend votre accord`, 'info', ile.id);
    }
    if (ile.ia) decider(m, ile);
  }
}
function achever(m, ile, q) {
  const M = MERVEILLES[q.type]; q.etat = 'actif'; delete q.etape; q.mois = 0; m.merveilles.push({ type: q.type, ile: ile.id, c: q.c, mois: m.mois });
  noter(m, `✨ ${M.nom} est ${ile.id === m.joueur ? 'à vous' : `achevé par ${ile.nom}`} : ${M.effet}`, 'bon', m.joueur == null ? ile.id : null);
  if (!M.ville) for (const i of m.iles) { // la course est finie : les autres chantiers ferment
    const p = i !== ile && i.quartiers.find(x => x.type === q.type); if (!p) continue;
    const rendu = Math.round(p.paye / 2); i.tresor += rendu; i.quartiers.splice(i.quartiers.indexOf(p), 1);
    noter(m, `${M.nom} : ${ile.nom} a fini avant ${i.id === m.joueur ? 'vous' : i.nom}, le chantier ferme et rend ${rendu.toLocaleString('fr-FR')} €`, 'mal', i.id);
  }
  changer(m); for (const i of m.iles) calculer(m, i);
}

// ── Les îles de l'IA : selon leur caractère ──────────────────
/** L'envie de chaque dirigeant : sa merveille à lui (ville), les uniques. */
const ENVIE = { batisseuse: { ville: 1, millau: 0.8, iter: 0.5 }, savante: { ville: 0.8, millau: 0.2, iter: 1 }, marchand: { ville: 0.8, millau: 1, iter: 0.3 }, pionnier: { ville: 0.5, millau: 0.8, iter: 0.8 }, gardien: { ville: 0.8, millau: 0.2, iter: 0.6 }, conquerant: { ville: 0.3, millau: 0.3, iter: 0.3 } };
function decider(m, ile) {
  const q = merveilleDe(ile), aise = (cout) => revenuNet(ile) > 0 && ile.tresor > cout * 2 + reserve(m, ile);
  if (q) { if (q.etat === 'chantier' && !q.mois && aise(coutEtape(q.type, q.etape + 1)) && !poursuivre(m, ile)) penser(m, ile, 'Bâtisseur', `${TYPES[q.type].nom} : ${ETAPES[q.etape - 1].nom.toLowerCase()}`); return; }
  if (ile.pop < 20000 || ile.etatMajor?.epargne || m.mois % 3 !== ile.id % 3) return; // (une vraie ville ; un regard par trimestre)
  const E = ENVIE[dirigeantDe(m, ile).cle] || ENVIE.batisseuse;
  for (const type of possibles(ile)) {
    const M = MERVEILLES[type]; if (refus(m, ile, type) || (M.tech && !ile.techs.includes(M.tech)) || ile.tresor < M.prix * 0.6 || !aise(TYPES[type].cout)) continue;
    if (course(m, type).chantiers.some(x => x.part > 0.5) || hasard(m) > 0.15 * E[M.ville ? 'ville' : type]) continue; // (une course déjà perdue : non)
    const p = placeIA(m, ile, type); if (!p) continue;
    for (const c of p.route) poserRoute(m, ile, c);
    if (!construire(m, ile, type, p.c)) { penser(m, ile, 'Bâtisseur', `Un chantier géant commence : ${M.nom}`); return; }
  }
}
/** La case d'une merveille de l'IA, et les routes qui y mènent (quatre au plus) : au plus près de la ville, sans prendre l'avenue ni la voie prévues. */
export function placeIA(m, ile, type) {
  const C = m.carte.cases, occ = occupation(m), centre = C[ile.quartiers[0].c], pris = new Set([...(ile.plan?.avenue?.flat() || []), ...(ile.plan?.voie || [])]), avant = new Map(), d = new Map(), file = [];
  for (const c of desservis(m, ile)) { d.set(c, 0); file.push(c); }
  let mieux = null;
  for (let k = 0; k < file.length; k++) for (const n of C[file[k]].v) {
    if (d.has(n) || occ.has(n) || C[n].ile !== ile.id || !(C[n].sol || C[n].fleuve)) continue;
    d.set(n, d.get(file[k]) + 1); avant.set(n, file[k]); if (d.get(n) <= 4) file.push(n);
    if (pris.has(n) || peutConstruire(m, ile, type, n)) continue;
    const note = d.get(n) * 2 + Math.abs(dist(C[n], centre) - 3); if (!mieux || note < mieux.note) mieux = { c: n, note };
  }
  if (!mieux) return null;
  const route = []; for (let c = avant.get(mieux.c); d.get(c) > 0; c = avant.get(c)) route.unshift(c);
  return { c: mieux.c, route };
}
