// L'arbre des améliorations d'un quartier, en grand : ses niveaux avec leur image, puis ses spécialités (les branches). Ouvert par « 🌳 Améliorations » dans sa fiche,
// où l'on achète, ou au pied de la palette avant de bâtir, où l'on regarde.
import { RES, TECHS, TYPES, VOISINAGE } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, icone, signe } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { j, m, sel } from './jeu.js';
import { impossible } from './quotidien.js';
import { iconeVue, nomVu, typeVu } from './littoral.js';

let vue = null; // { c } : un quartier bâti ; { type } : avant de bâtir
const fen = document.createElement('div'); fen.id = 'arbre'; fen.className = 'ecran'; $('#fiche').after(fen);
/** A-t-il un arbre ? (ni les merveilles, qui ont leur chantier, ni ce que la nature a repris) */
const aArbre = (type) => !TYPES[type].merveille && !TYPES[type].sauvage;
export const boutonArbre = (type, c = '') => (aArbre(type) && (type !== 'centre' || j.stade) ? `<button class="grand" data-arbre="${type}" data-c="${c}">🌳 Améliorations</button>` : '');

const CHAMPS = { logement: '🏠 % logements', emplois: '💼 % emplois', hotel: '🛏️ % lits', attrait: '📸 % d’attrait', loisir: '🎉 % de loisirs', recherche: '🔬 % de recherche', transport: '🚗 % de transport' };
/** Ce que le niveau n (ou l'étape, pour le centre-ville) apporte de plus que celui d'avant. */
function gains(q, n) {
  const a = (k) => (k ? S.valeurs({ type: q.type, niveau: k, specs: [], ...(q.type === 'centre' && { rang: k }) }) : null), v = a(n), u = a(n - 1), L = [], C = S.COURANT;
  for (const k in CHAMPS) { const d = v[k] - (u?.[k] || 0); if (Math.round(d)) L.push(CHAMPS[k].replace('%', signe(d))); }
  for (const [k, mot] of [['prod', 'produits'], ['conso', 'consommés'], ['besoin', 'utilisés']]) for (const r in v[k]) { const d = v[k][r] - (u?.[k][r] || 0); if (Math.round(d)) L.push(`${RES[r].icone} ${signe(d)} ${r === 'dechets' ? (k === 'prod' ? 'traités' : 'à jeter') : mot}`); }
  if (q.type === 'energie') L.push(`🔌 ${signe(C.places[n - 1] - (C.places[n - 2] || 0))} de courant transformé`);
  if (q.type === 'bassin') L.push(n === 1 ? `⛈️ les rues à ${S.PLUIE.bassin.rayon} cases mieux protégées des gros orages` : '⛈️ boit plus d’eau des orages', `💧 ${signe(S.PLUIE.bassin.eau)} par mois de sécheresse`);
  if (q.type === 'campus') L.push(`🎓 ${signe(S.FORMATION.parNiveau)} diplômés par mois`);
  if (q.res) L.push(`${S.MATIERES[q.res].icone} ${signe(S.MATIERES[q.res].rend)} par mois`);
  for (const g in v.voisinage) { const [I, R] = v.voisinage[g], [i, r] = u?.voisinage[g] || [0, 0]; if (I > i || R > r) L.push(`<span class="${VOISINAGE[g].mal ? 'mal' : 'bon'}">${VOISINAGE[g].icone} ${VOISINAGE[g].nom.toLowerCase()} autour</span>`); }
  const e = v.entretien - (u?.entretien || 0); if (Math.round(e)) L.push(`🔧 ${signe(e)} € d’entretien par mois`);
  if (branches(q).length && (n === 2 || (n === 3 && q.type !== 'mine'))) L.push(q.type === 'mine' ? '🌿 une fonderie ou une raffinerie' : `🌿 ${n === 2 ? 'une spécialité' : 'une deuxième spécialité'}`);
  return L;
}
const tech = (id) => id && { ok: j.techs.includes(id), t: `la recherche « ${TECHS.find(x => x.id === id)?.nom} »` };
const etape = (i) => j.stade && i > 1 && { ok: j.stade >= i, t: `${fmt(S.STADES[i - 1].pop)} habitants dans la ville` };
/** Ce qu'il faut pour le niveau n : [{ ok (null : on ne sait pas d'ici), t }]. */
function conditions(q, n) {
  const T = TYPES[q.type], bati = q.c != null; if (q.type === 'centre') return [etape(n)].filter(Boolean);
  if (n === 1) return [etape(S.stadeDe(q.type)), tech(T.tech), T.cote && { ok: null, t: 'au bord de la mer' }, T.mer && { ok: null, t: 'en mer, près de la côte' }, T.fleuve && { ok: null, t: 'au bord d’un fleuve' }, T.fertile && { ok: null, t: 'sur une terre fertile' }].filter(Boolean);
  return [etape(S.STADES.findIndex(s => s.niveau >= Math.min(n, 3)) + 1), tech(T.niveaux?.[n - 1]?.tech), ...(T.genre === 'habitat' && n === 3 ? [{ ok: bati ? !!q._eq?.ecole : null, t: 'une école ici ou à côté' }, { ok: bati ? !!(q._eq?.campus || q._eq?.hopital) : null, t: 'un campus ou un hôpital à 3 cases au plus' }] : []),
    T.croit && { ok: null, t: 'il grandit tout seul quand la ville va bien' }].filter(Boolean);
}
const ETATS = { fait: '✔ Vous l’avez', travaux: '🏗️ En travaux', possible: '● Possible', bloque: '🔒 Pas encore' };
const noeud = ({ etat, img, nom, prix, trop, corps, C = [], bouton = '' }) => `<li class="noeud ${etat}">${imgApercu(img, '', '')}<b>${nom}</b><div class="prix ${trop ? 'mal' : ''}">${prix}</div>${corps}
  ${C.length ? `<ul class="faut">${C.map(c => `<li class="${c.ok ? 'bon' : c.ok === false ? 'mal' : ''}">${c.ok ? '✔' : c.ok === false ? '🔒' : '•'} ${esc(c.t)}</li>`).join('')}</ul>` : ''}<div class="etat">${ETATS[etat]}</div>${bouton}</li>`;
