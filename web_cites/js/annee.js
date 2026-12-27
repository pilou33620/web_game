// La pêche, la sécheresse, le caractère des quartiers, les missions spatiales et le journal de l'année à l'écran
// (graphismes/ville/peche.js, secheresse.js, caractere.js, espace.js, annee.js) : leurs parties de la fiche, de l'onglet Besoins, et la page du 1er janvier.
import * as S from '../graphismes/ville/simulation.js';
import { $, dateTxt, esc, fmt, signe } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { majFiche } from './fiche.js';
import { montrerOnglet } from './panneau.js';
import { agir, depense, j, m, sel, voirCase } from './jeu.js';

const enC = (c) => j.quartiers.find(q => q.c === c), an = (n) => 2030 + n;
const CLE = 'web_cites:journal';
let essais = false; // (des essais avant le prochain départ ?)

/** Un port : combien de bateaux sortent, ce qu'il reste de poissons, et où cela mène. */
export function fichePeche(q) {
  if (!m.vie || q.type !== 'port') return '';
  const n = q.bateaux || 0, max = S.placesPeche(q), p = S.poisson(j), tous = S.bateaux(j), vers = S.prevoirPeche(j), mot = vers < 0.3 ? ['mal', '↘ presque vide dans deux ans : rentrez des bateaux'] : vers < p - 0.05 ? ['moyen', `↘ ${Math.round(vers * 100)} % dans deux ans`] : vers > p + 0.05 ? ['bon', `↗ ${Math.round(vers * 100)} % dans deux ans`] : ['bon', '→ stable'];
  return `<h3>🎣 La pêche</h3><div class="carte" id="peche"><div class="ligne"><span><b>${n}</b> bateau${n > 1 ? 'x' : ''} sur ${max}${n ? ` · <b class="bon">+${fmt(n * S.PECHE.parBateau * p)} 🥖</b> par mois` : ''}</span><span class="pas"><button data-bateaux="${n - 1}" ${n ? '' : 'disabled'} aria-label="Un bateau de moins">−</button><button data-bateaux="${n + 1}" ${n < max ? '' : 'disabled'} aria-label="Un bateau de plus">+</button></span></div>
  <div class="ligne"><small>🐟 Poissons autour de l’île : <b>${Math.round(p * 100)} %</b></small><small class="${mot[0]}">${mot[1]}</small></div><progress max="1" value="${p}" aria-label="Poissons autour de l’île"></progress>
  <small>Un bateau : ${S.PECHE.emplois} emplois, ${S.PECHE.entretien} €/mois.${tous !== n ? ` Vos ports en ont ${tous} en tout.` : ''} Moins il y a de poissons, moins il rapporte.</small></div>`;
}
/** L'ambiance d'un quartier : celle qu'il a, celle qui vient, ou ce qu'il lui faudrait. */
export function ficheCaractere(q) {
  if (!m.vie || q.etat !== 'actif' || !S.aCaractere(q)) return ''; const C = S.CARACTERES, X = C[q.caractere], A = q.ambiance, reste = (n) => S.CARACTERE.mois - n;
  const L = Object.values(C).filter(c => c !== X).map(c => `<div>${c.icone} <b>${c.nom}</b> <small>: ${esc(c.faut)}</small></div>`).join('');
  return `<h3>🎨 Caractère du quartier</h3><div class="carte" id="caractere">${X ? `<b>${X.icone} Quartier ${X.nom}</b><br><small>${esc(X.dit)}</small>${A ? `<br><small class="mal">Ses voisins ont changé : il perd son âme dans ${reste(A.n)} mois.</small>` : ''}` : A?.id ? `${C[A.id].icone} <b>Il devient ${C[A.id].nom}</b> <small>dans ${reste(A.n)} mois</small><progress max="${S.CARACTERE.mois}" value="${A.n}" aria-label="Avancement"></progress><small>${esc(C[A.id].dit)}</small>` : '<small>Pas encore d’ambiance. Elle vient en un an, selon ses voisins.</small>'}<details><summary>Ce qui donne chaque ambiance</summary>${L}</details></div>`;
}
/** Un spatioport : la fusée qui se prépare, ce qui tourne là-haut, et les missions à lancer. */
export function ficheEspace(q) {
  if (!m.vie || q.type !== 'spatioport' || q.etat === 'ruine') return ''; const E = j.espace, M = E?.mission, T = S.MISSIONS_ESPACE, la = Object.keys(T).filter(id => S.enOrbite(m, j, id));
  return `<h3>🚀 Missions spatiales</h3><div id="espace">${M ? `<div class="carte">${T[M.id].icone} <b>${esc(T[M.id].nom)}</b> : départ dans <b>${M.mois} mois</b><br><small>Risque d’échec : <b class="${M.risque > 0.15 ? 'moyen' : 'bon'}">${Math.round(M.risque * 100)} %</b>. Pas de départ dans la tempête ni sans courant.</small></div>` : ''}
  ${la.length ? `<div class="puces">${la.map(id => `<span>${T[id].icone} ${esc(T[id].nom)} · jusqu’en ${dateTxt(E.orbite[id])}</span>`).join('')}</div>` : ''}
  ${M ? '' : `<div class="tr-choix" role="group" aria-label="Préparation">${[[false, 'Partir vite', '3 mois'], [true, 'Faire des essais', '5 mois, 30 % plus cher']].map(([v, n, d]) => `<button data-essais="${v ? 1 : 0}" class="${essais === v ? 'on' : ''}" aria-pressed="${essais === v}">${n}<br><small>${d}</small></button>`).join('')}</div>
  ${Object.entries(T).map(([id, X]) => { const r = S.refusMission(m, j, id, essais), k = Math.round(S.risqueMission(j, id, essais) * 100); return `<div class="choix"><span><b>${X.icone} ${esc(X.nom)}</b> · ${fmt(S.coutMission(id, essais))} €<br><small><span class="bon">+ ${esc(X.dit.replace(/^\+/, ''))}</span>, pendant ${X.dure / 12} ans<br><span class="${k > 15 ? 'mal' : 'moyen'}">− ${k} % de risque : l’argent serait perdu</span>${r ? `<br><i>${esc(r)}</i>` : ''}</small></span><button data-mission="${id}" ${r ? 'disabled' : ''}>Lancer</button></div>`; }).join('')}`}
  ${E?.reussis || E?.rates ? `<small>${E.reussis} réussi${E.reussis > 1 ? 's' : ''}, ${E.rates} raté${E.rates > 1 ? 's' : ''}. Chaque succès rend le suivant plus sûr.</small>` : ''}</div>`;
}
/** Onglet Besoins, pendant une sécheresse : ce qui manque, et qui se prive. */
export function secheresse() {
  if (!j.secheresse) return ''; const d = Math.round(j.bilan.eau.solde), L = j.restrictions || [];
  return `<h3>🚱 Sécheresse</h3><div class="carte${d < 0 ? ' alerte' : ''}" id="secheresse">${d < 0 ? `<b class="mal">Il manque ${fmt(-d)} 💧</b>` : `<b class="bon">Assez d’eau</b> <small>(${fmt(d)} 💧 de reste)</small>`} <small>· encore ${j.secheresse - m.mois} mois. Qui se prive ?</small>
  ${Object.entries(S.RESTRICTIONS).map(([id, R]) => { const oui = L.includes(id), eau = S.eauRendue(j, id); return `<div class="choix"><span><b>${R.icone} ${esc(R.nom)}</b><br><small><span class="bon">+ ${fmt(eau)} 💧</span> <span class="mal">− ${esc(R.dit)}</span></small></span><button data-restreindre="${id}" class="${oui ? 'on' : ''}" aria-pressed="${oui}" ${oui || eau ? '' : 'disabled'}>${oui ? 'Rétablir' : 'Couper'}</button></div>`; }).join('')}
  <small>Tout rouvre à la première pluie. Le dessalement et l’épuration donnent autant qu’avant.</small></div>`;
}

