// T1465 : l'arc-en-ciel est réservé à la Playa, et chaque jeu a sa couleur et sa fonte sur l'écran de titre du passage (#passage).
// La cascade est lue dans la vraie page, les classes et les titres dans le vrai jeu/passage.ts, les lueurs sur les vrais maillages.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import page from '../index.html?raw';
import source from '../src/jeu/passage.ts?raw';
import { JEU } from '../src/jeu/textes';

// la feuille des records est peinte sur une toile : sans navigateur, un objet vide
vi.mock('../src/decor/feuille-records', () => ({ creerFeuille: () => new THREE.Object3D() }));
const { cabines } = await import('../src/decor/cabines');

const corps = (nom: string) => source.match(new RegExp(`const ${nom}: [^=]+= \\{(.*)\\};`))![1];
const CARTES = Object.fromEntries([...corps('CARTES').matchAll(/(\w+): '(\w+)'/g)].map(m => [m[1], m[2]]));
const MONDES = [...source.match(/type Monde = (.*);/)![1].matchAll(/'(\w+)'/g)].map(m => m[1]);
const JEUX = MONDES.filter(m => m !== 'jour');

type Regle = Record<string, string>;
/** Les déclarations des règles dont le sélecteur est exactement celui-ci, dans l'ordre de la page. */
function regle(...selecteurs: string[]): Regle {
  const o: Regle = {};
  for (const sel of selecteurs) for (const l of page.split('\n')) if (l.startsWith(`${sel}{`)) {
    for (const d of l.slice(sel.length + 1, l.indexOf('}')).split(/;/)) { const k = d.indexOf(':'); if (k > 0) o[d.slice(0, k)] = d.slice(k + 1); }
  }
  return o;
}
const titre = (c: string) => regle('#passage b', `#passage.${c} b`), sousTitre = (c: string) => regle('#passage span', `#passage.${c} span`);
const fonte = (c: string) => (titre(c)['font-family'] ?? regle('#passage', `#passage.${c}`)['font-family']).split(',').map(f => f.trim().replace(/"/g, ''));
const hex = (s: string) => [...s.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => new THREE.Color(`#${m[1]}`));
/** Les teintes peintes dans les lettres : le dégradé s'il y en a un, sinon la couleur. */
const teintes = (c: string) => { const t = titre(c); return hex(t.background ?? t.color ?? regle('#passage').color); };
/** Arc-en-ciel : des teintes vives dans au moins quatre sixièmes du cercle. */
function arc(cs: THREE.Color[]): boolean {
  const h = { h: 0, s: 0, l: 0 }, six = new Set<number>();
  for (const c of cs) { c.getHSL(h, THREE.SRGBColorSpace); if (h.s > 0.35 && h.l < 0.9) six.add(Math.round(h.h * 6) % 6); }
  return six.size >= 4;
}
const moyenne = (cs: THREE.Color[]) => cs.reduce((a, c) => a.add(c), new THREE.Color(0)).multiplyScalar(1 / cs.length).convertLinearToSRGB();

describe('T1465 : les titres des jeux', () => {
  it('chaque monde a sa classe, à lui seul', () => {
    expect(JEUX).toEqual(['nuit', 'noel', 'gp', 'pigeon', 'assaut']);
    expect(Object.keys(CARTES).sort()).toEqual([...MONDES].sort());
    expect(new Set(Object.values(CARTES)).size).toBe(MONDES.length);
    expect(source).toContain('for (const m in CARTES) ecran.classList.toggle(CARTES[m as Monde], m === but);');
  });
  it('l\'arc-en-ciel n\'est qu\'à la Playa, et la règle commune est neutre', () => {
    expect(MONDES.filter(m => arc(teintes(CARTES[m])))).toEqual(['nuit']);
    const commun = regle('#passage b'); expect([commun.background, commun.color]).toEqual([undefined, undefined]);
    expect(regle('#passage').color).toBe('#fff');
    for (const m of MONDES) if (m !== 'nuit') for (const sel of ['', ' span', '::before']) expect(arc(hex(regle(`#passage.${CARTES[m]}${sel}`).background ?? '')), m + sel).toBe(false);
  });
  it('deux jeux n\'ont ni la même couleur ni la même fonte, du premier choix au dernier repli', () => {
    for (const m of JEUX) expect(Object.keys(regle(`#passage.${CARTES[m]} b`)).some(k => k === 'color' || k === 'background'), m).toBe(true);
    for (const [i, a] of JEUX.entries()) for (const b of JEUX.slice(i + 1)) {
      const A = moyenne(teintes(CARTES[a])), B = moyenne(teintes(CARTES[b])), FA = fonte(CARTES[a]), FB = fonte(CARTES[b]);
      expect(Math.hypot(A.r - B.r, A.g - B.g, A.b - B.b), `${a} et ${b} : couleur`).toBeGreaterThan(0.15);
      expect(FA.filter(f => FB.includes(f) && f !== 'sans-serif'), `${a} et ${b} : fonte`).toEqual([]);
    }
    for (const m of JEUX) expect(fonte(CARTES[m])[0], m).not.toBe('inherit');
  });
  it('aucune fonte à télécharger', () => { expect(page).not.toMatch(/@font-face|fonts\.g/); });
  it('titres et sous-titres tiennent sur une ligne en 844 × 390 et 667 × 375, encoches comprises', () => {
    // chasse moyenne d'un texte en capitales, en em. Les fontes d'iOS ne sont pas ici : majorée d'après des fontes libres grasses mesurées sur ces
    // titres (sans empattement 0,59 à 0,67 ; à empattements larges 0,76 ; chasse fixe 0,60)
    const CHASSE: Record<string, number> = { nuit: 0.74, noel: 0.76, gp: 0.68, pigeon: 0.7, assaut: 0.62 };
    const px = (s: string, w: number) => { const [a, b, c] = s.match(/clamp\((.*)px,(.*)vw,(.*)px\)/)!.slice(1).map(Number); return Math.max(a, Math.min(c, b * w / 100)); };
    const TITRES = Object.fromEntries([...corps('TITRES').matchAll(/(\w+): \['([^']+)', (?:'([^']+)'|texte\('(\w+)'\))\]/g)].map(m => [m[1], { t: m[2], s: m[3] ? [m[3]] : Object.values((JEU as Record<string, Record<string, string>>)[m[4]]) }]));
    expect(Object.keys(TITRES)).toEqual(JEUX);
    for (const m of JEUX) for (const [w, encoche] of [[844, 47], [667, 0]]) {
      const place = w - 2 * encoche - 24, c = CARTES[m];
      const large = (s: string, r: Regle) => s.length * (CHASSE[m] + parseFloat(r['letter-spacing'])) * px(r['font-size'], w);
      expect(large(TITRES[m].t, titre(c)), `${m} ${w} : titre`).toBeLessThan(place);
      for (const s of TITRES[m].s) expect(large(s, sousTitre(c)), `${m} ${w} : ${s}`).toBeLessThan(place);
    }
  });
});

describe('T1465 : les cabines', () => {
  it('lueur sous la porte et marque : l\'arc-en-ciel à celle de la Playa seule', () => {
    const scene = new THREE.Scene();
    cabines({ scene, add: (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); scene.add(o); return o; }, fondre: (_: string, o: THREE.Mesh) => o } as never);
    const couleurs = (nom: string) => { const a = (scene.getObjectByName(nom) as THREE.Mesh).geometry.attributes.color, v: THREE.Color[] = []; for (let i = 0; i < a.count; i++) v.push(new THREE.Color(a.getX(i), a.getY(i), a.getZ(i))); return v; };
    const noms = ['t64', 'noel', 'gp', 'pigeon', 'assaut'];
    expect(noms.filter(n => arc(couleurs(n === 't64' ? 't64-lueur' : `${n}-lueur-cabine`)))).toEqual(['t64']);
    expect(noms.filter(n => arc(couleurs(n === 't64' ? 't64-porte' : `${n}-porte-cabine`)))).toEqual(['t64']);
  });
});
