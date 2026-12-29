// ─────────────────────────────────────────────────────────────
//  Rien ne se perd (option « vie ») : les restes d'un quartier servent à un autre. On relie un quartier à ses voisins (q.boucle) : la chaleur d'une usine chauffe les voisins, le fumier d'une ferme
//  donne du gaz, l'eau propre d'une station d'épuration arrose les champs. Tant qu'il tourne : un quartier éteint, arrêté ou en ruine ne donne plus rien.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { dist } from './simulation.js';

export const BOUCLE = { chauffage: 0.65, arrosage: 0.3, recolte: 1.15, gaz: 6, dechets: 6, entretien: 15, co2: 1 };
const CHAUD = { energie: ['thermique', 'nucleaire', 'geothermie', 'fusion'], dechets: ['incinerateur'] }, vit = (q) => ['habitat', 'commerce', 'soin', 'savoir'].includes(TYPES[q.type].genre);
/** donne(q) : ce quartier a de quoi ; vers(q) : à qui cela sert, à `portee` cases au plus (sans vers : à toute la ville). */
export const BOUCLES = {
  chaleur: { icone: '🔥', nom: 'Chauffer les voisins', dit: 'Votre chaleur perdue chauffe les quartiers voisins : un tiers d’électricité en moins chez eux.', cout: 3000, portee: 2, donne: (q) => ['industrie', 'thermique', 'nucleaire', 'geothermie', 'fusion'].includes(q.type) || !!CHAUD[q.type]?.some(s => q.specs.includes(s)), vers: vit },
  gaz: { icone: '🐄', nom: 'Du gaz avec les restes de la ferme', dit: 'Le fumier et la paille deviennent du gaz, donc de l’électricité, et il y a moins de déchets.', cout: 2500, donne: (q) => q.type === 'agricole' && q.niveau >= 2 },
  eau: { icone: '💧', nom: 'Arroser les champs avec l’eau nettoyée', dit: 'Un petit canal porte l’eau de la station aux fermes voisines : elles en demandent trois fois moins, et récoltent mieux.', cout: 2500, portee: 3, donne: (q) => q.type === 'epuration', vers: (q) => q.type === 'agricole' },
};
/** La boucle que ce quartier peut ouvrir (son id), ou null. */
export const boucleDe = (q) => Object.keys(BOUCLES).find(id => BOUCLES[id].donne(q)) || null;
const marche = (q, ile) => q.etat === 'actif' && !q.eteint && !(ile.smog && ile.freins?.includes('usines') && q.type === 'industrie') && !(ile.smog && ile.freins?.includes('charbon') && (q.type === 'thermique' || q.specs.includes('thermique')));
/** Les quartiers qui profitent (ou profiteraient) de la boucle de q. */
export function servis(m, ile, q) { const B = BOUCLES[boucleDe(q)], C = m.carte.cases; return B?.vers ? ile.quartiers.filter(x => x !== q && x.etat !== 'ruine' && B.vers(x) && dist(C[x.c], C[q.c]) <= B.portee) : []; }
/** Dit qui est chauffé et arrosé (lu par calculer, avant les valeurs). */
export function relier(m, ile) {
  for (const q of ile.quartiers) { q._chauffe = q._arrose = false; } for (const q of ile.quartiers) if (q.boucle && marche(q, ile)) { const id = boucleDe(q); if (BOUCLES[id]?.vers) for (const x of servis(m, ile, q)) x[id === 'eau' ? '_arrose' : '_chauffe'] = true; }
}
export function ajuster(v, q, ile) {
  if (q._chauffe && v.conso.elec) v.conso.elec *= BOUCLE.chauffage;
  if (q._arrose) { if (v.conso.eau) v.conso.eau *= BOUCLE.arrosage; if (v.prod.alimentation) v.prod.alimentation *= BOUCLE.recolte; }
  if (!q.boucle) return; v.entretien += BOUCLE.entretien; if (boucleDe(q) === 'gaz' && marche(q, ile)) { v.prod.elec = (v.prod.elec || 0) + BOUCLE.gaz * q.niveau; v.prod.dechets = (v.prod.dechets || 0) + BOUCLE.dechets * q.niveau; }
}
/** '' si on peut ouvrir la boucle de ce quartier, sinon la raison. */
export function refus(m, ile, q) {
  const id = q && boucleDe(q), B = BOUCLES[id]; if (!B) return 'Ce quartier n’a rien à donner'; if (q.boucle) return 'Déjà en place'; if (q.occupe) return 'Occupé par l’ennemi'; if (q.etat !== 'actif') return 'Le quartier doit être en service';
  if (B.vers && !servis(m, ile, q).length) return id === 'eau' ? `Aucune ferme à ${B.portee} cases` : `Personne à chauffer à ${B.portee} cases`; return ile.tresor < B.cout ? 'Pas assez d’argent' : '';
}
export function ouvrir(m, ile, q) { const r = refus(m, ile, q); if (r) return r; ile.tresor -= BOUCLES[boucleDe(q)].cout; q.boucle = true; return ''; }
export function fermer(q) { if (!q?.boucle) return 'Rien à enlever'; delete q.boucle; return ''; }
/** Les canaux et tuyaux enterrés à dessiner : [{ de, vers: [cases], id }]. */
export const tuyaux = (m, ile) => ile.quartiers.filter(q => q.boucle && boucleDe(q) && q.etat !== 'ruine').map(q => ({ de: q.c, vers: servis(m, ile, q).map(x => x.c), id: boucleDe(q) }));
