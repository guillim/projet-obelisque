// T752 : le script « recharge » d'index.html. Vingt appuis en haut à droite, la carte, puis la dernière version sans cache.
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { versionPubliee } from '../vite.config';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = id => { const d = page.indexOf(`<script id="${id}">`) + `<script id="${id}">`.length; return page.slice(d, page.indexOf('</script>', d)); };
const ANCIENNE = 'aaaaaaa', NEUVE = 'bbbbbbb', ICI = 'https://exemple.test/jeu/?graine=3&lignes=0#boucle';
const JEU = '<div id="charge">';
const attendre = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
const rep = (t, status = 200) => Promise.resolve({ ok: status === 200, status, text: () => Promise.resolve(t) });
// un site : la page et version.txt
const site = ({ version = () => rep(NEUVE + '\n'), jeu = () => rep(JEU) } = {}) => adresse => adresse.startsWith('version.txt') ? version() : jeu();

function ouvrir({ id = ANCIENNE, url = ICI, reponse = site(), enLigne = true, cles = x => Promise.resolve(x) } = {}) {
  const e = { demandes: [], partis: [], vides: [], ecoute: {}, horloge: 0, minuteries: [], arretees: new Set(), reponse };
  const classes = new Set();
  e.carte = { classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) } };
  e.oui = { id: 'fraisOui', disabled: false, hidden: false }; e.etat = { textContent: '' };
  // écran de 844 × 390, coin de 72 px
  const elements = { coin: { getBoundingClientRect: () => ({ left: 772, bottom: 72 }) }, frais: e.carte, fraisOui: e.oui, fraisEtat: e.etat };
  const location = new URL(url);
  new Function('document', 'location', 'fetch', 'addEventListener', 'navigator', 'caches', 'setTimeout', 'clearTimeout',
    script('recharge').replace("('__BUILD__')", `(${JSON.stringify(id)})`))(
    { getElementById: n => elements[n] ?? null },
    { href: location.href, protocol: location.protocol, replace: u => e.partis.push(u) },
    (adresse, o) => { e.demandes.push({ adresse, cache: o.cache }); const r = e.reponse(adresse);
      return o.signal ? Promise.race([r, new Promise((_, non) => o.signal.addEventListener('abort', () => non(new Error('abort'))))]) : r; },
    (n, f) => { e.ecoute[n] = f; }, { onLine: enLigne },
    { keys: () => cles(['obelisque-tex-v3', 'obelisque-zones-royale-v1', 'autre-site']), delete: n => { e.vides.push(n); return Promise.resolve(true); } },
    f => { e.minuteries.push(f); return e.minuteries.length; }, n => { e.arretees.add(n); });
  e.appui = ({ x = 800, y = 30, apres = 100, tenu = 60, glisse = 0, doigt = 1 } = {}) => {
    e.horloge += apres;
    e.ecoute.pointerdown({ pointerId: doigt, clientX: x, clientY: y, timeStamp: e.horloge });
    e.horloge += tenu;
    e.ecoute.pointerup({ pointerId: doigt, clientX: x - glisse, clientY: y, timeStamp: e.horloge });
  };
  e.taper = (n, o) => { for (let i = 0; i < n; i++) e.appui(o); };
  e.ouverte = () => classes.has('on');
  e.bouton = async nom => { const b = { id: nom }; e.ecoute.click({ target: { closest: () => b } }); await attendre(); };
  return e;
}
const carte = async o => { const e = ouvrir(o); e.taper(20); await attendre(); return e; };

