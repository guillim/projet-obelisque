// T1493 : la copie d'essai de la matière. Sans la variable de construction rien ne change ; avec elle, l'état vient du `#` puis du stockage
// (qui peut lever), les fichiers sont demandés sans chaîne de requête et un refus ou une erreur finit dans le rapport.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaquetZone } from '../src/zones/paquet';

const vide = { mailles: [], mats: [] } as unknown as PaquetZone, gl = { getParameter: () => 4096 } as unknown as WebGL2RenderingContext;
const stockage = (v: Map<string, string>) => ({ getItem: (k: string) => v.get(k) ?? null, setItem: (k: string, x: string) => { v.set(k, x); }, removeItem: (k: string) => { v.delete(k); } });
async function copie(hash: string, essai: boolean, memoire: unknown = stockage(new Map())) {
  vi.resetModules(); vi.stubGlobal('__ESSAI__', essai); vi.stubGlobal('location', { hash, search: '', reload: vi.fn() }); vi.stubGlobal('sessionStorage', memoire);
  return { e: await import('../src/cuit-essai'), m: await import('../src/cuit-matiere'), c: await import('../src/cuit') };
}
afterEach(() => { vi.unstubAllGlobals(); });

describe('copie d\'essai de la matière (T1493)', () => {
  it('sans la variable de construction, une page sans chaîne de requête ne demande rien, même avec `#matiere`', async () => {
    const fetch = vi.fn(() => new Promise(() => {})); vi.stubGlobal('fetch', fetch);
    const { e, m, c } = await copie('#matiere', false);
    expect(e.ESSAI).toBe(false);
    expect(m.photographier('royale', vide).next().done).toBe(true); expect(c.cuire('royale', vide).next().done).toBe(true); expect(fetch).not.toHaveBeenCalled();
  });
  it('dans la copie : allumé par défaut, éteint par `#eteint` ou par le stockage, et un stockage qui lève n\'arrête rien', async () => {
    const fetch = vi.fn(() => new Promise(() => {})); vi.stubGlobal('fetch', fetch); vi.stubGlobal('createImageBitmap', vi.fn());
    const oui = await copie('', true);
    expect(oui.e.essaiAllume()).toBe(true); expect(oui.m.photographier('royale', vide).next().done).toBe(false); expect(oui.c.cuire('royale', vide).next().done).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(3);
    const non = await copie('#eteint', true);
    expect(non.e.essaiAllume()).toBe(false); expect(non.m.photographier('royale', vide).next().done).toBe(true); expect(fetch).toHaveBeenCalledTimes(3);
    const memoire = new Map([['obelisque.essai', 'eteint']]);
    expect((await copie('', true, stockage(memoire))).e.essaiAllume()).toBe(false);
    expect((await copie('#matiere', true, stockage(memoire))).e.essaiAllume()).toBe(true);
    const leve = () => { throw new Error('stockage interdit'); };
    const sans = await copie('', true, { getItem: leve, setItem: leve, removeItem: leve });
    expect(sans.e.essaiAllume()).toBe(true); expect(() => sans.e.choisirEssai(false)).not.toThrow(); expect(location.hash).toBe('eteint'); expect(location.reload).toHaveBeenCalled();
  });
  it('un refus du fichier se dit avec son code dans les lignes du rapport, et les deux mesures y restent', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 }))); vi.stubGlobal('createImageBitmap', vi.fn()); vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memoire = new Map<string, string>(), { e, m } = await copie('', true, stockage(memoire));
    const g = m.photographier('royale', vide); let r = g.next();
    while (!r.done) { await new Promise(o => setTimeout(o, 1)); r = g.next(); }
    expect(r.value).toBeNull();
    await expect(e.recuEssai('cuit/x.webp')).rejects.toThrow('HTTP 403 sur cuit/x.webp');
    e.garderMesure(true, 'A'); e.garderMesure(false, 'B');
    const l = e.lignesEssai(gl).join('\n');
    expect(l).toContain('matière non posée : une image a manqué'); expect(l).toContain('« cuit + matière » : A'); expect(l).toContain('« éteint » : B');
    // après un rechargement, les deux mesures reviennent du stockage
    expect((await copie('#eteint', true, stockage(memoire))).e.lignesEssai(gl).join('\n')).toContain('« cuit + matière » : A');
  });
});
