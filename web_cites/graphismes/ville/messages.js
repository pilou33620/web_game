// ─────────────────────────────────────────────────────────────
//  Les messages des habitants (option « vie ») : quelques mots par mois, toujours vrais, sur ce qui va ou ne va pas près de chez eux. Rien ne change dans la ville : on lit, on touche, la caméra y va.
//  messages(m, ile, vus) → [{ id, c, h (l'heure où on l'écrit), bon, qui, texte }] ; vus : { id → mois } de ce qui a déjà été dit, tenu à jour.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { dangers, nomRue, radars } from './accidents.js';
import { bouchons, feux, partEcole } from './trafic.js';

export const MESSAGES = { parMois: 3, repos: 6 }; // (repos : les mois avant de reparler de la même chose)
const QUI = ['Léa', 'Karim', 'Jeanne', 'Hugo', 'Inès', 'Paul', 'Fatou', 'Marcel', 'Chloé', 'Yanis', 'Rose', 'Émile', 'Nina', 'Louis', 'Aya', 'Victor', 'Manon', 'Samir', 'Odette', 'Théo'];
const actifs = (ile) => ile.quartiers.filter(q => q.etat === 'actif' && !TYPES[q.type].sauvage), logis = (ile) => actifs(ile).filter(q => q.ages), de = (...T) => (m, i) => actifs(i).filter(q => T.includes(q.type)), beau = (m) => ['clair', 'nuageux', 'canicule'].includes(m.meteo) || !m.meteo;
const rue = (L) => L.map(c => ({ c })), si = (f, g) => (m, i) => (f(m, i) ? g(m, i) : []);
/** Un sujet : [id, heure, ses lieux (les pires d'abord), ce qu'on en dit ({r} : la rue)]. Du plus grave au moins grave. */
const MAL = [
  ['accident', 8, (m, i) => rue(i.accidents || []), ['Accident {r} ! On passe au compte-gouttes.', 'Deux voitures froissées {r}. Vivement la dépanneuse !']],
  ['vol', 11, (m, i) => (i.casseHier && !i.casseHier.arrete ? [i.casseHier] : []), ['Cambriolés cette nuit ! Et la police est arrivée après la bataille…', 'Le voleur court toujours. Ce soir, je ferme à double tour.']],
  ['elec', 21, si((m, i) => i.ratio?.elec < 1, (m, i) => logis(i)), ['Encore une coupure de courant ! On dîne à la bougie.', 'Plus de lumière dans l’immeuble… ça va durer longtemps ?']],
  ['eau', 7, si((m, i) => i.ratio?.eau < 1, (m, i) => logis(i)), ['Un filet d’eau au robinet ce matin. Et la douche ?', 'L’eau est encore coupée chez nous.']],
  ['degats', 11, (m, i) => actifs(i).filter(q => q.degats > 0), ['Le toit est toujours abîmé. Quelqu’un va réparer ?']],
  ['rats', 22, (m, i) => actifs(i).filter(q => q.rats), ['Un rat gros comme un chat devant ma porte !']],
  ['neige', 8, (m, i) => actifs(i).filter(q => q.enneige), ['Rues pleines de neige, pas une saleuse en vue.']],
  ['bouchon', 8, (m, i) => rue(bouchons(i).slice(0, 4).map(f => f.c)), ['Encore bloqué {r} !', 'J’irais plus vite à pied {r}…', 'Trois feux verts sans avancer {r}. Trois !']],
  ['ecoleloin', 8, (m, i) => rue([...(i._t.rues?.flux || [])].filter(([, f]) => partEcole(f) > 0.15 && f.part > 0.8).sort((a, b) => b[1].part - a[1].part).map(x => x[0])), ['Que des parents en voiture {r} le matin. Une école plus près, et on irait à pied !']],
  ['danger', 18, (m, i) => rue(dangers(m, i).filter(x => x.risque > 0.04).map(x => x.c)), ['Ça roule comme des fous {r}. Un jour, il y aura un accident.', 'Un radar {r}, ce serait trop demander ?']],
  ['sansecole', 16, (m, i) => logis(i).filter(q => q._eq && !q._eq.ecole), ['Pas d’école dans le coin : les enfants tournent en rond.', 'On cherche une école pour la petite. Il n’y en a pas ici.']],
  ['chomage', 10, si((m, i) => i._t.chomage > 0.12, (m, i) => logis(i)), ['Je cherche du travail depuis des mois. Ça recrute quelque part ?']],
  ['bruit', 23, (m, i) => logis(i).filter(q => q.recu?.bruit >= 4).sort((a, b) => b.recu.bruit - a.recu.bruit), ['Impossible de dormir avec ce bruit !']],
  ['air', 9, (m, i) => logis(i).filter(q => q.recu?.pollution >= 4).sort((a, b) => b.recu.pollution - a.recu.pollution), ['Le linge étendu ce matin est déjà gris…', 'Ça sent la fumée jusque dans la cuisine.']],
  ['loyer', 19, (m, i) => logis(i).filter(q => q.loyer > 135).sort((a, b) => b.loyer - a.loyer), ['Mon loyer a encore augmenté. Je vais finir sous la tente.']],
], BON = [
  ['arrete', 11, (m, i) => (i.casseHier?.arrete ? [i.casseHier] : []), ['Ils ont eu le voleur, sirène hurlante, juste sous mes fenêtres !', 'Bravo la police : dix minutes, et le voleur était menotté.']],
  ['radar', 18, (m, i) => rue(radars(i)), ['Flashé {r}… Bon, d’accord, on roule mieux maintenant.']],
  ['feux', 8, (m, i) => rue(feux(i)), ['Les feux intelligents {r}, quel changement !']],
  ['velo', 17, (m, i) => rue(i.cyclables || []), ['Au bureau à vélo {r} : dix minutes, et le sourire.']],
  ['apied', 8, (m, i) => logis(i).filter(q => q._eq?.ecole), ['L’école à deux pas : on y va à pied, en chantant.']],
  ['tomates', 11, si(beau, de('centre')), ['Des tomates du marché, encore tièdes de soleil. Un régal !']],
  ['marche', 11, de('centre'), ['Le marché du matin, c’est là que tout le monde se croise.']],
  ['terrasse', 13, si(beau, de('commerce', 'centre')), ['Un café en terrasse, et la journée commence bien.', 'Plus une place en terrasse ce midi !']],
  ['parc', 18, si(beau, de('reserve', 'parc', 'bassin')), ['Petite balade au parc après le travail. On respire !', 'Pique-nique sur l’herbe : qui nous rejoint ?']],
  ['sortie', 21, de('theatre', 'divertissement'), ['Quelle soirée ! On rentre à pied, les rues sont à nous.']],
  ['plage', 15, si(beau, de('tourisme')), ['Les pieds dans le sable. Ne me cherchez pas.']],
  ['nuit', 23, si((m, i) => i.bonheur > 55, (m, i) => logis(i)), ['Les fenêtres s’éteignent une à une. Bonne nuit, la ville.']],
  ['bien', 19, si((m, i) => i.bonheur > 65, (m, i) => logis(i)), ['On est vraiment bien ici. On ne déménagerait pour rien au monde.']],
];
export function messages(m, ile, vus = {}) {
  if (!m.vie || !ile._t) return []; const g = (n) => { let h = (m.mois * 7919 + n * 104729 + ile.id * 31) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; }; // (le même mois, les mêmes messages)
  const pret = (L) => L.map((x, k) => [x, x[2](m, ile), k]).filter(([x, l]) => l.length && !(m.mois - vus[x[0]] < MESSAGES.repos)), mal = pret(MAL).slice(0, MESSAGES.parMois - 1), bon = pret(BON).sort((a, b) => g(a[2]) - g(b[2])); // (au moins une bonne nouvelle, s'il y en a)
  const pris = [...mal, ...bon.slice(0, Math.max(1, Math.min(2, MESSAGES.parMois - mal.length)))];
  return pris.map(([[id, h, , T], l], n) => { vus[id] = m.mois; const c = l[g(n + 40) % Math.min(3, l.length)].c; return { id, c, h, bon: BON.some(x => x[0] === id), qui: QUI[g(n + 80) % QUI.length], texte: T[g(n + 60) % T.length].replace('{r}', nomRue(m, ile, c)) }; });
}
