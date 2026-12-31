// La fiche de la case choisie (quartier, route ou terrain).
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import { RES, TYPES, ARRETS, VOISINAGE } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, icone, signe } from './commun.js';
import { apercu, imgApercu } from './apercus.js';
import { agir, carte, commeIle, depense, disposer, envTxt, etatTxt, fermerFiche, j, m, occupeTxt, sel, voisinsTxt } from './jeu.js';
import { montrerOnglet } from './panneau.js';
import { ficheAvenue, ficheFeux, ficheRadar, ficheCyclable, fichePietonne, ficheRelais } from './transports.js'; // transports
import { ficheBase, ficheDefense } from './militaire.js';
import { ficheMaire } from './idees.js';
import { ficheMerveille } from './merveilles.js';
import { ficheNuit, ficheUsure, ficheVie } from './habitants.js';
import { ficheBesoins } from './besoins.js';
import { ficheCaractere, ficheEspace, fichePeche } from './annee.js';
import { ficheQuotidien, impossible } from './quotidien.js';
import { lignesAeriennes } from './vols.js';
import { ficheHiver } from './hiver.js';
import { fichePrevoir } from './prevoir.js';
import { fichePluie } from './pluie.js';
import { ficheGisement, ficheRue, ficheSousSol, sousLigne } from './soussol.js';
import { boutonArbre, majArbre } from './arbre.js';
import { tableau } from './tableau.js';
import { ficheCourant, ficheMer, ficheUsine, iconeVue, nomVu, typeVu } from './littoral.js';

