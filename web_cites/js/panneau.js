// Le panneau de droite : ses onglets (besoins, ville, budget, commerce, recherche, archipel, objectifs, journal, politique), les dirigeants des îles IA.
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import { RES, TYPES, TECHS, PROFILS, OBJECTIFS, BONUS_ILE } from '../graphismes/ville/donnees.js';
import { specialitesDe } from '../graphismes/ville/specialites.js';
import * as S from '../graphismes/ville/simulation.js';
import * as P from '../graphismes/ville/politique.js';
import { DIRIGEANTS } from '../graphismes/ville/ia/dirigeants.js';
import * as Dip from '../graphismes/ville/ia/diplomate.js';
import { $, MOIS, dateTxt, esc, fmt, signe } from './commun.js';
import { lieuxDe } from './monuments.js';
import { apercu, imgApercu } from './apercus.js';
import { ALERTE, agir, allerA, basculer, carte, empiler, form, ileVue, j, jauges, m, majBarre, majTout, relationTxt, reprendreVisite, visite } from './jeu.js';
import { secours } from './secours.js';
import { courant } from './littoral.js';
import { journalAnnees, secheresse } from './annee.js';
import { quotidien } from './quotidien.js';
import { courseEcran, hiver } from './hiver.js';
import { departEcran, portFerme } from './prevoir.js';
import { alertesSousSol, outilElec, sousSol } from './soussol.js';
import { nomQuartier, transports } from './transports.js'; // transports
import { arbreMilitaire, armee, guerresArchipel } from './militaire.js';
import { lignesAeriennes } from './vols.js';
import { courbes, grandCarte } from './idees.js';
import { adjoints } from './adjoints.js';
import { carteEtape } from './etapes.js';
import { habitants } from './habitants.js';
import { archipelVivant } from './conseil.js';
import { boutonBesoin, quartiersEn } from './besoins.js';

