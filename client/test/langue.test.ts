// T751 : la langue du navigateur et le fichier de traduction, sans navigateur.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
// @ts-expect-error module Node, absent des types du client
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { poserTextes, scriptTextes } from '../src/jeu/vite-textes';
import { JEU, PAGE, type Langue } from '../src/jeu/textes';
import { ordinal } from '../src/jeu/langue';
import { deNom } from '../../shared/names';
import { EMOTES } from '../../shared/emote';
import { GENRES } from '../../shared/montures';
import { EPREUVES, TRACES } from '../../shared/stade';
import { VITESSE } from '../../shared/vitesse';
import { QUAIS } from '../../shared/foire';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const LANGUES: Langue[] = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ru', 'ar', 'zh', 'hi'];
const TOUS: Record<string, Record<Langue, string>> = { ...PAGE, ...JEU };

/** Le script de tête, lancé avec les langues d'un navigateur : la langue retenue et les textes qu'il pose. */
function choisir(languages: string[] | undefined, language?: string) {
  const window: { tx?: Record<string, string> } = {}, document = { documentElement: { lang: 'fr' } };
  vm.runInNewContext(scriptTextes(page), { window, document, navigator: { languages, language } });
  return { lang: document.documentElement.lang, tx: window.tx };
}

describe('T751 : choix de la langue', () => {
  it('la première langue prise en charge, par sa sous-étiquette principale ; sinon l’anglais', () => {
    const cas: [string[] | undefined, string | undefined, Langue][] = [
      [['fr-CA'], undefined, 'fr'], [['de-CH', 'fr'], undefined, 'de'], [['sv-SE', 'it-IT', 'es'], undefined, 'it'], [['pt-PT'], undefined, 'pt'], [['zh-TW'], undefined, 'zh'], [['zh-Hant-HK'], undefined, 'zh'], [['ru-RU'], undefined, 'ru'], [['ar-EG'], undefined, 'ar'], [['hi-IN'], undefined, 'hi'], [['ES_mx'], undefined, 'es'],
      [['ja-JP', 'ko'], 'ja-JP', 'en'], [[], 'de', 'de'], [undefined, 'fr-FR', 'fr'], [['nl'], 'es', 'es'], [undefined, undefined, 'en'],
    ];
    for (const [liste, une, attendu] of cas) expect(choisir(liste, une).lang, `${liste} / ${une}`).toBe(attendu);
  });
  it('en français rien n’est traduit ; ailleurs, chaque texte nommé par la page est posé', () => {
    expect(choisir(['fr']).tx).toBeUndefined();
    const tx = choisir(['de']).tx!;
    for (const [, k] of page.matchAll(/ data-ta?="(\w+)"/g)) expect(tx[k], k).toBe(TOUS[k].de);
    expect(tx.phrases).toBe(PAGE.phrases.de);
  });
  it('une clé inconnue dans la page arrête la construction', () => {
    expect(() => poserTextes('<meta charset="utf-8"><b data-t="pasDeTexte">x</b>')).toThrow(/pasDeTexte/);
  });
});

