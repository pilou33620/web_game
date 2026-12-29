// Le mode militaire : l'onglet Armée, l'arbre militaire, les fiches de la base et des défenses.
// (Découpé de jeu.js : l'état de la partie (m, j…) y reste ; il est lu ici par ses exports, jamais réaffecté.)
import { TYPES, TECHS } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt } from './commun.js';
import { agir, depense, etatTxt, j, m } from './jeu.js';
import { majCote } from './panneau.js';

// ── Le mode militaire : l'onglet Armée, l'arbre militaire, les fiches de la base et des défenses (graphismes/ville/militaire.js) ─
const formMil = { type: 'raid', cible: null, unites: null, guerre: null };
const oublierForces = () => { Object.assign(formMil, { cible: null, unites: null, guerre: null }); };
const nomIle = (id) => (id < 0 ? 'pirates' : esc(m.iles[id].nom));
const PHASES = { aller: 'en route', combat: 'au combat', retour: 'sur le retour' };
const UNITE_TXT = (u) => `${S.UNITES[u.modele].icone} <b>${esc(S.UNITES[u.modele].nom)}</b> ×${u.n}`;
/** Ce qu'une technologie militaire débloque : unités, niveau de base, défenses, améliorations. */
const debloqueMil = (id) => [...Object.values(S.UNITES).filter(U => U.tech === id).map(U => `${U.icone} ${U.nom}`), ...TYPES.militaire.niveaux.map((N, k) => N.tech === id && `⚔️ base niveau ${k + 1} (${N.nom})`).filter(Boolean),
  ...Object.values(S.DEFENSES).filter(D => D.tech === id).map(D => `${D.icone} ${D.nom}`)];
