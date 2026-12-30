// T295 — l'air de jour : voile proche et dirigé, ciel raccordé au voile, feuillage moins uniforme.
// Sans navigateur : les vrais blocs de Three.js, les vraies bascules de monde, les vraies lumières du feuillage.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import nuitSrc from '../src/decor/nuit.ts?raw';

const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { AIR, AIR_PARS, AIR_SOLEIL, couleurAir, lobeAir, poserAir, versToile, voileAir } = await import('../src/decor/air');
const { NUAGE_U, NUAGES } = await import('../src/decor/nuages');
const { OMBRE_FONCE_JOUR, SH, SOL_FONCE, SOL_FONCE2, SOL_SOLEIL, SOL_SOLEIL_DU_JOUR, SOL_VECU, solVecu, srgb, tons } = await import('../src/soleil');
const { TACHE_PAVE, TACHE_SOL } = await import('../src/contact');
const { eclairer, NUIT } = await import('../src/decor/nuit');
const { NOEL } = await import('../src/decor/noel');
const { eclairerFeuillage, LUM } = await import('../src/decor/feuillage');

const BLOCS = ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment'] as const;
const copie = (): Record<string, string> => Object.fromEntries(BLOCS.map(k => [k, (THREE.ShaderChunk as unknown as Record<string, string>)[k]]));
const lin = (v: number): number => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** Le brouillard d'avant T295 : celui de la scène (120 à 1100 m), en marche lissée. */
const avant = (d: number): number => { const t = Math.min(1, Math.max(0, (d - 120) / 980)); return t * t * (3 - 2 * t); };

