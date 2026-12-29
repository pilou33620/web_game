// ─────────────────────────────────────────────────────────────
//  La maquette des nouveautés : le vrai jeu, une partie déjà avancée (partie.mjs), et à la place de la palette une visite en quarante-huit chapitres.
//  « Jouer librement » rend la palette ; « 🎬 Visite », dans la barre, ramène ici. Construite par construire.mjs.
// ─────────────────────────────────────────────────────────────
import './avant.js';
import { TYPES } from '../graphismes/ville/donnees.js';
import { agir, basculer, basculerCalque, carte, demarrer, e, grid, j, m, majTout, voirCase } from '../js/jeu.js';
import { montrerOnglet } from '../js/panneau.js';
import { ouvrirChoix } from '../js/choix.js';
import { ouvrirAnnee } from '../js/annee.js';
import * as S from '../graphismes/ville/simulation.js';
import { U } from '../graphismes/engine/shared.js';
import { WEATHERS } from '../graphismes/engine/Weather.js';

const $ = (s) => document.querySelector(s), body = document.body.classList, cell = (c) => grid.cells[c];
const quartier = (type) => j.quartiers.filter(q => q.type === type && q.etat === 'actif').sort((a, b) => b.niveau - a.niveau)[0];
/** La caméra arrive sur la case c, à la distance d. */
function voir(c, d, tilt = 0.6) { lacher(); const g = cell(c), R = e.rig; R.focus(g.x, g.z, d); R.dist = d * 1.7; R.goalTilt = tilt; R.apply(true);
  if (innerWidth < 760) { const p = e.camera.position, L = Math.hypot(g.x - p.x, g.z - p.z), k = d * 0.3 / L; R.focus(g.x + (p.x - g.x) * k, g.z + (p.z - g.z) * k, d); R.dist = d * 1.7; R.goalTilt = tilt; R.apply(true); } // (téléphone : le panneau tient le bas de l'écran, le sujet remonte)
}
/** Ne plus suivre de ligne : la caméra est à la visite. */
function lacher() { const b = $('[data-tr-ligne][aria-expanded="true"]'); if (b?.textContent.includes('🎥')) b.click(); }
const onglet = (o) => { basculer('sans-cote', false); montrerOnglet(o); $('#contenu').scrollTop = 0; garder(); };
/** Sur une tablette debout, le jeu n'ouvre qu'un panneau à la fois : la visite, elle, reste ouverte à côté. */
const garder = () => { body.remove('sans-palette'); dispatchEvent(new Event('resize')); };

// ── L'heure : fixée par la visite, ou celle du jeu
const horloge = e.ambiance.setHour; let heure = 11;
e.ambiance.setHour = function (h) { horloge.call(this, heure ?? h); };

// ── Les merveilles et leur chantier
const MERVEILLES = { louvre: 'Le Louvre', observatoire: 'L’observatoire', pontdugard: 'Le pont du Gard', phare: 'Le grand phare', millau: 'Le viaduc de Millau', iter: 'Le réacteur ITER' };
let merveille = 'pontdugard';
const laMerveille = () => { for (const i of m.iles) { const q = i.quartiers.find(q => q.type === merveille); if (q) return q; } };
const etape = (n) => agir(() => { const q = laMerveille(); if (n > 4) { q.etat = 'actif'; delete q.etape; q.mois = 0; } else Object.assign(q, { etat: 'chantier', etape: n, mois: 5 }); S.changer(m); return ''; });

// ── Les secours
const tempete = () => { m.feux = []; m.alertes = [{ type: 'tempete', mois: m.mois + 1, iles: [j.id] }]; majTout(); onglet('secours'); const l = S.menaces(m, j, m.alertes[0]); if (l.length) voir(l[0].c, 12); };
function feu() {
  const C = carte.cases, occ = new Set(m.iles.flatMap(i => [...i.quartiers.map(q => q.c), ...i.routes])), o = C[j.quartiers[0].c], l = carte.iles[j.id].cases.filter(c => C[c].foret && !occ.has(c)).sort((a, b) => S.dist(C[a], o) - S.dist(C[b], o));
  const c = l.find(c => C[c].v.some(n => l.includes(n))) ?? l[0]; agir(() => { m.feux = [{ ile: j.id, cases: [c, ...C[c].v.filter(n => l.includes(n)).slice(0, 1)], brulees: 0, debut: m.mois }]; return ''; });
  voir(c, 9); const h = S.equipes(m, j).helico; if (h != null) e.secours.helico(cell(h), cell(c), { eau: true });
}

/** Un mois passe et la tempête frappe : le hasard est choisi pour qu'un quartier soit touché (au jeu, garde-côtes et phare protègent souvent la côte). */
function frappe() {
  if (!m.alertes.length) tempete();
  const abimes = (x) => x.iles[x.joueur].quartiers.filter(q => q.degats > 0).map(q => q.c), avant = new Set(abimes(m)), touche = (x) => abimes(x).find(c => !avant.has(c));
  for (let k = 0; k < 12; k++) { const essai = S.charger(S.sauver(m), carte); S.avancer(essai); if (touche(essai) != null) break; m.alea = m.alea + 1 | 0; }
  window.cites.moisSuivant(); onglet('secours'); const c = touche(m); if (c != null) voir(c, 7);
}

/** La fête s'installe dans le quartier de la case c, et la caméra la vise, tournée de `tour`. */
function fete(type, c, d, tour = 0) {
  const V = e.quartiersVie, R = e.rig; voir(c, d, 0.75); V.evenement(type, cell(c), { duree: 90 });
  const g = V.actifs.findLast(a => a.type === type)?.g.matrix.elements; if (g && type === 'expo') R.focus(g[12], g[14], d);
  R.goalYaw = R.yaw = yaw0 + tour; R.apply(true);
}

// ── Les vieux quartiers, les demandes, le cours du marché
const vieux = () => quartier('residentiel'), age = (n) => agir(() => { vieux().age = n; S.calculer(m, j); return ''; });
const demander = () => agir(() => { delete j.humeurs; j.demande = { c: vieux().c, sujet: 'nature', fin: m.mois + S.DEMANDES.reponse }; return ''; });
const recolte = (v) => { agir(() => { m.cours.alimentation.v = v; return ''; }); onglet('commerce'); };

// ── L'archipel vivant : un choix, le climat, le conseil, la nuit, les animaux, les étudiants
const choisirCarte = (id) => { agir(() => { const X = S.CHOIX[id], q = X.ou(j)[0]; j.choix = { id, c: q.c, fin: m.mois + S.RYTHME.reponse }; return ''; }); voir(j.choix.c, 9); ouvrirChoix(); };
const possibles = () => Object.entries(S.CHOIX).filter(([, X]) => X.ou(j).length).slice(0, 5);
const chauffer = (deg, vers) => { agir(() => { m.climat = { stock: deg * S.CLIMAT.parDegre, deg, dit: Math.floor(deg) }; const k = vers * S.CLIMAT.parDegre * S.CLIMAT.oubli / m.iles.reduce((s, i) => s + i.co2, 0); for (const i of m.iles) i.co2 *= k; return ''; }); // (vers : où mènent les émissions du moment)
  onglet('archipel'); $('.therm').closest('.carte').scrollIntoView({ block: 'center' }); };
