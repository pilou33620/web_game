// ─────────────────────────────────────────────────────────────
//  Les IA des îles (spécification des IA du City Builder) : chaque île IA a un dirigeant (dirigeants.js) et 8 IA spécialisées.
//  Le mois d'une île IA, dans l'ordre : crise → trésorier → stratège → spécialisations et recherche → bâtisseur (+ urbaniste) ;
//  puis, pour tout l'archipel : négociant, diplomate. L'état-major militaire est dans militaire.js (mode militaire).
// ─────────────────────────────────────────────────────────────
import { crise } from './crise.js';
import { tresorier } from './tresorier.js';
import { stratege } from './stratege.js';
import { specialisations, choixTechIA } from './specialisation.js';
import { batisseur } from './batisseur.js';
import { INVIVABLE, raccordIA } from './urbaniste.js';
import { commerceIA } from './negociant.js';
import { relations } from './diplomate.js';
import { transportsIA } from '../transports.js'; // transports
import { volsIA } from '../vols.js';
import { LITTORAL, MISSIONS_ESPACE, USINES, coutMission, coutSurelever, demandeRCI, demolir, endiguer, fermerNuit, genesNuit, laisserMer, ouvrirNuit, placesPeche, poisson, poserRoute, preparerMission, reglerPeche, restreindre, surelever, transformer, veille, vieilleUsine,
  MINES, blanchir, coutBlanc, coutRats, coutRobots, deratiser, etouffants, foule, ouvrirMine, refusRobots, robotiser,
  amenagerToit, coutIsoler, isoler, refusIsoler, refusToit,
  FOUDRE, meilleurParatonnerre, poserParatonnerre,
  PLUIE, alerteOrage, coutCiterne, coutCurage, curerEgouts, menacesOrage, nettoyerBoue, poserCiterne, quartiersSales, refusCiterne, reglerNettoyage,
  BOUCLES, FROID, acheterEngin, boucleDe, freiner, ouvrirBoucle, refusBoucle, servisBoucle,
  INONDABLE, PREPARER, alerteTempete, inonder, preparatifs, preparerTempete, refusInondable, repondreDepart, sauvesCrue, REPONSES_DEPART,
  GISEMENT, METIERS, effectifs, finirMine, fondre, refusFonderie, reglerFiliere, reglerMine, reglerVoirie } from '../simulation.js';
import { LOIS, voter } from '../politique.js';
import { TYPES, ROUTE } from '../donnees.js';
import { genes, penser, reserve } from './dirigeants.js';

/** Le mois des IA (après moisIle de chaque île, avant le mode militaire). */
export function* mois(m) { // (yield : une pause possible, simulation.js, moisParEtapes)
  for (const ile of m.iles) {
    if (!ile.ia) continue; yield;
    crise(m, ile); yield; entretenir(m, ile); yield;
    if (tresorier(m, ile)) continue;
    stratege(m, ile); yield;
    if (!specialisations(m, ile)) continue;
    yield; yield* batisseur(m, ile); yield;
    transportsIA(m, ile); // transports (un réglage par trimestre au plus)
    if (m.vie) { nuitIA(m, ile); merIA(m, ile); usinesIA(m, ile); pecheIA(m, ile); eauIA(m, ile); espaceIA(m, ile); quotidienIA(m, ile); recupererIA(m, ile); minesIA(m, ile); prevoirIA(m, ile); volsIA(m, ile); }
  }
  yield; commerceIA(m); yield;
  relations(m); yield;
}
/** Avant tout le reste, chaque mois : un quartier au voisinage devenu invivable est démoli, il ne ferait que se vider et se remplir (la place ira à ce qui le supporte) ;
 *  puis une route raccroche ce qui est coupé du centre. */
