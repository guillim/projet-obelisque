// T1400 : la pente de Clichy (src/decor/pente.ts) : plate là où le jeu l'est, montante dans la rue d'Amsterdam, et tout ce qui se dessine la suit.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { ZONES } from '@shared/zones';
import { affinerSol, denivele, niveauMaison, PENTE, PENTE_GLSL, PENTE_U, pencher, redresserMaisons, voitPente } from '../src/decor/pente';
import { MAISONS_PENTE } from '../src/decor/pente-maisons';
import { COULOIR, lazareMonde, RAME_V2 } from '@shared/train';
import { nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
// @ts-expect-error : pas de types de Node dans ce projet
import { readFileSync } from 'node:fs';

const paquetLu = async (nom: string) => { const cat = ZONES.find(z => z.nom === nom)!; return lirePaquet(await decompresser(deBase64(readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat); };
const aire = (nom: string) => ZONES.find(z => z.nom === nom)!.aire;
const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('T1400 : le terrain', () => {
  test('la rue d’Amsterdam monte sans arrêt de la gare à la place de Clichy, puis les boulevards redescendent jusqu’à l’Étoile', () => {
    const rue = Array.from({ length: 40 }, (_, k) => denivele(-170 - k * 7.69, 1323 + k * 17.28)), haut = denivele(-470, 1997);
    for (let k = 1; k < rue.length; k++) expect(rue[k]).toBeGreaterThan(rue[k - 1]);
    expect(haut).toBeGreaterThan(33); expect(haut).toBeLessThan(40);
    const retour = [[-507, 1962], [-813, 1677], [-1151, 1381], [-1542, 1090], [-1886, 758], [-2126, 476], [-2125, 137]].map(([x, y]) => denivele(x, y));
    for (let k = 1; k < retour.length; k++) expect(retour[k]).toBeLessThanOrEqual(retour[k - 1]);
    expect(retour[6]).toBe(0);
  });
  test('ailleurs le sol reste à plat : la place, la gare, la Butte, le faubourg Montmartre', () => {
    for (const nom of ['havre', 'butte', 'etoile', 'pepiniere', 'augustin', 'maubeuge1', 'maubeuge4', 'peletier']) for (const [x, y] of aire(nom)) expect(denivele(x, y), nom).toBe(0);
    for (const [x, y] of aire('lazare')) expect(denivele(x, y)).toBeLessThan(0.15);
    for (let x = -110; x <= 110; x += 20) for (let y = -170; y <= 170; y += 20) expect(denivele(x, y)).toBe(0);
  });
  test('dans la gare et dans le train tout est vu à plat ; des rues, non ; au seuil du hall la pente est encore nulle', () => {
    for (let y = 4; y <= COULOIR.tunnelY1; y += 9) { const q = lazareMonde(RAME_V2.xVoieCroisee, y); expect(voitPente(q.x, q.y)).toBe(false); }
    for (const nom of ['amsterdam', 'clichy', 'batignolles', 'villiers', 'havre']) for (const b of aire(nom)) expect(voitPente(b[0], b[1]), nom).toBe(true);
    for (let x = -40; x <= 40; x += 10) { const q = lazareMonde(x, 2); expect(denivele(q.x, q.y)).toBe(0); }
  });
  test('aucune marche : la pente ne change jamais d’un coup', () => {
    for (let t = -2300; t < 900; t += 90) { let avant = NaN; for (let s = 0; s < 1200; s += 2) { const x = PENTE.x + s * PENTE.ax + t * PENTE.ay, y = PENTE.y + s * PENTE.ay - t * PENTE.ax, p = denivele(x + PENTE.ax, y + PENTE.ay) - denivele(x, y); if (avant === avant) expect(Math.abs(p - avant)).toBeLessThan(0.0015); avant = p; } }
  });
});

describe('T1400 : ce qui se dessine', () => {
  test('un nombre négatif ne suit jamais un moins : `--127.` ne se compile pas, et toute l’image devient noire', () => {
    expect(PENTE_GLSL).not.toMatch(/--|\+\+|NaN|undefined/); expect(PENTE_GLSL).toContain(`p.x+${-PENTE.x}.`);
  });
  test('tout nuanceur écrit à la main suit la pente, ou dit pourquoi il n’en a pas besoin', () => {
    const PLATS: Record<string, string> = {
      'caracteres/gardienne-sol.ts': 'mouillé d’un trottoir de la place', 'caracteres/bulle.ts': 'posée à l’écran, sa hauteur passe par penteVue', 'decor/foire-moule.ts': 'fête foraine des Tuileries', 'decor/sud.ts': 'la Seine', 'decor/tribune.ts': 'esplanade des Invalides, plate',
      'saison.ts': 'ajoute le vent à une position déjà sur la pente' };
    // l'Assaut a sa scène à lui, une cour de 52 × 72 m autour de l'origine : la pente y est nulle
    for (const x of [-60, 0, 60]) for (const y of [-60, 0, 60]) expect(denivele(x, y)).toBe(0);
    for (const [f, t] of Object.entries(SOURCES)) if (!f.includes('/src/assaut/') && /gl_Position\s*=\s*projectionMatrix/.test(t) && !/PENTE_VUE/.test(t)) expect(Object.keys(PLATS).some(k => f.endsWith(k)), f).toBe(true);
    expect(SOURCES['../src/personnages/caracteres/bulle.ts']).toContain('penteVue(');
  });
  test('le bloc de Three.js reste lisible par ses propres nuanceurs, qui n’ont pas l’en-tête (les reflets du ciel s’éteignaient)', () => {
    const b = THREE.ShaderChunk.project_vertex, dehors = b.replace(/#ifdef PENTE_VUE[\s\S]*?#endif/g, '');
    expect(b).toContain('PENTE_VUE('); expect(dehors).not.toMatch(/PENTE_VUE|penteXZ/);
    for (const l of Object.values(THREE.ShaderLib)) if (l.vertexShader.includes('#include <project_vertex>')) expect(l.vertexShader).toContain('#define PENTE_VUE');
    // la hauteur sous l'œil est la même pour toutes les matières, même recopiées
    for (const l of [THREE.ShaderLib.standard, THREE.ShaderLib.sprite, THREE.ShaderLib.basic]) expect(THREE.UniformsUtils.clone(l.uniforms).uPente.value).toBe(PENTE_U.uPente.value);
    for (const [f, t] of Object.entries(SOURCES)) if (/\$\{PENTE_GLSL\}/.test(t)) expect(t, f).toContain('...PENTE_U');
  });
});

describe('T1400 : les lieux', () => {
  test('les rangées de maisons sont à jour : chaque niveau est celui du sol devant l’immeuble', () => {
    expect(MAISONS_PENTE.length).toBeGreaterThan(300);
    for (const r of MAISONS_PENTE) { const L = Math.hypot(r[2] - r[0], r[3] - r[1]); let u0 = 0;
      for (let k = 5; k < r.length; k += 2) { const h = [u0, r[k]].map(u => denivele(r[0] + (r[2] - r[0]) * Math.min(1, u / L), r[1] + (r[3] - r[1]) * Math.min(1, u / L))); expect(r[k + 1]).toBeGreaterThan(Math.min(...h) - 1.3); expect(r[k + 1]).toBeLessThan(Math.max(...h) + 1.3); u0 = r[k]; } }
  });
  test('un immeuble : pied sur le trottoir, étages de niveau', () => {
    const r = MAISONS_PENTE.find(q => q.length > 9)!, L = Math.hypot(r[2] - r[0], r[3] - r[1]), en = (u: number) => [r[0] + (r[2] - r[0]) * u / L, r[1] + (r[3] - r[1]) * u / L], [a, b] = [en(r[5] + 0.5), en(r[7] - 0.5)];
    const pos = Float32Array.from([a[0], 0.1, -a[1], b[0], 0.1, -b[1], a[0], 12, -a[1], b[0], 12, -b[1]]); redresserMaisons(pos, Uint16Array.from([0, 1, 2, 1, 3, 2]));
    expect(pos[1]).toBeCloseTo(0.1, 5); expect(pos[4]).toBeCloseTo(0.1, 5);
    expect(pos[7] + denivele(...a as [number, number])).toBeCloseTo(pos[10] + denivele(...b as [number, number]), 3);
    expect(niveauMaison(0, 0)).toBeNaN();
  });
  test('un grand triangle est coupé dans l’arrondi, sans fente, et ses comptes suivent', () => {
    const P = (s: number, t: number) => [PENTE.x + s * PENTE.ax + t * PENTE.ay, 0, -(PENTE.y + s * PENTE.ay - t * PENTE.ax)];
    const m = { att: { position: { a: Float32Array.from([...P(0, 0), ...P(300, 0), ...P(300, 10), ...P(0, 10)]), t: 3 } }, idx: Uint16Array.from([0, 1, 2, 0, 2, 3]), tri: 2, coupes: [['x', 1]] as [string, number][] };
    affinerSol(m); const p = m.att.position.a, arete = new Map<string, number>(); expect(m.tri).toBeGreaterThan(20); expect(m.coupes![0][1]).toBeLessThan(m.tri); expect(m.coupes![0][1]).toBeGreaterThan(9);
    for (let k = 0; k < m.idx.length; k++) { const a = m.idx[k], b = m.idx[k - k % 3 + (k + 1) % 3], c = a < b ? `${a},${b}` : `${b},${a}`; arete.set(c, (arete.get(c) ?? 0) + 1);
      expect(Math.abs(denivele((p[a * 3] + p[b * 3]) / 2, -(p[a * 3 + 2] + p[b * 3 + 2]) / 2) - (denivele(p[a * 3], -p[a * 3 + 2]) + denivele(p[b * 3], -p[b * 3 + 2])) / 2)).toBeLessThan(0.013); }
    const bord = [...arete].filter(([, n]) => n === 1).length, dedans = [...arete].filter(([, n]) => n === 2).length; expect(bord + dedans).toBe(arete.size);
  });
  test('dans les vrais paquets, aucun sol ne passe au-dessus de la rue, et le tout reste léger', async () => {
    for (const nom of ['havre', 'amsterdam', 'clichy', 'batignolles', 'villiers', 'ternes', 'wagram']) { const p = await paquetLu(nom); let pire = 0, loin = 0;
      for (const m of p.mailles) { if (m.modele) continue; const fond = /-(toits|volumes\d*|fonds|horizon.*)$/.test(m.nom); pencher(m); const q = m.att.position.a; expect(m.idx.length).toBe(m.tri * 3);
        for (let k = 0; k < m.idx.length; k++) { const a = m.idx[k] * 3, b = m.idx[k - k % 3 + (k + 1) % 3] * 3; if (q[a + 1] > 0.5 || q[b + 1] > 0.5) continue;
          const s = (q[a] - PENTE.x) * PENTE.ay + (q[a + 2] + PENTE.y) * PENTE.ax; if (s > PENTE.t[0]) continue;   // le côté qui s'éteint n'est qu'un lointain
          const e = Math.abs(denivele((q[a] + q[b]) / 2, -(q[a + 2] + q[b + 2]) / 2) - (denivele(q[a], -q[a + 2]) + denivele(q[b], -q[b + 2])) / 2); if (fond) loin = Math.max(loin, e); else pire = Math.max(pire, e); } }
      expect(pire, nom).toBeLessThan(0.03); expect(loin, `${nom}, la ville du lointain`).toBeLessThan(0.1); }
  });
  test('la peinture au sol n’est jamais empilée (Wagram : la même ligne des centaines de fois, 34 760 m²)', async () => {
    for (const nom of ['wagram', 'ternes', 'courcelles', 'monceau', 'villiers', 'batignolles', 'clichy', 'amsterdam']) { let aire = 0;
      for (const m of (await paquetLu(nom)).mailles) if (m.nom.includes('peinture')) { const q = m.att.position.a; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [m.idx[t] * 3, m.idx[t + 1] * 3, m.idx[t + 2] * 3]; aire += Math.abs((q[b] - q[a]) * (q[c + 2] - q[a + 2]) - (q[b + 2] - q[a + 2]) * (q[c] - q[a])) / 2; } }
      expect(aire, nom).toBeLessThan(2500); }
  });
});
