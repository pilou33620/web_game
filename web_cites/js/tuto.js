// ─────────────────────────────────────────────────────────────
//  Le tutoriel : Margot, première adjointe, fait découvrir les bases à la nouvelle ou au nouveau maire de Bordeaux, étape par étape.
//  Chaque étape montre ce qu'il faut toucher (un cadre qui pulse) et passe à la suivante d'elle-même quand c'est fait
//  (ou par « Suivant » quand il n'y a rien à faire). Le jeu (jeu.js) donne ce qu'il faut lire et faire : voir new Tuto(jeu).
//  shortcut: l'étape en cours n'est pas sauvegardée ; recharger la page reprend la partie sans le tutoriel.
// ─────────────────────────────────────────────────────────────
import { CENTRALES } from '../graphismes/ville/simulation.js';

const $ = (s) => document.querySelector(s);
const nb = (j, ...types) => j.quartiers.filter(q => types.includes(q.type)).length;

const V = (vue) => `img/apercus/${vue}.webp`; // (une vignette des quartiers, photographiée dans le jeu : js/apercus.js)
/** titre, texte, image (une vignette, facultative), cible (ce qu'il faut toucher), fait (jeu, état au début de l'étape : mois, caméra) : (un quartier déjà bâti compte : l'ordre est libre) passe seule à la suivante, suivant : bouton « Suivant »,
 *  entree (jeu) : à l'ouverture de l'étape. */
export const ETAPES = [
  { titre: 'Bienvenue, Maire !', suivant: 'Je vous suis', image: V('centre__ville_bordeaux'),
    texte: 'Félicitations, Bordeaux vient de vous élire ! Je suis Margot, votre première adjointe. Depuis la montée des eaux, la France est un archipel… et notre ville n’a plus ni électricité, ni eau courante, ni ramassage des déchets. 600 habitants comptent sur vous. Heureusement, il reste 40 000 € dans les caisses. Je vous fais visiter ?',
    entree: (J) => J.pause() },
  { titre: 'Votre île', suivant: 'J’ai compris',
    texte: 'Voici Bordeaux, vue du beffroi. Faites glisser pour vous déplacer, molette ou deux doigts pour zoomer ; la bulle à droite tourne et incline la vue. Essayez !',
    fait: (J, d) => Math.hypot(J.rig.target.x - d.cam.x, J.rig.target.z - d.cam.z) > 2 || Math.abs(J.rig.dist - d.cam.dist) > 6 || Math.abs(J.rig.yaw - d.cam.yaw) > 0.4 },
  { titre: 'Les compteurs', cible: '#pElec', suivant: 'Suivant',
    texte: 'En haut, les compteurs de la ville. ⚡ « 0/6 » : nous produisons 0 et il en faut 6. Même chose pour l’eau 💧 et les déchets ♻️. Tant qu’ils sont rouges, les habitants râlent et le bonheur baisse. On s’y met ?' },
  { titre: 'Le courant', image: V('energie_n1'), cible: '#palette [data-type="energie"]', entree: (J) => J.montrerPalette(),
    texte: 'Commençons par l’électricité. Dans la palette à gauche, choisissez « Quartier électrique ».',
    fait: (J) => J.outil.type === 'energie' },
  { titre: 'Poser le quartier électrique',
    texte: 'Touchez une case de l’île, à deux ou trois cases du centre-ville. Un quartier ne fonctionne que s’il est relié au centre-ville (par d’autres quartiers ou par une route 🛣️). Et celui-ci est bruyant : gardez de la place pour les logements ! (Au doigt, un appui long sur une case ouvre aussi la roue des constructions.)',
    fait: (J) => nb(J.j, 'energie') > 0 },
  { titre: 'L’eau courante', image: V('aqueduc_n1'), cible: '#palette [data-type="aqueduc"]',
    texte: 'Le chantier démarre : il faut quelques mois pour bâtir. Passons à l’eau : choisissez « Château d’eau et réseau » et posez-le près du centre.',
    fait: (J) => nb(J.j, 'aqueduc') > 0 },
  { titre: 'Les déchets', image: V('dechets_n1'), cible: '#palette [data-type="dechets"]',
    texte: 'Les poubelles débordent déjà… Le « Pôle déchets » sent mauvais : placez-le à l’écart, là où personne n’habitera.',
    fait: (J) => nb(J.j, 'dechets') > 0 },
  { titre: 'Des logements', image: V('residentiel_n1'), cible: '#pRCI',
    texte: 'La jauge R C I en haut dit ce que la ville demande : R des logements, C des commerces, I des industries. Les familles veulent s’installer : posez un « Quartier résidentiel » près du centre, loin du quartier électrique et des déchets.',
    fait: (J) => nb(J.j, 'residentiel') > 0 },
  { titre: 'Des emplois', image: V('industrie_n1'), cible: '#palette [data-type="industrie"]',
    texte: 'Qui dit habitants dit emplois. Une « Zone industrielle » fabrique des biens à vendre aux autres îles, mais elle pollue : mettez-la loin des logements. (Une « Zone commerciale », plus propre, convient aussi.)',
    fait: (J) => nb(J.j, 'industrie', 'commerce') > 0 },
  { titre: 'Le temps', cible: '#barre [data-v="1"]', entree: (J) => J.pause(),
    texte: 'Tout est en chantier ! Pendant notre visite, le temps était arrêté. Lancez-le avec ▶ (ou la barre d’espace) : la date avance jour par jour, un mois dure une minute.',
    fait: (J) => J.vitesse > 0 },
  { titre: 'Un mois passe', cible: '#pDate',
    texte: 'Chaque nouveau mois, les impôts rentrent, les chantiers avancent et les quartiers grandissent. Attendons le mois prochain… ⏩ et ⏭ vont plus vite.',
    fait: (J, d) => J.m.mois > d.mois },
  { titre: 'La centrale', image: V('solaire_n1'), cible: '#palette [data-type="solaire"]', entree: (J) => { J.pause(); J.montrerPalette(); },
    texte: 'Notre quartier électrique est prêt, mais seul il n’a qu’un petit secours : 5 ⚡. Il transforme le courant des centrales. Choisissez « Champ de panneaux solaires » et posez-le juste à côté : collé, il se branche tout seul.',
    fait: (J) => J.j.quartiers.some(q => CENTRALES[q.type]) },
  { titre: 'Inspecter', cible: '#palette [data-outil="inspecter"]',
    texte: 'Choisissez « Inspecter » 🔍, puis touchez un de vos quartiers : sa fiche dit son état, son voisinage (bruit, pollution, nature…) et ce qu’on peut y améliorer.',
    fait: () => !!$('#fiche.on') },
  { titre: 'Le budget', cible: '#onglets [data-onglet="budget"]', entree: (J) => J.montrerCote(),
    texte: 'Parlons argent. Ouvrez l’onglet « Budget » à droite : impôts, dépenses des services, emprunts. Des impôts trop lourds font fuir les habitants ; trop légers, et c’est la faillite.',
    fait: (J) => J.onglet === 'budget' },
  { titre: 'Les besoins', cible: '#onglets [data-onglet="besoins"]',
    texte: 'L’onglet « Besoins » liste ce qui manque à la ville, du plus urgent au moins urgent, avec l’action à faire. C’est votre pense-bête.',
    fait: (J) => J.onglet === 'besoins' },
  { titre: 'Les objectifs', cible: '#onglets [data-onglet="objectifs"]',
    texte: 'Enfin, « Objectifs » : atteignez-les tous pour gagner la partie. Et votre hameau grandira : à chaque étape (village, bourg, ville…), de nouveaux quartiers et une prime. Les douze autres îles sont à la fois vos clientes et vos rivales (onglet « Commerce »).',
    fait: (J) => J.onglet === 'objectifs' },
  { titre: 'À vous de jouer !', suivant: 'Terminer',
    texte: 'Voilà l’essentiel : vous êtes prêt·e ! Je vous laisse la ville. Si vous hésitez, le conseiller 🧭 en bas à gauche propose les trois meilleures actions du moment, et le menu ☰ garde l’aide et les raccourcis. Bonne chance, Maire !' },
];

