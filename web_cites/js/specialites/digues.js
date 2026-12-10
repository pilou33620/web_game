// La digue : une spécialité commune aux quartiers qui peuvent border la mer ou un fleuve, posée seulement là (`bord`). Mode d'emploi : LISEZMOI.md.
// Elle met son quartier et ses voisins à l'abri des crues et des raz-de-marée (gestion.js, protegeDigue). Les visuels : web_engine_3D/src/engine/specialites/digues.js.
export const BASES_DIGUE = ['residentiel', 'commerce', 'industrie', 'port', 'tourisme'];
export default BASES_DIGUE.map(base => ({
  base, id: 'digue', nom: 'Digue', icone: '🧱',
  cout: 3000, entretien: 30, tech: null, bord: true,
  plus: 'Un muret et des enrochements : ce quartier et ses voisins sont à l’abri des crues et des raz-de-marée.',
  moins: 'Prend un emplacement de spécialité pour une protection seulement ; le béton gâche un peu la vue (attrait −10 %).',
  effets: {},
  mult: { attrait: 0.9 },
  profils: [],
}));
