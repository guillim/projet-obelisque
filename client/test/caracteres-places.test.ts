// Six places pour autant de personnages qu'on veut (T856a, places.ts) : quatorze postes d'essai, dont deux inséparables, un qui se déplace
// et un au bord du quai. Une place ne change de main que là où personne ne regarde, et la mémoire suit le personnage.
import { describe, expect, it } from 'vitest';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';
import { type Conduite, type Entree, entreeVide, makeCaracteres, va } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { cache, HORS, VUE } from '@shared/comportements/caracteres/places';
import { epingle, poser, type Poste, POSTES, RANGS } from '@shared/comportements/caracteres/postes';
import { makeProps } from '@shared/world';
import { boiteAire, desinscrire, inscrire } from '@shared/zones';

/** Les six de la place du départ. */
const PLACE = POSTES.slice(0, 6);
const DT = 1 / 60, N = 42, VELO = 9, QUAI = 13;
const ESSAI: Poste[] = [...PLACE,
  { nom: 'a', x: -30, y: 20, h: 0, zone: 13 }, { nom: 'b', x: 20, y: -20, h: 0, zone: 13 }, { nom: 'c', x: -20, y: -60, h: 0, zone: 0 },
  { nom: 'velo', x: 60, y: -120, h: 0, zone: 12, itinerant: true }, { nom: 'd', x: -60, y: -120, h: 0, zone: 12 },
  { nom: 'e', x: 10, y: 60, h: 0, zone: 0 }, { nom: 'f', x: -10, y: 62, h: 0, zone: 0 }, { nom: 'quai', x: 0, y: -128, h: -Math.PI / 2, zone: 12 }];
const rien: Conduite = () => {};
const roule: Conduite = (_s, c, p) => { c.allure = 4; if (!c.marche) va(c, p.st.x > 40 ? 20 : 60, -120); };

function banc(postes = ESSAI) {
  const peds = makePeds(N); RANGS.forEach((r, k) => { poser(peds[r], postes[k]); });
  const s = makeCaracteres(postes), e: Entree = { ...entreeVide(), x: 0, y: 0, cx: 0, cy: 0, cdx: 1, cdy: 0 }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const conduites = postes.map((_, q) => q === VELO ? roule : rien), sauts: { de: [number, number]; a: [number, number] }[] = [];
  const b = { peds, s, e, sauts, pas(): void {
    const avant = RANGS.map((r): [number, number] => [peds[r].st.x, peds[r].st.y]);
    go.fill(null); stepCaracteres(s, peds, N, go, e, DT, conduites);
    RANGS.forEach((r, k) => { const q = peds[r].st; if (Math.hypot(q.x - avant[k][0], q.y - avant[k][1]) > 1) sauts.push({ de: avant[k], a: [q.x, q.y] }); });
    stepPeds(peds, [], DT, go, props, N);
  }, run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { chaque?.(); b.pas(); } },
  place(x: number, y: number, vers: number): void { e.x = e.cx = x; e.y = e.cy = y; e.cdx = Math.cos(vers); e.cdy = Math.sin(vers); },
  tenus: () => s.c.filter(c => c.rang >= 0).map(c => c.qui) };
  return b;
}
/** À l'écran, calcul à part de celui du jeu : champ de 130° et 180 m, ou à moins de 60 m du joueur. */
const visible = (e: Entree, [x, y]: [number, number]) => {
  const d = Math.hypot(x - e.x, y - e.y), a = Math.atan2(y - e.y, x - e.x) - Math.atan2(e.cdy, e.cdx);
  return d <= HORS || (d <= VUE && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 65 * Math.PI / 180);
};

