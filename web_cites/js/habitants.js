// La vie des quartiers à l'écran (graphismes/ville/vie.js) : l'onglet Habitants (demandes, âges, loyers, usure, délinquance, filières), sa partie de la fiche d'un quartier, ses trois calques.
// Lit l'état de la partie par les exports de jeu.js, sans jamais le réaffecter.
import { TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, signe } from './commun.js';
import { metiers } from './soussol.js';
import { agir, basculerCalque, j, m, voirCase } from './jeu.js';
import { nomQuartier } from './transports.js';
import { choixEtSuites } from './choix.js';

const pct = (x) => `${Math.round(x * 100)} %`, AGE = [['🧒', '#5fb4e8'], ['🧑‍💼', '#7be08a'], ['🧓', '#e0b45f']];
const motLoyer = (l) => (l > S.LOYER.cher ? '<b class="mal">très cher</b>' : l > 120 ? '<b class="moyen">cher</b>' : l < S.LOYER.bas ? '<b class="mal">délaissé</b>' : 'abordable');
const motDelits = (d) => (d > S.DELITS ? '<b class="mal">forte</b>' : d > 25 ? '<b class="moyen">présente</b>' : '<b class="bon">faible</b>');
/** Les trois âges, en une barre et sa légende. */
const barreAges = (A) => `<div class="ages" role="img" aria-label="${A.map((a, k) => `${S.AGES[k]} ${pct(a)}`).join(', ')}">${A.map((a, k) => `<i style="width:${a * 100}%;background:${AGE[k][1]}"></i>`).join('')}</div><small class="ages-l">${A.map((a, k) => `<span><i style="background:${AGE[k][1]}"></i>${AGE[k][0]} ${S.AGES[k]} <b>${pct(a)}</b></span>`).join('')}</small>`;
/** Un maillon d'une filière : ce qu'il couvre du besoin. */
const maillon = ([icone, nom, x]) => `<span class="maillon ${x < 0.5 ? 'mal' : x < 0.85 ? 'moyen' : 'bon'}">${icone}<small>${nom}</small><b>${pct(x)}</b></span>`;
const chaine = (titre, L, aide) => `<div class="carte"><b>${titre}</b><div class="chaine">${L.map(maillon).join('<i>➜</i>')}</div>${aide ? `<small class="mal">${aide}</small>` : ''}</div>`;
function filieres(F) {
  const A = F.alimentation, P = F.pointe;
  return chaine('Alimentation', [['🌾', 'Récoltes', A.ferme], ['🏭', 'Usines', A.usine], ['🛍️', 'Commerces', A.rayon]], A.rayon > 0.85 ? '' : A.ferme <= A.usine ? '→ Il manque des récoltes : quartier agricole, silos pour l’hiver, ou achats.' : '→ Il manque des usines : zone industrielle, « Élevage et coopérative » ou « Marché et artisanat ».')
    + chaine('Produits', [['🏭', 'Usines 📦', F.biens.usine], ['🛍️', 'Commerces', F.biens.rayon]], F.biens.rayon > 0.85 ? '' : '→ Il manque des produits : une zone industrielle de plus, ou des achats.')
    + (P ? chaine('Électronique', [['⚗️', 'Chimie', P.chimie], ['💻', 'Composants', P.electronique]], Math.min(P.chimie, P.electronique) > 0.85 ? '' : P.chimie < 0.85 ? '→ Il manque de la chimie : « Pôle chimique » d’une zone industrielle, ou des achats.' : '→ Il manque de l’électronique : « Composants électroniques », ou des achats.') : '');
}
/** La demande en cours d'un quartier, et ceux qui remercient ou boudent encore. */
function demande() {
  const D = j.demande, s = D && S.SUJETS[D.sujet], H = j.humeurs || [], X = S.DEMANDES, mois = (f) => `${f - m.mois} mois`;
  return (D ? `<h3>🙋 La demande d’un quartier</h3><div class="carte demande"><b>${s.icone} ${esc(nomQuartier(D.c))}</b> veut <b>${s.texte}</b>${D.promis ? ` : <b class="moyen">promis</b>, encore ${mois(D.fin)}` : ` <small>(répondez avant ${mois(D.fin)})</small>`}<br><small>→ ${esc(s.aide)}.<br>Obtenu : <b class="bon">bonheur +${X.merci}</b>${D.promis ? ` · promesse non tenue : <b class="mal">${signe(X.trahi)}</b>` : ` · refus ou silence : <b class="mal">${signe(X.boude)}</b> · promesse non tenue : <b class="mal">${signe(X.trahi)}</b>`}</small>
  <div class="reponses">${D.promis ? '' : `<button data-vie-repondre="1" class="on">🤝 Promettre (${X.delai} mois)</button><button data-vie-repondre="0">Refuser</button>`}<button data-vie-voir="${D.c}">📍 Voir</button></div></div>` : '')
    + (H.length ? `<div class="carte"><small>${H.map(h => `${h.x > 0 ? '💚' : '😒'} ${esc(nomQuartier(h.c))} ${h.x > 0 ? 'vous remercie' : h.peur ? 'a peur des voleurs' : h.x === X.trahi ? 'se sent trahi' : 'boude'} : bonheur <b class="${h.x > 0 ? 'bon' : 'mal'}">${signe(h.x)}</b> encore ${mois(h.fin)}`).join('<br>')}</small></div>` : '');
}
const ans = (q) => Math.floor((q.age || 0) / 12);
/** Les bâtiments : les plus vieux quartiers, et ce que coûte leur rénovation. */
function batiments(bouton) {
  const V = j.quartiers.filter(q => S.usure(q) > 0).sort((a, b) => S.usure(b) - S.usure(a));
  return `<h3>🏚️ État des bâtiments</h3>${V.length ? `<div class="carte"><b>${V.length} quartier${V.length > 1 ? 's' : ''}</b> de plus de 25 ans : façades ternes, loyers et impôts en baisse, entretien en hausse.<br><small>Ouvrez sa fiche pour le rénover (tous : ${fmt(V.reduce((s, q) => s + S.coutRenovation(q), 0))} €), ou confiez-le à un maire.</small></div><div class="lieux">${V.slice(0, 3).map(q => bouton(q, `${ans(q)} ans`)).join('')}</div>` : '<div class="carte"><b class="bon">En bon état.</b><br><small>Après 25 ans sans travaux, un quartier se ternit : ses loyers baissent. Une rénovation le remet à neuf.</small></div>'}<button data-vie-calque="usure">🗺️ Voir l’état sur la carte</button>`;
}
/** Dans la fiche : l'âge d'un quartier qui a vieilli, et le bouton Rénover. */
function ficheUsure(q, moi) {
  const u = S.usure(q); if (!u || q.etat === 'ruine') return ''; const c = S.coutRenovation(q);
  return `<div class="carte ligne"><span>🏚️ <b>${ans(q)} ans sans travaux</b> <small>usé à ${pct(u)} : impôts −${Math.round(S.USURE.impots * u * 100)} %, entretien +${Math.round(S.USURE.entretien * u * 100)} %${q.loyer ? ', loyers en baisse' : ''}</small></span>${moi ? `<button data-f="renover" ${q.etat !== 'actif' || j.tresor < c ? 'disabled' : ''}>🔧 Rénover (${fmt(c)} €)</button>` : ''}</div>`;
}
/** La vie étudiante : combien, ce qui les attire ou les repousse, ceux qui sont restés. */
function etudiants() {
  const P = S.placesEtudiants(j), E = j.etudiants || 0, voisine = m.iles.filter(i => i !== j).sort((a, b) => (b.etudiants || 0) - (a.etudiants || 0))[0];
  if (!P) return '<h3>🎓 Vie étudiante</h3><div class="carte"><small>Bâtissez un campus : des jeunes de toutes les îles viendront y étudier, puis resteront travailler si la ville leur plaît.</small></div>';
  return `<h3>🎓 Vie étudiante</h3><div class="carte" id="etudiants"><div class="ligne"><b>${fmt(E)} étudiants</b><small>${fmt(P)} places</small></div><progress value="${Math.min(1, E / P)}" aria-label="Places occupées"></progress>
  <div>${S.raisonsEtudiants(m, j).map(([n, x]) => `<span class="voisin ${x < 0 ? 'mal' : 'bon'}">${n} ${signe(x)}</span>`).join('')}</div>
  <small>🧑‍🔬 ${fmt(j.talents || 0)} diplômés restés chez vous · 🔬 recherche <b class="bon">+${S.rechercheEtudiants(j).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b> par mois.${voisine && (voisine.etudiants || 0) > E ? `<br>${esc(voisine.nom)} en attire plus que vous : ${fmt(voisine.etudiants)}.` : ''}</small></div>`;
}
/** Le retour des animaux : ceux qui sont là, et ce qu'il manque aux autres. */
function animaux() {
  const L = S.suiviFaune(m, j), n = L.filter(x => x.la).length;
  return `<h3>🦦 Le retour des animaux · ${n} / ${L.length}</h3>${L.map(x => { const E = S.ESPECES[x.id], pret = x.etapes.every(([, ok]) => ok); return `<div class="carte espece${x.la ? ' la' : ''}"><span class="bete">${E.icone}</span><div><b>${esc(E.nom)}</b> ${x.la ? '<b class="bon">est de retour sur l’île</b>' : pret ? `<b class="moyen">approche : ${x.mois} mois sur ${S.FAUNE.arrivee}</b>` : ''}<br><small>${x.etapes.map(([t, ok]) => `${ok ? '✅' : '⬜'} ${esc(t)}`).join('<br>')}</small></div></div>`; }).join('')}
  <small>Chaque espèce : bonheur <b class="bon">+${S.FAUNE.bonheur.toLocaleString('fr-FR')}</b> et ${Math.round(S.FAUNE.tourisme * 100)} % de visiteurs en plus. Elle repart si son milieu se dégrade.</small>`;
}
/** Dans la fiche : ouvrir ou fermer un quartier la nuit, et qui la fête réveillerait. */
function ficheNuit(q) {
  if (!m.vie || !S.veille(q) || q.etat !== 'actif') return ''; const N = S.NUIT, g = S.genesNuit(m, j, q.c), bruit = g ? `<span class="mal">bruit pour ${g} quartier${g > 1 ? 's' : ''} d’habitation à 2 cases</span>` : '<span class="bon">aucun logement assez près pour se plaindre</span>';
  return `<div class="carte ligne"><span>🌙 <b>${q.nuit ? S.couvreFeu(j) ? 'Fermé par le couvre-feu' : 'Ouvert la nuit' : 'La ville la nuit'}</b><br><small><span class="bon">ventes +${Math.round(N.ventes * 100)} %, plus de touristes</span> · ${bruit} · ${fmt(N.entretien * q.niveau)} €/mois</small></span>${q.nuit ? '<button data-f="fermerNuit">Fermer la nuit</button>' : `<button data-f="ouvrirNuit" ${S.couvreFeu(j) || j.tresor < N.cout ? 'disabled' : ''}>🌙 Ouvrir la nuit (${fmt(N.cout)} €)</button>`}</div>`;
}
function habitants() {
  const B = j._t.vie, L = j.quartiers.filter(q => q.etat === 'actif' && q.delits != null), chauds = [...L].sort((a, b) => b.delits - a.delits).filter(q => q.delits > 25).slice(0, 3), H = L.filter(q => q.loyer).sort((a, b) => b.loyer - a.loyer), a = S.alertesVie(j), v = 0.85 + 0.3 * j.rayons - 1;
  const bouton = (q, txt) => `<button class="lieu" data-vie-voir="${q.c}"><span>${esc(nomQuartier(q.c))}</span><b>${txt}</b></button>`;
  return `${choixEtSuites()}${demande()}<h3>👨‍👩‍👧 ${fmt(j.pop)} habitants</h3>${barreAges(B.ages)}
  <small>Un quartier neuf attire des familles, puis il vieillit. ${pct(B.ages[1])} des habitants sont en âge de travailler.</small>
  <table><tr><td>🏫 Enfants près d’une école</td><td class="${B.sansEcole > 0.1 ? 'mal' : 'bon'}">${pct(1 - (B.ages[0] ? B.sansEcole / B.ages[0] : 0))}</td></tr><tr><td>🏥 Retraités près d’un hôpital</td><td class="${B.sansSoin > 0.08 ? 'mal' : 'bon'}">${pct(1 - (B.ages[2] ? B.sansSoin / B.ages[2] : 0))}</td></tr></table>
  ${a.filter(([k]) => k !== 'demande' && k !== 'usure').map(([, txt]) => `<div class="carte">⚠️ ${esc(txt)}</div>`).join('')}
  <h3>🏠 Prix des logements</h3><div class="carte">Loyer moyen <b>${Math.round(B.loyer)}</b> : ${motLoyer(B.loyer)}<br><small>100 : le prix ordinaire. Parcs, tram, école et centre-ville le font monter. Au-dessus de ${S.LOYER.cher}, les revenus modestes partent ; des logements sociaux les gardent.</small></div>
  ${H.length > 1 ? `<div class="lieux">${bouton(H[0], `${Math.round(H[0].loyer)}`)}${bouton(H.at(-1), `${Math.round(H.at(-1).loyer)}`)}</div>` : ''}<button data-vie-calque="loyers">🗺️ Voir les loyers sur la carte</button>
  ${batiments(bouton)}
  <h3>🚓 Délinquance</h3><div class="carte">Niveau <b>${Math.round(B.delits)} / 100</b> : ${motDelits(B.delits)}<br><small>Le chômage et les enfants sans école la font monter ; la police, l’école et les loisirs la font baisser. Elle vide les commerces, et attire les voleurs la nuit.</small></div>${voleurs(j)}
  ${chauds.length ? `<div class="lieux">${chauds.map(q => bouton(q, `${Math.round(q.delits)} / 100`)).join('')}</div>` : ''}<button data-vie-calque="delits">🗺️ Voir la délinquance sur la carte</button>
  <h3>🔗 Filières</h3><small>Les quartiers se fournissent entre eux : les commerces vendent ce qui leur arrive.</small>${filieres(B.filieres)}
  <small>Recettes des commerces : <b class="${v < 0 ? 'mal' : 'bon'}">${signe(Math.round(v * 100))} %</b> selon leurs rayons.</small>
  ${metiers()}${etudiants()}${animaux()}`;
}
/** Le cambriolage de la nuit dernière (ici, si q), et ce que ferait la police : la chance d'arrêter un voleur, du quartier q ou de toute la ville. */
function voleurs(ile, q) {
  const h = ile.casseHier, P = (q ? [q] : ile.quartiers.filter(x => x.etat === 'actif' && x.delits != null)).map(x => S.policePour(m, ile, x.c)), x = P.reduce((s, p) => s + p.chance, 0) / Math.max(1, P.length);
  return `${h && (!q || h.c === q.c) ? `<div class="carte ${h.arrete ? '' : 'alerte'}">${h.arrete ? '🚓 <b>Cambriolage la nuit dernière</b> : le voleur est arrêté, on est rassuré.' : `🥷 <b>Cambriolage la nuit dernière</b> : le voleur s’est échappé, le quartier a peur.`}${q ? '' : ` <button data-vie-voir="${h.c}" aria-label="Voir le quartier cambriolé">📍</button>`}</div>` : ''}<small id="${q ? 'voleurQ' : 'voleurV'}">🥷 Un voleur ${q ? 'ici' : 'en ville'} serait arrêté <b class="${x > 0.6 ? 'bon' : x > 0.3 ? 'moyen' : 'mal'}">${Math.round(x * 100)} fois sur 100</b>${ile !== j ? '' : P[0]?.de == null ? ' : bâtissez « Police et pompiers »' : x <= 0.6 ? ' : le commissariat est trop loin, ou son budget trop bas' : ''}.</small>`;
}
/** Dans la fiche d'un quartier : ses habitants, son loyer, sa délinquance et ses causes, sa place dans les filières. */
function ficheVie(q, ile) {
  const B = ile._t.vie; if (!B || q.etat !== 'actif' || (q.delits == null && !['industrie', 'agricole'].includes(q.type))) return ''; let h = '';
  if (q.ages) h += barreAges(q.ages);
  if (q.loyer) h += `<div>🏠 Loyer <b>${Math.round(q.loyer)}</b> · ${motLoyer(q.loyer)}${q.loyer > S.LOYER.cher ? ' <small class="mal">les revenus modestes partent : « Logements sociaux »</small>' : ''}</div>`;
  if (q.delits != null) h += `<details><summary>🚓 Délinquance ${Math.round(q.delits)} / 100 · ${motDelits(q.delits)}</summary><small>${S.causesDelits(ile, q).filter(([, x]) => Math.abs(x) >= 0.5).map(([n, x]) => `<span class="voisin ${x > 0 ? 'mal' : 'bon'}">${n} ${signe(Math.round(x))}</span>`).join('')}</small>${voleurs(ile, q)}</details>`;
  const A = B.filieres.alimentation;
  if (TYPES[q.type].genre === 'commerce') h += `<div>🔗 Rayons garnis à <b class="${ile.rayons < 0.5 ? 'mal' : 'bon'}">${pct(ile.rayons)}</b> <small>(récoltes ${pct(A.ferme)}, usines ${pct(A.usine)}, produits ${pct(B.filieres.biens.usine)})</small></div>`;
  if (q.type === 'agricole') h += `<div>🔗 <small>Fournit les usines, puis les commerces : récoltes à <b>${pct(A.ferme)}</b> du besoin de la ville.</small></div>`;
  if (q.type === 'industrie') h += `<div>🔗 <small>Transforme les récoltes et garnit les commerces : usines à <b>${pct(A.usine)}</b>, produits à <b>${pct(B.filieres.biens.usine)}</b> du besoin.</small></div>`;
  return h && `<h3>👨‍👩‍👧 Vie du quartier</h3>${h}`;
}
const VIDE = [0.22, 0.24, 0.3]; // (sombre : les quartiers colorés ressortent)
/** La couleur de la case du quartier q (null : rien n'y vit) sur les calques des loyers, de la délinquance, de la chaleur et de l'état des bâtiments. */
function peindreVie(mode, q, col) {
  if (mode === 'delits') { const x = Math.min(1, (q?.delits || 0) / 70); return q?.delits == null ? col.setRGB(...VIDE) : col.setRGB(x < 0.5 ? x * 2 : 1, x < 0.5 ? 1 : 2 - 2 * x, 0.25); } // (vert : calme, rouge : les vols)
  if (mode === 'chaleur') { const x = Math.min(1, (q?._chaud || 0) / 8); return q?._chaud == null ? (q && ['reserve', 'parc'].includes(q.type) ? col.setRGB(0.25, 0.85, 0.45) : col.setRGB(...VIDE)) : col.setRGB(x < 0.5 ? 0.35 + x * 1.3 : 1, x < 0.5 ? 0.75 + x * 0.3 : 1.7 - 1.6 * x, x < 0.5 ? 1 - x * 1.6 : 0.2); } // (bleu : frais, rouge : on étouffe ; vert : les arbres qui rafraîchissent)
  if (mode === 'usure') { const u = q ? S.usure(q) : 0; return !q || q.type === 'centre' || TYPES[q.type].merveille ? col.setRGB(...VIDE) : col.setRGB(u ? 1 : 0.3, u ? 0.85 - 0.7 * u : 1, 0.25); } // (vert : en bon état, orange puis rouge : à rénover)
  if (!q?.loyer) return col.setRGB(...VIDE); const x = Math.max(-1, Math.min(1, (q.loyer - 110) / 60)); return col.setRGB(x < 0 ? 1 + x : 1, 1 - Math.abs(x) * 0.75, x < 0 ? 1 : 1 - x * 0.2); // (bleu : bon marché, rose : cher)
}
const LEGENDES = { trafic: [['#4dff40', 'Ça roule'], ['#ffe020', 'Chargé'], ['#ff2a26', 'Bouché à l’heure de pointe'], ['#ffffff', 'Feux intelligents']], soussol: Object.values(S.MATIERES).map(X => ['#' + X.couleur.toString(16).padStart(6, '0'), X.nom]), chaleur: [['#59bfff', 'Frais'], ['#ffe633', 'Chaud'], ['#ff1a33', 'On étouffe'], ['#40d973', 'Arbres']], delits: [['#4dff40', 'Calme'], ['#ffff40', 'Quelques vols'], ['#ff2a26', 'Délinquance forte']], loyers: [['#2a70ff', 'Bon marché'], ['#ffffff', 'Ordinaire'], ['#ff4ccc', 'Très cher']], usure: [['#4dff40', 'Bon état'], ['#ffc040', 'Plus de 25 ans'], ['#ff2640', 'Plus de 40 ans']] };
function legendeVie(mode) {
  let l = $('#legendeVie'); if (!l) { l = document.createElement('div'); l.id = 'legendeVie'; l.className = 'panneau legende'; document.body.append(l); }
  const L = mode === 'lignes' ? Object.entries({ bus: 'Bus', tram: 'Tram' }).map(([g, n]) => ['#' + S.LIVREES[S.livree(j)[g]][1].toString(16).padStart(6, '0'), n]) : LEGENDES[mode];
  l.hidden = !L; l.innerHTML = (L || []).map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
}
$('#contenu').addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.vieCalque) basculerCalque(d.vieCalque); else if (d.vieVoir) voirCase(Number(d.vieVoir));
  else if (d.vieRepondre) { const oui = d.vieRepondre === '1'; agir(() => S.repondre(m, j, oui), oui ? 'Promis : le quartier compte sur vous' : 'Refusé : le quartier boude un peu'); }
});
export { ficheNuit, ficheUsure, ficheVie, habitants, legendeVie, peindreVie };
