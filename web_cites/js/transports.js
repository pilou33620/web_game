// La gestion des transports : l'onglet « Transports » (lignes, fréquences, billet, camions, avenues, parkings relais), la caméra qui suit une ligne,
// et ce que le moteur en montre (graphismes/ville/transports.js décide). L'état de la partie (m, j…) reste dans jeu.js.
import { TYPES } from '../graphismes/ville/donnees.js';
import { voirie } from './soussol.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, signe } from './commun.js';
import { agir, basculer, basculerCalque, carte, choisirOutil, depense, e, grid, j, m, outil, voirCase } from './jeu.js';
import { majCote, onglet } from './panneau.js';

// ── Ce que voit le moteur ────────────────────────────────────
const VUE = { rare: { n: 1, v: 0.6 }, normale: { n: 1, v: 1 }, renforcee: { n: 2, v: 1 } }; // (véhicules à l'image et vitesse, selon la fréquence)
/** Comment montrer une ligne : { cle, n véhicules, v vitesse }. */
const vueLigne = (ile, genre, l) => { const cle = S.cleLigne(genre, l.a, l.b); return { cle, ...VUE[S.frequenceDe(ile, cle)] }; };
/** Un ferry : chaque île règle ses départs, la plus généreuse se voit. */
const vueFerry = (a, b) => { const cle = S.cleLigne('ferry', a.id, b.id), [x, y] = [a, b].map(i => VUE[S.frequenceDe(i, cle)]); return { cle, n: Math.max(x.n, y.n), v: Math.max(x.v, y.v) }; };
/** Où les camions sont interdits : Map (case → 1 le jour, 2 toujours), pour e.vehicles.camions. */
function camionsVus() {
  const M = new Map();
  for (const ile of m.iles) if (ile.transports.camions !== 'partout') for (const c of [...ile.routes, ...ile.quartiers.map(q => q.c)]) { const k = S.camionsEn(carte.cases, ile, c); if (k < 1) M.set(c, k ? 1 : 2); }
  return M;
}

// ── La caméra suit une ligne ─────────────────────────────────
let suivie = null; // la clé de la ligne touchée : ses réglages sont dépliés
let suit = false;  // la caméra la suit (jusqu'à ce qu'on touche la carte)
const vehicule = (k) => e.vehicles.trains.find(t => t.cle === k)?.parts[0].position || e.vehicles.cars.find(c => c.cle === k)?.g.position || e.ferries.liste.find(f => f.cle === k)?.g.position;
function suivre(k) {
  suivie = k; const l = j._t.lignes.find(l => l.cle === k), p = vehicule(k) || (l?.cases && grid.cells[l.cases[l.cases.length >> 1]]); suit = !!p;
  if (p) { e.rig.tilt = e.rig.goalTilt = 0.45; e.rig.focus(p.x, p.z, l.genre === 'ferry' ? 18 : 8); }
}
const oublierSuivi = () => { suivie = null; suit = false; };
const lacher = () => { if (suit) { suit = false; if (onglet === 'transports') majCote(); } };
/** Branché par jeu.js, une fois le moteur prêt. */
function installerSuivi() {
  e.on('frame', (dt) => {
    if (!suit || !m || !j) return; const p = vehicule(suivie); if (!p) return;
    const T = e.rig.target, k = 1 - Math.exp(-Math.min(dt, 0.25) * 3); T.x += (p.x - T.x) * k; T.z += (p.z - T.z) * k; e.rig.apply();
  });
  e.renderer.domElement.addEventListener('pointerdown', lacher);
  addEventListener('keydown', (ev) => { if (/^(arrow.*|[zqsd]|escape)$/i.test(ev.key)) lacher(); });
}

