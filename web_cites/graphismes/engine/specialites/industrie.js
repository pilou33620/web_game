// Spécialités de la famille « industrie » (quartiers modernes : industrie). Mode d'emploi : LISEZMOI.md.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';

// La base devient une zone industrielle générale (les usines spécialisées sont les spécialités) ; sans bâtiment principal,
// pour qu'il ne vienne pas se poser dans les secteurs dessinés par une spécialité. Chaque moitié de couronne garde usine, ateliers et vieille usine.
baseModerne('industrie', { c: '-', r: ['m:usine', 'e:industriel', 'industrie:usine', 'm:usine', 'e:industriel', 'industrie:usine'] });

/** Repère local d'un secteur : x le long de la façade, z vers le carrefour ; → { x, y, z, ry } pour m.body. */
const repere = s => { const t = s.a + Math.PI, c = Math.cos(t), n = Math.sin(t); return (lx, lz, y = OUTILS.Y0, dry = 0) => ({ x: s.x + lx * c + lz * n, y, z: s.z - lx * n + lz * c, ry: t + dry }); };
const ORANGE = 0xf08a24, ACIER = 0xb9bcc4, SOMBRE = 0x4a4654;

/** Un bras robot articulé (pied, épaule, bras, avant-bras, pince), qui pivote d'un côté à l'autre. */
function bras(m, O, p, ph, s = 1) {
  const geo = O.geoDe(g => {
    g.cyl(0.009, 0.011, 0.008, 8, SOMBRE); g.box(0.012, 0.01, 0.012, ORANGE, { y: 0.008 });
    g.seg([0, 0.016, 0], [0, 0.042, 0.012], 0.0035, ORANGE); g.ball(0.005, SOMBRE, { y: 0.042, z: 0.012 });
    g.seg([0, 0.042, 0.012], [0, 0.034, 0.036], 0.0028, ORANGE); g.box(0.008, 0.008, 0.006, SOMBRE, { y: 0.028, z: 0.038 });
  }).scale(s, s, s);
  m.parts.push({ id: 'rob' + m.parts.length, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => o.makeRotationY(p.ry + Math.sin(t * 1.3 + ph) * 0.9).setPosition(p.x, p.y, p.z) });
}
/** Une pièce qui avance en boucle de a à b (convoyeur, chariot automatique) ; ph : décalage (0 à 1). */
function navette(m, geo, a, b, v, ph) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
  m.parts.push({ id: 'nav' + m.parts.length, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => { const k = (t * v / L + ph) % 1; return o.makeRotationY(ry).setPosition(a.x + (b.x - a.x) * k, a.y, a.z + (b.z - a.z) * k); } });
}
/** Un chariot automatique (AGV) : plateau orange, gyrophare, une caisse dessus. */
const agv = O => O.geoDe(g => { g.box(0.016, 0.005, 0.024, ORANGE); g.box(0.012, 0.01, 0.012, 0xc8a070, { y: 0.005 }); g.box(0.003, 0.003, 0.003, 0x40c0ff, { y: 0.005, z: 0.01 }); });

// ── Composants électroniques : salle blanche, cartes électroniques, laboratoire de R&D (modèles de models.js)
specialite('industrie', 'electronique', {
  nom: 'Composants électroniques',
  r: ['m:composants', 'm:cartes', 'm:labo'],
});

