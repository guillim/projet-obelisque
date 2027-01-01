// T1397 : le stade du match (paquet, budget, cotes, trous, public, filets, libération), monté sans navigateur depuis le vrai fichier.
// @ts-expect-error module Node, absent des types du client
import { readFileSync, statSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { SITE, TERRAIN as T } from '@shared/match-types';
import type { Parc } from '../src/match/types';
import { PRETES, vcSmooth } from '../src/decor/outils';
import { chargerParc, lireParc, monterParc, PARC } from '../src/decor/parc';
import { Public, VIE } from '../src/decor/parc-public';
import { FILET, HERBE } from '../src/decor/parc-pelouse';

const fichier = new URL(`../public/match/${PARC.FICHIER}`, import.meta.url), texte = readFileSync(fichier, 'latin1');
const avant = Object.keys(PRETES).length;
let parc: Parc, tranches = 0;
const monte = async () => { const p = await lireParc(texte); let r: Parc | null = null; for (tranches = 0; !r; tranches++) r = monterParc(p, 0); r.groupe.updateMatrixWorld(true); return r; };
const mailles = (p = parc) => p.groupe.children.filter(o => o.name !== 'parc-brins') as THREE.Mesh[], tri = (o: THREE.Mesh) => o.geometry.index!.count / 3, de = (nom: string) => mailles().filter(o => o.name.startsWith('parc-' + nom));
beforeAll(async () => {
  for (const k of ['plat', 'carte', 'grille'] as const) PRETES[k] ??= k === 'carte' ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial();
  parc = await monte();
}, 60000);
/** Coins de la boîte des points d'un maillage retenus par `f`, en repère du terrain (x, y, z). */
const boite = (o: THREE.Mesh, f: (x: number, y: number, z: number) => boolean) => {
  const p = o.geometry.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), -p.getZ(i), p.getY(i)); if (f(v.x, v.y, v.z)) b.expandByPoint(v); }
  return b;
};

it('budget : 1,2 Mo, 20 appels, 70 000 triangles, aucune ombre portée, rien au chargement', () => {
  expect(avant, 'le module ne prépare rien de lui-même').toBe(0); expect(statSync(fichier).size).toBeLessThanOrEqual(PARC.MAX); expect(PARC.MAX).toBe(1_200_000);
  const m = mailles(); expect(m.length).toBeLessThanOrEqual(20); expect(m.reduce((s, o) => s + tri(o), 0)).toBeLessThanOrEqual(70000);
  for (const o of m) { expect(o.castShadow, o.name).toBe(false); expect(o.userData.devant, o.name).toBe(false); }
  // une famille de gradins ou de bustes, ou la structure : aucun maillage ne prend la moitié du budget à lui seul
  for (const o of m) expect(tri(o), o.name).toBeLessThan(24000);
  expect(parc.groupe.position.toArray()).toEqual([SITE.x, 0, -SITE.y]); expect(tranches, 'monté en plusieurs tranches').toBeGreaterThan(20);
});

it('lignes : bord extérieur aux cotes du terrain', () => {
  // la bande peinte déborde du blanc de sa marge d'herbe
  const l = de('lignes')[0], b = boite(l, () => true), large = HERBE.marge;
  expect(b.max.x).toBeCloseTo(T.demiL + large, 2); expect(b.min.x).toBeCloseTo(-T.demiL - large, 2); expect(b.max.y).toBeCloseTo(T.demil + large, 2); expect(b.min.y).toBeCloseTo(-T.demil - large, 2);
});

it('buts : ouverture entre les poteaux et sous la barre aux cotes du terrain, filet à sa profondeur', () => {
  const st = de('structure')[0], p = T.poteau;
  for (const s of [-1, 1]) {
    // à mi-hauteur, un rayon le long de la ligne de but touche les deux poteaux par l'intérieur ; un autre, vers le haut, la barre
    const vu = (o: number[], d: number[]) => new THREE.Raycaster(new THREE.Vector3(o[0] + SITE.x, o[2], -o[1] - SITE.y), new THREE.Vector3(d[0], d[2], -d[1]), 0, 6).intersectObject(st, false)[0]?.distance;
    const x = s * (T.demiL + p);
    for (const c of [-1, 1]) expect(vu([x, 0, 1.2], [0, c, 0]), `poteau ${s} ${c}`).toBeCloseTo(T.butDemi, 1);
    expect(vu([x, 0, 0.5], [0, 0, 1]), 'barre').toBeCloseTo(T.butH - 0.5, 1);
    const f = boite(de('filets')[0], q => q * s > 0);
    expect(f.max.y).toBeCloseTo(T.butDemi + p, 3); expect(f.min.y).toBeCloseTo(-T.butDemi - p, 3); expect(f.max.z).toBeCloseTo(T.butH + p, 3);
    expect(Math.max(Math.abs(f.min.x), Math.abs(f.max.x))).toBeCloseTo(T.demiL + T.butProf, 2);
  }
});

