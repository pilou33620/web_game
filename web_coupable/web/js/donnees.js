// ─────────────────────────────────────────────────────────────
//  Les données du jeu (noms, textes, palettes, campagne) : elles viennent du moteur Rust (une seule source).
// ─────────────────────────────────────────────────────────────
const d = await (await fetch('api/donnees')).json();

export const { DUREE, HZ, W, D, CANAUX, MODES, SIGNES, NOMS_DECORS, PALETTE, CAMPAGNE } = d;
export const ENQUETES = CAMPAGNE.flatMap((c, k) => c.enquetes.map(q => ({ ...q, chapitre: k })));
export const ANIM = { rien: 0, agite: 1, sursaut: 2, verse: 3, boit: 4 };
// Couvre-chefs : 0 cheveux courts, 1 bonnet de Noël, 2 bonnet de laine, 3 casquette, 4 chapeau, 5 cheveux longs, 6 béret
export const CHEVEUX = (t) => t === 0 || t === 5;

/** Hasard à graine (mulberry32), pour le décor dessiné. */
export function hasard(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
