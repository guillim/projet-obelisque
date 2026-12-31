// T495 : la fin du jardin et le Louvre vus de la place. Ce qui est à l'est de x = 600 est dans `louvre-loin` et `louvre-massifs`, que les
// lieux de l'est pourront remplacer ; la perspective suit le relevé (docs/details-louvre*.md) et la rue de Rivoli aussi.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
const ctx2d = (): object => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
const G = globalThis as unknown as { document?: unknown; location?: unknown };
G.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const { buildLointain, CARTES_MASSIFS, JARDIN_ZONE, LOUVRE_PRES, MASSIFS_LOUVRE, RIVOLI } = await import('../src/lointain');
const { suitesDe } = await import('../src/decor/fenetre');
const { ARC, PYRAMIDE } = await import('../src/decor/louvre-loin');
const { bornesMassifs, CADRES_MASSIF, CARTE_N } = await import('../src/decor/arbres-loin');
const avant = G.location; G.location = { search: '' };
const scene = new THREE.Scene(); buildLointain(scene, { dx: 0.8, dy: 0.3, k: 1.2 }, 0xc4d4e4, -182.12, -337.94); G.location = avant;
const maille = (n: string) => scene.getObjectByName(n) as THREE.Mesh;
/** Sommets [x, y, hauteur] (simulation) d'un maillage. */
const sommets = (n: string): number[][] => { const P = maille(n).geometry.attributes.position.array, out: number[][] = []; for (let i = 0; i < P.length; i += 3) out.push([P[i], -P[i + 2], P[i + 1]]); return out; };
const louvre = sommets('louvre-loin'), ville = sommets('lointain-ville'), rue = sommets('rivoli-loin');
/** Hauteur du premier obstacle au-dessus du point (x, y), à la verticale. */
const rayon = new THREE.Raycaster();
/** Triangles que `lieux-loin` envoie depuis (x, y) vers (dx, dy), par pièce : jardin, Louvre, Rivoli, quai, Champs (reconnues à leurs sommets). */
function envoyes(x: number, h: number, y: number, dx: number, dy: number): number[] {
  const m = maille('lieux-loin'), g = m.geometry, vide = null as never, cam = new THREE.PerspectiveCamera(60, 2, 0.5, 1600); cam.position.set(x, h, -y); cam.lookAt(x + dx, h, -(y + dy)); cam.updateMatrixWorld();
  const fins: number[] = []; for (const n of ['tuileries-loin', 'louvre-loin', 'rivoli-loin', 'quai-loin', 'champs-loin']) fins.push((fins[fins.length - 1] ?? 0) + maille(n).geometry.attributes.position.count);
  (scene.onBeforeRender as (...a: unknown[]) => void)(null, scene, cam); m.onBeforeRender(vide, scene, cam, g, m.material as THREE.Material, vide);
  const r = [0, 0, 0, 0, 0]; for (const [d, n] of suitesDe(m)) for (let i = d; i < d + n; i += 3) r[fins.findIndex(f => g.index!.getX(i) < f)]++;
  g.setDrawRange(0, g.index!.count); return r;
}
/** Ce que `rayon` touche : ces maillages n'ont plus de couche (ville-lieux.ts), Three.js ne les sonderait pas. */
const touches = (m: THREE.Mesh) => { const l: THREE.Intersection[] = []; m.raycast(rayon, l); return l.sort((a, b) => a.distance - b.distance); };
const haut = (x: number, y: number): number => { rayon.set(new THREE.Vector3(x, 200, -y), new THREE.Vector3(0, -1, 0)); return touches(maille('louvre-loin'))[0]?.point.y ?? -1; };

