// T573 : contre un palais des Champs-Élysées ou un mur du jardin, le joueur reste dans l'image, à distance lisible, et la caméra hors des murs, sans saut
// d'une image à l'autre. Banc commun de t573.test.mjs (Champs-Élysées et rues) et t573-jardin.test.mjs (Tuileries), T768. La caméra est celle du jeu (`viser` de lieu/cadre.mjs, qui rejoue `ecarterDuMur`), les murs sont ceux des paquets.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { staticGap } from '@shared/world';
import { dansAire } from '@shared/zones';
import { camera, chargerLieux, faceEntre, ouvrir, points, poser, viser } from './lieu/cadre.mjs';
import { solidesPres } from './solides-pres.mjs';
import { foot } from '../src/tuning';
import { PRES_MIN, TAGS_MUR, TAGS_PALAIS } from '../src/zones/camera-mur';

const RUES = [['tronchet', 2], ['haussmann', 2]], TAGS = { champs: TAGS_PALAIS, tuileries: TAGS_MUR }, V = new THREE.Vector3(), DT = 1 / 60;
const PTS = {};
/** T1120 : distance de la caméra à la poitrine, au plus court : celle d'une caméra à PRES_MIN du joueur (2,5 m quand elle partait de 4,7 m). */
const PLUS_PRES = Math.hypot(PRES_MIN, foot.camHeight - 1.1) - 0.03;
const mursDe = (o, tags) => o.solides.filter(s => tags.has(s.tag) && s.z > 1.75);
/** Le segment, en hauteur aussi, traverse-t-il un mur ? */
const barre = (murs, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; if (murs.some(s => z < s.z && staticGap(s, x, y) < 0)) return true; } return false; };
/** Ce qui ne va pas dans la vue posée, ou rien ; `pres7(x, y)` : les murs dont ceux à moins de 7 m. */
function defauts(pres7, x, y) {
  const c = camera.position, r = [], cam = [c.x, -c.z, c.y], pres = pres7(x, y).filter(s => staticGap(s, x, y) < 7);
  if (pres.some(s => c.y < s.z && staticGap(s, cam[0], cam[1]) <= 0)) r.push('dans un mur');
  // tête, poitrine, bassin : dans le cadre et sans mur devant
  const P = [1.7, 1.2, 0.95].map(z => V.set(x, z, -y).project(camera).clone());
  if (P.some(p => p.z > 1 || Math.abs(p.x) > 0.8 || Math.abs(p.y) > 0.97)) r.push('hors du cadre');
  if ([1.7, 1.2].some(z => barre(pres, [x, y, z], cam))) r.push('caché');
  const d = Math.hypot(cam[0] - x, cam[1] - y, c.y - 1.1); if (d < PLUS_PRES || d > 6) r.push('distance');
  // les coins du plan proche
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.set(a, b, -1).unproject(camera); if (pres.some(s => V.y < s.z && staticGap(s, V.x, -V.z) < 0)) { r.push('plan proche'); break; } }
  return r;
}

/** Les poses serrées contre un mur, puis une sur trois du reste. */
const poses = (nom, murs) => { const pres4 = solidesPres(murs, 4); return PTS[nom].filter(([x, y], i) => { const d = Math.min(...pres4(x, y).map(s => staticGap(s, x, y))); return d < 1 || d < 4 && i % 3 === 0; }); };

