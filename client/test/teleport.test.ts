// T721 : téléportation secrète depuis la carte : l'appui long, le lieu visé, l'arrivée, la marche à suivre.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZONES } from '@shared/zones';
import { CABINES, GIVREE, presPorte, SECRETE } from '@shared/passage';
import { makeLap, stepLap } from '@shared/lap';
import { START_LINE, STATICS, staticGap } from '@shared/world';
import { OSM_FOUNTAINS } from '@shared/map-data';
import { WALKER_R } from '@shared/walker';
import { lieux, porteDe, versNord, type Pose } from '../src/jeu/carte-plan';
import { annulerTour, AppuiLong, APPUI_MS, arrivee, butSous, entreeSous, motifRefus, rayon, sauter, ToucherBref, viser, type But, type Etats, type Hote } from '../src/jeu/teleport-plan';

afterEach(() => vi.useRealTimers());
const sous = (x: number, y: number, k = 0.5, L = lieux(ZONES), poses: Pose[] = []) => { const [e, n] = versNord(x, y); return { e, n, x: e * k, y: -n * k, k, L, poses }; };

describe('appui long', () => {
  const monter = () => { vi.useFakeTimers(); const fait = vi.fn(); return { fait, a: new AppuiLong(fait) }; };
  it('un doigt immobile, quelques pixels près, le temps voulu', () => {
    const { a, fait } = monter(); a.poser(1, 100, 100); a.bouger(1, 106, 104); vi.advanceTimersByTime(APPUI_MS - 1); expect(fait).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(fait).toHaveBeenCalledWith(100, 100);
  });
  it.each([
    ['un glissé', (a: AppuiLong) => a.bouger(1, 112, 100)],
    ['un second doigt (pincement)', (a: AppuiLong) => a.poser(2, 300, 100)],
    ['le doigt levé', (a: AppuiLong) => a.lever(1)],
    ['la carte fermée', (a: AppuiLong) => a.oublier()],
  ])('%s abandonne', (_, geste) => {
    const { a, fait } = monter(); a.poser(1, 100, 100); vi.advanceTimersByTime(300); geste(a); vi.advanceTimersByTime(2000); expect(fait).not.toHaveBeenCalled();
  });
  it('après un pincement, le doigt resté ne déclenche rien ; un nouvel appui, si', () => {
    const { a, fait } = monter(); a.poser(1, 0, 0); a.poser(2, 50, 0); a.lever(2); vi.advanceTimersByTime(2000); expect(fait).not.toHaveBeenCalled();
    a.lever(1); a.poser(3, 9, 9); vi.advanceTimersByTime(APPUI_MS); expect(fait).toHaveBeenCalledTimes(1);
  });
});

// T1400 : le Parc des Princes s'ouvre d'un simple toucher
describe('toucher bref', () => {
  const monter = () => { let t = 0; const fait = vi.fn(); return { fait, b: new ToucherBref(fait, () => t), passer: (ms: number) => { t += ms; } }; };
  it('court et sur place : au lever, là où le doigt s\'est posé', () => {
    const { b, fait, passer } = monter(); b.poser(1, 50, 60); b.bouger(1, 54, 62); passer(APPUI_MS - 1); expect(fait).not.toHaveBeenCalled(); b.lever(1); expect(fait.mock.calls).toEqual([[50, 60]]);
  });
  it.each([
    ['un glissé, même revenu', (b: ToucherBref) => { b.bouger(1, 70, 60); b.bouger(1, 50, 60); }],
    ['un pincement', (b: ToucherBref) => { b.poser(2, 200, 60); b.lever(2); }],
    ['la carte fermée', (b: ToucherBref) => b.tout()],
  ])('%s ne déclenche rien', (_, geste) => { const { b, fait } = monter(); b.poser(1, 50, 60); geste(b); b.lever(1); expect(fait).not.toHaveBeenCalled(); });
  it('un appui long ne compte pas deux fois', () => { const { b, fait, passer } = monter(); b.poser(1, 0, 0); passer(APPUI_MS); b.lever(1); expect(fait).not.toHaveBeenCalled(); });
});

