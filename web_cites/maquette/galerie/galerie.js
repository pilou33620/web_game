// ─────────────────────────────────────────────────────────────
//  La galerie des nouveaux rendus : une petite île par dessin (mines, centrales, vagues, pylônes, rues en travaux, neige, air pollué, tuyaux, laboratoires), le moteur du jeu, ses vrais modèles.
//  Une scène : { id, nom, dit, choix: [[valeur, nom]], faire(valeur) → [case ou point visé, distance, inclinaison, tour] }. Construite par ../construire_galerie.mjs.
// ─────────────────────────────────────────────────────────────
import { creerVille } from '../../graphismes/engine/Ville.js';
import { setSaison } from '../../graphismes/engine/Epoques.js';
import { SAISON, U } from '../../graphismes/engine/shared.js';
import { makeRng } from '../../graphismes/engine/noise.js';
import { WEATHERS } from '../../graphismes/engine/Weather.js';
import { generateMap } from '../../graphismes/engine/MapGen.js';
import { installerModeles, lignesDeBus } from '../../graphismes/modeles/index.js';

const $ = (s) => document.querySelector(s), petit = Math.min(screen.width, screen.height) < 600, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const g = generateMap({ seed: 'galerie', radius: 15, shape: 'plaine' });
for (const c of g.cells) { const mer = c.x < -9 + Math.sin(c.z * 0.5) * 1.2; c.h = mer ? (c.x < -12 ? -0.9 : -0.45) : 0.14; c.road = c.mont = c.river = c.lava = false; c.biome = mer ? (c.h < -0.5 ? 'deep' : 'shallow') : c.biome === 'beach' || c.h < 0 ? 'meadow' : 'grass'; }
const nue = (oui) => { for (const c of g.cells) if (c.h > 0 && c.x > -12 && Math.hypot(c.x, c.z) < 11) c.reserve = oui; }; nue(true); // (autour du dessin, rien ne pousse : les hautes herbes le cacheraient)
for (const c of g.cells) c.coast = c.h > 0 && c.n.some(v => v?.h < 0);
const FLEUVE = []; { let c = g.cells.filter(c => c.h > 0).sort((a, b) => Math.hypot(a.x - 13, a.z + 9) - Math.hypot(b.x - 13, b.z + 9))[0]; while (c?.h > 0) { FLEUVE.push(c); c.river = true; c = c.n[3]; } if (c) FLEUVE.push(c); g.chains = [FLEUVE.map(c => c.i)]; } // (un fleuve au nord, d'est en ouest jusqu'à la mer)
const e = creerVille($('#app'), g, { quality: petit || matchMedia('(pointer: coarse)').matches ? 'moyenne' : 'haute', reglages: { dof: false } }); e.roads.setStyle('avenues'); installerModeles(e, [], { graine: 'galerie' }); e.ambiance.speed = 0;
const V = e.ville, pres = (x, z) => g.cells.filter(c => c.h > 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0], O = pres(3, 0);
const va = (c, k, n = 1) => { for (let i = 0; i < n; i++) c = c.n[k]; return c; }, ligne = (c, k, n) => Array.from({ length: n }, (_, i) => va(c, k, i + 1));
const ouvrir = (c) => { c.reserve = false; }, poser = (c, id, niveau = 2, specialites = []) => ouvrir(c) || V.poser(c, id, { etat: 'niveau' + niveau, specialites, animer: false }), rues = (L) => { for (const c of L) if (!c.building) { ouvrir(c); c.n.forEach(v => v && ouvrir(v)); V.route(c); } };
/** Autour du dessin montré : une rue qui y mène, et quelques voisins. */
function voisins(c = O, L = ['residentiel', 'commerce', 'residentiel', 'industrie']) { const R = [...ligne(c, 0, 5), ...ligne(va(c, 0, 2), 1, 3)]; rues(R); [va(c, 0, 3).n[1], va(c, 0, 3).n[5], va(c, 0, 5).n[5], va(c, 0, 1).n[5].n[5]].forEach((x, i) => L[i] && !x.road && !x.building && poser(x, L[i], 1 + (i % 2))); }
/** Le temps qu'il fait, tout de suite (le moteur, lui, le change en douceur). */
const temps = (id) => { e.weather.set(id); for (const k in e.weather.s) if (k in WEATHERS[id]) e.weather.s[k] = WEATHERS[id][k]; };
function vider() {
  e.hiver.set(); e.prevoyance.set(); e.reseaux.set(); e.travaux.set(); e.houlomoteur.set(); e.gisements.set(); e.pollution.vider(); e.especes.set([]); e.vehicles.clear(); temps('clair');
  for (const it of [...e.buildings.items.values()]) V.retirer(it.cell); for (const c of g.cells) if (c.road) V.route(c, false); nue(true);
}
const seul = (id, sp) => (n) => { poser(O, id, +n, sp); voisins(); return [O, 2.9]; };
const N3 = [['1', 'Niveau 1'], ['2', 'Niveau 2'], ['3', 'Niveau 3']];
const mine = (id, nom, dit, atelier) => ({ id: 'mine-' + id, nom, dit, choix: [...N3, ['f', atelier]], faire: (n) => { poser(O, `mine_${id}${n === 'f' ? '_fonte' : ''}`, n === 'f' ? 3 : +n); voisins(); return [O, 2.9]; } });
const PRES = [['loin', 'Vue d’ensemble'], ['pres', 'De près']], tuyau = (a, b) => { const L = e.reseaux.chemin(a, b), p = L[L.length >> 1]; return [{ x: p.x, z: p.z, h: 0.14 }, 1.3, 0.3]; };
const matieres = [['charbon', 'Charbon'], ['fer', 'Fer'], ['aluminium', 'Aluminium'], ['petrole', 'Pétrole'], ['cuivre', 'Cuivre'], ['lithium', 'Lithium'], ['uranium', 'Uranium']];

