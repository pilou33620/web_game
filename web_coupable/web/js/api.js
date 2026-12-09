// ─────────────────────────────────────────────────────────────
//  Le lien avec le moteur Rust : une manche tourne sur le serveur, l'interface en reçoit les images au fil
//  du jeu. Les coupables ne sont connus qu'au verdict.
// ─────────────────────────────────────────────────────────────
import { CANAUX } from './donnees.js';

async function post(quoi, corps) {
  const r = await fetch('api/' + quoi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const v = await r.json();
  if (!r.ok || v.ok === false) throw new Error(v.msg || `erreur ${r.status}`);
  return v;
}
function entiers(b64) {
  const s = atob(b64), o = new Uint8Array(s.length);
  for (let k = 0; k < s.length; k++) o[k] = s.charCodeAt(k);
  return new Int16Array(o.buffer, 0, o.length >> 1);
}

/** Une manche : { type: 'campagne', id } ou { type: 'infini', niveau }. Rend l'objet que dessinent rendu.js et jeu.js. */
export async function creerManche(demande) {
  const m = await post('manche', demande);
  const P = { ...m, histo: [], histoV: [], objets: [], tEvenement: -1, fini: false, vLooks: 0, enCours: null };
  P.agents = m.agents.map(a => ({ ...a, mort: -1 }));
  await pomper(P, 60);
  return P;
}

/** Fait avancer la simulation jusqu'à l'image « jusqua » (une requête à la fois). */
export function pomper(P, jusqua) {
  if (P.fini || P.histo.length > jusqua) return P.enCours || Promise.resolve();
  if (P.enCours) return P.enCours;
  P.enCours = post('avancer', { id: P.id, depuis: P.histo.length, jusqua: jusqua + 30 }).then(r => {
    const n = P.agents.length, im = entiers(r.images), nv = P.voitures ? P.voitures.length : 0, iv = entiers(r.voitures);
    for (let k = 0; k < r.n - r.depuis; k++) {
      const f = new Float32Array(n * CANAUX);
      for (let j = 0; j < f.length; j++) f[j] = im[k * f.length + j] / 1000;
      P.histo[r.depuis + k] = f;
      if (nv) P.histoV[r.depuis + k] = Array.from(iv.subarray(k * nv, (k + 1) * nv), z => z / 1000);
    }
    P.objets = r.objets.map(o => ({ ...o, t: o.t ?? Infinity }));
    if (r.bombe != null) P.objets[r.bombe].bombe = true;
    for (const d of r.morts) { P.agents[d.i].mort = d.t; if (P.victime === undefined) P.victime = d.i; }
    for (const l of r.looks) if (!P.agents[l.i].look2) { Object.assign(P.agents[l.i], { look2: l.look2, tLook2: l.t }); P.vLooks++; }
    P.tEvenement = r.tEvenement; P.fini = r.fini;
  }).finally(() => { P.enCours = null; });
  return P.enCours;
}

export const alerter = (P, i) => post('alerter', { id: P.id, i }).catch(() => {});
export const question = (P) => post('question', { id: P.id });

/** Arrestation (i, au temps t) ou réponse (choix : les bonshommes désignés) : le verdict complète la manche. */
export async function verdict(P, quoi) {
  const v = await post(quoi.choix ? 'repondre' : 'arreter', { id: P.id, ...quoi });
  Object.assign(P, { coupables: v.coupables, sus: v.suspects, signesTous: v.signes, piege: v.piege, piegeManque: v.piegeManque, mefiance: v.mefiance, fenetre: { de: v.fenetre[0], a: v.fenetre[1] } });
  if (v.tEvenement > 0) P.tEvenement = v.tEvenement;
  return v;
}
