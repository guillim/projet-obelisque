// T350 : tour de parole dans les groupes (B670) ; public au repos et marcheurs arrêtés (B641). La vue du concert est construite sans page,
// avec le paquet, et les os sont lus dans ce qui est dessiné. Les gestes eux-mêmes, leur bascule de 14 m, l'interruption et la tête des
// auditeurs sont dans t262.test.ts ; la surface des corps dans t340-surface.test.ts. T350_MESURE=1 affiche les chiffres.
import { cachee } from '../src/personnages/caches';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { stepHumeur } from '@shared/foule-humeur';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { buildConcertView, type ConcertView } from '../src/concert';
import { ecartDe } from '../src/personnages/aplomb';
import { FOULE } from '../src/personnages/foule';
import { B } from '../src/personnages/squelette';
import { PASSE_EO, parolesFoule, type Paroles } from '../src/personnages/foule-parole';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T350_MESURE) process.stderr.write('T350 ' + a.join(' ') + '\n'); };
const NEAR = 24, OS = [B.pelvis, B.head, B.hand_l, B.hand_r, B.foot_l, B.foot_r, B.neck_01, B.upperarm_l, B.lowerarm_l, B.upperarm_r, B.lowerarm_r], MAINS = [2, 3], PIEDS = [4, 5];
let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], os: Float32Array, L = 0, paroles: Paroles, t = 100;
const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), l0 = c.loop.slice();
beforeAll(async () => {
  b = await banc(1 + NEAR); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); paroles = parolesFoule(c.n, vue.cercles);
  foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-\d-\d$/.test(o.name));
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  ((b.S.getObjectByName('lot-foule-0') as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); const im = sh.uniforms.uBones.value.image; os = im.data; L = os.length / im.height;
});
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), R = new THREE.Vector3();
type Corps = { complet: boolean; p: THREE.Vector3[]; s?: number };
function corps(i: number): Corps {
  const k = vue.near.indexOf(i); if (k >= 0) return { complet: true, p: OS.map(o => { b.P.os(1 + k, o, M, R); return R.clone().applyMatrix4(M); }) };
  for (const m of foules) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, I); if (Math.abs(I.elements[12] - specX(c, i)) > 1e-3 || Math.abs(I.elements[14] + specY(c, i)) > 1e-3) continue;
    const s = +m.name[6], r = Math.round((m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(j));
    return { complet: false, s, p: OS.map(o => { const q = r * L + o * 12, J = FOULE[s].joints[o]; M.set(os[q], os[q + 1], os[q + 2], os[q + 3], os[q + 4], os[q + 5], os[q + 6], os[q + 7], os[q + 8], os[q + 9], os[q + 10], os[q + 11], 0, 0, 0, 1); return new THREE.Vector3(J[0], J[1], J[2]).applyMatrix4(M).applyMatrix4(I); }) }; }
  throw new Error('personne ' + i + ' pas dessinée');
}
// T391 : la caméra passe de l'autre côté quand la toile de fond cacherait la personne (elle ne serait pas dessinée)
const cadrer = (i: number, d: number) => { const x = specX(c, i), y = specY(c, i), c0 = c.h[i] + 0.5, cap = cachee(x + d * Math.cos(c0), y + d * Math.sin(c0), 2.9, x, y, 0) ? c0 + Math.PI : c0; cam.position.set(x + d * Math.cos(cap), 2.9, -(y + d * Math.sin(cap))); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld(); vue.update(t, cam, c.n0, t); };
const image = (i: number, d: number, dt = 1 / 60) => { stepAmbient(c, dt, []); stepCrowd(c, [], dt); stepHumeur(c, [], [], dt); t += dt; cadrer(i, d); return corps(i); };
/** Écart des chevilles que veut le modèle de la personne i (T1023 : 33 cm au plus, 27 pour les femmes du paquet), lu sur son corps de foule. */
const voulu = (i: number) => { cadrer(i, 20); const { s } = corps(i); return 2 * ecartDe(FOULE[s!].joints.map(j => new THREE.Vector3(j[0], j[1], j[2]))); };
/** Déplacement (m) d'une image à l'autre, relatif au bassin. */
const pas = (a: Corps, z: Corps, l: number[]) => Math.max(...l.map(o => a.p[o].clone().sub(a.p[0]).distanceTo(z.p[o].clone().sub(z.p[0]))));
const chevilles = (r: Corps) => Math.hypot(r.p[4].x - r.p[5].x, r.p[4].z - r.p[5].z);
const T0 = 200, T1 = 800;
/** Plus courte distance (m) entre les segments ab et cd, au dixième de leur longueur près. */
const P = new THREE.Vector3(), Q = new THREE.Vector3();
const entreSegments = (a: THREE.Vector3, b2: THREE.Vector3, c2: THREE.Vector3, d: THREE.Vector3) => { let m = 9; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) m = Math.min(m, P.lerpVectors(a, b2, i / 10).distanceTo(Q.lerpVectors(c2, d, j / 10))); return m; };

