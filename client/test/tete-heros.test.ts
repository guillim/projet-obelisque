// T1230, T1231, T1233 : les têtes sculptées, héros, joueuse et passants ; cheveux refaits en brins. Fichier livré, niveaux et leurs marges, programmes partagés, qui la porte, humeurs du visage.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { octetsTete, teteDe } from './tete-commitee';
import { lireTete, type Tetes3D } from '../src/personnages/tete-fichier';
import { ACT_HIT_HEAD } from '../src/personnages/gestes';
import { GENRE_JOUEUR } from '../src/people';
import { SANS_PEAU, SANS_TETE, detacherCheveux, garderCheveux, type Proche } from '../src/personnages/proches';
import { LARGE_MINE, SEUILS, TetesSculptees, matBrins, matTete, niveauTete, partBrins, partVisage, tailleTete, type Mine } from '../src/personnages/tete-heros';
import { BONNET, formeTete } from '../src/personnages/hiver';
import { E_ANGRY, E_HEART, E_SAD, E_SURPRISE } from '@shared/emote';

/** Position (m) du sommet `i` du visage `v`, puis du point de brin `i`. */
const pos = (t: Tetes3D, i: number, v = 0): number[] => { const s = (v * t.n + i) * 8, q = new Uint16Array(t.forme.buffer); return [0, 1, 2].map(x => t.p0[x] + q[s + x] * t.ps[x]); };
const brin = (t: Tetes3D, i: number, v = 0): number[] => { const s = (v * t.points + i) * 8, q = new Int16Array(t.brin.buffer); return [0, 1, 2].map(x => q[s + x] * 2 / 32767); };
/** Famille du point de brin `i` : 0 cheveux, 1 cheveux fins ou barbe du héros, 2 ses sourcils, ou la barbe et les cheveux gris de h4, 3 cils, 4 place vide. */
const famille = (t: Tetes3D, i: number, v = 0): number => t.brin[(v * t.points + i) * 4 + 2] >>> 24;
const t = teteDe('heros'), g = teteDe('gens'), P5 = 1 / Math.tan(30 * Math.PI / 180), aire = (a: number[], b: number[], c: number[]) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };

