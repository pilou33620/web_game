// Les lignes aériennes à l'écran (graphismes/ville/vols.js) : la fiche de l'aéroport, l'onglet Commerce, et les avions que le moteur fait voler.
import * as S from '../graphismes/ville/simulation.js';
import { esc, fmt } from './commun.js';
import { agir, depense, j, m } from './jeu.js';

const V = S.VOLS, AVIONS = 12, aeroport = (i) => i.quartiers.find(q => q.type === 'aerodrome' && q.etat === 'actif'); // (avions à l'image, au plus : les vôtres d'abord)
/** Les avions en vol ce mois-ci, pour e.avions. */
export function avionsVus() {
  const L = m.iles.flatMap(i => (i.vols || []).filter(v => !S.auSol(m, i, v)).map(v => [i, m.iles[v.vers], v])), miens = ([a, b]) => (a === j || b === j ? 0 : 1);
  return L.sort((x, y) => miens(x) - miens(y)).slice(0, AVIONS).map(([a, b, v]) => { const p = aeroport(b); return [aeroport(a).c, (p || b.quartiers[0]).c, { genre: v.genre, piste: !!p }]; });
}
/** La liste des vols et ceux qu'on peut ouvrir ('' sans la vie des quartiers). */
export function lignesAeriennes() {
  if (!m.vie) return ''; const A = aeroport(j), L = j.vols || [], max = S.volsMax(j), mois = V.vacances.mois, S0 = 'd’avril à septembre';
  const ouvert = (v) => { const r = S.auSol(m, j, v), n = V[v.genre].recette ? S.recetteVol(m, j, v) : 0; return `<div class="carte ligne"><span>${V[v.genre].icone} <b>${esc(m.iles[v.vers].nom)}</b> <small>· ${V[v.genre].nom.toLowerCase()}</small><br><small>${r ? `<span class="${r === 'hors saison' ? 'moyen' : 'mal'}">au sol : ${esc(r)}${r === 'hors saison' ? `, reprise en avril` : ''}</span>` : `<span class="bon">en vol${n ? ` · +${fmt(n)} €/mois` : ` · ${V.vacances.envie} fois plus de touristes`}</span>`} · entretien ${V[v.genre].entretien} €/mois</small></span><button data-vol-fermer="${v.vers}">Fermer</button></div>`; };
  let h = `<h3>✈️ Lignes aériennes${max ? ` (${L.length} sur ${max})` : ''}</h3>`; if (!A && !L.length) return h + '<small>Bâtissez un aéroport : il ouvre des vols vers les îles de votre choix.</small>';
  h += L.map(ouvert).join(''); if (L.length >= max) return h + (A ? `<small>${max < 6 ? 'Pour en ouvrir d’autres, améliorez l’aéroport : deux lignes de plus par niveau.' : 'Votre aéroport est complet.'}</small>` : '');
  h += `<small>${V.vacances.icone} <b>Vacances</b> : ${V.vacances.envie} fois plus de touristes entre les deux îles, ${S0} seulement.<br>${V.affaires.icone} <b>Affaires</b> : de l’argent toute l’année, plus les deux îles sont peuplées.</small>`;
  return h + m.iles.filter(b => b !== j && !L.some(v => v.vers === b.id)).sort((a, b) => b.pop - a.pop).map(b => {
    const rs = Object.keys(V).map(g => S.refusVol(m, j, b.id, g)), n = S.recetteVol(m, j, { vers: b.id, genre: 'affaires' }) - V.affaires.entretien, r = rs.every(Boolean) ? rs[0] : '';
    return `<div class="carte ligne vol"><span><b>${esc(b.nom)}</b>${aeroport(b) ? ' <small>🛬 a une piste</small>' : ''}<br><small>${r ? `<i>${esc(r)}</i>` : `affaires : <b class="${n > 0 ? 'bon' : 'mal'}">${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} €/mois</b>`}</small></span><span>${Object.entries(V).map(([g, X], k) => `<button data-vol-ouvrir="${b.id}" data-genre="${g}" aria-label="${X.nom} vers ${esc(b.nom)}" ${rs[k] ? `disabled title="${esc(rs[k])}"` : ''}>${X.icone} ${fmt(X.cout)} €</button>`).join(' ')}</span></div>`; }).join('');
}
document.addEventListener('click', (ev) => {
  const d = ev.target.closest('[data-vol-ouvrir], [data-vol-fermer]')?.dataset; if (!d) return;
  if (d.volOuvrir) agir(depense(() => S.ouvrirVol(m, j, Number(d.volOuvrir), d.genre), V[d.genre].nom), `${V[d.genre].nom} vers ${m.iles[d.volOuvrir].nom} : premier décollage ${S.enSaison(m, d.genre) ? 'aujourd’hui' : 'en avril'}`);
  else if (confirm('Fermer cette ligne aérienne ? Rien n’est remboursé.')) agir(() => S.fermerVol(m, j, Number(d.volFermer)), 'Ligne aérienne fermée');
});
