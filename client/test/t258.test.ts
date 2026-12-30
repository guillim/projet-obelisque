// T258 : ombre propre cuite des corps de foule, lumière des réverbères sur les personnes la nuit, écusson brodé au dos du joueur.
// Sans navigateur. T258_MESURE=1 affiche les chiffres.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FOULE, geometriesFoule } from '../src/personnages/foule';
import { ombreCuite, OMBRE_FOULE } from '../src/personnages/foule-ombre';
import { carteLampes, eclatLampes, LAMPES, LAMPES_GLSL, LAMPES_U, lampesNuit, lampesSol } from '../src/personnages/lampes';
import { FEUX, FEUX_GLSL } from '../src/personnages/feux';
import { ECLAIRS_GLSL } from '../src/decor/eclairs';
import { BITS, embleme, EMBLEME, EMBLEME_GLSL, MOT } from '../src/personnages/embleme';
import { TENUE, TENUE_GLSL } from '../src/personnages/motifs';
import { WORLD } from '@shared/world';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T258_MESURE, dit = (...a: unknown[]) => { if (MESURE) process.stderr.write(a.join(' ') + '\n'); };
const SOURCES = import.meta.glob(['../src/personnages/*.ts', '../src/jeu/passage.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lire = (f: string): string => { const t = SOURCES[`../src/${f}`]; if (!t) throw new Error('source absente : ' + f); return t; };

describe('T258 : ombre propre cuite des corps de foule', () => {
  const G = geometriesFoule();
  const mesure = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array, ix = g.index!.array, nv = p.length / 3, aire = new Float32Array(nv), l = new Float32Array(nv);
    for (let j = 0; j < ix.length; j += 3) { const a = new THREE.Vector3().fromArray(p, ix[j] * 3), b = new THREE.Vector3().fromArray(p, ix[j + 1] * 3), c = new THREE.Vector3().fromArray(p, ix[j + 2] * 3), s = b.sub(a).cross(c.sub(a)).length() / 6; aire[ix[j]] += s; aire[ix[j + 1]] += s; aire[ix[j + 2]] += s; }
    for (let i = 0; i < nv; i++) l[i] = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    const moy = (f: (i: number) => boolean) => { let a = 0, s = 0; for (let i = 0; i < nv; i++) if (f(i)) { a += aire[i]; s += aire[i] * l[i]; } return s / a; };
    return { p, n, l, nv, moy };
  };
  it('trois maillages par modèle : la longueur de la normale porte l’ombre ; les parties dégagées ne gagnent pas plus de 1 / regain', () => {
    expect(G.length).toBe(FOULE.length); expect(G.every(m => m.length === 3)).toBe(true);
    const moyennes: number[][] = [];
    for (const m of G) { moyennes.push(m.map(g => mesure(g).moy(() => true))); for (const g of m) { const { l, moy } = mesure(g), mi = Math.min(...l), ma = Math.max(...l);
      const mo = moy(() => true); expect(mo).toBeGreaterThan(OMBRE_FOULE.moyenne - 1e-3); expect(mo).toBeLessThan(0.97); expect(mi).toBeLessThan(0.6); expect(ma).toBeGreaterThan(1.04); expect(ma).toBeLessThan(1 / OMBRE_FOULE.regain + 1e-4); dit('ombre', g.attributes.position.count, mi.toFixed(2), ma.toFixed(2), 'moyenne', mo.toFixed(3)); } }
    // T303 : d'un niveau au suivant d'un même corps (bascules de 9 et 16 m), la clarté moyenne ne saute pas de plus de 10 % : mesuré 8,7 %
    // au plus sur les quatre corps d'avant (h3) ; sans le plancher OMBRE_FOULE.moyenne le niveau lointain de h4 perdait 9,6 % (0,738 contre 0,816)
    const sauts = moyennes.map(m => Math.max(Math.abs(m[1] / m[0] - 1), Math.abs(m[2] / m[1] - 1)));
    dit('saut de clarté entre niveaux', sauts.map((v, s) => `${FOULE[s].nom} ${(100 * v).toFixed(1)} %`).join(', '));
    for (const [s, v] of sauts.entries()) expect(v, FOULE[s].nom).toBeLessThan(0.1);
  });
  it('entre les jambes plus sombre que dehors, semelles plus sombres que le buste, au niveau le plus fin', () => {
    for (const m of G) { const { p, n, l, moy } = mesure(m[0]);
      const jambe = (i: number) => p[i * 3 + 1] > 0.45 && p[i * 3 + 1] < 0.8 && Math.abs(n[i * 3 + 2]) > 0.5 * l[i];
      const dedans = moy(i => jambe(i) && n[i * 3 + 2] * p[i * 3 + 2] < 0), dehors = moy(i => jambe(i) && n[i * 3 + 2] * p[i * 3 + 2] > 0), pieds = moy(i => p[i * 3 + 1] < 0.06), buste = moy(i => p[i * 3 + 1] > 1.1 && p[i * 3 + 1] < 1.35 && Math.abs(p[i * 3 + 2]) < 0.15);
      // demi-écart entre les jambes : le plus petit |z| d'un sommet de l'intérieur des cuisses
      let ecart = 9; for (let i = 0; i < p.length / 3; i++) if (jambe(i) && n[i * 3 + 2] * p[i * 3 + 2] < 0) ecart = Math.min(ecart, Math.abs(p[i * 3 + 2]));
      dit('jambes', dedans.toFixed(2), dehors.toFixed(2), 'pieds', pieds.toFixed(2), 'buste', buste.toFixed(2), 'demi-écart des cuisses', ecart.toFixed(3));
      // 0,31 à 0,68 du dehors sur les quatre corps d'avant T303 ; l'homme fort h4 est à 0,853 (pantalon large, peu de sommets à
      // l'intérieur des cuisses une fois simplifié) : borne passée de 0,85 à 0,87, sans ombre cuite le rapport vaut 1
      expect(dedans).toBeLessThan(dehors * 0.87); expect(pieds).toBeLessThan(buste * 0.75); }
  });
  it('témoin : une boule en l’air, sans creux ni ourlet, ne reçoit aucune ombre', () => {
    const g = new THREE.IcosahedronGeometry(0.3, 2).toNonIndexed(), q = g.attributes.position.array as Float32Array, pos = Float32Array.from(q, (v, k) => k % 3 === 1 ? v + 1.2 : v), nrm = Float32Array.from(g.attributes.normal.array), ix = Uint16Array.from({ length: pos.length / 3 }, (_, i) => i);
    const o = ombreCuite(pos, nrm, ix, new Uint8Array(pos.length / 3)); expect(Math.min(...o)).toBeGreaterThan(0.999); expect(Math.max(...o)).toBeLessThan(1.001); expect(OMBRE_FOULE.regain).toBeLessThan(1);
    // la même boule posée au sol : le bas s'assombrit vers les semelles
    const sol = ombreCuite(Float32Array.from(q, (v, k) => k % 3 === 1 ? v + 0.3 : v), nrm, ix, new Uint8Array(pos.length / 3)); expect(Math.min(...sol)).toBeLessThan(OMBRE_FOULE.solK + 0.12);
  });
  it('le calcul des maillages de foule reste court, et le nuanceur lit la longueur une fois par sommet', () => {
    const t0 = performance.now(); geometriesFoule(); const ms = performance.now() - t0; dit('géométries de foule', ms.toFixed(1), 'ms'); expect(ms).toBeLessThan(400);
    const s = lire('personnages/materiaux.ts'); expect(s).toContain('float occ = length( normal );'); expect(s.match(/length\( normal \)/g)!.length).toBe(1);
    expect(lire('personnages/foule.ts')).toContain('ombreCuite(pos, nrm, ix,');
  });
});

describe('T258 : lumière des réverbères sur les personnes, la nuit', () => {
  const ls = lampesSol(), un = [{ x: 10, y: -20, r: 8 }], R = 8 * LAMPES.portee;
  it('une lampe : pleine dessous, nulle hors de portée, continue au bord, tournée vers la lampe', () => {
    expect(eclatLampes(10, -20, un).e).toBeGreaterThan(0.999); expect(eclatLampes(10 + R + 0.01, -20, un).e).toBe(0);
    for (let d = R - 0.4; d <= R + 0.4; d += 0.2) expect(Math.abs(eclatLampes(10 + d, -20, un).e - eclatLampes(10 + d + 0.2, -20, un).e)).toBeLessThan(0.01);
    let pas = 0; for (let d = 0; d < R; d += 0.2) pas = Math.max(pas, Math.abs(eclatLampes(10 + d, -20, un).e - eclatLampes(10 + d + 0.2, -20, un).e)); expect(pas).toBeLessThan(0.06);
    const a = eclatLampes(14, -20, un); expect(a.dx).toBeLessThan(-0.99); expect(Math.abs(a.dy)).toBeLessThan(1e-6); expect(Math.hypot(eclatLampes(10.1, -20, un).dx, eclatLampes(10.1, -20, un).dy)).toBeLessThan(0.1);
    const b = eclatLampes(10, -17, un); expect(b.dy).toBeLessThan(-0.99);
    // à 2 m d'une lampe (le cas de la revue) : presque tout l'éclat
    expect(eclatLampes(12, -20, un).e).toBeGreaterThan(0.9);
  });
  it('la carte est la fonction, texel par texel, pour toutes les lampes de la place', () => {
    expect(ls.length).toBeGreaterThan(20); const t = carteLampes(ls), d = t.image.data as Uint8Array, { l, h } = LAMPES; let lus = 0, eclaires = 0, pire = 0;
    for (let j = 1; j < h; j += 5) for (let i = 1; i < l; i += 3) { const e = eclatLampes((i + 0.5) * 2 * WORLD.halfW / l - WORLD.halfW, (j + 0.5) * 2 * WORLD.halfH / h - WORLD.halfH, ls), k = (j * l + i) * 4; lus++; if (e.e > 0) eclaires++;
      pire = Math.max(pire, Math.abs(d[k] / 255 - e.e), e.e > 0.02 ? Math.abs((d[k + 1] - 127.5) / 127.5 - e.dx) : 0, e.e > 0.02 ? Math.abs((d[k + 2] - 127.5) / 127.5 - e.dy) : 0); }
    dit('carte', lus, 'texels lus', eclaires, 'éclairés, écart', pire.toFixed(4), ls.length, 'lampes'); expect(pire).toBeLessThan(0.012); expect(eclaires).toBeGreaterThan(lus * 0.05); expect(eclaires).toBeLessThan(lus * 0.9);
    const vide = carteLampes([]).image.data as Uint8Array; expect(vide[0]).toBe(0);
  });
  it('éteinte le jour, allumée la nuit du passage seulement ; une lecture par sommet, pas de boucle', () => {
    expect(LAMPES_U.uLampesK.value.z).toBe(0); lampesNuit(true); expect(LAMPES_U.uLampesK.value.z).toBe(LAMPES.force); lampesNuit(false); expect(LAMPES_U.uLampesK.value.z).toBe(0);
    expect(FEUX.uLampes).toBe(LAMPES_U.uLampes); expect(FEUX.uLampesK).toBe(LAMPES_U.uLampesK); expect(FEUX_GLSL.startsWith(LAMPES_GLSL)).toBe(true);
    expect(LAMPES_GLSL).toContain('if ( uLampesK.z <= 0.0 ) return vec3( 0.0 );'); expect(LAMPES_GLSL.match(/texture2D/g)!.length).toBe(1); expect(LAMPES_GLSL.replace(ECLAIRS_GLSL, '')).not.toContain('for (');
    expect(LAMPES_GLSL.indexOf('if ( uLampesK.z <= 0.0 )')).toBeLessThan(LAMPES_GLSL.indexOf('texture2D'));
    expect(lire('personnages/feux.ts')).toContain('vFeu = feuRecu( ${point}, ${normale} ) + lampeRecue( ${point}, ${normale} );');
    for (const f of ['personnages/materiaux.ts', 'personnages/silhouettes.ts']) expect(lire(f)).toContain('vLit += ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI;');
    const p = lire('jeu/passage.ts'); expect(p).toContain('basculerNuit(scene, renderer, true); lampesNuit(true);'); expect(p).toContain('basculerNuit(scene, renderer, false); lampesNuit(false);');
  });
});

describe('T258 : écusson brodé au dos du joueur', () => {
  const fin = 0.0004;
  it('obélisque ivoire à pointe dorée au centre, couronne de la couleur du joueur ouverte en haut, symétrique', () => {
    expect(embleme(0, 0, fin)).toEqual([0, 1, 0]); expect(embleme(0, EMBLEME.y1 + 0.008, fin)[2]).toBe(1); expect(embleme(0, EMBLEME.y0 - 0.008, fin)[1]).toBe(1);
    expect(embleme(EMBLEME.w0 + 0.004, EMBLEME.y0 + 0.002, fin)[1]).toBe(0); expect(embleme(0, EMBLEME.r, fin)).toEqual([0, 0, 0]);
    for (const th of [0.2, 0.9, 1.6, 2.2]) expect(embleme(EMBLEME.r * Math.sin(th), -EMBLEME.r * Math.cos(th), fin)[0]).toBe(1);
    let couronne = 0, n = 0;
    for (let y = -0.118; y <= 0.12; y += 0.004) for (let x = 0.002; x <= 0.13; x += 0.004) { const a = embleme(x, y, fin), b = embleme(-x, y, fin); n++; couronne += a[0]; for (let k = 0; k < 3; k++) expect(b[k]).toBeCloseTo(a[k], 9); }
    dit('couronne : part du demi-dos', (couronne / n).toFixed(3)); expect(couronne / n).toBeGreaterThan(0.06); expect(couronne / n).toBeLessThan(0.3);
  });
  it('le mot se relit maille par maille, sans marque ; trop petit, il devient une bande à mi-teinte', () => {
    expect(MOT).toBe('CONCORDE'); const cols = MOT.length * 4 - 1, x0 = -cols * EMBLEME.maille / 2, lu: number[] = MOT.split('').map(() => 0);
    for (let c = 0; c < cols; c++) for (let r = 0; r < 5; r++) { const v = embleme(x0 + (c + 0.5) * EMBLEME.maille, EMBLEME.mot - (r + 0.5) * EMBLEME.maille, fin)[0]; expect(v === 0 || v === 1).toBe(true); if (c % 4 === 3) expect(v).toBe(0); else if (v) lu[Math.floor(c / 4)] |= 1 << (r * 3 + c % 4); }
    expect(lu).toEqual(BITS); expect(new Set(BITS).size).toBe(6);
    // C : barre du haut pleine, milieu ouvert à droite
    expect(BITS[0] & 7).toBe(7); expect((BITS[0] >> 6) & 7).toBe(1);
    expect(embleme(x0 + 2.5 * EMBLEME.maille, EMBLEME.mot - 2.5 * EMBLEME.maille, EMBLEME.maille)[0]).toBeCloseTo(0.5, 6);
  });
  it('tout tient dans le cadre que le nuanceur teste, et le nuanceur porte les mêmes lettres', () => {
    for (let y = -0.25; y <= 0.25; y += 0.005) for (let x = -0.25; x <= 0.25; x += 0.005) { const a = embleme(x, y, 0.002); if (a[0] + a[1] + a[2] > 0) { expect(Math.abs(x)).toBeLessThan(EMBLEME.large); expect(y).toBeLessThan(EMBLEME.haut); expect(y).toBeGreaterThan(EMBLEME.bas); } }
    expect(EMBLEME_GLSL).toContain(`int[ ${MOT.length} ]( ${BITS.join(', ')} )`); expect(TENUE_GLSL).toContain(EMBLEME_GLSL); expect(TENUE_GLSL.match(/emblemeDos\(/g)!.length).toBe(2);
    // réduit (T1122), il reste entre l'épaule et l'ourlet
    expect(TENUE.reduit).toBeGreaterThan(1); expect(TENUE.dos + EMBLEME.bas / TENUE.reduit).toBeGreaterThan(-0.44); expect(TENUE.dos + EMBLEME.haut / TENUE.reduit).toBeLessThan(0);
    // l'obélisque brodé se détache du haut clair
    const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; expect(lum(TENUE.toile)).toBeGreaterThan(6 * lum(TENUE.brode));
  });
});
