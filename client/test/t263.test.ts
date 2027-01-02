// T263 : rien ne cache le joueur (`decor/devant.ts`). La règle décidée par image (obstacle sur le segment caméra → joueur, caméra
// sortie de l'aire), son hystérésis et son fondu ; qui suit la règle et qui n'y entre jamais ; le rejet par pixel ; le branchement
// dans le rendu, le chargement, les mondes, la neige, les photos et les zones.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DEVANT, DEVANT_FRAG, admis, avecTrame, dehors, etatDevant, fondre, horsDevant, inscrire, jumeler, obstrue, partDevant, regarderDevant, suivre, tramable, trame } from '../src/decor/devant';
import { effacer, viserSujet } from '../src/decor/efface';
import { SOLIDS, WORLD, type SolidShape } from '@shared/world';
import { CAM_LARGE } from '../src/tuning';

// T1120 : ces règles ne dépendent pas du recul ; leurs cas sont mesurés dans la vue large (trottinette, neige, cube), celle de tous avant T1120
const foot = { camDist: CAM_LARGE.dist, camHeight: CAM_LARGE.height };

const CORPS: [number, number] = [0.3, 0.3], AUTO: [number, number] = [0.95, 2.3];
/** Caméra du jeu à pied (repère de la simulation) : celle de src/tuning.ts. */
const cam = (x: number, y: number, h: number, d = foot.camDist, z = foot.camHeight) => ({ x: x - d * Math.cos(h), y: y - d * Math.sin(h), z });
const pieds = (x: number, y: number) => ({ x, y, z: 0 });
const vue = (x: number, y: number, h: number, tenu = false) => obstrue(cam(x, y, h), pieds(x, y), CORPS, [SOLIDS], tenu);
const fut = (x: number, y: number, r = 0.3, z = 4): SolidShape => ({ kind: 'circle', x, y, r, z, tag: 'essai' });
const mur = (x: number, y: number, hw: number, hh: number, z: number): SolidShape => ({ kind: 'box', x, y, hw, hh, z, tag: 'essai' });
// sources lus tels quels (le rendu ne se charge pas sans navigateur)
const SOURCES: Record<string, string> = {
  '../src/jeu/rendu.ts': (await import('../src/jeu/rendu.ts?raw')).default as string,
  '../src/jeu/monde.ts': (await import('../src/jeu/monde.ts?raw')).default as string,
  '../src/jeu/boucle.ts': (await import('../src/jeu/boucle.ts?raw')).default as string,
  '../src/jeu/crochets.ts': (await import('../src/jeu/crochets.ts?raw')).default as string,
  '../src/jeu/passage.ts': (await import('../src/jeu/passage.ts?raw')).default as string,
  '../src/neige.ts': (await import('../src/neige.ts?raw')).default as string,
  '../src/hd.ts': (await import('../src/hd.ts?raw')).default as string,
  '../src/zones/zones.ts': (await import('../src/zones/zones.ts?raw')).default as string,
};
const lire = (f: string): string => SOURCES[f];

