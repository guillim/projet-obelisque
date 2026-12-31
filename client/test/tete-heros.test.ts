// T1230 : la tête sculptée des joueurs. Fichier livré, niveaux et leurs marges, programmes partagés, qui la porte, humeurs du visage.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { octetsTete, teteDe } from './tete-commitee';
import { lireTete } from '../src/personnages/tete-fichier';
import { ACT_HIT_HEAD } from '../src/personnages/gestes';
import { GENRE_JOUEUR } from '../src/people';
import { SANS_TETE } from '../src/personnages/proches';
import { SEUILS, TetesHeros, matBrins, matTete, niveauTete, partBrins, partVisage, tailleTete } from '../src/personnages/tete-heros';
import { E_ANGRY, E_HEART, E_SURPRISE } from '@shared/emote';

const t = teteDe('h1')!, P5 = 1 / Math.tan(30 * Math.PI / 180), aire = (a: number[], b: number[], c: number[]) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };

describe('fichier', () => {
  it('trois niveaux de plus en plus légers, dans leur budget, sans triangle nul', () => {
    const tri = t.idx.map(a => a.length / 3); expect(tri[0]).toBeLessThan(5300); expect(tri[1]).toBeLessThan(2800); expect(tri[2]).toBeLessThan(800);
    const nuls = t.idx.map(a => { let k = 0; for (let i = 0; i < a.length; i += 3) if (aire(...[0, 1, 2].map(j => Array.from(t.pos.subarray(a[i + j] * 3, a[i + j] * 3 + 3))) as [number[], number[], number[]]) < 1e-12) k++; return k; });
    nuls.forEach((k, l) => expect(k / tri[l], `niveau ${l}`).toBeLessThan(0.01));
    for (const p of [0, 1, 2, 3]) expect(t.idx[1].some(v => t.part[v] === p), `pièce ${p} au niveau du jeu`).toBe(true);
  });
  it('tous les brins, rubans compris, sous 22 500 triangles, chacun à sa place sur la tête', () => {
    expect(t.brins.reduce((s, b) => s + b.n * (b.k - 1) * 2, 0)).toBeLessThan(22500);
    for (const b of t.brins) for (let i = 0; i < b.p.length; i += 3) { expect(Math.abs(b.p[i + 2])).toBeLessThan(0.2); expect(b.p[i + 1]).toBeGreaterThan(1.3); expect(b.p[i + 1]).toBeLessThan(2); }
  });
  it('un fichier coupé, rallongé ou d’une autre version est refusé', () => {
    const o = octetsTete('h1')!, copie = (n: number) => { const a = new Uint8Array(n); a.set(o.subarray(0, n)); return a.buffer as ArrayBuffer; };
    expect(() => lireTete(copie(o.length))).not.toThrow(); expect(() => lireTete(copie(o.length - 1))).toThrow('tronqué'); expect(() => lireTete(copie(o.length + 1))).toThrow('tronqué');
    const v = new Uint8Array(copie(o.length)), s = new TextDecoder('latin1').decode(v.subarray(0, 200)), k = s.search(/"v": ?1/) + s.match(/"v": ?1/)![0].length - 1; v[k] = 50; expect(() => lireTete(v.buffer)).toThrow('version');
  });
  it('deux coupes du nez pour son ombre : la chair en dedans, l’air devant et la lèvre en dehors', () => {
    const val = (d: number[], x: number, y: number) => d[0] * x + d[1] * y + d[2]; expect(t.nez).toHaveLength(4); expect(t.nez[0][3]).toBe(0); expect(t.nez[2][3]).toBeCloseTo(0.011, 4);
    for (const c of [0, 2]) {
      // la pointe de la coupe est le croisement de ses deux droites
      const [u, v] = [t.nez[c], t.nez[c + 1]], q = u[0] * v[1] - u[1] * v[0], x = (u[1] * v[2] - v[1] * u[2]) / q, y = (v[0] * u[2] - u[0] * v[2]) / q;
      let d = 1; for (let i = 0; i < t.part.length; i++) if (t.part[i] === 0) d = Math.min(d, Math.hypot(t.pos[i * 3] - x, t.pos[i * 3 + 1] - y, Math.abs(t.pos[i * 3 + 2]) - u[3])); expect(d, `coupe ${c}`).toBeLessThan(0.006);
      const dedans = (dx: number, dy: number) => Math.min(val(u, x + dx, y + dy), val(v, x + dx, y + dy)) > 0; expect([dedans(-0.012, 0), dedans(0.004, 0), dedans(-0.012, -0.03), dedans(-0.005, 0.05)]).toEqual([true, false, false, false]);
    }
  });
  it('relu deux fois, il donne les mêmes tampons', () => { expect(teteDe('h1')).toEqual(t); });
});

