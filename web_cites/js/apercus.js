// ─────────────────────────────────────────────────────────────
//  Les aperçus des quartiers : photographiés dans le jeu (outils/apercus.mjs, à relancer quand les modèles changent), en vignettes
//  480 × 270 (img/apercus/<vue>.webp). Une vue par niveau (<type>_n1 à _n3), par spécialité au niveau 3 (<type>__<spé>), par paire de
//  spécialités (<type>__<spé1>__<spé2>, dans l'ordre d'inscription) et par ville pour son centre (centre__ville_<nom>,
//  et _e1 à _e6 pour ses étapes, du hameau à la grande ville).
// ─────────────────────────────────────────────────────────────
import { specialitesDe } from '../graphismes/ville/specialites.js';

const VUES = new Set([
  'aerodrome_n1', 'aerodrome_n2', 'aerodrome_n3', 'agricole__bio', 'agricole__bio__elevage', 'agricole__bio__irrigation', 'agricole__elevage',
  'agricole__irrigation', 'agricole__irrigation__elevage', 'agricole__vignoble', 'agricole__vignoble__bio', 'agricole__vignoble__elevage',
  'agricole__vignoble__irrigation', 'agricole_n1', 'agricole_n2', 'agricole_n3', 'aqueduc_n1', 'aqueduc_n2', 'aqueduc_n3', 'barrage_n1', 'barrage_n2',
  'bassin_n1', 'bassin_n2', 'bassin_n3',
  'barrage_n3', 'camp_n1', 'camp_n2', 'camp_n3', 'campus__medicale', 'campus__medicale__numerique', 'campus__medicale__observatoire',
  'campus__medicale__robotique', 'campus__numerique', 'campus__numerique__robotique', 'campus__observatoire', 'campus__observatoire__numerique',
  'campus__observatoire__robotique', 'campus__robotique', 'campus_n1', 'campus_n2', 'campus_n3', 'canal_n1', 'canal_n2', 'canal_n3',
  'centre__ville_bayonne', 'centre__ville_bayonne_e1', 'centre__ville_bayonne_e2', 'centre__ville_bayonne_e3', 'centre__ville_bayonne_e4',
  'centre__ville_bayonne_e5', 'centre__ville_bayonne_e6', 'centre__ville_bordeaux', 'centre__ville_bordeaux_e1', 'centre__ville_bordeaux_e2',
  'centre__ville_bordeaux_e3', 'centre__ville_bordeaux_e4', 'centre__ville_bordeaux_e5', 'centre__ville_bordeaux_e6', 'centre__ville_brest',
  'centre__ville_brest_e1', 'centre__ville_brest_e2', 'centre__ville_brest_e3', 'centre__ville_brest_e4', 'centre__ville_brest_e5',
  'centre__ville_brest_e6', 'centre__ville_clermontferrand', 'centre__ville_clermontferrand_e1', 'centre__ville_clermontferrand_e2',
  'centre__ville_clermontferrand_e3', 'centre__ville_clermontferrand_e4', 'centre__ville_clermontferrand_e5', 'centre__ville_clermontferrand_e6',
  'centre__ville_lille', 'centre__ville_lille_e1', 'centre__ville_lille_e2', 'centre__ville_lille_e3', 'centre__ville_lille_e4',
  'centre__ville_lille_e5', 'centre__ville_lille_e6', 'centre__ville_lyon', 'centre__ville_lyon_e1', 'centre__ville_lyon_e2', 'centre__ville_lyon_e3',
  'centre__ville_lyon_e4', 'centre__ville_lyon_e5', 'centre__ville_lyon_e6', 'centre__ville_marseille', 'centre__ville_marseille_e1',
  'centre__ville_marseille_e2', 'centre__ville_marseille_e3', 'centre__ville_marseille_e4', 'centre__ville_marseille_e5', 'centre__ville_marseille_e6',
  'centre__ville_montpellier', 'centre__ville_montpellier_e1', 'centre__ville_montpellier_e2', 'centre__ville_montpellier_e3',
  'centre__ville_montpellier_e4', 'centre__ville_montpellier_e5', 'centre__ville_montpellier_e6', 'centre__ville_nantes', 'centre__ville_nantes_e1',
  'centre__ville_nantes_e2', 'centre__ville_nantes_e3', 'centre__ville_nantes_e4', 'centre__ville_nantes_e5', 'centre__ville_nantes_e6',
  'centre__ville_nice', 'centre__ville_nice_e1', 'centre__ville_nice_e2', 'centre__ville_nice_e3', 'centre__ville_nice_e4', 'centre__ville_nice_e5',
  'centre__ville_nice_e6', 'centre__ville_paris', 'centre__ville_paris_e1', 'centre__ville_paris_e2', 'centre__ville_paris_e3',
  'centre__ville_paris_e4', 'centre__ville_paris_e5', 'centre__ville_paris_e6', 'centre__ville_strasbourg', 'centre__ville_strasbourg_e1',
  'centre__ville_strasbourg_e2', 'centre__ville_strasbourg_e3', 'centre__ville_strasbourg_e4', 'centre__ville_strasbourg_e5',
  'centre__ville_strasbourg_e6', 'centre__ville_toulouse', 'centre__ville_toulouse_e1', 'centre__ville_toulouse_e2', 'centre__ville_toulouse_e3',
  'centre__ville_toulouse_e4', 'centre__ville_toulouse_e5', 'centre__ville_toulouse_e6', 'commerce__affaires', 'commerce__affaires__luxe',
  'commerce__centre_commercial', 'commerce__centre_commercial__affaires', 'commerce__centre_commercial__luxe', 'commerce__centre_commercial__marche',
  'commerce__luxe', 'commerce__marche', 'commerce__marche__affaires', 'commerce__marche__luxe', 'commerce_n1', 'commerce_n2', 'commerce_n3',
  'culte_n1', 'culte_n2', 'culte_n3', 'dechets__decharge', 'dechets__incinerateur', 'dechets__incinerateur__decharge',
  'dechets__incinerateur__methanisation', 'dechets__incinerateur__recyclage', 'dechets__methanisation', 'dechets__methanisation__decharge',
  'dechets__recyclage', 'dechets__recyclage__decharge', 'dechets__recyclage__methanisation', 'dechets_n1', 'dechets_n2', 'dechets_n3',
  'dessalement_n1', 'dessalement_n2', 'dessalement_n3', 'diplomatique_n1', 'diplomatique_n2', 'diplomatique_n3', 'divertissement_n1',
  'divertissement_n2', 'divertissement_n3', 'energie__batteries', 'energie__batteries__fusion', 'energie__eolien', 'energie__eolien__batteries',
  'energie__eolien__fusion', 'energie__eolien__geothermie', 'energie__eolien__nucleaire', 'energie__eolien__solaire', 'energie__fusion',
  'energie__geothermie', 'energie__geothermie__batteries', 'energie__geothermie__fusion', 'energie__hydrogene', 'energie__intelligent',
  'energie__nucleaire', 'energie__nucleaire__batteries', 'energie__nucleaire__fusion', 'energie__nucleaire__geothermie', 'energie__solaire',
  'energie__solaire__batteries', 'energie__solaire__fusion', 'energie__solaire__geothermie', 'energie__solaire__nucleaire', 'energie__supra',
  'energie__thermique', 'energie__thermique__batteries', 'energie__thermique__eolien', 'energie__thermique__fusion', 'energie__thermique__geothermie',
  'energie__thermique__nucleaire', 'energie__thermique__solaire', 'energie_n1', 'energie_n2', 'energie_n3', 'entrepot_n1', 'entrepot_n2',
  'entrepot_n3', 'eolien_n1', 'eolien_n2', 'eolien_n3', 'epuration_n1', 'epuration_n2', 'epuration_n3', 'fusion_n1', 'fusion_n2', 'fusion_n3',
  'gare_n1', 'gare_n2', 'gare_n3', 'geothermie_n1', 'geothermie_n2', 'geothermie_n3', 'gouvernement_n1', 'gouvernement_n2', 'gouvernement_n3',
  'hopital_n1', 'hopital_n2', 'hopital_n3', 'industrie__chimie', 'industrie__electronique', 'industrie__electronique__chimie',
  'industrie__electronique__robotique', 'industrie__robotique', 'industrie__robotique__chimie', 'industrie_n1', 'industrie_n2', 'industrie_n3',
  'iter_n3', 'lac_n1', 'louvre_n3', 'marais_n1', 'militaire_n1', 'militaire_n2', 'militaire_n3', 'millau_n3', 'mine_aluminium_fonte_n2',
  'mine_aluminium_fonte_n3', 'mine_aluminium_n1', 'mine_aluminium_n2', 'mine_aluminium_n3', 'mine_charbon_fonte_n2', 'mine_charbon_fonte_n3',
  'mine_charbon_n1', 'mine_charbon_n2', 'mine_charbon_n3', 'mine_cuivre_fonte_n2', 'mine_cuivre_fonte_n3', 'mine_cuivre_n1', 'mine_cuivre_n2',
  'mine_cuivre_n3', 'mine_fer_fonte_n2', 'mine_fer_fonte_n3', 'mine_fer_n1', 'mine_fer_n2', 'mine_fer_n3', 'mine_lithium_fonte_n2',
  'mine_lithium_fonte_n3', 'mine_lithium_n1', 'mine_lithium_n2', 'mine_lithium_n3', 'mine_petrole_fonte_n2', 'mine_petrole_fonte_n3',
  'mine_petrole_n1', 'mine_petrole_n2', 'mine_petrole_n3', 'mine_uranium_fonte_n2', 'mine_uranium_fonte_n3', 'mine_uranium_n1', 'mine_uranium_n2',
  'mine_uranium_n3', 'mine_vide_n1', 'nucleaire_n1', 'nucleaire_n2', 'nucleaire_n3', 'observatoire_n3', 'parc_n1', 'parc_n2', 'parc_n3', 'phare_n3',
  'pontdugard_n3', 'port_n1', 'port_n2', 'port_n3', 'reserve_n1', 'reserve_n2', 'reserve_n3', 'residentiel__ecole', 'residentiel__ecoquartier',
  'residentiel__ecoquartier__ecole', 'residentiel__ecoquartier__luxe', 'residentiel__ecoquartier__pavillons', 'residentiel__ecoquartier__social',
  'residentiel__luxe', 'residentiel__luxe__ecole', 'residentiel__pavillons', 'residentiel__pavillons__ecole', 'residentiel__pavillons__luxe',
  'residentiel__social', 'residentiel__social__ecole', 'residentiel__social__luxe', 'residentiel__social__pavillons', 'residentiel_n1',
  'residentiel_n2', 'residentiel_n3', 'securite__commissariat', 'securite__pompiers', 'securite__pompiers__commissariat', 'securite_n1', 'securite_n2',
  'securite_n3', 'solaire_n1', 'solaire_n2', 'solaire_n3', 'spatioport_n1', 'spatioport_n2', 'spatioport_n3', 'theatre_n1', 'theatre_n2', 'theatre_n3',
  'thermique_n1', 'thermique_n2', 'thermique_n3', 'tourisme_n1', 'tourisme_n2', 'tourisme_n3', 'transports_n1', 'transports_n2', 'transports_n3',
  'usine_concert_n1', 'usine_concert_n2', 'usine_concert_n3', 'usine_lofts_n1', 'usine_lofts_n2', 'usine_lofts_n3', 'usine_musee_n1', 'usine_musee_n2',
  'usine_musee_n3', 'vagues_n1', 'vagues_n2', 'vagues_n3'
]);

