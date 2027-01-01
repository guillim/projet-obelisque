// T753 : la charge d'un saut par le vrai moteur des zones (sans rendu) : finesse au minimum, redemande après un échec, raisons.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { nomPaquet, zoneOuverte, ZONES } from '@shared/zones';
import { paquet, place } from './zones-paquet.mjs';

const monde = vi.hoisted(() => ({ net: { online: false, zones: false, niveauZones: 0 } }));
vi.mock('../src/net', () => ({ net: monde.net }));
vi.mock('../src/decor/portail', () => ({ animerGrille() {}, animerPont() {} }));
vi.mock('../src/jeu/place-loin', () => ({ inscrirePlaceLoin() {}, imagePlaceLoin() {} }));
vi.mock('../src/jeu/monde', async () => {
  const T = await import('three'), { place } = await import('./zones-paquet.mjs');
  return { scene: place(), camera: new T.PerspectiveCamera(), renderer: { initTexture() {}, compileAsync: async () => {} } };
});

// au milieu de la rue Royale, et dans la Madeleine
const R = ZONES[0], X = 0, Y = 300, DE = { x: 0, y: 0 };
const patienter = (ms = 1) => new Promise(r => setTimeout(r, ms));

describe('saut à la finesse au minimum', () => {
  it('charge quand même, redemande aussitôt après un échec, et la marche garde sa règle', async () => {
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    const bon = paquet(R, []);
    let rate = () => new Response('', { status: 404 }), demandes = 0;
    vi.stubGlobal('fetch', async u => { if (!u.endsWith(nomPaquet(R))) return new Response('', { status: 404 }); demandes++; return rate(); });
    const { allerZones, attenteZones, imageDesZones, lacherCible, stepZones } = await import('../src/jeu/zones');
    const peiner = () => imageDesZones(true, true, false);
    // la boucle du jeu continue d'annoncer la finesse au minimum pendant le saut
    const attendre = () => { peiner(); return patienter(); };
    peiner(); expect(attenteZones()).toBe('finesse au minimum');

    expect(await allerZones(X, Y, DE, attendre)).toMatchObject({ quoi: 'absent' }); lacherCible(); peiner();
    rate = () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await allerZones(X, Y, DE, attendre)).toMatchObject({ quoi: 'reseau' }); lacherCible(); peiner();
    // une demande pour le 404 ; la coupure, elle, est redemandée (T755)
    const avant = demandes; expect(avant).toBeGreaterThan(2);
    rate = () => new Response(bon);
    expect(await allerZones(X, Y, DE, attendre)).toBeNull(); lacherCible();
    expect(zoneOuverte(R.nom)).toBe(true); expect(demandes).toBe(avant + 1);

    // arrivé, la finesse toujours au minimum : la zone reste ouverte
    peiner(); expect(attenteZones()).toBe('finesse au minimum');
    let t = performance.now() / 1000;
    for (let i = 0; i < 600; i++) { stepZones({ x: X, y: Y, vx: 0, vy: 0 }, t += 1 / 60, () => [1, 1, 1, 1, 1, 1, 1, 1]); peiner(); }
    expect(zoneOuverte(R.nom)).toBe(true);
    vi.unstubAllGlobals();
  }, 30000);
  // T1401 : un iPhone resté à la finesse minimale ne sortait plus de la place
  it('à pied ou en voiture, la porte devant laquelle on attend finit par s\'ouvrir ; en passant, rien ne charge', async () => {
    vi.resetModules(); vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    const bon = paquet(R, []); let demandes = 0;
    vi.stubGlobal('fetch', async u => { if (!u.endsWith(nomPaquet(R))) return new Response('', { status: 404 }); demandes++; return new Response(bon); });
    const { imageDesZones, stepZones } = await import('../src/jeu/zones'), shared = await import('@shared/zones'), loin = { x: 0, y: 0, vx: 0, vy: 0 }, porte = { x: R.x, y: R.y - 4, vx: 0, vy: 0 };
    let t = 100; const jouer = async (s, n) => { for (let i = 0; i < n; i++) { stepZones(s, t += 0.1, () => []); imageDesZones(true, true, false); await patienter(); } };
    await jouer(loin, 60); await jouer(porte, 25); await jouer(loin, 60); await jouer(porte, 25); expect(demandes).toBe(0);
    await jouer(porte, 200); expect(demandes).toBe(1); expect(shared.zoneOuverte(R.nom)).toBe(true);
    vi.unstubAllGlobals();
  }, 30000);
  // T754 : un réseau lent, à l'horloge simulée (500 ms par image)
  async function lent({ morceaux, finit = true, cachee = () => false, depart = false }) {
    vi.resetModules();
    let horloge = 1000, images = 0, flux;
    // chaque lecture avance un peu : le chantier découpe son travail à l'horloge
    vi.spyOn(performance, 'now').mockImplementation(() => (horloge += 0.05));
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' });
    vi.stubGlobal('document', { baseURI: 'http://essai/', get hidden() { return cachee(images); } });
    const texte = paquet(R, []), pas = Math.ceil(texte.length / morceaux), octets = new TextEncoder().encode(texte);
    let envoye = 0;
    vi.stubGlobal('fetch', async u => (u.endsWith(nomPaquet(R)) ? new Response(new ReadableStream({ start: c => { flux = c; } })) : new Response('', { status: 404 })));
    const jeu = await import('../src/jeu/zones'), shared = await import('@shared/zones'), vus = [];
    const attendre = async () => {
      horloge += 500; images++;
      // page quittée : rien n'arrive
      if (!cachee(images) && flux && envoye < octets.length && (finit || envoye < octets.length / 2)) {
        // sans fin : un octet à la fois
        const n = morceaux === Infinity ? 1 : pas;
        flux.enqueue(octets.slice(envoye, envoye += n)); if (envoye >= octets.length) flux.close();
      }
      await patienter();
    };
    jeu.imageDesZones(true, false, false);
    const t0 = horloge;
    const panne = depart ? await jeu.chargerZonesDe(X, Y, () => true, () => false, attendre) : await jeu.allerZones(X, Y, DE, attendre, o => vus.push(o));
    const res = { panne, s: (horloge - t0) / 1000, ouverte: shared.zoneOuverte(R.nom), vus };
    jeu.lacherCible(); vi.restoreAllMocks(); vi.unstubAllGlobals();
    return res;
  }
  it('réseau lent mais vivant : le saut attend au-delà de 15 s, et dit ce qui arrive', async () => {
    const r = await lent({ morceaux: 60 });
    expect(r.panne).toBeNull(); expect(r.ouverte).toBe(true); expect(r.s).toBeGreaterThan(25);
    expect(new Set(r.vus).size).toBeGreaterThan(20);
  }, 30000);
  it('réseau calé à mi-paquet : 15 s sans un octet, puis la raison', async () => {
    const r = await lent({ morceaux: 10, finit: false });
    expect(r.panne).toMatchObject({ quoi: 'lent' }); expect(r.s).toBeGreaterThan(15); expect(r.s).toBeLessThan(25);
  }, 30000);
  it('au goutte à goutte : plafond de 90 s', async () => {
    const r = await lent({ morceaux: Infinity });
    expect(r.panne).toMatchObject({ quoi: 'lent' }); expect(r.s).toBeGreaterThan(85); expect(r.s).toBeLessThan(100);
  }, 60000);
  it('app quittée en route : ce temps ne compte pas', async () => {
    const r = await lent({ morceaux: 10, cachee: n => n > 2 && n < 100 });
    expect(r.panne).toBeNull(); expect(r.ouverte).toBe(true);
  }, 30000);
  it('à la reprise au lancement, la limite reste 15 s', async () => {
    const r = await lent({ morceaux: 60, depart: true });
    expect(r.ouverte).toBe(false); expect(r.s).toBeLessThan(17);
  }, 30000);
  // T755 : des `fetch` qui échouent vraiment. `demande(n, bon)` répond au n-ième ; `cachee(image)` : la page est quittée
  async function coupures({ demande, cachee = () => false, enLigne = true, cache = null, decodeur, repos = 1 }) {
    vi.resetModules();
    let horloge = 1000, images = 0, ecoute, etait = false;
    const page = { baseURI: 'http://essai/', hidden: false, addEventListener: (_, f) => { ecoute = f; } }, bon = paquet(R, []), demandes = [];
    vi.spyOn(performance, 'now').mockImplementation(() => (horloge += 0.05));
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', page); vi.stubGlobal('navigator', { onLine: enLigne });
    if (cache) vi.stubGlobal('caches', { keys: async () => [], delete: async () => true, open: async () => ({ match: async () => new Response(bon), put: async () => {} }) });
    if (decodeur) vi.stubGlobal('DecompressionStream', decodeur);
    vi.stubGlobal('fetch', async u => {
      if (!u.endsWith(nomPaquet(R))) return new Response('', { status: 404 });
      demandes.push({ s: horloge / 1000, cachee: page.hidden });
      return demande(demandes.length, () => new Response(bon), () => page.hidden);
    });
    const jeu = await import('../src/jeu/zones'), shared = await import('@shared/zones');
    const attendre = async () => {
      horloge += 500; images++;
      page.hidden = cachee(images); if (page.hidden && !etait) ecoute?.(); etait = page.hidden;
      await patienter(repos);
    };
    jeu.imageDesZones(true, false, false);
    const t0 = horloge, panne = await jeu.allerZones(X, Y, DE, attendre);
    const res = { panne, s: (horloge - t0) / 1000, ouverte: shared.zoneOuverte(R.nom), demandes };
    jeu.lacherCible(); vi.restoreAllMocks(); vi.unstubAllGlobals();
    return res;
  }
  const coupe = () => { throw new TypeError('Failed to fetch'); };
  it('une connexion coupée ne met pas fin au saut : redemandé après une pause', async () => {
    const r = await coupures({ demande: (n, bon) => (n < 3 ? coupe() : bon()) });
    expect(r.panne).toBeNull(); expect(r.ouverte).toBe(true); expect(r.demandes).toHaveLength(3);
    const [a, b, c] = r.demandes.map(d => d.s);
    expect(b - a).toBeGreaterThanOrEqual(1); expect(c - b).toBeGreaterThanOrEqual(2);
  }, 30000);
  it('réseau mort : la raison après 15 s, sans tempête de demandes', async () => {
    const r = await coupures({ demande: coupe });
    expect(r.panne).toMatchObject({ quoi: 'reseau' }); expect(r.s).toBeGreaterThan(14); expect(r.s).toBeLessThan(20);
    expect(r.demandes.length).toBeGreaterThan(3); expect(r.demandes.length).toBeLessThan(8);
  }, 30000);
  it.each([
    ['hors ligne', coupe, false, 'horsligne'],
    ['paquet absent', () => new Response('', { status: 404 }), true, 'absent'],
    ['paquet retiré', () => new Response('', { status: 410 }), true, 'absent'],
    ['accès refusé', () => new Response('', { status: 403 }), true, 'refus'],
    ['paquet illisible', () => new Response('AAAAAAAAAAAAAAAA'), true, 'autre'],
  ])('%s : dit tout de suite, une seule demande', async (_, demande, enLigne, quoi) => {
    // l'horloge avance de 500 ms par image, le décodage prend du temps réel : à 1 ms par image, une machine chargée dépassait 3 s (T768)
    const r = await coupures({ demande, enLigne, repos: 40 });
    expect(r.panne).toMatchObject({ quoi }); expect(r.demandes).toHaveLength(1); expect(r.s).toBeLessThan(3);
  }, 30000);
  it('app quittée : la demande en cours échoue, rien n\'est redemandé avant le retour', async () => {
    // la première demande ne tombe qu'une fois la page cachée ; toute autre faite cachée tombe aussi
    let tomber;
    const r = await coupures({ cachee: n => n > 3 && n < 80, demande: (n, bon, cachee) => {
      if (n === 1) return new Promise((_, non) => { const voir = () => (cachee() ? non(new TypeError('Load failed')) : (tomber = setTimeout(voir, 1))); voir(); });
      return cachee() ? coupe() : bon();
    } });
    clearTimeout(tomber);
    expect(r.panne).toBeNull(); expect(r.ouverte).toBe(true);
    expect(r.demandes.map(d => d.cachee)).toEqual([false, false]);
  }, 30000);
  it('paquet du cache trop long à décoder : le téléphone, pas le réseau', async () => {
    const muet = class { constructor() { return new TransformStream({ transform: () => new Promise(() => {}) }); } };
    const r = await coupures({ demande: coupe, cache: true, decodeur: muet });
    expect(r.panne).toMatchObject({ quoi: 'appareil' }); expect(r.demandes).toHaveLength(0);
  }, 30000);
  it('en ligne sans zones côté serveur : dit tout de suite, sans rien demander', async () => {
    const { allerZones } = await import('../src/jeu/zones');
    Object.assign(monde.net, { online: true, zones: false });
    const vu = vi.fn(patienter);
    expect(await allerZones(0, 660, DE, vu)).toMatchObject({ quoi: 'serveur' }); expect(vu).not.toHaveBeenCalled();
    monde.net.online = false;
  });
});
