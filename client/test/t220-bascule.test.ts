// T220 : changement de corps près de la caméra (concert.ts). La vue du concert est construite sans page (banc-pose.ts), avec le paquet
// des personnes proches ; les os de la personne sont lus dans ce qui est dessiné : personnage complet (people.os) ou corps de foule (sa
// ligne de la texture des os). T220_MESURE=1 affiche les chiffres sans juger.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE } from '../src/personnages/foule';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T220_MESURE, juge = (f: () => void) => { if (!MESURE) f(); };
const NEAR = 24, OS = { tete: 5, mains: [9, 13], pieds: [16, 20], avant: [17, 21] }, TOUS = [0, OS.tete, ...OS.mains, ...OS.pieds, ...OS.avant];
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
beforeAll(async () => {
  b = await banc(1 + NEAR, c.n); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); os = sh.uniforms.uBones.value.image.data;
});
const LIGNE = () => os.length / (b.S, (foules[0].geometry, texH()));
const texH = () => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); return sh.uniforms.uBones.value.image.height as number; };

type Corps = { complet: boolean; niveau: number; p: THREE.Vector3[] };
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();
/** Les os dessinés de la personne i (m, dans le monde), par le corps qu'elle porte à cette image. */
function corps(i: number): Corps {
  const k = vue.near.indexOf(i);
  if (k >= 0) return { complet: true, niveau: -1, p: TOUS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }) };
  const x = specX(c, i), z = -specY(c, i), L = LIGNE();
  for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - x) > 1e-3 || Math.abs(I.elements[14] - z) > 1e-3) continue;
    const s = +m.name[6], r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j));
    return { complet: false, niveau: +m.name[8], p: TOUS.map(o => { const q = r * L + o * 12, J = FOULE[s].joints[o]; M.set(os[q], os[q + 1], os[q + 2], os[q + 3], os[q + 4], os[q + 5], os[q + 6], os[q + 7], os[q + 8], os[q + 9], os[q + 10], os[q + 11], 0, 0, 0, 1);
      return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }) }; }
  throw new Error('personne ' + i + ' pas dessinée');
}
/** Caméra du jeu à d m de la personne i, du côté `cote` (0 : devant elle, le long de sa marche). */
function camera(i: number, d: number, cap: number): void { const x = specX(c, i), y = specY(c, i); cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); }
let t = 100;
const avance = (i: number, d: number, cap: number, pas = 1) => { for (let k = 0; k < pas; k++) { stepAmbient(c, 1 / 60); t += 1 / 60; } camera(i, d, cap); vue.update(t, cam, 0, t); };
const image = (i: number, d: number, cap: number, pas = 1) => { avance(i, d, cap, pas); return corps(i); };
const saut = (a: Corps, z: Corps) => a.p.map((p, k) => p.clone().sub(a.p[0]).distanceTo(z.p[k].clone().sub(z.p[0])));
/** Glissement au sol (m) d'une image à l'autre : l'os le plus immobile des deux pieds (cheville ou avant). */
const glisse = (a: Corps, z: Corps) => Math.min(...[4, 5, 6, 7].map(q => Math.hypot(a.p[q].x - z.p[q].x, a.p[q].z - z.p[q].z)));
const moyenne = (l: number[]) => l.reduce((a, z) => a + z, 0) / l.length;
const reste = (i: number) => { const a = c.amb; return a.dir[i] > 0 ? a.len[i] - a.s[i] : a.s[i]; };
const marcheurs = () => { const o: number[] = []; for (let i = c.n0; i < c.n; i++) if (c.amb.kind[i] === 1 && c.amb.lat[i] === 0) o.push(i); return o; };

