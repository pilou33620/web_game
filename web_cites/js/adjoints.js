// L'équipe d'adjoints (en haut de l'onglet « Ville », facultative) : qui travaille, la limite de dépenses de l'équipe, ce qu'elle a fait ce mois-ci et ce qu'elle conseille.
// Les règles sont dans graphismes/ville/adjoints.js. L'état de la partie (m, j) est lu dans jeu.js, jamais réaffecté.
import * as Ad from '../graphismes/ville/adjoints.js';
import { $, esc, fmt } from './commun.js';
import { agir, depense, j, m } from './jeu.js';

function adjoints() {
  const A = j.adjoints, qui = A?.qui || [], L = Ad.conseilsAdjoints(m, j), E = Ad.EQUIPE;
  return `<h3>👥 Vos adjoints</h3><div id="adjoints" class="carte"><small>${A ? 'Ils font le travail courant à votre place et vous conseillent pour le reste.' : 'Facultatif : choisissez qui fait le travail courant à votre place. Ils ne démolissent rien et ne touchent ni aux impôts ni aux lois.'}</small>
  ${Object.entries(Ad.ADJOINTS).map(([k, x]) => `<div class="ligne"><span>${x.icone} <b>${x.nom}</b><br><small>${x.desc}</small></span><button data-adjoint="${k}" class="${qui.includes(k) ? 'on' : ''}" aria-pressed="${qui.includes(k)}" aria-label="${x.nom}">${qui.includes(k) ? '✔ Au travail' : 'Confier'}</button></div>`).join('')}
  ${A ? `<div class="ligne"><span>Toute l’équipe : au plus <b>${fmt(A.max)} €</b> par mois<br><small>mis de côté : ${fmt(A.reste)} €</small></span><span><button data-adjoints-max="-1" aria-label="Moins" ${A.max <= E.min ? 'disabled' : ''}>−</button> <button data-adjoints-max="1" aria-label="Plus" ${A.max >= E.max ? 'disabled' : ''}>+</button></span></div>
  <small>${A.fait?.length ? `Ce mois-ci : ${A.fait.map(esc).join(' ; ')}.` : 'Rien à faire ce mois-ci.'}</small>` : ''}</div>
  ${L.map(x => `<div class="carte ligne"><span>${Ad.ADJOINTS[x.cle].icone} <b>Conseil</b> : ${esc(x.texte)}${x.cher ? '<br><small>au-dessus de leur limite</small>' : ''}</span><button data-adjoint-oui="${x.cle}" ${j.tresor < x.cout ? 'disabled title="Pas assez d’argent"' : ''}>Oui, faites-le${x.cout ? ` (${fmt(x.cout)} €)` : ''}</button></div>`).join('')}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.adjoint) { const oui = !j.adjoints?.qui.includes(d.adjoint), n = Ad.ADJOINTS[d.adjoint].nom; agir(() => Ad.engager(j, d.adjoint, oui), oui ? `${n} : votre adjoint s’y met dès le mois prochain` : `${n} : vous reprenez la main`); }
  else if (d.adjointsMax) agir(() => Ad.reglerAdjoints(j, j.adjoints.max + d.adjointsMax * Ad.EQUIPE.pas));
  else if (d.adjointOui) agir(depense(() => Ad.suivreAdjoint(m, j, d.adjointOui), 'Conseil suivi'), 'C’est parti');
});
export { adjoints };