describe('T752 : vingt appuis en haut à droite', () => {
  it('19 appuis : rien, pas même une demande au réseau ; le 20e ouvre la carte', () => {
    const e = ouvrir(); e.taper(19);
    expect([e.ouverte(), e.demandes.length]).toEqual([false, 0]);
    e.appui();
    expect(e.ouverte()).toBe(true);
    expect(e.partis).toEqual([]);
  });
  it('une pause de plus de 0,8 s recommence le compte', () => {
    const court = ouvrir(); court.taper(10); court.appui({ apres: 790 }); court.taper(9);
    expect(court.ouverte()).toBe(true);
    const long = ouvrir(); long.taper(10); long.appui({ apres: 810 }); long.taper(9);
    expect(long.ouverte()).toBe(false);
    long.taper(10);
    expect(long.ouverte()).toBe(true);
  });
  it('un autre doigt ailleurs ne compte pas et ne remet rien à zéro', () => {
    const e = ouvrir(); e.taper(19);
    for (const ou of [{ x: 100, y: 300 }, { x: 760, y: 30 }, { x: 800, y: 80 }]) e.appui({ ...ou, apres: 10, tenu: 10, doigt: 2 });
    expect(e.ouverte()).toBe(false);
    e.appui();
    expect(e.ouverte()).toBe(true);
    const ailleurs = ouvrir(); ailleurs.taper(30, { x: 400, y: 30 });
    expect(ailleurs.ouverte()).toBe(false);
  });
  it('un glissé ou un doigt tenu ne compte pas', () => {
    for (const o of [{ glisse: 40 }, { tenu: 700 }]) { const e = ouvrir(); e.taper(30, o); expect(e.ouverte()).toBe(false); }
  });
});

