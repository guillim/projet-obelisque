// T313 (B26, d'après T176) — la main se referme dans le nuanceur de sommets des corps proches. Sans navigateur : le jumeau du
// nuanceur (`fermerPoing`) referme la main au repos des cinq modèles du paquet validé ; la couche est jouée sur le banc, image par
// image, gestes coupés compris ; la ligne d'os du maillage dessiné est lue pour le fondu avant le changement de niveau. Les dix
// profils de secours gardent leur main cuite (leurs doigts simplifiés se retournent : personnages.md).
// `T313_MESURE=1` imprime les chiffres.
import { sansNotes } from '../src/personnages/lots';
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { COUCHES } from '../src/personnages/registre';
import { FERME, OS_AVANT_BRAS, OS_MAINS, PAR_MAIN, POING_GLSL, VITESSE, V_COURSE, V_MARCHE, fermerPoing, mesurerPoing, poing } from '../src/personnages/poing';
import { ENJAMBER } from '@shared/escalade';
import { ACT_CROSS, ACT_HIT_HEAD, ACT_JAB, ACT_KICK, ACT_PUNCH_SOL } from '../src/personnages/gestes';

const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T313_MESURE;
let b: Banc;
const corps: { nom: string; pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number>; idx: ArrayLike<number>; u: Float32Array; R: number[] }[] = [];
const profils: Float32Array[] = [];
const v3 = (a: ArrayLike<number>, i: number) => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
const doigt = (c: typeof corps[0], i: number, cote: number) => c.bi[i * 4] === OS_MAINS[cote] && c.bw[i * 4] > 0.999 && c.bi[i * 4 + 2] > 0;
/** Positions de la main `cote` refermée à k (les autres sommets restent au repos). */
function fermer(c: typeof corps[0], cote: number, k: number): Float32Array {
  const p = Float32Array.from(c.pos), n = new THREE.Vector3();
  for (let i = 0; i < p.length / 3; i++) if (doigt(c, i, cote)) { const P = v3(p, i); fermerPoing(c.u, cote, c.bi[i * 4 + 1], c.bi[i * 4 + 2], k, P, n.set(0, 1, 0)); P.toArray(p, i * 3); }
  return p;
}

beforeAll(async () => {
  b = await banc(8);
  const prendre = (nom: string, i: number) => { const m = b.P.maillage(i), g = b.P.gabarit(i)!; corps.push({ nom, pos: m.pos, bi: m.bi, bw: m.bw, idx: m.idx, u: m.poing, R: g.R }); };
  for (let pf = 0; pf < 10; pf++) { b.P.hide(0); b.P.look(0, pf, 0x808080); b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 1000 + pf); profils.push(b.P.maillage(0).poing); }
  await chargerPaquet(b);
  // un corps du paquet par personne : les deux des joueurs par leur profil, les autres par la place d'un promeneur
  const vus = new Set<number>();
  for (let i = 0; i < 8 && vus.size < 5; i++) for (let pf = 0; pf < 10 && vus.size < 5; pf++) {
    b.P.hide(i); b.P.look(i, pf, 0x808080); b.P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 2000 + i * 10 + pf);
    const s = b.P.silhouette(i); if (s >= 10 && !vus.has(s)) { vus.add(s); prendre(`paquet ${s - 10}`, i); }
  }
});