describe('T263 — la vue est-elle bouchée ? (une fois par image)', () => {
  // poses de l'inventaire de T256 où le joueur était caché en entier, dos à l'objet
  const DOS: [string, number, number, number][] = [['camion à crêpes', 54.1, -42.1, 0], ['scène', 71, -73, 1.57], ['enceintes', 66.3, -74, 0], ['cabine', 81.9, -97.2, 0], ['mur de mosaïque', 65.2, -89.5, 3.93],
    ['pied du looping', 96.1, -68.1, 0], ['colonne Morris', -55, 21.4, 0], ['abribus', -26.5, 118.3, 0], ['clôture de chantier', 104, 95, 3.14], ['autocar', -103.3, 7.6, 0], ['camionnette', -105.2, -7.2, 1.57],
    ['mât LED', -103.4, -118.4, 5.5], ['fontaine', -7.9, 63.3, 3.14], ['piédestal', 5, 5, 0.79]];
  it.each(DOS)('dos à : %s', (_n, x, y, h) => { expect(vue(x, y, h)).toBe(true); });
  it('rien en pleine place, ni face à l\'objet, ni pour ce qui s\'efface déjà par instance ou ne s\'efface jamais', () => {
    expect(vue(20, -30, 1.57)).toBe(false);
    // face au camion : la caméra est de l'autre côté du joueur
    expect(vue(54.1, -42.1, Math.PI)).toBe(false);
    // dos à une voiture garée (les voitures restent), à une guérite et à une colonne rostrale (T251, T256)
    expect(vue(-92.9, -49.1, 3.14)).toBe(false);
    for (const tag of ['pavilion', 'lamp', 'edgelamp', 'garee']) { const s = SOLIDS.find(o => o.tag === tag)!, r = s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh);
      expect(obstrue(cam(s.x + r + 0.6, s.y, 0), pieds(s.x + r + 0.6, s.y), CORPS, [[s]], false)).toBe(false);
      expect(obstrue(cam(s.x + r + 0.6, s.y, 0), pieds(s.x + r + 0.6, s.y), CORPS, [[{ ...s, tag: 'essai' }]], false)).toBe(true); }
  });
  it('un fût compte sur l\'axe, pas à côté ; ce que le joueur touche ou qui est devant lui ne compte pas', () => {
    const c = cam(0, 0, 0), j = pieds(0, 0), v = (s: SolidShape, tenu = false) => obstrue(c, j, CORPS, [[s]], tenu);
    expect(v(fut(-3, 0))).toBe(true); expect(v(fut(-3, 0.39))).toBe(true); expect(v(fut(-3, 0.41))).toBe(false);
    // contre lui, à côté (il le touche) ; devant lui ; derrière la caméra
    expect(v(fut(0, 0.6))).toBe(false); expect(v(fut(1.5, 0))).toBe(false); expect(v(fut(-7, 0))).toBe(false);
    // un mur qu'il longe en le touchant (0,3 m) ne compte pas, même la trame posée ; adossé à ce mur, si
    expect(v(mur(0, 0.3 + 0.5, 10, 0.5, 3))).toBe(false); expect(v(mur(0, 0.3 + 0.5, 10, 0.5, 3), true)).toBe(false);
    expect(v(mur(-0.3 - 0.5, 0, 0.5, 10, 3))).toBe(true);
    // boîte tournée de 45° : son coin sur l'axe
    const t: SolidShape = { ...mur(-3, 1.2, 1, 1, 3), ca: Math.SQRT1_2, sa: Math.SQRT1_2 } as SolidShape;
    expect(v(t)).toBe(true); expect(v({ ...t, y: 1.6 } as SolidShape)).toBe(false);
  });
  it('la hauteur : un obstacle bas laisse voir le joueur au-dessus de la taille et ne compte pas', () => {
    const c = cam(0, 0, 0), j = pieds(0, 0), v = (s: SolidShape, tenu = false) => obstrue(c, j, CORPS, [[s]], tenu);
    // balustrade de 1,2 m à 2 m derrière lui, potelet de 0,8 m dans son dos : non ; la même balustrade haute de 2 m : oui
    expect(v(mur(-2, 0, 0.2, 5, 1.2))).toBe(false); expect(v(fut(-0.8, 0, 0.15, 0.8))).toBe(false); expect(v(mur(-2, 0, 0.2, 5, 2))).toBe(true);
    // la ligne caméra → taille, au droit du fût (3 m derrière le joueur)
    const a = foot.camDist - 3 + 0.3 + DEVANT.entree, ligne = foot.camHeight + (DEVANT.taille - foot.camHeight) * a / foot.camDist;
    expect(v(fut(-3, 0, 0.3, ligne + DEVANT.haut[0] + 0.02))).toBe(true); expect(v(fut(-3, 0, 0.3, ligne + DEVANT.haut[0] - 0.02))).toBe(false);
    // du ballon (caméra à 14 m), le même fût de 4 m ne cache rien
    expect(obstrue({ ...c, z: 14 }, j, CORPS, [[fut(-3, 0)]], false)).toBe(false);
    // en voiture : la demi-longueur de la voiture borne le segment, la ligne vise son toit
    expect(obstrue(c, j, AUTO, [[fut(-1.2, 0)]], false)).toBe(false); expect(obstrue(c, j, AUTO, [[fut(-3, 0)]], false)).toBe(true);
  });
  it('hystérésis : un va-et-vient de ±0,07 m autour du seuil ne change pas l\'état ; un seul passage dans chaque sens', () => {
    const c = cam(0, 0, 0), j = pieds(0, 0); let tenu = false, bascules = 0; const seuils: number[] = [];
    const pas = (d: number) => { const b = obstrue(c, j, CORPS, [[fut(-3, d)]], tenu); if (b !== tenu) { bascules++; seuils.push(d); tenu = b; } };
    for (let d = 1; d >= 0; d -= 0.01) pas(d);
    for (let d = 0; d <= 1; d += 0.01) pas(d);
    expect(bascules).toBe(2); expect(seuils[0]).toBeCloseTo(0.3 + DEVANT.entree, 1); expect(seuils[1]).toBeCloseTo(0.3 + DEVANT.sortie, 1);
    expect(seuils[1] - seuils[0]).toBeGreaterThan(0.12);
    tenu = false; bascules = 0; pas(0.3 + DEVANT.entree - 0.01); expect(tenu).toBe(true);
    for (let k = 0; k < 200; k++) pas(0.3 + DEVANT.entree + 0.07 * Math.sin(k * 1.7));
    expect(bascules).toBe(1);
    // en hauteur aussi
    const h = (z: number, t: boolean) => obstrue(c, j, CORPS, [[fut(-3, 0, 0.3, z)]], t), a = foot.camDist - 3 + 0.3 + DEVANT.entree, ligne = foot.camHeight + (DEVANT.taille - foot.camHeight) * a / foot.camDist;
    expect(h(ligne, false)).toBe(false); expect(h(ligne, true)).toBe(true);
  });
  it('la caméra sortie de l\'aire de jeu vaut un obstacle (piles, façades), avec une marge au retour et pas du ballon', () => {
    const j = pieds(WORLD.halfW - 4, 20), c = (dx: number, z = foot.camHeight) => ({ x: WORLD.halfW + dx, y: 20, z });
    expect(dehors(c(-1), j, false)).toBe(false); expect(dehors(c(0.05), j, false)).toBe(false); expect(dehors(c(0.15), j, false)).toBe(true);
    // une fois posée, la trame tient jusqu'à ce que la caméra soit rentrée de `bordAire[1]`
    expect(dehors(c(-0.2), j, true)).toBe(true); expect(dehors(c(-0.4), j, true)).toBe(false);
    expect(dehors(c(3, DEVANT.ciel + 1), j, false)).toBe(false);
  });
  it('le fondu monte en 0,2 à 0,3 s, redescend aussi doucement, et ne saute jamais', () => {
    let f = 0, n = 0; while (f < 1) { f = fondre(f, true, 1 / 60); n++; } expect(n / 60).toBeGreaterThanOrEqual(0.2); expect(n / 60).toBeLessThanOrEqual(0.3);
    n = 0; while (f > 0) { f = fondre(f, false, 1 / 60); n++; } expect(n / 60).toBeGreaterThanOrEqual(0.2); expect(n / 60).toBeLessThanOrEqual(0.35);
    // au seuil, bouché une image sur deux : la part ne bouge jamais de plus d'une marche, à 60 comme à 120 images par seconde
    for (const dt of [1 / 60, 1 / 120]) { let g = 0.5, pire = 0; for (let k = 0; k < 240; k++) { const a = g; g = fondre(g, k % 2 === 0, dt); pire = Math.max(pire, Math.abs(g - a)); } expect(pire).toBeLessThanOrEqual(dt / DEVANT.monte + 1e-9); }
    expect(fondre(0.5, true, 0)).toBe(0.5);
  });
});

