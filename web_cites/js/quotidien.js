// La chaleur, les rats, les robots, les mines sous la mer, le volcan, les touristes et les batteries à l'écran
// (graphismes/ville/chaleur.js, rats.js, robots.js, mines.js, volcan.js, touristes.js, stockage.js) : leurs parties de la fiche et de l'onglet Besoins.
import * as S from '../graphismes/ville/simulation.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import * as P from '../graphismes/ville/politique.js';
import { dateTxt, esc, fmt } from './commun.js';
import { agir, depense, j, m, sel } from './jeu.js';
import { nomQuartier } from './transports.js';

const enC = (c) => j.quartiers.find(q => q.c === c), pct = (x) => `${Math.round(x * 100)} %`, dit = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const choix = (titre, plus, moins, bouton, raison = '') => `<div class="choix"><span><b>${titre}</b><br><small><span class="bon">+ ${plus}</span><br><span class="mal">− ${moins}</span>${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span>${bouton}</div>`;
const puces = (L) => `<div class="puces">${L.slice(0, 6).map(q => `<button data-besoin-voir="${q.c}">📍 ${esc(nomQuartier(q.c))}</button>`).join('')}${L.length > 6 ? `<small>et ${L.length - 6} autres</small>` : ''}</div>`;

function chaleur(q) {
  const x = q._chaud; if (!['habitat', 'commerce'].includes(TYPES[q.type].genre) || (!(x > S.CHALEUR.seuil) && !q.blanc)) return ''; // (on n'étouffe que là où il y a du monde)
  const dur = x > S.CHALEUR.seuil, r = S.refusBlanc(j, q);
  return `<h3>🌡️ Chaleur l’été</h3><div class="carte${dur && S.forceChaleur(j) === 1 ? ' alerte' : ''}" id="chaleur"><div class="ligne"><span><b class="${dur ? 'mal' : 'bon'}">${dit(x || 0)} sur 10</b> ${dur ? 'on y étouffe' : 'on y respire'}${q.blanc ? ' · ⬜ toits blancs' : ''}</span><button data-besoin-calque="chaleur">🗺️ Voir</button></div><progress class="chaud" max="10" value="${x || 0}" aria-label="Chaleur du quartier"></progress>
  ${dur ? `<small>Trop de murs serrés, pas assez d’arbres : l’été, on y vit mal et la climatisation consomme plus.</small>${q.blanc ? '' : choix('⬜ Peindre les toits en blanc', `${dit(S.CHALEUR.blanc)} points de moins, tout de suite`, 'cela ne suffit pas toujours', `<button data-quotidien="blanchir" ${r ? 'disabled' : ''}>${fmt(S.coutBlanc(q))} €</button>`, r)}${choix('🌳 Un parc ou une réserve à côté', 'de l’ombre pour tout le voisinage', 'il faut une case libre', '<button data-besoin-outil="reserve">Bâtir</button>')}` : ''}</div>`;
}
const rats = (q) => (q.rats ? `<div class="carte alerte" id="rats">🐀 <b>Envahi par les rats</b><br><small>Un quart de clients en moins, plus de malades. Ils gagnent les voisins tant que les poubelles débordent.</small>${choix('🧹 Nettoyer', `plus de rats ici pendant ${S.RATS.repit} mois`, 'le vrai remède : un pôle déchets de plus', `<button data-quotidien="deratiser" ${j.tresor < S.coutRats(q) ? 'disabled' : ''}>${fmt(S.coutRats(q))} €</button>`)}</div>` : '');
function robots(q) {
  if (q.type !== 'industrie' || q.usine || q.etat !== 'actif' || q.specs.includes('robotique')) return ''; const R = S.ROBOTS, v = j._t.V.get(q), perdus = Math.round((v?.emplois || 0) * (1 - R.emplois)), r = S.refusRobots(j, q);
  if (q.robots) return `<h3>🤖 Les robots au travail</h3><div class="carte ligne" id="robots"><span><b>Usine robotisée</b><br><small>Production doublée, moins d’emplois.${j.lois.includes('taxe_robots') ? ` Taxe : <b class="bon">+${fmt(R.taxe * q.niveau)} €</b> par mois.` : ' La loi « Taxe sur les robots » (onglet Politique) en tirerait de l’argent.'}</small></span><button data-quotidien="retirer">Rendre les emplois</button></div>`;
  return `<h3>🤖 Des robots dans l’usine ?</h3><div id="robots">${choix('🤖 Robots seuls', 'deux fois plus de production', `${fmt(perdus)} emplois supprimés, les ouvriers sont en colère un an`, `<button data-quotidien="robots" ${r ? 'disabled' : ''}>${fmt(S.coutRobots(q))} €</button>`, r)}${choix('🎓 Robots et formation', 'deux fois plus de production, les ouvriers deviennent qualifiés', `${fmt(perdus)} emplois supprimés`, `<button data-quotidien="former" ${S.refusRobots(j, q, true) ? 'disabled' : ''}>${fmt(S.coutRobots(q, true))} €</button>`)}<small>Ou ne rien changer : tout le monde garde son emploi.</small></div>`;
}
function mine(q) {
  if (q.type !== 'port') return ''; const X = S.MINES, r = S.refusMine(m, j, q), marche = S.mineEnMarche(m, j);
  if (q.mine) return `<h3>🌊 Mine sous la mer</h3><div class="carte ligne" id="mine"><span>${marche ? `<b class="bon">+${fmt(X.revenu)} €</b> et <b class="bon">+${X.recherche} 🔬</b> par mois<br><small class="mal">Les poissons et les dauphins ont fui.</small>` : `<b class="mal">À l’arrêt</b><br><small>${m.conseil?.regles.fonds_marins ? 'Le conseil de l’archipel protège les fonds marins.' : 'Le port ne tourne pas en ce moment.'}</small>`}</span><button data-quotidien="fermer">Fermer</button></div>`;
  if (S.plateforme(j)) return ''; return `<h3>🌊 Mine sous la mer</h3><div id="mine">${choix('⛏️ Ancrer une plateforme au large', `${fmt(X.revenu)} € et ${X.recherche} 🔬 par mois, ${X.emplois} emplois`, 'poissons et dauphins s’en vont ; le conseil de l’archipel peut l’interdire', `<button data-quotidien="ouvrir" ${r ? 'disabled' : ''}>${fmt(X.cout)} €</button>`, r)}</div>`;
}
function volcan(q) {
  if (q.specs.includes('geothermie')) return `<div class="carte" id="volcan">🌋 <b>Au pied du volcan</b><br><small>Électricité propre et presque gratuite, mais la prochaine éruption peut détruire cette centrale. Gardez une autre source de courant.</small></div>`;
  return q.type === 'agricole' && q._cendres ? `<div class="carte bon" id="volcan">🌋 <b>Terre de cendres</b> : récoltes +${pct(S.VOLCAN.recolte)} jusqu’en ${dateTxt(j.cendres)}</div>` : '';
}
/** Isoler les logements, et choisir ce qui vit sur les toits. */
function toits(q) {
  if (!['habitat', 'commerce', 'savoir'].includes(TYPES[q.type].genre) || q.type === 'centre' || TYPES[q.type].merveille) return ''; const I = S.ISOLER, r = S.refusIsoler(j, q), n = Math.min(3, q.niveau); let h = '';
  const EFFETS = { potager: [`${dit(S.TOITS.potager.alimentation * n)} 🥖 par mois, un quartier plus frais l’été, des voisins contents`, 'un peu d’entretien'], terrasse: [`attrait ${dit(S.TOITS.terrasse.attrait * n)} de plus pour les visiteurs, des loisirs`, 'du bruit le soir'] };
  if (TYPES[q.type].genre === 'habitat') h += q.isole ? `<div class="carte" id="isole">🧱 <b>Logements isolés</b><br><small>Un tiers de courant en moins l’hiver, loyers un peu plus hauts.</small></div>` : `<div id="isole">${choix(`${I.icone} Isoler les logements`, 'un tiers de courant en moins l’hiver', `les loyers montent un peu (+${I.loyer})`, `<button data-toit="isoler" ${r ? 'disabled' : ''}>${fmt(S.coutIsoler(q))} €</button>`, r)}</div>`;
  return `${h}<h3>🏢 À quoi servent les toits ?</h3><div id="toits">${Object.entries(S.TOITS).map(([id, T]) => { if (q.toit === id) return `<div class="carte ligne"><span>${T.icone} <b>${T.nom}</b><br><small><span class="bon">+ ${EFFETS[id][0]}</span> · ${T.entretien * n} €/mois</small></span><button data-toit="vider">Retirer</button></div>`; const x = S.refusToit(j, q, id); return choix(`${T.icone} ${T.nom}`, EFFETS[id][0], `${EFFETS[id][1]} (${T.entretien * n} €/mois)${q.toit ? ', à la place de ce qui y est' : ''}`, `<button data-toit="${id}" ${x ? 'disabled' : ''}>${fmt(S.coutToit(q, id))} €</button>`, x); }).join('')}</div>`;
}
/** La fiche d'un de ses quartiers : ce qui l'envahit, ce qu'il subit, ce qu'on peut y faire. */
export const ficheQuotidien = (q) => (m.vie && q.etat !== 'ruine' ? rats(q) + chaleur(q) + volcan(q) + robots(q) + mine(q) + toits(q) : '');
/** Une spécialité que l'île ne pourra jamais avoir (la géothermie, sans volcan) : on ne la propose pas. */
export const impossible = (s) => !!s.volcan && (!m.vie || S.duCratere(m, j, j.quartiers[0].c) === Infinity);

