// T296 : le grand sapin de Noël (branches en cartes d'aiguilles, neige posée dessus, cœur sombre) s'ouvre devant le joueur comme
// le reste du décor, et la chanteuse part avec sa scène quand celle-ci s'ouvre.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { admis, DEVANT, emporte, envahit, etatDevant, obstrue, regarderDevant, type Vue } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { objetsNoel, SAPIN_V, SAPIN_VUE } from '../src/decor/noel-objets';
import { SOLIDS, type SolidShape } from '@shared/world';
import { SAPIN } from '@shared/noel';
import { SINGER, STAGE } from '@shared/concert';
import { WALKER_R } from '@shared/walker';
import { CAM_LARGE } from '../src/tuning';

// T1120 : ces règles ne dépendent pas du recul ; leurs cas sont mesurés dans la vue large (trottinette, neige, cube), celle de tous avant T1120
const foot = { camDist: CAM_LARGE.dist, camHeight: CAM_LARGE.height };

// textes des sources, pour le câblage
const SRC = { noel: (await import('../src/decor/noel.ts?raw')).default as string, concert: (await import('../src/concert.ts?raw')).default as string, crepes: (await import('../src/crepes.ts?raw')).default as string, partage: (await import('../../shared/noel.ts?raw')).default as string };
const L = 1334, H = 594;
const camera = new THREE.PerspectiveCamera(60, L / H, 0.5, 1600), p = new THREE.Vector3();
/** La caméra du jeu à pied : celle de src/tuning.ts (comme t290.test.ts). */
function poser(x: number, y: number, h: number) {
  const c = { x: x - foot.camDist * Math.cos(h), y: y - foot.camDist * Math.sin(h), z: foot.camHeight };
  camera.position.set(c.x, c.z, -c.y); camera.lookAt(x + 2 * Math.cos(h), 1.5, -(y + 2 * Math.sin(h))); camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements, axe = (i: number, s: number) => ({ x: s * e[i], y: -s * e[i + 2], z: s * e[i + 1] });
  const vue: Vue = { f: axe(8, -1), r: axe(0, 1), u: axe(4, 1), tx: 1 / camera.projectionMatrix.elements[0], ty: 1 / camera.projectionMatrix.elements[5] };
  return { c, vue, loin: -p.set(x, 0.9, -y).applyMatrix4(camera.matrixWorldInverse).z - 0.21 };
}
// le sapin tel que le jeu le construit, et ses cylindres pour la vue tels que `basculerNoel` les pose
const chantier = objetsNoel(); let fin = chantier.next(); while (!fin.done) fin = chantier.next();
const { arbre, o } = fin.value;
const CYL: SolidShape[] = SAPIN_VUE.map(([r, z]) => ({ kind: 'circle', x: SAPIN.x, y: SAPIN.y, r, z, tag: 'noel' }));
/** Sommets d'un maillage du sapin : distance à l'axe, hauteur, couleur, normale. */
const sommets = (g: THREE.BufferGeometry) => { const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal; return Array.from({ length: P.count }, (_, i) => ({ rho: Math.hypot(P.getX(i) - SAPIN.x, P.getZ(i) + SAPIN.y), x: P.getX(i), y: P.getY(i), z: P.getZ(i), r: C.getX(i), v: C.getY(i), b: C.getZ(i), ny: N.getY(i) })); };
const OP = sommets(arbre.opaque), CA = sommets(arbre.cartes), TOUS = [...OP, ...CA];
/** Rayon réel des branches autour d'une hauteur (m), mesuré sur les maillages. */
const rayonA = (z: number) => TOUS.reduce((m, s) => Math.abs(s.y - z) < 0.6 ? Math.max(m, s.rho) : m, 0);
const ouvert = (x: number, y: number, h: number, listes: readonly (readonly SolidShape[])[], tenu = false) => { const v = poser(x, y, h); return envahit(v.c, v.vue, v.loin, listes, tenu); };