describe('T751 : le fichier de traduction', () => {
  const variables = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
  it('les dix langues, rien de vide, les mêmes variables', () => {
    for (const [cle, x] of Object.entries(TOUS)) {
      expect(Object.keys(x).sort(), cle).toEqual([...LANGUES].sort());
      for (const l of LANGUES) { expect(x[l].trim(), `${cle}.${l}`).not.toBe(''); expect(variables(x[l]), `${cle}.${l}`).toBe(variables(x.fr)); }
    }
    expect(Object.keys(PAGE).filter(k => k in JEU)).toEqual([]);
  });
  it('les phrases de chargement : les mêmes étapes, autant de phrases, pas de mot du passage', () => {
    const lire = (s: string) => s.split('\n').map(l => `${l.split(':')[0]}:${l.slice(l.indexOf(':') + 1).split('|').length}`);
    for (const l of LANGUES) { expect(lire(PAGE.phrases[l]), l).toEqual(lire(PAGE.phrases.fr)); expect(PAGE.phrases[l]).not.toMatch(/secret|secreto|segreto|Geheim|pasadizo|passagem|секрет|سري|秘密|गुप्त|Concorde Playa/i); }
  });
  it('le français des phrases est celui de la page', () => {
    expect(PAGE.phrases.fr).toBe(page.match(/`(page:[\s\S]*?)`/)![1]);
  });
  it('le français reprend les noms de shared/, et chaque engin, épreuve, quai et émoticône a son texte', () => {
    for (const g of GENRES) { expect(TOUS[`${g.nom}Monter`].fr).toBe(`Monter sur ${g.article}`); expect(TOUS[`${g.nom}Descendre`].fr).toBe(`Descendre : ${g.nom}`); }
    for (const e of [...EPREUVES, VITESSE]) { expect(TOUS[e.id].fr).toBe(e.nom); expect(TOUS[`${e.id}Regle`].fr).toBe(e.regle); }
    expect([JEU.roue.fr, JEU.tamponneuses.fr, JEU.huit.fr]).toEqual(QUAIS.map(q => q.nom));
    const noms = readFileSync(new URL('../src/emotes.ts', import.meta.url), 'utf8').match(/NOMS_EMOTES: Cle\[\] = \[([^\]]*)\]/)![1].match(/\w+/g) as string[];
    expect(noms.map((k: string) => TOUS[k].fr)).toEqual([...EMOTES]);
  });
  it('les noms de pistes du menu des courses sont traduits, sans toucher à shared/', () => {
    for (const e of EPREUVES) {
      const x = TOUS[`${e.id}Piste`];
      expect(x.fr).toBe(TRACES[e.trace].nom);
      for (const l of LANGUES.filter(l => l !== 'fr')) expect(x[l], `${e.id} ${l}`).not.toBe(x.fr);
    }
    expect(readFileSync(new URL('../src/jeu/stade.ts', import.meta.url), 'utf8')).not.toMatch(/TRACES\[[^\]]*\]\.nom/);
  });
  it('les rangs et le « de » élidé', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(n => ordinal(n, 'en'))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
    expect([ordinal(1, 'fr'), ordinal(2, 'fr'), ordinal(1, 'de'), ordinal(3, 'it'), ordinal(2, 'pt'), ordinal(2, 'ru'), ordinal(2, 'zh')]).toEqual(['1er', '2e', '1.', '3º', '2º', '2-е', '2']);
    expect(JEU.calinNom.fr.replace('{nom}', deNom('Alice'))).toContain('Câlin d’Alice');
  });
});

describe('T751 : fractions et unités en arabe (de droite à gauche)', () => {
  const enLangue = async (lang: string) => {
    vi.stubGlobal('document', { documentElement: { lang } });
    vi.resetModules();
    const m = await import('../src/jeu/langue');
    vi.unstubAllGlobals();
    return m;
  };
  it('une suite de nombres ou une vitesse reste un seul bloc de gauche à droite', async () => {
    const { t, bloc } = await enLangue('ar');
    const fraction = /\u2066\u20681\u2069 ?\/ ?\u20685\u2069\u2069/;
    expect(t('tourCompte', { a: 1, b: 5 })).toMatch(fraction);
    expect(t('tourBarre', { a: 1, b: 5 })).toMatch(fraction);
    expect(t('loopingAccelere', { but: 60 })).toContain('\u2066\u206860\u2069 km/h\u2069');
    expect(bloc('0 km/h')).toBe('\u20660 km/h\u2069');
  });
  it('rien n’est ajouté dans les autres langues', async () => {
    const { t, bloc } = await enLangue('de');
    expect(t('tourCompte', { a: 1, b: 5 }) + bloc('0 km/h')).not.toMatch(/[\u2066-\u2069]/);
  });
  it('la ligne de course isole de même la place et la vitesse', () => {
    const src = readFileSync(new URL('../src/jeu/stade.ts', import.meta.url), 'utf8');
    expect(src).toContain('bloc(`${rang(classe)} / ${e.coureurs}`)');
    expect(src).toContain('bloc(`${Math.round(v * 3.6)} km/h`)');
  });
});

