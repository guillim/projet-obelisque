// T1254 : la Butte sous la neige, avec le vrai paquet du lieu : les skis se rejoignent à pied, le manteau est bien la surface du skieur et ferme la
// piste aux marcheurs, l'été revient à l'identique, et l'hiver ne crée aucun objet par image.
import './faux-page';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { altitudeNeige, bosse, CHAMPS, PISTE, PROFIL, versJeu, versLieu } from '@shared/bosses';
import { airesNeige, dansManteau, horsButte, MANTEAU, poserNeigeButte, presDesSkis, SKIS_CACHES } from '@shared/neige-butte';
import { makeWalker, stepWalker } from '@shared/walker';
import { fermerZone, groundAt, ouvrirZone, SOLIDS, STATICS } from '@shared/world';
import { ZONES } from '@shared/zones';
import { foot } from '../src/tuning';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { COUCHE, imageHiver, jumelle, poserHiver, preparerHiver, rendreEte } from '../src/decor/neige-butte';
import { FLOCONS, manteau, rangees, skisCaches, skisPortes } from '../src/decor/neige-butte-piste';
import { NUAGE_U } from '../src/decor/nuages';
import { OMBRE_SOL } from '../src/soleil';
import { objets } from './jauge-alloc';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';

const cat = ZONES.find(z => z.nom === 'butte')!, texte = readFileSync(new URL(`../public/zones/butte-v${cat.version}.txt`, import.meta.url), 'utf8') as string;
const sim = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length).sim; sim.aire.push(...airesNeige()); ouvrirZone(sim, cat.porte);
afterEach(() => poserNeigeButte(false)); afterAll(() => fermerZone('butte', cat.porte));
const Q = { x: 0, y: 0 }, DT = 1 / 60;
/** Marche vers (u, v) pendant `s` secondes ; rend le point atteint, dans le repère du lieu. */
function marcher(u0: number, v0: number, l: [number, number, number][]): { u: number; v: number } {
  versJeu(u0, v0, Q); const w = makeWalker(Q.x, Q.y, 0);
  for (const [u, v, s] of l) for (let t = 0; t < s; t += DT) { const b = versJeu(u, v, { x: 0, y: 0 }), dx = b.x - w.x, dy = b.y - w.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 0.1) break; stepWalker(w, dx / d, dy / d, foot, [], DT); }
  versLieu(w.x, w.y, Q); return { u: Q.x, v: Q.y };
}

describe('neige de la Butte : le lieu', () => {
  it('les skis sont posés sur le sol, on les rejoint à pied depuis la place basse, et de là seulement', () => {
    versJeu(SKIS_CACHES.u, SKIS_CACHES.v, Q); expect(groundAt(Q.x, Q.y)).toBeCloseTo(SKIS_CACHES.z, 1);
    const a = marcher(-30, -30, [[-37, -31, 20], [-35.2, -19, 20], [-35.2, -11, 20], [-36.4, -5.4, 20]]); versJeu(a.u, a.v, Q); expect(presDesSkis(Q.x, Q.y), JSON.stringify(a)).toBe(true);
    for (const [du, ok] of [[1.55, true], [1.65, false]] as const) { versJeu(SKIS_CACHES.u + du, SKIS_CACHES.v, Q); expect(presDesSkis(Q.x, Q.y)).toBe(ok); }
    expect(horsButte(cat.x, cat.y)).toBe(false); expect(horsButte(0, 0)).toBe(true); for (const b of sim.aire) expect(horsButte(b.x, b.y)).toBe(false);
  });
  it('le manteau dessiné est la surface du skieur, avec une rangée à chaque nœud du profil', () => {
    const R = rangees(); for (const [v] of PROFIL) expect(R).toContain(v); for (const v of CHAMPS.flat()) expect(R).toContain(v); for (let i = 1; i < R.length; i++) expect(R[i]).toBeLessThan(R[i - 1]);
    const g = manteau(), p = g.attributes.position, L = PISTE.u1 - PISTE.u0 + 3; let vus = 0, enfoui = 0, creux = 0;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = -p.getZ(i); if (i % L === 0 || i % L === L - 1 || v > PISTE.v1 || v < PISTE.v0) continue; expect(p.getY(i)).toBeCloseTo(altitudeNeige(u, v), 3); vus++; versJeu(u, v, Q); if (p.getY(i) < groundAt(Q.x, Q.y)) enfoui = Math.max(enfoui, groundAt(Q.x, Q.y) - p.getY(i)); }
    expect(vus).toBeGreaterThan(2000); expect(enfoui).toBe(0);
    // entre deux rangées, l'écart à la vraie surface reste sous 6 cm
    for (let r = 2; r < R.length - 3; r++) for (let u = PISTE.u0; u <= PISTE.u1; u++) creux = Math.max(creux, Math.abs((altitudeNeige(u, R[r]) + altitudeNeige(u, R[r + 1])) / 2 - altitudeNeige(u, (R[r] + R[r + 1]) / 2)));
    expect(creux).toBeLessThan(0.06); expect(bosse(10, 60)).toBeGreaterThanOrEqual(0); expect(g.index!.count / 3).toBeLessThan(6000);
  });
  it('à pied, la piste est fermée l\'hiver et libre l\'été ; ailleurs on marche sur le sol ordinaire', () => {
    const [nS, nV] = [STATICS.length, SOLIDS.length], croiser = () => marcher(22, 6, [[-2, 6, 12]]).u;
    expect(croiser()).toBeLessThan(0); poserNeigeButte(true); poserNeigeButte(true);
    expect(STATICS.length - nS).toBe(1); expect(SOLIDS.length).toBeGreaterThan(nV); expect(croiser()).toBeGreaterThan(PISTE.u1);
    // pris dessous au moment où elle tombe, on ressort par le côté
    const d = marcher(10, 10, [[10.2, 10, 3]]); expect(d.u < PISTE.u0 || d.u > PISTE.u1, JSON.stringify(d)).toBe(true);
    expect(marcher(30, -26, [[-5, -26, 14]]).u).toBeLessThan(0);
    poserNeigeButte(false); expect([STATICS.length, SOLIDS.length]).toEqual([nS, nV]); expect(croiser()).toBeLessThan(0); expect(MANTEAU.bas).toBeLessThan(PISTE.v0);
  });
});

