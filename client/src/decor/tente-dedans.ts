// L'intérieur de la grande tente du bain de gong (shared/tente.ts, jeu/tente.ts) : la scène de la photo de référence, rejouée en 3D avec
// des personnages originaux. Toujours une fin d'après-midi dorée dedans, la nuit dehors : la lumière est cuite dans les couleurs des
// sommets, sans éclairage ni texture. Un groupe à part, `tente-dedans`, invisible hors de la séquence, construit par tranches au
// premier passage puis gardé. Seuls les corps (personnages) reçoivent la lumière de la scène (jeu/tente.ts, lumiereTente).
// Matière : celle des lumières du festival (sans éclairage, couleurs de sommets à 4 composantes, sans brume, hors courbe de tons), mais en
// fondu normal et écrite dans la profondeur : même programme (aucun de plus). Les couleurs sont celles relevées sur la photo, et
// s'affichent telles quelles (hors courbe de tons). Repère local : x = a (vers la droite de l'image), y = z (haut), z = −b (b vers le fond).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { DEDANS, SCENE, TENTE } from '@shared/festival-tente';
import { bras, vibration } from '@shared/festival-gong';

type Teinte = number | ((x: number, y: number, z: number, out: THREE.Color) => void);
const C = new THREE.Color(), SORTIE = new THREE.Color(), V = new THREE.Vector3();   // C : couleur de travail des teintes ; SORTIE : leur résultat
/** Une géométrie sans indices, en couleurs de sommets à 4 composantes (alpha 1), uv ôtés. Les normales restent (calculées s'il n'y en a
 *  pas) : inutiles à la matière sans éclairage, mais elles entrent dans la clé du programme, comme celles des lumières du festival. */
function peindre(g: THREE.BufferGeometry, t: Teinte, assombrir = 1): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); if (!n.attributes.normal) n.computeVertexNormals();
  const p = n.attributes.position, c = new Float32Array(p.count * 4);
  const o = SORTIE; if (typeof t === 'number') o.setHex(t);
  for (let i = 0; i < p.count; i++) { if (typeof t !== 'number') t(p.getX(i), p.getY(i), p.getZ(i), o); c[i * 4] = o.r * assombrir; c[i * 4 + 1] = o.g * assombrir; c[i * 4 + 2] = o.b * assombrir; c[i * 4 + 3] = 1; }
  n.setAttribute('color', new THREE.BufferAttribute(c, 4)); return n;
}
const fusion = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;
/** Retourne les faces (pour voir une forme de dedans sans matière double face, qui ferait un programme de plus). */
function envers(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
  return n;
}
const L = (a: number, b: number, z: number) => [a, z, -b] as const;
const boite = (w: number, h: number, d: number, a: number, b: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(...L(a, b, z));
const cyl = (r1: number, r2: number, h: number, s: number, a: number, b: number, z: number) => new THREE.CylinderGeometry(r1, r2, h, s).translate(...L(a, b, z));
const lin = (c0: number, c1: number, k: number, out: THREE.Color) => { const x = new THREE.Color(c0), y = new THREE.Color(c1); return out.copy(x).lerp(y, Math.max(0, Math.min(1, k))); };

// Couleurs relevées sur la photo (sRVB)
const TOILE_HAUTE = 0xe4cc94, PAROI = 0xf1d699, PLI = 0xc29546, HUBLOT = 0xf8f3f6, MATELAS = 0xcca564, GONG_COEUR = 0xccb5a6, GONG_ANNEAU = 0xc49651,
  GONG_BAS = 0x4f351b, GONG2 = 0x3a280c, TAPIS = 0xb49057, VIOLET = 0x735242;
const CENTRE = { a: 0, b: -3 };   // le centre de la tente dans le repère de la scène
const R = TENTE.r - 0.12;
/** Hauteur du toit à r m du centre (profil de decor/tente.ts, resserré de 12 cm). */
const PROFIL: [number, number][] = [[R, 0], [R, TENTE.bord], [8.8, 3.0], [7.1, 3.9], [4.95, 4.52], [2.6, 4.92], [0.3, TENTE.mat - 0.1]];
export function hauteurToit(r: number): number { for (let i = 1; i < PROFIL.length; i++) { const [r0, z0] = PROFIL[i], [r1, z1] = PROFIL[i + 1] ?? [0, z0]; if (r <= r0 && r >= r1) return z0 + (z1 - z0) * (r0 - r) / (r0 - r1); } return TENTE.bord; }

export interface Dedans {
  groupe: THREE.Group;
  /** À chaque image : `t` le temps de la partition (s depuis `eveil`, figé à 0 avant), `vie` 0..1 (0 : la scène figée de la photo). */
  maj(t: number, vie: number): void;
}

/** La matière, créée au chargement du module (programmes.test.ts : chaque matière du jeu est comptée), une seule pour tout l'intérieur. */
const MAT = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: true, toneMapped: false, fog: false });

