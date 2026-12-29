// La tempête qu'on prépare, la foudre et ses paratonnerres, les réserves de secours, les champs inondables et l'usine qui veut partir à l'écran
// (graphismes/ville/tempete.js, foudre.js, vivres.js, inondables.js, depart.js) : leurs parties de la fiche, des onglets Secours et Besoins, les pastilles, et ce que la carte en montre.
import * as S from '../graphismes/ville/simulation.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { esc, fmt } from './commun.js';
import { agir, carte, choisirOutil, depense, j, joursAvant, m, sel, voirCase } from './jeu.js';
import { montrerOnglet } from './panneau.js';

const enC = (c) => j.quartiers.find(q => q.c === c), s = (n) => (n > 1 ? 's' : ''), pct = (x) => `${Math.round(x * 100)} %`;
const bascule = (attr, oui, texte) => `<button ${attr} class="${oui ? 'on' : ''}" aria-pressed="${!!oui}">${texte}</button>`;
const choix = (titre, plus, moins, bouton, raison = '') => `<div class="choix"><span><b>${titre}</b><br><small><span class="bon">+ ${plus}</span>${moins ? `<br><span class="mal">− ${moins}</span>` : ''}${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span>${bouton}</div>`;
const compte = (mois) => `<b data-jours="${mois}">${joursAvant(mois)}</b>`; // (jeu.js le fait défiler jour par jour)

// ── La carte ──
/** Ce que le moteur dessine de ces nouveautés, pour toutes les îles. */
export function montrerPrevoyance(e) {
  const Q = m.iles.flatMap(i => i.quartiers.map(q => [i, q])), cases = (f) => Q.filter(([i, q]) => f(q, i)).map(([, q]) => q.c), cote = (q) => carte.cases[q.c].cote && q.etat !== 'ruine' && !TYPES[q.type].mer, prets = (i) => i.abri || i.tempete?.L || [];
  e.prevoyance.set({ reserves: Q.filter(([, q]) => q.type === 'entrepot' && q.etat === 'actif').map(([i, q]) => [q.c, ...Object.entries(S.RESERVES).map(([id, X]) => Math.min(1, S.reserveDe(i, id) / (X.cap * 3)))]),
    inondables: cases(q => q.inondable), noyes: cases(q => q.noye), sacs: cases((q, i) => cote(q) && prets(i).length), rentres: cases((q, i) => q.type === 'port' && prets(i).includes('bateaux')), tempete: cases((q, i) => i.tempete && cote(q)),
    departs: m.iles.flatMap(i => i.depart?.c ?? []), parties: cases(q => q.partie),
    paratonnerres: cases(q => q.paratonnerre && q.etat !== 'ruine'), foudroyes: m.evenements.filter(x => x.type === 'foudre' && x.ligne).map(x => x.c) });
}

// ── La tempête ──
/** Onglet Secours : le temps qui reste, et ce qu'on prépare. */
export function tempeteEcran() {
  if (!m.vie) return ''; const a = S.alerteTempete(m, j), L = j.abri || [];
  if (!a) return j.tempete ? '<h3>🌪️ La tempête est là</h3><div class="carte alerte" id="tempete">Plus aucun bateau ne passe ce mois-ci : ni ferries, ni pêche, ni cargos. La ville vit sur ses réserves.</div>' : '';
  const P = S.preparatifs(m, j); return `<h3>🌪️ Tempête en vue</h3><div class="carte${L.length ? '' : ' alerte'}" id="tempete">Elle frappe dans ${compte(a.mois)}. ${P.length ? `Le temps de faire <b>${S.TEMPETE.max} choses</b> au plus : <b class="${L.length ? 'bon' : 'mal'}">${L.length} faite${s(L.length)}</b>` : '<small>Rien à préparer sur votre île.</small>'}
  ${P.map(id => { const X = S.PREPARER[id], oui = L.includes(id), r = oui ? '' : L.length >= S.TEMPETE.max ? 'Plus le temps : annulez autre chose' : X.cout > j.tresor ? 'Pas assez d’argent' : ''; return `<div class="choix"><span><b>${X.icone} ${esc(X.nom)}</b> <small>· ${esc(X.dit)}</small><br><small>${oui ? '<span class="bon">✔ C’est prêt</span>' : `<span class="mal">Sinon : ${esc(X.sans)}</span>`}${r ? `<br><i>${esc(r)}</i>` : ''}</small></span>${bascule(`data-prevoir="abri" data-id="${id}" ${r ? 'disabled' : ''}`, oui, oui ? 'Annuler' : 'Préparer')}</div>`; }).join('')}</div>`;
}