describe('la main de chaque corps est mesurée', () => {
  it('les dix profils de secours ne sont pas touchés', () => { expect(profils.length).toBe(10); for (const u of profils) expect(u.every(x => x === 0)).toBe(true); });
  it('les deux mains des cinq modèles du paquet ont leurs cinq doigts', () => {
    expect(corps.length).toBe(5);
    for (const c of corps) for (let cote = 0; cote < 2; cote++) {
      const par = [0, 0, 0, 0, 0]; let n = 0;
      for (let i = 0; i < c.pos.length / 3; i++) if (doigt(c, i, cote)) { n++; par[Math.round(c.bi[i * 4 + 1])]++; expect(c.bw[i * 4 + 1] + c.bw[i * 4 + 2] + c.bw[i * 4 + 3]).toBe(0); expect(c.bi[i * 4 + 2]).toBeLessThanOrEqual(3); }
      if (MESURE) console.log(c.nom, cote ? 'gauche' : 'droite', n, 'sommets', par.join('/'), 'angles', [0, 2, 3, 20, 22].map(q => c.u[(cote * PAR_MAIN + q) * 4 + 3].toFixed(2)).join(' '));
      expect(Math.min(...par), `${c.nom} main ${cote}`).toBeGreaterThanOrEqual(30); expect(n).toBeGreaterThan(300);
      for (const q of [0, 5, 10, 15, 20]) expect(c.u[(cote * PAR_MAIN + q) * 4 + 3], `${c.nom} angle ${q}`).toBeGreaterThan(0.2);
    }
  });
  it('fermeture nulle : rien ne bouge ; fermée : la main est ramassée, sans maillage retourné ni déchiré', () => {
    for (const c of corps) for (let cote = 0; cote < 2; cote++) {
      const W = new THREE.Vector3(c.R[OS_MAINS[cote] * 3], c.R[OS_MAINS[cote] * 3 + 1], c.R[OS_MAINS[cote] * 3 + 2]);
      const p0 = fermer(c, cote, 0), p1 = fermer(c, cote, 1), pd = fermer(c, cote, 0.5);
      let loin0 = 0, loin1 = 0, loind = 0, tris = 0, inv = 0, etire = 0; const ou: string[] = [];
      for (let i = 0; i < p0.length / 3; i++) { expect(p0[i * 3]).toBe(c.pos[i * 3]); if (!doigt(c, i, cote)) continue; loin0 = Math.max(loin0, v3(p0, i).distanceTo(W)); loin1 = Math.max(loin1, v3(p1, i).distanceTo(W)); loind = Math.max(loind, v3(pd, i).distanceTo(W)); }
      for (let t = 0; t + 2 < c.idx.length; t += 3) {
        const s = [c.idx[t], c.idx[t + 1], c.idx[t + 2]]; if (!s.some(i => doigt(c, i, cote))) continue;
        const [a0, b0, c0] = s.map(i => v3(c.pos, i)), [a1, b1, c1] = s.map(i => v3(p1, i)), n0 = b0.clone().sub(a0).cross(c0.clone().sub(a0));
        if (n0.length() < 1e-9) continue;
        tris++;
        // retourné : la face ne regarde plus du côté où la rotation de ses propres sommets l'aurait laissée
        const nn = new THREE.Vector3(); for (const i of s) { const P = v3(c.pos, i), N = n0.clone().normalize(); if (doigt(c, i, cote)) fermerPoing(c.u, cote, c.bi[i * 4 + 1], c.bi[i * 4 + 2], 1, P, N); nn.add(N); }
        if (b1.clone().sub(a1).cross(c1.clone().sub(a1)).dot(nn) < 0) { inv++; if (MESURE && c.nom === 'paquet 0' && cote === 0) ou.push(s.map(i => (doigt(c, i, cote) ? `${c.bi[i * 4 + 1]}:${(+c.bi[i * 4 + 2]).toFixed(1)}` : '-')).join(' ')); }
        etire = Math.max(etire, a1.distanceTo(b1) / Math.max(1e-4, a0.distanceTo(b0)), b1.distanceTo(c1) / Math.max(1e-4, b0.distanceTo(c0)), c1.distanceTo(a1) / Math.max(1e-4, c0.distanceTo(a0)));
      }
      if (MESURE && ou.length) console.log(ou.join(' | '));
      if (MESURE) console.log(c.nom, cote ? 'gauche' : 'droite', `bout des doigts à ${(loin0 * 100).toFixed(1)} cm du poignet, ${(loind * 100).toFixed(1)} mi-close, ${(loin1 * 100).toFixed(1)} fermée ; triangles ${tris}, retournés ${inv}, arête la plus étirée ×${etire.toFixed(2)}`);
      expect(loin1, `${c.nom} ramassée`).toBeLessThan(0.8 * loin0); expect(loind).toBeLessThan(loin0); expect(loind).toBeGreaterThan(loin1);
      expect(inv / tris, `${c.nom} retournés`).toBeLessThan(0.06); expect(etire, `${c.nom} étirement`).toBeLessThan(8);
    }
  });
  it('une image d\'ouverture ou de fermeture, à 60 et 120 Hz horloge décalée de 2 ms, déplace chaque sommet de moins de 0,15 fois la longueur de la main', () => {
    for (const c of corps) for (const hz of [60, 120]) { let pire = 0, long = 0; const W = new THREE.Vector3(c.R[OS_MAINS[0] * 3], c.R[OS_MAINS[0] * 3 + 1], c.R[OS_MAINS[0] * 3 + 2]), pas = VITESSE * (1 / hz + 0.002);
      for (let i = 0; i < c.pos.length / 3; i++) if (doigt(c, i, 0)) long = Math.max(long, v3(c.pos, i).distanceTo(W));
      for (let k = 0; k < 1; k += pas / 2) { const p = fermer(c, 0, k), q = fermer(c, 0, Math.min(1, k + pas)); for (let i = 0; i < p.length / 3; i++) pire = Math.max(pire, v3(p, i).distanceTo(v3(q, i))); }
      if (MESURE) console.log(c.nom, `plus grand déplacement d'un sommet en une image à ${hz} Hz : ${(pire * 100).toFixed(2)} cm, main de ${(long * 100).toFixed(1)} cm`);
      expect(pire).toBeLessThan(0.15 * long); expect(pire).toBeGreaterThan(0.002);
    }
  });
  it('mesure d\'un corps à son arrivée : imprimée avec T313_MESURE', () => {
    for (const c of corps) { const J = Array.from({ length: c.R.length / 3 }, (_, i) => v3(c.R, i)), t0 = performance.now(); let u = null as ReturnType<typeof mesurerPoing>;
      for (let k = 0; k < 5; k++) u = mesurerPoing(c.pos, Float32Array.from(c.bi), c.bw, c.idx, J, OS_MAINS, OS_AVANT_BRAS);
      if (MESURE) console.log(c.nom, `mesure des deux mains : ${((performance.now() - t0) / 5).toFixed(1)} ms`);
      // mesurée une seconde fois sur les indices déjà écrits, elle rend les mêmes charnières
      expect(u).not.toBeNull(); expect(Array.from(u!.u)).toEqual(Array.from(c.u));
    }
  });
});

