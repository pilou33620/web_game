// Vérifie les règles des spécialités (js/specialites/) : format, valeurs connues, et mêmes spécialités que le moteur.
//   node tests/specialites.mjs [famille]   (le moteur : ../../web_engine_3D, ou la variable MOTEUR, sinon graphismes/)
import { existsSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import { join } from 'path';
import { RES, VOISINAGE, TECHS, BONUS_ILE, PROFILS, FAMILLES, TYPES } from '../js/donnees.js';
import digues from '../js/specialites/digues.js';
const ici = fileURLToPath(new URL('..', import.meta.url));
const moteur = [process.env.MOTEUR && join(process.env.MOTEUR, 'src/engine/Specialites.js'), join(ici, '../../web_engine_3D/src/engine/Specialites.js'), join(ici, 'graphismes/engine/Specialites.js')].find(f => f && existsSync(f));
const { SPECIALITES: VISUELS } = moteur ? await import(pathToFileURL(moteur)) : { SPECIALITES: null };
const voulues = process.argv[2] ? [process.argv[2]] : Object.keys(FAMILLES), err = [];
const cles = (o, ok, ou) => { for (const k of Object.keys(o || {})) if (!ok.includes(k)) err.push(`${ou} : clé inconnue « ${k} »`); };
const res = (o, ou) => { for (const [k, v] of Object.entries(o || {})) { if (!RES[k]) err.push(`${ou} : ressource inconnue ${k}`); if (typeof v !== 'number') err.push(`${ou}.${k} n'est pas un nombre`); } };
for (const f of voulues) {
  const liste = [...(await import(`../js/specialites/${f}.js`)).default, ...digues.filter(s => FAMILLES[f].includes(s.base))]; // (la digue, commune, en plus des 3 ou 4)
  for (const b of FAMILLES[f]) {
    const l = liste.filter(s => s.base === b), ids = l.map(s => s.id);
    const n = l.filter(s => s.id !== 'digue').length; if (n < 3 || n > (b === 'residentiel' || b === 'agricole' ? 5 : 4)) err.push(`${f}/${b} : ${n} spécialités (3 ou 4 voulues, 5 pour le résidentiel avec l’école et l’agricole avec les silos)`);
    if (new Set(ids).size !== ids.length) err.push(`${f}/${b} : identifiants en double`);
    if (VISUELS) { const v = (VISUELS[b] || []).map(x => x.id); if (v.join() !== ids.join()) err.push(`${f}/${b} : le moteur a [${v}], les règles [${ids}] (mêmes ids, même ordre)`); }
    if (!TYPES[b]) err.push(`${f} : base inconnue ${b}`);
  }
  for (const s of liste) {
    const ou = `${f}/${s.base}~${s.id}`;
    if (!FAMILLES[f].includes(s.base)) err.push(`${ou} : base hors de la famille`);
    cles(s, ['base', 'id', 'nom', 'icone', 'cout', 'entretien', 'tech', 'plus', 'moins', 'effets', 'mult', 'voisinage', 'sensibilite', 'bonus', 'profils', 'bord', 'pointe'], ou);
    for (const [k, v] of Object.entries(s.sensibilite || {})) { if (!VOISINAGE[k]) err.push(`${ou} : sensibilité inconnue ${k}`); if (typeof v !== 'number') err.push(`${ou}.sensibilite.${k} n'est pas un nombre`); }
    for (const k of ['nom', 'icone', 'plus', 'moins']) if (typeof s[k] !== 'string' || !s[k]) err.push(`${ou} : ${k} manque`);
    if (!(s.cout > 0) || !(s.entretien >= 0)) err.push(`${ou} : cout / entretien`);
    if (s.tech != null && !TECHS.some(t => t.id === s.tech)) err.push(`${ou} : technologie inconnue ${s.tech}`);
    cles(s.effets, ['logement', 'emplois', 'prod', 'conso', 'besoin', 'loisir', 'attrait', 'hotel', 'transport', 'recherche', 'impots', 'bonheur'], ou + '.effets');
    for (const k of ['prod', 'conso', 'besoin']) res(s.effets?.[k], `${ou}.effets.${k}`);
    cles(s.mult, ['logement', 'emplois', 'prod', 'conso', 'entretien', 'loisir', 'attrait', 'hotel', 'transport', 'recherche'], ou + '.mult');
    for (const [k, v] of Object.entries(s.voisinage || {})) { if (!VOISINAGE[k]) err.push(`${ou} : voisinage inconnu ${k}`); if (!Array.isArray(v) || v.length !== 2 || v.some(x => typeof x !== 'number')) err.push(`${ou}.voisinage.${k} : [intensité, rayon]`); }
    cles(s.bonus, Object.keys(BONUS_ILE), ou + '.bonus');
    for (const p of s.profils || []) if (!PROFILS[p]) err.push(`${ou} : profil inconnu ${p}`);
  }
}
console.log(err.length ? 'ÉCHEC spécialités\n  ' + err.join('\n  ') : `OK  spécialités (${voulues.join(', ')})${VISUELS ? '' : ' — moteur introuvable : identifiants non comparés'}`);
process.exit(err.length ? 1 : 0);