describe('niveaux', () => {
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
  it('deux visages différents partagent les mêmes programmes ; le fondu a le sien', () => {
    const autre = { ...t, yeux: [0, 1.6, 0.03, 0.011] as [number, number, number, number], larg: [0.001, 0.001] as [number, number] }, d = vide();
    const a = matTete(t, 0, d, d, d, d, scene, 0), b = matTete(autre, 7, d, d, d, d, scene, 3); expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const code = (m: THREE.Material): string => { const l = m instanceof THREE.MeshBasicMaterial ? THREE.ShaderLib.basic : THREE.ShaderLib.standard, s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(s as never, null as never); return s.vertexShader + s.fragmentShader; };
    expect(code(a)).toBe(code(b)); const x = matBrins(t, d, d, scene, 0), y = matBrins(autre, d, d, scene, 3); expect(x.customProgramCacheKey()).toBe(y.customProgramCacheKey()); expect(code(x)).toBe(code(y));
  });
  it('les têtes d’un même corps vont dans le même appel, rien ne porte d’ombre, tout est rendu à l’image suivante', () => {
    const h = new TetesHeros(t, vide(), vide(), new THREE.Scene(), 'essai', 3, 8, 0), mats = new Float32Array(22 * 12), m = { sourire: 0, surprise: 0, peur: 0, colere: 0, clin: 0, lacet: 0, tangage: 0, code: 7, trame: 0 };
    h.debut(); for (let i = 0; i < 3; i++) expect(h.poser(i, mats, 0, 2.8, P5, m)).toBe(true); expect(h.poser(3, mats, 0, 2.8, P5, m)).toBe(false); h.fin();
    expect(h.tetes.map(x => x.count)).toEqual([0, 3, 0]); expect(h.brins.map(x => x.count)).toEqual([0, 3]); expect([...h.tetes, ...h.brins].some(x => x.castShadow)).toBe(false);
    const tri = h.brins[1].geometry.drawRange.count / 3; expect(tri).toBeGreaterThan(100); expect(tri).toBeLessThan(3000);
    h.debut(); h.fin(); expect([...h.tetes, ...h.brins].some(x => x.visible)).toBe(false);
  });
});