const debattre = (id) => { agir(() => { m.conseil = { regles: {}, vote: { id, fin: m.mois + S.CONSEIL.debat, voix: {}, gagnees: [], humeur: {} }, caisse: 0, passes: [] }; return ''; }); auVote(); };
const auVote = () => { onglet('archipel'); $('#vote')?.scrollIntoView({ block: 'start' }); };
const nuits = () => j.quartiers.filter(q => S.veille(q) && q.etat === 'actif').sort((a, b) => (b.type === 'commerce') - (a.type === 'commerce')), eteint = () => nuits().every(q => !q.nuit);
const ouvrirTout = (oui) => agir(() => { for (const q of nuits()) if (oui) q.nuit = true; else delete q.nuit; S.calculer(m, j); return ''; });
const bete = (id) => S.ESPECES[id].ou(m, j);
/** La caméra va à la bête elle-même : la loutre nage à côté de sa réserve. */
function voirBete(id) { const c = bete(id); voir(c, 4, 0.7); const g = cell(c), l = [...(e.especes.vues.find(v => v.id === id)?.L ?? [])].sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]; const q = l?.lit?.[l.lit.length >> 1]; if (l) { e.rig.focus(q ? q[0] : l.x, q ? q[1] : l.z, 4); e.rig.apply(true); } }
const loyers = (l) => { agir(() => { for (const q of j.quartiers) if (q.loyer) q.loyer = l; S.calculer(m, j); return ''; }); auxEtudiants(); };
const auxEtudiants = () => { onglet('habitants'); $('#etudiants')?.scrollIntoView({ block: 'center' }); };

// ── La mer qui monte, les coupures, les vieilles usines, l'été : une mise en scène, défaite en quittant le chapitre
let defaire = null; const ranger = () => { const f = defaire; defaire = null; f?.(); };
/** Joue f sur la ville d'origine : ce que la scène d'avant avait changé est d'abord remis. */
function scene(f) {
  ranger(); const Q = j.quartiers.map(q => [q, { ...q, specs: [...q.specs] }]), mois = m.mois, climat = { ...m.climat }, { tresor, humeurs } = j, ile = Object.fromEntries(['poisson', 'filets', 'secheresse', 'humide', 'restrictions', 'espace', 'charge', 'evts', 'lois', 'techs', 'talents', 'touristes', 'sacs', 'smog', 'freins', 'voituresSmog', 'givre', 'engins', 'usures', 'chantiers', 'metiers', 'stocks', 'effort', 'abri', 'tempete', 'reserves', 'consigne', 'privations', 'depart'].map(k => [k, j[k] && structuredClone(j[k])])), monde = Object.fromEntries(['vent', 'meteo', 'science', 'alertes'].map(k => [k, m[k] && structuredClone(m[k])]));
  defaire = () => agir(() => { for (const [q, avant] of Q) { for (const k in q) delete q[k]; Object.assign(q, avant); } m.mois = mois; m.climat = climat; j.tresor = tresor; j.humeurs = humeurs && [...humeurs]; for (const k in ile) if (ile[k] == null) delete j[k]; else j[k] = ile[k]; Object.assign(m, monde); if (U.uSnow.value) ciel(S.cielA(m, 0)); S.changer(m); S.calculer(m, j); return ''; });
  agir(() => { f(); S.changer(m); S.calculer(m, j); return ''; });
}
const ciel = (id, neige = 0) => { e.weather.set(id); for (const k in e.weather.s) if (k in WEATHERS[id]) e.weather.s[k] = WEATHERS[id][k]; U.uSnow.value = neige; }; // (le temps change d'un coup)
let vue = ''; // (le bouton choisi dans la scène)
const rive = () => j.quartiers.filter(q => ['residentiel', 'commerce'].includes(q.type) && S.seuilMer(m, q.c) < 9).sort((a, b) => S.seuilMer(m, a.c) - S.seuilMer(m, b.c))[0];
const eaux = (deg, fait) => { const q = rive(); scene(() => { m.climat = { stock: deg * S.CLIMAT.parDegre, deg, dit: Math.floor(deg) }; for (const x of j.quartiers) if (!S.MERVEILLES[x.type] && S.seuilMer(m, x.c) <= deg) x.inonde = 1; if (fait === 'sureleve') { q.sureleve = true; delete q.inonde; } if (fait === 'digue') S.endiguer(m, j, q.c); if (fait === 'marais') S.laisserMer(m, j, q.c); }); vue = fait || String(deg); voir(q.c, fait || deg < 3 ? 6 : 12, 0.8); };
/** Des centrales tombent en panne, une par une, jusqu'à ce que `n` quartiers soient dans le noir. */
const panne = (n, reglage) => { scene(() => { for (const q of j.quartiers.filter(q => q.type === 'hopital')) if (reglage) q.courant = reglage; for (const q of j.quartiers.filter(q => S.estCentrale(q) || q.type === 'barrage')) { if (j.quartiers.filter(x => x.eteint).length >= n) break; q.etat = 'friche'; S.calculer(m, j); } });
  vue = reglage || 'panne'; const noir = j.quartiers.find(q => q.eteint && q.type === (reglage ? 'hopital' : 'commerce')) ?? (reglage ? quartier('hopital') : j.quartiers.find(q => q.eteint)); if (noir) voir(noir.c, 9, 0.75); };
const usineIci = () => quartier('industrie').c;
const vieUsine = (id) => { let c; scene(() => { const q = j.quartiers.find(x => x.c === (c = usine0)); if (id) Object.assign(q, { usine: id, type: S.USINES[id].type, niveau: 3, etat: 'actif', specs: [] }); else q.etat = 'friche'; }); vue = id || 'friche'; voir(c, 5, 0.75); };
let usine0; const mois = (k) => scene(() => { m.mois += (k - m.mois % 12 + 12) % 12; });
const laPlage = () => voir(quartier('tourisme').c, 6, 0.75), aLaRegate = () => { const c = e.littoral.flotte?.L[0]; if (c) voir(c.i, 8, 0.7); };

// ── La pêche, la sécheresse, le caractère, les missions, le journal
const port = () => j.quartiers.find(q => q.type === 'port' && q.etat === 'actif'), fiche = (c, ou) => { voirCase(c); garder(); $(ou)?.scrollIntoView({ block: 'center' }); };
const flotte = (n, p) => { scene(() => { port().bateaux = n; j.poisson = p; }); vue = `${n}/${p}`; const b = e.littoral.chaluts?.B[0]; if (b) voir(b.c.i, 6, 0.75); };
const seche = (...L) => { const q = quartier(L[0] === 'piscines' ? 'parc' : 'agricole'); scene(() => { j.secheresse = m.mois + 3; j.restrictions = L; S.calculer(m, j); for (const x of [...j.quartiers.filter(x => x.type === 'pontdugard' || j._t.V.get(x)?.prod.eau > 0)].sort((a, b) => (b.type === 'pontdugard') - (a.type === 'pontdugard'))) { if (j.bilan.eau.solde < 0) break; x.etat = 'friche'; S.calculer(m, j); } }); // (le pont du Gard puis les châteaux d'eau à sec, jusqu'à ce qu'il en manque)
  vue = L.join() || 'seche'; voir(q.c, 5, 0.75); };
let decor0; const decor = (id) => { decor0 ??= j.quartiers.filter(q => q.type === 'residentiel' && q.etat === 'actif' && q.niveau > 1).sort((a, b) => (e.modeles.murs(cell(b.c), 4)?.L.length || 0) - (e.modeles.murs(cell(a.c), 4)?.L.length || 0))[0].c; scene(() => { j.quartiers.find(q => q.c === decor0).caractere = id; }); vue = id; voir(decor0, 4, 0.7); };
const pas = () => quartier('spatioport'), decollage = (rate) => { ranger(); vue = rate ? 'rate' : 'reussi'; voir(pas().c, 7, 0.4); e.ville.evenement('lancement', cell(pas().c), { rate }); };

