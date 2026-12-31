// T398 : les gens près de l'objectif, sans navigateur. 1. qui passe contre l'objectif devant le joueur s'efface, en entier et sans saut ;
// 2. la matière des cheveux (carte, duvet, nuanceur) ; 3. les masques retouchés du paquet ; 4. les raies à l'épaule ; 5. sosies de la foule ; 6. Noël.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';
import { viserSujet, sujetVise } from '../src/decor/efface';
import { LENTILLE, butLentille } from '../src/personnages/proximite';
import { CENTRE_TETE, COIFFES, DUVET, MECHES, dessinerMeches, duvet } from '../src/personnages/meches';
import { cartesAttente, lireGeo, matProche, type Proche } from '../src/personnages/proches';
import { B } from '../src/personnages/squelette';
import { FOULE, TENUE, teteDe, tenuesFoule } from '../src/personnages/foule';
import { part, RAIES } from '../src/personnages/motifs';
import { FETE_DES, LAMPES, LAMPES_GLSL, LAMPES_U, lampesNoel } from '../src/personnages/lampes';

const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
const modele = (nom: string): Proche => { const m = MAN.modeles.find(x => x.nom === nom)!; return lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer); };

describe('contre l’objectif', () => {
  // la caméra du jeu : 4,7 m derrière le joueur, à 2,35 m ; la visée le long de +x
  const but = (s: number, e: number, geste = 0, dessus = 0.6) => butLentille(0, 0, 4.7, 0, s, e, geste, dessus);
  it('entre la caméra et le joueur : effacé ; à côté, derrière lui, contre lui ou en geste avec lui : entier', () => {
    for (const s of [0.5, 1, 1.5, 2]) expect(but(s, 0), `${s} m`).toBe(1);
    expect(but(0.4, 0.3)).toBe(1); expect(but(1.5, 1.1)).toBe(0); expect(but(2.7, 0)).toBe(0); expect(but(-0.4, 0)).toBe(0); expect(but(4.7, 0)).toBe(0); expect(but(5.5, 0)).toBe(0);
    // la caméra ramenée à 2 m par un mur : la personne qu'il touche ou frappe reste, un passant contre l'objectif s'efface
    expect(butLentille(0, 0, 2, 0, 1.2, 0, 0, 0.6)).toBe(0); expect(butLentille(0, 0, 2, 0, 0.3, 0, 1, 0.6)).toBe(0); expect(butLentille(0, 0, 2, 0, 0.3, 0, 0, 0.6)).toBe(1);
    expect(but(1, 0, 0, 1.7)).toBe(0);
  });
  it('marge : effacé, on ne revient qu’au-delà de 0,2 m de plus ; aucun va-et-vient à ±0,1 m d’un seuil', () => {
    for (const [ds, de] of [[1, 0], [0, 1]]) { let s = ds ? 1 : 1.5, e = 0, oui = true; const place = (d: number) => butLentille(0, 0, 4.7, 0, s + ds * d, e + de * d, 0, 0.6, oui) >= 0.5;
      while (oui) { if (ds) s += 0.01; else e += 0.01; oui = place(0); }
      const sortie = ds ? s : e; for (let k = 0; k < 20; k++) expect(oui = place(k % 2 ? 0.1 : -0.1)).toBe(false);
      while (!oui) { if (ds) s -= 0.01; else e -= 0.01; oui = place(0); } expect(sortie - (ds ? s : e)).toBeGreaterThan(0.2); }
  });
  it('continu : un pas de 1 cm ne change jamais le but de plus de 5 %', () => {
    let pire = 0; for (let s = -1; s < 5; s += 0.05) for (let e = -1.6; e < 1.6; e += 0.01) { pire = Math.max(pire, Math.abs(but(s, e + 0.01) - but(s, e)), Math.abs(but(e + 1.6, s / 4) - but(e + 1.61, s / 4))); }
    expect(pire).toBeLessThan(0.05);
  });

  describe('dans le rendu', () => {
    let b: Banc; const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
    beforeAll(async () => { b = await banc(3); await chargerPaquet(b); cam.position.set(0, 2.35, 0); cam.lookAt(4.7, 1.2, 0); cam.updateMatrixWorld(); });
    const corps = () => { let c = 0, ch = 0, f: number[] = []; b.S.traverse(o => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || !/^proche-/.test(m.name) || !m.count) return; if (m.name.endsWith('coupe')) ch += m.count; else { c += m.count; f = f.concat(Array.from((m.geometry.attributes.aFondu as THREE.InstancedBufferAttribute).array.slice(0, m.count) as Float32Array)); } }); return { c, ch, f }; };
    const jouer = (hz: number, z: (t: number) => number, o: object, dur: number, t0: number) => { let avant = -1, saut = 0, max = 0; const s: number[] = [];
      for (let k = 0; k <= dur * hz; k++) { const t = t0 + k / hz; viserSujet(4.7, 0, 0, 0.3, 0.3);
        b.P.pose(0, { x: 4.7, y: 0, h: 0, phase: 0, speed: 0 }, t); b.P.pose(1, { x: 1.5, y: -z(k / hz), h: Math.PI / 2, phase: k / hz, speed: 1.4, ...o }, t); b.P.commit(0, 0, cam);
        const v = b.P.voile(1); if (avant >= 0) saut = Math.max(saut, Math.abs(v - avant)); avant = v; max = Math.max(max, v); s.push(v); expect(b.P.voile(0), 'jamais le joueur').toBe(0); }
      return { saut, max, s }; };
    it('un passant qui court devant l’objectif : effacé en entier avec ses cheveux et ce qu’il tient, à vitesse bornée, à 60 et 120 Hz ; il revient', () => {
      for (const [hz, t0] of [[60, 100], [120, 200]] as const) {
        for (let i = 0; i < 3; i++) b.P.hide(i); b.P.look(0, 0, 0x808080); b.P.look(1, 2, 0x808080); b.P.commit(0, 0, cam);
        const r = jouer(hz, t => 2 - 3 * t, {}, 0.72, t0); expect(r.max, `${hz} Hz`).toBe(1); expect(r.saut).toBeLessThanOrEqual(1 / LENTILLE.monte / hz + 1e-3);
        // il est au milieu : ni corps ni mèches ne sont dessinés, le joueur l'est ; ce qu'il a dans la main non plus
        const m = corps(); expect(m.c).toBe(1); expect(b.P.hand(1, new THREE.Vector3())).toBe(false); expect(b.P.hand(0, new THREE.Vector3())).toBe(true);
        const q = jouer(hz, t => -0.16 - 3 * t, {}, 0.8, t0 + 0.72 + 1 / hz); expect(q.s[q.s.length - 1]).toBe(0); expect(q.saut).toBeLessThanOrEqual(1 / LENTILLE.descend / hz + 1e-3); expect(corps().c).toBe(2);
      }
    });
    it('à moitié effacé, le corps et ses cheveux portent la même trame ; qui fait un geste près du joueur reste entier ; sans joueur visé, rien', () => {
      for (let i = 0; i < 3; i++) b.P.hide(i); b.P.look(0, 0, 0x808080); b.P.look(1, 2, 0x808080); b.P.commit(0, 0, cam);
      jouer(60, () => 2, {}, 0.1, 300); const r = jouer(60, () => 0, {}, 0.1, 300.1); expect(r.s[r.s.length - 1]).toBeGreaterThan(0.3); expect(r.s[r.s.length - 1]).toBeLessThan(0.7);
      const m = corps(); expect(m.c).toBe(2); expect(m.f.filter(x => x > 0.3 && x < 0.7).length).toBe(1);
      sujetVise().sujet.w = 0; b.P.pose(1, { x: 1.5, y: 0, h: 0, phase: 0, speed: 0 }, 300.3); b.P.commit(0, 0, cam); expect(b.P.voile(1)).toBeLessThan(r.s[r.s.length - 1]);
    });
  });
});

