// ─────────────────────────────────────────────────────────────
//  Les voleurs (option « vie ») : là où la délinquance monte, un cambriolage se prépare le matin et se joue la nuit, au plus un par île et par mois. Un commissariat proche : le voleur est arrêté ;
//  trop loin, il s'échappe et le quartier a peur (délinquance et bonheur). Le graphisme montre la course-poursuite (engine/Police.js) ; ses suites ne tombent qu'au matin du mois suivant, une fois qu'on l'a vue.
//  État : ile.casses = [{ c, de (le commissariat, ou null), arrete }] (cette nuit) ; ile.casseHier = le même, celui de la nuit dernière.
// ─────────────────────────────────────────────────────────────
import { dist, alea } from './simulation.js';
import { TYPES } from './donnees.js';
import { efficacite, budgetDe } from './gestion.js';
import { couvreFeu } from './nuit.js';
import { nomRue } from './accidents.js';
import { pretee } from './secours.js';

/** seuil : la délinquance où ça commence ; pente : la chance par mois et par point au-dessus, pour chaque quartier ; couvreFeu : ce qu'il en reste sous cette loi ; loin : ce que perd l'arrestation par case de distance ;
 *  proximite : la loi « Police de proximité » ; neige : une police bloquée par la neige ; peur, calme : la délinquance du quartier après ; humeur : [bonheur de l'île, mois]. */
export const VOLEURS = { seuil: 15, pente: 0.003, max: 0.12, couvreFeu: 0.4, pres: 1.1, loin: 0.13, proximite: 0.15, neige: 0.5, peur: 5, calme: -5, humeur: [-1, 2] };

/** La police reliée la plus utile pour la case c : { de (sa case, ou null), chance (0 à 1) d'y arrêter un voleur }. */
export function police(m, ile, c) {
  const C = m.carte.cases, V = VOLEURS; let de = null, chance = 0; const b = efficacite(budgetDe(ile, 'securite')) * (pretee(m, ile) ? 0.5 : 1);
  for (const q of ile.quartiers) if (q.type === 'securite' && q.etat === 'actif' && ile._t?.serv.has(q.c) !== false) { // (sans route, elle ne part pas)
    const x = (V.pres - V.loin * dist(C[q.c], C[c])) * b * (q.enneige ? V.neige : 1); if (x > chance || de == null) { de = q.c; chance = Math.max(0, x); } }
  return { de, chance: de == null ? 0 : Math.min(0.95, chance + (chance > 0 && ile.lois?.includes('police_proximite') ? V.proximite : 0)) };
}
/** La chance d'un cambriolage ce mois-ci dans le quartier q. */
export const risqueVol = (ile, q) => (q.etat === 'actif' && q.delits > VOLEURS.seuil ? Math.min(VOLEURS.max, (q.delits - VOLEURS.seuil) * VOLEURS.pente) * (couvreFeu(ile) ? VOLEURS.couvreFeu : 1) : 0);

/** Le mois commence : ce que la nuit dernière laisse derrière elle, puis le vol qui se prépare. noter(texte, genre, île). */
export function mois(m, noter) {
  const A = () => alea(m.aleaCasses ??= { alea: (m.alea ^ 0x51c7a3) >>> 0 });
  for (const ile of m.iles) {
    delete ile.casseHier; const hier = ile.casses?.[0], q0 = hier && ile.quartiers.find(q => q.c === hier.c && q.etat === 'actif' && q.delits != null); delete ile.casses;
    if (q0) {
      ile.casseHier = hier; q0.delits = Math.max(0, Math.min(100, q0.delits + (hier.arrete ? VOLEURS.calme : VOLEURS.peur))); const ou = `${TYPES[q0.type].nom}, ${nomRue(m, ile, m.carte.cases[q0.c].v.find(n => ile.routes.includes(n)) ?? q0.c)}`;
      if (hier.arrete) noter(`🚓 Cambriolage cette nuit (${ou}) : le voleur est arrêté`, 'bon', ile.id);
      else { (ile.humeurs ??= []).push({ c: q0.c, x: VOLEURS.humeur[0], fin: m.mois + VOLEURS.humeur[1], peur: true }); noter(`🥷 Cambriolage cette nuit (${ou}) : le voleur s’échappe${hier.de == null ? ', la ville n’a pas de police' : ', la police était trop loin'}`, 'mal', ile.id); }
    }
    for (const q of ile.quartiers) if (A() < risqueVol(ile, q)) { const { de, chance } = police(m, ile, q.c); ile.casses = [{ c: q.c, de, arrete: A() < chance }]; break; } // (un seul : assez pour en parler, pas assez pour s'en lasser)
  }
}
