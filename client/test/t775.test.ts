// T775 : la feuille des records au dos des cabines. Contenu et peinture (toile factice qui mesure les textes), puis le jeu entier sans
// navigateur (faux-page.ts) : la feuille sur la paroi du dos, repeinte au seul changement, le bouton « Regarder », l'aller et le retour image par image.
import './faux-page';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CABINE_DEMI, COURSE, GIVREE, SECRETE, TOUTES_CABINES } from '@shared/passage';
import { EPREUVE_GP, type EpreuveRec } from '@shared/records';
import { FEUILLES, MARGE_PAPIER, PAPIER_H, peindreFeuille, TOILE_L, type Contenu } from '../src/decor/feuille-records';
import { auDos, contenu, LIT, LIT_MARGE, MARGE, peutLire, TRAJET, visible, VUE } from '../src/jeu/feuilles-plan';
import { PSEUDO_MAX } from '@shared/names';

// le joystick, tenu par l'essai
const POUCE = vi.hoisted(() => ({ y: 0 }));
vi.mock('../src/input', async original => { const o = await original<typeof import('../src/input')>(); return { ...o, readStick: () => { o.readStick(); o.stick.y = POUCE.y; return o.stick; } }; });

type Rec = Partial<Record<EpreuveRec, [string, number][]>>;
const LARGE = 'W'.repeat(PSEUDO_MAX), duree = (s: number) => `${s} s`;
const de = (i: number, r: Rec) => contenu(i, id => r[id] ?? [], duree);
interface Texte { s: string; x0: number; x1: number; y: number }
/** Peint sur une toile factice où chaque lettre fait 0,95 fois la taille de la police (plus large que toute vraie lettre). */
function peint(c: Contenu): Texte[] {
  const l: Texte[] = []; let tx = 0, ty = 0; const pile: [number, number][] = [];
  const g: Record<string, unknown> = { font: '10px x', textAlign: 'left', save() { pile.push([tx, ty]); }, restore() { [tx, ty] = pile.pop()!; }, translate(x: number, y: number) { tx += x; ty += y; },
    createLinearGradient: () => ({ addColorStop() {} }) };
  const larg = (s: string) => [...s].length * 0.95 * +/(\d+(\.\d+)?)px/.exec(g.font as string)![1];
  g.measureText = (s: string) => ({ width: larg(s) });
  g.fillText = (s: string, x: number, y: number) => { const w = larg(s), x0 = tx + (g.textAlign === 'right' ? x - w : x); l.push({ s, x0, x1: x0 + w, y: ty + y }); };
  peindreFeuille(new Proxy(g, { get: (o, k: string) => k in o ? o[k] : () => {} }) as never, c); return l;
}

describe('ce qui est écrit', () => {
  it('les vrais temps du tableau, dans l\'ordre, avec les pseudos ; rien d\'inventé quand il manque des temps', () => {
    const gp = peint(de(COURSE, { [EPREUVE_GP]: [['Zoé', 83.451], ['北京的风', 85.02]] })).map(t => t.s);
    expect(gp).toEqual(['GRAND PRIX', 'TOP 3', 'Meilleur tour', '1.', 'Zoé', '1:23.45', '2.', '北京的风', '1:25.02', '3.']);
    const b = de(GIVREE, { sprint: [['Lulu', 190]], groupe: [['Ana', 212], ['Léo', 230], ['محمد', 240]] });
    expect(b.blocs.map(x => x.lignes.map(l => l[0]))).toEqual([['Lulu'], [], ['Ana', 'Léo', 'محمد']]);
    expect(peint(de(GIVREE, {})).map(t => t.s).filter(s => /^\d\.$/.test(s))).toEqual(['1.', '2.', '3.', '1.', '2.', '3.', '1.', '2.', '3.']);
    expect(peint(de(GIVREE, {})).some(t => t.s.includes('\u00ad'))).toBe(false);
  });
  it('le plus long pseudo tient sur sa ligne sans toucher le temps, dans la feuille', () => {
    const trois: [string, number][] = [[LARGE, 90], [LARGE, 91], [LARGE, 92]];
    for (const c of [de(COURSE, { [EPREUVE_GP]: trois }), de(GIVREE, { sprint: trois, individuelle: trois, groupe: trois })]) {
      const l = peint(c); let n = 0;
      for (const t of l) { expect(t.x0, t.s).toBeGreaterThanOrEqual(MARGE_PAPIER - 1); expect(t.x1, t.s).toBeLessThanOrEqual(TOILE_L - MARGE_PAPIER + 1); expect(t.y).toBeLessThan(PAPIER_H - 10); }
      l.forEach((t, k) => { if (t.s !== LARGE) return; n++; expect(l[k - 1].x1).toBeLessThanOrEqual(t.x0 + 1); expect(t.x1).toBeLessThan(l[k + 1].x0); });
      expect(n).toBe(c.blocs.length * 3);
    }
  });
});

