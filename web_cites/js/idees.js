// Les courbes de la ville (onglet 📈), les grands événements (carte de l'onglet Archipel, pastille, fête à l'image) et les maires de quartier (fiche).
// Les règles sont dans graphismes/ville : historique.js, grands_evenements.js, maires.js. L'état de la partie (m, j…) est lu dans jeu.js, jamais réaffecté.
import * as H from '../graphismes/ville/historique.js';
import * as Gd from '../graphismes/ville/grands_evenements.js';
import * as Ma from '../graphismes/ville/maires.js';
import { $, dateTxt, esc, fmt } from './commun.js';
import { agir, e, grid, ileVue, j, m, sel } from './jeu.js';
import { majCote, montrerOnglet } from './panneau.js';

// ── Les courbes : cinq petits graphiques, une mesure et une échelle chacun, la même date lue sur tous ─
const MOI = '#338ced', AUTRE = '#e76624'; // (validées sur le fond sombre du panneau, daltonismes compris)
const L = 320, HT = 74, G = 40, D = 8; // largeur, hauteur, marges à gauche (les nombres) et à droite
let autre = null, curseur = null; // l'île comparée (id) ; la date lue (mois), ou null : la dernière
const court = (x) => { const a = Math.abs(x), f = (n, s) => n.toLocaleString('fr-FR', { maximumFractionDigits: n % 1 && Math.abs(n) < 10 ? 1 : 0 }) + s; return a >= 1e6 ? f(x / 1e6, ' M') : a >= 1e4 ? f(x / 1e3, ' k') : f(x, ''); };
const valeur = (cle, x) => (x == null ? '–' : cle === 'pollution' ? x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : fmt(x)) + H.MESURES[cle].unite;
/** Trois graduations rondes au plus qui encadrent les valeurs (0 toujours compris). */
function graduations(cle, vals) {
  if (cle === 'bonheur') return [0, 50, 100];
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals), e = max - min || 1, p = 10 ** Math.floor(Math.log10(e / 2)), pas = [1, 2, 5, 10].map(k => k * p).find(k => k >= e / 2), l = [];
  for (let x = Math.floor(min / pas) * pas; ; x += pas) { l.push(Math.round(x * 10) / 10); if (x >= max) return l; }
}
const X = (t) => { const T = m.histo.mois, a = T[0], b = T.at(-1); return G + (L - G - D) * (b > a ? (t - a) / (b - a) : 1); };
const ileCourbes = () => (j ? j.id : ileVue);
/** L'indice de la date lue dans m.histo.mois. */
const lu = () => { const T = m.histo.mois; if (curseur == null) return T.length - 1; let k = 0; T.forEach((t, i) => { if (Math.abs(t - curseur) < Math.abs(T[k] - curseur)) k = i; }); return k; };
function graphique(cle, iles) {
  const T = m.histo.mois, S = iles.map(([id]) => H.serie(m, id, cle)), g = graduations(cle, S.flat()), a = g[0], b = g.at(-1), Y = (v) => 5 + (HT - 10) * (1 - (v - a) / (b - a || 1)), M = H.MESURES[cle];
  const trait = (V) => V.map((v, k) => `${k ? 'L' : 'M'}${X(T[k]).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  return `<div class="courbe" data-cle="${cle}"><div class="ligne"><b>${M.icone} ${M.nom}</b><span class="lues">${iles.map(([, , c], k) => `<span><i style="background:${c}"></i><b data-lue="${k}"></b></span>`).join('')}</span></div>
  <svg viewBox="0 0 ${L} ${HT}" role="img" aria-label="${M.nom} depuis ${dateTxt(T[0])}">
  ${g.map(v => `<line x1="${G}" x2="${L - D}" y1="${Y(v)}" y2="${Y(v)}" class="grille${v === 0 && a < 0 ? ' zero' : ''}"/><text x="${G - 5}" y="${Y(v) + 3.5}" text-anchor="end">${court(v)}</text>`).join('')}
  ${marquesDe(iles[0][0]).map(([t]) => `<line x1="${X(t)}" x2="${X(t)}" y1="5" y2="${HT - 5}" class="repere"/>`).join('')}
  <path d="${trait(S[0])}L${X(T.at(-1))} ${Y(Math.max(a, 0))}L${X(T[0])} ${Y(Math.max(a, 0))}Z" fill="${iles[0][2]}" opacity="0.12"/>
  ${[...S].reverse().map((V, k) => `<path d="${trait(V)}" fill="none" stroke="${iles[S.length - 1 - k][2]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
  <line class="fil" y1="2" y2="${HT - 2}"/>${iles.map(([, , c], k) => `<circle data-point="${k}" r="4" fill="${c}"/>`).join('')}</svg></div>`;
}
const marquesDe = (id) => (m.histo.marques[id] || []).filter(([t]) => t >= m.histo.mois[0]);
/** La frise des repères au-dessus des courbes : les icônes trop serrées se fondent (« +2 ») ; la date lue les nomme toutes. */
function frise(id) {
  const l = []; for (const [t, x] of marquesDe(id)) { const p = X(t), d = l.at(-1); if (d && p - d.p < 21) d.n++; else l.push({ p, x, n: 0 }); }
  return `<svg class="frise" viewBox="0 0 ${L} 20" aria-hidden="true">${l.map(({ p, x, n }) => `<text x="${p}" y="14" text-anchor="middle">${H.MARQUES[x][0]}</text>${n ? `<text x="${p + 8}" y="7" class="plus">+${n}</text>` : ''}`).join('')}</svg>`;
}
function courbes() {
  const id = ileCourbes(), T = m.histo?.mois || [], moi = m.iles[id];
  if (!moi || T.length < 2) return '<h3>📈 Les courbes de la ville</h3><small>L’histoire de votre ville commence : les courbes apparaîtront dans deux mois.</small>';
  if (autre === id) autre = null;
  const iles = [[id, moi.nom, MOI], ...(autre == null ? [] : [[autre, m.iles[autre].nom, AUTRE]])], ans = T.filter((t, k) => k === T.length - 1 || Math.floor(t / 12) !== Math.floor(T[k + 1] / 12)).reverse(), cles = Object.keys(H.MESURES);
  setTimeout(lire); // (les nombres et le fil, une fois le panneau écrit)
  return `<h3>📈 ${esc(moi.nom)} depuis ${dateTxt(T[0])}</h3>
  <div class="ligne"><label for="cAutre">Comparer avec</label><select id="cAutre"><option value="">aucune île</option>${m.iles.filter(i => i !== moi).map(i => `<option value="${i.id}" ${i.id === autre ? 'selected' : ''}>${esc(i.nom)}</option>`).join('')}</select></div>
  <div class="courbes" tabindex="0" aria-label="Courbes : glissez le doigt, ou flèches gauche et droite, pour lire une date"><div class="ligne lecture"><b id="cDate"></b><span class="lues">${iles.map(([, n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</span></div><div id="cMarques"></div>
  ${frise(id)}${cles.map(c => graphique(c, iles)).join('')}
  <svg class="dates" viewBox="0 0 ${L} 14" aria-hidden="true"><text x="${G}" y="10">${2030 + Math.floor(T[0] / 12)}</text><text x="${L - D}" y="10" text-anchor="end">${2030 + Math.floor(T.at(-1) / 12)}</text></svg></div>
  <small>Glissez le doigt sur une courbe pour lire une date. Pollution : ce que respirent vos quartiers en moyenne (0 : air pur).</small>
  <details><summary>Voir les chiffres, année par année</summary><table><tr><th>Fin</th>${cles.map(c => `<th title="${H.MESURES[c].nom}">${H.MESURES[c].icone}</th>`).join('')}</tr>${ans.map(t => { const k = T.indexOf(t); return `<tr><td>${2030 + Math.floor(t / 12)}</td>${cles.map(c => `<td>${c === 'pollution' ? valeur(c, H.serie(m, id, c)[k]) : court(H.serie(m, id, c)[k])}</td>`).join('')}</tr>`; }).join('')}</table></details>`;
}
/** Écrit la date lue : le fil, les points, les nombres, les événements de ce moment-là. */
function lire() {
  if (!$('.courbes') || !m?.histo) return;
  const T = m.histo.mois, k = lu(), id = ileCourbes(), ids = [id, autre].filter(x => x != null), x = X(T[k]);
  $('#cDate').textContent = dateTxt(T[k]);
  const proches = marquesDe(id).filter(([t]) => curseur != null && k === T.reduce((b, u, i) => (Math.abs(u - t) < Math.abs(T[b] - t) ? i : b), 0)); // (les événements dont c'est la date la plus proche)
  $('#cMarques').textContent = proches.map(([t, y]) => `${H.MARQUES[y][0]} ${H.MARQUES[y][1]} (${dateTxt(t)})`).join(' · ') || (curseur == null ? 'Dernier relevé' : 'Rien de marquant');
  for (const g of document.querySelectorAll('.courbe')) {
    const cle = g.dataset.cle, S = ids.map(i => H.serie(m, i, cle)), y = graduations(cle, S.flat()), a = y[0], b = y.at(-1), fil = g.querySelector('.fil');
    fil.setAttribute('x1', x); fil.setAttribute('x2', x);
    S.forEach((V, n) => { g.querySelector(`[data-lue="${n}"]`).textContent = valeur(cle, V[k]); const c = g.querySelector(`[data-point="${n}"]`); c.setAttribute('cx', x); c.setAttribute('cy', 5 + (HT - 10) * (1 - (V[k] - a) / (b - a || 1))); });
  }
}
const contenu = $('#contenu');
for (const t of ['pointerdown', 'pointermove']) contenu.addEventListener(t, (ev) => {
  const svg = ev.target.closest?.('.courbe')?.querySelector('svg'); if (!svg || (ev.pointerType !== 'mouse' && t === 'pointermove' && !ev.isPrimary)) return;
  const r = svg.getBoundingClientRect(), T = m.histo.mois, u = Math.max(0, Math.min(1, ((ev.clientX - r.left) / r.width * L - G) / (L - G - D)));
  curseur = T[0] + u * (T.at(-1) - T[0]); if (u === 1) curseur = null; lire();
});
contenu.addEventListener('keydown', (ev) => {
  const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!s || !ev.target.closest('.courbes')) return;
  ev.preventDefault(); ev.stopPropagation(); const T = m.histo.mois, k = Math.max(0, Math.min(T.length - 1, lu() + s)); curseur = k === T.length - 1 ? null : T[k]; lire();
});
contenu.addEventListener('change', (ev) => { if (ev.target.id === 'cAutre') { autre = ev.target.value === '' ? null : Number(ev.target.value); ev.target.blur(); majCote(); } });

// ── Les grands événements ────────────────────────────────────
const reste = () => m.grand.fin - m.mois;
/** La carte de l'onglet Archipel : la candidature, le vote attendu, les exigences de l'hôte, la fête, puis le palmarès. */
function grandCarte() {
  const g = m.grand, passe = (m.palmares || []).slice(-3).reverse().map(p => `${Gd.GRANDS[p.type].icone} ${2030 + Math.floor(p.mois / 12)} : ${esc(m.iles[p.ile].nom)}${p.pret ? '' : ' (pas prête)'}`).join(' · ');
  if (!g) return passe ? `<small>Grands événements passés : ${passe}</small>` : '';
  const T = Gd.GRANDS[g.type], tete = `<h3>${T.icone} ${T.Nom}</h3>`, exig = (i) => Gd.exigences(i, g.type).map(x => `<div>${x.ok ? '✅' : '⬜'} ${esc(x.nom)} <small>(${esc(x.etat)})</small></div>`).join('');
  if (g.phase === 'candidatures') {
    const moi = g.candidats.includes(j.id), d = Gd.dossier(m, j), rivales = g.candidats.filter(id => id !== j.id).map(id => `${esc(m.iles[id].nom)} (${Gd.dossier(m, m.iles[id]).note})`);
    return `${tete}<div class="carte">L’archipel cherche son île d’accueil. <b>Vote dans ${reste()} mois.</b>
    <div>Votre dossier : <b>${d.note} / 100</b> <small>(${Object.entries(d.criteres).map(([n, x]) => `${n.toLowerCase()} ${x}`).join(', ')} ; chacun sur 20)</small></div>
    <div>Autres candidates : ${rivales.join(', ') || 'aucune'}</div>
    <p><small><b>Si vous êtes choisis</b>, vous aurez 2 ans et ${fmt(Gd.GRAND.aide)} € d’aide pour réunir :</small></p>${exig(j)}
    <p><small><span class="bon">+ Prêts à temps : deux fois plus de touristes, des recettes, puis du prestige pendant 4 ans.</span><br><span class="mal">− Pas prêts : réputation et relations en baisse.</span></small></p>
    <div class="ligne"><span>${moi ? '<b class="bon">✔ Candidature déposée</b>' : 'Libre à vous.'}</span>${moi ? '' : `<button id="gCandidater" ${j.tresor < Gd.GRAND.cout ? 'disabled' : ''}>📨 Candidater (${fmt(Gd.GRAND.cout)} €)</button>`}</div></div>`;
  }
  const hote = m.iles[g.hote], moi = hote === j;
  if (g.phase === 'preparation') return `${tete}<div class="carte">${moi ? 'Vous accueillez' : `<b>${esc(hote.nom)}</b> accueille`} ${T.nom} en <b>${dateTxt(g.fin)}</b> (dans ${reste()} mois).${moi ? `<p><small>À réunir pour l’ouverture :</small></p>${exig(j)}` : ''}</div>`;
  return `${tete}<div class="carte${moi && !g.pret ? ' alerte' : ''}">${g.pret ? `La fête bat son plein à <b>${esc(hote.nom)}</b>` : `À <b>${esc(hote.nom)}</b>, rien n’était prêt : la fête tourne court`} · encore ${reste()} mois.${moi && j.finances.grand ? ` Recettes du mois : <b class="bon">+${fmt(j.finances.grand)} €</b>` : ''}</div>`;
}
/** La pastille : quand l'événement vous concerne (candidature ouverte, vous êtes l'hôte) ou bat son plein. */
function pastilleGrand() {
  const g = m.grand, moi = g?.hote === j.id; if (!g || (g.phase === 'preparation' && !moi)) return '';
  const T = Gd.GRANDS[g.type], n = g.phase === 'preparation' ? Gd.exigences(j, g.type).filter(x => x.ok).length : 0;
  return `<button class="pill moyen" id="pGrand" title="Onglet 🗺️ Archipel">${T.icone} ${g.type === 'expo' ? 'Exposition' : 'Jeux'} · ${g.phase === 'candidatures' ? `vote dans ${reste()} mois` : g.phase === 'preparation' ? `${n}/3 prêts, ${reste()} mois` : `à ${esc(m.iles[g.hote].nom)}`}</button>`;
}
$('#pAlertes').addEventListener('click', (ev) => { if (ev.target.closest('#pGrand')) { montrerOnglet('archipel'); contenu.scrollTop = 0; } });
contenu.addEventListener('click', (ev) => { if (ev.target.closest('#gCandidater')) agir(() => Gd.candidater(m, j), `Candidature déposée pour ${Gd.GRANDS[m.grand.type].nom}`); });
/** À l'image : les Jeux au stade, l'Exposition sur la place du centre-ville (elle y remplace la fête du mois). */
function jouerGrand(i, mois) {
  const g = m.grand; if (g?.phase !== 'fete' || g.hote !== i.id || !g.pret) return;
  const q = i.quartiers.filter(q => q.type === (g.type === 'jeux' ? 'divertissement' : 'centre') && q.etat === 'actif').sort((a, b) => b.niveau - a.niveau)[0];
  if (q) e.quartiersVie.evenement(g.type, grid.cells[q.c], { duree: mois + 1 });
}

// ── Les maires de quartier (facultatifs) ─────────────────────
let ouvert = false; // (le choix du maire déplié dans la fiche)
function ficheMaire(q) {
  if (!Ma.confiable(q)) return '';
  const M = q.maire, K = M && Ma.MAIRES[M.cle];
  const choix = Object.entries(Ma.MAIRES).filter(([k]) => k !== M?.cle).map(([k, x]) => `<div class="choix"><span><b>${x.icone} ${x.nom}</b><br><small>${x.desc}</small></span><button data-maire="${k}">Choisir</button></div>`).join('');
  if (!M) return `<details class="maire" ${ouvert ? 'open' : ''}><summary>🎩 Confier ce quartier à un maire <small>(facultatif)</small></summary><small>Il répare, choisit les spécialités et améliore seul, dans la limite que vous fixez. Vous le remerciez quand vous voulez.</small>${choix}</details>`;
  const p = Ma.projet(m, j, q);
  return `<h3>🎩 Maire de quartier</h3><div class="carte"><div class="ligne"><span><b>${K.icone} ${K.nom}</b><br><small>${K.desc}</small></span><button data-maire="">Remercier</button></div>
  <div class="ligne"><span>Au plus <b>${fmt(M.max)} €</b> par mois</span><span><button data-enveloppe="-1" aria-label="Moins" ${M.max <= Ma.ENVELOPPE.min ? 'disabled' : ''}>−</button> <button data-enveloppe="1" aria-label="Plus" ${M.max >= Ma.ENVELOPPE.max ? 'disabled' : ''}>+</button></span></div>
  <small>Mis de côté : ${fmt(M.reste)} € (ce qu’il ne dépense pas s’ajoute, 12 mois au plus). ${p ? `Son projet : ${esc(p.texte)}, ${fmt(p.cout)} €.` : 'Rien à faire pour l’instant.'}</small></div>
  <details class="maire" ${ouvert ? 'open' : ''}><summary>Changer de maire</summary>${choix}</details>`;
}
$('#fiche').addEventListener('toggle', (ev) => { if (ev.target.matches('.maire')) ouvert = ev.target.open; }, true);
$('#fiche').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-maire], [data-enveloppe]'), q = b && j.quartiers.find(q => q.c === sel); if (!q) return;
  if (b.dataset.enveloppe) agir(() => Ma.reglerMaire(j, sel, q.maire.max + b.dataset.enveloppe * Ma.ENVELOPPE.pas));
  else if (b.dataset.maire) { ouvert = false; agir(() => Ma.nommer(j, sel, b.dataset.maire), `Maire nommé : ${Ma.MAIRES[b.dataset.maire].nom}`); }
  else agir(() => Ma.remercier(j, sel), 'Vous reprenez le quartier en main');
});
export { courbes, ficheMaire, grandCarte, jouerGrand, pastilleGrand };
