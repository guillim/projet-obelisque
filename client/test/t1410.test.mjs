// T1410 : la page PSEUDO de l'accueil et les codes gardés par pseudo, contre les vraies routes du serveur (en mémoire), sans navigateur : la page
// du navigateur est imitée par des éléments factices. En `.mjs` comme leaderboard.test.mjs. Tous les codes sont inventés ou tirés ici.
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { baseMemoire } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { serveurHttp } from '../../server/page';
import { creerEnvois, lireCode } from '../src/jeu/envois';
import { COPIE_MS, copier, pagePseudo } from '../src/jeu/page-pseudo';
import { demanderCode } from '../src/jeu/fiche-pseudo';
import { courseStade, STADE, tourEnVoiture } from './courses';

const serveurs = [];
afterAll(() => { for (const s of serveurs) s.close(); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const tour = tourEnVoiture(), mieux = tourEnVoiture(undefined, 14), sprint = courseStade(STADE[0]);
async function serveur() {
  const lb = ouvrirLeaderboard(baseMemoire(), () => {}, false, () => 1e9), s = serveurHttp((q, r) => lb.http(q, r));
  serveurs.push(s); await new Promise(r => s.listen(0, r)); return `http://127.0.0.1:${s.address().port}`;
}
const memoire = (debut = {}) => { const m = new Map(Object.entries(debut)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) }; };
let graine = 1;
function telephone(api, m = memoire()) {
  const g = graine++, vu = { codes: [], demandes: [], envois: [] };
  const e = creerEnvois({
    api, memoire: m, version: 'essai', alea: n => Uint8Array.from({ length: n }, (_, i) => (i * 7 + g) % 256),
    aller: (u, o) => { vu.envois.push([u, o?.body ?? '']); return fetch(u, o); },
    plusTard: () => {}, demander: p => vu.demandes.push(p), reserve: (n, c) => vu.codes.push([n, c]), refuse: () => {},
  });
  return { e, m, vu };
}
const jusqua = async f => { for (let i = 0; i < 2000 && !f(); i++) await new Promise(r => setTimeout(r, 5)); if (!f()) throw new Error('rien'); };
/** Un pseudo réservé par un vrai temps ; rend son code. */
async function reserver(t, nom, epreuve = 'tour', c = tour) {
  await t.e.ouvrir(); t.e.nommer(nom); const n = t.vu.codes.length; t.e.noter(epreuve, c.s, c.tr); await jusqua(() => t.vu.codes.length > n); return t.vu.codes[n][1];
}

describe('un code par pseudo', () => {
  it('le code de l’ancien pseudo reste quand le nouveau est réservé, et se retrouve au retour, même après rechargement', async () => {
    const t = telephone(await serveur()), a = await reserver(t, 'Léo');
    const b = await reserver(t, 'Mouette', 'sprint', sprint);
    expect(a).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/); expect(b).not.toBe(a);
    const u = telephone(null, t.m).e;
    expect([u.code('Léo'), u.code('leo'), u.code('Mouette'), u.code('Hibou')]).toEqual([a, a, b, null]);
  });
  it('relit l’ancien format, et le garde quand un autre code arrive', async () => {
    const t = telephone(await serveur(), memoire({ 'obelisque.name': 'Panda', 'obelisque.code': '{"n":"Panda","code":"ABCD-EF23"}' }));
    expect(t.e.code('Panda')).toBe('ABCD-EF23');
    const b = await reserver(t, 'Hibou');
    expect([t.e.code('Panda'), t.e.code('Hibou')]).toEqual(['ABCD-EF23', b]);
  });
  it('de retour à l’ancien pseudo, le serveur n’est pas prié de changer son code', async () => {
    const t = telephone(await serveur()), a = await reserver(t, 'Léo', 'tour', mieux);
    await reserver(t, 'Mouette', 'sprint', sprint);
    t.e.nommer('Léo'); const n = t.vu.envois.length; t.e.noter('tour', tour.s, tour.tr); await jusqua(() => t.vu.envois.length > n && t.e.meilleurs('tour')[0]?.[1] === tour.s);
    expect(JSON.parse(t.vu.envois[n][1]).sc).toBeUndefined();
    expect([t.vu.codes.length, t.e.code('Léo')]).toEqual([2, a]);
  });
  it('mémoire abîmée ou pseudo au nom d’une propriété d’objet : pas de code, pas d’erreur', () => {
    for (const v of ['5', '"x"', '{', '{"tous":7}', '{"n":"Panda","code":4}', '{}']) { const { e } = telephone(null, memoire({ 'obelisque.code': v })); expect(e.code('Panda'), v).toBeNull(); expect(e.code('constructor'), v).toBeNull(); }
  });
});

