// T1100 : la page de charge est l'index.html du jeu, plus son écran, sans rien qui parle à internet.
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageDeCharge } from '../charge/vite.config';

const lire = n => fs.readFileSync(new URL(n, import.meta.url), 'utf8');
const jeu = lire('../index.html'), ecran = lire('../charge/ecran.html');

describe('la page de charge', () => {
  it('se greffe encore sur index.html, sans ses scripts de mise à jour', () => {
    const h = pageDeCharge(jeu, ecran);
    expect(h).toContain('<title>Test de charge</title>');
    expect(h).toContain("connect-src 'self' data: blob:");
    expect(h).toContain('/charge/page.ts');
    for (const absent of ['id="maj"', 'id="recharge"', '/src/main.ts']) { expect(jeu).toContain(absent); expect(h).not.toContain(absent); }
    expect(h.indexOf('id="essai"')).toBeGreaterThan(h.indexOf('<body'));
  });
  it('s\'arrête si index.html a changé de forme', () => {
    expect(() => pageDeCharge(jeu.replace('/src/main.ts', '/src/autre.ts'), ecran)).toThrow(/T1100/);
  });
  it('le jeu ne connaît pas la page', () => {
    expect(jeu).not.toMatch(/charge\/page|id="essai"/);
  });
});

describe('le réseau fermé', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  it('ne laisse passer que les paquets posés à côté', async () => {
    const partis = [], fetch = vi.fn(async u => { partis.push(String(u)); return new Response('ok'); });
    vi.stubGlobal('window', { fetch }); vi.stubGlobal('location', { origin: 'https://ici.test' }); vi.stubGlobal('document', { baseURI: 'https://ici.test/a/' });
    await import('../charge/isole.ts');
    const statut = async u => (await window.fetch(u)).status;
    expect(await statut('tex/p2.bin')).toBe(200);
    for (const u of ['leaderboard', 'https://ailleurs.test/tex/p2.bin', '/version.txt', 'wss://ailleurs.test/', 'tex/../leaderboard']) expect(await statut(u)).toBe(404);
    expect(partis).toEqual(['tex/p2.bin']);
  });
});
