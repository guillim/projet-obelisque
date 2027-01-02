// T1464 : la page d'essai du match : la greffe sur index.html, le réseau fermé, le compte des images, le dossier à publier.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageDEssai } from '../essai/greffe';
import { Mesure, cases } from '../essai/mesure';
import { MAX, assembler } from '../essai/assembler.mjs';
import { ORDRE } from '../../shared/match-types';
import * as detour from '../essai/traits';
import * as match from '../../shared/match';

const lire = n => fs.readFileSync(new URL(n, import.meta.url), 'utf8');
const jeu = lire('../index.html'), ecran = lire('../essai/ecran.html');

describe('la page d\'essai', () => {
  it('se greffe sur index.html : titre suivi de sa description, sans mise à jour ni aperçu du jeu', () => {
    const h = pageDEssai(jeu, ecran);
    expect(h.startsWith('<!DOCTYPE html>')).toBe(true);
    const m = h.match(/<title>PSG – Arsenal, essai<\/title>\n<meta name="claude:search" content="([^"]+)">/);
    expect(m[1].length).toBeLessThan(600);
    expect(h.match(/claude:search/g)).toHaveLength(1);
    expect(h).toContain("connect-src 'self' data: blob:");
    expect(h).toContain('/essai/page.ts');
    expect(h).toContain('viewport-fit=cover');
    for (const absent of ['id="maj"', 'id="recharge"', '/src/main.ts', 'og:url']) { expect(jeu).toContain(absent); expect(h).not.toContain(absent); }
    for (const s of ['safe-area-inset-top', 'safe-area-inset-bottom', 'safe-area-inset-left', 'safe-area-inset-right']) expect(ecran).toContain(s);
  });
  it('s\'arrête si index.html a changé de forme, et le jeu ne la connaît pas', () => {
    expect(() => pageDEssai(jeu.replace('/src/main.ts', '/src/autre.ts'), ecran)).toThrow(/T1464/);
    expect(jeu).not.toMatch(/essai\/page|id="essai"/);
  });
  it('a un nom par sorte de trait', () => { expect(detour.SORTES.length).toBe(Object.keys(ORDRE).length); });
  it('redonne tout ce que match-traits.ts demande à shared/match', () => {
    const noms = [...lire('../src/jeu/match-traits.ts').matchAll(/^import \{([^}]*)\} from '@shared\/match';/gm)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(x => x && !x.startsWith('type ')));
    expect(noms).toContain('jouerTrait');
    for (const n of noms) expect(detour[n], n).toBeTypeOf('function');
    // seul jouerTrait est remplacé : le reste est la fonction du jeu elle-même
    for (const n of noms) if (n !== 'jouerTrait') expect(detour[n], n).toBe(match[n]);
  });
});

describe('le réseau fermé', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  it('ne laisse passer que les paquets posés à côté, et note ceux qui manquent', async () => {
    const partis = [], fetch = vi.fn(async u => { partis.push(String(u)); return new Response('', { status: String(u).includes('absent') ? 403 : 200 }); });
    vi.stubGlobal('window', { fetch }); vi.stubGlobal('location', { origin: 'https://ici.test' }); vi.stubGlobal('document', { baseURI: 'https://ici.test/a/' });
    vi.stubGlobal('addEventListener', () => {});
    await import('../essai/isole.ts');
    const { fautes } = await import('../essai/journal.ts');
    const statut = async u => (await window.fetch(u)).status;
    expect(await statut('tex/p2.txt')).toBe(200);
    expect(await statut('match/parc-v1.txt')).toBe(200);
    for (const u of ['leaderboard', 'https://ailleurs.test/tex/p2.txt', 'version.txt', 'zones/a.txt']) expect(await statut(u)).toBe(404);
    expect(fautes).toEqual([]);
    expect(await statut('match/tete-absent.txt')).toBe(403);
    expect(fautes).toEqual(['tete-absent.txt : HTTP 403']);
    expect(partis).toEqual(['tex/p2.txt', 'match/parc-v1.txt', 'match/tete-absent.txt']);
  });
});

