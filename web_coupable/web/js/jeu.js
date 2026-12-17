// ─────────────────────────────────────────────────────────────
//  Déroulé du jeu : menu → fiche de profil → manche (20 s, arrestation possible à tout moment)
//  → question si personne n'a été arrêté → résultat (indices expliqués, replay) → suite.
// ─────────────────────────────────────────────────────────────
import { DUREE, HZ, PALETTE, MODES, SIGNES, NOMS_DECORS, CHEVEUX, CAMPAGNE, ENQUETES } from './donnees.js';
import { creerManche, pomper, alerter, question as demanderSuspects, verdict } from './api.js';
import { Rendu } from './rendu.js';

const $ = (id) => document.getElementById(id);
const rendu = new Rendu($('scene'));
const LETTRES = ['A', 'B', 'C', 'D', 'E']; // (jusqu'à 3 fileurs + 2 leurres)
const BLEU = '#2f7cf6';
const METEO = { jour: '', pluie: 'sous la pluie', brouillard: 'dans le brouillard', nuit: 'de nuit' };
const MISSION = {
  meurtre: "La personne entourée en bleu va être tuée. Repère le tueur et touche-le pour l'arrêter avant qu'il frappe !",
  bombe: 'Une bombe va être déposée dans la zone bleue. Repère le poseur et arrête-le avant !',
  pickpocket: "La personne en bleu va se faire voler. Arrête le pickpocket avant qu'il agisse !",
  poison: "Quelqu'un va empoisonner le verre de la personne en bleu dès qu'elle s'éloigne. Arrête l'empoisonneur !",
  complices: "Deux complices visent la personne en bleu : l'un détourne l'attention, l'autre vole. Arrête l'un d'eux avant le vol !",
  etalage: "Un voleur va se servir à l'étal en bleu. Repère-le parmi les clients !",
  espion: "Quelqu'un suit discrètement la personne en bleu. Démasque l'espion au plus vite !",
};
const ETIQUETTE = { meurtre: 'Victime', pickpocket: 'Victime', complices: 'Victime', poison: 'Victime', espion: 'Cible', bombe: 'Zone visée', etalage: 'Étal' };
const COEUR = (plein) => `<svg viewBox="0 0 16 14" aria-hidden="true"><path d="M8 13.5S1 9.2 1 4.6A3.6 3.6 0 0 1 8 3a3.6 3.6 0 0 1 7 1.6C15 9.2 8 13.5 8 13.5z" fill="${plein ? '#ff4a5a' : 'rgba(255,255,255,.2)'}"/></svg>`;
const ech = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const jeu = { etat: 'menu', type: 'infini', t: 0, niveau: 1, score: 0, vies: 3, serie: 0, enquete: null, P: null, sus: [], choix: [], tQuestion: 0, tBoom: -1, sel: -1, arrete: -1 };
let record = 0, etoilesCampagne = {};
try { record = +localStorage.getItem('coupable.record') || 0; etoilesCampagne = JSON.parse(localStorage.getItem('coupable.etoiles') || '{}'); } catch { /* stockage indisponible : on joue sans sauvegarde */ }
const sauver = () => { try { localStorage.setItem('coupable.record', String(record)); localStorage.setItem('coupable.etoiles', JSON.stringify(etoilesCampagne)); } catch { /* tant pis */ } };

function montrer(...ids) {
  for (const id of ['hud', 'bandeau', 'question', 'resultat', 'replayInfo', 'accueil', 'fin', 'fiche', 'campagne', 'arret', 'etiquette']) $(id).hidden = !ids.includes(id);
  if (!ids.includes('question') && !ids.includes('resultat')) $('marques').innerHTML = '';
}

/** La manche tourne sur le moteur Rust, en direct (le coupable peut ainsi réagir au joueur). */
const preparer = (demande) => creerManche(demande);
const installer = (P) => { jeu.P = P; jeu.t = 0; rendu.charger(P); };
const erreur = (e) => { $('fMission').textContent = `Le moteur ne répond pas (${e.message}). Relance le jeu.`; };

