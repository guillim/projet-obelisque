// B1133 : à plusieurs, la même livrée par place sur tous les téléphones et un nom au-dessus des seuls autres humains ; seul, rien ne change.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SessionGp } from '@shared/gp-enligne';
import type { Place } from '@shared/gp-salon';
import { ARRIERE, LIVREES, LOIN, PLEIN, pilotesGp } from '../src/jeu/gp-pilotes';
import { carteGp, MOI } from '../src/jeu/gp-carte';

const SEUL = [0x1230a8, 1, 2, 3, 4, 5, 6, 7];
/** Le téléphone de la place `s`, deux humains (places 0 et 1) et six concurrents automatiques. */
function telephone(s: number): SessionGp {
  const l: Place[] = Array.from({ length: 8 }, (_, i): Place => i < 2 ? [i + 1, ['Ada', 'Zoe'][i], 0, 0] : [-1, '', 0, 0]);
  const x = new SessionGp(() => {}, () => 0); x.ou = 'course'; x.etat = { n: 1, s, k: 'k', l, ia: 0, d: 0 };
  return x;
}
function monde() {
  const scene = new THREE.Group(), textes: string[] = [], peint: number[] = [];
  const p = pilotesGp(scene, t => { textes.push(t); return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true })); }, () => SEUL, (k, t) => { peint[k] = t; });
  const sprites = () => scene.children as THREE.Sprite[];
  return { p, scene, textes, peint, sprites, vus: () => sprites().filter(s => s.visible) };
}
const nom = (s: SessionGp) => (k: number): string => s.etat!.l[s.placeDe(k)][1] || 'IA';
/** Moi à l'origine, cap à l'est ; le pilote local 1 en (x, y), les autres très loin. */
const autos = (x: number, y = 0) => Array.from({ length: 8 }, (_, k) => k === 0 ? { x: 0, y: 0, h: 0 } : k === 1 ? { x, y, h: 0 } : { x: 5000, y: 0, h: 0 });

describe('B1133 : qui court contre qui', () => {
  it('chaque place a la même livrée sur les deux téléphones, huit teintes différentes', () => {
    expect(new Set(LIVREES).size).toBe(8);
    const parPlace = [0, 1].map(s => { const m = monde(), x = telephone(s); m.p.partir(x, nom(x)); const t: number[] = []; for (let k = 0; k < 8; k++) t[x.placeDe(k)] = m.peint[k]; return t; });
    expect(parPlace[0]).toEqual(LIVREES); expect(parPlace[1]).toEqual(LIVREES);
  });
  it('le nom de l\'autre humain seulement, ni le mien ni les automatiques ; seul, les teintes d\'avant et aucun nom', () => {
    for (const [s, autre] of [[0, 'Zoe'], [1, 'Ada']] as const) {
      const m = monde(), x = telephone(s); m.p.partir(x, nom(x));
      expect(m.textes).toEqual([autre]); expect(m.sprites()).toHaveLength(1); expect(m.vus()).toHaveLength(0); expect(m.p.humains.filter(Boolean)).toHaveLength(1);
      m.p.suivre(autos(12)); expect(m.vus()).toHaveLength(1); expect(m.sprites()).toHaveLength(1);
      // seul ensuite (« Encore » hors ligne) : tout est rendu
      m.p.partir(null, () => 'IA'); m.p.suivre(autos(12)); expect(m.peint).toEqual(SEUL); expect(m.sprites()).toHaveLength(0);
    }
  });
  it('caché loin, derrière et sorti de la piste, en fondu : aucun saut aux seuils ; même taille à l\'écran ; oter libère', () => {
    const m = monde(), x = telephone(0); m.p.partir(x, nom(x));
    const vue = (dx: number, dy = 0): number => { m.p.suivre(autos(dx, dy)); const s = m.sprites()[0]; return s.visible ? s.material.opacity : 0; };
    expect(vue(10)).toBe(1); expect(vue(0, 3)).toBe(1); expect(vue(LOIN + 1)).toBe(0); expect(vue(ARRIERE - 4)).toBe(0);
    for (const s of [PLEIN, LOIN, ARRIERE, ARRIERE - 3]) expect(Math.abs(vue(s + 0.2) - vue(s - 0.2)), `seuil ${s}`).toBeLessThan(0.15);
    // hauteur à l'écran ∝ échelle / profondeur (7 m de ma voiture à la caméra)
    vue(20); const a = m.sprites()[0].scale.y / 27; vue(60); expect(m.sprites()[0].scale.y / 67).toBeCloseTo(a, 6);
    x['d'][1].hors = true; expect(vue(10)).toBe(0); x['d'][1].hors = false; expect(vue(10)).toBe(1);
    m.p.oter(); expect(m.sprites()).toHaveLength(0);
  });
  it('carte : à plusieurs, les livrées, mon point et les humains cerclés de blanc ; seul, comme avant', () => {
    const points: string[] = []; let fill = '';
    const g = new Proxy({}, { get: (_, c) => c === 'fill' ? () => points.push(fill) : () => {}, set: (_, c, v) => { if (c === 'fillStyle') fill = v; return true; } });
    const toile = () => ({ width: 0, height: 0, getContext: () => g }) as unknown as HTMLCanvasElement;
    const carte = carteGp(toile(), SEUL.slice(1), toile);
    // par voiture, du pilote 7 à moi : le cercle puis le point
    const dessine = () => { points.length = 0; carte.suivre(autos(12)); return { cercles: points.filter((_, i) => i % 2 === 0).reverse(), teintes: points.filter((_, i) => i % 2).reverse() }; };
    const avant = dessine(); expect(avant.teintes[0]).toBe(MOI); expect(avant.cercles).toEqual(['#ffffff', ...Array(7).fill('#000000')]);
    carte.peindre(LIVREES, [false, true]); const course = dessine();
    expect(course.teintes[0]).toBe('#d8202a'); expect(course.teintes[2]).toBe('#f2f2f2'); expect(course.cercles.slice(0, 3)).toEqual(['#ffffff', '#ffffff', '#000000']);
    carte.peindre(null); expect(dessine()).toEqual(avant);
  });
});