// ── La chaleur, le volcan, les touristes, les robots, les batteries, les rats, la mine sous la mer
const chaud = () => S.etouffants(j)[0] ?? quartier('residentiel'), clermont = () => m.iles.find(i => carte.iles[i.id].volcans.length), geo = () => clermont().quartiers.find(q => q.type === 'geothermie' && q._pied);
let four; const canicule = (blanc) => { four ??= chaud().c; scene(() => { m.mois += (6 - m.mois % 12 + 12) % 12; j.evts = { canicule: 2 }; if (blanc) for (const q of j.quartiers) if (['residentiel', 'commerce', 'centre'].includes(q.type)) q.blanc = true; }); vue = blanc ? 'blanc' : 'chaud'; if (window.cites.calque) basculerCalque(''); voir(four, 5, 0.85); };
const carteChaleur = () => { if (window.cites.calque !== 'chaleur') basculerCalque('chaleur'); voir(j.quartiers[0].c, 24, 0.85); };
const eruption = () => { voir(geo().c, 9, 0.6); e.catastrophes.eruption(cell(carte.iles[clermont().id].volcans[0])); };
const foule = (...lois) => { scene(() => { j.lois = lois; j.touristes = Math.round(Math.max(j.pop, S.TOURISTES.pop) * 0.2); }); vue = lois[0] || 'foule'; onglet('besoins'); $('#foule')?.scrollIntoView({ block: 'center' }); };
const atelier = (robots) => { scene(() => { if (!j.techs.includes('automatisation')) j.techs.push('automatisation'); const q = quartier('industrie'); if (robots) q.robots = true; else delete q.robots; }); vue = robots ? 'robots' : 'mains'; voir(quartier('industrie').c, 2.6, 0.8); };
const accus = (hiver) => { let c; scene(() => { const q = j.quartiers.filter(q => q.type === 'energie' && q.etat === 'actif').sort((a, b) => a.specs.length - b.specs.length || b.niveau - a.niveau)[0]; c = q.c; q.niveau = 3; q.specs = ['batteries']; j.charge = hiver ? 140 : 60; if (hiver) for (const x of j.quartiers.filter(x => x !== q && (S.estCentrale(x) || x.type === 'barrage'))) { S.calculer(m, j); if (j._t.accus.sortie > 20) break; x.etat = 'friche'; } }); vue = hiver ? 'hiver' : 'ete'; voir(c, 4, 0.7); };
const infester = (oui) => { const c = j.quartiers.filter(q => q.type === 'commerce' && q.etat === 'actif')[0].c; scene(() => { for (const q of j.quartiers) if (oui && (q.c === c || (carte.cases[c].v.includes(q.c) && ['residentiel', 'commerce'].includes(q.type)))) q.rats = 2; }); vue = oui ? 'rats' : 'propre'; voir(c, 3, 0.8); };
const forer = (interdite) => { scene(() => { if (!j.techs.includes('automatisation')) j.techs.push('automatisation'); port().mine = true; port().bateaux = 0; if (interdite) { m.conseil ??= { regles: {}, vote: null, caisse: 0, passes: [] }; m.conseil.regles.fonds_marins = m.mois + 24; } }); vue = interdite ? 'interdite' : 'mine'; const f = defaire; if (interdite) defaire = () => { delete m.conseil.regles.fonds_marins; f(); }; const c = e.littoral.forages?.[0]; if (c) voir(c.i, 5, 0.75); };

// ── Les mines, le courant, les vagues, les rues en travaux, les métiers
const lieux = {}, lieu = (type) => (lieux[type] ??= j.quartiers.filter(q => q.type === type && q.etat === 'actif').at(-1).c), q0 = (type) => j.quartiers.find(q => q.c === lieu(type)); // (la case reste la même quand la scène change son type)
const mine = (res, fonderie = true) => { const c = lieu('mine'); scene(() => Object.assign(q0('mine'), { res, fonderie, niveau: 3 })); vue = res + (fonderie ? '' : '-'); voir(c, 3.4, 0.6); };
const mineVide = (type) => { const c = lieu('mine'); scene(() => { const q = q0('mine'); if (type) Object.assign(q, { type, niveau: type === 'lac' ? 1 : 2, specs: [] }); else Object.assign(q, { vide: true, reste: 0 }); }); vue = type || 'vide'; voir(c, 3.4, 0.6); };
const centrale = (type, d = 4.5) => { const c = lieu('thermique'); scene(() => { q0('thermique').type = type; }); vue = type; voir(c, d, 0.45); };
const surLigne = (nom, k, d, t) => { centrale('eolien'); vue = nom; const q = q0('thermique'), L = q.ligne?.map(cell) ?? [cell(q.c)], c = L.at(k < 0 ? k : L.length >> 1); voir(c.i, d, t); };
const pylones = () => surLigne('pylones', 0, 7.5, 0.5), petitPoste = () => { surLigne('petitPoste', -1, 3, 1.05); const P = cell(q0('thermique').ligne?.at(-1))?.ligne?.at(-1); if (P) e.rig.focus(P[0], P[1], 3); }; // (vu d'en haut : les arbres des cases voisines cachent le poste)
const vagues = (force) => { scene(() => { m.vent = { ...m.vent, force }; }); vue = force > 0.5 ? 'fort' : 'calme'; voir(lieu('vagues'), 4, 0.5); };
let rue0; const travaux = (quoi) => { rue0 ??= j.routes.filter(c => !j.avenues.includes(c) && !j.pietonnes?.includes(c) && cell(c).n.filter(v => v?.road).length === 2).sort((a, b) => Math.hypot(cell(a).x - cell(j.quartiers[0].c).x, cell(a).z - cell(j.quartiers[0].c).z) - Math.hypot(cell(b).x - cell(j.quartiers[0].c).x, cell(b).z - cell(j.quartiers[0].c).z))[0] ?? j.routes[0];
  scene(() => { j.usures = { [rue0]: 1.3 }; if (quoi !== 'trous') S.refaireRue(m, j, rue0, quoi === 'nuit'); }); vue = quoi; heure = quoi === 'nuit' ? 22.5 : 11; voir(rue0, 2.2, 0.6); };
const metier = (manque) => { scene(() => { quartier('hopital').niveau = 3; j.metiers = Object.fromEntries(Object.entries(S.effectifs(j)).map(([id, x]) => [id, manque && id === 'soignants' ? 0 : x.besoin])); }); vue = manque ? 'manque' : 'bien'; onglet('habitants'); $('#metiers')?.scrollIntoView({ block: 'center' }); voir(quartier('hopital').c, 4.5, 0.7); };

