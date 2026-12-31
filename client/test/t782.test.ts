// T782 (B716) : le lointain du sud coupé en pièces que les lieux `bourbon`, `esplanade` et `invalides` éteignent par `remplace`. Le jeu entier est
// chargé sans navigateur (faux-page.ts) : chaque contrôle lit la scène construite, pièce montrée puis cachée comme zones.ts le fait (`visible`).
import './faux-page';
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { VRAIS } from '../src/decor/notables-loin';
import { PLIS, trianglesRive } from '../src/decor/rive-loin';
import { BOURBON, ESPLANADE } from '../src/decor/sud-loin';

const NOMS = ['pont-loin', 'bourbon-loin', 'bourbon-massifs', 'esplanade-loin', 'esplanade-massifs', 'dome-loin'];
let S: THREE.Scene, ville: THREE.Mesh, ferme: number[];
const mesh = (nom: string) => S.getObjectByName(nom) as THREE.InstancedMesh;
const rendre = () => S.onBeforeRender(null as never, S, new THREE.PerspectiveCamera(), null as never, null as never, null as never);
/** La liste d'indices de la ville telle qu'elle part au GPU. */
const indices = () => { (ville.onBeforeRender as () => void)(); return Array.from(ville.geometry.index!.array); };
/** Emprise de chaque triangle qui a une surface : [x0, x1, y0, y1]. */
const emprises = (ix: number[]) => { const p = ville.geometry.attributes.position.array, out: number[][] = [];
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; if (a === b || b === c) continue;
    const X = [a, b, c].map(v => p[3 * v]), Y = [a, b, c].map(v => -p[3 * v + 2]); out.push([Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]); }
  return out; };
/** Triangles qui entrent de plus de 2 cm dans un rectangle. */
const entrent = (ix: number[], q: { x: readonly number[]; y: readonly number[] }) => emprises(ix).filter(([a, b, c, d]) => b > q.x[0] + 0.02 && a < q.x[1] - 0.02 && d > q.y[0] + 0.02 && c < q.y[1] - 0.02).length;

beforeAll(async () => {
  await import('../src/jeu/crochets'); S = (await import('../src/jeu/monde')).scene; await import('../src/jeu/rendu');
  ville = mesh('lointain-ville'); ferme = indices();
});

it('les six pièces sont là, une fois chacune, et ne dessinent rien', () => {
  for (const nom of NOMS) { const l: THREE.Object3D[] = []; S.traverse(o => { if (o.name === nom) l.push(o); }); expect(l.length, nom).toBe(1);
    const m = l[0] as THREE.Mesh; if (m.isMesh) { expect(Array.isArray(m.material), nom).toBe(true); expect(m.geometry.groups.length + m.geometry.index!.count, nom).toBe(0); } }
});

it('`bourbon-loin` : plus un triangle de la ville dans son cadre, rien ne bouge dehors sauf les voisins resserrés au bord, et tout revient', () => {
  const b = mesh('bourbon-loin'), cadre = { x: [-296.9, BOURBON.x[1]], y: BOURBON.y }, serre = ville.geometry.userData.serre as Map<number, number>;
  expect(entrent(ferme, cadre)).toBeGreaterThan(500);
  const T = new Set(PLIS['bourbon-loin'](ville.geometry)); let bouges = 0;
  b.visible = false; const ouvert = indices();
  expect(entrent(ouvert, cadre)).toBe(0);
  for (let i = 0; i < ferme.length; i += 3) { const v = ferme.slice(i, i + 3), w = ouvert.slice(i, i + 3);
    if (!T.has(i)) { expect(w).toEqual(v); continue; }
    bouges++; if (serre.has(v[0])) expect(w).toEqual(v.map(k => serre.get(k))); else expect(new Set(w).size).toBe(1); }
  expect(bouges).toBe(T.size);
  // les voisins de l'est commencent au bord du cadre, sans jour (la chaussée, les deux rangs du quai, l'îlot de derrière), et le parapet va jusqu'à lui des deux côtés
  const D = [...serre.values()], E = emprises(ouvert);
  for (const [y0, y1] of [[-352, -345.8], [-365, -351.9], [-428, -414.8], [-518, -439.8], [-339.5, -338.3]]) expect(Math.min(...E.filter(e => e[2] > y0 - 0.1 && e[3] < y1 && e[1] > 111).map(e => e[0])), `${y0}`).toBeCloseTo(BOURBON.x[1], 2);
  const parapet = E.filter(e => e[2] > -339.5 && e[3] < -338.3 && e[0] > -561 && e[1] < 561), faces = (a: number, b: number) => parapet.filter(e => Math.abs(e[0] - a) < 0.01 && Math.abs(e[1] - b) < 0.01).length;
  // six triangles par bout, écrits deux fois (les secteurs)
  expect(parapet.length).toBe(24); expect(faces(-560, -300)).toBe(12); expect(faces(110, 560)).toBe(12);
  // porte fermée, aucun double n'est dessiné ; la rive gauche et Orsay sont intacts porte ouverte
  const doubles = new Set(D); expect(ferme.some(k => doubles.has(k))).toBe(false); expect(trianglesRive(ville.geometry).length).toBeGreaterThan(0);
  b.visible = true; expect(indices()).toEqual(ferme);
});

