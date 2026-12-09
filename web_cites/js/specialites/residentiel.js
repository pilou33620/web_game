// Règles des spécialités de la famille « residentiel ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/residentiel.js.
// Repère : le quartier au niveau 3 loge 4 500 habitants ; chaque spécialité tire la base dans un sens (nombre, bonheur, impôts, propreté).
export default [
  {
    base: 'residentiel', id: 'ecoquartier', nom: 'Écoquartier', icone: '🌿',
    cout: 4500, entretien: 60, tech: 'ecologie',
    plus: 'Toits verts et panneaux solaires : −40 % d’eau et d’électricité, un peu de courant ⚡, des habitants plus heureux et de la nature 🌳 autour.',
    moins: 'Cher à bâtir et à entretenir, peu de logements en plus.',
    effets: { logement: 700, prod: { elec: 3 }, bonheur: 4 },
    mult: { conso: 0.6 },
    voisinage: { nature: [1, 1] },
    bonus: { pollution: -0.02 },
    profils: ['energie', 'savoir'],
  },
  {
    base: 'residentiel', id: 'social', nom: 'Logements sociaux', icone: '🏢',
    cout: 2000, entretien: 25, tech: null,
    plus: 'Barres et tours : beaucoup de logements (+2 500) pour pas cher.',
    moins: 'Habitants moins heureux, loyers modérés (impôts −20 %), du bruit 🔊 pour les voisins.',
    effets: { logement: 2500, bonheur: -5, impots: -0.2, conso: { elec: 4, eau: 4, dechets: 5 } },
    voisinage: { bruit: [1, 1] },
    profils: ['industrie', 'chimie'],
  },
  {
    base: 'residentiel', id: 'pavillons', nom: 'Lotissement pavillonnaire', icone: '🏡',
    cout: 3500, entretien: 45, tech: null,
    plus: 'Maisons et jardins : habitants plus heureux, ménages aisés (impôts +15 %), de la verdure.',
    moins: '25 % d’habitants en moins, plus cher, et les jardins et piscines boivent de l’eau 💧.',
    effets: { bonheur: 5, impots: 0.15, conso: { eau: 4, elec: 2 } },
    mult: { logement: 0.75 },
    voisinage: { nature: [1, 0] },
    profils: ['vin', 'tourisme'],
  },
  {
    base: 'residentiel', id: 'luxe', nom: 'Résidence de luxe', icone: '💎',
    cout: 9000, entretien: 130, tech: 'luxe',
    plus: 'Tour et villas haut de gamme : impôts +50 %, habitants comblés, un peu de tourisme, et du prestige ✨ qui fait monter les adresses voisines.',
    moins: 'Très chère, presque pas de logements en plus, piscines et climatisation gourmandes en eau et électricité.',
    effets: { logement: 300, impots: 0.5, bonheur: 4, attrait: 4, conso: { elec: 6, eau: 6 } },
    voisinage: { prestige: [2, 2] },
    profils: ['tourisme', 'savoir'],
  },
];