// ── Le grand froid, l'air pollué, rien ne se perd, la course aux découvertes
const froid = (engins) => { scene(() => { m.meteo = 'neige'; j.givre = true; j.engins = engins; }); ciel('neige', 1); vue = engins ? 'libre' : 'neige'; const q = j.quartiers.find(q => q.enneige && q.type === 'residentiel') ?? j.quartiers.find(q => q.enneige); if (!froid.c && q) froid.c = q.c; voir(froid.c ?? j.quartiers[0].c, 4, 0.6); };
const smog = (freins) => { scene(() => { if (freins !== 'vent') { m.vent = { ...m.vent, force: 0.1 }; j.smog = 1; j.voituresSmog = 1; if (freins) j.freins = [freins]; } }); vue = freins || 'smog'; voir(j.quartiers[0].c, 14, 0.5); };
const boucle = (type) => { const q = j.quartiers.filter(q => q.type === type && (q.boucle || !S.refusBoucle(m, j, { ...q, niveau: 3 })))[0]; scene(() => { q.niveau = Math.max(2, q.niveau); q.boucle = true; }); vue = type; const L = [q, ...S.servisBoucle(m, j, q).sort((a, b) => (b.type === 'residentiel') - (a.type === 'residentiel') || S.dist(carte.cases[a.c], carte.cases[q.c]) - S.dist(carte.cases[b.c], carte.cases[q.c])).slice(0, 1)].map(x => cell(x.c)); voir(q.c, 7, 0.7); e.rig.focus(L.reduce((s, c) => s + c.x, 0) / L.length, L.reduce((s, c) => s + c.z, 0) / L.length, type === 'agricole' ? 3 : 7); };
const course = (trouve) => { scene(() => { const autre = m.iles.find(i => i.nom === 'Paris').id; m.science = trouve ? { course: null, suivante: m.mois + 18, trouves: [{ id: 'vaccin', ile: j.id, mois: m.mois, fin: m.mois + 60, offert: false, clients: [autre] }] } : { course: { id: 'vaccin', debut: m.mois - 6, cible: 240, pts: { [autre]: 160, [j.id]: 130 } }, suivante: 0, trouves: [] }; j.effort = 0.5; }); vue = trouve ? 'trouve' : 'course'; onglet('recherche'); $(trouve ? '[data-decouverte]' : '#course')?.scrollIntoView({ block: 'center' }); voir(quartier('campus').c, 5, 0.6); };

// ── La tempête en vue, les champs inondables, les réserves de secours, l'usine qui veut partir
const vers = (sel) => $(sel)?.scrollIntoView({ block: 'center' });
const orage = (quoi) => { const tout = ['bateaux', 'ferries', 'centrales']; scene(() => { port().bateaux = 5; if (quoi === 'frappe') { m.meteo = 'tempete'; j.tempete = { L: tout }; } else { m.alertes = [{ type: 'tempete', mois: m.mois + 1, iles: [j.id] }]; if (quoi === 'prete') j.abri = tout; } }); if (quoi === 'frappe') ciel('tempete'); vue = quoi; voir(port().c, 4.5, 0.55); };
const crue = (quoi) => { const c = quartier('agricole') && j.quartiers.filter(q => q.type === 'agricole' && carte.cases[q.c].bordFleuve).sort((a, b) => S.sauvesCrue(m, j, b).length - S.sauvesCrue(m, j, a).length)[0].c; scene(() => { const q = j.quartiers.find(q => q.c === c); q.niveau = Math.max(2, q.niveau); if (quoi !== 'avant') q.inondable = true; if (quoi === 'noye') { q.noye = 3; m.meteo = 'pluie'; } if (quoi === 'limon') q.limon = m.mois + 12; }); vue = quoi; voir(c, 3.6, 0.65); return c; };
const reserves = (part, coupe) => { const c = quartier('entrepot').c; scene(() => { j.quartiers.find(q => q.c === c).niveau = 3; j.reserves = { nourriture: 120 * part, carburant: 60 * part }; if (coupe) { j.tempete = { L: [] }; if (part < 0.2) j.privations = { nourriture: 1, carburant: 1 }; } }); vue = part + (coupe ? 'coupe' : ''); voir(c, 3, 0.7); };
const partir = (quoi) => { const c = quartier('industrie').c; scene(() => { const q = j.quartiers.find(q => q.c === c); if (quoi === 'partie') { q.etat = 'friche'; q.partie = true; } else if (quoi === 'moderne') q.moderne = true; else j.depart = { c, vers: m.iles.find(i => i.nom === 'Lyon').id, fin: m.mois + 3, emplois: 800, raisons: ['impots', 'murs'] }; }); vue = quoi; voir(c, 3.6, 0.6); return c; };