// ── L'onglet ─────────────────────────────────────────────────
/** Le nom court d'un quartier de l'île (« Campus », « Résidentiel 2 »). */
function nomQuartier(c) {
  const q = j.quartiers.find(q => q.c === c), L = j.quartiers.filter(x => x.type === q?.type), n = (TYPES[q?.type]?.nom || '?').replace(/^(Quartier|Zone|Pôle de) /, '').replace(/ (et|de|d’) .*/, '').replace('-ville', '');
  return n[0].toUpperCase() + n.slice(1) + (L.length > 1 ? ' ' + (L.indexOf(q) + 1) : '');
}
const nomLigne = (l) => (l.genre === 'ferry' ? `Ferry de ${m.iles[l.a === j.id ? l.b : l.a].nom}` : `${S.LIGNES[l.genre].nom} ${nomQuartier(l.a)} – ${nomQuartier(l.b)}`);
const passage = (l) => { const x = S.LIGNES[l.genre].minutes[l.freq]; return x < 60 ? `toutes les ${x} min` : x === 60 ? 'toutes les heures' : `toutes les ${x / 60} h`; };
const choix = (attr, options, actuel, aide) => `<div class="tr-choix" role="group" aria-label="${aide}">${options.map(([k, n]) => `<button data-${attr}="${k}" class="${k === actuel ? 'on' : ''}" aria-pressed="${k === actuel}">${n}</button>`).join('')}</div>`;
function ligne(l) {
  const p = Math.round(l.taux * 100), ici = l.cle === suivie, F = S.FREQUENCES[l.freq];
  return `<div class="carte tr-ligne${ici ? ' on' : ''}"><button data-tr-ligne="${l.cle}" aria-expanded="${ici}"${l.genre === 'bus' || l.genre === 'tram' ? ` style="box-shadow:inset 5px 0 #${S.LIVREES[S.livree(j)[l.genre]][1].toString(16).padStart(6, '0')}"` : ''}><span><b>${S.LIGNES[l.genre].icone} ${esc(nomLigne(l))}</b><small>${passage(l)}${ici && suit ? ' · 🎥 suivie' : ''}</small></span>
    <span class="tr-jauge ${l.plein ? 'mal' : p < 15 ? 'vide' : ''}" title="${fmt(l.voyageurs)} voyageurs pour ${fmt(l.places)} places"><i style="width:${p}%"></i></span><span class="tr-nb"><b class="${l.solde < 0 ? 'mal' : 'bon'}">${signe(l.solde)} €</b><small>${l.plein ? 'pleine' : p + ' %'}</small></span></button>
    ${ici ? choix('tr-freq', Object.entries(S.FREQUENCES).map(([k, x]) => [k, x.nom]), l.freq, 'Fréquence de la ligne') + `<small>${fmt(l.voyageurs)} voyageurs par mois pour ${fmt(l.places)} places · recettes ${fmt(l.recettes)} €, frais ${fmt(l.frais)} €${F.places !== 1 ? ` · places ×${String(F.places).replace('.', ',')}, frais ×${String(F.frais).replace('.', ',')}` : ''}</small>` : ''}</div>`;
}
const minutes = (x) => `${x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} min`, etatRue = (x) => (x > 1 ? ['mal', 'bouchée'] : x > 0.7 ? ['moyen', 'chargée'] : ['bon', 'ça roule']);
const boutonFeux = (c) => { const r = S.refusFeux(m, j, c); return `<button data-tr-feux="${c}" ${r ? `disabled title="${esc(r)}"` : ''}>🚦 ${fmt(S.FEUX.cout)} €</button>`; };
const boutonRadar = (c) => { const r = S.refusRadar(j, c); return `<button data-tr-radar="${c}" ${r ? `disabled title="${esc(r)}"` : ''}>📸 ${fmt(S.RADAR.cout)} €</button>`; }, chance = (x) => (x >= 0.01 ? `${Math.round(x * 100)} %` : 'moins de 1 %');
/** Les heures où la rue f est bouchée : « de 7 h à 9 h et de 17 h à 20 h ». */
function quandBouchee(f) {
  const L = []; for (const h of S.heuresBouchees(f)) if (L.at(-1)?.[1] === h) L.at(-1)[1]++; else L.push([h, h + 1]);
  return L.map(([a, b]) => `de ${a} h à ${b} h`).join(' et ');
}
/** La journée de la rue f, heure par heure. */
const journee = (f) => `<div class="tr-heures" role="img" aria-label="La rue heure par heure, bouchée ${quandBouchee(f) || 'jamais'}">${Array.from({ length: 24 }, (_, h) => { const x = S.remplie(f, h); return `<i class="${etatRue(x)[0]}" style="height:${Math.round(Math.max(4, Math.min(100, x / 1.5 * 100)))}%"></i>`; }).join('')}</div><small class="tr-graduation"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>24 h</span></small>`;
/** La circulation, rue par rue : les pires carrefours, et de quoi les débloquer. */
function circulation() {
  const R = j._t.rues; if (!R) return ''; const L = S.ruesBouchees(j), n = S.feux(j).length;
  return `<h3>🚦 Rues bouchées${L.length ? ` (${L.length})` : ''}</h3><div class="ligne"><small>${L.length ? `<b class="mal">${Math.round(R.bloques * 100)} % des trajets</b> sont pris dans un bouchon, surtout le matin et le soir.${R.detours > 0.005 ? ` Pour les éviter, ${Math.round(R.detours * 100)} % du trafic passe par d’autres rues.` : ''}` : '<b class="bon">Aucun carrefour n’est bouché.</b>'} Un carrefour laisse passer un quart de voitures en moins qu’une rue droite ; des feux intelligents lui en rendent presque tout.${n ? ` Vous en avez ${n}.` : ''}</small><button data-tr-calque>🗺️ Voir</button></div>
  ${L.slice(0, 5).map(f => `<div class="carte ligne"><span>${f.carrefour ? '✚ Carrefour' : '🛣️ Rue'} <small>${esc(S.nomRue(m, j, f.c))} · bouché${f.carrefour ? '' : 'e'} ${quandBouchee(f)}</small><br><small class="mal">${minutes(S.attenteRue(f))} d’attente${f.feux ? ' malgré les feux : élargissez en avenue' : f.carrefour ? '' : ' : un bus, une avenue, ou une autre rue'}</small></span><span><button data-tr-voir="${f.c}" aria-label="Voir cette rue">📍</button> ${f.carrefour && !f.feux ? boutonFeux(f.c) : ''}</span></div>`).join('')}${dangereuses()}`;
}
/** Les rues où un accident est à craindre, et leurs radars. */
function dangereuses() {
  const D = S.dangers(m, j).filter(x => x.risque >= 0.01), n = S.radars(j).length, A = j.accidents || []; if (!D.length && !n && !A.length) return '';
  return `<h3>💥 Rues dangereuses${D.length ? ` (${D.length})` : ''}</h3><small>Une rue trop pleine peut avoir un accident : une voie bloquée tout le mois, et la dépanneuse vient toute seule. Un radar y divise le risque par cinq, et par deux dans les rues d’à côté ; des feux intelligents, par deux. La pluie et la neige l’augmentent.${n ? ` Vous avez ${n} radar${n > 1 ? 's' : ''}.` : ''}</small>
  ${A.map(c => `<div class="carte ligne alerte"><span>💥 <b>Accident ${esc(S.nomRue(m, j, c))}</b><br><small>une voie bloquée jusqu’à la fin du mois</small></span><button data-tr-voir="${c}" aria-label="Voir l’accident">📍</button></div>`).join('')}${D.slice(0, 4).map(x => `<div class="carte ligne"><span>🛣️ ${esc(S.nomRue(m, j, x.c))}<br><small class="${x.risque > 0.05 ? 'mal' : 'moyen'}">${chance(x.risque)} de risque par mois${j.radars?.includes(x.c) ? ' malgré le radar' : ''}</small></span><span><button data-tr-voir="${x.c}" aria-label="Voir cette rue">📍</button> ${j.radars?.includes(x.c) ? '' : boutonRadar(x.c)}</span></div>`).join('')}`;
}
/** L'accident du mois, son risque et le radar, dans la fiche d'une route. */
function ficheRadar(c) {
  if (!j._t.rues?.flux.has(c)) return ''; const x = S.risqueAccident(m, j, c), R = S.RADAR, la = j.radars?.includes(c), e = S.partEcole(j._t.rues.flux.get(c));
  return `${j.accidents?.includes(c) ? '<div class="carte alerte">💥 <b>Accident</b> : une voie bloquée jusqu’à la fin du mois. La dépanneuse s’en charge.</div>' : ''}${e > 0.08 ? `<div class="carte" id="ecoliers">🎒 À 8 h, <b>${Math.round(e * 100)} % des voitures</b> conduisent un enfant à l’école.<br><small>Une école plus près de chez eux (dans leur quartier ou celui d’à côté) : ils iraient à pied.</small></div>` : ''}
  ${la ? `<div class="ligne"><span>📸 <b>${R.nom}</b><br><small>risque d’accident : ${x ? `${chance(x)} par mois` : 'aucun'} · ${R.entretien} €/mois</small></span><button data-tr-sansradar="${c}">Retirer</button></div>` : `<div class="ligne"><small>${x ? `<b class="${x > 0.05 ? 'mal' : 'moyen'}">${chance(x)} de risque d’accident</b> par mois ; un radar le divise par cinq` : 'Peu de voitures : aucun risque d’accident'} · ${R.entretien} €/mois</small>${boutonRadar(c)}</div>`}`;
}
/** La circulation et les feux, dans la fiche d'une route. */
function ficheFeux(c) {
  const f = j._t.rues?.flux.get(c), F = S.FEUX; if (!f) return ''; const [cl, mot] = etatRue(f.part), r = S.refusFeux(m, j, c);
  return `<div class="carte" id="trafic">🚗 <b class="${cl}">${mot[0].toUpperCase() + mot.slice(1)}</b> · ${minutes(S.attenteRue(f))} d’attente à l’heure de pointe${f.part > 1 ? `<br><small>Bouchée ${quandBouchee(f)}</small>` : ''}${journee(f)}<small>${fmt(f.n)} voitures par mois, la place pour ${fmt(f.cap)}</small></div>` + (!f.carrefour ? '' : f.feux ? `<div class="ligne"><span>🚦 <b>${F.nom}</b><br><small>passent au vert là où l’on attend le plus · ${F.entretien} €/mois</small></span><button data-tr-sansfeux="${c}">Retirer</button></div>`
    : `<div class="ligne"><small>${r ? esc(r) : `Près d’un quart de voitures en plus y passent : souvent presque moitié moins d’attente, sans élargir la rue ; ${F.entretien} €/mois`}</small>${boutonFeux(c)}</div>`);
}
/** Calque « Circulation » : vert, ça roule ; rouge, c'est bouché ; clair, un carrefour qui a ses feux. */
function peindreTrafic(c, col) { const f = j._t.rues?.flux.get(c); if (!f) return col.setRGB(0.22, 0.24, 0.3); const x = Math.min(1, f.part / 1.2); col.setRGB(x < 0.5 ? 0.3 + x * 1.4 : 1, x < 0.5 ? 1 : 2 - 1.8 * x, 0.2); return f.feux ? col.setRGB((col.r + 1) / 2, (col.g + 1) / 2, (col.b + 1) / 2) : col; }
/** Les couleurs des bus et des trams de chaque île, case par case, pour e.vehicles.livrer. */
const livreesVues = () => new Map(m.iles.flatMap(i => { const L = S.livree(i), x = { bus: S.LIVREES[L.bus][1], tram: S.LIVREES[L.tram][1] }; return [...i.routes, ...i.quartiers.map(q => q.c)].map(c => [c, x]); }));
/** Calque « Lignes de bus et de tram » : chaque ligne à sa couleur ; les trams, moins nombreux, par-dessus. */
function peindreLignes(c, col) { const L = S.livree(j), g = ['tram', 'bus'].find(g => j._t[g].some(l => l.cases.includes(c))); return g ? col.setHex(S.LIVREES[L[g]][1]) : col.setRGB(0.22, 0.24, 0.3); }
/** Le choix des couleurs du réseau. */
function couleurs() {
  const L = S.livree(j), P = (g, nom) => `<div class="tr-livree" role="group" aria-label="Couleur des ${nom}"><span>${S.LIGNES[g].icone} ${nom}</span>${Object.entries(S.LIVREES).map(([k, [n, x]]) => `<button data-tr-livree="${g}:${k}" class="${L[g] === k ? 'on' : ''}" aria-pressed="${L[g] === k}" aria-label="${n}" title="${n}" style="--teinte:#${x.toString(16).padStart(6, '0')}"></button>`).join('')}</div>`;
  return `<h3>🎨 Les couleurs du réseau</h3>${P('bus', 'Bus')}${P('tram', 'Trams')}<div class="ligne"><small>Les arrêts et les lignes sur la carte suivent.</small><button data-tr-lignes>🗺️ Voir les lignes</button></div>`;
}
/** Les feux et les radars posés, dans toutes les îles. */
const vuesRues = () => { e.carrefours.set(m.iles.flatMap(i => S.feux(i))); e.accidents.radars(m.iles.flatMap(i => S.radars(i))); };
function transports() {
  const t = j._t, L = [...t.lignes].sort((a, b) => b.taux - a.taux), T = j.transports, B = S.BILLETS[T.billet], net = t.lignes.recettes - t.lignes.frais, c = t.congestion, places = j.quartiers.filter(q => S.RELAIS.types.includes(q.type) && q.etat === 'actif'), bon = (x) => (x > 0 ? '+' : '') + String(x).replace('.', ',');
  return `<div class="carte">🚗 Routes chargées à <b class="${c > 1.1 ? 'mal' : c > 0.9 ? 'moyen' : 'bon'}">${Math.round(c * 100)} %</b>${c > 1 ? ' : ça bouchonne' : ''}<br><small>Lignes : ${fmt(t.lignes.recettes)} € de billets, ${fmt(t.lignes.frais)} € de fonctionnement${net ? ` (<b class="${net < 0 ? 'mal' : 'bon'}">${signe(net)} €</b> par mois)` : ''}, hors entretien.</small></div>
  ${circulation()}<h3>🎫 Prix du billet</h3>${choix('tr-billet', Object.entries(S.BILLETS).map(([k, x]) => [k, x.nom]), T.billet, 'Prix du billet')}
  <small>${T.billet === 'normal' ? 'Bas : moins de voitures, mais moins de recettes. Haut : plus d’argent, mais des habitants fâchés.' : `Voyageurs ${bon(Math.round((B.voyageurs - 1) * 100))} %, bonheur ${bon(Math.round(B.bonheur * t.lignes.desserte * 10) / 10)}${B.prix ? '' : ', aucune recette'}.`} ${Math.round(t.lignes.desserte * 100)} % des logements sont desservis.</small>
  <h3>🚋 Vos lignes${L.length ? ` (${L.length})` : ''}</h3>${L.length ? '<small>Touchez une ligne : la caméra la suit, et vous réglez sa fréquence.</small>' : '<small>Aucune ligne. Ouvrez la fiche de deux quartiers et posez-y un arrêt de bus ou une station de tram : la ligne se trace toute seule. Une gare ouvre des trains, un port des ferries.</small>'}
  ${L.map(ligne).join('')}${L.some(l => l.genre === 'bus' || l.genre === 'tram') ? couleurs() : ''}
  <h3>🚚 L’heure des camions</h3>${choix('tr-camions', Object.entries(S.CAMIONS).map(([k, x]) => [k, x.nom]), T.camions, 'L’heure des camions')}<small>${S.CAMIONS[T.camions].desc}</small>
  ${voirie()}<h3>↔️ Avenues${S.avenues(j).length ? ` (${S.avenues(j).length})` : ''}</h3><div class="carte ligne"><small>Une rue bouchée devient une avenue : ${fmt(S.AVENUE.cout)} € la case, +${fmt(S.AVENUE.transport)} de capacité, ${S.AVENUE.entretien} €/mois de plus et du bruit pour ses voisins.</small><button data-tr-avenue class="${outil.mode === 'avenue' ? 'on' : ''}">${outil.mode === 'avenue' ? 'Touchez une rue' : '↔️ Élargir'}</button></div>
  <h3>🚶 Rues piétonnes${S.pietonnes(j).length ? ` (${S.pietonnes(j).length})` : ''}</h3><div class="carte ligne"><small>Une rue à côté du centre, de commerces ou de loisirs, rendue aux passants : ${fmt(S.PIETONNE.cout)} €, +${Math.round(S.PIETONNE.ventes * 100)} % de recettes pour les commerces voisins, du calme et des visiteurs ; plus de voitures un peu plus loin.</small><button data-tr-pietonne class="${outil.mode === 'pietonne' ? 'on' : ''}">${outil.mode === 'pietonne' ? 'Touchez une rue…' : '🚶 Choisir une rue'}</button></div>
  <h3>🚲 Pistes cyclables${S.cyclables(j).length ? ` (${S.cyclables(j).length})` : ''}</h3><div class="carte ligne"><small>${j._t.velos ? `<b class="bon">${fmt(j._t.velos)} habitants roulent à vélo ce mois-ci.</b> ` : ''}Une bande rouge de chaque côté de la rue : ${fmt(S.CYCLABLE.cout)} €, moins de bouchons, de bruit et d’air pollué, un peu moins de place pour les voitures. Elle sert si elle relie des logements à des emplois, le plus loin possible ; sous la pluie ou la neige, on roule moins.</small><button data-tr-cyclable class="${outil.mode === 'cyclable' ? 'on' : ''}">${outil.mode === 'cyclable' ? 'Touchez une rue…' : '🚲 Tracer'}</button></div>
  <h3>${S.RELAIS.icone} Parkings relais</h3><small>On laisse sa voiture à la gare ou au pôle de transports : +${fmt(S.RELAIS.transport)} de capacité par niveau (la moitié si aucune ligne n’y passe) et moins de trafic à 2 cases.</small>
  ${places.map(q => { const r = S.peutRelais(j, q.c); return `<div class="carte ligne"><span>${esc(nomQuartier(q.c))}${q.relais ? `<br><small class="bon">parking ouvert · ${S.RELAIS.entretien} €/mois</small>` : ''}</span>${q.relais ? '' : `<button data-tr-relais="${q.c}" ${r ? `disabled title="${esc(r)}"` : ''}>🅿️ ${fmt(S.RELAIS.cout)} €</button>`}</div>`; }).join('') || '<p><small>Il vous faut une gare ou un pôle de transports en service.</small></p>'}`;
}
/** Le parking relais, dans la fiche d'une gare ou d'un pôle de transports. */
function ficheRelais(q) {
  if (!S.RELAIS.types.includes(q.type)) return '';
  const r = S.peutRelais(j, q.c), R = S.RELAIS;
  return `<h3>${R.icone} ${R.nom}</h3>` + (q.relais ? `<div class="carte ligne"><span>En service<br><small>entretien ${R.entretien} €/mois</small></span><button data-tr-sans="${q.c}" title="Retirer (sans remboursement)">Retirer</button></div>`
    : `<div class="choix"><span>${fmt(R.cout)} € · ${R.entretien} €/mois<br><small><span class="bon">+${fmt(R.transport * q.niveau)} de capacité de transport (la moitié si aucune ligne ne passe), moins de trafic à 2 cases</span>${r ? `<br><i>${esc(r)}</i>` : ''}</small></span><button data-tr-relais="${q.c}" ${r ? 'disabled' : ''}>Ajouter</button></div>`);
}
/** Élargir en avenue, dans la fiche d'une route. */
const ficheAvenue = (c) => { if (j.avenues.includes(c)) return '<p>↔️ <b>Avenue</b> <small>(deux fois plus fluide, plus bruyante)</small></p>'; const r = S.peutElargir(m, j, c); return `<div class="ligne" style="margin-top:8px"><small>${r ? esc(r) : `+${fmt(S.AVENUE.transport)} de capacité, plus de bruit`}</small><button data-tr-elargir="${c}" ${r ? 'disabled' : ''}>↔️ Élargir en avenue (${fmt(S.coutAvenue(m, c))} €)</button></div>`; };
const elargir = (c) => agir(depense(() => S.elargir(m, j, c), 'Une rue élargie en avenue'), 'La rue devient une avenue');