// ── La foudre ──
const mat = (c) => { const r = S.refusParatonnerre(j, enC(c)); return `<button data-prevoir="mat" data-case="${c}" ${r ? 'disabled' : ''}>⚡ ${fmt(S.FOUDRE.cout)} €</button>`; }, gagnes = (g) => [g.quartiers && `${g.quartiers} quartier${s(g.quartiers)}`, g.lignes && `${g.lignes} case${s(g.lignes)} de ligne électrique`].filter(Boolean).join(' et ');
/** Onglet Secours : ce qui est à l'abri des éclairs, et le meilleur endroit pour un paratonnerre de plus. */
export function foudreEcran() {
  if (!m.vie || m.catastrophes === 'aucune') return ''; const P = S.protectionFoudre(m, j), M = S.meilleurParatonnerre(m, j), F = j.quartiers.filter(q => q.foudroye), n = j.quartiers.filter(q => q.paratonnerre).length, tout = P.abrites >= P.quartiers && P.lignesAbritees >= P.lignes; if (!P.quartiers) return '';
  return `<h3>⚡ Foudre</h3><div class="carte${F.length ? ' alerte' : ''}" id="foudre">${F.length ? `<b class="mal">Ligne coupée par un éclair : ${F.map(q => esc(TYPES[q.type].nom)).join(', ')}, sans courant ce mois-ci.</b><br>` : ''}À l’abri : <b class="${tout ? 'bon' : 'moyen'}">${P.abrites} quartier${s(P.abrites)} sur ${P.quartiers}</b>${P.lignes ? `, <b class="${P.lignesAbritees < P.lignes ? 'moyen' : 'bon'}">${P.lignesAbritees} ligne${s(P.lignesAbritees)} électrique${s(P.lignesAbritees)} sur ${P.lignes}</b>` : ''}${n ? ` <small>(${n} paratonnerre${s(n)})</small>` : ''}
  <br><small>Pendant un orage, un éclair abîme un quartier ou coupe une ligne électrique. Un paratonnerre protège tout à ${S.FOUDRE.rayon} cases (${S.FOUDRE.entretien} €/mois).</small>${M ? `<div class="ligne sec"><small>Meilleure place : <b>${esc(TYPES[enC(M.c).type].nom)}</b>, ${gagnes(M)} de plus à l’abri</small><button data-besoin-voir="${M.c}" aria-label="Voir la place">📍</button>${mat(M.c)}</div>` : ''}</div>`;
}
/** Dans la fiche d'un quartier : son paratonnerre, ou ce qu'il protégerait. */
const ficheFoudre = (q) => { if (m.catastrophes === 'aucune' || (!q.paratonnerre && S.refusParatonnerre({ tresor: Infinity }, q))) return ''; const a = S.abriFoudre(m, j, q.c), g = gagnes(S.gagneFoudre(m, j, q.c)), coupe = q.foudroye ? '<div class="carte alerte">⚡ <b class="mal">La foudre a coupé sa ligne électrique</b> : pas de courant ce mois-ci.</div>' : '';
  return coupe + (q.paratonnerre ? `<div class="carte" id="mat">⚡ <b>Paratonnerre</b> <small>: tout est à l’abri à ${S.FOUDRE.rayon} cases (${S.FOUDRE.entretien} €/mois)</small></div>` : g ? `<div class="carte ligne sec" id="mat"><small>⚡ <b>Paratonnerre</b> : met à l’abri ${g}</small>${mat(q.c)}</div>` : a && a !== q ? '<small>⚡ À l’abri de la foudre.</small>' : ''); };

// ── Les réserves ──
const NIV = [[0, 'Rien'], [0.5, 'La moitié'], [1, 'Plein']];
const stocks = () => Object.entries(S.RESERVES).map(([id, X]) => { const n = S.reserveDe(j, id), cap = S.capaciteReserve(j, id), t = S.tenirReserve(j, id), k = S.consigneReserve(j, id), mot = t === Infinity ? '<b class="bon">rien à craindre</b>' : `tient <b class="${t < 1 ? 'mal' : t < 2 ? 'moyen' : 'bon'}">${t.toLocaleString('fr-FR')} mois</b>`;
  return `<div class="ligne"><span>${X.icone} <b>${X.nom}</b> <small>${fmt(n)} sur ${fmt(cap)}</small></span><small>${mot}</small></div><progress max="${cap || 1}" value="${n}" aria-label="${X.nom}"></progress><div class="puces" role="group" aria-label="${X.nom} : combien garder">${NIV.map(([x, t]) => bascule(`data-prevoir="reserve" data-id="${id}" data-part="${x}"`, k === x, t)).join('')}</div>`; }).join('');