// ── Les chapitres : [titre, texte, à l'arrivée, boutons [texte, action, choisi ?]]
const NEUFS = 4; // (les premiers chapitres : les dernières nouveautés ; les autres sont rangés derrière un bouton)
const CHAPITRES = [
  ['🌪️ Tempête en vue', 'Une tempête est annoncée. Tu as quelques jours et trois préparatifs au plus : rentrer les bateaux, arrêter les ferries, fermer les écoles, protéger les centrales.', () => { orage('annonce'); onglet('secours'); vers('#tempete'); },
    () => [['Elle est annoncée', () => { orage('annonce'); onglet('secours'); vers('#tempete'); }, vue === 'annonce'], ['Tout est prêt', () => orage('prete'), vue === 'prete'], ['Elle frappe', () => { basculer('sans-cote', true); orage('frappe'); }, vue === 'frappe']]],
  ['🌾 Champs inondables', 'Tu choisis où le fleuve déborde : la crue remplit ce champ, et les quartiers voisins restent au sec. Tu dédommages les fermiers, et la terre donne plus l’année suivante.', () => { basculer('sans-cote', true); crue('pret'); },
    () => [['Avant', () => crue('avant'), vue === 'avant'], ['Prêt pour la crue', () => crue('pret'), vue === 'pret'], ['La crue', () => crue('noye'), vue === 'noye'], ['Le choisir', () => fiche(crue('avant'), '#inondable')], ['L’année d’après', () => fiche(crue('limon'), '#inondable'), vue === 'limon']]],
  ['🧺 Réserves de secours', 'Un entrepôt garde de la nourriture et du carburant. Quand plus aucun bateau ne passe, la ville puise dedans ; sans lui, ce qui manque se paie le double.', () => { basculer('sans-cote', true); reserves(1); },
    () => [['La cour pleine', () => reserves(1), vue === '1'], ['Presque vide', () => reserves(0.1), vue === '0.1'], ['Combien de temps tenir ?', () => { reserves(0.6); onglet('secours'); vers('#reserves'); }], ['Coupée, avec réserves', () => { reserves(0.6, true); onglet('secours'); vers('#reserves'); }, vue === '0.6coupe'], ['Coupée, sans réserves', () => { reserves(0, true); onglet('secours'); vers('#reserves'); }, vue === '0coupe']]],
  ['🏭 L’usine veut partir', 'Impôts trop lourds, vieux murs, bouchons : une usine menace de s’installer sur une autre île, avec ses emplois. Tu la retiens, ou tu reprends le terrain.', () => { basculer('sans-cote', true); partir('part'); },
    () => [['Elle fait ses caisses', () => partir('part'), vue === 'part'], ['Lui répondre', () => fiche(partir('part'), '#depart')], ['Modernisée, elle reste', () => fiche(partir('moderne'), '#depart'), vue === 'moderne'], ['Elle est partie', () => partir('partie'), vue === 'partie']]],
  ['⛏️ Mines', 'Le sous-sol se voit sur la carte. Ouvre une mine, puis vends, garde pour tes usines et tes centrales, ou transforme sur place. Un jour, elle sera vide.', () => { basculer('sans-cote', true); mine('charbon'); },
    () => [...Object.entries(S.MATIERES).map(([id, X]) => [`${X.icone} ${X.nom}`, () => mine(id), vue === id]), ['Vide', () => mineVide(), vue === 'vide'], ['🏞️ Devenue un lac', () => mineVide('lac'), vue === 'lac'], ['Vendre ou garder', () => { mine('fer', false); fiche(lieu('mine'), '#mine'); }], ['🗺️ Voir les gisements', () => { ranger(); vue = 'carte'; if (window.cites.calque !== 'soussol') basculerCalque('soussol'); voir(j.quartiers[0].c, 26, 0.85); }, vue === 'carte']]],
  ['⚡ Centrales', 'Chaque centrale a sa case. Le quartier électrique transforme et stocke. Collée à lui, elle se branche seule ; plus loin, des pylônes contournent les quartiers, et on ne bâtit dessous que des champs et des rues.', () => { basculer('sans-cote', true); pylones(); },
    () => [['Les pylônes', pylones, vue === 'pylones'], ['Le poste', petitPoste, vue === 'petitPoste'], ...Object.entries(S.CENTRALES).filter(([id]) => id !== 'vagues').map(([id, X]) => [`${X.icone} ${X.nom}`, () => centrale(id), vue === id]), ['Le quartier électrique', () => { ranger(); vue = 'poste'; fiche(quartier('energie').c, '#poste'); }]]],
  ['🌊 Vagues', 'Au large, des serpents d’acier et des bouées changent la houle en électricité. Plus il y a de vent, plus ils produisent. Mer calme : plus rien.', () => { basculer('sans-cote', true); vagues(0.9); },
    () => [['Grosse houle', () => vagues(0.9), vue === 'fort'], ['Mer calme', () => vagues(0.05), vue === 'calme'], ['Ce qu’elles rapportent', () => { vagues(0.9); fiche(lieu('vagues'), '#centrale'); }]]],
  ['🚧 Travaux', 'Les voitures et le gel usent les rues. Refais-les de jour en deux mois, ou de nuit en un seul, mais les voisins dorment mal.', () => { basculer('sans-cote', true); travaux('jour'); },
    () => [['Pleine de trous', () => travaux('trous'), vue === 'trous'], ['☀️ Le jour', () => travaux('jour'), vue === 'jour'], ['🌙 La nuit', () => travaux('nuit'), vue === 'nuit'], ['Choisir les équipes', () => { onglet('transports'); $('#voirie')?.scrollIntoView({ block: 'center' }); }]]],
  ['🩺 Métiers', 'Tes campus forment des soignants, des ingénieurs ou des professeurs. Sans soignants, l’hôpital ne tourne qu’à moitié.', () => metier(true),
    () => [['Il manque des soignants', () => metier(true), vue === 'manque'], ['Tout le monde est là', () => metier(false), vue === 'bien'], ['Choisir ce que forme le campus', () => { ranger(); vue = ''; fiche(quartier('campus').c, '#filiere'); }]]],
  ['❄️ Grand froid', 'La neige bloque les rues. Les chasse-neige ne peuvent pas aller partout : choisis qui passe d’abord, ou achètes-en d’autres.', () => { basculer('sans-cote', true); froid(0); },
    () => [['Sous la neige', () => froid(0), vue === 'neige'], ['Avec huit chasse-neige', () => froid(8), vue === 'libre'], ['Qui d’abord ?', () => { froid(0); onglet('besoins'); $('#froid')?.scrollIntoView({ block: 'center' }); }]]],
  ['🌫️ Air pollué', 'Un mois sans vent, et la fumée reste sur la ville. Arrête les usines, le charbon ou les voitures, sinon l’hôpital se remplit.', () => { basculer('sans-cote', true); smog(); },
    () => [['Plus de vent', () => smog(), vue === 'smog'], ...Object.entries(S.FREINS).map(([id, X]) => [`${X.icone} ${X.nom}`, () => smog(id), vue === id]), ['Le vent revient', () => smog('vent'), vue === 'vent'], ['Que faire ?', () => { smog(); onglet('besoins'); $('#smog')?.scrollIntoView({ block: 'center' }); }]]],
  ['♻️ Rien ne se perd', 'La chaleur de l’usine chauffe les voisins, l’eau nettoyée arrose les champs, le fumier devient du gaz.', () => { basculer('sans-cote', true); boucle('industrie'); },
    () => [['🔥 Chauffer les voisins', () => boucle('industrie'), vue === 'industrie'], ['💧 Arroser les champs', () => boucle('epuration'), vue === 'epuration'], ['🐄 Du gaz à la ferme', () => boucle('agricole'), vue === 'agricole']]],
  ['🧪 Découvertes', 'Toutes les îles cherchent la même invention. La première la garde cinq ans : elle la vend, ou l’offre à tout l’archipel.', () => course(false),
    () => [['La course', () => course(false), vue === 'course'], ['Tu as trouvé !', () => course(true), vue === 'trouve']]],
  ['🌡️ Chaleur', 'Pendant une canicule, on étouffe dans les quartiers serrés et sans arbres. Des toits peints en blanc ou un parc à côté les rafraîchissent.', () => { basculer('sans-cote', true); canicule(false); },
    () => [['Toits d’avant', () => canicule(false), vue === 'chaud'], ['⬜ Toits blancs', () => canicule(true), vue === 'blanc'], ['🗺️ Carte de la chaleur', carteChaleur], ['Que faire ici ?', () => fiche(four, '#chaleur')]]],
  ['🌋 Volcan', 'Au pied du volcan, à Clermont-Ferrand, une centrale géothermique donne deux fois plus de courant qu’ailleurs. Mais la prochaine éruption peut tout détruire.', () => { basculer('sans-cote', true); voir(geo().c, 4.5, 0.7); },
    () => [['La centrale', () => voir(geo().c, 4.5, 0.7)], ['🌋 L’éruption', eruption]]],
  ['🧳 Touristes', 'Trop de visiteurs : les loyers montent et les habitants râlent. Limite les locations de vacances, ou fais payer une taxe de séjour.', () => { voir(quartier('tourisme').c, 6, 0.7); foule(); },
    () => [['Trop de touristes', () => foule(), vue === 'foule'], ['🔑 Limiter les locations', () => foule('locations_limitees'), vue === 'locations_limitees'], ['🧳 Taxe de séjour', () => foule('taxe_sejour'), vue === 'taxe_sejour']]],
  ['🤖 Robots', 'Usine par usine, tu choisis : des robots, deux fois plus de production, mais moins d’emplois. Tu peux former les ouvriers, ou taxer les robots.', () => { basculer('sans-cote', true); atelier(true); },
    () => [['Avec des robots', () => atelier(true), vue === 'robots'], ['Sans robots', () => atelier(false), vue === 'mains'], ['Faire ton choix', () => { atelier(false); fiche(quartier('industrie').c, '#robots'); }]]],
  ['🔋 Batteries', 'Des batteries géantes gardent le courant en trop l’été, et le rendent l’hiver : pas de coupure en décembre.', () => { basculer('sans-cote', true); accus(false); },
    () => [['Elles se remplissent', () => { accus(false); onglet('besoins'); $('#batteries')?.scrollIntoView({ block: 'center' }); }, vue === 'ete'], ['Elles évitent une coupure', () => { accus(true); onglet('besoins'); $('#batteries')?.scrollIntoView({ block: 'center' }); }, vue === 'hiver']]],
  ['🐀 Les rats', 'Si les poubelles débordent trois mois, les rats arrivent : moins de clients, plus de malades. Ils gagnent les quartiers voisins jusqu’au nettoyage.', () => { basculer('sans-cote', true); infester(true); },
    () => [['Quartier envahi', () => infester(true), vue === 'rats'], ['🧹 Nettoyé', () => infester(false), vue === 'propre'], ['Voir sa fiche', () => { infester(true); fiche(j.quartiers.find(q => q.rats).c, '#rats'); }]]],
  ['🌊 Mine sous la mer', 'Une plateforme au large rapporte beaucoup et fait avancer la recherche. Mais poissons et dauphins s’en vont, et le conseil des îles peut l’interdire.', () => { basculer('sans-cote', true); forer(false); },
    () => [['La plateforme', () => forer(false), vue === 'mine'], ['Interdite par le conseil', () => { forer(true); fiche(port().c, '#mine'); }, vue === 'interdite'], ['Ce qu’elle rapporte', () => { forer(false); fiche(port().c, '#mine'); }]]],
  ['🎣 La pêche', 'Ton port arme des bateaux de pêche, qui rapportent à manger. Si tu pêches trop, il n’y a plus de poisson : il faut en rentrer et attendre deux ans.', () => { basculer('sans-cote', true); flotte(4, 0.9); },
    () => [['4 bateaux, une mer pleine', () => flotte(4, 0.9), vue === '4/0.9'], ['10 bateaux, bancs presque vides', () => flotte(10, 0.2), vue === '10/0.2'], ['Régler le nombre de bateaux', () => fiche(port().c, '#peche')]]],
  ['🚱 Sécheresse', 'Un été trop sec, et l’eau manque. Tu choisis qui se prive : les champs, les piscines ou les logements.', () => { seche('champs'); onglet('besoins'); },
    () => [['🌾 Couper les champs', () => seche('champs'), vue === 'champs'], ['🏊 Fermer les piscines', () => seche('piscines'), vue === 'piscines'], ['Personne ne se prive', () => seche(), vue === 'seche'], ['Choisir dans le panneau', () => { onglet('besoins'); $('#secheresse')?.scrollIntoView({ block: 'center' }); }]]],
  ['🎨 Caractère', 'En un an, un quartier prend l’ambiance de ses voisins. Près d’une vieille usine : artiste, avec des fresques. Près du campus et des bars : étudiant.', () => { basculer('sans-cote', true); decor('artiste'); },
    () => [...Object.entries(S.CARACTERES).map(([id, X]) => [`${X.icone} ${X.nom[0].toUpperCase()}${X.nom.slice(1)}`, () => decor(id), vue === id]), ['Ce qui donne chaque ambiance', () => { fiche(decor0, '#caractere'); const d = $('#caractere details'); if (d) d.open = true; }]]],
  ['🚀 Missions', 'Ton spatioport lance ce que tu choisis : un satellite météo annonce les tempêtes plus tôt. Mais une fusée peut rater, et coûter cher.', () => { basculer('sans-cote', true); decollage(false); },
    () => [['Décollage réussi', () => decollage(false), vue === 'reussi'], ['Lancement raté', () => decollage(true), vue === 'rate'], ['Choisir une mission', () => fiche(pas().c, '#espace')]]],
  ['📰 Le journal', 'Chaque 1er janvier, une page illustrée raconte ton année, avec ta meilleure et ta pire décision.', () => { basculer('sans-cote', true); voir(j.quartiers[0].c, 22); ouvrirAnnee(); },
    () => [['Rouvrir la page', () => ouvrirAnnee()], ['Où la retrouver', () => { $('#annee')?.remove(); onglet('ville'); $('#contenu [data-annee]').scrollIntoView({ block: 'center' }); }]]],
  ['🌊 La mer monte', 'À +2 °C, la mer entre dans les quartiers les plus avancés dans l’eau. Bâtis une digue, surélève-les, ou laisse-les devenir un marais.', () => { basculer('sans-cote', true); eaux(2.6); },
    () => [['À +2,6 °C', () => eaux(2.6), vue === '2.6'], ['À +4 °C', () => eaux(4), vue === '4'], ['🧱 Une digue', () => eaux(2.6, 'digue'), vue === 'digue'], ['🏗️ Surélevé', () => eaux(2.6, 'sureleve'), vue === 'sureleve'], ['🦆 Laissé à la mer', () => eaux(2.6, 'marais'), vue === 'marais'], ['Les quartiers menacés', () => { onglet('archipel'); $('#merMonte').scrollIntoView({ block: 'center' }); }]]],
  ['🔌 Coupures', 'S’il manque de l’électricité, des quartiers s’éteignent pour que le reste tienne. Tu choisis lesquels : l’usine plutôt que l’hôpital.', () => { basculer('sans-cote', true); heure = 22.5; panne(4); },
    () => [['Une centrale en panne', () => panne(4), vue === 'panne'], ['Couper l’hôpital d’abord', () => panne(4, 'premier'), vue === 'premier'], ['Garder l’hôpital allumé', () => panne(4, 'dernier'), vue === 'dernier'], ['Qui est dans le noir ?', () => { onglet('besoins'); $('#coupures')?.scrollIntoView({ block: 'center' }); }], ['Le courant revient', () => { ranger(); vue = 'retour'; }, vue === 'retour']]],
  ['🏭 Vieilles usines', 'Une usine à l’abandon, ou de plus de 25 ans, change de vie. On garde ses murs de brique et sa cheminée.', () => { basculer('sans-cote', true); usine0 ??= usineIci(); vieUsine('lofts'); },
    () => [['Avant : à l’abandon', () => vieUsine(''), vue === 'friche'], ...Object.entries(S.USINES).map(([id, X]) => [`${X.icone} ${X.nom}`, () => vieUsine(id), vue === id])]],
  ['🏖️ L’été', 'De juin à août, les plages se remplissent. En juillet et en août, une régate passe au large et attire des touristes.', () => { basculer('sans-cote', true); mois(6); vue = 'plage'; laPlage(); },
    () => [['La plage en juillet', () => { mois(6); vue = 'plage'; laPlage(); }, vue === 'plage'], ['⛵ La régate', () => { mois(6); vue = 'regate'; aLaRegate(); }, vue === 'regate'], ['La plage en janvier', () => { mois(0); vue = 'hiver'; laPlage(); }, vue === 'hiver']]],
  ['🧭 Besoins', 'Une pastille au-dessus d’un quartier dit ce qui lui manque. Touche-la : sa fiche liste ses besoins, avec un bouton pour régler chacun.', () => { onglet('besoins'); voir(j.quartiers[0].c, 22); },
    () => [['Toucher une pastille', () => $('#pastilles button')?.click()], ['Ce qui manque à la ville', () => onglet('besoins')]]],
  ['⚖️ Choix difficiles', 'De temps en temps, une carte te demande de trancher. Chaque réponse a des suites, parfois des années plus tard.', () => { basculer('sans-cote', true); choisirCarte(possibles()[0][0]); },
    () => [...possibles().map(([id, X]) => [`${X.icone} ${X.titre}`, () => choisirCarte(id), j.choix?.id === id]), ['Mes choix passés', () => { $('#choix')?.remove(); onglet('habitants'); }]]],
  ['🌡️ Climat', 'Le CO₂ de toutes les îles réchauffe l’archipel : plus de canicules et de tempêtes. Si les îles passent au solaire, ça se calme.', () => { chauffer(1.2, 2.6); voir(j.quartiers[0].c, 26); },
    () => [['Après 30 ans de charbon', () => chauffer(3.4, 4.6), m.climat.deg > 3], ['L’archipel passe au solaire', () => chauffer(1.4, 0.3), m.climat.deg === 1.4]]],
  ['🏛️ Conseil', 'Une fois par an, les îles votent une règle commune. Vote pour ou contre dans le panneau, puis convaincs une île amie de te suivre.', () => { debattre('taxe_charbon'); voir(j.quartiers[0].c, 26); },
    () => [...Object.entries(S.REGLES).map(([id, R]) => [`${R.icone} ${R.nom}`, () => debattre(id), m.conseil.vote?.id === id]), ['Compter les voix', () => { while (m.conseil.vote) window.cites.moisSuivant(); onglet('archipel'); $('.therm').closest('.carte').nextElementSibling.scrollIntoView({ block: 'start' }); }]]],
  ['🌙 La nuit', 'Ouvre un quartier la nuit : enseignes, guirlandes et passants, plus de ventes et de touristes, mais du bruit pour les voisins.', () => { basculer('sans-cote', true); heure = 22.5; if (eteint()) ouvrirTout(true); voir(nuits()[0].c, 4, 0.75); },
    () => [...[...new Map(nuits().map(q => [q.type, q])).values()].map(q => [TYPES[q.type].nom, () => voir(q.c, 4, 0.75)]), ['Tout ouvrir', () => ouvrirTout(true), !eteint()], ['Tout fermer', () => ouvrirTout(false), eteint()]]],
  ['🦦 Animaux', 'Des réserves reliées, une eau propre, une nuit noire : les animaux reviennent, et les visiteurs avec eux.', () => { basculer('sans-cote', true); voirBete(j.especes[0]); },
    () => [...j.especes.map(id => [`${S.ESPECES[id].icone} ${S.ESPECES[id].nom}`, () => voirBete(id)]), ['Ce qu’il faut à chacun', () => { onglet('habitants'); $('.espece').scrollIntoView({ block: 'start' }); }]]],
  ['🎓 Étudiants', 'Les campus attirent des jeunes de toutes les îles. Loyers bas et tram : ils viennent, et restent travailler. Trop cher : ils partent chez le voisin.', () => { auxEtudiants(); voir(quartier('campus').c, 7); },
    () => [['Loyers bas', () => loyers(80)], ['Loyers trop chers', () => loyers(160)], ['Un mois passe', () => { window.cites.moisSuivant(); auxEtudiants(); }]]],
  ['🏚️ Vieux quartiers', 'Après 25 ans sans travaux, les façades se ternissent, les loyers et les impôts baissent. « Rénover », dans la fiche du quartier, le remet à neuf.', () => { basculer('sans-cote', true); if (!S.usure(vieux())) age(480); voir(vieux().c, 5, 0.8); },
    () => [['40 ans sans travaux', () => age(480), S.usure(vieux()) > 0], ['Rénové', () => age(0), !S.usure(vieux())], ['Carte : état des bâtiments', () => { const oui = window.cites.calque === 'usure'; basculerCalque(oui ? '' : 'usure'); voir(oui ? vieux().c : j.quartiers[0].c, oui ? 5 : 26, 0.8); }, window.cites.calque === 'usure']]],
  ['🙋 Demandes', 'Un quartier te réclame quelque chose, sans obligation. Tu promets et tu tiens parole : bonheur en hausse. Tu refuses : il boude un peu.', () => { if (!j.demande) demander(); onglet('habitants'); voir(vieux().c, 9); },
    () => (j.demande && !j.demande.promis ? [['Promettre', () => agir(() => S.repondre(m, j, true))], ['Refuser', () => agir(() => S.repondre(m, j, false))]] : [['Revenir à la demande', demander]])],
  ['📈 Prix du marché', 'Dans le panneau : le prix du mois de chaque ressource. Il monte quand l’archipel en manque ; un contrat signé garde le sien.', () => { onglet('commerce'); voir(quartier('port')?.c ?? j.quartiers[0].c, 9); },
    () => [['Mauvaise récolte', () => recolte([1, 1.2, 1.4, 1.55])], ['Récolte abondante', () => recolte([1, 0.9, 0.78, 0.7])]]],
  ['🚶 Rues piétonnes', 'Une rue du centre sans voitures : pavés, terrasses, arbres et passants. Les commerces voisins vendent plus ; les voitures passent plus loin.', () => { basculer('sans-cote', true); voir(pietonnes()[0], 5, 0.85); },
    () => [...pietonnes().map((c, k) => [cell(c).tram ? 'La rue du tram' : `Rue ${k + 1}`, () => voir(c, 5, 0.85)]), ['En faire une autre', () => { onglet('transports'); if ($('[data-tr-pietonne].on') == null) $('[data-tr-pietonne]').click(); $('[data-tr-pietonne]').scrollIntoView({ block: 'center' }); }]]],
  ['👪 Habitants', 'Dans le panneau : les âges, le prix des logements, la délinquance, et ce que les quartiers se fournissent entre eux.', () => { onglet('habitants'); voir(quartier('residentiel').c, 9); },
    () => [['Loyers', 'loyers'], ['Délinquance', 'delits']].map(([nom, k]) => [`Carte : ${nom.toLowerCase()}`, () => { const oui = window.cites.calque === k; basculerCalque(oui ? '' : k); if (!oui) voir(j.quartiers[0].c, 26); }, window.cites.calque === k])],
  ['🏛️ Merveilles', 'Six chantiers géants. Choisis-en une, puis regarde-la monter étape par étape.', () => { basculer('sans-cote', true); voir(laMerveille().c, 7); },
    () => [...Object.entries(MERVEILLES).map(([k, nom]) => [`${nom} <small>${m.iles.find(i => i.quartiers.some(q => q.type === k)).nom}</small>`, () => { if (laMerveille().etape) etape(5); merveille = k; voir(laMerveille().c, 7); }, k === merveille]),
      'Le chantier, étape', ...[1, 2, 3, 4].map(n => [n, () => etape(n), laMerveille().etape === n]), ['Finie', () => etape(5), !laMerveille().etape]]],
  ['🚋 Transports', 'Dans le panneau : change le prix du billet, puis touche une ligne pour régler sa fréquence.', () => { onglet('transports'); voir(quartier('transports').c, 9); },
    () => [['Suivre le tram', () => { onglet('transports'); const l = j._t.lignes.find(l => l.genre === 'tram'), b = $(`[data-tr-ligne="${l.cle}"]`); if (!b.textContent.includes('🎥')) b.click(); }], ['Voir une avenue', () => voir(j.avenues[0], 6)], ['Voir le parking relais', () => voir(j.quartiers.find(q => q.relais).c, 6)]]],
  ['🚨 Secours', 'Annonce une tempête, évacue, puis laisse-la frapper : les équipes partent seules.', () => { onglet('secours'); voir(quartier('securite').c, 10); },
    () => [['1. Annoncer une tempête', tempete], ['2. Évacuer', () => { if (!m.alertes.length) tempete(); $('#pAlertes .evac[aria-pressed="false"]')?.click(); }], ['3. Elle frappe', frappe],
      ['Feu de forêt', feu], ['Carte des risques', () => { const oui = window.cites.calque === 'risques'; basculerCalque(oui ? '' : 'risques'); if (!oui) voir(j.quartiers[0].c, 30); }, window.cites.calque === 'risques']]],
  ['📈 Courbes', 'Huit ans de ta ville. Glisse le doigt sur une courbe pour lire une date.', () => { onglet('courbes'); voir(j.quartiers[0].c, 16); },
    () => ['Paris', 'Lyon', 'Bordeaux'].map(nom => [`Comparer avec ${nom}`, () => { onglet('courbes'); const s = $('#cAutre'); s.value = m.iles.find(i => i.nom === nom).id; s.dispatchEvent(new Event('change', { bubbles: true })); }])],
  ['🏟️ Jeux, Expo', 'Tous les huit ans, une île accueille la fête. Dans le panneau : ton dossier, face aux rivales.', () => { onglet('archipel'); voir(quartier('divertissement').c, 7); },
    () => [['Les Jeux, le soir', () => { heure = 22.5; fete('jeux', quartier('divertissement').c, 4, Math.PI); }], ['L’Exposition, au centre-ville', () => { heure = 11; fete('expo', j.quartiers[0].c, 2); }],
      ['Me porter candidat', () => { onglet('archipel'); $('#gCandidater')?.click(); }, m.grand?.candidats.includes(j.id)]]],
  ['🎩 Maires', 'Facultatif : un maire améliore son quartier tout seul, dans le budget que tu fixes.', () => { basculer('sans-cote', true); maire(); },
    () => [['Voir le maire du campus', maire]]],
  ['🏘️ Quartiers', 'Les rues se rejoignent au cœur du quartier, bordées d’arbres selon le lieu : cyprès aux vignes, platanes aux commerces, cerisiers aux logements, palmiers à la plage.', () => { basculer('sans-cote', true); entree('agricole'); },
    () => Object.entries({ agricole: 'Ferme', residentiel: 'Logements', commerce: 'Commerces', reserve: 'Réserve', energie: 'Énergie', industrie: 'Industrie', aqueduc: 'Château d’eau', epuration: 'Épuration', port: 'Port', tourisme: 'Tourisme' }).filter(([t]) => desservi(t)).map(([t, nom]) => [nom, () => entree(t)])],
];
/** Les rues piétonnes, celles du tram en dernier. */
const pietonnes = () => [...j.pietonnes].sort((a, b) => !!cell(a).tram - !!cell(b).tram);
/** Un quartier de ce type au bord d'une route, vu de près. */
const desservi = (type) => { const R = new Set(j.routes); return j.quartiers.filter(q => q.type === type && q.etat === 'actif' && carte.cases[q.c].v.some(n => R.has(n))).sort((a, b) => b.niveau - a.niveau)[0]; };
const entree = (type) => voir(desservi(type).c, 4, 0.95);
/** Ouvre la fiche du quartier confié à un maire, comme si on le touchait. */
function maire() {
  const q = j.quartiers.find(q => q.maire) || quartier('campus'); lacher(); const g = cell(q.c), R = e.rig; R.focus(g.x, g.z, 9); R.goalTilt = R.tilt = 0.6; R.apply(true); e.camera.updateMatrixWorld();
  const v = e.camera.position.clone().set(g.x, Math.max(g.h, 0), g.z).project(e.camera); if (!$('#fiche.on')) e.emit('tap', { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, pointerType: 'mouse' });
  $('#fiche [data-maire]')?.closest('.carte, details')?.scrollIntoView({ block: 'nearest' });
}

