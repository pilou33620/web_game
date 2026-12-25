// Avant le jeu : ce que la page d'un artefact n'offre pas (stockage parfois refusé, pas de fenêtre de confirmation), et un démarrage sans film ni test des performances.
for (const nom of ['localStorage', 'sessionStorage']) try { window[nom].setItem('essai', '1'); window[nom].removeItem('essai'); } catch {
  const t = new Map(); Object.defineProperty(window, nom, { value: { getItem: (k) => t.get(k) ?? null, setItem: (k, v) => { t.set(k, String(v)); }, removeItem: (k) => { t.delete(k); } } });
}
window.confirm = () => true; // (l'île de la maquette ne craint rien, et ↶ annule)
sessionStorage.setItem('web_cites:intro', '1'); localStorage.setItem('web_cites:conseiller', 'non');
if (!localStorage.getItem('web_cites:graphismes')) localStorage.setItem('web_cites:graphismes', JSON.stringify({ preset: matchMedia('(pointer: coarse)').matches ? 'moyenne' : 'haute', reglages: {} }));