describe('fichier', () => {
  it('trois niveaux de plus en plus légers, dans leur budget, sans triangle nul', () => {
    const tri = t.idx.map(a => a.length / 3); expect(tri[0]).toBeLessThan(5300); expect(tri[1]).toBeLessThan(2800); expect(tri[2]).toBeLessThan(800);
    const nuls = t.idx.map(a => { let k = 0; for (let i = 0; i < a.length; i += 3) if (aire(...[0, 1, 2].map(j => pos(t, a[i + j])) as [number[], number[], number[]]) < 1e-12) k++; return k; });
    nuls.forEach((k, l) => expect(k / tri[l], `niveau ${l}`).toBeLessThan(0.01));
    for (const p of [0, 1, 2, 3]) expect(t.idx[1].some(v => t.part[v] === p), `pièce ${p} au niveau du jeu`).toBe(true);
  });
  it('tous les brins, rubans compris, sous 22 500 triangles, chacun à sa place sur la tête', () => {
    expect(t.brins.reduce((s, b) => s + b.n * (b.k - 1) * 2, 0)).toBeLessThan(22500);
    for (const f of [t, g]) for (let v = 0; v < f.visages.length; v++) for (let i = 0; i < f.points; i++) { if (famille(f, i, v) > 3) continue; const p = brin(f, i, v); if (Math.abs(p[2]) > 0.2 || p[1] < 1.3 || p[1] > 2) throw new Error(`point ${i} du visage ${v} : ${p}`); }
  });
  it('un fichier coupé, rallongé ou d’une autre version est refusé', () => {
    const o = octetsTete('heros'), copie = (n: number) => { const a = new Uint8Array(n); a.set(o.subarray(0, n)); return a.buffer as ArrayBuffer; };
    expect(() => lireTete(copie(o.length))).not.toThrow(); expect(() => lireTete(copie(o.length - 1))).toThrow('tronqué'); expect(() => lireTete(copie(o.length + 1))).toThrow('tronqué');
    const v = new Uint8Array(copie(o.length)), s = new TextDecoder('latin1').decode(v.subarray(0, 200)), k = s.search(/"v": ?1/) + s.match(/"v": ?1/)![0].length - 1; v[k] = 57; expect(() => lireTete(v.buffer)).toThrow('version');
  });
  it('deux coupes du nez pour son ombre : la chair en dedans, l’air devant et la lèvre en dehors', () => {
    const val = (d: number[], x: number, y: number) => d[0] * x + d[1] * y + d[2]; 
    for (const f of [t, g]) for (const [n, { nez }] of f.visages.entries()) for (const c of [0, 2]) {
      expect(nez).toHaveLength(4); expect([nez[0][3], nez[1][3]], 'gris de la barbe, écart où la coupe du milieu commence à compter (sous la narine)').toEqual([f === g && f.visages[n].corps === 'h4' ? 0.3 : 0, f === g ? 0.009 : 0]); expect(nez[2][3]).toBeCloseTo(0.011, 4);
      // la pointe de la coupe est le croisement de ses deux droites
      const [u, v] = [nez[c], nez[c + 1]], q = u[0] * v[1] - u[1] * v[0], x = (u[1] * v[2] - v[1] * u[2]) / q, y = (v[0] * u[2] - u[0] * v[2]) / q;
      let d = 1; for (let i = 0; i < f.n; i++) if (f.part[i] === 0) { const p = pos(f, i, n); d = Math.min(d, Math.hypot(p[0] - x, p[1] - y, Math.abs(p[2]) - (c ? u[3] : 0))); } expect(d, `coupe ${c}`).toBeLessThan(0.006);
      const dedans = (dx: number, dy: number) => Math.min(val(u, x + dx, y + dy), val(v, x + dx, y + dy)) > 0; expect([dedans(-0.012, 0), dedans(0.004, 0), dedans(-0.012, -0.03), dedans(-0.005, 0.05)]).toEqual([true, false, false, false]);
    }
  });
  it('relu deux fois, il donne les mêmes tampons', () => { expect(teteDe('heros')).toEqual(t); expect(teteDe('gens')).toEqual(g); });
  it('huit visages sur une topologie plus légère que celle du héros, un par corps, tous différents', () => {
    expect(g.visages.map(v => v.corps)).toEqual(['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3']); const tri = g.idx.map(a => a.length / 3); tri.forEach((k, l) => expect(k, `niveau ${l}`).toBeLessThan([4800, 2050, 600][l])); tri.forEach((k, l) => expect(k).toBeLessThan(t.idx[l].length / 3));
    // l'écart entre deux visages, une fois leurs yeux au même endroit : au moins un millimètre en moyenne sur la peau
    for (let a = 0; a < 8; a++) for (let b = 0; b < a; b++) { let s = 0, k = 0; const [A, B] = [g.visages[a].yeux, g.visages[b].yeux]; for (let i = 0; i < g.n; i++) if (g.part[i] === 0) { const p = pos(g, i, a), q = pos(g, i, b); s += Math.hypot(p[0] - A[0] - q[0] + B[0], p[1] - A[1] - q[1] + B[1], p[2] - q[2]); k++; } expect(s / k, `${a} et ${b}`).toBeGreaterThan(0.001); }
    for (const v of g.visages) { expect(v.clin).toBeGreaterThan(1); if (v.coupe! < 0) expect(v.garde!.some(x => x)).toBe(true); }
  });
  it('T1357 : paupières fermées, plus un point du globe ne se voit de face ; ouvertes, on le voit', () => {
    for (const f of [t, g]) for (const [n, v] of f.visages.entries()) {
      const [, ey, ez, r] = v.yeux, pres = f.idx[0], R = 21;
      // rayons tirés de face sur l'œil : la première surface touchée est-elle le globe ?
      const vus = (clin: number): number => { const P = (i: number) => pos(f, i, n).map((x, c) => x + (i < f.bouge ? f.morphe[i * 21 + c] * f.ech * v.taille * clin : 0)); let vu = 0;
        for (const cote of [1, -1]) { const devant = new Float64Array(R * R).fill(-9), quoi = new Uint8Array(R * R);
          for (let k = 0; k < pres.length; k += 3) { const q = f.part[pres[k]]; if (q > 2) continue; const [A, B, C] = [P(pres[k]), P(pres[k + 1]), P(pres[k + 2])]; if (Math.hypot(A[1] - ey, A[2] - cote * ez) > 2.5 * r) continue;
            const d = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]); if (Math.abs(d) < 1e-12) continue;
            for (let j = 0; j < R * R; j++) { const y = ey + ((j / R | 0) / (R - 1) - 0.5) * 1.4 * r, z = cote * ez + (j % R / (R - 1) - 0.5) * 1.4 * r, u = ((y - A[1]) * (C[2] - A[2]) - (z - A[2]) * (C[1] - A[1])) / d, w = ((B[1] - A[1]) * (z - A[2]) - (B[2] - A[2]) * (y - A[1])) / d;
              if (u < 0 || w < 0 || u + w > 1) continue; const x = A[0] + u * (B[0] - A[0]) + w * (C[0] - A[0]); if (x > devant[j]) { devant[j] = x; quoi[j] = q; } } }
          vu += quoi.reduce((s, q) => s + +(q === 2), 0); }
        return vu / (2 * R * R); };
      const o = vus(0), c = vus(v.clin); console.log(v.corps ?? 'heros', 'ouvert', o.toFixed(3), 'fermé', c.toFixed(4)); expect(o, `${v.corps} ouvert`).toBeGreaterThan(0.15); expect(c, `${v.corps} fermé`).toBeLessThan(0.005); }
  });
  it('T1233 : les huit passants ont leurs cheveux en brins, courts et accrochés à la tête', () => {
    const { n, k } = g.brins[0], F = g.visages.length, refaits = g.visages.map((v, i) => ({ v, i })).filter(x => x.v.coupe! >= 0); expect(refaits.map(x => x.v.corps)).toHaveLength(F);
    for (let v = 0; v < F; v++) { const l = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) l[famille(g, i * k, v)]++;
      expect(l[0] + l[1] + l[2]).toBe(n); expect(l[2], 'brins de barbe, et 87 cheveux gris').toBe(g.visages[v].corps === 'h4' ? 467 : 0); expect(l[1] / n).toBeGreaterThan(0.2); expect(l[1] / n).toBeLessThan(0.5);
      // chaque brin est court, sans saut, et part près de la tête : jamais devant les yeux
      let devant = 0; const [ex, ey] = g.visages[v].yeux; for (let i = 0; i < n; i++) for (let s = 0; s < k; s++) { const p = brin(g, i * k + s, v); expect(Math.hypot(p[0] - ex + 0.08, p[1] - ey - 0.04, p[2])).toBeLessThan(0.21); if (Math.abs(p[2]) < 0.042 && Math.abs(p[1] - ey) < 0.012 && p[0] > ex) devant++;
        if (s) { const q = brin(g, i * k + s - 1, v); expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThan(({ f1: 0.04, f2: 0.06, h5: 0.03 } as Record<string, number>)[g.visages[v].corps!] ?? 0.015); } }
      // une boucle folle au bord de la frange, au plus
      expect(devant, `points de brins devant les yeux de ${g.visages[v].corps}`).toBeLessThan(5); }
  });
  it('T1233 : chaque sommet de coque dit ce que le nuanceur y dessine, boucles, cheveux un par un ou gris', () => {
    // le dernier octet d'un sommet : 1, des boucles ; 0,2, des cheveux ; au-delà, leur part de gris ; 0, le chignon et le héros, qui gardent la carte seule
    const grain = (t: typeof g, v: number) => { const o = new Uint8Array(t.forme.buffer), l = [...t.part].flatMap((p, i) => p === 3 ? [o[(v * t.n + i) * 16 + 15] / 255] : []); return [l.filter(x => x > 0.1).length, Math.max(...l)]; };
    const coques = g.visages.map((v, i) => [v.corps, ...grain(g, i)] as [string, number, number]), nappe = coques[0][1]; expect(nappe).toBeGreaterThan(300);
    for (const [corps, n, haut] of coques) { expect(n, corps).toBe(nappe); if (corps === 'h3' || corps === 'f3') expect(haut).toBe(1); else if (corps === 'h4') { expect(haut).toBeGreaterThan(0.3); expect(haut).toBeLessThan(0.45); } else expect(haut).toBeCloseTo(0.2, 2); }
    expect(grain(t, 0)[1]).toBe(0);
  });
  it('T1233 : cheveux refaits, plus aucune mèche découpée du corps n’est gardée', () => {
    const mod = { uv: new Float32Array(8).fill(0.9), bi: new Float32Array(16), bw: new Float32Array(16), listes: [{ coupe: true, idx: [new Uint16Array([0, 1, 2])] }] } as unknown as Proche, marques = (refaits: boolean) => [0, 1, 2, 3].map(i => garderCheveux(mod, new Uint8Array([8]), refaits).bi[i * 4 + 3]);
    expect(marques(false)).toEqual([1, 1, 1, 1]); expect(marques(true)).toEqual([0, 0, 0, 1]);
  });
  it('la peau retirée ne tire plus un coin de mèche : aucun triangle ne mêle un sommet gardé et un sommet caché', () => {
    // deux triangles qui partagent une arête : du cheveu (0, 1, 2), de la peau (1, 2, 3)
    const v4 = () => new Float32Array(16), mod = { pos: new Float32Array(12).map((_, i) => i), nrm: new Float32Array(12), uv: new Float32Array(8), bi: v4(), bw: v4(), listes: [{ coupe: false, idx: [new Uint16Array([0, 1, 2, 1, 2, 3]), new Uint16Array([1, 2, 3]), new Uint16Array(0)] }] } as unknown as Proche, garde = new Uint8Array([0b111]);
    const { mod: m, loin } = detacherCheveux(mod, [new Uint16Array([0, 1, 2, 1, 2, 3])], garde), oui = (i: number) => i < 3; expect(m.pos.length / 3).toBe(6); expect([...m.pos.subarray(12, 18)]).toEqual([3, 4, 5, 6, 7, 8]);
    for (const ix of [...m.listes[0].idx, ...loin]) for (let j = 0; j < ix.length; j += 3) { const k = [ix[j], ix[j + 1], ix[j + 2]].filter(oui).length; expect(k === 0 || k === 3).toBe(true); }
  });
});

