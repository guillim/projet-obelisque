// T317 : le script « maj » d'index.html (une page restée en cache se recharge) et le greffon qui lui donne sa version.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { versionPubliee } from '../vite.config';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = page.slice(page.indexOf('<script id="maj">') + '<script id="maj">'.length, page.indexOf('</script>', page.indexOf('<script id="maj">')));
const ANCIENNE = 'aaaaaaa', NEUVE = 'bbbbbbb', ICI = 'https://exemple.test/jeu/?graine=3&lignes=0#boucle';

const texte = (t, ok = true) => () => Promise.resolve({ ok, text: () => Promise.resolve(t) });
const attendre = () => new Promise(r => setTimeout(r, 0));

async function ouvrir({ id = ANCIENNE, url = ICI, protocole = 'https:', reponse = texte(NEUVE + '\n'), accueil = { style: { display: '' }, dataset: { step: 'accueil' } } } = {}) {
  const e = { demandes: [], partis: [], accueil, reponse,
    ecoute: {}, document: { hidden: false, getElementById: n => n === 'start' ? e.accueil : null } };
  const fetch = (adresse, o) => { e.demandes.push({ adresse, cache: o.cache }); return e.reponse(); };
  new Function('document', 'location', 'fetch', 'addEventListener', source.replace("('__BUILD__')", `(${JSON.stringify(id)})`))(
    e.document, { href: url, protocol: protocole, replace: u => e.partis.push(u) }, fetch, (n, f) => { e.ecoute[n] = f; });
  await attendre();
  return e;
}

describe('T317 : page restée en cache', () => {
  it('une version neuve recharge une fois, en gardant les autres paramètres et l\'ancre', async () => {
    const e = await ouvrir();
    expect(e.partis).toEqual([`https://exemple.test/jeu/?graine=3&lignes=0&v=${NEUVE}#boucle`]);
    expect(e.demandes[0].adresse).toMatch(/^version\.txt\?t=\d+$/);
    expect(e.demandes[0].cache).toBe('no-store');
    e.ecoute.pageshow({ persisted: true }); e.ecoute.visibilitychange({}); await attendre();
    expect(e.partis.length).toBe(1);
  });
  it('la même version ne recharge pas', async () => {
    expect((await ouvrir({ reponse: texte(ANCIENNE + '\n') })).partis).toEqual([]);
  });
  it('pas de boucle : la page rechargée est encore l\'ancienne', async () => {
    const premier = await ouvrir();
    expect((await ouvrir({ url: premier.partis[0] })).partis).toEqual([]);
    // une version publiée plus tard a droit à son propre essai
    const suite = await ouvrir({ url: premier.partis[0], reponse: texte('ccccccc') });
    expect(suite.partis).toEqual(['https://exemple.test/jeu/?graine=3&lignes=0&v=ccccccc#boucle']);
  });
  it('fichier absent, hors ligne ou contenu qui n\'est pas une version : rien', async () => {
    const reponses = [texte(NEUVE, false), () => Promise.reject(new TypeError('hors ligne')), () => new Promise(() => {}),
      ...['', '?', '<!DOCTYPE html><html></html>', 'BBBBBBB', 'abc123', NEUVE + '&x=1', NEUVE + ' ' + NEUVE, 'b'.repeat(41)].map(t => texte(t))];
    for (const reponse of reponses) expect((await ouvrir({ reponse })).partis).toEqual([]);
  });
  it('page sans version (git absent, serveur de développement) : aucune demande', async () => {
    for (const id of ['?', '__BUILD__']) expect((await ouvrir({ id })).demandes).toEqual([]);
  });
  it('page ouverte depuis un fichier : aucune demande', async () => {
    expect((await ouvrir({ protocole: 'file:' })).demandes).toEqual([]);
  });
  it('avant que l\'accueil soit lu, la page se recharge', async () => {
    expect((await ouvrir({ accueil: null })).partis.length).toBe(1);
  });
  it('jamais en jeu, ni pendant la saisie du pseudo ou la connexion', async () => {
    for (const accueil of [{ style: { display: 'none' }, dataset: { step: 'accueil' } }, ...['pseudo', 'lien'].map(step => ({ style: { display: '' }, dataset: { step } }))])
      expect((await ouvrir({ accueil })).partis).toEqual([]);
  });
  it('partie commencée pendant que la réponse arrive : rien', async () => {
    for (const partir of [e => { e.accueil.style.display = 'none'; },
      e => { e.ecoute.click({ target: { closest: s => s === '#go' ? {} : null } }); }]) {
      let repondre;
      const e = await ouvrir({ reponse: () => new Promise(r => { repondre = r; }) });
      partir(e);
      repondre({ ok: true, text: () => Promise.resolve(NEUVE) }); await attendre();
      expect(e.partis).toEqual([]);
    }
  });
  it('au retour sur l\'onglet, la version est redemandée sur l\'accueil seulement', async () => {
    for (const [nom, ev] of [['pageshow', { persisted: true }], ['visibilitychange', {}]]) {
      const e = await ouvrir({ reponse: texte(ANCIENNE) });
      e.reponse = texte(NEUVE); e.accueil.style.display = 'none';
      e.ecoute[nom](ev); await attendre();
      expect([e.demandes.length, e.partis.length]).toEqual([1, 0]);
      e.accueil.style.display = '';
      e.ecoute[nom](ev); await attendre();
      expect(e.partis.length).toBe(1);
    }
    // premier affichage et onglet caché : pas de seconde demande
    const e = await ouvrir({ reponse: texte(ANCIENNE) });
    e.ecoute.pageshow({ persisted: false }); e.document.hidden = true; e.ecoute.visibilitychange({});
    expect(e.demandes.length).toBe(1);
  });
  it('la construction met la même version dans la page et dans version.txt, avant le jeu', () => {
    const p = versionPubliee(NEUVE);
    const sortie = p.transformIndexHtml(page), ecrits = [];
    p.generateBundle.call({ emitFile: f => ecrits.push(f) });
    expect(sortie).toContain(`})("${NEUVE}");`);
    expect(sortie).not.toContain('__BUILD__');
    expect(ecrits).toEqual([{ type: 'asset', fileName: 'version.txt', source: NEUVE }]);
    expect(page.indexOf('<script id="maj">')).toBeLessThan(page.indexOf('</head>'));
  });
});
