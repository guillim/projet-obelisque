// T503 : les quais du Louvre (`quai`, `galerie`) : rien ne tombe dans la Seine, le parapet arrête (et lui seul), la rue mène de la place aux guichets,
// l'eau et la pierre sont celles de la place, ce que le lointain dessinait au même endroit est remplacé.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SEINE_EST, sud } from '../src/decor/sud';
import { Decor } from '../src/decor/contexte';
import { RIVE_LOIN, riveLoin, trianglesRive } from '../src/decor/rive-loin';
import { charger, marcher, preparer } from './lieu/index.mjs';
import { faussePage, place } from './lieu/monde.mjs';

const lieux = {}; const lire = async nom => lieux[nom] ??= await (async () => { const { cat, paquet } = await charger(nom); return { cat, paquet, k: preparer(cat, paquet) }; })();
const pris = (k, g, x, y) => g[k.G.c(x, y)] === 2;
/** Le parapet : ses solides, et le côté Seine de chacun. */
const parapets = k => k.monde.statics.filter(s => s.tag === 'zone-parapet');

const TETES = [[821, 860], [1038, 1101]];

describe.each([['quai', 105, 590, [130, -165], [560, -170]], ['galerie', 590, 1100, [600, -170], [1064, -140]]])('%s', (nom, x0, x1, depart, but) => {
  it('on va d\'un bout à l\'autre, et jamais au-delà du parapet', async () => {
    const { k } = await lire(nom), P = parapets(k).filter(s => s.x > x0 && s.x < x1 + 8); expect(P.length).toBeGreaterThan(3);
    expect(pris(k, k.g, ...depart)).toBe(true); expect(pris(k, k.g, ...but)).toBe(true);
    // au milieu de chaque pan de plus de 6 m : on touche presque sa face, on n'est jamais dans son épaisseur ni derrière ; sans lui, on y entre
    const sans = marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => s.tag !== 'zone-parapet')); let vus = 0, seul = 0;
    for (const s of P) { if (s.hw < 3) continue; const sa = s.sa ?? 0, ca = s.ca ?? 1, n = d => [s.x - sa * d, s.y + ca * d]; 
      // les têtes de pont sont fermées par une barrière, pas par le parapet
      if (TETES.some(([a, b]) => s.x > a && s.x < b)) continue; vus++;
      // plus petite distance à l'axe du mur où l'on se tient, avec et sans lui
      const va = g => { let d = 2; while (d > -4 && pris(k, g, ...n(d))) d -= 0.05; return d + 0.05; }, avec = va(k.g);
      expect(avec, `devant ${s.x}`).toBeLessThan(s.hh + 0.8); expect(avec, `dans le mur ${s.x}`).toBeGreaterThan(s.hh); const libre = va(sans); expect(libre).toBeLessThanOrEqual(avec); if (libre < avec - 0.2) seul++;
      for (const d of [0.1, -0.6, -1.5, -4]) expect(pris(k, k.g, ...n(d)), `derrière ${s.x}, ${d}`).toBe(false); }
    expect(vus).toBeGreaterThanOrEqual(3);
    // c'est bien lui qui arrête, pas le bord de l'aire : sans lui on irait plus loin sur plus de la moitié des pans
    expect(seul).toBeGreaterThan(vus / 2);
  });
  it('l\'eau et la pierre du quai sont les matières de la place ; l\'eau part de son niveau et descend jusqu\'au sien', async () => {
    const { paquet } = await lire(nom), eau = paquet.mailles.filter(m => m.mat === 't38-seine'); expect(eau.length).toBe(1);
    const [[xa, ha], [xb, hb]] = SEINE_EST, p = eau[0].att.position.a, vus = new Set();
    for (let i = 0; i < p.length; i += 3) { const k = Math.min(1, Math.max(0, (p[i] - xa) / (xb - xa))); vus.add(Math.round(p[i])); expect(p[i + 1], `eau à x = ${p[i]}`).toBeCloseTo(ha + (hb - ha) * k, 2); }
    // les coudes de la pente sont des colonnes de sommets : sans elles l'eau couperait la berge
    expect(vus.has(xa) && vus.has(xb)).toBe(true); expect(paquet.mailles.filter(m => m.mat === 't111-quai').length).toBe(1);
  });
  it('remplace la chaussée, la berge et l\'eau du lointain de la place', async () => { const { cat } = await lire(nom); expect(cat.remplace).toEqual(expect.arrayContaining(['quai-loin', 'quai-est', 't38-seine', 'rive-loin'])); });
});

