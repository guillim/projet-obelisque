// T94 — écran de chargement, sans navigateur : la page le porte avant tout le reste, le script du jeu passe derrière lui à la
// construction, rien n'y est téléchargé, son animation ne touche que des transformations, et il ne tourne jamais sans issue.
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import config, { scriptEnFin } from '../vite.config.ts';
import { indicateur } from '../src/prechauffe.ts';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const entre = (t, a, b, de = 0) => { const i = t.indexOf(a, de), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`introuvable : ${a} … ${b}`); return t.slice(i, j + b.length); };
const bloc = entre(page, '<div id="charge"', '</noscript>\n</div>'), style = entre(page, '<style>', '</style>'), garde = entre(page, '<script>', '</script>', page.indexOf(bloc));

describe('T94 : écran de chargement dans la page', () => {
  it('premier élément de <body>, avant la toile, l\'accueil et le script du jeu ; ses règles sont dans le premier <style> de <head>', () => {
    expect(page.indexOf(bloc)).toBe(page.indexOf('<body class="foot">\n') + '<body class="foot">\n'.length);
    for (const suite of ['<canvas id="gl"', '<div id="start"', '<script type="module"']) expect(page.indexOf(suite)).toBeGreaterThan(page.indexOf(bloc));
    expect(page.indexOf(style)).toBeLessThan(page.indexOf('</head>'));
    expect(style).toContain('#charge{position:fixed;inset:0;z-index:30');
  });
  it('rien à télécharger, aucun pourcentage, texte en français', () => {
    for (const t of [bloc, style]) expect(t).not.toMatch(/url\(|@import|src=|https?:/);
    expect(bloc.replace(/<svg[\s\S]*?<\/svg>|<style>[\s\S]*?<\/style>/g, '')).not.toMatch(/\d\s*%/);
    expect(bloc).toContain('Chargement de la place…');
  });
  it('seule une transformation est animée (compositeur), et le fond est celui de l\'accueil', () => {
    const images = entre(style, '@keyframes charge-va{', '}}');
    expect([...images.matchAll(/([a-z-]+):/g)].map(m => m[1])).toEqual(['transform', 'transform']);
    expect(style).toMatch(/#charge \.barre i\{[^}]*animation:charge-va /);
    expect([...style.matchAll(/@keyframes/g)]).toHaveLength(1);
    expect([...style.matchAll(/transition:([a-z]+) /g)].map(m => m[1])).toEqual(['opacity']);
    // T433 : l'accueil montre une image du jeu sous un voile ; le voile et le fond d'attente de l'image gardent les deux teintes du chargement
    const [, haut, bas] = entre(style, '#charge{', '}').match(/background:linear-gradient\((#\w{6}),(#\w{6})\)/), accueil = entre(page, '#start{', '}'), rgb = [1, 3, 5].map(i => parseInt(haut.slice(i, i + 2), 16)).join();
    expect(accueil).toContain(`background:linear-gradient(rgba(${rgb},`); expect(accueil).toMatch(new RegExp(`url\\([^)]+\\) 50% 50%/cover ${bas};`));
    expect(style).toContain('@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}');
  });
  it('jamais sans issue, jamais à tort : l\'échec se décide à la fin du chargement de la page, pas sur une erreur seule', () => {
    const essai = () => { const c = { dataset: {}, className: '' }, ecoute = {}, minuteries = [];
      new Function('document', 'addEventListener', 'setTimeout', garde.slice('<script>'.length, -'</script>'.length))({ getElementById: id => id === 'charge' ? c : null }, (n, f) => { ecoute[n] = f; }, (f, ms) => { minuteries.push({ f, ms }); });
      return { c, ecoute, minuteries }; };
    // erreur d'un autre script pendant le chargement : rien ne change, et le jeu monté ensuite, la fin du chargement ne montre rien
    let e = essai(); e.ecoute.error(); expect(e.c.className).toBe(''); expect(e.minuteries.map(m => m.ms)).toEqual([45000]);
    e.c.dataset.ok = '1'; e.ecoute.load(); for (const m of e.minuteries) m.f(); expect(e.c.className).toBe('');
    // erreur du jeu (pas de WebGL2) : page finie sans lui, message sans délai
    e = essai(); e.ecoute.error(); e.ecoute.load(); expect(e.minuteries.map(m => m.ms)).toEqual([45000, 0]); e.minuteries[1].f(); expect(e.c.className).toBe('panne');
    // page finie sans le jeu et sans erreur (réponse tronquée) : message 3 s plus tard
    e = essai(); e.ecoute.load(); expect(e.minuteries.map(m => m.ms)).toEqual([45000, 3000]); expect(e.c.className).toBe(''); e.minuteries[1].f(); expect(e.c.className).toBe('panne');
    // 45 s sans jeu : RECHARGER sous la barre ; un échec constaté ensuite le remplace, pas l'inverse
    e = essai(); e.minuteries[0].f(); expect(e.c.className).toBe('lent'); e.ecoute.load(); e.minuteries[1].f(); expect(e.c.className).toBe('panne'); e.minuteries[0].f(); expect(e.c.className).toBe('panne');
    // jeu monté : plus rien
    e = essai(); e.c.dataset.ok = '1'; e.ecoute.error(); e.ecoute.load(); for (const m of e.minuteries) m.f(); expect(e.c.className).toBe('');
    for (const classe of ['panne', 'lent']) expect(style).toContain(`#charge.${classe} button`);
  });
  it('règles de style des états : fondu qui laisse passer les touchers, échec sans barre ni « Chargement », consigne en portrait', () => {
    expect(style).toContain('#charge.fini{opacity:0;pointer-events:none}');
    const cachees = entre(style, '#charge .panne,', '{display:none}').replace('{display:none}', '').split(',');
    for (const s of ['#charge .tourne', '#charge .lent', '#charge button', '#charge.panne .msg', '#charge.panne .barre']) expect(cachees).toContain(s);
    expect(entre(style, '#charge.panne .panne,', '{display:block}').replace('{display:block}', '').split(',')).toEqual(expect.arrayContaining(['#charge.lent .lent', '#charge.panne button', '#charge.lent button']));
    expect(style).toContain('@media (orientation:portrait) and (pointer:coarse){#charge .tourne{display:block}}');
  });
});

describe('T94 : le script du jeu passe derrière la page à la construction', () => {
  const jeu = '<script type="module" crossorigin>const a = "$& $1 $$ </" + "script>";\nimport("x");</script>';
  const construite = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>a{}</style>\n${jeu}\n</head>\n<body>\n<div id="charge"></div><script>garde()</script><canvas id="gl"></canvas><div id="start"></div>\n</body>\n</html>\n`;
  it('script intact, après tout le contenu de <body>, le reste inchangé', () => {
    const r = scriptEnFin(construite);
    expect(r.indexOf(jeu)).toBeGreaterThan(r.indexOf('<div id="start"></div>'));
    expect(r.slice(r.indexOf(jeu) + jeu.length)).toBe('\n</body>\n</html>\n');
    expect(r.indexOf('</head>')).toBeLessThan(r.indexOf('<div id="charge">'));
    expect(r.replace(jeu + '\n', '')).toBe(construite.replace(jeu, ''));
    expect(r.indexOf('<script>garde()</script>')).toBeLessThan(r.indexOf(jeu));
  });
  it('la construction passe par là, après la mise en ligne du script (vite-plugin-singlefile)', () => {
    const noms = config.plugins.map(p => p.name), etape = config.plugins.find(p => p.name === 'obelisque-script-en-fin');
    expect(noms.indexOf('obelisque-script-en-fin')).toBeGreaterThan(noms.indexOf('vite:singlefile'));
    expect(noms.indexOf('vite:singlefile')).toBeGreaterThanOrEqual(0);
    const lot = { 'index.html': { type: 'asset', fileName: 'index.html', source: construite }, 'a.js': { type: 'chunk', fileName: 'a.js', code: jeu } };
    etape.generateBundle.handler(null, lot);
    expect(lot['index.html'].source).toBe(scriptEnFin(construite));
    expect(etape).toMatchObject({ enforce: 'post', generateBundle: { order: 'post' } });
  });
  it('échoue plutôt que de laisser le script devant la page', () => {
    expect(() => scriptEnFin(construite.replace('type="module" ', ''))).toThrow(/T94/);
    expect(() => scriptEnFin(construite.replace('</body>', ''))).toThrow(/T94/);
  });
});

describe('T94 : le même écran sert à l\'attente du préchauffage (prechauffe.ts)', () => {
  const monter = () => { const e = { dataset: {}, className: '', style: { display: '' } };
    vi.stubGlobal('document', { getElementById: id => id === 'charge' ? e : null }); vi.stubGlobal('window', globalThis); return { e, i: indicateur() }; };
  it('jeu monté : fondu (.fini), retrait à la fin du fondu ; un toucher pendant le fondu le ramène et annule le retrait', () => {
    vi.useFakeTimers(); const { e, i } = monter(); const finDuFondu = (target = e) => e.ontransitionend({ target });
    i.fondre(false); expect(e).toMatchObject({ className: 'fini', dataset: { ok: '1' }, style: { display: '' } });
    // fil principal occupé : le fondu (0,35 s) commence tard, l'écran attend sa fin, pas celle d'un élément qu'il contient
    vi.advanceTimersByTime(1500); finDuFondu({}); expect(e.style.display).toBe('');
    finDuFondu(); expect(e).toMatchObject({ className: '', style: { display: 'none' } });
    // toucher en plein fondu : l'écran revient, la fin de la transition de retour et l'ancienne minuterie ne le retirent pas
    i.fondre(false); vi.advanceTimersByTime(200); i.montrer(); expect(e).toMatchObject({ className: '', style: { display: '' } });
    finDuFondu(); vi.advanceTimersByTime(5000); expect(e.style.display).toBe('');
    i.cacher(); expect(e.style.display).toBe('none');
    // animations réduites : aucun fondu, donc aucun événement ; la minuterie retire l'écran, déjà transparent
    i.montrer(); i.fondre(false); vi.advanceTimersByTime(1999); expect(e.style.display).toBe(''); vi.advanceTimersByTime(1); expect(e.style.display).toBe('none');
    vi.useRealTimers(); vi.unstubAllGlobals();
  });
  it('le montage du jeu se termine par le retrait de l\'écran : sans cet appel, la page afficherait son message d\'échec 3 s après son chargement', () => {
    const lire = f => fs.readFileSync(new URL(`../src/jeu/${f}`, import.meta.url), 'utf8');
    expect(lire('crochets.ts').trimEnd().split('\n').at(-1)).toBe('monteFini();');
    expect(lire('boucle.ts')).toContain('export const monteFini = (): void => charge.fondre(TEST);');
  });
  it('page de test : retiré tout de suite, sans fondu', () => {
    const { e, i } = monter(); i.fondre(true); expect(e).toMatchObject({ className: '', dataset: { ok: '1' }, style: { display: 'none' } }); vi.unstubAllGlobals();
  });
});