/** Le nom d'une ville dans celui de sa vignette : « Clermont-Ferrand » → clermontferrand. */
export const slugVille = (nom) => nom.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
/** L'aperçu le plus proche d'un quartier : son type, son niveau, ses spécialités (ids) et le nom de son île (pour son
 *  centre-ville ; etape : 1 à 7, la taille de la ville). Rend l'adresse de la vignette, ou '' s'il n'y en a pas. */
export function apercu(type, niveau = 1, specs = [], ile = '', etape = 0) {
  const ordre = specialitesDe(type).map(s => s.id), sp = specs.filter(x => ordre.includes(x)).sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b));
  const lieu = type === 'centre' && 'ville_' + slugVille(ile || 'Paris');
  const essais = [lieu && etape && `centre__${lieu}_e${etape}`, lieu && `centre__${lieu}`, sp.length > 1 && `${type}__${sp.join('__')}`, ...sp.map(x => `${type}__${x}`), `${type}_n${Math.min(3, Math.max(1, niveau))}`, `${type}_n3`, type === 'mine' && 'mine_charbon_n1', type === 'centre' && 'centre__ville_paris'];
  const v = essais.find(x => x && VUES.has(x));
  return v ? `img/apercus/${v}.webp` : '';
}
/** La balise d'une vignette (classe : apercu en grand, mini à côté d'un choix) ; '' sans aperçu. */
export const imgApercu = (src, classe = 'apercu', alt = '') => src ? `<img class="${classe}" src="${src}" alt="${alt.replace(/"/g, '&quot;')}" loading="lazy" decoding="async">` : '';