/** Un bout de Butte : un sol, une pierre, un feuillage, un verre qui ne change pas, la lumière et le ciel. */
function decor() {
  const s = new THREE.Scene(), nu = (nom: string) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.name = nom; return m; };
  const boite = (nom: string, m: THREE.Material) => { const g: THREE.BufferGeometry = new THREE.BoxGeometry(4, 1, 4); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(72).fill(0.5), 3)); g.setAttribute('aLocal', g.attributes.position.clone()); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.name = nom; s.add(o); return o; };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(), nu('sol')), new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ name: 'grille-fer', map: new THREE.Texture() } as never)));
  const lieu = [boite('zone-butte-sol', nu('z-sol')), boite('zone-butte-pierres', nu('t111-quai')), boite('zone-butte-volumes', nu('vcFlat')), boite('zone-butte-arbres', nu('z-feuilles')), boite('zone-butte-vitres', nu('z-mur'))];
  s.fog = new THREE.Fog(0xaec5da, -40, 313600); s.environmentIntensity = 0.83; s.add(new THREE.DirectionalLight(0xffe0b0, 3.1), new THREE.HemisphereLight(0xbcd0f0, 0x887766, 1.2));
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(9), new THREE.MeshBasicMaterial({ map: new THREE.Texture() })); ciel.name = 'ciel'; s.add(ciel); return { s, lieu, ciel };
}
const LISTE = [STATICS, SOLIDS];
function releve(s: THREE.Scene, ciel: THREE.Mesh) {
  const f = s.fog as THREE.Fog, l = s.children.filter(o => (o as THREE.Light).isLight) as THREE.HemisphereLight[], m: unknown[] = []; s.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) m.push(x.uuid, x.geometry.uuid, (x.material as THREE.Material).uuid, x.visible); });
  return JSON.stringify([m, s.children.length, f.color.toArray(), f.near, f.far, s.environmentIntensity, l.map(x => [x.color.toArray(), x.intensity, x.groundColor?.toArray()]), (ciel.material as THREE.MeshBasicMaterial).map!.uuid, OMBRE_SOL.value, NUAGE_U.uNuage.value, LISTE.map(x => x.length)]);
}
const rendu = { initTexture() {} };
const tomber = (s: THREE.Scene) => { for (const _ of preparerHiver(s, rendu)); poserHiver(s); };