it('les replis ne se partagent aucun triangle : les pièces s\'ouvrent et se ferment dans tous les ordres', () => {
  const L = Object.entries(PLIS).map(([nom, f]) => [nom, f(ville.geometry)] as const), vus = new Set<number>();
  expect(L.map(l => l[0])).toEqual(expect.arrayContaining(['rive-loin', 'bourbon-loin', 'esplanade-loin']));
  for (const [nom, t] of L) { expect(t.length, nom).toBeGreaterThan(10); for (const i of t) { expect(vus.has(i), nom).toBe(false); vus.add(i); } }
  const [b, e, r] = ['bourbon-loin', 'esplanade-loin', 'rive-loin'].map(mesh);
  e.visible = false; const seule = indices(); b.visible = false; indices(); r.visible = false; indices(); b.visible = true; r.visible = true; expect(indices()).toEqual(seule); e.visible = true; expect(indices()).toEqual(ferme);
});

it('`esplanade-loin` : la pelouse peinte et les îlots posés sur le vrai axe', () => {
  const e = mesh('esplanade-loin'); for (const q of ESPLANADE) expect(entrent(ferme, q)).toBeGreaterThan(5);
  e.visible = false; const ouvert = indices(); for (const q of ESPLANADE) expect(entrent(ouvert, q)).toBe(0); e.visible = true; expect(indices()).toEqual(ferme);
});

it('images d\'arbres : chaque pièce réduit les siennes à un point, à leur rang, et les rend ; rien d\'envoyé sinon', () => {
  const w = mesh('t210-massifs'), M = w.instanceMatrix, A = M.array as Float32Array, m0 = A.slice(), n0 = w.count; rendre(); const v0 = M.version;
  const nulles = () => { const l: [number, number][] = []; for (let k = 0; k < M.count; k++) if (Math.hypot(...A.slice(16 * k, 16 * k + 3)) < 1e-6) l.push([A[16 * k + 12], -A[16 * k + 14]]); return l; };
  expect(nulles().length).toBe(0); let somme = 0;
  for (const [nom, y0, y1] of [['bourbon-massifs', BOURBON.y[0], BOURBON.y[1]], ['esplanade-massifs', -700, BOURBON.y[0]]] as const) { const t = S.getObjectByName(nom)!, v = M.version;
    let dans = 0; for (let k = 0; k < M.count; k++) { const x = m0[16 * k + 12], y = -m0[16 * k + 14]; if (x > -300 && x < 110 && y > y0 && y <= y1) dans++; }
    t.visible = false; rendre(); rendre(); const l = nulles(); expect(l.length, nom).toBe(dans); expect(dans, nom).toBeGreaterThan(5); somme += dans;
    expect(l.every(([x, y]) => x > -300 && x < 110 && y > y0 && y <= y1), nom).toBe(true); expect(M.version).toBe(v + 1);
    t.visible = true; rendre(); expect(Array.from(A)).toEqual(Array.from(m0)); }
  expect(M.version).toBe(v0 + 4); expect(w.count).toBe(n0); expect(somme).toBeLessThan(M.count);
});

