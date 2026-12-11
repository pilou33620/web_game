// Règles des spécialités de la famille « agricole ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/agricole.js.
// La base : 16 / 36 / 60 alimentation 🥖 par niveau (TYPES.agricole.niveaux) ; aux niveaux 1 et 2, les récoltes suivent la saison et la météo.
export default [
  {
    base: 'agricole', id: 'vignoble', nom: 'Vignoble', icone: '🍷',
    cout: 2500, entretien: 30, tech: null,
    plus: 'Vin 🍷 (vendanges à l’automne), un peu de tourisme ; les vignes mettent de la verdure autour.',
    moins: 'Alimentation 🥖 du quartier −25 % ; les vignes souffrent de la pollution reçue : à tenir loin de l’industrie.',
    effets: { emplois: 150, prod: { vin: 5 }, conso: { eau: 4 }, attrait: 4 },
    mult: { prod: 0.75 },
    voisinage: { nature: [1, 1] },
    sensibilite: { pollution: -3 }, // la pollution reçue fait baisser toute la production du quartier
    profils: ['vin', 'tourisme'],
  },
  {
    base: 'agricole', id: 'bio', nom: 'Agriculture biologique', icone: '🌻',
    cout: 2000, entretien: 20, tech: null,
    plus: 'Sans engrais : ni sol ni fleuve pollués au niveau 2 ; haies et prairies, les voisins vivent mieux (nature).',
    moins: 'Rendement moindre : alimentation 🥖 du quartier −20 %.',
    effets: { emplois: 100 },
    mult: { prod: 0.8 },
    voisinage: { nature: [1.5, 1] },
    profils: ['vin', 'tourisme'],
  },
  {
    base: 'agricole', id: 'irrigation', nom: 'Irrigation et serres', icone: '💧',
    cout: 4000, entretien: 50, tech: 'agronomie',
    plus: 'Récoltes moins sensibles à l’hiver, au gel et à la canicule : pertes réduites de moitié.',
    moins: 'Encore plus d’eau 💧, et de l’électricité ⚡ pour les serres.',
    effets: { conso: { eau: 10, elec: 6 } },
    profils: ['industrie', 'electronique', 'energie'],
  },
  {
    base: 'agricole', id: 'elevage', nom: 'Élevage et coopérative', icone: '🐄',
    cout: 3000, entretien: 40, tech: null,
    plus: 'Alimentation 🥖 +10 et des emplois ; la coopérative vend mieux (prix des contrats et du marché +5 %).',
    moins: 'Un peu de CO₂ et des odeurs autour ; boit de l’eau.',
    effets: { emplois: 250, prod: { alimentation: 10 }, conso: { eau: 6 } },
    voisinage: { odeurs: [1, 1] },
    bonus: { commerce: 0.05 },
    profils: ['chimie', 'savoir', 'industrie'],
  },
  {
    base: 'agricole', id: 'silos', nom: 'Silos de stockage', icone: '🌾',
    cout: 2500, entretien: 25, tech: null,
    plus: 'Garde la moitié du surplus d’alimentation 🥖 de l’été et de l’automne (jusqu’à 60 par quartier) et le rend quand il en manque, l’hiver.',
    moins: 'Ce qui va au stock n’est pas vendu ; les silos consomment un peu d’électricité ⚡ (ventilation).',
    effets: { emplois: 50, conso: { elec: 2 } },
    profils: ['industrie', 'vin'],
  },
];