// ── Assemblage robotisé : usine automatisée, ligne d'assemblage à bras robots sous portique, entrepôt automatique et ses chariots
specialite('industrie', 'robotique', {
  nom: 'Assemblage robotisé',
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    const [s0, s1, s2] = O.secteurs(k).map(repere), B = m.body;
    // l'usine automatisée : grande halle blanche à bandeau bleu, toiture solaire, baie vitrée sur la cour, un bras qui charge les palettes
    B.box(0.27, 0.075, 0.18, 0xf2f4f6, s0(0, -0.03)); B.box(0.274, 0.012, 0.184, 0x2f7fd0, s0(0, -0.03, O.Y0 + 0.055));
    B.box(0.274, 0.006, 0.184, 0xd8dce2, s0(0, -0.03, O.Y0 + 0.075));
    for (let i = 0; i < 4; i++) B.box(0.055, 0.004, 0.15, 0x2a4cb0, s0(-0.1 + i * 0.066, -0.03, O.Y0 + 0.079, 0));
    m.win.box(0.2, 0.03, 0.004, 0xd8f4ff, s0(-0.02, 0.061, O.Y0 + 0.014)); m.win.box(0.274, 0.01, 0.184, 0xfff0c8, s0(0, -0.03, O.Y0 + 0.04)); // (bandeau éclairé tout autour, la nuit)
    m.neon.box(0.03, 0.03, 0.004, 0x40c0ff, s0(0.105, 0.062, O.Y0 + 0.02)); // l'enseigne
    B.box(0.12, 0.003, 0.05, 0xc8ccd2, s0(0, 0.09)); for (let i = 0; i < 3; i++) B.box(0.024, 0.014, 0.024, 0xc8a070, s0(-0.04 + i * 0.03, 0.1, O.Y0 + 0.003)); // palettes
    bras(m, O, s0(0.06, 0.1), rng() * 6, 1.8);
    // la ligne d'assemblage : convoyeur sous un portique jaune, bras robots de part et d'autre, carrosseries qui défilent
    B.box(0.3, 0.004, 0.16, 0xc8ccd2, s1(0, 0));
    B.box(0.28, 0.012, 0.03, 0x3d3a44, s1(0, 0, O.Y0 + 0.004)); for (let i = 0; i < 6; i++) B.box(0.004, 0.012, 0.03, ACIER, s1(-0.13 + i * 0.052, 0));
    for (const lx of [-0.14, 0, 0.14]) for (const lz of [-0.07, 0.07]) B.box(0.006, 0.1, 0.006, 0xf2c94c, s1(lx, lz));
    for (const lz of [-0.07, 0.07]) B.box(0.3, 0.008, 0.008, 0xf2c94c, s1(0, lz, O.Y0 + 0.1));
    for (const lx of [-0.14, 0, 0.14]) B.box(0.008, 0.008, 0.15, 0xf2c94c, s1(lx, 0, O.Y0 + 0.1));
    for (const lz of [-0.07, 0.07]) m.neon.box(0.27, 0.004, 0.006, 0xfff0c8, s1(0, lz, O.Y0 + 0.093)); // rampes d'éclairage sous le portique
    [-0.09, -0.03, 0.03, 0.09].forEach((lx, i) => { const p = s1(lx, i % 2 ? 0.04 : -0.04); bras(m, O, { ...p, ry: p.ry + (i % 2 ? Math.PI : 0) }, i * 1.7, 1.8); }); // (assez grands pour se voir de loin)
    const debut = s1(-0.14, 0, O.Y0 + 0.016), fin = s1(0.14, 0, O.Y0 + 0.016);
    for (let i = 0; i < 4; i++) navette(m, O.geoDe(g => { g.box(0.018, 0.01, 0.03, [0xd8433a, 0xf2f0ea, 0x3a6fd8, 0x2f3446][i]); g.box(0.014, 0.008, 0.016, 0x9fdcea, { y: 0.01 }); }), debut, fin, 0.02, i / 4);
    // l'entrepôt automatique : haute boîte nervurée, quais, chariots automatiques qui font la navette
    B.box(0.12, 0.17, 0.18, 0xc9ced6, s2(-0.06, -0.03)); B.box(0.124, 0.014, 0.184, 0x2f7fd0, s2(-0.06, -0.03, O.Y0 + 0.15));
    for (let i = 0; i < 5; i++) B.box(0.124, 0.17, 0.006, 0xb0b6c0, s2(-0.06, -0.11 + i * 0.04));
    B.box(0.12, 0.05, 0.13, 0xeef0f2, s2(0.08, -0.05)); for (let i = 0; i < 3; i++) B.box(0.025, 0.035, 0.004, 0x6a6f78, s2(0.045 + i * 0.035, 0.016));
    m.neon.box(0.004, 0.004, 0.004, 0xff3b3b, s2(-0.06, -0.03, O.Y0 + 0.17));
    m.win.box(0.128, 0.01, 0.188, 0xfff0c8, s2(-0.06, -0.03, O.Y0 + 0.12)); m.win.box(0.124, 0.01, 0.134, 0xfff0c8, s2(0.08, -0.05, O.Y0 + 0.037)); // fenêtres éclairées (entrepôt, bureaux)
    B.box(0.26, 0.003, 0.06, 0xc8ccd2, s2(0, 0.08));
    for (let i = 0; i < 3; i++) { const lz = 0.08 + (i % 2 ? 0.016 : -0.016); navette(m, agv(O).scale(1.8, 1.8, 1.8), s2(-0.12, lz, O.Y0 + 0.003), s2(0.12, lz, O.Y0 + 0.003), 0.025, i / 3); } // (deux voies : ils sont grands)
  },
});