/** En haut de l'écran : il manque de l'eau. */
export const pastilleSecheresse = () => (j?.secheresse && j.bilan.eau.solde < 0 ? `<button class="pill mal" data-onglet-eau title="Onglet Besoins">🚱 Il manque ${fmt(-j.bilan.eau.solde)} 💧</button>` : '');

const effets = (d) => [['bonheur', '😊', ''], ['argent', '💶', ' €/mois'], ['habitants', '👥', '']].filter(([k]) => Math.abs(d[k]) >= (k === 'bonheur' ? 0.1 : 1)).map(([k, i, u]) => `<b class="${d[k] > 0 ? 'bon' : 'mal'}">${i} ${signe(d[k])}${u}</b>`).join(' ');
const Maj = (t) => t[0].toUpperCase() + t.slice(1), photo = (type) => (type ? apercu(type, 2, [], j.nom) : '');
/** S'ouvre-t-il tout seul le 1er janvier ? (sinon : onglet Ville) */
export const ouvertureSeule = () => { try { return localStorage.getItem(CLE) !== 'non'; } catch { return true; } };
/** La page de l'année : ses images, ses chiffres, ses grands moments, la meilleure et la pire décision. */
export function ouvrirAnnee(n = (j?.annees?.length || 0) - 1) {
  $('#annee')?.remove(); const P = j?.annees?.[n]; if (!P) return; const vues = [...new Map(P.faits.filter(f => photo(f.type)).map(f => [photo(f.type), f])).values()].slice(0, 3);
  const T = [['👥', 'habitants', P.apres.pop, P.avant.pop], ['😊', 'bonheur', P.apres.bonheur, P.avant.bonheur], ['💰', 'trésor', P.apres.tresor, P.avant.tresor], ['🏘️', 'quartiers', P.apres.quartiers, P.avant.quartiers]];
  const decision = (d, titre, bon) => (d ? `<button class="une ${bon ? 'top' : 'flop'}" ${d.c != null && enC(d.c) ? `data-annee-voir="${d.c}"` : 'disabled'}>${photo(d.type) ? imgApercu(photo(d.type), 'mini') : ''}<span><small>${titre}</small><b>${d.icone} ${esc(d.texte)}</b><small>${effets(d)}</small></span></button>` : `<div class="une"><small>${titre}</small><b>${bon ? 'Rien n’a vraiment changé la ville' : 'Aucune : bien joué'}</b></div>`);
  const d = document.createElement('div'); d.id = 'annee'; d.className = 'panneau'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', `Le journal de ${an(P.an)}`);
  d.innerHTML = `<header><small>Le journal de ${esc(j.nom)}</small><h2>L’année ${an(P.an)}</h2></header>
  ${vues.length ? `<div class="photos n${vues.length}">${vues.map(f => `<figure>${imgApercu(photo(f.type), '', '')}<figcaption>${f.icone} ${esc(Maj(f.texte))}</figcaption></figure>`).join('')}</div>` : ''}
  <div class="chiffres">${T.map(([i, nom, a, b]) => `<div><b>${i} ${fmt(a)}</b><small>${nom} <span class="${a > b ? 'bon' : a < b ? 'mal' : ''}">${a === b ? '=' : signe(a - b)}</span></small></div>`).join('')}</div>
  ${P.faits.filter(f => !vues.includes(f)).map(f => `<div class="fait">${f.icone} ${esc(Maj(f.texte))}</div>`).join('') || (vues.length ? '' : '<div class="fait">Une année calme.</div>')}
  <div class="decisions">${decision(P.mieux, '👍 Votre meilleure décision', true)}${decision(P.pire, '👎 Votre pire décision', false)}</div>
  <p>${n ? `<button data-annee="${n - 1}">◀ ${an(P.an - 1)}</button>` : ''}${j.annees[n + 1] ? `<button data-annee="${n + 1}">${an(P.an + 1)} ▶</button>` : ''}<button data-annee-fermer>Continuer</button></p>
  <label><input type="checkbox" id="anneeSeule" ${ouvertureSeule() ? 'checked' : ''}> L’ouvrir chaque 1ᵉʳ janvier</label>`;
  document.body.append(d); $('[data-annee-fermer]').focus();
}
/** Onglet Ville : rouvrir les pages. */
export const journalAnnees = () => (j.annees?.length ? `<h3>📰 Le journal de l’année</h3><div class="puces">${j.annees.map((P, k) => `<button data-annee="${k}">${an(P.an)}</button>`).reverse().join('')}</div>` : '');

