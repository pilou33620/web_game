// Règles des spécialités de la famille « commerce ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/commerce.js.
// (Base au niveau 3 : 2 700 emplois, impôts ×1,3, camions [1, 1].)
export default [
  {
    base: 'commerce', id: 'centre_commercial', nom: 'Centre commercial', icone: '🛍️',
    cout: 4000, entretien: 70, tech: null,
    plus: 'Beaucoup d’emplois et d’impôts (+30 %), un peu de tourisme.',
    moins: 'Camions de livraison 🚚 jusqu’à 2 cases, il lui faut des biens 📦 et beaucoup d’électricité.',
    effets: { emplois: 900, impots: 0.3, attrait: 3, besoin: { biens: 4 }, conso: { elec: 10, dechets: 6 } },
    voisinage: { trafic: [2, 2] },
    profils: ['industrie'],
  },
  {
    base: 'commerce', id: 'marche', nom: 'Marché et artisanat', icone: '🥖',
    cout: 1800, entretien: 25, tech: null,
    plus: 'Alimentation 🥖 et un peu de biens 📦, convivial : bonheur et touristes.',
    moins: 'Peu d’impôts (−25 %) et moins d’emplois ; ça sent la marée sur la place.',
    effets: { emplois: 200, impots: -0.25, prod: { alimentation: 8, biens: 2 }, loisir: 2, attrait: 4, bonheur: 4 },
    mult: { emplois: 0.85 },
    voisinage: { odeurs: [1, 0] },
    profils: ['vin', 'tourisme'],
  },
  {
    base: 'commerce', id: 'affaires', nom: 'Quartier d’affaires', icone: '🏢',
    cout: 9000, entretien: 120, tech: 'informatique',
    plus: 'Impôts élevés (+50 %), prestige alentour, et +3 % d’impôts sur toute l’île.',
    moins: 'Cher, gourmand en électricité ⚡ et en électronique 💻, et peu d’emplois pour sa taille.',
    effets: { emplois: 450, impots: 0.5, besoin: { electronique: 2 }, conso: { elec: 14 } },
    voisinage: { prestige: [2, 1], lumiere: [1, 1] },
    bonus: { impots: 0.03 },
    profils: ['electronique', 'savoir'],
  },
  {
    base: 'commerce', id: 'luxe', nom: 'Boutiques de luxe', icone: '💎',
    cout: 11000, entretien: 110, tech: 'luxe',
    plus: 'Grand attrait touristique, prestige jusqu’à 2 cases, impôts +35 %.',
    moins: 'Très chère, peu d’emplois (boutiques au lieu de grandes surfaces), il lui faut du vin 🍷.',
    effets: { emplois: 150, impots: 0.35, attrait: 14, besoin: { vin: 2 } },
    mult: { emplois: 0.8 },
    voisinage: { prestige: [2, 2], lumiere: [1, 1] },
    bonus: { tourisme: 0.03 },
    profils: ['tourisme', 'vin'],
  },
];
