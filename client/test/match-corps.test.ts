// T1398 : les 22 joueurs et l'arbitre (match/corps.ts) dans le jeu réel, sans navigateur : tenues, places empruntées puis rendues,
// programmes, dos cousus ; et les codes 9 et 10 de motifs.ts, mêmes zones dans le nuanceur et dans son jumeau.
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { N_CORPS, N_J, SITE, type Match } from '@shared/match-types';
import { chargerPaquet } from './banc-tenue';
import { ALLURES, tenueDe } from '../src/match/allures';
import { BARBE, CRANES, FOOT, FOOT_GLSL, NUANCE, PEINT, POUSSE, TETE_FOOT_GLSL, codeFoot, grainePromeneur, motifDe, tenueFoot } from '../src/personnages/motifs';
import { SANS_PEAU, SANS_TETE } from '../src/personnages/proches';
import type { CorpsMatch } from '../src/match/types';

let M: typeof import('../src/jeu/monde'), D: typeof import('../src/decor/devant'), K: typeof import('../src/match/corps'), c: CorpsMatch;
const F = () => new Float32Array(N_CORPS), t = { n: 10 };
const match = { x: F(), y: F(), h: F(), v: F(), px: F(), py: F(), ph: F(), geste: new Uint8Array(N_CORPS), gesteT: F(), gesteD: F(), gesteK: F(), balle: { x: 0, y: 0, z: 0.11, px: 0, py: 0, pz: 0.11, vx: 0, vy: 0, vz: 0 } } as unknown as Match;
for (let i = 0; i < N_CORPS; i++) { match.x[i] = match.px[i] = i % 6 * 3 - 8; match.y[i] = match.py[i] = Math.floor(i / 6) * 4 - 6; match.h[i] = match.ph[i] = i; match.v[i] = i % 4 * 2; }
// caméra du match : 26 m de recul, 14 m de haut, 30°
const cam = new THREE.PerspectiveCamera(30, 844 / 390, 0.1, 500); cam.position.set(SITE.x, 14, -SITE.y + 26); cam.lookAt(SITE.x, 0.9, -SITE.y); cam.updateMatrixWorld();
const image = (n = 1) => { for (let k = 0; k < n; k++) { c.poser(match, 1, 1 / 60, t.n += 1 / 60); M.people.commit(cam.position.x, cam.position.z, cam); } };
let rendu: THREE.WebGLRenderer;
const compiler = () => { const a = PROGRAMMES.length; D.inscrire(M.scene); D.avecTrame(true, () => { rendu.compile(M.scene, M.camera); }); rendu.compile(M.scene, M.camera); return PROGRAMMES.length - a; };

beforeAll(async () => {
  M = await import('../src/jeu/monde'); D = await import('../src/decor/devant'); await import('../src/jeu/crochets'); K = await import('../src/match/corps'); M.world.hater();
}, 120000);

