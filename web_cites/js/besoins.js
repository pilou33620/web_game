// Les besoins de chaque quartier, en clair : la liste « Ce qu'il lui faut » de sa fiche, et les pastilles au-dessus de la carte. La règle est
// S.conditions (graphismes/ville/simulation.js), celle qui fait grandir les quartiers ou les laisse à l'abandon : ici, les mots et les boutons.
import * as THREE from '../graphismes/three/three.module.js';
import { outilElec } from './soussol.js';
import { SENSIBILITE, TECHS, TYPES, VOISINAGE } from '../graphismes/ville/donnees.js';
import * as S from '../graphismes/ville/simulation.js';
import { $, esc, fmt, icone, retenir, signe } from './commun.js';
import { basculerCalque, choisirOutil, e, grid, j, m, montrer } from './jeu.js';
import { montrerOnglet } from './panneau.js';

const pct = (x) => `${Math.round(x * 100)} %`;
/** Ce qui abîme le plus le cadre de vie du quartier : « 🏭 pollution, 🔊 bruit ». */
const genes = (q) => Object.entries(q.recu || {}).map(([g, x]) => [g, x * (SENSIBILITE[TYPES[q.type].genre]?.[g] || 0)]).filter(([, x]) => x <= -1).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([g]) => `${VOISINAGE[g].icone} ${VOISINAGE[g].nom.toLowerCase()}`).join(' et ');
/** Chaque condition : son icône, son nom, où l'on en est (x) et ce qu'il faut (but), quoi faire, puis l'outil, l'onglet ou le calque du bouton. */
const BESOINS = {
  route: { i: '🛣️', nom: 'Route', dit: () => 'aucune route ne le relie au centre-ville', aide: () => 'Tracez une route jusqu’à lui.', outil: 'route' },
  elec: { i: '⚡', nom: 'Électricité', dit: (x, but, q) => (q?.eteint ? 'coupé : la ville en manque' : `la ville n’a que ${pct(x)} de ce qu’il lui faut`), aide: (q) => `${outilElec() === 'energie' ? 'Un quartier électrique de plus' : 'Une centrale de plus'}${q.eteint ? ', ou coupez un autre quartier avant lui (plus bas)' : ''}.`, get outil() { return outilElec(); } },
  mer: { i: '🌊', nom: 'Au sec', dit: () => 'la mer est entrée dans le quartier', aide: () => 'Une digue, le surélever ou le laisser à la mer : choisissez juste en dessous.' },
  eau: { i: '💧', nom: 'Eau', dit: (x) => `la ville n’a que ${pct(x)} de ce qu’il lui faut`, aide: () => (j.secheresse ? 'C’est la sécheresse : choisissez qui se prive dans l’onglet Besoins, ou bâtissez un château d’eau de plus.' : 'Un château d’eau de plus.'), outil: 'aqueduc' },
  cadre: { i: '🌳', nom: 'Cadre de vie', dit: (x, but) => `${signe(x)}, il faut mieux que ${signe(but)}`, aide: (q) => `${genes(q) ? `Il souffre de : ${genes(q)}. ` : ''}Une réserve naturelle à côté, ou éloignez ce qui gêne.`, outil: 'reserve', calque: 'cadre' },
  bonheur: { i: '😊', nom: 'Bonheur de la ville', dit: (x, but) => `${Math.floor(x)} sur 100, il faut ${but}`, aide: () => 'Moins d’impôts, des parcs et des loisirs, aucune pénurie.', onglet: 'budget' },
  trafic: { i: '🚗', nom: 'Circulation', dit: (x, but) => `routes remplies à ${pct(x)}, ${pct(but)} au plus`, aide: () => 'Bus, tram, avenues ou pôle de transports.', onglet: 'transports' },
  habitants: { i: '👪', nom: 'Habitants', dit: (x, but) => `${fmt(x)} dans la ville, il en faut ${fmt(but)}`, aide: () => 'Des logements sont encore vides : ils se rempliront avec des emplois et du bonheur.', outil: 'commerce' },
  travailleurs: { i: '👷', nom: 'Travailleurs', dit: (x, but) => `${fmt(x)} dans la ville, il en faut ${fmt(but)}`, aide: () => 'Il y a trop d’emplois pour vos habitants : des logements de plus.', outil: 'residentiel' },
  ecole: { i: '🏫', nom: 'École', dit: () => 'aucune ici ni chez un voisin', aide: () => 'Spécialité « École », ici (plus bas dans cette fiche) ou dans un quartier résidentiel voisin.', calque: 'education' },
  superieur: { i: '🎓', nom: 'Campus ou hôpital', dit: () => 'aucun à 3 cases', aide: () => 'Bâtissez l’un des deux à 3 cases au plus.', outil: 'campus' },
  tech: { i: '🔒', nom: 'Niveau suivant', dit: (x) => x.replace(/^🔒 /, ''), aide: (q, x) => (x.startsWith('🔒') ? 'La ville doit d’abord grandir : c’est l’étape suivante.' : 'À découvrir dans l’onglet Recherche.'), onglet: 'recherche' },
  etape: { i: '👪', nom: 'Habitants', dit: (x, but) => `${fmt(x)} sur ${fmt(but)}`, aide: () => 'Le centre-ville grandit avec la ville : logez et employez plus de monde.', outil: 'residentiel' },
};
const LOCAUX = ['route', 'cadre', 'ecole', 'superieur']; // (propres au quartier : les autres manquent à toute la ville, ses pastilles sont au centre-ville)
const VILLE = [['elec', '⚡'], ['eau', '💧'], ['dechets', '🗑️']];