describe('T296 — le sapin : ce que la règle de la caméra en voit', () => {
  it('les cylindres enveloppent toutes les branches, sans déborder de plus de 0,9 m', () => {
    for (const s of TOUS) expect(CYL.some(c => c.kind === 'circle' && s.rho <= c.r && s.y <= c.z), `sommet à ${s.rho.toFixed(2)} m de l'axe, ${s.y.toFixed(2)} m de haut`).toBe(true);
    // chaque cylindre serre l'arbre réel dans sa tranche
    SAPIN_VUE.forEach(([r, z], k) => { const bas = k ? SAPIN_VUE[k - 1][1] : 0, reel = TOUS.reduce((m, s) => s.y > bas - 0.6 && s.y <= z ? Math.max(m, s.rho) : m, 0); expect(r - reel, `cylindre ${k}`).toBeLessThan(0.9); });
    // du plus large au plus étroit, du plus bas au plus haut, et plus larges que le tronc (seul obstacle partagé)
    for (let k = 1; k < SAPIN_VUE.length; k++) { expect(SAPIN_VUE[k][0]).toBeLessThan(SAPIN_VUE[k - 1][0]); expect(SAPIN_VUE[k][1]).toBeGreaterThan(SAPIN_VUE[k - 1][1]); }
    expect(SAPIN_VUE[0][0]).toBeGreaterThan(SAPIN.r + 3);
  });
  it('le monde de Noël pose ces cylindres pour la vue seulement : rien dans la simulation partagée', () => {
    const src = SRC.noel;
    expect(src).toMatch(/for \(const \[r, z\] of SAPIN_VUE\) OCCULTE\.push\(\{ kind: 'circle', x: SAPIN\.x, y: SAPIN\.y, r, z, tag: 'noel' \}\)/);
    expect(SRC.partage).toContain('export const SAPIN = { x: 36, y: 4, z: 17, r: 2.1 };');
  });
  it('les deux vues du signalement s\'ouvrent ; sans les cylindres, non', () => {
    for (const [x, y, h] of [[40, 10, 0.6], [36, 14, Math.PI / 2]]) { expect(ouvert(x, y, h, [SOLIDS, CYL])).toBe(true); expect(ouvert(x, y, h, [SOLIDS])).toBe(false); }
  });
  it('partout autour de l\'arbre : dès que la caméra est dans les branches, tout s\'ouvre', () => {
    let dedans = 0, sans = 0;
    for (let a = 0; a < 24; a++) for (let d = 2.4; d <= 13; d += 0.5) for (let q = 0; q < 12; q++) {
      const x = SAPIN.x + d * Math.cos(a * Math.PI / 12), y = SAPIN.y + d * Math.sin(a * Math.PI / 12), h = q * Math.PI / 6, v = poser(x, y, h);
      // caméra dans les branches : à 0,3 m au moins sous leur contour, à sa hauteur
      if (Math.hypot(v.c.x - SAPIN.x, v.c.y - SAPIN.y) > rayonA(v.c.z) - 0.3) continue;
      dedans++; if (!envahit(v.c, v.vue, v.loin, [SOLIDS], false)) sans++;
      expect(envahit(v.c, v.vue, v.loin, [SOLIDS, CYL], false), `joueur (${x.toFixed(1)}, ${y.toFixed(1)}) cap ${h.toFixed(2)}`).toBe(true);
    }
    // le parcours passe bien par l'intérieur de l'arbre, et la règle sans les cylindres y laissait la caméra
    expect(dedans).toBeGreaterThan(300); expect(sans / dedans).toBeGreaterThan(0.9);
  });
  it('joueur derrière l\'arbre, caméra dehors : la vue est bouchée (ellipse) ; à côté de l\'arbre, rien', () => {
    // caméra à 9 m au sud de l'axe, joueur à 3 m au sud : rien entre eux ; joueur de l'autre côté : l'arbre est sur la ligne
    const libre = poser(SAPIN.x, SAPIN.y - 9, Math.PI / 2), derriere = { x: SAPIN.x, y: SAPIN.y + 9, z: 0 }, cam = { x: SAPIN.x, y: SAPIN.y - 9, z: 2.9 };
    expect(obstrue(cam, derriere, [0.3, 0.3], [SOLIDS, CYL], false)).toBe(true);
    expect(envahit(libre.c, libre.vue, libre.loin, [SOLIDS, CYL], false)).toBe(false);
    expect(obstrue({ x: SAPIN.x + 12, y: SAPIN.y - 9, z: 2.9 }, { x: SAPIN.x + 12, y: SAPIN.y + 9, z: 0 }, [0.3, 0.3], [SOLIDS, CYL], false)).toBe(false);
  });
  it('en s\'éloignant de l\'arbre puis en revenant : une bascule dans chaque sens, aucune sur un va-et-vient au seuil', () => {
    const marche = (d0: number, d1: number, pas: number) => { let tenu = ouvert(SAPIN.x + d0, SAPIN.y, 0, [SOLIDS, CYL]), n = 0, ou = NaN;
      for (let d = d0; pas > 0 ? d <= d1 : d >= d1; d += pas) { const v = ouvert(SAPIN.x + d, SAPIN.y, 0, [SOLIDS, CYL], tenu); if (v !== tenu) { n++; ou = d; tenu = v; } } return { n, ou }; };
    const aller = marche(6, 16, 0.05), retour = marche(16, 6, -0.05);
    expect(aller.n).toBe(1); expect(retour.n).toBe(1);
    // hystérésis : on rouvre plus près de l'arbre qu'on ne referme
    expect(aller.ou - retour.ou).toBeGreaterThan(0.2);
    for (const seuil of [aller.ou, retour.ou]) { let tenu = ouvert(SAPIN.x + seuil - 0.07, SAPIN.y, 0, [SOLIDS, CYL]), n = 0;
      for (let k = 0; k < 200; k++) { const v = ouvert(SAPIN.x + seuil + (k % 2 ? 0.07 : -0.07), SAPIN.y, 0, [SOLIDS, CYL], tenu); if (v !== tenu) { n++; tenu = v; } } expect(n).toBeLessThanOrEqual(1); }
  });
});