describe('reprise sur un second téléphone', () => {
  it('le code collé avec des espaces rend le pseudo ; le premier le garde aussi', async () => {
    const url = await serveur(), un = telephone(url), deux = telephone(url), c = await reserver(un, 'Léo');
    expect(await deux.e.reprendre('Léo', 'AAAA-AAAA')).toBe('code'); expect(deux.e.code('Léo')).toBeNull();
    expect(await deux.e.reprendre('Léo', `  ${c.toLowerCase().replace('-', ' – ')} \n`)).toBe('ok');
    expect([deux.e.pseudo(), deux.e.code('Léo')]).toEqual(['Léo', c]);
    // T1420 : le temps du premier part toujours, sans qu'on lui demande rien
    un.e.noter('sprint', sprint.s, sprint.tr); await jusqua(() => un.e.meilleurs('sprint')[0]?.[1] === sprint.s); expect(un.vu.demandes).toEqual([]);
  });
  it('lireCode : espaces, tirets et largeur des signes', () => {
    for (const s of ['ABCD-EF23', ' abcd ef23\n', 'A B C D E F 2 3', 'ABCD\u00A0\u2011EF23', 'ＡＢＣＤ－ＥＦ２３']) expect(lireCode(s), s).toBe('ABCD-EF23');
    expect(lireCode(' - ')).toBe('');
  });
  it('le code ne part que vers /pseudo, jamais dans une adresse', async () => {
    const url = await serveur(), un = telephone(url), c = await reserver(un, 'Léo'), nu = c.replace('-', '');
    await reserver(un, 'Mouette', 'sprint', sprint); await un.e.reprendre('Léo', c);
    const avec = un.vu.envois.filter(x => x.join(' ').replaceAll('-', '').includes(nu));
    expect(avec.map(x => x[0])).toEqual([`${url}/pseudo`]);
  });
  it('seul envois.ts nomme la mémoire du code ; aucun fichier du rapport ne lit la mémoire du téléphone', () => {
    const dossier = new URL('../src/', import.meta.url), lire = f => readFileSync(new URL(f, dossier), 'utf8');
    const tous = readdirSync(dossier, { recursive: true }).filter(f => f.endsWith('.ts'));
    expect(tous.filter(f => lire(f).includes('obelisque.code'))).toEqual(['jeu/envois.ts']);
    for (const f of ['jeu/rapport.ts', 'jeu/rapport-lignes.ts']) expect(lire(f), f).not.toMatch(/localStorage|envois|page-pseudo/);
  });
});

/** Un élément factice : ce que la page PSEUDO et la carte du code en utilisent. */
function noeud() {
  const ecoutes = {}, enfants = {}, classes = new Set();
  return {
    textContent: '', value: '', hidden: true, innerHTML: '', style: {}, classes,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, oui) => void (oui ? classes.add(c) : classes.delete(c)) },
    addEventListener: (n, f) => { ecoutes[n] = f; }, lancer: n => ecoutes[n]?.({ preventDefault() {} }), blur() {}, append() {},
    querySelector: s => (enfants[s] ??= noeud()), champs: null,
    querySelectorAll() { return (this.champs ??= [noeud(), noeud()]); },
  };
}
function monter(e) {
  const els = {}, el = id => (els[id] ??= noeud()), etapes = [];
  return { el, els, etapes, page: pagePseudo(el, e, s => etapes.push(s)) };
}
function document_() { const corps = []; vi.stubGlobal('document', { createElement: () => noeud(), head: { append() {} }, body: { append: n => corps.push(n) }, activeElement: null, execCommand: () => false }); return corps; }
// le module garde sa carte d'un essai à l'autre : on la retient à sa création
let carte = null;
const ouvrirCarte = f => { const corps = document_(); f(); carte ??= corps[0]; return carte; };

