// ─────────────────────────────────────────────────────────────
//  L'équipe d'adjoints du maire, sans rendu. Entièrement facultative : personne par défaut, le joueur prend qui il veut et fixe une seule limite de dépenses pour toute l'équipe.
//  Chaque mois, un adjoint fait seul le travail courant de son domaine (EQUIPE.taches au plus), jamais au-delà de l'enveloppe, jamais en laissant moins de RESERVE au trésor. Il ne démolit
//  rien, ne bâtit rien de neuf, ne touche ni aux impôts, ni aux lois, ni à ce que le joueur a réglé. Ce qui dépasse la limite, ou qui change la ville, il le conseille : un bouton le fait.
//  État : ile.adjoints = { qui: [clés d'ADJOINTS], max (€ par mois), reste (l'enveloppe non dépensée, gardée EQUIPE.mois mois) }. Les îles de l'IA font déjà ce travail (ia/index.js).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { RESERVE } from './maires.js';
import * as S from './simulation.js';

export const EQUIPE = { min: 500, max: 10000, pas: 500, depart: 2000, taches: 3, mois: 6 };
const nom = (q) => TYPES[q.type].nom, le = (m, ile, c) => S.nomRue(m, ile, c);
/** Un adjoint : travaux(m, ile) → ce qu'il a à faire, le plus pressé d'abord : [{ cout, texte, faire() → '' ou le refus, conseil (ne le fait jamais seul) }]. */
export const ADJOINTS = {
  travaux: { icone: '🔧', nom: 'Travaux', desc: 'Relève les ruines, répare, rénove les vieux quartiers et les rues usées', travaux(m, ile) {
    const Q = ile.quartiers.filter(q => !q.maire && !q.occupe); // (un quartier confié : son maire s'en occupe)
    return [...Q.filter(q => q.etat === 'ruine' && !TYPES[q.type].merveille).map(q => ({ cout: Math.round(TYPES[q.type].cout * 0.4), texte: `reconstruire : ${nom(q)}`, faire: () => S.reconstruire(m, ile, q.c) })),
      ...Q.filter(q => q.etat !== 'ruine' && q.degats > 0).map(q => ({ cout: S.coutReparation(q), texte: `réparer : ${nom(q)}`, faire: () => S.reparer(m, ile, q.c) })),
      ...(S.voirie(ile) === 'main' ? S.ruesUsees(ile).map(c => ({ cout: S.coutRue(ile, c), texte: `refaire la ${le(m, ile, c)}`, faire: () => S.refaireRue(m, ile, c) })) : []),
      ...Q.filter(q => q.etat === 'actif' && S.usure(q) >= 0.4).sort((a, b) => S.usure(b) - S.usure(a)).map(q => ({ cout: S.coutRenovation(q), texte: `rénover : ${nom(q)}`, faire: () => S.renover(m, ile, q.c) }))];
  } },
  circulation: { icone: '🚦', nom: 'Circulation', desc: 'Pose feux et radars où il faut, ajoute des bus et des trams aux lignes pleines', travaux(m, ile) {
    const B = S.ruesBouchees(ile), pleines = ile._t.lignes.filter(l => l.plein && l.freq === 'normale' && l.genre !== 'ferry');
    return [...pleines.map(l => ({ cout: Math.round(l.frais * (S.FREQUENCES.renforcee.frais - 1)), texte: `ligne pleine : plus de passages (${S.LIGNES[l.genre].nom.toLowerCase()})`, faire: () => S.reglerFrequence(m, ile, l.cle, 'renforcee') })),
      ...B.filter(f => !S.refusFeux(m, ile, f.c)).map(f => ({ cout: S.FEUX.cout, texte: `des feux intelligents, ${le(m, ile, f.c)}`, faire: () => S.poserFeux(m, ile, f.c) })),
      ...S.dangers(m, ile).filter(x => x.risque > 0.03 && !S.refusRadar(ile, x.c)).map(x => ({ cout: S.RADAR.cout, texte: `un radar, ${le(m, ile, x.c)}`, faire: () => S.poserRadar(m, ile, x.c) })),
      ...B.filter(f => (f.feux || !f.carrefour) && !S.peutElargir(m, ile, f.c)).map(f => ({ conseil: true, cout: S.coutAvenue(m, f.c), texte: `élargir la ${le(m, ile, f.c)} en avenue : elle est bouchée`, faire: () => S.elargir(m, ile, f.c) }))];
  } },
  climat: { icone: '🌦️', nom: 'Climat et risques', desc: 'Prépare les tempêtes, cure les égouts, déblaie la boue et la neige, peint les toits en blanc', travaux(m, ile) {
    const L = [], C = m.catastrophes !== 'aucune', add = (cout, texte, faire, conseil) => L.push({ cout, texte, faire, conseil });
    if (S.alerteTempete(m, ile)) for (const id of S.preparatifs(m, ile).filter(id => id !== 'ecoles' && !ile.abri?.includes(id)).slice(0, Math.max(0, 3 - (ile.abri?.length || 0)))) add(S.PREPARER[id].cout || 0, `avant la tempête : ${S.PREPARER[id].nom.toLowerCase()}`, () => S.preparerTempete(m, ile, id, true));
    for (const a of S.aEvacuer(m, ile)) if (!S.evacue(a, ile) && S.menaces(m, ile, a).length) add(0, `évacuer la zone menacée (${{ tempete: 'tempête', crue: 'crue', eruption: 'éruption' }[a.type]})`, () => S.evacuer(m, ile, a.type, true), true);
    if (S.alerteOrage(m, ile) && (ile.curage || 0) <= m.mois + 1) add(S.coutCurage(ile), 'curer les égouts avant l’orage', () => S.curerEgouts(m, ile));
    for (const q of S.quartiersSales(m, ile)) if (q.boue > 1) add(S.PLUIE.equipe, `une équipe contre la boue : ${nom(q)}`, () => S.nettoyerBoue(m, ile, q.c));
    if (ile.quartiers.filter(q => q.enneige).length > ile.quartiers.length / 4) add(S.FROID.cout, 'un chasse-neige de plus', () => S.acheterEngin(m, ile));
    if ([3, 4].includes(m.mois % 12)) for (const q of S.etouffants(ile)) if (!S.refusBlanc(ile, q)) add(S.coutBlanc(q), `des toits blancs avant l’été : ${nom(q)}`, () => S.blanchir(m, ile, q.c));
    if (C && m.vie) for (const x of S.menacesOrage(m, ile)) if (x.r > 0.45 && !S.refusCiterne(ile, x.q)) add(S.coutCiterne(x.q), `une citerne contre les orages : ${nom(x.q)}`, () => S.poserCiterne(m, ile, x.q.c));
    const p = C && m.vie && S.meilleurParatonnerre(m, ile); if (p?.n >= 4) add(S.FOUDRE.cout, `un paratonnerre pour ${p.n} quartiers`, () => S.poserParatonnerre(m, ile, p.c));
    return L;
  } },
  quotidien: { icone: '🩺', nom: 'Vie quotidienne', desc: 'Chasse les rats, isole les logements avant l’hiver, oriente les campus vers les métiers qui manquent', travaux(m, ile) {
    const L = ile.quartiers.filter(q => q.rats).map(q => ({ cout: S.coutRats(q), texte: `chasser les rats : ${nom(q)}`, faire: () => S.deratiser(m, ile, q.c) }));
    if (m.vie) { const E = S.effectifs(ile), id = Object.keys(S.METIERS).filter(id => E[id].part < 0.9).sort((a, b) => E[a].part - E[b].part)[0], q = id && ile.quartiers.find(q => q.type === 'campus' && q.etat === 'actif' && !q.filiere);
      if (q && !ile.quartiers.some(x => x.filiere === id)) L.push({ cout: 0, texte: `le campus forme des ${S.METIERS[id].nom.toLowerCase()}`, faire: () => S.reglerFiliere(m, ile, q.c, id) }); }
    if ([8, 9, 10].includes(m.mois % 12)) for (const q of ile.quartiers) if (!S.refusIsoler(ile, q)) L.push({ cout: S.coutIsoler(q), texte: `isoler avant l’hiver : ${nom(q)}`, faire: () => S.isoler(m, ile, q.c) });
    for (const p of ile.prets) if (ile.tresor > 3 * S.coutRemboursement(p) + RESERVE) L.push({ conseil: true, cout: S.coutRemboursement(p), texte: 'rembourser un prêt : le trésor est plein, et les intérêts s’arrêtent', faire: () => S.rembourser(m, ile, p.id) });
    return L;
  } },
};

