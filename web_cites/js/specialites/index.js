// Toutes les spécialités du jeu, famille par famille.
import residentiel from './residentiel.js';
import commerce from './commerce.js';
import industrie from './industrie.js';
import agricole from './agricole.js';
import energie from './energie.js';
import campus from './campus.js';
import services from './services.js';
import loisirs from './loisirs.js';
import transports from './transports.js';
import mobilite from './mobilite.js';
import digues from './digues.js'; // (commune à plusieurs familles : en dernier, comme dans le moteur)

export const SPECIALITES = [...residentiel, ...commerce, ...industrie, ...agricole, ...energie, ...campus, ...services, ...loisirs, ...transports, ...mobilite, ...digues];
/** Les spécialités d'un quartier de base. */
export const specialitesDe = (base) => SPECIALITES.filter(s => s.base === base);
/** Une spécialité par sa base et son identifiant. */
export const specialite = (base, id) => SPECIALITES.find(s => s.base === base && s.id === id);
