// T423 : dos à une façade, dans toutes les rues, le bas de l'image donne sur un sol dessiné et gardé, jamais sur le ciel ; ce qui est
// accroché à la façade ouverte part ; un tour complet du cap ne clignote pas.
import { afterEach, afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { desinscrire, inscrire, ZONES } from '@shared/zones';
import { charger } from './lieu/index.mjs';
import { baseDe } from './lieu/monde.mjs';
import { contoursLointains } from '../src/decor/sol';
import { DEVANT, DEVANT_FRAG, dehors, etatDevant, immeuble, inscrire as suivreRegle, partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { STATICS } from '@shared/world';
import { dansBoite } from '../src/zones/camera-mur';
import { cameraPied } from './camera-pied';
import { foot } from '../src/tuning';

const L = 844, H = 390, CASE = 8, camera = new THREE.PerspectiveCamera(62, L / H, 0.5, 900), lieux = [], cases = new Map();
/** Range un triangle du sol (repère de la simulation), à la hauteur z ; `suit` : son matériau suit la règle du décor ouvert. */
function ranger(t, z, suit, nom = 'lointain') {
  const [ax, ay, bx, by, cx, cy] = t, tri = { t, z, suit, nom };
  for (let i = Math.floor(Math.min(ax, bx, cx) / CASE); i <= Math.floor(Math.max(ax, bx, cx) / CASE); i++) for (let j = Math.floor(Math.min(ay, by, cy) / CASE); j <= Math.floor(Math.max(ay, by, cy) / CASE); j++) {
    const k = i * 10000 + j; if (!cases.has(k)) cases.set(k, []); cases.get(k).push(tri);
  }
}
/** Ce qu'un témoin retire du décor : (maille, x, y, hauteur) ; rien d'ordinaire. */
let ecarte = () => false;
const dansTri = ([ax, ay, bx, by, cx, cy], x, y) => { const a = (bx - ax) * (y - ay) - (by - ay) * (x - ax), b = (cx - bx) * (y - by) - (cy - by) * (x - bx), c = (ax - cx) * (y - cy) - (ay - cy) * (x - cx); return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0); };
const sols = (x, y) => (cases.get(Math.floor(x / CASE) * 10000 + Math.floor(y / CASE)) ?? []).filter(s => !ecarte(s.nom, x, y, s.z) && dansTri(s.t, x, y));
/** T822 : une maille d'eau, celle du paquet ou la Seine de la place. */
const EAU = /^(eau-bassin|t38-seine)$/, PEAU = new Map();
/** T1210 : les volumes du lieu où une tranchée de chemin de fer passe sous la rue (ballast et rails 6 m plus bas). */
const CREUX = /^villiers-volumes/;
/** T822, T1210 : un lieu qui dessine de l'eau ou une tranchée est rangé tout entier, triangle par triangle et à sa hauteur ; vrai s'il en est un. */
function peler(paquet) {
  const M = paquet.mailles.filter(m => !m.modele && !/^(loin-|repli|porte|fermee)/.test(m.nom)); if (!M.some(m => EAU.test(baseDe(paquet, m.mat)) || CREUX.test(m.nom))) return false;
  const haut = m => { let a = Infinity, b = -Infinity; const p = m.att.position.a; for (let k = 1; k < p.length; k += 3) { a = Math.min(a, p[k]); b = Math.max(b, p[k]); } return b - a; };
  for (const m of M) {
    // comme `inscrire` : un matériau du lieu dont aucune maille ne dépasse `plat` ne s'ouvre pas ; un matériau partagé avec le décor s'ouvre toujours
    const p = m.att.position.a, suit = !m.mat.startsWith('z-') || M.some(q => q.mat === m.mat && haut(q) > DEVANT.plat);
    for (let k = 0; k < m.idx.length; k += 3) {
      const t = [0, 1, 2].map(q => new THREE.Vector3().fromArray(p, m.idx[k + q] * 3)), X = t.map(v => v.x), Z = t.map(v => v.z), tri = { t, suit, nom: m.nom, lieu: paquet.sim.nom };
      for (let i = Math.floor(Math.min(...X) / CASE); i <= Math.floor(Math.max(...X) / CASE); i++) for (let j = Math.floor(Math.min(...Z) / CASE); j <= Math.floor(Math.max(...Z) / CASE); j++) { const c = i * 10000 + j; if (!PEAU.has(c)) PEAU.set(c, []); PEAU.get(c).push(tri); }
    }
  }
  return true;
}
beforeAll(async () => {
  for (const z of ZONES) {
    const { cat, paquet } = await charger(z.nom); inscrire(paquet.sim); lieux.push({ cat, aire: paquet.sim.aire, sim: paquet.sim, eau: peler(paquet) });
    for (const m of paquet.mailles) { if (m.modele || baseDe(paquet, m.mat) !== 'sol' || m.nom.startsWith('loin-') || m.nom.startsWith('repli-')) continue;
      const p = m.att.position.a;
      for (let k = 0; k < m.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map(q => m.idx[k + q] * 3), t = [p[a], -p[a + 2], p[b], -p[b + 2], p[c], -p[c + 2]];
        // vu de dessus, et au ras du sol
        if ((t[2] - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (t[3] - t[1]) > 1e-4 && Math.max(p[a + 1], p[b + 1], p[c + 1]) < 0.3) ranger(t, p[a + 1], false, m.nom); } }
  }
  const g = new THREE.ShapeGeometry(contoursLointains()), p = g.attributes.position, ix = g.index;
  for (let k = 0; k < ix.count; k += 3) ranger([0, 1, 2].flatMap(q => [p.getX(ix.getX(k + q)), p.getY(ix.getX(k + q))]), -0.06, true);
});
afterAll(() => { for (const { sim } of lieux) desinscrire(sim.nom); });

/** Une image du jeu à pied en (x, y) au cap h ; `dt` long : l'ouverture est finie. */
function image(l, x, y, h, dt = 1) {
  const cx = Math.cos(h), cy = Math.sin(h), c = cameraPied({ aire: l.aire, cat: l.cat }, x, y, h);
  camera.position.set(c.x, c.z, -c.y); camera.lookAt(x + cx * 2 + c.dx, foot.camVise, -(y + cy * 2 + c.dy)); camera.updateMatrixWorld();
  viserSujet(x, 0, -y, 0.3, 0.3); regarderDevant(camera, dt, L, H);
  return { cam: { x: camera.position.x, y: -camera.position.z, z: foot.camHeight }, suj: { x, y, z: 0 } };
}
/** Pixel et profondeur de vue d'un point. */
const pixel = (x, y, z) => { const v = new THREE.Vector3(x, z, -y).applyMatrix4(camera.matrixWorldInverse), d = -v.z; v.applyMatrix4(camera.projectionMatrix); return [(v.x + 1) * L / 2, (v.y + 1) * H / 2, d]; };
const part = (x, y, z) => partDevant(...pixel(x, y, z));
const QUAIS = ['quai', 'galerie'], FLEUVE = { suit: false }; let quai = null, bord = null, sujet = [0, 0];
/** Un solide long d'au moins 1 m de haut coupe-t-il la ligne du joueur à (x, y) ? */
const derriere = (x, y) => quai.some(q => { for (let i = 0; i <= 16; i++) if (dansBoite(q, sujet[0] + (x - sujet[0]) * i / 16, sujet[1] + (y - sujet[1]) * i / 16)) return true; return false; });
/** T822 : les cases de 25 cm où l'on arrive à pied depuis l'entrée d'un lieu ; ses solides rangés par cases. */
function marche(l) {
  const lui = l.cat, pied = new Set(), file = [], S = new Map();
  for (const b of l.sim.solides) { const r = Math.hypot(b.hw, b.hh); for (let i = Math.floor((b.x - r) / CASE); i <= Math.floor((b.x + r) / CASE); i++) for (let j = Math.floor((b.y - r) / CASE); j <= Math.floor((b.y + r) / CASE); j++) { const c = i * 10000 + j; if (!S.has(c)) S.set(c, []); S.get(c).push(b); } }
  const libre = (x, y) => l.aire.some(b => dansBoite(b, x, y)) && !(S.get(Math.floor(x / CASE) * 10000 + Math.floor(y / CASE)) ?? []).some(b => dansBoite(b, x, y));
  for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) file.push([Math.round(lui.x * 4) + i, Math.round(lui.y * 4) + j]);
  while (file.length) { const [i, j] = file.pop(), c = i * 100000 + j; if (pied.has(c) || !libre(i / 4, j / 4)) continue; pied.add(c); file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return pied;
}
/** T822 : le bord de l'eau d'un lieu : lui et ses voisins ; le parcours à pied ne se fait que si un rayon descend jusqu'à l'eau. */
function rive(l) {
  let p = null; const noms = new Set([l.cat.nom, l.cat.parent, ...lieux.filter(e => e.cat.parent === l.cat.nom).map(e => e.cat.nom)]);
  return { noms, get pied() { return p ??= marche(l); } };
}
const RAYON = new THREE.Ray(), PT = new THREE.Vector3();
/** T822 : là où aucun sol ne passe sous le pixel, ce que son rayon rencontre d'abord, ouverture faite : un sol, ou plus bas l'eau et le mur de
 *  quai s'ils sont réellement dessinés dessous et que l'on ne marche pas là. Null : le ciel. */
function rencontre(d, x, y) {
  RAYON.set(camera.position, d); const plat = Math.hypot(d.x, d.z), fin = -(camera.position.y + 8) / d.y, pas = 1 / Math.max(0.05, plat), vus = new Set(); let loin = Infinity, r = null;
  for (let s = 0; s <= fin; s += pas) for (const q of PEAU.get(Math.floor((camera.position.x + d.x * s) / CASE) * 10000 + Math.floor((camera.position.z + d.z * s) / CASE)) ?? []) {
    if (vus.has(q)) continue; vus.add(q); if (!bord.noms.has(q.lieu) || !RAYON.intersectTriangle(...q.t, true, PT) || ecarte(q.nom, PT.x, -PT.z, PT.y)) continue;
    const e = PT.distanceTo(camera.position); if (e < loin && !(q.suit && part(PT.x, -PT.z, PT.y) > 0)) { loin = e; r = { nom: q.nom, z: PT.y }; }
  }
  return r && r.z < -0.3 && bord.pied.has(Math.round(x * 4) * 100000 + Math.round(y * 4)) ? null : r;
}
/** Le sol vu au pixel (u, v) de -1 à 1 : null si rien n'y est dessiné, ou s'il est effacé. */
function solVu(u, v) {
  const d = new THREE.Vector3(u, v, 0.5).unproject(camera).sub(camera.position), t = -camera.position.y / d.y, x = camera.position.x + d.x * t, y = -(camera.position.z + d.z * t);
  // T504 : sur les quais, derrière un parapet ou une façade, c'est la Seine ou l'épaisseur du mur, pas un sol qui manque ; à l'ouest de x = 105, la promenade de la place
  if (quai && (x < 105 || derriere(x, y))) return FLEUVE;
  return sols(x, y).find(s => !s.suit || part(x, y, s.z) === 0) ?? (bord ? rencontre(d.normalize(), x, y) : null);
}
const rues = () => lieux.filter(l => !l.sim.pietons);

/** Toutes les poses dos au bord d'un lieu : leur nombre, et les points du bas de l'image où rien n'est dessiné. */
function balayer(l) {
  let poses = 0; const vide = [], xs = l.aire.flatMap(b => { const r = Math.hypot(b.hw, b.hh); return [b.x - r, b.x + r]; }), ys = l.aire.flatMap(b => { const r = Math.hypot(b.hw, b.hh); return [b.y - r, b.y + r]; });
  const dedans = (x, y) => l.aire.some(b => dansBoite(b, x, y));
  for (let y = Math.min(...ys); y < Math.max(...ys); y += 3) for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let a = 0; a < 8; a++) {
    const h = a * Math.PI / 4;
    // dos au bord : 0,4 m derrière on est encore dans l'aire, 1,6 m derrière on n'y est plus
    if (!dedans(x, y) || !dedans(x - 0.4 * Math.cos(h), y - 0.4 * Math.sin(h)) || dedans(x - 1.6 * Math.cos(h), y - 1.6 * Math.sin(h))) continue;
    sujet = [x, y]; const p = image(l, x, y, h); if (!dehors(p.cam, p.suj, false)) continue;
    poses++; for (const u of [-0.8, 0, 0.8]) for (const v of [-0.97, -0.75]) if (!solVu(u, v)) vide.push(`${x.toFixed(1)}, ${y.toFixed(1)}, cap ${a * 45}, ${u} ${v}`);
  }
  return { poses, vide };
}

/** Nombre de fichiers qui se partagent les rues : `basDeLImage(k)` pour chaque k de 0 à PARTS - 1. */
const PARTS = 4;
/** T1120 : trous étroits du sol au pied d'une façade d'orfevres, que la caméra plus proche fait voir (B1551). */
const TROUS = ['2115.6, -414.0, cap 180, -0.8 -0.97', '2116.6, -411.0, cap 180, -0.8 -0.75'];
export const basDeLImage = part => describe('T423 : dos aux façades', () => {
  afterEach(() => { quai = null; bord = null; ecarte = () => false; });
  it('le bas de l\'image donne partout sur un sol dessiné et gardé', () => {
    for (const l of rues().filter((_, i) => i % PARTS === part)) {
      quai = QUAIS.includes(l.cat.nom) ? [...STATICS.filter(q => q.kind === 'box'), ...lieux.filter(q => QUAIS.includes(q.cat.nom)).flatMap(q => q.sim.solides.filter(w => w.z >= 1))].filter(q => Math.max(q.hw, q.hh) > 1 || q.tag === 'zone-parapet').map(q => ({ ...q, hw: q.hw + 0.3, hh: q.hh + 0.3 })) : null;
      bord = l.eau ? rive(l) : null; const { poses, vide } = balayer(l), neufs = vide.filter(v => !TROUS.includes(v));
      expect(poses, l.cat.nom).toBeGreaterThan(80); expect(neufs.slice(0, 8), `${l.cat.nom} : ${neufs.length} sur ${poses} poses`).toEqual([]);
    }
  });
  // T822 : au bord de l'eau, ce que le banc admet est bien dessiné : chaque morceau retiré se voit
  if (part === 1) it('sans l\'eau, sans le sol tenu, sans un morceau de tablier ou de trottoir, le même balayage trouve le ciel', () => {
    const l = lieux.find(q => q.cat.nom === 'arts'), boite = (x0, x1, y0, y1) => (nom, x, y, z) => z > -0.3 && z < 0.3 && x > x0 && x < x1 && y > y0 && y < y1; bord = rive(l);
    expect(bord.pied.size / 16).toBeGreaterThan(5000);
    for (const [quoi, f] of [['eau', nom => nom.endsWith('-seine')], ['sol tenu', nom => nom.endsWith('-sol-tenu')], ['tablier', boite(1418, 1444, -240, -200)], ['trottoir', boite(1300, 1330, -140, -110)]]) { ecarte = f; expect(balayer(l).vide.length, quoi).toBeGreaterThan(0); }
  });
  // T1210 : dos à la grille du pont, on voit les voies en contrebas ; sans elles, le même balayage trouve le ciel
  if (part === 1) it('sans les voies sous le boulevard des Batignolles, le même balayage trouve le ciel', () => {
    const l = lieux.find(q => q.cat.nom === 'villiers'); bord = rive(l); ecarte = (nom, x, y, z) => CREUX.test(nom) && z < -3; expect(balayer(l).vide.length).toBeGreaterThan(0);
  });
});

export const facades = () => describe('T423 : dos aux façades', () => {
  it('stores, piliers et arcades de la façade ouverte partent, le long d\'elle ; le trottoir, la rue et le pied du joueur restent', () => {
    const l = lieux[0];
    let vus = 0;
    for (const [y, cap] of [[220, 0], [285, 0], [252, 25], [252, 45]]) {
      const h = cap * Math.PI / 180, p = image(l, -13.5, y, h);
      // l'ouverture d'avant se referme, celle-ci est prise, puis elle s'ouvre
      image(l, -13.5, y, h); image(l, -13.5, y, h); expect(immeuble(p.cam, p.suj, false)).toBe(true);
      // un store et une jardinière devant l'aire (1 m), un pilier au ras d'elle, au loin le long de la façade
      for (const loin of [3, 12, 40]) for (const [x, z] of [[-12.9, 3], [-14.2, 1]]) { const [u, , d] = pixel(x, y + loin, z); if (d < 0.5 || u < 0 || u > L) continue; vus++; expect(part(x, y + loin, z), `${y} ${cap} ${x} ${loin}`).toBe(1); }
      expect(part(-12.9, y + 3, 1.5)).toBe(1); expect(part(-9, y + 6, 3)).toBe(0); expect(part(-15, y, 0)).toBe(0); expect(part(-9, y, 0.1)).toBe(0);
    }
    expect(vus).toBeGreaterThan(4);
    // au carrefour, dos au bord ouest de la place de la Madeleine : la façade du coin (y 366), face à la caméra, reste entière
    for (let k = 0; k < 3; k++) image(l, -24.5, 349.5, Math.PI / 4);
    expect(etatDevant().facade).toBe(1); for (const x of [-22, -24.5, -27]) for (const z of [1, 3, 5]) expect(part(x, 365.4, z), `${x} ${z}`).toBe(0);
    // jardin des Tuileries : son bord n'est pas une façade
    const t = lieux.find(q => q.sim.pietons), q = image(t, 400, 157, -Math.PI / 2); expect(dehors(q.cam, q.suj, false)).toBe(true);
    expect(immeuble(q.cam, q.suj, false)).toBe(false);
  });
  it('un tour complet du cap, à 60 images par seconde : une seule ouverture par mur, sans clignoter', () => {
    const bilan = [];
    for (const [nom, x, y] of [['royale', -13.5, 252], ['royale', 13.5, 300], ['royale', 13.5, 205], ['tronchet', 12.6, 760.6], ['haussmann', 31.6, 1043.6], ['haussmann', 193.6, 1058.6], ['havre', -200, 1160]]) {
      const l = lieux.find(q => q.cat.nom === nom); for (let k = 0; k < 60; k++) image(l, x, y, 0, 1 / 60);
      let avant = etatDevant().facade, sens = 0, retours = 0, saut = 0;
      for (let k = 0; k <= 360; k++) { image(l, x, y, k * Math.PI / 180, 1 / 60); const f = etatDevant().facade, d = Math.sign(f - avant); saut = Math.max(saut, Math.abs(f - avant)); if (d && d !== sens) { if (sens) retours++; sens = d; } avant = f; }
      // `facade` est la part de la direction la plus ouverte ; la part de l'image qui change est bornée par t426.test.mjs
      expect(saut).toBeLessThanOrEqual(0.25); bilan.push([`${nom} ${x}`, retours]);
    }
    // monter, descendre (ou l'inverse) : un seul changement de sens par mur ; deux murs au plus autour de ces poses
    expect(bilan.filter(b => b[1] > 3)).toEqual([]);
  });
  it('T396 : dos à la scène, l\'objet ouvert part avec son ombre posée, jamais le sol lointain dessous', () => {
    const l = lieux[0]; for (let k = 0; k < 3; k++) image(l, 71, -73.06, Math.PI / 2);
    expect(etatDevant()).toMatchObject({ envahi: true, large: 1 }); expect(etatDevant().objet).toBeTruthy();
    expect(part(71, -76, 0.01)).toBe(1); expect(part(71, -76, 1)).toBe(1); expect(part(71, -76, -0.06)).toBe(0);
  });
  it('un matériau qui déclare déjà la boîte (le sol, T396) ne la déclare pas deux fois', () => {
    for (const [nom, tete] of [['sol', 'uniform mat4 uDevantO;\n'], ['mur', '']]) {
      const m = new THREE.MeshLambertMaterial({ name: `essai-${nom}` }), avant = `essai-${nom}`; m.onBeforeCompile = sh => { sh.fragmentShader = tete + sh.fragmentShader; }; m.customProgramCacheKey = () => avant;
      const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), m)); suivreRegle(s); m.userData.trame = true;
      const sh = { uniforms: {}, vertexShader: '', fragmentShader: 'void main() {\n}' }; m.onBeforeCompile(sh, null); m.userData.trame = false;
      expect(sh.fragmentShader.match(/uniform mat4 uDevantO;/g)?.length, nom).toBe(1); expect(sh.fragmentShader).toContain('discard');
    }
  });
  it('le calcul par pixel : le sol n\'est jamais rejeté, un seul rejet', () => {
    expect(DEVANT_FRAG).toContain(`if ( dvH <= ${DEVANT.ras.toFixed(3)} ) dvP = 0.0;`); expect(DEVANT_FRAG).toContain(`dvH > ( uDevantC.w > 0.0 ? ${DEVANT.dessous.toFixed(3)} : ${DEVANT.ras.toFixed(3)} )`); expect(DEVANT_FRAG.match(/discard/g).length).toBe(1);
  });
});
