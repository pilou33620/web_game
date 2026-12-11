// ─────────────────────────────────────────────────────────────
//  L'adaptateur de Cités de l'archipel pour le cerveau universel de web_ia (js/web_ia.js).
//  Chaque île IA a un dirigeant (personnalité façon Civ 6 : gènes + agenda), en plus de son profil économique (vin, chimie…).
//  Ce fichier traduit l'île dans le vocabulaire commun (stocks, revenus, besoins, voisins, actions étiquetées) ;
//  le cerveau choisit quoi bâtir ou améliorer, selon la personnalité, les voisins et la prévision du trésor.
// ─────────────────────────────────────────────────────────────
import './web_ia.js';
import { TYPES, ROUTE, PROFILS, TECHS } from './donnees.js';
const A = globalThis.WebAI;
const borne = A.borne;

// le dirigeant de départ selon le profil économique de l'île (une île très rivale devient conquérante)
const DIRIGEANT_DU_PROFIL = { tourisme: 'marchand', vin: 'batisseur', savoir: 'savant', electronique: 'savant', chimie: 'conquerant', industrie: 'colon', energie: 'prudent' };

/** Le dirigeant de l'île (créé au besoin : une sauvegarde d'avant n'en a pas). `m.profilsIA` : les gènes entraînés par web_ia, par personnalité. */
export function dirigeantDe(m, ile) {
  if (!ile._dir) {
    if (!ile.dirigeant) {
      const cle = ile.rivalite > 0.8 ? 'conquerant' : DIRIGEANT_DU_PROFIL[ile.profil] || 'batisseur';
      ile.dirigeant = { cle, genes: { ...A.DIRIGEANTS[cle].genes, ...(m.profilsIA?.[cle] || {}) } };
    }
    const d = A.creerDirigeant(ile.dirigeant.cle);
    Object.assign(d.genes, ile.dirigeant.genes);
    Object.defineProperty(ile, '_dir', { value: d, writable: true, enumerable: false });
  }
  return ile._dir;
}

// les étiquettes du cerveau pour chaque quartier
const TAGS = {
  residentiel: ['expansion', 'economie'], commerce: ['economie', 'commerce'], industrie: ['economie'], agricole: ['infrastructure', 'economie'],
  energie: ['infrastructure'], aqueduc: ['infrastructure'], dessalement: ['infrastructure'], epuration: ['infrastructure', 'bonheur'], dechets: ['infrastructure'],
  port: ['commerce', 'infrastructure'], aerodrome: ['infrastructure', 'commerce'], gare: ['infrastructure'], transports: ['infrastructure'],
  hopital: ['defense', 'bonheur'], securite: ['defense'], campus: ['science'],
  parc: ['bonheur'], reserve: ['bonheur'], culte: ['bonheur'], theatre: ['bonheur'], divertissement: ['bonheur', 'commerce'], tourisme: ['commerce', 'economie'],
  gouvernement: ['economie'], diplomatique: ['commerce'], spatioport: ['science', 'commerce'],
};
// shortcut: gain d'impôts estimé par mois pour la prévision du trésor (ordre de grandeur), à affiner si l'IA se trompe de budget
const GAIN = { residentiel: 300, commerce: 250, industrie: 250, agricole: 120, tourisme: 350, gouvernement: 400 };

/** L'île vue par le cerveau. */
export function observer(m, ile, S) {
  const t = ile._t, r = ile.ratio, rci = S.demandeRCI(ile), hiver = ile._meteo?.saison === 'hiver';
  const net = Object.values(ile.finances || {}).reduce((a, b) => a + b, 0);
  const hab = t.actifs.filter((q) => TYPES[q.type].genre === 'habitat'), part = (f) => (hab.length ? 1 - hab.filter(f).length / hab.length : 0);
  const maxPop = Math.max(...m.iles.map((i) => i.pop), 1);
  const besoins = {
    elec: borne((1.15 - r.elec) / 0.5), eau: borne((1.15 - r.eau) / 0.5), dechets: borne((1.1 - r.dechets) / 0.5),
    alimentation: hiver ? 0 : borne((1 - r.alimentation) / 0.5), logement: borne(rci.r), emplois: borne(Math.max(rci.c, rci.i)),
    bonheur: borne((68 - ile.bonheur) / 25), transport: borne((t.congestion - 0.8) / 0.4), egouts: borne((ile.egouts || 0) / 5),
    sante: ile.pop > 3000 ? part((q) => (q.recu?.sante || 0) > 0) : 0, securite: ile.pop > 3000 ? part((q) => (q.recu?.securite || 0) > 0) : 0,
    education: ile.pop > 3000 ? part((q) => q._eq?.campus) : 0,
  };
  const moi = dirigeantDe(m, ile);
  const voisins = m.iles.filter((i) => i !== ile).map((i) => ({
    id: i.id, armee: 1, richesse: (i.tresor + 5000) / (ile.tresor + 5000), science: (i.techs.length + 1) / (ile.techs.length + 1),
    territoire: (i.pop + 500) / (ile.pop + 500), distance: S.coutLien(m, ile.id, i.id) / 150,
    attaqueMoi: S.embargo(m, ile.id, i.id) || S.relation(m, ile.id, i.id) < -50, estConquerant: i.dirigeant?.cle === 'conquerant',
  }));
  return {
    stocks: { tresor: ile.tresor }, revenus: { tresor: net }, besoins, voisins, menace: 0,
    espace: 1, reserve: { tresor: 1500 }, budget: 1 + Math.min(8, Math.floor(ile.tresor / 20000)),
    progres: { economique: borne(ile.tresor / 60000), science: ile.techs.length / TECHS.length, score: ile.pop / maxPop },
    bonus: moi.genes.agressivite > 0.7 ? { economie: 0.2 } : {}, // (pas d'armée ici : l'ambition d'un conquérant passe dans la croissance)
  };
}