// ── Menus
function menu() {
  jeu.etat = 'menu';
  $('record').textContent = record ? `Record du mode infini : ${record} points` : '';
  montrer('accueil');
  if (!jeu.P) preparer({ type: 'infini', niveau: 1, seed: 7 }).then(P => { if (!jeu.P) installer(P); }).catch(() => {});
}
function campagne() {
  jeu.etat = 'menu';
  let ouvert = true, total = 0;
  $('chapitres').innerHTML = CAMPAGNE.map((c, k) => `<h3>${k + 1}. ${ech(c.titre)}</h3><p>${ech(c.sous)}</p><div class="grille">${c.enquetes.map((q) => {
    const id = q.id, et = etoilesCampagne[id] || 0, libre = ouvert; total += et; ouvert = et > 0;
    return `<button class="enquete" data-id="${id}" ${libre ? '' : 'disabled'}><b>${ech(q.nom)}</b><small>${id} · ${ech(MODES[q.mode].nom)} · ${ech(NOMS_DECORS[q.decor])}</small><span class="et" aria-label="${et} étoiles sur 3">${'★'.repeat(et)}${'☆'.repeat(3 - et)}</span></button>`;
  }).join('')}</div>`).join('');
  $('cTotal').textContent = `${total} / ${ENQUETES.length * 3} ★`;
  for (const b of document.querySelectorAll('.enquete')) b.onclick = () => lancerEnquete(b.dataset.id);
  montrer('campagne');
}
function lancerEnquete(id) { Object.assign(jeu, { type: 'campagne', enquete: ENQUETES.find(q => q.id === id) }); manche(); }
function nouvellePartieInfinie() { Object.assign(jeu, { type: 'infini', niveau: 1, score: 0, vies: 3, serie: 0 }); manche(); }

// ── La fiche de profil, pendant que la manche se calcule
async function manche() {
  const camp = jeu.type === 'campagne';
  Object.assign(jeu, { etat: 'fiche', t: 0, tBoom: -1, sel: -1, arrete: -1, choix: [], sus: [] });
  $('bCommencer').disabled = true; $('bCommencer').textContent = 'Préparation…';
  $('fSur').textContent = ''; $('fTitre').textContent = camp ? jeu.enquete.nom : ''; $('fMission').textContent = ''; $('fIndices').innerHTML = ''; $('fAstuce').textContent = '';
  montrer('fiche');
  let P;
  try { P = await preparer(camp ? { type: 'campagne', id: jeu.enquete.id } : { type: 'infini', niveau: jeu.niveau }); } catch (e) { return erreur(e); }
  installer(P);
  const cfg = P;
  $('fSur').textContent = camp ? `Enquête ${jeu.enquete.id} · ${MODES[cfg.mode].nom}` : `Niveau ${jeu.niveau} · ${MODES[cfg.mode].nom}`;
  $('fTitre').textContent = camp ? cfg.nom : `${NOMS_DECORS[cfg.decor]} ${METEO[cfg.meteo]}`.trim();
  const plus = [];
  if (P.mode === 'espion' && P.nbCoupables > 1) plus.push(`Ils sont ${P.nbCoupables} fileurs et se relaient : trouve-les tous.`);
  if (P.ciblesAffichees.length > 1) plus.push(`${P.ciblesAffichees.length} personnes sont signalées : une seule est vraiment visée.`);
  if (P.marqueur === 'debut') plus.push('La cible ne sera signalée que 4 secondes : mémorise-la !');
  if (P.mefiant) plus.push('Attention : si tu sélectionnes le coupable trop tôt, il peut s’en apercevoir et changer de plan.');
  $('fMission').textContent = [MISSION[cfg.mode], ...plus].join(' ');
  afficherProfil(P);
  $('bCommencer').disabled = false; $('bCommencer').textContent = "Commencer l'enquête";
}
function afficherProfil(P) {
  const vus = P.signes, n = P.caches; // (le profil partiel : le moteur n'envoie que les indices montrés)
  $('fIndices').innerHTML = vus.map(s => `<li>${ech(SIGNES[s].fiche)}</li>`).join('') + (n ? `<li class="cache">… et ${n} autre${n > 1 ? 's' : ''} indice${n > 1 ? 's' : ''} à découvrir</li>` : '');
  const s = vus[(Math.random() * vus.length) | 0];
  $('fAstuce').innerHTML = P.mode === 'espion'
    ? '<b>Méthode TEDD</b> (celle des pros de la contre-filature) : <b>T</b>emps — la même personne revient au fil des minutes ; <b>E</b>nvironnement — on la revoit à des endroits différents ; <b>D</b>istance — elle garde la même distance malgré les détours ; <b>D</b>émarche — son attitude ne colle pas (s’arrête quand la cible s’arrête, se détourne vers une vitrine).'
    : `<b>Le savais-tu ?</b> ${ech(SIGNES[s].pourquoi)}`;
  $('titreChrono').textContent = MODES[P.mode].chrono;
}
function commencer() {
  const P = jeu.P;
  if (!P || jeu.etat !== 'fiche' || $('bCommencer').disabled) return;
  Object.assign(jeu, { etat: 'jeu', t: 0 });
  $('bRouge').textContent = MODES[P.mode].bandeau;
  majHud();
  montrer('hud', 'bandeau', 'etiquette');
}

