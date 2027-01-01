// Carte de résultat des mini-jeux (T1360) : l'écart au record absolu dans les deux sens, les états, les pseudos écrits en texte, les langues.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ATTENTE_MS, lire, montrerCarte, PRES, type Resultat } from '../src/jeu/carte-resultat';
import source from '../src/jeu/carte-resultat.ts?raw';
import { JEU, type Langue } from '../src/jeu/textes';

const LANGUES: Langue[] = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ru', 'ar', 'zh', 'hi'];

const points: Resultat = { jeu: 'Pigeon', mesure: 'points', sens: 'haut', score: 3180, absolu: { v: 4420, nom: 'Mira' }, perso: 3640 };
const temps: Resultat = { jeu: 'Tour', mesure: 'temps', sens: 'bas', score: 38.42, absolu: { v: 37.6, nom: 'Mira' }, perso: 38 };
const arc: Resultat = { jeu: 'Arc', mesure: 'hauteur', sens: 'bas', score: 5.4, absolu: { v: 4.1, nom: 'Mira' }, perso: 5 };

describe('lecture du résultat', () => {
  it('points : le plus haut gagne', () => {
    expect(lire(points, 'fr')).toMatchObject({ etat: 'loin', ecart: 1240, persoBattu: false, phrase: 'Il te manque 1\u202F240\u00A0pts', perso: '3\u202F640' });
    expect(lire({ ...points, score: 4630 }, 'fr')).toMatchObject({ etat: 'absolu', ecart: 210, niveau: 1, persoBattu: true, phrase: '210\u00A0pts de mieux', perso: '4\u202F630' });
  });
  it('Arc sans tableau commun : ouvrir plus bas bat mon record, plus haut non, et la pointe de la jauge est le plus bas', () => {
    const saut = (score: number) => lire({ ...arc, absolu: 'perso', perso: 5, score }, 'fr');
    const bas = saut(4.3), haut = saut(7.2), plus = saut(9);
    expect([bas.etat, bas.niveau, bas.persoBattu, bas.ecart]).toEqual(['perso', 1, true, 0.7]); expect(bas.phrase).toContain('de mieux'); expect(bas.ancien!).toBeLessThan(1);
    expect([haut.etat, haut.persoBattu, haut.ecart]).toEqual(['loin', false, 2.2]); expect(haut.phrase).toContain('de trop');
    expect(plus.niveau).toBeLessThan(haut.niveau);
  });
  it('temps et hauteur : le plus bas gagne', () => {
    expect(lire(temps, 'fr')).toMatchObject({ etat: 'loin', ecart: 0.82, phrase: '0.82\u00A0s de trop', score: '38.42 s' });
    expect(lire({ ...temps, score: 37.5 }, 'fr')).toMatchObject({ etat: 'absolu', ecart: 0.1 });
    expect(lire(arc, 'fr')).toMatchObject({ etat: 'loin', ecart: 1.3, phrase: '1.3\u00A0m de trop' });
    expect(lire({ ...arc, score: 4 }, 'fr').etat).toBe('absolu');
  });
  it('au-delà d’une minute, tous les temps passent en minutes', () => {
    expect(lire({ ...temps, score: 64.82, absolu: { v: 59.97, nom: 'Mira' } }, 'fr')).toMatchObject({ score: '1:04.82', record: '0:59.97', phrase: '4.85\u00A0s de trop' });
  });
  it('compare ce qui est affiché : un écart sous l’arrondi est une égalité', () => {
    expect(lire({ ...temps, score: 37.604 }, 'fr')).toMatchObject({ etat: 'egal', ecart: 0 });
    expect(lire({ ...temps, score: 37.596 }, 'fr').etat).toBe('egal');
  });
  it('tout près commence au seuil, et le repère ne touche la pointe qu’au record', () => {
    expect(lire({ ...points, score: Math.ceil(4420 * PRES), perso: 4400 }, 'fr')).toMatchObject({ etat: 'pres', titre: 'Si près !' });
    expect(lire({ ...points, score: Math.ceil(4420 * PRES) - 5 }, 'fr').etat).toBe('loin');
    expect(lire({ ...points, score: 4419 }, 'fr').niveau).toBeLessThan(1);
    for (const r of [points, temps, arc]) {
      const pas = r.sens === 'haut' ? -1 : 1, n = [0.05, 0.2, 0.5].map(x => lire({ ...r, score: (r.absolu as { v: number }).v * (1 + pas * x) }, 'fr').niveau);
      expect(n[0]).toBeGreaterThan(n[1]); expect(n[1]).toBeGreaterThan(n[2]);
    }
  });
  it('record personnel battu sans le record absolu', () => {
    expect(lire({ ...points, score: 3900 }, 'fr')).toMatchObject({ etat: 'loin', persoBattu: true, titre: 'Record personnel !', phrase: 'Il te manque 520\u00A0pts' });
  });
  it('record absolu inconnu : jamais annoncé battu ; tableau vide : premier record', () => {
    expect(lire({ ...points, score: 99999, absolu: 'inconnu' }, 'fr')).toMatchObject({ etat: 'inconnu', ecart: null, record: '–', titre: 'Record personnel !' });
    expect(lire({ ...points, absolu: 'aucun', perso: null }, 'fr')).toMatchObject({ etat: 'premier', niveau: 1, perso: '3\u202F180' });
  });
  it('sans tableau commun : la pointe est mon record, jamais un record absolu', () => {
    const seul: Resultat = { ...points, absolu: 'perso' };
    expect(lire(seul, 'fr')).toMatchObject({ etat: 'loin', ecart: 460, record: '3\u202F640', phrase: 'Il te manque 460\u00A0pts' });
    expect(lire({ ...seul, score: 3900 }, 'fr')).toMatchObject({ etat: 'perso', ecart: 260, niveau: 1, titre: 'Record personnel !', phrase: '260\u00A0pts de mieux' });
    expect(lire({ ...seul, perso: null }, 'fr')).toMatchObject({ etat: 'premier', titre: 'Premier record !', record: '–', phrase: 'Première partie' });
    for (const l of LANGUES) for (const score of [100, 3640, 3900]) for (const perso of [null, 3640]) expect(lire({ ...seul, score, perso }, l).titre, l).not.toBe(JEU.recordAbsolu[l]);
  });
  it('partie ratée : un score meilleur que tout ne bat rien', () => {
    const echec = { titre: 'Trop tard !', raison: 'Il fallait ouvrir plus haut' };
    expect(lire({ ...arc, score: 1, echec }, 'fr')).toMatchObject({ etat: 'rate', persoBattu: false, ecart: null, perso: '5.0 m', titre: echec.titre, phrase: echec.raison });
    expect(lire({ ...arc, score: null, echec }, 'fr').score).toBe('–');
  });
  it('dix langues : chaque écart est écrit', () => {
    for (const l of LANGUES) {
      for (const [r, n] of [[points, '1\u202F240'], [{ ...points, score: 4630 }, '210'], [temps, '0.82']] as const) {
        const p = lire(r, l).phrase; expect(p, l).toContain(n); expect(p, l).not.toMatch(/[{}]/);
      }
    }
  });
});

