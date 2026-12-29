// ─────────────────────────────────────────────────────────────
//  La roue des constructions (au doigt) : un appui long sur une case l'ouvre sous le doigt, tournée vers le milieu de l'écran.
//  Glisser sur une famille (Zones, Énergie…) déplie ses quartiers sur un second anneau ; lâcher sur l'un d'eux agit sur la case.
//  Lâcher sans avoir bougé : la roue reste ouverte, et se touche bulle par bulle ; toucher à côté (ou Échap) la ferme.
//  Les entrées viennent du jeu : { id, icone, nom, couleur, info, image (une vignette, facultative), raison (impossible ici, et pourquoi), sous (les entrées d'une famille) }.
// ─────────────────────────────────────────────────────────────
const R1 = 104, R2 = 176, PAS1 = 27, PAS2 = 22; // rayons des deux anneaux (px) et écart entre deux bulles (degrés)
const RAD = Math.PI / 180;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Roue {
  constructor() {
    const el = this.el = document.createElement('div');
    el.id = 'roue'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', 'Roue des constructions');
    document.body.append(el);
    this.doigt = null;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-roue]'); if (b) this.lacher(b); else this.fermer(); });
    addEventListener('pointermove', (ev) => { if (ev.pointerId === this.doigt) this.survoler(ev.clientX, ev.clientY); });
    addEventListener('pointerup', (ev) => {
      if (ev.pointerId !== this.doigt) return;
      this.doigt = null;
      const b = this.sous(ev.clientX, ev.clientY);
      if (b) this.lacher(b); else if (this.bouge) this.fermer(); // (lâché sur place : la roue reste, au toucher)
    });
    addEventListener('pointercancel', (ev) => { if (ev.pointerId === this.doigt) this.fermer(); });
    addEventListener('keydown', (ev) => { if (ev.key === 'Escape') this.fermer(); });
  }
  get ouverte() { return this.el.classList.contains('on'); }

  /** x, y : le doigt ; doigt : son pointerId (glisser puis lâcher) ; entrees : l'anneau intérieur ; agir(entree) : le choix. */
  ouvrir(x, y, doigt, entrees, agir) {
    Object.assign(this, { x, y, doigt, agir, bouge: false, famille: null, anneau2: null, parId: new Map() });
    const vx = innerWidth / 2 - x, vy = innerHeight / 2 - y;
    this.a0 = Math.hypot(vx, vy) < 40 ? -90 : Math.atan2(vy, vx) / RAD; // (vers le milieu de l'écran : la roue ne sort pas du bord)
    this.anneau1 = this.placer(entrees, this.a0, R1, PAS1);
    this.dessiner();
    this.el.classList.add('on');
  }
  fermer() { this.doigt = null; this.el.classList.remove('on'); this.el.innerHTML = ''; }

  /** Les bulles d'un anneau, centrées sur l'angle a (degrés). */
  placer(entrees, a, r, pas) {
    return entrees.map((x, k) => {
      const ak = a + (k - (entrees.length - 1) / 2) * pas;
      this.parId.set(x.id, x);
      return { ...x, a: ak, px: this.x + Math.cos(ak * RAD) * r, py: this.y + Math.sin(ak * RAD) * r };
    });
  }
  dessiner() {
    const bande = (l, r) => { // le ruban sombre sous un anneau (comme un arc de cercle épais, bouts arrondis)
      if (!l.length) return '';
      const a = l[0].a * RAD, b = l.at(-1).a * RAD, P = (t) => `${(this.x + Math.cos(t) * r).toFixed(1)} ${(this.y + Math.sin(t) * r).toFixed(1)}`;
      return l.length === 1 ? `<circle cx="${l[0].px}" cy="${l[0].py}" r="31"/>` : `<path d="M ${P(a)} A ${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${P(b)}"/>`;
    };
    const bulle = (x) => `<button data-roue="${esc(x.id)}" class="${x.raison ? 'off' : ''} ${x.id === this.famille?.id ? 'vise' : ''}" style="left:${x.px}px;top:${x.py}px;background:${x.couleur}" aria-label="${esc(x.nom)}${x.raison ? ' : ' + esc(x.raison) : ''}">${x.icone}</button>`;
    const l2 = this.anneau2 || [];
    this.el.innerHTML = `<svg>${bande(this.anneau1, R1)}${bande(l2, R2)}</svg><div class="doigt" style="left:${this.x}px;top:${this.y}px"></div>`
      + this.anneau1.map(bulle).join('') + l2.map(bulle).join('') + '<div class="info"></div>';
  }
  /** Déplie une famille sur l'anneau extérieur. */
  deplier(f) {
    if (this.famille === f) return;
    this.famille = f; const a = this.anneau1.find(x => x.id === f.id).a;
    this.anneau2 = this.placer(f.sous, a, R2, PAS2);
    this.dessiner();
  }
  sous(x, y) { return this.ouverte ? document.elementFromPoint(x, y)?.closest('#roue [data-roue]') : null; }
  survoler(x, y) {
    this.bouge ||= Math.hypot(x - this.x, y - this.y) > 12;
    const b = this.sous(x, y), e = b && this.parId.get(b.dataset.roue);
    if (e?.sous) this.deplier(e);
    for (const v of this.el.querySelectorAll('[data-roue]')) v.classList.toggle('vise', v.dataset.roue === e?.id || v.dataset.roue === this.famille?.id);
    this.montrer(e);
  }
  /** L'étiquette de la bulle visée : nom, coût, ou pourquoi c'est impossible ici. */
  montrer(e) {
    const i = this.el.querySelector('.info'), b = e && this.el.querySelector(`[data-roue="${CSS.escape(e.id)}"]`);
    if (!b) { i.style.display = 'none'; return; } // (après deplier, la bulle est redessinée : on la cherche par son identifiant)
    i.innerHTML = `${e.image ? `<img src="${esc(e.image)}" alt="">` : ''}<b>${esc(e.nom)}</b>${e.info ? ' · ' + esc(e.info) : ''}${e.raison ? `<br><span class="mal">${esc(e.raison)}</span>` : ''}`;
    const r = b.getBoundingClientRect();
    i.style.display = 'block'; // (affichée d'abord : sa hauteur, vignette comprise, la garde dans l'écran)
    Object.assign(i.style, { left: Math.max(8, Math.min(r.right + 6, innerWidth - 230)) + 'px', top: Math.max(8, Math.min(r.top - 4, innerHeight - i.offsetHeight - 8)) + 'px' });
  }
  lacher(b) {
    const e = this.parId.get(b.dataset.roue); if (!e) return;
    if (e.sous) { this.deplier(e); this.montrer(e); return; }
    if (e.raison) { this.montrer(e); return; } // (impossible ici : la roue reste, avec la raison)
    this.fermer(); this.agir(e);
  }
}
