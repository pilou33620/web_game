// Le grand froid, l'air pollué, les restes qui servent aux voisins et la course aux découvertes à l'écran
// (graphismes/ville/froid.js, smog.js, boucles.js, decouvertes.js) : leurs parties de la fiche, de l'onglet Besoins et de l'onglet Recherche.
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt, icone } from './commun.js';
import { agir, depense, j, m, sel } from './jeu.js';
import { nomQuartier } from './transports.js';

const enC = (c) => j.quartiers.find(q => q.c === c), pct = (x) => `${Math.round(x * 100)} %`, s = (n) => (n > 1 ? 's' : '');
const choix = (titre, plus, moins, bouton, raison = '') => `<div class="choix"><span><b>${titre}</b><br><small><span class="bon">+ ${plus}</span>${moins ? `<br><span class="mal">− ${moins}</span>` : ''}${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span>${bouton}</div>`;
const bascule = (attr, oui, texte) => `<button ${attr} class="${oui ? 'on' : ''}" aria-pressed="${!!oui}">${texte}</button>`;

/** La fiche d'un de ses quartiers : la neige devant sa porte, et ce que ses restes peuvent donner aux voisins. */
export function ficheHiver(q) {
  if (!m.vie || q.etat === 'ruine') return ''; const id = S.boucleDe(q), B = S.BOUCLES[id]; let h = '';
  if (q.enneige || (q.sel && S.gele(m))) h += `<div class="carte ligne${q.enneige ? ' alerte' : ''}" id="neige"><span>❄️ <b>${q.enneige ? 'Rues bloquées par la neige' : 'Déneigé en premier'}</b><br><small>${q.enneige ? 'Moins de travail et de clients, et les secours passent mal.' : 'Un chasse-neige passe ici d’abord ; un autre quartier attend.'}</small></span>${bascule('data-hiver="sel"', q.sel, q.sel ? 'Comme les autres' : '🚜 En premier')}</div>`;
  if (B && q.etat !== 'chantier' && !q.partie) {
    const L = S.servisBoucle(m, j, q), r = S.refusBoucle(m, j, q), vers = B.vers ? (L.length ? `${L.length} quartier${s(L.length)} servi${s(L.length)} : ${[...new Set(L.map(x => icone(x.type)))].join(' ')}` : '') : `+${fmt(S.BOUCLE.gaz * q.niveau)} ⚡ et ${fmt(S.BOUCLE.dechets * q.niveau)} déchets de moins par mois`;
    h += `<h3>♻️ Rien ne se perd</h3><div class="carte" id="boucle">${q.boucle ? `<div class="ligne"><span><b class="bon">${B.icone} ${esc(B.nom)}</b><br><small>${vers || 'personne à servir pour l’instant'}</small></span><button data-hiver="fermer">Enlever</button></div>` : choix(`${B.icone} ${esc(B.nom)}`, vers || esc(B.dit), `${S.BOUCLE.entretien} € par mois`, `<button data-hiver="boucle" ${r ? 'disabled' : ''}>${fmt(B.cout)} €</button>`, r) + `<small>${esc(B.dit)}</small>`}</div>`;
  }
  return h;
}
/** Onglet Besoins : par où passent les chasse-neige, ce qu'on arrête quand l'air est irrespirable. */
export function hiver() {
  if (!m.vie) return ''; let h = '';
  if (S.gele(m)) {
    const N = j.quartiers.filter(q => q.enneige), choisi = S.DENEIGER[j.deneiger] ? j.deneiger : 'secours';
    h += `<h3>❄️ Grand froid</h3><div class="carte${N.length ? ' alerte' : ''}" id="froid">${N.length ? `<b class="mal">${N.length} quartier${s(N.length)} sous la neige</b>` : '<b class="bon">Toutes les rues sont libres</b>'} <small>· ${S.equipesNeige(j)} chasse-neige. Où passent-ils d’abord ?</small><div class="puces">${Object.entries(S.DENEIGER).map(([id, D]) => bascule(`data-hiver="ordre" data-id="${id}"`, id === choisi, `${D.icone} ${D.nom}`)).join('')}</div>
    ${N.length ? `<div class="puces">${N.slice(0, 5).map(q => `<button data-besoin-voir="${q.c}">📍 ${esc(nomQuartier(q.c))}</button>`).join('')}${N.length > 5 ? `<small>et ${N.length - 5} autres</small>` : ''}</div>` : ''}${choix('🚜 Un chasse-neige de plus', 'un quartier et ses voisins dégagés à chaque neige', `${S.FROID.entretien} € par mois`, `<button data-hiver="engin" ${j.tresor < S.FROID.cout || (j.engins || 0) >= S.FROID.max ? 'disabled' : ''}>${fmt(S.FROID.cout)} €</button>`)}</div>`;
  }
  if (j.smog) {
    const f = j._fumee || 0, mot = f < 1 ? ['bon', 'L’air redevient respirable'] : f < 3 ? ['moyen', 'On tousse dans les rues'] : ['mal', 'L’air est irrespirable'];
    h += `<h3>🌫️ Air pollué</h3><div class="carte${f >= 1 ? ' alerte' : ''}" id="smog"><b class="${mot[0]}">${mot[1]}</b> <small>· sans vent, la fumée reste. Qu’arrête-t-on ce mois-ci ?</small><progress max="${S.SMOG.max}" value="${f}" aria-label="Fumée sur la ville"></progress>
    ${Object.entries(S.FREINS).map(([id, F]) => { const oui = !!j.freins?.includes(id), n = j.quartiers.filter(q => q.etat === 'actif' && F.qui(q)).length; return choix(`${F.icone} ${esc(F.nom)}`, id === 'voitures' ? 'un quart de fumée en moins' : `${n} quartier${s(n)} qui ne fume${n > 1 ? 'nt' : ''} plus`, esc(F.dit), bascule(`data-hiver="frein" data-id="${id}" ${n ? '' : 'disabled'}`, oui, oui ? 'Rallumer' : 'Arrêter')); }).join('')}
    <small>Tout redémarre le mois prochain.</small></div>`;
  }
  return h;
}
/** Onglet Recherche : la course en cours, puis les découvertes des îles. */
export function courseEcran() {
  if (!m.vie || !m.science) return ''; const K = S.courseScience(m), D = S.DECOUVERTES; let h = '';
  if (K) {
    const X = D[K.id], P = m.iles.map(i => [i, K.pts[i.id] || 0]).filter(([i, p]) => p || i === j).sort((a, b) => b[1] - a[1]), T = P.slice(0, 4); if (!T.some(([i]) => i === j)) T[3] = P.find(([i]) => i === j);
    h += `<h3>🧪 La course aux découvertes</h3><div class="carte" id="course"><b>${X.icone} ${esc(X.nom)}</b> <small>· ${esc(X.dit)}. La première île qui trouve la vend aux autres pendant 5 ans.</small>
    ${T.map(([i, p]) => `<div class="ligne"><small${i === j ? ' class="bon"' : ''}>${i === j ? '👉 Vous' : esc(i.nom)}</small><progress max="${K.cible}" value="${p}" aria-label="${esc(i.nom)}"></progress><small>${pct(Math.min(1, p / K.cible))}</small></div>`).join('')}
    <small>La part de vos laboratoires qui y travaille :</small><div class="puces">${S.EFFORTS.map(([x, t]) => bascule(`data-hiver="effort" data-id="${x}"`, (j.effort || 0) === x, t)).join('')}</div>${j._t.recherche ? '' : '<small class="mal">Il vous faut un campus pour participer.</small>'}</div>`;
  }
  const L = m.science.trouves.filter(x => !x.offert && x.fin > m.mois);
  if (L.length) h += `<h3>💡 Découvertes à vendre</h3>${L.map(x => { const X = D[x.id], ans = Math.ceil((x.fin - m.mois) / 12), toi = x.ile === j.id, prise = x.clients.includes(j.id), r = S.refusLicence(m, j, x.id);
    return `<div class="carte" data-decouverte="${x.id}"><b>${X.icone} ${esc(X.nom)}</b><br><small>${esc(X.dit)} · ${toi ? 'à vous' : `à ${esc(m.iles[x.ile].nom)}`}, encore ${ans} an${s(ans)}</small>${toi ? `<div class="ligne"><span>${x.clients.length} île${s(x.clients.length)} cliente${s(x.clients.length)} : <b class="bon">+${fmt(x.clients.length * S.COURSE.licence)} €</b> par mois</span><button data-hiver="offrir" data-id="${x.id}" title="Plus d’argent, mais toutes les îles vous aiment davantage">🎁 L’offrir à tous</button></div>` : `<div class="ligne"><small>${prise ? 'Vous vous en servez.' : r && r !== 'Pas assez d’argent' ? esc(r) : `${fmt(S.COURSE.licence)} € par mois`}</small>${prise ? `<button data-hiver="rendre" data-id="${x.id}">Arrêter</button>` : `<button data-hiver="licence" data-id="${x.id}" ${r ? 'disabled' : ''}>S’en servir</button>`}</div>`}</div>`; }).join('')}`;
  const pour = m.science.trouves.filter(x => x.offert || x.fin <= m.mois); if (pour.length) h += `<h3>🎁 À tout l’archipel</h3><div class="carte"><small>${pour.map(x => `${D[x.id].icone} ${esc(D[x.id].nom)} (${esc(D[x.id].dit)})`).join('<br>')}</small></div>`;
  return h;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-hiver]'); if (!b) return; const a = b.dataset.hiver, id = b.dataset.id, q = enC(sel);
  if (a === 'ordre') agir(() => S.reglerNeige(m, j, id)); else if (a === 'engin') agir(depense(() => S.acheterEngin(m, j), 'Chasse-neige'), 'Un chasse-neige de plus dans les rues');
  else if (a === 'frein') agir(() => S.freiner(m, j, id, !j.freins?.includes(id))); else if (a === 'effort') agir(() => S.reglerEffort(m, j, +id));
  else if (a === 'licence') agir(() => S.acheterLicence(m, j, id), 'La découverte est à vous aussi'); else if (a === 'rendre') agir(() => S.rendreLicence(m, j, id));
  else if (a === 'offrir') { if (confirm('Offrir votre découverte à tout l’archipel ? Elle ne rapportera plus d’argent, mais les îles vous aimeront davantage.')) agir(() => S.offrirDecouverte(m, j, id), 'Tout l’archipel vous remercie'); }
  else if (!q) return; else if (a === 'sel') agir(() => S.deneiger(m, j, sel, !q.sel)); else if (a === 'boucle') agir(depense(() => S.ouvrirBoucle(m, j, sel), 'Travaux'), S.boucleDe(q) === 'eau' ? 'Le canal est creusé' : 'Les tuyaux sont enterrés'); else if (a === 'fermer') agir(() => S.fermerBoucle(m, j, sel), 'Les tuyaux sont enlevés');
});
