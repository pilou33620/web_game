// ─────────────────────────────────────────────────────────────
//  La carte de la maquette : celle du jeu (carteArchipel du moteur, en terrasses), avec l'île de Brest du jeu (js/brest.js).
// ─────────────────────────────────────────────────────────────
import { carteArchipel, ILES } from '../../graphismes/archipel/carte.js';
import { ajouterBrest } from '../../js/brest.js';
import { tracerEaux } from '../../graphismes/archipel/fleuves.js';

/** { g : la grille (à donner à creerVille), iles : ILES, Brest comprise } */
export function carteMaquette() {
  const g = carteArchipel({ terrasses: true });
  ajouterBrest(g); tracerEaux(g);
  return { g, iles: ILES };
}
