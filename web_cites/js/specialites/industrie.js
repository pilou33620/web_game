// Règles des spécialités de la famille « industrie ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/industrie.js.
// La base (niveau 3) : 3 300 emplois, 30 biens 📦 ; chaque spécialité vaut à peu près un niveau de plus, orienté.
export default [
  {
    base: 'industrie', id: 'electronique', nom: 'Composants électroniques', icone: '💻',
    cout: 5000, entretien: 70, tech: 'informatique',
    plus: 'Électronique 💻, la ressource la plus chère à l’export ; usine propre, sans nuisance en plus.',
    moins: 'Il lui faut de la chimie ⚗️ (sinon elle tourne au ralenti), beaucoup d’électricité et d’eau pure.',
    effets: { emplois: 500, prod: { electronique: 6 }, besoin: { chimie: 3 }, conso: { elec: 10, eau: 6 } },
    pointe: true, // industrie de pointe : à 50 % sans travailleurs qualifiés (simulation.js, EDUC)
    profils: ['electronique'],
  },
  {
    base: 'industrie', id: 'robotique', nom: 'Assemblage robotisé', icone: '🤖',
    cout: 12000, entretien: 150, tech: 'automatisation',
    plus: 'Biens 📦 du quartier +70 % : la plus productive des usines.',
    moins: 'Très chère ; 40 % d’emplois en moins, gourmande en électricité, et il lui faut de l’électronique 💻 et des brevets 📜. Plus de camions.',
    effets: { besoin: { electronique: 2, brevets: 1 }, conso: { elec: 15 } },
    mult: { prod: 1.7, emplois: 0.6 },
    voisinage: { trafic: [1, 1] },
    bonus: { production: 0.05 },
    profils: ['industrie', 'electronique'],
  },
  {
    base: 'industrie', id: 'chimie', nom: 'Pôle chimique', icone: '⚗️',
    cout: 3500, entretien: 55, tech: null,
    plus: 'Chimie ⚗️, dont ont besoin l’électronique et bien des usines de l’archipel.',
    moins: 'Pollution, odeurs et risque industriel ☢️ en plus : à tenir loin des logements, des vignes et des plages.',
    effets: { emplois: 400, prod: { chimie: 8 }, conso: { elec: 8, eau: 10 } },
    pointe: true,
    voisinage: { pollution: [2, 2], odeurs: [2, 1], risque: [2, 2] },
    profils: ['chimie', 'industrie'],
  },
  {
    base: 'industrie', id: 'chai', nom: 'Agroalimentaire et chai', icone: '🍷',
    cout: 3000, entretien: 40, tech: null,
    plus: 'Vin 🍷 et alimentation 🥖, un peu de tourisme ; ses vignes mettent un peu de verdure dans la zone.',
    moins: 'Biens 📦 du quartier −30 % ; les vignes souffrent de la pollution (la sienne et celle des voisins) : à placer à l’écart de la chimie.',
    effets: { emplois: 300, prod: { vin: 4, alimentation: 6 }, conso: { eau: 8 }, attrait: 3 },
    mult: { prod: 0.7 },
    voisinage: { nature: [1, 1], odeurs: [1, 0] },
    sensibilite: { pollution: -3 }, // les vignes : la pollution reçue (la sienne comprise) fait baisser toute la production du quartier
    profils: ['vin'],
  },
];
