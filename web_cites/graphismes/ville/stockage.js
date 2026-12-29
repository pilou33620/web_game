// ─────────────────────────────────────────────────────────────
//  Stocker l'électricité : la spécialité « Batteries géantes » d'une zone énergétique garde le surplus des mois de vent et de soleil (ile.charge) et le rend quand il en manque.
// ─────────────────────────────────────────────────────────────
export const STOCKAGE = { cap: 150, rendement: 0.9, hydrogene: 3 };
/** Ce qui entre et sort des batteries ce mois-ci. solde : l'électricité en trop (négatif : ce qui manque) ; n : le nombre de quartiers à batteries (une réserve d'hydrogène en vaut `hydrogene`). */
export function accus(ile, n, solde) {
  const cap = STOCKAGE.cap * n, stock = Math.min(ile.charge || 0, cap);
  return { cap, stock, sortie: Math.min(stock, Math.max(0, -solde)), entree: Math.min(Math.max(0, solde), (cap - stock) / STOCKAGE.rendement) };
}
export function mois(ile) { const a = ile._t.accus; if (!a.cap) { delete ile.charge; return; } ile.charge = Math.round((a.stock - a.sortie + a.entree * STOCKAGE.rendement) * 10) / 10; }