export class Tuto {
  /** jeu : m, j, outil, onglet, vitesse (lus à chaque fois), rig (la caméra), pause(), montrerPalette(), montrerCote(), fin() (tutoriel fini ou passé). */
  constructor(jeu) {
    this.J = jeu; this.i = -1; this.t = 0;
    const b = this.boite = document.createElement('div');
    b.id = 'tuto'; b.className = 'panneau'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-live', 'polite'); b.setAttribute('aria-label', 'Tutoriel');
    b.innerHTML = '<div class="ligne"><b>👩‍💼 <span id="tutoTitre"></span></b><small id="tutoN"></small></div><img id="tutoImg" alt="" hidden><p id="tutoTxt"></p><div class="ligne"><button id="tutoPasser">Passer le tutoriel</button><button id="tutoSuivant" class="on"></button></div>';
    this.cadre = document.createElement('div'); this.cadre.id = 'tutoCadre';
    document.body.append(b, this.cadre);
    $('#tutoPasser').onclick = () => this.arreter();
    $('#tutoSuivant').onclick = () => this.suivante();
  }
  get actif() { return this.i >= 0; }
  lancer() { this.arreter(false); document.body.classList.add('tuto'); this.aller(0); this.t = setInterval(() => this.verifier(), 250); }
  /** fin : prévenir le jeu (le conseiller revient) ; false quand une autre partie démarre. */
  arreter(fin = true) {
    if (!this.actif) return;
    clearInterval(this.t); this.i = -1; document.body.classList.remove('tuto'); this.cadre.style.display = 'none';
    if (fin) this.J.fin();
  }
  aller(i) {
    const E = ETAPES[i], J = this.J; this.i = i;
    this.debut = { mois: J.m.mois, cam: { x: J.rig.target.x, z: J.rig.target.z, dist: J.rig.dist, yaw: J.rig.yaw } };
    E.entree?.(J);
    $('#tutoTitre').textContent = E.titre; $('#tutoN').textContent = `${i + 1} / ${ETAPES.length}`; $('#tutoTxt').textContent = E.texte;
    $('#tutoImg').hidden = !E.image; if (E.image) $('#tutoImg').src = E.image;
    $('#tutoSuivant').textContent = E.suivant || ''; $('#tutoSuivant').hidden = !E.suivant;
    const c = E.cible && $(E.cible); if (c) c.scrollIntoView({ block: 'nearest' });
    this.verifier();
  }
  suivante() { if (this.i + 1 >= ETAPES.length) this.arreter(); else this.aller(this.i + 1); }
  verifier() {
    if (!this.actif) return;
    const E = ETAPES[this.i];
    if (E.fait?.(this.J, this.debut)) return this.suivante();
    // le cadre autour de ce qu'il faut toucher (rien si la cible est cachée : panneau replié, écran étroit)
    const c = E.cible && $(E.cible), r = c?.getBoundingClientRect(), s = this.cadre.style;
    if (!r || !r.width) { s.display = 'none'; return; }
    Object.assign(s, { display: 'block', left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
  }
}
