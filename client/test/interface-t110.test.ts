// T110 : indice de conduite (B23) et place du chat en voiture (B201), sans navigateur.
import { afterEach, describe, expect, it, vi } from 'vitest';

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
  // Page factice : les vrais écouteurs d'initInput, un faux joystick et une horloge commandée.
  const element = () => {
    const classes = new Set<string>(), ecoute: Record<string, (e: unknown) => void> = {};
    return { ecoute, style: {} as Record<string, string>, setPointerCapture: () => {}, addEventListener: (n: string, f: (e: unknown) => void) => { ecoute[n] = f; },
      classList: { add: (c: string) => classes.add(c), contains: (c: string) => classes.has(c) } };
  };
  let t = 0;
  // Page neuve : module rechargé, indice jamais vu.
  const partie = async () => {
    vi.resetModules();
    const els: Record<string, ReturnType<typeof element>> = {};
    const el = (id: string) => els[id] ??= element();
    vi.stubGlobal('document', { getElementById: el, addEventListener: () => {}, elementsFromPoint: () => [] });
    vi.stubGlobal('addEventListener', () => {});
    vi.spyOn(performance, 'now').mockImplementation(() => t);
    const entree = await import('../src/input');
    entree.initInput();
    const doigt = (type: string, y: number) => el('joyzone').ecoute[type]({ pointerId: 1, clientX: 80, clientY: y, preventDefault: () => {} });
    return { montrer: entree.indiceConduite, indice: el('joyhint'), doigt };
  };
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); t = 0; });

  it('la page porte les chevrons avant et arrière, cachés hors conduite', () => {
    expect(page).toMatch(/<path class="av" d="/);
    expect(page).toContain('#joyhint .av{display:none}');
    expect(page).toContain('#joyhint.conduite.tenu{border-color:transparent}');
  });
  it('montré à la première conduite, ôté à la descente, jamais remontré', async () => {
    const { montrer, indice } = await partie();
    montrer(false); expect(indice.classList.contains('conduite')).toBe(false);
    montrer(true); expect(indice.style.display).toBe(''); expect(indice.classList.contains('conduite')).toBe(true); expect(indice.classList.contains('tenu')).toBe(false);
    montrer(false); expect(indice.style.display).toBe('none');
    montrer(true); expect(indice.style.display).toBe('none');
  });
  it('pouce déjà en train de pousser en montant : visible 2 s au moins, flèches sans anneau', async () => {
    const { montrer, indice, doigt } = await partie();
    doigt('pointerdown', 200); doigt('pointermove', 150);
    montrer(true); expect(indice.classList.contains('tenu')).toBe(true);
    t = 100; doigt('pointermove', 149); expect(indice.style.display).toBe('');
    t = 1900; doigt('pointermove', 148); expect(indice.style.display).toBe('');
    t = 2100; doigt('pointermove', 147); expect(indice.style.display).toBe('none');
  });
  it('joystick touché juste après être monté : même délai', async () => {
    const { montrer, indice, doigt } = await partie();
    montrer(true);
    t = 500; doigt('pointerdown', 200); doigt('pointermove', 150); expect(indice.style.display).toBe(''); expect(indice.classList.contains('tenu')).toBe(true);
    t = 2100; doigt('pointermove', 149); expect(indice.style.display).toBe('none');
  });
});
