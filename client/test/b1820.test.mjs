// B1820 : les défauts de la page PSEUDO trouvés à la relecture, sans navigateur : vraies routes du serveur (en mémoire), vrai câblage de
// jeu/records.ts, page imitée par des éléments factices. Codes et clés inventés ou tirés ici.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { baseMemoire } from '../../server/base';
import { ouvrirLeaderboard } from '../../server/leaderboard';
import { serveurHttp } from '../../server/page';
import { codeComplet, lireCode } from '../src/jeu/envois';
import { tourEnVoiture } from './courses';

/** Un élément factice ; `ecrits` compte les réécritures de son texte. */
function noeud() {
  const ecoutes = {}, enfants = {}, classes = new Set(); let texte = '';
  return {
    value: '', hidden: true, style: {}, classes, ecrits: 0, champs: null, html: '',
    get textContent() { return texte; }, set textContent(v) { texte = v; this.ecrits++; },
    get innerHTML() { return this.html; },
    // une carte neuve : ses champs et ses lignes repartent de zéro
    set innerHTML(v) { this.html = v; this.champs = null; for (const k of Object.keys(enfants)) delete enfants[k]; },
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, oui) => void (oui ? classes.add(c) : classes.delete(c)) },
    addEventListener: (n, f) => { ecoutes[n] = f; }, lancer: n => ecoutes[n]?.({ preventDefault() {} }), blur() {}, append() {},
    querySelector: s => (enfants[s] ??= noeud()),
    querySelectorAll() { return (this.champs ??= [noeud(), noeud()]); },
  };
}
const corps = [], envois_ = [], tour = tourEnVoiture();
let lb, serveur, records, fiche, page, boite;
const jusqua = async f => { for (let i = 0; i < 2000 && !f(); i++) await new Promise(r => setTimeout(r, 5)); if (!f()) throw new Error('rien'); };
const valider = () => boite.querySelector('form').onsubmit({ preventDefault() {} });
const champs = () => boite.querySelectorAll('input');