describe('cheveux', () => {
  it('les deux cartes : moyenne neutre, contraste entier, répétables, les mêmes à chaque tirage', () => {
    const a = dessinerMeches(), b2 = dessinerMeches(), N = MECHES.cote; expect(a[0]).toEqual(b2[0]); expect(a[1]).toEqual(b2[1]);
    for (const c of a) { let m = 0, bas = 0, haut = 0, bord = 0, dedans = 0;
      for (let k = 0; k < N * N; k++) { const h = c[k * 4]; m += h; if (h < 26) bas++; if (h > 229) haut++; }
      for (let y = 0; y < N; y++) { bord += Math.abs(c[(y * N + N - 1) * 4] - c[y * N * 4]); dedans += Math.abs(c[(y * N + 101) * 4] - c[(y * N + 100) * 4]); }
      expect(m / (N * N)).toBeCloseTo(127.5, 0); expect(bas / (N * N)).toBeGreaterThan(0.08); expect(haut / (N * N)).toBeGreaterThan(0.08); expect(bord).toBeLessThan(2 * dedans); }
  });
  it('le duvet : au-dehors du crâne, au niveau proche seulement, sur la même liste que les mèches ; le modèle livré ne change pas', () => {
    MAN.modeles.forEach((x, rang) => { const m = modele(x.nom), n0 = m.pos.length, d = duvet(m, rang), c = d.listes.find(l => l.coupe)!, c0 = m.listes.find(l => l.coupe);
      expect(m.pos.length).toBe(n0); expect(d.listes.length).toBe(2); const plus = c.idx[0].length - (c0?.idx[0].length ?? 0); expect(plus / 3, x.nom).toBeGreaterThan(250); expect(plus / 3, x.nom).toBeLessThan(1300);
      for (const l of [1, 2]) expect(c.idx[l].length).toBe(c0?.idx[l].length ?? 0);
      const t = m.joints[B.head].clone().add(new THREE.Vector3(0, CENTRE_TETE, 0)), e = COIFFES[rang][2] > 0.5 ? DUVET.boucles : DUVET.meches; let dehors = 0, tous = 0;
      const cle = (x: number, y: number, z: number) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`, crane = new Set<string>(); for (let i = 0; i < n0; i += 3) for (const a of [-1e-4, 0, 1e-4]) for (const b2 of [-1e-4, 0, 1e-4]) for (const g of [-1e-4, 0, 1e-4]) crane.add(cle(m.pos[i] + a, m.pos[i + 1] + b2, m.pos[i + 2] + g));
      for (let i = n0; i < d.pos.length; i += 3) { const P = new THREE.Vector3(d.pos[i], d.pos[i + 1], d.pos[i + 2]), Q = P.clone().addScaledVector(new THREE.Vector3(d.nrm[i], d.nrm[i + 1], d.nrm[i + 2]), -e);
        expect(crane.has(cle(Q.x, Q.y, Q.z)), x.nom).toBe(true); tous++; if (P.distanceTo(t) > Q.distanceTo(t)) dehors++; }
      expect(dehors / tous, x.nom).toBeGreaterThan(0.85); });
  });
  it('le nuanceur : une lecture de carte par pixel de cheveux, relief, reflet et contour ; rien hors des cheveux', () => {
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(), new THREE.DirectionalLight());
    const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    matProche(cartesAttente(), new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), true, false, scene, modele('h3'), 3).onBeforeCompile(sh as never, null as never);
    const f = sh.fragmentShader; expect(f).toContain('lireMeche( vRepos, pxM );'); expect(f.match(/textureLod\( uMeches/g)!.length).toBe(3); expect(f).toContain('bool brin = vMapUv.x > 1.5;');
    expect(f.indexOf('float pxM')).toBeLessThan(f.indexOf('#include <alphatest_fragment>')); expect(f).toContain('if ( gChev > 0.0 ) reflectedLight.directDiffuse += refletMeche(');
    expect(sh.uniforms.uCoiffe.value.z).toBe(1); expect(sh.uniforms.uMeches.value).toBeTruthy();
  });
});

it('les raies ne se brouillent plus : à la couture chaque côté garde les siennes, sur l’épaule elles avancent avec le tissu', () => {
  const corps = { x: 0.2, y: 1.45 }, pas = RAIES.larges[0];
  // dessus de l'épaule, presque plat : 7 cm d'avant en arrière à 1 mm de pente traversent plus d'une demi-raie (une seule, à hauteur constante, avant)
  const vus = new Set<number>(); for (let x = 0; x <= 0.075; x += 0.002) for (const y of [0.02]) vus.add(part([x, corps.y + y + 0.001 * x, 0.1], 2.1, corps)); expect(vus.size).toBe(2); expect(pas).toBeLessThan(0.16);
  // sur la poitrine, la raie reste horizontale
  for (let z = 0; z < 0.15; z += 0.01) expect(part([0.1, 1.2, z], 2.1, corps)).toBe(part([0.1, 1.2, 0], 2.1, corps));
});

it('sosies : dans la foule, deux voisins du même corps n’ont pas tous deux des cheveux sombres', () => {
  const c = makeCrowd(), tn = tenuesFoule(c.n, c.hx, c.hy, () => false), hex = (i: number) => { const o = i * TENUE + 6; return tn.t[o] < 0 ? -1 : new THREE.Color().setRGB(tn.t[o], tn.t[o + 1], tn.t[o + 2]).getHex(); };
  const tete = (i: number) => teteDe(FOULE[tn.modele[i]].nom, hex(i)); let pres = 0, vue = 0;
  for (let i = 0; i < c.n; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]); if (d < 1.8 && tn.modele[i] === tn.modele[j] && tete(i) === tete(j)) pres++; if (d < 9 && tn.modele[i] === tn.modele[j] && tete(i) === tete(j)) vue++; }
  if (process.env.T398_MESURE) process.stderr.write(`T398 sosies ${pres} à 1,8 m, ${vue} à 9 m\n`);
  expect(teteDe('f3', -1)).toBe(teteDe('f3', 0x1b1512)); expect(teteDe('f3', 0x6a3a22)).not.toBe(teteDe('f3', -1));
  // mesuré le 25 déc. : 2 paires (6 avant), et 480 à moins de 9 m (566 avant)
  expect(pres).toBeLessThanOrEqual(3); expect(vue).toBeLessThan(530);
});
declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };

it('Noël : les réverbères éclairent les gens, sans l’écran, le cube ni l’ambiance du festival', () => {
  lampesNoel(true); expect(LAMPES_U.uLampesK.value.z).toBe(LAMPES.noel); expect(LAMPES.noel).toBeLessThan(FETE_DES); expect(LAMPES.force).toBeGreaterThan(FETE_DES); lampesNoel(false); expect(LAMPES_U.uLampesK.value.z).toBe(0);
  expect(LAMPES_GLSL).toContain('( uLampesK.z > 10.0 ? feteRecue( p, n ) : vec3( 0.0 ) )');
});
