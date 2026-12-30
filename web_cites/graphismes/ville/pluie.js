// ─────────────────────────────────────────────────────────────
//  Le gros orage (option « vie ») : trop d'eau d'un coup, les égouts débordent. Un mois les pieds dans l'eau (q.trempe), puis de la boue et des débris à enlever (q.boue : mois de nettoyage restants).
//  Les équipes nettoient dans l'ordre choisi (ile.nettoyer) ; une équipe payée finit le quartier dans le mois. Pour l'éviter : une citerne dans un quartier (q.citerne), un grand bassin (type 'bassin') qui boit
//  l'eau des rues voisines, des égouts entretenus (ile.curage : le mois où il faudra recommencer), de la nature. L'eau gardée (ile.pluie, de 0 à 1 : citernes et bassins pleins) sert pendant la sécheresse.
//  Annoncé un mois avant une fois sur deux, toujours avec le satellite météo (m.alertes, type 'orage'). Son propre hasard (m.aleaPluie).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { frequence } from './climat.js';
import { enOrbite } from './espace.js';
import { CATASTROPHES, endommager } from './gestion.js';
import { bloquable, DENEIGER, trier } from './froid.js';
import { alea, dist } from './simulation.js';

export const PLUIE = {
  citerne: { nom: 'Citerne d’eau de pluie', icone: '🛢️', cout: 500, entretien: 2, abri: 0.35, eau: 4 }, // (eau : 💧 par mois de sécheresse et par niveau, comme celle du bassin)
  bassin: { rayon: 3, abri: 0.3, niveau: 0.1, eau: 12 },
  curage: { cout: 25, mois: 12, abri: 0.2 }, // (cout : par quartier)
  equipe: 400, boue: 3, parQuartiers: 15, reserve: 3, // (reserve : les mois de sécheresse que tiennent des citernes pleines)
  risque: { base: 0.5, bas: 0.15, mur: 0.04, egouts: 0.1, nature: 0.06 }, degats: 0.4, eau: { prod: 0.5, impots: 0.6, cadre: 5 }, sale: { prod: 0.75, impots: 0.85, cadre: 3 },
  chance: [0, 0, 0.05, 0.09, 0.09, 0.14, 0.16, 0.16, 0.12, 0.09, 0.05, 0], // (par mois de l'année, pour tout l'archipel)
};
export const NETTOYER = DENEIGER;
TYPES.bassin = { nom: 'Grand bassin', icone: '🦆', cat: 'loisirs', genre: 'loisir', cout: 2500, entretien: 20, loisir: 1, attrait: 5, voisinage: { nature: [1.5, 2] }, desc: 'Un étang bordé de roseaux : il boit l’eau des gros orages, garde de l’eau pour l’été, et l’on s’y promène.' };

const debout = (q) => q.etat === 'actif' && !TYPES[q.type].sauvage, plein = (q) => Math.min(3, q.niveau);
export const abriBassin = (q) => PLUIE.bassin.abri + PLUIE.bassin.niveau * (plein(q) - 1);
/** Le bassin qui boit le mieux l'eau de la case c, ou undefined. */
export const bassinDe = (m, ile, c) => { const C = m.carte.cases; return ile.quartiers.filter(q => q.type === 'bassin' && debout(q) && dist(C[q.c], C[c]) <= PLUIE.bassin.rayon).sort((a, b) => b.niveau - a.niveau)[0]; };
export const cures = (m, ile) => (ile.curage || 0) > m.mois;
const visable = (q) => bloquable(q) && q.type !== 'bassin';
/** Le risque que le quartier q soit inondé par un gros orage, de 0 à 1 ; 0 : jamais. */
export function risque(m, ile, q) {
  if (!visable(q)) return 0; const R = PLUIE.risque, c = m.carte.cases[q.c], b = bassinDe(m, ile, q.c), murs = c.v.filter(n => ile.quartiers.some(x => x.c === n && bloquable(x))).length;
  const x = R.base + (c.bordFleuve || c.cote ? R.bas : 0) + R.mur * murs + (ile.traite < 1 ? R.egouts : 0) - R.nature * Math.min(3, q.recu?.nature || 0) - (q.citerne ? PLUIE.citerne.abri : 0) - (b ? abriBassin(b) : 0) - (cures(m, ile) ? PLUIE.curage.abri : 0);
  return Math.round(Math.max(0.03, Math.min(0.95, x)) * 100) / 100;
}
/** Les quartiers que l'orage peut noyer, les plus menacés d'abord : [{ q, r }]. */
export const menaces = (m, ile) => ile.quartiers.map(q => ({ q, r: risque(m, ile, q) })).filter(x => x.r).sort((a, b) => b.r - a.r || a.q.c - b.q.c);
export const alerte = (m, ile) => (m.vie ? m.alertes?.find(a => a.type === 'orage' && a.mois > m.mois && a.iles.includes(ile.id)) : undefined);

