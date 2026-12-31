import { describe, expect, it } from 'vitest';
import { ICONES, icone, trace } from '../src/jeu/icones';

// T93 : boutons discrets. Icônes au trait d'un seul jeu, repli par défaut, chrono en voiture seulement, pas de flou d'arrière-plan.
// Sources lues telles quelles par Vite (chemin → texte)
const lire = (g: Record<string, unknown>) => Object.values(g as Record<string, string>).join('\n');
const page = lire(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }));
const actions = lire(import.meta.glob('../src/jeu/actions/*.ts', { query: '?raw', import: 'default', eager: true }));
const jeu = lire(import.meta.glob(['../src/jeu/passage.ts', '../src/jeu/mosaique.ts'], { query: '?raw', import: 'default', eager: true }));
const TRACE = /^[Mm][\dMmLlHhVvCcSsQqTtAaZz\s.,-]+$/;

describe('icônes des boutons (T93)', () => {
  it('un nom du jeu donne son tracé, dans un SVG sans texte', () => {
    expect(trace('poing')).toBe(ICONES.poing);
    expect(icone('calin')).toBe(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES.calin}"/></svg>`);
  });
  it('sans icône, avec un nom inconnu ou un nom hérité d\'Object : l\'anneau par défaut', () => {
    for (const i of [undefined, '', 'inconnue', 'constructor', 'toString']) expect(trace(i)).toBe(ICONES.defaut);
    expect(ICONES.defaut).not.toBe(ICONES.poing);
  });
  it('une action peut donner son propre tracé ; un texte qui n\'en est pas un (émoji, balise, guillemet) donne l\'anneau', () => {
    const d = 'M4 4l16 16M20 4 4 20';
    expect(trace(d)).toBe(d);
    for (const i of ['🎈', '<b>X</b>', 'M4 4"/><script>', 'Marcher']) expect(trace(i)).toBe(ICONES.defaut);
  });
  it('chaque tracé du jeu est un tracé SVG, dans la grille de 24', () => {
    for (const [n, d] of Object.entries(ICONES)) {
      expect(TRACE.test(d), n).toBe(true);
      // premier point absolu de chaque sous-tracé dans la grille
      for (const m of d.matchAll(/M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/g)) for (const v of [+m[1], +m[2]]) expect(v >= 1 && v <= 23, `${n} ${m[0]}`).toBe(true);
    }
  });
  it('chaque icône nommée dans la page, par une action créée ou par un usage de MONTER existe dans le jeu', () => {
    const page_ = [...page.matchAll(/data-i="([^"]+)"/g)].map(m => m[1]);
    const crees = [...(actions + jeu).matchAll(/icone: '([^']+)'/g)].map(m => m[1]);
    expect(page_.length).toBe(11);
    expect(crees.length).toBeGreaterThanOrEqual(4);
    for (const n of [...page_, ...crees]) expect(Object.keys(ICONES), n).toContain(n);
  });
  it('chaque bouton de geste de la page a une icône nommée et aucun émoji ; chaque bouton créé donne un texte', () => {
    const boutons = [...page.matchAll(/<button class="pedal"[^>]*>.*?<\/button>/g)].map(m => m[0]);
    expect(boutons.length).toBe(8);
    for (const b of boutons) { expect(b).toMatch(/ data-i="[a-z]+"/); expect(/[^\x00-\u024F]/.test(b), b).toBe(false); }
    expect(actions).not.toMatch(/cree: \{\s*html:/);
    expect([...actions.matchAll(/cree: \{\s*texte: t\('\w+'/g)].length).toBe([...actions.matchAll(/cree: \{/g)].length);
  });
});

describe('interface de verre (T93)', () => {
  it('le chrono des tours est caché à pied, comme le compteur de vitesse', () => {
    expect(page).toContain('body.foot #lap{display:none}');
    expect(page).toContain('body.foot #speed{display:none}');
  });
  it('aucun flou d\'arrière-plan sur le canevas du jeu', () => {
    expect(page).not.toMatch(/backdrop-filter\s*:/);
  });
  it('la zone de toucher des boutons de la page ne rétrécit pas (tailles d\'avant T93), le disque visible reste plus petit', () => {
    const avant: Record<string, number> = { enter: 84, exit: 64, horn: 52, hug: 72, punch: 78, take: 74, kick: 74, balloon: 66 };
    const commun = +(/\.pedal\{[^}]*--d:(\d+)px/.exec(page)?.[1] ?? NaN);
    for (const [id, t] of Object.entries(avant)) {
      const r = new RegExp(`#${id}\\{([^}]*)\\}`).exec(page)?.[1] ?? '';
      expect(+(/width:(\d+)px/.exec(r)?.[1] ?? NaN), id).toBeGreaterThanOrEqual(t);
      expect(+(/height:(\d+)px/.exec(r)?.[1] ?? NaN), id).toBeGreaterThanOrEqual(t);
      const d = +(/--d:(\d+)px/.exec(r)?.[1] ?? commun);
      expect(d, id).toBeLessThanOrEqual(64); expect(d, id).toBeLessThan(t);
    }
  });
});
