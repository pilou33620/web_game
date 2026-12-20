// ─────────────────────────────────────────────────────────────────────────────
//  centres_villes.js — Les 13 centres-villes emblématiques (12 villes de
//  monuments.js + Brest). Composition signature inspirée des aperçus du jeu :
//    • Bordure hexagonale dorée/ocre (0xd8b25a) + dallage pierre/béton
//    • Square central vert avec fontaine turquoise (0x5cd4e6), allées & 4 arbres
//    • Couronne dense de tours modernes blanches & verre à toits végétalisés
//    • 1 ou 2 monuments iconiques détaillés, posés dans les secteurs avant
// ─────────────────────────────────────────────────────────────────────────────

export function createCentresVilles(kit) {
  const { THREE, PAL, makeBuilder, hexBase, makeRng } = kit;

  // Hauteur de la dalle intérieure créée par b.hexRim(0xd8b25a, PAL.concrete)
  const PY = 0.024;
  const GOLD_RIM = 0xd8b25a;
  const FOUNTAIN_WATER = 0x5cd4e6;
  const PIERRE = 0xebe1c8;
  const PIERRE_WARM = 0xe4d4b4;
  const BLANC = 0xf4f1ea;
  const ARDOISE = 0x56606c;
  const ZINC = 0x8a96a2;
  const OR = 0xe2b84a;
  const BRONZE = 0x765a40;
  const BRONZE_DARK = 0x54402e;
  const BOIS = 0x6a4a32;
  const VERRE_TOWER = 0x7ba3c2;
  const VERRE_LIGHT = 0x99bdd6;
  const GLASS_BAND = 0x8cb2ce;
  const SEDUM = 0x6fa842;
  const SEDUM_ALT = 0x86bc52;

  // ── Enveloppe standard d'une tuile hexagonale ──────────────────────────────
  function wrap(name, soilCol, buildFn, seed = 1, opts = {}) {
    const group = new THREE.Group();
    group.name = name;
    if (opts.includeBase !== false) {
      group.add(hexBase(soilCol, opts.cliffHeight ?? 0.22, opts.baseOpts));
    }
    const b = makeBuilder();
    const rng = makeRng(seed);
    buildFn(b, rng, opts);
    group.add(b.build(`${name}_geo`));
    return group;
  }

  // ── Contexte local (translation, rotation Y, échelle) pour un monument ─────
  // Facilite la pose précise des détails sans erreur de trigonométrie ni flottement.
  function makeLocal(b, ox, oy, oz, ry = 0, scale = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const pt = (lx, ly, lz) => [
      ox + (lx * cs + lz * sn) * scale,
      oy + ly * scale,
      oz + (-lx * sn + lz * cs) * scale,
    ];
    const xf = (o = {}) => {
      const [wx, wy, wz] = pt(o.x ?? 0, o.y ?? 0, o.z ?? 0);
      return {
        ...o,
        x: wx,
        y: wy,
        z: wz,
        ry: (o.ry ?? 0) + ry,
      };
    };
    const api = {
      pt,
      box(w, h, d, col, o = {}, matKey = 'solid') {
        b.box(w * scale, h * scale, d * scale, col, xf(o), matKey);
        return api;
      },
      cyl(rT, rB, h, seg, col, o = {}, matKey = 'solid') {
        b.cyl(rT * scale, rB * scale, h * scale, seg, col, xf(o), matKey);
        return api;
      },
      cone(r, h, seg, col, o = {}, matKey = 'solid') {
        b.cone(r * scale, h * scale, seg, col, xf(o), matKey);
        return api;
      },
      ball(r, col, o = {}, matKey = 'solid') {
        b.ball(r * scale, col, xf(o), matKey);
        return api;
      },
      torus(r, tube, rSeg, tSeg, col, o = {}, matKey = 'solid') {
        b.torus(r * scale, tube * scale, rSeg, tSeg, col, xf(o), matKey);
        return api;
      },
      gable(w, h, d, col, o = {}, matKey = 'solid') {
        b.gable(w * scale, h * scale, d * scale, col, xf(o), matKey);
        return api;
      },
      rod(ax, ay, az, bx, by, bz, rBot, rTop, col, o = {}, matKey = 'solid') {
        const [x0, y0, z0] = pt(ax, ay, az);
        const [x1, y1, z1] = pt(bx, by, bz);
        b.rod(x0, y0, z0, x1, y1, z1, rBot * scale, rTop * scale, col, o, matKey);
        return api;
      },
      windows(w, h, d, cols, rows, o = {}, winCol = PAL.windowCool, matKey = 'solid') {
        b.windows(w * scale, h * scale, d * scale, cols, rows, xf(o), winCol, matKey);
        return api;
      },
      // Sous-helpers architecturaux locaux
      mansart(w, d, y, x = 0, z = 0, col = ARDOISE, lry = 0, h = 0.045) {
        api.box(w, h * 0.62, d, col, { x, y, z, ry: lry });
        api.gable(w * 0.96, h * 0.72, d * 0.72, col, { x, y: y + h * 0.6, z, ry: lry });
        return api;
      },
      hipRoof(w, d, h, y, x = 0, z = 0, col = ARDOISE, lry = 0) {
        // Toit à 4 pentes stylisé (tronc de pyramide + crête)
        api.box(w, h * 0.3, d, col, { x, y, z, ry: lry });
        api.gable(w * 0.92, h * 0.78, d * 0.88, col, { x, y: y + h * 0.28, z, ry: lry });
        return api;
      },
      miniTree(x, z, s = 1, col = PAL.grassPark, y = 0) {
        api.cyl(0.008 * s, 0.012 * s, 0.062 * s, 5, PAL.bark, { x, y, z });
        api.ball(0.044 * s, col, { x, y: y + 0.088 * s, z, detail: 1 }, 'foliage');
        return api;
      },
      miniPalm(x, z, h = 0.22, y = 0) {
        api.rod(x, y, z, x + 0.025, y + h, z + 0.01, 0.011, 0.007, 0x8a6a48);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          api.box(0.018, 0.005, 0.1, 0x529a42, {
            x: x + 0.025 + Math.sin(a) * 0.045,
            y: y + h - 0.008,
            z: z + 0.01 + Math.cos(a) * 0.045,
            ry: a,
            rx: 0.45,
            centerY: true,
          }, 'doubleSide');
        }
        return api;
      },
      colRow(x0, x1, z, y, h, n, col = BLANC, r = 0.01) {
        for (let i = 0; i < n; i++) {
          const cx = n === 1 ? (x0 + x1) * 0.5 : x0 + ((x1 - x0) * i) / (n - 1);
          api.cyl(r * 0.9, r, h, 7, col, { x: cx, y, z });
        }
        return api;
      },
      colombage(x, z, w, h, d, wallCol, beamCol, roofCol, lry = 0, y = 0, flowers = false) {
        const csL = Math.cos(lry), snL = Math.sin(lry);
        const oL = (dx, dz) => ({ x: x + dx * csL + dz * snL, z: z - dx * snL + dz * csL });
        api.box(w, h, d, wallCol, { x, y, z, ry: lry });
        // Toit pentu en bâtière
        api.gable(w + 0.022, h * 0.72, d + 0.024, roofCol, { x, y: y + h, z, ry: lry });
        // Pans de bois verticaux et horizontaux sur ±Z
        for (const s of [-1, 1]) {
          for (const f of [-0.42, -0.14, 0.14, 0.42]) {
            api.box(0.009, h, 0.005, beamCol, { ...oL(f * w, s * (d * 0.5 + 0.002)), y, ry: lry });
          }
          for (const fy of [0.34, 0.68, 0.96]) {
            api.box(w + 0.002, 0.009, 0.005, beamCol, { ...oL(0, s * (d * 0.5 + 0.002)), y: y + h * fy, ry: lry });
          }
          // Diagonales caractéristiques
          const pA = oL(-0.42 * w, s * (d * 0.5 + 0.003));
          const pB = oL(-0.14 * w, s * (d * 0.5 + 0.003));
          api.rod(pA.x, y + h * 0.34, pA.z, pB.x, y + h * 0.68, pB.z, 0.004, 0.004, beamCol);
          const pC = oL(0.42 * w, s * (d * 0.5 + 0.003));
          const pD = oL(0.14 * w, s * (d * 0.5 + 0.003));
          api.rod(pC.x, y + h * 0.34, pC.z, pD.x, y + h * 0.68, pD.z, 0.004, 0.004, beamCol);
          // Fenêtres
          for (const fx of [-0.28, 0.28]) {
            api.box(w * 0.16, h * 0.18, 0.006, 0x9cb4c8, { ...oL(fx * w, s * (d * 0.5 + 0.004)), y: y + h * 0.46, ry: lry });
            if (flowers) {
              api.box(w * 0.17, 0.012, 0.014, 0xd84638, { ...oL(fx * w, s * (d * 0.5 + 0.01)), y: y + h * 0.42, ry: lry });
            }
          }
        }
        return api;
      },
      gothicSpire(x, z, w, hTower, hSpire, stoneCol, spireCol = stoneCol, y = 0) {
        api.box(w, hTower, w, stoneCol, { x, y, z });
        // Corniche et contreforts
        api.box(w * 1.1, 0.014, w * 1.1, stoneCol, { x, y: y + hTower - 0.01, z });
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          api.cone(w * 0.13, w * 0.55, 4, stoneCol, {
            x: x + sx * w * 0.42, y: y + hTower, z: z + sz * w * 0.42, ry: Math.PI / 4,
          });
        }
        // Flèche octogonale élancée + croix/épi
        api.cone(w * 0.41, hSpire, 8, spireCol, { x, y: y + hTower, z });
        api.cyl(0.003, 0.004, 0.04, 4, spireCol, { x, y: y + hTower + hSpire - 0.005, z });
        // Baies gothiques sombres
        for (const sz of [1, -1]) {
          api.box(w * 0.28, hTower * 0.3, 0.006, 0x3b3c46, {
            x, y: y + hTower * 0.52, z: z + sz * (w * 0.5 + 0.002),
          });
        }
        return api;
      },
    };
    return api;
  }

  // ── Base signature centre-ville : bordure dorée, dallage, square central ────
  function buildPlazaAndSquare(b, plazaTint = 0xd6d2c8) {
    // Bordure hexagonale dorée/ocre signature
    b.hexRim(GOLD_RIM, PAL.concrete);
    // Dalle fine de parvis en pierre claire
    b.cyl(0.84, 0.84, 0.004, 6, plazaTint, { y: PY });
    const topY = PY + 0.004;

    // Allées radiales sobres vers le square central
    b.box(0.11, 0.004, 1.38, 0xe4dfd3, { x: 0, y: topY, z: 0 });
    b.box(1.36, 0.004, 0.11, 0xe4dfd3, { x: 0, y: topY, z: 0 });

    // Anneau piéton central octogonal
    b.cyl(0.24, 0.245, 0.005, 8, 0xe8e2d6, { y: topY });

    // Square vert central arrondi (carré chanfreiné / octogone)
    b.cyl(0.19, 0.195, 0.009, 8, 0xe6dfd0, { y: topY + 0.002 });
    b.cyl(0.172, 0.176, 0.011, 8, 0x72ad44, { y: topY + 0.003 });
    b.cyl(0.145, 0.145, 0.004, 8, 0x86c052, { y: topY + 0.014 });

    // Mini allées en croix sur la pelouse
    const lawnY = topY + 0.014;
    b.box(0.036, 0.005, 0.31, 0xeae4d6, { x: 0, y: lawnY, z: 0 });
    b.box(0.31, 0.005, 0.036, 0xeae4d6, { x: 0, y: lawnY, z: 0 });

    // Fontaine turquoise centrale (0x5cd4e6)
    b.cyl(0.068, 0.074, 0.022, 12, 0xf2ede2, { y: lawnY });
    b.cyl(0.056, 0.056, 0.014, 12, FOUNTAIN_WATER, { y: lawnY + 0.012 }, 'water');
    b.cyl(0.012, 0.018, 0.048, 8, 0xf6f2e8, { y: lawnY + 0.012 });
    b.ball(0.013, 0x8de6f2, { y: lawnY + 0.066, detail: 1 }, 'water');

    // 4 petits arbres aux coins du square
    const tr = 0.105;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      b.cyl(0.006, 0.009, 0.042, 5, PAL.bark, { x: sx * tr, y: lawnY, z: sz * tr });
      b.ball(0.031, (sx * sz > 0) ? 0x629936 : 0x76b042, { x: sx * tr, y: lawnY + 0.058, z: sz * tr, detail: 0 }, 'foliage');
    }

    // Petits lampadaires sobres à l'entrée avant du square
    for (const sx of [-1, 1]) {
      b.cyl(0.004, 0.006, 0.09, 5, PAL.wallSlate, { x: sx * 0.09, y: topY, z: 0.25 }, 'metal');
      b.ball(0.009, 0xf7df9a, { x: sx * 0.09, y: topY + 0.096, z: 0.25, detail: 0 }, 'neonGold');
    }

    return topY;
  }

  // ── Tours modernes blanches & verre (style centre__ville_paris.webp) ───────
  function heroWhiteTower(b, x, z, w, d, h, ry, y = PY, o = {}) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const wall = o.wall ?? 0xf3f1ee;
    const bandCol = o.bandCol ?? GLASS_BAND;
    const trimCol = o.trimCol ?? 0xe4ddd0;

    // Socle discret au rez-de-chaussée
    b.box(w + 0.012, 0.055, d + 0.012, trimCol, { x, y, z, ry });
    // Fût principal blanc
    b.box(w, h, d, wall, { x, y, z, ry });
    // Pilastres verticaux d'angle pour un rendu net en lumière rasante
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const p = loc(sx * w * 0.46, sz * d * 0.46);
      b.box(0.022, h + 0.012, 0.022, 0xfaf9f7, { x: p.x, y, z: p.z, ry });
    }
    // Bandeaux vitrés horizontaux réguliers
    const floors = Math.max(4, Math.round(h / 0.075));
    for (let f = 1; f < floors; f++) {
      const fy = y + 0.04 + (f / floors) * (h - 0.06);
      b.box(w + 0.006, 0.032, d + 0.006, bandCol, { x, y: fy, z, ry, centerY: true });
      b.box(w + 0.01, 0.009, d + 0.01, 0xf5f2ec, { x, y: fy - 0.02, z, ry, centerY: true });
    }
    // Corniche supérieure + étage technique en retrait
    b.box(w + 0.014, 0.018, d + 0.014, 0xf8f6f2, { x, y: y + h, z, ry });
    const hCap = h * 0.14;
    const wCap = w * 0.66, dCap = d * 0.66;
    b.box(wCap, hCap, dCap, 0xeae8e4, { x, y: y + h + 0.014, z, ry });
    b.box(wCap + 0.01, 0.012, dCap + 0.01, 0xf8f6f2, { x, y: y + h + 0.014 + hCap, z, ry });

    // Détail de toit : petit panneau solaire ou bloc HVAC + antenne balise rouge
    const topY = y + h + 0.026 + hCap;
    if (o.solar) {
      b.box(wCap * 0.6, 0.008, dCap * 0.45, PAL.solarBlue, { x, y: topY + 0.012, z, ry, rx: 0.25, centerY: true }, 'metal');
    } else {
      const pAc = loc(-wCap * 0.16, -dCap * 0.12);
      b.box(wCap * 0.36, 0.024, dCap * 0.32, 0xd4d7dc, { x: pAc.x, y: topY, z: pAc.z, ry });
    }
    if (o.antenna !== false) {
      const pAn = loc(wCap * 0.18, dCap * 0.15);
      b.cyl(0.003, 0.006, 0.095, 5, PAL.indSteel, { x: pAn.x, y: topY, z: pAn.z }, 'metal');
      b.ball(0.008, PAL.neonRed, { x: pAn.x, y: topY + 0.1, z: pAn.z, detail: 0 }, 'neonRed');
    }
  }

  function glassMidTower(b, x, z, w, d, h, ry, y = PY, o = {}) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const glassCol = o.glassCol ?? VERRE_TOWER;
    const frameCol = o.frameCol ?? 0xf2f4f7;

    // Noyau vitré bleu-gris propre
    b.box(w, h, d, glassCol, { x, y, z, ry });
    // Dalles d'étages blanches horizontales caractéristiques
    const floors = Math.max(4, Math.round(h / 0.056));
    for (let f = 0; f <= floors; f++) {
      const fy = y + (f / floors) * h;
      b.box(w + 0.01, 0.01, d + 0.01, frameCol, { x, y: fy, z, ry });
    }
    // Fins meneaux verticaux sur les 4 faces
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.46, 0.46]) {
        const p = loc(sx * w, sz * d);
        b.box(0.012, h + 0.01, 0.012, frameCol, { x: p.x, y, z: p.z, ry });
      }
    }
    // Toit plat végétalisé (sédum vert) ou petite boîte HVAC
    const topY = y + h + 0.01;
    if (o.greenRoof !== false) {
      b.box(w * 0.84, 0.012, d * 0.84, SEDUM, { x, y: topY, z, ry });
      const pM = loc(w * 0.14, -d * 0.1);
      b.box(w * 0.34, 0.016, d * 0.32, SEDUM_ALT, { x: pM.x, y: topY + 0.002, z: pM.z, ry });
      const pAc = loc(-w * 0.18, d * 0.14);
      b.box(w * 0.24, 0.02, d * 0.24, 0xd8dbe0, { x: pAc.x, y: topY, z: pAc.z, ry });
    } else {
      b.box(w * 0.86, 0.008, d * 0.86, 0xd4d7dc, { x, y: topY, z, ry });
      b.box(w * 0.34, 0.03, d * 0.3, 0xe8eaee, { x, y: topY + 0.006, z, ry });
    }
  }

  /**
   * Couronne de gratte-ciels modernes autour du square central.
   * Pour les villes à 2 monuments : 4 secteurs occupés (arc arrière & flancs).
   * Pour Nice (1 monument) : 5 secteurs occupés (inclut les flancs avant).
   */
  function buildSkyscraperRing(b, rng, y, opts = {}) {
    const wall = opts.wall ?? 0xf3f1ee;
    const bandCol = opts.bandCol ?? GLASS_BAND;
    const trimCol = opts.trimCol ?? 0xe4ddd0;
    const glassA = opts.glassA ?? VERRE_TOWER;
    const glassB = opts.glassB ?? VERRE_LIGHT;
    const hScale = opts.hScale ?? 1;

    // 4 grandes tours blanches en demi-cercle autour de la place centrale
    const heroSpecs = [
      { x: -0.45, z: -0.2, w: 0.185, d: 0.185, h: 0.68, ry: 0.38, solar: false },
      { x: -0.19, z: -0.45, w: 0.19, d: 0.185, h: 0.82, ry: 0.18, solar: true },
      { x: 0.19, z: -0.45, w: 0.185, d: 0.185, h: 0.77, ry: -0.18, solar: false },
      { x: 0.45, z: -0.2, w: 0.185, d: 0.18, h: 0.66, ry: -0.38, solar: true },
    ];
    heroSpecs.forEach((s, i) => {
      heroWhiteTower(b, s.x, s.z, s.w, s.d, (s.h + rng.range(-0.04, 0.04)) * hScale, s.ry, y, {
        wall,
        bandCol,
        trimCol,
        solar: s.solar,
        antenna: i % 2 === 1 || opts.allAntennas,
      });
    });

    // Couronne extérieure de tours vitrées bleu-gris à toits végétalisés
    const midSpecs = [
      { x: -0.62, z: -0.02, w: 0.14, d: 0.15, h: 0.39, ry: 0.08, g: true },
      { x: -0.56, z: -0.33, w: 0.145, d: 0.145, h: 0.46, ry: 0.48, g: true },
      { x: -0.35, z: -0.53, w: 0.145, d: 0.14, h: 0.5, ry: 0.34, g: true },
      { x: 0.0, z: -0.64, w: 0.165, d: 0.135, h: 0.55, ry: 0.0, g: false },
      { x: 0.35, z: -0.53, w: 0.145, d: 0.14, h: 0.48, ry: -0.34, g: true },
      { x: 0.56, z: -0.33, w: 0.145, d: 0.145, h: 0.43, ry: -0.48, g: true },
      { x: 0.62, z: -0.02, w: 0.14, d: 0.15, h: 0.37, ry: -0.08, g: true },
    ];
    midSpecs.forEach((s, i) => {
      glassMidTower(b, s.x, s.z, s.w, s.d, (s.h + rng.range(-0.03, 0.03)) * hScale, s.ry, y, {
        glassCol: i % 2 === 0 ? glassA : glassB,
        greenRoof: s.g,
      });
    });

    // Nice : 5e secteur occupé (ailes latérales avant encadrant la Promenade)
    if (opts.fiveSectors) {
      glassMidTower(b, -0.57, 0.17, 0.145, 0.145, 0.45 * hScale, 0.16, y, {
        glassCol: glassB,
        greenRoof: true,
      });
      glassMidTower(b, 0.57, 0.17, 0.145, 0.145, 0.42 * hScale, -0.16, y, {
        glassCol: glassA,
        greenRoof: true,
      });
      heroWhiteTower(b, -0.44, 0.05, 0.145, 0.14, 0.52 * hScale, 0.25, y, {
        wall,
        bandCol,
        trimCol,
        solar: true,
        antenna: false,
      });
      heroWhiteTower(b, 0.44, 0.05, 0.145, 0.14, 0.49 * hScale, -0.25, y, {
        wall,
        bandCol,
        trimCol,
        solar: false,
        antenna: true,
      });
    }
  }

  // Enveloppe complète pour une ville à 2 monuments (secteurs avant gauche & droit)
  function buildCity2(id, soilCol, landmarkLeft, landmarkRight, seed, opts, ringOpts = {}) {
    return wrap(id, soilCol, (b, rng) => {
      const topY = buildPlazaAndSquare(b, ringOpts.plazaTint);
      buildSkyscraperRing(b, rng, topY, ringOpts);
      // Secteur avant-gauche (ouvert vers la caméra & le square central)
      const L = makeLocal(b, -0.355, topY, 0.265, ringOpts.leftRy ?? 0.34, ringOpts.leftScale ?? 0.94);
      landmarkLeft(L);
      // Secteur avant-droit
      const R = makeLocal(b, 0.355, topY, 0.265, ringOpts.rightRy ?? -0.34, ringOpts.rightScale ?? 0.94);
      landmarkRight(R);
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  1. PARIS — Tour Eiffel + Arc de Triomphe & Place de l'Étoile
  // ═══════════════════════════════════════════════════════════════════════════
  function lmTourEiffel(m) {
    // Parvis Champ-de-Mars
    m.cyl(0.24, 0.25, 0.008, 16, 0xd4cab0, { y: 0 });
    m.box(0.32, 0.004, 0.12, 0x82b250, { x: 0, y: 0.008, z: 0.12 });
    const y0 = 0.008;
    const FER = 0x765e46, FER_D = 0x5c4835;

    // 4 socles en pierre au sol
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [sx, sz] of corners) {
      m.box(0.056, 0.022, 0.056, 0xd0c6b2, { x: sx * 0.135, y: y0, z: sz * 0.135 });
    }
    const yBase = y0 + 0.02;
    const r0 = 0.135, r1 = 0.078, r2 = 0.042, r3 = 0.014;
    const y1 = 0.24, y2 = 0.48, y3 = 0.78;

    // 4 piliers en treillis métallique (2 niveaux + flèche)
    for (const [sx, sz] of corners) {
      // Niveau 1 : 4 arêtes par pilier + croisillons
      const spread = 0.018;
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        m.rod(
          sx * r0 + dx * spread, yBase, sz * r0 + dz * spread,
          sx * r1 + dx * 0.01, y1, sz * r1 + dz * 0.01,
          0.007, 0.0055, FER, {}, 'metal',
        );
      }
      // Croisillons de la base au 1er étage
      m.rod(sx * r0, yBase + 0.04, sz * r0, sx * r1, y1 - 0.03, sz * r1, 0.005, 0.004, FER_D, {}, 'metal');
      // Niveau 2 (1er → 2e étage)
      m.rod(sx * r1 + 0.006, y1, sz * r1, sx * r2 + 0.004, y2, sz * r2, 0.0065, 0.005, FER, {}, 'metal');
      m.rod(sx * r1 - 0.006, y1, sz * r1, sx * r2 - 0.004, y2, sz * r2, 0.0065, 0.005, FER, {}, 'metal');
      // Niveau 3 (2e → sommet)
      m.rod(sx * r2, y2, sz * r2, sx * r3, y3, sz * r3, 0.006, 0.004, FER, {}, 'metal');
    }

    // Croisillons en X sur les 4 faces (niveaux 1, 2 et 3)
    const facePairs = [
      [[1, 1], [-1, 1]],
      [[1, -1], [-1, -1]],
      [[1, 1], [1, -1]],
      [[-1, 1], [-1, -1]],
    ];
    for (const [[ax, az], [bx, bz]] of facePairs) {
      // Arche inférieure en 3 segments courbes
      const aPts = [
        [ax * r0, yBase + 0.055, az * r0],
        [(ax * 0.65 + bx * 0.35) * 0.125, yBase + 0.135, (az * 0.65 + bz * 0.35) * 0.125],
        [(ax * 0.35 + bx * 0.65) * 0.125, yBase + 0.135, (az * 0.35 + bz * 0.65) * 0.125],
        [bx * r0, yBase + 0.055, bz * r0],
      ];
      for (let i = 0; i < 3; i++) {
        m.rod(...aPts[i], ...aPts[i + 1], 0.0055, 0.0055, FER_D, {}, 'metal');
      }
      // X-bracing niveau 2
      m.rod(ax * r1, y1 + 0.02, az * r1, bx * r2, y2 - 0.02, bz * r2, 0.0038, 0.0038, FER_D, {}, 'metal');
      m.rod(bx * r1, y1 + 0.02, bz * r1, ax * r2, y2 - 0.02, az * r2, 0.0038, 0.0038, FER_D, {}, 'metal');
      // Ceinture intermédiaire niveau 3
      for (const t of [0.35, 0.7]) {
        const rr = r2 + (r3 - r2) * t;
        const yy = y2 + (y3 - y2) * t;
        m.rod(ax * rr, yy, az * rr, bx * rr, yy, bz * rr, 0.0035, 0.0035, FER_D, {}, 'metal');
      }
    }

    // 1er étage
    m.box(0.19, 0.022, 0.19, FER, { y: y1 }, 'metal');
    m.box(0.205, 0.008, 0.205, 0x8f765b, { y: y1 + 0.018 }, 'metal');
    // 2e étage
    m.box(0.115, 0.02, 0.115, FER, { y: y2 }, 'metal');
    m.box(0.125, 0.008, 0.125, 0x8f765b, { y: y2 + 0.016 }, 'metal');
    // 3e étage / plateforme sommet
    m.box(0.052, 0.026, 0.052, FER, { y: y3 }, 'metal');
    m.box(0.058, 0.01, 0.058, 0xffd27a, { y: y3 + 0.016 }, 'neonGold');
    m.cone(0.024, 0.05, 8, FER_D, { y: y3 + 0.024 }, 'metal');
    // Antenne / flèche sommitale
    m.cyl(0.003, 0.006, 0.21, 6, 0xd8dce2, { y: y3 + 0.06 }, 'metal');
    m.ball(0.009, 0xffd27a, { y: y3 + 0.27, detail: 0 }, 'neonGold');
  }

  function lmArcEtoile(m) {
    // Anneau routier de l'Étoile
    m.cyl(0.255, 0.26, 0.006, 24, 0x5c5e64, { y: 0 });
    m.cyl(0.18, 0.182, 0.009, 24, 0xdcd5c5, { y: 0 });
    // 12 avenues rayonnantes courtes (restent dans la dalle)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      m.box(0.014, 0.005, 0.075, 0x5c5e64, { x: Math.sin(a) * 0.23, y: 0.001, z: Math.cos(a) * 0.23, ry: a });
    }
    const y0 = 0.009;
    const S = 0xeee4cc, SD = 0xd6cab0;
    // Socles et 2 piles massives
    for (const s of [-1, 1]) {
      m.box(0.086, 0.022, 0.132, SD, { x: s * 0.088, y: y0 });
      m.box(0.076, 0.18, 0.12, S, { x: s * 0.088, y: y0 + 0.022 });
      // Bas-reliefs discrets
      m.box(0.042, 0.07, 0.008, 0xe0d3b6, { x: s * 0.088, y: y0 + 0.06, z: 0.062 });
      m.box(0.042, 0.07, 0.008, 0xe0d3b6, { x: s * 0.088, y: y0 + 0.06, z: -0.062 });
    }
    // Bandeau voûté (linteau + demi-arche)
    m.box(0.252, 0.068, 0.12, S, { y: y0 + 0.19 });
    // Corniche saillante
    m.box(0.272, 0.016, 0.14, 0xf6eee0, { y: y0 + 0.232 });
    // Attique supérieur + parapet
    m.box(0.254, 0.042, 0.124, S, { y: y0 + 0.248 });
    m.box(0.264, 0.01, 0.132, SD, { y: y0 + 0.288 });
    // Voûte intérieure (cylindre transverse au sommet de l'ouverture)
    m.cyl(0.052, 0.052, 0.118, 12, SD, { y: y0 + 0.186, rx: Math.PI / 2, centerY: true });
    // Dalle & flamme du Soldat inconnu
    m.box(0.04, 0.006, 0.04, 0x808088, { y: y0 });
    m.cone(0.01, 0.024, 6, 0xffaa38, { y: y0 + 0.006 }, 'neonOrange');
    m.ball(0.008, 0xffd26a, { y: y0 + 0.014, detail: 0 }, 'neonGold');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  2. MARSEILLE — Notre-Dame-de-la-Garde + Vieux-Port & Ombrière
  // ═══════════════════════════════════════════════════════════════════════════
  function lmNotreDameGarde(m) {
    // Rocher calcaire en terrasses
    m.cyl(0.22, 0.265, 0.08, 7, 0xa89d8a, { y: 0 });
    m.cyl(0.175, 0.21, 0.09, 7, 0xbab09c, { y: 0.075 });
    m.cyl(0.14, 0.165, 0.07, 7, 0xcac0ac, { y: 0.16 });
    const y0 = 0.225;
    // Parvis clair
    m.cyl(0.148, 0.155, 0.016, 8, 0xe4dac6, { y: y0 });
    const yB = y0 + 0.016;
    const STRIPE = 0x7a8d80;

    // Nef rayée néo-byzantine (crème & pierre grise/verte)
    for (let i = 0; i < 6; i++) {
      m.box(0.18, 0.019, 0.11, i % 2 ? STRIPE : BLANC, { y: yB + i * 0.019, z: -0.028 });
    }
    // Abside & coupole verte
    m.ball(0.045, 0x6f8b7d, { y: yB + 0.115, z: -0.042, sy: 0.82, detail: 1 });
    m.cone(0.012, 0.032, 6, OR, { y: yB + 0.15, z: -0.042 }, 'metal');
    // Petits transepts latéraux
    m.box(0.22, 0.072, 0.056, BLANC, { y: yB, z: -0.025 });
    m.gable(0.23, 0.028, 0.062, 0x8a998e, { y: yB + 0.072, z: -0.025 });

    // Clocher rayé carré
    for (let i = 0; i < 9; i++) {
      m.box(0.076, 0.024, 0.076, i % 2 ? STRIPE : BLANC, { y: yB + i * 0.024, z: 0.062 });
    }
    const yTop = yB + 9 * 0.024;
    // Beffroi supérieur & corniche
    m.box(0.068, 0.058, 0.068, BLANC, { y: yTop, z: 0.062 });
    m.box(0.08, 0.012, 0.08, 0xe8e2d6, { y: yTop + 0.056, z: 0.062 });
    // Piédestal octogonal & Bonne Mère dorée
    m.cyl(0.022, 0.03, 0.048, 8, BLANC, { y: yTop + 0.066, z: 0.062 });
    m.cyl(0.014, 0.02, 0.052, 8, OR, { y: yTop + 0.114, z: 0.062 }, 'metal');
    m.ball(0.015, OR, { y: yTop + 0.172, z: 0.062, detail: 1 }, 'metal');
  }

  function lmVieuxPort(m) {
    // Quais en pierre calcaire claire
    m.box(0.48, 0.014, 0.42, 0xdcd2be, { y: 0 });
    // Bassin turquoise
    m.box(0.41, 0.009, 0.3, 0x2d8fb8, { y: 0.011, z: -0.03 }, 'water');
    // Ombrière miroir (canopée métallique sur 4 fins poteaux)
    m.box(0.18, 0.008, 0.09, 0xd8dfe6, { x: 0, y: 0.096, z: 0.155 }, 'metal');
    for (const [px, pz] of [[-0.075, 0.125], [0.075, 0.125], [-0.075, 0.185], [0.075, 0.185]]) {
      m.cyl(0.004, 0.004, 0.086, 5, 0xc2c8ce, { x: px, y: 0.012, z: pz }, 'metal');
    }
    // 6 petits voiliers amarrés
    const boats = [
      [-0.14, -0.1, BLANC], [-0.05, -0.11, 0x2c5f9a], [0.05, -0.1, BLANC],
      [-0.11, 0.03, 0x2c5f9a], [0.0, 0.02, BLANC], [0.11, 0.02, 0xc94a3d],
    ];
    for (const [bx, bz, col] of boats) {
      m.box(0.022, 0.012, 0.066, col, { x: bx, y: 0.018, z: bz });
      m.cyl(0.002, 0.0025, 0.095, 4, 0xe4e0d8, { x: bx, y: 0.026, z: bz }, 'metal');
      m.cone(0.014, 0.058, 3, BLANC, { x: bx + 0.006, y: 0.044, z: bz + 0.008 }, 'doubleSide');
    }
    // Tours des forts Saint-Jean & Saint-Nicolas encadrant l'entrée
    for (const s of [-1, 1]) {
      m.box(0.058, 0.082, 0.058, 0xcfa878, { x: s * 0.215, y: 0.012, z: -0.175 });
      m.cyl(0.032, 0.036, 0.044, 8, 0xd8b484, { x: s * 0.215, y: 0.092, z: -0.175 });
      m.cone(0.034, 0.026, 8, 0xb87a4e, { x: s * 0.215, y: 0.136, z: -0.175 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  3. LYON — Basilique de Fourvière + Tour Part-Dieu (« le Crayon »)
  // ═══════════════════════════════════════════════════════════════════════════
  function lmFourviere(m) {
    // Colline verte en terrasses + mur de soutènement
    m.cyl(0.24, 0.27, 0.065, 8, 0x6f9e4a, { y: 0 });
    m.cyl(0.19, 0.225, 0.055, 8, 0x82b25a, { y: 0.062 });
    m.cyl(0.175, 0.18, 0.012, 8, 0xe4dccb, { y: 0.114 });
    const y0 = 0.126;

    // Nef blanche de la basilique
    m.box(0.22, 0.125, 0.12, BLANC, { y: y0, z: 0 });
    m.gable(0.228, 0.045, 0.128, 0x9aa2aa, { y: y0 + 0.125, z: 0 });
    m.windows(0.22, 0.125, 0.12, 4, 2, { y: y0, z: 0 }, 0x8ba2bc);
    // Fronton d'entrée à colonnes
    m.colRow(-0.056, 0.056, 0.072, y0, 0.088, 4, 0xfaf7f2, 0.007);
    m.box(0.145, 0.02, 0.028, BLANC, { y: y0 + 0.088, z: 0.066 });

    // 4 tours octogonales d'angle couronnées de créneaux
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tx = sx * 0.122, tz = sz * 0.064;
      m.cyl(0.026, 0.029, 0.19, 8, BLANC, { x: tx, y: y0, z: tz });
      m.cyl(0.03, 0.028, 0.016, 8, 0xe8e2d6, { x: tx, y: y0 + 0.188, z: tz });
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2);
        m.box(0.009, 0.018, 0.009, BLANC, {
          x: tx + Math.sin(a) * 0.022, y: y0 + 0.204, z: tz + Math.cos(a) * 0.022,
        });
      }
    }
    // Petite chapelle + Vierge dorée
    m.cone(0.022, 0.05, 6, 0x8a929a, { x: 0, y: y0 + 0.165, z: -0.02 });
    m.cyl(0.004, 0.005, 0.05, 5, OR, { x: 0, y: y0 + 0.21, z: -0.02 }, 'metal');
    m.ball(0.011, OR, { x: 0, y: y0 + 0.264, z: -0.02, detail: 0 }, 'metal');
    // Arbres sur les pentes
    m.miniTree(-0.18, 0.12, 0.65, 0x5f8f3c, 0.06);
    m.miniTree(0.18, 0.11, 0.65, 0x70a246, 0.06);
  }

  function lmPartDieu(m) {
    // Dalle parvis
    m.cyl(0.24, 0.245, 0.008, 12, 0xd8d4cc, { y: 0 });
    const y0 = 0.008;
    // Centre commercial moderne au pied
    m.box(0.28, 0.075, 0.15, 0xe4e0d8, { x: 0.04, y: y0, z: 0.115 });
    m.box(0.29, 0.014, 0.16, 0xc8ccd2, { x: 0.04, y: y0 + 0.075, z: 0.115 });
    m.windows(0.28, 0.075, 0.15, 5, 1, { x: 0.04, y: y0, z: 0.115 }, 0x86aec9, 'glass');

    // Tour « le Crayon » : fût ocre-chaud cylindrique/facetté
    const hShaft = 0.64;
    m.cyl(0.074, 0.086, hShaft, 12, 0xc49268, { x: -0.02, y: y0, z: -0.02 });
    // Anneaux vitrés réguliers
    for (let i = 0; i < 10; i++) {
      const fy = y0 + 0.05 + i * 0.058;
      const rr = 0.086 + (0.074 - 0.086) * (i / 10) + 0.002;
      m.cyl(rr, rr, 0.024, 12, 0x8eb0c8, { x: -0.02, y: fy, z: -0.02 }, 'metal');
    }
    // Couronne pyramidale terracotta emblématique
    m.cyl(0.08, 0.076, 0.022, 12, 0xe2d8c8, { x: -0.02, y: y0 + hShaft, z: -0.02 });
    m.cone(0.074, 0.17, 4, 0xa8483a, { x: -0.02, y: y0 + hShaft + 0.022, z: -0.02, ry: Math.PI / 4 });
    // Flèche fine au sommet
    m.cyl(0.003, 0.005, 0.08, 5, 0xd8dce2, { x: -0.02, y: y0 + hShaft + 0.185, z: -0.02 }, 'metal');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  4. TOULOUSE — Capitole & croix occitane + Fusée Ariane
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCapitole(m) {
    // Place rose-ocre du Capitole
    m.cyl(0.245, 0.25, 0.008, 12, 0xdcbca4, { y: 0 });
    const y0 = 0.008;
    const BRIQUE = 0xd38268;
    // Grande façade en brique rose
    m.box(0.45, 0.14, 0.12, BRIQUE, { y: y0, z: -0.085 });
    m.box(0.46, 0.018, 0.13, 0x8a8f96, { y: y0 + 0.14, z: -0.085 });
    m.windows(0.45, 0.14, 0.12, 8, 2, { y: y0, z: -0.085 }, 0x9fb8cc);

    // Avant-corps blanc central + 8 colonnes classiques
    m.box(0.18, 0.155, 0.135, BLANC, { y: y0, z: -0.078 });
    m.colRow(-0.072, 0.072, -0.006, y0, 0.128, 8, 0xf7f1e6, 0.0065);
    m.box(0.19, 0.022, 0.032, BLANC, { y: y0 + 0.128, z: -0.008 });
    // Fronton central sculpté
    m.gable(0.14, 0.044, 0.046, BLANC, { y: y0 + 0.15, z: -0.016 });
    m.box(0.085, 0.01, 0.008, 0xffe0a0, { y: y0 + 0.088, z: -0.002 }, 'neonGold');

    // Croix occitane dorée posée sur la place
    const cz = 0.115;
    m.box(0.17, 0.004, 0.022, OR, { y: y0, z: cz }, 'metal');
    m.box(0.022, 0.004, 0.17, OR, { y: y0, z: cz }, 'metal');
    m.torus(0.082, 0.007, 6, 16, OR, { y: y0 + 0.004, z: cz, rx: Math.PI / 2 }, 'metal');
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      m.ball(0.008, OR, { x: Math.sin(a) * 0.095, y: y0 + 0.006, z: cz + Math.cos(a) * 0.095, detail: 0 }, 'metal');
    }
  }

  function lmAriane(m) {
    // Pelouse circulaire Cité de l'espace
    m.cyl(0.24, 0.245, 0.008, 20, 0x82b452, { y: 0 });
    const y0 = 0.008;
    // Aire béton de lancement
    m.box(0.19, 0.026, 0.11, 0x6a6e78, { y: y0, z: -0.03 });
    const yPad = y0 + 0.026;
    // Fusée Ariane 5 : étage principal blanc + bande bleue + coiffe
    m.cyl(0.032, 0.032, 0.46, 12, BLANC, { x: 0, y: yPad, z: -0.03 });
    m.cyl(0.0335, 0.0335, 0.026, 12, 0x2a5f9a, { x: 0, y: yPad + 0.28, z: -0.03 });
    m.cyl(0.0335, 0.0335, 0.018, 12, 0xc94a3d, { x: 0, y: yPad + 0.32, z: -0.03 });
    m.cone(0.033, 0.11, 12, BLANC, { x: 0, y: yPad + 0.46, z: -0.03 });
    // Tuyère
    m.cone(0.018, 0.024, 8, 0x3b3e48, { x: 0, y: yPad - 0.002, z: -0.03 }, 'metal');
    // 2 boosters latéraux reliés au corps principal
    for (const s of [-1, 1]) {
      m.cyl(0.017, 0.017, 0.31, 10, 0xe8e4dc, { x: s * 0.056, y: yPad, z: -0.03 });
      m.cone(0.017, 0.055, 10, 0xe8e4dc, { x: s * 0.056, y: yPad + 0.31, z: -0.03 });
      m.rod(s * 0.028, yPad + 0.12, -0.03, s * 0.056, yPad + 0.12, -0.03, 0.006, 0.006, 0x6a6e78, {}, 'metal');
      m.rod(s * 0.028, yPad + 0.27, -0.03, s * 0.056, yPad + 0.27, -0.03, 0.006, 0.006, 0x6a6e78, {}, 'metal');
    }
    // Hall d'exposition + dôme planétarium
    m.box(0.16, 0.068, 0.095, 0xeef2f6, { x: 0.115, y: y0, z: 0.12 });
    m.windows(0.16, 0.068, 0.095, 3, 1, { x: 0.115, y: y0, z: 0.12 }, 0x8db2cc, 'glass');
    m.cyl(0.058, 0.062, 0.026, 12, 0xd8dde2, { x: -0.11, y: y0, z: 0.115 });
    m.ball(0.058, 0xe4ecf2, { x: -0.11, y: y0 + 0.028, z: 0.115, sy: 0.85, detail: 1 }, 'metal');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  5. NICE — Promenade des Anglais & Hôtel Negresco (1 monument, 5 secteurs)
  // ═══════════════════════════════════════════════════════════════════════════
  function lmNegresco(m) {
    // Promenade grise, plage dorée & fin liseré turquoise le long du bord avant
    m.box(0.72, 0.007, 0.135, 0x6b6f75, { x: 0, y: 0, z: 0.09 });
    m.box(0.62, 0.005, 0.115, 0xe4cc98, { x: 0, y: 0, z: 0.21 });
    m.box(0.48, 0.006, 0.072, 0x3fa8c8, { x: 0, y: 0.001, z: 0.298 }, 'water');

    // Hôtel Negresco : façade Belle Époque + ailes + célèbre dôme rose
    const y0 = 0.008;
    m.box(0.46, 0.175, 0.17, BLANC, { x: 0, y: y0, z: -0.075 });
    m.box(0.47, 0.016, 0.18, 0xf6eee0, { x: 0, y: y0 + 0.172, z: -0.075 });
    m.windows(0.46, 0.175, 0.17, 7, 3, { x: 0, y: y0, z: -0.075 }, 0x8ba8c4);
    // Toits d'ailes ardoise / rose
    for (const s of [-1, 1]) {
      m.mansart(0.16, 0.16, y0 + 0.184, s * 0.155, -0.075, ARDOISE, 0, 0.042);
      m.box(0.14, 0.014, 0.155, 0xe4909a, { x: s * 0.155, y: y0 + 0.21, z: -0.075 });
    }
    // Rotonde centrale & coupole rose iconique
    m.cyl(0.068, 0.072, 0.068, 14, BLANC, { x: 0, y: y0 + 0.182, z: -0.055 });
    m.ball(0.07, 0xe4909a, { x: 0, y: y0 + 0.252, z: -0.055, sy: 0.88, detail: 1 });
    m.cyl(0.014, 0.018, 0.025, 8, OR, { x: 0, y: y0 + 0.308, z: -0.055 }, 'metal');
    m.cone(0.012, 0.042, 6, 0x5c9678, { x: 0, y: y0 + 0.33, z: -0.055 });
    // Marquise lumineuse d'entrée
    m.box(0.16, 0.014, 0.04, 0xe4909a, { x: 0, y: y0 + 0.055, z: 0.022 });

    // Palmiers & célèbres chaises bleues sur la Promenade des Anglais
    for (let i = 0; i < 7; i++) {
      const px = -0.32 + i * 0.106;
      m.miniPalm(px, 0.11, 0.16 + (i % 2) * 0.03, 0.007);
      if (i < 6) {
        m.box(0.018, 0.014, 0.02, 0x2b7fd0, { x: px + 0.053, y: 0.007, z: 0.13 });
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  6. NANTES — Château des ducs de Bretagne + Grand Éléphant
  // ═══════════════════════════════════════════════════════════════════════════
  function lmChateauDucs(m) {
    // Pelouse périphérique + douves turquoise
    m.box(0.46, 0.006, 0.44, 0x7fae5a, { y: 0 });
    m.box(0.4, 0.008, 0.38, 0x4b94ad, { y: 0.005 }, 'water');
    const y0 = 0.01;
    const P = 0xebe4d4, w = 0.27;
    // Remparts en pierre blanche
    for (const [x, z, ww, dd] of [
      [0, -w / 2, w, 0.028], [0, w / 2, w, 0.028],
      [-w / 2, 0, 0.028, w], [w / 2, 0, 0.028, w],
    ]) {
      m.box(ww, 0.088, dd, P, { x, y: y0, z });
      m.box(ww + 0.006, 0.01, dd + 0.006, 0xd8d0be, { x, y: y0 + 0.086, z });
    }
    // 4 grosses tours rondes aux angles + mâchicoulis
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      m.cyl(0.036, 0.044, 0.125, 10, P, { x: sx * w / 2, y: y0, z: sz * w / 2 });
      m.cyl(0.04, 0.038, 0.018, 10, 0xd4cbb8, { x: sx * w / 2, y: y0 + 0.12, z: sz * w / 2 });
      m.cone(0.038, 0.052, 10, ARDOISE, { x: sx * w / 2, y: y0 + 0.136, z: sz * w / 2 });
    }
    // Cour intérieure + Grand Logis au toit d'ardoise
    m.box(0.24, 0.012, 0.24, 0xddd4c2, { y: y0 });
    m.box(0.175, 0.105, 0.095, BLANC, { x: 0.015, y: y0 + 0.012, z: -0.055 });
    m.windows(0.175, 0.105, 0.095, 4, 2, { x: 0.015, y: y0 + 0.012, z: -0.055 }, 0x8ba2bc);
    m.gable(0.185, 0.068, 0.102, ARDOISE, { x: 0.015, y: y0 + 0.117, z: -0.055 });
    // Lucarnes blanches en façade
    for (const lx of [-0.035, 0.015, 0.065]) {
      m.cone(0.01, 0.038, 4, BLANC, { x: lx, y: y0 + 0.128, z: -0.012, ry: Math.PI / 4 });
    }
    // Pont d'entrée enjambant les douves
    m.box(0.068, 0.014, 0.11, 0xc8b89a, { x: 0, y: y0 + 0.008, z: 0.175 });
  }

  function lmElephant(m) {
    // Esplanade des Machines de l'Île + rails métalliques
    m.cyl(0.23, 0.238, 0.008, 12, 0xc8c2b6, { y: 0 });
    const y0 = 0.008;
    for (const rz of [-0.045, 0.045]) {
      m.box(0.36, 0.005, 0.008, 0x767c84, { x: 0, y: y0, z: rz }, 'metal');
    }
    const WOOD = 0x9c7f5c, BRONZE_M = 0x5c4c3e;
    // 4 pattes articulées posées fermement sur la dalle
    for (const [sx, sz] of [[-0.085, 0.052], [0.075, 0.052], [-0.085, -0.052], [0.075, -0.052]]) {
      m.cyl(0.025, 0.029, 0.135, 8, WOOD, { x: sx, y: y0, z: sz });
      m.cyl(0.032, 0.032, 0.014, 8, BRONZE_M, { x: sx, y: y0, z: sz }, 'metal');
      m.cyl(0.027, 0.027, 0.016, 8, BRONZE_M, { x: sx, y: y0 + 0.068, z: sz }, 'metal');
    }
    // Corps mécanique bois & sangles bronze
    m.ball(0.105, WOOD, { x: -0.01, y: y0 + 0.175, z: 0, sx: 1.25, sy: 0.88, detail: 1 });
    for (const bx of [-0.06, 0.0, 0.05]) {
      m.torus(0.088, 0.006, 5, 14, BRONZE_M, { x: bx, y: y0 + 0.175, z: 0, ry: Math.PI / 2 }, 'metal');
    }
    // Tête, oreilles éventail & défenses
    m.ball(0.062, WOOD, { x: 0.145, y: y0 + 0.215, z: 0, sx: 0.92, detail: 1 });
    for (const s of [-1, 1]) {
      m.box(0.012, 0.095, 0.072, BRONZE_M, { x: 0.125, y: y0 + 0.17, z: s * 0.066, ry: s * 0.35 }, 'metal');
      m.rod(0.18, y0 + 0.185, s * 0.028, 0.235, y0 + 0.17, s * 0.042, 0.009, 0.003, 0xf2ece0);
    }
    // Trompe courbée segmentée
    const tPts = [
      [0.19, y0 + 0.21, 0], [0.228, y0 + 0.165, 0],
      [0.24, y0 + 0.105, 0], [0.255, y0 + 0.055, 0],
    ];
    for (let i = 0; i < tPts.length - 1; i++) {
      m.rod(...tPts[i], ...tPts[i + 1], 0.014 - i * 0.002, 0.012 - i * 0.002, BRONZE_M, {}, 'metal');
    }
    // Nacelle passagers (howdah) + auvent terracotta
    const yH = y0 + 0.258;
    m.box(0.125, 0.016, 0.1, 0xddd4c2, { x: -0.015, y: yH });
    for (const [px, pz] of [[-0.068, -0.04], [0.038, -0.04], [-0.068, 0.04], [0.038, 0.04]]) {
      m.cyl(0.004, 0.004, 0.056, 4, BOIS, { x: px, y: yH + 0.014, z: pz });
    }
    m.box(0.138, 0.012, 0.112, 0xb84a38, { x: -0.015, y: yH + 0.068 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  7. MONTPELLIER — Opéra Comédie & Trois Grâces + Peyrou & Aqueduc
  // ═══════════════════════════════════════════════════════════════════════════
  function lmComedie(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xe8dcc4, { y: 0 });
    const y0 = 0.008;
    // Opéra Comédie classique
    m.box(0.32, 0.155, 0.18, 0xf0e4cc, { y: y0, z: -0.08 });
    m.windows(0.32, 0.155, 0.18, 5, 2, { y: y0, z: -0.08 }, 0x8ea6bc);
    // Péristyle 6 colonnes + fronton
    m.box(0.24, 0.025, 0.04, 0xebe0c8, { y: y0, z: 0.02 });
    m.colRow(-0.095, 0.095, 0.022, y0 + 0.024, 0.105, 6, 0xf8f2e6, 0.007);
    m.box(0.245, 0.028, 0.04, 0xf0e4cc, { y: y0 + 0.128, z: 0.02 });
    // Toit de zinc + 2 groupes sculptés dorés
    m.box(0.335, 0.032, 0.195, ZINC, { y: y0 + 0.156, z: -0.08 });
    m.gable(0.31, 0.04, 0.17, 0x76828e, { y: y0 + 0.186, z: -0.08 });
    for (const s of [-1, 1]) {
      m.box(0.026, 0.028, 0.026, OR, { x: s * 0.12, y: y0 + 0.184, z: 0.01 }, 'metal');
    }

    // Fontaine des Trois Grâces
    m.cyl(0.056, 0.062, 0.02, 12, 0xd8ccb4, { y: y0, z: 0.135 });
    m.cyl(0.046, 0.046, 0.008, 12, FOUNTAIN_WATER, { y: y0 + 0.016, z: 0.135 }, 'water');
    m.cyl(0.018, 0.024, 0.022, 8, 0xefe8d8, { y: y0 + 0.018, z: 0.135 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      m.cyl(0.006, 0.009, 0.048, 6, 0xf6f2ea, {
        x: Math.sin(a) * 0.012, y: y0 + 0.038, z: 0.135 + Math.cos(a) * 0.012,
      });
    }
    m.miniTree(-0.16, 0.13, 0.65, 0x6fa442, y0);
    m.miniTree(0.16, 0.13, 0.65, 0x6fa442, y0);
  }

  function lmPeyrou(m) {
    // Promenade surélevée en pierre chaude
    m.box(0.38, 0.026, 0.34, 0xcfc4a8, { y: 0, z: 0.02 });
    const y0 = 0.026;
    const P = 0xeee4cc;
    // Château d'eau hexagonal corinthien
    m.cyl(0.09, 0.098, 0.018, 6, P, { y: y0, z: 0.03 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      m.cyl(0.007, 0.008, 0.11, 7, 0xf7f0e0, {
        x: Math.sin(a) * 0.072, y: y0 + 0.018, z: 0.03 + Math.cos(a) * 0.072,
      });
    }
    m.cyl(0.094, 0.094, 0.024, 6, P, { y: y0 + 0.128, z: 0.03 });
    m.cyl(0.046, 0.082, 0.036, 6, 0xe4d8bc, { y: y0 + 0.152, z: 0.03 });
    m.cone(0.022, 0.032, 6, P, { y: y0 + 0.186, z: 0.03 });

    // Aqueduc Saint-Clément : rangée d'arches en pierre au fond
    const zAq = -0.17;
    for (let i = 0; i < 6; i++) {
      const px = -0.2 + i * 0.08;
      m.box(0.02, 0.165, 0.036, P, { x: px, y: 0, z: zAq });
      if (i < 5) {
        m.box(0.082, 0.028, 0.036, P, { x: px + 0.04, y: 0.145, z: zAq });
      }
    }
    // Arbres alignés sur la promenade
    for (const s of [-1, 1]) {
      m.miniTree(s * 0.14, 0.02, 0.58, 0x6ea040, y0);
      m.miniTree(s * 0.14, 0.12, 0.58, 0x7ab048, y0);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  8. STRASBOURG — Cathédrale de grès rose + Petite France
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleStras(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xd8cab8, { y: 0 });
    const y0 = 0.008;
    const G = 0xc67c6e, GD = 0xa86458;
    // Façade principale en grès rose
    m.box(0.22, 0.28, 0.13, G, { y: y0, z: 0.05 });
    // 3 portails gothiques
    for (const px of [-0.062, 0, 0.062]) {
      m.box(0.038, 0.088, 0.01, 0x5c424a, { x: px, y: y0, z: 0.116 });
    }
    // Grande rosace centrale
    m.cyl(0.042, 0.042, 0.01, 16, 0x6f4a68, { y: y0 + 0.19, z: 0.116, rx: Math.PI / 2, centerY: true });
    m.cyl(0.022, 0.022, 0.012, 12, 0xe8b468, { y: y0 + 0.19, z: 0.118, rx: Math.PI / 2, centerY: true });

    // Tour nord + flèche unique monumentale (la tour sud reste plate !)
    m.gothicSpire(-0.072, 0.05, 0.074, 0.17, 0.3, G, GD, y0 + 0.275);
    // Tour sud plate caractéristique
    m.box(0.074, 0.09, 0.074, G, { x: 0.072, y: y0 + 0.275, z: 0.05 });
    m.box(0.08, 0.012, 0.08, GD, { x: 0.072, y: y0 + 0.362, z: 0.05 });

    // Nef en grès rose + toit pentu
    m.box(0.15, 0.175, 0.27, G, { y: y0, z: -0.11 });
    m.gable(0.28, 0.085, 0.16, 0x6a5850, { y: y0 + 0.175, z: -0.11, ry: Math.PI / 2 });
  }

  function lmPetiteFrance(m) {
    // Quais + canal de l'Ill
    m.box(0.46, 0.014, 0.42, 0xd4cbb8, { y: 0 });
    m.box(0.46, 0.008, 0.1, 0x4b94ad, { y: 0.012, z: 0 }, 'water');
    // Petite passerelle en pierre
    m.box(0.055, 0.022, 0.135, 0xc2b6a2, { x: 0, y: 0.014, z: 0 });

    const murs = [0xf6edd8, 0xf2dab2, 0xeccfc4, 0xf4ead8];
    // 2 maisons à colombages de chaque côté du canal + géraniums rouges
    for (let i = 0; i < 3; i++) {
      const lx = -0.145 + i * 0.145;
      m.colombage(lx, -0.13, 0.125, 0.13 + (i % 2) * 0.032, 0.095, murs[i], BOIS, 0x8e4b3a, 0, 0.014, true);
      m.colombage(lx, 0.13, 0.125, 0.12 + ((i + 1) % 2) * 0.028, 0.092, murs[(i + 2) % 4], BOIS, 0x9e523c, Math.PI, 0.014, true);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  9. BORDEAUX — Place de la Bourse & Miroir d'eau + Grand Théâtre
  // ═══════════════════════════════════════════════════════════════════════════
  function lmPlaceBourse(m) {
    m.box(0.48, 0.008, 0.44, 0xdcd4c2, { y: 0 });
    const y0 = 0.008;
    // Miroir d'eau gris-bleu ardoise encadré de granit
    m.box(0.42, 0.01, 0.185, 0xd3cab6, { y: y0, z: 0.115 });
    m.box(0.395, 0.012, 0.162, 0x5c626a, { y: y0, z: 0.115 });
    m.box(0.382, 0.004, 0.15, 0x465b70, { y: y0 + 0.011, z: 0.115 }, 'water');

    // Pavillon central en U + toits à la Mansart
    m.box(0.28, 0.11, 0.088, PIERRE, { y: y0, z: -0.145 });
    m.windows(0.28, 0.11, 0.088, 6, 2, { y: y0, z: -0.145 }, 0x889fb4);
    m.mansart(0.286, 0.092, y0 + 0.11, 0, -0.145, ARDOISE, 0, 0.044);
    // Fronton central
    m.gable(0.085, 0.028, 0.028, PIERRE_WARM, { y: y0 + 0.11, z: -0.098 });

    // Ailes latérales en U
    for (const s of [-1, 1]) {
      m.box(0.078, 0.102, 0.185, PIERRE, { x: s * 0.17, y: y0, z: -0.065 });
      m.windows(0.078, 0.102, 0.185, 2, 2, { x: s * 0.17, y: y0, z: -0.065 }, 0x889fb4);
      m.mansart(0.188, 0.082, y0 + 0.102, s * 0.17, -0.065, ARDOISE, Math.PI / 2, 0.04);
    }

    // Fontaine des Trois Grâces au cœur de la place
    m.cyl(0.032, 0.038, 0.016, 10, 0xcfc4ae, { y: y0, z: -0.028 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      m.cyl(0.004, 0.006, 0.036, 5, BRONZE, {
        x: Math.sin(a) * 0.009, y: y0 + 0.016, z: -0.028 + Math.cos(a) * 0.009,
      }, 'metal');
    }
  }

  function lmGrandTheatre(m) {
    m.box(0.46, 0.01, 0.36, 0xd8d0be, { y: 0 });
    const y0 = 0.01;
    const P = 0xe6dac0, C = 0xf2e8d2;
    // Marches d'accès
    for (let i = 0; i < 3; i++) {
      m.box(0.38, 0.008, 0.25 - i * 0.02, C, { y: y0 + i * 0.008, z: 0.02 - i * 0.01 });
    }
    const yB = y0 + 0.024;
    // Corps principal
    m.box(0.38, 0.125, 0.21, P, { y: yB, z: -0.025 });
    m.windows(0.38, 0.125, 0.21, 7, 2, { y: yB, z: -0.025 }, 0xd8be7c);

    // Entablement + corniche
    m.box(0.392, 0.024, 0.25, C, { y: yB + 0.124, z: -0.005 });
    m.box(0.4, 0.008, 0.258, 0xf7efe0, { y: yB + 0.148, z: -0.005 });

    // Péristyle iconique de 12 colonnes + 12 statues sur la balustrade
    for (let k = 0; k < 12; k++) {
      const cx = -0.172 + (0.344 * k) / 11;
      m.cyl(0.0072, 0.0078, 0.116, 7, C, { x: cx, y: yB, z: 0.105 });
      // Statue sur la balustrade
      m.box(0.01, 0.01, 0.01, C, { x: cx, y: yB + 0.156, z: 0.105 });
      m.cyl(0.004, 0.0045, 0.026, 5, 0xf8f2e6, { x: cx, y: yB + 0.166, z: 0.105 });
    }
    // Balustrade
    m.box(0.388, 0.016, 0.008, C, { y: yB + 0.156, z: 0.108 });
    // Salle surélevée + toit en zinc ardoise + lanternon
    m.box(0.24, 0.048, 0.155, P, { y: yB + 0.156, z: -0.032 });
    m.hipRoof(0.255, 0.168, 0.056, yB + 0.204, 0, -0.032, 0x5c6874);
    m.box(0.048, 0.016, 0.028, 0x5c6874, { y: yB + 0.26, z: -0.032 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  10. LILLE — Beffroi & Hôtel de Ville + Vieille Bourse
  // ═══════════════════════════════════════════════════════════════════════════
  function lmBeffroiLille(m) {
    m.cyl(0.23, 0.24, 0.008, 12, 0xcfc6b6, { y: 0 });
    const y0 = 0.008;
    const B = 0xb8664a, S = 0xe8dfd0;
    // Hôtel de Ville en brique flamande
    m.box(0.36, 0.115, 0.14, B, { y: y0, z: -0.075 });
    m.windows(0.36, 0.115, 0.14, 7, 2, { y: y0, z: -0.075 }, 0xa8c0d4);
    m.gable(0.37, 0.042, 0.148, ARDOISE, { y: y0 + 0.115, z: -0.075 });

    // Beffroi élancé en brique + bandeaux de pierre blanche
    const bw = 0.098, bh = 0.54, bz = 0.042;
    m.box(bw, bh, bw, B, { y: y0, z: bz });
    for (let i = 1; i <= 5; i++) {
      m.box(bw + 0.008, 0.01, bw + 0.008, S, { y: y0 + i * 0.092, z: bz });
    }
    // Bande vitrée verticale & horloge ronde
    m.box(0.02, 0.22, 0.006, 0x9cb8cc, { y: y0 + 0.16, z: bz + bw * 0.5 + 0.002 });
    m.cyl(0.024, 0.024, 0.006, 12, BLANC, { y: y0 + 0.48, z: bz + bw * 0.5 + 0.003, rx: Math.PI / 2, centerY: true });
    // Couronnement blanc + coupole octogonale & flèche zinc
    const yT = y0 + bh;
    m.box(0.114, 0.075, 0.114, S, { y: yT, z: bz });
    m.cyl(0.026, 0.048, 0.068, 8, S, { y: yT + 0.075, z: bz });
    m.cone(0.028, 0.088, 8, ZINC, { y: yT + 0.142, z: bz });
  }

  function lmVieilleBourse(m) {
    m.box(0.44, 0.008, 0.44, 0xc8c0b0, { y: 0 });
    const y0 = 0.008;
    const B = 0xc4744e, S = 0xeee2c4;
    // 4 ailes en carré autour de la cour intérieure des bouquinistes
    const sides = [
      [0, -0.155, 0], [0, 0.155, Math.PI],
      [-0.155, 0, Math.PI / 2], [0.155, 0, -Math.PI / 2],
    ];
    for (const [sx, sz, sry] of sides) {
      const csS = Math.cos(sry), snS = Math.sin(sry);
      for (let i = 0; i < 4; i++) {
        const lx = -0.1125 + i * 0.075;
        const px = sx + lx * csS;
        const pz = sz - lx * snS;
        const col = i % 2 === 0 ? B : S;
        m.box(0.071, 0.118, 0.07, col, { x: px, y: y0, z: pz, ry: sry });
        // Pignons à gradins flamands
        for (let k = 0; k < 3; k++) {
          m.box(0.071 - k * 0.02, 0.018, 0.068, col, { x: px, y: y0 + 0.118 + k * 0.018, z: pz, ry: sry });
        }
        m.windows(0.071, 0.118, 0.07, 1, 2, { x: px, y: y0, z: pz, ry: sry }, 0x8ea4ba);
      }
    }
    // Pavés de la cour intérieure & étals colorés de bouquinistes
    m.box(0.22, 0.004, 0.22, 0xb6aea0, { y: y0 });
    const cols = [0xd84a3a, 0x3a6fd8, 0xf2c94c, 0x4e8c45, 0xc95a3c, 0x3b6cb5];
    for (let i = 0; i < 6; i++) {
      m.box(0.036, 0.018, 0.026, cols[i], {
        x: -0.055 + (i % 3) * 0.055,
        y: y0 + 0.004,
        z: i < 3 ? -0.036 : 0.036,
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  11. BAYONNE — Cathédrale Sainte-Marie + Quais de la Nive
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleBayonne(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xcfc6b6, { y: 0 });
    const y0 = 0.008;
    const G = 0xc8c0ae, GD = 0xaba290;
    // Façade principale
    m.box(0.21, 0.16, 0.12, G, { y: y0, z: 0.045 });
    m.cyl(0.034, 0.034, 0.01, 14, 0x6a5a7a, { y: y0 + 0.112, z: 0.106, rx: Math.PI / 2, centerY: true });
    m.box(0.046, 0.068, 0.008, 0x4c4854, { y: y0, z: 0.105 });
    // Deux flèches gothiques jumelles élancées
    for (const s of [-1, 1]) {
      m.gothicSpire(s * 0.082, 0.045, 0.064, 0.24, 0.26, G, GD, y0);
    }
    // Nef & toit d'ardoise
    m.box(0.145, 0.15, 0.26, G, { y: y0, z: -0.105 });
    m.gable(0.27, 0.072, 0.155, 0x626872, { y: y0 + 0.15, z: -0.105, ry: Math.PI / 2 });
  }

  function lmQuaisNive(m) {
    // Quais en pierre + rivière Nive turquoise-vert
    m.box(0.46, 0.014, 0.42, 0xd4cbb8, { y: 0 });
    m.box(0.46, 0.008, 0.11, 0x4f8d7a, { y: 0.012, z: 0 }, 'water');
    // Deux ponts de pierre arqués
    for (const bx of [-0.11, 0.11]) {
      m.box(0.042, 0.022, 0.14, 0xa89f8f, { x: bx, y: 0.014, z: 0 });
      m.box(0.048, 0.008, 0.14, 0xd4cbb8, { x: bx, y: 0.034, z: 0 });
    }
    // Maisons basques à colombages rouge / vert / bleu
    const basqueCols = [0xb8302a, 0x2f6a3a, 0x2a4f8a];
    for (let i = 0; i < 3; i++) {
      const lx = -0.145 + i * 0.145;
      m.colombage(lx, -0.135, 0.125, 0.15 + (i % 2) * 0.035, 0.095, BLANC, basqueCols[i % 3], 0xb05a3a, 0, 0.014, false);
      m.colombage(lx, 0.135, 0.125, 0.14 + ((i + 1) % 2) * 0.032, 0.095, BLANC, basqueCols[(i + 1) % 3], 0xb05a3a, Math.PI, 0.014, false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  12. CLERMONT-FERRAND — Cathédrale noire de Volvic + Jaude & Puy de Dôme
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleNoire(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xb8b2a8, { y: 0 });
    const y0 = 0.008;
    const V = 0x45444b, VD = 0x35343b;
    // Façade en pierre de Volvic sombre
    m.box(0.21, 0.175, 0.12, V, { y: y0, z: 0.05 });
    m.cyl(0.034, 0.034, 0.01, 14, 0x8a6a9a, { y: y0 + 0.118, z: 0.112, rx: Math.PI / 2, centerY: true });
    m.box(0.044, 0.068, 0.008, 0x26252b, { y: y0, z: 0.111 });
    // Deux flèches noires gothiques
    for (const s of [-1, 1]) {
      m.gothicSpire(s * 0.08, 0.05, 0.062, 0.26, 0.28, V, VD, y0);
    }
    // Nef noire + arcs-boutants obliques
    m.box(0.15, 0.175, 0.26, V, { y: y0, z: -0.1 });
    m.gable(0.27, 0.072, 0.16, 0x56565e, { y: y0 + 0.175, z: -0.1, ry: Math.PI / 2 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const bz = -0.18 + i * 0.08;
        m.box(0.022, 0.12, 0.02, V, { x: s * 0.115, y: y0, z: bz });
        m.rod(s * 0.11, y0 + 0.105, bz, s * 0.072, y0 + 0.155, bz, 0.009, 0.009, VD);
      }
    }
  }

  function lmJaudePuyDome(m) {
    // Dalle de la place de Jaude
    m.box(0.45, 0.008, 0.42, 0xcfc8b8, { y: 0 });
    const y0 = 0.008;

    // Socle en pierre & statue équestre en bronze de Vercingétorix
    m.box(0.11, 0.018, 0.075, 0xd8d0c0, { x: -0.05, y: y0, z: 0.06 });
    m.box(0.09, 0.075, 0.056, 0xe4dccb, { x: -0.05, y: y0 + 0.018, z: 0.06 });
    m.box(0.102, 0.012, 0.066, 0xd8d0c0, { x: -0.05, y: y0 + 0.092, z: 0.06 });
    const yS = y0 + 0.104;
    // Cheval cabré (corps + 4 pattes reliées + cou/tête)
    m.ball(0.028, BRONZE_DARK, { x: -0.05, y: yS + 0.044, z: 0.06, sx: 1.55, sy: 0.78, detail: 1 }, 'metal');
    m.rod(-0.078, yS, 0.046, -0.072, yS + 0.036, 0.046, 0.005, 0.005, BRONZE_DARK, {}, 'metal');
    m.rod(-0.078, yS, 0.074, -0.072, yS + 0.036, 0.074, 0.005, 0.005, BRONZE_DARK, {}, 'metal');
    m.rod(-0.024, yS + 0.015, 0.046, -0.028, yS + 0.04, 0.046, 0.0045, 0.0045, BRONZE_DARK, {}, 'metal');
    m.rod(-0.024, yS + 0.015, 0.074, -0.028, yS + 0.04, 0.074, 0.0045, 0.0045, BRONZE_DARK, {}, 'metal');
    m.rod(-0.018, yS + 0.046, 0.06, 0.006, yS + 0.076, 0.06, 0.009, 0.007, BRONZE_DARK, {}, 'metal');
    // Cavalier & épée levée
    m.box(0.016, 0.042, 0.018, BRONZE_DARK, { x: -0.052, y: yS + 0.054, z: 0.06 }, 'metal');
    m.ball(0.01, BRONZE_DARK, { x: -0.052, y: yS + 0.105, z: 0.06, detail: 0 }, 'metal');
    m.rod(-0.045, yS + 0.088, 0.066, -0.02, yS + 0.145, 0.066, 0.0025, 0.0018, 0x8a6d48, {}, 'metal');

    // Arbres bordant la place de Jaude
    m.miniTree(-0.165, 0.12, 0.72, 0x6ea042, y0);
    m.miniTree(-0.165, -0.02, 0.65, 0x64943a, y0);
    m.miniTree(0.06, 0.135, 0.68, 0x76aa46, y0);

    // Mini volcan Puy de Dôme & son antenne blanche à l'arrière du secteur
    m.cone(0.14, 0.135, 10, 0x6a8e48, { x: 0.095, y: y0, z: -0.085 });
    m.cone(0.065, 0.055, 8, 0x7ca252, { x: 0.095, y: y0 + 0.1, z: -0.085 });
    m.cyl(0.004, 0.006, 0.095, 5, BLANC, { x: 0.095, y: y0 + 0.15, z: -0.085 }, 'metal');
    m.ball(0.006, PAL.neonRed, { x: 0.095, y: y0 + 0.25, z: -0.085, detail: 0 }, 'neonRed');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  13. BREST (NOUVEAU) — Pont de Recouvrance + Château de Brest & Tour Tanguy
  // ═══════════════════════════════════════════════════════════════════════════
  function lmPontRecouvrance(m) {
    // Rives en granit breton & chenal profond de la Penfeld
    m.box(0.46, 0.018, 0.42, 0x9ea0a8, { y: 0 });
    m.box(0.18, 0.012, 0.42, 0x2e6f96, { x: 0, y: 0.011, z: 0 }, 'water');
    // Quais en granit bordant le chenal
    for (const s of [-1, 1]) {
      m.box(0.14, 0.036, 0.42, 0xaab0b8, { x: s * 0.16, y: 0 });
      m.box(0.145, 0.008, 0.42, 0xc8ccd4, { x: s * 0.16, y: 0.036 });
    }
    const yQ = 0.042;
    const STEEL = 0x4f789a, STEEL_L = 0xeaf0f6, DARK = 0x48505a;

    // 2 hauts pylônes métalliques bleu-acier / blanc du pont levant
    for (const s of [-1, 1]) {
      const px = s * 0.125;
      // Piles en béton fondées sur les quais
      m.box(0.068, 0.02, 0.14, 0xc0c4cc, { x: px, y: yQ });
      const yP = yQ + 0.018;
      const hP = 0.48;
      // 4 montants convergents en treillis
      for (const sz of [-1, 1]) {
        m.rod(px - s * 0.02, yP, sz * 0.058, px - s * 0.006, yP + hP, sz * 0.048, 0.01, 0.008, STEEL, {}, 'metal');
        m.rod(px + s * 0.022, yP, sz * 0.058, px + s * 0.008, yP + hP, sz * 0.048, 0.01, 0.008, STEEL, {}, 'metal');
        // Traverses horizontales & croisillons latéraux
        for (const t of [0.22, 0.48, 0.74, 1.0]) {
          const yy = yP + hP * t;
          m.rod(px - s * 0.015, yy, sz * 0.054, px + s * 0.015, yy, sz * 0.054, 0.005, 0.005, STEEL_L, {}, 'metal');
        }
      }
      // Portiques transversaux avant/arrière en haut
      m.box(0.026, 0.032, 0.118, STEEL_L, { x: px, y: yP + hP - 0.018 }, 'metal');
      m.box(0.034, 0.02, 0.126, STEEL, { x: px, y: yP + hP + 0.01 }, 'metal');
      // Croisillons X entre les 2 jambes du pylône
      m.rod(px, yP + 0.16, -0.052, px, yP + 0.34, 0.052, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.16, 0.052, px, yP + 0.34, -0.052, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.35, -0.05, px, yP + 0.46, 0.05, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.35, 0.05, px, yP + 0.46, -0.05, 0.0045, 0.0045, STEEL_L, {}, 'metal');
    }

    // Tablier levant en acier suspendu entre les 2 pylônes + câbles de levage
    const yDeck = yQ + 0.255;
    m.box(0.24, 0.018, 0.095, DARK, { x: 0, y: yDeck }, 'metal');
    for (const sz of [-1, 1]) {
      m.box(0.245, 0.022, 0.012, STEEL, { x: 0, y: yDeck + 0.006, z: sz * 0.048 }, 'metal');
      // Câbles verticaux du tablier aux poulies sommitales
      for (const s of [-1, 1]) {
        m.rod(s * 0.112, yDeck + 0.024, sz * 0.046, s * 0.118, yQ + 0.495, sz * 0.046, 0.0032, 0.0032, 0xd8dce2, {}, 'metal');
      }
    }
    // Petit voilier passant sous le pont levant
    m.box(0.022, 0.012, 0.068, BLANC, { x: 0, y: 0.022, z: 0.095 });
    m.cyl(0.002, 0.0025, 0.09, 4, 0xe8e4dc, { x: 0, y: 0.032, z: 0.095 }, 'metal');
    m.cone(0.015, 0.058, 3, BLANC, { x: 0.006, y: 0.052, z: 0.102 }, 'doubleSide');
  }

  function lmChateauBrest(m) {
    // Rade / chenal + deux rives rocheuses en granit breton
    m.box(0.46, 0.01, 0.42, 0x2e6f96, { y: 0 }, 'water');
    // Falaise de granit principale portant le Château de Brest
    m.box(0.28, 0.058, 0.34, 0x8e929a, { x: -0.09, y: 0, z: -0.02 });
    m.box(0.27, 0.01, 0.33, 0xa8acb4, { x: -0.09, y: 0.056, z: -0.02 });
    const yC = 0.064;
    const GRANIT = 0xa8aab0, ROOF = 0x4b5562;

    // Courtines fortifiées du Château
    m.box(0.21, 0.092, 0.24, GRANIT, { x: -0.09, y: yC, z: -0.02 });
    m.box(0.18, 0.014, 0.21, 0xc2c4ca, { x: -0.09, y: yC + 0.084, z: -0.02 });
    // Donjon / logis intérieur à toit d'ardoise
    m.box(0.125, 0.072, 0.145, 0xb6b8be, { x: -0.1, y: yC + 0.092, z: -0.03 });
    m.gable(0.138, 0.052, 0.155, ROOF, { x: -0.1, y: yC + 0.164, z: -0.03 });
    // 3 grosses tours rondes bastionnées aux toits coniques en ardoise
    const towers = [[-0.19, 0.095], [0.015, 0.095], [0.015, -0.135]];
    for (const [tx, tz] of towers) {
      m.cyl(0.036, 0.044, 0.135, 10, GRANIT, { x: tx, y: yC, z: tz });
      m.cyl(0.04, 0.038, 0.016, 10, 0x8e929a, { x: tx, y: yC + 0.132, z: tz });
      m.cone(0.04, 0.058, 10, ROOF, { x: tx, y: yC + 0.146, z: tz });
    }

    // Rive opposée : quai & Tour Tanguy octogonale
    m.box(0.13, 0.038, 0.22, 0x9ca0a8, { x: 0.165, y: 0, z: -0.07 });
    m.box(0.135, 0.008, 0.225, 0xbcc0c8, { x: 0.165, y: 0.036, z: -0.07 });
    const yT = 0.042;
    m.cyl(0.044, 0.05, 0.175, 8, 0xb2b2b6, { x: 0.165, y: yT, z: -0.08 });
    m.cyl(0.049, 0.046, 0.018, 8, 0x94969c, { x: 0.165, y: yT + 0.172, z: -0.08 });
    m.cone(0.048, 0.068, 8, ROOF, { x: 0.165, y: yT + 0.188, z: -0.08 });

    // Petit voilier amarré dans la rade
    m.box(0.024, 0.012, 0.072, BLANC, { x: 0.135, y: 0.01, z: 0.12, ry: 0.35 });
    m.cyl(0.002, 0.0025, 0.092, 4, 0xe8e4dc, { x: 0.135, y: 0.02, z: 0.12 }, 'metal');
    m.cone(0.015, 0.058, 3, 0xf8f4ec, { x: 0.141, y: 0.038, z: 0.126, ry: 0.35 }, 'doubleSide');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CATALOGUE & CONSTRUCTEURS (13 centres-villes)
  // ═══════════════════════════════════════════════════════════════════════════
  const entries = [
    {
      id: 'centre_ville_paris',
      variante: 'ville_paris',
      ville: 'Paris',
      label: 'Paris',
      desc: 'Tour Eiffel en treillis, Arc de Triomphe & place de l’Étoile, square central et tours modernes.',
      fn: (seed, opts) => buildCity2('centre_ville_paris', PAL.concrete, lmTourEiffel, lmArcEtoile, seed, opts, {
        leftRy: 0.25, rightRy: -0.28, leftScale: 1.04, hScale: 0.94,
      }),
    },
    {
      id: 'centre_ville_marseille',
      variante: 'ville_marseille',
      ville: 'Marseille',
      label: 'Marseille',
      desc: 'Notre-Dame-de-la-Garde sur son rocher et Vieux-Port avec Ombrière, voiliers et forts.',
      fn: (seed, opts) => buildCity2('centre_ville_marseille', PAL.concrete, lmNotreDameGarde, lmVieuxPort, seed, opts, {
        plazaTint: 0xdcd4c4, trimCol: 0xdfd3be, leftRy: 0.28, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_lyon',
      variante: 'ville_lyon',
      ville: 'Lyon',
      label: 'Lyon',
      desc: 'Basilique de Fourvière sur sa colline verte et tour Part-Dieu « le Crayon » avec centre commercial.',
      fn: (seed, opts) => buildCity2('centre_ville_lyon', PAL.concrete, lmFourviere, lmPartDieu, seed, opts, {
        leftRy: 0.3, rightRy: -0.25,
      }),
    },
    {
      id: 'centre_ville_toulouse',
      variante: 'ville_toulouse',
      ville: 'Toulouse',
      label: 'Toulouse',
      desc: 'Capitole en brique rose et croix occitane, fusée Ariane de la Cité de l’espace et planétarium.',
      fn: (seed, opts) => buildCity2('centre_ville_toulouse', PAL.concrete, lmCapitole, lmAriane, seed, opts, {
        plazaTint: 0xdcd0c0, trimCol: 0xe6d2be, leftRy: 0.3, rightRy: -0.3,
      }),
    },
    {
      id: 'centre_ville_nice',
      variante: 'ville_nice',
      ville: 'Nice',
      label: 'Nice',
      desc: 'Promenade des Anglais (palmiers, chaises bleues, plage) et Hôtel Negresco à dôme rose.',
      fn: (seed, opts) => wrap('centre_ville_nice', PAL.concrete, (b, rng) => {
        const topY = buildPlazaAndSquare(b, 0xdfd6c6);
        buildSkyscraperRing(b, rng, topY, {
          fiveSectors: true,
          trimCol: 0xe8dcc6,
          hScale: 0.96,
        });
        const N = makeLocal(b, 0, topY, 0.34, 0, 1);
        lmNegresco(N);
      }, seed, opts),
    },
    {
      id: 'centre_ville_nantes',
      variante: 'ville_nantes',
      ville: 'Nantes',
      label: 'Nantes',
      desc: 'Château des ducs de Bretagne à douves et Grand Éléphant mécanique bois & bronze.',
      fn: (seed, opts) => buildCity2('centre_ville_nantes', PAL.concrete, lmChateauDucs, lmElephant, seed, opts, {
        leftRy: 0.3, rightRy: -0.35,
      }),
    },
    {
      id: 'centre_ville_montpellier',
      variante: 'ville_montpellier',
      ville: 'Montpellier',
      label: 'Montpellier',
      desc: 'Opéra Comédie & fontaine des Trois Grâces, château d’eau du Peyrou & aqueduc Saint-Clément.',
      fn: (seed, opts) => buildCity2('centre_ville_montpellier', PAL.concrete, lmComedie, lmPeyrou, seed, opts, {
        plazaTint: 0xe0d6c2, trimCol: 0xe8dcc4, leftRy: 0.32, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_strasbourg',
      variante: 'ville_strasbourg',
      ville: 'Strasbourg',
      label: 'Strasbourg',
      desc: 'Cathédrale en grès rose à flèche unique et Petite France sur l’Ill à colombages.',
      fn: (seed, opts) => buildCity2('centre_ville_strasbourg', PAL.concrete, lmCathedraleStras, lmPetiteFrance, seed, opts, {
        plazaTint: 0xd8cec2, leftRy: 0.28, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_bordeaux',
      variante: 'ville_bordeaux',
      ville: 'Bordeaux',
      label: 'Bordeaux',
      desc: 'Place de la Bourse & Miroir d’eau ardoise, Grand Théâtre à péristyle de 12 colonnes.',
      fn: (seed, opts) => buildCity2('centre_ville_bordeaux', PAL.concrete, lmPlaceBourse, lmGrandTheatre, seed, opts, {
        plazaTint: 0xdcd5c4, trimCol: 0xe6dac2, leftRy: 0.32, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_lille',
      variante: 'ville_lille',
      ville: 'Lille',
      label: 'Lille',
      desc: 'Beffroi & Hôtel de Ville en brique flamande, Vieille Bourse à pignons à gradins.',
      fn: (seed, opts) => buildCity2('centre_ville_lille', PAL.concrete, lmBeffroiLille, lmVieilleBourse, seed, opts, {
        leftRy: 0.28, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_bayonne',
      variante: 'ville_bayonne',
      ville: 'Bayonne',
      label: 'Bayonne',
      desc: 'Cathédrale Sainte-Marie à deux flèches et quais de la Nive à maisons basques colorées.',
      fn: (seed, opts) => buildCity2('centre_ville_bayonne', PAL.concrete, lmCathedraleBayonne, lmQuaisNive, seed, opts, {
        leftRy: 0.28, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_clermontferrand',
      variante: 'ville_clermontferrand',
      ville: 'Clermont-Ferrand',
      label: 'Clermont-Ferrand',
      desc: 'Cathédrale noire en pierre de Volvic, place de Jaude (Vercingétorix) et puy de Dôme.',
      fn: (seed, opts) => buildCity2('centre_ville_clermontferrand', PAL.concrete, lmCathedraleNoire, lmJaudePuyDome, seed, opts, {
        plazaTint: 0xcfcac2, leftRy: 0.28, rightRy: -0.32,
      }),
    },
    {
      id: 'centre_ville_brest',
      variante: 'ville_brest',
      ville: 'Brest',
      label: 'Brest',
      desc: 'Pont levant de Recouvrance sur la Penfeld, Château de Brest en granit et Tour Tanguy.',
      fn: (seed, opts) => buildCity2('centre_ville_brest', PAL.concrete, lmPontRecouvrance, lmChateauBrest, seed, opts, {
        plazaTint: 0xcdd2d8, glassA: 0x628fb2, glassB: 0x82aac8, leftRy: 0.3, rightRy: -0.32,
      }),
    },
  ];

  const CATALOG = entries.map(({ fn, ...meta }) => ({
    ...meta,
    quartierId: 'centre_ville',
    niveau: 3,
    category: 'centres_villes',
  }));

  const builders = {};
  for (const e of entries) {
    builders[e.id] = (seed = 1, opts = {}) => e.fn(seed, opts);
  }

  return { CATALOG, builders };
}
