// ─────────────────────────────────────────────────────────────
//  L'alerte à l'air pollué (option « vie ») : un mois presque sans vent, la fumée ne part plus et couvre toute la ville (ile.smog). Les habitants toussent, l'hôpital se remplit (environnement.js).
//  Le joueur peut arrêter un mois les usines, les centrales à charbon ou les voitures (ile.freins). Tout redémarre quand le vent revient.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { specialite } from './specialites.js';

export const SMOG = { vent: 0.45, seuil: 1, petite: 12, force: 3, max: 8 };
const charbon = (q) => q.type === 'thermique' || (q.type === 'energie' && !!q.specs?.includes('thermique'));
/** Ce qu'on peut arrêter : qui, ce que cela coûte, l'effet sur ses valeurs. */
export const FREINS = {
  usines: { icone: '🏭', nom: 'Arrêter les usines', dit: 'plus rien n’en sort ce mois-ci', qui: (q) => TYPES[q.type].genre === 'industrie', effet(v) { v.prod = {}; v.besoin = {}; v.impots *= 0.5; if (v.conso.elec) v.conso.elec *= 0.3; delete v.voisinage.pollution; } },
  charbon: { icone: '⚡', nom: 'Éteindre les centrales à charbon', dit: 'moins d’électricité', qui: charbon, effet(v, q) { v.prod.elec = q?.type === 'thermique' ? 0 : Math.max(0, (v.prod.elec || 0) - specialite('energie', 'thermique').effets.prod.elec); delete v.voisinage.pollution; } },
  voitures: { icone: '🚗', nom: 'Laisser les voitures au garage', dit: 'moins de clients, des habitants fâchés', qui: (q) => ['commerce', 'habitat'].includes(TYPES[q.type].genre), effet(v, q) { v.impots *= 0.85; if (TYPES[q.type].genre === 'habitat') v.bonheur -= 2; } },
};
export function ajuster(v, q, ile) { if (ile.smog && ile.freins) for (const id of ile.freins) if (FREINS[id].qui(q)) FREINS[id].effet(v, q); }
const voitures = (ile) => 0.4 * Math.min(1, (ile._t?.congestion || 0) / 2);
/** La fumée au-dessus de la ville quand rien ne l'emporte : de 0 à SMOG.max (pendant l’alerte, la part des voitures est celle du début du mois : ile.voituresSmog). somme : ce que crachent les quartiers en service. */
export const fumee = (ile, somme) => Math.round(Math.min(SMOG.max, SMOG.force * somme / Math.max(SMOG.petite, ile.quartiers.length) + (ile.smog ? ile.voituresSmog || 0 : voitures(ile))) * (ile.smog && ile.freins?.includes('voitures') ? 0.75 : 1) * 100) / 100;
/** Ce que chaque quartier respire en plus pendant l'alerte. */
export const voile = (ile) => (ile.smog ? ile._fumee || 0 : 0);
export function freiner(ile, id, oui) {
  if (!FREINS[id]) return 'Inconnu'; if (!ile.smog) return 'Pas d’alerte en ce moment'; const L = (ile.freins || []).filter(x => x !== id); if (oui) L.push(id);
  if (L.length) ile.freins = L; else delete ile.freins; return '';
}
/** Un mois : le vent du mois qui vient (m.vent) dit si la fumée reste. */
export function mois(m, ile, noter) {
  const calme = m.vent.force < SMOG.vent, avant = ile.smog; if (ile.freins) delete ile.freins;
  if (calme && (ile._fumee || 0) >= SMOG.seuil) { ile.voituresSmog = Math.round(voitures(ile) * 100) / 100; ile.smog = (avant || 0) + 1; if (!avant) { m.evenements.push({ type: 'smog', ile: ile.id }); noter('🌫️ Plus de vent : la fumée stagne sur la ville. Arrêtez les usines ou les voitures un mois, ou l’hôpital va se remplir (onglet Besoins)', 'mal'); } }
  else if (avant) { delete ile.smog; delete ile.voituresSmog; noter('🌬️ Le vent est revenu : l’air est de nouveau respirable, tout redémarre', 'bon'); }
}