describe('T296 — le sapin : sa forme', () => {
  const tri = (g: THREE.BufferGeometry) => g.index!.count / 3;
  it('budget : au plus 6 000 triangles de plus que l\'ancien sapin (230 branches de 30 triangles), deux maillages', () => {
    const avant = 230 * 30, apres = tri(arbre.opaque) + tri(arbre.cartes);
    expect(apres).toBeGreaterThan(avant); expect(apres - avant).toBeLessThanOrEqual(6000);
    expect(arbre.cartes.attributes.uv.count).toBe(arbre.cartes.attributes.position.count);
  });
  it('la neige ne tient que sur le dessus des branches ; leur dessous et le cœur sont sombres', () => {
    const neige = OP.filter(s => s.v > 0.45), sombre = OP.filter(s => s.v < 0.2);
    expect(neige.length).toBeGreaterThan(3000); expect(sombre.length).toBeGreaterThan(2000); expect(neige.length + sombre.length).toBe(OP.length);
    // normales lissées : un coussin regarde le ciel, bords compris ; aucune face blanche tournée vers le sol
    expect(neige.filter(s => s.ny < 0.15).length / neige.length).toBeLessThan(0.02);
    expect(Math.min(...neige.map(s => s.ny))).toBeGreaterThan(-0.05);
    // le dessous des branches regarde le sol
    const dessous = sombre.filter(s => s.ny < -0.3); expect(dessous.length).toBeGreaterThan(1800);
  });
  it('le tronc se voit au pied : aucune branche sous 0,8 m, et le premier étage part de `pied`', () => {
    expect(Math.min(...TOUS.map(s => s.y))).toBeGreaterThan(0.8);
    expect(Math.max(...TOUS.filter(s => s.rho < 0.3).map(s => s.y))).toBeGreaterThan(SAPIN.z - 2.5);
    expect(SAPIN_V.pied).toBeGreaterThan(2.5);
    // cœur sombre : plus étroit que la moitié des branches à sa base, et aucune carte ne part de plus bas que lui
    expect(SAPIN_V.coeur).toBeLessThan(0.5);
  });
  it('les lampes tiennent aux branches (bout ou mi-longueur), et la neige voisine est réchauffée', () => {
    // les lampes du sapin sont posées les premières, jusqu'à celles de l'étoile (k = -1)
    const lampes = o.lampes.slice(0, o.lampes.findIndex(l => l.k === -1));
    expect(lampes.length).toBeGreaterThan(280);
    for (const l of lampes) expect(CA.some(s => Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < 0.35), `lampe à ${l.y.toFixed(1)} m`).toBe(true);
    // rouge sur bleu de la neige : près d'une lampe chaude, bien plus haut que loin de toute lampe
    const chaudes = lampes.filter(l => l.c === 0xffcf7a), neige = OP.filter(s => s.v > 0.45);
    const pres = neige.filter(s => chaudes.some(l => Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < 0.4)), loin = neige.filter(s => !lampes.some(l => Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < 1.6));
    const rb = (l: typeof neige) => l.reduce((a, s) => a + s.r / s.b, 0) / l.length;
    expect(pres.length).toBeGreaterThan(50); expect(loin.length).toBeGreaterThan(50);
    expect(rb(pres) / rb(loin)).toBeGreaterThan(1.8);
  });
  it('les cartes sont dessinées après l\'opaque, découpées, hors de la variante enneigée, et compilées dans le noir', () => {
    const src = SRC.noel;
    expect(src).toMatch(/new THREE\.Mesh\(arbre\.opaque, nu\(vcSmooth\)\)/);
    expect(src).toMatch(/new THREE\.Mesh\(arbre\.cartes, new THREE\.MeshBasicMaterial\(\{ map: aig, vertexColors: true, alphaTest: 0\.5, alphaToCoverage: true, side: THREE\.DoubleSide \}\)\)/);
    expect(src).toMatch(/sc\.renderOrder = 1/);
    expect(src).toMatch(/yield\* preparerNeige\(scene, \.\.\.compiler\); for \(const q of \[sa, sc\]\) \{ compiler\[0\]\.compile\(q, compiler\[1\], scene\); yield; \}/);
  });
});