export const coutCiterne = (q) => PLUIE.citerne.cout * plein(q);
export const refusCiterne = (ile, q) => (!q || !visable(q) ? 'Il faut un quartier bâti' : q.citerne ? 'Déjà là' : q.occupe ? 'Occupé par l’ennemi' : q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < coutCiterne(q) ? 'Pas assez d’argent' : '');
export function poser(ile, q) { const r = refusCiterne(ile, q); if (r) return r; ile.tresor -= coutCiterne(q); q.citerne = true; return ''; }
export const coutCurage = (ile) => PLUIE.curage.cout * ile.quartiers.length;
export function curer(m, ile) { if ((ile.curage || 0) > m.mois + 1) return 'Déjà faits'; if (ile.tresor < coutCurage(ile)) return 'Pas assez d’argent'; ile.tresor -= coutCurage(ile); ile.curage = m.mois + PLUIE.curage.mois; return ''; }

/** Ce qu'il reste à nettoyer, dans l'ordre où les équipes passeront. */
export const sales = (m, ile) => trier(m, ile, ile.quartiers.filter(q => q.boue && !q.trempe), ile.nettoyer);
export const equipes = (ile) => 1 + Math.floor(ile.quartiers.length / PLUIE.parQuartiers);
export function regler(ile, id) { if (!NETTOYER[id]) return 'Inconnu'; ile.nettoyer = id; return ''; }
/** Une équipe payée : le quartier sera propre à la fin du mois. */
export function nettoyer(ile, q) { if (!q?.boue) return 'Rien à nettoyer ici'; if (q.trempe) return 'Il faut d’abord que l’eau s’en aille'; if (q.boue <= 1) return 'Ce sera propre le mois prochain'; if (ile.tresor < PLUIE.equipe) return 'Pas assez d’argent'; ile.tresor -= PLUIE.equipe; q.boue = 1; return ''; }

/** L'eau que donnent les citernes et les bassins pendant la sécheresse, quand ils sont pleins (💧 par mois). */
const donne = (q) => (q.citerne ? PLUIE.citerne.eau * plein(q) : 0) + (q.type === 'bassin' ? PLUIE.bassin.eau * q.niveau : 0);
export const reserve = (ile) => ile.quartiers.reduce((s, q) => s + (debout(q) ? donne(q) : 0), 0);
export function ajuster(v, q, ile) {
  if (q.citerne) v.entretien += PLUIE.citerne.entretien; const d = ile.secheresse && ile.pluie > 0 && donne(q); if (d) v.prod.eau = (v.prod.eau || 0) + d * Math.min(1, ile.pluie * PLUIE.reserve);
  if (!q.boue) return; const E = q.trempe ? PLUIE.eau : PLUIE.sale; for (const r in v.prod) if (r !== 'eau') v.prod[r] *= E.prod; for (const r in v.besoin) v.besoin[r] *= E.prod; for (const k of ['attrait', 'loisir', 'transport']) v[k] *= E.prod; v.impots *= E.impots; v.bonheur -= E.cadre;
}

