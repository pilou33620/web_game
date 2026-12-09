// Règles des spécialités de la famille « mobilite ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/mobilite.js.
// Base « Pôle de transports » au niveau 3 : 600 emplois, transport 7 500, trafic [−1, 2] (une intensité négative efface les camions et les voitures).
export default [
  {
    base: 'transports', id: 'bus', nom: 'Dépôt de bus', icone: '🚌',
    cout: 2500, entretien: 50, tech: null,
    plus: 'Des lignes de bus dans toute la ville : transport +3 000 et moins de voitures jusqu’à 2 cases, pour pas cher.',
    moins: 'Des bus au gazole : un peu de pollution et de bruit autour du dépôt.',
    effets: { emplois: 250, transport: 3000, conso: { elec: 2 } },
    voisinage: { trafic: [-1, 2], pollution: [1, 1], bruit: [1, 1] },
    profils: ['industrie', 'vin'],
  },
  {
    base: 'transports', id: 'tram', nom: 'Tramway', icone: '🚊',
    cout: 7000, entretien: 120, tech: null,
    plus: 'Des rames électriques : transport +5 000, et les voitures s’effacent jusqu’à 2 cases (trafic −2), sans fumée.',
    moins: 'Rails et caténaires coûtent cher à poser et à entretenir, et les rames boivent de l’électricité.',
    effets: { emplois: 200, transport: 5000, conso: { elec: 8 } },
    voisinage: { trafic: [-2, 2] },
    profils: ['tourisme', 'chimie'],
  },
  {
    base: 'transports', id: 'metro', nom: 'Métro automatique', icone: '🚇',
    cout: 14000, entretien: 220, tech: 'informatique',
    plus: 'Sous terre et sans conducteur : transport +9 000, les voitures disparaissent jusqu’à 3 cases et l’air s’assainit autour (pollution −1).',
    moins: 'Très cher à creuser et à entretenir, et très gourmand en électricité.',
    effets: { emplois: 300, transport: 9000, conso: { elec: 15 } },
    voisinage: { trafic: [-3, 3], pollution: [-1, 2] },
    profils: ['savoir', 'electronique'],
  },
  {
    base: 'transports', id: 'velo', nom: 'Pôle vélo', icone: '🚲',
    cout: 1500, entretien: 20, tech: null,
    plus: 'Voie verte et vélos en libre-service : de la nature autour, des habitants plus heureux (loisirs +3) et quelques voitures en moins.',
    moins: 'Peu de capacité (transport +1 000) : il ne remplace pas un vrai transport en commun.',
    effets: { emplois: 40, transport: 1000, loisir: 3 },
    voisinage: { nature: [1, 1], trafic: [-1, 1] },
    profils: ['tourisme', 'savoir'],
  },
];
