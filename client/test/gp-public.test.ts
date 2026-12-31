import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { agiteDamier, agiteVert, AGITE_VERT, APPROCHE, bordure, DEPART_S, distanceCouloir, grille, LIEUX, LONGUEUR, nouvelleCourse, pose, projeter, TOURS } from '@shared/gp';
import { ARRET, COURSE, devantPorte, HOTE, TOUTES_CABINES } from '@shared/passage';
import { staticGap, STATICS } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import { deblayer } from '../src/zones/deblai';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { avancer, cycleNeuf, type Entree } from '../src/zones/cycle';
import { decorGp } from '../src/decor/gp';
import { DIRECTION, drapeauxGp, MARCHE } from '../src/decor/gp-drapeaux';
import { GROUPES, PORTEURS, publicGp, spectateurs } from '../src/decor/gp-public';

const textes = import.meta.glob('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** L'endroit de la piste dont le bord est le plus proche : à côté d'un endroit large (T762), l'axe le plus proche peut être celui de l'autre sens. */
const bord = (x: number, y: number) => { let m = Infinity, s = 0; for (let i = 0; i < LONGUEUR; i++) { const p = pose(i), d = Math.hypot(x - p.x, y - p.y) - bordure(i); if (d < m) { m = d; s = i; } } return projeter(x, y, s); };
const lire = async (n: string) => { const cat = ZONES.find(z => z.nom === n)!; return lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat); };

