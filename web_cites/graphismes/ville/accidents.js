// ─────────────────────────────────────────────────────────────
//  Les accidents de la route (option « vie ») : dans une rue trop pleine, deux voitures se touchent ; une voie reste bloquée tout le mois (trafic.js : TRAFIC.accident) et la dépanneuse vient toute seule.
//  On les prévient : un radar calme sa rue et celles d'à côté, des feux intelligents calment leur carrefour, et moins de voitures, moins d'accidents. La pluie, la neige et le gel en font plus.
//  État : ile.radars = [cases] ; ile.accidents = [cases] (ceux du mois).
// ─────────────────────────────────────────────────────────────
import { alea, slots } from './simulation.js';

export const RADAR = { nom: 'Radar', icone: '📸', cout: 250, entretien: 3 };
/** plein : à partir de quand une rue devient dangereuse (part de trafic.js) ; pente : la chance par mois d'une rue pleine deux fois trop ; max : par rue ; ile : au plus dans une ville, par mois ;
 *  carrefour, mouille, radar, feux, voisin (un radar dans la rue d'à côté) : par combien la chance est multipliée. */
export const ACCIDENTS = { plein: 0.85, pente: 0.1, max: 0.15, ile: 2, carrefour: 1.4, mouille: 1.5, radar: 0.2, voisin: 0.5, feux: 0.5 };
const MOUILLE = ['pluie', 'orage', 'tempete', 'neige', 'gel', 'brume'];

/** Les cases des écoles en service. */
export const ecoles = (sources) => sources.filter(q => q.type === 'residentiel' && q.specs.slice(0, slots(q)).includes('ecole')).map(q => q.c);
export const radars = (ile) => (ile.radars || []).filter(c => ile.routes.includes(c));
/** La chance d'un accident ce mois-ci dans la rue c, de 0 à ACCIDENTS.max. */
export function risque(m, ile, c) {
  const f = ile._t?.rues?.flux.get(c), A = ACCIDENTS; if (!f || f.part <= A.plein) return 0; const R = radars(ile);
  return Math.min(A.max, (f.part - A.plein) * A.pente * (f.carrefour ? A.carrefour : 1)) * (MOUILLE.includes(m.meteo) ? A.mouille : 1) * (f.feux ? A.feux : 1) * (R.includes(c) ? A.radar : m.carte.cases[c].v.some(n => R.includes(n)) ? A.voisin : 1);
}
/** Les rues dangereuses, la pire d'abord : [{ c, risque }]. */
export const dangers = (m, ile) => [...(ile._t?.rues?.flux.keys() || [])].map(c => ({ c, risque: risque(m, ile, c) })).filter(x => x.risque).sort((a, b) => b.risque - a.risque || a.c - b.c);
export const refusRadar = (ile, c) => (!ile.routes.includes(c) ? 'Il faut une route de votre île' : ile.radars?.includes(c) ? 'Déjà un radar' : ile.pietonnes?.includes(c) ? 'Pas de voitures dans cette rue piétonne' : ile.tresor < RADAR.cout ? 'Pas assez d’argent' : '');
export function poserRadar(ile, c) { const r = refusRadar(ile, c); if (r) return r; ile.tresor -= RADAR.cout; ile.radars = [...radars(ile), c]; return ''; }
export function retirerRadar(ile, c) { if (!ile.radars?.includes(c)) return 'Pas de radar ici'; ile.radars = ile.radars.filter(x => x !== c); return ''; }

const RUES = { port: ['rue du Port', 'quai des Docks'], industrie: ['rue des Usines', 'rue des Forges'], commerce: ['rue du Marché', 'rue des Boutiques'], centre: ['Grande Rue', 'rue de la Mairie'], agricole: ['chemin des Prés', 'rue des Moulins'], gare: ['rue de la Gare'], hopital: ['rue de l’Hôpital'], campus: ['rue des Savants'],
  reserve: ['rue des Bois'], parc: ['rue des Bains'], theatre: ['rue du Théâtre'], divertissement: ['rue du Stade'], tourisme: ['rue de la Plage'], culte: ['rue de l’Église'], transports: ['rue du Terminus'], energie: ['rue Ampère'], securite: ['rue de la Caserne'], aerodrome: ['rue des Pilotes'] },
  AUTRES = ['rue des Lilas', 'rue du Moulin', 'rue des Écoles', 'rue Haute', 'rue des Tilleuls', 'rue Basse', 'rue du Lavoir', 'rue des Cerisiers', 'rue du Puits', 'rue des Artisans'];
/** Le nom de la rue c, toujours le même tant que ses voisins ne changent pas : celui du quartier le plus marquant à côté. */
export function nomRue(m, ile, c) { const { v, q: x, r: y } = m.carte.cases[c], q = Object.keys(RUES).find(t => ile.quartiers.some(q => q.type === t && v.includes(q.c))), L = q ? RUES[q] : AUTRES; return L[(((x * 7 + y * 3) % L.length) + L.length) % L.length]; } // (par la place de la case, pas son numéro : une vieille partie garde ses noms)

/** Le mois commence : les voies d'hier sont dégagées, et les rues trop pleines ont leurs accidents. noter(texte, genre, île). */
export function mois(m, noter) {
  const A = () => alea(m.aleaAccidents ??= { alea: (m.alea ^ 0x2f6e2b1) >>> 0 });
  for (const ile of m.iles) {
    delete ile.accidents; for (const { c } of dangers(m, ile).filter(x => A() < x.risque).slice(0, ACCIDENTS.ile)) { (ile.accidents ??= []).push(c); m.evenements.push({ type: 'collision', ile: ile.id, c }); noter(`💥 Accident ${nomRue(m, ile, c)} : une voie bloquée ce mois-ci, la dépanneuse arrive`, 'mal', ile.id); }
  }
}