// Le dépôt n'a pas de DOM d'essai : juste ce que la carte appelle. Un texte ajouté est un objet { texte }, jamais du HTML.
class Faux {
  className = ''; style: Record<string, string> = {}; enfants: (Faux | { texte: string })[] = []; parent: Faux | null = null;
  disabled = false; type = ''; html = ''; textContent = ''; scrollTop = 0; offsetTop = 0; offsetHeight = 0; clientHeight = 0;
  attributs: Record<string, string> = {}; ecoute: Record<string, (e: unknown) => void> = {};
  constructor(public balise: string) {}
  set innerHTML(h: string) { this.html = h; }
  append(...n: (Faux | string)[]) { for (const x of n) { if (x instanceof Faux) x.parent = this; this.enfants.push(typeof x === 'string' ? { texte: x } : x); } }
  prepend(n: Faux) { n.parent = this; this.enfants.unshift(n); }
  replaceChildren(...n: Faux[]) { this.enfants = []; this.append(...n); }
  remove() { if (this.parent) this.parent.enfants = this.parent.enfants.filter(x => x !== this); }
  setAttribute(k: string, v: string) { this.attributs[k] = v; }
  addEventListener(k: string, f: (e: unknown) => void) { this.ecoute[k] = f; }
  tous(): Faux[] { return [this, ...this.enfants.flatMap(x => x instanceof Faux ? x.tous() : [])]; }
  textes(): string[] { return this.enfants.flatMap(x => x instanceof Faux ? x.textes() : [x.texte]); }
  querySelector(s: string) { return this.tous().find(x => x.className.split(' ').includes(s.slice(1))) ?? null; }
}
describe('carte dans la page', () => {
  let body: Faux;
  const page = new Map<string, Set<(e: unknown) => void>>();
  beforeEach(() => {
    vi.useFakeTimers(); body = new Faux('body'); page.clear();
    vi.stubGlobal('addEventListener', (k: string, f: (e: unknown) => void, capture: boolean) => { expect(capture).toBe(true); page.set(k, (page.get(k) ?? new Set()).add(f)); });
    vi.stubGlobal('removeEventListener', (k: string, f: (e: unknown) => void) => { page.get(k)?.delete(f); });
    vi.stubGlobal('document', { createElement: (b: string) => new Faux(b), head: new Faux('head'), body });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const appui = (timeStamp = 0) => ({ timeStamp, detail: 0, preventDefault() {}, stopPropagation() {} });

  it('un pseudo hostile reste du texte', () => {
    const nom = '<img src=x onerror=alert(1)>';
    montrerCarte({ ...points, absolu: { v: 4420, nom }, classement: [{ rang: 1, nom, valeur: '1' }] });
    expect(body.textes().filter(x => x === nom)).toHaveLength(2);
    expect(body.tous().filter(x => x.html).map(x => x.html).join('')).not.toContain('onerror');
  });
  it('les boutons dorment, puis répondent une fois par appui', () => {
    const fait = vi.fn(), c = montrerCarte(points, { boutons: [{ texte: 'REJOUER', principal: true, fait }] });
    const b = (c.el as unknown as Faux).querySelector('.or')!;
    b.ecoute.pointerdown(appui()); vi.advanceTimersByTime(ATTENTE_MS - 1); b.ecoute.pointerdown(appui()); expect(fait).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); b.ecoute.pointerdown(appui(5000)); b.ecoute.click(appui(5050)); expect(fait).toHaveBeenCalledTimes(1);
    b.ecoute.click(appui(9000)); expect(fait).toHaveBeenCalledTimes(2);
    c.fermer(); expect(body.enfants).toHaveLength(0);
  });
  /** Un clic ou un appui vu d'abord par la page : vrai s'il arrive à ce qui est dessous. */
  const arrive = (k: string, detail = 1) => { let passe = true; for (const f of [...page.get(k) ?? []]) f({ detail, preventDefault() {}, stopImmediatePropagation() { passe = false; } }); return passe; };
  it('le clic qui suit l’appui n’atteint pas ce que le bouton vient d’ouvrir ; le suivant, si', () => {
    const c = montrerCarte(points, { boutons: [{ texte: 'AUTRE ÉPREUVE', fait: () => c.fermer() }] }), b = (c.el as unknown as Faux).tous().find(x => x.balise === 'button')!;
    // endormi, il ne retient rien
    b.ecoute.pointerdown(appui()); expect(arrive('click')).toBe(true);
    vi.advanceTimersByTime(ATTENTE_MS); b.ecoute.pointerdown(appui()); expect(arrive('click', 0)).toBe(true); expect(arrive('click')).toBe(false); expect(arrive('click')).toBe(true);
    // aucun clic n'est venu (doigt glissé) : l'appui suivant ne perd pas le sien ; rien ne reste à l'écoute
    b.ecoute.pointerdown(appui()); expect(arrive('pointerdown')).toBe(true); expect(arrive('click')).toBe(true); expect([...page.values()].map(x => x.size)).toEqual([0, 0]);
    const touche = vi.fn(), k = montrerCarte(points, { compacte: true, toucher: touche }).el as unknown as Faux;
    (k.enfants[0] as Faux).ecoute.pointerdown(appui()); expect(touche).toHaveBeenCalledTimes(1); expect(arrive('click')).toBe(false);
  });
  it('la réécriture garde la position de la liste, ne rendort pas les boutons et ne fête que le record absolu', () => {
    const classement = [{ rang: 1, nom: 'A', valeur: '1' }, { rang: 2, nom: 'B', valeur: '2', moi: true }], q = { ...points, absolu: 'inconnu' as const, classement };
    const c = montrerCarte(q, { boutons: [{ texte: 'REJOUER', principal: true, fait() {} }] }), el = c.el as unknown as Faux;
    vi.advanceTimersByTime(ATTENTE_MS); el.querySelector('.cr-liste')!.scrollTop = 42;
    c.maj({ ...q, absolu: points.absolu });
    expect(el.querySelector('.cr-liste')!.scrollTop).toBe(42); expect(el.querySelector('.or')!.disabled).toBe(false); expect(el.className).not.toContain('neuve');
    c.maj({ ...q, absolu: { v: 3000, nom: 'Mira' } }); expect(el.className).toContain('neuve'); expect(el.querySelector('.cr-feuilles')).not.toBeNull();
    c.maj({ ...q, absolu: { v: 3000, nom: 'Mira' } }); expect(el.className).not.toContain('neuve');
  });
  it('une liste qui déborde garde le doigt qui la fait défiler : le jeu, qui retient tout glissé sur la page, ne le reçoit pas', () => {
    const liste = (montrerCarte({ ...points, classement: [{ rang: 1, nom: 'A', valeur: '1' }] }).el as unknown as Faux).querySelector('.cr-liste')!;
    const glisser = (scrollHeight: number) => { const stopPropagation = vi.fn(); Object.assign(liste, { scrollHeight, clientHeight: 100 }); liste.ecoute.touchmove?.({ stopPropagation }); return stopPropagation.mock.calls.length; };
    expect([glisser(240), glisser(100)]).toEqual([1, 0]);
  });
  it('un chiffre se récrit seul : aucun nœud recréé, l’entrée continue, les autres chiffres ne bougent pas', () => {
    const c = montrerCarte({ ...points, absolu: 'perso', details: [{ nom: '', valeur: '200' }, { nom: '', valeur: '18 s' }], classement: [{ rang: 1, nom: 'A', valeur: '1' }] }), el = c.el as unknown as Faux;
    const avant = el.tous(), classes = el.className;
    c.detail(1, '17 s');
    const apres = el.tous();
    expect(apres).toHaveLength(avant.length); apres.forEach((x, i) => expect(x).toBe(avant[i]));
    expect(el.className).toBe(classes); expect(el.className).toContain('neuve');
    expect(apres.filter(x => x.textContent).map(x => x.textContent)).toEqual(['17 s']);
    // après une réécriture entière, le chiffre suit la carte neuve
    c.maj({ ...points, details: [{ nom: 'Tours', valeur: '3' }] }); c.detail(0, '4');
    expect(el.querySelector('.cr-bas')!.tous().map(x => x.textContent).filter(Boolean)).toEqual(['4']);
  });
  it('cartouche vide sans tableau commun : le jeu peut dire pourquoi, sinon « Première partie »', () => {
    const vide: Resultat = { ...points, absolu: 'perso', perso: null }, dits = (r: Resultat) => (montrerCarte(r).el as unknown as Faux).textes();
    expect(dits(vide)).toContain('Première partie');
    const autre = dits({ ...vide, sansRecord: 'Pas encore de gain' });
    expect(autre).toContain('Pas encore de gain'); expect(autre).not.toContain('Première partie');
  });
  it('la forme courte n’a ni bouton ni classement', () => {
    const c = montrerCarte({ ...points, classement: [{ rang: 1, nom: 'A', valeur: '1' }] }, { compacte: true, boutons: [{ texte: 'REJOUER', fait() {} }] });
    const el = c.el as unknown as Faux; expect(el.tous().some(x => x.balise === 'button' || x.balise === 'ol')).toBe(false); expect(el.attributs.role).toBe('status');
  });
  it('sans tableau commun, le cartouche se nomme « Ton record », une seule fois', () => {
    const c = montrerCarte({ ...points, absolu: 'perso' }), dits = (c.el as unknown as Faux).textes();
    expect(dits.filter(x => x.trim() === 'Ton record')).toHaveLength(1); expect(dits.join()).not.toMatch(/absolu/i);
  });
  it('la forme courte ne se touche que si le jeu le demande', () => {
    const touche = vi.fn(), carte = (toucher?: () => void) => (montrerCarte(points, { compacte: true, toucher }).el as unknown as Faux).querySelector('.cr-carte')!;
    expect(carte().ecoute.pointerdown).toBeUndefined(); expect(carte().style.pointerEvents).toBeUndefined();
    const q = carte(touche); expect(q.style.pointerEvents).toBe('auto'); q.ecoute.pointerdown(appui()); expect(touche).toHaveBeenCalledTimes(1);
  });
  it('style : rien qui repeint sans fin, aucune ressource externe', () => {
    const debut = source.indexOf('const STYLE = `'), css = source.slice(debut, source.indexOf('`;', debut));
    expect(css.length).toBeGreaterThan(5000); expect(css).not.toMatch(/backdrop-filter|infinite|url\(|@import/);
    for (const [, images] of css.matchAll(/@keyframes \w+\{((?:[^{}]+\{[^{}]*\})+)\}/g)) for (const [, p] of images.matchAll(/[{;]([a-z-]+):/g)) expect(['opacity', 'transform']).toContain(p);
  });
});
