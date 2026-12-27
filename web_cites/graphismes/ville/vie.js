// ─────────────────────────────────────────────────────────────
//  La vie des quartiers (option « vie » de creerMonde) : les âges des habitants, la délinquance, les loyers et les filières de production.
//  Tout avance d'un mois à la fois dans mois() ; calculer() ne fait que lire. Sans l'option : le monde vit exactement comme avant.
//  État : q.ages = [enfants, adultes, aînés] (parts, somme 1) et q.loyer (100 : le loyer moyen) là où l'on habite ; q.delits (0 à 100) là où passent
//  des gens ; ile.rayons (0 à 1 : ce que les commerces trouvent à vendre).
// ─────────────────────────────────────────────────────────────
import { TYPES, DEMANDE } from './donnees.js';

const borne = (v, a, b) => Math.max(a, Math.min(b, v)), glisse = (de, vers, k) => Math.round((de + (vers - de) * k) * 10) / 10;
export const AGES = ['Enfants', 'Adultes', 'Retraités'];
const NEUF = [0.34, 0.58, 0.08], MUR = [0.28, 0.54, 0.18]; // (un quartier neuf attire des familles ; une ville déjà faite)
const PASSE = [1 / (18 * 12), 1 / (40 * 12), 1 / (20 * 12)], NAIT = 1 / PASSE.reduce((s, p) => s + 1 / p, 0); // (la part qui change d'âge chaque mois : 18 ans d'enfance, 40 de travail, 20 de retraite)
export const LOYER = { cher: 150, bas: 70 }, DELITS = 50; // (au-dessus de cher, les revenus modestes partent ; sous bas, le quartier se dégrade ; à DELITS, l'alerte)
/** Les logements et le centre-ville : on y habite. */
export const habite = (q) => q.type === 'centre' || TYPES[q.type].genre === 'habitat';
const GENRES = ['habitat', 'commerce', 'loisir'], visite = (q) => GENRES.includes(TYPES[q.type].genre) && !TYPES[q.type].merveille;
const social = (q, ile) => !!q.specs?.includes('social') || !!ile.lois?.logement_social;

/** Une île adopte la règle (une partie neuve, ou d'avant) ; ages : ceux des quartiers qui n'en ont pas encore. */
export function reprendre(ile, ages = MUR) { ile.rayons ??= 0.5; for (const q of ile.quartiers) { if (habite(q)) { q.ages ??= [...ages]; q.loyer ??= 100; } if (visite(q)) q.delits ??= 10; } }
/** Le quartier s'agrandit : de nouvelles familles s'installent. */
export function rajeunir(q) { if (q.ages) q.ages = q.ages.map((a, k) => (a * (q.niveau || 1) + NEUF[k]) / ((q.niveau || 1) + 1)); }

// ── Ce que lit calculer() ────────────────────────────────────
/** La part des logements encore occupée quand les loyers chassent les revenus modestes. */
export const occupes = (q) => (q.loyer > LOYER.cher ? 1 - Math.min(0.2, (q.loyer - LOYER.cher) / 250) : 1);
/** La gêne de la délinquance, en points de cadre de vie. */
export const gene = (q) => (q.delits || 0) * 0.08;
/** Ce que vend un commerce : ses rayons, et les vols. */
export const ventes = (q, ile) => (TYPES[q.type].genre === 'commerce' ? 0.85 + 0.3 * (ile.rayons ?? 0.5) : 1) * (1 - (q.delits || 0) * 0.0035);
/** La part des habitants en âge de travailler. poids(q) : ses logements. */
export function actifs(ile, poids) { let n = 0, s = 0; for (const q of ile.quartiers) if (q.ages) { const w = poids(q); n += w; s += w * q.ages[1]; } return n ? s / n : MUR[1]; }

