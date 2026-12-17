// ─────────────────────────────────────────────────────────────
//  Les aperçus des quartiers : les rendus Blender de la vitrine (maquette_blender, 64 échantillons, la passe des arêtes du jeu), en
//  vignettes 480 × 270 (img/apercus/<vue>.webp). Une vue par niveau (<type>_n1 à _n3), par spécialité au niveau 3 (<type>__<spé>), par
//  paire de spécialités (<type>__<spé1>__<spé2>, dans l'ordre d'inscription) et par centre-ville à monuments (centre__ville_<nom>).
//  Pour les refaire : maquette_blender (rendre.py), puis la conversion en .webp et cette liste (VUES).
// ─────────────────────────────────────────────────────────────
import { specialitesDe } from '../graphismes/ville/specialites.js';
import { centreDe } from './monuments.js';

const VUES = new Set([
  'aerodrome__aeroclub', 'aerodrome__fret', 'aerodrome__fret__aeroclub', 'aerodrome__fret__hub', 'aerodrome__fret__lowcost', 'aerodrome__hub',
  'aerodrome__hub__aeroclub', 'aerodrome__lowcost', 'aerodrome__lowcost__aeroclub', 'aerodrome__lowcost__hub', 'aerodrome_n1', 'aerodrome_n2',
  'aerodrome_n3', 'agricole__bio', 'agricole__bio__elevage', 'agricole__bio__irrigation', 'agricole__bio__silos', 'agricole__elevage',
  'agricole__elevage__silos', 'agricole__irrigation', 'agricole__irrigation__elevage', 'agricole__irrigation__silos', 'agricole__silos',
  'agricole__vignoble', 'agricole__vignoble__bio', 'agricole__vignoble__elevage', 'agricole__vignoble__irrigation', 'agricole__vignoble__silos',
  'agricole_n1', 'agricole_n2', 'agricole_n3', 'aqueduc_n1', 'aqueduc_n2', 'aqueduc_n3', 'campus__medicale', 'campus__medicale__numerique',
  'campus__medicale__observatoire', 'campus__medicale__robotique', 'campus__numerique', 'campus__numerique__robotique', 'campus__observatoire',
  'campus__observatoire__numerique', 'campus__observatoire__robotique', 'campus__robotique', 'campus_n1', 'campus_n2', 'campus_n3',
  'centre__ville_bayonne', 'centre__ville_bordeaux', 'centre__ville_clermontferrand', 'centre__ville_lille', 'centre__ville_lyon',
  'centre__ville_marseille', 'centre__ville_montpellier', 'centre__ville_nantes', 'centre__ville_nice', 'centre__ville_paris',
  'centre__ville_strasbourg', 'centre__ville_toulouse', 'centre_n1', 'centre_n2', 'centre_n3', 'commerce__affaires', 'commerce__affaires__digue',
  'commerce__affaires__luxe', 'commerce__centre_commercial', 'commerce__centre_commercial__affaires', 'commerce__centre_commercial__digue',
  'commerce__centre_commercial__luxe', 'commerce__centre_commercial__marche', 'commerce__digue', 'commerce__luxe', 'commerce__luxe__digue',
  'commerce__marche', 'commerce__marche__affaires', 'commerce__marche__digue', 'commerce__marche__luxe', 'commerce_n1', 'commerce_n2', 'commerce_n3',
  'culte_n1', 'culte_n2', 'culte_n3', 'dechets__decharge', 'dechets__incinerateur', 'dechets__incinerateur__decharge',
  'dechets__incinerateur__methanisation', 'dechets__incinerateur__recyclage', 'dechets__methanisation', 'dechets__methanisation__decharge',
  'dechets__recyclage', 'dechets__recyclage__decharge', 'dechets__recyclage__methanisation', 'dechets_n1', 'dechets_n2', 'dechets_n3',
  'dessalement_n1', 'dessalement_n2', 'dessalement_n3', 'diplomatique_n1', 'diplomatique_n2', 'diplomatique_n3', 'divertissement__arena',
  'divertissement__arena__attractions', 'divertissement__attractions', 'divertissement__casino', 'divertissement__casino__arena',
  'divertissement__casino__attractions', 'divertissement_n1', 'divertissement_n2', 'divertissement_n3', 'energie__eolien', 'energie__eolien__fusion',
  'energie__eolien__nucleaire', 'energie__eolien__solaire', 'energie__fusion', 'energie__nucleaire', 'energie__nucleaire__fusion', 'energie__solaire',
  'energie__solaire__fusion', 'energie__solaire__nucleaire', 'energie__thermique', 'energie__thermique__eolien', 'energie__thermique__fusion',
  'energie__thermique__nucleaire', 'energie__thermique__solaire', 'energie_n1', 'energie_n2', 'energie_n3', 'epuration_n1', 'epuration_n2',
  'epuration_n3', 'gare_n1', 'gare_n2', 'gare_n3', 'gouvernement_n1', 'gouvernement_n2', 'gouvernement_n3', 'hopital__maternite',
  'hopital__maternite__reeducation', 'hopital__recherche', 'hopital__recherche__maternite', 'hopital__recherche__reeducation', 'hopital__reeducation',
  'hopital__urgences', 'hopital__urgences__maternite', 'hopital__urgences__recherche', 'hopital__urgences__reeducation', 'hopital_n1', 'hopital_n2',
  'hopital_n3', 'industrie__chimie', 'industrie__chimie__digue', 'industrie__digue', 'industrie__electronique', 'industrie__electronique__chimie',
  'industrie__electronique__digue', 'industrie__electronique__robotique', 'industrie__robotique', 'industrie__robotique__chimie',
  'industrie__robotique__digue', 'industrie_n1', 'industrie_n2', 'industrie_n3', 'militaire_n1', 'militaire_n2', 'militaire_n3', 'parc__botanique',
  'parc__botanique__golf', 'parc__botanique__zoo', 'parc__golf', 'parc__toboggans', 'parc__toboggans__botanique', 'parc__toboggans__golf',
  'parc__toboggans__zoo', 'parc__zoo', 'parc__zoo__golf', 'parc_n1', 'parc_n2', 'parc_n3', 'port__chantier', 'port__chantier__digue',
  'port__conteneurs', 'port__conteneurs__chantier', 'port__conteneurs__croisieres', 'port__conteneurs__digue', 'port__conteneurs__peche',
  'port__croisieres', 'port__croisieres__chantier', 'port__croisieres__digue', 'port__croisieres__peche', 'port__digue', 'port__peche',
  'port__peche__chantier', 'port__peche__digue', 'port_n1', 'port_n2', 'port_n3', 'reserve_n1', 'reserve_n2', 'reserve_n3', 'residentiel__digue',
  'residentiel__ecole', 'residentiel__ecole__digue', 'residentiel__ecoquartier', 'residentiel__ecoquartier__digue', 'residentiel__ecoquartier__ecole',
  'residentiel__ecoquartier__luxe', 'residentiel__ecoquartier__pavillons', 'residentiel__ecoquartier__social', 'residentiel__luxe',
  'residentiel__luxe__digue', 'residentiel__luxe__ecole', 'residentiel__pavillons', 'residentiel__pavillons__digue', 'residentiel__pavillons__ecole',
  'residentiel__pavillons__luxe', 'residentiel__social', 'residentiel__social__digue', 'residentiel__social__ecole', 'residentiel__social__luxe',
  'residentiel__social__pavillons', 'residentiel_n1', 'residentiel_n2', 'residentiel_n3', 'securite__commissariat',
  'securite__commissariat__gardecotes', 'securite__commissariat__video', 'securite__gardecotes', 'securite__pompiers',
  'securite__pompiers__commissariat', 'securite__pompiers__gardecotes', 'securite__pompiers__video', 'securite__video', 'securite__video__gardecotes',
  'securite_n1', 'securite_n2', 'securite_n3', 'spatioport_n1', 'spatioport_n2', 'spatioport_n3', 'theatre_n1', 'theatre_n2', 'theatre_n3',
  'tourisme__camping', 'tourisme__camping__digue', 'tourisme__camping__marina', 'tourisme__camping__thalasso', 'tourisme__digue', 'tourisme__luxe',
  'tourisme__luxe__camping', 'tourisme__luxe__digue', 'tourisme__luxe__marina', 'tourisme__luxe__thalasso', 'tourisme__marina',
  'tourisme__marina__digue', 'tourisme__thalasso', 'tourisme__thalasso__digue', 'tourisme__thalasso__marina', 'tourisme_n1', 'tourisme_n2',
  'tourisme_n3', 'transports__bus', 'transports__bus__metro', 'transports__bus__tram', 'transports__bus__velo', 'transports__metro',
  'transports__metro__velo', 'transports__tram', 'transports__tram__metro', 'transports__tram__velo', 'transports__velo', 'transports_n1',
  'transports_n2', 'transports_n3'
]);

/** L'aperçu le plus proche d'un quartier : son type, son niveau, ses spécialités (ids) et le nom de son île (pour les monuments du
 *  centre-ville). Rend l'adresse de la vignette, ou '' s'il n'y en a pas. */
export function apercu(type, niveau = 1, specs = [], ile = '') {
  const ordre = specialitesDe(type).map(s => s.id), sp = specs.filter(x => ordre.includes(x)).sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b));
  const lieu = type === 'centre' && centreDe(ile)[0];
  const essais = [lieu && `centre__${lieu}`, sp.length > 1 && `${type}__${sp.join('__')}`, ...sp.map(x => `${type}__${x}`), `${type}_n${Math.min(3, Math.max(1, niveau))}`, `${type}_n3`];
  const v = essais.find(x => x && VUES.has(x));
  return v ? `img/apercus/${v}.webp` : '';
}
/** La balise d'une vignette (classe : apercu en grand, mini à côté d'un choix) ; '' sans aperçu. */
export const imgApercu = (src, classe = 'apercu', alt = '') => src ? `<img class="${classe}" src="${src}" alt="${alt.replace(/"/g, '&quot;')}" loading="lazy" decoding="async">` : '';