describe('T296 — ce qui se tient sur un objet ouvert part avec lui', () => {
  const image = (x: number, y: number, h: number, n = 1) => { for (let k = 0; k < n; k++) { poser(x, y, h); viserSujet(x, 0, -y, 0.3, 0.3); regarderDevant(camera, 1 / 60, L, H); } return etatDevant(); };
  it('dos à la scène, la chanteuse part quand l\'ouverture a passé la moitié, pas avant ; elle revient quand on s\'éloigne', () => {
    image(71, -50, Math.PI / 2, 40);
    expect(etatDevant().large).toBe(0); expect(emporte(SINGER.x, SINGER.y, STAGE.z)).toBe(false);
    // la scène s'ouvre en `monte` s : la chanteuse reste tant que la part n'a pas atteint `emporte[0]`
    let vue = 0, partie = -1;
    for (let k = 0; k < 40; k++) { const e = image(71, STAGE.y + STAGE.hh + WALKER_R, Math.PI / 2); if (emporte(SINGER.x, SINGER.y, STAGE.z)) { if (partie < 0) partie = e.large; } else { expect(partie).toBe(-1); vue = e.large; } }
    expect(etatDevant().large).toBe(1); expect(vue).toBeGreaterThan(0.4); expect(vue).toBeLessThanOrEqual(DEVANT.emporte[0] + 1e-9); expect(partie).toBeGreaterThan(DEVANT.emporte[0]);
    // seul ce qui est en hauteur et devant le dos du joueur part : ni une personne au sol, ni quelqu'un perché au-delà de lui
    expect(emporte(SINGER.x, SINGER.y, 0)).toBe(false);
    expect(emporte(71, -68, STAGE.z)).toBe(false);
    // retour : elle revient sous `emporte[1]`, une seule fois
    let retours = 0, etait = true, revenue = -1;
    for (let k = 0; k < 40; k++) { const e = image(71, -50, Math.PI / 2), la = emporte(SINGER.x, SINGER.y, STAGE.z); if (la !== etait) { retours++; etait = la; revenue = e.large; } }
    expect(retours).toBe(1); expect(revenue).toBeLessThanOrEqual(DEVANT.emporte[1]); expect(revenue).toBeGreaterThan(0.2);
  });
  it('face à la scène, de loin ou de près : elle chante', () => {
    image(71, -66, -Math.PI / 2, 40); expect(emporte(SINGER.x, SINGER.y, STAGE.z)).toBe(false);
    image(71, -72.5, -Math.PI / 2, 40); expect(emporte(SINGER.x, SINGER.y, STAGE.z)).toBe(false);
  });
  it('le concert la cache alors au lieu de la poser', () => {
    const src = SRC.concert;
    expect(src).toMatch(/if \(emporte\(SINGER\.x, SINGER\.y, STAGE\.z\)\) people\.hide\(slotSinger\); else people\.pose\(slotSinger, poseChant, poseT\);/);
  });
  it('ce qui est peint ou fixé sur le camion à crêpes suit la règle : un matériau transparent qui le demande est admis, pas les autres', () => {
    const peint = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), refuse = new THREE.MeshBasicMaterial();
    peint.userData.devant = true; refuse.userData.devant = false;
    expect(admis(peint)).toBe(true); expect(admis(halo)).toBe(false); expect(admis(refuse)).toBe(false); expect(admis(new THREE.MeshBasicMaterial())).toBe(true);
    // le maillage des décalques du camion le demande, avant d'être ajouté à la scène (l'inscription du chargement le trouve)
    const src = SRC.crepes, k = src.indexOf('mat.userData.devant = true;');
    expect(k).toBeGreaterThan(src.indexOf('new THREE.MeshBasicMaterial({ map: atlas(), vertexColors: true, transparent: true, depthWrite: false })')); expect(src.indexOf('scene.add(mesh)', k)).toBeGreaterThan(k);
  });
});