describe('T295 : le voile dans les blocs de Three.js', () => {
  it('les quatre blocs sont remplacés une fois, et une montée de version qui les change arrête le chargement', () => {
    const b = copie(), nu = copie(); poserAir(b);
    for (const k of BLOCS) { expect(b[k]).not.toBe(nu[k]); expect(b[k]).toMatch(/vAir|airVoile/); }
    const une = { ...b }; poserAir(b); expect(b).toEqual(une);
    for (const k of BLOCS) { const c = copie(); c[k] = c[k].replace('vFogDepth', 'vProfondeur').replace('fogFar', 'fogLoin'); expect(() => poserAir(c)).toThrow(/a changé/); }
  });
  it('la nuit et Noël gardent le brouillard d\'avant : marche lissée et couleur unie dès que fogNear est positif', () => {
    const b = copie(); poserAir(b);
    expect(AIR_PARS).toContain('return smoothstep( fogNear, fogFar, vFogDepth );');
    expect(AIR_PARS).toContain('if ( fogNear >= 0.0 ) return fogColor;');
    expect(b.fog_fragment).toContain('mix( gl_FragColor.rgb, airCouleur(), airVoile() )');
    // ni exponentielle ni lecture de texture dans les fonctions du voile
    expect(AIR_PARS).not.toMatch(/exp\(|pow\(|texture/);
    expect(NUIT.pres).toBeGreaterThan(0); expect(NOEL.pres).toBeGreaterThan(0);
  });
  it('les vraies bascules : le jour a un début négatif, la nuit et Noël leurs valeurs positives, le jour revient', () => {
    const scene = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer, fog = scene.fog = new THREE.Fog(0xffffff, -AIR.debut, AIR.moitie ** 2);
    scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
    // passe 2 (B622) : hors du jour, le sol sans gain, le relevé de l'ombre et la teinte de tache d'avant, au flottant près
    const avantSol = () => { expect(SOL_FONCE.value).toEqual([0.62, 0.52, 0.34, 2]); expect(SOL_FONCE2.value).toEqual([0, 0, 0]); expect(TACHE_PAVE.value).toEqual([1.127, 1.149, 1.226]); };
    eclairer(scene, rendu, NUIT); expect(fog.near).toBe(NUIT.pres); expect(fog.far).toBe(NUIT.loin); expect(SOL_SOLEIL.value).toEqual([1, 1, 1]); avantSol(); expect(SOL_VECU.value[1]).toBeGreaterThan(0); expect(NUAGE_U.uNuage.value[3]).toBe(0);
    eclairer(scene, rendu, NOEL); expect(fog.near).toBe(NOEL.pres); expect(fog.far).toBe(NOEL.loin); avantSol(); expect(SOL_VECU.value).toEqual([1, 0]); expect(NUAGE_U.uNuage.value[3]).toBe(0);
    eclairer(scene, rendu, null); expect(fog.near).toBe(-AIR.debut); expect(fog.far).toBe(AIR.moitie ** 2); expect(SOL_SOLEIL.value).toEqual(SOL_SOLEIL_DU_JOUR);
    expect(SOL_VECU.value).toEqual(solVecu('jour')); expect(NUAGE_U.uNuage.value[3]).toBeCloseTo(NUAGES.force, 6); expect(SOL_FONCE.value).toEqual([...OMBRE_FONCE_JOUR.gain, 1 / OMBRE_FONCE_JOUR.seuil]); expect(SOL_FONCE2.value).toEqual(OMBRE_FONCE_JOUR.carre);
    expect(TACHE_PAVE.value).toEqual(TACHE_SOL.paveJour);
  });
  it('le feuillage : le facteur du jour n\'est ni dans les valeurs de Noël ni dans celles de la nuit', () => {
    const un = new THREE.Color(1, 1, 1), lu = () => (['soleil', 'ciel', 'sol'] as const).map(k => LUM[k].value.toArray());
    const depart = lu(); eclairerFeuillage(un, un, un, false, true); const jour = lu(); jour.forEach((c, q) => c.forEach((v, i) => expect(v).toBeCloseTo(depart[q][i], 12)));
    eclairerFeuillage(un, un, un, false); const noel = lu(); eclairerFeuillage(un, un, un, true); const nuit = lu();
    (['soleil', 'ciel', 'sol'] as const).forEach((k, q) => { for (let i = 0; i < 3; i++) expect(jour[q][i] / noel[q][i]).toBeCloseTo(AIR.feuillage[k][i], 5); });
    // au soleil plus olive (le bleu monte plus que le vert), à l'ombre plus froid et plus sombre (le rouge baisse)
    expect(AIR.feuillage.soleil[2]).toBeGreaterThan(AIR.feuillage.soleil[1] * 1.3); expect(AIR.feuillage.ciel[0]).toBeLessThan(0.95); expect(AIR.feuillage.ciel[2]).toBeGreaterThan(AIR.feuillage.ciel[0] * 1.9);   // T1124 : le dessous des couronnes est plus sombre, toujours froid
    expect(nuit[0][2] / noel[0][2]).toBeCloseTo(1.5, 5);
    expect(nuitSrc).toContain('L === NUIT, L === null);');
    eclairerFeuillage(un, un, un, false, true);
  });
  it('aucun matériau n\'écrit plus son brouillard sans passer par l\'air', () => {
    const noms = Object.keys(SOURCES); expect(noms.length).toBeGreaterThan(150); expect(noms).toContain('../src/lointain.ts');
    expect(noms.filter(n => !n.endsWith('/air.ts') && /smoothstep\(\s*fogNear|,\s*fogColor\s*,/.test(SOURCES[n]))).toEqual([]);
    expect(SOURCES['../src/lointain.ts']).toContain('max(airVoile(), '); expect(SOURCES['../src/decor/arbres-loin.ts']).toContain('max( airVoile(), vBrume )');
  });
});

describe('T295 : trois plans, deux teintes', () => {
  it('passe 2 : rien dans les 60 premiers mètres, 3 à 13 % sur les palais (150 à 250 m), le lointain au-delà de 400 m', () => {
    const a = [60, 150, 400].map(avant);
    expect(a[1] - a[0]).toBeLessThan(0.01);
    // les noirs proches ne grisent pas : nul jusqu'au début, moins d'un demi-niveau du voile à 60 m (0,13 % de 227)
    expect(voileAir(3)).toBe(0); expect(voileAir(AIR.debut)).toBe(0); expect(voileAir(60)).toBeLessThan(0.0015);
    // le relief des palais : la première passe posait 19 % à 150 m et 30 % à 250 m
    expect(voileAir(150)).toBeGreaterThan(0.03); expect(voileAir(150)).toBeLessThan(0.05); expect(voileAir(200)).toBeGreaterThan(0.06); expect(voileAir(250)).toBeLessThan(0.13);
    // les plans lointains restent séparés ; jamais plein : la ville lointaine garde du corps, son propre voile (`BRUME_LOIN`) fait le reste
    expect(voileAir(400)).toBeGreaterThan(0.27); expect(voileAir(600)).toBeGreaterThan(0.45); expect(voileAir(1200)).toBeLessThan(0.85);
    for (let d = 0; d < 1500; d += 0.2) { const p = voileAir(d + 0.2) - voileAir(d); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThan(0.0003); }
  });
  // T1090 : `fogFar` est réduit dans l'azimut du soleil (`AIR.soleil` × le lobe) ; dos au soleil et de côté, la formule de T295 telle quelle
  it('le GLSL est la jumelle de `voileAir` : le carré de la distance sur ce carré plus `fogFar`, que la scène pose au carré de la demi-distance', () => {
    expect(AIR_PARS).toContain('float x = max( vFogDepth + fogNear, 0.0 ); x *= x; float a = max( vAir.x, 0.0 ); return x / ( x + fogFar * ( 1.0 - 0.8800 * a * a / ( dot( vAir.xy, vAir.xy ) + 1e-4 ) ) );');
    expect(SOURCES['../src/decor/ciel.ts']).toContain('new THREE.Fog(HAZE, -AIR.debut, AIR.moitie * AIR.moitie)');
    const glsl = (d: number) => { const f = Math.fround; let x = f(Math.max(f(d - AIR.debut), 0)); x = f(x * x); return f(x / f(x + f(AIR.moitie * AIR.moitie))); };
    for (const d of [10, 60, 150, 250, 400, 900]) expect(Math.abs(glsl(d) - voileAir(d))).toBeLessThan(1e-6);
  });
  it('passe 2 : plus de cumulus peints, ni sur le ciel peint ni sur le ciel photo (lus comme des boudins ; la photo garde ses propres nuages)', () => {
    expect(SOURCES['../src/decor/ciel.ts']).not.toMatch(/cumulusSurToile|CUMULUS/); expect(SOURCES['../src/decor/ciel-photo.ts']).not.toMatch(/cumulus/i);
  });
  it('chaud et clair vers le soleil, bleu à l\'opposé, rien derrière', () => {
    const clair = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(couleurAir(1)).toEqual([...AIR.chaud]); expect(couleurAir(-1)).toEqual([...AIR.froid]); expect(couleurAir(0)).toEqual([...AIR.froid]);
    expect(clair(AIR.chaud)).toBeGreaterThan(clair(AIR.froid) + 10);
    expect(AIR.chaud[0] - AIR.chaud[2]).toBeGreaterThan(25); expect(AIR.froid[2] - AIR.froid[0]).toBeGreaterThan(25);
    expect(lobeAir(Math.cos(Math.PI / 4))).toBeCloseTo(0.5, 6);
    // le shader lit le même lobe : a² / (a² + b²) est le carré du cosinus
    expect(AIR_PARS).toContain('a * a / ( dot( vAir.xy, vAir.xy ) + 1e-4 )');
    // même azimut que le soleil des ombres
    expect(AIR_SOLEIL[0] / AIR_SOLEIL[1]).toBeCloseTo(-SH.dx / SH.dy, 6); expect(Math.hypot(...AIR_SOLEIL)).toBeCloseTo(1, 6);
  });
  it('la toile du ciel rend à l\'écran la couleur demandée, à un niveau près', () => {
    const rendu = (e: readonly number[]) => tons(versToile(e).map(lin)).map(v => srgb(v) * 255);
    for (const e of [AIR.froid, AIR.chaud, [142, 160, 194]]) rendu(e).forEach((v, i) => expect(Math.abs(v - e[i])).toBeLessThan(1.6));
    // sans l'inverse, la toile peinte de la couleur du voile sortait plus claire que lui de la fonction de tons : un liseré sur l'horizon
    const brut = tons(AIR.froid.map(lin)).map(v => srgb(v) * 255); expect(Math.max(...brut.map((v, i) => Math.abs(v - AIR.froid[i])))).toBeGreaterThan(4);
    // le blanc que la toile peut rendre : la bande chaude doit rester dessous
    const blanc = tons([1, 1, 1]).map(v => srgb(v) * 255); AIR.chaud.forEach((v, i) => expect(v).toBeLessThan(blanc[i]));
  });
});