describe('neige de la Butte : l\'image', () => {
  it('l\'été revient à l\'identique, deux fois, et tout ce que l\'hiver a créé est libéré', () => {
    const { s, lieu, ciel } = decor(), O = OMBRE_SOL.value; rendreEte(s); const avant = releve(s, ciel), libres = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose'), mats = vi.spyOn(THREE.Material.prototype, 'dispose'), tex = vi.spyOn(THREE.Texture.prototype, 'dispose');
    for (let k = 0; k < 2; k++) {
      const g = lieu.map(o => o.geometry); tomber(s); expect(releve(s, ciel)).not.toBe(avant);
      const nouvelles = new Set<THREE.BufferGeometry>(); s.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh && (x.name.startsWith('neige-') || x.name.startsWith('zone-') && !g.includes(x.geometry))) nouvelles.add(x.geometry); });
      expect(nouvelles.size).toBe(3 + 4); expect(lieu[4].geometry).toBe(g[4]); libres.mockClear(); mats.mockClear(); tex.mockClear();
      // une jumelle libérée ne doit plus rien partager : `dispose` rendrait les tampons de l'été
      libres.mockImplementation(function (this: THREE.BufferGeometry) { for (const x of g) { expect(this).not.toBe(x); for (const a in x.attributes) expect(this.attributes[a]).not.toBe(x.attributes[a]); if (x.index) expect(this.index).not.toBe(x.index); } });
      rendreEte(s); expect(releve(s, ciel)).toBe(avant); expect(OMBRE_SOL.value).toBe(O); lieu.forEach((o, i) => expect(o.geometry).toBe(g[i]));
      expect(libres.mock.contexts.filter(x => nouvelles.has(x as THREE.BufferGeometry)).length).toBe(nouvelles.size); expect(mats).toHaveBeenCalledTimes(2); expect(tex).toHaveBeenCalledTimes(6);
    }
    vi.restoreAllMocks();
  });
  it('interrompu avant d\'être posé, l\'hiver ne laisse rien', () => {
    const { s, ciel } = decor(); rendreEte(s); const avant = releve(s, ciel), c = preparerHiver(s, rendu); for (let i = 0; i < 4; i++) c.next(); rendreEte(s); expect(releve(s, ciel)).toBe(avant);
  });
  it('la neige couvre ce qui regarde le ciel, pas les murs ; mêmes attributs, donc mêmes programmes', () => {
    const { s, lieu } = decor(); tomber(s); const g = lieu[1].geometry, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < n.count; i++) expect(c.getX(i)).toBeCloseTo(n.getY(i) > 0.9 ? COUCHE.blanc[0] : 0.5, 2);
    rendreEte(s); expect(Object.keys(g.attributes)).not.toContain('position');
    const e = lieu[1].geometry, j = jumelle(e, new Float32Array(72)); expect(Object.keys(j.attributes)).toEqual(Object.keys(e.attributes)); for (const k in e.attributes) expect(j.attributes[k].itemSize).toBe(e.attributes[k].itemSize);
  });
  it('l\'été ne paie que quelques triangles ; l\'hiver, aucun objet par image', () => {
    const o = skisCaches(); expect((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3).toBeLessThan(800);
    const { s } = decor(), cam = new THREE.PerspectiveCamera(); tomber(s); cam.position.set(500, 20, -2600); let t = 0;
    const q = objets(() => imageHiver(t += DT, cam), 200); expect(q.parAppel, q.ou).toBeLessThan(1);
    const p = (s.getObjectByName('neige-flocons') as THREE.Mesh).geometry.attributes.position; for (let i = 0; i < p.count; i++) expect(Math.abs(p.getX(i) - 500)).toBeLessThan(FLOCONS.large / 2 + 0.1); rendreEte(s);
  });
  it('avec tout l\'hiver d\'un seul regard, le lieu reste dans ses budgets', () => {
    // le pire point de l'été, écrit par le contrôle du lieu (docs/details-butte.md)
    const f = readFileSync(new URL('../../docs/details-butte.md', import.meta.url), 'utf8') as string, m = /([\d ]+) triangles au pire point sur 60 000 \(\d+ %\), (\d+) appels sur 40.*?textures ([\d,]+) Mio sur 24/.exec(f)!;
    let tri = Number(m[1].replace(/ /g, '')), appels = Number(m[2]), mio = Number(m[3].replace(',', '.')); const { s } = decor(), T = new Set<THREE.Texture>();
    const compte = (o: THREE.Object3D) => { const q = o as THREE.Mesh, g = q.geometry; tri += (g.index?.count ?? g.attributes.position.count) / 3; appels++; };
    vi.spyOn(rendu, 'initTexture').mockImplementation(((t: THREE.Texture) => { T.add(t); }) as never); tomber(s); s.traverse(o => { if (o.name.startsWith('neige-')) compte(o); }); compte(skisPortes());
    for (const t of T) { const i = t.image as { width: number; height: number; data?: ArrayBufferView }; mio += (i.data?.byteLength ?? i.width * i.height * 4) * 4 / 3 / 1048576; }
    expect(T.size).toBe(6); expect(tri).toBeLessThan(60000); expect(appels).toBeLessThanOrEqual(40); expect(mio).toBeLessThan(24); rendreEte(s); vi.restoreAllMocks();
  });
  it('personne ne reste planté dans le manteau : les passants pris dedans sont cachés, ceux d\'à côté non', () => {
    const dans = (u: number, v: number) => { versJeu(u, v, Q); return dansManteau(Q.x, Q.y); };
    expect(dans(PISTE.milieu, 60)).toBe(true); expect(dans(PISTE.milieu, MANTEAU.bas + 0.1)).toBe(true); expect(dans(PISTE.u0 - 1.2, 60)).toBe(false); expect(dans(PISTE.u1 + 1.2, 60)).toBe(false); expect(dans(PISTE.milieu, MANTEAU.haut + 0.5)).toBe(false);
  });
});
