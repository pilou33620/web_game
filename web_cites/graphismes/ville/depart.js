// ─────────────────────────────────────────────────────────────
//  L'usine qui veut partir (option « vie ») : une zone industrielle mal traitée (impôts, vieux murs, pannes, bouchons) s'agace mois après mois (q.agace), puis annonce qu'elle s'installe sur l'île où elle serait mieux
//  (ile.depart = { c, vers, fin, emplois, raisons }). On baisse ses impôts, on la modernise avec elle, ou on la laisse partir : ses murs restent (q.partie : une friche à raser ou à transformer), ses emplois
//  vont à l'autre île (q.accueil). Toutes les îles perdent et gagnent des usines ainsi.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { usure } from './vie.js';

export const DEPART = { seuil: 8, chance: 0.3, delai: 3, pause: 20, premier: 18, rabais: 0.4, duree: 60, moderne: 4000, gain: 1.2, propre: 0.5, colere: -4, tristesse: 18, accueil: 3300, taux: 9, bouchons: 1.15, merci: 48 };
const PLUS = { impots: ['💶', 'des impôts trop lourds'], murs: ['🧱', 'des bâtiments trop vieux'], courant: ['🔌', 'des coupures de courant'], routes: ['🚚', 'des routes bouchées'], air: ['🏚️', 'un voisinage difficile'] };
export const RAISONS = Object.fromEntries(Object.entries(PLUS).map(([k, [icone, nom]]) => [k, { icone, nom }]));
const usine = (q) => q.type === 'industrie' && q.etat === 'actif' && !q.occupe;
/** Ce qui agace l'usine q : { raison: points par mois }. */
export function plaintes(ile, q) {
  const P = {}, r = !(q.rabais > 0) && ile.taux > DEPART.taux ? (ile.taux - DEPART.taux) / 3 : 0, u = usure(q), t = ile._t?.congestion || 0; if (r) P.impots = r; if (u > 0) P.murs = 0.5 + 1.5 * u; if (q.eteint) P.courant = 2; if (t > DEPART.bouchons) P.routes = Math.min(2, (t - DEPART.bouchons) * 3); if (q.cadre < -8) P.air = 0.7; return P;
}
const total = (P) => Object.values(P).reduce((s, x) => s + x, 0);
/** L'île où l'usine de l'île `ile` serait le mieux : la moins chère, avec une zone industrielle en marche. */
function ailleurs(m, ile, q) {
  const ici = total(plaintes(ile, q)), L = m.iles.filter(i => i !== ile && i._t && i.quartiers.some(usine)).map(i => ({ i, n: Math.min(...i.quartiers.filter(usine).map(x => total(plaintes(i, x)))) })).filter(x => x.n < ici - 0.5).sort((a, b) => a.n - b.n || a.i.taux - b.i.taux || a.i.id - b.i.id); return L[0]?.i;
}
export const REPONSES = {
  rabais: { icone: '💶', nom: 'Baisser ses impôts', dit: `elle paie ${Math.round((1 - DEPART.rabais) * 100)} % de moins pendant 5 ans, et elle reste`, cout: () => 0 },
  moderniser: { icone: '🔧', nom: 'La moderniser avec elle', dit: 'vous payez la moitié : usine neuve, +20 % de production, deux fois moins de fumée', cout: (q) => DEPART.moderne * q.niveau },
  laisser: { icone: '👋', nom: 'La laisser partir', dit: 'ses emplois s’en vont ; vous reprenez le terrain, à raser ou à transformer', cout: () => 0 },
};
const enC = (ile, c) => ile.quartiers.find(q => q.c === c);
export function repondre(m, ile, id, noter) {
  const D = ile.depart, q = D && enC(ile, D.c), R = REPONSES[id]; if (!D || q?.type !== 'industrie') return 'Aucune usine ne veut partir'; if (!usine(q)) return 'Attendez la fin des travaux'; if (!R) return 'Inconnu'; const cout = R.cout(q); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; delete ile.depart; delete q.agace; ile.prochainDepart = m.mois + DEPART.pause; if (id === 'rabais') q.rabais = DEPART.duree;
  else if (id === 'moderniser') { q.age = 0; q.moderne = true; q.etat = 'chantier'; q.mois = 2; q.apres = 'actif'; }
  else {
    const vers = m.iles[D.vers], h = vers?.quartiers.filter(usine).sort((a, b) => (a.accueil || 0) - (b.accueil || 0) || b.niveau - a.niveau || a.c - b.c)[0]; if (h) { h.accueil = Math.min(DEPART.accueil, (h.accueil || 0) + D.emplois); m.evenements.push({ type: 'accueil', ile: vers.id, c: h.c }); noter?.(`🏭 Une usine quitte ${ile.nom} pour s’installer chez vous : +${D.emplois} emplois`, 'bon', vers.id); }
    for (const k of ['rabais', 'moderne', 'accueil', 'robots']) delete q[k]; q.etat = 'friche'; q.partie = true; q.bon = 0; q.malus = 0; (ile.humeurs ??= []).push({ c: q.c, x: DEPART.colere, fin: m.mois + DEPART.tristesse }); m.evenements.push({ type: 'usinepartie', ile: ile.id, c: q.c });
  }
  return '';
}
export function ajuster(v, q) {
  if (q.rabais > 0) v.impots *= DEPART.rabais; if (q.accueil) { const n = v.emplois; v.emplois += q.accueil; if (n) for (const r in v.prod) v.prod[r] *= 1 + 0.5 * q.accueil / n; }
  if (q.moderne) { for (const r in v.prod) v.prod[r] *= DEPART.gain; const p = v.voisinage.pollution; if (p) v.voisinage.pollution = [p[0] * DEPART.propre, p[1]]; }
}
/** Un mois : les rabais finissent, les usines s'agacent ou se calment, l'une d'elles annonce son départ. A : le hasard ; noter(texte, genre, île). */
export function mois(m, ile, A, noter) {
  for (const q of ile.quartiers) {
    if (q.rabais && --q.rabais <= 0) { delete q.rabais; noter('🏭 Le rabais d’impôts de l’usine est fini : elle paie de nouveau comme les autres', 'info', ile.id); }
    if (q.type !== 'industrie') continue; const p = usine(q) ? total(plaintes(ile, q)) : 0, a = Math.max(0, Math.min(DEPART.seuil * 1.5, (q.agace || 0) + (p > 0.4 ? p : -1))); if (a) q.agace = Math.round(a * 10) / 10; else delete q.agace;
  }
  const D = ile.depart;
  if (D) { const q = enC(ile, D.c); if (q?.type !== 'industrie' || q.occupe || !['actif', 'chantier'].includes(q.etat)) { delete ile.depart; return; } if (q.etat === 'chantier') return; /* (des travaux ne règlent rien : elle attend) */ if (m.mois >= D.fin) { repondre(m, ile, 'laisser', noter); noter(`🏭 Sans réponse, l’usine est partie pour ${m.iles[D.vers].nom} : ${D.emplois} emplois perdus`, 'mal', ile.id); } return; }
  if (m.mois < (ile.prochainDepart ??= m.mois + DEPART.premier + ile.id % 6) || ile.pop < 3000) return;
  const q = ile.quartiers.filter(q => usine(q) && q.agace >= DEPART.seuil).sort((a, b) => b.agace - a.agace || a.c - b.c)[0]; if (!q || A() > DEPART.chance) return; const vers = ailleurs(m, ile, q); if (!vers) return;
  const emplois = Math.round((ile._t.V.get(q)?.emplois || TYPES.industrie.emplois * q.niveau) / 10) * 10; ile.depart = { c: q.c, vers: vers.id, fin: m.mois + DEPART.delai, emplois, raisons: Object.entries(plaintes(ile, q)).sort((a, b) => b[1] - a[1]).map(([k]) => k) };
  m.evenements.push({ type: 'depart', ile: ile.id, c: q.c }); noter(`🏭 Une usine veut s’installer à ${vers.nom} : ${emplois} emplois en jeu, ${DEPART.delai} mois pour répondre`, 'mal', ile.id);
}
