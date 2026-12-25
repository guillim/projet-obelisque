// Camion à crêpes (T26) : rendu. La règle (emprise, file, attente) est dans shared/crepes.ts.
// Deux draw calls : la carrosserie (decor/camion-caisse.ts, T294 ; matériau partagé vcMetal des ornements : peinture, chrome, verre, et la
// lumière chaude de l'intérieur et des ampoules par l'alpha des couleurs de sommet ; deux niveaux de détail dans la même géométrie), puis un maillage transparent à atlas peint (enseigne
// « Crêpes », ardoise, ombre au sol, vapeur, crêpes tenues à la main), mis à jour à chaque image.
// Camion original : aucune marque, aucun logo ; seules inscriptions, l'enseigne peinte et l'ardoise, en français.
import * as THREE from 'three';
import { PRENDRE, serviceTendu, TRUCK, VENDOR, type Crepes } from '@shared/crepes';
import { groundAt } from '@shared/world';
import type { People } from './people';
import { makeMorsures } from './personnages/crepe';
import { boitiers, BOITIERS_MAX } from './personnages/foule-telephone';
import { vcMetal } from './ornements';
import { CAISSE, caisseCamion } from './decor/camion-caisse';

const T = TRUCK, C = CAISSE;
const MAX_CREPES = 12, N_STEAM = 6, MAX_PHONES = 12, MAX_PERSONNES = 512;
/** Niveau de détail de la carrosserie (T294) : lointain au-delà de `LOIN`, proche en deçà de `PRES` ; entre les deux, celui qu'on avait. */
export const NIVEAU = { pres: 33, loin: 37 };
export const niveauLoin = (d: number, loin: boolean): boolean => loin ? d > NIVEAU.pres : d > NIVEAU.loin;

