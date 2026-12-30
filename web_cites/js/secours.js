// Les secours : l'onglet 🚨 (alertes et évacuation, équipes, exercice annuel, entraide), les boutons d'évacuation près des alertes,
// le calque des risques et sa légende, et ce qu'on en voit (camions, hélicoptère, sirène, feux de forêt).
// (L'état de la partie (m, j…) est dans jeu.js, lu ici par ses exports ; la simulation : graphismes/ville/secours.js et feux.js.)
import { TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, icone } from './commun.js';
import { foudreEcran, reservesEcran, tempeteEcran } from './prevoir.js';
import { orageEcran } from './pluie.js';
import { ALERTE, agir, basculerCalque, carte, e, grid, ileVue, j, joursAvant, m, relationTxt } from './jeu.js';

const cell = (c) => grid.cells[c], s = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// ── L'onglet ─────────────────────────────────────────────────
function secours() {
  const E = S.equipes(m, j), qs = j.quartiers.filter(q => q.type !== 'centre' && q.etat === 'actif'), loin = qs.filter(q => S.couverture(m, j, q.c) < 0.5).length, feu = (m.feux || []).find(f => f.ile === j.id);
  const al = S.aEvacuer(m, j).map(a => { const l = S.menaces(m, j, a), oui = S.evacue(a, j);
    return `<div class="carte${oui ? '' : ' alerte'}"><b>⚠️ ${ALERTE(a)[0]} dans <span data-jours="${a.mois}">${joursAvant(a.mois)}</span></b> : ${l.length ? `${s(l.length, 'quartier')} ${l.length > 1 ? 'menacés' : 'menacé'} <small>(${[...new Set(l.map(q => `${icone(q.type)} ${esc(TYPES[q.type].nom)}`))].slice(0, 4).join(', ')})</small>` : 'aucun quartier dans la zone'}
    ${l.length ? `<div class="ligne sec"><small>${oui ? '<b class="bon">✔ Évacuation prête.</b> Les habitants partiront à temps.' : 'Évacués, ils s’arrêtent un mois, mais dix fois moins de victimes et bien moins de bonheur perdu.'}</small><button data-evacuer="${a.type}" aria-pressed="${oui}">${oui ? 'Annuler' : '🚨 Évacuer'}</button></div>` : ''}</div>`; }).join('');
  const pretes = m.iles.filter(i => i !== j && i.sinistre && m.mois - i.sinistre.mois <= 1);
  return `${tempeteEcran()}${orageEcran(true)}<h3>🚨 Alertes</h3>${feu ? `<div class="carte alerte">🔥 <b>Feu de forêt</b> : ${s(feu.cases.length, 'case')} en feu. <small>Les pompiers à portée l’arrêtent, la pluie aussi. Il peut abîmer les quartiers voisins, surtout sous le vent.</small></div>` : ''}${al || (feu ? '' : '<small>Personne à évacuer. Tempête, crue ou éruption : vous pourrez évacuer d’ici.</small>')}
  ${orageEcran(false)}${foudreEcran()}${reservesEcran()}<h3>Vos équipes</h3><div class="carte">🚒 <b>${s(E.pompiers, 'camion')}</b> · 🚑 <b>${s(E.ambulances, 'ambulance')}</b> · 🚁 <b>${E.helico != null ? 'un hélicoptère' : 'pas d’hélicoptère'}</b>
  <br><small>${E.total ? `Elles partent seules vers les quartiers touchés : réparations plus rapides, moins de bonheur perdu.${j.prete != null && m.mois - j.prete <= 1 ? ' <b class="mal">Une équipe est en mission chez un ami : secours réduits de moitié.</b>' : ''}` : '<b class="mal">Personne ne viendra.</b> Bâtissez « Police et pompiers » ou un hôpital : une équipe par niveau.'}
  ${qs.length && E.total ? `<br>${loin ? `<b class="mal">${s(loin, 'quartier')} loin des secours.</b> Exemple : une caserne à 3 cases au plus.` : '<b class="bon">Tous vos quartiers sont bien couverts.</b>'}` : ''}</small>
  <div class="ligne sec"><small>Rouge : danger. Bleu : secours à portée.</small><button data-risques>${$('#sCalque').value === 'risques' ? 'Cacher la carte' : '🗺️ Voir la carte'}</button></div></div>
  <h3>Exercice annuel</h3><div class="carte ligne sec"><small>${S.entraine(m, j) ? `<b class="bon">✔ Équipes entraînées</b>, encore ${j.exercice - m.mois} mois.` : `Pendant ${S.EXERCICE.mois} mois, elles vont ${S.EXERCICE.portee} cases plus loin et réparent mieux.`}</small>${S.entraine(m, j) ? '' : `<button data-exercice ${!E.total ? 'disabled title="Il faut une caserne ou un hôpital"' : j.tresor < S.coutExercice(j) ? 'disabled title="Pas assez d’argent"' : ''}>${fmt(S.coutExercice(j))} €</button>`}</div>
  <h3>Entraide</h3>${pretes.map(i => { const r = S.raisonAide(m, j, i); return `<div class="carte ligne sec"><span><b>${esc(i.nom)}</b> est sinistrée ${relationTxt(i)}<br><small>${r ? esc(r) : 'Relation +12 ; vos secours sont réduits de moitié ce mois-ci.'}</small></span>${r ? '' : `<button data-aider="${i.id}">🚁 Aider</button>`}</div>`; }).join('') || '<small>Aucune île sinistrée. Une île amie (relation 20 au moins) pourra recevoir votre équipe, et vous aider de même.</small>'}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'), d = b?.dataset; if (!d || !j) return;
  if (d.evacuer) evacuer(d.evacuer); else if ('risques' in d) basculerCalque($('#sCalque').value === 'risques' ? '' : 'risques');
  else if ('exercice' in d) agir(() => S.exercice(m, j), 'Exercice réussi : équipes au mieux pendant un an');
  else if (d.aider) { const i = m.iles[d.aider]; if (agir(() => S.aider(m, j, i), `Votre équipe part à ${i.nom}`)) trajet(m.interventions.at(-1)); }
  else return;
  if ('risques' in d) b.textContent = $('#sCalque').value === 'risques' ? 'Cacher la carte' : '🗺️ Voir la carte';
});

// ── L'évacuation ─────────────────────────────────────────────
function evacuer(type) {
  const a = S.aEvacuer(m, j).find(a => a.type === type), oui = a && !S.evacue(a, j);
  if (agir(() => S.evacuer(m, j, type, oui), oui ? 'Évacuation prête : les habitants partiront à temps' : 'Évacuation annulée') && oui) partir(S.menaces(m, j, a).map(q => q.c), j);
}
/** La sirène au-dessus des quartiers, et des voitures qui les quittent pour le centre-ville. */
function partir(cases, ile) { e.secours.sirene(cases.map(cell)); for (const c of cases.slice(0, 5)) e.vehicles.fuir(cell(c), cell(ile.quartiers[0].c)); }
/** Les alertes dont la zone peut être évacuée deviennent des boutons (après les pastilles de majBarre). */
function boutonsEvacuer() {
  const l = m.alertes.filter(a => a.iles.includes(j.id)), p = $('#pAlertes').querySelectorAll('[data-alerte]'), possibles = S.aEvacuer(m, j);
  l.forEach((a, k) => { const n = possibles.includes(a) ? S.menaces(m, j, a).length : 0, oui = S.evacue(a, j); if (n) p[k].outerHTML = `<button class="pill mal evac" data-evacuer="${a.type}" aria-pressed="${oui}" title="${oui ? 'Évacuation prête : touchez pour annuler' : `Évacuer ${s(n, 'quartier')} : à l’arrêt un mois, dix fois moins de victimes`}">${p[k].textContent} · ${oui ? '✔ <b>prête</b>' : '🚨 <b>Évacuer</b>'}</button>`; });
  for (const f of m.feux || []) if (f.ile === j.id) $('#pAlertes').insertAdjacentHTML('afterbegin', '<span class="pill mal" title="Les pompiers à portée l’arrêtent, la pluie aussi">🔥 Feu de forêt</span>');
}
$('#pAlertes').addEventListener('click', (ev) => { const b = ev.target.closest('[data-evacuer]'); if (b) evacuer(b.dataset.evacuer); });

// ── La carte des risques ─────────────────────────────────────
/** La couleur de la case c (col : THREE.Color) : rouge le danger, bleu les secours à portée, violet les deux. */
function peindreRisque(c, col) { const d = S.danger(m, j, c), p = S.couverture(m, j, c); col.setRGB(1 - p * 0.85 * (1 - d), 1 - Math.max(d * 0.9, p * 0.45), 1 - d * 0.85 * (1 - p * 0.8)); }
/** La légende, quand ce calque est affiché. */
function legende(mode) {
  let l = $('#legende'); if (!l) { l = document.createElement('div'); l.id = 'legende'; l.className = 'panneau legende'; l.innerHTML = '<span><i style="background:#ff2a26"></i>Danger : fleuve ou côte sans digue, volcan, forêt</span><span><i style="background:#8a1ee0"></i>Danger, mais secours à portée</span><span><i style="background:#268cff"></i>Secours à portée</span>'; document.body.append(l); }
  l.hidden = mode !== 'risques';
}

// ── À l'image ────────────────────────────────────────────────
/** Les feux et la forêt brûlée de l'archipel (à chaque synchronisation). */
const majForet = () => e.secours.foret((m.feux || []).flatMap(f => f.cases.map(cell)), Object.keys(m.brulees || {}).map(cell));
/** Un trajet de m.interventions : camion et ambulance par les rues, hélicoptère. */
function trajet(x, vol = true) {
  if (!x.aide && !x.feu) { const c = cell(x.c); e.vehicles.secours(c, { g: { position: { x: c.x, z: c.z } } }, { rentre: true }); }
  if (vol && x.helico != null) e.secours.helico(cell(x.helico), cell(x.c), { eau: !!x.feu });
}
/** Le mois : la sirène des quartiers évacués, puis les secours vers trois quartiers au plus par île (la vôtre, et celle que l'on regarde). Après la catastrophe elle-même. */
function jouerSecours() {
  const partie = m, vues = new Set([j?.id ?? ileVue, carte.cases[grid.at(e.rig.target.x, e.rig.target.z)?.i]?.ile]), l = m.interventions.filter(x => vues.has(x.ile) || vues.has(x.aide));
  for (const i of m.iles) if (vues.has(i.id)) { const q = i.quartiers.filter(q => q.evacue).map(q => q.c); if (q.length) partir(q, i); }
  if (!l.length) return;
  const n = {}, bases = new Set(), choix = l.filter(x => (n[x.ile] = (n[x.ile] || 0) + 1) <= 3).map(x => { const vol = !bases.has(x.helico); bases.add(x.helico); return [x, vol]; }); // (un hélicoptère par base)
  setTimeout(() => { if (m?.iles === partie.iles) for (const [x, vol] of choix) trajet(x, vol); }, 4000);
}
export { boutonsEvacuer, jouerSecours, legende, majForet, peindreRisque, secours };
