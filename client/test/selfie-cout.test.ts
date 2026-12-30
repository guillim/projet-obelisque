// T201 : au départ du selfie, le choix du chemin de la caméra ne parcourt tout le décor, le mobilier, les voitures et la foule qu'une
// fois. On compte les distances calculées (pas le temps), sur le jeu entier chargé sans navigateur, contre la règle écrite sans relevé.
import './faux-page';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { objets } from './jauge-alloc';
import { CAM_LARGE } from '../src/tuning';

// T1120 : ces règles ne dépendent pas du recul ; leurs cas sont mesurés dans la vue large (trottinette, neige, cube), celle de tous avant T1120
const foot = { camDist: CAM_LARGE.dist, camHeight: CAM_LARGE.height };

const S = vi.hoisted(() => ({ selfie: { geste: -1, t: 0, coupe: false }, n: 0 }));
vi.mock('../src/jeu/emoticones', async original => ({ ...await original<object>(), monSelfie: () => S.selfie }));
// toute distance à un solide ou à quelqu'un passe par hypot (staticGap compris)
vi.mock('@shared/maths', async original => { const o = await original<{ hypot(x: number, y: number): number }>(); return { ...o, hypot: (x: number, y: number) => { S.n++; return o.hypot(x, y); } }; });

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { solidClear } = await import('../src/jeu/plaquage'), { someoneNear } = await import('../src/jeu/foule');
const { cameraSelfie, oublierSelfie } = await import('../src/jeu/selfie'), { creerVueSelfie, FIN_VUE } = await import('../src/jeu/selfie-vue');
const { dansAire } = await import('@shared/zones'), { SPEC_N } = await import('@shared/concert'), { STATICS } = await import('@shared/world');
type V3 = import('three').Vector3;

const quelquun = (x: number, y: number, r: number) => someoneNear(x, y, r) || M.specPos.slice(0, Math.min(SPEC_N, M.specShown)).some(p => Math.hypot(p.x - x, p.y - y) < r);
// la même règle, sans relevé : tout est parcouru à chaque question
const sansReleve = {
  libre: (x: number, y: number, z: number) => dansAire(x, y, 0.3) && solidClear(x, y) >= 0.25 && (z >= 2.1 || !quelquun(x, y, 0.45)),
  voit: (x: number, y: number, fx: number, fy: number) => {
    const L = Math.hypot(fx - x, fy - y), n = Math.ceil(L / 0.25);
    for (let k = 0; k < n; k++) { const u = k / n * L; if (u > L - 0.5) break; const px = x + (fx - x) * u / L, py = y + (fy - y) * u / L; if (solidClear(px, py) < 0.1 || quelquun(px, py, 0.35)) return false; }
    return true;
  },
};
/** Joue un selfie en (x, y), cap `q` × 45° : places de la caméra par le jeu et par la règle sans relevé, distances calculées à la première image et ensuite. */
function joue(x: number, y: number, q: number) {
  const h = -Math.PI + q * Math.PI / 4, temoin = creerVueSelfie(sansReleve), moi = { geste: 1, t: 0, coupe: false, x, y, h, sol: 0, taille: M.people.height(M.SLOT_ME) };
  const cam = () => ({ x: x - Math.cos(h) * foot.camDist, y: foot.camHeight, z: -(y - Math.sin(h) * foot.camDist) }) as V3, vise = () => ({ x, y: 1.5, z: -y }) as V3;
  const jeu: number[][] = [], attendu: number[][] = []; let debut = 0, tenue = 0, debutSans = 0;
  oublierSelfie(); S.selfie.geste++;
  for (let i = 0; i < FIN_VUE * 30; i++) {
    const a = cam(), b = cam(); S.selfie.t = moi.t = i / 30;
    S.n = 0; cameraSelfie(a, vise(), x, y, h, 1 / 30); if (i) tenue = Math.max(tenue, S.n); else debut = S.n;
    S.n = 0; temoin.image(moi, b, vise(), 1 / 30); if (!i) debutSans = S.n;
    jeu.push([a.x, a.y, a.z]); attendu.push([b.x, b.y, b.z]);
  }
  return { jeu, attendu, debut, tenue, debutSans };
}
beforeEach(() => { M.walker.vx = M.walker.vy = 0; S.selfie.geste = Math.max(1, S.selfie.geste); });