describe('T737b : le public du Grand Prix', () => {
  const gens = spectateurs();
  it('près de deux cents personnes, serrées à la ligne de départ, des deux côtés, toutes derrière la barrière et tournées vers la piste', () => {
    expect(gens.length).toBeGreaterThanOrEqual(200); expect(gens.length).toBeLessThanOrEqual(GROUPES.reduce((n, g) => n + g.n, 0)); expect(gens.length).toBeLessThanOrEqual(240);
    for (const cote of [-1, 1]) expect(gens.filter(g => projeter(g.x, g.y).ecart * cote > 0).length).toBeGreaterThan(70);
    expect(gens.filter(g => Math.hypot(g.x - pose(DEPART_S).x, g.y - pose(DEPART_S).y) < 45).length).toBeGreaterThanOrEqual(34);
    for (const g of gens) {
      const d = distanceCouloir(g.x, g.y), q = bord(g.x, g.y), p = pose(q.s), vers = Math.atan2(p.y - g.y, p.x - g.x);
      expect(d).toBeGreaterThan(0.25); expect(d).toBeLessThan(1.8); expect(Math.abs(q.ecart)).toBeGreaterThan(bordure(q.s)); expect(Math.cos(g.h - vers)).toBeGreaterThan(0.85);
    }
  });
  it('personne dans un mur, un arbre gardé, un autre spectateur ni devant la porte de la cabine', async () => {
    const solides = [...STATICS]; for (const n of LIEUX) { const p = await lire(n); deblayer(p, distanceCouloir, 0, 1); solides.push(...p.sim.solides); }
    for (const g of gens) for (const s of solides) expect(staticGap(s, g.x, g.y), `${s.tag} ${g.x.toFixed(1)} ${g.y.toFixed(1)}`).toBeGreaterThan(0.25);
    gens.forEach((a, i) => gens.slice(i + 1).forEach(b => expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.x} ${a.y}`).toBeGreaterThan(0.45)));
    const porte = devantPorte(TOUTES_CABINES[COURSE], ARRET); for (const g of gens) expect(Math.hypot(g.x - porte.x, g.y - porte.y)).toBeGreaterThan(1);
  });
  it('un seul maillage immobile, léger, les pieds au sol, les têtes à hauteur d\'homme et des bras levés', () => {
    const m = publicGp(), g = m.geometry; g.computeBoundingBox(); const b = g.boundingBox!;
    expect(m.count).toBe(1); expect(g.index!.count / 3).toBeLessThan(40000); expect(g.index!.count / 3).toBeGreaterThan(gens.length * 80);
    expect(b.min.y).toBeGreaterThan(0.05); expect(b.min.y).toBeLessThan(0.15); expect(b.max.y).toBeGreaterThan(2); expect(b.max.y).toBeLessThan(2.8);
    for (const v of g.getAttribute('position').array) if (!Number.isFinite(v)) throw new Error('sommet perdu');
    // personne ne déborde sur la piste, bras compris 
    const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) expect(distanceCouloir(p.getX(i), -p.getZ(i))).toBeGreaterThan(-0.6);
    console.log('public', gens.length, 'personnes', g.index!.count / 3, 'triangles', p.count, 'sommets');
  });
  it('T759 : deux porteurs de drapeau à la ligne, un de chaque côté : le vert du départ, le damier de l\'arrivée', async () => {
    expect(PORTEURS.map(p => p.damier)).toEqual([false, true]);
    const [a, b] = PORTEURS.map(p => projeter(p.x, p.y)); expect(a.ecart * b.ecart).toBeLessThan(0);
    // devant ma case (la dernière) et avant le portique : après lui, son montant les cache à la grille et à qui arrive
    const moi = projeter(grille(7).x, grille(7).y).s; for (const q of [a, b]) { expect(q.s).toBeLessThan(DEPART_S - 3); expect(q.s - moi).toBeGreaterThan(8); }
    for (const q of [a, b]) { expect(Math.abs(q.s - DEPART_S)).toBeLessThan(16); expect(Math.abs(q.ecart) - bordure(q.s)).toBeGreaterThan(0.45); }
    // la marche ne touche ni un mur, ni un arbre, ni la porte de la cabine, ni un spectateur
    const solides = STATICS.filter(s => s.tag !== 'gp'), p = await lire(HOTE); deblayer(p, distanceCouloir, 0, 1); solides.push(...p.sim.solides);
    const porte = devantPorte(TOUTES_CABINES[COURSE], ARRET);
    for (const o of PORTEURS) { for (const s of solides) expect(staticGap(s, o.x, o.y), s.tag).toBeGreaterThan(0.6); expect(Math.hypot(o.x - porte.x, o.y - porte.y)).toBeGreaterThan(2); for (const g of gens) expect(Math.hypot(g.x - o.x, g.y - o.y)).toBeGreaterThan(1.1); }
    // le tissu est au-dessus de la tête, au bout du bras : ses sommets blancs, noirs et verts, près de chaque marche
    const m = drapeauxGp().maille, g = m.geometry.clone().translate(m.position.x, 0, m.position.z), pos = g.getAttribute('position'), col = g.getAttribute('color');
    for (const o of PORTEURS) {
      let vert = 0, blanc = 0, noir = 0, bas = Infinity;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > MARCHE + 1.9 && Math.hypot(pos.getX(i) - o.x, -pos.getZ(i) - o.y) < 2) {
        const [r, v, bl] = [col.getX(i), col.getY(i), col.getZ(i)]; if (v > 4 * r && v > 2 * bl) vert++; else if (r > 0.8 && bl > 0.8) blanc++; else if (r < 0.01 && v < 0.01) noir++; else continue;
        bas = Math.min(bas, pos.getY(i));
      }
      expect(vert, 'vert').toBe(o.damier ? 0 : 384); expect(blanc, 'blanc').toBe(o.damier ? 192 : 0); expect(noir, 'noir').toBe(o.damier ? 192 : 0); expect(bas).toBeGreaterThan(2.6);
    }
  });
  it('caché hors de la course, montré avec le circuit', () => {
    const scene = new THREE.Scene(), sol = new THREE.MeshStandardMaterial(); sol.name = 'sol'; scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sol));
    const d = decorGp(scene), l = ['gp-public', 'gp-drapeaux'].map(n => scene.getObjectByName(n)!);
    for (const m of l) { d.montrer(false); expect(m.visible).toBe(false); expect(m.userData.mobile).toBe(true); d.montrer(true); expect(m.visible).toBe(true); }
  });
});

describe('T759 : les deux drapeaux s\'agitent', () => {
  const DT = 1 / 60, d = drapeauxGp(), g = d.maille.geometry, pos = g.getAttribute('position'), k = g.getAttribute('aDrapeau');
  // la formule même du shader, lue comme du JavaScript
  const dir = new Function('u', 'v', 'a', 'p', 'o', `const { sin, cos, min } = Math, mix = (x, y, t) => x + (y - x) * t; return ${DIRECTION};`) as (u: number, v: number, a: number, p: number, o: number) => number;
  const uRepere = () => { const sh = { uniforms: {} as Record<string, { value: THREE.Matrix3[] }>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; const m = d.maille.material as THREE.Material; m.onBeforeCompile(sh as never, null as never); return { rep: sh.uniforms.uRepere.value, glsl: sh.vertexShader }; };
  const { rep, glsl } = uRepere();
  /** Le bord libre du tissu, en haut (v = 0) ou en bas (1,2), dans le repère du maillage ; `u` : 0 à la hampe. */
  const tissu = (i: number, u: number, v: number): THREE.Vector3 => {
    let j = 0; while (!(k.getY(j) === i * 4 + 2 && Math.abs(k.getZ(j)) < 1e-6 && Math.abs(k.getW(j) - v) < 1e-6)) j++;
    const p = new THREE.Vector3().fromBufferAttribute(pos, j).applyMatrix4(d.hampe[i]), t = d.tissu[i], b = new THREE.Vector3();
    for (let n = 0; n < 8; n++) { const a = dir((n + 0.5) * u / 8, v, t.x, t.y, t.z); p.addScaledVector(b.set(Math.sin(a), Math.cos(a), 0).applyMatrix3(rep[i]).transformDirection(d.hampe[i]), u / 8); }
    p.y -= (0.1 - 0.05 * t.x) * u * u; return p;
  };
  const course = (t: number, vert: boolean, damier: boolean, f: () => void): void => { for (let n = 0; n < Math.round(t / DT); n++) { d.agiter(DT, vert, damier); f(); } };
  const main = (i: number, m: THREE.Matrix4) => d.mains[i].clone().applyMatrix4(m), bout = (i: number) => tissu(i, 0, 0), aile = (i: number) => tissu(i, 1.6, 0);

  it('le shader est bien greffé, et la hampe ne quitte jamais la main ni le bras l\'épaule', () => {
    for (const mot of ['transformed = dPos', 'dirTissu( float u', 'uHampe[ dQui ]']) expect(glsl).toContain(mot);
    d.reposer(); course(6, true, true, () => { for (const i of [0, 1]) {
      expect(main(i, d.hampe[i]).distanceTo(main(i, d.bras[i]))).toBeLessThan(1e-5);
      expect(d.epaules[i].clone().applyMatrix4(d.bras[i]).distanceTo(d.epaules[i])).toBeLessThan(1e-5);
    } });
    // la main au repos est bien celle du corps : des sommets tenus tout entiers par le bras à moins de 12 cm d'elle, et la hampe la traverse
    for (const i of [0, 1]) { let doigts = 0; for (let j = 0; j < pos.count; j++) if (k.getY(j) === i * 4 && k.getX(j) > 0.99 && d.mains[i].distanceTo(new THREE.Vector3().fromBufferAttribute(pos, j)) < 0.12) doigts++; expect(doigts).toBeGreaterThan(3); }
  });
  it('chacun balaie quand on le lui demande, et lui seul ; au repos la hampe est immobile, le tissu frémit', () => {
    for (const i of [0, 1]) {
      d.reposer(); const b0 = bout(1 - i), pistes: number[] = [], mains: number[] = [], vers = new THREE.Vector3(rep[i].elements[0], rep[i].elements[1], rep[i].elements[2]);
      course(4, i === 0, i === 1, () => { pistes.push(bout(i).dot(vers)); mains.push(main(i, d.hampe[i]).dot(vers)); expect(bout(1 - i).distanceTo(b0)).toBeLessThan(1e-6); });
      expect(Math.max(...pistes) - Math.min(...pistes)).toBeGreaterThan(1.8); expect(Math.max(...mains) - Math.min(...mains)).toBeGreaterThan(0.3);
      const a0 = aile(1 - i); course(0.4, false, false, () => {}); expect(aile(1 - i).distanceTo(a0)).toBeGreaterThan(0.02);
    }
  });
  it('sans saut d\'une image à l\'autre, départ, arrêt et reprise en plein geste compris, et le tissu reste au-dessus des voitures', () => {
    d.reposer(); let av = [0, 1].map(aile), bv = [0, 1].map(bout), pire = 0, hampe = 0, bas = Infinity;
    const voir = (): void => { for (const i of [0, 1]) { const a = aile(i), b = bout(i); pire = Math.max(pire, a.distanceTo(av[i])); hampe = Math.max(hampe, b.distanceTo(bv[i])); av[i] = a; bv[i] = b; bas = Math.min(bas, tissu(i, 1.6, 1.2).y); } };
    course(3.3, true, true, voir); course(0.25, false, false, voir); course(1.1, true, true, voir); course(2, false, false, voir);
    console.log('drapeaux : au plus par pas', pire.toFixed(3), 'm au bout du tissu,', hampe.toFixed(3), 'm au bout de la hampe ; au plus bas', bas.toFixed(2), 'm ;', g.index!.count / 3, 'triangles', pos.count, 'sommets');
    expect(pire).toBeLessThan(0.3); expect(hampe).toBeLessThan(0.14); expect(bas).toBeGreaterThan(2);
    for (const i of [0, 1]) expect(d.hampe[i].elements.every((e, n) => Math.abs(e - (n % 5 ? 0 : 1)) < 1e-9)).toBe(true);
  });
  it('le vert au départ, le damier dès l\'approche du premier et jusqu\'au bout', () => {
    const c = nouvelleCourse(); expect([agiteVert(c), agiteDamier(c)]).toEqual([false, false]);
    c.ph = 'course'; c.t = 0; expect([agiteVert(c), agiteDamier(c)]).toEqual([true, false]); c.t = AGITE_VERT - 0.01; expect(agiteVert(c)).toBe(true); c.t = AGITE_VERT + 0.01; expect(agiteVert(c)).toBe(false);
    c.pilotes[3].couru = TOURS * LONGUEUR - APPROCHE - 1; expect(agiteDamier(c)).toBe(false); c.pilotes[3].couru += 2; expect(agiteDamier(c)).toBe(true);
    c.pilotes[3].couru = 0; c.pilotes[0].fini = 340; c.ph = 'fini'; expect([agiteVert(c), agiteDamier(c)]).toEqual([false, true]);
  });
});

describe('T737b : le lieu de la cabine se remonte autour du joueur', () => {
  const z = ZONES.find(q => q.nom === HOTE)!, cab = TOUTES_CABINES[COURSE];
  const e = (o: Partial<Entree>) => ({ t: 10, x: cab.x, y: cab.y, vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false, ceder: false, ici: true, vise: true, retour: true, ...o }) as Entree;
  for (const etat of ['ouverte', 'dedans', 'chantier'] as const) it(`${etat} : refermé puis rechargé quand son déblai n'est plus le bon`, () => {
    const c = cycleNeuf(); c.etat = etat;
    expect(avancer(c, z, e({ refaire: true }))).toBe('liberer'); expect(c.etat).toBe('repos');
    expect(avancer(c, z, e({}))).toBe('charger');
  });
  it('sans cela, un lieu ouvert ne se ferme jamais sur le joueur', () => { const c = cycleNeuf(); c.etat = 'ouverte'; expect(avancer(c, z, e({ doitFermer: true }))).not.toBe('liberer'); });
});