function majHud() {
  const camp = jeu.type === 'campagne';
  $('niv').textContent = camp ? `Enquête ${jeu.enquete.id}` : `Niv. ${jeu.niveau}`;
  $('score').textContent = camp ? '★'.repeat(etoilesCampagne[jeu.enquete.id] || 0) || '—' : jeu.score;
  $('vies').hidden = camp;
  $('vies').innerHTML = [0, 1, 2].map(k => COEUR(k < jeu.vies)).join('');
}

// ── Sélection et arrestation pendant la manche
$('scene').addEventListener('pointerdown', (ev) => {
  if (jeu.etat !== 'jeu') return;
  const i = rendu.choisir(ev.clientX, ev.clientY);
  if (i < 0 || jeu.P.ciblesAffichees.includes(i)) return;
  jeu.sel = i; $('arret').hidden = false;
  alerter(jeu.P, i); // (un coupable méfiant qui se sent observé trop tôt change de plan)
});
$('bAnnuler').onclick = () => { jeu.sel = -1; $('arret').hidden = true; };
$('bArreter').onclick = async () => {
  if (jeu.etat !== 'jeu' || jeu.sel < 0) return;
  const P = jeu.P, t = jeu.t;
  jeu.arrete = jeu.sel; jeu.etat = 'attente'; $('arret').hidden = true;
  try { const v = await verdict(P, { i: jeu.arrete, t }); conclure(v.juste, v.sauve, 0, `Tu as arrêté ce suspect à ${t.toFixed(1)} s.`); } catch (e) { jeu.etat = 'jeu'; jeu.arrete = -1; }
};

// ── Fin du chrono sans arrestation : la question et les suspects
async function question() {
  jeu.etat = 'attente';
  const P = jeu.P, nb = P.nbCoupables, deux = nb > 1;
  try { jeu.sus = (await demanderSuspects(P)).suspects; } catch (e) { jeu.etat = 'jeu'; return; }
  jeu.etat = 'question'; jeu.tQuestion = performance.now(); jeu.choix = [];
  $('qTitre').textContent = MODES[P.mode].question;
  $('qAide').textContent = deux ? `Choisis les ${nb} ${P.mode === 'espion' ? 'fileurs' : 'complices'}, puis valide.` : 'Touche un suspect, ici ou sur la place.';
  $('bValider').hidden = !deux; $('bValider').disabled = true;
  $('suspects').className = 'suspects' + (jeu.sus.length === 4 ? ' quatre' : '');
  $('suspects').innerHTML = '';
  jeu.sus.forEach((i, k) => {
    const b = document.createElement('button'); b.className = 'suspect'; b.setAttribute('aria-label', `Suspect ${LETTRES[k]}`);
    b.append(portrait(P.agents[i].look2 || P.agents[i].look)); const s = document.createElement('span'); s.textContent = LETTRES[k]; b.append(s);
    b.onclick = () => choisirSuspect(k);
    $('suspects').append(b);
  });
  $('marques').innerHTML = jeu.sus.map((_, k) => `<button class="marque" data-k="${k}" aria-label="Suspect ${LETTRES[k]}">${LETTRES[k]}</button>`).join('');
  for (const m of $('marques').children) m.onclick = () => jeu.etat === 'question' && choisirSuspect(+m.dataset.k);
  montrer('hud', 'question', 'etiquette');
}
function choisirSuspect(k) {
  if (jeu.etat !== 'question') return;
  const nb = jeu.P.nbCoupables;
  if (nb === 1) { jeu.choix = [k]; return repondre(); }
  jeu.choix = jeu.choix.includes(k) ? jeu.choix.filter(x => x !== k) : [...jeu.choix, k].slice(-nb);
  [...$('suspects').children].forEach((b, n) => b.classList.toggle('choisi', jeu.choix.includes(n)));
  $('bValider').disabled = jeu.choix.length !== nb;
}
async function repondre() {
  if (jeu.etat !== 'question') return;
  const P = jeu.P, choisis = jeu.choix.map(k => jeu.sus[k]), delai = (performance.now() - jeu.tQuestion) / 1000;
  jeu.etat = 'attente';
  try { const v = await verdict(P, { choix: choisis }); conclure(v.juste, false, delai, ''); } catch (e) { jeu.etat = 'question'; }
}