describe('T201 : ce que coûte le départ du selfie', () => {
  // les pires places du balayage de la revue (9 880 gestes), une place dégagée, et devant la scène parmi les spectateurs
  const spect = M.specPos[40];
  const cas: [string, number, number, number][] = [['obélisque', 6, -5, 3], ['bord ouest', -90, 67, 0], ['nord-ouest', -6, 73, 7], ['est', 72, -83, 2], ['dégagée', 0, -20, 2], ['concert', spect.x + 0.5, spect.y + 0.5, 1]];
  for (const [nom, x, y, q] of cas) it(`${nom} : même vue que la règle sans relevé, un seul parcours de tout ce qui est solide`, () => {
    const r = joue(x, y, q);
    expect(r.jeu).toEqual(r.attendu);
    // les places de réserve des zones sont vides sur la place (T270, T280) : elles ne comptent pas
    const tout = STATICS.length + M.world.props.length + 3 * M.allCarStates.length + M.crowd.amb.fin;
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T201_MESURE) console.log(nom, 'début', r.debut, 'sans relevé', r.debutSans, 'ensuite', r.tenue, 'tout', tout);
    // un parcours par image, plus les voisins (12 818 distances au pire le 24 déc.) ; sans relevé, de 87 000 à 3 750 000
    expect(r.tenue).toBeLessThan(2 * tout);
    expect(r.debut).toBeLessThan(20 * tout); expect(r.debutSans).toBeGreaterThan(80 * tout);
  });
  it('tant que le selfie dure, une image ne crée aucun objet', () => {
    const x = 0, y = -20, h = -Math.PI / 2, cam = { x: 0, y: 0, z: 0 } as V3, vise = { x: 0, y: 0, z: 0 } as V3;
    oublierSelfie(); S.selfie.geste++; S.selfie.t = 0;
    const image = () => { cam.x = x - Math.cos(h) * foot.camDist; cam.y = foot.camHeight; cam.z = -(y - Math.sin(h) * foot.camDist); cameraSelfie(cam, vise, x, y, h, 1 / 30); };
    // 1 500 images d'échauffement, comme partout : à 300, V8 pouvait encore compiler pendant la mesure sur une machine chargée (0,14 objet par image en CI)
    const { par } = objets(image, 100);
    // témoin : la vue est bien devant moi, le relevé est fait à chaque image
    expect(Math.hypot(cam.x - x, -cam.z - y)).toBeLessThan(2.01);
    // les fonctions du jeu seulement : le lanceur d'essais crée aussi des objets pendant la mesure
    const crees = ['cameraSelfie', 'image', 'place', 'passe', 'libre', 'voit', 'autourDe', 'relever', 'rond', 'gensAutour', 'solidePres', 'quelquunPres'].map(k => [k, par.get(k) ?? 0] as const).filter(([, n]) => n > 0.1);
    expect(crees).toEqual([]);
  });
  it('une voiture venue entre deux images compte aussitôt', () => {
    const c = M.allCarStates[0], avant = { x: c.x, y: c.y }, vus: number[] = [], x = 0, y = -20, h = -Math.PI / 2;
    oublierSelfie(); S.selfie.geste++;
    for (let i = 0; i < 40; i++) {
      const cam = { x: x - Math.cos(h) * foot.camDist, y: foot.camHeight, z: -(y - Math.sin(h) * foot.camDist) } as V3, z0 = cam.z; S.selfie.t = i / 30;
      if (i === 35) { c.x = x; c.y = y - 2; }
      cameraSelfie(cam, { x, y: 1.5, z: -y } as V3, x, y, h, 1 / 30); vus.push(Math.abs(cam.z - z0));
    }
    Object.assign(c, avant);
    expect(vus[34]).toBeGreaterThan(5); expect(vus[35]).toBe(0);
  });
});