describe('T263 — qui suit la règle', () => {
  const scene = new THREE.Scene(), boite = () => new THREE.BoxGeometry(2, 3, 2);
  const pose = <M extends THREE.Material>(m: M, g: THREE.BufferGeometry = boite(), parent: THREE.Object3D = scene) => { const o = new THREE.Mesh(g, m); parent.add(o); return m; };
  const lambert = pose(new THREE.MeshLambertMaterial()), standard = pose(new THREE.MeshStandardMaterial()), nu = pose(new THREE.MeshBasicMaterial());
  // sol : un plan couché par la rotation de son maillage ; marquage : une géométrie plate
  const sol = new THREE.MeshStandardMaterial(), dalle = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), sol); dalle.rotation.x = -Math.PI / 2; scene.add(dalle);
  const plat = pose(new THREE.MeshLambertMaterial(), new THREE.BoxGeometry(4, 0.15, 4));
  const verre = pose(new THREE.MeshStandardMaterial({ transparent: true })), halo = pose(new THREE.MeshBasicMaterial({ depthWrite: false })), eau = pose(new THREE.ShaderMaterial());
  const fut251 = pose(effacer(new THREE.MeshLambertMaterial(), 0.2, 6)), refus = pose(Object.assign(new THREE.MeshLambertMaterial(), { userData: { devant: false } }));
  // personnes et voitures : ce que leur constructeur ajoute à la scène, à n'importe quelle profondeur
  const peau = new THREE.MeshStandardMaterial(), tole = new THREE.MeshStandardMaterial();
  // … pendant leur construction et plus tard (paquet des personnes) : `tard` est la scène que le constructeur a gardée
  const retard = new THREE.MeshStandardMaterial(); let tard!: THREE.Scene;
  horsDevant(scene, s => { tard = s; const g = new THREE.Group(); s.add(g); pose(peau, boite(), g); s.add(new THREE.InstancedMesh(boite(), tole, 2)); });
  tard.add(new THREE.Mesh(boite(), retard));
  // lots instanciés du décor : la hauteur est celle de la géométrie
  const lot = new THREE.MeshLambertMaterial(); scene.add(new THREE.InstancedMesh(boite(), lot, 3));
  const n = inscrire(scene);
  const frag = (m: THREE.Material, lib: { fragmentShader: string }) => { const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: '', fragmentShader: lib.fragmentShader }; m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer); return sh; };

  it('le décor dressé et opaque, quel que soit son éclairage ; ni le sol, ni le plat, ni le transparent, ni ce qui s\'efface déjà', () => {
    expect(n).toBe(4);
    for (const m of [lambert, standard, nu, lot]) expect(tramable(m)).toBe(true);
    for (const m of [sol, plat, verre, halo, eau, fut251, refus]) expect(tramable(m)).toBe(false);
    expect(admis(sol)).toBe(true); expect(admis(verre)).toBe(false); expect(admis(halo)).toBe(false); expect(admis(eau)).toBe(false); expect(admis(fut251)).toBe(false);
    // une seconde passe n'inscrit rien de plus
    expect(inscrire(scene)).toBe(0); expect(etatDevant().inscrits).toBe(4);
  });
  it('jamais les personnes ni les voitures', () => {
    expect(tramable(peau)).toBe(false); expect(tramable(tole)).toBe(false); expect(tramable(retard)).toBe(false); expect(inscrire(scene)).toBe(0);
    // le relais est la scène : ce qu'on lui ajoute y est, ce qu'on y lit et y écrit est le sien
    expect(scene.children.some(o => (o as THREE.Mesh).material === retard)).toBe(true); expect(tard.children).toBe(scene.children);
    tard.name = 'essai'; expect(scene.name).toBe('essai'); scene.name = '';
    // témoin : le même matériau posé hors de `horsDevant` serait inscrit
    expect(admis(peau)).toBe(true);
  });
  it('le rejet est dans le programme tramé seulement : le texte ordinaire est celui de Three.js, la clé de programme diffère', () => {
    for (const [m, lib] of [[lambert, THREE.ShaderLib.lambert], [standard, THREE.ShaderLib.standard], [nu, THREE.ShaderLib.basic]] as const) {
      const sh = frag(m, lib);
      expect(sh.fragmentShader).toBe(lib.fragmentShader); expect(m.customProgramCacheKey().endsWith('|devant')).toBe(true); expect(trame(m)).toBe(false);
      const [t, cle] = avecTrame(true, () => [frag(m, lib), m.customProgramCacheKey()] as const);
      expect(t.fragmentShader).toContain('void main() {' + DEVANT_FRAG); expect(t.fragmentShader.startsWith('uniform vec4 uDevantE; uniform vec4 uDevantP;')).toBe(true);
      expect(t.uniforms.uDevantE.value).toBeInstanceOf(THREE.Vector4); expect(t.uniforms.uDevantP.value).toBeInstanceOf(THREE.Vector4); expect(cle.endsWith('|devant1')).toBe(true);
      // la variante n'est jamais un `define` du matériau : l'ordre des `defines` entre dans la clé du programme
      expect((m as THREE.Material & { defines?: Record<string, unknown> }).defines?.DEVANT).toBeUndefined();
    }
    expect(DEVANT_FRAG.match(/discard/g)!.length).toBe(1);
    expect(frag(sol, THREE.ShaderLib.standard).fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
  });
  it('une copie posée en cours de route (photos) suit la règle de son modèle, avec sa propre variante', () => {
    const v = lambert.clone(); v.onBeforeCompile = lambert.onBeforeCompile; const cle = lambert.customProgramCacheKey(); v.customProgramCacheKey = () => cle;
    expect(tramable(v)).toBe(false); suivre(v); expect(tramable(v)).toBe(true); expect(v.customProgramCacheKey()).toBe(cle);
    expect(frag(v, THREE.ShaderLib.lambert).fragmentShader).toBe(THREE.ShaderLib.lambert.fragmentShader);
    const [t, k] = avecTrame(true, () => [frag(v, THREE.ShaderLib.lambert), v.customProgramCacheKey()] as const);
    expect(t.fragmentShader.split(DEVANT_FRAG).length).toBe(2); expect(k).toBe(cle + '1');
    const autre = sol.clone(); suivre(autre); expect(tramable(autre)).toBe(false);
  });
  it('tout programme né pour un matériau inscrit reçoit son jumeau : le premier obstacle ne lie rien (neige, photos, ombre coupée)', () => {
    // faux moteur, à la manière de Three.js : la clé d'un programme tient à la clé du matériau, à ses `defines` dans leur ordre
    // d'écriture et à la sorte de maillage ; `onBeforeCompile` n'est appelé qu'à la naissance d'un programme
    const lies = new Set<string>(), cam = new THREE.PerspectiveCamera();
    const cle = (o: THREE.Mesh) => { const m = o.material as THREE.Material & { defines?: Record<string, unknown> }; return [m.uuid, m.customProgramCacheKey(), Object.entries(m.defines ?? {}).flat().join(), !!(o as THREE.InstancedMesh).isInstancedMesh].join('#'); };
    const moteur = { compile(o: THREE.Object3D) { o.traverse(x => { const me = x as THREE.Mesh; if (!me.isMesh) return; const k = cle(me); if (!lies.has(k)) { lies.add(k); frag(me.material as THREE.Material, THREE.ShaderLib.lambert); } }); } } as unknown as THREE.WebGLRenderer;
    const vider = () => { let n = 0; for (let k = 0; k < 2000 && etatDevant().file > 0; k++) n += jumeler(moteur, cam, scene, Infinity); return n; };
    const m = new THREE.MeshLambertMaterial() as THREE.MeshLambertMaterial & { defines?: Record<string, unknown> }, seul = new THREE.Mesh(boite(), m), lot2 = new THREE.InstancedMesh(boite(), m, 2); scene.add(seul, lot2);
    expect(inscrire(scene)).toBe(1); vider(); lies.clear();
    // chargement : les deux sortes de maillage, variante ordinaire ; leurs jumeaux tramés suivent
    moteur.compile(scene, cam); const avant = lies.size; expect(etatDevant().file).toBeGreaterThan(0); expect(vider()).toBeGreaterThan(0); expect(etatDevant().file).toBe(0);
    const dessiner = (on: boolean) => { const n = lies.size; avecTrame(on, () => moteur.compile(scene, cam)); return lies.size - n; };
    expect(lies.size).toBeGreaterThan(avant); expect(dessiner(true)).toBe(0); vider();
    // noir de Noël : la variante enneigée est demandée pour un seul maillage, pendant que la vue est bouchée ou non
    for (const bouchee of [false, true]) {
      const n = new THREE.MeshLambertMaterial() as THREE.MeshLambertMaterial & { defines?: Record<string, unknown> }, o = new THREE.Mesh(boite(), n), i = new THREE.InstancedMesh(boite(), n, 2); scene.add(o, i);
      inscrire(scene); moteur.compile(scene, cam); vider();
      avecTrame(bouchee, () => { n.defines = { NEIGE: 1 }; moteur.compile(o, cam); n.defines = undefined; });
      vider();
      // dans le monde de Noël : `NEIGE` est posé, la vue se bouche puis se libère ; rien ne naît, pour aucune sorte de maillage
      n.defines = { NEIGE: 1 }; expect(dessiner(true)).toBe(0); expect(dessiner(false)).toBe(0);
      expect(n.defines).toEqual({ NEIGE: 1 }); expect(trame(n)).toBe(false);
    }
    // témoin : sans `jumeler`, la première vue bouchée lie des programmes
    const t = new THREE.MeshLambertMaterial(); scene.add(new THREE.Mesh(boite(), t)); inscrire(scene); moteur.compile(scene, cam); expect(dessiner(true)).toBeGreaterThan(0); vider();
    // un matériau qu'aucun maillage de la scène ne porte encore attend (photos en cours de pose), puis reçoit son jumeau
    const h = lambert.clone(); h.onBeforeCompile = lambert.onBeforeCompile; const c0 = lambert.customProgramCacheKey(); h.customProgramCacheKey = () => c0; suivre(h);
    const hors = new THREE.Mesh(boite(), h); moteur.compile(hors, cam); expect(jumeler(moteur, cam, scene, Infinity)).toBe(0); expect(etatDevant().file).toBe(1);
    scene.add(hors); let n = 0, images = 0; while (n === 0 && images < 40) { n = jumeler(moteur, cam, scene, Infinity); images++; }
    expect(n).toBe(1); expect(images).toBeLessThanOrEqual(15); expect(dessiner(true)).toBe(0); scene.remove(hors); vider();
  });

  const camera = new THREE.PerspectiveCamera(60, 667 / 297, 0.1, 1000), L = 1334, H = 594;
  const image = (x: number, y: number, h: number, dt = 1 / 60) => { const c = cam(x, y, h); camera.position.set(c.x, c.z, -c.y); viserSujet(x, 0, -y, 0.3, 0.3); camera.lookAt(x + 2 * Math.cos(h), 1.5, -(y + 2 * Math.sin(h))); regarderDevant(camera, dt, L, H); return etatDevant(); };
  const MORRIS = SOLIDS.find(s => s.tag === 'morris')!;
  const tous: THREE.Material[] = [lambert, standard, nu, lot];
  it('à chaque image : rien en pleine place ; dos à une colonne Morris (elle tient dans le cadre), les matériaux basculent et la trame monte, puis tout revient', () => {
    let e = image(20, -30, 1.57);
    expect(e).toMatchObject({ bouche: false, force: 0, pose: false, trames: 0 }); for (const m of tous) expect(trame(m)).toBe(false);
    expect(partDevant(L / 2, H / 2, 3)).toBe(0);
    e = image(MORRIS.x + 1.4, MORRIS.y, 0);
    expect(e.bouche).toBe(true); expect(e.trames).toBe(e.inscrits); expect(e.inscrits).toBeGreaterThanOrEqual(tous.length); expect(e.force).toBeCloseTo(1 / 60 / DEVANT.monte, 5); for (const m of tous) expect(trame(m)).toBe(true);
    for (const m of [sol, peau, tole, verre, retard]) expect(trame(m)).toBe(false);
    for (let k = 0; k < 20; k++) e = image(MORRIS.x + 1.4, MORRIS.y, 0);
    expect(e.force).toBe(1);
    // le pixel : le joueur est au milieu de l'écran en largeur ; devant lui tout part, à sa profondeur et derrière rien, hors de l'ellipse rien
    const d = Math.hypot(foot.camDist, foot.camHeight - DEVANT.centre), ppm = camera.projectionMatrix.elements[5] * 0.5 * H / d;
    let cy = 0; for (let y = 0; y < H; y++) if (partDevant(L / 2, y, 3) === 1) { cy = y; break; }
    expect(cy).toBeGreaterThan(0);
    // en profondeur de vue : tout part jusqu'à `fin` m du dos du joueur, rien à son dos ni derrière lui
    const plein = (p: number) => partDevant(L / 2, cy + 60, p); let p1 = 0, p0 = 0;
    for (let p = 3; p < 8; p += 0.005) { if (plein(p) === 1) p1 = p; if (plein(p) > 0) p0 = p; }
    expect(plein(3)).toBe(1); expect(p0 - p1).toBeCloseTo(DEVANT.fin, 1); expect(p0).toBeLessThan(d); expect(p0).toBeGreaterThan(d - 0.6); expect(plein(p0 + 0.02)).toBe(0); expect(plein(8)).toBe(0);
    expect(partDevant(L / 2 + (0.3 + DEVANT.rx) * ppm * 1.03, cy + 60, 3)).toBe(0); expect(partDevant(L / 2 + (0.3 + DEVANT.rx) * ppm * 0.5, cy + 60, 3)).toBeGreaterThan(0.9);
    // continu d'un pixel à l'autre : pas de bord dur
    let pire = 0; for (let x = L / 2; x < L / 2 + 2 * ppm; x++) pire = Math.max(pire, Math.abs(partDevant(x + 1, cy + 60, 3) - partDevant(x, cy + 60, 3)));
    expect(pire).toBeLessThan(0.05);
    // retour en pleine place : la trame redescend, les matériaux ne reprennent leur programme qu'une fois la part à zéro
    e = image(20, -30, 1.57); expect(e.bouche).toBe(false); expect(e.pose).toBe(true); expect(e.force).toBeCloseTo(1 - 1 / 60 / DEVANT.descend, 5); expect(trame(lambert)).toBe(true);
    for (let k = 0; k < 30; k++) e = image(20, -30, 1.57);
    expect(e).toMatchObject({ force: 0, pose: false, trames: 0 }); for (const m of tous) expect(trame(m)).toBe(false);
    expect(partDevant(L / 2, cy + 20, 3)).toBe(0);
  });
  it('`avecTrame` : la variante tramée le temps d\'une compilation, puis l\'état d\'avant', () => {
    const vus = avecTrame(true, () => tous.map(trame)); expect(vus).toEqual([true, true, true, true]); for (const m of tous) expect(trame(m)).toBe(false);
  });
});

