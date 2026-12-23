// T110 : indice de conduite (B23) et place du chat en voiture (B201), sans navigateur.
import { beforeAll, describe, expect, it } from 'vitest';

const page = Object.values(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
// Valeur en px (le terme des encoches mis à part) d'une propriété de la règle qui commence par `selecteur{`.
const px = (selecteur: string, prop: string) => {
  const regle = page.split('\n').find(l => l.startsWith(selecteur + '{')) ?? '';
  const m = regle.slice(selecteur.length).match(new RegExp(`[{;]${prop}:(?:calc\\()?(\\d+)px`));
  return m ? +m[1] : NaN;
};

describe('chat en voiture (B201)', () => {
  it('le chat en voiture reste au-dessus de SORTIR du plus petit écran (320 de haut, 21 px sous le pouce)', () => {
    const basDuChat = px('body.car #tag', 'top') + 26, hautDeSortir = 320 - 21 - px('#exit', 'bottom') - px('#exit', 'height');
    expect(basDuChat).toBeLessThanOrEqual(hautDeSortir);
  });
});

describe('indice de conduite (B23)', () => {
  const classes = new Set<string>(), indice = { style: { display: 'none' }, classList: { add: (c: string) => classes.add(c), contains: (c: string) => classes.has(c) } };
  let montrer: (auVolant: boolean) => void;
  beforeAll(async () => {
    (globalThis as { document?: unknown }).document = { getElementById: () => indice };
    montrer = (await import('../src/input')).indiceConduite;
  });
  it('la page porte les chevrons avant et arrière, cachés hors conduite', () => {
    expect(page).toMatch(/<path class="av" d="/);
    expect(page).toContain('#joyhint .av{display:none}');
  });
  it('montré à la première conduite, ôté à la descente, jamais remontré', () => {
    montrer(false); expect(indice.style.display).toBe('none'); expect(classes.has('conduite')).toBe(false);
    montrer(true); expect(indice.style.display).toBe(''); expect(classes.has('conduite')).toBe(true);
    montrer(false); expect(indice.style.display).toBe('none');
    montrer(true); expect(indice.style.display).toBe('none');
  });
});
