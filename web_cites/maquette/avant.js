// Avant le jeu : ce que la page d'un artefact n'offre pas (stockage parfois refusé, pas de fenêtre de confirmation), et un démarrage sans film ni test des performances.
for (const nom of ['localStorage', 'sessionStorage']) try { window[nom].setItem('essai', '1'); window[nom].removeItem('essai'); } catch {
  const t = new Map(); Object.defineProperty(window, nom, { value: { getItem: (k) => t.get(k) ?? null, setItem: (k, v) => { t.set(k, String(v)); }, removeItem: (k) => { t.delete(k); } } });
}
window.confirm = () => true; // (l'île de la maquette ne craint rien, et ↶ annule)
sessionStorage.setItem('web_cites:intro', '1'); localStorage.setItem('web_cites:conseiller', 'non');
// iPhone : Basse, et peu de quartiers à charger (partie.mjs) ; une fois seulement, le menu Graphismes garde la main ensuite.
const telephone = Math.min(screen.width, screen.height) < 600;
if (!localStorage.getItem('web_cites:graphismes') || (telephone && !localStorage.getItem('maquette:telephone'))) {
  localStorage.setItem('web_cites:graphismes', JSON.stringify({ preset: telephone ? 'basse' : matchMedia('(pointer: coarse)').matches ? 'moyenne' : 'haute', reglages: {} }));
  localStorage.setItem('maquette:telephone', '1');
}
