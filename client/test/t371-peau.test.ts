// T371, suite : personne ne paraît déshabillé. Toute couleur de vêtement dessinée (teintes du jour et du festival, les deux couleurs que
// chaque motif en tire, vêtements d'origine des modèles, hauts de repli sans paquet) reste loin de toutes les peaux des huit modèles, dans
// quatre lumières. Écart CIELAB, le vêtement étant pris de 0,7 à 1,3 fois sa clarté (pli à l'ombre, dos au soleil).
// PEAU_MESURE=1 affiche les chiffres.
import { beforeAll, describe, expect, it } from 'vitest';
import { FOULE, geometriesFoule, tenuesFoule, TENUE } from '../src/personnages/foule';
import { BAS, BAS_FESTIVAL, BAS_HIVER, HAUTS, HAUTS_FESTIVAL, HAUTS_HIVER, HAUTS_REPLI, ORIGINE_BAS, ORIGINE_HAUT, teintes } from '../src/personnages/tenues';
import { FETE, GENS_NUIT } from '../src/personnages/gens-nuit';
import { LAMPES } from '../src/personnages/lampes';
import { HIVER, LAINES } from '../src/personnages/hiver';
import { corpsMotif, couleurs, mesurerMotif } from '../src/personnages/motifs';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.PEAU_MESURE) process.stderr.write('PEAU ' + a.join(' ') + '\n'); };
/** Écart le plus petit admis : sable, crème, kaki, ocre, saumon, camel et cuir brun sont dessous (0,3 à 13,2), blanc, sauge, gris et teintes franches dessus. */
const SEUIL = 14, HALE = 0.9, CLARTES = [0.7, 0.85, 1, 1.15, 1.3];
/** La nuit du festival les vrais éclairages sont bien plus rouges : le blanc y tournait au rose de la peau (homme h1 de face, vu à l'image), à 17,4 au plus. */
const SEUIL_NUIT = 18.5;
// Lumières (rapports entre canaux) : plein soleil, ombre sous le ciel, réverbères, neige (approchées) ; puis quatre lumières de la nuit relevées
// sur des vêtements blancs dans l'image du jeu (25 déc.), ramenées à une même force
const LUMIERES = { soleil: [1, 0.96, 0.88], ombre: [0.5, 0.58, 0.72], reverberes: [0.5, 0.36, 0.22], neige: [0.55, 0.68, 0.95], nuitRouge: [0.6, 0.146, 0.216], nuitRose: [0.6, 0.27, 0.39], nuitLampe: [0.6, 0.26, 0.196], nuitPlace: [0.55, 0.3, 0.28], ...nuitT393() };
/** T393 : les lumières de la nuit d'aujourd'hui, calculées sur les constantes du jeu : loin de tout, sous un réverbère, à 8 m de chaque source du festival. */
function nuitT393(): Record<string, number[]> {
  const amb = GENS_NUIT.ciel.map((c, q) => (c + GENS_NUIT.sol[q]) / 2), a = (s: readonly number[], k: number) => { const l = amb.map((v, q) => v + s[q] * k), m = Math.max(...l); return l.map(v => 0.6 * v / m); };
  const o: Record<string, number[]> = { t393Place: a([0, 0, 0], 0), t393Lampe: a(LAMPES.teinte, LAMPES.force / 2) };
  FETE.forEach((s, i) => { o[`t393Fete${i}`] = a(s.teinte, s.force / (1 + 64 / s.mi ** 2) / 2); }); return o;
}
const JOUR = [0, 1, 2, 3], NUIT = [4, 5, 6, 7, 8, 9, 10, 11, 12];
const lin = (x: number) => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
const labLin = ([r, g, b]: number[]) => { const f = (t: number) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, y = f(0.2126 * r + 0.7152 * g + 0.0722 * b); return [116 * y - 16, 500 * (f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505) - y), 200 * (y - f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))]; };
const G = geometriesFoule(), L = Object.values(LUMIERES), peaux: number[][] = [], moys: number[][] = []; let labs: number[][][] = [];
const moyenne = (s: number, classe: number) => { const C = G[s][0].attributes.aCouleur, K = G[s][0].attributes.aClasse, a = [0, 0, 0]; let n = 0; for (let i = 0; i < K.count; i++) if (K.getX(i) === classe) { n++; for (let q = 0; q < 3; q++) a[q] += lin(C.getComponent(i, q)); } return a.map(x => x / n); };
const ecart = (c: ArrayLike<number>, ou = JOUR) => { let m = Infinity; ou.forEach(w => { const l = L[w]; for (const k of CLARTES) { const x = labLin(l.map((v, q) => c[q] * k * v)); for (const p of labs[w]) m = Math.min(m, Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2])); } }); return m; };
const triplets = (t: Float32Array) => Array.from({ length: t.length / 3 }, (_, j) => [t[j * 3], t[j * 3 + 1], t[j * 3 + 2]]).filter(c => c[0] >= 0);
const hex = (c: ArrayLike<number>) => [0, 1, 2].map(q => Math.round(255 * (c[q] <= 0.0031308 ? 12.92 * c[q] : 1.055 * c[q] ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
/** « Peau pâle » : sous une lumière de la nuit, un tissu clair de même teinte que les peaux (27° à 47°) et moins vif qu'elles (1,5 au plus) se lit
 *  comme un corps nu même s'il est plus clair (l'argent, vu à l'image) ; sous 0,3 il reste gris. */
const pale = (c: ArrayLike<number>) => NUIT.some(w => { const x = labLin(L[w].map((v, q) => c[q] * v)), t = Math.atan2(x[2], x[1]) * 180 / Math.PI, v = Math.hypot(x[1], x[2]) / x[0]; return x[0] > 20 && t > 15 && t < 55 && v > 0.3 && v < 1.5; });
/** Plus petit écart d'une teinte de haut, les sept motifs et leurs trois contrastes compris. */
const haut = (M: number[], ou = JOUR) => { let m = Infinity, qui = ''; for (let c = 0; c < 7; c++) for (const f of [0.2, 0.6, 0.9]) for (const y of moys) for (const x of couleurs(M, c + f, y)) { const e = ecart(x, ou); if (e < m) { m = e; qui = `motif ${c}, ${hex(x)}`; } } return { m, qui }; };

beforeAll(() => {
  const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; cheveux: [string | null, number][]; fichiers: { geo: { taille: number } } }[] };
  for (const m of man.modeles) { const b = inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille), t = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + new DataView(b.buffer, b.byteOffset).getUint32(0, true)))) as { peau: number[] };
    for (const [, gain] of m.cheveux) for (const h of [1, HALE]) peaux.push(t.peau.map(x => lin(x) * gain * h)); }
  FOULE.forEach((m, s) => { for (const v of m.variantes) for (const h of [1, HALE]) peaux.push(moyenne(s, 4).map(x => x * v[1] * h)); moys.push(mesurerMotif(m.rang, G[s][0], corpsMotif(m.joints[7])).toArray()); });
  labs = L.map(l => peaux.map(p => labLin(p.map((x, q) => x * l[q]))));
  expect(man.modeles.length).toBe(8);
});