describe('quand la feuille est dessinée, et où on la lit', () => {
  const place = (i: number, s: number, l = 0) => { const c = TOUTES_CABINES[i], u = Math.cos(c.h), v = Math.sin(c.h), d = CABINE_DEMI + s; return [c.x - u * d - v * l, c.y - v * d + u * l] as const; };
  it('de près et du côté du dos seulement ; ±0,2 m au bord ne la fait pas battre', () => {
    for (const i of [COURSE, GIVREE]) {
      expect(auDos(i, ...place(i, 1.4, 0.3)).s).toBeCloseTo(1.4, 9); expect(auDos(i, ...place(i, 1.4, 0.3)).l).toBeCloseTo(0.3, 9);
      expect(visible(i, ...place(i, 5), false)).toBe(true); expect(visible(i, ...place(i, -5), true)).toBe(false);
      const bord = VUE - CABINE_DEMI; let v = visible(i, ...place(i, bord - 0.2), false), n = 0;
      for (let k = 0; k < 40; k++) { const w = visible(i, ...place(i, bord + (k % 2 ? 0.2 : -0.2)), v); if (w !== v) n++; v = w; }
      expect([v, n]).toEqual([true, 0]); expect(visible(i, ...place(i, bord + MARGE + 0.2), true)).toBe(false);
    }
  });
  it('au bord de la place de lecture, ±0,2 m ne fait pas battre le bouton ; dos à la feuille ou devant la porte, rien', () => {
    const h = TOUTES_CABINES[GIVREE].h, hc = TOUTES_CABINES[COURSE].h;
    expect([peutLire(COURSE, ...place(COURSE, 1.4), hc, false), peutLire(COURSE, ...place(COURSE, -3), hc, false), peutLire(COURSE, ...place(COURSE, 1.4), hc + Math.PI, false)]).toEqual([true, false, false]);
    for (const p of [(d: number) => place(GIVREE, LIT.s + d), (d: number) => place(GIVREE, 1, LIT.l + d)]) {
      let v = false, n = 0; for (let k = 0; k < 40; k++) { const w = peutLire(GIVREE, ...p(k % 2 ? -0.2 : 0.2), h, v); if (w !== v) n++; v = w; }
      expect([v, n]).toEqual([true, 1]); expect(peutLire(GIVREE, ...p(Math.max(LIT_MARGE.s, LIT_MARGE.l) + 0.05), h, true)).toBe(false);
    }
    expect(peutLire(GIVREE, ...place(GIVREE, 1), h + Math.PI, true)).toBe(false); expect(peutLire(GIVREE, ...place(GIVREE, -2), h, true)).toBe(false);
  });
});