document.addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset; if (!d || !j) return;
  if (d.bateaux) agir(() => S.reglerPeche(m, j, sel, Number(d.bateaux)));
  else if (d.essais) { essais = d.essais === '1'; majFiche(); }
  else if (d.mission) agir(depense(() => S.preparerMission(m, j, d.mission, essais), S.MISSIONS_ESPACE[d.mission].nom), `${S.MISSIONS_ESPACE[d.mission].nom} : départ dans ${essais ? 5 : 3} mois`);
  else if (d.restreindre) { const oui = !j.restrictions?.includes(d.restreindre); agir(() => S.restreindre(m, j, d.restreindre, oui), `${S.RESTRICTIONS[d.restreindre].nom} : ${oui ? 'c’est fait' : 'fini'}`); }
  else if (d.ongletEau !== undefined) { montrerOnglet('besoins'); $('#contenu').scrollTop = 0; }
  else if (d.annee) ouvrirAnnee(Number(d.annee)); else if (d.anneeFermer !== undefined) $('#annee')?.remove();
  else if (d.anneeVoir) { $('#annee')?.remove(); voirCase(Number(d.anneeVoir)); }
});
document.addEventListener('change', (ev) => { if (ev.target.id === 'anneeSeule') try { localStorage.setItem(CLE, ev.target.checked ? 'oui' : 'non'); } catch { /* navigation privée */ } });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && $('#annee')) { ev.stopPropagation(); $('#annee').remove(); } }, true);