describe('dans le jeu', () => {
  let bc: Banc, T = 0; const DEBOUT = { phase: 0, speed: 0, h: 0 }, cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500);
  const maille = (n: string) => bc.S.children.filter(o => o.name === n) as THREE.InstancedMesh[], comptes = () => [0, 1, 2].map(k => maille(`tete-0-${k}`)[0]?.count ?? -1);
  const codes = () => { const o: number[] = []; bc.S.traverse(m => { if (m instanceof THREE.InstancedMesh && m.visible && !m.name.endsWith('coupe') && m.geometry.attributes.aShirt && m.geometry.attributes.aBas) for (let i = 0; i < m.count; i++) o.push((m.geometry.attributes.aShirt as THREE.InstancedBufferAttribute).getW(i)); }); return o; };
  const image = (d: number, plus: object = {}, autre = false) => { T += 1 / 60; bc.P.pose(0, { ...DEBOUT, x: 0, y: 0, ...plus }, T); if (autre) bc.P.pose(1, { ...DEBOUT, x: 0, y: 1 }, T); else bc.P.hide(1);
    cam.position.set(d, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); bc.P.commit(d, 0, cam); };
  beforeAll(async () => { bc = await banc(8); await chargerPaquet(bc, false, true, true); bc.P.look(0, 0, 0x336699, GENRE_JOUEUR); bc.P.look(1, 0, 0x336699); bc.P.places([0, 0]); for (let i = 0; i < 90; i++) image(2.85, {}, true); }, 60000);
  it('le joueur porte la nouvelle tête et le promeneur au même corps garde la sienne', () => {
    const surH1 = bc.S.children.filter(o => o instanceof THREE.InstancedMesh && o.name.startsWith('proche-0-') && !o.name.endsWith('coupe')).reduce((t, o) => t + (o as THREE.InstancedMesh).count, 0);
    expect(surH1, 'le promeneur est bien sur le corps du héros').toBe(2);
    image(2.85, {}, true); expect(comptes()).toEqual([0, 1, 0]); const c = codes(); expect(c.filter(x => x >= SANS_TETE)).toHaveLength(1); expect(c.filter(x => x < SANS_TETE).length).toBeGreaterThan(0);
    image(2.85); expect(comptes()).toEqual([0, 1, 0]);
  });
  it('de très près puis de loin, chaque niveau à son tour et toujours une seule tête', () => {
    const vus = new Set<string>(); for (let d = 0.8; d < 14; d += 0.05) { image(d); const c = comptes(); expect(c[0] + c[1] + c[2], `à ${d.toFixed(2)} m`).toBe(1); vus.add(c.join('')); } expect([...vus]).toEqual(['100', '010', '001']);
  });
  const fiche = () => { let a: Float32Array | null = null; const q = maille('tete-0-1')[0].material as THREE.Material, s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; q.onBeforeCompile(s as never, null as never); a = s.uniforms.uFiches.value.image.data as Float32Array; return Array.from(a.subarray(36, 41)); };
  it('émoticônes et coup : la bonne humeur, à peine plus d’un visage le temps d’un passage, sans saut à 60 ni à 120 images par seconde', () => {
    const film = (n: number, hz: number, plus: (i: number) => object) => { const o: number[][] = []; for (let i = 0; i < n; i++) { T += 1 / hz - 1 / 60; image(2.0, plus(i)); o.push(fiche()); } return o; };
    for (const hz of [60, 120]) { film(3 * hz, hz, () => ({}));
      for (const [e, rang] of [[E_HEART, 0], [E_SURPRISE, 1], [E_ANGRY, 3]]) { const o = film(hz, hz, i => ({ emo: e, emoT: i / hz })); expect(o[hz - 1][rang], `émoticône ${e}`).toBeGreaterThan(0.7); film(3 * hz, hz, () => ({})); }
      // un coup reçu, interrompu au bout d'un quart de seconde : surprise, puis peur, puis calme
      const o = film(3 * hz, hz, i => i < hz / 4 ? { act: ACT_HIT_HEAD, actT: i / hz } : {}), max = (k: number) => Math.max(...o.map(x => x[k])), quand = (k: number) => o.findIndex(x => x[k] === max(k)); expect(max(1)).toBeGreaterThan(0.5); expect(max(2)).toBeGreaterThan(0.4); expect(quand(1)).toBeLessThan(quand(2)); expect(Math.max(...o[3 * hz - 1].slice(0, 4))).toBeLessThan(0.05);
      let saut = 0; o.forEach((x, i) => { expect(x[0] + x[1] + x[2] + x[3]).toBeLessThan(1.1); if (i) for (let k = 0; k < 4; k++) saut = Math.max(saut, Math.abs(x[k] - o[i - 1][k])); }); expect(saut, `à ${hz} Hz`).toBeLessThan(0.4);
    }
  });
  it('la même émoticône vue au troisième niveau ne coûte et ne montre rien', () => {
    for (let i = 0; i < 60; i++) image(2, { emo: E_HEART, emoT: i / 60 }); expect(fiche()[0]).toBeGreaterThan(0.5);
    image(12, { emo: E_HEART, emoT: 1 }); expect(comptes()).toEqual([0, 0, 1]); expect(fiche()).toEqual([0, 0, 0, 0, 0]);
  });
});