/** Le bouton qui règle ce besoin : prendre l'outil de construction s'il est ouvert, sinon l'onglet ou le calque. */
function boutonBesoin(B) {
  const T = TYPES[B.outil], ferme = T && (S.verrou(j, B.outil) || (T.tech && !j.techs.includes(T.tech) && `🔬 Recherche : ${TECHS.find(x => x.id === T.tech).nom}`));
  if (B.outil && !ferme) return `<button data-besoin-outil="${B.outil}">${T ? `${icone(B.outil)} Bâtir` : '🛣️ Tracer'}</button>`;
  if (ferme) return `<small class="mal">${icone(B.outil)} ${esc(T.nom)} : ${esc(ferme)}</small>`;
  return B.onglet ? `<button data-besoin-onglet="${B.onglet}">Ouvrir ›</button>` : B.calque ? `<button data-besoin-calque="${B.calque}">🗺️ Voir</button>` : '';
}
/** En tête de la fiche d'un de ses quartiers : ce qui lui manque et quoi faire, puis ce qui va, sur une ligne. */
function ficheBesoins(q) {
  const T = TYPES[q.type]; if (q.etat === 'chantier' || q.etat === 'ruine' || q.partie || T.merveille) return '';
  const L = S.conditions(j, q), manque = L.filter(c => !c.ok).sort((a, b) => b.grave - a.grave), va = L.length - manque.length, grandit = q.niveau < 3 && (T.croit || q.type === 'centre') && q.etat !== 'friche'; if (!L.length || (!T.croit && q.type !== 'centre' && !manque.length)) return '';
  const titre = q.etat === 'friche' ? 'Pour rouvrir' : q.type === 'centre' ? 'Pour s’agrandir' : grandit ? `Pour passer au niveau ${q.niveau + 1}` : 'Pour rester en service', perdu = q.malus > 0 && manque.some(c => c.grave);
  return `<div id="besoins"><div class="ligne"><h3>🧭 ${titre}</h3>${L.length > 1 ? `<b class="${manque.length ? 'moyen' : 'bon'}">${va} sur ${L.length}</b>` : ''}</div>${L.length > 1 ? `<progress value="${va / L.length}" aria-label="Besoins couverts"></progress>` : ''}
  ${perdu ? `<div class="carte alerte">⏳ <b>À l’abandon dans ${3 - q.malus} mois</b> si rien ne change.</div>` : ''}
  ${manque.map(c => { const B = BESOINS[c.id]; return `<div class="carte ligne besoin${c.grave ? ' alerte' : ''}"><span>${c.grave ? '❌' : '🟠'} <b>${B.i} ${B.nom}</b> : ${esc(B.dit(c.x, c.but, q))}<br><small>→ ${esc(B.aide(q, c.x))}</small></span>${boutonBesoin(B)}</div>`; }).join('')}
  ${manque.length ? '' : `<div class="carte bon">✅ ${q.etat === 'friche' ? 'Tout est réuni : il rouvre d’ici deux mois.' : grandit && q.type !== 'centre' ? 'Rien ne manque : il grandira dans les prochains mois.' : 'Rien ne manque.'}</div>`}
  ${va ? `<small>${L.filter(c => c.ok).map(c => `<span class="besoin">✅ ${BESOINS[c.id].i} ${BESOINS[c.id].nom}</span>`).join(' · ')}</small>` : ''}</div>`;
}
/** Le besoin le plus pressant du quartier, propre à lui : { i, nom, grave }, ou null (la pastille de la carte et la bulle de survol). */
function urgence(q) {
  if (q.etat === 'ruine') return { i: '🏗️', nom: 'En ruine : à reconstruire', grave: true };
  if (q.etat === 'chantier' || TYPES[q.type].merveille) return null;
  if (q.degats > 0) return { i: '🔧', nom: 'Endommagé : à réparer', grave: true };
  if (q.type === 'centre') { const k = VILLE.find(([r]) => j.ratio[r] < 1); return k ? { i: k[1], nom: 'Toute la ville en manque', grave: j.ratio[k[0]] < 0.6 } : null; }
  if (q.inonde) return { i: '🌊', nom: 'Inondé par la mer', grave: true }; if (q.trempe) return { i: '🌊', nom: 'Rues inondées par l’orage', grave: true }; if (q.boue) return { i: '🧹', nom: 'Boue et débris à enlever', grave: false }; if (q.foudroye) return { i: '⚡', nom: 'Ligne coupée par la foudre : pas de courant ce mois-ci', grave: false }; if (q.eteint) return { i: '🔌', nom: 'Coupure de courant', grave: ['hopital', 'securite', 'residentiel'].includes(q.type) };
  const c = S.conditions(j, q).filter(c => !c.ok && LOCAUX.includes(c.id)).sort((a, b) => b.grave - a.grave)[0];
  if (!c?.grave && q.etat === 'actif') { if (q.enneige) return { i: '❄️', nom: 'Rues bloquées par la neige', grave: false }; if (q.rats) return { i: '🐀', nom: 'Envahi par les rats : à nettoyer', grave: true }; if (q._chaud > S.CHALEUR.seuil && S.forceChaleur(j) === 1) return { i: '🥵', nom: 'On étouffe : toits blancs ou un parc à côté', grave: false }; } // (un manque grave, une route par exemple, passe devant)
  return c ? { i: BESOINS[c.id].i, nom: `${BESOINS[c.id].nom} : ${BESOINS[c.id].dit(c.x, c.but)}`, grave: c.grave } : q.etat === 'friche' ? { i: '🏚️', nom: 'À l’abandon', grave: true } : null;
}
/** Les quartiers à qui manque l'une de ces conditions (onglet Besoins). */
const quartiersEn = (...ids) => j.quartiers.filter(q => q.etat !== 'chantier' && q.etat !== 'ruine' && S.conditions(j, q).some(c => !c.ok && ids.includes(c.id)));

