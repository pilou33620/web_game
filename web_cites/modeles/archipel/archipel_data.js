// ─────────────────────────────────────────────────────────────────────────────
//  archipel_data.js — Données géographiques de la carte « France en archipel »
//  (basée sur web_cites/graphismes/archipel/carte.js en lecture seule + ajout
//  de BREST en Finistère avec la Penfeld et la rade).
// ─────────────────────────────────────────────────────────────────────────────

export const GRAINE = 'archipel-france-v2';

// RNG déterministe Mulberry32
export function makeRng(seed = 1) {
  let s = typeof seed === 'string'
    ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
    : (seed >>> 0) || 1;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (a, b) => a + (b - a) * rng();
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return rng;
}

// Bruit 2D léger et déterministe (valeur lissée)
export function makeNoise2D(seed) {
  const rng = makeRng(seed);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const hash = (ix, iy) => perm[(perm[ix & 255] + (iy & 255)) & 255] / 255 * 2 - 1;
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = fade(x - ix), fy = fade(y - iy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

export function fbm(n, x, y, oct = 3) {
  let v = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    v += n(x * f, y * f) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.02;
  }
  return v / norm;
}

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Projection géographique centrée sur la France
export const ECH = 12.8;
const COS = Math.cos(46.2 * Math.PI / 180);
const LON0 = 1.65;
const LAT0 = 46.2;
export const place = (lon, lat) => ({
  x: (lon - LON0) * COS * ECH,
  z: (LAT0 - lat) * ECH,
});

// 13 grandes villes (+ Corse en île décor) — Brest ajouté en Finistère !
const VILLES_RAW = [
  { nom: 'Paris', id: 'centre_ville_paris', lon: 2.35, lat: 48.86, pop: 2.1, rot: 0.25, asp: [1.12, 0.88], mont: [], rad: 10.6, desc: 'Capitale • Tour Eiffel & Arc de triomphe' },
  { nom: 'Marseille', id: 'centre_ville_marseille', lon: 5.37, lat: 43.30, pop: 0.87, rot: 0.9, asp: [1.02, 0.9], mont: [[0.38, 0.28, 0.36, 0.95, 0]], rad: 8.6, desc: 'Notre-Dame-de-la-Garde & Vieux-Port' },
  { nom: 'Lyon', id: 'centre_ville_lyon', lon: 4.84, lat: 45.76, pop: 0.52, rot: 1.3, asp: [1.08, 0.86], mont: [[-0.38, 0.0, 0.4, 1.05, 0]], rad: 8.0, desc: 'Fourvière & Tour Part-Dieu' },
  { nom: 'Toulouse', id: 'centre_ville_toulouse', lon: 1.44, lat: 43.60, pop: 0.51, rot: 0.5, asp: [1.08, 0.86], mont: [], rad: 7.9, desc: 'Capitole & Cité de l’espace' },
  { nom: 'Nice', id: 'centre_ville_nice', lon: 7.27, lat: 43.70, pop: 0.34, rot: 0.4, asp: [1.1, 0.84], mont: [[-0.1, -0.52, 0.58, 2.8, 1]], rad: 7.5, desc: 'Promenade des Anglais & Negresco' },
  { nom: 'Nantes', id: 'centre_ville_nantes', lon: -1.55, lat: 47.22, pop: 0.32, rot: -0.4, asp: [1.1, 0.86], mont: [], rad: 7.6, desc: 'Château des ducs & Grand Éléphant' },
  { nom: 'Montpellier', id: 'centre_ville_montpellier', lon: 3.55, lat: 43.61, pop: 0.30, rot: 1.2, asp: [1.08, 0.86], mont: [[0, -0.55, 0.4, 0.95, 0]], rad: 7.2, desc: 'Opéra Comédie & Aqueduc du Peyrou' },
  { nom: 'Strasbourg', id: 'centre_ville_strasbourg', lon: 7.75, lat: 48.58, pop: 0.29, rot: 1.25, asp: [1.08, 0.86], mont: [[-0.55, 0, 0.42, 1.5, 0]], rad: 7.3, desc: 'Cathédrale rose & Petite France' },
  { nom: 'Bordeaux', id: 'centre_ville_bordeaux', lon: -0.58, lat: 44.84, pop: 0.26, rot: 1.0, asp: [1.1, 0.86], mont: [], rad: 7.4, desc: 'Place de la Bourse & Grand Théâtre' },
  { nom: 'Lille', id: 'centre_ville_lille', lon: 3.06, lat: 50.63, pop: 0.23, rot: 0.4, asp: [1.08, 0.86], mont: [], rad: 7.1, desc: 'Beffroi & Vieille Bourse' },
  { nom: 'Clermont-Ferrand', id: 'centre_ville_clermontferrand', lon: 3.09, lat: 45.78, pop: 0.147, rot: 0.9, asp: [1.08, 0.86], mont: [[-0.36, -0.1, 0.32, 1.85, 0, 1], [0.2, 0.28, 0.26, 1.35, 0]], rad: 7.2, desc: 'Cathédrale noire & Puy de Dôme' },
  { nom: 'Brest', id: 'centre_ville_brest', lon: -4.49, lat: 48.39, pop: 0.14, rot: 0.15, asp: [1.15, 0.82], mont: [[-0.45, -0.35, 0.32, 1.05, 0]], rad: 7.3, desc: 'Pont de Recouvrance, Château & Tour Tanguy' },
  { nom: 'Bayonne', id: 'centre_ville_bayonne', lon: -1.475, lat: 43.49, pop: 0.052, rot: 0.5, asp: [1.08, 0.86], mont: [[0.1, 0.62, 0.46, 1.75, 0]], rad: 6.6, desc: 'Cathédrale Sainte-Marie & quais de la Nive' },
];

// Fleuves & rades (coordonnées relatives en rayons d'île)
export const FLEUVES = {
  Paris: [
    [[-1.1, -0.25], [-0.45, 0.25], [0.15, 0.1], [0.65, 0.55], [1.15, 0.75]],
    [[0.25, 0.45], [0.75, 0.2], [1.15, -0.1]],
  ],
  Lyon: [
    [[0.05, -1.1], [0.12, -0.25], [0.15, 0.35], [0.08, 1.1]],
    [[-0.8, -0.95], [-0.3, -0.2], [0.12, 0.05]],
  ],
  Toulouse: [[[-1.0, 0.85], [-0.2, 0.3], [0.25, -0.05], [0.9, -0.85]]],
  Nice: [[[-0.55, -1.05], [-0.45, -0.2], [-0.6, 0.95]]],
  Nantes: [[[-1.15, 0.15], [-0.35, 0.18], [0.25, 0.05], [1.15, -0.1]]],
  Montpellier: [[[-0.15, -1.0], [-0.08, 0.1], [0.12, 1.05]]],
  Strasbourg: [[[0.58, -1.05], [0.55, 0.0], [0.6, 1.05]], [[-0.08, 0.95], [-0.05, 0.1], [0.55, -0.55]]],
  Bordeaux: [[[-1.1, -0.95], [-0.35, -0.25], [0.25, 0.18], [1.05, 0.85]]],
  Lille: [[[-1.0, 0.45], [-0.2, 0.1], [0.9, -0.35]]],
  Bayonne: [[[-1.05, -0.15], [-0.2, 0.0], [1.05, -0.15]]],
  Brest: [[[-0.95, 0.35], [-0.28, 0.2], [0.28, 0.32], [1.05, 0.55]]], // Penfeld & rade
  'Clermont-Ferrand': [[[0.5, 1.1], [0.42, 0.1], [0.22, -1.05]]],
};

// Districts attribués par ville pour utiliser TOUT le catalogue quartiers/
export const CITY_DISTRICTS = {
  Paris: [
    'centre_n3', 'residentiel_n3', 'residentiel_luxe', 'commerce_affaires', 'commerce_luxe',
    'theatre_n3', 'gouvernement_n3', 'diplomatique_n3', 'gare_n3', 'transports_metro',
    'campus_n3', 'hopital_n3', 'parc_n3', 'divertissement_n3', 'energie_fusion',
    'securite_n3', 'aerodrome_hub', 'centre_n2', 'residentiel_n2', 'commerce_n3',
    'transports_n3', 'culte_n3', 'parc_botanique', 'dechets_recyclage',
  ],
  Marseille: [
    'port_croisieres', 'port_conteneurs', 'tourisme_marina', 'tourisme_digue',
    'residentiel_n2', 'commerce_n2', 'industrie_n2', 'parc_n2', 'energie_solaire',
    'dessalement_n3', 'securite_gardecotes', 'divertissement_arena', 'transports_bus', 'gare_n2',
  ],
  Lyon: [
    'commerce_affaires', 'industrie_chimie', 'hopital_recherche', 'campus_medicale',
    'residentiel_n3', 'theatre_n2', 'divertissement_casino', 'gare_n3',
    'transports_tram', 'epuration_n3', 'energie_nucleaire', 'centre_n1',
  ],
  Toulouse: [
    'spatioport_n3', 'campus_robotique', 'industrie_electronique', 'aerodrome_n3',
    'residentiel_n2', 'commerce_n2', 'parc_n2', 'culte_n2', 'gare_n2', 'energie_solaire',
    'spatioport_n2', 'agricole_n2',
  ],
  Nice: [
    'tourisme_luxe', 'tourisme_n3', 'tourisme_thalasso', 'aerodrome_n3',
    'residentiel_luxe', 'parc_n2', 'divertissement_attractions', 'commerce_marche',
    'dessalement_n2', 'tourisme_digue', 'residentiel_digue',
  ],
  Nantes: [
    'port_n3', 'industrie_robotique', 'residentiel_ecoquartier', 'transports_velo',
    'campus_numerique', 'parc_zoo', 'reserve_n2', 'dechets_methanisation',
    'gare_n2', 'energie_eolien', 'port_digue',
  ],
  Montpellier: [
    'campus_n2', 'hopital_maternite', 'residentiel_pavillons', 'tourisme_camping',
    'agricole_irrigation', 'aqueduc_n3', 'parc_golf', 'energie_solaire',
    'securite_commissariat', 'parc_toboggans', 'dessalement_n1',
  ],
  Strasbourg: [
    'diplomatique_n2', 'gouvernement_n2', 'culte_n3', 'campus_n2', 'residentiel_n2',
    'commerce_marche', 'transports_tram', 'reserve_n3', 'energie_thermique',
    'dechets_incinerateur', 'agricole_bio', 'diplomatique_n1',
  ],
  Bordeaux: [
    'agricole_vignoble', 'port_n2', 'commerce_luxe', 'residentiel_ecoquartier',
    'residentiel_n2', 'theatre_n2', 'transports_tram', 'dechets_recyclage',
    'parc_botanique', 'aerodrome_lowcost', 'commerce_digue', 'industrie_digue',
  ],
  Lille: [
    'gare_n3', 'industrie_n3', 'commerce_centre_commercial', 'residentiel_social',
    'agricole_silos', 'agricole_n2', 'transports_bus', 'energie_thermique',
    'securite_pompiers', 'dechets_decharge', 'transports_n2',
  ],
  'Clermont-Ferrand': [
    'industrie_n2', 'agricole_n3', 'reserve_n2', 'residentiel_n2', 'commerce_n2',
    'hopital_urgences', 'securite_n2', 'aerodrome_fret', 'dechets_n2', 'energie_n2',
    'spatioport_n1', 'theatre_n1',
  ],
  Brest: [
    'port_chantier', 'port_conteneurs', 'port_peche', 'militaire_n3',
    'securite_gardecotes', 'campus_observatoire', 'energie_eolien',
    'residentiel_n2', 'commerce_n2', 'gare_n2', 'hopital_n2',
    'tourisme_marina', 'aqueduc_n2', 'epuration_n2',
  ],
  Bayonne: [
    'tourisme_n2', 'port_peche', 'agricole_elevage', 'residentiel_n1',
    'commerce_n1', 'reserve_n1', 'securite_video', 'aerodrome_aeroclub',
    'culte_n1', 'hopital_reeducation', 'dechets_n1',
  ],
};

// Construction de la liste des îles + répulsion pour éviter tout chevauchement
export function createIslands() {
  const islands = VILLES_RAW.map((v) => ({
    ...v,
    ...place(v.lon, v.lat),
    decor: false,
  }));
  islands.push({
    nom: 'Corse',
    id: null,
    pop: 0,
    rot: 1.48,
    asp: [1.32, 0.56],
    rad: 6.4,
    decor: true,
    corse: true,
    mont: [[0, 0, 0.52, 2.75, 1], [0.3, 0.25, 0.35, 1.85, 0], [-0.3, -0.25, 0.35, 1.85, 0]],
    desc: 'Île de Beauté • Sommets enneigés & criques',
    ...place(7.9, 42.15),
  });

  for (const v of islands) { v.x0 = v.x; v.z0 = v.z; }
  for (let k = 0; k < 220; k++) {
    for (let a = 0; a < islands.length; a++) {
      for (let b = a + 1; b < islands.length; b++) {
        const A = islands[a], B = islands[b];
        const dx = B.x - A.x, dz = B.z - A.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const min = (A.rad + B.rad) * 1.16 + 5.6;
        if (d < min) {
          const f = ((min - d) * 0.5) / d;
          A.x -= dx * f; A.z -= dz * f;
          B.x += dx * f; B.z += dz * f;
        }
      }
    }
    for (const v of islands) {
      v.x += (v.x0 - v.x) * 0.018;
      v.z += (v.z0 - v.z) * 0.018;
    }
  }
  return islands;
}

// Coordonnées axiales pointy-top (step = √3 * 1.0 = 1.73205, z = 1.5)
export const SQRT3 = Math.sqrt(3);
export function axialToWorld(q, r) {
  return [SQRT3 * (q + r * 0.5), 1.5 * r];
}
export function hexDist(q1, r1, q2, r2) {
  return (Math.abs(q1 - q2) + Math.abs(q1 + r1 - q2 - r2) + Math.abs(r1 - r2)) * 0.5;
}
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** Génère la grille hexagonale complète de l'archipel (terrasses, fleuves, massifs, volcan). */
export function buildArchipelGrid() {
  const rng = makeRng(GRAINE);
  const bruitE = makeNoise2D(GRAINE + ':e');
  const bruitM = makeNoise2D(GRAINE + ':m');
  const bruitX = makeNoise2D(GRAINE + ':x');
  const islands = createIslands();

  const cells = [];
  const map = new Map();
  const key = (q, r) => `${q},${r}`;
  const R_WORLD = 44;

  // Pré-calcul boîte englobante rapide
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const v of islands) {
    const pad = v.rad * 1.45 + 6;
    minX = Math.min(minX, v.x - pad); maxX = Math.max(maxX, v.x + pad);
    minZ = Math.min(minZ, v.z - pad); maxZ = Math.max(maxZ, v.z + pad);
  }
  const qBound = R_WORLD + 6;
  for (let r = -qBound; r <= qBound; r++) {
    const qMin = Math.floor(-qBound - r * 0.5);
    const qMax = Math.ceil(qBound - r * 0.5);
    for (let q = qMin; q <= qMax; q++) {
      const [x, z] = axialToWorld(q, r);
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      const c = { q, r, x, z, h: -2, biome: 'deep', owner: null, mont: false, river: false, coast: false, f: 9, used: false, volcan: false };
      cells.push(c);
      map.set(key(q, r), c);
    }
  }
  const get = (q, r) => map.get(key(q, r));
  const atWorld = (wx, wz) => {
    const fr = wz / 1.5;
    const fq = wx / SQRT3 - fr * 0.5;
    const fs = -fq - fr;
    let rq = Math.round(fq), rr = Math.round(fr), rs = Math.round(fs);
    const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return get(rq, rr);
  };

  const tourne = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

  // 1. Forme des îles en terrasses blanches
  for (const v of islands) {
    v.cells = [];
    for (const c of cells) {
      const [rx, rz] = tourne(c.x - v.x, c.z - v.z, v.rot);
      const d = Math.hypot(rx / v.asp[0], rz / v.asp[1]) / v.rad;
      if (d > 1.4) continue;
      const f = d * (1 + 0.34 * fbm(bruitE, c.x * 0.16, c.z * 0.16, 3));
      if (f < 1) {
        const tier = Math.round(smoothstep(0.06, 0.88, clamp((1 - f) / 0.62, 0, 1)) * 2);
        const h = 0.22 + tier * 0.22;
        if (!c.owner || h > c.h) {
          c.h = h;
          c.owner = v;
          c.f = f;
        }
      }
    }
  }

  // 2. Massifs & volcan du Puy de Dôme
  let volcanoCell = null;
  for (const v of islands) {
    for (const [dx, dz, rr, haut, neige, isVolc] of v.mont) {
      const ox = v.x + dx * v.rad, oz = v.z + dz * v.rad, R = rr * v.rad;
      let summit = null;
      for (const c of cells) {
        if (c.owner !== v || c.h < 0) continue;
        const d = Math.hypot(c.x - ox, c.z - oz) / R;
        if (d > 1) continue;
        const h = 0.44 + (haut - 0.44) * Math.pow(1 - d, 0.85) + bruitX(c.x * 0.35, c.z * 0.35) * 0.22;
        c.h = Math.max(c.h, Math.round(h / 0.26) * 0.26);
        c.mont = true;
        c.neige = !!neige;
        if (isVolc && (!summit || c.h > summit.h)) summit = c;
      }
      if (summit) {
        summit.volcan = true;
        volcanoCell = summit;
      }
    }
  }

  // 3. Petits îlots rocheux autour des îles
  for (const v of islands) {
    for (let k = 0; k < 2; k++) {
      const a = rng() * Math.PI * 2;
      const dist = v.rad * rng.range(1.22, 1.48);
      const c = atWorld(v.x + Math.cos(a) * dist * 1.1, v.z + Math.sin(a) * dist * 0.9);
      if (c && c.h < 0) {
        const lone = DIRS.every(([dq, dr]) => {
          const n = get(c.q + dq, c.r + dr);
          return !n || n.h < 0;
        });
        if (lone) { c.h = 0.22; c.islet = true; c.biome = 'beach'; }
      }
    }
  }

  // 4. Fleuves (creusés à plat avec lit turquoise)
  const riverSegments = [];
  for (const v of islands) {
    const fls = FLEUVES[v.nom];
    if (!fls) continue;
    for (const pts of fls) {
      const line = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const steps = Math.max(3, Math.ceil(Math.hypot(bx - ax, bz - az) * v.rad / 0.9));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const wx = v.x + (ax + (bx - ax) * t) * v.rad;
          const wz = v.z + (az + (bz - az) * t) * v.rad;
          const c = atWorld(wx, wz);
          if (c && c.owner === v && !c.mont) {
            c.river = true;
            c.h = -0.10;
            line.push([c.x, c.z]);
          }
        }
      }
      if (line.length > 1) riverSegments.push({ city: v.nom, pts: line });
    }
  }

  // 5. Côtes & biomes
  const riverCells = cells.filter((c) => c.river);
  const landCells = cells.filter((c) => c.h >= 0);
  for (const c of landCells) {
    c.coast = DIRS.some(([dq, dr]) => {
      const n = get(c.q + dq, c.r + dr);
      return !n || n.h < 0;
    });
    const m = fbm(bruitM, c.x * 0.12, c.z * 0.12, 3) * 0.5 + 0.5;
    if (c.volcan) c.biome = 'volcanic';
    else if (c.river) c.biome = 'river';
    else if (c.mont) c.biome = c.h >= 1.9 ? (c.neige ? 'snow' : 'rock') : c.h >= 1.3 ? 'rock' : 'forest';
    else if (c.islet) c.biome = 'beach';
    else if (c.coast && c.h <= 0.26) c.biome = 'beach';
    else c.biome = m > 0.58 ? 'forest' : m > 0.43 ? 'meadow' : 'grass';
    if (c.owner) c.owner.cells.push(c);
  }
  if (volcanoCell) {
    for (const [dq, dr] of DIRS) {
      const n = get(volcanoCell.q + dq, volcanoCell.r + dr);
      if (n && n.h >= 0 && n.mont) n.biome = 'volcanic';
    }
  }

  // 6. Placement du centre-ville personnalisé (v.cell) sur chaque grande île
  for (const v of islands) {
    if (v.decor) continue;
    const center = atWorld(v.x, v.z);
    const candidates = v.cells.filter((c) => !c.mont && !c.river && !c.coast);
    candidates.sort((a, b) => {
      const da = center ? hexDist(a.q, a.r, center.q, center.r) : Math.hypot(a.x - v.x, a.z - v.z);
      const db = center ? hexDist(b.q, b.r, center.q, center.r) : Math.hypot(b.x - v.x, b.z - v.z);
      return da - db;
    });
    v.cell = candidates[0] || v.cells[0];
    if (v.cell) {
      v.cell.used = true;
      v.cell.h = 0.52;
      v.cell.biome = 'grass';
      // Assise plate autour du centre pour un joli tissu urbain
      for (const c of v.cells) {
        if (!c.mont && !c.river && hexDist(c.q, c.r, v.cell.q, v.cell.r) <= 2) {
          c.h = Math.max(c.h, 0.42);
          if (c.h > 0.5) c.h = 0.44;
        }
      }
      v.cell.h = 0.48;
    }
  }

  // 7. Eau peu profonde (pour corail, algues, bouées, barques)
  const shallowCells = [];
  for (const c of cells) {
    if (c.h >= 0) continue;
    const adj = DIRS.some(([dq, dr]) => {
      const n = get(c.q + dq, c.r + dr);
      return n && n.h >= 0;
    });
    if (adj) { c.shallow = true; shallowCells.push(c); }
  }

  return { islands, cells, landCells, riverCells, shallowCells, riverSegments, volcanoCell, get, atWorld, DIRS };
}
