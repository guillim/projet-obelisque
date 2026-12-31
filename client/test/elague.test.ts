// T456 : ce que le chargement donne à compiler. (1) L'élagage des textes de Three.js (src/elague.ts) ne change pas une lettre du code qui
// reste après le préprocesseur. (2) Le jeu réel, chargé sans navigateur (faux-page.ts), ne se sert de rien de ce qui est retiré, et le
// nombre et la taille des programmes du chargement ne regonflent pas.
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { preparer } from './nuanceurs';

const blocs = THREE.ShaderChunk as unknown as Record<string, string>, AVANT = { ...blocs };
let E: typeof import('../src/elague'), taille = 0;
const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T456_MESURE;
beforeAll(async () => {
  E = await import('../src/elague');
  const M = await import('../src/jeu/monde'), D = await import('../src/decor/devant');
  await import('../src/jeu/crochets'); M.world.hater(); PROGRAMMES.length = 0;
  // les deux demandes de jeu/boucle.ts, sur une carte neuve pour que chaque programme soit écrit
  const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); r.shadowMap.enabled = M.renderer.shadowMap.enabled; r.shadowMap.type = M.renderer.shadowMap.type; r.toneMapping = M.renderer.toneMapping;
  D.inscrire(M.scene); D.avecTrame(true, () => { r.compile(M.scene, M.camera); }); r.compile(M.scene, M.camera);
  taille = PROGRAMMES.reduce((s, p) => s + p.vs.length + p.fs.length, 0);
}, 120000);

// mesuré le 26 déc. : 122 programmes, 3,96 M de caractères (130 et 9,85 M avant T456, même compte)
// T1230 : trois de plus pour les têtes sculptées (tête, la même en fondu, brins), quel que soit le nombre de visages ; 127 accordé par le propriétaire le 31 décembre 2026, pas un de plus sans lui
const PLAFOND = { programmes: 127, caracteres: 4_300_000 };