// ── Pôle chimique : complexe chimique, raffinerie, parc de sphères de gaz dans sa cuvette avec sa torchère
specialite('industrie', 'chimie', {
  nom: 'Pôle chimique',
  r: ['m:chimie', 'm:raffinerie', '-'],
  dessin(m, rng, k, niveau, O) {
    const s = repere(O.secteurs(k)[2]), B = m.body;
    B.box(0.28, 0.004, 0.2, 0xb8b2a6, s(0, -0.01)); // la cuvette de rétention, son muret
    for (const [w, d, lx, lz] of [[0.28, 0.008, 0, -0.11], [0.28, 0.008, 0, 0.09], [0.008, 0.2, -0.14, -0.01], [0.008, 0.2, 0.14, -0.01]]) B.box(w, 0.014, d, 0xd8d4cc, s(lx, lz));
    [[-0.08, -0.05], [0.02, -0.05], [-0.03, 0.04]].forEach(([lx, lz], i) => { // sphères de stockage sur pieds, ceinture de couleur, escalier
      const c = s(lx, lz), r = 0.034;
      for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283; B.box(0.004, 0.04, 0.004, ACIER, { x: c.x + Math.sin(a) * r * 0.85, y: O.Y0, z: c.z + Math.cos(a) * r * 0.85 }); }
      B.ball(r, 0xf4f2ee, { x: c.x, y: O.Y0 + 0.04 + r * 0.6, z: c.z }, 2);
      B.cyl(r * 1.01, r * 1.01, 0.006, 16, i === 2 ? 0x3fb7a8 : 0xff8a3d, { x: c.x, y: O.Y0 + 0.04 + r * 0.5, z: c.z });
    });
    B.pipe([[s(-0.08, -0.05).x, O.Y0 + 0.03, s(-0.08, -0.05).z], [s(0.1, -0.05).x, O.Y0 + 0.03, s(0.1, -0.05).z], [s(0.1, 0.04).x, O.Y0 + 0.03, s(0.1, 0.04).z]], 0.004, 0xd8a03a);
    const f = s(0.1, 0.04); B.cyl(0.004, 0.007, 0.22, 6, SOMBRE, { ...f }); // la torchère
    for (let i = 1; i < 4; i++) B.cyl(0.008, 0.008, 0.004, 6, 0xd8433a, { ...f, y: O.Y0 + i * 0.055 });
    m.neon.cone(0.008, 0.026, 6, 0xffa040, { ...f, y: O.Y0 + 0.22 });
    m.emitters.push({ x: f.x, y: O.Y0 + 0.25, z: f.z, type: 'dark_q', rate: 1.2 });
    const p = s(-0.11, 0.08); B.box(0.026, 0.026, 0.004, 0xf2c94c, { ...p, y: O.Y0 + 0.014, rz: 0 }); B.box(0.004, 0.014, 0.004, SOMBRE, p); // panneau « danger »
  },
});

