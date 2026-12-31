// Les gros orages à l'écran (graphismes/ville/pluie.js, arbres.js) : l'onglet Secours (l'orage annoncé, les rues à nettoyer, les quartiers les plus menacés, les égouts, l'eau gardée),
// la citerne et la boue dans la fiche d'un quartier, l'âge de ses arbres, et ce que la carte en montre.
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt, icone } from './commun.js';
import { agir, depense, j, joursAvant, m } from './jeu.js';
import { nomQuartier } from './transports.js';

const enC = (c) => j.quartiers.find(q => q.c === c), s = (n) => (n > 1 ? 's' : ''), pct = (x) => `${Math.round(x * 100)}\u00a0%`, note = (r) => (r < 0.25 ? 'bon' : r < 0.5 ? 'moyen' : 'mal');
const voir = (c) => `<button data-besoin-voir="${c}" aria-label="Voir le quartier">📍</button>`;
const actif = () => m.vie && m.catastrophes !== 'aucune';

/** Ce que le moteur dessine : l'eau, la boue qui reste, les équipes au travail, les citernes ; et les arbres qui grandissent (ceux des rues : l'âge moyen de l'île). */
export function montrerPluie(e) {
  const Q = m.iles.flatMap(i => i.quartiers), cases = (f) => Q.filter(f).map(q => q.c), G = e.grid.cells;
  e.orages.set({ noyes: cases(q => q.trempe), boue: Q.filter(q => q.boue && !q.trempe).map(q => [q.c, q.boue / S.PLUIE.boue]), equipes: m.iles.flatMap(i => S.quartiersSales(m, i).slice(0, S.equipesBoue(i)).map(q => q.c)), citernes: cases(q => q.citerne && q.etat !== 'ruine') });
  for (const i of m.iles) { let n = 0, t = 0; for (const q of i.quartiers) { const x = m.vie ? S.tailleArbres(q) : undefined; e.modeles.grandir(G[q.c], x); n++; t += x || 0; } const r = m.vie ? Math.round(t / (n || 1) * 4) / 4 : undefined; for (const c of i.routes) G[c].arbres = r; }
}

// ── L'onglet Secours ──
const boutonCiterne = (q) => `<button data-pluie="citerne" data-case="${q.c}" ${S.refusCiterne(j, q) ? 'disabled' : ''}>${S.PLUIE.citerne.icone} ${fmt(S.coutCiterne(q))} €</button>`;
const boutonEquipe = (q) => `<button data-pluie="equipe" data-case="${q.c}" ${q.boue <= 1 || j.tresor < S.PLUIE.equipe ? 'disabled' : ''}>🚛 ${fmt(S.PLUIE.equipe)} €</button>`;
/** Les mois qu'il reste avant que le quartier soit propre (k : son rang dans la file des équipes). */
const reste = (q, k) => (k >= 0 && k < S.equipesBoue(j) ? Math.ceil(q.boue / 2) : q.boue);
function nettoyage() {
  const L = S.quartiersSales(m, j), E = j.quartiers.filter(q => q.trempe), choisi = S.NETTOYER[j.nettoyer] ? j.nettoyer : 'secours'; if (!L.length && !E.length) return '';
  return `<div class="carte alerte" id="boue">${E.length ? `<b class="mal">🌊 ${E.length} quartier${s(E.length)} sous l’eau ce mois-ci.</b> <small>Elle s’en va le mois prochain, la boue reste.</small><br>` : ''}${L.length ? `<b class="mal">🧹 ${L.length} quartier${s(L.length)} à nettoyer</b> <small>· ${S.equipesBoue(j)} équipe${s(S.equipesBoue(j))} au travail. Où vont-elles d’abord ?</small>` : '<small>Vos équipes nettoieront ensuite. Où iront-elles d’abord ?</small>'}
  <div class="puces" role="group" aria-label="Où nettoyer d’abord">${Object.entries(S.NETTOYER).map(([id, D]) => `<button data-pluie="ordre" data-id="${id}" class="${id === choisi ? 'on' : ''}" aria-pressed="${id === choisi}">${D.icone} ${D.nom}</button>`).join('')}</div>
  ${L.slice(0, 5).map((q, k) => `<div class="ligne sec"><small>${icone(q.type)} ${esc(nomQuartier(q.c))} : ${q.boue <= 1 ? '<b class="bon">propre le mois prochain</b>' : `encore\u00a0${reste(q, k)}\u00a0mois`}</small>${voir(q.c)}${boutonEquipe(q)}</div>`).join('')}${L.length > 5 ? `<small>et ${L.length - 5} autre${s(L.length - 5)}. </small>` : ''}${L.length ? '<small>Une équipe payée finit le quartier dans le mois.</small>' : ''}</div>`;
}
/** L'orage : ce qui presse (presse : la boue, l'orage annoncé) en haut de l'onglet ; le reste plus bas. */
export function orageEcran(presse) {
  if (!m.vie) return ''; const boue = nettoyage(), a = S.alerteOrage(m, j), urgent = !!(boue || a); if (presse !== urgent || (!boue && !actif())) return '';
  const L = actif() ? S.menacesOrage(m, j) : [], C = S.egoutsCures(m, j), cout = S.coutCurage(j), eau = S.reservePluie(j), sat = S.enOrbite?.(m, j, 'meteo'), sauf = L.filter(x => x.r < 0.25).length;
  return `<h3>⛈️ Gros orages</h3>${a ? `<div class="carte alerte" id="orageVu"><b>⛈️ Gros orage attendu dans <span data-jours="${a.mois}">${joursAvant(a.mois)}</span>.</b> <small>Il est encore temps : égouts, citernes, bassin.</small></div>` : ''}${boue}
  ${L.length ? `<div class="carte" id="orage">Bien protégés : <b class="${sauf === L.length ? 'bon' : sauf * 2 >= L.length ? 'moyen' : 'mal'}">${sauf} quartier${s(sauf)} sur ${L.length}</b><br><small>Trop de pluie d’un coup, et l’eau envahit les rues : dégâts, puis boue et débris. ${sat ? 'Votre satellite météo prévient toujours un mois avant.' : 'Annoncé un mois avant, une fois sur deux ; toujours, avec un satellite météo.'}</small>
  ${L.filter(x => !x.q.citerne && x.r >= 0.25).slice(0, 3).map(({ q, r }) => `<div class="ligne sec"><small>${icone(q.type)} ${esc(nomQuartier(q.c))} : risque <b class="${note(r)}">${pct(r)}</b></small>${voir(q.c)}${boutonCiterne(q)}</div>`).join('')}
  <div class="ligne sec"><span>🕳️ <b>Égouts</b> <small>: ${C ? `<b class="bon">✔ entretenus</b>, encore ${j.curage - m.mois} mois` : `risque −${Math.round(S.PLUIE.curage.abri * 100)} % partout, pendant un an`}</small></span>${C && j.curage > m.mois + 1 ? '' : `<button data-pluie="egouts" ${j.tresor < cout ? 'disabled' : ''}>${fmt(cout)} €</button>`}</div>
  <div class="ligne"><span>💧 <b>Eau de pluie gardée</b> <small>: ${eau ? `${pct(j.pluie || 0)} · ${fmt(eau)} 💧 par mois de sécheresse` : 'rien. Une citerne ou un grand bassin en garde pour l’été.'}</small></span></div>${eau ? `<progress max="1" value="${j.pluie || 0}" aria-label="Eau de pluie gardée"></progress>` : ''}</div>` : ''}`;
}