/** Onglet Secours : combien de temps la ville tiendrait sans bateaux. */
export function reservesEcran() {
  if (!m.vie) return ''; const q = j.quartiers.find(q => q.type === 'entrepot'), r = q ? '' : S.verrou(j, 'entrepot') || '';
  return `<h3>🧺 Réserves de secours</h3><div class="carte" id="reserves">${S.coupee(m, j) ? `<b class="mal">Plus rien n’arrive par la mer.</b> ${j.privations ? '<span class="mal">Ce qui manque se paie le double.</span>' : '<span class="bon">La ville puise dans l’entrepôt.</span>'}<br>` : ''}${q ? `${q.etat === 'ruine' ? '<b class="mal">L’entrepôt est en ruine.</b>' : stocks()}<small>Il se remplit peu à peu, au prix du marché.</small>` : `<div class="ligne sec"><span>Pas d’entrepôt<br><small>Une tempête ou un port fermé, et ce qui manque se paie le double.</small></span><button data-prevoir="batir" ${r ? 'disabled' : ''}>🥫 ${fmt(TYPES.entrepot.cout)} €</button></div>${r ? `<small><i>${esc(r)}</i></small>` : ''}`}</div>`;
}

// ── L'usine ──
const usine = () => { const D = j.depart, q = D && enC(D.c); if (!q) return ''; const plaintes = D.raisons.map(k => `${S.RAISONS_DEPART[k].icone} ${esc(S.RAISONS_DEPART[k].nom)}`).join(' · ');
  return `<div class="carte alerte" id="depart"><b>Elle veut s’installer à ${esc(m.iles[D.vers].nom)}</b> : <b class="mal">${fmt(D.emplois)} emplois</b> en jeu. Elle part dans ${compte(D.fin)}.${plaintes ? `<br><small>Ce qui l’agace : ${plaintes}</small>` : ''}
  ${Object.entries(S.REPONSES_DEPART).map(([id, R]) => { const cout = R.cout(q), r = cout > j.tresor ? 'Pas assez d’argent' : ''; return `<div class="choix"><span><b>${R.icone} ${esc(R.nom)}</b>${cout ? ` · ${fmt(cout)} €` : ''}<br><small>${esc(R.dit)}${r ? `<br><i>${r}</i>` : ''}</small></span><button data-prevoir="reponse" data-id="${id}" ${r ? 'disabled' : ''}>${id === 'laisser' ? 'Laisser' : 'Choisir'}</button></div>`; }).join('')}</div>`; };
/** Onglet Besoins : l'usine qui attend une réponse. */
export const departEcran = () => (m.vie && j.depart ? `<h3>🏭 Une usine veut partir</h3>${usine()}<div class="puces"><button data-besoin-voir="${j.depart.c}">📍 Voir l’usine</button></div>` : '');

