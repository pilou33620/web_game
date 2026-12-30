// ─────────────────────────────────────────────────────────────
//  Les arbres de la ville grandissent (option « vie ») : q.arbres, leur âge en mois. Petits quand le quartier est neuf, de grands arbres après trente ans : plus de fraîcheur l'été, et des parcs où l'on vient
//  de loin. Rénover ou améliorer un quartier les garde ; en ruine, ils sont à replanter.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const ARBRES = { grand: 360, frais: 1.5, parc: 0.4, rue: 1 };
/** La taille des arbres du quartier, de 0 (jeunes plants) à 1 (de grands arbres). */
export const taille = (q) => Math.min(1, (q.arbres || 0) / ARBRES.grand);
export const frais = (q) => ARBRES.frais * taille(q);
export function ajuster(v, q) { const t = taille(q); if (t) v.attrait = TYPES[q.type].genre === 'loisir' ? v.attrait * (1 + ARBRES.parc * t) : v.attrait + ARBRES.rue * t; }
export function mois(m, ile, noter) {
  for (const q of ile.quartiers) {
    if (q.etat === 'ruine') { delete q.arbres; continue; } q.arbres = (q.arbres ?? (m.mois > 24 && q.type !== 'bassin' && q.etat === 'actif' ? q.c * 37 % 240 : 0)) + 1; // (une partie d'avant : des âges variés, de 0 à 20 ans)
    if (q.arbres === ARBRES.grand && TYPES[q.type].genre === 'loisir') noter(`🌳 ${TYPES[q.type].nom} : trente ans déjà, les arbres sont devenus grands`, 'bon');
  }
}