let courbesVues = false; // idees (spectateur : les courbes dépliées)
let onglet = 'ville', avantReglage = null; // (avantReglage : l'instantané d'avant un réglage au curseur (impôts, budgets), empilé quand on le lâche)
/** Montre l'onglet o du panneau (déplié). */
function montrerOnglet(o) { onglet = o; basculer('sans-cote', false); majCote(); }
const oublierReglage = () => { avantReglage = null; };
// ── Le panneau de droite ─────────────────────────────────────
const ONGLETS = { besoins: '🧭 Besoins', ville: '🏙️ Ville', habitants: '👪 Habitants', budget: '💶 Budget', transports: '🚋 Transports', commerce: '🤝 Commerce', recherche: '🔬 Recherche', archipel: '🗺️ Archipel', objectifs: '🎯 Objectifs', journal: '📰 Journal', politique: '🏛️ Politique', armee: '⚔️ Armée' }; // (Armée : en mode militaire)
ONGLETS.courbes = '📈 Courbes'; // idees
ONGLETS.secours = '🚨 Secours';
$('#onglets').innerHTML = Object.entries(ONGLETS).map(([k, n]) => `<button data-onglet="${k}">${n}</button>`).join('');
$('#onglets').onclick = (ev) => { const b = ev.target.closest('button'); if (b) { onglet = b.dataset.onglet; majCote(); } };
function majCote() {
  for (const b of document.querySelectorAll('#onglets button')) b.classList.toggle('on', b.dataset.onglet === onglet);
  if ((onglet === 'armee' && !m.militaire) || (onglet === 'habitants' && !m.vie)) onglet = 'ville';
  const f = !j ? spectateur : onglet === 'courbes' ? courbes : { besoins, ville, habitants, budget, commerce, recherche, archipel, objectifs, journal, politique, armee, secours, transports }[onglet];
  const el = $('#contenu'), haut = el.scrollTop, actif = document.activeElement?.id; el.innerHTML = f(); el.scrollTop = haut; if (actif && $('#' + actif)) $('#' + actif).focus();
}
// Le panneau n'est pas reconstruit sous les doigts (le mois qui passe, la visite) : pendant une saisie, il attend que le focus quitte le panneau.
let coteEnAttente = false;
function majCoteHorsSaisie() { if (document.activeElement?.matches('#contenu input, #contenu select') || avantReglage) coteEnAttente = true; else majCote(); }
$('#contenu').addEventListener('toggle', (ev) => { if (ev.target.id === 'dCourbes' && ev.target.open !== courbesVues) { courbesVues = ev.target.open; majCote(); } }, true); // idees
$('#contenu').addEventListener('focusout', (ev) => { if (coteEnAttente && !$('#contenu').contains(ev.relatedTarget)) { coteEnAttente = false; majCote(); } });
/** L'aide « besoins de la ville » : d'abord ce qui manque (le plus grave en tête, combien et quoi faire), ce qui va sur une ligne, puis la demande RCI et la météo. */
function besoins() {
  const t = j._t, r = j.ratio, d = S.demandeRCI(j), traite = j.traite ?? 1, mot = (v) => v > 0.15 ? '<b class="bon">demandé</b>' : v < -0.15 ? '<b class="mal">en trop</b>' : 'équilibré';
  const af = Object.fromEntries(aFaire().filter(([, ok]) => ok).map(([k, , txt]) => [k, txt])), pris = new Set();
  // un besoin : état (0 va, 1 juste, 2 manque), nom, valeur, aide par défaut, puis les clés de aFaire() qui le précisent (leur texte remplace l'aide ; les autres restent en cartes ⚠️)
  const B = (etat, nom, val, aide, ...cles) => { const k = cles.find(k => af[k]); if (k) etat ||= 1; cles.forEach(k => pris.add(k)); return { etat, nom, val, aide: k ? af[k] : aide }; };
  const avec = (x, outil, part, ...ids) => Object.assign(x, { outil, part, Q: ids.length && x.etat ? quartiersEn(...ids) : [] }); // (le bouton qui le règle, la part couverte, les quartiers touchés)
  const res = (k, nom, aide, ...cles) => { const x = j.bilan[k], e = r[k] >= 1.1 ? 0 : r[k] >= 1 ? 1 : 2;
    return B(e, `${RES[k].icone} ${nom}`, e === 2 ? `il manque <b>${fmt(-x.solde)} ${RES[k].icone}</b> par mois <small>(produit ${fmt(x.prod + x.imp)}, consommé ${fmt(x.conso + x.exp)})</small>` : e ? `tout juste assez (marge ${fmt(x.solde)} par mois)` : '', aide, ...cles); };
  const e = t.educ, bloques = e.sansEcole + e.sansGrand, isoles = j.quartiers.filter(q => !t.serv.has(q.c)).length, genes = quartiersEn('cadre').length, noyes = j.quartiers.filter(q => q.inonde).length;
  const l = [
    avec(res('elec', 'Électricité', 'Un quartier électrique, des centrales, ou un achat de courant.', 'energie', 'elec', 'places'), outilElec(), r.elec),
    avec(res('eau', 'Eau', 'Château d’eau, dessalement ou contrat.', 'eau', 'eauP'), 'aqueduc', r.eau),
    avec(res('dechets', 'Déchets', 'Un pôle déchets de plus, loin des logements.', 'dechets', 'dechetsP'), 'dechets', r.dechets),
    avec(B(t.chomage <= 0.08 ? 0 : t.chomage <= 0.15 ? 1 : 2, '💼 Emplois', `chômage à ${Math.round(t.chomage * 100)} %`, 'Zones commerciales ou industrielles.', 'emplois', 'chomage'), 'commerce', 1 - t.chomage),
    avec(B(j.pop <= t.logement * 0.85 ? 0 : j.pop <= t.logement ? 1 : 2, '🏠 Logements', `${fmt(j.pop)} habitants pour ${fmt(t.logement)} places`, 'Quartiers résidentiels, loin des nuisances.', 'logements'), 'residentiel', t.logement / Math.max(1, j.pop)),
    avec(res('alimentation', 'Alimentation', `Quartiers agricoles (sur terre fertile : calque « Fertilité ») ; l’hiver, les champs ne donnent presque rien : irrigation et serres, tours agricoles ou achats.${j._meteo.recolte !== 1 ? ` Récoltes du mois ×${j._meteo.recolte.toLocaleString('fr-FR')}.` : ''}${t.silos?.cap ? ` Silos : ${Math.round(j.stock || 0)} / ${t.silos.cap} 🥖 en stock (+${Math.round(t.silos.entree)} / −${Math.round(t.silos.sortie)} ce mois).` : ''}`, 'alimentation'), 'agricole', r.alimentation),
    avec(B(t.satisf >= 0.95 ? 0 : t.satisf >= 0.7 ? 1 : 2, '📦 Produits', `seulement ${Math.round(t.satisf * 100)} % des besoins couverts`, 'Industrie, quartiers agricoles, vignobles… ou achats aux autres îles.'), 'industrie', t.satisf),
    B(t.congestion <= 0.9 ? 0 : t.congestion <= 1.1 ? 1 : 2, '🚗 Transports', `routes chargées à ${Math.round(t.congestion * 100)} %`, 'Pôle de transports, port, routes ; arrêts de bus et stations de tram (fiche d’un quartier) ; fréquences, billet, avenues : onglet Transports.', 'trafic'),
    avec(B(traite >= 0.95 || j.pop < 2000 ? 0 : traite >= 0.8 ? 1 : 2, '🚽 Égouts', `seuls ${Math.round(traite * 100)} % traités`, 'Station d’épuration.', 'egouts'), 'epuration', traite),
    avec(B((j.malades || 0) <= j.pop * 0.01 ? 0 : (j.malades || 0) <= j.pop * 0.02 ? 1 : 2, '🏥 Santé', `${fmt(j.malades || 0)} malades`, 'Centre hospitalier, nature, moins de fumées.', 'malades'), 'hopital'),
    avec(B(bloques ? 2 : 0, '🎓 Éducation', `${bloques} quartier${bloques > 1 ? 's' : ''} bloqué${bloques > 1 ? 's' : ''} au niveau 2`,
      [e.sansEcole && `${e.sansEcole} faute d’école : spécialité « École » d’un quartier résidentiel (elle sert aussi ses voisins).`, e.sansGrand && `${e.sansGrand} faute de campus ou de centre hospitalier à 3 cases.`].filter(Boolean).join(' '), 'niveau3'), e.sansGrand ? 'campus' : '', null, 'ecole', 'superieur'),
    ...(e.bridees ? [B(2, '🔧 Industrie de pointe', 'tourne à 50 %', `Manque de travailleurs qualifiés : il faut ${100 * S.EDUC.qualifies} % des logements en éducation supérieure (école et campus à portée), ${Math.round(100 * e.sup)} % aujourd’hui.`)] : []),
    B(j.bonheur >= 60 ? 0 : j.bonheur >= 45 ? 1 : 2, '😊 Bonheur', `${Math.round(j.bonheur)} / 100`, 'Parcs et loisirs, impôts doux, moins de nuisances.', 'bonheur'),
    avec(B(isoles ? 2 : 0, '🛣️ Desserte', `${isoles} quartier${isoles > 1 ? 's' : ''} non relié${isoles > 1 ? 's' : ''} au centre-ville`, 'Reliez-les au centre-ville avec l’outil Route (R).', 'route'), 'route', null, 'route'),
    avec(B(genes ? 1 : 0, '🌳 Cadre de vie', `${genes} quartier${genes > 1 ? 's' : ''} gêné${genes > 1 ? 's' : ''} par ${genes > 1 ? 'leurs' : 'ses'} voisins`, 'Trop de nuisances autour : ils ne grandissent plus. Une réserve naturelle à côté, ou éloignez l’industrie et les déchets.'), 'reserve', null, 'cadre'),
    ...(noyes ? [avec(B(2, '🌊 Bord de mer', `${noyes} quartier${noyes > 1 ? 's' : ''} dans l’eau`, 'Une digue, les surélever ou les laisser à la mer : dans leur fiche.'), '', null, 'mer')] : []),
  ];
  const manques = l.filter(x => x.etat).sort((a, b) => b.etat - a.etat), autres = Object.entries(af).filter(([k]) => !pris.has(k)).map(([, txt]) => txt);
  return `${departEcran()}${epidemie()}${hiver()}${secheresse()}${courant()}${quotidien()}<h3>Ce qui manque${manques.length ? ` (${manques.length})` : ''}</h3>
  ${manques.map(x => `<div class="carte besoin${x.etat === 2 ? ' alerte' : ''}"><div class="ligne"><span>${x.etat === 2 ? '❌' : '🟠'} <b>${x.nom}</b> : ${x.val}</span>${x.outil ? boutonBesoin({ outil: x.outil }) : ''}</div>${x.part != null ? `<progress value="${Math.min(1, x.part)}" aria-label="Part couverte"></progress>` : ''}<small>→ ${esc(x.aide)}</small>${x.Q?.length ? `<div class="puces">${x.Q.slice(0, 6).map(q => `<button data-besoin-voir="${q.c}">📍 ${esc(nomQuartier(q.c))}</button>`).join('')}${x.Q.length > 6 ? `<small>et ${x.Q.length - 6} autres</small>` : ''}</div>` : ''}</div>`).join('')}
  ${autres.map(txt => `<div class="carte">⚠️ ${esc(txt)}</div>`).join('')}
  ${manques.length + autres.length ? '' : '<small class="bon">Rien ne manque : la ville tourne bien.</small>'}
  ${manques.length < l.length ? `<p><small>Ça va : ${l.filter(x => !x.etat).map(x => `<span class="besoin">✅ ${x.nom}</span>`).join(' · ')}</small></p>` : ''}
  <h3>Demande RCI</h3><div class="ligne"><span class="pill rci grand">${jauges(d)}</span><small>
    <b style="color:var(--vert)">R</b> logements : ${mot(d.r)}<br><b style="color:var(--bleu)">C</b> commerces : ${mot(d.c)}<br><b style="color:var(--or)">I</b> industries : ${mot(d.i)}</small></div>
  <small>Une barre au-dessus du trait : ce type de zone est demandé, il grandira vite. En dessous : il y en a trop, il restera vide.</small>
  <h3>Saison et météo du mois</h3>${j._meteo.textes.map(x => `<div class="carte">${esc(x)}</div>`).join('') || '<small>Rien de particulier ce mois-ci.</small>'}`;
}
/** L'épidémie en cours (graphismes/ville/epidemies.js) : la vague, les malades et les lits, puis les trois mesures, avec leur effet et leur prix. */
function epidemie() {
  const V = m.epidemie, x = j.epidemie; if (!V) return '';
  const n = S.contamines(j), lits = S.lits(j), ailleurs = m.iles.filter(i => i !== j && i.epidemie.taux).map(i => i.nom);
  const ici = x.fini ? '<span class="bon">L’épidémie est finie chez vous.</span>' : !n ? 'Pas encore de malades chez vous.' : `<b>${fmt(n)} malades</b> (${Math.round(x.taux * 100)} %) pour ${fmt(lits)} lits${n > lits ? ' : <span class="mal">hôpitaux débordés, on meurt quatre fois plus</span>' : ''}`;
  return `<h3>🦠 ${V.nom}</h3><div class="carte${n > lits ? ' alerte' : ''}">${ici}<br><small>${x.immun ? `${Math.round(x.immun * 100)} % d’immunisés · ` : ''}${x.morts ? `${fmt(x.morts)} morts · ` : ''}${ailleurs.length ? `aussi à ${ailleurs.map(esc).join(', ')}` : 'aucune autre île touchée'}</small></div>
  ${x.fini ? '' : Object.entries(S.MESURES).map(([k, M]) => { const oui = !!j.mesures[k], impossible = k === 'vaccin' && !oui && !j.quartiers.some(q => q.type === 'hopital' && q.etat === 'actif');
    return `<div class="carte ligne"><span>${M.icone} <b>${M.nom}</b>${k === 'vaccin' ? ` <small>(${fmt(S.coutVaccin(j))} €/mois)</small>` : ''}${oui ? ' <b class="bon">en cours</b>' : ''}<br><small><span class="bon">+</span> ${M.plus}<br><span class="mal">−</span> ${M.moins}</small></span><button data-mesure="${k}" aria-pressed="${oui}" ${impossible ? 'disabled title="Il faut un hôpital en service"' : ''}>${oui ? 'Arrêter' : 'Décider'}</button></div>`; }).join('')}`;
}
function ville() {
  const t = j._t, b = j.bonus || {}, traite = j.traite ?? 1;
  const si = j._t.silos || { entree: 0, sortie: 0 }; // (les silos : comptés à part, pas comme des contrats)
  const centre = j.quartiers.find(q => q.type === 'centre'), lieux = lieuxDe(j.nom);
  return `${centre ? `<figure class="vue">${imgApercu(apercu('centre', centre.niveau, [], j.nom, centre.rang), 'apercu', 'Centre-ville de ' + j.nom)}<figcaption>Centre-ville de ${esc(j.nom)}${j.stade < S.STADES.length ? ', une fois métropole' : ''}${lieux ? ` · ${esc(lieux)}` : ''}</figcaption></figure>` : ''}${carteEtape()}${adjoints()}${journalAnnees()}<h3>Ressources (par mois)</h3><table><tr><th></th><th>Prod.</th><th>Besoin</th><th>Imp.</th><th>Exp.</th><th>Solde</th></tr>${Object.entries(RES).map(([k, R]) => { const x = j.bilan[k]; return `<tr><td title="${R.nom}">${R.icone} ${R.nom.split(' ')[0]}</td><td>${fmt(x.prod)}</td><td>${fmt(x.conso)}</td><td>${fmt(x.imp - (k === 'alimentation' ? si.sortie : 0))}</td><td>${fmt(x.exp - (k === 'alimentation' ? si.entree : 0))}</td><td class="${x.solde < 0 ? 'mal' : x.solde > 0 ? 'bon' : ''}">${signe(x.solde)}</td></tr>`; }).join('')}</table>${si.cap ? `<small>🌾 Silos : ${fmt(j.stock || 0)} / ${fmt(si.cap)} 🥖 en stock ; ce mois ${si.entree ? `+${fmt(si.entree)} mis de côté` : `−${fmt(si.sortie)} rendus`} (compté dans le solde, pas dans Imp./Exp.).</small><br>` : ''}
  <small>Les produits en surplus se vendent au marché libre (40 % du prix avec un port, 15 % sans) ; les contrats rapportent le prix plein.</small>
  <h3>La ville</h3><table>
  <tr><td>Logements</td><td>${fmt(t.logement)}</td></tr><tr><td>Emplois</td><td>${fmt(t.emplois)} <small>(${fmt(t.actifsPop)} actifs)</small></td></tr>
  <tr><td>Chômage</td><td class="${t.chomage > 0.1 ? 'mal' : ''}">${Math.round(t.chomage * 100)} %</td></tr><tr><td>Transports</td><td class="${t.congestion > 1 ? 'mal' : ''}">${fmt(Math.max(0, j.pop + t.trafic * 250))} / ${fmt(t.transport)}</td></tr>
  <tr><td>Cadre de vie des logements</td><td class="${t.cadreHabitat < 0 ? 'mal' : 'bon'}">${signe(t.cadreHabitat)}</td></tr><tr><td>Produits disponibles</td><td>${Math.round(t.satisf * 100)} %</td></tr>
  <tr><td>Quartiers non desservis</td><td class="${j.quartiers.some(q => !t.serv.has(q.c)) ? 'mal' : ''}">${j.quartiers.filter(q => !t.serv.has(q.c)).length}</td></tr></table>
  <h3>Environnement et santé</h3><table>
  <tr><td>CO₂ ce mois-ci</td><td class="${j.malVue ? 'mal' : ''}">${(j.co2 || 0).toLocaleString('fr-FR')} kt${j.malVue ? ' · 😠 mal vue' : ''}</td></tr>
  <tr><td>CO₂ cumulé</td><td>${fmt(j.co2Cumul || 0)} kt</td></tr>
  <tr><td>Malades</td><td class="${(j.malades || 0) > j.pop * 0.02 ? 'mal' : ''}">${fmt(j.malades || 0)}</td></tr>
  <tr><td>Égouts traités</td><td class="${traite < 0.8 ? 'mal' : 'bon'}">${Math.round(traite * 100)} %</td></tr></table>
  ${traite < 1 ? `<small${traite < 0.8 ? ' class="mal"' : ''}>Une station d’épuration traite les égouts de 12 000 habitants par niveau ; le reste salit fleuves, plages et pêche${traite < 0.8 ? ' : bâtissez-en une ou améliorez-la' : ''}.</small>` : ''}
  ${j.malVue ? '<p><small class="mal">Vos émissions dépassent 1,5 fois la moyenne de l’archipel : les autres îles vous en veulent. Énergies propres, pôle de transports, moins d’industrie lourde.</small></p>' : ''}
  ${Object.keys(b).length ? `<h3>Bonus de l'île</h3>${Object.entries(b).map(([k, v]) => `<div>${BONUS_ILE[k]} : <b>${k === 'bonheur' ? signe(v) : signe(v * 100) + ' %'}</b></div>`).join('')}` : ''}`;
}
const offreTxt = (o) => o.raison ? `<span class="mal">${esc(o.raison)}</span>` : `Taux <b>${o.taux.toLocaleString('fr-FR')} %</b> · <b>${fmt(o.mensualite)} €</b>/mois · total ${fmt(o.total)} €<br><small>Plafond de la banque : ${fmt(o.plafond)} €, dette comprise</small>`;
function budget() {
  const F = j.finances, o = S.offreEmprunt(m, j, form.montant, form.duree);
  const ligne = (n, v) => `<tr><td>${n}</td><td class="${v < 0 ? 'mal' : v > 0 ? 'bon' : ''}">${signe(v || 0)} €</td></tr>`;
  return `<h3>Impôts : ${j.taux} %</h3><input id="taux" type="range" min="0" max="25" value="${j.taux}" aria-label="Taux d'impôt"><small>Plus d'impôts : plus d'argent, mais moins de bonheur (au-delà de 8 %).</small>
  <h3>Finances du dernier mois</h3><table>${ligne('Impôts', F.impots)}${ligne('Tourisme', F.tourisme)}${ligne('Ventes au marché libre', F.ventes)}${ligne('Contrats', F.contrats)}${ligne('Entretien', F.entretien)}${ligne('Billets des transports', F.billets)}${ligne('Fonctionnement des lignes', F.lignes)}${ligne('Intérêts de la dette', F.interets)}${ligne('Emprunts (mensualités)', F.emprunts)}${ligne('Lois (onglet 🏛️ Politique)', F.lois)}${F.conseil ? ligne('Conseil de l’archipel', F.conseil) : ''}${F.choix ? ligne('Vos choix (onglet 👪 Habitants)', F.choix) : ''}${F.prime ? ligne('Prime d’étape', F.prime) : ''}${F.espace ? ligne('Satellite de télécoms', F.espace) : ''}${F.sejour ? ligne('Taxe de séjour', F.sejour) : ''}${F.robots ? ligne('Taxe sur les robots', F.robots) : ''}${F.mine ? ligne('Mine sous la mer', F.mine) : ''}${F.licences ? ligne('Découvertes (onglet 🔬 Recherche)', F.licences) : ''}${F.mines ? ligne('Ventes de vos mines', F.mines) : ''}${F.combustible ? ligne('Combustible acheté pour les centrales', F.combustible) : ''}${F.rues ? ligne('Rues refaites', F.rues) : ''}${F.neige ? ligne('Chasse-neige', F.neige) : ''}${F.vols ? ligne('Lignes aériennes', F.vols) : ''}${F.reserves ? ligne('Réserves de secours', F.reserves) : ''}${F.fermiers ? ligne('Fermiers dédommagés', F.fermiers) : ''}${F.vaccin ? ligne('Vaccination', F.vaccin) : ''}${m.militaire ? ligne('Armée (unités et défenses)', F.armee) + ligne('Tributs', F.tribut) : ''}</table>
  ${F.grand ? `<small>Billets du grand événement : <b class="bon">+${fmt(F.grand)} €</b></small>` : ''}
  <h3>Budget des services</h3><small>100 % : normal. En dessous, on économise sur l’entretien mais le service rend moins ; au-dessus, il rend plus (rendement décroissant) et coûte plus.</small>
  ${Object.entries(S.SERVICES).map(([k, n]) => `<div class="curseur"><label for="b_${k}">${n} <b>${Math.round(j.budget[k] * 100)} %</b></label><input id="b_${k}" data-budget="${k}" type="range" min="0.5" max="1.5" step="0.05" value="${j.budget[k]}"></div>`).join('')}
  <h3>Emprunter</h3><div class="carte">
  <label for="eMontant">Montant <b id="eMontantV">${fmt(form.montant)} €</b></label><input id="eMontant" type="range" min="5000" max="50000" step="1000" value="${form.montant}">
  <div class="ligne"><label>Durée <select id="eDuree">${[12, 24, 36, 60, 120].map(x => `<option value="${x}" ${x === form.duree ? 'selected' : ''}>${x} mois</option>`).join('')}</select></label><button id="eEmprunter" ${o.raison ? 'disabled' : ''}>🏦 Emprunter</button></div>
  <p id="offre">${offreTxt(o)}</p></div>
  <h3>Vos prêts</h3>${j.prets.length ? j.prets.map(p => `<div class="carte ligne"><span>${fmt(p.montant)} € à ${p.taux.toLocaleString('fr-FR')} %<br><small>reste ${fmt(p.reste)} € · ${fmt(p.mensualite)} €/mois · ${p.mois} mois</small></span><button data-rembourser="${p.id}" ${j.tresor < S.coutRemboursement(p) ? 'disabled' : ''} title="Le capital restant, plus 2 %">Rembourser ${fmt(S.coutRemboursement(p))} €</button></div>`).join('') : '<small>Aucun prêt.</small>'}`;
}
const euros = (x) => `${x.toLocaleString('fr-FR')} €`;
/** Le cours du marché : le prix de chaque ressource ce mois-ci, sa pente sur six mois, et ce que vous avez à vendre ou à acheter (graphismes/ville/cours.js). */
function cours() {
  if (!m.cours) return '';
  const L = Object.entries(RES).map(([k, R]) => { const f = S.facteur(m, k), t = S.tendance(m, k), s = j.bilan[k].solde, cher = f > S.COURS.cher, bas = f < S.COURS.bas;
    return `<tr><td>${R.icone} ${R.nom.split(' ')[0]}</td><td><b>${euros(S.prix(m, k))}</b></td><td class="${cher ? 'mal' : bas ? 'bon' : ''}">${Math.abs(f - 1) < 0.01 ? '=' : `${signe(Math.round((f - 1) * 100))} %`} ${t > 0.05 ? '<span title="monte">↗</span>' : t < -0.05 ? '<span title="baisse">↘</span>' : ''}</td><td>${signe(Math.round(s))}${cher && s >= 1 ? ' <b class="bon">à vendre</b>' : bas && s <= -1 ? ' <b class="bon">à acheter</b>' : ''}</td></tr>`; }).join('');
  return `<h3>📈 Cours du marché</h3><table id="cours"><tr><th></th><th>Prix</th><th>Écart</th><th>Vous</th></tr>${L}</table><small>Le prix monte quand l’archipel manque d’une ressource (l’hiver, les récoltes), baisse quand il en a trop. Un contrat garde son prix : signez une vente quand c’est cher, un achat quand c’est bas.</small>`;
}
function commerce() {
  const ia = m.iles.filter(i => i.ia), cible = m.iles[form.ile], sol = (i) => i.bilan[form.res].solde;
  const de = form.sens === 'acheter' ? cible.id : j.id, vers = form.sens === 'acheter' ? j.id : cible.id, tr = S.transport(m, de, vers, form.res);
  const prop = m.propositions.map(p => { const vend = p.de === p.auteur, tr2 = S.transport(m, p.de, p.vers, p.res);
    return `<div class="carte"><b>${esc(m.iles[p.auteur].nom)}</b> ${vend ? 'vous vend' : 'vous achète'} <b>${p.qte} ${RES[p.res].icone}</b>/mois à <b>${p.prix} €</b> pendant ${p.mois} mois<br><small>${RES[p.res].nom}${m.cours ? ` · cours ${euros(S.prix(m, p.res))}` : ''} · expire dans ${p.expire - m.mois} mois${tr2.cout ? ` · ${(p.paye ?? p.auteur) === m.joueur ? `câble à vos frais (${tr2.cout} €)` : `${esc(m.iles[p.auteur].nom)} pose le câble`}` : ''}</small><div class="ligne"><span></span><span><button data-accepter="${p.id}">Accepter</button> <button data-refuser="${p.id}">Refuser</button></span></div></div>`; }).join('');
  const mes = m.contrats.filter(c => c.de === j.id || c.vers === j.id).map(c => { const vend = c.de === j.id, a = m.iles[vend ? c.vers : c.de];
    return `<div class="carte ligne"><span>${vend ? '➡️ Vente à' : '⬅️ Achat à'} <b>${esc(a.nom)}</b> : ${c.qte} ${RES[c.res].icone} × ${c.prix} € <small>(${c.mois} mois${m.cours ? `, cours ${euros(S.prix(m, c.res))}` : ''})${S.suspendu(m, c) ? ' · <span class="mal">suspendu : ' + portFerme(j, a) + '</span>' : ''}</small></span><button data-rompre="${c.id}" title="Rompre (relations −15 environ)">✖</button></div>`; }).join('');
  const ferries = S.lignes(m, j.id).map(([a, b]) => { const x = m.iles[a === j.id ? b : a];
    return `<div class="carte ligne"><span>⛴️ <b>${esc(x.nom)}</b><br><small>${S.ferry(m, a, b) ? 'en service' : `<span class="mal">à l’arrêt : ${S.portsFermes(j) || S.portsFermes(x) ? portFerme(j, x) : 'un port est hors service'}</span>`} · entretien ${fmt(S.entretienFerry(m, a, b))} €/mois</small></span><button data-fermer-ferry="${x.id}">Fermer</button></div>`; }).join('');
  const dejaF = S.lignes(m, j.id).some(l => l.includes(cible.id));
  return `${cours()}${sousSol()}<h3>Propositions des autres îles</h3>${prop || '<small>Aucune pour l’instant.</small>'}
  <h3>Vos contrats</h3>${mes || '<small>Aucun contrat.</small>'}
  <h3>Proposer un contrat</h3><div class="carte">
  <div class="ligne"><select id="fIle" aria-label="Île">${ia.map(i => `<option value="${i.id}" ${i.id === form.ile ? 'selected' : ''}>${esc(i.nom)}</option>`).join('')}</select>
  <select id="fSens" aria-label="Sens"><option value="acheter" ${form.sens === 'acheter' ? 'selected' : ''}>J’achète</option><option value="vendre" ${form.sens === 'vendre' ? 'selected' : ''}>Je vends</option></select>
  <select id="fRes" aria-label="Ressource">${Object.entries(RES).map(([k, R]) => `<option value="${k}" ${k === form.res ? 'selected' : ''}>${R.icone} ${R.nom}</option>`).join('')}</select></div>
  <div class="ligne" style="margin-top:6px"><label>Quantité/mois <input id="fQte" type="number" min="1" value="${form.qte}" style="width:64px"></label><label>Prix € <input id="fPrix" type="number" min="0.1" step="0.5" value="${form.prix}" style="width:64px"></label>
  <label>Durée <select id="fMois">${[6, 12, 24].map(x => `<option ${x === form.mois ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
  <p><small>${esc(cible.nom)} : solde ${signe(sol(cible))} ${RES[form.res].icone} · vous : ${signe(sol(j))} · ${m.cours ? 'cours du mois' : 'prix de référence'} ${euros(S.prix(m, form.res))} · relations ${relationTxt(cible)}${S.embargo(m, cible.id, j.id) ? ' · <span class="mal">embargo</span>' : ''}<br>
  ${tr.raison ? `<span class="mal">${tr.raison}</span>` : tr.cout ? `Il faut poser un ${form.res === 'eau' ? 'aqueduc sous-marin' : 'câble sous-marin'} : ${fmt(tr.cout)} €, payés par vous.` : RES[form.res].reseau ? 'Le câble existe déjà.' : 'Livraison par cargo.'}</small></p>
  <div class="ligne"><span class="doux">Total : <span id="fTotal">${fmt(form.qte * form.prix)}</span> €/mois</span><button id="fProposer">Proposer</button></div></div>
  <h3>Lignes de ferry</h3><small>Entre deux ports en service : les touristes de chaque île viennent deux fois plus volontiers chez l’autre, et la ligne entretient les relations. Chaque île paie son entretien.</small>
  ${ferries}
  <div class="carte ligne"><span>Vers <b>${esc(cible.nom)}</b><br><small>${fmt(S.coutFerry(m, j.id, cible.id))} €, puis ${fmt(S.entretienFerry(m, j.id, cible.id))} €/mois</small></span><button id="fFerry" ${dejaF ? 'disabled' : ''}>⛴️ ${dejaF ? 'Ligne ouverte' : 'Ouvrir la ligne'}</button></div>
  ${lignesAeriennes()}
  <h3>Marché de ${esc(cible.nom)} <small>(${PROFILS[cible.profil]?.nom || ''})</small></h3><table><tr><th></th><th>Solde</th><th>Vend dès</th><th>Achète jusqu’à</th></tr>
  ${Object.entries(RES).map(([k, R]) => { const s = cible.bilan[k].solde, p = S.prixIA(m, cible, j, k); return `<tr><td>${R.icone} ${R.nom.split(' ')[0]}</td><td class="${s < 0 ? 'mal' : s > 0 ? 'bon' : ''}">${signe(s)}</td><td>${s > 0 ? '~' + Math.round(p.vend) + ' €' : '—'}</td><td>${s < 0 ? '~' + Math.round(p.achete) + ' €' : '—'}</td></tr>`; }).join('')}</table><small>Estimations : la rivalité et les relations les font varier.</small>
  ${dirigeants()}`; // ia
}
// ── Les dirigeants des îles IA et « ce que pense l'île » (graphismes/ville/ia/) ─ // ia
const DIR_ICONE = { conquerant: '⚔️', batisseuse: '🏛️', marchand: '⚖️', savante: '🔬', pionnier: '🧭', gardien: '🛡️' };
const AGENDA = { conquerant: 'Loi du plus fort', batisseuse: 'Cité parfaite', marchand: 'Routes de l’or', savante: 'Lumières', pionnier: 'Nouvelle frontière', gardien: 'Forteresse' };
const NOMS_IA = { crise: '🚨 Crise', tresorier: '💶 Trésorier', stratege: '🎯 Stratège', specialisation: '🔬 Spécialisations', recherche: '🔬 Recherche', batisseur: '🏗️ Bâtisseur', urbaniste: '📐 Urbaniste', negociant: '🤝 Négociant', diplomate: '🕊️ Diplomate', etatmajor: '⚔️ État-major', militaire: '⚔️ État-major' };
const dirIcone = (i) => (DIRIGEANTS[i.dirigeant?.cle] ? `<span data-dirigeant="${i.dirigeant.cle}" title="${esc(DIRIGEANTS[i.dirigeant.cle].nom)} : ${esc(DIRIGEANTS[i.dirigeant.cle].style)}">${DIR_ICONE[i.dirigeant.cle]}</span>` : '');
/** L'humeur de l'île envers le joueur : { agenda, raisons } du Diplomate s'il l'expose, sinon l'agenda du dirigeant et aucune raison. */
function humeurDe(i) {
  const D = DIRIGEANTS[i.dirigeant?.cle], h = (S.humeur ?? Dip.humeur)?.(m, i, j);
  return { agenda: h?.agenda || (D ? `« ${AGENDA[i.dirigeant.cle]} » : aime ${D.aime}, déteste ${D.deteste}.` : ''), raisons: (h?.raisons || []).slice(0, 2) };
}
const allies = (i) => (m.alliances || []).map(k => k.split('|').map(Number)).filter(l => l.includes(i.id)).map(l => m.iles[l[0] === i.id ? l[1] : l[0]]).filter(Boolean);
const vuePensees = { ile: null, ia: '' };
/** La trace des IA de l'île (ile.pensees : mois, ia, texte, refus en rouge), filtrable par IA. */
function penseesHtml(i) {
  const l = i.pensees || [], ias = [...new Set(l.map(p => p.ia))], f = l.filter(p => !vuePensees.ia || p.ia === vuePensees.ia);
  return `<div class="pensees" data-ile-pensees="${i.id}"><div class="ligne"><b>💭 Ce que pense ${esc(i.nom)}</b><select id="pFiltre" aria-label="Filtrer par IA"><option value="">Toutes les IA</option>${ias.map(k => `<option value="${esc(k)}" ${k === vuePensees.ia ? 'selected' : ''}>${NOMS_IA[k] || esc(k)}</option>`).join('')}</select></div>
  ${f.map(p => `<div class="${p.refus ? 'mal' : ''}"><small>${dateTxt(p.mois)}</small> <b>${NOMS_IA[p.ia] || esc(p.ia)}</b> · ${p.refus ? '✖ ' : ''}${esc(p.texte)}</div>`).join('') || '<small>Rien encore : l’île n’a pas encore noté ses choix.</small>'}</div>`;
}
const boutonPensees = (i) => `<button data-pensees="${i.id}" ${vuePensees.ile === i.id ? 'class="on"' : ''}>💭 Ce que pense l’île</button>`;
/** Les dirigeants de l'archipel (onglet Commerce) : dirigeant et style, agenda, 2 raisons d'humeur, alliances, ce que pense l'île. */
function dirigeants() {
  return `<h3>Les dirigeants de l’archipel</h3><small>Chaque île a son dirigeant, tiré au hasard en début de partie. Deux îles à plus de 60 de relations s’allient : 10 % de remise et refus commun des embargos.</small>
  ${m.iles.filter(i => i.ia).map(i => { const D = DIRIGEANTS[i.dirigeant?.cle], h = humeurDe(i), al = allies(i);
    return `<div class="carte" data-ile-dirigeant="${i.id}"><div class="ligne"><b>${esc(i.nom)}</b><span>${relationTxt(i)}${al.includes(j) ? ' <span class="bon">🤝 alliée</span>' : ''}</span></div>
    <small>${D ? `${dirIcone(i)} <b>${esc(D.nom)}</b> · ${esc(D.style)}` : 'Dirigeant inconnu'}${h.agenda ? `<br>🎯 ${esc(h.agenda)}` : ''}${h.raisons.map(r => `<br>• ${esc(r)}`).join('')}${al.filter(x => x !== j).length ? `<br>🤝 Alliée de ${al.filter(x => x !== j).map(x => esc(x.nom)).join(', ')}` : ''}</small>
    <div class="ligne"><span></span>${boutonPensees(i)}</div>${vuePensees.ile === i.id ? penseesHtml(i) : ''}</div>`; }).join('')}`;
}
function recherche() {
  const T = TECHS.find(x => x.id === j.recherche), dispo = S.techsDispo(j);
  const debloque = (id) => [...Object.entries(TYPES).filter(([, x]) => x.tech === id).map(([, x]) => x.nom), ...Object.keys(TYPES).flatMap(b => specialitesDe(b)).filter(s => s.tech === id).map(s => `${s.icone} ${s.nom}`)];
  return `<h3>Points de recherche : ${Math.floor(j.rp)} 🔬 <small>(+${fmt(j._t.recherche * (1 + (j.bonus?.recherche || 0)))} par mois)</small></h3>
  ${j._t.recherche ? '' : '<p class="mal">Aucun campus en service : bâtissez un campus et spécialisez-le pour chercher.</p>'}
  ${courseEcran()}
  ${T ? `<div class="carte">En cours : <b>${T.nom}</b> — ${Math.floor(j.rp)} / ${T.cout}<br><progress value="${j.rp}" max="${T.cout}" style="width:100%"></progress></div>` : '<p class="doux">Choisissez une recherche : les points s’accumulent en attendant.</p>'}
  ${dispo.filter(x => !x.militaire).map(x => `<div class="carte"><div class="ligne"><b>${x.nom}</b><button data-tech="${x.id}" ${x.id === j.recherche ? 'disabled' : ''}>${x.id === j.recherche ? 'En cours' : 'Rechercher'} (${x.cout})</button></div><small>${x.desc}${debloque(x.id).length ? '<br>Débloque : ' + debloque(x.id).join(', ') : ''}</small></div>`).join('')}
  ${m.militaire ? arbreMilitaire() : ''}
  <h3>Découvertes</h3>${j.techs.length ? j.techs.map(id => `<div>✅ ${TECHS.find(x => x.id === id).nom}</div>`).join('') : '<small>Aucune.</small>'}
  ${TECHS.filter(x => !x.militaire && !j.techs.includes(x.id) && !dispo.includes(x)).map(x => `<div class="doux">🔒 ${x.nom} <small>(après ${(x.requiert || []).map(r => TECHS.find(y => y.id === r).nom).join(', ')})</small></div>`).join('')}`;
}
function archipel() {
  return `${grandCarte()}${archipelVivant()}<h3>Classement</h3><table><tr><th>Île</th><th>Hab.</th><th>Trésor<br>k€</th><th>☺</th>${m.militaire ? '<th title="Puissance militaire">⚔️</th>' : ''}<th>Rel.</th></tr>${S.classement(m).map((i, k) => `<tr${i === j ? ' style="color:var(--or)"' : ''}><td style="white-space:normal">${k + 1}. ${esc(i.nom)}</td><td>${fmt(i.pop)}</td><td>${fmt(i.tresor / 1000)}</td><td>${Math.round(i.bonheur)}</td>${m.militaire ? `<td>${fmt(i.armee.puissance)}</td>` : ''}<td>${i.ia ? relationTxt(i) : '—'}</td></tr>`).join('')}</table>
  <h3>Les îles rivales</h3>${m.iles.filter(i => i.ia).map(i => `<div class="carte"><div class="ligne"><b>${dirIcone(i)} ${esc(i.nom)}</b><span>${relationTxt(i)}${S.embargo(m, i.id, j.id) ? ' <span class="mal">⛔ embargo</span>' : ''}</span></div><small>${PROFILS[i.profil]?.nom} · ${i.quartiers.length} quartiers · ${fmt(i.touristes)} touristes · ${i.techs.length} découvertes · ${i.rivalite > 0.6 ? 'très rivale' : i.rivalite > 0.4 ? 'rivale' : 'conciliante'}<br>CO₂ ${(i.co2 || 0).toLocaleString('fr-FR')} kt/mois${i.malVue ? ' · <span class="mal">mal vue</span>' : ''} · égouts traités ${Math.round((i.traite ?? 1) * 100)} %${S.lignes(m, i.id).length ? ` · ⛴️ ${S.lignes(m, i.id).map(l => esc(m.iles[l[0] === i.id ? l[1] : l[0]].nom)).join(', ')}` : ''}</small>
  <div class="ligne"><span></span>${boutonPensees(i)}</div>${vuePensees.ile === i.id ? penseesHtml(i) : ''}</div>`).join('')}
  <small>Les relations montent avec les contrats, les ferries et le quartier diplomatique ; elles baissent si vous rompez, refusez souvent, polluez leurs côtes ou dominez l'archipel. Sous −50, une île peut décréter un embargo.</small>`;
}
function objectifs() { return `<h3>Objectifs</h3>${OBJECTIFS.map(o => `<div class="carte">${m.objectifs.includes(o.id) ? '✅' : '⬜'} ${o.nom}</div>`).join('')}${m.victoire ? '<p class="bon">🏆 Victoire ! Continuez à bâtir librement.</p>' : ''}${m.faillite ? '<p class="mal">💸 Faillite : partie perdue, vous jouez en bac à sable.</p>' : ''}`; }
function journal(titre = 'Journal') { return `<h3>${titre}</h3>${m.journal.map(x => `<div class="${esc(x.genre)}"><small>${MOIS[(x.mois - 1 + 12) % 12].slice(0, 4)}. ${2030 + Math.floor(Math.max(0, x.mois - 1) / 12)}</small> ${m.iles[x.ile] ? `<b>${esc(m.iles[x.ile].nom)}</b> · ` : ''}${esc(x.texte)}</div>`).join('') || '<small>Rien encore.</small>'}`; }
/** Le panneau du spectateur : la visite, le classement en direct (toucher une île y emmène la caméra), le journal de l'archipel. */
function spectateur() {
  return `<div class="ligne"><b>👀 Les IA jouent entre elles</b><button id="bVisite" ${visite ? 'disabled' : ''}>🎥 ${visite ? 'Visite en cours' : 'Reprendre la visite'}</button></div>
  <h3>Classement</h3><table${m.militaire ? ' style="font-size:12px"' : ''}><tr><th>Île</th><th>Hab.</th><th>Trésor</th><th title="Opinion">🗳️</th>${m.militaire ? '<th title="Puissance militaire (⚔️ rouge : en guerre)">Puiss.</th>' : ''}</tr>${S.classement(m).map((i, k) => `<tr${i.id === ileVue ? ' style="color:var(--or)"' : ''}><td><button data-aller="${i.id}" title="Aller voir ${esc(i.nom)}" style="padding:1px 6px">${k + 1}. ${esc(i.nom)}</button> ${dirIcone(i)}</td><td>${fmt(i.pop)}</td><td${m.militaire ? ' style="white-space:nowrap"' : ''}>${fmt(i.tresor / 1000)} k€</td><td>${Math.round(i.opinion)}</td>${m.militaire ? `<td class="${S.guerresDe(m, i.id).length ? 'mal' : ''}">${fmt(i.armee.puissance)}</td>` : ''}</tr>`).join('')}</table>
  ${m.militaire ? guerresArchipel() : ''}
  ${m.iles[ileVue] ? penseesHtml(m.iles[ileVue]) : ''}
  <details id="dCourbes" ${courbesVues ? 'open' : ''}><summary>📈 Les courbes de l’île</summary>${courbesVues ? courbes() : ''}</details>
  ${journal('Journal de l’archipel')}`; // ia (ce que pense l'île visitée ou touchée au classement)
}
function majOffre() { const o = S.offreEmprunt(m, j, form.montant, form.duree); $('#offre').innerHTML = offreTxt(o); $('#eEmprunter').disabled = !!o.raison; $('#eMontantV').textContent = fmt(form.montant) + ' €'; }
$('#contenu').oninput = (ev) => {
  const el = ev.target, id = el.id;
  if (id === 'taux' || el.dataset.budget) avantReglage ??= S.sauver(m);
  if (id === 'taux') { S.fixerImpots(j, el.value); el.previousElementSibling.textContent = `Impôts : ${j.taux} %`; majBarre(); return; }
  if (el.dataset.budget) { S.fixerBudget(j, el.dataset.budget, Number(el.value)); S.calculer(m, j); el.previousElementSibling.querySelector('b').textContent = Math.round(j.budget[el.dataset.budget] * 100) + ' %'; majBarre(); return; }
  if (id === 'eMontant') { form.montant = Number(el.value); majOffre(); return; }
  if (id === 'fQte') form.qte = Math.max(1, Number(el.value) || 1); if (id === 'fPrix') form.prix = Math.max(0.1, Number(el.value) || 0.1);
  if (id === 'fQte' || id === 'fPrix') $('#fTotal').textContent = fmt(form.qte * form.prix); // (sans refaire le panneau : le bouton « Proposer » resterait sourd au premier clic)
};
$('#contenu').onchange = (ev) => {
  const id = ev.target.id;
  if ((id === 'taux' || ev.target.dataset.budget) && avantReglage) { empiler(avantReglage); avantReglage = null; majBarre(); if (coteEnAttente) { coteEnAttente = false; majCote(); } return; } // (le curseur lâché : annulable)
  if (id === 'eDuree') { form.duree = Number(ev.target.value); majOffre(); return; }
  if (id === 'pFiltre') { vuePensees.ia = ev.target.value; majCote(); return; } // ia
  if (id === 'fIle') form.ile = Number(ev.target.value); if (id === 'fSens') form.sens = ev.target.value; if (id === 'fMois') form.mois = Number(ev.target.value);
  if (id === 'fRes') { form.res = ev.target.value; form.prix = S.prix(m, form.res); }
  if (['fIle', 'fSens', 'fRes', 'fMois'].includes(id)) majCote();
};
$('#contenu').onclick = (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.aller) return allerA(Number(b.dataset.aller));
  if (b.dataset.pensees) { const id = Number(b.dataset.pensees); vuePensees.ile = vuePensees.ile === id ? null : id; vuePensees.ia = ''; return majCote(); } // ia
  if (b.id === 'bVisite') { reprendreVisite(); return; }
  if (b.id === 'fProposer') { const de = form.sens === 'acheter' ? form.ile : j.id, vers = form.sens === 'acheter' ? j.id : form.ile; if (!agir(() => { const r = S.proposer(m, { de, vers, res: form.res, qte: form.qte, prix: form.prix, mois: form.mois }); return r.ok ? '' : r.raison; }, 'Contrat accepté !')) majCote(); } // (refusée, elle peut revenir avec une contre-offre)
  else if (b.id === 'fFerry') agir(() => S.ouvrirFerry(m, j, form.ile), 'Ligne de ferry ouverte');
  else if (b.dataset.fermerFerry) { if (confirm('Fermer cette ligne de ferry ? Rien n’est remboursé.')) agir(() => S.fermerFerry(m, j, Number(b.dataset.fermerFerry)), 'Ligne fermée'); }
  else if (b.id === 'eEmprunter') agir(() => S.emprunter(m, j, form.montant, form.duree), `Prêt accordé : ${fmt(form.montant)} €`);
  else if (b.dataset.rembourser) agir(() => S.rembourser(m, j, Number(b.dataset.rembourser)), 'Prêt remboursé');
  else if (b.dataset.accepter) { if (!agir(() => S.accepterProposition(m, Number(b.dataset.accepter)), 'Contrat signé')) majCote(); } // (refusée : la proposition est retirée)
  else if (b.dataset.refuser) { S.refuserProposition(m, Number(b.dataset.refuser)); majTout(); }
  else if (b.dataset.rompre) { if (confirm('Rompre ce contrat ? Vos relations avec cette île baisseront.')) agir(() => { S.annulerContrat(m, Number(b.dataset.rompre)); return ''; }); }
  else if (b.dataset.mesure) { const k = b.dataset.mesure, oui = !j.mesures[k]; agir(() => S.mesure(m, j, k, oui), `${S.MESURES[k].nom} : ${oui ? 'c’est décidé' : 'mesure levée'}`); }
  else if (b.dataset.tech) agir(() => S.choisirRecherche(j, b.dataset.tech));
};