describe('T1398 : les corps du match', () => {
  it('rien au chargement de la page, et pas de corps tant que le paquet manque', () => {
    expect(M.scene.getObjectByName('match-dos')).toBeUndefined();
    expect(K.monterCorps(M.SLOT_SPEC)).toBeNull();
  });
  it('23 corps habillés aux places du concert, aucune autre place touchée', async () => {
    await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true);
    rendu = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); rendu.shadowMap.enabled = M.renderer.shadowMap.enabled; rendu.shadowMap.type = M.renderer.shadowMap.type; rendu.toneMapping = M.renderer.toneMapping; compiler();
    expect(N_CORPS).toBeLessThanOrEqual(M.NEAR_SPEC);
    const P = M.people, touchees = new Set<number>(), vrais = { look: P.look, pose: P.pose, hide: P.hide, habiller: P.habiller, ailleurs: P.ailleurs, entree: P.entree };
    for (const k of Object.keys(vrais) as (keyof typeof vrais)[]) (P as unknown as Record<string, unknown>)[k] = (i: number, ...a: unknown[]) => { touchees.add(i); return (vrais[k] as (...a: unknown[]) => unknown)(i, ...a); };
    M.concertView.near[3] = 12;
    c = K.monterCorps(M.SLOT_SPEC)!; image(3); Object.assign(P, vrais);
    expect([...touchees].sort((a, b) => a - b)).toEqual(Array.from({ length: N_CORPS }, (_, i) => M.SLOT_SPEC + i));
    expect([...M.concertView.near].every(v => v === -1)).toBe(true);
    for (let i = 0; i < N_CORPS; i++) { expect(P.habille(M.SLOT_SPEC + i), ALLURES[i].dos).toBeGreaterThan(0); expect(P.code(M.SLOT_SPEC + i)).toBeCloseTo(K.habitDe(i, ALLURES[i]).motif, 5); }
  });
  it('à la caméra du match : 23 corps, aucun détaillé, aucune tête à part', () => {
    image(); expect(M.people.drawn()).toBe(N_CORPS); const tris = M.people.tris();
    // mesuré : 27751 triangles, tous au niveau de détail le plus léger
    expect(tris[0]).toBe(0); expect(tris[1]).toBe(0); expect(tris[2]).toBeGreaterThan(20000); expect(tris[2]).toBeLessThan(30000);
  });
  it('les dos : un seul maillage de 2112 triangles, plaqué derrière le buste, et aucun programme de plus', () => {
    const o = M.scene.getObjectByName('match-dos') as THREE.Mesh, p = o.geometry.attributes.position; expect(o.geometry.index!.count / 3).toBe(N_J * 96);
    image(); const nv = p.count / N_J, m4 = new THREE.Matrix4(), r = new THREE.Vector3(), v = new THREE.Vector3();
    for (let k = 0; k < N_J; k++) {
      expect(M.people.os(M.SLOT_SPEC + k, 2, m4, r)).toBe(true); const inv = m4.clone().invert(); let x = 0;
      for (let q = k * nv; q < (k + 1) * nv; q++) x += v.fromBufferAttribute(p, q).applyMatrix4(inv).x / nv;
      // dans le repère au repos, le dos est derrière l'axe du corps, à moins de 20 cm
      expect(x).toBeLessThan(-0.06); expect(x).toBeGreaterThan(-0.2);
    }
    expect(compiler()).toBe(0);
    // le contrôle : la même matière hors de la règle `devant` en demande un
    const hors = (o.material as THREE.MeshLambertMaterial), autre = new THREE.Mesh(o.geometry, new THREE.MeshLambertMaterial({ map: hors.map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); autre.userData.devant = false;
    M.scene.add(autre); expect(compiler()).toBe(1); autre.removeFromParent();
  }, 60000);
  it('le geste, la place et le cap du match passent à la pose', () => {
    const vrai = M.people.pose, vus: Record<string, number>[] = []; M.people.pose = (i, p, s) => { vus.push({ ...(p as unknown as Record<string, number>) }); vrai(i, p, s); };
    match.geste[4] = 4; match.gesteT[4] = 0.2; match.gesteD[4] = 0.9; match.gesteK[4] = -1; match.px[4] = 2; match.x[4] = 4; match.ph[4] = 3; match.h[4] = -3;
    c.poser(match, 0.5, 1 / 60, t.n += 1 / 60); M.people.pose = vrai;
    expect(vus).toHaveLength(N_CORPS); expect(vus[4]).toMatchObject({ foot: 4, footD: match.gesteD[4], footT: match.gesteT[4], footK: -1, footV: 1, x: SITE.x + 3, floor: 0, loin: true });
    // de 3 à -3 rad au plus court : par pi, jamais par 0
    expect(Math.cos(vus[4].h)).toBeCloseTo(-1, 5);
  });
  it('à la sortie : places rendues au concert, sans tenue ni dos', () => {
    M.concertView.near.fill(7); c.rendre(); M.people.commit(cam.position.x, cam.position.z, cam);
    expect(M.scene.getObjectByName('match-dos')).toBeUndefined(); expect([...M.concertView.near].every(v => v === -1)).toBe(true); expect(M.people.drawn()).toBe(0);
    for (let i = 0; i < N_CORPS; i++) expect(M.people.habille(M.SLOT_SPEC + i)).toBe(-1);
  });
});

