// Règles des spécialités de la famille « campus ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/campus.js.
// Le campus de base fait 2 🔬 par niveau (6 au niveau 3) : une spécialité ajoute environ un niveau, orienté vers un usage de la recherche.
export default [
  {
    base: 'campus', id: 'medicale', nom: 'Recherche médicale', icone: '🧬',
    cout: 4000, entretien: 90, tech: null,
    plus: 'Santé ⚕️ alentour, la santé compte plus sur toute l’île, et des brevets 📜.',
    moins: 'Laboratoires classés (risque ☢️) ; il leur faut de la chimie ⚗️.',
    effets: { emplois: 250, recherche: 2, prod: { brevets: 1 }, besoin: { chimie: 2 }, conso: { elec: 4, eau: 4 } },
    voisinage: { sante: [2, 2], risque: [1, 1] },
    bonus: { sante: 0.1 },
    profils: ['savoir'],
  },
  {
    base: 'campus', id: 'observatoire', nom: 'Observatoire astronomique', icone: '🔭',
    cout: 5500, entretien: 120, tech: null,
    plus: 'Beaucoup de recherche 🔬 et des visiteurs : attrait touristique.',
    moins: 'Cher à poser et à entretenir, peu d’emplois et aucun brevet ; la lumière 💡 des commerces, du port ou de l’aéroport voisins aveugle ses télescopes.',
    effets: { emplois: 80, recherche: 5, attrait: 10, conso: { elec: 3 } },
    voisinage: { prestige: [1, 2] },
    sensibilite: { lumiere: -3 }, // la lumière reçue fait baisser le cadre, donc la recherche de tout le campus
    bonus: { tourisme: 0.03 },
    profils: ['savoir', 'tourisme'],
  },
  {
    base: 'campus', id: 'numerique', nom: 'Technologies numériques', icone: '💻',
    cout: 4500, entretien: 100, tech: null,
    plus: 'Recherche 🔬 et brevets 📜 ; toute la recherche de l’île +5 %.',
    moins: 'Son centre de calcul dévore l’électricité ⚡.',
    effets: { emplois: 300, recherche: 3, prod: { brevets: 2 }, conso: { elec: 14, eau: 3 } },
    bonus: { recherche: 0.05 },
    profils: ['electronique', 'savoir'],
  },
  {
    base: 'campus', id: 'robotique', nom: 'Robotique', icone: '🤖',
    cout: 9000, entretien: 140, tech: 'automatisation',
    plus: 'Production des zones industrielles +8 % sur toute l’île, et des brevets 📜.',
    moins: 'Chère, gourmande en électricité ⚡ et en électronique 💻 ; bancs d’essai bruyants.',
    effets: { emplois: 250, recherche: 2, prod: { brevets: 1 }, besoin: { electronique: 2 }, conso: { elec: 8 } },
    voisinage: { bruit: [1, 1] },
    bonus: { production: 0.08 },
    profils: ['electronique', 'industrie'],
  },
];