export const GALERIE = [
  ['Prévoir et tenir bon', [
    { id: 'entrepot', nom: 'L’entrepôt de secours', dit: 'De la nourriture et du carburant pour les mois où plus aucun bateau ne passe. La cour se vide quand la ville puise dedans.', choix: [...N3, ['vide', 'Après la tempête : vide']], faire: (n) => { poser(O, 'entrepot', +n || 3); voisins(); const k = +n ? n / 3 : 0.06; e.prevoyance.set({ reserves: [[O.i, k, k]] }); return [O, 2.7, 0.55]; } },
    { id: 'tempete', nom: 'La tempête', dit: 'Quelques jours pour se préparer : les bateaux tirés au sec, les sacs de sable devant la mer. Puis les vagues cognent sur la côte.', choix: [['prete', 'Tout est prêt'], ['frappe', 'Elle frappe']], faire: (x) => { const p = cotier(0), a = cotier(2), b = cotier(-2); poser(p, 'port', 2); poser(a, 'residentiel', 2); poser(b, 'tourisme', 2); rues(ligne(p, 0, 3)); poser(va(p, 0).n[5], 'commerce', 1); poser(va(p, 0).n[1], 'thermique', 1); if (x === 'frappe') temps('tempete'); e.prevoyance.set({ rentres: [p.i], sacs: [a.i, b.i, va(p, 0).n[1].i], tempete: x === 'frappe' ? [p.i, a.i, b.i, ...[1, -1].map(k => cotier(k).i)] : [] }); return [{ x: (p.x + a.x) / 2, z: (p.z + a.z) / 2, h: 0.14 }, 3.6, 0.45, -1.1]; } },
    { id: 'champ', nom: 'Le champ inondable', dit: 'Tu choisis où le fleuve déborde : les vannes s’ouvrent, l’eau reste entre les levées de terre et la ville garde les pieds au sec. L’année suivante, la terre donne plus.', choix: [['pret', 'Prêt pour la crue'], ['noye', 'La crue'], ['vannes', 'Les vannes de près']], faire: (x) => { const c = rive(6), v = [rive(4), rive(8)]; poser(c, 'agricole', 2); v.forEach((o, i) => poser(o, i ? 'commerce' : 'residentiel', 2)); rues([c.n[1], c.n[2]].filter(o => o && !o.river)); const n = x === 'noye' ? [c.i] : []; if (x === 'noye') temps('pluie'); e.prevoyance.set({ inondables: [c.i], noyes: n }); const k = c.n.findIndex(o => o?.river), f = c.n[k]; return x === 'vannes' ? [{ x: (c.x + f.x) / 2, z: (c.z + f.z) / 2, h: 0.14 }, 1.8, 0.5, 3.4] : [{ x: c.x * 0.75 + f.x * 0.25, z: c.z * 0.75 + f.z * 0.25, h: 0.14 }, 3.4, 0.6, 3.6]; } },
    { id: 'depart', nom: 'L’usine qui veut partir', dit: 'Elle fait ses caisses pour une autre île. Tu la retiens, ou tu la laisses partir et tu reprends le terrain.', choix: [['part', 'Elle fait ses caisses'], ['partie', 'Elle est partie']], faire: (x) => { poser(O, 'industrie', 2); if (x === 'partie') V.poser(O, 'industrie', { etat: 'friche', animer: false }); voisins(); rues(ligne(O, 0, 6)); e.prevoyance.set(x === 'part' ? { departs: [O.i] } : { parties: [O.i] }); return [{ x: O.x + 0.8, z: O.z, h: 0.14 }, 2.8, 0.4, 0.9]; } }]],
  ['Les mines', [
    { id: 'gisements', nom: 'Les gisements', dit: 'Ce que cache le sous-sol se voit tout de suite : la roche affleure, un fanion marque la place.', choix: [['', 'Les sept'], ...matieres], faire: (id) => { const P = matieres.map(([m], k) => [va(va(O, 0, k % 4), k > 3 ? 1 : 0, k > 3 ? 2 : 0), m]); e.gisements.set(P.map(([c, m]) => [c.i, m])); const p = P.find(([, m]) => m === id); return p ? [p[0], 1.5, 0.35] : [{ x: P.reduce((s, p) => s + p[0].x, 0) / 7, z: P.reduce((s, p) => s + p[0].z, 0) / 7, h: 0.14 }, 8, 0.45]; } },
    mine('charbon', 'Mine de charbon', 'Un chevalement, une fosse noire en gradins, des terrils. La cokerie s’ajoute au niveau 2.', 'Cokerie'),
    mine('fer', 'Mine de fer', 'La terre rouge descend en marches, un petit train emporte le minerai vers la fonderie.', 'Fonderie'),
    mine('aluminium', 'Mine d’aluminium', 'La bauxite orange, son convoyeur, puis une fonderie qui la change en tôles.', 'Fonderie'),
    mine('petrole', 'Champ de pétrole', 'Des pompes qui hochent la tête, un derrick, des cuves. La raffinerie fait les carburants.', 'Raffinerie'),
    mine('cuivre', 'Mine de cuivre', 'Une fosse veinée de vert et d’orange. La fonderie tire des câbles.', 'Fonderie'),
    mine('lithium', 'Bassins de lithium', 'La saumure sèche au soleil dans des bassins de toutes les couleurs.', 'Usine de cellules'),
    mine('uranium', 'Mine d’uranium', 'Une entrée sous la montagne, des fûts jaunes, une clôture tout autour.', 'Enrichissement'),
    { id: 'mine-vide', nom: 'La mine vide', dit: 'Un jour il n’y a plus rien. La fosse devient un lac, ou un champ de panneaux solaires.', choix: [['vide', 'Vide'], ['lac', 'Un lac'], ['soleil', 'Panneaux solaires']], faire: (x) => { poser(O, { vide: 'mine_vide', lac: 'lac', soleil: 'solaire' }[x], x === 'soleil' ? 2 : 1); voisins(); return [O, 2.9]; } }]],
  ['Le courant', [
    { id: 'quartier-electrique', nom: 'Le quartier électrique', dit: 'Il transforme le courant des centrales et le garde dans des batteries.', choix: [...N3, ['intelligent', 'Réseau intelligent'], ['batteries', 'Batteries'], ['hydrogene', 'Hydrogène'], ['supra', 'Supraconducteurs']], faire: (n) => { +n ? poser(O, 'energie', +n) : poser(O, 'energie', 3, [n]); voisins(); return [O, 2.9]; } },
    { id: 'solaire', nom: 'Champ solaire', dit: 'Des rangées de panneaux, et au niveau 3 une tour où convergent les miroirs.', choix: N3, faire: seul('solaire') },
    { id: 'eolien', nom: 'Parc d’éoliennes', dit: 'De plus en plus hautes, elles tournent avec le vent du mois.', choix: N3, faire: (n) => [seul('eolien')(n)[0], 3.6, 0.3] },
    { id: 'thermique', nom: 'Centrale thermique', dit: 'Un tas de charbon, un convoyeur, de hautes cheminées : beaucoup de courant, beaucoup de fumée.', choix: N3, faire: (n) => [seul('thermique')(n)[0], 3.3, 0.35] },
    { id: 'geothermie', nom: 'Centrale géothermique', dit: 'La chaleur de la terre monte par des puits et ressort en vapeur blanche.', choix: N3, faire: seul('geothermie') },
    { id: 'nucleaire', nom: 'Centrale nucléaire', dit: 'Les dômes des réacteurs et les tours de refroidissement.', choix: N3, faire: (n) => [seul('nucleaire')(n)[0], 3.5, 0.35] },
    { id: 'fusion', nom: 'Centrale à fusion', dit: 'Sous la verrière, un anneau où brille l’énergie des étoiles.', choix: N3, faire: seul('fusion') },
    { id: 'vagues', nom: 'Machines à vagues', dit: 'Des serpents d’acier, des bouées et des volets que la houle fait bouger. Par mer calme, tout s’arrête.', choix: [['1', 'Niveau 1'], ['2', 'Niveau 2'], ['3', 'Niveau 3'], ['calme', 'Mer calme']], faire: (n) => { const c = large(0); e.houlomoteur.set([[c.i, +n || 3, 'actif', n === 'calme' ? 0.05 : 1.2]]); return [c, 2.4, 0.3]; } },
    { id: 'pylones', nom: 'Les pylônes', dit: 'Un petit poste clôturé à chaque bout, de grands pylônes en retrait des rues. Dessous, on ne bâtit que des champs et des rues ; s’il y a déjà un quartier, la ligne le contourne.', choix: [['loin', 'La ligne'], ['poste', 'Le poste de près'], ['rue', 'La route traverse'], ['longe', 'La route longe'], ['champs', 'Des champs dessous'], ['detour', 'Elle contourne'], ['mer', 'Depuis la mer'], ['colle', 'Collée']], faire: (x) => {
      const fil = (...L) => e.reseaux.set({ lignes: L.map(l => l.map(c => c.i)) }), vers = (a, b, d, t, y) => [{ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: 0.14 }, d, t, y];
      if (x === 'mer') { const p = pres(-4.5, 0), b = va(p, 0, 3); let c = va(p, 3), L = [p]; while (c.h >= 0 || !c.n.every(v => v?.h < 0)) { L.unshift(c); c = va(c, 3); } poser(p, 'energie', 2); poser(b, 'eolien', 2); e.houlomoteur.set([[c.i, 2, 'actif', 1]]); fil([c, ...L], [b, va(p, 0, 2), va(p, 0), p]); return [{ x: p.x - 2.6, z: p.z, h: 0.14 }, 7.5, 0.35, 0.3]; }
      poser(O, 'energie', 2); voisins(O, ['residentiel', 'commerce', 'residentiel']); if (x === 'colle') { poser(va(O, 3), 'solaire', 2); poser(va(O, 2), 'eolien', 1); return [{ x: O.x - 1, z: O.z, h: 0.14 }, 4.6, 0.4]; }
      const c = va(O, 3, 4), M = [va(O, 3, 3), va(O, 3, 2), va(O, 3)]; poser(c, 'thermique', 2);
      if (x === 'detour') { poser(M[1], 'residentiel', 2); poser(M[1].n[5], 'commerce', 1); fil([c, M[0], M[0].n[1], M[1].n[1], M[2], O]); return vers(c, O, 7.5, 0.55, 0.3); }
      if (x === 'champs') { poser(M[1], 'agricole', 2); poser(M[1].n[2], 'agricole', 1); }
      if (x === 'rue') { const R = [va(M[1], 5, 2), M[1].n[5], M[1], M[1].n[2], va(M[1], 2, 2)]; rues(R); poser(R[0].n[0], 'residentiel', 2); poser(R[4].n[0], 'residentiel', 1); }
      if (x === 'longe') { rues(M); poser(M[1].n[1], 'residentiel', 2); }
      fil([c, ...M, O]); if (x === 'poste') return [{ x: O.x - 1.25, z: O.z, h: 0.2 }, 1.7, 0.4, 0.7]; return x === 'rue' ? [M[1], 3.4, 0.35, 0.5] : vers(c, O, 7.5, 0.4, 0.3); } }]],
  ['Les rues', [
    { id: 'travaux', nom: 'Rues en travaux', dit: 'La nuit, deux fois plus vite sous les projecteurs, mais les voisins se réveillent.', choix: [['jour', 'Le jour'], ['nuit', 'La nuit'], ['trous', 'Avant : pleine de trous']], faire: (x) => { const R = ligne(O, 0, 6); poser(O, 'commerce', 2); rues(R); for (const k of [1, 2, 3, 4]) { poser(R[k].n[1], k % 2 ? 'residentiel' : 'commerce', 1 + k % 2); if (k < 4) poser(R[k].n[5], 'residentiel', 2); } const c = R[2]; e.travaux.set(x === 'trous' ? { usees: [c.i, R[1].i] } : { chantiers: [[c.i, x === 'nuit']] }); if (x === 'nuit') heure(23); return [c, 1.5, 0.35]; } }]],
  ['La ville vivante', [
    { id: 'bus', nom: 'Le pôle de transports', dit: 'Les bus arrivent par les rues, s’arrêtent au quai et repartent par une autre rue vers les quartiers voisins.', choix: N3, faire: (n) => { poser(O, 'transports', +n); const L = [[0, 'commerce'], [3, 'residentiel'], [1, 'residentiel'], [4, 'residentiel']].map(([k, t], i) => { rues(ligne(O, k, 2)); const c = va(O, k, 3); poser(c, t, 2); poser(va(O, k).n[(k + 1) % 6], 'residentiel', 1 + i % 2); return { c: c.i, type: t, etat: 'actif', niveau: 2 }; });
      apres = () => { const B = lignesDeBus(e, { quartiers: [{ c: O.i, type: 'transports', etat: 'actif', niveau: +n }, ...L], routes: g.cells.filter(c => c.road).map(c => c.i) }); e.vehicles.setBus(B.map(l => l.map(i => g.cells[i])), B.map(() => ({ n: 2 }))); e.vehicles.addCars(6, makeRng('bus')); }; return [O, 3.1, 0.6, 3.7]; } },
    { id: 'animaux', nom: 'Les animaux', dit: 'À la taille des habitants, bien plus petits que les maisons. Le lynx longe l’étang, la cigogne niche sur son mât ; aucun ne sort de la réserve.', choix: [['lynx', 'Le lynx'], ['cigogne', 'La cigogne']], faire: (x) => { poser(O, 'reserve', 2); poser(va(O, 1), 'residentiel', 2); poser(va(O, 0), 'residentiel', 1); e.especes.set([{ espece: x, c: O.i }]); return [O, 2.7, 0.45]; } }]],
  ['L’hiver et l’air', [
    { id: 'neige', nom: 'Grand froid', dit: 'La neige bloque les rues : congères devant les portes, bonshommes de neige, chasse-neige au travail.', choix: [['neige', 'Rues bloquées'], ['engin', 'Le chasse-neige']], faire: (x) => { ville(); temps('neige'); const R = ligne(O, 0, 5); e.hiver.set({ enneiges: [O.i, R[1].n[1].i, R[1].n[5].i], chasse: [R[0].i, R[1].i, R[1].i, R[2].i] }); return x === 'neige' ? [O, 2.7] : [R[1], 2, 0.4]; } },
    { id: 'air', nom: 'Air pollué', dit: 'Sans vent, la fumée des usines et des voitures reste au-dessus de la ville.', choix: [['smog', 'Sans vent'], ['vent', 'Le vent revient']], faire: (x) => { ville(); poser(va(O, 3), 'industrie', 3); poser(va(O, 2), 'thermique', 2); const L = [...e.buildings.items.values()].map(i => i.cell.i); if (x === 'smog') { temps('brume'); e.pollution.set([...L, ...g.cells.filter(c => c.road).map(c => c.i)].map(i => ({ i, air: 1, eau: 0, sol: 0 }))); } else e.pollution.vent(0.6, 0.9); return [O, 6, 0.3]; } }]],
  ['Rien ne se perd', [
    { id: 'chaleur', nom: 'La chaleur de l’usine', dit: 'Un tuyau enterré porte la chaleur perdue de l’usine jusqu’aux logements voisins. On ne voit que la terre refermée et ses plaques.', choix: PRES, faire: (x) => { poser(O, 'industrie', 3); voisins(O, []); const L = [va(va(O, 4), 5), va(va(O, 1), 2), va(O, 3)]; for (const c of L) poser(c, 'residentiel', 2); e.reseaux.set({ tuyaux: [{ de: O.i, vers: L.map(c => c.i), id: 'chaleur' }] }); return x === 'pres' ? tuyau(O, L[0]) : [va(O, 4), 4.6, 0.45]; } },
    { id: 'eau', nom: 'L’eau nettoyée arrose les champs', dit: 'L’eau sale de la ville est nettoyée à la station d’épuration, puis un petit canal l’amène aux fermes voisines : trois fois moins d’eau à fournir, et 15 % de récoltes en plus.', choix: PRES, faire: (x) => { poser(O, 'epuration', 2); voisins(O, []); const L = [va(va(O, 4), 5), va(va(O, 2), 3), va(O, 4, 2)]; for (const c of L) poser(c, 'agricole', 2); e.reseaux.set({ tuyaux: [{ de: O.i, vers: L.map(c => c.i), id: 'eau' }] }); return x === 'pres' ? tuyau(O, L[0]) : [va(O, 4), 4.6, 0.45]; } },
    { id: 'canal', nom: 'Le canal, les rues, les quartiers', dit: 'Le canal passe entre les cases : il ne bloque jamais rien. Un pont là où la rue le traverse, une rangée d’arbres là où elle le longe, un quai contre un quartier.', choix: [['pont', 'La route traverse'], ['longe', 'La route longe'], ['quai', 'Le quai en ville']], faire: (x) => {
      const F = va(O, 4, x === 'longe' ? 5 : 3); poser(O, 'epuration', 2); poser(F, 'agricole', 2); const L = e.reseaux.chemin(O, F), P = L.slice(1).map((s, k) => L[k].V.filter(c => s.V.includes(c))), m = P.length >> 1, [a, b] = P[m], k = a.n.indexOf(b), cote = (u) => P.map(([c, d], i) => { const A = L[i], B = L[i + 1]; return ((c.x - A.x) * (B.z - A.z) - (c.z - A.z) * (B.x - A.x) > 0) === u ? c : d; }).filter((c, i, T) => T.indexOf(c) === i && !c.building), G = cote(true), w = G[m >> 1];
      if (x === 'pont') rues([a.n[(k + 3) % 6], a, b, b.n[k]]); else if (x === 'longe') { const R = G, j = R[0].n.indexOf(R[1]); rues([R[0].n[(j + 3) % 6], ...R, R.at(-1).n[j]].filter(c => !c.building)); } else { G.forEach((c, i) => poser(c, i % 2 ? 'commerce' : 'residentiel', 2)); cote(false).forEach((c, i) => poser(c, i % 2 ? 'residentiel' : 'commerce', 1 + i % 2)); }
      e.reseaux.set({ tuyaux: [{ de: O.i, vers: [F.i], id: 'eau' }] }); const v = x === 'longe' ? 0.45 : 0; return [{ x: (L[m].x + L[m + 1].x) / 2 * (1 - v) + w.x * v, z: (L[m].z + L[m + 1].z) / 2 * (1 - v) + w.z * v, h: 0.14 }, { pont: 1.4, longe: 2.6, quai: 2.2 }[x], x === 'quai' ? 0.75 : 0.5]; } },
    { id: 'gaz', nom: 'Le gaz de la ferme', dit: 'Un digesteur au dôme vert change le fumier et les restes des champs en gaz.', choix: [['pres', 'De près'], ['ferme', 'La ferme entière']], faire: (x) => { poser(O, 'agricole', 2); voisins(O, ['residentiel']); e.reseaux.set({ tuyaux: [{ de: O.i, vers: [], id: 'gaz' }] }); const M = e.reseaux.group.children[0].instanceMatrix.array; return x === 'pres' ? [{ x: M[12], z: M[14], h: 0.14 }, 0.95, 0.3] : [O, 2.6, 0.4]; } }]],
];
const cotier = (k) => { const L = g.cells.filter(c => c.coast && !c.river && Math.abs(c.z) < 7).sort((a, b) => a.z - b.z || a.x - b.x), M = [...new Map(L.map(c => [c.z.toFixed(2), c])).values()], i = M.reduce((m, c, i) => (Math.abs(c.z - 2) < Math.abs(M[m].z - 2) ? i : m), 0); return M[i + k]; }; // (la côte ouest, un rang par case)
const rive = (k) => FLEUVE[k].n.filter(c => c && !c.river && c.z > FLEUVE[k].z)[0]; // (au sud du fleuve)
const large = (k) => { const L = g.cells.filter(c => c.h < 0 && c.n.every(v => v?.h < 0) && c.n.some(v => v.n.some(w => w?.h > 0))).sort((a, b) => Math.abs(a.z - O.z) - Math.abs(b.z - O.z)); return L[k ? 0 : 1]; };
const ville = () => { const R = ligne(O, 0, 5); poser(O, 'residentiel', 2); rues(R); [['commerce', 1], ['residentiel', 3], ['residentiel', 2], ['commerce', 2]].forEach(([t, n], i) => { poser(R[i % 2 ? 3 : 1].n[i < 2 ? 1 : 5], t, n); }); poser(va(O, 4), 'residentiel', 1); };