/** Résultat d'une manche (arrestation pendant le jeu, ou réponse à la question). */
function conclure(juste, sauve, delai, info) {
  const P = jeu.P, camp = jeu.type === 'campagne';
  let titre = juste ? (sauve ? (P.mode === 'espion' ? 'Espion démasqué à temps !' : 'Crime évité !') : 'Bien vu, détective !') : (jeu.arrete >= 0 ? 'Fausse piste !' : 'Raté…');
  let detail = info;
  if (camp) {
    const et = !juste ? 0 : sauve ? 3 : delai < 5 ? 2 : 1;
    const id = jeu.enquete.id;
    if (et > (etoilesCampagne[id] || 0)) { etoilesCampagne[id] = et; sauver(); }
    $('rEtoiles').hidden = false; $('rEtoiles').textContent = '★'.repeat(et) + '☆'.repeat(3 - et);
    detail += juste ? (sauve ? ' Victime sauvée : 3 étoiles !' : ' Arrête-le avant les faits pour 3 étoiles.') : ' Réessaie pour débloquer la suite.';
    const suivante = ENQUETES[ENQUETES.findIndex(q => q.id === jeu.enquete.id) + 1];
    $('bSuivant').textContent = juste && suivante ? 'Enquête suivante' : juste ? 'Campagne' : 'Réessayer';
  } else {
    $('rEtoiles').hidden = true;
    if (juste) {
      const base = sauve ? 200 + 30 * (jeu.niveau - 1) : 100 + 25 * (jeu.niveau - 1) + (delai < 5 ? 50 : 0);
      const pts = Math.round(base * (1 + 0.25 * Math.min(jeu.serie, 8)));
      jeu.score += pts; jeu.serie++; jeu.niveau++;
      detail += ` +${pts} points${sauve ? ' (crime évité ×2)' : ''}${jeu.serie > 1 ? ` · série de ${jeu.serie}` : ''}`;
    } else { jeu.vies--; jeu.serie = 0; detail += ` ${jeu.vies ? `Plus que ${jeu.vies} vie${jeu.vies > 1 ? 's' : ''}.` : 'Plus de vies !'}`; }
    $('bSuivant').textContent = jeu.vies ? 'Manche suivante' : 'Voir le score';
  }
  // Les indices expliqués : ce qu'il fallait repérer
  const roles = P.mode === 'complices' ? ['le voleur', 'le complice'] : [];
  $('rIndices').innerHTML = P.signesTous.map(s => `<li><span><b>${ech(SIGNES[s].nom)}</b> — ${ech(SIGNES[s].fiche)}<small>${ech(SIGNES[s].pourquoi)}</small></span></li>`).join('')
    + (roles.length ? `<li><span><b>Les deux complices</b><small>Le complice s'agitait près de la victime pour attirer les regards pendant que ${roles[0]} agissait.</small></span></li>` : '')
    + (P.piege != null ? `<li><span><b>Le piège</b><small>Un innocent avait presque le même comportement, mais il visait quelqu'un d'autre${P.piegeManque ? ` et il lui manquait un indice : ${ech(SIGNES[P.piegeManque].nom.toLowerCase())}` : ''}.</small></span></li>` : '')
    + (P.mefiance ? '<li><span><b>Repéré !</b><small>Tu as sélectionné le coupable trop tôt : il s’en est aperçu et a changé de plan.</small></span></li>' : '');
  $('rTitre').textContent = titre;
  $('rTitre').className = juste ? 'ok' : 'faux';
  $('rDetail').textContent = detail.trim();
  jeu.juste = juste; jeu.etat = 'resultat'; jeu.sauve = sauve;
  if (!jeu.sus.length || jeu.arrete >= 0) jeu.sus = P.sus;
  marquesVerdict();
  majHud();
  montrer('hud', 'resultat', 'etiquette');
  marquesVerdict();
}
function marquesVerdict() {
  const P = jeu.P, l = [...new Set([...(jeu.arrete >= 0 ? [jeu.arrete, ...P.coupables] : jeu.sus), ...(P.piege != null ? [P.piege] : [])])];
  jeu.marquees = l;
  $('marques').innerHTML = l.map((i, k) => `<button class="marque ${P.coupables.includes(i) ? 'ok' : 'faux'}" data-i="${i}" tabindex="-1">${P.coupables.includes(i) ? '✓' : '✗'}</button>`).join('');
}

