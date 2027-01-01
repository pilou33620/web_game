// Données des batailles. Nord = -z. 1 figurine = 20 hommes.
// Unité : [camp, type, nom, corps, x, z, figurines, rôle IA, formation, tenue]
const TENUES = {
  fr:   { c: 0x4f82e6, d: 'fr15' }, frg: { c: 0x2c4690, d: 'fr15' }, frc: { c: 0x46598f, d: 'fr15' },
  frg2: { c: 0x2c50b8, d: 'fr15' }, fch: { c: 0x2f7a58, d: 'fr15' }, g6: { c: 0x2c50b8, d: 'fr06' }, ch6: { c: 0x2f7a58, d: 'fr06' }, rif: { c: 0x3b6a3c, d: '' }, pch: { c: 0x5c7a48, d: 'pr' },
  frr:  { c: 0xc8382c, d: 'fr15' },
  f6:   { c: 0x456fd0, d: 'fr06' }, f6c: { c: 0x3a518c, d: 'fr06' },
  uk:   { c: 0xf0402f, d: 'uk' },   ukc: { c: 0xa83424, d: 'uk' },   nl: { c: 0x86abb8, d: '' },
  p15:  { c: 0x3c4450, d: 'pr' },   pr: { c: 0xb7a27e, d: 'pr' },    prc: { c: 0x5b5350, d: 'pr' }, sx: { c: 0xe2dccb, d: 'pr' },
};
// Enceinte bastionnée : carré de demi-côté s et quatre bastions ; points dans le sens horaire
function enceinte({ x, z, s }) {
  const b = 20, coin = [[s - b, -s], [s - b + 1, -s - 8.5], [s + 17, -s - 17], [s + 8.5, -s + b - 1], [s, -s + b]], P = [];
  for (let k = 0; k < 4; k++) for (const [a, c] of coin) { let u = a, v = c; for (let i = 0; i < k; i++) [u, v] = [-v, u]; P.push([x + u, z + v]); } return P;
}
const BATAILLES = {
  auerstedt: {
    nom: 'Auerstedt', sur: 'La bataille d’', date: '14 octobre 1806', camps: ['Français', 'Prussiens'], accroche: 'Davout, à un contre deux. Tenez, puis contre-attaquez.',
    h0: 480, h1: 780, duree: 330, automne: true, accent: '#ffd98a',
    relief: (x, z) => 5 * Math.sin(x / 70 + 1) * Math.cos(z / 85) + 4 * Math.sin((x + z) / 120) + 3 * Math.cos(x / 41 - z / 60) - 7 * Math.exp(-(((z - 196 - 10 * Math.sin(x / 50)) / 18) ** 2)),
    routes: [[5, [18, 330], [15, 205], [10, 120], [6, 25], [-4, -50], [-30, -130], [-52, -300], [-60, -420]], [3, [6, 25], [70, 60], [130, 110], [240, 190]], [3, [6, 25], [-70, 22], [-150, 40], [-300, 30]], [3, [6, 25], [78, 4], [170, 8], [330, -10]], [3, [-4, -50], [60, -76], [150, -130], [300, -210]], [3, [-4, -50], [-62, -98], [-180, -104], [-340, -120]], [2.5, [-62, -98], [-70, -20], [-90, 60], [-80, 160]]],
    riviere: [13, [-350, 168], [-200, 196], [-60, 204], [60, 190], [190, 206], [350, 176]], pont: [15, 197],
    bois: [[-70, 148, 24, 46], [62, 150, 20, 34], [-130, -6, 20, 34], [-138, 74, 18, 26], [78, -168, 30, 60], [-66, -178, 18, 30], [140, -52, 16, 22], [-150, -220, 34, 60], [30, -260, 40, 70], [150, -250, 36, 60], [150, 96, 16, 24], [-215, 60, 40, 60], [225, 30, 40, 60], [230, -140, 40, 50], [-230, -120, 30, 40]],
    haies: [[-52, 70, -20, 84], [84, 84, 110, 66], [-100, -60, -84, -40]],
    villages: [[6, 27, 9, 'v'], [82, 2, 5, 'v'], [-70, 20, 5, 'v'], [-4, -52, 5, 'v'], [-62, -98, 6, 'v'], [-120, -140, 5, 'v'], [-28, 128, 5, 'v']],
    objectifs: [['Hassenhausen', 6, 27, 17, 0], ['Spielberg', 82, 2, 15, 1], ['Taugwitz', -4, -52, 15, 1], ['Auerstedt', -62, -98, 16, 1]],
    unites: [
      [0, 'inf', '25e de ligne', 'Gudin', -6, 46, 96, 'hold', 'ligne', 'f6'], [0, 'inf', '85e de ligne', 'Gudin', -38, 44, 96, 'hold', 'ligne', 'f6'],
      [0, 'inf', '12e de ligne', 'Gudin', 30, 44, 96, 'hold', 'ligne', 'f6'], [0, 'inf', '21e de ligne', 'Gudin', 12, 70, 96, 'res', 'ligne', 'f6'],
      [0, 'inf', '33e de ligne', 'Friant', 62, 42, 90, 'hold', 'ligne', 'f6'], [0, 'inf', '48e de ligne', 'Friant', 94, 38, 90, 'hold', 'ligne', 'f6'],
      [0, 'inf', '108e de ligne', 'Friant', 76, 66, 90, 'res', 'ligne', 'f6'], [0, 'inf', '111e de ligne', 'Friant', 108, 62, 90, 'res', 'ligne', 'f6'],
      [0, 'art', 'Batterie Gudin', 'Artillerie', -20, 64, 4, 'art', 'ligne', 'f6'], [0, 'art', 'Batterie Friant', 'Artillerie', 46, 62, 4, 'art', 'ligne', 'f6'],
      [0, 'cav', '1er chasseurs', 'Cavalerie', 44, 92, 44, 'cav', 'ligne', 'f6c'], [0, 'cav', '12e chasseurs', 'Cavalerie', -46, 84, 44, 'cav', 'ligne', 'f6c'],
      [0, 'gre', 'Grenadiers réunis', 'Élite', -14, 98, 80, 'res', 'ligne', 'g6'], [0, 'chs', 'Chasseurs à pied', 'Élite', -72, 58, 80, 'hold', 'ligne', 'ch6'],
      [1, 'chs', 'Chasseurs prussiens', 'Schmettau', -64, -24, 72, 'att:20', 'ligne', 'pch'],
      [1, 'inf', 'Régiment Brunswick', 'Schmettau', -30, -18, 96, 'att:0', 'ligne', 'pr'], [1, 'inf', 'Régiment Malschitzki', 'Schmettau', 4, -24, 96, 'att:6', 'ligne', 'pr'],
      [1, 'inf', 'Régiment Schimonsky', 'Schmettau', 38, -22, 96, 'att:2', 'ligne', 'pr'], [1, 'inf', 'Régiment Alvensleben', 'Schmettau', 70, -26, 96, 'att:10', 'ligne', 'pr'],
      [1, 'cav', 'Dragons de Blücher', 'Blücher', 104, -34, 52, 'cav', 'ligne', 'prc'], [1, 'cav', 'Cuirassiers Heising', 'Blücher', 118, -62, 52, 'cav', 'ligne', 'prc'], [1, 'cav', 'Hussards de Blücher', 'Blücher', -96, -40, 52, 'cav', 'ligne', 'prc'],
      [1, 'inf', 'Régiment Wartensleben', 'Wartensleben', -62, -50, 100, 'att:55', 'ligne', 'pr'], [1, 'inf', 'Régiment Kleist', 'Wartensleben', -94, -62, 100, 'att:60', 'ligne', 'pr'],
      [1, 'inf', 'Régiment Renouard', 'Wartensleben', -28, -58, 100, 'att:68', 'ligne', 'pr'], [1, 'inf', 'Saxons', 'Orange', 26, -62, 96, 'att:95', 'ligne', 'sx'],
      [1, 'inf', 'Régiment Möllendorff', 'Orange', 62, -66, 96, 'att:100', 'ligne', 'pr'], [1, 'inf', 'Prince Henri', 'Orange', 94, -88, 96, 'att:120', 'ligne', 'pr'],
      [1, 'art', 'Batterie Graumann', 'Artillerie', 20, -42, 5, 'art', 'ligne', 'pr'], [1, 'art', 'Batterie Merkatz', 'Artillerie', -48, -32, 5, 'art', 'ligne', 'pr'],
      [1, 'gar', 'Garde royale', 'Kalckreuth', -74, -132, 96, 'res', 'ligne', 'pr'], [1, 'gre', 'Grenadiers du Roi', 'Kalckreuth', -36, -136, 96, 'res', 'ligne', 'pr'], [1, 'inf', 'Réserve d’Arnim', 'Kalckreuth', 2, -136, 96, 'res', 'ligne', 'pr'], [1, 'cav', 'Gardes du Corps', 'Kalckreuth', 38, -130, 48, 'cav', 'ligne', 'prc'],
    ],
    reserve: ['Morand', 'Morand arrive à marche forcée sur la gauche.', [[0, 'chs', '13e léger', 'Morand', -84, 168, 96, 'att:0', 'ligne', 'ch6', -70, 62], [0, 'inf', '17e de ligne', 'Morand', -52, 174, 96, 'att:0', 'ligne', 'f6', -104, 66], [0, 'inf', '30e de ligne', 'Morand', -20, 172, 96, 'att:0', 'ligne', 'f6', -84, 88], [0, 'inf', '61e de ligne', 'Morand', 4, 174, 96, 'att:0', 'ligne', 'f6', -50, 92], [0, 'art', 'Batterie Morand', 'Artillerie', -70, 180, 4, 'art', 'ligne', 'f6', -60, 104]]],
    script: [[.2, 'Davout croyait tenir un flanc. Il a devant lui l’armée du Roi.'], [7, 'Touchez un régiment, puis le sol ou un ennemi.'], [20, 'Blücher lance sa cavalerie. Formez le carré !'], [52, 'Wartensleben menace votre gauche.'], [90, 'La division d’Orange entre en ligne.'], [110, 'Morand est prêt : appelez la réserve.']],
    qualite: [1.35, 1], rupture: [.42, .42], temps: 1, finTemps: 'Hassenhausen a tenu : l’armée prussienne se retire.', perdTemps: 'Hassenhausen est perdu, le IIIe corps recule sur Kösen.',
    texte: ['À un contre deux, Davout a brisé l’armée du Roi.', 'Le IIIe corps est rompu. La route de Kösen est ouverte.'],
    menu: [5, -10, 250], depart: [5, 22, 185],
  },
  waterloo: {
    nom: 'Waterloo', sur: 'La bataille de', date: '18 juin 1815', camps: ['Français', 'Alliés'], accroche: 'Percez la crête avant l’arrivée de Blücher.',
    h0: 690, h1: 1200, duree: 400, automne: false, accent: '#ffb694',
    relief: (x, z) => 9 * Math.exp(-(((z + 52 + x * .12) / 26) ** 2)) + 6 * Math.exp(-(((z - 92) / 40) ** 2)) + 2.2 * Math.sin(x / 48) * Math.cos(z / 60) + 1.6 * Math.sin((x - z) / 33),
    routes: [[5.5, [26, 330], [20, 180], [10, 80], [-2, -10], [-9, -60], [-24, -140], [-40, -300], [-48, -420]], [4, [-350, 30], [-180, -14], [-100, -26], [-9, -44], [80, -56], [180, -84], [350, -120]], [4, [-24, -140], [-70, -40], [-118, 50], [-170, 160], [-230, 330]], [3, [10, 80], [70, 52], [112, 6], [122, -66]], [3, [10, 80], [-50, 50], [-84, 38]], [3, [20, 150], [90, 128], [200, 110], [350, 90]], [2.5, [-24, -140], [80, -150], [240, -170]]],
    bois: [[-84, 50, 14, 46], [-150, -90, 16, 22], [60, -182, 26, 50], [-90, -190, 30, 54], [150, 40, 18, 26], [112, 138, 16, 26], [-160, 130, 26, 40], [-40, -160, 10, 14], [-118, -66, 8, 12], [-10, -222, 30, 50], [170, -190, 30, 44], [240, 20, 44, 70], [-250, 40, 40, 50], [140, 200, 30, 40], [-60, 210, 34, 44]],
    haies: [[-66, 26, -46, 34], [-104, 62, -90, 66], [20, -44, 54, -50], [90, 22, 104, 14], [-60, -33, -30, -40]],
    villages: [[-84, 24, 0, 'hougoumont'], [-16, 0, 0, 'ferme'], [112, 0, 5, 'v'], [-20, -128, 6, 'v'], [96, 122, 9, 'v'], [22, 84, 2, 'v'], [-120, -62, 3, 'v'], [70, -176, 4, 'v']],
    objectifs: [['Hougoumont', -84, 24, 18, 1], ['La Haye Sainte', -16, 0, 15, 1], ['Papelotte', 112, 0, 15, 1], ['Mont-Saint-Jean', -20, -128, 18, 1], ['Plancenoit', 96, 122, 20, 0]],
    unites: [
      [0, 'inf', 'Brigade Quiot', 'D’Erlon', 20, 46, 110, 'att:14', 'ligne', 'fr'], [0, 'inf', 'Division Donzelot', 'D’Erlon', 52, 40, 110, 'att:14', 'ligne', 'fr'], [0, 'inf', 'Division Marcognet', 'D’Erlon', 84, 36, 110, 'att:18', 'ligne', 'fr'], [0, 'inf', 'Division Durutte', 'D’Erlon', 118, 34, 100, 'att:8', 'ligne', 'fr'],
      [0, 'inf', 'Division Jérôme', 'Reille', -88, 74, 110, 'att:2', 'ligne', 'fr'], [0, 'inf', 'Division Foy', 'Reille', -52, 62, 100, 'att:12', 'ligne', 'fr'], [0, 'inf', 'Division Bachelu', 'Reille', -20, 58, 100, 'att:30', 'ligne', 'fr'],
      [0, 'inf', 'Division Simmer', 'Lobau', 30, 102, 96, 'res', 'ligne', 'fr'], [0, 'inf', 'Division Jeanin', 'Lobau', 62, 100, 96, 'res', 'ligne', 'fr'],
      [0, 'cui', 'Cuirassiers de Milhaud', 'Cavalerie', 62, 70, 48, 'cav', 'ligne', 'frc'], [0, 'cui', 'Cuirassiers de Delort', 'Cavalerie', 94, 72, 48, 'cav', 'ligne', 'frc'], [0, 'cav', 'Lanciers de Jacquinot', 'Cavalerie', 128, 62, 48, 'cav', 'ligne', 'frc'], [0, 'cui', 'Cuirassiers de Kellermann', 'Cavalerie', -46, 94, 48, 'cav', 'ligne', 'frc'], [0, 'cav', 'Cavalerie de Piré', 'Cavalerie', -118, 92, 44, 'cav', 'ligne', 'frc'],
      [0, 'art', 'Grande batterie – droite', 'Artillerie', 66, 54, 5, 'art', 'ligne', 'fr'], [0, 'art', 'Grande batterie – centre', 'Artillerie', 34, 62, 5, 'art', 'ligne', 'fr'], [0, 'art', 'Batterie de Reille', 'Artillerie', -36, 74, 5, 'art', 'ligne', 'fr'],
      [0, 'gre', 'Grenadiers réunis', 'Élite', -6, 92, 84, 'res', 'ligne', 'frg2'], [0, 'chs', 'Chasseurs à pied', 'Élite', -122, 66, 84, 'att:4', 'ligne', 'fch'],
      [1, 'chs', '95e Rifles', 'Picton', 14, -30, 72, 'hold', 'ligne', 'rif'],
      [1, 'inf', 'Gardes de Byng', 'Cooke', -84, 10, 70, 'hold', 'ligne', 'uk'], [1, 'inf', 'Légion allemande', 'Alten', -18, -12, 60, 'hold', 'ligne', 'uk'], [1, 'inf', 'Brigade Saxe-Weimar', 'Picton', 112, -12, 72, 'hold', 'ligne', 'nl'],
      [1, 'gre', 'Brigade Maitland', 'Cooke', -72, -40, 96, 'hold', 'ligne', 'uk'], [1, 'inf', 'Brigade Halkett', 'Alten', -40, -46, 96, 'hold', 'ligne', 'uk'], [1, 'inf', 'Brigade Kempt', 'Picton', 16, -56, 90, 'hold', 'ligne', 'uk'], [1, 'inf', 'Brigade Pack', 'Picton', 48, -62, 90, 'hold', 'ligne', 'uk'], [1, 'inf', 'Brigade Best', 'Picton', 82, -66, 90, 'hold', 'ligne', 'nl'], [1, 'inf', 'Brigade Mitchell', 'Hill', -108, -34, 90, 'hold', 'ligne', 'uk'],
      [1, 'inf', 'Nassau – Kruse', 'Réserve', -56, -76, 90, 'res', 'ligne', 'nl'], [1, 'inf', 'Brigade Lambert', 'Réserve', 0, -92, 90, 'res', 'ligne', 'uk'], [1, 'inf', 'Brunswick', 'Réserve', -92, -80, 90, 'res', 'ligne', 'nl'],
      [1, 'cui', 'Household Cavalry', 'Uxbridge', -14, -72, 44, 'cav', 'ligne', 'ukc'], [1, 'cui', 'Scots Greys', 'Uxbridge', 32, -86, 44, 'cav', 'ligne', 'ukc'], [1, 'cav', 'Dragons de Vandeleur', 'Uxbridge', 106, -92, 40, 'cav', 'ligne', 'ukc'],
      [1, 'art', 'Batterie Mercer', 'Artillerie', -56, -30, 4, 'art', 'ligne', 'uk'], [1, 'art', 'Batterie Rogers', 'Artillerie', 32, -46, 4, 'art', 'ligne', 'uk'], [1, 'art', 'Batterie Ross', 'Artillerie', -2, -34, 4, 'art', 'ligne', 'uk'],
    ],
    reserve: ['La Garde', 'La Garde entre au feu.', [[0, 'gar', 'Grenadiers de la Garde', 'Garde', 10, 176, 90, 'att:0', 'ligne', 'frg', 2, 104], [0, 'gar', 'Chasseurs de la Garde', 'Garde', 44, 178, 90, 'att:0', 'ligne', 'frg', -30, 108], [0, 'gar', 'Jeune Garde', 'Garde', 78, 176, 90, 'att:0', 'ligne', 'frg', 70, 128], [0, 'cav', 'Lanciers rouges', 'Garde', -24, 178, 48, 'cav', 'ligne', 'frr', -60, 118]]],
    script: [[.2, 'Napoléon doit battre Wellington avant que Blücher ne le rejoigne.'], [7, 'Touchez une division, puis le sol ou un ennemi.'], [16, 'Prenez Hougoumont et La Haye Sainte pour ouvrir la crête.'], [60, 'Canonnez la crête avec la grande batterie.'], [180, 'À l’est, des colonnes sombres sortent des bois…'],
      [205, 'Les Prussiens de Bülow débouchent sur votre droite !', [[1, 'inf', 'Brigade Hiller', 'Bülow', 158, 84, 90, 'att:0', 'colonne', 'p15'], [1, 'inf', 'Brigade Losthin', 'Bülow', 158, 112, 90, 'att:0', 'colonne', 'p15'], [1, 'inf', 'Brigade Hacke', 'Bülow', 160, 138, 90, 'att:12', 'colonne', 'p15'], [1, 'cav', 'Cavalerie prussienne', 'Bülow', 160, 62, 44, 'cav', 'colonne', 'p15']]],
      [300, 'Ziethen rejoint la gauche de Wellington.', [[1, 'inf', 'Brigade Steinmetz', 'Ziethen', 158, -40, 90, 'att:0', 'colonne', 'p15'], [1, 'inf', 'Brigade Pirch', 'Ziethen', 160, -64, 90, 'att:8', 'colonne', 'p15']]]],
    qualite: [1, 1.5], rupture: [.42, .2], temps: 0, finTemps: '', perdTemps: 'La nuit tombe. Blücher et Wellington ont fait leur jonction.',
    texte: ['La ligne de Wellington est rompue. La route de Bruxelles est ouverte.', 'L’armée se débande. Seule la Garde recule en carré.'],
    menu: [0, -10, 260], depart: [8, 2, 200],
  },
  fort: {
    nom: 'Défense du fort', sur: 'Tenez bon', date: 'Campagne de France, 1814', camps: ['Garnison', 'Assiégeants'], accroche: 'Tenez la cour jusqu’à 17 h, vague après vague.', fort: { x: 0, z: 62, s: 52 },
    h0: 600, h1: 1020, duree: 330, automne: true, accent: '#ffd98a',
    relief: (x, z) => 3 * Math.sin(x / 80 + 2) * Math.cos(z / 70) + 2.5 * Math.sin((x + z) / 95),
    routes: [[5, [-14, -420], [-10, -250], [8, -140], [0, -60], [0, 4]], [4, [0, 120], [6, 170], [-10, 330]], [3, [0, -60], [70, -84], [180, -70], [340, -110]], [3, [8, -140], [-90, -130], [-200, -150], [-340, -130]]],
    bois: [[-120, -40, 18, 30], [130, -20, 18, 30], [-150, 120, 26, 44], [140, 130, 24, 40], [-60, -190, 26, 46], [84, -186, 28, 50], [0, -250, 40, 60], [-220, 20, 40, 60], [220, 30, 40, 60], [60, 190, 24, 34]],
    haies: [[-70, -90, -44, -78], [50, -110, 84, -100]], villages: [[-110, -98, 5, 'v'], [112, -76, 4, 'v'], [0, 62, 0, 'caserne']],
    objectifs: [['La cour', 0, 62, 18, 0]],
    unites: [
      [0, 'inf', 'Garnison', 'Rempart nord', -23, 18.5, 76, 'hold', 'ligne', 'fr'], [0, 'inf', 'Garnison', 'Rempart nord', 23, 18.5, 76, 'hold', 'ligne', 'fr'],
      [0, 'chs', 'Chasseurs', 'Rempart nord', -46, 19, 60, 'hold', 'ligne', 'fch'], [0, 'chs', 'Chasseurs', 'Rempart nord', 46, 19, 60, 'hold', 'ligne', 'fch'],
      [0, 'art', 'Rempart', 'Artillerie', -56, -2, 6, 'fixe', 'ligne', 'fr'], [0, 'art', 'Rempart', 'Artillerie', 56, -2, 6, 'fixe', 'ligne', 'fr'],
      [0, 'art', 'Rempart', 'Artillerie', -52, 62, 3, 'fixe', 'ligne', 'fr'], [0, 'art', 'Rempart', 'Artillerie', 52, 62, 3, 'fixe', 'ligne', 'fr'], [0, 'art', 'Rempart', 'Artillerie', -56, 126, 4, 'fixe', 'ligne', 'fr'], [0, 'art', 'Rempart', 'Artillerie', 56, 126, 4, 'fixe', 'ligne', 'fr'], [0, 'art', 'Batterie', 'Artillerie', 0, 66, 3, 'art', 'ligne', 'fr'],
      [0, 'inf', 'Garnison', 'Cour', -24, 84, 76, 'hold', 'ligne', 'fr'], [0, 'gre', 'Grenadiers', 'Cour', 22, 84, 80, 'hold', 'ligne', 'frg2'], [0, 'cav', 'Lanciers', 'Cour', 0, 102, 40, 'cav', 'ligne', 'frc'],
      [1, 'art', 'Siège', 'Siège', -40, -92, 5, 'art', 'ligne', 'p15'], [1, 'art', 'Siège', 'Siège', 36, -94, 5, 'art', 'ligne', 'p15'],
      [1, 'inf', 'Assaut', '1re vague', -76, -108, 90, 'att:16', 'ligne', 'p15'], [1, 'inf', 'Assaut', '1re vague', 0, -116, 90, 'att:12', 'ligne', 'p15'], [1, 'inf', 'Assaut', '1re vague', 72, -112, 90, 'att:18', 'ligne', 'p15'], [1, 'chs', 'Éclaireurs', '1re vague', -4, -84, 70, 'att:6', 'ligne', 'pch'],
    ],
    reserve: ['Renfort', 'Une colonne de secours entre par la porte sud.', [[0, 'gar', 'Garde', 'Cour', -8, 178, 84, 'hold', 'colonne', 'frg', -10, 100], [0, 'inf', 'Renfort', 'Cour', 10, 182, 84, 'hold', 'colonne', 'fr', 12, 100]]],
    script: [[.2, 'Le fort est encerclé. Tenez la cour jusqu’à 17 heures.'], [7, 'Vos hommes tirent par-dessus le rempart.'], [22, 'Leurs canons battent la muraille : visez-les !'],
      [48, 'Un régiment à pied peut réparer un mur abîmé.'], [75, 'Deuxième vague ! Les grenadiers visent la porte.', [[1, 'gre', 'Assaut', '2e vague', -12, -180, 84, 'att:0', 'colonne', 'pr'], [1, 'gre', 'Assaut', '2e vague', 20, -184, 84, 'att:3', 'colonne', 'pr'], [1, 'inf', 'Assaut', '2e vague', -60, -178, 90, 'att:6', 'ligne', 'pr'], [1, 'inf', 'Assaut', '2e vague', 66, -180, 90, 'att:6', 'ligne', 'pr']]],
      [165, 'Troisième vague, avec la cavalerie.', [[1, 'inf', 'Assaut', '3e vague', -90, -180, 90, 'att:0', 'ligne', 'p15'], [1, 'inf', 'Assaut', '3e vague', -20, -184, 90, 'att:4', 'ligne', 'p15'], [1, 'inf', 'Assaut', '3e vague', 50, -182, 90, 'att:2', 'ligne', 'p15'], [1, 'cui', 'Cavalerie', '3e vague', 100, -170, 44, 'cav', 'ligne', 'prc'], [1, 'cav', 'Cavalerie', '3e vague', -130, -165, 44, 'cav', 'ligne', 'prc']]],
      [245, 'La garde ennemie donne l’assaut final !', [[1, 'gar', 'Garde', '4e vague', -16, -184, 90, 'att:0', 'colonne', 'pr'], [1, 'gar', 'Garde', '4e vague', 18, -186, 90, 'att:2', 'colonne', 'pr']]]],
    qualite: [1.15, 1], rupture: [.2, .25], temps: 1, finTemps: 'Le drapeau flotte toujours sur le fort. L’ennemi lève le siège.', perdTemps: 'La cour est prise. Le fort capitule.',
    texte: ['Les assiégeants sont brisés au pied des murs.', 'La garnison est anéantie. Le fort capitule.'],
    menu: [0, 20, 230], depart: [0, 22, 190],
  },
  assaut: {
    nom: 'Assaut du fort', sur: 'Prenez', date: 'Campagne de France, 1814', camps: ['Français', 'Garnison'], accroche: 'Ouvrez une brèche ou dressez les échelles, puis prenez la cour.', fort: { x: 0, z: -62, s: 52, camp: 1 },
    h0: 540, h1: 1020, duree: 400, automne: false, accent: '#ffd98a',
    relief: (x, z) => 3 * Math.sin(x / 75 + 1) * Math.cos(z / 80) + 2.5 * Math.sin((x - z) / 90),
    routes: [[5, [20, 330], [14, 200], [-6, 110], [0, 30], [0, -4]], [4, [0, -120], [-8, -190], [-30, -300], [-44, -420]], [3, [-6, 110], [-80, 96], [-190, 110], [-340, 90]], [3, [14, 200], [90, 170], [220, 180], [340, 150]]],
    bois: [[-126, 20, 18, 30], [128, 30, 18, 30], [-140, -130, 26, 44], [146, -120, 24, 40], [-70, 196, 26, 44], [70, 206, 24, 40], [0, -210, 30, 44], [-220, -20, 40, 60], [220, -40, 40, 60]],
    haies: [[-76, 74, -48, 84], [44, 88, 80, 76]], villages: [[-112, 74, 5, 'v'], [108, 92, 5, 'v'], [0, -62, 0, 'caserne']],
    objectifs: [['La cour', 0, -62, 18, 1]],
    unites: [
      [0, 'art', 'Siège', 'Siège', -34, 84, 5, 'art', 'ligne', 'fr'], [0, 'art', 'Siège', 'Siège', 34, 84, 5, 'art', 'ligne', 'fr'], [0, 'art', 'Siège', 'Siège', 0, 92, 3, 'art', 'ligne', 'fr'],
      [0, 'inf', 'Ligne', 'Gauche', -76, 108, 96, 'att:42', 'ligne', 'fr'], [0, 'inf', 'Ligne', 'Gauche', -40, 112, 96, 'att:46', 'ligne', 'fr'], [0, 'inf', 'Ligne', 'Droite', 40, 112, 96, 'att:44', 'ligne', 'fr'], [0, 'inf', 'Ligne', 'Droite', 76, 108, 96, 'att:50', 'ligne', 'fr'],
      [0, 'gre', 'Grenadiers', 'Élite', -16, 134, 84, 'att:56', 'ligne', 'frg2'], [0, 'gre', 'Grenadiers', 'Élite', 18, 134, 84, 'att:52', 'ligne', 'frg2'], [0, 'chs', 'Chasseurs', 'Élite', -60, 84, 76, 'att:25', 'ligne', 'fch'], [0, 'chs', 'Chasseurs', 'Élite', 62, 84, 76, 'att:25', 'ligne', 'fch'],
      [0, 'cav', 'Chasseurs à cheval', 'Cavalerie', -104, 128, 44, 'cav', 'ligne', 'frc'],
      [1, 'inf', 'Garnison', 'Rempart', -23, -18.5, 76, 'hold', 'ligne', 'p15'], [1, 'inf', 'Garnison', 'Rempart', 23, -18.5, 76, 'hold', 'ligne', 'p15'], [1, 'chs', 'Chasseurs', 'Rempart', -46, -19, 60, 'hold', 'ligne', 'pch'], [1, 'chs', 'Chasseurs', 'Rempart', 46, -19, 60, 'hold', 'ligne', 'pch'],
      [1, 'art', 'Rempart', 'Rempart', -56, 2, 6, 'fixe', 'ligne', 'p15'], [1, 'art', 'Rempart', 'Rempart', 56, 2, 6, 'fixe', 'ligne', 'p15'],
      [1, 'art', 'Rempart', 'Rempart', -52, -62, 3, 'fixe', 'ligne', 'p15'], [1, 'art', 'Rempart', 'Rempart', 52, -62, 3, 'fixe', 'ligne', 'p15'], [1, 'art', 'Rempart', 'Rempart', -56, -126, 4, 'fixe', 'ligne', 'p15'], [1, 'art', 'Rempart', 'Rempart', 56, -126, 4, 'fixe', 'ligne', 'p15'],
      [1, 'gre', 'Grenadiers', 'Cour', -24, -86, 80, 'res', 'ligne', 'pr'], [1, 'inf', 'Garnison', 'Cour', 24, -86, 84, 'res', 'ligne', 'p15'], [1, 'inf', 'Garnison', 'Cour', 0, -100, 84, 'res', 'ligne', 'p15'],
    ],
    reserve: ['La Garde', 'La Garde monte à l’assaut !', [[0, 'gar', 'Garde', 'Élite', -14, 178, 90, 'att:0', 'ligne', 'frg', -14, 112], [0, 'gar', 'Garde', 'Élite', 18, 180, 90, 'att:0', 'ligne', 'frg', 18, 112]]],
    script: [[.2, 'Ce fort barre la route. Prenez-le avant 17 heures.'], [7, 'Touchez une batterie, puis un pan de mur.'], [18, 'Ou un régiment à pied, puis le mur, pour dresser les échelles.'], [60, 'La garnison répare ses brèches : n’attendez pas.'],
      [220, 'Une colonne de secours approche par le nord !', [[1, 'inf', 'Secours', 'Secours', -20, -196, 90, 'res', 'colonne', 'pr', -14, -94], [1, 'cav', 'Secours', 'Secours', 24, -196, 44, 'cav', 'ligne', 'prc', 16, -150]]]],
    qualite: [1.1, 1], rupture: [.28, .25], temps: 0, finTemps: '', perdTemps: 'La nuit vient et le fort tient toujours. Il faut lever le siège.',
    texte: ['Le drapeau tricolore flotte sur le fort.', 'Vos colonnes sont brisées au pied des murs.'],
    menu: [0, -10, 230], depart: [0, 10, 200],
  },
};