describe('changement de corps d\'un marcheur (B390, B300)', () => {
  it('prise à 14 m et rendue à 16 m : ni les mains ni les pieds ne bougent plus qu\'en une image de marche ordinaire', () => {
    const bascules: number[] = [], ordinaires: number[] = []; let n = 0;
    for (const i of marcheurs()) {
      if (c.loop[i] !== 5 || reste(i) < 10) continue; if (++n > 8) break;
      const cap = c.h[i] + 1.3; let av: Corps | null = null;
      // approche de 15 à 13 m, puis éloignement de 15 à 17 m, à 3 m/s
      for (const [d0, d1] of [[15, 13], [13, 17]]) for (let k = 0; k <= Math.abs(d1 - d0) * 20; k++) {
        const r = image(i, d0 + Math.sign(d1 - d0) * k / 20, cap);
        if (av) { const s = Math.max(...saut(av, r).slice(2, 6)); (av.complet !== r.complet ? bascules : ordinaires).push(s); } av = r;
      }
    }
    ordinaires.sort((a, z) => a - z); const p95 = ordinaires[Math.floor(ordinaires.length * 0.95)], pire = Math.max(...bascules);
    console.log(`B390 : ${bascules.length} bascules, main ou pied au plus ${(100 * pire).toFixed(1)} cm (médiane ${(100 * bascules.sort((a, z) => a - z)[bascules.length >> 1]).toFixed(1)}), image ordinaire 95 % ${(100 * p95).toFixed(1)} cm, au plus ${(100 * ordinaires[ordinaires.length - 1]).toFixed(1)}`);
    juge(() => { expect(bascules.length).toBeGreaterThanOrEqual(14); expect(pire).toBeLessThan(ordinaires[ordinaires.length - 1]); expect(bascules[bascules.length >> 1]).toBeLessThan(p95); });
  });
  it('quelqu\'un d\'arrêté garde son maintien aux deux bascules', () => {
    // horloges remises à zéro : le résultat ne doit pas dépendre du nombre de pas joués par le test d'avant (B664 : à certains instants
    // de sa boucle, la main d'une personne qui parle bouge jusqu'à 11 cm à la bascule)
    c.amb.clock = 0; t = 100;
    let pire = 0, n = 0, vus = 0;
    for (let i = c.n0; i < c.n && n < 24; i++) { if (c.amb.kind[i] === 1) continue; n++; let av: Corps | null = null;
      for (const [d0, d1] of [[14.5, 13.5], [15.5, 16.5]]) { av = null; for (let k = 0; k <= 12; k++) { const r = image(i, d0 + (d1 - d0) * k / 12, c.h[i] + 0.4); if (av && av.complet !== r.complet) { vus++; const s = saut(av, r); if (Math.max(...s) > pire) { pire = Math.max(...s); } } av = r; } }
    }
    console.log(`B390 debout : ${vus} bascules, os au plus ${(100 * pire).toFixed(1)} cm`);
    juge(() => { expect(vus).toBeGreaterThan(30); expect(pire).toBeLessThan(0.05); });
  });
  it('l\'ombre au sol d\'un corps de foule rentre peu à peu, sans disparaître d\'une image à l\'autre', () => {
    const o = b.S.children.find(m => m.name === 'ombres-personnes') as THREE.InstancedMesh, l: number[] = [];
    // quelqu'un d'arrêté et de seul : aucune autre tache près de la sienne
    let i = c.n0; const seul = (j: number) => { for (let k = 0; k < c.n; k++) if (k !== j && Math.hypot(specX(c, k) - specX(c, j), specY(c, k) - specY(c, j)) < 5) return false; return true; };
    while (i < c.n && (c.amb.kind[i] === 1 || !seul(i))) i++;
    expect(i).toBeLessThan(c.n);
    // longueur de sa tache (la plus proche de ses pieds), de 16,8 à 64 m, un pas de 18 cm par image
    for (let d = 16.8; d < 64; d += 0.18) { avance(i, d, c.h[i]); b.P.commit(cam.position.x, cam.position.z, cam); let q = 0;
      for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, I); if (Math.hypot(I.elements[12] - specX(c, i), I.elements[14] + specY(c, i)) < 2.5) q = Math.max(q, Math.hypot(I.elements[0], I.elements[2])); } l.push(q); }
    const pas = Math.max(...l.map((v, k) => k ? Math.abs(v - l[k - 1]) : 0));
    console.log(`B390 ombre : de ${l[0].toFixed(2)} à ${l[l.length - 1].toFixed(2)} m, au plus ${(100 * pas).toFixed(1)} cm par image`);
    // T245 (B540) : entière jusqu'à 43 m, encore là quand le corps de foule devient une silhouette (46 à 56 m), nulle à 60 m
    juge(() => { expect(l[0]).toBeGreaterThan(2.9); expect(Math.min(...l.slice(0, Math.floor((43 - 16.8) / 0.18)))).toBeGreaterThan(l[0] - 1e-4); expect(l[Math.floor((55 - 16.8) / 0.18)]).toBeGreaterThan(0.8); expect(l[l.length - 1]).toBe(0); expect(pas).toBeLessThan(0.05); });
  });
  it('même longueur de pas des deux côtés, pied d\'appui immobile', () => {
    const ecarts: number[] = []; let n = 0; const glisse = { complet: [] as number[], foule: [] as number[] };
    for (const i of marcheurs()) {
      if (c.loop[i] !== 5 || reste(i) < 10) continue; if (++n > 8) break;
      const cap = c.h[i] + 1.3, tempo = (d: number, nom: 'complet' | 'foule') => { image(i, d, cap, 1); for (let k = 0; k < 20; k++) image(i, d, cap); let cy = vue.pas(i), tours = 0, dist = 0, x = specX(c, i), y = specY(c, i), av = corps(i);
        for (let k = 0; k < 120; k++) { const r = image(i, d, cap); let e = vue.pas(i) - cy; e -= Math.round(e); tours += e; cy = vue.pas(i); dist += Math.hypot(specX(c, i) - x, specY(c, i) - y); x = specX(c, i); y = specY(c, i);
          expect(r.complet).toBe(nom === 'complet');
          glisse[nom].push(Math.min(...[4, 5].map(q => Math.hypot(r.p[q].x - av.p[q].x, r.p[q].z - av.p[q].z) * 60))); av = r; }
        return dist / tours; };
      ecarts.push(tempo(17.5, 'foule') / tempo(12.5, 'complet') - 1);
    }
    const moy = (l: number[]) => l.reduce((a, z) => a + z, 0) / l.length, pire = Math.max(...ecarts.map(Math.abs));
    console.log(`B300 : ${ecarts.length} marcheurs, écart de longueur de pas au plus ${(100 * pire).toFixed(1)} %, pied le plus lent ${moy(glisse.complet).toFixed(3)} m/s en personnage complet, ${moy(glisse.foule).toFixed(3)} en corps de foule`);
    juge(() => { expect(ecarts.length).toBeGreaterThanOrEqual(5); expect(pire).toBeLessThan(0.01); });
  });
});