/** Les actions possibles : bâtir chaque type de quartier à sa meilleure case, améliorer un équipement, poser une route. */
export function actions(m, ile, obs, S, caseIA) {
  const P = PROFILS[ile.profil] || { prefere: [] }, b = obs.besoins, res = [];
  const a = (type) => ile.quartiers.some((q) => q.type === type);
  const chantier = (type) => ile.quartiers.some((q) => q.type === type && q.etat === 'chantier'); // (un chantier en cours compte déjà)
  const nb = (g) => ile.quartiers.filter((q) => TYPES[q.type].genre === g).length, loisirsOk = nb('loisir') < Math.max(1, nb('habitat'));
  const crise = ile.bonheur < 38 || ile.ratio.elec < 0.85 || ile.ratio.eau < 0.85;
  const urgence = {
    energie: b.elec, aqueduc: b.eau * 0.8, dessalement: b.eau * 0.5, dechets: b.dechets, agricole: b.alimentation, epuration: b.egouts,
    residentiel: b.logement, commerce: b.emplois * 0.8, industrie: b.emplois * 0.8, hopital: b.sante, securite: b.securite, campus: b.education,
    port: b.transport * (a('port') ? 0 : 1), aerodrome: b.transport * 0.6, transports: b.transport * 0.5,
    parc: b.bonheur * 0.8, reserve: b.bonheur * 0.7, culte: b.bonheur * 0.6, theatre: b.bonheur * 0.7, divertissement: b.bonheur * 0.5,
  };
  for (const [type, T] of Object.entries(TYPES)) {
    if (type === 'centre' || (T.unique && a(type)) || (T.tech && !ile.techs.includes(T.tech)) || chantier(type)) continue;
    if (TAGS[type]?.includes('bonheur') && !TAGS[type].includes('infrastructure') && !loisirsOk) continue;
    if (crise && T.croit && (urgence[type] || 0) < 0.7) continue; // (la ville va mal : on soigne avant de grandir)
    const c = caseIA(m, ile, type); if (c == null) continue;
    res.push({ nom: `bâtir ${T.nom.toLowerCase()}`, type, tags: TAGS[type] || ['economie'], cout: { tresor: T.cout }, delta: { tresor: (GAIN[type] || 0) - T.entretien },
      valeur: P.prefere.includes(type) ? 1 : 0.55, urgence: urgence[type] || 0, executer: () => S.construire(m, ile, type, c) });
  }
  for (const q of ile.quartiers) {
    const T = TYPES[q.type];
    if (q.etat !== 'actif' || T.croit || q.type === 'centre' || q.niveau >= 3) continue;
    res.push({ nom: `améliorer ${T.nom.toLowerCase()} (niv. ${q.niveau + 1})`, tags: TAGS[q.type] || ['economie'], cout: { tresor: S.coutAmelioration(q) }, delta: { tresor: -T.entretien },
      valeur: P.prefere.includes(q.type) ? 0.9 : 0.4, urgence: (urgence[q.type] || 0) * 0.9, executer: () => S.ameliorer(m, ile, q.c) });
  }
  if (b.transport > 0) { const c = caseIA(m, ile, 'residentiel'); if (c != null) res.push({ nom: 'poser une route', tags: ['infrastructure'], cout: { tresor: ROUTE.cout }, delta: { tresor: -ROUTE.entretien }, valeur: 0.5, urgence: b.transport * 0.5, executer: () => S.poserRoute(m, ile, c) }); }
  return res;
}

/** Le tour de construction d'une île IA par le cerveau universel. Renvoie le rapport du cerveau (gardé dans ile._ia pour l'interface). */
export function construireIA(m, ile, S, outils) {
  const d = dirigeantDe(m, ile), obs = observer(m, ile, S);
  const liste = actions(m, ile, obs, S, outils.caseIA);
  if (!liste.some((x) => x.type === 'residentiel')) { const r = outils.sortieIA(m, ile); if (r != null) S.poserRoute(m, ile, r); } // (enfermée : on s'ouvre un chemin)
  const rapport = A.deciderTour(d, obs, liste);
  // rien de fait faute d'argent pour un vœu urgent : un emprunt (s'il est raisonnable), comme l'ancienne IA
  if (!rapport.faites) {
    const urgent = rapport.decisions.find((x) => x.statut.startsWith('épargne'));
    const act = urgent && liste.find((x) => x.nom === urgent.nom);
    if (act && act.urgence > 0.5 && outils.iaEmprunt(m, ile, act.cout.tresor)) { const e = act.executer(); if (!e) urgent.statut = 'choisi (emprunt)'; }
  }
  Object.defineProperty(ile, '_ia', { value: rapport, writable: true, enumerable: false, configurable: true });
  return rapport;
}