/** Le bilan de l'île, une fois le reste calculé. equip(c) : { ecole, campus, hopital } à portée. */
export function bilan(ile, t, equip) {
  const B = { ages: [0, 0, 0], sansEcole: 0, sansSoin: 0, loyer: 0, delits: 0 }; let w = 0, g = 0;
  for (const q of t.actifs) {
    const v = t.V.get(q), p = v.logement; if (q.delits != null) { g += p + v.emplois; B.delits += q.delits * (p + v.emplois); }
    if (!q.ages || !p) continue; const e = (q._acces = q._eq || equip(q.c)); w += p; B.loyer += p * q.loyer; q.ages.forEach((a, k) => { B.ages[k] += p * a; });
    if (!e.ecole) B.sansEcole += p * q.ages[0]; if (!e.hopital) B.sansSoin += p * q.ages[2];
  }
  if (w) { B.ages = B.ages.map(a => a / w); for (const k of ['sansEcole', 'sansSoin', 'loyer']) B[k] /= w; } else { B.ages = [...MUR]; B.loyer = 100; }
  if (g) B.delits /= g; B.filieres = filieres(ile, t); return B;
}
/** Les filières de l'île : chaque maillon, ce qu'il fournit et sa part du besoin (0 à 1) ; rayon : ce qui arrive dans les commerces. */
function filieres(ile, t) {
  const b = ile.bilan, dispo = (r) => Math.max(0, b[r].prod + b[r].imp - b[r].exp), besoin = (r) => Math.max(0.5, ile.pop / 1000 * DEMANDE[r]), part = (x, n) => borne(x / n, 0, 1); let usines = 0;
  for (const q of t.actifs) usines += (q.type === 'industrie' ? 10 * q.niveau : 0) + (q.specs.includes('elevage') ? 10 : 0) + (q.specs.includes('marche') ? 8 : 0); // (une coopérative ou un marché de producteurs se passe d'usine)
  const nA = besoin('alimentation'), nB = besoin('biens'), a = part(dispo('alimentation'), nA), u = part(usines * t.occupationEmplois, nA), k = part(dispo('biens'), nB);
  const P = t.besoin.chimie || t.besoin.electronique ? { chimie: t.besoin.chimie ? part(dispo('chimie'), t.besoin.chimie) : 1, electronique: part(dispo('electronique'), Math.max(0.5, t.besoin.electronique)) } : null;
  return { alimentation: { ferme: a, usine: u, rayon: Math.min(a, u) }, biens: { usine: k, rayon: k }, pointe: P, rayon: (Math.min(a, u) + k) / 2 };
}
/** Les enfants sans école et les aînés sans soins pèsent sur le bonheur d'une vraie ville, pas d'un hameau. */
export const bonheur = (B, pop) => -(15 * B.sansEcole + 20 * B.sansSoin) * borne((pop - 1500) / 3000, 0, 1);
/** Les impôts des habitants suivent les loyers : des logements chers logent des gens aisés. */
export const revenus = (B) => 1 + (B.loyer - 100) * 0.003;

// ── Le mois ──────────────────────────────────────────────────
/** Vers où vont les loyers du quartier q : le cadre de vie, les transports, le centre, l'école, et le manque de logements. d : distance au centre ; ligne : 'tram', 'bus' ou ''. */
export function loyerVise(ile, q, d, ligne) {
  const t = ile._t, e = q._acces || {}, tension = t.logement ? borne((ile.pop / t.logement - 0.8) * 100, -20, 20) : 0;
  const y = 75 + (q.cadre || 0) * 3 + (ligne === 'tram' ? 15 : ligne ? 7 : 0) + Math.max(0, 4 - d) * 6 + (e.ecole ? 5 : 0) + (e.campus ? 5 : 0) + tension + (q.specs?.includes('luxe') ? 30 : 0);
  return borne(social(q, ile) ? Math.min(95, y * 0.8) : y, 40, 220);
}
/** Vers où va la délinquance du quartier q, avec ses causes : [[nom, points]…]. */
export function causes(ile, q) {
  const t = ile._t, e = q._acces || {}, r = q.recu || {}, l = [['Vie de tous les jours', 18], ['Chômage', Math.min(45, t.chomage * 150)], ['Quartier dense', 5 * (q.niveau - 1)]];
  if (TYPES[q.type].genre === 'commerce') l.push(['Vitrines tentantes', 6]);
  if (q.ages && !e.ecole) l.push(['Enfants sans école', q.ages[0] * 40]); if (q.loyer < LOYER.bas) l.push(['Quartier délaissé', 12]);
  if (r.securite > 0) l.push(['Police', -7 * Math.min(3, r.securite)]); if (e.ecole) l.push(['École', -6]); if (r.education > 0 || e.campus) l.push(['Campus et savoir', -4]);
  if (t.loisir) l.push(['Loisirs', -Math.min(5, t.loisir * 1500 / Math.max(ile.pop, 2000))]);
  return l;
}
export const delitsVises = (ile, q) => borne(causes(ile, q).reduce((s, [, x]) => s + x, 0), 0, 100) * borne(ile.pop / 4000, 0.2, 1); // (dans un village, tout le monde se connaît)