// ── La fiche de la case choisie (quartier, route ou terrain) ──
function ficheQuartier({ q, ile }) {
  const T = TYPES[q.type], v = S.valeurs(q, ile), moi = ile === j, serv = ile._t.serv.has(q.c), specs = specialitesDe(q.type);
  const ress = (obj, s = '') => Object.entries(obj).filter(([, x]) => x).map(([r, x]) => `${RES[r].icone} ${s}${fmt(x)}`).join(' ');
  const vue = q.etat === 'ruine' ? '' : apercu(typeVu(q), q.niveau, q.specs.slice(0, S.slots(q)), ile.nom, q.rang);
  let h = `${imgApercu(vue, q.etape || moi ? 'mini' : 'apercu', T.nom)}<h2>${iconeVue(q)} ${esc(nomVu(q))} <small>${esc(ile.nom)} · ${etatTxt(q)}${moi && !serv ? ' · <span class="mal">non desservi : reliez-le par une route</span>' : ''}${occupeTxt(q)}</small></h2>
  ${moi ? tableau(q) + boutonArbre(q.type, q.c) : ''}
  ${q.degats > 0 ? `<div class="carte ligne alerte"><span>⚠️ <b>Endommagé</b> : production réduite encore ${q.degats} mois</span>${moi ? `<button data-f="reparer" ${j.tresor < S.coutReparation(q) ? 'disabled' : ''}>🔧 Réparer (${fmt(S.coutReparation(q))} €)</button>` : ''}</div>` : ''}
  ${ficheUsure(q, moi)}
  ${q.evacue ? '<div class="carte">🚨 <b>Évacué</b> ce mois-ci : à l’arrêt, les habitants sont à l’abri</div>' : ''}
  ${moi ? fichePrevoir(q) + fichePluie(q) + ficheBesoins(q) + ficheSousSol(q) + ficheQuotidien(q) + ficheHiver(q) + ficheMer(q) + ficheUsine(q) + fichePeche(q) + ficheEspace(q) : ''}
  ${T.merveille ? ficheMerveille(q, ile) : ''}
  <div>${[!moi && v.logement && `🏠 ${fmt(v.logement)} logements`, !moi && v.emplois && `💼 ${fmt(v.emplois)} emplois`, !moi && v.hotel && `🛏️ ${fmt(v.hotel)} lits`, v.attrait && `📸 attrait ${fmt(v.attrait)}`, v.loisir && `🎉 loisir ${fmt(v.loisir)}`, v.recherche && `🔬 ${fmt(v.recherche)}/mois`, v.transport && `🚗 ${fmt(v.transport)}`].filter(Boolean).join(' · ')}</div>
  ${q._eq ? `<div>🎓 Éducation <b>${S.NIVEAUX_EDUC[S.niveauEducation(q)]}</b> <small>(à portée : école ${q._eq.ecole ? '✔' : '✘'} · campus ${q._eq.campus ? '✔' : '✘'} · hôpital ${q._eq.hopital ? '✔' : '✘'})</small></div>` : ''}
  ${q.type === 'agricole' ? ficheAgricole(q, ile, v) : ''}
  ${S.pointeBridee(q, ile) ? `<div class="mal">⚠️ Industrie de pointe à 50 % : manque de travailleurs qualifiés (${Math.round(100 * ile._qualifies)} % des logements en éducation supérieure, ${100 * S.EDUC.qualifies} % voulus).</div>` : ''}
  ${moi ? '' : `<div>${ress(v.prod) ? 'Produit ' + ress(v.prod, '+') : ''} ${ress(v.conso) ? ' · Consomme ' + ress(v.conso) : ''} ${ress(v.besoin) ? ' · A besoin de ' + ress(v.besoin) : ''} · Entretien ${fmt(v.entretien)} €/mois</div>`}
  <h3>Voisinage reçu · cadre <span class="${q.cadre >= 0 ? 'bon' : 'mal'}">${signe(q.cadre || 0)}</span></h3><div>${voisinsTxt(q.recu || {})}</div><div>${envTxt(S.environnementEn(m, q.c))}</div>
  ${Object.keys(v.voisinage).length ? `<div><small>Répand : ${Object.entries(v.voisinage).map(([g, [I, R]]) => `${VOISINAGE[g].icone} ${VOISINAGE[g].nom} ${Math.round(I * 10) / 10} (${R} case${R > 1 ? 's' : ''})`).join(', ')}</small></div>` : ''}`;
  if (moi) h += ficheCaractere(q) + ficheCourant(q) + ficheNuit(q);
  h += ficheVie(q, ile);
  if (specs.length && !q.usine) {
    h += `<h3>Spécialités</h3>`;
    const choix = moi ? S.choixSpecialites(m, j, q.c) : [];
    for (let k = 0; k < Math.min(2, specs.length); k++) {
      const id = q.specs[k], s = id && specs.find(x => x.id === id);
      if (s) h += `<div class="slot"><div class="ligne"><b>${s.icone} ${esc(s.nom)}</b>${moi ? `<button data-f="retirer" data-id="${s.id}" title="Retirer (sans remboursement)">Retirer</button>` : ''}</div><small><span class="bon">+ ${esc(s.plus)}</span><br><span class="mal">− ${esc(s.moins)}</span></small></div>`;
      else if (S.slots(q) > k) h += `<div class="slot"><b>Emplacement libre</b>${moi ? choix.filter(c => !q.specs.includes(c.s.id) && !impossible(c.s)).map(({ s, raison, cout }) => `<div class="choix"><span>${imgApercu(apercu(q.type, 3, [s.id]), 'mini')}<b>${s.icone} ${esc(s.nom)}</b> · ${fmt(cout)} €${cout > s.cout ? ' <small>(moitié prix avec du lithium en stock)</small>' : ''}${s.entretien ? ` · ${fmt(s.entretien)} €/mois` : ''}<br><small><span class="bon">+ ${esc(s.plus)}</span> <span class="mal">− ${esc(s.moins)}</span>${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span><button data-f="specialiser" data-id="${s.id}" ${raison ? 'disabled' : ''}>Choisir</button></div>`).join('') : ''}</div>`;
      else h += `<div class="slot doux">Emplacement ${k + 1} : ouvert au niveau ${k + 2}${T.croit ? ' (le quartier grandit quand la ville va bien)' : ''}</div>`;
    }
  }
  if (moi && q.etat !== 'ruine' && !T.merveille && !T.sauvage && !T.mer) h += ficheArret(q);
  if (moi && q.type === 'gare') h += ficheGare(q);
  if (moi && q.type === 'aerodrome') h += lignesAeriennes();
  if (moi && q.etat !== 'ruine' && !T.sauvage) h += ficheRelais(q); // transports
  if (q.type === 'militaire') h += ficheBase(q, ile);
  if (moi) h += ficheMaire(q);
  if (moi && q.type !== 'centre' && !T.sauvage) {
    h += `<div class="ligne" style="margin-top:8px"><span></span><span>`;
    const bloque = !T.croit && S.raisonTech(q, j);
    if (bloque) h += `<small class="mal">Niveau ${q.niveau + 1} : ${bloque}</small> `;
    if (!T.croit && q.niveau < (T.niveaux?.length || 3)) h += `<button data-f="ameliorer" ${bloque || q.etat !== 'actif' || j.tresor < S.coutAmelioration(q) ? 'disabled' : ''}>⬆️ Améliorer (${fmt(S.coutAmelioration(q))} €)</button> `;
    if (q.etat === 'ruine') h += `<button data-f="reconstruire" ${j.tresor < Math.round(T.cout * 0.4) ? 'disabled' : ''}>🏗️ Reconstruire (${fmt(T.cout * 0.4)} €)</button> `;
    h += `<button data-f="demolir">🧨 Démolir</button></span></div>`;
  }
  return h;
}
/** Un quartier agricole : la récolte du mois, l'effet de la saison et de la météo, les engrais, la recherche qui manque pour grandir. */
function ficheAgricole(q, ile, v) {
  const f = S.recolte(ile._meteo, v.specs), ids = v.specs.map(s => s.id), sol = S.environnementEn(m, q.c).sol, bloque = S.raisonTech(q, ile);
  return `<div>🌾 Récolte du mois : <b>${fmt(v.prod.alimentation || 0)} 🥖</b>${v.prod.vin ? ` et ${fmt(v.prod.vin)} 🍷` : ''} · ${q.niveau >= 3 ? 'tours agricoles : à l’abri des saisons et de la météo' : `<span class="${f < 0.95 ? 'mal' : f > 1.05 ? 'bon' : ''}">saison et météo ×${f.toLocaleString('fr-FR')}</span>${ids.includes('irrigation') ? ' (irrigation et serres : pertes réduites)' : ''}`}</div>
  ${S.engrais(q, ids) ? `<div class="mal">🧪 Engrais : le sol de la case s’encrasse (${Math.round(sol * 100)} %) et les rejets gagnent le fleuve ; l’agriculture biologique les supprime.</div>` : ''}
  ${bloque ? `<div class="mal">Niveau ${q.niveau + 1} bloqué : ${bloque}.</div>` : ''}`;
}
/** Les transports en commun d'un quartier du joueur : l'arrêt posé (Retirer) ou les offres, et ce que la desserte lui apporte. */
function ficheArret(q) {
  const t = j._t, pres = (L) => L.some(l => l.cases.some(c => c === q.c || carte.cases[q.c].v.includes(c))), d = pres(t.tram) ? 'tram' : pres(t.bus) ? 'bus' : '';
  let h = `<h3>🚏 Transports en commun</h3>`;
  if (q.arret) h += `<div class="carte ligne"><span>${ARRETS[q.arret].icone} <b>${ARRETS[q.arret].nom}</b><br><small>entretien ${fmt(ARRETS[q.arret].entretien)} €/mois</small></span><button data-f="retirerArret" title="Retirer (sans remboursement)">Retirer</button></div>`;
  for (const [g, A] of Object.entries(ARRETS)) if (g !== q.arret && q.arret !== 'tram') {
    const raison = S.peutPoserArret(m, j, q.c, g);
    h += `<div class="choix"><span><b>${A.icone} ${A.nom}</b> · ${fmt(A.cout)} € · ${fmt(A.entretien)} €/mois${q.arret ? ' (remplace le bus)' : ''}<br><small><span class="bon">+ ${fmt(A.transport)} de capacité de transport par niveau et ${String(A.trafic).replace('.', ',')} camion de moins pour chaque quartier à 1 case de ${g === 'tram' ? 'la ligne de tram' : 'la ligne'}</span>${raison ? `<br><i>${esc(raison)}</i>` : ''}</small></span><button data-f="poserArret" data-id="${g}" ${raison ? 'disabled' : ''}>Poser</button></div>`;
  }
  return h + `<small>${d ? `<b class="bon">Desservi par une ligne de ${d}</b> : +${fmt(ARRETS[d].transport * q.niveau)} de capacité de transport, moins de trafic. ` : 'Aucune ligne ne passe ici. '}Les lignes se tracent toutes seules par les routes, de chaque arrêt aux plus proches : les bus passent par tous les arrêts, les trams d’une station de tram à l’autre (il en faut deux).</small>`;
}
/** Les lignes de train d'une gare du joueur : celles qui partent d'ici (Fermer), et l'offre vers chaque autre gare (tracé, coût). */
function ficheGare(q) {
  const gares = j.quartiers.filter(x => x.type === 'gare'), nom = (c) => `gare n° ${gares.findIndex(x => x.c === c) + 1}`, relie = (c) => j.trains.find(l => (l.a === q.c && l.b === c) || (l.b === q.c && l.a === c));
  let h = `<h3>🚆 Lignes de train <small>(${nom(q.c)})</small></h3>`;
  for (const g of gares) {
    if (g.c === q.c) continue;
    const l = relie(g.c), v = l ? l.cases : S.voieTrain(m, j, q.c, g.c), cout = v && S.coutTrain(m, v);
    h += l ? `<div class="carte ligne"><span>Vers la ${nom(g.c)}<br><small>${l.cases.length} cases · entretien ${fmt(S.entretienTrain(l))} €/mois</small></span><button data-f="fermerTrain" data-c="${g.c}">Fermer</button></div>`
      : `<div class="carte ligne"><span>Vers la ${nom(g.c)}<br><small>${v ? `${v.length} cases · ${fmt(cout)} €, puis ${fmt(v.length * S.TRAIN.entretienCase)} €/mois` : '<span class="mal">pas de passage (ni quartier ni mer sur la voie)</span>'}</small></span><button data-f="ouvrirTrain" data-c="${g.c}" ${!v || j.tresor < cout ? 'disabled' : ''}>🚆 Ouvrir</button></div>`;
  }
  if (gares.length < 2) h += '<p><small>Bâtissez une seconde gare sur votre île pour ouvrir une ligne.</small></p>';
  return h + '<small>La voie se trace toute seule : elle contourne les quartiers et peut longer les routes. Autour d’une gare desservie (2 cases) : l’industrie produit plus, le tourisme attire plus, les habitants vont plus vite au travail.</small>';
}
function ficheCase(c, o) {
  const C = carte.cases[c], ile = m.iles[C.ile], moi = ile === j, env = S.environnementEn(m, c), dp = S.coutDepollution(m, j, c);
  let h = `<h2>${o?.route ? '🛣️ Route' : C.sol ? '🟩 Terrain' : C.fleuve ? '🌊 Fleuve' : '⛰️ Relief'} <small>${esc(ile.nom)}${C.cote ? ' · sur la côte' : ''}${C.bordFleuve ? ' · au bord du fleuve' : ''}</small></h2>
  <div>${envTxt(env)}</div>${moi ? `<div>${voisinsTxt(S.voisinageEn(m, j, c))}</div>` : ''}`;
  if (moi && !o && sousLigne(c)) h += `<p><b>${sousLigne(c)}.</b></p>`;
  if (env.sol > 0.3) h += `<p class="mal"><small>Sol trop pollué pour des logements, des écoles ou des hôpitaux.</small></p>`;
  if (moi && env.depollution) h += `<p>🚧 Dépollution en cours : encore ${env.depollution} mois.</p>`;
  else if (moi && dp.cout) h += `<div class="ligne"><small>${o ? 'Démolissez d’abord ce qui est bâti.' : 'Le terrain sera inconstructible pendant les travaux.'}</small><button data-f="depolluer" ${o || j.tresor < dp.cout ? 'disabled' : ''}>🧽 Dépolluer (${fmt(dp.cout)} €, ${dp.mois} mois)</button></div>`;
  h += ficheGisement(c, o);
  if (moi && o?.route) h += ficheRue(c) + ficheFeux(c) + ficheRadar(c) + ficheAvenue(c) + fichePietonne(c) + ficheCyclable(c); // transports
  if (moi && o?.route) h += `<div class="ligne" style="margin-top:8px"><span></span><button data-f="demolir">🧨 Démolir la route</button></div>`;
  return h;
}
/** Pour le spectateur : ni bouton ni offre ; d'un réglage, il reste ce qui est choisi. */
const OFFRES = '[data-prevoir="mat"], [data-f="ouvrirNuit"], [data-tr-feux], [data-tr-elargir], [data-tr-pieton], [data-tr-cycler], [data-quotidien="robots"]'; // (sans leur bouton, on les croirait déjà là)
function lectureSeule(f) {
  const oter = (x) => { // (avec son titre s'il n'y a plus rien dessous, et ce qui le contenait s'il est vide)
    const p = x.parentElement, titre = x.previousElementSibling, suite = x.nextElementSibling; x.remove(); if (!p) return;
    if (x.tagName !== 'BUTTON' && titre?.tagName === 'H3' && (!suite || suite.tagName === 'H3' || x.id)) titre.remove();
    if (p !== f && !p.children.length && !p.textContent.trim()) oter(p);
  };
  for (const b of f.querySelectorAll(OFFRES)) { const x = b.closest('#robots, .ligne'); if (x) oter(x); }
  for (const x of f.querySelectorAll('.offre, .choix, details.maire, button:not(.fermer), select')) {
    const garde = x.tagName === 'SELECT' ? x.selectedOptions[0]?.textContent : x.getAttribute('aria-pressed') === 'true' && x.textContent; if (!garde) { oter(x); continue; }
    const b = document.createElement('b'); b.textContent = garde; x.replaceWith(b);
  }
}
function majFiche() {
  const f = $('#fiche'), o = sel != null && m && S.quartierEn(m, sel);
  majArbre(); if (sel == null || !m) { f.classList.remove('on'); disposer(); return; }
  if (!o && carte.cases[sel].ile < 0) return fermerFiche(); // (en mer, une machine à vagues démolie ne laisse rien à montrer)
  const html = () => (o?.q ? ficheQuartier(o) : o?.defense ? ficheDefense(o) : ficheCase(sel, o));
  f.innerHTML = `<button class="fermer" data-f="fermer" aria-label="Fermer">✖</button>` + (j ? html() : commeIle(o?.ile ?? m.iles[carte.cases[sel].ile], html)); if (!j) lectureSeule(f); f.classList.add('on'); disposer();
}
$('#fiche').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.f;
  if (a === 'fermer') fermerFiche();
  else if (a === 'ameliorer') agir(depense(() => S.ameliorer(m, j, sel), `${TYPES[j.quartiers.find(q => q.c === sel)?.type]?.nom} : amélioration lancée`), 'Amélioration lancée');
  else if (a === 'poursuivre') agir(depense(() => S.poursuivre(m, j), 'Étape suivante lancée'), 'Le chantier continue');
  else if (a === 'reconstruire') agir(() => S.reconstruire(m, j, sel), 'Reconstruction lancée');
  else if (a === 'ouvrirNuit') agir(depense(() => S.ouvrirNuit(m, j, sel), 'Ouvert la nuit'), 'Ouvert la nuit : enseignes allumées dès ce soir');
  else if (a === 'fermerNuit') agir(() => S.fermerNuit(m, j, sel), 'Fermé la nuit : les voisins dorment mieux');
  else if (a === 'renover') agir(depense(() => S.renover(m, j, sel), 'Rénovation lancée'), 'Rénovation lancée : un mois de travaux');
  else if (a === 'reparer') agir(() => S.reparer(m, j, sel), 'Quartier réparé');
  else if (a === 'depolluer') agir(() => S.depolluer(m, j, sel), 'Dépollution lancée');
  else if (a === 'specialiser') agir(() => S.specialiser(m, j, sel, b.dataset.id), 'Spécialité en travaux');
  else if (a === 'retirer') agir(() => S.despecialiser(m, j, sel, b.dataset.id));
  else if (a === 'poserArret') agir(() => S.poserArret(m, j, sel, b.dataset.id), `${ARRETS[b.dataset.id].nom} : le réseau se redessine`);
  else if (a === 'retirerArret') agir(() => S.retirerArret(m, j, sel));
  else if (a === 'ouvrirTrain') agir(() => S.ouvrirTrain(m, j, sel, Number(b.dataset.c)), 'Ligne de train ouverte');
  else if (a === 'fermerTrain' && confirm('Fermer la ligne ? La voie n’est pas remboursée.')) agir(() => S.fermerTrain(m, j, sel, Number(b.dataset.c)));
  else if (a === 'ameliorerDefense') agir(() => S.ameliorerDefense(m, j, sel), 'Défense améliorée');
  else if (a === 'armee') montrerOnglet('armee');
  else if (a === 'demolir' && confirm('Démolir ? Rien n’est remboursé (Ctrl+Z pour annuler).')) agir(() => S.demolir(m, j, sel));
};
export { majFiche };
