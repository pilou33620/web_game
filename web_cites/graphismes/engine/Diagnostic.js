// ─────────────────────────────────────────────────────────────
//  Panneau de diagnostic (touche I, ou celle que le jeu donne ; null : aucune) : images par seconde, pire image, et pour chaque passe et chaque système ses appels de dessin,
//  ses triangles, son temps processeur et son temps graphique (EXT_disjoint_timer_query_webgl2 : Chrome et Edge sur ordinateur),
//  en moyenne par image. Fermé, rien n'est branché et rien n'est mesuré.
// ─────────────────────────────────────────────────────────────
const NOMS = { rendu: 'scène', ao: 'occlusion', edge: 'arêtes', taa: 'lissage temporel', fx: 'flou, rayons', bloom: 'halo', finish: 'finition' };
const PERIODE = 500; // ms entre deux affichages

export class Diagnostic {
  constructor(engine, touche = 'i') {
    this.e = engine; this.ouvert = false;
    window.addEventListener('keydown', (ev) => {
      if (ev.key.toLowerCase() === touche && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !ev.repeat && !ev.target.closest?.('input,select,textarea')) this.basculer();
    });
  }

  basculer(oui = !this.ouvert) {
    if (oui === this.ouvert) return; this.ouvert = oui; this.tf = undefined;
    const e = this.e, info = e.renderer.info;
    if (!oui) {
      for (const f of this.defaire.reverse()) f();
      if (this.q) this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      for (const [q] of this.attente) this.gl.deleteQuery(q);
      info.autoReset = this.auto; this.el.remove(); return;
    }
    this.el = document.body.appendChild(document.createElement('pre'));
    this.el.style.cssText = 'position:fixed;left:8px;top:64px;z-index:50;margin:0;padding:10px 12px;max-height:calc(100vh - 90px);overflow:auto;border-radius:10px;background:rgba(20,18,28,.86);color:#f4efe6;font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;user-select:text;-webkit-user-select:text';
    this.gl = e.renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.auto = info.autoReset; info.autoReset = false; info.reset(); // (les compteurs d'une image entière, pas de la dernière passe)
    this.defaire = []; this.pris = new Map(); this.attente = []; this.q = null; this.cur = 'reste'; this.vider();
    this.m = { a: 0, t: 0, z: performance.now() };
    this.brancher();
    this.defaire.push(e.on('frame', () => this.image()));
  }

  vider() { this.P = {}; this.O = {}; this.n = 0; this.pire = 0; this.t0 = performance.now(); this.tf ??= this.t0; }

