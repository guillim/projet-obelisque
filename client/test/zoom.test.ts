// T450 : ni double tape ni pincement ne zoome la page. Le vrai script « zoom » d'index.html tourne sur une page factice.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8') as string;
const script = page.match(/<script id="zoom">([\s\S]*?)<\/script>/)?.[1] ?? '';

interface Noeud { nom: string; clics: number; click(): void; closest(s: string): Noeud | null }
const noeud = (nom: string): Noeud => ({ nom, clics: 0, click() { this.clics++; }, closest(s) { return s.split(',').includes(nom) ? this : null; } });

function monter(scale = 1) {
  const ecoute = new Map<string, { f: (e: unknown) => void; o: { passive?: boolean; capture?: boolean } }[]>();
  const classes = new Set<string>(), redim: (() => void)[] = [];
  let dessous: Noeud | null = null;
  const vue = { scale, addEventListener: (_: string, f: () => void) => redim.push(f) };
  const doc = {
    addEventListener: (t: string, f: (e: unknown) => void, o: object) => ecoute.set(t, [...ecoute.get(t) ?? [], { f, o }]),
    elementFromPoint: () => dessous,
    documentElement: { classList: { toggle: (c: string, oui: boolean) => { if (oui) classes.add(c); else classes.delete(c); } } },
  };
  new Function('document', 'window', script)(doc, { visualViewport: vue });
  const lancer = (type: string, corps: object) => {
    const e = { ...corps, cancelable: true, annule: false, preventDefault() { this.annule = true; } };
    for (const { f, o } of ecoute.get(type) ?? []) {
      // un écouteur passif ne peut rien annuler
      const avant = e.annule; f(e); if (o.passive !== false) e.annule = avant;
    }
    return e.annule;
  };
  /** Une tape ; rend vrai si le geste natif est annulé (alors ni zoom, ni clic du navigateur). */
  const tape = (n: Noeud, t: number, glisse = 0, fin: Noeud | null = n) => {
    dessous = fin;
    lancer('touchstart', { target: n, timeStamp: t, changedTouches: [{ identifier: 1, clientX: 50, clientY: 50, target: n }] });
    return lancer('touchend', { target: n, timeStamp: t + 60, changedTouches: [{ identifier: 1, clientX: 50 + glisse, clientY: 50, target: n }] });
  };
  return { tape, lancer, classes, zoomer: (s: number) => { vue.scale = s; redim.forEach(f => f()); } };
}

describe('zoom de la page (T450)', () => {
  it('annule la seconde tape, et chaque suivante, mais jamais la première ni une tape isolée', () => {
    const p = monter(), z = noeud('div');
    expect([p.tape(z, 1000), p.tape(z, 1200), p.tape(z, 1400), p.tape(z, 3000)]).toEqual([false, true, true, false]);
  });
  it('refait une fois le clic annulé sur un bouton, un résumé ou un lien, pas celui que le navigateur donne', () => {
    for (const nom of ['button', 'summary', 'a']) {
      const p = monter(), b = noeud(nom);
      expect(p.tape(b, 1000)).toBe(false); expect(b.clics).toBe(0);
      expect(p.tape(b, 1200)).toBe(true); expect(b.clics).toBe(1);
    }
  });
  it('ne clique pas si le doigt a glissé ou fini hors du bouton', () => {
    const p = monter(), b = noeud('button');
    p.tape(b, 1000); p.tape(b, 1200, 30); p.tape(b, 1400, 0, noeud('div'));
    expect(b.clics).toBe(0);
  });
  it('laisse les champs de saisie au navigateur', () => {
    const p = monter(), c = noeud('input');
    expect([p.tape(c, 1000), p.tape(c, 1200)]).toEqual([false, false]);
  });
  it('annule le pincement, sauf sur une page restée agrandie, dont il faut pouvoir sortir', () => {
    const p = monter();
    expect(p.lancer('gesturestart', {})).toBe(true); expect(p.lancer('gesturechange', {})).toBe(true);
    p.zoomer(1.8); expect(p.classes.has('loupe')).toBe(true); expect(p.lancer('gesturestart', {})).toBe(false);
    p.zoomer(1); expect(p.classes.has('loupe')).toBe(false); expect(p.lancer('gesturestart', {})).toBe(true);
  });
  it('un panneau qui défile porte sa propre règle : « touch-action » du corps ne le traverse pas', () => {
    const regles = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*overflow(?:-[xy])?:(?:auto|scroll)[^{}]*)\}/g)];
    // Plus aucun panneau ne défile depuis le retrait des crédits (27 déc.) : un témoin prouve que la recherche en trouverait un.
    expect(regles('#a{color:red}#b{left:0;overflow-y:auto}').map(r => r[1])).toEqual(['#b']);
    for (const r of regles(page)) expect(r[2], r[1]).toMatch(/touch-action:(none|pan-y)/);
  });
  it("le script est lu avant le contenu de la page, donc actif pendant le chargement", () => {
    expect(script).not.toBe(''); expect(page.indexOf('<script id="zoom">')).toBeLessThan(page.indexOf('<body'));
  });
});
