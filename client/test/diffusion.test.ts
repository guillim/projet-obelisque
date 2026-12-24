// T180 : les joueurs lointains envoyés moins souvent. Seuils sans va-et-vient, trames relues par la page sans écart de valeur,
// rejeu sans saut ni arrêt quand un joueur change de rythme, et 48 places d'apparition libres.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { periode, DEMI, LOIN, MOYENS, PLEINS, PRES, MARGE_M } from '@shared/diffusion';
import { entiers, lecteur, TRAME_MAX } from '@shared/instantane';
import { MAX_PLAYERS, SEND_HZ, spawnPoint } from '@shared/proto';
import { collideStatics } from '@shared/walker';
import { groundAt, makeProps } from '@shared/world';
import { histoire, tourDiffusion, type Receveur } from '../../server/diffusion';
import { CORPS, NOMS, ranger } from '../src/jeu/rang-joueurs';

const rec = (id: number): Receveur => ({ id, x: 0, y: 0, vx: 0, vy: 0, ready: true, lastMs: 1, duoTo: -1, entier: true, suivi: new Map() });
/** [id, m, x, y, h, car, steer, tl, z, fy, bh] */
const ligne = (id: number, x: number, y = 0, m = 0) => [id, m, x, y, 0, -1, 0, 0, 0, 0, 0];

describe('la règle des périodes', () => {
  it('plein rythme : les plus proches et quiconque à portée d\'action ; de moins en moins au-delà', () => {
    expect(periode(90, PLEINS - 1, 1)).toBe(1);
    expect(periode(PRES - 0.1, 40, 1)).toBe(1);
    expect([periode(20, PLEINS + 3, 1), periode(20, MOYENS + 9, 1), periode(50, PLEINS + 3, 1), periode(90, 40, 1)]).toEqual([2, 3, 3, 5]);
  });
  it('marcher à ±0,2 m d\'un seuil ne fait pas changer de rythme', () => {
    for (const [seuil, rang] of [[PRES, 40], [DEMI, PLEINS + 3], [LOIN, 40]]) for (const centre of [seuil, seuil + MARGE_M]) {
      let p = periode(centre + 0.2, rang, 1);
      const vus = new Set<number>();
      for (let k = 0; k < 40; k++) { p = periode(centre + (k % 2 ? 0.2 : -0.2), rang, p); vus.add(p); }
      expect(vus.size, `${centre} m`).toBeLessThanOrEqual(1);
    }
  });
});

describe('les trames à rythme réduit', () => {
  it('47 joueurs qui bougent : la page relit exactement ce que le serveur a, au tour où il l\'envoie ; roulants toujours, partis retirés', () => {
    const h = histoire(), r = rec(1), lit = lecteur();
    const vus = new Map<number, number[]>(), envois = new Map<number, number>();
    let avant = null, octets = 0, plein = 0;
    for (let t = 0; t < 150; t++) {
      // l'identifiant 30 roule à 90 m ; le 40 part au tour 100
      const p = Array.from({ length: 47 }, (_, k) => k + 2).filter(id => id !== 40 || t < 100).map(id => ligne(id, id === 30 ? 90 : Math.round((id * 2.5 + t * 0.1) * 100) / 100, Math.round((id % 5) * 70) / 100, id === 30 ? 1 : 0));
      const s = { p: [ligne(1, 0), ...p], c: [[1, 2, 0, -1]], a: [t], g: [0] }, apres = entiers(s);
      const trame = tourDiffusion(h, avant, apres, -1)(r);
      avant = apres; r.entier = false;
      expect(trame.length).toBeLessThanOrEqual(TRAME_MAX);
      const lu = lit(trame)!;
      expect(lu).not.toBeNull();
      for (const id of lu.partis!) vus.delete(id);
      for (const l of lu.p) {
        vus.set(l[0], l);
        expect(l).toEqual(s.p.find(q => q[0] === l[0]));
        if (t > 20) envois.set(l[0], (envois.get(l[0]) ?? 0) + 1);
      }
      expect(lu.a).toEqual([t]);
      if (t > 20) { octets += trame.length; plein += 47; }
    }
    expect(vus.has(40)).toBe(false);
    expect(vus.size).toBe(46);
    // tours 21 à 149
    expect(envois.get(2)).toBe(129);
    expect(envois.get(30)).toBe(129);
    expect(envois.get(48)!).toBeLessThan(40);
    expect(envois.has(1)).toBe(false);
    expect(octets).toBeLessThan(plein * 5);
  });
});

