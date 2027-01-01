// ─────────────────────────────────────────────────────────────
//  La carte d'ombres en deux couches : le décor fixe, dessiné une fois et gardé, puis ce qui bouge (voitures, passants, rotors), redessiné
//  seul par-dessus. Redessiner tout toutes les 5 images triplait les triangles de l'image touchée : un à-coup régulier.
//  Rien n'est déclaré : avant chaque calcul, l'état de tout ce qui porte ombre est relu (place, forme, lot, visibilité). Un objet fixe qui a changé,
//  disparu ou été caché fait refaire la couche fixe ; un objet qui a changé deux fois de suite passe avec ce qui bouge, jusqu'à ce qu'il se pose.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const CALME = 6;       // relectures sans changement avant qu'un objet compte de nouveau comme fixe (une demi-seconde)
const LOURD = 30000;   // sommets posés mais encore redessinés à chaque calcul, à partir desquels refaire la couche fixe vaut mieux
const N = 25, V = new Float64Array(N);

/** L'état de l'objet o, dans V : tout ce qui peut changer son ombre, sauf un décor animé par son shader (customDepthMaterial : toujours mobile). */
function lire(o) {
  const g = o.geometry, p = g.attributes.position;
  V[0] = g.id; V[1] = (p?.data || p)?.version ?? 0; V[2] = g.index?.version ?? 0; V[3] = g.drawRange.start; V[4] = g.drawRange.count; V[5] = o.count ?? 0;
  V[6] = o.instanceMatrix?.version ?? 0; V[7] = o._matricesTexture?.version ?? 0; V[8] = (o.vis ?? 0) + (o._visibilityChanged ? 1 : 0); // (vis : lotRapide, qui le comptera au prochain dessin)
  V.set(o.matrixWorld.elements, 9);
}

export class Ombres {
  constructor(engine, sun) {
    this.e = engine; this.sun = sun; this.n = 0; this.vus = new WeakMap(); this.L = []; this.nFixes = 0;
    this.carte = null;   // la carte d'ombres dont garde est la copie ; null : la couche fixe est à refaire
    this.garde = null; this.refaites = 0; // (refaites : le numéro de la couche fixe)
    engine.on?.('contextrestored', () => { this.carte = null; this.brancher(); });
    this.brancher();
  }
  /** Prend la main sur le calcul des ombres de three.js, qui en refait un neuf quand le contexte WebGL est restauré. */
  brancher() {
    const { e, sun } = this, sm = e.renderer.shadowMap, rendre = sm.render; sm.autoUpdate = false;
    sm.render = (lights, scene, cam) => {
      if (scene !== e.scene) return rendre.call(sm, lights, scene, cam);
      // (le reflet de la mer, rendu avant l'image, cache des arbres : l'ombre attend l'image elle-même)
      if (sm.needsUpdate && (cam === e.camera || !sun.shadow.map)) this.calculer(() => { sm.needsUpdate = true; rendre.call(sm, lights, scene, cam); });
    };
  }

  /** Relit tout ce qui porte ombre ; vrai : la couche fixe ne vaut plus. */
  relire() {
    const L = this.L, n = ++this.n; let fixes = 0, sale = false, lourd = 0; L.length = 0;
    this.e.scene.traverseVisible((o) => {
      if (!o.castShadow || !o.geometry) return;
      let r = this.vus.get(o); L.push(o); lire(o);
      if (!r) this.vus.set(o, r = { v: V.slice(), n1: -99, n0: -99, couche: 0 }); // (nouveau : par-dessus, jusqu'à la prochaine couche fixe)
      else { let i = 0; while (i < N && r.v[i] === V[i]) i++; if (i < N) { r.v.set(V); r.n0 = r.n1; r.n1 = n; if (this.fixe(r)) sale = true; } }
      if (this.fixe(r)) fixes++; else if (this.pose(o, r)) lourd += (o.geometry.attributes.position?.count || 0) * (o.isInstancedMesh ? o.count : 1);
    });
    return sale || fixes !== this.nFixes || lourd > LOURD;
  }
  fixe(r) { return r.couche === this.refaites; } // (dessiné dans la couche fixe du moment ; un objet caché pendant son dessin, puis remontré, va par-dessus)
  pose(o, r) { return !o.customDepthMaterial && this.n - r.n0 > CALME; }

  calculer(rendre) {
    const { e, sun: { shadow }, L, vus } = this, R = e.renderer, cible = R.getRenderTarget(), copier = (a, b) => R.copyTextureToTexture(a.depthTexture, b.depthTexture);
    const sale = this.relire() || !shadow.map || this.carte !== shadow.map; let mobiles = 0;
    if (sale) {
      this.nFixes = 0; this.refaites++;
      for (const o of L) { const r = vus.get(o); if (o.castShadow = this.pose(o, r)) { r.couche = this.refaites; this.nFixes++; } }
      rendre();
      const { width: w, height: h } = this.carte = shadow.map;
      if (this.garde?.width !== w || this.garde.height !== h) {
        this.garde?.depthTexture.dispose(); this.garde?.dispose();
        this.garde = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(w, h, shadow.map.depthTexture.type) }); // (sa couleur ne sert pas : la plus légère)
      }
      R.initRenderTarget(this.garde); // (sans effet si elle l'est déjà ; refaite après une perte du contexte)
      copier(shadow.map, this.garde);
    } else copier(this.garde, shadow.map);
    for (const o of L) if (o.castShadow = !this.fixe(vus.get(o))) mobiles++;
    const effacer = R.clear; R.clear = () => {}; // (par-dessus la couche fixe)
    try { if (mobiles) rendre(); } finally { R.clear = effacer; for (const o of L) o.castShadow = true; }
    R.shadowMap.needsUpdate = false; R.setRenderTarget(cible);
  }
}