const pietonne = (c) => agir(depense(() => S.pietonniser(m, j, c), 'Une rue devient piétonne'), 'La rue devient piétonne');
/** Rue piétonne, dans la fiche d'une route. */
const fichePietonne = (c) => { if (j.pietonnes?.includes(c)) return `<div class="ligne" style="margin-top:8px"><span>🚶 <b>Rue piétonne</b><br><small>pavés, terrasses, passants ; les commerces voisins vendent plus</small></span><button data-tr-rouvrir="${c}">🚗 Rendre aux voitures</button></div>`; const r = S.peutPietonniser(m, j, c); return `<div class="ligne" style="margin-top:8px"><small>${r ? esc(r) : `+${Math.round(S.PIETONNE.ventes * 100)} % de recettes à côté, plus de voitures ici`}</small><button data-tr-pieton="${c}" ${r ? 'disabled' : ''}>🚶 Rue piétonne (${fmt(S.PIETONNE.cout)} €)</button></div>`; };

const cyclable = (c) => agir(depense(() => S.cycler(m, j, c), 'Une piste cyclable tracée'), 'Les vélos ont leur piste');
/** Piste cyclable, dans la fiche d'une route. */
const ficheCyclable = (c) => { if (j.cyclables?.includes(c)) return `<div class="ligne" style="margin-top:8px"><span>🚲 <b>Piste cyclable</b><br><small>moins de bruit et d’air pollué pour les voisins</small></span><button data-tr-decycler="${c}">Retirer la piste</button></div>`; const r = S.peutCycler(m, j, c); return `<div class="ligne" style="margin-top:8px"><small>${r ? esc(r) : `Moins de bouchons et d’air pollué, ${fmt(S.CYCLABLE.transport)} de place pour les voitures`}</small><button data-tr-cycler="${c}" ${r ? 'disabled' : ''}>🚲 Piste cyclable (${fmt(S.CYCLABLE.cout)} €)</button></div>`; };

