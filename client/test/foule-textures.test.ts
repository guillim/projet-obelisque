// T96 : corps de foule texturés par le paquet des personnes proches.
// 1. Fichier produit (crowd-data.ts) contre le paquet livré : un triangle texturé dont les trois coins sont des sommets du paquet
//    (même position, mêmes UV) d'une même île de l'atlas est « exact ». Les autres enjambent une couture : leurs coins hors de
//    l'île sont ramenés au bord de l'île (foule.mjs), la texture y est un peu resserrée mais ne traverse jamais l'atlas. Le test
//    borne la part des triangles exacts, la longueur des arêtes en UV rapportée à leur longueur en 3D, et vérifie qu'aucun
//    triangle texturé ne passe, dans l'atlas, au-dessus d'une échancrure de son île (emmanchure : la bande sombre du premier essai).
//    T97 : les triangles de classe cheveux qui ne sont pas exacts lisent une zone de cheveux purs et sont jugés par le deuxième test.
// 2. Matériau et géométries : le matériau de foule lit l'atlas et les masques du modèle une fois le paquet posé, et s'y fond.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CROWD_LOD, CROWD_BIN } from '../src/crowd-data';
import { unpackBlob, inflateRaw } from '../src/blob';
import { crowdMat, texturerFoule } from '../src/personnages/materiaux';
import { geometriesFoule } from '../src/personnages/foule';

const PAQUET = import.meta.glob('../public/tex/p1-*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const fichier = (nom: string) => PAQUET[`../public/tex/p1-${nom}.txt`];

/** Sommets du paquet par position (mm) et UV (12 bits) → îles de l'atlas auxquelles ils appartiennent (format de proches/geo.mjs). */
function ilesDuPaquet(nom: string): { iles: Map<string, number[]>; couvert: (uv: number[][]) => number } {
  const man = JSON.parse(fichier('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
  const b = inflateRaw(Uint8Array.from(atob(fichier(`${nom}-geo`).trim()), c => c.charCodeAt(0)), man.modeles.find(m => m.nom === nom)!.fichiers.geo.taille), d = new DataView(b.buffer);
  const nj = d.getUint32(0, true), t = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + nj))) as { sommets: number; p0: number[]; ps: number[] | number; listes: { coupe: boolean; n: number[] }[] };
  const nV = t.sommets, u16 = (o: number) => d.getUint16(o, true); let o = 4 + nj;
  const prendre = (octets: number, n: number) => { o += (4 - o % 4) % 4; const debut = o; o += octets * n; return debut; };
  const dp = prendre(2, nV * 3), du = prendre(2, nV * 2); prendre(1, nV * 4); prendre(1, nV * 4); prendre(1, nV * 4);
  const parent = Uint32Array.from({ length: nV }, (_, i) => i), racine = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const pris = new Uint8Array(nV), tris: number[][] = [];
  for (const l of t.listes) l.n.forEach((n, niveau) => { const debut = prendre(2, n); if (niveau || l.coupe) return;
    for (let j = 0; j < n; j += 3) { const s = [0, 1, 2].map(k => u16(debut + (j + k) * 2)), a = racine(s[0]); parent[racine(s[1])] = a; parent[racine(s[2])] = a; for (const i of s) pris[i] = 1; tris.push(s); } });
  const m = new Map<string, number[]>(), ps = (k: number) => Array.isArray(t.ps) ? t.ps[k] : t.ps;
  for (let i = 0; i < nV; i++) { if (!pris[i]) continue;
    const mm = [0, 1, 2].map(k => Math.round(Math.fround(t.p0[k] + u16(dp + (i * 3 + k) * 2) * ps(k)) * 1e3)), uv = [0, 1].map(k => Math.round(Math.fround(u16(du + (i * 2 + k) * 2) / 65535) * 4095));
    const cle = [...mm, ...uv].join(); let l = m.get(cle); if (!l) m.set(cle, l = []); l.push(racine(i)); }
  // couverture de l'atlas par île (grille 512 × 768, lue avec un pixel de marge) : part des points intérieurs d'un triangle d'UV
  // (12 bits) qui tombent sur une même île
  const GW = 512, GH = 768, grille = new Int32Array(GW * GH).fill(-1), uvDe = (i: number) => [u16(du + i * 4) / 65535 * GW, u16(du + i * 4 + 2) / 65535 * GH];
  for (const s of tris) { const P = s.map(uvDe), xs = P.map(q => q[0]), ys = P.map(q => q[1]), det = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(det) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(GH - 1, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(GW - 1, Math.ceil(Math.max(...xs))); x++) {
      const a = ((P[1][1] - P[2][1]) * (x + 0.5 - P[2][0]) + (P[2][0] - P[1][0]) * (y + 0.5 - P[2][1])) / det, b = ((P[2][1] - P[0][1]) * (x + 0.5 - P[2][0]) + (P[0][0] - P[2][0]) * (y + 0.5 - P[2][1])) / det;
      if (a >= -0.02 && b >= -0.02 && a + b <= 1.02) grille[y * GW + x] = racine(s[0]); } }
  const couvert = (uv: number[][]) => { const vus = new Map<number, number>(); let k = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) { const a = (i + 1 / 3) / 6, b = (j + 1 / 3) / 6, c = 1 - a - b, x = Math.floor((a * uv[0][0] + b * uv[1][0] + c * uv[2][0]) / 4095 * GW), y = Math.floor((a * uv[0][1] + b * uv[1][1] + c * uv[2][1]) / 4095 * GH), ici = new Set<number>(); k++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && grille[yy * GW + xx] >= 0) ici.add(grille[yy * GW + xx]); }
      for (const q of ici) vus.set(q, (vus.get(q) ?? 0) + 1); }
    return Math.max(0, ...vus.values()) / k; };
  return { iles: m, couvert };
}