function frapper(m, ile, A, N) {
  const L = menaces(m, ile), noyes = []; let sauves = 0;
  for (let n = Math.min(L.length, 2 + Math.floor(ile.quartiers.length / 5)); n > 0; n--) { // (l'averse s'abat sur quelques quartiers ; chacun tient, ou se noie)
    const [{ q, r }] = L.splice(Math.floor(A() * L.length), 1); if (A() >= r) { if (q.citerne || bassinDe(m, ile, q.c)) sauves++; continue; }
    q.trempe = true; q.boue = PLUIE.boue; noyes.push(q); m.evenements.push({ type: 'rueinondee', ile: ile.id, c: q.c }); if (!q.degats && A() < PLUIE.degats) endommager(m, A, N, ile, q, 'orage', 0, 1 + A() * 2);
  }
  m.evenements.push({ type: 'orage', ile: ile.id, noyes: noyes.length }); const s = sauves ? ` ; ${sauves} au sec grâce aux citernes et aux bassins` : '';
  N(noyes.length ? `⛈️ Gros orage : l’eau envahit ${noyes.length} quartier${noyes.length > 1 ? 's' : ''}${s}. Il faudra enlever la boue et les débris (onglet Secours)` : `⛈️ Gros orage : aucune rue inondée${s}`, noyes.length ? 'mal' : 'bon', ile.id);
}
/** Le mois commence : l'eau s'en va, les équipes nettoient, les citernes se remplissent, puis l'orage tombe ou s'annonce. N(texte, genre, île). */
export function mois(m, N) {
  const A = () => alea(m.aleaPluie ??= { alea: (m.alea ^ 0x1f83d9ab) >>> 0 }), mouille = ['pluie', 'orage', 'tempete'].includes(m.meteo);
  for (const ile of m.iles) {
    sales(m, ile).forEach((q, k) => { q.boue -= k < equipes(ile) ? 2 : 1; if (q.boue <= 0) { delete q.boue; m.evenements.push({ type: 'nettoye', ile: ile.id, c: q.c }); N(`🧹 ${TYPES[q.type].nom} : la boue et les débris sont enlevés`, 'bon', ile.id); } });
    for (const q of ile.quartiers) if (q.trempe) delete q.trempe; else if (q.boue && q.etat === 'ruine') delete q.boue;
    if (!reserve(ile)) delete ile.pluie; else ile.pluie = Math.round(Math.max(0, Math.min(1, (ile.pluie || 0) + (mouille ? 0.5 : 0) - (ile.secheresse ? 1 / PLUIE.reserve : 0))) * 100) / 100;
  }
  const K = CATASTROPHES[m.catastrophes]?.freq ?? 1, prets = m.alertes.filter(a => a.type === 'orage' && a.mois <= m.mois); if (!K) { m.alertes = m.alertes.filter(a => a.type !== 'orage'); return; }
  const tomber = (iles) => { if (m.meteo !== 'tempete') m.meteo = 'orage'; for (const id of iles) frapper(m, m.iles[id], A, N); };
  if (m.meteo === 'canicule') { for (const a of prets) a.mois = m.mois + 1; return; } // (en pleine canicule, il attend le mois d'après)
  m.alertes = m.alertes.filter(a => !prets.includes(a)); for (const a of prets) tomber(a.iles);
  if (prets.length || m.alertes.some(a => a.type === 'orage') || A() >= PLUIE.chance[m.mois % 12] * K * frequence(m)) return;
  const o = m.carte.iles[Math.floor(A() * m.iles.length)], d = (i) => Math.hypot(m.carte.iles[i.id].x - o.x, m.carte.iles[i.id].z - o.z), iles = [...m.iles].sort((a, b) => d(a) - d(b)).slice(0, 3 + Math.floor(A() * 3)).map(i => i.id);
  if (A() < 0.5 || iles.some(i => enOrbite(m, m.iles[i], 'meteo'))) { m.alertes.push({ type: 'orage', mois: m.mois + 1, iles }); if (iles.includes(m.joueur)) N('Alerte : gros orage attendu le mois prochain, des rues peuvent être inondées (citernes, bassins et égouts entretenus protègent)', 'mal', m.joueur); }
  else tomber(iles);
}