describe('T1398 : allures et tenues', () => {
  it('les 22 personnes autorisées par le propriétaire, leurs numéros, et personne d’autre', () => {
    const doc = (readFileSync(new URL('../../docs/personnes-autorisees.md', import.meta.url), 'utf8') as string).split('\n').filter(l => /match psg–arsenal/i.test(l));
    expect(doc).toHaveLength(2);
    doc.forEach((l, camp) => {
      const n = [...l.split('|')[1].matchAll(/([^,.:()]+) \((\d+)\)/g)].map(m => [m[1].trim().toUpperCase(), +m[2]] as const), A = ALLURES.slice(camp * 11, camp * 11 + 11); expect(n).toHaveLength(11);
      A.forEach((a, k) => { expect(a.numero).toBe(n[k][1]); expect(n[k][0]).toContain(a.dos.split(' ')[0]); });
    });
    expect(ALLURES).toHaveLength(N_CORPS); expect(ALLURES[22]).toMatchObject({ dos: '', numero: 0 });
    for (const a of ALLURES) { expect(a.taille).toBeGreaterThan(1.6); expect(a.taille).toBeLessThan(2.05); expect(a.peau).toBeGreaterThanOrEqual(0.25); expect(a.peau).toBeLessThanOrEqual(1); }
  });
  it('les cinq tenues se distinguent ; le code garde camp, chaussures, barbe, coupe, visage et yeux', () => {
    expect(new Set([0, 1, 11, 12, 22].map(i => tenueDe(i).haut)).size).toBe(5);
    const vus = new Set<number>(); for (const camp of [0, 1]) for (const uni of [false, true]) for (let ch = 0; ch < 4; ch++) for (let b = 0; b < 4; b++) for (let q = 0; q < 4; q++) for (let v = 0; v < 2; v++) for (const clairs of [false, true]) for (let p = 0; p < 4; p++) for (let n = 0; n < 4; n++) {
      // tel que le nuanceur le reçoit : rangé en simple précision, `SANS_TETE` et `SANS_PEAU` par-dessus, puis ôtés
      const x = Math.fround(codeFoot(camp, uni, ch, b, q, v, clairs, p, n) + SANS_TETE + SANS_PEAU) - SANS_TETE - SANS_PEAU, e = Math.floor(x * 128 + 0.0005); expect(x * 128 % 1 >= 0.49).toBe(v === 1); expect(Math.floor(x * 512 + 0.0005) % 2).toBe(+clairs); expect(Math.floor(x * 2048 + 0.0005) % 4).toBe(p); expect(Math.floor(x * 8192 + 0.0005) % 4).toBe(n); vus.add(x); expect(Math.floor(x)).toBe(FOOT.psg + camp); expect(x % 1 >= 0.5).toBe(uni); expect(e % 4).toBe(q); expect(Math.floor(e / 4) % 4).toBe(b); expect(Math.floor(x % 1 * 8 + 0.0005) & 3).toBe(ch);
    }
    expect(vus.size).toBe(16384); expect(BARBE.pleine).toBe(3); expect(CRANES.bouclee).toBe(3);
  });
  it('têtes : au moins trois visages, dont deux sur les peaux foncées, aux cheveux crépus ; yeux bruns sauf mention', () => {
    const visage = (a: (typeof ALLURES)[number]) => a.corps + a.visage, fonces = ALLURES.filter(a => a.peau < 0.65);
    expect(new Set(ALLURES.map(visage)).size).toBeGreaterThanOrEqual(3); expect(new Set(fonces.map(visage)).size).toBeGreaterThanOrEqual(2);
    // le corps à cheveux crépus, à une coupe peinte : sans elle il garderait sa boule d'origine, et un autre corps ses mèches lisses
    for (const a of fonces) { expect(a.corps, a.dos).toBe('crepu'); expect(a.coupe, a.dos).not.toBe(CRANES.corps); expect(a.clairs, a.dos).toBe(false); }
    expect(ALLURES.filter(a => a.clairs).length).toBeLessThan(ALLURES.length / 2);
    // le gain de la peau d'un corps la ramène à la même clarté, à 10 % près : luminance des trois peaux du paquet
    const lum = [0.376, 0.117, 0.279]; [K.MODELES.court, K.MODELES.crepu, K.MODELES.long].forEach((m, k) => expect(Math.abs(m.peau * lum[k] / lum[0] - 1), String(k)).toBeLessThan(0.1));
  });
  it('T1455 : coupes, barbes et nuances de chacun ; deux voisins ne portent plus la même tête', () => {
    const a = (d: string) => ALLURES.find(x => x.dos === d)!, C = CRANES, B = BARBE, P = POUSSE, N = NUANCE;
    // un seul a les cheveux longs ; aucun autre ne prend le corps à la coupe au bol
    expect(ALLURES.filter(x => x.corps === 'long').map(x => x.dos)).toEqual(['CALAFIORI']);
    for (const d of ['NUNO MENDES', 'CALAFIORI', 'ØDEGAARD', 'SAKA', 'TZOLIS']) expect(a(d).barbe, d).toBe(B.rien);
    for (const d of ['VITINHA', 'KVARATSKHELIA', 'RAYA', 'KONSA']) expect(a(d).barbe, d).toBe(B.pleine);
    for (const d of ['DOUÉ', 'KONSA']) expect(a(d).pousse, d).toBe(P.menton);
    for (const d of ['SAFONOV', 'MARQUINHOS', 'VITINHA', 'WHITE']) expect(a(d).pousse, d).toBe(P.bouc);
    for (const d of ['HAKIMI', 'MARQUINHOS', 'DOUÉ']) expect(a(d), d).toMatchObject({ corps: 'crepu', coupe: C.bouclee });
    for (const d of ['PACHO', 'NUNO MENDES', 'DEMBÉLÉ', 'KONSA']) expect(a(d), d).toMatchObject({ corps: 'crepu', coupe: C.rase });
    expect(ALLURES.filter(x => x.nuance === N.pointes).map(x => x.dos)).toEqual(['DOUÉ']); expect(ALLURES.filter(x => x.nuance === N.rousse).map(x => x.dos)).toEqual(['WHITE', 'RICE']); expect(ALLURES.filter(x => x.nuance === N.meches).map(x => x.dos)).toEqual(['CALAFIORI', 'HAVERTZ']);
    expect(ALLURES.filter(x => x.clairs).map(x => x.dos)).toEqual(['SAFONOV', 'WHITE', 'CALAFIORI', 'RICE', 'ØDEGAARD', 'HAVERTZ']);
    expect(a('PACHO').taille).toBe(1.88); expect(a('ZAÏRE-EMERY').peau).toBeGreaterThan(0.5); expect(Math.min(...ALLURES.map(x => x.peau))).toBe(a('SAKA').peau);
    // ce qui se voit d'une tête, sans la peau ni la taille : au plus deux joueurs d'un même camp la partagent
    for (const camp of [0, 11]) { const t = ALLURES.slice(camp, camp + 11).map(x => [x.corps, x.coupe, x.visage, x.barbe, x.pousse, x.nuance, x.cheveux].join()); expect(new Set(t).size).toBeGreaterThanOrEqual(10); }
  });
  it('T1455 : le joueur porte sa zone de barbe et sa nuance, et le nuanceur les lit au même rang', () => {
    const P = readFileSync(new URL('../src/personnages/proches.ts', import.meta.url), 'utf8') as string;
    expect(TETE_FOOT_GLSL).toContain('code*2048.0+0.0005'); expect(P).toContain('vMotif.a * 2048.0 + 0.0005'); expect(P).toContain('vMotif.a * 8192.0 + 0.0005');
    for (const i of [8, 12, 15]) { const code = K.habitDe(i, ALLURES[i]).motif; expect(Math.floor(code * 8192 + 0.0005) % 4, ALLURES[i].dos).toBe(ALLURES[i].nuance); expect(Math.floor(code * 2048 + 0.0005) % 4, ALLURES[i].dos).toBe(ALLURES[i].pousse); }
  });
  it('aucun passant ni joueur de Paris n’atteint les codes du football', () => {
    let max = 0; for (let i = 0; i < 4000; i++) max = Math.max(max, motifDe(grainePromeneur(i))); expect(max).toBeGreaterThan(1); expect(max).toBeLessThan(FOOT.psg);
    for (const a of ALLURES) expect(codeFoot(0, false, a.chaussures, a.barbe, a.coupe)).toBeGreaterThanOrEqual(FOOT.psg);
  });
  it('le nuanceur et son jumeau peignent la même zone, aux deux camps, unis ou non', () => {
    // le GLSL lui-même, traduit mot à mot : vecteurs en tableaux, bords francs (px très petit)
    const v = (...a: (number | number[])[]) => { const l = a.flat(); return l.length === 1 ? [l[0], l[0], l[0]] : l; };
    const mix = (a: number | number[], b: number | number[], k: number): number | number[] => Array.isArray(a) ? a.map((x, j) => x + ((b as number[])[j] - x) * k) : a + ((b as number) - a) * k;
    const env = { abs: Math.abs, max: Math.max, floor: Math.floor, mix, vec3: v, vec4: v, fract: (x: number) => x - Math.floor(x), step: (e: number, x: number) => x < e ? 0 : 1, smoothstep: (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); } };
    const corpsG = FOOT_GLSL.slice(FOOT_GLSL.indexOf('){') + 2, FOOT_GLSL.lastIndexOf('}')).replace(/\b(?:const )?(?:float|bool|vec3|int) (?=\w+=)/g, 'let ').replace('H*=0.7', 'H=H.map(v=>v*0.7)').replace(/p\.x/g, 'p[0]').replace(/p\.y/g, 'p[1]').replace(/p\.z/g, 'p[2]').replace(/\bint\(/g, '(')
      // l'ombre de la taille sur le short n'est pas dans le jumeau : il rend la teinte de base
      .replace(/vec4\(S\*\([^;]*\),1\.0\);/, 'vec4( S, 1.0 );');
    const glsl = new Function(...Object.keys(env), 'p', 'code', 'H', 'S', 'corps', 'bras', 'px', corpsG.replace(/corps\.x/g, 'corps[0]').replace(/corps\.y/g, 'corps[1]')) as (...a: unknown[]) => number[];
    const H = [0.2, 0.01, 0.02], S = [0.7, 0.71, 0.69]; let n = 0; const matieres = new Set<number>();
    for (const code of [0, 1].flatMap(k => [false, true].map(u => codeFoot(k, u, 2, 1, 3)))) for (let y = 0.0213; y < 1.75; y += 0.031) for (let z = -0.6217; z < 0.63; z += 0.0231) for (const x of [-0.1, 0.1]) {
      const a = glsl(...Object.values(env), [x, y, z], code, H, S, [0.21, 1.428], 0.5, 1e-6), [b, m] = tenueFoot([x, y, z], code, H, S, { x: 0.21, y: 1.428 }, 0.5);
      expect(a[3], `${code} ${x} ${y} ${z}`).toBe(m); if (m === PEINT.tissu || m === PEINT.chaussure) b.forEach((q, j) => expect(a[j], `${code} ${x} ${y} ${z}`).toBeCloseTo(q, 2)); matieres.add(m); n++;
    }
    expect(n).toBeGreaterThan(10000); expect(matieres.size).toBe(3);
  });
  it('col rond et sans capuche ; mains, montre et col d’origine peints en peau', () => {
    const en = (x: number, y: number, z: number) => tenueFoot([x, y, z], codeFoot(1, false, 0, 0, 0), [0.5, 0, 0], [1, 1, 1], { x: 0.21, y: 1.428 }, 0.5);
    // hauteur du bord : le plus haut point de tissu, tous les millimètres
    const bord = (x: number, z: number) => { let y = 1.6; while (en(x, y, z)[1] !== PEINT.tissu) y -= 0.001; return y; };
    // plus bas devant que derrière, et montant vers l'épaule : un arrondi, pas un V ni un trait droit
    expect(bord(-0.08, 0)).toBeGreaterThan(bord(0.1, 0) + 0.05); expect(bord(0.1, 0.04) - bord(0.1, 0)).toBeGreaterThan(0.008); expect(bord(0.1, 0.08) - bord(0.1, 0.04)).toBeGreaterThan(bord(0.1, 0.04) - bord(0.1, 0));
    // la côte du col, plus sombre que le maillot
    expect(en(0.1, bord(0.1, 0) - 0.005, 0)[0][0]).toBeCloseTo(0.35, 5); expect(en(0.1, bord(0.1, 0) - 0.03, 0)[0][0]).toBe(0.5);
    for (const [x, y, z] of [[0, 1.0, 0.6], [0.02, 1.08, 0.58], [0, 0.95, -0.64]]) expect(en(x, y, z)[1]).toBe(PEINT.peau);
  });
});