it('`pont-loin` : le pont se replie dans le maillage du quai, qui garde ses berges, et revient au sommet près', () => {
  const f = mesh('t111-quai'), t = S.getObjectByName('pont-loin')!, p = f.geometry.attributes.position as THREE.BufferAttribute, avant = (p.array as Float32Array).slice(), n = f.geometry.attributes.normal.array.slice();
  /** Sommets au-dessus du fleuve, entre les deux berges. */
  const pont = () => { let k = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 185 && Math.abs(p.getX(i)) < 25) k++; return k; };
  rendre(); const v0 = p.version; expect(pont()).toBeGreaterThan(300);
  t.visible = false; rendre(); expect(pont()).toBe(0); expect(p.version).toBeGreaterThan(v0);
  let berges = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) !== 0) { berges++; for (let c = 0; c < 3; c++) expect((p.array as Float32Array)[3 * i + c]).toBe(avant[3 * i + c]); }
  expect(berges).toBeGreaterThan(40);
  t.visible = true; rendre(); expect(Array.from(p.array as Float32Array)).toEqual(Array.from(avant)); expect(Array.from(f.geometry.attributes.normal.array)).toEqual(Array.from(n));
});

it('T783, `pont-loin` caché : le sol lointain et son mur découvrent la vraie Seine à l\'ouest, la rive de l\'eau suit, et tout revient', () => {
  const sol = mesh('t38-sol-lointain') as THREE.Mesh, t = S.getObjectByName('pont-loin')!, u = ((mesh('t38-seine') as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uOuest;
  S.updateMatrixWorld(true);
  const couvert = (x: number, y: number) => new THREE.Raycaster(new THREE.Vector3(x, 30, -y), new THREE.Vector3(0, -1, 0)).intersectObject(sol).length > 0;
  /** Le mur de la rive opposée, vu du nord, à mi-hauteur. */
  const mur = (x: number) => new THREE.Raycaster(new THREE.Vector3(x, -1.5, 300), new THREE.Vector3(0, 0, 1), 0, 60).intersectObject(sol).length > 0;
  const eau = [[-200, -370], [-300, -430], [-380, -380]], terre = [[-200, -420], [-60, -400], [0, -346], [200, -400], [-250, -480]];
  const etat = () => [eau.map(q => couvert(q[0], q[1])), terre.map(q => couvert(q[0], q[1])), [mur(-300), mur(60)], u.value];
  const T = [true, true, true], F = [false, false, false], G = terre.map(() => true);
  rendre(); expect(etat()).toEqual([T, G, [true, true], 0]);
  t.visible = false; rendre(); expect(etat()).toEqual([F, G, [false, true], 1]);
  t.visible = true; rendre(); expect(etat()).toEqual([T, G, [true, true], 0]);
});

it('`dome-loin` : la carte du dôme se replie sans attendre que la caméra bouge, la tour reste, et elle revient', () => {
  const pano = mesh('lointain-panorama') as THREE.Mesh, g = pano.geometry, pos = g.attributes.position, t = S.getObjectByName('dome-loin')!, cam = new THREE.PerspectiveCamera(); cam.position.set(3, 2.4, 150);
  const V = g.userData.vrais as [unknown, number][], large = (s: number) => Math.hypot(pos.getX(s + 1) - pos.getX(s), pos.getZ(s + 1) - pos.getZ(s)), poser = () => (pano.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, cam);
  const dome = V.find(v => v[0] === VRAIS.dome)![1], tour = V.find(v => v[0] === VRAIS.tour)![1];
  poser(); const avant = Array.from(pos.array), l0 = large(tour); expect(large(dome)).toBeGreaterThan(50);
  t.visible = false; poser(); expect(large(dome)).toBe(0); expect(large(tour)).toBe(l0);
  t.visible = true; poser(); expect(Array.from(pos.array)).toEqual(avant);
});