describe('T263 — branchement (lu dans le source : le rendu ne se charge pas sans navigateur)', () => {
  it('rendu : la règle est décidée à chaque image, caméra posée, juste avant le tracé', () => {
    const l = lire('../src/jeu/rendu.ts').split('\n'), i = l.findIndex(x => /^\s*regarderDevant\(/.test(x));
    expect(l[i].trim()).toMatch(/^regarderDevant\(camera, dt, renderer\.domElement\.width, renderer\.domElement\.height\); cadrerZones\(\);(\s*\/\/.*)?$/);   // T1055 : les lieux se cadrent sur la trame de cette image
    expect(l[i + 1].trim()).toBe('jumeler(renderer, camera, scene);'); expect(l[i + 2].trim()).toBe('compiler(renderer, scene); tracer(renderer, scene, camera); decompiler();');   // T1441 : `tracer` rend droit à l'écran sans `?pellicule` ; T1443 : `compiler` et `decompiler` ne font rien sans `?compile`
    expect(l.filter(x => /^\s*regarderDevant\(/.test(x)).length).toBe(1);
  });
  it('monde : voitures et personnes (foules comprises, posées par `people`) reçoivent la scène par le relais', () => {
    const s = lire('../src/jeu/monde.ts');
    expect(s).toContain('export const fleet = horsDevant(scene, s => buildFleet(s,'); expect(s).toContain('export const people = horsDevant(scene, s => buildPeople(s,');
  });
  it('chargement : les deux variantes sont liées puis dessinées avant le jeu', () => {
    const s = lire('../src/jeu/boucle.ts');
    const lie = 'lierProgrammes(renderer, scene, camera, objets, [tramee, ordinaire]', chauffe = 'chaufferEnLots(renderer, scene, camera, objets, tramee';
    expect(s).toContain('tramee = <T>(f: () => T): T => avecTrame(true, f)');
    expect(s.indexOf('try { inscrire(scene); }')).toBeGreaterThan(0); expect(s.indexOf('try { inscrire(scene); }')).toBeLessThan(s.indexOf(lie)); expect(s.indexOf(lie)).toBeLessThan(s.indexOf(chauffe));
    expect(lire('../src/jeu/crochets.ts')).toContain('inscrire(scene); avecTrame(true, () => renderer.compile(scene, camera));');
  });
  it('mondes, neige, photos, zones : les nouveaux venus sont inscrits avant leur première compilation', () => {
    expect(lire('../src/jeu/passage.ts')).toContain('  inscrire(scene);\n}');
    expect(lire('../src/neige.ts')).toContain('  inscrire(scene);\n  const vus');
    expect(lire('../src/hd.ts')).toContain('accorder(v); suivre(v); e.hd = v;');
    expect(lire('../src/zones/zones.ts')).toContain('  inscrire(groupe);\n  h.renderer.compileAsync(groupe,');
  });
});
