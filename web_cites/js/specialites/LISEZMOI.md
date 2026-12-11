# Règles des spécialités : mode d'emploi

Un fichier par famille (`industrie.js`…), même nom que son fichier de visuels dans le moteur
(`web_engine_3D/src/engine/specialites/<famille>.js`), mêmes identifiants. Les familles et leurs quartiers de base : `FAMILLES` (donnees.js).

```js
export default [
  {
    base: 'industrie', id: 'electronique', nom: 'Composants électroniques', icone: '💻',
    cout: 3000, entretien: 40,                 // € à la pose, € par mois
    tech: null,                                 // ou l'id d'une technologie de TECHS (donnees.js) qui la débloque
    plus: 'Électronique 💻, très chère à l’export.', moins: 'Il lui faut de la chimie ⚗️ et des brevets 📜.',
    effets: { emplois: 300, prod: { electronique: 6 }, besoin: { chimie: 3, brevets: 1 }, conso: { elec: 8 } },
    mult: { prod: 0.5 },                        // facultatif : multiplie les valeurs du quartier de base (à son niveau)
    voisinage: { pollution: [1, 1] },           // facultatif : s'ajoute à ce que répand le quartier de base
    bonus: { production: 0.05 },                // facultatif : bonus à toute l'île (BONUS_ILE)
    profils: ['electronique'],                  // les profils d'IA (PROFILS) qui la choisissent volontiers
    pointe: true,                               // facultatif : industrie de pointe, à 50 % sans travailleurs qualifiés (simulation.js, EDUC)
  },
];
```

- **Emplacements.** Le quartier de base ouvre un emplacement au niveau 2, un second au niveau 3 : au plus deux spécialités, différentes.
  Les `effets` d'une spécialité s'ajoutent tels quels (ils ne sont pas multipliés par le niveau) ; `mult` multiplie les valeurs de la base
  (`logement`, `emplois`, `prod`, `conso`, `entretien`, `loisir`, `attrait`, `hotel`, `transport`, `recherche`) ; deux `mult` se multiplient.
- **effets** : `logement`, `emplois`, `prod`, `conso`, `besoin` (ressources de RES : sans elles la production de la spécialité baisse),
  `loisir`, `attrait`, `hotel`, `transport`, `recherche` (points 🔬 par mois), `impots` (fraction en plus sur les impôts du quartier),
  `bonheur` (points de bonheur pour les habitants du quartier lui-même, positif ou négatif).
- **voisinage** : `{ genre: [intensité, rayon] }`, genres de VOISINAGE (pollution, bruit, odeurs, trafic, risque, securite, sante,
  education, nature, prestige). Pleine intensité sur sa case et à 1 case, décroissante jusqu'au rayon. Chaque genre de quartier y est plus ou
  moins sensible (SENSIBILITE) : c'est ce qui fait qu'une aciérie collée à des logements les fait fuir.
- **sensibilite** (facultatif) : `{ genre: k }`, s'ajoute à la sensibilité du genre du quartier (k négatif : la nuisance fait baisser
  son cadre, donc toute sa production). Exemple : le vignoble (`agricole.js`), `{ pollution: -3 }`, ses vignes craignent la pollution.
- **Équilibre.** Chaque spécialité a un vrai avantage et un vrai inconvénient (coût, entretien, nuisances, besoins, moins de logements…).
  Ordres de grandeur : un quartier de base au niveau 3 vaut 3 fois ses valeurs de `TYPES` ; une spécialité vaut environ un niveau de plus,
  orienté. Coût : 1 500 à 6 000 € (jusqu'à 15 000 € pour une spécialité débloquée par une technologie chère). 3 ou 4 spécialités par base (5 pour le résidentiel, avec l'école, et l'agricole, avec les silos),
  dont 1 ou 2 débloquées par une technologie (le résidentiel en a 5 : l'école, qui conditionne son niveau 3, en plus).
- **La digue** (`digues.js`) est commune à plusieurs bases et compte en plus des 3 ou 4 ; `bord: true` : posée seulement en bord de mer ou de fleuve.
- **Vérifier.** `node tests/specialites.mjs <famille>` (depuis web_cites) : format, valeurs connues, et mêmes identifiants que le moteur.
