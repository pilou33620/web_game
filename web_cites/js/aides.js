// Les deux aides facultatives (menu) : l'effet d'un quartier avant de le bâtir (graphismes/ville/effet.js), dans la bulle à la souris et sur une carte à valider au doigt,
// et la pause automatique quand le joueur a une décision à prendre.
import * as S from '../graphismes/ville/simulation.js';
import { TYPES, VOISINAGE } from '../graphismes/ville/donnees.js';
import { $, esc, fmt, icone, retenir, signe } from './commun.js';
import { ALERTE, agirSur, j, m, tuto } from './jeu.js';

const reglage = (id, cle, quand = () => {}) => { const x = { oui: localStorage.getItem(cle) !== 'non' }, el = $(id); el.checked = x.oui; el.onchange = () => { x.oui = el.checked; retenir(cle, x.oui ? 'oui' : 'non'); quand(); }; return x; };

// ── L'effet avant de bâtir ──
const avant = reglage('#mAvant', 'web_cites:avant', () => fermerAvant()), carte = document.createElement('div'); let essai = null, vus = new Map(), choisi = null; carte.id = 'avant'; carte.className = 'panneau'; carte.setAttribute('role', 'dialog'); carte.setAttribute('aria-label', 'Ce que ce quartier va changer'); $('#bulle').after(carte);
const s = (n) => (n > 1 ? 's' : ''), voisin = (n) => `${n} voisin${s(n)}`;
/** Ce que le quartier type, posé en c, changera pour la ville ; '' quand l'aide est coupée ou n'a rien à en dire. */
export function effetTxt(type, c) {
  if (!avant.oui || !m || !j || TYPES[type].merveille) return ''; essai ??= S.effets(m, j); const cle = `${type}|${c}`; if (!vus.has(cle)) vus.set(cle, essai(type, c)); const x = vus.get(cle);
  const mot = (bon, t) => `<span class="${bon ? 'bon' : 'mal'}">${t}</span>`, L = [];
  if (!x.relie) return `<div class="effet"><b class="mal">⚠️ Aucune rue ne mène ici</b><br><small>Il ne servira à rien avant d’être relié à la ville.</small></div>`;
  if (Math.abs(x.bonheur) >= 0.1) L.push(mot(x.bonheur > 0, `🙂 bonheur ${x.bonheur > 0 ? '+' : ''}${x.bonheur.toLocaleString('fr-FR')}`)); if (Math.abs(x.argent) >= 1) L.push(mot(x.argent > 0, `💶 ${signe(x.argent)} € par mois`));
  if (x.habitants) L.push(mot(x.habitants > 0, `👥 ${signe(x.habitants)} habitants`)); if (x.emplois) L.push(mot(x.emplois > 0, `💼 ${signe(x.emplois)} emplois`));
  for (const [k, i, n] of [['elec', '⚡', 'courant'], ['eau', '💧', 'eau'], ['dechets', '🗑️', 'déchets']]) if (Math.abs(x[k]) >= 1) L.push(mot(x[k] > 0, `${i} ${n} ${signe(Math.round(x[k]))}`));
  if (Math.abs(x.bouchons) >= 0.01) L.push(mot(x.bouchons < 0, `🚗 bouchons ${signe(Math.round(x.bouchons * 100))} %`));
  if (x.genes) { const G = VOISINAGE[x.gene]; L.push(mot(false, `${G?.mal ? G.icone : '😟'} ${G?.mal ? `${esc(G.nom.toLowerCase())} pour` : 'gêne'} ${voisin(x.genes)}`)); } if (x.aides) L.push(mot(true, `💚 mieux pour ${voisin(x.aides)}`));
  return `<div class="effet"><small>Une fois bâti :</small> ${L.join(' · ') || 'presque rien ne change'}</div>`;
}
function dessinerAvant() { const { c, type } = choisi; carte.innerHTML = `<b>${icone(type)} ${esc(TYPES[type].nom)}</b> · ${fmt(TYPES[type].cout)} €${effetTxt(type, c)}<div class="puces"><button data-avant="oui" class="on">🏗️ Bâtir</button><button data-avant="non">✕ Annuler</button></div>`; carte.classList.add('on'); }
export function fermerAvant() { choisi = null; carte.classList.remove('on'); }
/** Au doigt : montre la carte de ce chantier au lieu de le lancer ; faux quand il faut bâtir tout de suite (aide coupée, tutoriel, second toucher sur la même case) ou dire pourquoi c'est impossible. */
export function proposer(cell, type) {
  if (!avant.oui || tuto.actif || TYPES[type].merveille || (choisi?.c === cell.i && choisi.type === type) || S.peutConstruire(m, j, type, cell.i)) { fermerAvant(); return false; }
  choisi = { cell, c: cell.i, type }; dessinerAvant(); return true;
}
/** La ville a changé (un mois, une action) : les effets sont à refaire. */
export function majAvant() { essai = null; vus.clear(); if (!choisi) return; if (!m || !j || S.peutConstruire(m, j, choisi.type, choisi.c)) fermerAvant(); else dessinerAvant(); }
carte.onclick = (ev) => { const b = ev.target.closest('[data-avant]'); if (!b) return; const x = choisi; fermerAvant(); if (b.dataset.avant === 'oui' && x) agirSur(x.cell, 'construire', x.type); };

// ── La pause automatique ──
const pause = reglage('#mPause', 'web_cites:pause'); let connus = new Set();
/** Ce qui demande une décision au joueur ce mois-ci : [clé, ce qu'on lui dit]. */
function decisions() {
  const ev = (type, si = () => true) => m.evenements.some(x => x.type === type && x.ile === j.id && si(x)), L = m.alertes.filter(a => a.type !== 'canicule' && a.mois > m.mois && a.iles.includes(j.id)).map(a => [`${a.type}${a.mois}`, `${ALERTE(a)[0].toLowerCase()} annoncé${a.type === 'orage' ? '' : 'e'}`]), dire = (oui, k, t) => { if (oui) L.push([k, t]); };
  dire(j.depart, `depart${j.depart?.c}`, 'une usine veut partir'); dire(j.choix, `choix${j.choix?.id}`, 'un choix à faire'); dire(j.epidemie, 'epidemie', 'une épidémie commence'); dire(j.moisRouge >= 3 || j.auBord, `rouge${!!j.auBord}`, j.auBord ? 'la faillite est proche' : 'trésor dans le rouge depuis trois mois');
  dire(ev('secheresse', x => x.manque), 'eau', 'l’eau manque'); dire(ev('orage', x => x.noyes), 'orage', 'l’orage inonde des rues'); dire(ev('smog'), 'smog', 'la fumée stagne sur la ville'); dire(ev('grandfroid', x => x.bloques), 'neige', 'la neige bloque des rues'); if (m.militaire) for (const g of S.guerresDe(m, j.id)) L.push([`guerre${g.a}-${g.b}`, 'la guerre est déclarée']); return L;
}
/** Chaque mois : ce qui vient d'arriver et mérite une pause ('' si rien de neuf, ou si l'aide est coupée). premier : une partie qui commence, rien n'est neuf. */
export function motifPause(premier = false) { if (!j) return ''; const L = decisions(), neuf = L.filter(([k]) => !connus.has(k)); connus = new Set(L.map(([k]) => k)); return pause.oui && !premier && !tuto.actif ? neuf.map(([, t]) => t).join(', ') : ''; }