describe('le rejeu d\'un joueur qui change de rythme (net.ts)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('s\'éloigne puis revient : à chaque image il avance, ni saut ni arrêt', async () => {
    let now = 1000;
    let prise: { onmessage(e: { data: unknown }): void; onopen(): void } | null = null;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('WebSocket', class { binaryType = ''; readyState = 1; send() {} close() {} constructor() { prise = this as never; } });
    vi.stubGlobal('window', { setInterval: () => 0, setTimeout: () => 0 });
    vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', host: 'localhost' });
    vi.resetModules();
    const { connect, sampleRemotes, disconnect } = await import('../src/net');
    connect(() => ({}));
    prise!.onmessage({ data: JSON.stringify({ t: 'welcome', v: 1, id: 1 }) });

    // huit voisins immobiles : le joueur 99, qui marche à 1,5 m/s, est hors des plus proches
    const h = histoire(), r = rec(1), v = 1.5, voisins = Array.from({ length: 8 }, (_, k) => ligne(k + 2, k, 2));
    let avant = null, x = 20, sens = 1, prochain = now, precedent: number | null = null, tour = 0;
    const periodes = new Set<number>(), pas: number[] = [], lit = lecteur();
    for (let image = 0; image < 60 * 30; image++) {
      now += 1000 / 60;
      while (prochain <= now) {
        prochain += 1000 / SEND_HZ; x += sens * v / SEND_HZ;
        // le receveur s'écarte d'un coup, puis revient : le rythme du 99 change sans que sa marche change
        if (++tour === 150) r.x = -40;
        if (tour === 300) r.x = 18;
        const apres = entiers({ p: [...voisins, ligne(99, x, 0)], c: [], a: [], g: [] });
        const trame = tourDiffusion(h, avant, apres, -1)(r);
        avant = apres; r.entier = false;
        const p = lit(trame)!;
        p.p.forEach((l, k) => { if (l[0] === 99) periodes.add(p.periodes![k]); });
        prise!.onmessage({ data: trame.buffer });
      }
      const q = sampleRemotes(now).find(e => e.id === 99);
      if (!q) continue;
      // les deux premières secondes : arrivée
      if (precedent !== null && image > 120) pas.push(q.x - precedent);
      precedent = q.x;
    }
    disconnect();
    expect([...periodes]).toEqual(expect.arrayContaining([2, 3, 5]));
    const attendu = v / 60;
    // au plus deux fois moins vite (le retard s'allonge) ou un quart plus vite (il se raccourcit), à l'arrondi du centimètre près
    expect(Math.min(...pas)).toBeGreaterThan(attendu * 0.3);
    expect(Math.max(...pas)).toBeLessThan(attendu * 1.6);
  });
});

describe('les places d\'apparition', () => {
  it('48 places distinctes, hors du décor, à 80 cm au moins les unes des autres', () => {
    const props = makeProps(), places = Array.from({ length: MAX_PLAYERS }, (_, id) => spawnPoint(id));
    let mini = 1e9;
    places.forEach(([x, y], i) => {
      for (let j = 0; j < i; j++) mini = Math.min(mini, Math.hypot(x - places[j][0], y - places[j][1]));
      const s = { x, y, h: 0, vx: 0, vy: 0 };
      collideStatics(s as never);
      expect(Math.hypot(s.x - x, s.y - y), `place ${i}`).toBeLessThan(0.01);
      for (const p of props) expect(Math.hypot(p.x - x, p.y - y), `place ${i}, mobilier`).toBeGreaterThan(0.6);
      expect(groundAt(x, y)).toBeLessThan(0.3);
    });
    expect(mini).toBeGreaterThanOrEqual(0.8);
  });
});

describe('les autres joueurs à l\'écran (T180)', () => {
  const rangees = (d: number[]) => d.map((v, id) => ({ id, d: v, loin: true, nom: false }));
  const compte = (l: ReturnType<typeof rangees>) => [l.filter(e => !e.loin).length, l.filter(e => e.nom).length];
  it('47 autres : seuls les plus proches gardent le détail et un nom ; à 4, tout le monde', () => {
    const l = rangees(Array.from({ length: 47 }, (_, k) => 50 - k));
    ranger(l);
    expect(compte(l)).toEqual([CORPS, NOMS]);
    expect(l.filter(e => e.nom).every(e => e.d <= 4 + NOMS - 1)).toBe(true);
    const q = rangees([90, 3, 40, 200]);
    ranger(q);
    expect(compte(q)).toEqual([4, 4]);
  });
  it('deux joueurs à ±0,2 m l\'un de l\'autre autour du huitième rang ne clignotent pas', () => {
    const l = rangees(Array.from({ length: 20 }, (_, k) => k * 3));
    ranger(l);
    const etats = new Set<string>();
    const paire = l.filter(e => e.id === 7 || e.id === 8);
    for (let k = 0; k < 40; k++) {
      paire[0].d = 22.5 + (k % 2 ? 0.2 : -0.2); paire[1].d = 22.5 - (k % 2 ? 0.2 : -0.2);
      ranger(l);
      // le premier échange de places peut faire paraître un nom ; ensuite plus rien ne change
      if (k > 1) etats.add(JSON.stringify(paire.map(e => [e.loin, e.nom])));
    }
    expect(etats.size).toBe(1);
  });
});