describe('le compte des images', () => {
  const jouer = (m, t0, n, d, k) => { let t = t0; for (let i = 0; i < n; i++) m.image(t += d, k); return t; };
  it('sépare les moments et trouve la seconde la plus basse', () => {
    const m = new Mesure();
    let t = jouer(m, 0, 301, 10, 1);
    // une demi-seconde à 25 ms au milieu du jeu : la pire seconde en compte 20 plus 50 images
    t = jouer(m, t, 20, 25, 1);
    t = jouer(m, t, 200, 10, 1);
    jouer(m, t, 60, 40, 2);
    const [entree, jeuM, buts] = m.moments;
    expect(entree.n).toBe(0);
    expect(jeuM.n).toBe(520);
    expect(jeuM.lentes).toBe(20);
    expect(jeuM.tresLentes).toBe(0);
    expect(jeuM.basse).toBeGreaterThan(69);
    expect(jeuM.basse).toBeLessThan(71);
    expect(buts.n).toBe(60);
    expect(buts.tresLentes).toBe(60);
    expect(buts.basse).toBeCloseTo(25, 0);
    expect(cases(entree)[0]).toBe('–');
    expect(cases(buts)).toEqual(['25', '25', '100,0 %', '100,0 %', '40 ms', '2 s']);
    expect(m.total().n).toBe(580);
  });
  it('n\'invente pas d\'image lente après une coupure, ni de seconde pleine avant une seconde', () => {
    const m = new Mesure();
    const t = jouer(m, 0, 30, 16, 1);
    m.coupure();
    jouer(m, t + 30000, 30, 16, 1);
    expect(m.moments[1].n).toBe(58);
    expect(m.moments[1].pire).toBe(16);
    expect(m.moments[1].basse).toBe(Infinity);
  });
});

describe('le dossier à publier', () => {
  const monter = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'essai-')), publics = path.join(d, 'public'), ecrire = (f, n) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), 'x'.repeat(n)); };
    ecrire('page.html', 5); ecrire('public/tex/a.txt', 3); ecrire('public/tex/inutile.txt', 3);
    for (const f of ['table-v2', 'commun-v2', ...Array.from({ length: 22 }, (_, i) => `forme-${i}-v2`)]) ecrire(`public/match/tete-${f}.txt`, 2);
    fs.writeFileSync(path.join(d, 'liste.txt'), '# commentaire\ntex/a.txt\n');
    return { d, args: { page: path.join(d, 'page.html'), publics, liste: path.join(d, 'liste.txt'), sortie: path.join(d, 'sortie') } };
  };
  it('ne prend que la liste et les têtes, et écrit fichiers.tsv à côté', () => {
    const { d, args } = monter();
    const l = assembler(args);
    expect(l.map(x => x[0]).slice(0, 2)).toEqual(['index.html', 'tex/a.txt']);
    expect(l).toHaveLength(26);
    expect(fs.existsSync(path.join(args.sortie, 'tex/inutile.txt'))).toBe(false);
    expect(fs.existsSync(path.join(args.sortie, 'fichiers.tsv'))).toBe(false);
    expect(fs.readFileSync(path.join(d, 'fichiers.tsv'), 'utf8').split('\n')[0]).toBe('index.html\t5');
    assembler(args);
    fs.writeFileSync(path.join(args.sortie, 'autre'), '');
    expect(() => assembler(args)).toThrow(/autre chose/);
    fs.rmSync(d, { recursive: true });
  });
  it('s\'arrête sur un paquet ou des têtes qui manquent', () => {
    const { d, args } = monter();
    fs.rmSync(path.join(args.publics, 'match/tete-forme-3-v2.txt'));
    expect(() => assembler(args)).toThrow(/têtes/);
    fs.writeFileSync(path.join(args.publics, 'match/tete-forme-3-v2.txt'), '');
    fs.rmSync(path.join(args.publics, 'tex/a.txt'));
    expect(() => assembler(args)).toThrow(/tex\/a\.txt/);
    fs.rmSync(d, { recursive: true });
    expect(MAX).toEqual({ fichiers: 256, fichier: 33554432, total: 67108864 });
  });
});