// ── La fiche ──
/** L'eau, la boue, la citerne et les arbres d'un quartier ; pour un grand bassin, ce qu'il protège. */
export function fichePluie(q) {
  if (!m.vie || q.etat === 'ruine') return ''; const P = S.PLUIE, t = S.tailleArbres(q), ans = Math.floor((q.arbres || 0) / 12); let h = '';
  if (q.trempe) h += '<div class="carte alerte" id="trempe">🌊 <b class="mal">Les rues sont sous l’eau</b> <small>ce mois-ci : presque tout s’arrête. Ensuite, il faudra enlever la boue.</small></div>';
  else if (q.boue) h += `<div class="carte alerte ligne" id="trempe"><span>🧹 <b class="mal">Boue et débris</b><br><small>${q.boue <= 1 ? 'Propre le mois prochain.' : `Encore ${reste(q, S.quartiersSales(m, j).indexOf(q))} mois. Une équipe payée finit dans le mois.`}</small></span>${q.boue > 1 ? boutonEquipe(q) : ''}</div>`;
  if (q.type === 'bassin') { const N = S.menacesOrage(m, j).filter(x => S.bassinDe(m, j, x.q.c)).length; h += `<div class="carte" id="bassin">🦆 <b>Il boit l’eau des orages</b> à ${P.bassin.rayon} cases : <b class="bon">${N} quartier${s(N)} protégé${s(N)}</b>, risque −${Math.round((P.bassin.abri + P.bassin.niveau * (Math.min(3, q.niveau) - 1)) * 100)} %<br><small>L’été, il donne ${fmt(P.bassin.eau * q.niveau)} 💧 par mois de sécheresse s’il est plein (${pct(j.pluie || 0)}).</small></div>`; }
  else if (actif()) { const r = S.risqueOrage(m, j, q), non = S.refusCiterne({ tresor: Infinity }, q), b = S.bassinDe(m, j, q.c); if (r) h += q.citerne ? `<div class="carte" id="citerne">${P.citerne.icone} <b>Citerne</b> <small>: risque d’inondation <b class="${note(r)}">${pct(r)}</b> pendant un gros orage, ${fmt(P.citerne.eau * Math.min(3, q.niveau))} 💧 gardés pour l’été (${P.citerne.entretien} €/mois)</small></div>`
    : `<div class="carte ligne sec" id="citerne"><small>⛈️ Risque d’inondation pendant un gros orage : <b class="${note(r)}">${pct(r)}</b>${b ? ' <span class="bon">(un bassin aide)</span>' : ''}${non ? '' : `<span class="offre"><br>${P.citerne.icone} <b>Citerne</b> : −${Math.round(P.citerne.abri * 100)} %, et de l’eau pour l’été</span>`}</small>${non ? '' : boutonCiterne(q)}</div>`; }
  if (q.etat === 'actif') h += `<small id="arbres">🌳 Arbres : <b>${t >= 1 ? 'de grands arbres' : ans < 1 ? 'jeunes plants' : `${ans} an${s(ans)}`}</b>${t < 1 ? `, grands dans ${Math.ceil(S.ARBRES.grand / 12 - ans)} ans` : ''}. Plus ils sont grands, plus il fait frais et plus on vient.</small>`;
  return h;
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-pluie]'); if (!b || !j) return; const a = b.dataset.pluie, c = +b.dataset.case;
  if (a === 'citerne') agir(depense(() => S.poserCiterne(m, j, c), 'Citerne d’eau de pluie'), 'La citerne est posée');
  else if (a === 'egouts') agir(depense(() => S.curerEgouts(m, j), 'Entretien des égouts'), 'Les égouts sont propres pour un an');
  else if (a === 'equipe') agir(depense(() => S.nettoyerBoue(m, j, c), 'Équipe de nettoyage'), 'L’équipe arrive : ce sera propre le mois prochain'); else if (a === 'ordre') agir(() => S.reglerNettoyage(m, j, b.dataset.id));
});