describe('qui ferme la main, et à quelle vitesse', () => {
  it('la couche est au registre', () => { expect(COUCHES).toContain(poing); });
  it('debout mains ouvertes ; poing fermé avant le contact d\'un coup, puis rouvert ; jamais plus vite que VITESSE', () => {
    for (const hz of [120, 60]) {
      const m = marcheur(b, 1, 3, hz); m.pas('', hz, 0); expect(b.P.poing(1)).toEqual([0, 0]);
      let avant = b.P.poing(1), pire = 0;
      const suivre = (n: number, v: number, o: (k: number) => object) => { for (let k = 0; k < n; k++) { m.pas('', 1, v, 4, o(k)); const p = b.P.poing(1); pire = Math.max(pire, Math.abs(p[0] - avant[0]), Math.abs(p[1] - avant[1])); avant = p; } };
      suivre(Math.round(0.17 * hz), 0, k => ({ act: 1, actT: k / hz }));
      expect(b.P.poing(1)).toEqual([1, 1]);
      suivre(Math.round(0.3 * hz), 0, () => ({}));
      expect(b.P.poing(1)).toEqual([0, 0]);
      // horloge du banc décalée de ±2 ms par image
      expect(pire).toBeLessThanOrEqual(VITESSE * (1 / hz + 0.0041)); expect(pire).toBeGreaterThan(0.03);
    }
  });
  it('batte : main droite sur le manche, la gauche pendant le coup ; ce qui est tenu garde la main cuite ; course : mains mi-closes', () => {
    const m = marcheur(b, 2, 5, 60), apres = (v: number, o: object) => { m.pas('', 60, v, 8, o); return b.P.poing(2).map(x => +x.toFixed(3)); };
    expect(apres(0, { batte: true })).toEqual([FERME.batte, 0]);
    expect(apres(0, { batte: true, batteT: 0.1 })).toEqual([FERME.batte, FERME.batte]);
    expect(apres(0, { batte: true, act: ACT_CROSS, actT: 0.1 })).toEqual([1, 1]);
    expect(apres(0, { act: ACT_KICK, actT: 0.1 })).toEqual([FERME.course, FERME.course]);
    expect(apres(0, { act: ACT_PUNCH_SOL, actT: 0.1 })).toEqual([1, 1]);
    expect(apres(0, { act: ACT_HIT_HEAD, actT: 0.1 })).toEqual([0, 0]);
    for (const o of [{ hold: true }, { tel: true }, { selfie: 2 }, { sert: true }]) expect(apres(0, o), JSON.stringify(o)).toEqual([0, 0]);
    expect(apres(0, {})).toEqual([0, 0]);
    expect(apres(1.4, {})).toEqual([0, 0]);
    m.pas('', 120, 6.2, 8); expect(b.P.poing(2).map(x => +x.toFixed(3))).toEqual([FERME.course, FERME.course]);
    // en courant, la main qui tient la crêpe garde sa forme, l'autre reste mi-close
    expect(apres(6.2, { hold: true })).toEqual([0, FERME.course]);
    m.pas('', 60, 6.2, 8);
    // pas de seuil : la fermeture suit la vitesse sans saut autour de V_MARCHE et V_COURSE, pas de 0,2 m/s dans les deux sens
    let avant = b.P.poing(2)[0], pire = 0; const vu: number[] = [];
    for (let v = 6.2; v >= 0; v -= 0.2) { m.pas('', 30, v, 8); const x = b.P.poing(2)[0]; pire = Math.max(pire, Math.abs(x - avant)); avant = x; vu.push(x); }
    expect(avant).toBe(0); expect(pire).toBeLessThan(0.16);
    for (let v = 0; v <= 6.2; v += 0.2) { m.pas('', 30, v, 8); const x = b.P.poing(2)[0]; pire = Math.max(pire, Math.abs(x - avant)); avant = x; if (v < V_MARCHE - 0.3) expect(x).toBe(0); if (v > V_COURSE + 0.3) expect(x).toBeCloseTo(FERME.course, 3); }
    expect(pire).toBeLessThan(0.16); expect(vu.filter(x => x > 0.02 && x < FERME.course - 0.02).length).toBeGreaterThanOrEqual(3);
  });
  it('câlin, corps bercé, chute et corps au sol, ballon, escalade et son élan : mains ouvertes, même en courant ou le poing levé', () => {
    const m = marcheur(b, 3, 4, 60), apres = (v: number, o: object) => { m.pas('', 45, v, 8, o); return b.P.poing(3).map(x => +x.toFixed(3)); };
    const grimpe = { mv: ENJAMBER, t: 0.3, dur: 0.6, h: 0.9, ex: 1, ey: 0, dx: 1, dy: 0, z0: 0, z1: 0, l: 1.1, b: 0, px: 0, py: 0, pr: 0, va: 0, vb: 0, ua: 0, ub: 0, nx: 1, ny: 0 };
    for (const o of [{ hug: true }, { lull: true }, { tilt: 1.5 }, { tilt: 1.5, avant: true }, { hang: 1 }, { grimpe }, { elan: 0.6 }]) {
      expect(apres(6.2, {}), 'course').toEqual([FERME.course, FERME.course]);
      expect(apres(6.2, o), JSON.stringify(o)).toEqual([0, 0]);
      expect(apres(0, { ...o, act: ACT_JAB, actT: 0.1, batte: true }), JSON.stringify(o) + ' poing levé').toEqual([0, 0]);
      m.pas('', 60, 0, 8);
    }
  });
  it('geste coupé : un poing interrompu par une chute, un câlin, une escalade ou rien se rouvre sans saut, image par image', () => {
    for (const hz of [120, 60]) for (const [nom, coupe] of [['chute', { tilt: 0.4 }], ['câlin', { hug: true }], ['escalade', { elan: 1 }], ['rien', {}]] as [string, object][]) {
      const m = marcheur(b, 4, 6, hz); m.pas('', hz, 0);
      let avant = b.P.poing(4), pire = 0, haut = 0;
      const suivre = (n: number, o: (k: number) => object) => { for (let k = 0; k < n; k++) { m.pas('', 1, 0, 4, o(k)); const p = b.P.poing(4); pire = Math.max(pire, Math.abs(p[0] - avant[0]), Math.abs(p[1] - avant[1])); haut = Math.max(haut, p[0]); avant = p; } };
      suivre(Math.round(0.08 * hz), k => ({ act: ACT_CROSS, actT: k / hz }));
      // coupé à 0,08 s : la main est à mi-chemin, ni ouverte ni fermée
      expect(avant[0], nom).toBeGreaterThan(0.3); expect(avant[0], nom).toBeLessThan(0.8);
      suivre(Math.round(0.25 * hz), () => coupe);
      expect(b.P.poing(4), nom).toEqual([0, 0]); expect(haut, nom).toBeLessThan(0.8);
      expect(pire, `${nom} à ${hz} Hz`).toBeLessThanOrEqual(VITESSE * (1 / hz + 0.0041));
    }
  });
  it('avant le changement de niveau la main dessinée se rouvre : fondu sans saut de 10,4 à 13,4 m par pas de 0,2 m, nulle au seuil', () => {
    const P = b.P, i = 5; for (let j = 0; j < 8; j++) P.hide(j);
    P.look(i, 0, 0x808080); let t = 9000;
    const poser = () => { t += 1 / 60; P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0, act: ACT_CROSS, actT: 0.1 }, t); };
    for (let k = 0; k < 30; k++) poser();
    expect(P.poing(i)).toEqual([1, 1]); expect(P.silhouette(i)).toBeGreaterThanOrEqual(10);
    const mailles: THREE.InstancedMesh[] = []; b.S.traverse(o => { if (o.name === `proche-${P.silhouette(i) - 10}-0`) mailles.push(o as THREE.InstancedMesh); });
    expect(mailles.length).toBe(1);
    const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (mailles[0].material as THREE.Material).onBeforeCompile(sh as never, null as never);
    const data = (sh.uniforms.uBones.value as THREE.DataTexture).image.data as Float32Array, NB = (data.length / 8 / 4 - 1) / 3;
    const lire = (d: number) => { poser(); P.commit(d, 0); return mailles[0].count ? [data[NB * 12 + 2], data[NB * 12 + 3]] : null; };
    expect(lire(3)).toEqual([1, 1]);
    let avant = 1, pire = 0; const allers: number[][] = [];
    for (const sens of [1, -1]) { const vu: number[] = [];
      for (let n = 0; n <= 15; n++) { const d = sens > 0 ? 10.4 + n * 0.2 : 13.4 - n * 0.2, r = lire(d), x = r ? r[0] : 0; if (r) expect(r[1]).toBe(r[0]);
        pire = Math.max(pire, Math.abs(x - avant)); avant = x; vu.push(x);
        // au changement de niveau (13 m à l'aller) et au-delà, plus rien à rouvrir : le corps peut changer sans que la main change
        if (d > 12.45) expect(x, `à ${d} m`).toBe(0); if (d < 10.75) expect(x, `à ${d} m`).toBe(1); }
      allers.push(vu); }
    if (MESURE) console.log('fondu de la main par pas de 0,2 m :', allers[0].map(x => x.toFixed(2)).join(' '), `; plus grand pas ${pire.toFixed(3)}`);
    expect(pire).toBeLessThan(0.2); expect(pire).toBeGreaterThan(0.05);
    expect(allers[1].slice().reverse().map(x => +x.toFixed(4))).toEqual(allers[0].map(x => +x.toFixed(4)));
  });
});