// ── L'heure, la caméra
let apres = null; let hVoulue = 11; // (apres : ce qu'une scène pose une fois les rues tracées)
 const heure = (h) => { hVoulue = h; e.ambiance.setHour(h); };
const R = e.rig; let tourne = !calme; R.minDist = 0.9; R.maxDist = 40;
function viser([c, d, tilt = 0.45, tour = 0.6]) {
  const large = innerWidth / innerHeight, k = large < 0.8 ? 1.5 : large < 1.25 ? 1.2 : 1; R.yaw = R.goalYaw = tour; R.tilt = R.goalTilt = tilt; R.focus(c.x, c.z, d * k, c.h > 0 ? c.h + 0.18 : 0.1); R.dist = d * k * 1.35; R.apply(true); tourne = !calme;
  { const p = e.camera.position, L = Math.hypot(c.x - p.x, c.z - p.z) || 1, r = d * k * (innerWidth < 760 ? 0.18 : 0.12) / L; R.focus(c.x + (p.x - c.x) * r, c.z + (p.z - c.z) * r, d * k); R.apply(true); } // (le dessin au-dessus de la fiche)
}
e.on('frame', (dt) => { if (tourne) R.goalYaw += (typeof dt === 'number' && dt < 0.2 ? dt : 0.016) * 0.07; });
for (const t of ['pointerdown', 'wheel']) e.renderer.domElement.addEventListener(t, () => { tourne = false; }, { passive: true });