function entretenir(m, ile) {
  for (const q of ile.quartiers.filter(q => TYPES[q.type].croit && q.cadre < INVIVABLE && (q.malus >= 2 || q.etat === 'friche'))) if (!demolir(m, ile, q.c)) penser(m, ile, 'Urbaniste', `${TYPES[q.type].nom} : voisinage invivable, le quartier est démoli`);
  const coupe = raccordIA(m, ile); if (coupe && ile.tresor > ROUTE.cout * 4 * coupe.length) { for (const c of coupe) poserRoute(m, ile, c); penser(m, ile, 'Urbaniste', 'Des quartiers étaient coupés du centre : une route les relie de nouveau'); }
}
/** La ville la nuit, une fois par an : un quartier de plus reste ouvert loin des logements (plus volontiers chez un commerçant) ; il referme si la délinquance s'y installe. */
function nuitIA(m, ile) {
  if (m.mois % 12 !== ile.id % 12) return; const Q = ile.quartiers.filter(q => q.etat === 'actif' && veille(q)), mal = Q.find(q => q.nuit && q.delits > 60);
  if (mal) { fermerNuit(m, ile, mal.c); return penser(m, ile, 'Urbaniste', 'Trop de vols la nuit : un quartier referme plus tôt'); }
  if (ile.pop < 6000 || ile.tresor < reserve(m, ile) + 3000 || Q.filter(q => q.nuit).length >= Math.round(ile.pop / 15000 + 2 * genes(m, ile).commerce)) return;
  const c = Q.filter(q => !q.nuit).map(q => ({ c: q.c, n: genesNuit(m, ile, q.c) })).sort((a, b) => a.n - b.n || a.c - b.c)[0]; if (c && c.n <= 2 && !ouvrirNuit(m, ile, c.c)) penser(m, ile, 'Urbaniste', 'Bars et enseignes : un quartier reste ouvert la nuit');
}
/** La mer qui monte : un quartier inondé est surélevé dès que l'île en a les moyens ; un petit quartier resté deux ans dans l'eau lui est laissé. */
function merIA(m, ile) {
  const L = ile.quartiers.filter(q => q.inonde && q.etat === 'actif').sort((a, b) => b.niveau - a.niveau || a.c - b.c), q = L.find(q => ile.tresor > coutSurelever(q) + reserve(m, ile));
  const C = m.carte.cases, abri = L.find(x => L.filter(y => y === x || C[x.c].v.includes(y.c)).length > 1); if (abri && ile.tresor > LITTORAL.digue + reserve(m, ile) && !endiguer(m, ile, abri.c)) return penser(m, ile, 'Urbaniste', 'La mer monte : une digue pour plusieurs quartiers');
  if (q) { if (!surelever(m, ile, q.c)) penser(m, ile, 'Urbaniste', `La mer monte : ${TYPES[q.type].nom} surélevé`); return; }
  const perdu = L.find(q => q.inonde > 24 && q.niveau === 1 && ['residentiel', 'commerce', 'industrie', 'agricole'].includes(q.type)); if (perdu && !laisserMer(m, ile, perdu.c)) penser(m, ile, 'Urbaniste', 'Un quartier rendu à la mer : un marais le remplace');
}
/** Les vieilles usines, chaque trimestre : des lofts si l'on manque de logements, sinon un musée ou une salle de concert (celui des deux que l'île n'a pas). */
function usinesIA(m, ile) {
  if (m.mois % 3 !== ile.id % 3) return; const q = ile.quartiers.find(q => vieilleUsine(q) && q.etat === 'friche' && ile._t.serv.has(q.c)); if (!q) return;
  const id = demandeRCI(ile).r > 0.1 ? 'lofts' : ile.quartiers.some(x => x.usine === 'musee') ? 'concert' : 'musee'; if (id === 'concert' && ile.quartiers.some(x => x.usine === 'concert')) return;
  if (q.partie && ile.quartiers.length > 1 && ile.tresor < USINES[id].cout + reserve(m, ile) / 2 && !demolir(m, ile, q.c)) return penser(m, ile, 'Urbaniste', 'L’usine partie est rasée : le terrain resservira');
  if (ile.tresor > USINES[id].cout + reserve(m, ile) / 2 && !transformer(m, ile, q.c, id)) penser(m, ile, 'Urbaniste', `Une usine abandonnée devient : ${USINES[id].nom}`);
}
/** La pêche, une fois par an : quelques bateaux tant qu'il y a du poisson (un dirigeant imprudent en arme trop), moins quand les bancs se vident. */
function pecheIA(m, ile) {
  if (m.mois % 12 !== (ile.id + 5) % 12) return; const q = ile.quartiers.find(q => q.type === 'port' && q.etat === 'actif'); if (!q) return; const s = poisson(ile), G = genes(m, ile), n = Math.min(placesPeche(q), s < 0.3 ? 1 : s < 0.5 ? 3 : G.prudence < 0.35 ? 9 : 4 + Math.round(2 * G.commerce)), avant = q.bateaux || 0;
  if (n !== avant && !reglerPeche(m, ile, q.c, n)) penser(m, ile, 'Urbaniste', n > avant ? `La pêche : ${n} bateaux au port` : `Moins de poisson : ${n} bateau${n > 1 ? 'x' : ''} seulement`);
}
/** La sécheresse : tant qu'il manque de l'eau, une restriction de plus, celle qui gêne le moins ce dirigeant d'abord. */
function eauIA(m, ile) {
  if (!ile.secheresse) return; for (const id of genes(m, ile).commerce > 0.5 ? ['champs', 'jardins', 'piscines'] : ['piscines', 'champs', 'jardins']) { if (ile.ratio.eau >= 1) return; if (!ile.restrictions?.includes(id) && !restreindre(m, ile, id, true)) penser(m, ile, 'Urbaniste', 'Sécheresse : l’eau est rationnée'); }
}
/** Le spatioport, deux fois par an : la mission qui va le mieux à ce dirigeant et qu'il peut payer trois fois. */
function espaceIA(m, ile) {
  if (m.mois % 6 !== ile.id % 6 || !ile.quartiers.some(q => q.type === 'spatioport' && q.etat === 'actif')) return; const G = genes(m, ile), essais = G.prudence > 0.45;
  for (const id of G.science > 0.6 ? ['telescope', 'equipage', 'telecom', 'meteo'] : G.prudence > 0.6 ? ['meteo', 'observation', 'telecom'] : ['telecom', 'equipage', 'observation']) if (ile.tresor > 3 * coutMission(id, essais) + reserve(m, ile) && !preparerMission(m, ile, id, essais)) return penser(m, ile, 'Urbaniste', `Une fusée se prépare : ${MISSIONS_ESPACE[id].nom.toLowerCase()}`);
}
/** L'hiver, l'air et les restes : un chasse-neige quand trop de rues sont bloquées, les centrales à charbon ou les usines arrêtées si l'air devient irrespirable, un réseau de tuyaux par an. */
function recupererIA(m, ile) {
  const G = genes(m, ile), libre = ile.tresor - reserve(m, ile), dire = (t) => penser(m, ile, 'Urbaniste', t);
  if (ile.givre && libre > 4 * FROID.cout && ile.quartiers.filter(q => q.enneige).length > ile.quartiers.length / 4 && !acheterEngin(m, ile)) dire('Trop de rues sous la neige : un chasse-neige de plus');
  if (ile.smog === 1 && !ile.freins && G.prudence > 0.45 && ile._fumee > 2) { if (!freiner(m, ile, ile.ratio.elec > 1.3 ? 'charbon' : 'usines', true)) dire('L’air est irrespirable : on arrête tout un mois'); }
  if (m.mois % 12 === (ile.id + 4) % 12 && G.economie + G.prudence > 0.9) { const q = ile.quartiers.filter(q => boucleDe(q) && !refusBoucle(m, ile, q)).sort((a, b) => servisBoucle(m, ile, b).length - servisBoucle(m, ile, a).length || a.c - b.c)[0]; if (q && libre > 2 * BOUCLES[boucleDe(q)].cout && !ouvrirBoucle(m, ile, q.c)) dire(`Rien ne se perd : ${BOUCLES[boucleDe(q)].nom.toLowerCase()}`); }
}
/** Les mines (vendre, sauf ce que l'île sait employer ; une fonderie quand l'argent est là ; la mine vide), les métiers qui manquent, et les rues refaites jour et nuit quand la ville bouchonne. */
function minesIA(m, ile) {
  const dire = (t) => penser(m, ile, 'Urbaniste', t), libre = ile.tresor - reserve(m, ile), a = (t) => ile.quartiers.some(q => q.type === t && q.etat === 'actif');
  for (const q of ile.quartiers) if (q.type === 'mine' && q.etat === 'actif') {
    if (q.vide) { const id = ile.ratio.elec < 1.25 ? 'soleil' : 'lac'; if (libre > GISEMENT[id] && !finirMine(m, ile, q.c, id)) dire(id === 'lac' ? 'La vieille mine devient un lac' : 'Des panneaux solaires sur la vieille mine'); continue; }
    if (m.mois % 6 !== ile.id % 6) continue; const sert = q.res === 'uranium' ? a('nucleaire') : ['charbon', 'petrole'].includes(q.res) ? a('thermique') : ['fer', 'aluminium'].includes(q.res) ? a('industrie') : false, part = sert ? 0.5 : 0; if ((q.garde || 0) !== part) reglerMine(m, ile, q.c, part);
    if (libre > 3 * GISEMENT.fonderie && ile.ratio.elec > 1.1 && q.reste > GISEMENT.reserve / 3 && !refusFonderie(ile, q) && !fondre(m, ile, q.c)) dire('Une fonderie à côté de la mine : le métal se vend bien mieux');
  }
  if (m.mois % 6 === ile.id % 6) { const E = effectifs(ile), pire = Object.keys(METIERS).filter(id => E[id].part < 0.95).sort((x, y) => E[x].part - E[y].part), L = ile.quartiers.filter(q => q.type === 'campus' && q.etat === 'actif'); L.forEach((q, k) => { const id = pire[k % Math.max(1, pire.length)]; if (q.filiere !== id) { reglerFiliere(m, ile, q.c, id); if (id) dire(`Le campus forme des ${METIERS[id].nom.toLowerCase()}`); } });
    const v = ile._t.congestion > 1.1 && genes(m, ile).prudence < 0.6 ? 'nuit' : 'jour'; if ((ile.voirie || 'jour') !== v) reglerVoirie(m, ile, v); }
}
/** Le quotidien : nettoyer les rats, blanchir le quartier le plus chaud avant l'été, calmer la foule des touristes, robotiser une usine (jamais quand on manque de travail), creuser la mer. */
function quotidienIA(m, ile) {
  const G = genes(m, ile), libre = ile.tresor - reserve(m, ile), dire = (t) => penser(m, ile, 'Urbaniste', t), an = (k) => m.mois % 12 === (ile.id + k) % 12;
  const r = ile.quartiers.find(q => q.rats); if (r && libre > coutRats(r) && !deratiser(m, ile, r.c)) dire('Des rats : un quartier est nettoyé');
  if ([3, 4].includes(m.mois % 12)) { const q = etouffants(ile).find(q => !q.blanc); if (q && q._chaud > 6 && libre > 3 * coutBlanc(q) && !blanchir(m, ile, q.c)) dire('Avant l’été, des toits blancs contre la chaleur'); }
  if (an(2) && foule(ile) > 0.3 && !ile.mandat.bloque) { const id = ['taxe_sejour', 'locations_limitees'].find(id => !ile.lois.includes(id)); if (id && !voter(ile, id)) dire(`Trop de touristes : loi « ${LOIS[id].nom} »`); }
  if (an(7) && ile._t.chomage < 0.08 && G.science + G.economie > 0.9) { const q = ile.quartiers.find(q => q.niveau >= 2 && !refusRobots(ile, q, true)); if (q && libre > 2 * coutRobots(q, true) && !robotiser(m, ile, q.c, true)) dire('Des robots dans une usine, et des formations pour ses ouvriers'); }
  if (m.mois % 12 === 8 + ile.id % 3) { const q = ile.quartiers.filter(q => !refusIsoler(ile, q)).sort((a, b) => b.niveau - a.niveau || a.c - b.c)[0]; if (q && libre > 3 * coutIsoler(q) && (G.economie > 0.4 || ile.ratio.elec < 1.1) && !isoler(m, ile, q.c)) dire('Des logements isolés avant l’hiver'); }
  if (an(5) && libre > 8000) { const id = ile.bilan.alimentation.solde < 0 || G.economie > 0.7 ? 'potager' : 'terrasse', q = ile.quartiers.filter(q => !q.toit && q.niveau >= 2 && !refusToit(ile, q, id)).sort((a, b) => (id === 'potager' ? b._chaud - a._chaud : b.niveau - a.niveau) || a.c - b.c)[0]; if (q && !amenagerToit(m, ile, q.c, id)) dire(id === 'potager' ? 'Des potagers sur les toits' : 'Des terrasses sur les toits'); }
  if (an(9) && G.prudence < 0.5 && libre > 2 * MINES.cout) { const q = ile.quartiers.find(q => q.type === 'port'); if (q && !ouvrirMine(m, ile, q.c)) dire('Une mine sous la mer, au large du port'); }
}
/** La tempête annoncée (trois préparatifs, dans l'ordre qui convient à ce dirigeant ; un imprudent n'en fait que deux), un champ inondable par an, et l'usine qui veut partir. */
function prevoirIA(m, ile) {
  const G = genes(m, ile), libre = ile.tresor - reserve(m, ile), dire = (t) => penser(m, ile, 'Urbaniste', t);
  if (alerteTempete(m, ile) && !ile.abri) { const L = preparatifs(m, ile).filter(id => libre > (PREPARER[id].cout || 0)).sort((a, b) => (G.commerce > 0.6 ? 1 : -1) * ((a === 'ecoles') - (b === 'ecoles'))).slice(0, G.prudence < 0.35 ? 2 : 3).filter(id => !preparerTempete(m, ile, id, true)); if (L.length) dire(`La tempête arrive : ${L.map(id => PREPARER[id].nom.toLowerCase()).join(', ')}`); }
  if (m.mois % 12 === (ile.id + 6) % 12 && G.prudence > 0.3 && libre > 4 * INONDABLE.cout) { const q = ile.quartiers.filter(q => q.etat === 'actif' && !q.inondable && !refusInondable(m, ile, q) && sauvesCrue(m, ile, q).length).sort((a, b) => sauvesCrue(m, ile, b).length - sauvesCrue(m, ile, a).length || a.c - b.c)[0]; if (q && !inonder(m, ile, q.c, true)) dire('Un champ pour recevoir les crues, à la place de la ville'); }
  if (m.catastrophes !== 'aucune' && m.mois % 6 === (ile.id + 1) % 6 && G.prudence > 0.3 && libre > 8 * FOUDRE.cout) { const p = meilleurParatonnerre(m, ile); if (p?.n >= 4 && !poserParatonnerre(m, ile, p.c)) dire('Un paratonnerre avant les orages'); }
  orageIA(m, ile, G, libre, dire);
  if (ile.depart) { const q = ile.quartiers.find(q => q.c === ile.depart.c); if (!q) return; const id = libre > 2 * REPONSES_DEPART.moderniser.cout(q) && G.prudence + G.science > 0.8 ? 'moderniser' : G.economie + G.commerce > 0.9 || ile._t.chomage > 0.08 ? 'rabais' : 'laisser'; if (!repondreDepart(m, ile, id)) dire(`L’usine voulait partir : ${REPONSES_DEPART[id].nom.toLowerCase()}`); }
}
/** Le gros orage : les égouts entretenus à l'annonce (chaque printemps pour un prudent), une citerne deux fois par an là où l'on risque le plus, et la boue enlevée dans l'ordre qui convient à ce dirigeant, plus vite s'il est riche. */
function orageIA(m, ile, G, libre, dire) {
  const L = quartiersSales(m, ile); if (L.length) { const id = G.economie + G.commerce > 1.1 ? 'travail' : G.prudence > 0.6 ? 'secours' : 'logements'; if (ile.nettoyer !== id) reglerNettoyage(m, ile, id); const q = L.findLast(q => q.boue > 1); if (q && libre > 15 * PLUIE.equipe && !nettoyerBoue(m, ile, q.c)) dire('Une équipe de plus contre la boue'); }
  if (m.catastrophes === 'aucune') return;
  if ((alerteOrage(m, ile) || (G.prudence > 0.6 && m.mois % 12 === 3)) && libre > 3 * coutCurage(ile) && !curerEgouts(m, ile)) dire('Les égouts sont nettoyés avant l’orage');
  if (m.mois % 6 === (ile.id + 3) % 6 && G.prudence > 0.3) { const x = menacesOrage(m, ile).find(x => x.r > 0.45 && !refusCiterne(ile, x.q)); if (x && libre > 6 * coutCiterne(x.q) && !poserCiterne(m, ile, x.q.c)) dire('Une citerne dans le quartier le plus menacé par les orages'); }
}
/** La prochaine technologie d'une île IA (id, ou null). */
export const recherche = (m, ile) => choixTechIA(m, ile);