it('les trois passages du guichet débouchent sur la rue, leurs piles arrêtent', async () => {
  const { k } = await lire('galerie'), P = [[1052.4, -131.7], [1064.45, -130.66], [1076.3, -129.6]]; for (const [x, y] of P) expect(pris(k, k.g, x, y), `passage ${x}`).toBe(true);
  for (const i of [0, 1]) expect(pris(k, k.g, (P[i][0] + P[i + 1][0]) / 2 + 0.05, (P[i][1] + P[i + 1][1]) / 2 + 0.2), `pile ${i}`).toBe(false);
});
it('la trémie arrête : ni piéton ni voiture sur sa pente', async () => {
  const { k } = await lire('galerie'), sans = marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => s.tag !== 'zone-tremie'));
  for (const x of [645, 680, 715]) { expect(pris(k, k.g, x, -168), `trémie ${x}`).toBe(false); expect(pris(k, sans, x, -168)).toBe(true); expect(pris(k, k.g, x, -176)).toBe(true); }
});
it('les sculptures sont à leur place du relevé, sur leur socle', async () => {
  const { paquet } = await lire('galerie'), pose = n => { const [x, h, z] = paquet.inst.find(i => i.nom === n).poses; return [x, -z, h]; };
  // groupe de Petitot et du génie : posé autour de la tête du pont ; Flore : au milieu de la face du quai du pavillon
  const [x, y] = pose('i-petitot'); expect(Math.hypot(x - 1070, y + 172)).toBeLessThan(0.1); const [fx, fy] = pose('i-flore'); expect(Math.abs(fx - 839.5)).toBeLessThan(0.3); expect(Math.abs(fy + 162.9)).toBeLessThan(0.4);
  const boite = n => { const p = paquet.mailles.find(m => m.nom === n).att.position.a; let b = -1e9; for (let i = 1; i < p.length; i += 3) b = Math.max(b, p[i]); return b; };
  expect(boite('flore')).toBeGreaterThan(29); expect(boite('petitot')).toBeGreaterThan(14); expect(Math.abs(boite('petitot') - boite('petitot-loin'))).toBeLessThan(0.4);
});

it('le front lointain de la rive gauche s\'efface avec son interrupteur, et lui seul', () => {
  // deux carrés : l'un dans le rectangle, l'autre devant (arbres et parapet de la rive)
  const g = new THREE.BufferGeometry(), y0 = RIVE_LOIN.y[1], carre = y => [500, 0, -y, 510, 0, -y, 510, 9, -y]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...carre(y0 - 5), ...carre(y0 + 5)]), 3)); g.setIndex([0, 1, 2, 3, 4, 5]);
  const scene = new THREE.Scene(), ville = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); ville.name = 'lointain-ville'; let appele = 0; ville.onBeforeRender = () => { appele++; }; scene.add(ville); riveLoin(scene);
  // un maillage vide au matériau simple compte un appel de dessin : liste de matériaux, aucun groupe
  { const m = scene.getObjectByName('rive-loin'); expect(Array.isArray(m.material)).toBe(true); expect(m.geometry.groups.length).toBe(0); }
  const rive = scene.getObjectByName('rive-loin'), image = () => { ville.onBeforeRender(); return [...g.index.array]; };
  expect(image()).toEqual([0, 1, 2, 3, 4, 5]); rive.visible = false; expect(image()).toEqual([0, 0, 0, 3, 4, 5]); rive.visible = true; expect(image()).toEqual([0, 1, 2, 3, 4, 5]); rive.userData.zc = 1; expect(image()).toEqual([0, 0, 0, 3, 4, 5]); expect(appele).toBe(4);
});
it('la ville lointaine a bien un front à effacer derrière celui des lieux', () => { const v = place().find(p => p.nom === 'lointain-ville'); expect(trianglesRive(v.geo).length).toBeGreaterThan(100); });

it('sur la place, le mur d\'en face descend sous l\'eau jusqu\'au bout du fleuve', () => {
  const avant = { document: globalThis.document, location: globalThis.location }, scene = new THREE.Scene(), d = new Decor(scene, null); globalThis.document = faussePage(); globalThis.location = { search: '' };
  try { d.skyTex = new THREE.CanvasTexture(document.createElement('canvas')); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize(); sud(d); } finally { Object.assign(globalThis, avant); }
  scene.updateMatrixWorld(true); const bornes = n => new THREE.Box3().setFromObject(scene.getObjectByName(n) ?? new THREE.Object3D()), eau = bornes('t38-seine'), quai = bornes('quai-est');
  expect(eau.isEmpty() || quai.isEmpty()).toBe(false); expect(quai.max.x).toBeCloseTo(eau.max.x, 0); expect(quai.min.y).toBeLessThan(eau.min.y);
});

describe('la rive gauche', () => {
  /** Point le plus haut de ce que le lieu dessine dans un rectangle du jeu. */
  const sommet = (paquet, x0, x1, y0, y1) => { let h = -1e9; for (const m of paquet.mailles) { if (m.modele || /-loin|loin-/.test(m.nom)) continue; const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) if (p[i] > x0 && p[i] < x1 && -p[i + 2] > y0 && -p[i + 2] < y1) h = Math.max(h, p[i + 1]); } return h; };
  it('Orsay a ses deux pavillons d\'horloge au-dessus de sa nef, et l\'Institut sa coupole', async () => {
    const { paquet } = await lire('galerie'), est = sommet(paquet, 697, 717, -365, -340), ouest = sommet(paquet, 575, 595, -365, -340), baies = sommet(paquet, 620, 670, -345, -340);
    expect(est).toBeCloseTo(40.6, 0); expect(ouest).toBeCloseTo(est, 1); expect(est - baies).toBeGreaterThan(10);
    // l'Institut est au lieu d'à côté depuis le raccord (T822) ; de `galerie`, porte fermée, sa coupole reste au lointain qui s'efface
    expect(sommet((await lire('arts')).paquet, 1435, 1454, -325, -306)).toBeGreaterThan(43);
    expect(sommet({ mailles: paquet.mailles.filter(m => /^loin-arts/.test(m.nom)).map(m => ({ ...m, nom: '' })) }, 1435, 1454, -325, -306)).toBeGreaterThan(43);
  });
  it('la Légion d\'honneur a sa coupole', async () => { const { paquet } = await lire('quai'); expect(sommet(paquet, 455, 470, -362, -346)).toBeGreaterThan(18); });
});