describe('les pieds tiennent au sol (T220, dernière passe)', () => {
  it('en marchant, un personnage complet ne glisse pas, à toute distance du joueur et à toute carrure', () => {
    for (const d of [10, 12, 12.9, 13.8]) { let n = 0; const l: number[] = [];
      for (const i of marcheurs()) { if (c.loop[i] !== 5 || reste(i) < 6) continue; if (++n > 8) break; const cap = c.h[i] + 1.3; for (let k = 0; k < 40; k++) image(i, Math.min(d, 13), cap); let av = image(i, d, cap), s = 0;
        for (let k = 0; k < 90; k++) { const r = image(i, d, cap); expect(r.complet).toBe(true); s += glisse(av, r); av = r; } l.push(s / 1.5); }
      console.log(`T220 glisse en marchant à ${d} m : ${moyenne(l).toFixed(3)} m/s en moyenne, au plus ${Math.max(...l).toFixed(3)}`);
      /* 0,001 mesuré ; 0,022 à 0,027 avant T220, 0,14 à sa première passe */
      juge(() => { expect(l.length).toBe(8); expect(Math.max(...l)).toBeLessThan(0.01); }); }
  });
  const arrets = (d: number) => { const l: number[] = []; let n = 0;
    for (const i of marcheurs()) { if (c.loop[i] !== 5) continue; let att = 0; while (reste(i) > 2 && c.loop[i] === 5 && att++ < 2400) stepAmbient(c, 1 / 60); if (c.loop[i] !== 5) continue; t += att / 60; if (++n > 12) break;
      const cap = c.h[i] + 1.3; for (let k = 0; k < 20; k++) image(i, d > 16 ? d : Math.min(d, 13), cap); let av = image(i, d, cap), arret = -1, s = 0;
      for (let k = 0; k < 300 && (arret < 0 || k - arret < 30); k++) { const r = image(i, d, cap); if (arret < 0 && c.loop[i] !== 5) arret = k; if (arret >= 0) s += glisse(av, r); av = r; } if (arret >= 0) l.push(s); }
    console.log(`T220 glisse à l'arrêt à ${d} m : ${(100 * moyenne(l)).toFixed(1)} cm en 0,5 s, au plus ${(100 * Math.max(...l)).toFixed(1)}`); return l; };
  // en personnage complet 1,5 cm mesurés (1,5 à 2,0 avant T220, 24 à sa première passe) ; 2 à 3 dans ce test ; en corps de foule 29 à 31 (31 et 41)
  for (const [d, borne] of [[12, 0.04], [13, 0.04], [15.5, 0.04], [20, 0.35]]) it(`à l'arrêt, à ${d} m`, () => { const l = arrets(d); juge(() => { expect(l.length).toBeGreaterThanOrEqual(8); expect(moyenne(l)).toBeLessThan(borne); }); });
  it('rendu à la foule après un arrêt et un nouveau départ : au même endroit de sa foulée', () => {
    let pire = 0, n = 0, autre = 0;
    for (const i of marcheurs()) { if (c.loop[i] !== 5 || c.amb.len[i] < 9) continue; let att = 0; while (reste(i) > 1.5 && c.loop[i] === 5 && att++ < 2400) stepAmbient(c, 1 / 60); if (c.loop[i] !== 5) continue; t += att / 60; if (++n > 12) break;
      // il s'arrête à 10 m de la caméra, repart, puis la caméra s'éloigne à 3 m/s
      let k = 0; while (c.loop[i] === 5 && k++ < 200) image(i, 10, c.h[i] + 1.3); while (c.loop[i] !== 5 && k++ < 2000) image(i, 10, c.h[i] + 1.3); if (c.loop[i] !== 5) continue; for (let q = 0; q < 60; q++) image(i, 10, c.h[i] + 1.3);
      let cy = vue.pas(i), av = image(i, 10, c.h[i] + 1.3); for (let q = 0; q < 160 && av.complet; q++) { cy = vue.pas(i); const r = image(i, 10 + q / 20, c.h[i] + 1.3); if (!r.complet && c.loop[i] === 5) { let e = vue.pas(i) - cy; e -= Math.round(e); autre++; pire = Math.max(pire, Math.abs(e)); } av = r; } }
    console.log(`T220 : ${autre} places rendues après un nouveau départ, foulée décalée de ${pire.toFixed(3)} au plus`);
    /* une image de marche fait avancer la foulée de 0,017 */
    juge(() => { expect(autre).toBeGreaterThanOrEqual(5); expect(pire).toBeLessThan(0.03); });
  });
});