// ── Les premiers pas et les manques (onglet Besoins, « Ce qui manque ») ─
function aFaire() {
  const t = j._t, r = j.ratio, a = (...types) => j.quartiers.some(q => types.includes(q.type)), solde = Object.values(j.finances).reduce((s, x) => s + (x || 0), 0);
  const alerte = m.alertes.find(x => x.iles.includes(j.id)), E = S.environnement(m);
  return [
    ['energie', !a('energie'), 'Commencez par l’électricité : choisissez « Quartier électrique » dans la palette, puis une case tout près du centre-ville.'],
    ['eau', !a('aqueduc', 'dessalement'), 'Il faut de l’eau : un « Château d’eau et réseau », ou une usine de dessalement sur la côte.'],
    ['dechets', !a('dechets'), 'Les déchets s’entassent : un « Pôle déchets », un peu à l’écart des futurs logements (odeurs, camions).'],
    ['logements', !a('residentiel'), 'Des habitants : posez des quartiers résidentiels, loin des usines et des déchets.'],
    ['emplois', !a('commerce', 'industrie'), 'Des emplois : une zone commerciale (propre) ou industrielle (plus d’emplois, mais polluante).'],
    ['route', j.quartiers.some(q => !t.serv.has(q.c)), 'Un quartier n’est pas relié au centre-ville : prenez l’outil Route (R) et touchez les cases qui les séparent.'],
    ['alerte', !!alerte, alerte && `${ALERTE(alerte)[0]} dans ${alerte.mois - m.mois} mois : ${ALERTE(alerte)[1].replace(/^./, x => x.toLowerCase())}. Les dégâts se réparent depuis la fiche du quartier.`],
    ['elec', r.elec < 1, outilElec() === 'energie' ? 'Pénurie d’électricité : améliorez ou ajoutez un quartier électrique, il transforme le courant des centrales ; ou achetez du courant (onglet Commerce).' : 'Pénurie d’électricité : bâtissez une centrale (solaire, éoliennes, thermique…), ou achetez du courant (onglet Commerce).'],
    ['eauP', r.eau < 1, 'Pénurie d’eau : un second château d’eau, du dessalement, ou un contrat avec une île voisine.'],
    ['dechetsP', r.dechets < 1, 'Les déchets débordent : un pôle déchets de plus, ou achetez du traitement à une autre île.'],
    ['deficit', solde < 0 && j.tresor < 15000, 'Vous perdez de l’argent chaque mois : relevez un peu les impôts, baissez des budgets (onglet Budget), ou empruntez pour passer le cap.'],
    ['chomage', t.chomage > 0.12, `Chômage à ${Math.round(t.chomage * 100)} % : des zones commerciales ou industrielles créeront des emplois.`],
    ['egouts', j.pop > 2000 && (j.traite ?? 1) < 0.8, `Seuls ${Math.round((j.traite ?? 1) * 100)} % des égouts sont traités : une station d’épuration protège les fleuves, les plages et la santé.`],
    ['sol', Object.keys(E.sol).some(c => carte.cases[c].ile === j.id && E.sol[c] > 0.3 && !E.depol[c]), 'Un terrain pollué interdit logements, écoles et hôpitaux : inspectez-le (calque « Sol pollué ») puis « Dépolluer ».'],
    ['malades', j.pop > 1000 && (j.malades || 0) > j.pop * 0.02, `${fmt(j.malades || 0)} malades : un centre hospitalier, de la nature près des logements, moins de fumées.`],
    ['niveau3', !!(t.educ.sansEcole || t.educ.sansGrand), `${t.educ.sansEcole + t.educ.sansGrand} quartier(s) résidentiel(s) bloqué(s) au niveau 2 : il leur faut une école (spécialité d’un quartier résidentiel, elle sert ses voisins) et un campus ou un centre hospitalier à 3 cases (calque « Éducation »).`],
    ['alimentation', j.pop > 3000 && r.alimentation < 1 && !a('agricole'), 'L’alimentation manque : un quartier agricole sur terre fertile (calque « Fertilité ») en donne beaucoup, surtout l’été et l’automne.'],
    ['engrais', j.quartiers.some(q => S.engrais(q, q.specs.slice(0, S.slots(q)))), 'Les engrais de vos quartiers agricoles au niveau 2 encrassent leur sol et le fleuve : l’amélioration « Agriculture biologique » les supprime.'],
    ['malVue', !!j.malVue, 'Vos émissions de CO₂ indignent l’archipel : énergies propres, pôle de transports, moins d’industrie lourde.'],
    ['bonheur', j.bonheur < 45, 'Les habitants sont mécontents : parcs et loisirs, impôts plus doux, moins de nuisances près des logements.'],
    ['trafic', t.congestion > 1, 'Les routes saturent : un pôle de transports, un port, des routes, ou des arrêts de bus et de tram (fiche d’un quartier).'],
    ...alertesSousSol(),
    ...S.alertesVie(j).map(([k, txt]) => [k, true, txt]),
  ];
}
// ── Le panneau Politique : lois, opinion, élections (graphismes/ville/politique.js) ─
const pctOp = (x) => `${Math.round(x * 100)} %`, ptsOp = (x) => `<b class="${x > 0.5 ? 'bon' : x < -0.5 ? 'mal' : ''}">${x > 0 ? '+' : ''}${x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b>`;
const genresTxt = (avis, signe) => Object.entries(avis).filter(([, x]) => x * signe > 0).map(([g, x]) => `${P.GENRES[g]} ${x > 0 ? '+' : ''}${x}`).join(', ') || 'personne';
function politique() {
  const O = j._opinion, f = O.f, c = O.causes, bloque = j.mandat.bloque, n = P.avantElection(m.mois), M = f.manques;
  const manque = [['⚡ électricité', M.elec], ['💧 eau', M.eau], ['🏥 soins', M.soins], ['🎓 écoles', M.ecoles], ['🚗 bouchons', f.bouchons]].filter(([, x]) => x > 0.02).map(([nom, x]) => `${nom} ${pctOp(x)}`).join(', ');
  const EVTS = { greve: '✊ grève', manif: '📢 manifestation', scandale: '📰 scandale', fete: '🎆 fête nationale', noel: '🎄 marché de Noël', carnaval: '🎭 carnaval', musique: '🎵 fête de la musique', epidemie: '🦠 épidémie', match: '⚽ match', guerre: '⚔️ guerre', opposition: '📣 l’opposition dénonce la guerre', victoire: '🎖️ victoire', defaite: '💔 défaite' };
  Object.assign(EVTS, { jeux: '🏟️ les Jeux', expo: '🎡 Exposition universelle', fiasco: '🎪 fête ratée' }); // idees
  const loi = (id, L) => { const vote = j.lois.includes(id), pop = P.popularite(id, O.poids);
    return `<div class="carte loi${vote ? ' vote' : ''}"><div class="ligne"><b>${L.icone} ${esc(L.nom)}</b><span>${fmt(P.coutLoi(id, j.pop))} €/mois</span></div>
    <small>${esc(L.desc)}<br>👍 ${genresTxt(L.avis, 1)} · 👎 ${genresTxt(L.avis, -1)} · chez vous ${ptsOp(pop)}</small>
    <div class="ligne"><span>${vote ? '<b class="bon">✔ En vigueur</b>' : ''}</span>${vote ? `<button data-abroger="${id}">Abroger</button>` : `<button data-voter="${id}" ${bloque ? 'disabled title="Mandat bloqué jusqu’aux prochaines élections"' : ''}>🗳️ Voter</button>`}</div></div>`; };
  return `<h3>Opinion de l'île : ${Math.round(j.opinion)} %</h3>
  <div class="jaugeOp" role="meter" aria-valuenow="${Math.round(j.opinion)}" aria-valuemin="0" aria-valuemax="100" aria-label="Opinion"><b style="width:${j.opinion}%;background:${j.opinion >= P.MANDAT.majorite ? 'var(--vert)' : 'var(--rouge)'}"></b><i style="left:${P.MANDAT.majorite}%"></i></div>
  <small>Ce mois-ci, les habitants penchent vers <b>${Math.round(O.cible)} %</b> : l’opinion s’en rapproche d’un quart chaque mois. Calque « 🗳️ Opinion des quartiers » : quartier par quartier.</small>
  <table class="causes">
  <tr><td>💼 Services et emplois</td><td>${ptsOp(c.services)}</td></tr><tr><td colspan="2"><small>chômage ${pctOp(f.chomage)}${Math.abs(f.billet || 0) > 0.5 ? ` · billet des transports ${ptsOp(f.billet)}` : ''}${manque ? ` · manque : ${manque}` : ' · rien ne manque'}</small></td></tr>
  <tr><td>🧾 Impôts et lois</td><td>${ptsOp(c.lois)}</td></tr><tr><td colspan="2"><small>impôts à ${j.taux} % (jugé normal : 9 %) · ${j.lois.length ? j.lois.map(id => P.LOIS[id].icone).join(' ') + ' en vigueur' : 'aucune loi'}</small></td></tr>
  <tr><td>🌳 Cadre de vie</td><td>${ptsOp(c.cadre)}</td></tr><tr><td colspan="2"><small>pollution et nature du voisinage, loisirs ${pctOp(f.loisirs)}${f.sinistres ? `, ${pctOp(f.sinistres)} des quartiers sinistrés` : ''}, vue sur la mer</small></td></tr>
  <tr><td>🎉 Événements</td><td>${ptsOp(c.evenements)}</td></tr><tr><td colspan="2"><small>${Object.keys(f.evts).filter(k => EVTS[k]).map(k => EVTS[k]).join(', ') || 'rien en ce moment'}</small></td></tr></table>
  <h3>Élections</h3>
  <div class="carte${bloque ? ' alerte' : ''}">🗳️ Prochaine élection dans <b>${n} mois</b> (${dateTxt(m.mois + n)}) : il faut ${P.MANDAT.majorite} % des voix.
  ${j.mandat.score != null ? `<br>Dernière élection (${dateTxt(j.mandat.mois)}) : <b class="${bloque ? 'mal' : 'bon'}">${j.mandat.score} %</b>, ${bloque ? 'battu' : 'réélu'}.` : ''}
  ${bloque ? `<br><b class="mal">Mandat bloqué jusqu’en ${dateTxt(m.mois + n)}</b> : aucune nouvelle loi, impôts encaissés −${P.MANDAT.impots * 100} %. Les lois en vigueur restent (abrogeables).` : ''}</div>
  <h3>Lois en vigueur : ${fmt(P.coutLois(j.lois, j.pop))} €/mois</h3><small>Chaque loi coûte chaque mois (selon la population) et plaît à certains quartiers, déplaît à d’autres.</small>
  ${Object.entries(P.FAMILLES).filter(([k]) => k !== 'defense' || m.militaire).map(([k, nom]) => `<h3>${nom}</h3>${Object.entries(P.LOIS).filter(([, L]) => L.famille === k && (!L.vie || m.vie)).map(([id, L]) => loi(id, L)).join('')}`).join('')}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-voter], button[data-abroger]'); if (!b) return;
  if (b.dataset.voter) agir(() => P.voter(j, b.dataset.voter) || (S.calculer(m, j), ''), `Loi votée : ${P.LOIS[b.dataset.voter].nom}`);
  else agir(() => P.abroger(j, b.dataset.abroger) || (S.calculer(m, j), ''), `Loi abrogée : ${P.LOIS[b.dataset.abroger].nom}`);
});
export { DIR_ICONE, majCote, majCoteHorsSaisie, montrerOnglet, onglet, oublierReglage, vuePensees };
