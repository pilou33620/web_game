// Les merveilles (règles : graphismes/ville/merveilles.js) : la palette, la fiche du chantier, l'état de la course, la fête quand une merveille s'achève.
// (Comme fiche.js : l'état de la partie (m, j…) reste dans jeu.js ; il est lu ici par ses exports, jamais réaffecté.)
import { ICONES } from '../graphismes/engine/QuartiersVie.js';
import { ETAPE_ETAT } from '../graphismes/modeles/merveilles_jeu.js';
import { RES, TYPES, TECHS } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { j, m } from './jeu.js';

for (const [k, M] of Object.entries(S.MERVEILLES)) ICONES[k] = M.icone;
/** Un type que l'île peut viser (les merveilles des autres villes ne sont pas montrées). */
export const visible = (k) => (TYPES[k].merveille ? S.possibles(j).includes(k) : k !== 'geothermie' || S.duCratere(m, j, j.quartiers[0].c) < Infinity); // (la géothermie : sur les îles à volcan)
/** L'état du modèle : l'étape du chantier se voit. */
export const etatVu = (q) => (q.etape ? ETAPE_ETAT[q.etape - 1] : 'niveau3');
export const etapeTxt = (q) => `🏗️ étape ${q.etape} sur 4 · ${S.ETAPES[q.etape - 1].nom.toLowerCase()}`;
const qui = (id) => (id === j?.id ? '<b>vous</b>' : esc(m.iles[id].nom));

/** La course d'une merveille unique, en une ligne ('' pour celle d'une ville). */
function courseTxt(type) {
  if (S.MERVEILLES[type].ville) return '';
  const { gagnant, chantiers } = S.course(m, type);
  return gagnant ? `🏁 Achevée par ${qui(gagnant.ile)}` : chantiers.length ? `🏁 ${chantiers.map(c => `${qui(c.ile)} ${Math.round(c.part * 100)} %`).join(' · ')}` : '🏁 Personne n’a commencé';
}
/** La famille « Merveilles » de la palette : celles de l'île, avec leur image. */
export function paletteMerveilles(choisi) {
  let h = '';
  for (const k of S.possibles(j)) {
    const M = S.MERVEILLES[k], T = TYPES[k], mienne = S.merveilleDe(j)?.type === k, tech = T.tech && !j.techs.includes(T.tech), raison = mienne ? 'La vôtre' : S.refusMerveille(m, j, k) || (tech ? `Recherche : ${TECHS.find(x => x.id === T.tech).nom}` : '');
    h += `<button class="outil merveille ${choisi === k ? 'on' : ''}" data-type="${k}" ${raison ? 'disabled' : ''} title="${esc(T.desc)}">${imgApercu(apercu(k), 'mini')}<span>${esc(M.nom)}<small>${esc(raison) || `${fmt(M.prix)} € en 4 étapes`}</small>${courseTxt(k) ? `<small>${courseTxt(k)}</small>` : ''}</span></button>`;
  }
  return h;
}
/** Le pied de palette de la merveille choisie : où la poser, ce qu'elle apporte. */
const OU = (M) => (M.viaduc ? 'À poser sur une rivière, entre deux rives ; les voitures y passent dès qu’une route arrive à chaque bout.' : M.enjambe ? 'À poser sur une rivière, entre deux rives.' : M.cote ? 'À poser sur la côte.'
  : M.eau ? 'À poser au bord de la mer ou d’une rivière.' : M.relief ? 'À poser contre une montagne, loin des lumières de la ville.' : 'À poser à deux cases du centre-ville au plus.');
export const descMerveille = (k) => `${OU(S.MERVEILLES[k])} ${TYPES[k].desc} Première étape : ${fmt(TYPES[k].cout)} €.`;
/** La fiche : les quatre étapes, ce que demande le chantier, le bouton de la suivante ; la course. */
export function ficheMerveille(q, ile) {
  const M = S.MERVEILLES[q.type], moi = ile === j; let h = `<div>✨ ${esc(M.effet[0].toUpperCase() + M.effet.slice(1))}.</div>`;
  if (q.etat === 'actif' && TYPES[q.type].viaduc && !S.viaducRelie(m, q)) h += '<p class="mal">🛣️ Il manque une route à un bout : aucune voiture ne passe. Prolongez la route au pied du viaduc.</p>';
  if (q.etat === 'chantier') {
    const E = S.ETAPES[q.etape - 1], fini = !q.mois;
    h += `<h3>Le chantier <small>${Math.round(S.avancement(q) * 100)} %</small></h3><div class="etapes">${S.ETAPES.map((x, i) => `<div class="${i + 1 < q.etape || (i + 1 === q.etape && fini) ? 'fait' : i + 1 === q.etape ? 'encours' : ''}"><b>${i + 1 < q.etape || (i + 1 === q.etape && fini) ? '✔' : i + 1}</b><span>${x.nom}</span><i style="width:${i + 1 < q.etape ? 100 : i + 1 === q.etape ? 100 - q.mois / S.MOIS_ETAPE * 100 : 0}%"></i></div>`).join('')}</div>`;
    if (!fini) h += q._manque?.length ? `<div class="mal">⏸️ Le chantier attend : il manque ${esc(S.manqueTxt(q))}.</div>` : `<div>Encore ${q.mois} mois · consomme ${E.elec} ${RES.elec.icone} et ${E.biens} ${RES.biens.icone} par mois</div>`;
    if (q.etape < 4) { const X = S.ETAPES[q.etape], cout = S.coutEtape(q.type, q.etape + 1), raison = S.peutPoursuivre(ile, q);
      h += `<div>Étape suivante : <b>${X.nom}</b> · ${fmt(cout)} € · ${X.elec} ${RES.elec.icone} et ${X.biens} ${RES.biens.icone} par mois</div>`;
      if (moi) h += `<button class="grand" data-f="poursuivre" ${raison ? 'disabled' : ''}>🏗️ ${raison && fini ? esc(raison) : `Lancer l’étape ${q.etape + 1}`} (${fmt(cout)} €)</button>`; }
  }
  if (courseTxt(q.type) && q.etat === 'chantier') h += `<h3>La course <small>la première île qui finit la garde</small></h3><div>${courseTxt(q.type)}</div><small>Les autres récupèrent la moitié de leur argent.</small>`;
  return h;
}
/** Les merveilles achevées ce mois-ci : [{ type, ile, c }]. */
export const acheveesCeMois = () => (m.merveilles || []).filter(f => f.mois === m.mois);