/** Les textes lisibles d'une page qui ne sont sous aucun data-t (ni data-ta pour les aria-label). */
function enDur(html: string): string[] {
  const corps = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/g, ' ');
  const VIDES = new Set(['br', 'input', 'img', 'meta', 'link', 'canvas-vide']), pile: { nom: string; traduit: boolean }[] = [], vus: string[] = [];
  // ce qui reste écrit : le titre du jeu, les crédits, les unités et les écrans de développeur
  const LAISSES = [/^PROJET OBÉLISQUE$/, /OpenStreetMap/, /^km\/h$/, /^-- i\/s$/, /^solo$/];
  for (const [m, fin, nom, attr, texte] of corps.matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|[^">])*)>|([^<]+)/g)) {
    if (texte !== undefined) {
      const x = texte.trim();
      if (/\p{L}{2}/u.test(x) && !pile.some(e => e.traduit) && !LAISSES.some(r => r.test(x))) vus.push(x);
    } else if (fin) { while (pile.length && pile.pop()!.nom !== nom); } else {
      const aria = attr.match(/ (?:aria-label|placeholder|title|alt)="([^"]*)"/);
      if (aria && /\p{L}{2}/u.test(aria[1]) && !/ data-ta="/.test(attr)) vus.push(aria[1]);
      if (!VIDES.has(nom) && !m.endsWith('/>')) pile.push({ nom, traduit: / data-t="/.test(attr) });
    }
  }
  return vus;
}
/** Le texte français de chaque élément marqué, pour le comparer au fichier. */
function marques(html: string): [string, string][] {
  const aria = [...html.matchAll(/ data-ta="(\w+)" aria-label="([^"]*)"/g)].map(m => [m[1], m[2]] as [string, string]);
  const contenu = [...html.matchAll(/<([a-z]+)\b[^>]* data-t="(\w+)"[^>]*>([\s\S]*?)<\/\1>/g)].map(m => [m[2], m[3]] as [string, string]);
  return [...aria, ...contenu];
}

describe('T751 : index.html', () => {
  it('aucun texte d’interface écrit hors des marques data-t et data-ta', () => {
    expect(enDur(page)).toEqual([]);
    expect(enDur('<body><button aria-label="Sauter"><b>SAUTER</b></button></body>')).toEqual(['Sauter', 'SAUTER']);
  });
  it('le français de la page est celui du fichier', () => {
    const vus = marques(page);
    expect(vus.length).toBe([...page.matchAll(/ data-ta?="/g)].length);
    for (const [k, x] of vus) expect(x.trim(), k).toBe(TOUS[k].fr);
  });
});

describe('T751 : la carte « Recharger le jeu ? » (T752), sans le module du jeu', () => {
  const d = page.indexOf('<script id="recharge">') + '<script id="recharge">'.length;
  const script = page.slice(d, page.indexOf('</script>', d));
  const dits = [...script.matchAll(/\bmot\('(\w+)', '([^']*)'\)/g)];
  it('chaque message est nommé, en français comme dans le fichier, et posé par le script de tête', () => {
    expect(dits.length).toBe(13);
    for (const [, k, fr] of dits) { expect(fr, k).toBe(TOUS[k].fr); expect(choisir(['ru']).tx![k], k).toBe(TOUS[k].ru); }
    expect(script).not.toMatch(/(dire|rate)\('|raison: '/);
  });
  it('vingt appuis sur un navigateur allemand : la carte répond en allemand', () => {
    const ecoute: Record<string, (e: object) => void> = {}, etat = { textContent: '' };
    const elements: Record<string, object> = {
      coin: { getBoundingClientRect: () => ({ left: 0, bottom: 100 }) }, frais: { classList: { add() {}, contains: () => false } }, fraisOui: {}, fraisEtat: etat,
    };
    vm.runInNewContext(script, {
      window: { tx: choisir(['de']).tx }, document: { getElementById: (n: string) => elements[n] }, location: { protocol: 'file:' },
      addEventListener: (n: string, f: (e: object) => void) => { ecoute[n] = f; },
    });
    for (let i = 0; i < 20; i++) for (const n of ['pointerdown', 'pointerup']) ecoute[n]({ pointerId: 1, clientX: 10, clientY: 10, timeStamp: i * 100 });
    expect(etat.textContent).toBe(PAGE.fraisFichier.de);
  });
});
