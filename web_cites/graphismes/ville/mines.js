// ─────────────────────────────────────────────────────────────
//  Les mines sous la mer (option « vie ») : une plateforme au large d'un port (q.mine) remonte des métaux rares. Elle rapporte beaucoup et fait avancer la recherche ; mais elle fait fuir
//  les poissons (peche.js) et les dauphins (faune.js), et le conseil de l'archipel peut protéger les fonds marins (conseil.js) : elle s'arrête alors trois ans.
// ─────────────────────────────────────────────────────────────
import { regle } from './conseil.js';

export const MINES = { cout: 18000, revenu: 1100, recherche: 3, emplois: 120, elec: 12, bateaux: 3, niveau: 2 };
/** Le port de l'île qui a une plateforme, et : tourne-t-elle ce mois-ci ? */
export const plateforme = (ile) => ile.quartiers.find(q => q.mine);
export const enMarche = (m, ile, q = plateforme(ile)) => !!q?.mine && q.etat === 'actif' && !q.eteint && !q.inonde && !regle(m, 'fonds_marins');
export function ajuster(v, q, ile) { if (!q.mine) return; v.conso.elec = (v.conso.elec || 0) + MINES.elec; if (!ile._fonds) { v.emplois += MINES.emplois; v.recherche += MINES.recherche; } }
/** '' si une plateforme peut s'ancrer au large de ce port, sinon la raison. */
export function refus(m, ile, q) {
  if (q?.type !== 'port') return 'Seulement au large d’un port'; if (plateforme(ile)) return 'Une seule par île'; if (q.niveau < MINES.niveau) return `Port de niveau ${MINES.niveau} nécessaire`; if (!ile.techs.includes('automatisation')) return 'Recherche : Robotique et automatisation';
  if (regle(m, 'fonds_marins')) return 'Le conseil de l’archipel protège les fonds marins'; return q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < MINES.cout ? 'Pas assez d’argent' : '';
}
export function ouvrir(m, ile, q) { const r = refus(m, ile, q); if (r) return r; ile.tresor -= MINES.cout; q.mine = true; return ''; }
export function fermer(q) { if (!q?.mine) return 'Pas de plateforme ici'; delete q.mine; return ''; }
export const recette = (m, ile) => (enMarche(m, ile) ? MINES.revenu : 0);