describe('niveaux', () => {
  it('T1233 : les brins d’un passant s’éteignent plus tôt que ceux du héros, sans marche', () => {
    const { rien, passant } = SEUILS.brins; expect(partBrins(passant, passant)).toBe(0); expect(partBrins(passant)).toBeGreaterThan(0.03); expect(passant).toBeGreaterThan(rien);
    for (let s = 0.03; s < 0.4; s += 0.0005) expect(partBrins(s + 0.0005, passant) - partBrins(s, passant)).toBeLessThan(0.004);
  });
  const D = (s: number) => 0.25 * P5 / (2 * s);
  it('le joueur vu par la caméra du jeu est au deuxième niveau, une tête à 1 m au premier, à 10 m au troisième', () => {
    expect([1, 2.85, 10].map(d => niveauTete(tailleTete(d, P5), 1))).toEqual([0, 1, 2]);
  });
  it('à ±8 % d’un seuil, le niveau ne bouge plus', () => {
    for (const [seuil, a, b] of [[SEUILS.pres, 0, 1], [SEUILS.loin, 1, 2]] as const) for (const depart of [a, b]) { let n: number = depart;
      for (let i = 0; i < 200; i++) { n = niveauTete(seuil * (1 + 0.08 * Math.sin(i * 1.7)), n); expect(n).toBe(depart); } }
  });
  it('aller et retour par pas de 0,2 m : un seul changement par seuil dans chaque sens', () => {
    let n = 0, c = 0; const passe = (d: number) => { const m = niveauTete(tailleTete(d, P5), n); if (m !== n) c++; n = m; };
    for (let d = 0.6; d < 12; d += 0.2) { passe(d); passe(d + 0.1); passe(d); } expect([n, c]).toEqual([2, 2]);
    for (let d = 12; d > 0.6; d -= 0.2) { passe(d); passe(d - 0.05); passe(d); } expect([n, c]).toEqual([0, 4]);
  });
  it('brins et expressions sont revenus à rien avant le troisième niveau, sans marche', () => {
    const bas = SEUILS.loin * (1 + SEUILS.marge); expect(partBrins(SEUILS.loin * (1 - SEUILS.marge))).toBe(0); expect(partBrins(bas)).toBeLessThan(0.01); expect(partVisage(SEUILS.loin)).toBe(0);
    let p = partBrins(tailleTete(0.4, P5)); for (let d = 0.4; d < 12; d += 0.02) { const q = partBrins(tailleTete(d, P5)); expect(q).toBeLessThanOrEqual(p); expect(p - q).toBeLessThan(0.08); p = q; }
    expect(D(SEUILS.pres)).toBeCloseTo(1.73, 1);
  });
});