function suivant() {
  if (jeu.type === 'campagne') {
    const suivante = ENQUETES[ENQUETES.findIndex(q => q.id === jeu.enquete.id) + 1];
    if (!jeu.juste) return manche();
    if (suivante) { jeu.enquete = suivante; return manche(); }
    return campagne();
  }
  return jeu.vies ? manche() : fin();
}
function fin() {
  jeu.etat = 'fin';
  const nouveau = jeu.score > record;
  if (nouveau) { record = jeu.score; sauver(); }
  $('fScore').textContent = `${jeu.score} pts`;
  $('fDetail').textContent = `Tu as atteint le niveau ${jeu.niveau}.${nouveau ? ' Nouveau record !' : record ? ` Record : ${record} points.` : ''}`;
  montrer('fin');
}

function replay() {
  const P = jeu.P, f = P.fenetre, fin = jeu.sauve ? Math.min(f.a, Math.round(jeu.t * HZ)) : f.a;
  jeu.tRetour = jeu.t;
  Object.assign(jeu, { etat: 'replay', t: Math.max(0, Math.min(f.de, fin - 6 * HZ)) / HZ, finReplay: fin / HZ });
  montrer('replayInfo');
}
function finReplay() { jeu.etat = 'resultat'; jeu.t = jeu.tRetour; montrer('hud', 'resultat', 'etiquette'); marquesVerdict(); }

