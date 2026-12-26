// Carte du joueur (T471) : positions justes, lieux du catalogue tous dessinés et nommés, rien de secret, et rien ne tourne une fois fermée.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZONES, type ZoneCat } from '@shared/zones';
import { HORS_JEU } from '@shared/lieux';
import { CABINES } from '@shared/passage';
import { BORDS, cadrer, coins, corps, decoder, entre, lieux, placer, SIGNES, surLieu, versAngle, versNord, type Nom, type Pt, type Vue } from '../src/jeu/carte-plan';
import { REPERES } from '../src/jeu/carte-data';

const page = Object.values(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const passage = Object.values(import.meta.glob('../src/jeu/passage.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const dedans = (p: Pt[], [e, n]: Pt): boolean => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > n) !== (p[j][1] > n) && e < p[i][0] + (n - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) c = !c;
  return c;
};
// largeur d'un texte, un peu large (police système : 0,58 em de moyenne en gras)
const large = (n: Nom) => n.t.length * corps(n) * 0.58;
const tri = (L: ReturnType<typeof lieux>) => [...L.flatMap(l => l.noms.filter((n, i) => !n.signe && i === 0)), ...L.flatMap(l => l.noms.filter((n, i) => !n.signe && i > 0)), ...L.flatMap(l => l.noms.filter(n => n.signe))];
const ouverture = (zones: ZoneCat[], w: number, h: number) => { const L = lieux(zones); return { L, v: cadrer(L.flatMap(l => l.boites.flatMap(coins)), w, h, BORDS) }; };
const boite = (p: { nom: Nom; x: number; y: number; w: number }) => [p.x, p.y - corps(p.nom) * 0.62, p.x + p.w, p.y + corps(p.nom) * 0.62];
const ECRANS = [[568, 320], [667, 375], [844, 390], [932, 430]];

describe('le fond et le jeu se superposent', () => {
  // les îlots viennent de la Ville de Paris, le jeu d'OpenStreetMap : deux relevés indépendants, trois lieux connus
  const ilots = [...decoder('ilots'), ...decoder('loin')], sur = (x: number, y: number) => ilots.some(p => dedans(p, versNord(x, y)));
  it.each([['rue Royale', 0, 275, 45, 0], ['rue Tronchet', 0, 760, 28, 0], ['boulevard Haussmann', 229, 1080, -9, 37]])('%s : le milieu est une voie, les deux côtés sont bâtis', (_n, x, y, dx, dy) => {
    expect([sur(x, y), sur(x + dx, y + dy), sur(x - dx, y - dy)]).toEqual([false, true, true]);
  });
  it('l\'obélisque est dans Paris, au nord de la Seine ; le nord est en haut', () => {
    expect(dedans(decoder('contour')[0], [0, 0])).toBe(true);
    const eau = decoder('eau'); expect(eau.some(p => dedans(p, [0, 0]))).toBe(false);
    expect(eau.some(p => [-250, -300, -350].some(n => dedans(p, [0, n])))).toBe(true);
    // la rue Royale part à 25,8° à l'est du nord : la flèche de qui la remonte aussi
    expect(versAngle(Math.PI / 2)).toBeCloseTo(25.83, 2); const [e, n] = versNord(0, 100); expect(Math.atan2(e, n) * 180 / Math.PI).toBeCloseTo(25.83, 2);
  });
});

describe('les lieux viennent du catalogue', () => {
  it.each(ECRANS)('à l\'ouverture (%i × %i) : tous nommés, dans l\'écran, sans se toucher ni passer sous un bouton', (w, h) => {
    const { L, v } = ouverture(ZONES, w, h), noms = tri(L).filter(n => !n.signe), P = placer(noms, v, large, new Map(), (e, n) => surLieu(L, e, n));
    expect(P.map(p => p.nom.t).sort()).toEqual(['Place de la Concorde', ...ZONES.flatMap(z => z.carte.noms.map(n => n[0]))].sort());
    const ecran = P.map(boite).map(([a, b, c, d]) => [a + w / 2 - v.e * v.k, b + h / 2 + v.n * v.k, c + w / 2 - v.e * v.k, d + h / 2 + v.n * v.k]);
    const boutons = [[56, 4, 104, 52], [w - 54, 6, w - 10, 50], [w - 142, h - 52, w - 10, h - 8]];
    ecran.forEach((b, i) => {
      expect(b[0] >= 0 && b[1] >= 0 && b[2] <= w && b[3] <= h, P[i].nom.t).toBe(true);
      for (const o of [...boutons, ...ecran.slice(i + 1)]) expect(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3], P[i].nom.t).toBe(true);
    });
  });
  it('chaque nom et chaque repère est sur son lieu, chaque signe existe', () => {
    for (const z of ZONES) {
      const L = lieux([z]).slice(1);
      for (const n of L[0].noms) { expect(surLieu(L, n.p[0], n.p[1]), `${z.nom} : ${n.t}`).toBe(true); if (n.signe) expect(SIGNES[n.signe]).toBeTruthy(); }
    }
  });
  it('un lieu ajouté apparaît seul : dessiné, nommé, et dans le cadre d\'ouverture', () => {
    const neuf = { ...ZONES[0], nom: 'essai', aire: [[-500, 300, 80, 40, 30]], carte: { noms: [['Place d\'essai', -500, 300]] } } as ZoneCat, p = versNord(-500, 300);
    const avant = ouverture(ZONES, 667, 375), apres = ouverture([...ZONES, neuf], 667, 375);
    const ex = (v: Vue) => Math.abs((p[0] - v.e) * v.k) < 667 / 2 - 40 && Math.abs((p[1] - v.n) * v.k) < 375 / 2 - 20;
    expect([surLieu(avant.L, ...p), surLieu(apres.L, ...p)]).toEqual([false, true]);
    const P = placer(tri(apres.L), apres.v, large, new Map(), () => false); expect(P.some(q => q.nom.t === 'Place d\'essai')).toBe(true);
    expect(ex(apres.v)).toBe(true); expect(apres.v.k).toBeLessThanOrEqual(avant.v.k);
  });
  it('les lieux bâtis mais pas encore ouverts entreront sans retouche : tous nommés à l\'ouverture', () => {
    const { L, v } = ouverture([...ZONES, ...HORS_JEU], 667, 375), P = placer(tri(L), v, large, new Map(), (e, n) => surLieu(L, e, n)).map(p => p.nom.t);
    for (const z of HORS_JEU) for (const n of z.carte.noms) expect(P).toContain(n[0]);
    expect(surLieu(lieux(ZONES), ...versNord(-588, 930))).toBe(ZONES.some(z => z.nom === 'augustin'));
  });
  it('une zone que le serveur ne connaît pas encore reste fermée', () => {
    expect(lieux(ZONES, z => z.proto <= 2).map(l => l.ouvert)).toEqual([true, ...ZONES.map(z => z.proto <= 2)]);
  });
  it('rien du passage secret ni des autres mondes', () => {
    const L = lieux(ZONES), tout = [...L.flatMap(l => l.noms.map(n => n.t)), ...REPERES.map(r => r[0]), ...Object.keys(SIGNES)].join(' ');
    expect(tout).not.toMatch(/cabine|toilette|passage|secret|nuit|no[ëe]l|festival|mosa[ïi]que|cube|glace/i);
    for (const n of L.flatMap(l => l.noms)) for (const c of CABINES) { const q = versNord(c.x, c.y); expect(Math.hypot(n.p[0] - q[0], n.p[1] - q[1]), n.t).toBeGreaterThan(8); }
  });
});

describe('vues et noms', () => {
  it('le trajet entre les deux échelles part et arrive juste, sans à-coup', () => {
    const a = { e: 300, n: 400, k: 0.2 }, b = { e: 1900, n: -700, k: 0.035 };
    for (const [s, v] of [[0, a], [1, b]] as const) { const q = entre(a, b, s); expect(q.e).toBeCloseTo(v.e, 6); expect(q.n).toBeCloseTo(v.n, 6); expect(q.k).toBeCloseTo(v.k, 9); }
    for (let i = 0; i < 100; i++) { const p = entre(a, b, i / 100), q = entre(a, b, (i + 1) / 100); expect(Math.hypot(q.e - p.e, q.n - p.n) * q.k).toBeLessThan(6); }
  });
  it('un doigt qui tremble (±0,5 %) ne fait changer aucun nom de côté', () => {
    const { L } = ouverture(ZONES, 667, 375), noms = tri(L), cotes = new Map<Nom, number>(), gene = (e: number, n: number) => surLieu(L, e, n);
    for (let k = 0.033; k < 2.4; k *= 1.03) {
      placer(noms, { e: 0, n: 0, k }, large, cotes, gene); const avant = new Map(cotes);
      for (const d of [1.005, 1, 0.995, 1]) for (const p of placer(noms, { e: 0, n: 0, k: k * d }, large, cotes, gene)) if (p.c >= 0 && avant.has(p.nom)) expect(p.c, `${p.nom.t} à ${k.toFixed(3)}`).toBe(avant.get(p.nom));
    }
  });
});

describe('page', () => {
  it('le bouton jouxte celui des émoticônes sans le toucher ; caché pendant le passage et dans les autres mondes ; crédit écrit', () => {
    expect(page).toMatch(/#emote,#plan\{[^}]*left:calc\(6px[^}]*width:48px;height:48px/); expect(page).toContain('#plan{left:calc(56px + var(--sl))}');
    expect(page).toContain('body.passage #plan,body.ailleurs #plan{display:none}'); expect(passage).toContain("classList.toggle('ailleurs', m !== 'jour')");
    expect(page).toMatch(/id="carte"[\s\S]{0,300}© OpenStreetMap contributors ; Ville de Paris \(ODbL\)/);
  });
});

describe('ouverte et fermée (page factice)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const monter = async () => {
    const classe = () => { const s = new Set<string>(); return { add: (c: string) => s.add(c), remove: (c: string) => s.delete(c), contains: (c: string) => s.has(c) }; };
    const elem = (): Record<string, unknown> => { const ec: Record<string, (e: unknown) => void> = {}; return { ec, classList: classe(), style: {}, clientWidth: 667, clientHeight: 375, textContent: '', childElementCount: 0,
      addEventListener: (n: string, f: (e: unknown) => void) => { ec[n] = f; }, append: () => {}, prepend: () => {}, replaceChildren: () => {}, setPointerCapture: () => {}, querySelector: () => toile }; };
    const g = new Proxy({}, { get: (_t, c) => (c === 'measureText' ? (t: string) => ({ width: t.length * 7 }) : () => {}), set: () => true });
    const toile = { width: 1, height: 1, getContext: () => g }, els: Record<string, ReturnType<typeof elem>> = {}, el = (id: string) => (els[id] ??= elem());
    let images: ((t: number) => void)[] = []; const body = elem();
    vi.stubGlobal('document', { body, createElement: elem }); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'x', paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px' }));
    vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => images.push(f));
    vi.doMock('../src/jeu/monde', () => ({ el, walker: { x: 0, y: 0, h: 0 }, cars: [] })); vi.doMock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1 }));
    vi.doMock('../src/jeu/reseau', () => ({ remotes: [] })); vi.doMock('../src/net', () => ({ net: { online: false, roster: new Map(), niveauZones: 0 } }));
    const m = await import('../src/jeu/carte');
    const tourner = (t: number) => { const f = images; images = []; f.forEach(q => q(t)); return images.length; };
    const doigt = (type: string, id: number, x: number, y: number) => (el('carte').ec as Record<string, (e: unknown) => void>)[type]({ pointerId: id, clientX: x, clientY: y, preventDefault: () => {}, target: { closest: () => null } });
    return { m, tourner, doigt, toile, body: body.classList as ReturnType<typeof classe>, enAttente: () => images.length };
  };
  it('fermée, elle ne demande aucune image et rend son canevas ; ouverte, une par image', async () => {
    const { m, tourner, toile, enAttente } = await monter();
    expect(enAttente()).toBe(0); m.basculerCarte(); expect(enAttente()).toBe(1); expect(tourner(16)).toBe(1); expect(toile.width).toBe(1334);
    m.basculerCarte(); expect(tourner(32)).toBe(0); expect([toile.width, toile.height]).toEqual([1, 1]);
  });
  it('un doigt déplace, deux pincent ; un doigt encore posé à la fermeture ne reste pas coincé', async () => {
    const { m, doigt } = await monter(); m.basculerCarte(); const v = m.etatCarte().vue;
    doigt('pointerdown', 1, 300, 200); doigt('pointermove', 1, 340, 200); const a = m.etatCarte().vue; expect((v.e - a.e) * v.k).toBeCloseTo(40, 6); expect(a.k).toBe(v.k);
    doigt('pointerdown', 2, 440, 200); doigt('pointermove', 2, 540, 200); expect(m.etatCarte().vue.k / v.k).toBeCloseTo(2, 6);
    m.basculerCarte(); m.basculerCarte(); const n = m.etatCarte().vue; expect(n).toEqual(v);
    doigt('pointermove', 1, 100, 100); expect(m.etatCarte().vue).toEqual(n);
  });
  it('un autre monde ou le passage la ferme, et elle ne s\'y ouvre pas', async () => {
    const { m, tourner, body } = await monter();
    for (const c of ['ailleurs', 'passage', 'manege']) { m.basculerCarte(); expect(m.etatCarte().ouverte).toBe(true); body.add(c); expect(tourner(16)).toBe(0); expect(m.etatCarte().ouverte).toBe(false); m.basculerCarte(); expect(m.etatCarte().ouverte).toBe(false); body.remove(c); }
  });
});
