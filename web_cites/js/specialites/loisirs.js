// Règles des spécialités de la famille « loisirs ». Mode d'emploi : LISEZMOI.md. Les visuels : web_engine_3D/src/engine/specialites/loisirs.js.
// Le tourisme rapporte (touristes des autres îles, plafonnés par les lits `hotel`) ; `attrait` les attire, pollution et odeurs les font fuir.
export default [
  // ── Complexe de loisirs (un stade) ──
  {
    base: 'divertissement', id: 'casino', nom: 'Casino', icone: '🎰',
    cout: 5000, entretien: 80, tech: null,
    plus: 'Impôts du quartier +50 %, touristes fortunés et prestige ✨.', moins: 'Insécurité alentour (sécurité 🛡️ −2) : il attire les ennuis.',
    effets: { emplois: 250, attrait: 15, impots: 0.5 },
    voisinage: { prestige: [1, 1], securite: [-2, 1], lumiere: [1, 2] }, // (une sécurité négative : l'insécurité qu'il répand)
    profils: ['tourisme'],
  },
  {
    base: 'divertissement', id: 'arena', nom: 'Arena et salle de concert', icone: '🎤',
    cout: 7000, entretien: 110, tech: 'informatique',
    plus: 'Concerts et e-sport : beaucoup de bonheur et de touristes.', moins: 'Bruit 🔊 jusqu’à 2 cases les soirs de concert, gourmande en électricité ⚡.',
    effets: { emplois: 150, loisir: 10, attrait: 25, conso: { elec: 8 } },
    voisinage: { bruit: [2, 2], trafic: [1, 1], lumiere: [1, 2] },
    profils: ['tourisme'],
  },
  {
    base: 'divertissement', id: 'attractions', nom: 'Parc d’attractions', icone: '🎢',
    cout: 6000, entretien: 140, tech: null,
    plus: 'Le plus grand attrait de la famille, et des emplois.', moins: 'Entretien élevé, cris et embouteillages (bruit 🔊, camions 🚚).',
    effets: { emplois: 300, loisir: 12, attrait: 30, conso: { elec: 5, eau: 3 } },
    voisinage: { bruit: [2, 1], trafic: [2, 1] },
    profils: ['tourisme'],
  },
  // ── Station balnéaire ──
  {
    base: 'tourisme', id: 'luxe', nom: 'Hôtels de luxe', icone: '🏨',
    cout: 12000, entretien: 200, tech: 'luxe',
    plus: 'Lits haut de gamme 🛏️, impôts +30 % et prestige ✨ alentour.', moins: 'Très cher, gourmand en eau 💧 et en électricité ⚡.',
    effets: { emplois: 300, hotel: 1500, attrait: 20, impots: 0.3, conso: { eau: 8, elec: 6 } },
    voisinage: { prestige: [2, 1] },
    profils: ['tourisme'],
  },
  {
    base: 'tourisme', id: 'camping', nom: 'Camping', icone: '⛺',
    cout: 1500, entretien: 20, tech: null,
    plus: 'Beaucoup de lits pour presque rien, sous les arbres 🌳.', moins: 'Clientèle modeste : attrait de la station −15 %, peu d’emplois.',
    effets: { emplois: 60, hotel: 2000 },
    mult: { attrait: 0.85 },
    voisinage: { nature: [1, 1] },
    profils: ['tourisme'],
  },
  {
    base: 'tourisme', id: 'thalasso', nom: 'Thalasso et spa', icone: '🧖',
    cout: 5000, entretien: 90, tech: null,
    plus: 'Attrait, bonheur et santé ⚕️ autour d’elle.', moins: 'Bassins chauffés et soins : beaucoup d’eau 💧 et d’électricité ⚡.',
    effets: { emplois: 200, loisir: 4, attrait: 15, conso: { eau: 10, elec: 5 } },
    voisinage: { sante: [2, 1] },
    profils: ['tourisme'],
  },
  {
    base: 'tourisme', id: 'marina', nom: 'Port de plaisance', icone: '⛵',
    cout: 6000, entretien: 100, tech: null,
    plus: 'Plaisanciers aisés : attrait, impôts +20 % et un peu de transport.', moins: 'Moteurs et carénage : pollution 🏭 et bruit 🔊 sur la côte, qui gênent la plage.',
    effets: { emplois: 150, attrait: 20, transport: 500, impots: 0.2 },
    voisinage: { pollution: [1, 1], bruit: [1, 1] },
    profils: ['tourisme'],
  },
  // ── Parc aquatique ──
  {
    base: 'parc', id: 'toboggans', nom: 'Toboggans géants', icone: '🛝',
    cout: 3500, entretien: 60, tech: null,
    plus: 'Sensations : bonheur et attrait en plus.', moins: 'Des cris (bruit 🔊) et beaucoup d’eau 💧 pompée.',
    effets: { emplois: 60, loisir: 6, attrait: 15, conso: { eau: 6, elec: 2 } },
    voisinage: { bruit: [1, 1] },
    profils: ['tourisme'],
  },
  {
    base: 'parc', id: 'botanique', nom: 'Jardin botanique', icone: '🌺',
    cout: 3000, entretien: 40, tech: 'ecologie',
    plus: 'Beaucoup de nature 🌳 (jusqu’à 2 cases) et un peu de recherche 🔬.', moins: 'Paisible mais peu couru : peu d’attrait, et des serres à chauffer ⚡.',
    effets: { emplois: 40, loisir: 3, attrait: 6, recherche: 1, conso: { eau: 3, elec: 3 } },
    voisinage: { nature: [2, 2] },
    profils: ['tourisme'],
  },
  {
    base: 'parc', id: 'zoo', nom: 'Zoo et aquarium', icone: '🦒',
    cout: 5000, entretien: 120, tech: null,
    plus: 'Grand attrait, bonheur, et un peu d’éducation 🎓 alentour.', moins: 'Entretien élevé, il faut nourrir les bêtes 🥖, et ça sent 👃.',
    effets: { emplois: 150, loisir: 6, attrait: 20, conso: { alimentation: 3, eau: 3 } },
    voisinage: { education: [1, 1], odeurs: [1, 1] },
    profils: ['tourisme'],
  },
  {
    base: 'parc', id: 'golf', nom: 'Golf', icone: '⛳',
    cout: 8000, entretien: 90, tech: 'luxe',
    plus: 'Prestige ✨ et verdure 🌳 alentour, impôts +20 %.', moins: 'Arrosage : beaucoup d’eau 💧 ; peu de joueurs (loisir du parc −30 %).',
    effets: { emplois: 80, attrait: 10, impots: 0.2, conso: { eau: 12 } },
    mult: { loisir: 0.7 },
    voisinage: { prestige: [2, 1], nature: [1, 1] },
    profils: ['tourisme'],
  },
];