describe('le lieu visé', () => {
  it('le rayon suit l\'échelle, entre ses bornes', () => { expect(rayon(2.4)).toBe(16); expect(rayon(0.4)).toBe(50); expect(rayon(0.03)).toBe(150); });
  it('sur la place : le point touché ; en plein bassin : le sol libre le plus proche', () => {
    expect(butSous(sous(20, 30), [], 0)).toMatchObject({ t: 'Place de la Concorde', porte: false });
    expect(butSous(sous(20, 30), [], 0)!.x).toBeCloseTo(20, 6); expect(butSous(sous(20, 30), [], 0)!.y).toBeCloseTo(30, 6);
    const [x, y, r] = OSM_FOUNTAINS[0], b = butSous(sous(x, y), [], 0)!, d = Math.hypot(b.x - x, b.y - y);
    expect(d).toBeGreaterThan(r); expect(d).toBeLessThan(r + 4);
    for (const s of STATICS) expect(staticGap(s, b.x, b.y)).toBeGreaterThan(WALKER_R - 0.02);
  });
  it('la ville grise et un lieu fermé : rien ; le même, ouvert : on y va', () => {
    expect(butSous(sous(3000, -3000), [], 0)).toBeNull();
    const z = ZONES.find(q => q.nom === 'etoile')!, [x, y] = z.aire[0], ferme = lieux(ZONES, q => q !== z);
    expect(butSous(sous(x, y), [], 0)).not.toBeNull();
    expect(viser(ferme, x, y, 16)).toBeNull();
  });
  it('à côté d\'un lieu, dans la portée du doigt : ramené dedans', () => {
    const L = lieux([]), p = viser(L, 0, 100000, 16); expect(p).toBeNull();
    const [, , , h] = L[0].boites[0], q = viser(L, 0, h + 10, 16)!; expect(q.y).toBeLessThan(h); expect(q.y).toBeGreaterThan(h - 1);
  });
});

describe('les deux portes', () => {
  it.each([['playa', SECRETE], ['patin', GIVREE]] as const)('%s : on arrive à portée d\'ENTRER, face à la porte, hors de tout solide', (signe, i) => {
    const but: But = { t: signe, ...porteDe(signe)!, porte: true, loin: 4 }, p = arrivee(but, [])!;
    expect(presPorte(p.x, p.y, i)).toBe(true); expect(presPorte(p.x, p.y, i === SECRETE ? GIVREE : SECRETE)).toBe(false);
    expect(Math.hypot(p.x - but.x, p.y - but.y)).toBeLessThan(0.01);
    expect(Math.cos(p.h - CABINES[i].h)).toBeCloseTo(-1, 6);
    for (const s of STATICS) expect(staticGap(s, p.x, p.y)).toBeGreaterThan(WALKER_R - 0.02);
  });
  it('le doigt sur un repère (rond ou nom) choisit SA porte ; à côté, un lieu ordinaire', () => {
    const pose = (s: string, t: string, rx: number): Pose => ({ nom: { t, signe: s, p: [0, 0], demi: 0 }, x: rx + 14, y: 0, w: 60, c: 1, r: [rx, 0] });
    const P = [pose('playa', 'Concorde Playa', 0), pose('patin', 'Concorde on Ice', 100), pose('crepes', 'Crêpes', 200)];
    expect(entreeSous(P, 4, 6)).toBe('playa'); expect(entreeSous(P, 140, 2)).toBe('patin'); expect(entreeSous(P, 200, 0)).toBeNull(); expect(entreeSous(P, 0, 60)).toBeNull();
    expect(butSous({ ...sous(0, 0, 0.5, undefined, P), x: 100, y: 0 }, [], 0)).toMatchObject({ t: 'Concorde on Ice', porte: true });
  });
});