it('aucun trou : du bord du terrain, tout regard sous le toit touche une face vue de devant', () => {
  const r = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), rates = (sans?: string) => {
    let n = 0; const cibles = mailles().filter(m => !/filets|lignes/.test(m.name) && m.name !== sans);
    for (const [x, y] of [[0, 0], [40, 20], [-40, -20]]) for (let a = 0; a < 48; a++) for (const h of [0.01, 0.06, 0.11, 0.16, 0.2, 0.25]) {
      d.set(Math.cos(a * 0.1309 + 0.05), h, Math.sin(a * 0.1309 + 0.05)).normalize(); r.set(o.set(x + SITE.x, 1.7, -y - SITE.y), d);
      if (!r.intersectObjects(cibles, false).length) n++;
    }
    // du coin, de près et serré : le dessous du balcon n'occupe qu'un demi-degré de loin
    for (const a of [0.3, 0.8, 1.3]) for (let h = 0.02; h < 0.8; h += 0.01) {
      d.set(Math.cos(a), h, -Math.sin(a)).normalize(); r.set(o.set(50 + SITE.x, 1.7, -20 - SITE.y), d); if (!r.intersectObjects(cibles, false).length) n++;
    }
    return n;
  };
  expect(rates()).toBe(0); expect(rates('parc-structure'), 'contrôle : sans la structure, des trous').toBeGreaterThan(20);
}, 60000);

it('public : se lève par familles selon l’ambiance, sans hésiter autour d’un seuil', () => {
  const g = de('gradin'), lever = (k: number) => { parc.ambiance(k); for (let i = 0; i < 200; i++) parc.image(i / 60, 1 / 60); return g.filter(o => (o.material as THREE.MeshBasicMaterial).map!.offset.y < -0.4).length; };
  expect(g.length).toBeGreaterThan(4); expect(lever(0)).toBe(0); const demi = lever(0.5); expect(demi).toBeGreaterThan(0); expect(demi).toBeLessThan(g.length); expect(lever(1)).toBe(g.length);
  for (const o of mailles()) expect(Math.abs(o.position.y)).toBeLessThan(0.3);
  const p = new Public(), t = new THREE.Texture(), o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: t })); o.name = 'parc-gradin-0'; p.ajouter(o);
  const s = VIE.seuils[0] + (VIE.seuils[1] - VIE.seuils[0]) * 3 / 7; let sauts = 0, a = false;
  for (let i = 0; i < 400; i++) { p.viser(s + (i & 1 ? 0.04 : -0.04)); p.image(0, 1 / 60); const b = t.offset.y < -0.4; if (b !== a) sauts++; a = b; }
  expect(sauts).toBeLessThanOrEqual(1); p.viser(s + 0.06); p.image(0, 1 / 60); expect(t.offset.y).toBeLessThan(-0.4);
});

it('filet : poussé vers le dehors, borné, sans à-coup, puis exactement au repos ; l’autre but ne bouge pas', () => {
  const f = de('filets')[0].geometry.attributes.position.array as Float32Array, q = Float32Array.from(f); let max = 0, pas = 0, dehors = 0, autre = 0;
  parc.filet(1, T.demiL + 1.9, 1, 1.2); let avantI = Float32Array.from(f);
  for (let i = 0; i < 360; i++) {
    parc.image(i / 120, 1 / 120);
    for (let k = 0; k < f.length; k += 3) { const e = Math.hypot(f[k] - q[k], f[k + 1] - q[k + 1], f[k + 2] - q[k + 2]); if (q[k] < 0) autre = Math.max(autre, e); max = Math.max(max, e); dehors = Math.max(dehors, f[k] - q[k]); pas = Math.max(pas, Math.abs(f[k] - avantI[k])); }
    avantI = Float32Array.from(f);
  }
  expect(dehors).toBeGreaterThan(0.25); expect(max).toBeLessThanOrEqual(FILET.creux); expect(pas).toBeLessThan(0.08); expect(autre).toBe(0); expect(Array.from(f)).toEqual(Array.from(q));
});

it('liberer() rend toutes les géométries, images et matières, jamais les matières prêtées', async () => {
  const p = await monte(), n = new Set<unknown>(), vus = new Set<unknown>(), suivre = (o: THREE.EventDispatcher<{ dispose: object }>) => { vus.add(o); o.addEventListener('dispose', () => n.add(o)); };
  for (const o of mailles(p)) { suivre(o.geometry as never); suivre(o.material as never); suivre((o.material as THREE.MeshBasicMaterial).map as never); }
  let brins = 0; vcSmooth.addEventListener('dispose', () => brins++); suivre(p.groupe.getObjectByName('parc-brins') as never); suivre((p.groupe.getObjectByName('parc-brins') as THREE.Mesh).geometry as never);
  let base = 0; for (const m of Object.values(PRETES)) m!.addEventListener('dispose', () => base++);
  const scene = new THREE.Scene(); scene.add(p.groupe); p.liberer(); expect(vus.size).toBeGreaterThan(30); expect(brins, 'la matière des brins est celle du ballon').toBe(0); expect(n.size).toBe(vus.size); expect(base).toBe(0); expect(scene.children.length).toBe(0); expect(p.groupe.children.length).toBe(0);
});

it('téléchargement : avance comptée, refus d’un paquet trop lourd, arrêt demandé', async () => {
  const g = globalThis as unknown as Record<string, unknown>, garde = { fetch: g.fetch, location: g.location, document: g.document }, corps = (t: string) => { g.fetch = async () => new Response(t); };
  g.location = { search: '', protocol: 'https:' }; g.document = { baseURI: 'https://jeu.test/' };
  try {
    corps(texte); let lu = 0; const p = await chargerParc(new AbortController().signal, o => { lu = o; }); expect(p.octets).toBe(texte.length); expect(lu).toBe(texte.length);
    corps('x'.repeat(PARC.MAX + 1)); await expect(chargerParc(new AbortController().signal, () => {})).rejects.toThrow('budget');
    corps(texte); await expect(chargerParc(AbortSignal.abort(), () => {})).rejects.toThrow();
  } finally { Object.assign(g, garde); }
});