beforeAll(async () => {
  let h = 1e9;
  lb = ouvrirLeaderboard(baseMemoire(), () => {}, false, () => (h += 360_000));
  serveur = serveurHttp((q, r) => lb.http(q, r)); await new Promise(r => serveur.listen(0, r));
  const port = serveur.address().port, aller = globalThis.fetch;
  vi.stubGlobal('document', { createElement: () => noeud(), head: { append() {} }, body: { append: n => corps.push(n) }, activeElement: null, execCommand: () => false, addEventListener() {} });
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', host: `localhost:${port}` });
  vi.stubGlobal('fetch', (u, o) => { const url = String(u).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`); envois_.push(url.replace(/^.*\/\/[^/]+/, '')); return aller(url, o); });
  records = await import('../src/jeu/records');
  fiche = await import('../src/jeu/fiche-pseudo');
  page = await import('../src/jeu/page-pseudo');
});
afterAll(() => { serveur.close(); vi.unstubAllGlobals(); });
const autre = (i, o) => ({ n: 'Autre' + i, k: 'telephone-essai-' + i + '-000000', ...o });

describe('B1820', () => {
  it('un code incomplet ou au signe inconnu ne part pas, et la carte le dit', async () => {
    const e = records.envois, n = envois_.length;
    fiche.demanderCode(e, 'Léo', fiche.fermerFiche); boite = corps[0];
    for (const v of ['ABC', 'ABCD-EF2', 'ABCD-EF23Щ', 'ABCD-EF2O', 'Code : ABCD-EF23']) {
      champs()[1].value = v; valider(); expect([v, boite.querySelector('.m').textContent]).toEqual([v, 'Le code a 8 signes, sans O, I, 0 ni 1.']);
      expect([v, await e.reprendre('Léo', v)]).toEqual([v, 'code']);
    }
    champs()[1].value = '  '; valider(); expect(boite.querySelector('.m').textContent).toBe('Il faut le pseudo et le code.');
    expect(envois_.length).toBe(n);
    fiche.fermerFiche();
  });
  it('chiffres arabes, persans, devanagari et lettres cyrilliques jumelles sont lus ; un autre signe reste', () => {
    for (const s of ['ABCD-EF23', 'АВСD-ЕF٢٣', 'abcd-ef۲۳', 'ABCD EF२३']) expect([s, lireCode(s), codeComplet(s)]).toEqual([s, 'ABCD-EF23', true]);
    expect(lireCode('ЅЈКМНРТУ')).toBe('SJKM-HPTY'); expect(lireCode('ХАВЕ-٤٥٦٧')).toBe('XABE-4567');
    expect([lireCode('ABCDEF23Щ'), codeComplet('ABCDEF23Щ'), codeComplet('ABCDEF2Ж')]).toEqual(['ABCDEF23Щ', false, false]);
  });
  it('copie refusée : le code sélectionné n’est pas réécrit ensuite', async () => {
    const els = {}, el = id => (els[id] ??= noeud()); let ecritsAuChoix = -1;
    vi.stubGlobal('navigator', {}); vi.stubGlobal('getSelection', () => ({ selectAllChildren: n => { ecritsAuChoix = n.ecrits; } }));
    const e = { possible: true, pseudo: () => 'Panda', code: () => 'ABCD-EF23', nommer() {}, reprendre: async () => 'ok' };
    page.pagePseudo(el, e, () => {}).peindre();
    el('codeCopier').lancer('click'); await new Promise(r => setTimeout(r, 10));
    expect(el('codeAide').textContent).toMatch(/^La copie n’a pas marché/);
    expect([el('codeVu').textContent, el('codeVu').ecrits]).toEqual(['ABCD-EF23', ecritsAuChoix]);
  });
  it('le code réservé pendant qu’on en tape un autre attend la fermeture de la carte ; une carte qui a le code le propose', async () => {
    const e = records.envois;
    fiche.demanderCode(e, 'Hibou', fiche.fermerFiche); const carte = boite.innerHTML, code = champs()[1];
    code.value = 'ABC';
    e.nommer('Panda'); e.noter('tour', tour.s, tour.tr);
    await jusqua(() => e.code('Panda'));
    expect([boite.innerHTML, champs()[1].value, boite.classes.has('on')]).toEqual([carte, 'ABC', true]);
    fiche.fermerFiche();
    expect([boite.classes.has('on'), boite.querySelector('.code').textContent]).toEqual([true, e.code('Panda')]);
    fiche.fermerFiche(); expect(boite.classes.has('on')).toBe(false);
    // la carte ouverte sur ce pseudo, ou dès qu'on le tape, propose le code gardé et ne parle plus d'un autre téléphone
    fiche.demanderCode(e, 'Panda', fiche.fermerFiche);
    expect([champs()[1].value, boite.querySelector('.aide').textContent]).toEqual([e.code('Panda'), 'Les deux téléphones gardent ce pseudo, cinq au plus.']);
    champs()[0].value = 'Hibou'; champs()[0].oninput();
    expect(champs()[1].value).toBe(''); expect(boite.querySelector('.aide').textContent).toMatch(/^Sur l’ancien téléphone/);
    champs()[1].value = 'WXYZ'; champs()[0].value = 'Panda'; champs()[0].oninput();
    expect(champs()[1].value).toBe('WXYZ');
    fiche.fermerFiche();
  });
  it('le code accepté, la question d’un pseudo restée en attente est abandonnée, pas le code d’une réservation', async () => {
    const e = records.envois; let vues = 0;
    const lent = tourEnVoiture(undefined, 14), [etat, r] = await lb.deposer({ e: 'tour', s: lent.s, tr: lent.tr, v: 'essai', ...autre(1) });
    expect(etat).toBe(200);
    fiche.demanderCode(e, 'Autre1', fiche.fermerFiche); champs()[1].value = r.code;
    fiche.apresSaisie(() => vues++, true); fiche.apresSaisie(() => { vues += 10; });
    valider(); await jusqua(() => vues);
    expect(vues).toBe(10);
    fiche.fermerFiche(); expect(vues).toBe(10);
  });
});
