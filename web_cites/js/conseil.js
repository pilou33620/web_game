// Le climat et le conseil de l'archipel à l'écran (graphismes/ville/climat.js, conseil.js) : deux cartes de l'onglet Archipel et la pastille du vote.
// L'état de la partie (m, j) est lu dans jeu.js, jamais réaffecté.
import { mer } from './littoral.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, dateTxt, esc, fmt } from './commun.js';
import { agir, j, m, relationTxt } from './jeu.js';
import { montrerOnglet } from './panneau.js';

const deg = (x) => `${x >= 0.05 ? '+' : ''}${x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C`;
function climat() {
  const B = S.bilanClimat(m), monte = B.vers - B.deg, P = [...B.parts].sort((a, b) => b.part - a.part), moi = P.findIndex(p => p.ile === j.id), L = P.slice(0, 3).concat(moi > 2 ? [P[moi]] : []), max = P[0]?.part || 1;
  return `<h3>🌡️ Le climat de l’archipel</h3><div class="carte"><div class="ligne"><b class="${B.deg >= 2 ? 'mal' : B.deg >= 1 ? 'moyen' : 'bon'}" style="font-size:20px">${deg(B.deg)}</b><span>${monte > 0.1 ? `<span class="mal">↗ vers ${deg(B.vers)}</span>` : monte < -0.1 ? `<span class="bon">↘ vers ${deg(B.vers)}</span>` : '→ stable'}</span></div>
  <progress class="therm" max="${S.CLIMAT.max}" value="${B.deg}" aria-label="Réchauffement"></progress>
  <small>Canicules, tempêtes et crues : <b class="${B.frequence > 1.05 ? 'mal' : 'bon'}">×${B.frequence.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}</b>. Le CO₂ de toutes les îles réchauffe l’archipel : solaire, éolien, trams et forêts le calment.</small>
  ${L.map(p => `<div class="part"><span>${p.ile === j.id ? '<b>Vous</b>' : esc(m.iles[p.ile].nom)}</span><i><u style="width:${Math.round(100 * p.part / max)}%"></u></i><b>${Math.round(p.part * 100)} %</b></div>`).join('')}</div>`;
}
const motAvis = (a) => (a >= 12 ? '<span class="bon">pour</span>' : a <= -12 ? '<span class="mal">contre</span>' : '<span class="moyen">hésite</span>');
function conseil() {
  const K = m.conseil; if (!K) return ''; const V = K.vote, R = V && S.REGLES[V.id], vote = V?.voix[j.id], enCours = Object.entries(K.regles), P = K.passes[0]; let h = '<h3>🏛️ Le conseil de l’archipel</h3>';
  if (V) {
    const I = m.iles.filter(i => i.ia).map(i => ({ i, a: V.gagnees.includes(i.id) ? vote * 99 : S.avis(m, i) })), pour = I.filter(x => x.a >= 0).length + (vote > 0), contre = I.filter(x => x.a < 0).length + (vote < 0);
    h += `<div class="carte" id="vote"><b>${R.icone} ${esc(R.nom)}</b> <small>vote dans ${V.fin - m.mois} mois</small><p>${esc(R.desc)}</p>
    <div class="balance" role="img" aria-label="${pour} pour, ${contre} contre"><i style="flex:${pour}">👍 ${pour}</i><i style="flex:${contre}">👎 ${contre}</i></div>
    <div class="reponses"><button data-vote="1" class="${vote > 0 ? 'on' : ''}">👍 Pour</button><button data-vote="-1" class="${vote < 0 ? 'on' : ''}">👎 Contre</button></div>
    ${I.sort((x, y) => y.a - x.a).map(({ i, a }) => { const r = S.peutConvaincre(m, i.id), ok = vote && !r && (a >= 0) !== (vote > 0); return `<div class="ligne voix"><span>${esc(i.nom)} <small>${relationTxt(i)}</small></span>${V.gagnees.includes(i.id) ? '<b class="bon">vous suit 🤝</b>' : ok ? `<button data-convaincre="${i.id}" title="Relations −${S.CONSEIL.faveur}">🤝 Convaincre</button>` : motAvis(a)}</div>`; }).join('')}
    <small>${vote ? `Vous pouvez convaincre ${S.CONSEIL.convaincre} îles amies (relations de ${S.CONSEIL.amie} au moins, −${S.CONSEIL.faveur} chacune).` : 'Votez, puis convainquez une île amie de vous suivre.'}</small></div>`;
  }
  h += enCours.map(([id, fin]) => `<div class="carte"><b>${S.REGLES[id].icone} ${esc(S.REGLES[id].nom)}</b> <small>en vigueur jusqu’en ${dateTxt(fin)}</small><br><small>${esc(S.REGLES[id].desc)}</small></div>`).join('');
  if (K.regles.entraide) h += `<small>Caisse d’entraide : <b>${fmt(K.caisse)} €</b></small>`;
  if (P) h += `<small>Dernier vote : « ${esc(S.REGLES[P.id].nom)} » ${P.ok ? 'adoptée' : 'rejetée'}, ${P.pour} contre ${P.contre}.</small>`;
  return h + (!V && !P ? '<div class="carte"><small>Une fois par an, les îles votent une règle commune : taxe sur le charbon, sanctuaires, entraide… Le premier débat s’ouvre au bout d’un an et demi.</small></div>' : '');
}
export const archipelVivant = () => (m.vie ? climat() + mer() + conseil() : '');
export const pastilleVote = () => { const V = m.conseil?.vote; return V && !V.voix[j.id] ? `<button class="pill moyen" id="pVote" title="Onglet 🗺️ Archipel">🏛️ Votez : ${esc(S.REGLES[V.id].nom)} · ${V.fin - m.mois} mois</button>` : ''; };
$('#pAlertes').addEventListener('click', (ev) => { if (ev.target.closest('#pVote')) { montrerOnglet('archipel'); $('#vote')?.scrollIntoView({ block: 'start' }); } });
$('#contenu').addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.vote) agir(() => S.voterRegle(m, Number(d.vote)), Number(d.vote) > 0 ? 'Vous voterez pour' : 'Vous voterez contre');
  else if (d.convaincre) agir(() => S.convaincre(m, Number(d.convaincre)), `${m.iles[d.convaincre].nom} votera comme vous`);
});