describe('dessin', () => {
  const vide = () => new THREE.DataTexture(new Uint8Array(4), 1, 1), scene = new THREE.Scene();
  it('le héros et les passants partagent les mêmes programmes ; le fondu a le sien', () => {
    const d = vide(), l = { fiches: d, morphe: d, forme: d, brin: d };
    const a = matTete(t, d, d, l, scene), b = matTete(g, d, d, l, scene); expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const code = (m: THREE.Material): string => { const l = m instanceof THREE.MeshBasicMaterial ? THREE.ShaderLib.basic : THREE.ShaderLib.standard, s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(s as never, null as never); return s.vertexShader + s.fragmentShader; };
    expect(code(a)).toBe(code(b)); const x = matBrins(t, l, scene), y = matBrins(g, l, scene); expect(x.customProgramCacheKey()).toBe(y.customProgramCacheKey()); expect(code(x)).toBe(code(y));
  });
  it('T1234 : sous un bonnet, plus un cheveu dans la laine, gris de h4 compris ; barbe, sourcils et cils restent', () => {
    const d = vide(), m = matBrins(g, { fiches: d, morphe: d, forme: d, brin: d }, scene), s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; m.onBeforeCompile(s as never, null as never);
    // la condition même du nuanceur, relue ici : un point caché est un point au-dessus du bord, d'une famille qu'elle retient
    const regle = s.vertexShader.match(/if \( (uHiver > 0\.5 && .*sousBonnet\( p, etat\.w, 0\.002 \) > 0\.5) \) larg = 0\.0;/)![1], cache = new Function('g', 'dessous', `const uHiver = 1, p = 0, etat = { w: 0 }, sousBonnet = () => dessous; return ${regle};`) as (g: number, dessous: number) => boolean;
    const RANGS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3'], gris: Record<string, number> = {}, bas: number[] = [];
    for (const f of [t, g]) for (const [v, { corps }] of f.visages.entries()) { const b = formeTete(f === t ? 0 : RANGS.indexOf(corps!)), h = (p: number[]) => p[1] - b.y - BONNET.pente * (p[0] - b.cx);
      let base = 0; for (const { n, k } of f.brins) { for (let i = 0; i < n; i++) { const pts = Array.from({ length: k }, (_, j) => base + i * k + j), F = famille(f, pts[0], v); if (F > 3) continue; const hauts = pts.map(j => h(brin(f, j, v)));
          if (Math.max(...hauts) > 0) { if (f === g && F === 2) gris[corps!] = (gris[corps!] ?? 0) + 1; expect(F, `famille d'un brin sous la laine, ${corps}`).toBeLessThan(3); } else if (f === g && F === 2) bas.push(Math.max(...hauts));
          for (const y of hauts) expect(cache(F, y > 0 ? 1 : 0), `${corps}, famille ${F}, ${(y * 1000).toFixed(1)} mm au-dessus du bord`).toBe(y > 0); }
        base += n * k; } }
    expect(gris).toEqual({ h4: 74 }); expect(bas, 'la barbe de h4, et ses cheveux gris nés sous le bord').toHaveLength(393);
  });
  it('T1234 : aucune dérivée dans une branche, où elle n’est pas définie', () => {
    const d = vide(), m = matTete(g, d, d, { fiches: d, morphe: d, forme: d, brin: d }, scene), s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s as never, null as never);
    const code = s.fragmentShader, a = code.indexOf('brutA = fwidth('), fin = code.indexOf('if ( vAo.y > 0.5 ) { vec2 q'); expect(a).toBeGreaterThan(0); expect(fin).toBeGreaterThan(a);
    const apres = code.slice(fin, code.indexOf('#include', fin)); expect(apres).toContain('textureGrad('); expect(apres).not.toMatch(/dFdx|dFdy|fwidth/);
  });
  it('les têtes d’un même corps vont dans le même appel, rien ne porte d’ombre, tout est rendu à l’image suivante', () => {
    const h = new TetesSculptees(t, vide(), vide(), new THREE.Scene(), 'essai', 3, [0]), mats = new Float32Array(22 * 12), m: Mine = { mine: new Float32Array(LARGE_MINE), o: 0, clin: 0, lacet: 0, code: 7, trame: 0, chev: [-1, 0, 0], peau: 1, simple: false };
    h.debut(); for (let i = 0; i < 3; i++) expect(h.poser(0, mats, 0, 2.8, P5, m, 1)).toBe(1); expect(h.poser(0, mats, 0, 2.8, P5, m, 1)).toBe(-1); h.fin();
    expect(h.tetes.map(x => x.count)).toEqual([0, 3, 0]); expect(h.brins.map(x => x.count)).toEqual([0, 3]); expect([...h.tetes, ...h.brins].some(x => x.castShadow)).toBe(false);
    const tri = h.brins[1].geometry.drawRange.count / 3; expect(tri).toBeGreaterThan(100); expect(tri).toBeLessThan(3000);
    h.debut(); h.fin(); expect([...h.tetes, ...h.brins].some(x => x.visible)).toBe(false);
  });
  it('huit visages différents : un seul appel par niveau, chacun lit sa ligne et sa couche', () => {
    const h = new TetesSculptees(g, vide(), vide(), new THREE.Scene(), 'essai', 40, [0, 1, 2, 3, 4, 5, 6, 7]), mats = new Float32Array(22 * 12), m: Mine = { mine: new Float32Array(LARGE_MINE), o: 0, clin: 1, lacet: 0, code: 7, trame: 0, chev: [-1, 0, 0], peau: 1, simple: false };
    h.debut(); for (let v = 0; v < 8; v++) h.poser(v, mats, 0, 2.8, P5, m, 1); h.fin(); expect([...h.tetes, ...h.brins].filter(x => x.visible).length).toBeLessThanOrEqual(2); expect(h.tetes[1].count).toBe(8);
    const f = (h as unknown as { f: Float32Array }).f; expect([0, 1, 2, 3, 4, 5, 6, 7].map(v => f[v * 108 + 87])).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    // teinte demandée : les sourcils peints la suivent, au gain que la carte attend
    h.debut(); h.poser(3, mats, 0, 2.8, P5, { ...m, chev: [0.09, 0.18, 0.27] }, 1); expect([56, 57, 58].map(k => f[k])).toEqual([0.2, 0.4, 0.6].map(x => expect.closeTo(x, 4)));
    // une presse vue par le niveau allégé : douze têtes au deuxième niveau, les suivantes au dernier, aucune avec des brins
    h.debut(); for (let k = 0; k < 20; k++) h.poser(k % 8, mats, 0, 2.8, P5, { ...m, simple: true }, 1); h.fin(); expect(h.tetes.map(x => x.count)).toEqual([0, 12, 8]); expect(h.brins.some(x => x.visible)).toBe(false);
  });
});

