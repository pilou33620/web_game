// ─────────────────────────────────────────────────────────────
//  La course aux découvertes (option « vie ») : de temps en temps, tous les laboratoires de l'archipel cherchent la même chose. Chaque île y met la part de sa recherche qu'elle veut (ile.effort) ;
//  la première qui trouve en profite cinq ans : elle la vend aux autres, ou l'offre à tout l'archipel. Ensuite, elle est à tout le monde.
//  m.science = { course: { id, debut, cible, pts: { île: points } } | null, suivante, trouves: [{ id, ile, mois, fin, offert, clients: [îles] }], alea }.
// ─────────────────────────────────────────────────────────────
import { alea, embargo, modRel, noter, relation } from './simulation.js';
import { genes, penser, reserve } from './ia/dirigeants.js';

export const COURSE = { premiere: 30, repos: 18, mois: 12, mini: 6, brevet: 60, licence: 250, cadeau: 10 };
export const EFFORTS = [[0, 'Rien'], [0.25, 'Un peu'], [0.5, 'La moitié'], [1, 'Tout']];
/** bonus : comme ceux des spécialités (lus par calculer) ; champs : ce que gagnent les récoltes. */
export const DECOUVERTES = {
  vaccin: { icone: '💉', nom: 'Un vaccin contre toutes les grippes', dit: 'santé +30 %', bonus: { sante: 0.3 } },
  ble: { icone: '🌾', nom: 'Un blé qui pousse partout', dit: 'récoltes +20 %', champs: 1.2 },
  pile: { icone: '🔋', nom: 'Une pile qui dure dix ans', dit: 'eau et électricité consommées −8 %', bonus: { conso: -0.08 } },
  filtre: { icone: '🌬️', nom: 'Un filtre qui avale la fumée', dit: 'pollution −15 %', bonus: { pollution: -0.15 } },
  ordinateur: { icone: '💻', nom: 'Un ordinateur mille fois plus rapide', dit: 'recherche +15 %', bonus: { recherche: 0.15 } },
  beton: { icone: '🧱', nom: 'Un béton qui se répare tout seul', dit: 'production des usines +10 %', bonus: { production: 0.1 } },
};
/** Cette île profite-t-elle de la découverte x ? (chez elle, achetée, offerte, ou tombée dans le domaine public) */
export const profite = (m, ile, x) => x.ile === ile.id || x.offert || x.fin <= m.mois || x.clients.includes(ile.id);
export const course = (m) => m.science?.course || null;
/** La part de la recherche de l'île qui va à la course. */
export const part = (m, ile) => (course(m) ? ile.effort || 0 : 0);
export function ajouterBonus(m, ile, bonus) { for (const x of m.science?.trouves || []) if (profite(m, ile, x)) { const D = DECOUVERTES[x.id]; for (const b in D.bonus) bonus[b] = (bonus[b] || 0) + D.bonus[b]; } }
/** Le blé amélioré : posé avant les valeurs du mois (sinon les récoltes le perdaient juste après un chargement). */
export const champs = (m, ile) => { ile._ble = 1; for (const x of m.science?.trouves || []) if (DECOUVERTES[x.id].champs && profite(m, ile, x)) ile._ble = DECOUVERTES[x.id].champs; };
export function regler(m, ile, e) { if (!course(m)) return 'Aucune course en ce moment'; if (!EFFORTS.some(([x]) => x === e)) return 'Inconnu'; ile.effort = e; return ''; }
const enVente = (m, id) => m.science?.trouves.find(x => x.id === id && !x.offert && x.fin > m.mois);
/** '' si l'île peut acheter le droit d'utiliser la découverte, sinon la raison. */
export function refusLicence(m, ile, id) {
  const x = enVente(m, id); if (!x) return 'Rien à acheter'; if (profite(m, ile, x)) return 'Déjà à vous'; if (embargo(m, ile.id, x.ile) || relation(m, ile.id, x.ile) < -30) return `${m.iles[x.ile].nom} refuse de vous la vendre`;
  return ile.tresor < COURSE.licence * 3 ? 'Pas assez d’argent' : '';
}
export function acheter(m, ile, id) { const r = refusLicence(m, ile, id); if (r) return r; enVente(m, id).clients.push(ile.id); modRel(m, ile.id, enVente(m, id).ile, 2); return ''; }
export function resilier(m, ile, id) { const x = enVente(m, id); if (!x?.clients.includes(ile.id)) return 'Pas de contrat'; x.clients = x.clients.filter(i => i !== ile.id); modRel(m, ile.id, x.ile, -2); return ''; } // (l'amitié gagnée en achetant est rendue : acheter et rendre sans fin n'en donne pas)
/** L'île offre sa découverte à tout l'archipel : plus d'argent, mais des amis partout. */
export function offrir(m, ile, id) { const x = enVente(m, id); if (!x || x.ile !== ile.id) return 'Pas à vous'; x.offert = true; x.clients = []; for (const i of m.iles) if (i !== ile) modRel(m, i.id, ile.id, COURSE.cadeau); noter(m, `${DECOUVERTES[id].icone} ${ile.nom} offre sa découverte à tout l’archipel : « ${DECOUVERTES[id].nom.toLowerCase()} »`, 'bon', m.joueur ?? -1); return ''; }
/** Ce que les découvertes rapportent (ou coûtent) à l'île ce mois-ci. */
export const recette = (m, ile) => (m.science?.trouves || []).reduce((s, x) => s + (x.offert || x.fin <= m.mois ? 0 : COURSE.licence * (x.ile === ile.id ? x.clients.length : x.clients.includes(ile.id) ? -1 : 0)), 0);
/** Le mois de la course, après les îles. Son propre hasard : le reste de la partie n'en est pas décalé. */
export function mois(m) {
  const K = (m.science ??= { course: null, suivante: Math.max(COURSE.premiere, m.mois + 3), trouves: [] }), A = () => alea(m.aleaScience ??= { alea: m.alea }), dire = (t, g) => noter(m, t, g, m.joueur ?? -1), labo = (i) => i._t.recherche * (1 + (i.bonus.recherche || 0));
  for (const x of K.trouves) if (x.fin === m.mois && !x.offert) { x.clients = []; dire(`${DECOUVERTES[x.id].icone} « ${DECOUVERTES[x.id].nom} » : cinq ans ont passé, tout l’archipel peut s’en servir`, 'info'); }
  for (const i of m.iles) if (i.ia) for (const x of K.trouves) if (x.ile !== i.id && !refusLicence(m, i, x.id) && i.tresor > reserve(m, i) + 30 * COURSE.licence && A() < 0.1) acheter(m, i, x.id); else if (x.clients.includes(i.id) && i.tresor < 0) resilier(m, i, x.id);
  if (!K.course) {
    const L = Object.keys(DECOUVERTES).filter(id => !K.trouves.some(x => x.id === id)); if (!L.length || m.mois < K.suivante || !m.iles.some(i => labo(i) >= COURSE.mini)) return;
    const id = L[Math.floor(A() * L.length)]; K.course = { id, debut: m.mois, cible: Math.round(COURSE.mois * Math.max(COURSE.mini, ...m.iles.map(labo))), pts: {} }; for (const i of m.iles) if (i.ia) i.effort = genes(m, i).science > 0.6 ? 1 : genes(m, i).science > 0.35 ? 0.5 : 0.25; else i.effort = 0;
    m.evenements.push({ type: 'course', id }); return dire(`${DECOUVERTES[id].icone} Tous les laboratoires de l’archipel cherchent la même chose : « ${DECOUVERTES[id].nom.toLowerCase()} ». Participez dans l’onglet Recherche`, 'info');
  }
  const c = K.course; for (const i of m.iles) { const p = labo(i) * part(m, i) * (0.8 + 0.4 * A()); if (p) c.pts[i.id] = Math.round(((c.pts[i.id] || 0) + p) * 10) / 10; }
  const g = m.iles.filter(i => (c.pts[i.id] || 0) >= c.cible).sort((a, b) => c.pts[b.id] - c.pts[a.id] || a.id - b.id)[0]; if (!g) return;
  K.course = null; K.suivante = m.mois + COURSE.repos; const D = DECOUVERTES[c.id], toi = g.id === m.joueur; K.trouves.push({ id: c.id, ile: g.id, mois: m.mois, fin: m.mois + COURSE.brevet, offert: false, clients: [] });
  m.evenements.push({ type: 'decouverte', id: c.id, ile: g.id, c: g.quartiers.find(q => q.type === 'campus' && q.etat === 'actif')?.c ?? g.quartiers[0].c });
  dire(toi ? `${D.icone} Vos chercheurs ont trouvé les premiers : « ${D.nom.toLowerCase()} » (${D.dit}). Vendez-la, ou offrez-la à tout l’archipel (onglet Recherche)` : `${D.icone} ${g.nom} a trouvé la première : « ${D.nom.toLowerCase()} » (${D.dit}). Vous pouvez lui acheter le droit de vous en servir`, toi ? 'bon' : 'info');
  if (g.ia) { const G = genes(m, g); if (G.science > 0.6 && G.commerce < 0.6 && A() < 0.5) { offrir(m, g, c.id); penser(m, g, 'Diplomate', 'Une découverte offerte à tout l’archipel'); } }
}