describe('dans le jeu', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let G: any, hudActions: (n: number) => void, setVerrou: (v: boolean) => void, cam: THREE.PerspectiveCamera, t = 1e6;
  const image = (pas = 1) => { t += 1000 / 60 * (pas || 0.5); G.clock(t); if (pas) G.step(pas); G.render(); };
  const poser = (i: number, s: number, l = 0, demi = 0) => { const c = TOUTES_CABINES[i], u = Math.cos(c.h), v = Math.sin(c.h), d = CABINE_DEMI + s; G.setWalker({ x: c.x - u * d - v * l, y: c.y - v * d + u * l, vx: 0, vy: 0, h: c.h + demi }, c.h + demi); };
  beforeAll(async () => { await import('../src/jeu/crochets'); G = (window as unknown as Record<string, unknown>).__game; cam = (await import('../src/jeu/monde')).camera; G.npcCalm(true); ({ hudActions } = await import('../src/jeu/actions')); ({ setVerrou } = await import('../src/jeu/etat')); }, 120000);
  beforeEach(() => { poser(SECRETE, 6); for (let i = 0; i < 40; i++) image(); });

  it('une feuille au dos de chacune des deux cabines, contre la paroi, tournée vers l\'extérieur, sous la grille d\'aération', () => {
    expect([...FEUILLES.keys()].sort()).toEqual([GIVREE, COURSE]);
    for (const [i, { maille }] of FEUILLES) {
      expect(maille.parent!.rotation.y).toBe(TOUTES_CABINES[i].h); maille.geometry.computeBoundingBox(); const b = maille.geometry.boundingBox!, n = maille.geometry.attributes.normal;
      expect(b.max.x).toBeLessThan(-CABINE_DEMI); expect(b.min.x).toBeGreaterThan(-CABINE_DEMI - 0.07); expect(b.max.y).toBeLessThan(1.98); expect(Math.max(-b.min.z, b.max.z)).toBeLessThan(CABINE_DEMI);
      for (let k = 0; k < n.count; k++) expect(n.getX(k)).toBeLessThan(-0.7);
      // l'écriture n'est pas en miroir : vu du dos, le bord gauche de la toile est à gauche (z négatif, porte vers +x)
      const p = maille.geometry.attributes.position, uv = maille.geometry.attributes.uv; expect(uv.getX(0)).toBe(0); expect(p.getZ(0)).toBeLessThan(0);
    }
  });
  it('repeinte quand un record tombe, sans rien recharger, et jamais sinon', () => {
    const tex = (i: number) => (FEUILLES.get(i)!.maille.material as THREE.MeshLambertMaterial).map!, v = () => [tex(COURSE).version, tex(GIVREE).version], v0 = v();
    for (let i = 0; i < 30; i++) image(); expect(v()).toEqual(v0);
    G.recevoirRecords([[EPREUVE_GP, 'Zoé', 83.4]]); image(); image(); expect(v()).toEqual([v0[0] + 1, v0[1]]);
    G.recevoirRecords([[EPREUVE_GP, 'Zoé', 83.4]]); for (let i = 0; i < 30; i++) image(); expect(v()).toEqual([v0[0] + 1, v0[1]]);
    G.recevoirRecords([[EPREUVE_GP, 'Ana', 82], ['groupe', 'Léo', 230]]); const w = v(); image(); expect(v()[0] + v()[1]).toBe(w[0] + w[1] + 1); image(); expect(v()).toEqual([v0[0] + 2, v0[1] + 1]);
  });
  const attendre = (n: number) => { for (let i = 0; i < n; i++) image(); };
  // ce que l'interface montre : les classes posées sur la page par le bouton
  const classe = (nom: string) => { const b = document.body.classList, v = b.toggle; let r = false; b.toggle = (n: string, on?: boolean) => { if (n === nom) r = !!on; return !!on; }; hudActions(t); b.toggle = v; return r; };
  const offert = () => classe('canregarder'), lecture = () => classe('lecture');
  it('« Regarder » n\'est offert que derrière la cabine, tourné vers elle ; sans appui, la caméra ne bouge jamais', () => {
    // (la cabine du Grand Prix est dans une zone fermée au départ : même règle, vérifiée sans le jeu)
    for (const i of [GIVREE]) for (const [s, l, demi, oui] of [[1.4, 0.3, 0, true], [0.45, 0, 1, true], [3.2, 0, 0, false], [1.4, 1.6, 0, false], [1.4, 0, Math.PI, false], [-3.2, 0, Math.PI, false]] as const) {
      poser(SECRETE, 6); attendre(3); poser(i, s, l, demi); attendre(40); expect([i, s, l, demi, offert()]).toEqual([i, s, l, demi, oui]); expect(G.feuilles().k).toBe(0);
      G.regarder(); attendre(3); expect(lecture()).toBe(oui); if (oui) G.regarder();
    }
  });
  it('l\'appui amène la caméra à la feuille sans saut, 120 images par seconde comprises ; « Dézoomer » la rend à la vue du jeu', () => {
    poser(GIVREE, 1.4, 0.3); const c = TOUTES_CABINES[GIVREE], avant = new THREE.Vector3(), dir = new THREE.Vector3(), d0 = new THREE.Vector3();
    attendre(60); avant.copy(cam.position); cam.getWorldDirection(d0); let saut = 0, tour = 0; const depart = cam.position.clone();
    const suivre = (n: number) => { for (let i = 0; i < n; i++) { image(i % 2); saut = Math.max(saut, cam.position.distanceTo(avant)); avant.copy(cam.position); cam.getWorldDirection(dir); tour = Math.max(tour, dir.angleTo(d0)); d0.copy(dir); } };
    G.regarder(); suivre(Math.ceil(TRAJET * 120) + 60); expect(G.feuilles().k).toBe(1);
    const o = auDos(GIVREE, cam.position.x, -cam.position.z); expect(o.s).toBeCloseTo(0.63, 1); expect(Math.abs(o.l)).toBeLessThan(0.02);
    expect(dir.x * Math.cos(c.h) - dir.z * Math.sin(c.h)).toBeGreaterThan(0.999);
    // la feuille tient dans l'image, bord à bord compris
    cam.updateMatrixWorld(); const m = FEUILLES.get(GIVREE)!.maille; m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, q = new THREE.Vector3(); let haut = 0;
    for (let k = 0; k < 63; k++) { q.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).project(cam); haut = Math.max(haut, Math.abs(q.y)); }
    expect(haut).toBeGreaterThan(0.7); expect(haut).toBeLessThan(0.95);
    // rendue, reprise à mi-chemin du retour, rendue encore
    G.regarder(); suivre(30); expect(G.feuilles().k).toBeLessThan(0.75); expect(G.feuilles().k).toBeGreaterThan(0); G.regarder(); suivre(120); expect(G.feuilles().k).toBe(1);
    G.regarder(); suivre(Math.ceil(TRAJET * 120) + 60); expect(G.feuilles().k).toBe(0); expect(offert()).toBe(true); expect(cam.position.distanceTo(depart)).toBeLessThan(0.3);
    expect(saut).toBeLessThan(0.35); expect(tour).toBeLessThan(0.12);
  });
  it('pousser le stick la rend ; le stick encore poussé au moment de l\'appui ne la referme pas', () => {
    poser(GIVREE, 2); attendre(10); POUCE.y = 1; image(); G.regarder(); attendre(3); expect(lecture()).toBe(true);
    POUCE.y = 0; attendre(60); expect(G.feuilles().k).toBe(1); POUCE.y = -1; attendre(45); POUCE.y = 0; expect(lecture()).toBe(false); expect(G.feuilles().k).toBe(0);
  });
  it('poussé, à terre, dans un câlin, ailleurs, dans un passage ou au volant : la caméra revient dans la seconde, et rien ne repart seul', () => {
    const sorties: [string, () => void, () => void][] = [
      ['coup', () => { G.meBody.stag = 0.5; }, () => { G.meBody.stag = 0; }],
      ['à terre', () => { G.meBody.down = 0.5; }, () => { G.meBody.down = 0; }],
      ['déplacé ailleurs', () => poser(SECRETE, 6), () => {}],
      ['câlin', () => G.hugged.set(G.net.id, t + 3000), () => G.hugged.delete(G.net.id)],
      ['passage', () => setVerrou(true), () => setVerrou(false)],
      ['volant', () => G.auVolant(0), () => G.exit()],
    ];
    for (const [nom, fait, defait] of sorties) {
      poser(SECRETE, 8); attendre(40); poser(GIVREE, 1.4); attendre(20); G.regarder(); attendre(60); expect(G.feuilles().k, nom).toBe(1);
      fait(); attendre(2); expect(lecture(), nom).toBe(false); attendre(58); expect(G.feuilles().k, nom).toBe(0); defait(); attendre(20); expect(G.feuilles().k, nom).toBe(0);
    }
  });
  it('un passant entre la caméra et la feuille n\'est pas dessiné, le temps de la lecture', () => {
    const c = TOUTES_CABINES[GIVREE], d = CABINE_DEMI + 0.3, cache = vi.spyOn(G.people, 'hide'), place = 0, vu = () => { cache.mockClear(); image(); return cache.mock.calls.some(a => a[0] === place); };
    // à 0,96 m de la caméra, de côté : trop loin pour la seule règle de distance
    const mettre = () => { G.peds[0].st.x = c.x - Math.cos(c.h) * d - Math.sin(c.h) * 0.9; G.peds[0].st.y = c.y - Math.sin(c.h) * d + Math.cos(c.h) * 0.9; };
    poser(GIVREE, 1.4); attendre(20); mettre(); expect(vu()).toBe(false); G.regarder(); for (let i = 0; i < 60; i++) { mettre(); image(); } mettre(); expect(vu()).toBe(true); cache.mockRestore();
  });
});