// ── Le panneau
const boite = document.createElement('aside'); boite.id = 'visite'; boite.className = 'panneau'; boite.setAttribute('aria-label', 'Visite des nouveautés'); document.body.append(boite);
const retour = document.createElement('button'); retour.id = 'bVisite'; retour.textContent = '🎬 Visite'; $('#bMenu').before(retour);
const yaw0 = e.rig.yaw; let ici = 0, actions = [];
function ecrire() {
  const [, texte, , boutons] = CHAPITRES[ici]; actions = []; const bouton = ([t, f, oui]) => `<button data-a="${actions.push(f) - 1}" ${oui == null ? '' : `aria-pressed="${!!oui}" class="${oui ? 'on' : ''}"`}>${t}</button>`;
  const l = boutons(), k = l.findIndex(x => typeof x === 'string'), grands = k < 0 ? l : l.slice(0, k);
  boite.innerHTML = `<h2>Les nouveautés</h2><button id="vLibre" class="on">▶ Jouer librement</button><nav>${CHAPITRES.map(([t], n) => ((n < NEUFS) !== (ici < NEUFS) ? '' : `<button data-n="${n}" class="${n === ici ? 'on' : ''}" ${n === ici ? 'aria-current="true"' : ''}>${t}</button>`)).join('')}<button data-n="${ici < NEUFS ? NEUFS : 0}"><b>${ici < NEUFS ? `Celles d’avant (${CHAPITRES.length - NEUFS}) ›` : '‹ Les dernières'}</b></button></nav>
  <p>${texte}</p>${k < 0 ? '' : `<h3>${l[k]}</h3><div class="etapier">${l.slice(k + 1).map(bouton).join('')}</div>`}<div class="actions${k < 0 ? '' : ' deux'}">${grands.map(bouton).join('')}</div>
  <h3>Lumière</h3><div class="etapier">${[[11, 'Jour'], [19, 'Soir'], [22.5, 'Nuit']].map(([h, t]) => bouton([t, () => { heure = h; }, heure === h])).join('')}</div>`;
  const nav = $('#visite nav'), a = nav.querySelector('.on').getBoundingClientRect(), n = nav.getBoundingClientRect(); nav.scrollLeft += a.left - n.left - (n.width - a.width) / 2; // (téléphone : le chapitre ouvert reste en vue)
}
function aller(n) { lacher(); ranger(); $('#choix')?.remove(); $('#annee')?.remove(); e.rig.goalYaw = yaw0; if (window.cites.calque) basculerCalque(''); if (laMerveille().etape) etape(5); if (m.feux.length || m.meteo !== 'clair') { m.feux = []; m.meteo = 'clair'; majTout(); } $('#fiche [data-f="fermer"]')?.click(); heure = 11; ici = n; CHAPITRES[n][2](); garder(); ecrire(); }
/** Entre dans la visite (le temps s'arrête), ou rend la partie : le temps repart à la vitesse v, la caméra revient sur la ville. */
function visiter(oui, v = 1) { body.toggle('visite', oui); $(`#barre [data-v="${oui ? 0 : v}"]`).click(); if (oui) aller(ici); else { heure = null; lacher(); ranger(); $('#choix')?.remove(); $('#annee')?.remove(); if (laMerveille().etape) etape(5); $('#fiche [data-f="fermer"]')?.click(); basculer('sans-cote', false); basculer('sans-palette', false); voir(j.quartiers[0].c, 24, 0.5); } dispatchEvent(new Event('resize')); }
boite.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.id === 'vLibre') return visiter(false); if (b.dataset.n) return aller(+b.dataset.n); actions[b.dataset.a](); const y = boite.scrollTop; ecrire(); boite.scrollTop = y; };
retour.onclick = () => visiter(true);
$('#barre').addEventListener('click', (ev) => { const v = +ev.target.closest('[data-v]')?.dataset.v; if (ev.isTrusted && v && body.contains('visite')) visiter(false, v); }); // (▶ pendant la visite : on veut jouer)

const partie = await fetch('partie.json').then(r => { if (!r.ok) throw new Error('partie.json : ' + r.status); return r.text(); })
  .catch((err) => { body.add('panne'); throw err; });
demarrer(S.charger(partie, carte)); e.rig.minDist = 1.5; visiter(true); window.visite = { aller, CHAPITRES };