describe('tour de parole (B670)', () => {
  it('l\'orateur change toutes les quelques secondes à une douzaine de secondes, à des instants propres à chaque groupe', () => {
    const tous: number[] = [], fins: number[][] = [];
    expect(vue.cercles.length).toBeGreaterThan(20);
    vue.cercles.forEach((q, g) => {
      const d: number[] = [], f: number[] = [], parts = new Map<number, number>(); let av = paroles.orateur(g, T0), k0 = -1;
      for (let s = T0; s < T1; s += 0.02) { const o = paroles.orateur(g, s); expect(q.orateurs).toContain(o); for (const i of q.gens) expect(paroles.parle(i, s)).toBe(i === o); parts.set(o, (parts.get(o) ?? 0) + 0.02); if (o !== av) { if (k0 >= 0) d.push(s - k0); k0 = s; f.push(s); av = o; } }
      // deux tours de suite ne sont jamais à la même personne : les changements de personne sont toutes les fins de tour
      expect(paroles.numero(g, T1 - 0.02) - paroles.numero(g, T0), `groupe ${g}`).toBe(f.length);
      expect(parts.size, `groupe ${g} : tous parlent`).toBe(q.orateurs.length); expect(Math.max(...parts.values()) / (T1 - T0)).toBeLessThan(0.7);
      const m = d.reduce((a, x) => a + x, 0) / d.length; expect(Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / d.length), 'irrégulier').toBeGreaterThan(0.12 * m); tous.push(...d); fins.push(f); });
    dire(vue.cercles.length, 'groupes,', tous.length, 'tours de', Math.min(...tous).toFixed(1), 'à', Math.max(...tous).toFixed(1), 's, en moyenne', (tous.reduce((a, x) => a + x, 0) / tous.length).toFixed(1));
    expect(Math.min(...tous)).toBeGreaterThan(2.5); expect(Math.max(...tous)).toBeLessThan(14);
    // les groupes ne changent pas ensemble : part des fins de tour d'un groupe à moins de 0,25 s d'une fin du groupe suivant (au hasard, 0,5 / 7,5 = 7 %)
    let ens = 0, n = 0; for (let g = 1; g < fins.length; g++) for (const x of fins[g]) { n++; if (fins[g - 1].some(y => Math.abs(x - y) < 0.25)) ens++; } expect(ens / n).toBeLessThan(0.14);
  });
  it('gestes : deux tours ne se ressemblent pas, ni deux personnes ; chaque tour commence et finit bras le long du corps ; même horloge, même geste', () => {
    const autre = parolesFoule(c.n, vue.cercles), traces: string[] = []; let gestes = 0, vus = 0; const axes = new Set<number>();
    vue.cercles.forEach((_, g) => { for (let k = paroles.numero(g, T0) + 1, e = 0; e < 6; e++, k++) {
      const D = paroles.debut(g, k), F = paroles.debut(g, k + 1), o = paroles.orateur(g, D + 0.01); let tr = '', av = 0, pasX = 0;
      expect(paroles.place(o, D + 0.001)).toBe(0); expect(paroles.place(o, F - 0.001)).toBeLessThan(0.01);
      for (let s = D + 0.001; s < F; s += 1 / 120) { const x = paroles.place(o, s), a = paroles.axe(o, s); expect(autre.place(o, s)).toBe(x); vus++; if (x > 0.5) { gestes++; axes.add(a); } if (a !== 3 && av < 3) pasX = Math.max(pasX, Math.abs(x - (tr ? av : x))); av = a === 3 ? 9 : x; }
      for (let s = 0; s < 3; s += 0.1) tr += Math.round(paroles.place(o, D + s) * 4) + '' + paroles.axe(o, D + s); traces.push(tr); expect(paroles.bras(o, D + 0.31)).toBe(0); expect(paroles.bras(o, F - 0.01)).toBe(0);
    } });
    dire('gestes pris', (100 * gestes / vus).toFixed(0), '% du tour ; axes', [...axes].sort().join(' '), ';', new Set(traces).size, 'débuts différents sur', traces.length);
    expect(new Set(traces).size).toBeGreaterThan(0.98 * traces.length); expect(axes.size).toBe(4); expect(gestes / vus).toBeGreaterThan(0.4); expect(gestes / vus).toBeLessThan(0.85);
  });
  it('quand la parole passe : mains et pieds sans saut chez celui qui finit et celui qui commence, à 60 et 120 images par seconde ; horloge décalée de 2 ms : rien ne bouge', () => {
    let mains = [0, 0], pieds = 0, n = 0, decale = 0, bras = 0;
    for (let g = 0; g < vue.cercles.length && n < 10; g += 2) for (const [q, hz] of [60, 120].entries()) { const k = paroles.numero(g, 300) + 2, D = paroles.debut(g, k), a = paroles.orateur(g, D - 0.01), z = paroles.orateur(g, D + 0.01); n++;
      t = D - 2.2; for (let e = 0; e < 0.4 * hz; e++) image(a, 9, 1 / hz); let av = [corps(a), corps(z)]; const un = av;
      while (t < D + 2.5) { image(a, 9, 1 / hz); const r = [corps(a), corps(z)]; for (const e of [0, 1]) { expect(r[e].complet).toBe(true); mains[q] = Math.max(mains[q], pas(av[e], r[e], MAINS)); pieds = Math.max(pieds, pas(av[e], r[e], PIEDS)); bras = Math.max(bras, pas(un[e], r[e], MAINS)); }
        av = r; }
      t += 0.002; cadrer(a, 9); decale = Math.max(decale, pas(av[0], corps(a), MAINS), pas(av[1], corps(z), MAINS)); }
    dire('passages', n, ': main par image', mains.map(x => (100 * x).toFixed(1)).join(' / '), 'cm (60 / 120 Hz), pied', (100 * pieds).toFixed(2), 'cm ; 2 ms', (100 * decale).toFixed(2), 'cm ; course', (100 * bras).toFixed(0), 'cm');
    expect(n).toBe(10); expect(mains[0]).toBeLessThan(0.05); expect(mains[1]).toBeLessThan(0.028); expect(pieds).toBeLessThan(0.006); expect(decale).toBeLessThan(0.006); expect(bras).toBeGreaterThan(0.25);
  });

  it('la main de qui parle ne va pas dans le voisin : sur les 28 groupes, à plus de 0,17 m de l\'axe de son buste (T353)', () => {
    let pire = 9, dans = 0, vus = 0;
    vue.cercles.forEach((_, g) => {
      let pres = 9;
      for (let u = T0; u < T0 + 240; u += 0.25) {
        const i = paroles.orateur(g, u); if (i < 0 || !paroles.parle(i, u) || paroles.place(i, u) < 0.3) continue;
        // le corps de foule tel qu'il est dessiné à l'instant u
        t = u; cadrer(i, 20); const r = corps(i); expect(r.complet).toBe(false); vus++;
        for (let j = 0; j < c.n; j++) if (j !== i && Math.abs(specX(c, j) - specX(c, i)) < 1.2 && Math.abs(specY(c, j) - specY(c, i)) < 1.2)
          for (const m of MAINS) { const h = r.p[m]; if (h.y > 0.85 && h.y < 1.6) pres = Math.min(pres, Math.hypot(h.x - specX(c, j), h.z + specY(c, j))); }
      }
      pire = Math.min(pire, pres); if (pres < 0.17) dans++;
    });
    t = 100;
    dire('mains dans un voisin : groupes', dans, '; au plus près', pire.toFixed(3), 'm');
    expect(vus).toBeGreaterThan(3000); expect(dans).toBe(0); expect(pire).toBeGreaterThan(0.17);
  });
  it('ni le bras entier : bras, avant-bras et main avec ses doigts à plus de 0,17 m du buste et de la tête des voisins (T353)', () => {
    let pire = 9, vus = 0; const dans: string[] = [];
    vue.cercles.forEach((_, g) => {
      let pres = 9;
      for (let u = T0; u < T0 + 240; u += 0.5) {
        const i = paroles.orateur(g, u); if (i < 0 || !paroles.parle(i, u)) continue;
        t = u; cadrer(i, 20); const r = corps(i); vus++;
        for (let j = 0; j < c.n; j++) {
          if (j === i || Math.abs(specX(c, j) - specX(c, i)) > 1.2 || Math.abs(specY(c, j) - specY(c, i)) > 1.2) continue;
          const v = corps(j).p;
          // épaule, coude, main (rangs dans OS), puis 15 cm de doigts dans le prolongement de l'avant-bras
          for (const [ep, co, ma] of [[7, 8, 2], [9, 10, 3]]) {
            const bout = r.p[ma].clone().add(r.p[ma].clone().sub(r.p[co]).setLength(0.15));
            for (const [a, z] of [[r.p[ep], r.p[co]], [r.p[co], bout]]) pres = Math.min(pres, entreSegments(a, z, v[0], v[6]), entreSegments(a, z, v[1], v[1]));
          }
        }
      }
      pire = Math.min(pire, pres); if (pres < 0.17) dans.push(`g${g} ${pres.toFixed(3)}`);
    });
    t = 100;
    dire('bras dans un voisin :', dans.length, dans.join(', '), '; au plus près', pire.toFixed(3), 'm');
    expect(vus).toBeGreaterThan(2000); expect(dans).toEqual([]);
  }, 300_000);
  it('dans la vue : l\'autre d\'une paire sorti de la foule, le corps resté n\'a plus aucun geste (T353)', () => {
    // quatre paires et non la première venue : l'ampleur des gestes d'une paire dépend du tirage de la foule (T433)
    const main = (a: number) => { let loin = 0; for (let u = T0; u < T0 + 60; u += 0.25) { t = u; cadrer(a, 20); const r = corps(a); loin = Math.max(loin, ...MAINS.map(m => r.p[m].clone().sub(r.p[0]).length())); } return loin; };
    const ecarts = vue.cercles.filter(g => g.gens.length === 2).slice(0, 4).map(({ gens: [a, b2] }) => { const a2 = main(a); c.out[b2] = 1; const seul = main(a); c.out[b2] = 0; return a2 - seul; }); t = 100;
    dire('main au plus loin du bassin, à deux moins seul :', ecarts.map(e => e.toFixed(2)).join(', '), 'm');
    expect(ecarts.length).toBe(4); expect(Math.min(...ecarts)).toBeGreaterThan(-0.02); expect(Math.max(...ecarts)).toBeGreaterThan(0.1);
  });
  it('l\'un d\'une paire parti : personne ne parle à personne, bras rendus sans saut ; revenu, les tours reprennent au tour suivant (T353)', () => {
    const paires = vue.cercles.filter(q => q.gens.length === 2), parti = new Uint8Array(c.n);
    expect(paires.length).toBeGreaterThan(8);
    const p = parolesFoule(c.n, vue.cercles, i => !parti[i]);
    let apres = 0, total = 0, saut = 0, reprises = 0;
    // saut : avancement du geste à l'image où la parole est prise ou rendue (0 : bras le long du corps, sauf au passage aux mains ouvertes)
    const bouts = (i: number, de: number, a: number, voir: (u: number) => void) => {
      let avant = p.parle(i, de), x = p.place(i, de), axe = p.axe(i, de);
      for (let u = de; u < a; u += 1 / 60) {
        const la = p.parle(i, u), y = p.place(i, u), z = p.axe(i, u);
        if (la !== avant) saut = Math.max(saut, la ? (z === PASSE_EO ? 9 : y) : axe === PASSE_EO ? 9 : x);
        avant = la; x = y; axe = z; voir(u);
      }
    };
    for (const q of paires) {
      const g = vue.cercles.indexOf(q), [a, b] = q.gens;
      // parti au beau milieu d'un tour, à son geste le plus ample
      let t = T0; while (!(p.parle(a, t) && p.place(a, t) > 1.2)) t += 0.05;
      parti[b] = 1;
      let muet = -1;
      bouts(a, t, t + 60, u => {
        if (muet < 0 && !p.parle(a, u)) muet = u - t;
        if (muet >= 0) { total++; if (p.parle(a, u)) apres++; expect(p.hoche(a, u) + p.rire(a, u)).toBe(0); }
      });
      expect(muet).toBeGreaterThan(0); expect(muet).toBeLessThan(14);
      expect(p.orateur(g, t + 30)).toBe(-1); expect(p.bras(a, t + 30)).toBe(1); expect(p.vers(a, t + 30)).toBe(-1);
      // l'absent ne parle jamais
      parti[b] = 0; parti[a] = 1;
      for (let u = t + 100; u < t + 130; u += 0.1) expect(p.parle(a, u)).toBe(false);
      parti[a] = 0;
      for (const i of [a, b]) bouts(i, t + 200, t + 260, u => { if (p.parle(i, u)) reprises++; });
    }
    dire('paires', paires.length, 'saut de geste au plus', saut.toFixed(3), 'tours après le départ', apres, 'sur', total);
    expect(apres).toBe(0); expect(saut).toBeLessThan(0.1); expect(reprises).toBeGreaterThan(paires.length * 2000);
  });
});