// ── La fiche ──
export function fichePrevoir(q) {
  return !m.vie || q.etat === 'ruine' ? '' : prevu(q) + ficheFoudre(q);
}
function prevu(q) {
  if (q.type === 'entrepot') return q.etat === 'actif' ? `<h3>🧺 Réserves de secours</h3><div class="carte" id="reserves">${stocks()}<small>Il se remplit peu à peu, au prix du marché.</small></div>` : '';
  if (q.type === 'industrie') {
    if (j.depart?.c === q.c) return `<h3>🏭 Elle veut partir</h3>${usine()}`; if (q.partie) return `<div class="carte" id="partie">🏭 <b>L’usine est partie.</b> <small>Le terrain est à vous : donnez-lui une nouvelle vie, ou démolissez.</small></div>`;
    const L = [q.rabais && `💶 Impôts réduits, encore ${q.rabais} mois`, q.moderne && `🔧 Usine moderne : <span class="bon">production +${pct(S.DEPART.gain - 1)}, deux fois moins de fumée</span>`, q.accueil && `📦 Une usine venue d’ailleurs : <span class="bon">+${fmt(q.accueil)} emplois</span>`].filter(Boolean);
    return L.length ? `<div class="carte" id="depart">${L.join('<br>')}</div>` : '';
  }
  if (q.type !== 'agricole' || !(q.inondable || carte.cases[q.c].bordFleuve)) return '';
  const r = S.refusInondable(m, j, q), V = S.sauvesCrue(m, j, q), I = S.INONDABLE;
  return `<h3>🌾 Laisser le fleuve déborder ici</h3><div class="carte" id="inondable">${q.inondable ? `<div class="ligne"><span><b class="bon">Champ inondable</b><br><small>${V.length ? `À la prochaine crue, il sauve ${Math.min(I.sauves, V.length)} quartier${s(Math.min(I.sauves, V.length))} au bord de l’eau.` : 'Aucun quartier à protéger à moins de quatre cases.'}</small></span><button data-prevoir="inonder">Arrêter</button></div>${q.noye ? `<b class="mal">🌊 Sous l’eau</b> <small>encore ${q.noye} mois : pas de récolte</small>` : q.limon ? `<b class="bon">🌱 Terre enrichie par le fleuve</b> <small>: récoltes +${pct(I.gain - 1)}</small>` : ''}`
    : choix('Champ inondable', V.length ? `la crue noie ce champ au lieu de ${Math.min(I.sauves, V.length)} quartier${s(Math.min(I.sauves, V.length))} ; un an de récoltes +${pct(I.gain - 1)} ensuite` : 'un an de récoltes meilleures après la crue', `${I.noye} mois sans récolte, et ${fmt(I.dedommage * q.niveau)} € aux fermiers`, `<button data-prevoir="inonder" ${r ? 'disabled' : ''}>${fmt(I.cout)} €</button>`, r)}</div>`;
}

// ── Les pastilles, les boutons ──
export const pastillePrevoir = () => { if (!m.vie) return ''; const a = S.alerteTempete(m, j), n = j.abri?.length || 0, P = a ? Math.min(S.TEMPETE.max, S.preparatifs(m, j).length) : 0;
  return (P ? `<button class="pill ${n < P ? 'mal' : 'moyen'}" data-prevoir="secours" title="Onglet 🚨 Secours">🌪️ Préparé : ${n}/${P}</button>` : '') + (j.depart ? `<button class="pill mal" data-prevoir="usine" title="Voir l’usine">🏭 Une usine part dans ${compte(j.depart.fin)}</button>` : ''); };
/** Pourquoi le port de l'une de ces îles est fermé. */
export const portFerme = (...I) => (I.some(i => i.tempete) ? 'plus de bateaux pendant la tempête' : 'port fermé par l’épidémie');
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-prevoir]'); if (!b || !j) return; const a = b.dataset.prevoir, id = b.dataset.id;
  if (a === 'abri') { const oui = !j.abri?.includes(id), f = () => S.preparerTempete(m, j, id, oui); agir(oui ? depense(f, S.PREPARER[id].nom) : f, oui ? `${S.PREPARER[id].nom} : c’est prêt` : ''); }
  else if (a === 'reserve') agir(() => S.reglerReserve(m, j, id, +b.dataset.part)); else if (a === 'batir') choisirOutil('construire', 'entrepot');
  else if (a === 'inonder') { const oui = !enC(sel)?.inondable, f = () => S.inonder(m, j, sel, oui); agir(oui ? depense(f, 'Champ inondable') : f, oui ? 'La prochaine crue ira dans ce champ' : 'Ce champ restera au sec'); }
  else if (a === 'reponse') { if (id !== 'laisser' || confirm('Laisser partir l’usine ? Ses emplois s’en vont, le terrain vous reste.')) { const f = () => S.repondreDepart(m, j, id); agir(id === 'moderniser' ? depense(f, 'Usine modernisée') : f, id === 'laisser' ? 'L’usine s’en va, le terrain est à vous' : 'L’usine reste'); } }
  else if (a === 'mat') agir(depense(() => S.poserParatonnerre(m, j, +b.dataset.case), 'Paratonnerre posé'), 'Le paratonnerre est debout');
  else if (a === 'secours') { montrerOnglet('secours'); document.querySelector('#contenu').scrollTop = 0; } else if (a === 'usine') voirCase(j.depart.c);
});