describe('T752 : la carte', () => {
  it('dit si la page est ancienne, à jour, ou pourquoi on ne sait pas', async () => {
    const dit = async o => (await carte(o)).etat.textContent;
    expect(await dit()).toBe('Une version plus récente existe.');
    expect(await dit({ id: NEUVE })).toBe('Tu as déjà la dernière version.');
    expect(await dit({ reponse: site({ version: () => rep('non', 404) }) })).toMatch(/pas de numéro de version/);
    expect(await dit({ id: '?' })).toMatch(/pas de numéro de version/);
    expect(await dit({ reponse: () => Promise.reject(new TypeError('x')) })).toMatch(/^Pas de réseau/);
  });
  it('ANNULER ferme sans rien recharger ; vingt appuis rouvrent', async () => {
    const e = await carte();
    await e.bouton('fraisNon');
    expect([e.ouverte(), e.partis.length, e.demandes.length]).toEqual([false, 0, 1]);
    e.taper(20);
    expect(e.ouverte()).toBe(true);
  });
  it('RECHARGER : la page sans cache, puis une adresse neuve qui garde paramètres et ancre', async () => {
    const e = await carte();
    await e.bouton('fraisOui');
    expect(e.demandes[1]).toEqual({ adresse: 'https://exemple.test/jeu/?graine=3&lignes=0', cache: 'reload' });
    expect(e.partis.length).toBe(1);
    const u = new URL(e.partis[0]);
    expect([u.searchParams.get('graine'), u.searchParams.get('lignes'), u.searchParams.get('v'), u.hash]).toEqual(['3', '0', NEUVE, '#boucle']);
    expect(u.searchParams.get('neuf')).toMatch(/^[0-9a-z]+$/);
    expect(e.vides).toEqual(['obelisque-tex-v3', 'obelisque-zones-royale-v1']);
  });
  it('les paramètres ne s’empilent pas, et « maj » (T317) ne recharge pas une seconde fois', async () => {
    const e = await carte({ url: 'https://exemple.test/jeu/?v=ccccccc&neuf=abc&graine=3' });
    await e.bouton('fraisOui');
    const u = new URL(e.partis[0]);
    expect([u.searchParams.getAll('v'), u.searchParams.getAll('neuf').length, u.searchParams.get('graine')]).toEqual([[NEUVE], 1, '3']);
    expect(u.searchParams.get('neuf')).not.toBe('abc');
    const partis = [];
    // la page rechargée est encore l'ancienne (CDN en retard)
    new Function('document', 'location', 'fetch', 'addEventListener', script('maj').replace("('__BUILD__')", `("${ANCIENNE}")`))(
      { getElementById: () => null }, { href: u.href, protocol: 'https:', replace: x => partis.push(x) }, () => rep(NEUVE), () => {});
    await attendre();
    expect(partis).toEqual([]);
  });
  it('sans numéro de version publié, la page se recharge quand même', async () => {
    const e = await carte({ url: 'https://exemple.test/jeu/?v=ccccccc', reponse: site({ version: () => rep('', 404) }) });
    await e.bouton('fraisOui');
    expect(new URL(e.partis[0]).searchParams.has('v')).toBe(false);
  });
  it('hors ligne, serveur en erreur ou autre page : on reste, avec la raison, et on peut réessayer', async () => {
    const cas = [
      [{ enLigne: false }, /pas de réseau/],
      [{ reponse: () => Promise.reject(new TypeError('x')) }, /réseau coupé ou serveur injoignable/],
      [{ reponse: site({ jeu: () => rep('', 503) }) }, /HTTP 503/],
      [{ reponse: site({ jeu: () => rep('<html>Connectez-vous au Wi-Fi</html>') }) }, /pas le jeu/],
    ];
    for (const [o, raison] of cas) {
      const e = await carte(o);
      await e.bouton('fraisOui');
      expect(e.etat.textContent).toMatch(/^Rien n’a été rechargé/);
      expect(e.etat.textContent).toMatch(raison);
      expect([e.partis.length, e.vides.length, e.oui.disabled, e.ouverte()]).toEqual([0, 0, false, true]);
    }
  });
  it('serveur muet : la demande est abandonnée après le délai', async () => {
    const e = await carte({ reponse: site({ jeu: () => new Promise(() => {}) }) });
    await e.bouton('fraisOui');
    expect(e.oui.disabled).toBe(true);
    e.minuteries[0](); await attendre();
    expect(e.etat.textContent).toMatch(/délai dépassé/);
    expect([e.partis.length, e.oui.disabled]).toEqual([0, false]);
  });
  it('B1110 : une page qui arrive par morceaux remet le délai à zéro ; le silence seul l’abandonne', async () => {
    let donner;
    const lire = () => new Promise(ok => { donner = ok; }), morceau = t => ({ done: false, value: new TextEncoder().encode(t) });
    const e = await carte({ reponse: site({ jeu: () => Promise.resolve({ ok: true, body: { getReader: () => ({ read: lire }) } }) }) });
    await e.bouton('fraisOui');
    donner(morceau('<div id="cha')); await attendre();
    // la première minuterie est arrêtée, une neuve court depuis ce morceau
    expect([e.minuteries.length, e.arretees.has(1), e.arretees.has(2)]).toEqual([2, true, false]);
    donner(morceau('rge">')); await attendre();
    expect([e.minuteries.length, e.arretees.has(2)]).toEqual([3, true]);
    donner({ done: true }); await attendre();
    expect(e.partis.length).toBe(1);
  });
  it('T754 : la page arrive mais version.txt ne répond jamais : au bout de 5 s on recharge quand même', async () => {
    let coupe = false;
    const e = await carte({ reponse: site({ version: () => (coupe ? new Promise(() => {}) : rep(NEUVE)) }) });
    coupe = true;
    await e.bouton('fraisOui');
    expect([e.partis.length, e.oui.disabled, e.minuteries.length]).toEqual([0, true, 2]);
    e.minuteries[1](); await attendre();
    expect(e.partis.length).toBe(1);
    expect(new URL(e.partis[0]).searchParams.has('v')).toBe(false);
  });
  it('T754 : le jeu ouvre la carte avec sa raison, sans rien recharger', async () => {
    const e = ouvrir();
    e.ecoute['obelisque-recharger']({ detail: 'Lieu introuvable.' }); await attendre();
    expect([e.ouverte(), e.partis.length]).toEqual([true, 0]);
    expect(e.etat.textContent).toBe('Lieu introuvable. Une version plus récente existe.');
    await e.bouton('fraisNon'); e.taper(20); await attendre();
    expect(e.etat.textContent).toBe('Une version plus récente existe.');
  });
  it('ANNULER pendant le téléchargement : rien ne se recharge ensuite', async () => {
    let finir;
    const e = await carte({ reponse: site({ jeu: () => new Promise(r => { finir = r; }) }) });
    await e.bouton('fraisOui');
    await e.bouton('fraisNon');
    finir({ ok: true, status: 200, text: () => Promise.resolve(JEU) }); await attendre();
    expect([e.partis.length, e.vides.length, e.ouverte()]).toEqual([0, 0, false]);
  });
  it('page ouverte depuis un fichier : la raison, pas de bouton, aucune demande', async () => {
    const e = await carte({ url: 'file:///tmp/index.html' });
    expect(e.etat.textContent).toMatch(/depuis un fichier/);
    expect([e.oui.hidden, e.demandes.length]).toEqual([true, 0]);
  });
  it('dans la page : la carte et le coin avant le jeu, et la version écrite dans les deux scripts', () => {
    const jeu = page.indexOf('<script type="module"');
    for (const id of ['coin', 'frais', 'fraisEtat', 'fraisNon', 'fraisOui']) {
      expect(page.indexOf(`id="${id}"`)).toBeGreaterThan(0);
      expect(page.indexOf(`id="${id}"`)).toBeLessThan(jeu);
    }
    // le script et la carte ne portent pas le même id : getElementById rendrait le script
    const ids = [...page.matchAll(/<(?:div|script|button|p|canvas)\b[^>]*? id="([\w-]+)"/g)].map(m => m[1]);
    expect(ids.filter((v, i) => ids.indexOf(v) !== i)).toEqual([]);
    expect(page.indexOf('<script id="recharge">')).toBeLessThan(page.indexOf('</head>'));
    const sortie = versionPubliee(NEUVE).transformIndexHtml(page);
    expect(sortie.split(`})("${NEUVE}");`).length).toBe(3);
    expect(sortie).not.toContain("('__BUILD__')");
  });
});