/** Portrait d'un suspect, dessiné à plat (habits, tête, coiffure, accessoires). */
function portrait(l) {
  const c = document.createElement('canvas'), s = 152; c.width = c.height = s;
  const g = c.getContext('2d'), cx = s / 2, larg = l.larg || 1;
  const rond = (x, y, r, a0 = 0, a1 = Math.PI * 2) => { g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
  g.fillStyle = '#f2e8dc'; g.fillRect(0, 0, s, s);
  if (l.sac >= 0) { g.fillStyle = PALETTE.corps[l.sac]; g.fillRect(cx - 40 * larg, 100, 80 * larg, 52); }
  if (l.t === 5) { g.fillStyle = PALETTE.cheveux[l.h]; g.fillRect(cx - 34, 66, 68, 44); } // cheveux longs, derrière
  g.fillStyle = PALETTE.corps[l.c]; g.beginPath(); g.moveTo(cx - 30 * larg, 92); g.lineTo(cx + 30 * larg, 92); g.lineTo(cx + 46 * larg, s); g.lineTo(cx - 46 * larg, s); g.closePath(); g.fill();
  if (l.sac >= 0) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 18, 95); g.lineTo(cx - 22, s); g.moveTo(cx + 18, 95); g.lineTo(cx + 22, s); g.stroke(); }
  if (l.sacoche) { g.strokeStyle = '#6b4a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 24, 94); g.lineTo(cx - 30, s); g.stroke(); }
  g.fillStyle = PALETTE.peau[l.p]; rond(cx, 70, 32);
  if (l.echarpe >= 0) { g.fillStyle = PALETTE.chapeau[l.echarpe]; g.fillRect(cx - 30, 94, 60, 12); g.fillRect(cx + 8, 100, 12, 26); }
  g.fillStyle = '#1a1622'; for (const dx of [-11, 11]) rond(cx + dx, 74, 4);
  if (l.lunettes) { g.fillStyle = '#14121a'; g.fillRect(cx - 22, 68, 18, 11); g.fillRect(cx + 4, 68, 18, 11); g.fillRect(cx - 4, 70, 8, 3); }
  g.fillStyle = CHEVEUX(l.t) ? PALETTE.cheveux[l.h] : PALETTE.chapeau[l.h];
  if (l.t === 0 || l.t === 5) rond(cx, 66, 34, Math.PI, 0);
  else if (l.t === 1) { g.beginPath(); g.moveTo(cx - 30, 54); g.lineTo(cx + 30, 54); g.lineTo(cx + 26, 8); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 34, 48, 68, 12); rond(cx + 27, 10, 9); }
  else if (l.t === 2) { rond(cx, 62, 35, Math.PI, 0); g.fillStyle = '#fff'; rond(cx, 24, 10); }
  else if (l.t === 3) { rond(cx, 62, 34, Math.PI, 0); g.fillRect(cx - 4, 56, 50, 8); }
  else if (l.t === 6) { g.beginPath(); g.ellipse(cx + 4, 42, 38, 13, -0.2, 0, Math.PI * 2); g.fill(); g.fillRect(cx + 2, 24, 4, 8); }
  else { g.fillRect(cx - 46, 46, 92, 8); g.fillRect(cx - 26, 12, 52, 36); g.fillStyle = '#2a2230'; g.fillRect(cx - 26, 38, 52, 8); }
  if (l.u >= 0) { g.fillStyle = PALETTE.chapeau[l.u]; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(cx, 18, 66, 22, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; }
  if ((l.taille || 1) < 0.85) { g.fillStyle = '#1a1624'; g.font = '700 18px Rubik, sans-serif'; g.fillText('enfant', 6, 22); }
  return c;
}

/** Lettres et coches au-dessus des bonshommes, écartées si elles se chevauchent. */
function placerMarques() {
  const ms = [...$('marques').children];
  const qui = (m) => (m.dataset.i !== undefined ? +m.dataset.i : jeu.sus[+m.dataset.k]);
  const ps = ms.map(m => rendu.ecran(qui(m)) || { x: -99, y: -99 });
  for (let n = 0; n < 4; n++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const dx = ps[j].x - ps[i].x, dy = ps[j].y - ps[i].y, d = Math.hypot(dx, dy);
    if (d < 48) { const k = (48 - d) / 2 / (d || 1), ux = d ? dx : 1; ps[i].x -= ux * k; ps[j].x += ux * k; ps[i].y -= dy * k; ps[j].y += dy * k; }
  }
  ms.forEach((m, i) => { m.style.left = ps[i].x + 'px'; m.style.top = ps[i].y + 'px'; });
}

/** Les cibles signalées en bleu (personnes, zone, étal). */
function cibleAnneau(P) {
  if (P.ciblesAffichees.length) return P.ciblesAffichees.map(i => ({ i, c: BLEU }));
  if (P.mode === 'etalage') return [{ x: P.plan.etal.comptoir.x, z: P.plan.etal.comptoir.z, r: 1, c: BLEU }];
  return [{ x: P.point.x, z: P.point.z, r: 1.1, c: BLEU }];
}
function placerEtiquette(P) {
  const e = $('etiquette'); if (e.hidden) return;
  const l = cibleAnneau(P), txt = l.length > 1 ? 'Cible ?' : ETIQUETTE[P.mode];
  if (e.children.length !== l.length) e.innerHTML = l.map(() => '<span></span>').join('');
  l.forEach((a, k) => {
    const p = a.i !== undefined ? rendu.ecran(a.i) : rendu.ecranPt(a.x, a.z, 0.9), el = e.children[k];
    el.textContent = txt; if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
  });
}

