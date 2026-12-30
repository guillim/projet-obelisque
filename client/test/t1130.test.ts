// T1130 : la pancarte du piédestal. Le texte au caractère près, l'objet contre le granit, puis le jeu entier sans navigateur
// (faux-page.ts) : où le bouton « LIRE » s'offre, le message ouvert et fermé au doigt, et tout ce qui le ferme de force.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

// les écouteurs que le jeu pose sur les éléments qu'il crée
type Ecoute = (e: object) => void;
const ECOUTES = new Map<object, Map<string, Ecoute>>();
const creer = document.createElement.bind(document);
document.createElement = ((nom: string) => {
  const e = creer(nom) as unknown as Record<string, unknown>, l = new Map<string, Ecoute>(); ECOUTES.set(e, l);
  e.addEventListener = (n: string, f: Ecoute) => { l.set(n, f); }; return e;
}) as never;

const EXACT = 'Cher Baptiste Blanc, nous t\'offrons un bon pour une place à Roland-Garros cette année. Cordialement, Lucile et Guillaume.';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let G: any, hudActions: (n: number) => void, etat: typeof import('../src/jeu/etat'), D: typeof import('../src/decor/pancarte'), A: typeof import('../src/jeu/actions/pancarte'), pied: THREE.Mesh, m: THREE.Mesh, t = 1e6;
beforeAll(async () => {
  await import('../src/jeu/crochets'); G = (window as unknown as Record<string, unknown>).__game; G.npcCalm(true);
  ({ hudActions } = await import('../src/jeu/actions')); etat = await import('../src/jeu/etat'); D = await import('../src/decor/pancarte'); A = await import('../src/jeu/actions/pancarte');
  const l: THREE.Mesh[] = []; (await import('../src/jeu/monde')).scene.traverse(o => { if (o.name === 'pancarte') l.push(o as THREE.Mesh); }); expect(l.length).toBe(1); m = l[0]; pied = m.parent as THREE.Mesh;
}, 120000);

const vu = (): { offerte: boolean; ouverte: boolean } => { t += 50; G.clock(t); etat.setNowMs(t); hudActions(t); return G.pancarte(); };
const a = (x: number, y: number) => { G.setWalker({ x, y, vx: 0, vy: 0 }, Math.PI); return vu(); };
const toucher = (id: string) => { ECOUTES.get(document.getElementById(id)!)!.get('pointerdown')!({ preventDefault() {}, stopPropagation() {} }); };

describe('la pancarte', () => {
  it('dit le message au caractère près', () => {
    expect([D.MESSAGE.tete, ...D.MESSAGE.corps, ...D.MESSAGE.signature].join(' ')).toBe(EXACT);
  });
  it('est accrochée au piédestal : cachée avec lui, contre sa face côté Tuileries, à l\'endroit', () => {
    pied.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(m), p = new THREE.Box3().setFromBufferAttribute(pied.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(pied.matrixWorld);
    expect(b.min.x).toBeCloseTo(p.max.x, 5); expect(b.max.x - b.min.x).toBeLessThan(0.25);
    expect(b.min.y).toBeGreaterThan(p.min.y); expect(b.max.y).toBeLessThan(5.08); expect(Math.max(-b.min.z, b.max.z)).toBeLessThan(p.max.z);
    // les quatre premiers sommets portent l'écriture : face à +x, bord gauche de la toile à gauche de qui la regarde (z le plus grand)
    const v = new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, 0).applyMatrix4(m.matrixWorld), n = new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.normal, 0).transformDirection(m.matrixWorld);
    expect(n.x).toBeCloseTo(1, 6); expect(m.geometry.attributes.uv.getX(0)).toBe(0); expect(v.z).toBeGreaterThan(0);
  });
});

describe('le bouton « LIRE »', () => {
  it('devant la grille et sur la marche ; ni derrière, ni sur les côtés, ni au loin', () => {
    for (const [x, y, oui] of [[5.2, 0, true], [6, 3, true], [3, 0, true], [9, -2, true], [-6, 0, false], [0, 6, false], [0, -6, false], [1.5, 0, false], [14, 0, false], [6, 7, false]] as const) { a(40, 0); expect([x, y, a(x, y).offerte]).toEqual([x, y, oui]); }
  });
  it('±0,2 m au bord ne le fait pas battre, et il finit par s\'éteindre', () => {
    const { loin, cote, marge } = A.PLACE;
    for (const p of [(d: number) => [loin + d, 0], (d: number) => [6, cote + d], (d: number) => [6, -cote - d]] as ((d: number) => [number, number])[]) {
      a(40, 0); let v = false, n = 0; for (let k = 0; k < 40; k++) { const w = a(...p(k % 2 ? -0.2 : 0.2)).offerte; if (w !== v) n++; v = w; }
      expect([v, n]).toEqual([true, 1]); expect(a(...p(marge + 0.05)).offerte).toBe(false);
    }
  });
  it('pas en voiture', () => { expect(a(6, 0).offerte).toBe(true); G.auVolant(0); G.setWalker({ x: 6, y: 0 }); expect(vu().offerte).toBe(false); G.exit(); expect(a(6, 0).offerte).toBe(true); });
});

describe('le message en grand', () => {
  it('s\'ouvre au bouton, se ferme par la croix, ou en touchant à côté', () => {
    for (const id of ['pancarteFin', 'pancarte']) { a(6, 0); expect(vu().ouverte).toBe(false); toucher('lire'); expect(vu().ouverte).toBe(true); toucher(id); expect(vu()).toEqual({ offerte: true, ouverte: false }); }
  });
  it('ne s\'ouvre pas de loin', () => { a(40, 0); toucher('lire'); expect(vu().ouverte).toBe(false); });
  it('percuté, à terre, étreint, téléporté, dans un passage, au volant ou éloigné : il se ferme et ne se rouvre pas seul', () => {
    const cas: [string, () => void, () => void][] = [
      ['percuté', () => { G.meBody.stag = 0.5; }, () => { G.meBody.stag = 0; }],
      ['à terre', () => { G.meBody.down = 0.5; }, () => { G.meBody.down = 0; }],
      ['étreint', () => G.hugged.set(G.net.id, t + 3000), () => G.hugged.delete(G.net.id)],
      ['téléporté', () => etat.setSaut(true), () => etat.setSaut(false)],
      ['passage', () => etat.setVerrou(true), () => etat.setVerrou(false)],
      ['volant', () => G.auVolant(0), () => G.exit()],
      ['éloigné', () => { a(40, 0); }, () => {}],
    ];
    for (const [nom, fait, defait] of cas) {
      a(6, 0); toucher('lire'); expect(vu().ouverte, nom).toBe(true); fait(); expect(vu(), nom).toEqual({ offerte: false, ouverte: false });
      defait(); expect(a(6, 0), nom).toEqual({ offerte: true, ouverte: false });
    }
  });
});