// ---------- Carte au hasard ----------
const ADVERSAIRES = [
  { camp: 'Prussiens', date: 'Campagne de Prusse, 1806', automne: true, accent: '#ffd98a', lieux: ['Altenau', 'Rehdorf', 'Grünfeld', 'Lindenau', 'Steinau', 'Waldau', 'Kirchau'],
    tenues: [{ inf: 'f6', art: 'f6', cav: 'f6c', cui: 'f6c', chs: 'ch6', gre: 'g6', gar: 'g6' }, { inf: 'pr', art: 'pr', cav: 'prc', cui: 'prc', chs: 'pch', gre: 'pr' }] },
  { camp: 'Prussiens', date: 'Campagne de Saxe, 1813', automne: false, accent: '#ffd98a', lieux: ['Altenau', 'Rehdorf', 'Grünfeld', 'Lindenau', 'Steinau', 'Waldau', 'Kirchau'],
    tenues: [{ inf: 'fr', art: 'fr', cav: 'frc', cui: 'frc', chs: 'fch', gre: 'frg2', gar: 'frg' }, { inf: 'p15', art: 'p15', cav: 'prc', cui: 'prc', chs: 'pch', gre: 'p15' }] },
  { camp: 'Anglais', date: 'Campagne de Belgique, 1815', automne: false, accent: '#ffb694', lieux: ['Montreval', 'Saint-Aubert', 'Grandpré', 'Bellecourt', 'Fontenelle', 'Marchais', 'Hautebise'],
    tenues: [{ inf: 'fr', art: 'fr', cav: 'frc', cui: 'frc', chs: 'fch', gre: 'frg2', gar: 'frg' }, { inf: 'uk', art: 'uk', cav: 'ukc', cui: 'ukc', chs: 'rif', gre: 'uk' }] },
];
// Une bataille inédite : un camp tient le village du centre, l'autre l'attaque. Même graine, même carte.
function hasard(graine = 1 + Math.random() * 1e9 | 0) {
  const r = alea(graine), e = (a, b) => a + r() * (b - a), n = (a, b) => Math.floor(e(a, b + 1)), pris = L => L.splice(n(0, L.length - 1), 1)[0];
  const A = ADVERSAIRES[n(0, 2)], lieux = [...A.lieux], tient = n(0, 1), vers = tient ? -1 : 1;
  // villages : centre, ouest, est, arrière nord, arrière sud
  const V = [[e(-28, 28), vers * e(6, 18), 8, 'v'], ...[-1, 1].map(s => { const k = ['v', 'v', 'ferme', 'hougoumont'][n(0, 3)]; return [s * e(74, 108), e(-20, 20), k === 'v' ? n(4, 6) : 0, k]; }), [e(-50, 50), e(-136, -120), 6, 'v'], [e(-50, 50), e(120, 136), 5, 'v']];
  const xn = V[3][0] + e(-25, 25), xs = V[4][0] + e(-25, 25), devant = ([x, z, , k]) => [x, z + (k === 'v' ? 0 : 20)]; // la route longe les fermes
  const routes = [[5, [xs + e(-40, 40), 330], [xs, 220], [xs, 176], devant(V[4]), devant(V[0]), devant(V[3]), [xn, -192], [xn, -236], [xn + e(-40, 40), -420]], [3.5, [-340, e(-60, 60)], devant(V[1]), devant(V[0]), devant(V[2]), [340, e(-60, 60)]]];
  // rivière derrière l'un des deux camps, hors du champ de bataille
  const eau = r() < .65 ? r() < .5 ? 198 : -214 : 0, ph = e(0, 6), lit = x => eau + 10 * Math.sin(x / 50 + ph);
  const ondes = [1, 2, 3].map(() => { const a = e(0, 6.3), l = e(40, 95); return [Math.cos(a) / l, Math.sin(a) / l, e(0, 6.3), e(1.5, 4)]; }), buttes = [1, 2, 3].map(() => [e(-140, 140), e(-130, 130), e(26, 48), e(4, 9)]);
  const relief = (x, z) => ondes.reduce((h, [a, b, p, k]) => h + k * Math.sin(x * a + z * b + p), 0) + buttes.reduce((h, [X, Z, q, k]) => h + k * Math.exp(-((x - X) ** 2 + (z - Z) ** 2) / q / q), 0) - (eau ? 7 * Math.exp(-(((z - lit(x)) / 18) ** 2)) : 0);
  const unites = [], poster = (s, k, nom, corps, x, z, role, ...but) => [s, k, nom, corps, x, z, k === 'art' ? n(4, 5) : k === 'cav' || k === 'cui' ? n(42, 50) : k === 'chs' ? n(72, 84) : n(86, 100), role, 'ligne', A.tenues[s][k], ...but];
  for (const s of [0, 1]) {
    const S = s ? -1 : 1, att = s !== tient, L = n(4, 5) + (att ? 1 : 0), z = att ? 58 : 42, bord = L * 17, x = i => V[0][0] * .5 + (i - (L - 1) / 2) * 34, role = () => att ? 'att:' + n(6, 40) : 'hold';
    for (let i = 0; i < L; i++) unites.push(poster(s, 'inf', `${i + 1}${i ? 'e' : 'er'} régiment`, '1re ligne', x(i), S * (z + e(-3, 3)), role()));
    unites.push(poster(s, 'chs', 'Chasseurs à pied', 'Élite', (r() < .5 ? -1 : 1) * (bord + 20), S * z, role()), poster(s, 'gre', 'Grenadiers', 'Élite', e(-12, 12), S * (z + 32), 'res'));
    for (const k of [-1, 1]) unites.push(poster(s, 'inf', 'Réserve', '2e ligne', k * 46, S * (z + 32), 'res'), poster(s, 'art', 'Batterie', 'Artillerie', k * e(24, 52), S * (z + 16), 'art'), poster(s, r() < .4 ? 'cui' : 'cav', 'Cavalerie', 'Cavalerie', k * (bord + 22), S * (z + 30), 'cav'));
  }
  const cote = n(0, 2), arrivee = [[-158, 'l’ouest'], [158, 'l’est'], [xn, 'le nord']][cote], secours = ['inf', 'inf', 'cav'].map((k, i) => { const u = poster(1, k, 'Renfort', 'Renfort', cote < 2 ? arrivee[0] : borne(xn + (i - 1) * 32, -150, 150), cote < 2 ? -70 - i * 26 : -184, k === 'cav' ? 'cav' : 'att:0'); u[8] = 'colonne'; return u; });
  const garde = ['gar', 'inf', 'inf'].map((k, i) => { const x = borne(xs + (i - 1) * 32, -150, 150); return poster(0, k, k === 'gar' ? 'Garde' : 'Renfort', 'Renfort', x, 174, 'att:0', x * .6, 104); });
  // bois et haies : ni sur les troupes, ni sur les villages, ni sur les routes
  const bois = [], chemins = routes.flatMap(([, ...P]) => courbe(P, 12)), loin = (L, x, z, d) => L.every(p => Math.hypot(p[0] - x, p[1] - z) > d);
  for (let i = 0; i < 400 && bois.length < 22; i++) { const x = e(-260, 260), z = e(-270, 230), q = Math.abs(x) < 160 && Math.abs(z) < 150 ? e(8, 20) : e(20, 40); if (loin(V, x, z, q * 1.25 + 18) && loin(chemins, x, z, q * 1.1) && loin(unites.map(u => [u[4], u[5]]), x, z, q * 1.25 + 12) && loin(bois, x, z, q * 1.4) && !(eau && Math.abs(z - lit(x)) < q + 10)) bois.push([x, z, q, Math.min(90, q * q / 11 + 6 | 0)]); }
  const haies = [1, 2, 3, 4].map(() => { const x = e(-130, 130), z = e(-32, 32); return [x, z, x + e(-30, 30), z + e(-12, 12)]; }).filter(([x, z, X, Z]) => loin(V, (x + X) / 2, (z + Z) / 2, 34));
  const noms = V.map(() => pris(lieux)), but = noms[0];
  return {
    graine, nom: but, sur: 'Carte au hasard', date: A.date, camps: ['Français', A.camp], h0: 600, h1: 1020, duree: 330, automne: A.automne, accent: A.accent, relief, routes, bois, haies, villages: V,
    ...(eau && { riviere: [13, ...[-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(i => [i * 50, lit(i * 50)])], pont: eau > 0 ? ondule(xs, lit(xs)) : ondule(xn, lit(xn)) }),
    objectifs: V.map(([x, z], i) => [noms[i], x, z, i ? 15 : 17, [tient, tient, 1 - tient, 1, 0][i]]), unites,
    reserve: ['Renfort', 'Des renforts arrivent par la route du sud.', garde],
    script: [[.2, tient ? `Prenez ${but} avant 17 heures.` : `Tenez ${but} jusqu’à 17 heures.`], [7, 'Touchez un régiment, puis le sol ou un ennemi.'], [n(70, 130), `Des renforts ennemis arrivent par ${arrivee[1]} !`, secours]],
    qualite: [1, 1], rupture: [.2, .2], temps: 1, finTemps: `Le jour baisse et ${but} est à nous.`, perdTemps: `Le jour baisse et ${but} est aux mains de l’ennemi.`,
    texte: ['L’armée ennemie est rompue et se retire.', 'L’armée se débande. Il faut battre en retraite.'],
    menu: [0, -10, 250], depart: [0, 12, 200],
  };
}