// ── Agroalimentaire et chai : rangs de vigne, chai de pierre à cuves inox et barriques, conserverie à silos et camions frigorifiques
specialite('industrie', 'chai', {
  nom: 'Agroalimentaire et chai',
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    const [s0, s1, s2] = O.secteurs(k).map(repere), B = m.body;
    // la vigne : des rangs de ceps palissés (haies basses, terre entre les rangs), piquets aux bouts, un chemin enherbé
    B.box(0.3, 0.003, 0.24, 0x9a8458, s0(0, -0.01));
    for (let r = 0; r < 8; r++) { const lz = -0.115 + r * 0.03;
      B.box(0.26, 0.014, 0.011, r % 2 ? 0x4e7a2e : 0x5e8a34, s0(0, lz, O.Y0 + 0.006));
      for (let lx = -0.12; lx <= 0.12; lx += 0.04) B.ball(0.008, 0x6a9a3a, s0(lx + (rng() - 0.5) * 0.01, lz, O.Y0 + 0.02)); // (les touffes de feuilles)
      for (const lx of [-0.135, 0.135]) B.box(0.003, 0.026, 0.003, 0x6a5a4a, s0(lx, lz));
    }
    B.box(0.3, 0.004, 0.024, 0x7fa83c, s0(0, 0.125));
    O.arbre(m, s0(0.15, 0.12).x, s0(0.15, 0.12).z, 'moderne', rng, 1.1);
    // le chai : long bâtiment de pierre blonde à toit de tuiles, porte cochère, barriques devant, cuves inox derrière
    B.box(0.2, 0.06, 0.1, 0xe6d8b8, s1(-0.02, -0.02)); B.roof(0.21, 0.11, 0.04, 0xb5523a, s1(-0.02, -0.02, O.Y0 + 0.06));
    B.box(0.09, 0.05, 0.08, 0xdccca8, s1(0.11, 0.03)); B.roof(0.08, 0.09, 0.035, 0xa8483a, s1(0.11, 0.03, O.Y0 + 0.05, Math.PI / 2));
    B.box(0.03, 0.035, 0.004, 0x6a4a32, s1(-0.02, 0.031)); for (const lz of [0.031, -0.071]) m.win.box(0.12, 0.012, 0.004, 0xffe2a8, s1(-0.02, lz, O.Y0 + 0.04));
    m.win.box(0.092, 0.01, 0.082, 0xffe2a8, s1(0.11, 0.03, O.Y0 + 0.025)); // (fenêtres éclairées des deux côtés)
    for (let i = 0; i < 5; i++) { const p = s1(-0.1 + i * 0.022, 0.06, O.Y0 + 0.008); B.cyl(0.009, 0.009, 0.02, 8, 0x8a5a32, { x: p.x, y: p.y, z: p.z, ry: p.ry + Math.PI / 2, rz: Math.PI / 2 }); } // (couchées côte à côte)
    for (let i = 0; i < 4; i++) { const p = s1(-0.09 + i * 0.04, -0.1); B.cyl(0.014, 0.014, 0.06, 10, 0xdfe3e8, p); B.cone(0.014, 0.012, 10, 0xc8ccd2, { ...p, y: O.Y0 + 0.06 }); }
    // la conserverie : halle blanche à bandeau rouge, silos à grain et leur tour d'élévation, convoyeur incliné, camions frigorifiques à quai
    B.box(0.18, 0.06, 0.13, 0xf4f2ee, s2(0.04, -0.01)); B.box(0.184, 0.01, 0.134, 0xd8433a, s2(0.04, -0.01, O.Y0 + 0.044)); // (sous l'acrotère : le toit reste blanc)
    for (let i = 0; i < 3; i++) B.box(0.03, 0.035, 0.004, 0x6a6f78, s2(-0.01 + i * 0.045, 0.057));
    m.win.box(0.184, 0.01, 0.134, 0xfff0c8, s2(0.04, -0.01, O.Y0 + 0.03));
    for (let i = 0; i < 3; i++) { const p = s2(-0.11, -0.09 + i * 0.045); B.cyl(0.02, 0.02, 0.13, 12, 0xd8d8d0, p); B.cone(0.021, 0.02, 12, 0xbfc2c4, { ...p, y: O.Y0 + 0.13 }); B.cyl(0.0205, 0.0205, 0.004, 12, 0xd8433a, { ...p, y: O.Y0 + 0.1 }); }
    B.box(0.022, 0.18, 0.022, 0xbfc2c4, s2(-0.11, 0.05)); const a = s2(-0.11, 0.05, O.Y0 + 0.17), b = s2(-0.04, 0.0, O.Y0 + 0.06);
    B.seg([a.x, a.y, a.z], [b.x, b.y, b.z], 0.004, ACIER);
    for (let i = 0; i < 2; i++) { const p = s2(0.0 + i * 0.07, 0.1, O.Y0 + 0.003); O.incruster(m, { body: O.taille(O.camion(0xf4f6f8), O.MOB) }, p.x, p.z, 1, p.ry, p.y); } // (à quai, cabine vers la rue)
  },
});