function toucher(ev) {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.trLigne) { if (suivie === d.trLigne && suit) { suivie = null; suit = false; } else { suivre(d.trLigne); if (suit && innerWidth < 760) basculer('sans-cote', true); } majCote(); } // (petit écran : le panneau laisse voir la carte)
  else if (d.trFreq) { const l = j._t.lignes.find(l => l.cle === suivie); if (l) agir(() => S.reglerFrequence(m, j, suivie, d.trFreq), `${nomLigne(l)} : fréquence ${S.FREQUENCES[d.trFreq].nom.toLowerCase()}`); }
  else if (d.trBillet) agir(() => S.reglerBillet(m, j, d.trBillet), `Billet : ${S.BILLETS[d.trBillet].nom.toLowerCase()}`);
  else if (d.trCamions) agir(() => S.reglerCamions(m, j, d.trCamions), `Camions : ${S.CAMIONS[d.trCamions].nom.toLowerCase()}`);
  else if (d.trFeux) agir(depense(() => S.poserFeux(m, j, Number(d.trFeux)), 'Feux intelligents'), 'Les feux s’allument : le carrefour respire');
  else if (d.trSansfeux) agir(() => S.retirerFeux(m, j, Number(d.trSansfeux)), 'Les feux sont retirés');
  else if (d.trRadar) agir(depense(() => S.poserRadar(m, j, Number(d.trRadar)), 'Un radar'), 'Le radar est posé : on lève le pied');
  else if (d.trSansradar) agir(() => S.retirerRadar(m, j, Number(d.trSansradar)), 'Le radar est retiré');
  else if (d.trLivree) { const [g, k] = d.trLivree.split(':'); agir(() => S.reglerLivree(j, g, k), `${g === 'bus' ? 'Les bus' : 'Les trams'} passent en ${S.LIVREES[k]?.[0].toLowerCase()}`); }
  else if (d.trLignes != null) basculerCalque('lignes');
  else if (d.trVoir) voirCase(Number(d.trVoir)); else if (d.trCalque != null) basculerCalque('trafic');
  else if (d.trAvenue != null) { choisirOutil(outil.mode === 'avenue' ? 'inspecter' : 'avenue'); majCote(); }
  else if (d.trPietonne != null) { choisirOutil(outil.mode === 'pietonne' ? 'inspecter' : 'pietonne'); majCote(); }
  else if (d.trPieton) pietonne(Number(d.trPieton));
  else if (d.trRouvrir) agir(() => S.rouvrir(m, j, Number(d.trRouvrir)), 'Les voitures reviennent');
  else if (d.trCyclable != null) { choisirOutil(outil.mode === 'cyclable' ? 'inspecter' : 'cyclable'); majCote(); }
  else if (d.trCycler) cyclable(Number(d.trCycler));
  else if (d.trDecycler) agir(() => S.decycler(m, j, Number(d.trDecycler)), 'La piste cyclable est retirée');
  else if (d.trElargir) elargir(Number(d.trElargir));
  else if (d.trRelais) agir(depense(() => S.poserRelais(m, j, Number(d.trRelais)), 'Parking relais ouvert'), 'Parking relais ouvert');
  else if (d.trSans && confirm('Retirer le parking relais ? Il n’est pas remboursé.')) agir(() => S.retirerRelais(m, j, Number(d.trSans)));
}
for (const s of ['#contenu', '#fiche']) $(s).addEventListener('click', toucher);
export { livreesVues, peindreLignes, ficheFeux, ficheRadar, peindreTrafic, vuesRues, nomQuartier, pietonne, camionsVus, cyclable, elargir, ficheAvenue, ficheCyclable, fichePietonne, ficheRelais, installerSuivi, oublierSuivi, transports, vueFerry, vueLigne };