// ── Les pastilles au-dessus de la carte ──
const CLE_PASTILLES = 'web_cites:pastilles', calque = document.createElement('div'), P3 = new THREE.Vector3(); let pastilles = [], voir = localStorage.getItem(CLE_PASTILLES) !== 'non';
calque.id = 'pastilles'; $('#noms').after(calque);
function majPastilles() {
  calque.innerHTML = ''; pastilles = []; if (!voir || !m || !j) return;
  for (const q of j.quartiers) { const u = urgence(q); if (!u) continue; const el = document.createElement('button'); el.className = u.grave ? 'grave' : ''; el.dataset.c = q.c; el.textContent = u.i; el.title = u.nom; el.setAttribute('aria-label', `${TYPES[q.type].nom} : ${u.nom}`); el.onclick = () => montrer(q.c); calque.append(el); pastilles.push({ el, cell: grid.cells[q.c] }); }
}
/** À chaque image : chaque pastille reste au-dessus de son quartier. */
function suivrePastilles() {
  if (!pastilles.length) return; const pres = e.rig.dist < 55, k = Math.max(0.7, Math.min(1, 26 / e.rig.dist));
  for (const { el, cell } of pastilles) {
    const it = cell.building; if (pres) P3.set(cell.x, cell.h + (it ? e.buildings.model(it.type, it.variant, it.liens).height : 0) + 0.4, cell.z).project(e.camera);
    const vue = pres && P3.z < 1 && Math.abs(P3.x) < 1.02 && Math.abs(P3.y) < 1.02; el.style.display = vue ? '' : 'none';
    if (vue) el.style.transform = `translate(${(P3.x * 0.5 + 0.5) * innerWidth}px,${(-P3.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%) scale(${k})`;
  }
}
$('#mPastilles').checked = voir;
$('#mPastilles').onchange = (ev) => { voir = ev.target.checked; retenir(CLE_PASTILLES, voir ? 'oui' : 'non'); majPastilles(); };

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-besoin-outil], [data-besoin-onglet], [data-besoin-calque], [data-besoin-voir]'); if (!b) return; const d = b.dataset;
  if (d.besoinOutil) choisirOutil(...(d.besoinOutil === 'route' ? ['route'] : ['construire', d.besoinOutil]));
  else if (d.besoinOnglet) montrerOnglet(d.besoinOnglet); else if (d.besoinCalque) basculerCalque(d.besoinCalque); else montrer(Number(d.besoinVoir), true);
});
export { boutonBesoin, ficheBesoins, majPastilles, quartiersEn, suivrePastilles, urgence };