// ── La page : la liste, la fiche, les choix
const PLAT = GALERIE.flatMap(([, L]) => L), vues = {}; let ici = null;
$('#liste').innerHTML = GALERIE.map(([t, L]) => `<section><h2>${t}</h2><div>${L.map(s => `<button data-s="${s.id}"><img src="vignettes/${s.id}.webp" alt="" width="144" height="96" loading="lazy">${s.nom}</button>`).join('')}</div></section>`).join('');
export function montrer(id, valeur) {
  const s = PLAT.find(x => x.id === id) || PLAT[1], v = vues[s.id] = valeur ?? vues[s.id] ?? (s.choix === N3 || s.choix?.length > 3 && !['gisements', 'vagues', 'pylones'].includes(s.id) ? '3' : s.choix?.[0][0]) ?? '', neuf = ici !== s; ici = s;
  vider(); const jour = hVoulue; const vue = s.faire(v); if (hVoulue !== jour) voulu = jour; else if (voulu != null) { heure(voulu); voulu = null; } V.refaire(); apres?.(); apres = null; e.vegetation.items = []; e.vegetation.rebuild(); // (sans les grandes herbes du moteur, hors d'échelle à côté des quartiers)
  const froid = s.id === 'neige'; U.uSnow.value = +froid; if (SAISON.v !== (froid ? 0 : 2)) setSaison(e, froid ? 0 : 2); // (la neige est déjà tombée)
 
  if (neuf || ['champ', 'gisements', 'pylones', 'animaux', 'neige', 'chaleur', 'eau', 'canal', 'gaz'].includes(s.id)) viser(vue);
  $('#nom').textContent = s.nom; $('#dit').textContent = s.dit; $('#rang').textContent = `${PLAT.indexOf(s) + 1} sur ${PLAT.length}`; $('#choix').innerHTML = (s.choix || []).map(([x, n]) => `<button data-v="${x}" aria-pressed="${x === v}">${n}</button>`).join('');
  for (const b of document.querySelectorAll('#liste button')) { const oui = b.dataset.s === s.id; b.setAttribute('aria-current', oui); if (oui && neuf) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calme ? 'auto' : 'smooth' }); }
  heures(); if (neuf && location.hash.slice(1) !== s.id) history.replaceState(null, '', '#' + s.id);
}
let voulu = null; // (l'heure à retrouver après une scène de nuit)
const heures = () => { for (const b of document.querySelectorAll('#heure button')) b.setAttribute('aria-pressed', +b.dataset.h === hVoulue); };
$('#liste').onclick = (ev) => { const b = ev.target.closest('[data-s]'); if (b) montrer(b.dataset.s); };
$('#choix').onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (b) montrer(ici.id, b.dataset.v); };
$('#heure').onclick = (ev) => { const b = ev.target.closest('[data-h]'); if (b) { voulu = null; heure(+b.dataset.h); heures(); } };
const pas = (n) => montrer(PLAT[(PLAT.indexOf(ici) + n + PLAT.length) % PLAT.length].id); $('#avant').onclick = () => pas(-1); $('#apres').onclick = () => pas(1);
addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight') pas(1); else if (ev.key === 'ArrowLeft') pas(-1); }); addEventListener('hashchange', () => { if (location.hash.slice(1) !== ici?.id) montrer(location.hash.slice(1)); });
heure(11); montrer(location.hash.slice(1)); Object.assign(window, { hexa: e, galerie: { montrer, PLAT, arreter: () => { tourne = false; } } });
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('pret')));
