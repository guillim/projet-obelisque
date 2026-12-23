// T52 : lecteur KTX2 du paquet de textures photo. Le fichier d'essai est construit ici, octet par octet, comme
// tools/tex/pack.py l'écrit (en-tête, index des niveaux, niveaux du plus petit au plus grand).
import { describe, expect, it, vi } from 'vitest';
import { deBase64, lireKtx2 } from '../src/hd';

function ktx2(vk: number, w: number, h: number, tailles: number[], sc = 0): ArrayBuffer {
  const debut = 80 + 24 * tailles.length, total = debut + tailles.reduce((s, n) => s + n, 0), buf = new ArrayBuffer(total), d = new DataView(buf);
  [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A].forEach((v, i) => d.setUint8(i, v));
  [vk, 1, w, h, 0, 0, 1, tailles.length, sc].forEach((v, i) => d.setUint32(12 + 4 * i, v, true));
  let pos = debut;
  for (let i = tailles.length - 1; i >= 0; i--) { d.setUint32(80 + 24 * i, pos, true); d.setUint32(88 + 24 * i, tailles[i], true); new Uint8Array(buf, pos, tailles[i]).fill(i + 1); pos += tailles[i]; }
  return buf;
}

describe('T52 lecteur KTX2', () => {
  it('lit format, taille et niveaux (le niveau 0 est le plus grand, rangé en dernier)', () => {
    const k = lireKtx2(ktx2(165, 12, 12, [64, 16, 16, 16]));
    expect([k.format, k.bloc]).toEqual([0x93B4, 6]);   // COMPRESSED_RGBA_ASTC_6x6_KHR
    expect([k.largeur, k.hauteur, k.niveaux.length]).toEqual([12, 12, 4]);
    expect(k.niveaux.map(n => [n.width, n.height, n.data.length, n.data[0]])).toEqual([[12, 12, 64, 1], [6, 6, 16, 2], [3, 3, 16, 3], [1, 1, 16, 4]]);
    expect(lireKtx2(ktx2(171, 8, 8, [16])).format).toBe(0x93B7);
    expect(() => lireKtx2(ktx2(37, 2, 2, [16, 4]))).toThrow('non pris en charge');   // RVBA : plus de chemin de test
  });
  it('refuse ce qui n\'est pas un KTX2 (page d\'erreur) et un fichier tronqué', () => {
    expect(() => lireKtx2(new TextEncoder().encode('<!doctype html>'.padEnd(300, ' ')).buffer as ArrayBuffer)).toThrow('pas un KTX2');
    expect(() => lireKtx2(new ArrayBuffer(40))).toThrow('pas un KTX2');
    const bon = ktx2(165, 12, 12, [64, 16]);
    expect(() => lireKtx2(bon.slice(0, bon.byteLength - 8))).toThrow('KTX2 tronqué');
  });
  it('variante .txt : base64 ASCII rendu octet pour octet, toute autre réponse refusée', () => {
    const bon = new Uint8Array(ktx2(165, 12, 12, [64, 16])), txt = btoa(String.fromCharCode(...bon)) + '\n';
    const k = lireKtx2(deBase64(new TextEncoder().encode(txt).buffer as ArrayBuffer));
    expect([...new Uint8Array(deBase64(new TextEncoder().encode(txt).buffer as ArrayBuffer))]).toEqual([...bon]);
    expect(k.niveaux.map(n => n.data.length)).toEqual([64, 16]);
    expect(() => deBase64(new TextEncoder().encode('<!doctype html><title>erreur</title>').buffer as ArrayBuffer)).toThrow('pas un KTX2');
  });
  it('refuse un format inconnu ou une supercompression', () => {
    expect(() => lireKtx2(ktx2(133, 8, 8, [16]))).toThrow('non pris en charge');       // BC1 : pas dans le paquet
    expect(() => lireKtx2(ktx2(165, 12, 12, [64], 2))).toThrow('non pris en charge');  // zstd : pas de décompresseur dans la page
  });
});

describe('T113 (B261) : attente de la finesse', () => {
  it('photos écartées (?hd=0) au minimum : le paquet des personnes, lui, attend toujours', async () => {
    vi.stubGlobal('location', { search: '?hd=0', protocol: 'https:' });
    const { hdAttendFinesse, hdDemarrer, hdEtat, hdFini, hdSuite } = await import('../src/hd');
    hdSuite(async ({ stable }) => { await stable; });
    expect(hdAttendFinesse()).toBe(false);
    void hdDemarrer({} as never, {} as never, {} as never, () => true);
    await new Promise(f => setTimeout(f, 0));
    expect([hdEtat().etat, hdFini(), hdAttendFinesse()]).toEqual(['ignore', false, true]);
    vi.unstubAllGlobals();
  });
});