describe('T495 : la perspective du Louvre', () => {
  it('tout ce qui est à l\'est de x = 600, entre le quai et la rue de Rivoli, a quitté la ville lointaine', () => {
    expect(ville.filter(([x, y]) => x > JARDIN_ZONE + 1 && y > -155 && y < RIVOLI.grille - 1)).toEqual([]);
    expect(Math.min(...louvre.map(v => v[0]))).toBeGreaterThanOrEqual(JARDIN_ZONE - 0.7);
    // même matériau que la ville : aucun programme de plus ; écarté par le champ
    expect(maille('louvre-loin').material).toBe(maille('lointain-ville').material); expect(maille('louvre-loin').frustumCulled).toBe(true);
    const est = (l: number[]) => { let n = 0; for (let k = 0; k < l.length; k += CARTE_N) if (l[k] > JARDIN_ZONE + 1 && Math.abs(l[k + 1]) < 160) n++; return n; };
    expect(est(CARTES_MASSIFS)).toBe(0); expect(est(MASSIFS_LOUVRE)).toBe(MASSIFS_LOUVRE.length / CARTE_N);
  });
  it('arc percé, pyramide, dôme de l\'Horloge et pavillons d\'angle à leur place et à leur hauteur', () => {
    expect(haut(PYRAMIDE.x, PYRAMIDE.y)).toBeCloseTo(PYRAMIDE.h, 1); expect(haut(1323.7, 35.1)).toBeCloseTo(43.5, 1);
    for (const y of [160, -158]) expect(haut(839, y)).toBeGreaterThan(30);
    const arc = louvre.filter(([x, y, h]) => Math.abs(x - ARC.x) < 8 && Math.abs(y - ARC.y) < 12 && h > 1); expect(Math.max(...arc.map(v => v[2]))).toBeCloseTo(ARC.haut, 1);
    // de l'ouest, à hauteur d'homme, le regard passe par les trois baies et bute sur les piles
    const passe = (y: number) => { rayon.set(new THREE.Vector3(930, 2.5, -y), new THREE.Vector3(1, 0, 0)); const d = touches(maille('louvre-loin'))[0]?.distance ?? Infinity; return d > 50; };
    for (const y of [-4.6, 1, 6.6]) expect([y, passe(y)]).toEqual([y, true]); for (const y of [-7.3, -2.1, 4.1, 9]) expect([y, passe(y)]).toEqual([y, false]);
  });
  it('de la place, les baies et les plates-bandes ne sont pas dessinées ; la bascule a une marge', () => {
    const lu = (x: number) => envoyes(x, 1.7, 0, 1, 0)[1];
    const tout = maille('louvre-loin').geometry.index!.count / 3; expect(lu(585)).toBeGreaterThan(tout * 0.6); expect(lu(100)).toBeLessThan(tout * 0.45); expect(lu(100)).toBeGreaterThan(1000);
    for (const s of [LOUVRE_PRES.x, LOUVRE_PRES.x - LOUVRE_PRES.marge]) for (const de of [100, 585]) { lu(de); let e = lu(s) > tout / 2, n = 0; for (let k = 0; k < 20; k++) { const v = lu(s + (k % 2 ? 0.2 : -0.2)) > tout / 2; if (v !== e) n++; e = v; } expect(n, `${s} m depuis ${de}`).toBeLessThanOrEqual(1); }
    lu(585);
  });
  it('la rue de Rivoli suit le relevé : façades au nu des arcades (T502), chaussée autour de l\'axe d\'OpenStreetMap (185)', () => {
    const murs = rue.filter(([x, y, h]) => x > 140 && x < 1000 && y > 150 && y < 250 && h > 15 && h < 18.5); const front = murs.map(([x, y]) => y - (187.89 - (x - 584.2) * 0.00527)).filter(d => d < 40);
    expect(front.length).toBeGreaterThan(20); expect(Math.max(...front.map(Math.abs))).toBeLessThan(0.1);
    expect(RIVOLI.sud).toBeLessThan(181.4); expect(RIVOLI.nord).toBeGreaterThan(185);
    // le sol va sans trou du jardin aux façades : un rayon tombé entre les deux touche toujours la ville
    for (const x of [130, 300, 590, 700, 950]) for (let y = x < JARDIN_ZONE ? 158.5 : RIVOLI.grille + 0.5; y < 188; y += 1.5) { rayon.set(new THREE.Vector3(x, 60, -y), new THREE.Vector3(0, -1, 0)); expect([x, y, touches(maille('rivoli-loin')).length > 0]).toEqual([x, y, true]); }
  });
  it('la rue de Rivoli n\'est dessinée que dans le champ : pas dos à elle, entière de l\'angle de la place (T502)', () => {
    const vers = (...a: [number, number, number, number]) => envoyes(a[0], 2.9, a[1], a[2], a[3])[2];
    expect(vers(52, 162, 0, -1)).toBe(0); expect(vers(60, 165, 1, 0.1)).toBeGreaterThan(300);
  });
  it('les cinq pièces que des lieux remplacent partent en un appel ; un lieu qui en remplace une ne retire qu\'elle, sans rien enjamber', () => {
    const noms = ['tuileries-loin', 'louvre-loin', 'rivoli-loin', 'quai-loin', 'champs-loin'], vue = () => { const e = envoyes(-60, 2.9, 0, 1, 0), o = envoyes(60, 2.9, 0, -1, 0); return [...e.slice(0, 4), o[4]]; }, avant = vue(); for (const n of avant) expect(n).toBeGreaterThan(20);
    noms.forEach((nom, k) => { const o = maille(nom); expect(o.layers.mask, `${nom} n'est pas dessinée à part`).toBe(0);
      for (const [cacher, rendre] of [[() => { o.visible = false; }, () => { o.visible = true; }], [() => { o.userData.zc = 4; o.layers.set(31); }, () => { o.userData.zc = 0; o.layers.set(0); }]]) {
        cacher(); const v = vue(); expect(v[k], nom).toBe(0); v.forEach((n, q) => { if (q !== k) expect(n, `${noms[q]} sans ${nom}`).toBeGreaterThanOrEqual(avant[q] * 0.7); }); rendre(); expect(vue()).toEqual(avant); expect(o.layers.mask).toBe(0); } });
  });
  it('les bornes des images d\'arbres contiennent chaque image entière (le drapeau des matrices fausse celles de Three.js)', () => {
    const b = bornesMassifs(MASSIFS_LOUVRE), large = Math.max(...CADRES_MASSIF.flatMap(c => c.filter((_v, i) => i % 2 === 0).map(Math.abs))), cime = Math.max(...CADRES_MASSIF.flatMap(c => c.filter((_v, i) => i % 2 === 1)));
    for (let k = 0; k < MASSIFS_LOUVRE.length; k += CARTE_N) { const [x, y, hs, hx] = MASSIFS_LOUVRE.slice(k, k + 4); expect(b.containsPoint(new THREE.Vector3(x - large * hx, 0, -y - large * hx)) && b.containsPoint(new THREE.Vector3(x + large * hx, cime * hs, -y + large * hx))).toBe(true); }
    expect(b.min.x).toBeGreaterThan(JARDIN_ZONE - 20);
  });
});