describe('T752 : le coin ne commande rien dans le jeu', () => {
  it('un appui bref sur la zone du regard compte ailleurs (poussée à skis, vue des manèges), pas dans le coin', async () => {
    const zone = () => ({ e: {}, addEventListener(n, f) { this.e[n] = f; }, setPointerCapture() {}, classList: { add() {} }, style: {} });
    const els = { joyzone: zone(), joy: zone(), knob: zone(), joyhint: zone(), lookzone: zone(), coin: { getBoundingClientRect: () => ({ left: 772, bottom: 72 }) } };
    vi.stubGlobal('document', { getElementById: n => els[n] ?? null, addEventListener() {}, elementsFromPoint: () => [] });
    vi.stubGlobal('addEventListener', () => {});
    const { initInput, look } = await import('../src/input');
    initInput();
    const appui = (x, y) => { const ev = { pointerId: 1, clientX: x, clientY: y, timeStamp: 1000, type: 'pointerup', target: null, preventDefault() {} };
      els.lookzone.e.pointerdown(ev); els.lookzone.e.pointerup(ev); };
    appui(800, 30);
    expect(look.tapes).toBe(0);
    appui(600, 30);
    expect(look.tapes).toBe(1);
    vi.unstubAllGlobals();
  });
});

describe('T755 : ANNULER et la carte à jour', () => {
  it('ANNULER pendant l\'attente de version.txt : rien n\'est effacé ni rechargé', async () => {
    let donner; const version = () => new Promise(r => { donner = r; });
    const e = ouvrir({ reponse: site({ version }) }); e.taper(20); await attendre();
    await e.bouton('fraisOui'); const repondre = donner;
    await e.bouton('fraisNon'); repondre({ ok: true, status: 200, text: () => Promise.resolve(NEUVE) }); await attendre();
    expect([e.vides, e.partis]).toEqual([[], []]);
  });
  it('ANNULER pendant que les caches sont listés : de même', async () => {
    let lister; const e = await carte({ cles: x => new Promise(r => { lister = () => r(x); }) });
    await e.bouton('fraisOui'); await e.bouton('fraisNon'); lister(); await attendre();
    expect([e.vides, e.partis]).toEqual([[], []]);
  });
  it('ouverte par le jeu alors que la page est à jour : le motif qui demande de recharger n\'est pas répété', async () => {
    const e = ouvrir({ id: NEUVE }); e.ecoute['obelisque-recharger']({ detail: 'Lieu introuvable, recharge le jeu.' }); await attendre();
    expect(e.etat.textContent).toBe('Tu as déjà la dernière version.');
  });
});
