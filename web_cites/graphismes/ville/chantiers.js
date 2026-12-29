// ─────────────────────────────────────────────────────────────
//  Les rues en travaux (option « vie ») : une rue s'use avec les voitures et le gel (ile.usures : { case: de 0 à 1 }). Usée, elle ne laisse passer que la moitié des voitures. On la ferme pour la refaire
//  (ile.chantiers : { case: mois qui restent }) : deux mois le jour, un seul en travaillant aussi la nuit, mais le bruit réveille les voisins. Par défaut la ville s'en occupe (ile.voirie : 'jour', 'nuit',
//  ou 'main' : le joueur choisit rue par rue). Une rue fermée laisse passer les riverains : aucun quartier n'est coupé de la ville.
// ─────────────────────────────────────────────────────────────
import { TYPES, ROUTE } from './donnees.js';
import { alea } from './simulation.js';
import { avenues, pietonnes } from './transports.js';

export const VOIRIE = { vie: 110, gel: 1.6, jour: 2, nuit: 1, coutJour: 250, coutNuit: 400, bruit: 3, parRues: 12, vente: 0.85 };
export const EQUIPES = { jour: { icone: '☀️', nom: 'Le jour', dit: 'deux mois de travaux, sans bruit la nuit' }, nuit: { icone: '🌙', nom: 'Jour et nuit', dit: 'un seul mois, mais les voisins dorment mal' }, main: { icone: '✋', nom: 'Je choisis', dit: 'vous réparez rue par rue' } };
export const voirie = (ile) => ile.voirie || 'jour';
export const usee = (ile, c) => (ile.usures?.[c] || 0) >= 1;
export const enTravaux = (ile, c) => !!ile.chantiers?.[c];
/** Combien de rues on peut refaire en même temps. */
export const chantiersMax = (ile) => 1 + Math.floor(ile.routes.length / VOIRIE.parRues);
export const coutRue = (ile, c, nuit) => (nuit ? VOIRIE.coutNuit : VOIRIE.coutJour) * (avenues(ile).includes(c) ? 2 : 1);
export const ruesUsees = (ile) => ile.routes.filter(c => usee(ile, c) && !enTravaux(ile, c)).sort((a, b) => ile.usures[b] - ile.usures[a] || a - b);
export function refusRue(ile, c, nuit = false) { return !ile.routes.includes(c) ? 'Pas une rue' : enTravaux(ile, c) ? 'Déjà en travaux' : !((ile.usures?.[c] || 0) >= 0.4) ? 'La rue est encore en bon état' : Object.keys(ile.chantiers || {}).length >= chantiersMax(ile) ? `Pas plus de ${chantiersMax(ile)} rues en travaux à la fois` : ile.tresor < coutRue(ile, c, nuit) ? 'Pas assez d’argent' : ''; }
export function refaire(ile, c, nuit = false) { const r = refusRue(ile, c, nuit); if (r) return r; ile.tresor -= coutRue(ile, c, nuit); (ile.chantiers ??= {})[c] = nuit ? VOIRIE.nuit : VOIRIE.jour; if (nuit) (ile.veilles ??= []).push(c); else if (ile.veilles) ile.veilles = ile.veilles.filter(x => x !== c); return ''; }
export function regler(ile, v) { if (!EQUIPES[v]) return 'Inconnu'; if (v === 'jour') delete ile.voirie; else ile.voirie = v; return ''; }
/** La capacité de transport perdue ce mois-ci. */
export const perdu = (ile) => ile.routes.reduce((s, c) => s + (ile.pietonnes?.includes(c) ? 0 : enTravaux(ile, c) ? 1 : usee(ile, c) ? 0.5 : 0), 0) * ROUTE.transport;
/** Ce que les voisins d'une rue en travaux subissent : le bruit la nuit pour les logements ; des clients en moins pour les boutiques (q._travaux, lu par ajuster). */
export function relier(m, ile) { const K = m.carte.cases; for (const q of ile.quartiers) q._travaux = ile.chantiers ? K[q.c].v.filter(c => enTravaux(ile, c)).length : 0; }
export const bruitTravaux = (m, ile, q) => (q._travaux && TYPES[q.type].genre === 'habitat' && m.carte.cases[q.c].v.some(c => enTravaux(ile, c) && ile.veilles?.includes(c)) ? VOIRIE.bruit : 0);
export function ajuster(v, q) { if (q._travaux && TYPES[q.type].genre === 'commerce') v.impots *= VOIRIE.vente; }
/** Un mois : l'usure, les chantiers qui finissent, ceux qui commencent ; rend ce qu'on a payé (déjà ôté du trésor). */
export function mois(m, ile, dire) {
  const A = () => alea(m.aleaRues ??= { alea: (m.alea ^ 0x3c6ef372) >>> 0 }), R = new Set(ile.routes), av = new Set(avenues(ile)), pi = new Set(pietonnes(ile)), U = (ile.usures ??= Object.fromEntries(m.mois > 24 ? ile.routes.map(c => [c, Math.round(A() * 70) / 100]) : [])), froid = ['gel', 'neige'].includes(m.meteo) ? VOIRIE.gel : 1; // (une ville d'avant : ses rues ont déjà vécu)
  for (const c in U) if (!R.has(+c)) delete U[c]; for (const c in ile.chantiers || {}) { if (R.has(+c) && --ile.chantiers[c] > 0) continue; delete ile.chantiers[c]; if (R.has(+c)) U[c] = 0; } if (ile.chantiers && !Object.keys(ile.chantiers).length) { delete ile.chantiers; delete ile.veilles; }
  for (const c of ile.routes) if (!enTravaux(ile, c)) U[c] = Math.round(((U[c] || 0) + (0.4 + A() * 0.6 + Math.min(1.5, ile._t.congestion) * 0.4) / VOIRIE.vie * froid * (av.has(c) ? 1.2 : pi.has(c) ? 0.3 : 1)) * 1000) / 1000;
  const L = ruesUsees(ile), avant = ile.tresor, v = voirie(ile); if (v !== 'main') for (const c of L) if (refaire(ile, c, v === 'nuit')) break;
  if (L.length > 2 && L.length > ile.routes.length / 5 && !ile.nids) { ile.nids = true; dire(`🚧 ${L.length} rues pleines de trous : ${v === 'main' ? 'décidez lesquelles refaire' : 'l’argent manque pour les refaire'}`, 'mal'); } else if (!L.length) delete ile.nids;
  return avant - ile.tresor;
}