  /** Met au compte de l'étape en cours ce qui s'est dessiné et écoulé depuis la dernière fois : une étape dans une autre (les ombres
   *  dans la scène, le reflet dans le terrain) n'est comptée qu'une fois. */
  solder() {
    const i = this.e.renderer.info.render, z = performance.now(), x = this.P[this.cur] ||= { a: 0, t: 0, z: 0, g: 0 }, m = this.m;
    x.a += i.calls - m.a; x.t += i.triangles - m.t; x.z += z - m.z; m.a = i.calls; m.t = i.triangles; m.z = z;
  }
  /** Chronomètre graphique : une seule requête à la fois, celle de la passe en cours. */
  chrono(nom) {
    if (!this.ext) return;
    if (this.q) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.q = null; }
    if (nom && this.attente.length < 200) { this.q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); this.attente.push([this.q, nom, this.P]); }
  }

  prendre(o, m, nom, gpu) {
    if (!o) return; const vus = this.pris.get(o) || new Set(); if (vus.has(m)) return; this.pris.set(o, vus.add(m));
    const f = o[m], propre = Object.hasOwn(o, m), D = this;
    o[m] = function (...a) {
      if (!D.ouvert) return f.apply(this, a);
      D.solder(); const avant = D.cur, g = D.gpu; D.cur = nom; if (gpu) D.chrono(D.gpu = nom);
      try { return f.apply(this, a); } finally { D.solder(); D.cur = avant; if (gpu) D.chrono(D.gpu = g); }
    };
    this.defaire.push(() => { if (propre) o[m] = f; else delete o[m]; });
  }

  /** À chaque image : les passes changent avec les réglages (PostFX.build), des systèmes s'ajoutent. */
  brancher() {
    const e = this.e, r = e.renderer, cle = (o, x) => Object.keys(o).find(k => o[k] === x) || x.constructor.name; // (constructor.name est abrégé dans js/)
    e.post.composer.passes.forEach((p, i) => { const k = i ? cle(e.post, p) : 'rendu'; this.prendre(p, 'render', NOMS[k] || k, true); });
    this.prendre(r.shadowMap, 'render', 'ombres', true); this.prendre(e.terrain, 'renderReflet', 'reflet', true);
    for (const s of e.systems) if (s.update) this.prendre(s, 'update', cle(e, s));
    if (this.pris.has(r)) return; this.pris.set(r, 1);
    const f = r.renderBufferDirect, D = this;
    r.renderBufferDirect = function (cam, sc, g, mat, o, gr) { // (par objet : le nom du mesh, ou de son parent le plus proche qui en a un)
      const i = r.info.render, a = i.calls, t = i.triangles; f.call(this, cam, sc, g, mat, o, gr);
      let n = o; while (n && !n.name) n = n.parent; const x = D.O[n?.name || o.type] ||= { a: 0, t: 0 }; x.a += i.calls - a; x.t += i.triangles - t;
    };
    this.defaire.push(() => { r.renderBufferDirect = f; });
  }

  image() {
    const now = performance.now(); this.solder();
    this.n++; this.pire = Math.max(this.pire, now - this.tf); this.tf = now;
    this.e.renderer.info.reset(); this.m.a = this.m.t = 0;
    this.brancher();
    if (this.ext) {
      const gl = this.gl, rate = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
      while (this.attente.length && this.attente[0][0] !== this.q && gl.getQueryParameter(this.attente[0][0], gl.QUERY_RESULT_AVAILABLE)) {
        const [q, nom, P] = this.attente.shift(); if (!rate && P[nom]) P[nom].g += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q);
      }
    }
    if (now - this.t0 >= PERIODE) { this.afficher(now - this.t0); this.vider(); }
  }

  afficher(duree) {
    const e = this.e, I = e.renderer.info, n = this.n, c = e.renderer.domElement, L = [];
    const col = (...x) => x.map((v, i) => i ? String(v).padStart(8) : String(v).slice(0, 20).padEnd(20)).join('');
    const g = (v) => this.ext ? (v / n).toFixed(1) : '–', T = { a: 0, t: 0, z: 0, g: 0 }, P = Object.entries(this.P);
    for (const [e, x] of P) for (const k in T) if (k !== 'z' || e !== 'reste') T[k] += x[k];
    this.mesure = { fps: n / duree * 1e3, pire: this.pire, appels: T.a / n, triangles: T.t / n, etapes: this.P, objets: this.O, images: n };
    L.push(`${this.mesure.fps.toFixed(0)} i/s · pire image ${this.pire.toFixed(0)} ms · ${e.q.name} · ${c.width}×${c.height}${e.cadence?.echelle < 1 ? ` (résolution adaptée ×${e.cadence.echelle})` : ''}`);
    L.push(`${I.programs.length} programmes · ${I.memory.geometries} géométries · ${I.memory.textures} textures${performance.memory ? ` · ${Math.round(performance.memory.usedJSHeapSize / 1e6)} Mo (JS)` : ''}`, '');
    L.push(col('par image', 'appels', 'k tri', 'CPU ms', 'GPU ms'), col('TOTAL', Math.round(T.a / n), Math.round(T.t / n / 1e3), (T.z / n).toFixed(1), g(T.g)));
    // (« reste » compte aussi l'attente entre deux images : son temps n'est pas un coût)
    for (const [k, x] of P.sort((a, b) => b[1].t - a[1].t || b[1].z - a[1].z)) if (x.a || x.z / n >= 0.05) L.push(col(k, Math.round(x.a / n), Math.round(x.t / n / 1e3), (x.z / n).toFixed(1), x.g ? g(x.g) : ''));
    L.push('', col('par objet', 'appels', 'k tri'));
    for (const [k, x] of Object.entries(this.O).sort((a, b) => b[1].t - a[1].t).slice(0, 10)) L.push(col(k, Math.round(x.a / n), Math.round(x.t / n / 1e3)));
    this.el.textContent = L.join('\n');
  }
}