describe('coût : le nuanceur du niveau proche seulement, sans attribut ni texture de plus', () => {
  it('le texte n\'ajoute ni attribut ni texture ; il est dans les deux matériaux proches et pas dans les lointains', async () => {
    expect(POING_GLSL).not.toMatch(/attribute|sampler|varying/);
    const { matProche, cartesAttente } = await import('../src/personnages/proches');
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1), texte = (pres: boolean, coupe = false) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; matProche(cartesAttente(), os, pres, coupe, b.S).onBeforeCompile(sh as never, null as never); return sh; };
    const pres = texte(true), loin = texte(false), attributs = (s: string) => (s.match(/attribute /g) ?? []).length;
    expect(sansNotes(pres.vertexShader)).toContain(sansNotes(POING_GLSL).trim()); expect(pres.vertexShader).toContain('transformed = pgP;'); expect(pres.vertexShader).toMatch(/poing\( pgP, objectNormal, pgF, aBi\.y, aBi\.z/);
    expect(loin.vertexShader).not.toContain('uPoing'); expect(texte(true, true).vertexShader).not.toContain('uPoing'); expect(attributs(pres.vertexShader)).toBe(attributs(loin.vertexShader));
    expect((pres.uniforms.uPoing.value as Float32Array).length).toBe(2 * PAR_MAIN * 4);
  });
});