/** Prend (oui) ou remercie un adjoint. */
export function engager(ile, cle, oui) {
  if (!ADJOINTS[cle]) return 'Inconnu'; const A = ile.adjoints ??= { qui: [], max: EQUIPE.depart, reste: 0 };
  A.qui = [...A.qui.filter(k => k !== cle), ...(oui ? [cle] : [])]; if (!A.qui.length) delete ile.adjoints; return '';
}
export function reglerAdjoints(ile, max) {
  const A = ile.adjoints; if (!A || !Number.isFinite(max)) return 'Pas d’adjoint'; A.max = Math.min(EQUIPE.max, Math.max(EQUIPE.min, max)); A.reste = Math.min(A.reste, EQUIPE.mois * A.max); return '';
}
/** Ce que conseille l'équipe, un conseil par adjoint au plus : [{ cle, cout, texte, cher (au-dessus de la limite), faire }]. Ne change rien. */
export const conseilsAdjoints = (m, ile) => (ile.adjoints?.qui || []).flatMap(cle => {
  const x = ADJOINTS[cle].travaux(m, ile).find(x => x.conseil || x.cout > EQUIPE.mois * ile.adjoints.max); return x ? [{ ...x, cle, cher: !x.conseil }] : []; // (le reste, il le fera seul, ce mois-ci ou en économisant un peu)
});
/** Le joueur dit oui au conseil de cet adjoint : payé par le trésor, hors de l'enveloppe. */
export function suivreAdjoint(m, ile, cle) { const x = conseilsAdjoints(m, ile).find(x => x.cle === cle); return !x ? 'Ce conseil n’a plus lieu d’être' : ile.tresor < x.cout ? 'Pas assez d’argent' : x.faire(); }
/** Le mois des adjoints, après celui des îles. */
export function mois(m) {
  for (const ile of m.iles) { const A = ile.adjoints; if (!A || ile.ia) continue; A.reste = Math.min(EQUIPE.mois * A.max, A.reste + A.max); const fait = [];
    for (const cle of A.qui) { let n = 0; for (const x of ADJOINTS[cle].travaux(m, ile)) {
      if (n >= EQUIPE.taches) break; if (x.conseil || x.cout > A.reste || (x.cout && ile.tresor - x.cout < RESERVE) || x.faire()) continue; A.reste -= x.cout; n++; fait.push(`${ADJOINTS[cle].icone} ${x.texte}${x.cout ? ` (−${x.cout.toLocaleString('fr-FR')} €)` : ''}`);
    } }
    A.fait = fait; if (fait.length) S.noter(m, `Vos adjoints : ${fait.join(' ; ')}`, 'info', ile.id);
  }
}