/** Les essais d'un lieu bordé de murs pleins, ou ceux des rues. */
export const essais = quoi => describe('T573 : le joueur reste dans l\'image contre les murs pleins', () => {
  // avant : hors du cadre dans une pose sur sept aux Champs-Élysées, une sur six au jardin
  const nom = quoi, tags = TAGS[nom];
  // avant d'ouvrir un lieu : `points` défait ce qu'`ouvrir` a inscrit
  beforeAll(async () => { await chargerLieux(); for (const [n, p] of tags ? [[nom, 1.5]] : RUES) PTS[n] = points(n, p, p); }, 120000);
  if (tags) it(`${nom} : contre chaque mur, à tous les caps`, () => {
    const o = ouvrir(nom), murs = mursDe(o, tags), pres7 = solidesPres(murs, 7), P = poses(nom, murs), faux = {}; let serre = 0;
    for (const [x, y] of P) for (let k = 0; k < 16; k++) { poser(o, x, y, k * Math.PI / 8); if (Math.hypot(camera.position.x - x, -camera.position.z - y) < 1) serre++; for (const q of defauts(pres7, x, y)) (faux[q] ??= []).push([x, y, k * 22.5]); }
    expect(P.length).toBeGreaterThan(400); expect(serre, 'poses sans recul').toBeGreaterThan(100); expect(faux).toEqual({});
  }, 120000);
  // sans la marge `TENUE.relief`, une pose sur onze montrait l'envers d'un pilastre
  if (nom === 'champs') it('champs : la caméra ne passe presque jamais derrière une moulure dessinée', () => {
    const o = ouvrir('champs'), murs = mursDe(o, tags), touche = solidesPres(murs, 0.5), P = poses('champs', murs).filter((_, i) => i % 3 === 0); let n = 0, faux = 0;
    for (const [x, y] of P) for (let k = 0; k < 16; k++) { poser(o, x, y, k * Math.PI / 8); n++;
      if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => { V.set(a, b, -1).unproject(camera); return touche(V.x, -V.z).some(s => staticGap(s, V.x, -V.z) < 0.5) && faceEntre(o, x, y, 1.3, V.x, -V.z, V.y); })) faux++; }
    expect(faux / n, `${faux} sur ${n}`).toBeLessThan(0.05);
  }, 120000);
  // avant : jusqu'à 4,45 m d'une image à l'autre
  if (tags) it(`${nom} : pas de saut en tournant ni en marchant, ni joueur perdu`, () => {
    const o = ouvrir(nom), murs = mursDe(o, tags), pres7 = solidesPres(murs, 7), genent = solidesPres(o.solides, 0.3), libre = (x, y) => dansAire(x, y, 0.3) && !genent(x, y).some(s => staticGap(s, x, y) < 0.3), P = poses(nom, murs).filter((_, i) => i % 12 === 0), S = [], q = new THREE.Quaternion(), av = new THREE.Vector3();
    let x0 = 0, y0 = 0, pire = [0], tour = [0]; const faux = {};
    // déplacement de la caméra par rapport au joueur, et rotation, en une image
    const pas = (x, y, h, cle) => { av.copy(camera.position); av.x += x - x0; av.z -= y - y0; q.copy(camera.quaternion); viser(o, x, y, h, DT); x0 = x; y0 = y;
      const d = av.distanceTo(camera.position), a = q.angleTo(camera.quaternion) * 180 / Math.PI; S.push(d); if (d > pire[0]) pire = [d, cle]; if (a > tour[0]) tour = [a, cle]; for (const z of defauts(pres7, x, y)) if (z !== 'caché' && z !== 'plan proche') (faux[z] ??= []).push(cle); };
    const partir = (x, y, h) => { poser(o, x, y, h); x0 = x; y0 = y; };
    for (const [x, y] of P) {
      // un tour sur place, à 2 rad/s ; puis courir droit, à 6,2 m/s, la caméra derrière ou de travers
      partir(x, y, 0); for (let h = 0; h < 2 * Math.PI; h += 2 * DT) pas(x, y, h, `tour en ${x} ${y}, cap ${h}`);
      for (let k = 0; k < 8; k++) for (const e of [0, 1]) { const a = k * Math.PI / 4; partir(x, y, a + e); for (let i = 1; i < 60; i++) { const u = x + Math.cos(a) * i * 6.2 * DT, v = y + Math.sin(a) * i * 6.2 * DT; if (!libre(u, v)) break; pas(u, v, a + e, `course de ${x} ${y}, cap ${k * 45}, caméra à ${e}, image ${i}`); } }
    }
    S.sort((a, b) => a - b); expect(S.length).toBeGreaterThan(20000); expect(faux).toEqual({}); expect(pire[0], pire[1]).toBeLessThan(1.1); expect(S[Math.floor(S.length * 0.999)]).toBeLessThan(0.7); expect(tour[0], tour[1]).toBeLessThan(26);
  }, 120000);
  if (nom === 'rues') it('les rues gardent leur règle : dos à une façade, la caméra à PRES_MIN au moins, à sa hauteur, le joueur dans le cadre', () => {
    for (const [nom] of RUES) {
      const o = ouvrir(nom), P = PTS[nom].filter(([x, y]) => !dansAire(x, y, 1.5)), faux = []; expect(P.length).toBeGreaterThan(50);
      for (const [x, y] of P) for (let k = 0; k < 16; k++) { poser(o, x, y, k * Math.PI / 8); const c = camera.position; if (c.y !== foot.camHeight || Math.hypot(c.x - x, -c.z - y) < PRES_MIN - 1e-6 || defauts(() => [], x, y).length) faux.push([nom, x, y, k * 22.5]); }
      expect(faux).toEqual([]);
    }
  }, 120000);
});