describe('dans le jeu', () => {
  let bc: Banc, T = 0; const DEBOUT = { phase: 0, speed: 0, h: 0 }, cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500);
  const maille = (n: string) => bc.S.children.filter(o => o.name === n) as THREE.InstancedMesh[], comptes = () => [0, 1, 2].map(k => maille(`tete-0-${k}`)[0]?.count ?? -1);
  const codes = () => { const o: number[] = []; bc.S.traverse(m => { if (m instanceof THREE.InstancedMesh && m.visible && !m.name.endsWith('coupe') && m.geometry.attributes.aShirt && m.geometry.attributes.aBas) for (let i = 0; i < m.count; i++) o.push((m.geometry.attributes.aShirt as THREE.InstancedBufferAttribute).getW(i)); }); return o; };
  const image = (d: number, plus: object = {}, autre = false) => { T += 1 / 60; bc.P.pose(0, { ...DEBOUT, x: 0, y: 0, ...plus }, T); if (autre) bc.P.pose(1, { ...DEBOUT, x: 0, y: 1 }, T); else bc.P.hide(1);
    cam.position.set(d, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); bc.P.commit(d, 0, cam); };
  beforeAll(async () => { bc = await banc(8); await chargerPaquet(bc, false, true, true); bc.P.look(0, 0, 0x336699, GENRE_JOUEUR); bc.P.look(1, 0, 0x336699); bc.P.places([0, 0]); for (let i = 0; i < 90; i++) image(2.85, {}, true); }, 60000);
  it('le joueur et le promeneur au même corps ont chacun la leur ; le promeneur garde les cheveux du corps', () => {
    const surH1 = bc.S.children.filter(o => o instanceof THREE.InstancedMesh && o.name.startsWith('proche-0-') && !o.name.endsWith('coupe')).reduce((t, o) => t + (o as THREE.InstancedMesh).count, 0);
    expect(surH1, 'le promeneur est bien sur le corps du héros').toBe(2);
    image(2.85, {}, true); expect(comptes()).toEqual([0, 1, 0]); const c = codes(); expect(c.map(x => x >= SANS_PEAU ? 'peau' : x >= SANS_TETE ? 'tete' : 'rien').sort()).toEqual(['peau', 'tete']); expect([0, 1, 2].reduce((s, k) => s + maille(`tete-1-${k}`)[0].count, 0)).toBe(1);
    image(2.85); expect(comptes()).toEqual([0, 1, 0]);
  });
  it('de très près puis de loin, chaque niveau à son tour et toujours une seule tête', () => {
    const vus = new Set<string>(); for (let d = 0.8; d < 14; d += 0.05) { image(d); const c = comptes(); expect(c[0] + c[1] + c[2], `à ${d.toFixed(2)} m`).toBe(1); vus.add(c.join('')); } expect([...vus]).toEqual(['100', '010', '001']);
  });
  it('T1233 : à 5 m, plus un brin sur un passant refait, encore quelques-uns sur le héros ; à 3 m, les deux en ont', () => {
    const passant = (d: number) => { T += 1 / 60; bc.P.hide(0); bc.P.hide(1); bc.P.pose(2, { ...DEBOUT, x: 0, y: 0 }, T); cam.position.set(d, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); bc.P.commit(d, 0, cam); return maille('tete-1-brins-1')[0].count; };
    bc.P.look(2, 0, 0x336699); expect([passant(3), passant(5)]).toEqual([1, 0]); bc.P.hide(2); image(5); expect(maille('tete-0-brins-1')[0].count).toBe(1);
  });
  it('T1233 : un passant aux cheveux refaits ne dessine plus une mèche découpée du corps', () => {
    const vus = new Map<number, number>(); bc.P.look(2, 0, 0x336699);
    for (let q = 0; q < 200 && vus.size < 8; q++) { bc.P.places([0, 0, q]); for (let i = 0; i < 2; i++) { T += 3; bc.P.hide(0); bc.P.hide(1); bc.P.pose(2, { ...DEBOUT, x: 0, y: 0 }, T); cam.position.set(2, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); bc.P.commit(2, 0, cam); }
      for (let r = 0; r < 8; r++) if (maille(`proche-${r}-0`)[0].count === 1) vus.set(r, maille(`proche-${r}-0-coupe`)[0].count); }
    expect([...vus].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map(r => [r, 0]));
  });
  // humeurs des yeux et des sourcils (sourire, surprise, peur, colère, douleur, tristesse), les mêmes pour la bouche, puis les paupières
  const fiche = () => { let a: Float32Array | null = null; const q = maille('tete-0-1')[0].material as THREE.Material, s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; q.onBeforeCompile(s as never, null as never); a = s.uniforms.uFiches.value.image.data as Float32Array; return [36, 37, 38, 39, 100, 101, 96, 97, 98, 99, 102, 103, 40].map(j => a![j]); };
  it('émoticônes et coup : la bonne humeur, à peine plus d’un visage le temps d’un passage, sans saut à 60 ni à 120 images par seconde', () => {
    const film = (n: number, hz: number, plus: (i: number) => object) => { const o: number[][] = []; for (let i = 0; i < n; i++) { T += 1 / hz - 1 / 60; image(2.0, plus(i)); o.push(fiche()); } return o; };
    for (const hz of [60, 120]) { film(3 * hz, hz, () => ({}));
      for (const [e, rang] of [[E_HEART, 0], [E_SURPRISE, 1], [E_ANGRY, 3], [E_SAD, 5]]) { const o = film(hz, hz, i => ({ emo: e, emoT: i / hz })); expect(o[hz - 1][rang], `émoticône ${e}`).toBeGreaterThan(0.7); const passe = (k: number) => o.findIndex(x => x[k] > 0.5); expect(passe(rang), `émoticône ${e} : les yeux avant la bouche`).toBeLessThan(passe(6 + rang)); film(3 * hz, hz, () => ({})); }
      // un coup reçu, interrompu au bout d'un quart de seconde : surprise, puis douleur, sans peur, puis calme
      const o = film(3 * hz, hz, i => i < hz / 4 ? { act: ACT_HIT_HEAD, actT: i / hz } : {}), max = (k: number) => Math.max(...o.map(x => x[k])), quand = (k: number) => o.findIndex(x => x[k] === max(k)); expect(max(1)).toBeGreaterThan(0.5); expect(max(4)).toBeGreaterThan(0.6); expect(max(2), 'plus de peur sous un coup').toBeLessThan(0.3); expect(quand(1)).toBeLessThan(quand(4)); expect(Math.max(o[3 * hz - 1][4], o[3 * hz - 1][10])).toBeLessThan(0.05);
      let saut = 0; o.forEach((x, i) => { for (const d of [0, 6]) expect(x.slice(d, d + 6).reduce((a, b) => a + b)).toBeLessThan(1.1); if (i) for (let k = 0; k < 12; k++) saut = Math.max(saut, Math.abs(x[k] - o[i - 1][k])); }); expect(saut, `à ${hz} Hz`).toBeLessThan(0.4);
    }
  });
  it('la même émoticône vue au troisième niveau ne coûte et ne montre rien', () => {
    for (let i = 0; i < 60; i++) image(2, { emo: E_HEART, emoT: i / 60 }); expect(fiche()[0]).toBeGreaterThan(0.5);
    image(12, { emo: E_HEART, emoT: 1 }); expect(comptes()).toEqual([0, 0, 1]); expect(fiche()).toEqual(Array(13).fill(0));
  });
});

describe('fichier du héros manquant', () => {
  it('T1234 : le héros revenu à sa tête du paquet garde ses mèches ; avec sa tête sculptée, il n’en a pas', async () => {
    const part = async (sculptee: true | 'sans-heros') => { const b = await banc(8); await chargerPaquet(b, false, true, sculptee); b.P.look(0, 0, 0x336699, GENRE_JOUEUR); b.P.places([0]);
      const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500); cam.position.set(2, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); for (let i = 1; i < 120; i++) { b.P.pose(0, { phase: 0, speed: 0, h: 0, x: 0, y: 0 }, i / 60); b.P.commit(2, 0, cam); }
      const q = b.S.children.find(o => o.name === 'proche-0-0-coupe') as THREE.InstancedMesh; return [q.count ? q.geometry.drawRange.count : 0, q.geometry.index!.count]; };
    const [sans, tout] = await part('sans-heros'), [avec] = await part(true); expect(sans).toBe(tout); expect(avec).toBeLessThan(tout);
  }, 60000);
});