describe('la marche à suivre', () => {
  const but: But = { t: 'x', x: 500, y: 500, h: 0, porte: false, loin: 40 };
  const hote = (o: Partial<Hote> = {}) => {
    const vu: string[] = [], h: Hote = {
      refuse: () => false, geler: on => vu.push(`gel ${on}`), noir: on => { vu.push(`noir ${on}`); return Promise.resolve(); },
      ici: () => ({ x: 1, y: 2, h: 0 }), depart: () => ({ x: 9, y: 9, h: 0 }), descendre: () => vu.push('descendre'),
      charger: p => { vu.push(`charger ${p.x}`); return Promise.resolve(null); }, arrivee: b => ({ x: b.x, y: b.y, h: b.h }),
      poser: p => vu.push(`poser ${p.x}`), annuler: () => vu.push('annuler'), ...o,
    };
    return { h, vu };
  };
  it('réussie : on quitte, on charge, on annule les courses, on pose, on rend la main', async () => {
    const { h, vu } = hote(); expect(await sauter(h, but)).toBe('ok');
    expect(vu).toEqual(['gel true', 'noir true', 'descendre', 'charger 500', 'annuler', 'poser 500', 'gel false', 'noir false']);
  });
  it('corps pris (coup reçu entre la confirmation et ALLER) : rien ne bouge', async () => {
    const { h, vu } = hote({ refuse: () => true }); expect(await sauter(h, but)).toBe('refus'); expect(vu).toEqual([]);
  });
  const panne = { quoi: 'lent', technique: 't' } as const;
  it.each([['refusé', () => Promise.resolve(panne), 'lent'], ['cassé', () => Promise.reject(new Error('réseau')), 'autre']] as const)('chargement %s : on rouvre le départ, on n\'y bouge pas, aucune course annulée, la raison rendue', async (_, rate, quoi) => {
    let n = 0; const { h, vu } = hote({ charger: () => (n++ ? Promise.resolve(null) : rate()) });
    const fin = await sauter(h, but); expect(fin).toMatchObject({ quoi }); expect(fin).not.toHaveProperty('auDepart'); expect(vu.filter(v => v.startsWith('poser') || v === 'annuler')).toEqual([]); expect(vu.slice(-2)).toEqual(['gel false', 'noir false']);
  });
  it('même le départ ne se rouvre pas : départ habituel, jamais dans le vide', async () => {
    const { h, vu } = hote({ charger: () => Promise.resolve(panne) }); expect(await sauter(h, but)).toMatchObject({ quoi: 'lent', auDepart: true }); expect(vu).toContain('poser 9'); expect(vu.slice(-2)).toEqual(['gel false', 'noir false']);
  });
  it('zones ouvertes mais aucun sol à l\'arrivée : la raison le dit, et l\'on reste', async () => {
    const { h, vu } = hote({ arrivee: () => null }); expect(await sauter(h, but)).toMatchObject({ quoi: 'sol' }); expect(vu).not.toContain('poser 500');
  });
  it('tout état qui tient le corps refuse, et dit pourquoi', () => {
    const libre = Object.fromEntries(['passage', 'manege', 'chute', 'coup', 'prise', 'geste', 'lethargie', 'calin', 'ballon', 'grimpe', 'boucle', 'vol', 'portiere', 'abri'].map(k => [k, false])) as Etats;
    expect(motifRefus(libre)).toBe('');
    const dits = Object.keys(libre).map(k => motifRefus({ ...libre, [k]: true }));
    expect(dits.every(Boolean)).toBe(true); expect(new Set(dits).size).toBe(dits.length); expect(motifRefus({ ...libre, chute: true })).toBe('tu es à terre');
  });
  it('un tour en cours est perdu : repasser la ligne ne le compte pas (témoin : sans le saut, il comptait)', () => {
    const tourner = (saut: boolean) => {
      const l = makeLap(), r = -START_LINE.y, x = (START_LINE.x0 + START_LINE.x1) / 2, a0 = Math.atan2(-r, x);
      let px = x, py = START_LINE.y - 1;
      for (let i = 0; i <= 400; i++) {
        const a = a0 - 0.02 + i / 400 * (Math.PI * 2 + 0.06), qx = i < 3 ? x : Math.hypot(x, r) * Math.cos(a), qy = i < 3 ? START_LINE.y - 1 + i : Math.hypot(x, r) * Math.sin(a);
        stepLap(l, px, py, qx, qy, 0.1); px = qx; py = qy;
        if (saut && i === 200) annulerTour(l);
      }
      return l.best;
    };
    expect(tourner(false)).not.toBeNull(); expect(tourner(true)).toBeNull();
  });
});