/** Construction par tranches (un `yield` par morceau). Rien n'est ajouté à la scène. */
export function* construireDedans(): Generator<void, Dedans> {
  const mat = MAT;
  const groupe = new THREE.Group(); groupe.name = 'tente-dedans'; groupe.visible = false;
  groupe.position.set(DEDANS.x, groundAt(TENTE.x, TENTE.y), -DEDANS.y); groupe.rotation.y = Math.atan2(-DEDANS.b.x, DEDANS.b.y);
  groupe.userData.devant = false;
  const maille = (g: THREE.BufferGeometry, nom: string) => { const m = new THREE.Mesh(g, mat); m.name = nom; m.frustumCulled = false; m.userData.devant = false; groupe.add(m); return m; };

  // --- La toile, vue de dedans : paroi claire en bas, toit doré, plis à l'ombre près des arceaux ; elle respire (échelle du maillage)
  const lathe = new THREE.LatheGeometry(PROFIL.map(([r, z]) => new THREE.Vector2(r, z)), 64).translate(CENTRE.a, 0, -CENTRE.b);
  const toile = peindre(envers(lathe), (x, y, z, o) => {
    const dx = x - CENTRE.a, dz = z + CENTRE.b, phi = Math.atan2(dz, dx), pli = Math.abs(Math.sin(phi * 6)) ** 6;   // 12 arceaux
    lin(PAROI, TOILE_HAUTE, (y - 0.5) / 3.5, o); o.lerp(C.setHex(PLI), 0.55 * pli + 0.25 * Math.max(0, (y - 4) / 1.2));
    const fond = Math.max(0, 1 - Math.hypot(dx + 1.65, dz + 10) / 3.5); o.lerp(C.setHex(HUBLOT), 0.35 * fond * fond);   // la lumière du hublot sur la paroi
  });
  yield;
  const toileM = maille(toile, 'tente-toile'); yield;

  // --- Le décor immobile : sol, tapis, matelas, coussin, coffre, bols, arceaux, guirlandes, pommes de pin, mât, cadre du gong, hublot
  const fixes: THREE.BufferGeometry[] = [];
  // sol : un disque sombre sous tout, et devant, des tapis clairs à losanges sombres ; le tapis violet au premier plan
  fixes.push(peindre(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2).translate(CENTRE.a, 0.002, -CENTRE.b), 0x8a6a3e));
  const PAS = 0.25;
  for (let i = -18; i < 18; i++) for (let j = -4; j < 34; j++) {
    const a = i * PAS, b = j * PAS; if (Math.hypot(a - CENTRE.a, b - CENTRE.b) > R - 0.3) continue;
    const u = ((i % 4) + 4) % 4, v = ((j % 4) + 4) % 4, losange = Math.abs(u - 1.5) + Math.abs(v - 1.5) < 1.1;
    const violet = a > -1.3 && a < 0.9 && b > -0.2 && b < 1.2;
    const c = violet ? (losange ? 0x5e423a : VIOLET) : (losange ? 0x8f6d40 : TAPIS);   // losanges en ton sur ton, comme sur la photo
    fixes.push(peindre(new THREE.PlaneGeometry(PAS, PAS).rotateX(-Math.PI / 2).translate(a + PAS / 2, 0.006, -(b + PAS / 2)), c, 0.92 + 0.1 * (((i * 7 + j * 3) % 5) / 5)));
  }
  yield;
  // matelas : le nôtre, vide, au premier plan à gauche ; ceux des trois dormeurs, têtes à gauche
  const matelas = (a: number, b: number) => fixes.push(peindre(boite(1.95, 0.14, 0.78, a, b, 0.07), MATELAS), peindre(boite(0.42, 0.1, 0.5, a - 0.72, b, 0.18), 0xe9dcc0));
  matelas(SCENE.matelas.a, SCENE.matelas.b); for (const [a, b] of SCENE.dormeurs) matelas(a, b);
  for (const [a, b] of SCENE.dormeurs) fixes.push(peindre(boite(1.1, 0.05, 0.74, a + 0.42, b, 0.17), 0x9c7b9a));   // couvertures
  // coussin bleu canard du joueur
  fixes.push(peindre(cyl(0.3, 0.3, 0.13, 14, SCENE.joueur.a - 0.05, SCENE.joueur.b, 0.065), 0x1f6670));
  // coffre noir, bols et clochettes
  fixes.push(peindre(boite(0.5, 0.2, 0.32, SCENE.coffre.a, SCENE.coffre.b, 0.1), 0x18161a));
  for (const [da, r] of [[-0.14, 0.08], [0.05, 0.06], [0.2, 0.05]] as [number, number][]) fixes.push(peindre(new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(...L(SCENE.coffre.a + da, SCENE.coffre.b, 0.2 + r * 0.95)), 0xb8893f));
  for (let k = 0; k < 3; k++) fixes.push(peindre(new THREE.ConeGeometry(0.03, 0.06, 8).translate(...L(SCENE.coffre.a - 0.35 + k * 0.06, SCENE.coffre.b - 0.12, 0.03)), 0xd4a94e));
  yield;
  // arceaux : douze bandes sombres du bord au mât, guirlandes de petites lampes violettes, pommes de pin pendues
  for (let k = 0; k < 12; k++) {
    const phi = (k + 0.5) * Math.PI / 6, cx = Math.cos(phi), cz = Math.sin(phi);
    for (let i = 1; i + 1 < PROFIL.length; i++) {
      const [r0, z0] = PROFIL[i], [r1, z1] = PROFIL[i + 1], m = new THREE.Vector3((r0 + r1) / 2 * cx, (z0 + z1) / 2 - 0.03, (r0 + r1) / 2 * cz), l = Math.hypot(r1 - r0, z1 - z0);
      const g = new THREE.BoxGeometry(0.1, 0.04, l).rotateX(-Math.atan2(z1 - z0, r0 - r1)).rotateY(Math.atan2(cx, cz) + Math.PI).translate(m.x + CENTRE.a, m.y, m.z - CENTRE.b);
      fixes.push(peindre(g, 0x4a3524));
    }
    for (let j = 0; j < 9; j++) {
      const r = 2.8 + j * 0.75, z = hauteurToit(r) - 0.09, p = V.set(CENTRE.a + r * cx, z, r * cz - CENTRE.b);
      fixes.push(peindre(new THREE.OctahedronGeometry(0.035).translate(p.x, p.y, p.z), 0xd9a8ff));
      if (j % 3 === 1) fixes.push(peindre(new THREE.ConeGeometry(0.04, 0.1, 6).rotateX(Math.PI).translate(p.x, p.y - 0.25, p.z), 0x4b3220), peindre(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 3).translate(p.x, p.y - 0.11, p.z), 0x3a2a1a));
    }
  }
  yield;
  // mât d'aluminium, de fond en comble, et sa guirlande
  const hm = hauteurToit(Math.hypot(SCENE.mat.a - CENTRE.a, SCENE.mat.b - CENTRE.b));
  fixes.push(peindre(cyl(0.035, 0.04, hm, 10, SCENE.mat.a, SCENE.mat.b, hm / 2), (x, y, z, o) => lin(0xd8d8d0, 0x8a8a84, Math.abs(Math.sin(x * 40 + z * 40)), o)));
  for (let k = 0; k < 14; k++) fixes.push(peindre(new THREE.OctahedronGeometry(0.03).translate(...L(SCENE.mat.a + 0.05 * Math.cos(k * 1.7), SCENE.mat.b + 0.05 * Math.sin(k * 1.7), 0.4 + k * 0.3)), k % 2 ? 0xd9a8ff : 0xffe2a8));
  // hublot clair sur la paroi du fond, et son cadre
  { const h = SCENE.hublot, d = Math.hypot(h.a - CENTRE.a, h.b - CENTRE.b), k = (R - 0.04) / d, a = CENTRE.a + (h.a - CENTRE.a) * k, b = CENTRE.b + (h.b - CENTRE.b) * k, rot = Math.atan2(-(a - CENTRE.a), b - CENTRE.b);
    fixes.push(peindre(new THREE.CircleGeometry(0.5, 24).scale(h.l, h.h, 1).rotateY(rot).translate(...L(a, b, h.z)), HUBLOT));
    fixes.push(peindre(new THREE.RingGeometry(0.5, 0.56, 24).scale(h.l, h.h, 1).rotateY(rot).translate(...L(a, b - 0.01, h.z)), 0x9a7a4a)); }
  yield;
  // cadre rond du grand gong : tubes noirs, pied en arc, deux cordons ; le carillon : barre de bois et son montant
  const G = SCENE.gong, capG = gongCap();
  const cadre = new THREE.TorusGeometry(0.6, 0.022, 6, 40).rotateY(capG).translate(...L(SCENE.cadre.a, SCENE.cadre.b, 0.63));
  const pied = new THREE.TorusGeometry(0.42, 0.022, 6, 20, Math.PI).rotateX(Math.PI / 2).rotateY(capG + Math.PI / 2).translate(...L(SCENE.cadre.a, SCENE.cadre.b, 0.02));
  fixes.push(peindre(cadre, 0x141416), peindre(pied, 0x141416));
  for (const s of [-1, 1]) fixes.push(peindre(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 3).translate(s * 0.14, 1.12, 0).rotateY(capG).translate(...L(G.a, G.b, 0)), 0x2a2018));
  fixes.push(peindre(boite(0.72, 0.045, 0.06, SCENE.carillon.a, SCENE.carillon.b, SCENE.carillon.z), 0x7a4e2a), peindre(cyl(0.015, 0.015, SCENE.carillon.z, 6, SCENE.carillon.a - 0.38, SCENE.carillon.b, SCENE.carillon.z / 2), 0x3a2a1a));
  yield;
  const decor = maille(fusion(fixes), 'tente-decor'); yield;

  // --- Les deux gongs : disque de 24 anneaux × 48 parts, cœur clair, anneau doré, bas sombre ; les anneaux clairs sont réécrits sur place
  const gong = (r: number, sombre: boolean) => {
    const g = new THREE.RingGeometry(0.0001, r, 48, 24).toNonIndexed(), p = g.attributes.position, rr = new Float32Array(p.count), base = new Float32Array(p.count * 4);
    const c = peindre(g, (x, y, _z, o) => {
      const k = Math.hypot(x, y) / r; if (sombre) { o.setHex(GONG2); o.lerp(C.setHex(0x6a4a1e), Math.max(0, 0.5 - Math.abs(k - 0.62)) * 1.4); return; }
      lin(GONG_COEUR, GONG_ANNEAU, (k - 0.25) / 0.45, o); o.lerp(C.setHex(GONG_BAS), Math.max(0, -y / r - 0.15) * 0.9);
      o.lerp(C.setHex(0xf3e2c8), Math.max(0, 1 - Math.hypot(x + 0.12 * r, y - 0.3 * r) / (0.22 * r)) * 0.6);   // le reflet
    });
    for (let i = 0; i < p.count; i++) rr[i] = Math.hypot(c.attributes.position.getX(i), c.attributes.position.getY(i)) / r;
    base.set(c.attributes.color.array as Float32Array);
    // dos du disque, sombre (on passe derrière le gong dans `glisse`)
    const dos = peindre(envers(new THREE.CircleGeometry(r, 32).translate(0, 0, -0.012)), sombre ? 0x22180a : 0x5a4022);
    const bord = peindre(new THREE.TorusGeometry(r, 0.012, 4, 48), sombre ? 0x2a1d0a : 0x8a6430);
    const m = new THREE.Mesh(fusion([c, dos, bord]), mat); m.frustumCulled = false; m.userData.devant = false;
    (m.geometry.attributes.color as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return { m, rr, base, n: p.count };
  };
  const g1 = gong(G.r, false), g2 = gong(SCENE.gong2.r, true);
  // le gong pend de son cordon : pivot en haut, disque tourné de trois quarts vers le joueur
  const pivot = (o: THREE.Mesh, a: number, b: number, z: number, r: number, cap: number) => { const piv = new THREE.Group(); piv.position.set(...L(a, b, z + r + 0.04)); piv.rotation.y = cap; o.position.set(0, -r - 0.04, 0); piv.add(o); groupe.add(piv); return piv; };
  const p1 = pivot(g1.m, G.a, G.b, G.z, G.r, capG), p2 = pivot(g2.m, SCENE.gong2.a, SCENE.gong2.b, SCENE.gong2.z, SCENE.gong2.r, 0.35);
  g1.m.name = 'tente-gong'; g2.m.name = 'tente-gong2'; yield;

  // --- Ce qui bouge, réécrit à chaque image : tubes du carillon, avant-bras du second joueur et sa mailloche, mailloche du premier, grains de poussière
  const NT = SCENE.carillon.n, TUBE = 8 * 3, NG = 40, GRAIN = 6, BRAS = 3;
  const dyn: THREE.BufferGeometry[] = [];
  for (let k = 0; k < NT; k++) dyn.push(peindre(new THREE.CylinderGeometry(0.004, 0.004, 1, 4, 1, true).translate(0, -0.5, 0), (_x, _y, _z, o) => o.setHex(k % 2 ? 0xd8d0c0 : 0xb9b0a0)));
  const bras2 = [peindre(new THREE.CylinderGeometry(0.035, 0.03, 1, 6, 1, true).translate(0, 0.5, 0), 0xb07a5a), peindre(new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true).translate(0, 0.5, 0), 0x5a4030), peindre(new THREE.SphereGeometry(0.035, 6, 4), 0x111111)];
  const mail1 = [peindre(new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true).translate(0, 0.5, 0), 0x5a4030), peindre(new THREE.SphereGeometry(0.03, 6, 4), 0x111111)];
  dyn.push(...bras2, ...mail1);
  for (let k = 0; k < NG; k++) dyn.push(peindre(new THREE.PlaneGeometry(0.012, 0.012), 0xfff0c0));
  const dg = fusion(dyn), dpos = dg.attributes.position as THREE.BufferAttribute; dpos.setUsage(THREE.DynamicDrawUsage);
  const repos = Float32Array.from(dpos.array as Float32Array), off: number[] = []; { let o = 0; for (const g of dyn) { off.push(o); o += g.attributes.position.count; } }
  const dm = maille(dg, 'tente-mobiles'); yield;
  void TUBE; void GRAIN; void BRAS;

  // place d'un morceau de `dyn` : repos (dans son propre repère) tourné et posé ; s : longueur le long de y
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  const poserBout = (k: number, de: THREE.Vector3, vers: THREE.Vector3 | null, long: number) => {
    const n = dyn[k].attributes.position.count, o = off[k] * 3, arr = dpos.array as Float32Array;
    if (vers) { D.subVectors(vers, de); const l = D.length() || 1; Q.setFromUnitVectors(Y, D.multiplyScalar(1 / l)); S.set(1, long < 0 ? l : long, 1); } else { Q.identity(); S.set(1, 1, 1); }
    M.compose(de, Q, S);
    for (let i = 0; i < n; i++) { P.set(repos[o + i * 3], repos[o + i * 3 + 1], repos[o + i * 3 + 2]).applyMatrix4(M); arr[o + i * 3] = P.x; arr[o + i * 3 + 1] = P.y; arr[o + i * 3 + 2] = P.z; }
  };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), E = { e: 0, depuis: 0 }, E2 = { e: 0, depuis: 0 };
  const col1 = g1.m.geometry.attributes.color as THREE.BufferAttribute, col2 = g2.m.geometry.attributes.color as THREE.BufferAttribute;
  const plage1 = { start: 0, count: g1.n * 4 }, plage2 = { start: 0, count: g2.n * 4 };
  let anneau1 = -1, anneau2 = -1;
  // les anneaux clairs partent du cœur vers le bord en 0,9 s après un coup
  const anneaux = (g: typeof g1, col: THREE.BufferAttribute, plage: { start: number; count: number }, e: { e: number; depuis: number }, avant: number): number => {
    const front = e.depuis < 1.4 ? e.depuis / 0.9 : -1; if (front < 0 && avant < 0) return -1;
    const c = col.array as Float32Array, f = Math.max(0, 1 - e.depuis / 1.4) * Math.min(1, e.e * 1.5);
    for (let i = 0; i < g.n; i++) { const d = front < 0 ? 9 : Math.abs(g.rr[i] - front), k = 1 + (d < 0.12 ? 0.45 * f * (1 - d / 0.12) : 0); c[i * 4] = g.base[i * 4] * k; c[i * 4 + 1] = g.base[i * 4 + 1] * k; c[i * 4 + 2] = g.base[i * 4 + 2] * k; }
    col.updateRanges[0] = plage; col.needsUpdate = true; return front;
  };
  const tubes = new Float32Array(NT), CALME = { e: 0, depuis: 9 };
  return {
    groupe,
    maj(t, vie) {
      const tt = vie > 0 ? t : 0;
      // gongs : balancement de ±1,5° amorti, anneaux clairs
      vibration(tt, 0, E); vibration(tt, 1, E2);
      p1.rotation.x = vie * 0.026 * E.e * Math.sin(E.depuis * 2 * Math.PI / 1.7); p2.rotation.x = vie * 0.026 * E2.e * Math.sin(E2.depuis * 2 * Math.PI / 1.9);
      anneau1 = anneaux(g1, col1, plage1, vie > 0 ? E : CALME, anneau1); anneau2 = anneaux(g2, col2, plage2, vie > 0 ? E2 : CALME, anneau2);
      // la toile respire : 3 cm en 7 s
      const s = 1 + vie * 0.003 * Math.sin(tt * 2 * Math.PI / 7); toileM.scale.set(s, 1 + (s - 1) * 0.5, s);
      // carillon : les tubes se balancent l'un après l'autre au passage du son
      for (let k = 0; k < NT; k++) {
        const a = SCENE.carillon.a - 0.33 + k * 0.66 / (NT - 1), l = 0.3 - 0.2 * k / (NT - 1);
        tubes[k] = vie * 0.25 * Math.max(0, Math.sin((tt - k * 0.085) * 9)) * Math.exp(-Math.max(0, (tt % 96) - 4.5 - k * 0.085) * 0.8) * (tt % 96 > 4.4 + k * 0.085 ? 1 : 0);
        A.set(...L(a, SCENE.carillon.b, SCENE.carillon.z - 0.02)); B.set(a + Math.sin(tubes[k]) * l, A.y - Math.cos(tubes[k]) * l, A.z); poserBout(k, A, B, -1);
      }
      // second joueur : l'avant-bras entre par la droite et frappe le second gong
      const b2 = vie > 0 ? bras(tt, 1) : 0, G2 = SCENE.gong2;
      A.set(...L(G2.a + 0.55, G2.b - 0.05, 1.0 + 0.08 * b2)); B.set(...L(G2.a + 0.28 - 0.06 * b2, G2.b - 0.15, 0.86 + 0.1 * b2)); poserBout(NT, A, B, -1);
      A.copy(B); B.set(...L(G2.a + 0.05 - 0.1 * Math.max(0, b2) + 0.08 * Math.min(0, -b2), G2.b - 0.12, G2.z + 0.05)); poserBout(NT + 1, A, B, -1); poserBout(NT + 2, B, null, 1);
      // mailloche du premier joueur : du poing (hauteur de la main) vers le gong ; la main elle-même est posée par personnages/gong.ts
      const b1 = vie > 0 ? bras(tt, 0) : 0, Mo = SCENE.mailloche;
      A.set(...L(Mo.a - 0.32 - 0.1 * Math.max(0, b1), Mo.b - 0.02, Mo.z + 0.02 + 0.12 * Math.max(0, b1))); B.set(...L(Mo.a - 0.03 - 0.14 * Math.max(0, b1) + 0.06 * Math.max(0, -b1), Mo.b, Mo.z + 0.08 * Math.max(0, b1))); poserBout(NT + 3, A, B, -1); poserBout(NT + 4, B, null, 1);
      // grains dorés dans la lumière du hublot
      for (let k = 0; k < NG; k++) {
        const u = (k * 0.618 + tt * (0.004 + 0.002 * (k % 5))) % 1, w = (k * 0.371) % 1;
        A.set(...L(SCENE.hublot.a + 0.4 + u * 1.6 + 0.1 * Math.sin(tt * 0.3 + k), SCENE.hublot.b - 1.2 - w * 2.6, 0.5 + 0.8 * ((k * 0.53) % 1) + 0.05 * Math.sin(tt * 0.2 + k * 2)));
        poserBout(NT + 5 + k, A, null, 1);
      }
      dpos.needsUpdate = true; void dm; void decor;
    },
  };
}
/** Cap du grand gong dans le repère de la scène : tourné de trois quarts, sa face vers le joueur assis à sa gauche et vers la caméra. */
export const gongCap = () => -0.95;