describe('corps de foule texturés (T96)', () => {
  it('UV des corps de foule : triangles exacts en majorité, aucune arête qui traverse l’atlas, aucun triangle au-dessus d’une échancrure', () => {
    const bin = unpackBlob(CROWD_BIN, CROWD_LOD.segs, CROWD_LOD.taille), bilan: { nom: string; niveau: number; exacts: number; longues: number; trous: number }[] = [];
    for (const mo of CROWD_LOD.modeles) { const { iles, couvert } = ilesDuPaquet(mo.nom);
      mo.niveaux.forEach((n, niveau) => { const p = new Int16Array(bin, n.p, n.nv * 3), ix = new Uint16Array(bin, n.i, n.ni), uq = new Uint16Array(bin, n.u, n.nv * 2), kl = new Uint8Array(bin, n.k, n.nv); let exacts = 0, trous = 0;
        const arete = (a: number, b: number) => [Math.hypot((uq[a * 2] - uq[b * 2]) / 4095, (uq[a * 2 + 1] - uq[b * 2 + 1]) / 4095 * 1.5), Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) / 1000];
        const dens: number[] = [], autres: number[][] = [];
        for (let j = 0; j < n.ni; j += 3) { const s = [ix[j], ix[j + 1], ix[j + 2]]; if (s.every(i => uq[i * 2] === 65535)) continue;
          const [a, b, c] = s.map(i => iles.get([p[i * 3], p[i * 3 + 1], p[i * 3 + 2], uq[i * 2], uq[i * 2 + 1]].join()) ?? []), exact = a.some(q => b.includes(q) && c.includes(q));
          if (exact) exacts++; else if (kl[s[2]] === 3) continue;
          // le triangle, droit dans l'atlas, reste sur une île : sinon il lit le fond de l'atlas par-dessus une échancrure (bande sombre)
          if (couvert(s.map(i => [uq[i * 2], uq[i * 2 + 1]])) < 0.8) trous++;
          for (let k = 0; k < 3; k++) { const e = arete(s[k], s[(k + 1) % 3]); if (exact) dens.push(e[0] / e[1]); else autres.push(e); } }
        // densité de texture des triangles exacts (UV par mètre) : une arête d'un triangle ramené au bord d'une île n'en dépasse pas le triple
        dens.sort((x, y) => x - y); const haut = dens[Math.floor(dens.length * 0.95)];
        bilan.push({ nom: mo.nom, niveau, exacts: Math.round(100 * exacts / (n.ni / 3)), longues: autres.filter(e => e[0] > 3 * haut * e[1] + 0.01).length, trous }); }); }
    expect(bilan.length).toBe(12);
    expect(bilan.filter(x => x.longues > 0 || x.trous > 0)).toEqual([]);
    // planchers 5 points sous la plus petite part de triangles exacts mesurée par niveau (68, 49 et 20 % depuis la coque de f2, T97)
    expect(bilan.filter(x => x.exacts < [63, 44, 15][x.niveau])).toEqual([]);
  });

  it('les cheveux lisent l’atlas, jamais le cuir chevelu peint sous les mèches du personnage complet (plaque claire sur la nuque de T96)', () => {
    const bin = unpackBlob(CROWD_BIN, CROWD_LOD.segs, CROWD_LOD.taille), bilan: { nom: string; niveau: number; cheveux: number; zone: number; meches: number; exacts: number; ailleurs: number; nus: number; autres: number }[] = [];
    for (const mo of CROWD_LOD.modeles) { const { iles } = ilesDuPaquet(mo.nom), [u0, v0, u1, v1] = mo.cheveux ?? [-9, -9, -9, -9];
      // modèles à coque : la zone de cheveux purs est dans le tiers de la tête ; celle de f2, dont les mèches couvrent un crâne peint, dans le quart des mèches
      expect(mo.cheveux !== null).toBe(mo.nom === 'h3' || mo.nom === 'f2');
      if (mo.cheveux) expect(u1 - u0 > 20 && v1 - v0 > 20 && v0 >= 2731 && (mo.nom !== 'f2' || u0 >= 2048)).toBe(true);
      mo.niveaux.forEach((n, niveau) => { const p = new Int16Array(bin, n.p, n.nv * 3), ix = new Uint16Array(bin, n.i, n.ni), uq = new Uint16Array(bin, n.u, n.nv * 2), kl = new Uint8Array(bin, n.k, n.nv), b = { nom: mo.nom, niveau, cheveux: 0, zone: 0, meches: 0, exacts: 0, ailleurs: 0, nus: 0, autres: 0 };
        // la classe d'un triangle est celle de son dernier sommet (variable plate du matériau)
        for (let j = 0; j < n.ni; j += 3) { const s = [ix[j], ix[j + 1], ix[j + 2]], uv = s.map(i => [uq[i * 2], uq[i * 2 + 1]]);
          if (kl[s[2]] !== 3) { if (uv.some(q => q[0] !== 65535)) b.autres++; continue; }
          b.cheveux++;
          const [a, c, d] = s.map(i => iles.get([p[i * 3], p[i * 3 + 1], p[i * 3 + 2], uq[i * 2], uq[i * 2 + 1]].join()) ?? []);
          if (uv.some(q => q[0] === 65535)) b.nus++;
          else if (uv.every(q => q[0] >= u0 - 1 && q[0] <= u1 + 1 && q[1] >= v0 - 1 && q[1] <= v1 + 1)) b.zone++;
          else if (!mo.cheveux && uv.every(q => q[0] >= 2048 && q[1] >= 2731)) b.meches++;
          else if (!mo.cheveux && a.some(q => c.includes(q) && d.includes(q))) b.exacts++;
          else b.ailleurs++; }
        bilan.push(b); }); }
    expect(bilan.length).toBe(12);
    // un triangle de cheveux lit la zone de cheveux purs, ou, sur un modèle sans coque, le quart des mèches ou ses propres UV du paquet
    expect(bilan.filter(x => x.ailleurs > 0)).toEqual([]);
    // plus de casque de couleur plate (la cuisson d'avant T97 ne texturait aucun triangle de cheveux) : tout est texturé sur un modèle à
    // coque ; sans coque, seuls les triangles à cheval sur une couture restent en couleur par sommet (premier niveau : 6 sur 48 pour h1, 13 sur 48 pour f1 ; borne à 40 %)
    expect(bilan.filter(x => x.nus > (CROWD_LOD.modeles.find(m => m.nom === x.nom)!.cheveux ? 0 : x.niveau ? x.cheveux : 0.4 * x.cheveux))).toEqual([]);
    // la classe et les UV sont bien lus : chaque maillage a des triangles de cheveux, et plus de la moitié de ses triangles lisent l'atlas
    expect(bilan.filter(x => x.cheveux < 4 || x.autres < 55)).toEqual([]);
  });

  it('le matériau de foule lit l’atlas et les masques de son modèle une fois le paquet posé, et s’y fond', () => {
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(), new THREE.DirectionalLight());
    const m = crowdMat(new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), [0.2, 0.2, 0.2], scene);
    const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    m.onBeforeCompile(sh as never, null as never);
    // sans le paquet : aucune lecture (uTex à 0 ferme la branche)
    expect(sh.uniforms.uTex.value).toBe(0);
    const c = new THREE.Texture(), r = new THREE.Texture();
    texturerFoule(m, c, r, 0.5);
    expect([sh.uniforms.uCarte.value, sh.uniforms.uMasque.value, sh.uniforms.uTex.value]).toEqual([c, r, 0.5]);
    texturerFoule(m, c, r, 1);
    expect(sh.uniforms.uTex.value).toBe(1);
    // la couleur dessinée vient des deux lectures, aux UV du sommet, pesée par uTex
    const f = sh.fragmentShader.replace(/\s+/g, ' ');
    expect(f).toContain('vec3 tx = texture2D( uCarte, vUvF ).rgb; vec4 mq = texture2D( uMasque, vUvF );');
    expect(f).toContain('albF = mix( albF, tx, step( 0.0, vUvF.x ) * uTex );');
    // T97 : le ton des cheveux texturés est réglé sur le personnage complet, de jour seulement
    expect(f).toContain('albF = mix( albF, albF * CHEV_K + CHEV_S, chev * min( uEnv, 1.0 ) * uTex );');
    expect(f).toContain('diffuseColor.rgb = diffuseColor.rgb * albF * vLit');
    expect(sh.vertexShader).toContain('vUvF = aUv;');
  });

  it('les douze maillages de foule portent les UV de l’atlas', () => {
    const geos = geometriesFoule().flat(); expect(geos.length).toBe(12);
    for (const g of geos) { const uv = g.getAttribute('aUv'); expect(uv.count).toBe(g.getAttribute('position').count); let avec = 0;
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (u >= 0) { avec++; expect(u <= 1 && v >= 0 && v <= 1).toBe(true); } }
      expect(avec / uv.count).toBeGreaterThan(0.25); }
  });
});