describe('aucun vêtement couleur de peau', () => {
  it('le critère voit ce que l’œil a vu : le haut saumon à bande d’avant, le sable, le kaki, le cuir', () => {
    for (const h of [0xe08a72, 0xdba0aa, 0xd8c9a8, 0xc89a50, 0x3a2a1a]) expect(haut(triplets(teintes([h]))[0]).m, h.toString(16)).toBeLessThan(SEUIL);
    for (const h of [0xa6986a, 0x6a4a30]) expect(ecart(triplets(teintes([h]))[0]), h.toString(16)).toBeLessThan(SEUIL);
  });
  it('la nuit, il voit le blanc, le jaune à motif et le rouge d’avant', () => {
    for (const h of [0xf4f1ea, 0xf2dc3c, 0xcf2030]) expect(haut(triplets(teintes([h]))[0], NUIT).m, h.toString(16)).toBeLessThan(SEUIL_NUIT);
    expect(ecart(triplets(teintes([0xf0ede6]))[0], NUIT)).toBeLessThan(SEUIL_NUIT);
    for (const h of [0xf4f1ea, 0xf0ede6, 0xc9ced6]) expect(pale(triplets(teintes([h]))[0]), h.toString(16)).toBe(true);
    expect(peaux.every(pale)).toBe(true);
  });
  it('hauts du jour et du festival, avec les deux couleurs de chaque motif', () => {
    for (const [nom, t] of [['jour', HAUTS], ['festival', HAUTS_FESTIVAL], ['hiver', HAUTS_HIVER], ['origine remplacée', ORIGINE_HAUT]] as const) for (const c of triplets(t)) { const nuit = nom === 'festival', r = haut(c, nuit ? NUIT : JOUR); dire(nom, hex(c), r.m.toFixed(1), r.qui); expect(r.m, `${nom} ${hex(c)} : ${r.qui}`).toBeGreaterThan(nuit ? SEUIL_NUIT : SEUIL); }
  });
  it('la nuit, aucun vêtement n’a l’air d’une peau pâle', () => {
    for (const c of [...triplets(HAUTS_FESTIVAL), ...triplets(BAS_FESTIVAL)]) expect(pale(c), hex(c)).toBe(false);
    for (const c of triplets(HAUTS_FESTIVAL)) for (let m = 0; m < 7; m++) for (const f of [0.2, 0.6, 0.9]) for (const y of moys) for (const x of couleurs(c, m + f, y)) expect(pale(x), `${hex(c)} motif ${m}, ${hex(x)}`).toBe(false);
  });
  it('bas du jour et du festival, hauts de repli', () => {
    for (const [nom, t] of [['jour', BAS], ['festival', BAS_FESTIVAL], ['hiver', BAS_HIVER], ['collants', BAS_HIVER.map(x => x * HIVER.collant)], ['laines', teintes([...LAINES])], ['origine remplacée', ORIGINE_BAS], ['repli', teintes(HAUTS_REPLI)]] as const) for (const c of triplets(t)) { const nuit = nom === 'festival', e = ecart(c, nuit ? NUIT : JOUR); dire('bas ou repli,', nom, hex(c), e.toFixed(1)); expect(e, `${nom} ${hex(c)}`).toBeGreaterThan(nuit ? SEUIL_NUIT : SEUIL); }
  });
  it('vêtements d’origine des modèles : portés seulement loin d’une peau', () => {
    // le vieil homme h2 n'a pas de corps de foule : moyennes de ses vêtements lues dans son atlas (sRGB)
    const h2 = { 1: [0.409, 0.411, 0.38], 2: [0.549, 0.475, 0.363] };
    let remplaces = 0;
    for (const [rang, s] of [...FOULE.map((m, k) => [m.rang, k]), [2, -1]]) for (const k of [1, 2] as const) { const c = s < 0 ? h2[k].map(lin) : moyenne(s, k), e = ecart(c), r = (k === 1 ? ORIGINE_HAUT : ORIGINE_BAS)[rang * 3] >= 0; dire('origine, rang', rang, k === 1 ? 'haut' : 'bas', hex(c), e.toFixed(1), r ? 'remplacé' : ''); if (r) remplaces++; else expect(e, `rang ${rang}, ${k === 1 ? 'haut' : 'bas'}`).toBeGreaterThan(SEUIL); }
    expect(remplaces).toBe(5);
  });
  it('dans une vraie foule : la tenue écrite est celle-là, origine remplacée comprise', () => {
    const n = 300, tn = tenuesFoule(n, Float32Array.from({ length: n }, (_, i) => i % 20), Float32Array.from({ length: n }, (_, i) => Math.floor(i / 20)), () => false); let rempl = 0;
    for (let i = 0; i < n; i++) { const r = FOULE[tn.modele[i]].rang * 3, o = i * TENUE; for (const [d, O] of [[0, ORIGINE_HAUT], [3, ORIGINE_BAS]] as const) if (O[r] >= 0) { expect(tn.t[o + d]).toBeGreaterThanOrEqual(0); if (tn.t[o + d] === O[r] && tn.t[o + d + 2] === O[r + 2]) rempl++; } }
    expect(rempl).toBeGreaterThan(5);
  });
});