const vivant = (s: string) => preparer(s).code.replace(/\s+/g, ' ').trim();
describe('T456 : textes de Three.js élagués', () => {
  it('même code après le préprocesseur, pour 60 jeux de définitions tirés au hasard et chaque bloc', () => {
    // le nombre de lumières est écrit dans le texte par Three.js : zéro pour celles que la scène n'a pas
    const nombres = [...E.ZERO].map(n => `#define ${n} 0`).join('\n') + '\n#define NUM_DIR_LIGHTS 1\n#define NUM_DIR_LIGHT_SHADOWS 1\n#define NUM_HEMI_LIGHTS 1\n';
    const mots = [...new Set(Object.values(AVANT).flatMap(s => [...s.matchAll(/#\s*(?:if|ifdef|ifndef|elif)\s+(.*)/g)].flatMap(m => m[1].match(/\b[A-Z][A-Z0-9_]+\b/g) ?? [])))].filter(m => !E.JAMAIS.has(m) && !m.startsWith('NUM_') && !m.startsWith('UNION_'));
    expect(mots.length).toBeGreaterThan(30);
    let a = 7; const alea = () => (a = (a * 48271) % 2147483647) / 2147483647; let compares = 0, plusCourts = 0;
    for (const [nom, s] of Object.entries(AVANT)) {
      const apres = E.elaguer(s); if (apres === s) continue; plusCourts++; expect(apres.length).toBeLessThan(s.length);
      for (let k = 0; k < 60; k++) {
        const tete = nombres + mots.filter(() => alea() < 0.5).map(m => `#define ${m} 1`).join('\n') + '\n';
        if (vivant(tete + apres) !== vivant(tete + s)) throw new Error(`${nom} : le code vivant a changé`); compares++;
      }
    }
    expect(plusCourts).toBeGreaterThan(25); expect(compares).toBe(plusCourts * 60);
  });
  it('conditions : dites seulement quand les mots connus suffisent ; chaînes `elif` recousues', () => {
    expect(E.valeur('defined( USE_SHEEN )')).toBe(0); expect(E.valeur('! defined ( USE_SHEEN )')).toBe(1); expect(E.valeur('defined( USE_MAP )')).toBe(null);
    expect(E.valeur('defined( USE_MAP ) && NUM_SPOT_LIGHTS > 0')).toBe(0); expect(E.valeur('defined( USE_MAP ) || defined( USE_SHEEN )')).toBe(null);
    expect(E.valeur('( NUM_SPOT_LIGHTS == 0 ) || INCONNU')).toBe(1); expect(E.valeur('NUM_DIR_LIGHTS > 0')).toBe(null); expect(E.valeur('A + 1 > 0')).toBe(null);
    expect(E.elaguer('#ifdef USE_SHEEN\na\n#elif defined( X )\nb\n#else\nc\n#endif')).toBe('#if defined( X )\nb\n#else\nc\n#endif');
    expect(E.elaguer('#ifdef X\na\n#elif ! defined( USE_SHEEN )\nb\n#else\nc\n#endif')).toBe('#ifdef X\na\n#else\nb\n#endif');
    expect(E.elaguer('#ifndef USE_SHEEN\na\n#ifdef Y\nb\n#endif\n#else\nc\n#endif\nd')).toBe('a\n#ifdef Y\nb\n#endif\nd');
    expect(E.sansInutiles('float max3( const in vec3 v ) { if ( v.x > 0.0 ) { return 1.0; } return 0.0; }\nfloat b;')).toBe('\nfloat b;');
  });
  it('le jeu ne définit, n’éclaire et n’appelle rien de ce qui est retiré', async () => {
    const { scene } = await import('../src/jeu/monde'), genres = new Set<string>();
    scene.traverse(o => { if ((o as THREE.Light).isLight) genres.add(o.type); });
    expect([...genres].sort()).toEqual(['DirectionalLight', 'HemisphereLight']);
    const definis = new Set<string>(), appels = new RegExp(`\\b(?:${E.INUTILES.join('|')})\\s*\\(`), appelants: string[] = [];
    for (const p of PROGRAMMES) for (const s of [p.vs, p.fs]) {
      const { code, defines } = preparer(s); for (const d of defines.keys()) if (E.JAMAIS.has(d)) definis.add(d);
      const m = appels.exec(code); if (m) appelants.push(m[0] + ' ' + (/#define SHADER_NAME (\S*)/.exec(s)?.[1] ?? ''));
    }
    expect([...definis]).toEqual([]); expect(appelants).toEqual([]);
  });
});

describe('T456 : les programmes du chargement ne regonflent pas', () => {
  // Au-dessus : un programme par matériau et par sorte de maillage (avec, sans instances ; avec, sans teinte d'instance), deux si le décor
  // peut cacher le joueur. Avant de relever un plafond, chercher à partager un matériau ou une sorte de maillage (docs/domaines/performance.md).
  it('nombre et taille', () => {
    if (MESURE) console.log(PROGRAMMES.length, 'programmes', taille, 'caractères');
    expect(PROGRAMMES.length).toBeGreaterThan(90);
    expect(PROGRAMMES.length).toBeLessThanOrEqual(PLAFOND.programmes);
    expect(taille).toBeLessThan(PLAFOND.caracteres);
  });
  it('un matériau qui s’efface par instance, ou tout entier sous le sol, n’a pas de variante tramée', () => {
    const trames = PROGRAMMES.filter(p => p.fs.includes('uDevantE'));
    expect(trames.length).toBeGreaterThan(20);
    expect(trames.filter(p => p.fs.includes('vEfface'))).toEqual([]);
    // chaque variante tramée a son ordinaire, et inversement ce qui en a deux ne diffère que par la trame
    expect(trames.filter(p => /#define NUAGE_PLAT/.test(p.fs))).toEqual([]);
  });
});
