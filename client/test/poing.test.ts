// T176 (B26) — la main se referme dans le nuanceur de sommets des corps proches. Sans navigateur : le jumeau du nuanceur
// (`fermerPoing`) referme la main au repos des cinq modèles du paquet validé ; la couche est jouée sur le banc. Les dix profils
// de secours gardent leur main cuite (leurs doigts simplifiés se retournent : personnages.md).
// `T176_MESURE=1` imprime les chiffres.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { COUCHES } from '../src/personnages/registre';
import { FERME, OS_MAINS, PAR_MAIN, POING_GLSL, VITESSE, fermerPoing, poing } from '../src/personnages/poing';

const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T176_MESURE;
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
  it('une image d\'ouverture ou de fermeture à 60 Hz ne déplace aucun sommet de plus de 2,4 cm', () => {
    for (const c of corps) { let pire = 0;
      for (let k = 0; k < 1; k += VITESSE / 60) { const p = fermer(c, 0, k), q = fermer(c, 0, Math.min(1, k + VITESSE / 60)); for (let i = 0; i < p.length / 3; i++) pire = Math.max(pire, v3(p, i).distanceTo(v3(q, i))); }
      if (MESURE) console.log(c.nom, `plus grand déplacement d'un sommet en une image à 60 Hz : ${(pire * 100).toFixed(2)} cm`);
      expect(pire).toBeLessThan(0.024);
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
  it('batte : main droite sur le manche, la gauche pendant le coup ; ce qui est tenu : prise à demi ; course : mains mi-closes', () => {
    const m = marcheur(b, 2, 5, 60), apres = (v: number, o: object) => { m.pas('', 60, v, 8, o); return b.P.poing(2).map(x => +x.toFixed(3)); };
    expect(apres(0, { batte: true })).toEqual([FERME.batte, 0]);
    expect(apres(0, { batte: true, batteT: 0.1 })).toEqual([FERME.batte, FERME.batte]);
    expect(apres(0, { hold: true })).toEqual([FERME.tenu, 0]);
    expect(apres(0, { tel: true })).toEqual([FERME.tenu, 0]);
    expect(apres(0, {})).toEqual([0, 0]);
    expect(apres(1.4, {})).toEqual([0, 0]);
    m.pas('', 120, 6.2, 8); expect(b.P.poing(2).map(x => +x.toFixed(3))).toEqual([FERME.course, FERME.course]);
    // pas de seuil : la fermeture suit la vitesse sans saut autour de 2,4 et 3,6 m/s
    let avant = b.P.poing(2)[0], pire = 0;
    for (let v = 6.2; v >= 0; v -= 0.2) { m.pas('', 30, v, 8); const x = b.P.poing(2)[0]; pire = Math.max(pire, Math.abs(x - avant)); avant = x; }
    expect(avant).toBe(0); expect(pire).toBeLessThan(0.16);
    expect(apres(0, { hug: true, hold: true })[0]).toBeLessThan(FERME.tenu);
  });
});

describe('coût : le nuanceur du niveau proche seulement, sans attribut ni texture de plus', () => {
  it('le texte n\'ajoute ni attribut ni texture ; il est dans les deux matériaux proches et pas dans les lointains', async () => {
    expect(POING_GLSL).not.toMatch(/attribute|sampler|varying/);
    const { matProche, cartesAttente } = await import('../src/personnages/proches');
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1), texte = (pres: boolean) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; matProche(cartesAttente(), os, pres, false, b.S).onBeforeCompile(sh as never, null as never); return sh; };
    const pres = texte(true), loin = texte(false), attributs = (s: string) => (s.match(/attribute /g) ?? []).length;
    expect(pres.vertexShader).toContain(POING_GLSL); expect(pres.vertexShader).toContain('transformed = pgP;'); expect(pres.vertexShader).toMatch(/poing\( pgP, objectNormal, pgF, aBi\.y, aBi\.z/);
    expect(loin.vertexShader).not.toContain('uPoing'); expect(attributs(pres.vertexShader)).toBe(attributs(loin.vertexShader));
    expect((pres.uniforms.uPoing.value as Float32Array).length).toBe(2 * PAR_MAIN * 4);
  });
});