const loi = (id) => { const L = P.LOIS[id], oui = j.lois.includes(id); return `<div class="choix"><span><b>${L.icone} ${esc(L.nom)}</b><br><small>${esc(L.desc)}</small></span><button data-${oui ? 'abroger' : 'voter'}="${id}" class="${oui ? 'on' : ''}" aria-pressed="${oui}" ${!oui && j.mandat.bloque ? 'disabled title="Mandat bloqué jusqu’aux prochaines élections"' : ''}>${oui ? 'Abroger' : 'Voter'}</button></div>`; };
/** Onglet Besoins : la canicule, les rats, la foule des touristes, les batteries. */
export function quotidien() {
  if (!m.vie) return ''; let h = ''; const E = S.forceChaleur(j) >= S.CHALEUR.secheresse ? S.etouffants(j) : [], R = j.quartiers.filter(q => q.rats), f = S.foule(j), A = j._t.accus;
  if (E.length) h += `<h3>🌡️ Canicule en ville</h3><div class="carte alerte" id="etouffe"><b>${E.length} quartier${E.length > 1 ? 's étouffent' : ' étouffe'}</b> <small>· toits blancs dans leur fiche, ou un parc à côté</small>${puces(E)}</div>`;
  if (R.length) h += `<h3>🐀 Les rats</h3><div class="carte alerte" id="envahis"><b>${R.length} quartier${R.length > 1 ? 's envahis' : ' envahi'}</b> <small>· nettoyez-les depuis leur fiche, et ajoutez un pôle déchets : les poubelles débordent</small>${puces(R)}</div>`;
  if (f > 0) h += `<h3>🧳 ${f > 0.5 ? 'Trop de touristes' : 'Beaucoup de touristes'}</h3><div class="carte${f > 0.5 ? ' alerte' : ''}" id="foule"><progress max="1" value="${f}" aria-label="Foule"></progress><small>${fmt(j.touristes)} visiteurs pour ${fmt(j.pop)} habitants : loyers <b class="mal">+${Math.round(S.loyersTouristes(j))} %</b>, bonheur <b class="mal">−${dit(S.geneTouristes(j))}</b>.</small>${loi('locations_limitees')}${loi('taxe_sejour')}</div>`;
  if (A?.cap) h += `<h3>🔋 Batteries</h3><div class="carte" id="batteries"><div class="ligne"><span><b>${fmt(A.stock)} ⚡</b> sur ${fmt(A.cap)}</span><small>${A.entree > 0.5 ? `<span class="bon">se remplissent (+${fmt(A.entree)})</span>` : A.sortie > 0.5 ? `<span class="moyen">évitent une coupure (−${fmt(A.sortie)})</span>` : A.stock ? 'pleines, prêtes' : 'vides : il faut du courant en trop'}</small></div><progress max="${A.cap}" value="${A.stock}" aria-label="Charge des batteries"></progress></div>`;
  return h;
}
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-toit]')?.dataset.toit; if (!a || !enC(sel)) return;
  if (a === 'isoler') agir(depense(() => S.isoler(m, j, sel), 'Logements isolés'), 'Les logements sont isolés : moins de chauffage dès cet hiver');
  else if (a === 'vider') agir(() => S.amenagerToit(m, j, sel), 'Les toits sont rendus au ciel'); else agir(depense(() => S.amenagerToit(m, j, sel, a), S.TOITS[a].nom), a === 'potager' ? 'Les premiers légumes poussent sur les toits' : 'Les parasols s’ouvrent sur les toits');
});
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-quotidien]')?.dataset.quotidien, q = a && enC(sel); if (!q) return;
  if (a === 'blanchir') agir(depense(() => S.blanchir(m, j, sel), 'Toits blancs'), 'Les toits sont blancs : on respire mieux');
  else if (a === 'deratiser') agir(() => S.deratiser(m, j, sel), 'Nettoyé : les rats sont partis');
  else if (a === 'robots' || a === 'former') agir(depense(() => S.robotiser(m, j, sel, a === 'former'), 'Usine robotisée'), a === 'former' ? 'Les robots arrivent, les ouvriers se forment' : 'Les robots arrivent');
  else if (a === 'retirer') agir(() => S.retirerRobots(m, j, sel), 'Les robots repartent : les emplois reviennent');
  else if (a === 'ouvrir') agir(depense(() => S.ouvrirMine(m, j, sel), 'Mine sous la mer'), 'La plateforme est ancrée au large');
  else if (a === 'fermer' && confirm('Fermer la mine ? La plateforme n’est pas remboursée.')) agir(() => S.fermerMine(m, j, sel), 'La mine ferme : la mer va revivre');
});