// ── Boucle
let avant = performance.now();
function boucle(maintenant) {
  const dt = Math.min(0.1, (maintenant - avant) / 1000); avant = maintenant;
  const P = jeu.P;
  if (P && rendu.P === P) {
    const opts = { anneaux: [] };
    if (jeu.etat === 'menu') { jeu.t = (jeu.t + dt) % (DUREE - 0.5); opts.sombre = 0.35; }
    else if (jeu.etat === 'fiche') { jeu.t = 0; opts.sombre = 0.3; opts.anneaux.push(...cibleAnneau(P)); }
    else if (jeu.etat === 'jeu') {
      jeu.t += dt;
      if (jeu.t > 3) $('bandeau').hidden = true;
      const reste = Math.max(0, DUREE - jeu.t);
      $('temps').textContent = `00:${String(Math.ceil(reste)).padStart(2, '0')}`;
      $('temps').classList.toggle('urgent', reste < 5 && reste > 0);
      if (P.marqueur !== 'debut' || jeu.t < 4) opts.anneaux.push(...cibleAnneau(P));
      $('etiquette').hidden = P.marqueur === 'debut' && jeu.t >= 4;
      if (jeu.sel >= 0) opts.anneaux.push({ i: jeu.sel, c: '#ffd23f' });
      if (jeu.t >= DUREE) {
        jeu.t = DUREE; $('arret').hidden = true; jeu.sel = -1;
        if (P.mode === 'bombe' && jeu.tBoom < 0) jeu.tBoom = 0;
        if (P.mode !== 'bombe' || jeu.tBoom > 1.3) question();
      }
    } else if (jeu.etat === 'replay') {
      jeu.t += dt * 0.4;
      opts.anneaux = [...cibleAnneau(P), ...P.coupables.map(i => ({ i, c: '#ff3b3b' }))];
      if (jeu.t >= jeu.finReplay) finReplay();
    }
    if (jeu.tBoom >= 0 && jeu.etat !== 'replay') { jeu.tBoom += dt; if (!jeu.sauve) opts.explosion = jeu.tBoom; }
    if (jeu.etat === 'question' || jeu.etat === 'resultat') {
      opts.sombre = 0.22;
      opts.anneaux = [...cibleAnneau(P), ...(jeu.etat === 'resultat' ? jeu.marquees : jeu.sus).map(i => ({ i, c: jeu.etat === 'resultat' ? (P.coupables.includes(i) ? '#3fd17a' : '#8a8494') : '#ffd23f' }))];
    }
    pomper(P, Math.floor(jeu.t * HZ) + 12).catch(() => {}); // (simulation en direct, sur le moteur)
    rendu.calme = jeu.etat === 'question' || jeu.etat === 'resultat';
    rendu.poser(jeu.t, opts);
    if (jeu.etat === 'question' || jeu.etat === 'resultat') placerMarques();
    placerEtiquette(P);
  }
  rendu.rendre(dt);
  requestAnimationFrame(boucle);
}

$('bCampagne').onclick = campagne;
$('bInfini').onclick = nouvellePartieInfinie;
$('bRetour').onclick = menu;
$('bCommencer').onclick = commencer;
$('bValider').onclick = repondre;
$('bRejouer').onclick = nouvellePartieInfinie;
$('bMenu').onclick = menu;
$('bSuivant').onclick = suivant;
$('bReplay').onclick = replay;
$('bPasser').onclick = finReplay;
$('bProfil').onclick = () => { if (jeu.etat === 'jeu') alerteProfil(); };
function alerteProfil() { // rappel du profil sans arrêter le chrono : le bandeau jaune affiche les indices connus
  const l = jeu.P.signes;
  $('bRouge').textContent = l.map(s => SIGNES[s].nom).join(' · ');
  $('bandeau').hidden = false; setTimeout(() => { if (jeu.etat === 'jeu') $('bandeau').hidden = true; }, 2500);
}
menu();
requestAnimationFrame(boucle);
window.__jeu = jeu; window.__manche = manche; window.__enquetes = ENQUETES; window.__rendu = rendu; window.__commencer = commencer; // pour les tests
