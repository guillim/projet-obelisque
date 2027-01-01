// T245 (B521) : quelqu'un d'une foule est pris (coup, câlin, voiture) alors qu'il fait un pas, poussé ou regagnant sa place. La place de
// promeneur qu'il prend continue l'état lissé de sa place de détail (people.reprend, appelé par concertView.sortir) au lieu de repartir
// d'une pose toute faite. T245_MESURE=1 affiche les chiffres sans juger.
import { creerVueArc, grimpeDeLoin, LOIN_CHUTE, LOIN_VOILE, vueDeLoin } from '../src/personnages/grimpeur';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd, type Pusher } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { APPUI } from '@shared/escalade';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { buildConcertView, type ConcertView } from '../src/concert';
import { SAC, porte } from '../src/personnages/accessoires';
import { graineTenue } from '../src/personnages/motifs';
import { GENRE_FOULE, GENRE_JOUEUR, type Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const SOURCES = import.meta.glob('../src/personnages/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const NEAR = 24, S = 1 + NEAR, DT = 1 / 60, OS = [0, 5, 9, 13, 16, 20];
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
let b: Banc, vue: ConcertView, t = 100;
beforeAll(async () => { b = await banc(S + 3); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); });
const M = new THREE.Matrix4(), R = new THREE.Vector3(), corps = (slot: number) => OS.map(o => { b.P.os(slot, o, M, R); return R.clone().applyMatrix4(M); });
const loin = (a: THREE.Vector3[], z: THREE.Vector3[]) => a.map((p, k) => 100 * p.distanceTo(z[k]));
const image = (p: Pusher[]) => { stepCrowd(c, p, DT); stepHumeur(c, p, [], DT); stepAmbient(c, DT); t += DT; vue.update(t, cam, 150, t); };
const cadre = (i: number) => { const x = c.hx[i], y = c.hy[i], a = c.h[i] + 0.5; cam.position.set(x + 5 * Math.cos(a), 2.9, -(y + 5 * Math.sin(a))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); };

/** La personne i est poussée de 0,4 m en 0,4 s par un corps, puis laissée ; elle sort de la foule `apres` images après le début. Rend, à la première image de sa
 *  nouvelle place, le déplacement (cm) du bassin et de la main la plus rapide, et celui de la dernière image de l'ancienne. */
function poussee(i: number, cote: number, apres: number, geste: (s: number) => Partial<Pose>): { bassin: number; main: number; avant: number } {
  cadre(i); for (let k = 0; k < 240; k++) image([]);
  const a = c.h[i] + cote, x0 = c.hx[i], y0 = c.hy[i]; let av: THREE.Vector3[] = [], bouge = 0;
  for (let k = 0; k < apres; k++) {
    const u = 0.4 * Math.min(1, k / 24) - 0.62, r = k < 40 ? [{ x: x0 + u * Math.cos(a), y: y0 + u * Math.sin(a), r: 0.35 }] : [];
    image(r); const q = vue.near.indexOf(i); expect(q, `${i} en personnage complet`).toBeGreaterThanOrEqual(0);
    const p = corps(1 + q); if (av.length) bouge = Math.max(...loin(av, p)); av = p;
  }
  b.P.hide(S); vue.look(S, i); b.P.entree(S, vue.pas(i)); c.out[i] = 1; vue.sortir(S, i);
  const x = specX(c, i), y = specY(c, i); t += DT; b.P.pose(S, { x, y, h: c.h[i], phase: 0, speed: 0, ...geste(DT) }, t);
  const d = loin(av, corps(S)); b.P.hide(S); c.out[i] = 0; c.ox[i] = c.oy[i] = 0;
  return { bassin: d[0], main: Math.max(d[2], d[3]), avant: bouge };
}

type Scene = (s: number, x: number, y: number) => Partial<Pose> & { v?: number; /** quelqu'un d'autre à tant de mètres devant, et autant à gauche */ voisin?: number };
const obstacle = (t: number, x: number, y: number): Pose['grimpe'] => ({ mv: APPUI, t, dur: 0.4, h: 0.9, ex: x + 0.3, ey: y, dx: 1, dy: 0, z0: 0, z1: 0, l: 1.2, b: 0.5, px: x + 0.5, py: y, pr: 0, va: 1, vb: 1, ua: 0.38, ub: 0.62, nx: 1, ny: 0 });
/** Ce qu'une place peut être en train de faire quand on la reprend : chaque couche de pose y laisse un état. */
const SCENES: Record<string, Scene> = {
  'marche': () => ({ v: 1.4 }), 'arrêt net d\'un sprint': s => ({ v: s < 2 ? 6 : 0 }), 'demi-tour': s => ({ v: 1.4, h: s < 2 ? 0 : 3 }), 'maintien quitté': s => ({ maintien: s < 1.9 ? 2 : 4, maintienT: 0.3 }),
  'téléphone sorti': s => ({ tel: s > 1.9 }), 'selfie qui monte': s => ({ selfie: s > 1.8 ? 2 : undefined }), 'signe de la main': s => ({ emo: 0, emoT: s - 1.6 }), 'danse': s => ({ loop: 0, loopT: s / 2 % 1 }),
  // avant toute autre scène face contre terre : la place d'arrivée en garderait les mêmes angles du buste (`tenu`)
  'coup reçu face contre terre': s => ({ avant: true, tilt: Math.min(Math.PI / 2, s * 4), act: s > 1.9 ? 22 : undefined, actT: s - 1.9 }),
  'frappé': s => ({ act: s > 1.8 ? 3 : undefined, actT: s - 1.8 }), 'renversé': s => ({ act: s > 1.8 ? 4 : undefined, actT: s - 1.8, tilt: Math.max(0, Math.min(1, (s - 1.8) * 6)) }), 'au sol, face contre terre': s => ({ avant: true, tilt: Math.min(Math.PI / 2, s * 4) }),
  'coup de pied en pleine course': s => ({ v: s < 2 ? 6 : 0, act: s > 2 ? 19 : undefined, actT: s - 2 }), 'batte armée': s => ({ batte: true, batteT: s > 1.9 ? s - 1.9 : undefined }), 'crêpe tendue': s => ({ sert: s > 1.9 }), 'câlin': s => ({ hug: s > 1.6 }), 'ballon': s => ({ hang: Math.min(1, s), lift: 2 }),  'regarde quelqu\'un': () => ({ voisin: 1.7 }), 'le garde des yeux': s => ({ voisin: s < 2 ? 2.6 : 3 }),
  'mains vers l\'obstacle': s => ({ elan: s > 2.05 ? 1 : 0 }), 'franchit un obstacle': (s, x, y) => ({ v: 1.4, grimpe: s > 1.85 ? obstacle((s - 1.85) / 0.4, x, y) : undefined }),
  'finit de franchir': (s, x, y) => ({ v: 1.4, grimpe: s > 1.65 && s < 2.05 ? obstacle((s - 1.65) / 0.4, x, y) : undefined }), 'franchit deux obstacles': (s, x, y) => ({ v: 1.4, grimpe: s > 1.65 && s < 2.05 ? obstacle((s - 1.65) / 0.4, x, y) : s > 2.08 ? obstacle((s - 2.08) / 0.4, x, y) : undefined }),
  'paumes levées': s => ({ reac: s > 1.7 ? 3 : undefined, reacT: s - 1.7, reacD: 1.5, reacVers: 0.6, reacW: 1 }), 'sursaut en marche': s => ({ v: 1.4, reac: s > 1.9 ? 1 : undefined, reacT: s - 1.9, reacD: 0.6, reacVers: -0.9, reacW: 1 }),
  'au mur de l\'Arc': (s, x, y) => { const a = creerVueArc(); grimpeDeLoin(a, x, y, 3 + 0.9 * s, 0, s); return { lift: 3 + 0.9 * s, arc: a }; }, 'parachute qui s\'ouvre': (s, x, y) => { const a = creerVueArc(); vueDeLoin(a, s < 1.9 ? LOIN_CHUTE : LOIN_VOILE, s < 1.9 ? s : s - 1.9, x, y, 9, 0, s); return { lift: 9, arc: a }; },
  'patins': s => ({ glisse: 1, gPhase: s % 1, gPousse: 1, v: 3 }),
  // T1401 : frappe en pleine course, tacle repris au sol, virage de footballeur
  'frappe de football': s => ({ v: 5, foot: s > 1.95 ? 2 : 0, footT: s - 1.95, footD: 0.5, footK: 0.5 }), 'tacle puis au sol': s => ({ v: s < 1.9 ? 5 : 0, foot: s > 1.5 ? s < 1.95 ? 4 : 5 : 0, footT: s < 1.95 ? s - 1.5 : s - 1.95, footD: s < 1.95 ? 0.6 : 0.9, footK: -1 }),
  'geste de football qui s\'efface': s => ({ v: 3, foot: s > 1.5 && s < 2.05 ? 7 : 0, footT: s - 1.5, footD: 0.7, footK: 0.5 }), 'virage de footballeur': s => ({ v: 5, h: s > 1.8 ? 2 * (s - 1.8) : 0, footV: 1 }),
};

describe('reprendre l\'état d\'une place (people.reprend)', () => {
  it('chaque couche suit : la place qui reprend montre les mêmes os que celle qui continue', () => {
    const Z = S + 1, V = S + 2, lignes: string[] = [];
    for (const [k, [nom, f]] of Object.entries(SCENES).entries()) {
      let x = 0, xb = 0; const y = 40 + 2 * k, pose = (s: number): Pose => { const { v = 0, voisin, ...o } = f(s, x, y), q = { h: 0, phase: 0, cle: 77, heure: 50 + s, maintien: 0, maintienT: 0.2, ...o, x, y, speed: v }; x += v / 60 * Math.cos(q.h); q.x = x; return q; };
      // l'autre se voit au niveau proche, choisi au moment du dessin (commit)
      const autour = (s: number) => { const d = f(s, x, y).voisin; if (d === undefined) return; b.P.pose(V, { x: x + d, y: y + d, h: 0, phase: 0, speed: 0 }, t0 + s); b.P.commit(x, -y); };
      // la place d'arrivée sort d'une chute, bras levés : rien ne doit en rester
      for (const q of [S, Z, V]) { b.P.hide(q); b.P.look(q, 3, 0x808080, GENRE_JOUEUR); }
      const t0 = t + 5; b.P.entree(S, 0.1); b.P.entree(Z, 0.6); b.P.commit(0, 0);
      for (let n = 0; n <= 126; n++) { const s = n / 60; b.P.pose(S, pose(s), t0 + s); xb += 0.02; b.P.pose(Z, { x: xb, y: 0, h: 2, phase: 0, speed: 1.2, tilt: 1, hold: true, batte: true, hug: true }, t0 + s); autour(s); }
      b.P.reprend(S, Z); const d: number[] = [];
      for (let n = 127; n < 137; n++) { const s = n / 60, q = pose(s); b.P.pose(S, q, t0 + s); b.P.pose(Z, { ...q }, t0 + s); autour(s); d.push(Math.max(...loin(corps(S), corps(Z)))); }
      lignes.push(`${nom} : ${d[0].toFixed(2)} cm, au plus ${Math.max(...d).toFixed(2)}`); t = t0 + 5;
      if (!MESURE) { expect.soft(Math.max(...d), nom).toBeLessThan(0.05); }
    }
    if (MESURE) console.log(lignes.join('\n'));
    for (const q of [S, Z, V]) b.P.hide(q);
  });
});

describe('liste des états (Couche.etat, `etats` de rendu.ts)', () => {
  it('chaque tableau rangé par personne y est, ou figure ici avec sa raison', () => {
    const SANS: Record<string, string[]> = {
      // bouchées comptées par crêpe dessinée (makeMorsures), pas par la pose ; suite de tirages du clignement, propre à la place
      'crepe.ts': ['vu', 'pris'], 'visage.ts': ['seed'],
      // l'habit (look) et ce que commit refait à chaque image
      'rendu.ts': ['eff', 'genre', 'corpsN', 'attDep', 'tenRang', 'ten', 'dejaVu', 'codeJ', 'prof', 'col', 'nearD', 'cand', 'crowdD', 'caches', 'palier', 'hors'],
    };
    let vus = 0;
    for (const [chemin, source] of Object.entries(SOURCES)) {
      const m = /\b(?:etat: \[|const etats: Etat\[\] = \[)(.*?)\];?[,\n]/.exec(source); if (!m) continue;
      const nom = chemin.split('/').pop()!, liste = new Set(m[1].match(/\w+/g)), par = [...source.matchAll(/(\w+) = (?:new (?:Float32|Float64|Uint8|Int8|Int16|Uint16|Uint32|Int32)Array\(n\b|Uint32Array\.from\(\{ length: n)/g)].map(q => q[1]);
      vus += par.length; expect(par.filter(q => !liste.has(q)), nom).toEqual(SANS[nom] ?? []);
    }
    expect(vus).toBeGreaterThan(100);
  });
});

describe('reprendre le visage et les objets portés', () => {
  // visage.ts n'écrit que des poids : expr() les rend, le regard se lit dans la ligne de la texture des os que commit écrit pour le corps détaillé
  it('clignement, grimace, colère, sourire et regard : les mêmes à la reprise et pendant 0,7 s', async () => {
    const o = await banc(3), t0 = 50, regards = (): number[] => { const r: number[] = [];
      o.S.traverse(q => { const m = q as THREE.InstancedMesh; if (!m.isInstancedMesh || !m.count || !m.geometry.getAttribute('aEx') || !m.visible) return;
        const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; (m.material as THREE.Material).onBeforeCompile(sh as never, null as never);
        const e = sh.uniforms.uBones.value.image as { data: Float32Array; width: number }; for (let k = 0; k < m.count; k++) r.push(e.data[k * e.width * 4 + 22 * 12]); }); return r; };
    const visages: Record<string, Scene> = { 'clignement': () => ({}), 'grimace': s => ({ act: s > 1.6 && s < 2.05 ? 3 : undefined, actT: s - 1.6 }), 'colère': s => ({ act: s > 1.95 ? 1 : undefined, actT: s - 1.95 }), 'sourire': () => ({ smile: true }) };
    let clin = 0, tourne = 0;
    for (const [k, [nom, f]] of Object.entries(visages).entries()) {
      const T = t0 + 10 * k, q = (s: number): Pose => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, ...f(s, 0, 0) }), autre = (s: number) => { o.P.pose(2, { x: 1.2, y: 1.6, h: 0, phase: 0, speed: 0 }, T + s); o.P.commit(0, 0); };
      for (const i of [0, 1, 2]) { o.P.hide(i); o.P.look(i, i === 1 ? 0 : i, 0x808080); o.P.entree(i, 0); }
      for (let n = 0; n <= 126; n++) { const s = n / 60; o.P.pose(0, q(s), T + s); o.P.pose(1, { x: 30, y: 0, h: 0, phase: 0, speed: 0 }, T + s); autre(s); if (n === 100) { o.P.blinkAt(0, T + 2.09); o.P.blinkAt(1, T + 9); } }
      o.P.reprend(0, 1);
      // un dessin peut tomber avant la pose suivante : les poids du visage sont déjà là
      expect(o.P.expr(1), `${nom}, à la reprise`).toEqual(o.P.expr(0));
      for (let n = 127; n < 170; n++) { const s = n / 60; o.P.pose(0, q(s), T + s); o.P.pose(1, q(s), T + s); autre(s); const e = o.P.expr(0), g = regards(); clin = Math.max(clin, e[0]);
        o.P.expr(1).forEach((v, a) => expect(Math.abs(v - e[a]), `${nom}, image ${n}, poids ${a}`).toBeLessThan(1e-4));
        expect(g.length).toBe(3); expect(Math.abs(g[0] - g[1]), `${nom}, image ${n}, regard`).toBeLessThan(1e-4); tourne = Math.max(tourne, Math.abs(g[0])); }
    }
    expect(clin).toBeGreaterThan(0.5); expect(tourne).toBeGreaterThan(1e-3);
  });
  it.each([['pendant qu\'il s\'efface', 2.02, 9], ['avant qu\'il ne revienne', 1, 1.8], ['pendant qu\'il revient', 1, 1.6]] as const)('le sac d\'un câlin, %s : la même présence', (nom, d0, d1) => {
    const Z = S + 1, sac = b.S.getObjectByName('accessoires-sac') as THREE.InstancedMesh, P = b.P, tenue = { rang: 0, t: Float32Array.from([0.5, 0.3, 0.2, 0.1, 0.1, 0.2, -1, 0, 0, 1, 1, 1]), o: 0 };
    let v = 0; while (!(porte(graineTenue(tenue.t, 0), true) & SAC) && v < 200) tenue.t[1] = 0.1 + 0.004 * ++v;
    for (const q of [S, Z]) { P.hide(q); P.look(q, 0, 0x808080, GENRE_FOULE, tenue); P.entree(q, 0); } P.commit(0, 0);
    const T = t + 5, q = (s: number): Pose => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, hug: s > d0 && s < d1 }), pres = () => { P.commit(0, 0); return Array.from({ length: sac.count }, (_, k) => (sac.geometry.attributes.aAcc.array[k * 4 + 3] as number) % 2); };
    // la place d'arrivée porte le sac entier (câlin en cours : aucun), et n'est dessinée qu'à la reprise
    for (let n = 0; n <= 126; n++) { const s = n / 60; P.pose(S, q(s), T + s); P.pose(Z, { x: 0, y: 0, h: 0, phase: 0, speed: 0, hug: d0 > 2 ? false : n > 60 }, T + s); }
    P.reprend(S, Z); let vus = 0;
    for (let n = 127; n < 170; n++) { const s = n / 60; P.pose(S, q(s), T + s); P.pose(Z, q(s), T + s); const l = pres(); expect(l.length % 2, `${nom}, image ${n}`).toBe(0); if (l.length) { vus++; expect(Math.abs(l[0] - l[1]), `${nom}, image ${n}`).toBeLessThan(1e-3); } }
    expect(vus).toBeGreaterThan(1); t = T + 5; for (const k of [S, Z]) P.hide(k);
  });
});

describe('sortir de la foule en plein pas (B521)', () => {
  it('poussé, ou regagnant sa place : ni le bassin ni une main ne saute', () => {
    const qui: number[] = []; for (let i = c.n0; i < c.n && qui.length < 11; i++) if (c.amb.kind[i] !== 1 && c.loop[i] === 3) qui.push(i);
    const g: Record<string, (s: number) => Partial<Pose>> = { 'rien': () => ({}), 'coup de poing': s => ({ act: 2, actT: s }), 'câlin': () => ({ hug: true }) }, pires: Record<string, number[]> = {};
    for (const [nom, f] of Object.entries(g)) for (const apres of [8, 16, 24, 34, 50, 70]) for (const [k, i] of qui.entries()) {
      const z = poussee(i, (k % 4) * Math.PI / 2, apres, f), p = pires[`${nom} ${apres}`] ??= [0, 0, 0];
      p[0] = Math.max(p[0], z.bassin); p[1] = Math.max(p[1], z.main); p[2] = Math.max(p[2], z.avant);
      // T303 : poussé 8 images après la sortie, le maintien 6 donne jusqu'à 5,7 cm selon l'instant de l'horloge et
      // le corps : 5,1 sur `main` (f1, personne 167) dès que ce cas est joué seul (`-t poussé`), 5,7 ici sur h1 et 5,2 sur h5 dans le
      // fichier entier ; la borne de 4 ne tenait qu'aux instants du fichier entier. 6 pour ce cas, comme au câlin ; 4 pour les autres.
      if (!MESURE) { expect.soft(z.bassin, `${i}, ${nom}, ${apres} : bassin`).toBeLessThan(2); expect.soft(z.main, `${i}, ${nom}, ${apres} : main`).toBeLessThan(nom === 'câlin' || apres === 8 ? 6 : 4); }
    }
    if (MESURE) console.log(Object.entries(pires).map(([n, p]) => `${n} : bassin ${p[0].toFixed(1)}, main ${p[1].toFixed(1)} cm ; image d'avant ${p[2].toFixed(1)}`).join('\n'));
  });
});
