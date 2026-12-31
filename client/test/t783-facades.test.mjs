// T783, étape 2 : les façades de `bourbon`. Creux réels, treize travées au ministère, balustres et barreaux ajourés, rez-de-chaussée sans boutique.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { charger } from './lieu/index.mjs';

let p, objets;
/** Première rencontre d'un rayon horizontal ou non, repère de la simulation : [maille, distance]. */
const tirer = (de, vers, loin, noms) => {
  const r = new THREE.Raycaster(new THREE.Vector3(de[0], de[2], -de[1]), new THREE.Vector3(vers[0], vers[2], -vers[1]).normalize(), 0, loin);
  return objets.filter(o => !noms || noms.some(n => o.name.startsWith(n))).flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance])).sort((a, b) => a[1] - b[1])[0] ?? null;
};
/** Profondeur derrière le nu du mur a → b (vu de la rue, a à gauche), tous les 5 cm à la hauteur z ; négative : en avant. */
const coupe = (a, b, z) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [t[1], -t[0]], r = [];
  for (let k = 0.025; k < l; k += 0.05) { const h = tirer([a[0] + t[0] * k + n[0] * 3, a[1] + t[1] * k + n[1] * 3, z], [-n[0], -n[1], 0], 6); r.push(h ? h[1] - 3 : null); }
  return r;
};
/** Les suites de mesures à 0,3 à 0,45 m derrière `nu` : le nombre des baies et leur largeur. */
const baies = (c, nu = 0) => { const r = []; let n = 0; for (const v of [...c, 0]) { if (v !== null && v >= nu + 0.3 && v <= nu + 0.45) n++; else { if (n > 8) r.push(n * 0.05); n = 0; } } return r; };

beforeAll(async () => {
  p = (await charger('bourbon', true, process.env.T783_PAQUET && { fichier: process.env.T783_PAQUET, version: Number(process.env.T783_VERSION) })).paquet;
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('ministère : treize travées sur le quai aux deux étages, baies en retrait de 0,3 à 0,45 m, colonnes en avant du nu', () => {
  for (const z of [4.5, 12.5]) {
    const c = coupe([-160.9, -462.5], [-195.8, -474.7], z), b = baies(c); expect(b, `à ${z} m`).toHaveLength(13); for (const l of b) expect(l).toBeGreaterThan(1.1);
    let avant = 0; for (let i = 1; i < c.length; i++) if (c[i] !== null && c[i] < -0.2 && !(c[i - 1] !== null && c[i - 1] < -0.2)) avant++;
    expect(avant, 'colonnes').toBe(14);
  }
});

it('ministère : une grande porte cintrée au milieu de chaque pavillon', () => {
  for (const [a, b] of [[[-148.9, -454.2], [-158.4, -457.6]], [[-200.6, -471.9], [-210.6, -475.4]]]) { const l = baies(coupe(a, b, 3)); expect(l).toHaveLength(1); expect(l[0]).toBeGreaterThan(2.2); }
});

it('Lassay : les baies cintrées du rez-de-chaussée sont creuses ; galerie des fêtes : six arcades', () => {
  expect(baies(coupe([-89.5, -442.5], [-122.6, -453.3], 3))).toHaveLength(11); expect(baies(coupe([-67.3, -436.6], [-89.3, -443.1], 3))).toHaveLength(7);
  // la galerie fait partie du socle, posé 22 cm derrière l'emprise relevée
  expect(baies(coupe([-41.7, -428.9], [-67, -436.8], 3), 0.22)).toHaveLength(6);
});

it('immeuble du boulevard Saint-Germain longé par le trottoir : fenêtres creuses au rez-de-chaussée et à l\'étage', () => {
  for (const [z, n] of [[2.6, 7], [7, 8]]) expect(baies(coupe([76.6, -414.3], [78.5, -439.7], z)), `à ${z} m`).toHaveLength(n);
});

it('aucune boutique inventée : ni maille de boutique, ni enseigne, ni banne', () => {
  expect(p.mailles.filter(m => /boutique|enseigne|devanture|banne/.test(m.nom)).map(m => m.nom)).toEqual([]);
});

it('parapets du pont ajourés : entre les dés, seule la balustrade arrête le regard ; des dalles pleines plus loin sur les quais', () => {
  const vus = { fers: 0, pierre: 0 };
  for (let y = -186; y > -330; y -= 0.25) { const h = tirer([10, y, 0.6], [1, 0, 0], 12, ['bourbon-fers', 'bourbon-pont']); if (h) vus[h[0] === 'bourbon-fers' ? 'fers' : 'pierre']++; }
  expect(vus.fers / (vus.fers + vus.pierre)).toBeGreaterThan(0.7);
  for (let x = 34; x < 70; x += 2) expect(tirer([x, -345, 0.6], [0, 1, 0], 12, ['bourbon-fers', 'bourbon-pont'])?.[0], `${x}`).toBe('bourbon-pont');
});
