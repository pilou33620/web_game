// La vie des quartiers à l'écran (graphismes/ville/vie.js) : l'onglet Habitants (âges, loyers, délinquance, filières), sa partie de la fiche d'un quartier, ses deux calques.
// Lit l'état de la partie par les exports de jeu.js, sans jamais le réaffecter.
import { TYPES } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, signe } from './commun.js';
import { basculerCalque, j, voirCase } from './jeu.js';
import { nomQuartier } from './transports.js';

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
function habitants() {
  const B = j._t.vie, L = j.quartiers.filter(q => q.etat === 'actif' && q.delits != null), chauds = [...L].sort((a, b) => b.delits - a.delits).filter(q => q.delits > 25).slice(0, 3), H = L.filter(q => q.loyer).sort((a, b) => b.loyer - a.loyer), a = S.alertesVie(j), v = 0.85 + 0.3 * j.rayons - 1;
  const bouton = (q, txt) => `<button class="lieu" data-vie-voir="${q.c}"><span>${esc(nomQuartier(q.c))}</span><b>${txt}</b></button>`;
  return `<h3>👨‍👩‍👧 ${fmt(j.pop)} habitants</h3>${barreAges(B.ages)}
  <small>Un quartier neuf attire des familles, puis il vieillit. ${pct(B.ages[1])} des habitants sont en âge de travailler.</small>
  <table><tr><td>🏫 Enfants près d’une école</td><td class="${B.sansEcole > 0.1 ? 'mal' : 'bon'}">${pct(1 - (B.ages[0] ? B.sansEcole / B.ages[0] : 0))}</td></tr><tr><td>🏥 Retraités près d’un hôpital</td><td class="${B.sansSoin > 0.08 ? 'mal' : 'bon'}">${pct(1 - (B.ages[2] ? B.sansSoin / B.ages[2] : 0))}</td></tr></table>
  ${a.map(([, txt]) => `<div class="carte">⚠️ ${esc(txt)}</div>`).join('')}
  <h3>🏠 Prix des logements</h3><div class="carte">Loyer moyen <b>${Math.round(B.loyer)}</b> : ${motLoyer(B.loyer)}<br><small>100 : le prix ordinaire. Parcs, tram, école et centre-ville le font monter. Au-dessus de ${S.LOYER.cher}, les revenus modestes partent ; des logements sociaux les gardent.</small></div>
  ${H.length > 1 ? `<div class="lieux">${bouton(H[0], `${Math.round(H[0].loyer)}`)}${bouton(H.at(-1), `${Math.round(H.at(-1).loyer)}`)}</div>` : ''}<button data-vie-calque="loyers">🗺️ Voir les loyers sur la carte</button>
  <h3>🚓 Délinquance</h3><div class="carte">Niveau <b>${Math.round(B.delits)} / 100</b> : ${motDelits(B.delits)}<br><small>Le chômage et les enfants sans école la font monter ; la police, l’école et les loisirs la font baisser. Elle vide les commerces.</small></div>
  ${chauds.length ? `<div class="lieux">${chauds.map(q => bouton(q, `${Math.round(q.delits)} / 100`)).join('')}</div>` : ''}<button data-vie-calque="delits">🗺️ Voir la délinquance sur la carte</button>
  <h3>🔗 Filières</h3><small>Les quartiers se fournissent entre eux : les commerces vendent ce qui leur arrive.</small>${filieres(B.filieres)}
  <small>Recettes des commerces : <b class="${v < 0 ? 'mal' : 'bon'}">${signe(Math.round(v * 100))} %</b> selon leurs rayons.</small>`;
}
/** Dans la fiche d'un quartier : ses habitants, son loyer, sa délinquance et ses causes, sa place dans les filières. */
function ficheVie(q, ile) {
  const B = ile._t.vie; if (!B || q.etat !== 'actif' || (q.delits == null && !['industrie', 'agricole'].includes(q.type))) return ''; let h = '';
  if (q.ages) h += barreAges(q.ages);
  if (q.loyer) h += `<div>🏠 Loyer <b>${Math.round(q.loyer)}</b> · ${motLoyer(q.loyer)}${q.loyer > S.LOYER.cher ? ' <small class="mal">les revenus modestes partent : « Logements sociaux »</small>' : ''}</div>`;
  if (q.delits != null) h += `<details><summary>🚓 Délinquance ${Math.round(q.delits)} / 100 · ${motDelits(q.delits)}</summary><small>${S.causesDelits(ile, q).filter(([, x]) => Math.abs(x) >= 0.5).map(([n, x]) => `<span class="voisin ${x > 0 ? 'mal' : 'bon'}">${n} ${signe(Math.round(x))}</span>`).join('')}</small></details>`;
  const A = B.filieres.alimentation;
  if (TYPES[q.type].genre === 'commerce') h += `<div>🔗 Rayons garnis à <b class="${ile.rayons < 0.5 ? 'mal' : 'bon'}">${pct(ile.rayons)}</b> <small>(récoltes ${pct(A.ferme)}, usines ${pct(A.usine)}, produits ${pct(B.filieres.biens.usine)})</small></div>`;
  if (q.type === 'agricole') h += `<div>🔗 <small>Fournit les usines, puis les commerces : récoltes à <b>${pct(A.ferme)}</b> du besoin de la ville.</small></div>`;
  if (q.type === 'industrie') h += `<div>🔗 <small>Transforme les récoltes et garnit les commerces : usines à <b>${pct(A.usine)}</b>, produits à <b>${pct(B.filieres.biens.usine)}</b> du besoin.</small></div>`;
  return h && `<h3>👨‍👩‍👧 Vie du quartier</h3>${h}`;
}
const VIDE = [0.22, 0.24, 0.3]; // (sombre : les quartiers colorés ressortent)
/** La couleur de la case du quartier q (null : rien n'y vit) sur les calques des loyers et de la délinquance. */
function peindreVie(mode, q, col) {
  if (mode === 'delits') { const x = Math.min(1, (q?.delits || 0) / 70); return q?.delits == null ? col.setRGB(...VIDE) : col.setRGB(x < 0.5 ? x * 2 : 1, x < 0.5 ? 1 : 2 - 2 * x, 0.25); } // (vert : calme, rouge : les vols)
  if (!q?.loyer) return col.setRGB(...VIDE); const x = Math.max(-1, Math.min(1, (q.loyer - 110) / 60)); return col.setRGB(x < 0 ? 1 + x : 1, 1 - Math.abs(x) * 0.75, x < 0 ? 1 : 1 - x * 0.2); // (bleu : bon marché, rose : cher)
}
const LEGENDES = { delits: [['#4dff40', 'Calme'], ['#ffff40', 'Quelques vols'], ['#ff2a26', 'Délinquance forte']], loyers: [['#2a70ff', 'Bon marché'], ['#ffffff', 'Ordinaire'], ['#ff4ccc', 'Très cher']] };
function legendeVie(mode) {
  let l = $('#legendeVie'); if (!l) { l = document.createElement('div'); l.id = 'legendeVie'; l.className = 'panneau legende'; document.body.append(l); }
  l.hidden = !LEGENDES[mode]; l.innerHTML = (LEGENDES[mode] || []).map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
}
$('#contenu').addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.vieCalque) basculerCalque(d.vieCalque); else if (d.vieVoir) voirCase(Number(d.vieVoir));
});
export { ficheVie, habitants, legendeVie, peindreVie };