/** La branche militaire de la recherche, en arbre : rang 1 (sans prérequis), rang 2… ; toucher une technologie disponible la lance. */
function arbreMilitaire() {
  const MIL = TECHS.filter(x => x.militaire), rang = {}, r = (t) => rang[t.id] ??= 1 + Math.max(0, ...(t.requiert || []).map(id => r(TECHS.find(x => x.id === id))));
  MIL.forEach(r); const dispo = S.techsDispo(j), n = Math.max(...Object.values(rang));
  return `<h3>⚔️ Branche militaire <small>(${MIL.filter(x => j.techs.includes(x.id)).length} / ${MIL.length})</small></h3><div class="arbre">${Array.from({ length: n }, (_, k) => `<div class="rang" data-rang="Rang ${k + 1}">${MIL.filter(x => rang[x.id] === k + 1).map(x => {
    const fait = j.techs.includes(x.id), ok = dispo.includes(x), d = debloqueMil(x.id);
    return `<button class="tech ${fait ? 'fait' : ''} ${x.id === j.recherche ? 'encours' : ''}" data-tech="${x.id}" ${fait || !ok || x.id === j.recherche ? 'disabled' : ''} title="${esc(x.desc + (x.requiert ? ` Après : ${x.requiert.map(id => TECHS.find(y => y.id === id).nom).join(', ')}.` : ''))}">${fait ? '✅' : ok ? '🔬' : '🔒'} <b>${esc(x.nom)}</b> <small>${fait ? 'découverte' : x.id === j.recherche ? 'en cours' : `${x.cout} 🔬`}${d.length ? ' · ' + esc(d.join(', ')) : ''}</small></button>`; }).join('')}</div>`).join('')}</div>`;
}
/** Les guerres en cours et les menaces de l'archipel (spectateur). */
function guerresArchipel() {
  const g = m.guerres.filter(x => x.paix == null), men = m.menaces;
  return `<h3>⚔️ Guerres et menaces</h3>${g.map(x => `<div>⚔️ ${nomIle(x.a)} contre ${nomIle(x.b)} <small>depuis ${m.mois - x.debut} mois</small></div>`).join('') || '<small>L’archipel est en paix.</small>'}${men.map(x => `<div>🏴‍☠️ ${x.type === 'pirates' ? 'Pirates' : 'Envahisseurs'} sur ${nomIle(x.ile)}</div>`).join('')}`;
}
function armee() {
  const A = j.armee, b = S.baseDe(j), N = b && TYPES.militaire.niveaux[b.niveau - 1], suiv = b && TYPES.militaire.niveaux[b.niveau], guerres = S.guerresDe(m, j.id);
  const ennemis = guerres.map(g => (g.a === j.id ? g.b : g.a)), autres = m.iles.filter(i => i !== j);
  if (formMil.cible == null || !ennemis.includes(formMil.cible)) formMil.cible = ennemis[0] ?? null;
  if (formMil.guerre == null || formMil.guerre === j.id) formMil.guerre = autres[0].id;
  const eligibles = formMil.type === 'escorte' || formMil.cible != null ? S.unitesPour(j, formMil.type) : [];
  const coches = formMil.unites ?? new Set(eligibles.map(u => u.id)); // (null : toutes les unités disponibles)
  const choisies = eligibles.filter(u => coches.has(u.id)).map(u => u.id), cible = formMil.type === 'escorte' ? j.id : formMil.cible;
  const raisonM = cible == null ? 'Aucune guerre en cours' : S.peutLancer(m, j, formMil.type, cible, choisies);
  let h = `<h3>⚔️ Base militaire</h3>`;
  h += !b ? '<div class="carte">Pas encore de base : bâtissez-la depuis la palette (rubrique ⚔️ Défense), une par île. Elle emploie, consomme de l’électricité et fait du bruit.</div>'
    : `<div class="carte"><div class="ligne"><span><b>Niveau ${b.niveau} : ${esc(N.nom)}</b>${b.etat !== 'actif' ? ` · ${etatTxt(b)}` : ''}<br><small>${suiv ? `Niveau ${b.niveau + 1} : ${esc(suiv.nom)}${suiv.tech && !j.techs.includes(suiv.tech) ? ` (recherche : ${TECHS.find(x => x.id === suiv.tech).nom})` : ''}` : 'Niveau maximum'}</small></span>${suiv ? `<button data-mil="ameliorerBase" ${b.etat !== 'actif' || j.tresor < S.coutAmelioration(b) || (suiv.tech && !j.techs.includes(suiv.tech)) ? 'disabled' : ''}>⬆️ ${fmt(S.coutAmelioration(b))} €</button>` : ''}</div></div>`;
  h += `<table><tr><td>Puissance</td><td><b>${fmt(A.puissance)}</b></td></tr><tr><td>Unités</td><td>${A.unites.length} / ${S.maxUnites(j)}</td></tr><tr><td>Soldats (pris aux actifs)</td><td>${fmt(S.soldats(j))}</td></tr><tr><td>Entretien des unités et défenses</td><td class="mal">${fmt(S.entretienArmee(j))} €/mois</td></tr></table>
  <small>Les lois de défense (service militaire, budget de défense, pacifisme, défense civile) sont dans l’onglet 🏛️ Politique.</small>`;
  // les guerres
  h += `<h3>⚔️ Guerres</h3>${guerres.map(g => { const e = g.a === j.id ? g.b : g.a; return `<div class="carte ligne alerte"><span>En guerre contre <b>${esc(m.iles[e].nom)}</b><br><small>depuis ${m.mois - g.debut} mois · sa puissance ${fmt(m.iles[e].armee.puissance)}${g.offre === e ? ' · <b class="bon">elle propose la paix</b>' : ''}</small></span><button data-paix="${e}">🕊️ ${g.offre === e ? 'Accepter la paix' : 'Proposer la paix'}</button></div>`; }).join('') || '<small>Aucune guerre.</small>'}
  <div class="carte"><div class="ligne"><select id="mGuerre" aria-label="Île">${autres.map(i => `<option value="${i.id}" ${i.id === formMil.guerre ? 'selected' : ''}>${esc(i.nom)} (⚔️ ${fmt(i.armee.puissance)})</option>`).join('')}</select><button data-mil="declarer" ${S.peutDeclarer(m, j.id, formMil.guerre) ? 'disabled' : ''}>⚔️ Déclarer la guerre</button></div>
  <small>${esc(S.peutDeclarer(m, j.id, formMil.guerre)) || 'La guerre coupe le commerce et les ferries avec elle, inquiète l’archipel et pèse sur l’opinion (l’opposition s’en sert).'}</small></div>`;
  // les missions
  h += `<h3>🎯 Missions</h3>${m.missions.filter(x => x.camp === j.id).map(x => `<div class="carte ligne"><span>${S.MISSIONS[x.type]?.icone || '🛡️'} <b>${S.MISSIONS[x.type]?.nom || 'Défense'}</b> ${x.cible !== j.id ? `sur ${nomIle(x.cible)}` : ''}<br><small>${PHASES[x.phase]} · ${x.unites.length} unité${x.unites.length > 1 ? 's' : ''}</small></span>${x.phase !== 'retour' && x.type !== 'defense' ? `<button data-rappeler="${x.id}">Rappeler</button>` : ''}</div>`).join('')}
  <div class="carte"><div class="ligne"><select id="mType" aria-label="Mission">${Object.entries(S.MISSIONS).map(([k, x]) => `<option value="${k}" ${k === formMil.type ? 'selected' : ''}>${x.icone} ${x.nom}</option>`).join('')}</select>
  ${formMil.type === 'escorte' ? '<span class="doux">vos ferries</span>' : `<select id="mCible" aria-label="Cible">${ennemis.map(id => `<option value="${id}" ${id === formMil.cible ? 'selected' : ''}>${esc(m.iles[id].nom)}</option>`).join('') || '<option>— aucune guerre —</option>'}</select>`}</div>
  <small>${esc(S.MISSIONS[formMil.type].desc)}</small>
  ${eligibles.map(u => `<div><label><input type="checkbox" data-u="${u.id}" ${coches.has(u.id) ? 'checked' : ''}> ${UNITE_TXT(u)}</label></div>`).join('') || '<p><small>Aucune unité disponible pour cette mission.</small></p>'}
  <div class="ligne"><small class="${raisonM ? 'mal' : 'bon'}">${esc(raisonM || 'Prêt au départ')}</small><button data-mil="lancer" ${raisonM ? 'disabled' : ''}>🚀 Lancer</button></div></div>`;
  // les unités, le recrutement
  h += `<h3>🪖 Unités</h3>${A.unites.map(u => `<div class="carte unite"><span>${UNITE_TXT(u)} <small>${u.ou === 'mission' ? 'en mission' : u.ou === 'port' ? 'au port' : 'à la base'}${S.ameliorations(j, u.type).length ? ' · ' + S.ameliorations(j, u.type).join(', ') : ''}</small></span>${u.ou !== 'mission' ? `<button data-licencier="${u.id}" title="Dissoudre (sans remboursement)">✖</button>` : ''}</div>`).join('') || '<small>Aucune unité.</small>'}
  <h3>Recruter</h3>${Object.entries(S.TYPES_UNITE).map(([t, nomT]) => `<b>${nomT}</b>${Object.entries(S.UNITES).filter(([, U]) => U.type === t).map(([k, U]) => { const r = S.peutRecruter(m, j, k);
    return `<div class="choix"><span>${U.icone} <b>${esc(U.nom)}</b> · ${fmt(S.coutUnite(j, k))} € · ${U.entretien} €/mois<br><small>force ${U.force} · défense ${U.def} · ×${U.n}${U.equipage ? ` · ${U.equipage} soldats` : ' · sans soldat'}${U.capacite ? ` · emporte ${U.capacite} unités` : ''}${r ? `<br><i>${esc(r)}</i>` : ''}</small></span><button data-recruter="${k}" ${r ? 'disabled' : ''}>Recruter</button></div>`; }).join('')}`).join('')}`;
  // les défenses et les menaces
  h += `<h3>🛡️ Défenses</h3>${A.defenses.map(d => `<div>${S.DEFENSES[d.type].icone} ${esc(S.DEFENSES[d.type].nom)} · niveau ${d.niveau}</div>`).join('') || '<small>Aucune : posez-en depuis la palette (portée ' + S.porteeDefense(j) + ' case(s) avec vos recherches).</small>'}
  <h3>🏴‍☠️ Menaces</h3>${m.menaces.filter(x => x.ile === j.id).map(x => `<div class="carte alerte">${x.type === 'pirates' ? '🏴‍☠️ Des pirates' : '🏴 Des envahisseurs'} attaquent votre île : vos unités à la base, vos défenses et vos escortes les combattent.</div>`).join('') || '<small>Aucune menace sur votre île.</small>'}`;
  return h;
}
function ficheBase(q, ile) {
  const N = TYPES.militaire.niveaux;
  return `<h3>⚔️ ${esc(N[q.niveau - 1].nom)}</h3><small>${N.map((x, k) => `${k + 1 <= q.niveau ? '✅' : '⬜'} ${k + 1}. ${esc(x.nom)}${x.tech ? ` <i>(${TECHS.find(t => t.id === x.tech).nom})</i>` : ''}`).join('<br>')}</small>
  <p>Puissance de ${esc(ile.nom)} : <b>${fmt(ile.armee?.puissance || 0)}</b> · ${ile.armee?.unites.length || 0} unité(s)${ile === j ? ' <button data-f="armee">⚔️ Onglet Armée</button>' : ''}</p>`;
}
function ficheDefense({ defense: d, ile }) {
  const D = S.DEFENSES[d.type], p = S.porteeDefense(ile), moi = ile === j, robot = d.niveau >= 3 && ile.techs.includes('robotique_mil');
  return `<h2>${D.icone} ${esc(D.nom)} <small>${esc(ile.nom)} · niveau ${d.niveau}${robot ? ' · robotisée' : ''}</small></h2><div>${esc(D.desc)}</div>
  <div>🎯 Portée <b>${p} case${p > 1 ? 's' : ''}</b> · force ${fmt(S.forceDefense(ile, d))} · entretien ${fmt(D.entretien * d.niveau)} €/mois</div>
  <small>La portée grandit avec l’artillerie, le radar et les missiles ; au niveau 3, la robotique militaire la robotise (+50 %). Calque « 🛡️ Défenses » : ce qu’elles couvrent.</small>
  ${moi ? `<div class="ligne" style="margin-top:8px"><span></span><span>${d.niveau < 3 ? `<button data-f="ameliorerDefense" ${j.tresor < S.coutAmeliorationDefense(d) ? 'disabled' : ''}>⬆️ Améliorer (${fmt(S.coutAmeliorationDefense(d))} €)</button> ` : ''}<button data-f="demolir">🧨 Démolir</button></span></div>` : ''}`;
}
$('#contenu').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-mil], button[data-recruter], button[data-licencier], button[data-paix], button[data-rappeler]'); if (!b) return;
  const d = b.dataset;
  if (d.recruter) agir(() => S.recruter(m, j, d.recruter), `${S.UNITES[d.recruter].nom} : recrutés`);
  else if (d.licencier) agir(() => S.licencier(m, j, d.licencier), 'Unité dissoute');
  else if (d.paix) agir(() => S.faireLaPaix(m, j, Number(d.paix)), 'La paix est signée');
  else if (d.rappeler) agir(() => S.rappeler(m, j, d.rappeler), 'Mission rappelée');
  else if (d.mil === 'ameliorerBase') agir(depense(() => S.ameliorer(m, j, S.baseDe(j).c), 'Base : amélioration lancée'), 'Base : amélioration lancée');
  else if (d.mil === 'declarer' && confirm(`Déclarer la guerre à ${m.iles[formMil.guerre].nom} ?`)) agir(() => S.declarerGuerre(m, j, formMil.guerre), `Guerre déclarée à ${m.iles[formMil.guerre].nom}`);
  else if (d.mil === 'lancer') { const ids = S.unitesPour(j, formMil.type).filter(u => !formMil.unites || formMil.unites.has(u.id)).map(u => u.id); if (agir(() => S.lancerMission(m, j, formMil.type, formMil.type === 'escorte' ? j.id : formMil.cible, ids), `${S.MISSIONS[formMil.type].nom} : les unités partent`)) formMil.unites = null; }
});
$('#contenu').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.id === 'mType') { formMil.type = el.value; formMil.unites = null; }
  else if (el.id === 'mCible') { formMil.cible = Number(el.value); formMil.unites = null; }
  else if (el.id === 'mGuerre') formMil.guerre = Number(el.value);
  else if (el.dataset.u) { formMil.unites ??= new Set(S.unitesPour(j, formMil.type).map(u => u.id)); if (el.checked) formMil.unites.add(el.dataset.u); else formMil.unites.delete(el.dataset.u); }
  else return;
  majCote();
});
export { arbreMilitaire, armee, ficheBase, ficheDefense, guerresArchipel, oublierForces };
