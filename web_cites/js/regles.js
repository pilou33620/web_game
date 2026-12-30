// ─────────────────────────────────────────────────────────────
//  Les règles propres à ce jeu (celles du moteur sont dans graphismes/ville, à ne pas modifier ici). À importer avant toute partie.
//  Sept quartiers n'ont plus de spécialités à choisir : un bâtiment qui grandit, et voilà. Ce qu'elles apportaient est dans leurs
//  niveaux 2 et 3 (environ 70 % d'une spécialité moyenne par emplacement, sans rien de plus à payer). Ailleurs, quelques-unes
//  disparaissent : digues, silos, vidéoprotection, garde-côtes (AUTRES).
// ─────────────────────────────────────────────────────────────
import { TYPES, TECHS } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import { DIRIGEANTS } from '../graphismes/ville/ia/dirigeants.js';

/** Quartier → ses valeurs aux niveaux 1, 2 et 3 (voir TYPES dans donnees.js). */
const SIMPLES = {
  transports: [
    { emplois: 200, transport: 2500, conso: { elec: 3 }, voisinage: { trafic: [-1, 2] } },
    { emplois: 550, transport: 8000, loisir: 1, conso: { elec: 10 }, voisinage: { trafic: [-2, 2] } },
    { emplois: 900, transport: 14000, loisir: 2, conso: { elec: 18 }, voisinage: { trafic: [-3, 3] } }],
  hopital: [
    { emplois: 300, voisinage: { sante: [3, 3], securite: [1, 2] } },
    { emplois: 750, loisir: 1, conso: { elec: 3, eau: 2 }, voisinage: { sante: [4, 3], securite: [1, 2], nature: [1, 1] } },
    { emplois: 1200, loisir: 3, recherche: 1, prod: { brevets: 1 }, conso: { elec: 6, eau: 4 }, voisinage: { sante: [5, 4], securite: [2, 2], nature: [1, 1] }, tech: 'medecine' }],
  aerodrome: [
    { emplois: 500, transport: 6000, voisinage: { bruit: [3, 2], lumiere: [2, 2] } },
    { emplois: 1200, transport: 13500, attrait: 8, conso: { elec: 5 }, voisinage: { bruit: [3, 2], lumiere: [2, 2] } },
    { emplois: 1900, transport: 21000, attrait: 20, loisir: 1, conso: { elec: 10, eau: 2 }, voisinage: { bruit: [4, 2], lumiere: [2, 2], prestige: [1, 2] } }],
  parc: [
    { loisir: 5, attrait: 12, voisinage: { nature: [1, 1] } },
    { emplois: 60, loisir: 13, attrait: 33, conso: { eau: 4, elec: 1 }, voisinage: { nature: [2, 1] } },
    { emplois: 120, loisir: 20, attrait: 54, conso: { eau: 8, elec: 2 }, voisinage: { nature: [2, 2] } }],
  divertissement: [
    { emplois: 200, loisir: 8, attrait: 20, voisinage: { bruit: [2, 1], trafic: [1, 1], lumiere: [2, 2] } },
    { emplois: 560, loisir: 21, attrait: 56, impots: 1.1, conso: { elec: 3, eau: 1 }, voisinage: { bruit: [2, 1], trafic: [1, 1], lumiere: [2, 2] } },
    { emplois: 930, loisir: 34, attrait: 92, impots: 1.2, conso: { elec: 6, eau: 2 }, voisinage: { bruit: [3, 2], trafic: [2, 1], lumiere: [2, 2] } }],
  tourisme: [
    { emplois: 400, hotel: 2500, attrait: 25 },
    { emplois: 920, hotel: 5600, attrait: 60, loisir: 1, impots: 1.1, conso: { eau: 3, elec: 2 } },
    { emplois: 1450, hotel: 8700, attrait: 95, loisir: 2, impots: 1.2, conso: { eau: 6, elec: 4 }, voisinage: { prestige: [1, 1] } }],
  port: [
    { emplois: 400, transport: 3000, voisinage: { bruit: [1, 1], trafic: [1, 1], lumiere: [1, 1] } },
    { emplois: 1030, transport: 6700, attrait: 4, prod: { biens: 1, alimentation: 2 }, conso: { elec: 4, eau: 1 }, voisinage: { bruit: [1, 1], trafic: [1, 1], lumiere: [1, 1] } },
    { emplois: 1670, transport: 10500, attrait: 7, prod: { biens: 3, alimentation: 4 }, conso: { elec: 8, eau: 3 }, voisinage: { bruit: [2, 1], trafic: [2, 1], lumiere: [1, 1] } }],
};
const AUTRES = { residentiel: ['digue'], commerce: ['digue'], industrie: ['digue'], agricole: ['silos'], securite: ['video', 'gardecotes'] };
const RETIREES = {}; // quartier → { id de spécialité : son coût }
for (const type of [...Object.keys(SIMPLES), ...Object.keys(AUTRES)]) {
  const l = specialitesDe(type); RETIREES[type] = {};
  for (const s of l.filter(s => !AUTRES[type] || AUTRES[type].includes(s.id))) { RETIREES[type][s.id] = s.cout; l.splice(l.indexOf(s), 1); } // (la liste du moteur : plus rien ne la propose, ni la fiche, ni les IA)
  if (SIMPLES[type]) TYPES[type].niveaux = SIMPLES[type];
}
const texte = { medecine: 'Soins de pointe : les hôpitaux passent au niveau 3.', luxe: 'Le haut de gamme : résidences et boutiques de luxe.', automatisation: 'Des usines et une recherche robotisées.' };
for (const T of TECHS) if (texte[T.id]) T.desc = texte[T.id];
Object.assign(TYPES.energie, { nom: 'Quartier électrique', desc: 'Il transforme pour la ville le courant des centrales, et le stocke. Les centrales (solaire, éoliennes, thermique…) ont leurs propres cases : collées, elles se branchent seules ; plus loin, des pylônes, sous lesquels on ne bâtit que des champs et des rues. Seul, il n’a qu’un petit secours : 5 ⚡.',
  niveaux: [1, 2, 3].map(n => ({ emplois: 80 * n, prod: { elec: 5 } })) }); // (les centrales ont quitté la zone énergétique : centrales.js ; lui ne garde qu'un secours, le même à chaque niveau)
DIRIGEANTS.gardien.style = 'Réserves, prudence, services partout';

/** Les annonces du moteur parlent de protections que ce jeu n'a plus : le journal ne garde que les vraies. */
const ANNONCES = [[' (des garde-côtes protègent la côte)', ''], [' (la nature ou une digue au bord du fleuve protège les quartiers)', ' (un parc ou une réserve à côté protège les quartiers)'],
  [' (une digue protège son quartier et ses voisins)', ' (une digue les protège, un parc ou une réserve à côté une fois sur deux)']];
export function corrigerJournal(m) { for (const x of m.journal) for (const [a, b] of ANNONCES) if (x.texte.includes(a)) x.texte = x.texte.replace(a, b); }

/** Une partie d'avant ces règles : les spécialités disparues quittent leurs quartiers, remboursées. Rend les îles touchées. */
export function retirerSpecialites(m) {
  const touchees = new Set();
  for (const ile of m.iles) for (const q of ile.quartiers) {
    const R = RETIREES[q.type]; if (!R || !q.specs?.some(id => id in R)) continue;
    ile.tresor += q.specs.reduce((s, id) => s + (R[id] || 0), 0); q.specs = q.specs.filter(id => !(id in R)); touchees.add(ile);
  }
  return touchees;
}