describe('la page PSEUDO', () => {
  it('sans serveur possible, le bouton reste caché ; avec, il montre le pseudo', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toMatch(/id="monPseudo" hidden>/);
    expect(monter(telephone(null).e).els.monPseudo).toBeUndefined();
    const p = monter(telephone('http://x', memoire({ 'obelisque.name': 'Panda' })).e); p.page.peindre();
    expect([p.els.monPseudo.hidden, p.els.monPseudo.querySelector('small').textContent]).toEqual([false, 'Panda']);
  });
  it('change de pseudo avec les règles de names.ts, et dit ce que deviennent les records d’un pseudo réservé', async () => {
    const t = telephone(await serveur()), a = await reserver(t, 'Léo'), p = monter(t.e); t.e.surChangement(p.page.peindre);
    const valider = v => { p.els.nom.value = v; p.els.nomForm.lancer('submit'); return p.els.nomMsg.textContent; };
    p.els.monPseudo.lancer('click'); expect([p.etapes, p.els.nom.value]).toEqual([['nom'], 'Léo']); p.page.peindre();
    expect([p.els.codeVu.textContent, p.els.codeVu.hidden, p.els.codeCopier.hidden]).toEqual([a, false, false]);
    expect(valider('a')).toBe('Il faut au moins 2 caractères.'); expect(valider('<b>x</b>')).toMatch(/^Seulement des lettres/); expect(valider('x'.repeat(17))).toMatch(/^Trop long/);
    expect([t.e.pseudo(), p.els.nomMsg.classes.has('faute')]).toEqual(['Léo', true]);
    expect(valider('LEO')).toBe('C’est noté : tu es « LEO ».'); expect(p.els.codeVu.textContent).toBe(a);
    expect(valider('  Hibou ')).toBe('C’est noté : tu es « Hibou ». Les records de « LEO » restent sous ce nom ; « Hibou » aura son propre code.');
    expect([t.e.pseudo(), p.els.codeVu.hidden, p.els.codeVu.textContent, p.els.codeCopier.hidden]).toEqual(['Hibou', true, '', true]);
    expect(p.els.codeAide.textContent).toBe('Pas de code sur ce téléphone. Pseudo neuf : il arrive au premier résultat classé. Pseudo déjà sur un autre téléphone : lis le code là-bas (PSEUDO), puis touche « J’ai un code ».');
    expect(valider('Panda')).toBe('C’est noté : tu es « Panda ».');
    valider('Léo'); expect(p.els.codeVu.textContent).toBe(a);
  });
  it('« Copié » seulement quand la copie a eu lieu ; refusée, la page dit comment faire', async () => {
    vi.useFakeTimers(); document_();
    const essai = async (presse, commande) => {
      const choisis = []; vi.stubGlobal('navigator', { clipboard: presse }); vi.stubGlobal('getSelection', () => ({ selectAllChildren: n => choisis.push(n.textContent) })); document.execCommand = commande;
      const p = monter(telephone('http://x', memoire({ 'obelisque.name': 'Panda', 'obelisque.code': '{"n":"Panda","code":"ABCD-EF23"}' })).e); p.page.peindre();
      p.els.codeCopier.lancer('click'); await vi.advanceTimersByTimeAsync(10);
      return { p, choisis };
    };
    const pris = [], refus = { writeText: () => Promise.reject(new Error('NotAllowedError')) };
    const ok = await essai({ writeText: async s => void pris.push(s) }, () => false);
    expect([pris, ok.p.els.codeCopier.textContent, ok.choisis]).toEqual([['ABCD-EF23'], 'Copié', []]);
    await vi.advanceTimersByTimeAsync(COPIE_MS); expect(ok.p.els.codeCopier.textContent).toBe('Copier');
    for (const presse of [refus, undefined]) {
      const repli = await essai(presse, () => true); expect([repli.p.els.codeCopier.textContent, repli.choisis]).toEqual(['Copié', ['ABCD-EF23']]);
      const non = await essai(presse, () => false); expect(non.p.els.codeCopier.textContent).toBe('Copier'); expect(non.p.els.codeAide.textContent).toMatch(/^La copie n’a pas marché/);
      const leve = await essai(presse, () => { throw new Error('absent'); }); expect(leve.p.els.codeCopier.textContent).toBe('Copier');
    }
    expect(await copier({ textContent: 'x' })).toBe(false);
  });
  it('« J’ai un code » : la carte donne le mode d’emploi, accepte un code collé large, n’envoie qu’une fois, et la page prend le pseudo', async () => {
    const url = await serveur(), c = await reserver(telephone(url), 'Léo'), t = telephone(url), p = monter(t.e); t.e.surChangement(p.page.peindre);
    const b = ouvrirCarte(() => p.els.nomReprendre.lancer('click'));
    expect(b.innerHTML).toContain('écran d’accueil du jeu, PSEUDO, « Copier »'); expect(b.innerHTML).toContain('Les deux téléphones gardent ce pseudo, cinq au plus.'); expect(b.innerHTML).not.toContain('maxlength="12"');
    const [nom, code] = b.champs, forme = b.querySelector('form'), envoyer = () => forme.onsubmit({ preventDefault() {} });
    nom.value = 'Léo'; code.value = ' - '; envoyer(); expect(t.vu.envois).toEqual([]);
    code.value = ` ${c.replace('-', ' ')} `; envoyer(); envoyer(); await jusqua(() => p.els.nom.value === 'Léo');
    expect(t.vu.envois.map(x => x[0])).toEqual([`${url}/pseudo`]);
    expect([p.els.codeVu.textContent, p.els.nomMsg.textContent, b.classes.has('on')]).toEqual([c, '« Léo » est réservé à ce téléphone.', false]);
  });
  it('mauvais code : la carte le dit, reste ouverte et se renvoie', async () => {
    const url = await serveur(); await reserver(telephone(url), 'Léo'); const t = telephone(url), b = ouvrirCarte(() => demanderCode(t.e, 'Léo', () => {}));
    const [nom, code] = b.champs; expect(nom.value).toBe('Léo'); code.value = 'AAAA-AAAA';
    for (let i = 1; i < 3; i++) { b.querySelector('form').onsubmit({ preventDefault() {} }); await jusqua(() => b.querySelector('.m').textContent === 'Ce n’est pas le bon code.'); expect(t.vu.envois.length).toBe(i); }
    expect([b.classes.has('on'), t.e.pseudo()]).toEqual([true, null]);
  });
});