describe('un marcheur qui s\'arrête (B329)', () => {
  for (const [nom, d0, d1] of [['en corps de foule', 20, 20], ['en rendant sa place', 15.2, 16.6]] as const) it(`${nom} : il finit son pas, jamais une personne debout à la place d'une enjambée`, () => {
    let pire = 0, marche = 0, n = 0;
    for (const i of marcheurs()) {
      // on attend qu'il arrive au bout de son trajet, vu de côté ; la caméra s'éloigne pendant l'arrêt
      if (c.loop[i] !== 5) continue; let att = 0; while (reste(i) > 0.7 && c.loop[i] === 5 && att++ < 2400) stepAmbient(c, 1 / 60); if (c.loop[i] !== 5) continue;
      t += att / 60; if (++n > 10) break;
      const cap = c.h[i] + 1.3; if (d0 < 16) image(i, 13, cap, 1); let av = image(i, d0, cap), arret = -1;
      // l'arrêt seulement, avant qu'il reparte (0,9 s)
      for (let k = 0; k < 110 && (arret < 0 || k - arret < 50); k++) {
        const r = image(i, arret < 0 ? d0 : Math.min(d1, d0 + (k - arret) * 0.12), cap);
        // l'arrêt de la simulation tombe dans le pas de cette image : c'est elle qui sautait
        if (arret < 0 && c.loop[i] !== 5) arret = k;
        // dans le repère du corps : qu'il se tourne pendant l'arrêt n'est pas un saut
        const s = Math.max(...[2, 3, 4, 5].map(q => Math.abs(av.p[q].distanceTo(av.p[0]) - r.p[q].distanceTo(r.p[0]))), Math.abs(av.p[4].distanceTo(av.p[5]) - r.p[4].distanceTo(r.p[5])));
        if (arret < 0) marche = Math.max(marche, s); else pire = Math.max(pire, s); av = r;
      }
    }
    console.log(`B329 ${nom} : ${n} arrêts, écart des pieds et des mains au plus ${(100 * pire).toFixed(1)} cm par image (en marchant ${(100 * marche).toFixed(1)})`);
    juge(() => { expect(n).toBeGreaterThanOrEqual(8); /* 7,5 cm mesurés, 7,2 en marchant ; 46,9 avant T220 */ expect(pire).toBeLessThan(0.1); });
  });
});