// Atlas 512 × 512 : enseigne (0..512 × 0..128), ardoise (0..256 × 128..384), ombre (256..384 × 128..256), vapeur (384..512 × 128..256),
// crêpe (256..384 × 256..384), papier (384..512 × 256..384).
function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  // enseigne peinte à la main : champ crème, double filet, « Crêpes » ombré entre deux étoiles (le quadrilatère est 5,3 fois plus large
  // que haut, la région 4 fois : tout est dessiné resserré de 0,75 en largeur)
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#b8322c'; g.lineWidth = 6; g.strokeRect(5, 8, 502, 112); g.strokeStyle = '#1f3557'; g.lineWidth = 2; g.strokeRect(12, 18, 488, 92);
  g.save(); g.translate(256, 66); g.scale(0.75, 1); g.font = 'italic bold 96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#1f3557'; g.fillText('Crêpes', 5, 4); g.fillStyle = '#b8322c'; g.fillText('Crêpes', 0, 0);
  g.font = 'italic 30px Georgia, serif'; g.fillStyle = '#1f3557'; g.fillText('sucrées', -248, 4); g.fillText('salées', 248, 4);
  for (const x of [-312, -180, 180, 312]) { g.fillStyle = '#b8322c'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 5 : 12, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(x + r * Math.cos(a), r * Math.sin(a)); } g.fill(); }
  g.restore();
  // ardoise
  g.fillStyle = '#2a2f2b'; g.fillRect(0, 128, 256, 256); g.strokeStyle = '#8a6a44'; g.lineWidth = 12; g.strokeRect(6, 134, 244, 244);
  g.fillStyle = 'rgba(240,240,232,0.92)'; g.textAlign = 'left'; g.font = 'bold 30px Georgia, serif'; g.fillText('Crêpes', 28, 175);
  g.font = '19px Georgia, serif';
  [['beurre sucre', '4 €'], ['citron', '4 €'], ['chocolat', '5 €'], ['caramel b. salé', '5 €'], ['complète', '8 €']].forEach(([a, b], i) => { g.fillText(a, 24, 218 + i * 32); g.fillText(b, 196, 218 + i * 32); });
  // ombre douce
  const sh = g.createRadialGradient(320, 192, 0, 320, 192, 64); sh.addColorStop(0, 'rgba(20,16,30,0.75)'); sh.addColorStop(0.6, 'rgba(20,16,30,0.5)'); sh.addColorStop(1, 'rgba(20,16,30,0)');
  g.fillStyle = sh; g.fillRect(256, 128, 128, 128);
  // vapeur
  const st = g.createRadialGradient(448, 192, 0, 448, 192, 62); st.addColorStop(0, 'rgba(255,255,255,0.8)'); st.addColorStop(0.5, 'rgba(255,255,255,0.35)'); st.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = st; g.fillRect(384, 128, 128, 128);
  // crêpe dorée tachetée
  g.fillStyle = '#d9a456'; g.fillRect(256, 256, 128, 128);
  for (let i = 0; i < 90; i++) { const x = 256 + ((i * 53) % 128), y = 256 + ((i * 97) % 128), r = 2 + (i % 5); g.fillStyle = i % 3 ? 'rgba(140,80,30,0.45)' : 'rgba(250,215,140,0.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // papier
  g.fillStyle = '#f2efe8'; g.fillRect(384, 256, 128, 128); g.fillStyle = '#c64a3e'; for (let y = 262; y < 384; y += 24) g.fillRect(384, y, 128, 6);
  // plaque (384..512 × 384..416) : fantaisie, aucune immatriculation ; ardoise des boissons, dans la caisse (384..512 × 416..512)
  g.fillStyle = '#f1eee4'; g.fillRect(384, 384, 128, 32); g.strokeStyle = '#1b1d20'; g.lineWidth = 2; g.strokeRect(386, 386, 124, 28);
  g.fillStyle = '#1b1d20'; g.font = 'bold 21px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CRÊPES', 448, 401);
  g.fillStyle = '#2a2f2b'; g.fillRect(384, 416, 128, 96); g.strokeStyle = '#8a6a44'; g.lineWidth = 6; g.strokeRect(387, 419, 122, 90);
  g.fillStyle = 'rgba(240,240,232,0.92)'; g.textAlign = 'left'; g.font = 'bold 15px Georgia, serif'; g.fillText('Boissons', 396, 434); g.font = '12px Georgia, serif';
  [['cidre', '3 €'], ['jus de pomme', '3 €'], ['café', '2 €'], ['chocolat', '3 €']].forEach(([a, b], k) => { g.fillText(a, 396, 453 + k * 15); g.fillText(b, 480, 453 + k * 15); });
  // illustration peinte du flanc est (0..384 × 384..512, fond transparent) : une crêpe pliée en triangle sur une assiette, nappée de chocolat, et « Crêpes »
  g.save(); g.translate(64, 448);
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(0, 18, 58, 20, 0, 0, 7); g.fill(); g.strokeStyle = '#1f3557'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#e0ad5c'; g.beginPath(); g.moveTo(-44, 14); g.lineTo(46, 10); g.lineTo(-8, -44); g.closePath(); g.fill();
  g.strokeStyle = '#a86a28'; g.lineWidth = 3; g.stroke();
  g.fillStyle = 'rgba(150,90,35,0.5)'; for (const [x, y, r] of [[-18, -4, 4], [4, -14, 3], [14, 2, 5], [-6, 6, 3], [-24, 8, 2.5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.strokeStyle = '#4a2716'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-30, 8); g.quadraticCurveTo(-14, -16, 2, 4); g.quadraticCurveTo(14, -20, 30, 6); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; for (const x of [-14, 4, 22]) { g.beginPath(); g.moveTo(x, -50); g.bezierCurveTo(x - 8, -58, x + 8, -64, x, -74 + 12); g.stroke(); }
  g.restore();
  g.fillStyle = '#b8322c'; g.font = 'italic bold 74px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Crêpes', 138, 450);
  g.strokeStyle = '#1f3557'; g.lineWidth = 3; g.beginPath(); g.moveTo(140, 492); g.lineTo(372, 492); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const UV = { sign: [0, 0, 512, 128], menu: [0, 128, 256, 384], shadow: [264, 136, 376, 248], steam: [392, 136, 504, 248], crepe: [262, 262, 378, 378], paper: [390, 262, 506, 378], plaque: [384, 384, 512, 416], boissons: [384, 416, 512, 512], paint: [0, 386, 384, 510] } as const;
const u = (px: number) => px / 512, v = (py: number) => 1 - py / 512;

/** mains (T129) : emplacements de rendu de qui tient le téléphone d'un selfie d'émoticône (joueur, autre joueur). phones (T43) : étape du selfie de chaque promeneur (0 : pas de téléphone en main) ; les téléphones passent par le même maillage que les crêpes (aucun appel de dessin de plus). */
export interface CrepeView { update(t: number, cam: THREE.Camera, q: Crepes, people: People, shown: number, slotPed: number, slotMe: number, phones?: ArrayLike<number>, mains?: readonly number[]): void }

/** Passage de la crêpe de la main du vendeur à celle du client : de part et d'autre du comptoir elles restent à près
 *  d'un mètre l'une de l'autre, la crêpe fait le chemin au lieu de sauter. */
const PASSE = PRENDRE;
export function buildCrepes(scene: THREE.Scene): CrepeView {
  const g0 = groundAt(T.x, T.y), caisse = caisseCamion(), body = new THREE.Mesh(caisse.geo, vcMetal);
  body.geometry.setDrawRange(0, caisse.proche);
  body.position.y = g0; body.matrixAutoUpdate = false; body.updateMatrix(); scene.add(body);
  // Maillage transparent : quads fixes d'abord, puis crêpes et vapeur réécrites à chaque image
  const nStatic = 8, nCrepeTri = 24, maxV = nStatic * 6 + MAX_CREPES * nCrepeTri * 3 + N_STEAM * 6 + (MAX_PHONES + BOITIERS_MAX) * 36;
  const pos = new Float32Array(maxV * 3), uv = new Float32Array(maxV * 2), col = new Float32Array(maxV * 4);
  let nv = 0;
  const vert = (x: number, y: number, z: number, uu: number, vv: number, r = 1, gg = 1, b = 1, a = 1) => {
    pos[nv * 3] = x; pos[nv * 3 + 1] = y; pos[nv * 3 + 2] = z; uv[nv * 2] = uu; uv[nv * 2 + 1] = vv; col[nv * 4] = r; col[nv * 4 + 1] = gg; col[nv * 4 + 2] = b; col[nv * 4 + 3] = a; nv++;
  };
  // quad : coin a, axes e1, e2 (monde), région r de l'atlas
  const quad = (a: THREE.Vector3, e1: THREE.Vector3, e2: THREE.Vector3, r: readonly number[], k = 1, al = 1) => {
    const p = [a, a.clone().add(e1), a.clone().add(e1).add(e2), a.clone().add(e2)], t = [[u(r[0]), v(r[3])], [u(r[2]), v(r[3])], [u(r[2]), v(r[1])], [u(r[0]), v(r[1])]];
    for (const i of [0, 1, 2, 0, 2, 3]) vert(p[i].x, p[i].y, p[i].z, t[i][0], t[i][1], k, k, k, al);
  };
  const V = (x: number, z: number, y: number) => new THREE.Vector3(x, z + g0, -y);
  const E = C.ens, ey0 = E.y0 + 0.06, ey1 = E.y1 - 0.06, zs = E.z0 + 0.035, hs = E.z1 - E.z0 - 0.11, zp = 1.25, hp = 1.08, pw = C.plaque[1] - C.plaque[0];
  quad(V(T.x0 - 0.9, 0.02, T.y0 - 0.5), new THREE.Vector3(T.x1 - T.x0 + 1.7, 0, 0), new THREE.Vector3(0, 0, -(T.y1 - T.y0 + 1.0)), UV.shadow, 1, 0.8);   // ombre au sol
  quad(V(E.x0 - 0.006, zs, ey1), new THREE.Vector3(0, 0, ey1 - ey0), new THREE.Vector3(0, hs, 0), UV.sign, 0.95);                                    // enseigne, côté comptoir
  quad(V(E.x1 + 0.006, zs, ey0), new THREE.Vector3(0, 0, -(ey1 - ey0)), new THREE.Vector3(0, hs, 0), UV.sign, 0.85);                                 // et côté fossé
  quad(V(T.door1 + 0.88, 1.2, T.y1 + 0.062), new THREE.Vector3(-0.8, 0, 0), new THREE.Vector3(0, 0.8, 0), UV.menu, 0.95);                          // ardoise, sur le battant de la porte arrière
  // illustration du flanc est : couchée sur le flanc, qui rentre vers le toit
  quad(V(T.x1 - C.rentre(zp) + 0.008, zp, T.cab + 0.35), new THREE.Vector3(0, 0, -3.3), new THREE.Vector3(C.rentre(zp) - C.rentre(zp + hp), hp, 0), UV.paint, 1);
  // plaques de fantaisie à l'avant et à l'arrière, ardoise des boissons au fond de la caisse (sous l'auvent : assombrie)
  quad(V(T.x - 0.26, 0.41, C.nez - 0.004), new THREE.Vector3(0.52, 0, 0), new THREE.Vector3(0, 0.11, 0), UV.plaque, 0.95);
  quad(V(C.plaque[1] - 0.01, 0.455, T.y1 + 0.061), new THREE.Vector3(0.02 - pw, 0, 0), new THREE.Vector3(0, 0.11, 0), UV.plaque, 0.9);
  quad(V(C.fond - 0.008, 1.32, T.y1 - 0.62), new THREE.Vector3(0, 0, 0.78), new THREE.Vector3(0, 0.6, 0), UV.boissons, 0.62);
  const fixed = nv;
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ua = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('uv', ua); geo.setAttribute('color', ca);
  const mat = new THREE.MeshBasicMaterial({ map: atlas(), vertexColors: true, transparent: true, depthWrite: false });
  // T296 : ce qui est peint ou fixé sur le camion (lettrage, enseigne, ardoises, plaques, ombre posée) s'ouvre avec lui devant le joueur
  // (decor/devant.ts) : ce matériau transparent demande à suivre la règle ; la vapeur et les crêpes en main, du même maillage, la suivent aussi
  mat.userData.devant = true;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);

  const H = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), C0 = new THREE.Vector3(), C1 = new THREE.Vector3();
  // Crêpe en cornet : pointe en bas dans la main, papier rayé sur la moitié basse, crêpe dorée au-dessus (6 côtés)
  // vis : 0 escamotée pendant un coup de poing → 1 ; reste : ce que les bouchées ont laissé de la garniture (B313)
  const morsures = makeMorsures(MAX_PERSONNES);
  // qui vient d'être servi (-1 : personne) : le premier de la file à l'image d'avant, depuis `serviA`
  const V0 = new THREE.Vector3();
  let servis = 0, tete = -1, pris = -1, serviA = 0, lointain = false;
  const crepe = (h: THREE.Vector3, k: number, vis: number, reste: number) => {
    const s6 = 6, r0 = 0.03 * vis, r1 = r0 + 0.012 * vis * reste, tip = h.y - 0.07 * vis, mid = h.y + 0.035 * vis, top = mid + 0.115 * vis * reste, lean = 0.02 * vis * Math.sin(k);
    const ring = (rad: number, y: number, a: number, o: THREE.Vector3) => o.set(h.x + Math.cos(a) * rad + lean, y, h.z + Math.sin(a) * rad);
    for (let j = 0; j < s6; j++) {
      const a0 = j / s6 * Math.PI * 2, a1 = (j + 1) / s6 * Math.PI * 2, sh = 0.75 + 0.25 * Math.cos(a0 - 0.8);
      const pu = (x: number) => u(UV.paper[0] + (UV.paper[2] - UV.paper[0]) * x), pv = (y: number) => v(UV.paper[1] + (UV.paper[3] - UV.paper[1]) * y);
      const cu = (x: number) => u(UV.crepe[0] + (UV.crepe[2] - UV.crepe[0]) * x), cv = (y: number) => v(UV.crepe[1] + (UV.crepe[3] - UV.crepe[1]) * y);
      ring(r0, mid, a0, C0); ring(r0, mid, a1, C1);
      vert(h.x + lean * 0.3, tip, h.z, pu(0.5), pv(1), sh, sh, sh); vert(C0.x, C0.y, C0.z, pu(0), pv(0), sh, sh, sh); vert(C1.x, C1.y, C1.z, pu(1), pv(0), sh, sh, sh);
      const b0x = C0.x, b0z = C0.z, b1x = C1.x, b1z = C1.z;
      ring(r1, top + 0.035 * vis * reste * Math.cos(a0 + k), a0, C0); ring(r1, top + 0.035 * vis * reste * Math.cos(a1 + k), a1, C1);   // bord replié en biais
      vert(b0x, mid, b0z, cu(0), cv(1), sh, sh, sh); vert(C1.x, C1.y, C1.z, cu(1), cv(0), sh, sh, sh); vert(b1x, mid, b1z, cu(1), cv(1), sh, sh, sh);
      vert(b0x, mid, b0z, cu(0), cv(1), sh, sh, sh); vert(C0.x, C0.y, C0.z, cu(0), cv(0), sh, sh, sh); vert(C1.x, C1.y, C1.z, cu(1), cv(0), sh, sh, sh);
      vert(h.x + lean, top - 0.01 * vis * reste, h.z, cu(0.5), cv(0.5), 0.8, 0.8, 0.8); vert(C1.x, C1.y, C1.z, cu(1), cv(0), 0.8, 0.8, 0.8); vert(C0.x, C0.y, C0.z, cu(0), cv(0), 0.8, 0.8, 0.8);
    }
  };
  // Téléphone (T43) : boîtier de 7,4 × 15,5 × 0,9 cm dans la main, l'écran tourné vers les yeux, en mode portrait ; coque sombre teintée selon
  // la personne, écran bleu-gris un peu clair ; texel blanc du papier, couleur par sommet, faces ombrées d'après leur orientation (haut plus clair)
  const EYE = new THREE.Vector3(), N = new THREE.Vector3(), PU = new THREE.Vector3(), PR = new THREE.Vector3(), CC = new THREE.Vector3();
  const CASES = [[0.03, 0.03, 0.035], [0.05, 0.07, 0.13], [0.42, 0.24, 0.26], [0.6, 0.6, 0.58], [0.1, 0.16, 0.12]], WU = u(450), WV = v(276);
  const AXES = [PR, PU, N], DEMI = [0.037, 0.0775, 0.0045], COINS = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
  // taille : 1, ou moins pour quelqu'un de la foule au loin (T241)
  const box = (h: THREE.Vector3, eye: THREE.Vector3, k: number, taille = 1) => {
    N.copy(eye).sub(h).normalize(); PU.set(0, 1, 0).addScaledVector(N, -N.y).normalize(); PR.crossVectors(PU, N);
    CC.copy(h).addScaledVector(PU, 0.035).addScaledVector(N, 0.012);
    const c = CASES[k % CASES.length];
    for (let a = 0; a < 3; a++) for (let sg = 1; sg >= -1; sg -= 2) {
      const n = AXES[a], e1 = AXES[(a + 1) % 3], e2 = AXES[(a + 2) % 3], s1 = DEMI[(a + 1) % 3] * taille, s2 = DEMI[(a + 2) % 3] * taille;
      const scr = a === 2 && sg > 0, sh = 0.7 + 0.3 * n.y * sg, r = scr ? 0.3 : c[0] * sh, gg = scr ? 0.38 : c[1] * sh, b = scr ? 0.48 : c[2] * sh;
      for (let j = 0; j < 12; j += 2) { C0.copy(CC).addScaledVector(n, sg * DEMI[a] * taille).addScaledVector(e1, COINS[j] * s1 * sg).addScaledVector(e2, COINS[j + 1] * s2); vert(C0.x, C0.y, C0.z, WU, WV, r, gg, b); }
    }
  };
  return {
    update(t, cam, q, people, shown, slotPed, slotMe, phones, mains) {
      // niveau de détail de la carrosserie : même maillage, autre plage (marge de 4 m, aucun aller-retour au seuil)
      const dl = Math.hypot(cam.position.x - T.x, cam.position.y - g0 - 1.4, cam.position.z + T.y);
      if (niveauLoin(dl, lointain) !== lointain) { lointain = !lointain; body.geometry.setDrawRange(lointain ? caisse.proche : 0, lointain ? caisse.loin : caisse.proche); }
      nv = fixed; let k = 0;
      for (let i = 0; mains && i < mains.length && k < MAX_PHONES; i++) if (people.hand(mains[i], H, EYE)) { box(H, EYE, mains[i]); k++; }
      for (let i = 0; phones && i < shown && k < MAX_PHONES; i++) if (phones[i] && people.hand(slotPed + i, H, EYE)) { box(H, EYE, i); k++; }
      // foule d'ambiance (T241) : la liste de l'image d'avant (concert.ts se met à jour après), des gens debout ; qui vient d'en sortir bouge : sa main de cette image
      for (let i = 0, v = boitiers.v; i < boitiers.n; i++) { if (boitiers.place[i] < 0 || !people.hand(boitiers.place[i], H, EYE)) { H.fromArray(v, i * 7); EYE.fromArray(v, i * 7 + 3); } box(H, EYE, boitiers.k[i], v[i * 7 + 6]); }
      let n = 0;
      if (q.served > servis) { pris = tete; serviA = t; }
      servis = q.served; tete = q.line.length ? q.line[0] : -1;
      if (t - serviA >= PASSE) pris = -1;
      // la crêpe que le vendeur tend (T125) est dans sa main jusqu'à l'instant où le client la prend
      const tend = serviceTendu(q) === 1 ? VENDOR : -1;
      const tenue = (p: number, slot: number, look: number, tient: boolean) => {
        const reste = morsures(p, slot, t, q.hold[p] > 0), vis = 1 - people.crepeCachee(slot);
        if (!tient || n >= MAX_CREPES || vis <= 0.02 || !people.hand(slot, H)) return;
        if (p === pris && people.hand(slotPed + VENDOR, V0)) { const e = (t - serviA) / PASSE; H.lerpVectors(V0, H, e * e * (3 - 2 * e)); }
        crepe(H, look, vis, reste); n++;
      };
      for (let i = 0; i < shown; i++) tenue(i, slotPed + i, i, q.hold[i] > 0 || i === tend);
      if (slotMe >= 0) tenue(q.n, slotMe, 99, q.hold[q.n] > 0);
      // Vapeur : bouffées qui montent de la hotte, grossissent et s'effacent, toujours face à la caméra
      cam.updateMatrixWorld(); R.setFromMatrixColumn(cam.matrixWorld, 0); U.setFromMatrixColumn(cam.matrixWorld, 1);
      for (let k = 0; k < N_STEAM; k++) {
        const f = (t / 3.2 + k / N_STEAM) % 1, sz = 0.25 + f * 0.9, al = Math.sin(f * Math.PI) * 0.55;
        C0.set(T.x1 - 0.6 + 0.25 * Math.sin(k * 2.1 + t * 0.7) * f, g0 + 3.0 + f * 1.9, -(T.y1 - 1.1) + 0.2 * f);
        C1.copy(C0).addScaledVector(R, -sz / 2).addScaledVector(U, -sz / 2);
        quad(C1, R.clone().multiplyScalar(sz), U.clone().multiplyScalar(sz), UV.steam, 1, al);
      }
      pa.needsUpdate = ua.needsUpdate = ca.needsUpdate = true;
      pa.clearUpdateRanges(); ua.clearUpdateRanges(); ca.clearUpdateRanges();
      pa.addUpdateRange(fixed * 3, (nv - fixed) * 3); ua.addUpdateRange(fixed * 2, (nv - fixed) * 2); ca.addUpdateRange(fixed * 4, (nv - fixed) * 4);
      geo.setDrawRange(0, nv);
    },
  };
}
