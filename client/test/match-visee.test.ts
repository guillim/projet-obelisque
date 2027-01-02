// T1490 : l'aide à la visée. Un trait dévié de 20° à l'écran va au coéquipier ou au but voulu ; un trait de travers à 6 m d'Arsenal fait courir puis
// glisser ; la lecture sous le doigt ne change rien au match et ne crée aucun objet ; le pouce moyen (match-pouce.ts) tient ses bornes.
import './faux-page';
import { expect, it } from 'vitest';
import { creerMatch, empreinte, jouerTrait, passerEntree, pasMatch, viserTrait } from '@shared/match';
import { LU } from '@shared/match-trait';
import { GESTE, ORDRE, PAS, PHASE, type Match } from '@shared/match-types';
import { brancherTraits, lireVisee, visee } from '../src/jeu/match-traits';
import { monterMarques } from '../src/jeu/match-marques';
import { camera as vraie } from '../src/jeu/monde';
import { objets, reguliers } from './jauge-alloc';
import { bilan, camera, traitEcran, vu } from './match-pouce';

const REPOS = { x: 0, y: 0 }, DEVIE = [20, -20].map(d => d * Math.PI / 180);
/** En jeu, le ballon au joueur dirigé en (x, y) ; tous les autres loin derrière, prêts à être placés. */
function scene(x: number, y: number) {
  const m = creerMatch(3); passerEntree(m);
  let n = 0; while (!(m.phase === PHASE.jeu && m.balle.porteur >= 0 && m.balle.porteur < 11) && n++ < 3000) pasMatch(m, REPOS);
  const i = m.balle.porteur;
  for (let j = 0; j < 22; j++) placer(m, j, -45 + (j % 6), -28 + 2.5 * j);
  (m as Match & { actif: number }).actif = i; placer(m, i, x, y); m.balle.x = x; m.balle.y = y; m.balle.z = 0.11;
  const c = camera(); c.suivre(m, true); for (let k = 0; k < 90; k++) c.suivre(m);
  return { m, i, c: c.c };
}
function placer(m: Match, j: number, x: number, y: number): void { m.x[j] = m.px[j] = x; m.y[j] = m.py[j] = y; const v = m as Match & { vx: Float64Array; vy: Float64Array }; v.vx[j] = v.vy[j] = 0; }
/** Le trait vers (x, y, z), dévié de `a` radians à l'écran et long de `l` fois la cible. */
function devie(s: ReturnType<typeof scene>, x: number, y: number, z: number, a: number, l = 1) {
  const p = vu(s.c, s.m, x, y, z), t = Math.atan2(p[1], p[0]) + a, d = Math.min(300, Math.hypot(p[0], p[1])) * l;
  return traitEcran(s.c, s.m, Math.cos(t) * d, Math.sin(t) * d);
}

it('20° de travers à l\'écran : la passe va au coéquipier, le tir au but, sans toucher au match', () => {
  for (const a of DEVIE) for (const l of [0.7, 1.3]) {
    const s = scene(-5, 0), j = s.i === 9 ? 8 : 9, k = s.i === 7 ? 6 : 7; placer(s.m, j, 7, 9); placer(s.m, k, -16, -10);
    const avant = empreinte(s.m), t = devie(s, 7, 9, 0.9, a, l);
    expect(viserTrait(s.m, t), `passe ${a} ${l}`).toBe(ORDRE.passe); expect(LU.vers).toBe(j); expect(empreinte(s.m)).toBe(avant);
    const b = scene(34, 6), v = devie(b, 52.5, 0, 1, a, l), h = empreinte(b.m);
    expect(viserTrait(b.m, v), `tir ${a} ${l}`).toBe(ORDRE.tir); expect(Math.abs(LU.y)).toBeLessThan(3.5); expect(empreinte(b.m)).toBe(h);
  }
});

it('un trait de travers à 6 m : il court au ballon, ne se jette pas dans le vide, puis glisse', () => {
  const s = scene(0, 0), m = s.m, i = s.i, p = 20;
  placer(m, p, 6, 0); m.balle.porteur = p; m.balle.x = 5.4; placer(m, i, 0, 0);
  // vers son propre camp : peu importe
  expect(jouerTrait(m, traitEcran(s.c, m, -30, 8))).toBe(ORDRE.tacle);
  let parti = -1;
  for (let k = 0; k < 1.6 / PAS && parti < 0; k++) { pasMatch(m, REPOS); if (m.geste[i] === GESTE.tacle) parti = Math.hypot(m.balle.x - m.x[i], m.balle.y - m.y[i]); }
  expect(parti, 'glissade partie de près').toBeGreaterThan(0); expect(parti).toBeLessThan(5);
  expect(m.actif).toBe(i); expect(m.x[i]).toBeGreaterThan(0.5);
});