/** Un mois passe. outils : { dist(a, b), pres(q) → 'tram' | 'bus' | '', noter(texte, genre) }. */
export function mois(m, ile, { dist, pres, noter }) {
  const t = ile._t, C = m.carte.cases, centre = C[ile.quartiers[0].c];
  reprendre(ile, NEUF); ile.rayons = Math.round((ile.rayons + (t.vie.filieres.rayon - ile.rayons) * 0.3) * 1000) / 1000;
  for (const q of ile.quartiers) {
    if (q.etat !== 'actif') continue;
    if (q.ages) { const [e, a, r] = q.ages, n = [e + NAIT - e * PASSE[0], a + e * PASSE[0] - a * PASSE[1], r + a * PASSE[1] - r * PASSE[2]], s = n[0] + n[1] + n[2]; q.ages = n.map(x => Math.round(x / s * 1e5) / 1e5); }
    if (q.loyer != null) { const avant = q.loyer; q.loyer = glisse(q.loyer, loyerVise(ile, q, dist(C[q.c], centre), pres(q)), 0.08); if (avant <= LOYER.cher && q.loyer > LOYER.cher) dire(m, ile, 'loyer', () => noter(`${TYPES[q.type].nom} : les loyers s’envolent, les revenus modestes partent`, 'mal')); }
    if (q.delits != null) { const avant = q.delits; q.delits = glisse(q.delits, delitsVises(ile, q), 0.12); if (avant <= DELITS && q.delits > DELITS) dire(m, ile, 'delits', () => noter(`${TYPES[q.type].nom} : les vols se multiplient`, 'mal')); }
  }
}
/** Une nouvelle de ce genre par an au plus. */
function dire(m, ile, cle, f) { const V = (ile.nouvelles ??= {}); if (m.mois - (V[cle] ?? -99) < 12) return; V[cle] = m.mois; f(); }

/** Ce qui ne va pas et quoi faire, pour le joueur : [[clé, texte]…]. */
export function alertes(ile) {
  const B = ile._t?.vie; if (!B || ile.pop < 2000) return []; const A = B.filieres.alimentation, l = [], pct = (x) => `${Math.round(x * 100)} %`;
  if (B.delits > 35) l.push(['delits', `Délinquance à ${Math.round(B.delits)} / 100 : ${ile._t.chomage > 0.1 ? 'des emplois, ' : ''}un poste de police près des logements et des commerces, une école.`]);
  if (B.sansEcole > 0.1) l.push(['enfants', `${pct(B.sansEcole / B.ages[0])} des enfants sont sans école : spécialité « École » d’un quartier résidentiel (elle sert aussi ses voisins).`]);
  if (B.sansSoin > 0.08) l.push(['aines', `La ville vieillit : ${pct(B.ages[2])} de retraités, dont ${pct(B.sansSoin / B.ages[2])} loin d’un hôpital (3 cases au plus).`]);
  if (B.loyer > LOYER.cher) l.push(['loyers', 'Loyers trop chers : des quartiers résidentiels de plus, ou la spécialité « Logements sociaux ».']);
  if (B.filieres.rayon < 0.6) l.push(['filieres', A.rayon < B.filieres.biens.rayon ? (A.ferme < A.usine ? 'Rayons vides faute de récoltes : un quartier agricole de plus.' : 'Les récoltes attendent une usine : une zone industrielle, une coopérative agricole ou un marché.') : 'Rayons vides faute de produits 📦 : une zone industrielle de plus.']);
  return l;
}