function niveaux(q) {
  const T = TYPES[q.type], centre = q.type === 'centre', bati = q.c != null, N = centre ? S.STADES.length : T.niveaux?.length || 3, ici = !bati ? 0 : centre ? q.rang : q.niveau;
  return Array.from({ length: N }, (_, i) => {
    const n = i + 1, C = conditions(q, n), seul = n > 1 && (T.croit || centre), prix = n === 1 ? T.cout : S.coutAmelioration({ type: q.type, niveau: n - 1 }), fait = n <= ici, manque = C.some(c => c.ok === false);
    const etat = fait ? (n === ici && q.etat === 'chantier' ? 'travaux' : 'fait') : n === ici + 1 && !manque && (!bati || q.etat === 'actif') && (seul || j.tresor >= prix) ? 'possible' : 'bloque';
    if (n === ici + 1 && bati && !seul && q.etat !== 'actif') C.push({ ok: false, t: 'le quartier doit être en service' }); if (q.vide && !fait) C.push({ ok: false, t: 'la mine est vide' });
    return noeud({ etat, img: centre ? apercu('centre', n, [], j.nom, n) : apercu(q.res || q.usine ? typeVu(q) : q.type === 'mine' ? 'mine_charbon' : q.type, n), nom: centre ? `${n}. ${S.STADES[i].nom}` : `Niveau ${n}${T.niveaux?.[i]?.nom ? ` · ${esc(T.niveaux[i].nom)}` : ''}`,
      prix: centre && n > 1 ? `Gratuit, et ${fmt(S.STADES[i].prime)} € de prime` : seul || centre ? 'Gratuit' : `${fmt(prix)} €`, trop: !fait && !seul && j.tresor < prix, corps: `<small>${gains(q, n).map(x => `<span class="gain">${x}</span>`).join(' · ')}</small>`, C: fait ? [] : C,
      bouton: bati && !seul && n === ici + 1 && !q.vide ? `<button data-f="ameliorer" ${etat === 'possible' ? '' : 'disabled'}>⬆️ Améliorer</button>` : '' });
  }).join('');
}
/** Les branches : ses spécialités, et la fonderie d'une mine. */
function branches(q) {
  if (q.usine) return []; const bati = q.c != null, T = q.type, choix = bati ? S.choixSpecialites(m, j, q.c) : specialitesDe(T).filter(s => (m.vie ? !S.centraleAPart(T, s.id) : !s.vie)).map(s => ({ s, cout: s.cout * S.surcoutSpec(m, j, T, s.id) }));
  const L = choix.filter(({ s }) => !impossible(s) || q.specs.includes(s.id)).map(({ s, cout, raison }) => { const a = q.specs.includes(s.id); return { etat: a ? (q.etat === 'chantier' && q.specs.at(-1) === s.id ? 'travaux' : 'fait') : bati && !raison ? 'possible' : 'bloque', img: apercu(T, 3, [s.id]), nom: `${s.icone} ${esc(s.nom)}`, prix: `${fmt(cout)} €${s.entretien ? ` <small>puis ${fmt(s.entretien)} € par mois</small>` : ''}`, trop: !a && j.tresor < cout,
    corps: `<small><span class="bon">+ ${esc(s.plus)}</span><br><span class="mal">− ${esc(s.moins)}</span></small>`, C: a ? [] : bati ? (raison ? [{ ok: false, t: raison }] : []) : [{ ok: null, t: 'niveau 2' }, tech(s.tech), s.bord && { ok: null, t: 'au bord de la mer ou d’un fleuve' }, s.volcan && { ok: null, t: 'au pied d’un volcan' }].filter(Boolean),
    bouton: !bati ? '' : a ? `<button data-f="retirer" data-id="${s.id}">Retirer</button>` : `<button data-f="specialiser" data-id="${s.id}" ${raison ? 'disabled' : ''}>Choisir</button>` }; });
  if (T === 'mine' && m.vie && !q.vide) { const X = S.MATIERES[q.res], G = S.GISEMENT, r = bati ? S.refusFonderie(j, q) : ''; L.push({ etat: q.fonderie ? 'fait' : bati && !r ? 'possible' : 'bloque', img: apercu(`mine_${q.res || 'charbon'}_fonte`, Math.max(2, q.niveau)), nom: `🔥 ${X ? esc(X.atelier) : 'Fonderie ou raffinerie'}`, prix: `${fmt(G.fonderie)} € <small>puis ${fmt(G.entretien)} € par mois</small>`, trop: !q.fonderie && j.tresor < G.fonderie,
    corps: `<small><span class="bon">+ ${X ? `${esc(X.fini.toLowerCase())} : ${X.x.toLocaleString('fr-FR')} fois plus cher à la vente` : 'se vend deux à trois fois plus cher'}</span><br><span class="mal">− du courant et plus de fumée</span></small>`, C: q.fonderie ? [] : bati ? (r ? [{ ok: false, t: r }] : []) : [{ ok: null, t: 'niveau 2' }], bouton: bati && !q.fonderie ? `<button data-sol="fondre" ${r ? 'disabled' : ''}>Bâtir</button>` : '' }); }
  return L;
}
function dessiner() {
  const q = vue.c != null ? j.quartiers.find(x => x.c === vue.c) : { type: vue.type, niveau: 1, specs: [] }; if (!q || q.type !== vue.type) return fermerArbre();
  const T = TYPES[q.type], B = branches(q), haut = fen.firstChild?.scrollTop || 0, places = q.c != null && B.some(b => b.bouton.includes('data-f')) ? S.slots(q) - q.specs.length : 0;
  fen.innerHTML = `<div class="panneau" role="dialog" aria-modal="true" aria-labelledby="arbreTitre"><button class="fermer" data-arbre-fermer aria-label="Fermer">✖</button><h2 id="arbreTitre">🌳 ${q.c != null ? `${iconeVue(q)} ${esc(nomVu(q))}` : `${icone(q.type)} ${esc(T.nom)}`} <small>${q.c != null ? `vous avez ${fmt(j.tresor)} €` : 'avant de bâtir'}</small></h2>
  <ol class="niveaux">${niveaux(q)}</ol>${B.length ? `<h3>🌿 ${q.type === 'mine' ? 'Au niveau 2' : `Spécialités : une au niveau 2, une deuxième au niveau 3${places > 0 ? ` · <span class="bon">${places} place${places > 1 ? 's' : ''} libre${places > 1 ? 's' : ''}</span>` : ''}`}</h3><ul class="branches">${B.map(noeud).join('')}</ul>` : ''}</div>`;
  fen.firstChild.scrollTop = haut;
}
export function fermerArbre() { if (!vue) return; vue = null; fen.classList.remove('on'); fen.innerHTML = ''; }
/** La fiche se redessine (un achat, un mois passé) : la fenêtre ouverte suit. */
export function majArbre() { if (!vue) return; if (!m || !j || (vue.c != null && vue.c !== sel)) return fermerArbre(); const f = document.activeElement, b = fen.contains(f) && [...fen.querySelectorAll('button')].indexOf(f); dessiner(); if (vue && b !== false) (fen.querySelectorAll('button')[b] || fen.querySelector('button')).focus(); }
document.addEventListener('click', (ev) => { const d = ev.target.closest('[data-arbre]')?.dataset; if (!d || !j) return; vue = { type: d.arbre, c: d.c ? Number(d.c) : null }; fen.classList.add('on'); dessiner(); fen.querySelector('button')?.focus(); });
fen.onclick = (ev) => { if (ev.target === fen || ev.target.closest('[data-arbre-fermer]')) fermerArbre(); else if (ev.target.closest('[data-f]')) $('#fiche').onclick(ev); }; // (les achats : les boutons de la fiche)
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && vue) { ev.stopPropagation(); fermerArbre(); } }, true);