it('le doigt posé : la cible se lit à chaque image, sans rien jouer ni créer', () => {
  const s = scene(-5, 0), m = s.m, j = s.i === 9 ? 8 : 9; placer(m, j, 7, 9);
  const ecoute: Record<string, (e: unknown) => void> = {};
  const z = { addEventListener: (n: string, f: (e: unknown) => void) => { ecoute[n] = f; }, setPointerCapture() {}, classList: { add() {}, remove() {}, toggle() {} } };
  const g = { clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, lineWidth: 0, strokeStyle: '', lineCap: '', lineJoin: '' };
  brancherTraits(z as never, { getContext: () => g, style: {}, width: 0, height: 0 } as never);
  vraie.aspect = innerWidth / innerHeight; vraie.fov = s.c.fov; vraie.position.copy(s.c.position); vraie.quaternion.copy(s.c.quaternion); vraie.updateProjectionMatrix(); vraie.updateMatrixWorld();
  const p = vu(vraie, m, 7, 9, 0.9), k = innerWidth / 844, doigt = (n: string, q: number, t: number) => ecoute[n]({ pointerId: 1, clientX: 400 + p[0] * q * k, clientY: 200 - p[1] * q * k, timeStamp: t, preventDefault() {} });
  doigt('pointerdown', 0, 0); for (let q = 1; q <= 8; q++) doigt('pointermove', q / 8, q * 25);
  const marques = monterMarques(), avant = empreinte(m), image = () => { lireVisee(m); marques.image(m, 1, true, visee); };
  image(); expect(visee.ordre).toBe(ORDRE.passe); expect(visee.vers).toBe(j); expect(marques.groupe.getObjectByName('match-receveur')!.visible).toBe(true);
  const o = reguliers(image, 600, 5000, 3); expect(o.parAppel, 'aucun objet par image').toBeLessThan(0.5);
  const garde: number[][] = []; expect(objets(() => { image(); garde[0] = [1, 2]; }).parAppel, 'témoin').toBeGreaterThan(0.9);
  expect(empreinte(m)).toBe(avant);
  ecoute.pointercancel({ pointerId: 1 }); image(); expect(visee.ordre).toBe(ORDRE.rien);
  // en défense, l'anneau rouge va sous le porteur ; devant le but, l'anneau jaune se lève dans la cage
  visee.ordre = ORDRE.tacle; visee.vers = 12; marques.image(m, 1, true, visee); expect(marques.groupe.getObjectByName('match-adverse')!.visible).toBe(true);
  visee.ordre = ORDRE.tir; visee.x = 52.5; visee.y = 2.7; visee.z = 1; marques.image(m, 1, true, visee); expect(marques.groupe.getObjectByName('match-cage')!.position.y).toBe(1);
  marques.liberer();
}, 120_000);

// 57 % compris, 75 % de passes, 34 % de tacles gagnants sans l'aide (1 000 matchs) ; avec : 82, 82, 61 et 69 % de tirs cadrés.
// 24 matchs, graines 1 à 24 (25 s au plus sur machine chargée). Dispersion sur 8 lots consécutifs de 24 (graines 1 à 192) : bon geste 96,4 à 97,5,
// compris 80,3 à 84,9, passes 80,3 à 84,4, tacles 54,5 à 64,1, cadrés 63,2 à 71,2 %, buts d'Arsenal 28 à 47
it('le pouce moyen voit sortir ce qu\'il voulait', () => {
  const s = bilan(1, 25), tot = s.voulu[1] + s.voulu[2] + s.voulu[3], ok = s.compris[1] + s.compris[2] + s.compris[3];
  expect(s.geste / tot, 'bon geste').toBeGreaterThan(0.94); expect(ok / tot, 'compris').toBeGreaterThan(0.76);
  expect(s.reussies / s.passes, 'passes').toBeGreaterThan(0.77); expect(s.gagnes / s.tacles, 'tacles').toBeGreaterThan(0.5);
  expect(s.cadres / s.tirs, 'tirs cadrés').toBeGreaterThan(0.55); expect(s.cadres / s.tirs).toBeLessThan(0.85);
  expect(s.contre, 'Arsenal marque encore').toBeGreaterThan(20);
}, 180_000);
