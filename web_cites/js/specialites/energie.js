// Règles des spécialités de la famille « energie ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/energie.js.
// Repères : la base produit 20 ⚡ par niveau (60 au niveau 3) ; un quartier résidentiel de niveau 3 en consomme 24. Le surplus se vend (12 € l'unité).
export default [
  {
    base: 'energie', id: 'thermique', nom: 'Centrale thermique', icone: '🏭',
    cout: 3500, entretien: 80, tech: null,
    plus: 'Beaucoup d’électricité ⚡ tout de suite, sans recherche.', moins: 'Fumées et camions de charbon : à tenir loin des logements et des vignes.',
    effets: { emplois: 150, prod: { elec: 50 }, conso: { eau: 4 } },
    voisinage: { pollution: [3, 2], bruit: [1, 1], trafic: [1, 1] },
    profils: ['energie', 'industrie'],
  },
  {
    base: 'energie', id: 'eolien', nom: 'Parc éolien', icone: '🌬️',
    cout: 4000, entretien: 40, tech: 'ecologie',
    plus: 'Électricité propre ⚡, aucune pollution, peu d’entretien.', moins: 'Moins que la thermique pour plus cher, et le souffle des pales s’entend alentour.',
    effets: { emplois: 40, prod: { elec: 30 } },
    voisinage: { bruit: [2, 1] },
    profils: ['energie'],
  },
  {
    base: 'energie', id: 'solaire', nom: 'Ferme solaire', icone: '☀️',
    cout: 1800, entretien: 15, tech: null,
    plus: 'La moins chère à poser et à entretenir, silencieuse et propre.', moins: 'Produit peu ⚡ : un emplacement mal rentabilisé.',
    effets: { emplois: 20, prod: { elec: 18 } },
    profils: ['energie'],
  },
  {
    base: 'energie', id: 'nucleaire', nom: 'Centrale nucléaire', icone: '☢️',
    cout: 14000, entretien: 250, tech: 'energie_av',
    plus: 'Une production énorme ⚡ sans fumée : de quoi vendre aux autres îles.', moins: 'Très chère, boit de l’eau 💧 pour son refroidissement, et le risque ☢️ inquiète loin à la ronde.',
    effets: { emplois: 350, prod: { elec: 120 }, besoin: { eau: 20 } },
    voisinage: { risque: [3, 3] },
    profils: ['energie', 'industrie'],
  },
];