describe('places', () => {
  it('avec les six premiers seulement, chacun garde la sienne, où que soit le joueur', () => {
    const b = banc(POSTES.slice(0, 6)); b.place(0, -120, -1.5); b.run(20); expect(b.s.c.map(c => c.rang)).toEqual(RANGS); expect(b.sauts).toEqual([]);
  });
  it('tour de la place en courant, caméra tournante : jamais plus de six, chaque place un seul personnage, aucun saut à la vue', () => {
    const b = banc(); let t = 0; const vus = new Set<number>();
    b.run(240, () => {
      t += DT; const a = t * 2 * Math.PI / 110; b.place(60 * Math.cos(a), 125 * Math.sin(a), a + Math.PI / 2 + 1.2 * Math.sin(t * 0.7));
      for (const q of b.tenus()) vus.add(q);
      expect(b.tenus().length).toBe(6); expect(new Set(b.s.c.filter(c => c.rang >= 0).map(c => c.rang)).size).toBe(6);
      expect(b.s.c[3].rang >= 0).toBe(b.s.c[4].rang >= 0);
    });
    expect(vus.size).toBeGreaterThan(9); expect(b.sauts.length).toBeGreaterThan(6);
  });
  it('chaque saut est hors de l\'image et à plus de 60 m, au départ comme à l\'arrivée', () => {
    const b = banc(); let t = 0, vus = 0;
    for (let n = 0; n < 240 * 60; n++) {
      t += DT; const a = t * 2 * Math.PI / 110; b.place(60 * Math.cos(a), 125 * Math.sin(a), a + Math.PI / 2 + 1.2 * Math.sin(t * 0.7));
      const k = b.sauts.length; b.pas();
      for (const j of b.sauts.slice(k)) { expect(visible(b.e, j.de)).toBe(false); expect(visible(b.e, j.a)).toBe(false); vus++; }
    }
    expect(vus).toBeGreaterThan(6);
  });
  it('les places vont aux plus proches : le quai, vide tant qu\'on est au nord, est tenu quand on s\'en approche', () => {
    const b = banc(); b.place(0, 110, Math.PI / 2); b.run(20); expect(b.tenus()).not.toContain(QUAI); expect(b.tenus()).toContain(0);
    b.place(0, -55, Math.PI / 2); b.run(20); expect(b.tenus()).toContain(QUAI); 
    // son voisin le plus proche du joueur, à 35 m, attend qu'on s'éloigne
    expect(b.tenus()).not.toContain(8);
    // regardé en face, à 150 m, il ne naît pas
    const f = banc(); f.place(0, 22, -Math.PI / 2); f.run(20); expect(f.tenus()).not.toContain(QUAI);
  });
  it('deux inséparables pour une seule place restante : ils cèdent les deux, à un plus proche et au suivant', () => {
    const [a, b1, c, d, f, g] = POSTES, t = banc([{ ...a, x: -5, y: 20 }, { ...b1, x: 20, y: -20 }, { ...c, x: -20, y: -30 }, { ...d, x: -60, y: -110 }, { ...f, x: -58, y: -110 }, { ...g, x: 10, y: 30 },
      { nom: 'pres', x: -70, y: 0, h: 0, zone: 0 }, { nom: 'suivant', x: -60, y: 100, h: 0, zone: 0 }]);
    expect(t.tenus()).toEqual([0, 1, 2, 3, 4, 5]); t.run(3); expect(t.tenus()).toEqual([0, 1, 2, 5, 6, 7]);
  });
  it('sans place, il garde sa mémoire et la retrouve ; elle continue de vieillir', () => {
    const b = banc(), c = b.s.c[0]; c.temps = 2; c.date = 0; c.e = 4; c.n = 1;
    b.place(0, -100, -Math.PI / 2); b.run(10); expect(c.rang).toBe(-1); expect([c.temps, c.e, c.n]).toEqual([2, 4, 1]);
    b.place(20, 90, -Math.PI / 2); b.run(10); expect(c.rang).toBeGreaterThanOrEqual(0); expect([c.temps, c.e, c.n]).toEqual([2, 4, 1]);
    b.run(105); expect(c.temps).toBe(0);
  });
  it('pris (à terre, câliné) ou en train de parler, il garde sa place', () => {
    for (const fige of [0, 1, 2]) {
      const b = banc(), c = b.s.c[0], p = b.peds[RANGS[0]]; b.place(0, -100, -Math.PI / 2);
      b.run(5, () => { if (fige === 0) p.down = 3; else if (fige === 1) p.lull = 3; else { b.s.parleur = 0; c.phrase = 0; c.tp = 0; } });
      expect(c.rang, `cas ${fige}`).toBe(RANGS[0]);
    }
  });
  it('à la limite entre deux personnages, un va-et-vient de quelques mètres ne fait pas valser les places', () => {
    const pres = [0, 1, 2, 3, 4].map((k): Poste => ({ nom: `p${k}`, x: 15 + 4 * k, y: 0, h: 0, zone: 13 }));
    const b = banc([...pres, { nom: 'nord', x: 0, y: 90, h: 0, zone: 0 }, { nom: 'sud', x: 0, y: -90, h: 0, zone: 0 }]);
    for (let i = 0; i < 30; i++) { b.place(0, i % 2 ? 3 : -3, 0); b.run(1); }
    expect(b.sauts.length).toBe(0);
    // contrôle : franchement plus au sud, la place passe bien au sud
    b.place(0, -20, 0); b.run(2); expect(b.sauts.length).toBe(1); expect(b.s.c[6].rang).toBeGreaterThanOrEqual(0);
  });
  it('celui qui se déplace avance quand le joueur est au loin, et n\'est pas rappelé à son poste', () => {
    const b = banc(); b.place(0, -60, Math.PI / 2); b.run(60); const c = b.s.c[VELO]; expect(c.rang).toBeGreaterThanOrEqual(0);
    const xs: number[] = []; b.run(30, () => { xs.push(b.peds[c.rang].st.x); }); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20);
  });
  it('caméra à la verticale : tout est réputé vu en deçà de 180 m', () => {
    const e = { ...entreeVide(), x: 0, y: 0, cx: 0, cy: 0, cdx: 0.05, cdy: 0 }; expect(cache(e, -100, 0)).toBe(false); expect(cache(e, -190, 0)).toBe(true);
    e.cdx = 1; expect(cache(e, -100, 0)).toBe(true); expect(cache(e, 100, 0)).toBe(false); expect(cache(e, -50, 0)).toBe(false);
  });
  it('un poste dans une zone : tenu zone ouverte, hors de tout rectangle de promeneurs, jamais zone fermée', () => {
    const Z = { nom: 'essai-t856', aire: [boiteAire([0, -200, 30, 40])], solides: [], trottoirs: [] } as unknown as Parameters<typeof inscrire>[0], K = 13;
    const table = ESSAI.map((q, k) => k === K ? { ...q, x: 0, y: -200, lieu: Z.nom } : q), b = banc(table), c = b.s.c[K];
    b.place(0, -115, Math.PI / 2); b.run(20); expect(c.rang).toBe(-1);
    inscrire(Z);
    try {
      b.run(20); expect(c.rang).toBeGreaterThanOrEqual(0); const st = b.peds[c.rang].st; b.run(5); expect(Math.hypot(st.x, st.y + 200)).toBeLessThan(0.6);
      // il y marche aussi, sans être ramené sur la place
      va(c, 6, -204); b.place(0, -180, Math.PI / 2); for (let n = 0; n < 480; n++) { va(c, 6, -204); b.pas(); } expect(Math.hypot(st.x - 6, st.y + 204)).toBeLessThan(0.6);
    } finally { desinscrire(Z.nom); }
    b.place(0, 60, Math.PI / 2); b.run(20); expect(c.rang).toBe(-1);
  });
  it('huit personnages de plus ne changent rien aux autres promeneurs quand les six places ne bougent pas', () => {
    const joue = (postes: Poste[]) => { const b = banc(postes); b.place(20, 100, Math.PI / 2); b.run(40); return b.peds.map((p, i) => epingle(i) ? 0 : [p.st.x, p.st.y, p.st.h]); };
    expect(joue(ESSAI.map((q, k) => k < 6 ? q : { ...q, x: q.x, y: -150 }))).toEqual(joue(POSTES.slice(0, 6)));
  });
});