describe('public au repos, marcheurs arrêtés (B641)', () => {
  it('un spectateur sur quatre de ceux qui se balancent écoute debout, pieds écartés ; aucune ligne propre, voisins différents', () => {
    t = 300; for (let k = 0; k < 5; k++) image(75, 20); const danse = Array.from({ length: c.n0 }, (_, i) => i).filter(i => l0[i] === 0);
    // qui danse bouge les mains ou le bassin sur une mesure ; qui écoute à peine : mesuré sur chacun, à la même distance, en deux secondes
    const suivi = danse.map(i => { cadrer(i, 20); return corps(i); }), course = danse.map(() => 0); let large = 9;
    for (let k = 0; k < 24; k++) danse.forEach((i, q) => { if (q === 0) t += 1 / 12; cadrer(i, 20); const r = corps(i); course[q] = Math.max(course[q], Math.hypot(r.p[0].x - suivi[q].p[0].x, r.p[0].z - suivi[q].p[0].z)); });
    const calmes = danse.filter((_, q) => course[q] < 0.03); for (const i of calmes) { cadrer(i, 20); large = Math.min(large, chevilles(corps(i)) / voulu(i)); }
    dire('spectateurs qui se balancent', danse.length - calmes.length, ', qui écoutent debout', calmes.length, ': bassin', (100 * Math.max(...danse.flatMap((_, q) => course[q] < 0.03 ? [course[q]] : []))).toFixed(1), 'cm contre', (100 * Math.min(...course.filter(x => x >= 0.03))).toFixed(1), '; chevilles', large.toFixed(2), 'fois l\'écart voulu au moins');
    expect(calmes.length).toBeGreaterThan(0.15 * danse.length); expect(calmes.length).toBeLessThan(0.35 * danse.length); expect(large).toBeGreaterThan(0.29 / 0.33);
  });
  it('un marcheur qui s\'arrête finit pieds écartés, le poids d\'un côté, sur les deux corps', () => {
    for (const [d, complet] of [[20, false], [10, true]] as const) { const l: number[] = [], poids: number[] = []; let n = 0;
      for (let i = c.n0; i < c.amb.fin && n < 8; i++) { if (c.amb.kind[i] !== 1) continue; let att = 0; while (c.loop[i] === 5 && att++ < 4000) stepAmbient(c, 1 / 60); if (c.loop[i] === 5) continue; while (c.loop[i] !== 5 && att++ < 8000) stepAmbient(c, 1 / 60);
        let r = image(i, d); for (let k = 0; k < 60; k++) r = image(i, d); while (c.loop[i] === 5 && att++ < 14000) r = image(i, d); if (c.loop[i] === 5) continue;
        // la simulation est arrêtée là : il reste debout deux secondes et demie
        for (let k = 0; k < 150; k++) { t += 1 / 60; cadrer(i, d); r = corps(i); } n++; expect(r.complet).toBe(complet); l.push(chevilles(r) / voulu(i)); const m = r.p[4].clone().add(r.p[5]).multiplyScalar(0.5), e = Math.hypot(r.p[0].x - m.x, r.p[0].z - m.z); poids.push(e); }
      dire('marcheurs arrêtés à', d, 'm :', n, '; chevilles, en part de l\'écart voulu', l.map(x => x.toFixed(2)).join(' '), '; bassin hors du milieu', poids.map(x => (100 * x).toFixed(0)).join(' '), 'cm');
      expect(n).toBeGreaterThanOrEqual(4); expect(Math.min(...l)).toBeGreaterThan(0.27 / 0.33); expect(Math.min(...poids)).toBeGreaterThan(0.02); }
  });
});
