// Camion à crêpes (T26) : rendu. La règle (emprise, file, attente) est dans shared/crepes.ts.
// Deux draw calls : la carrosserie (matériau partagé vcMetal des ornements : peinture, inox, verre, et la lueur chaude de
// l'intérieur et des ampoules par l'alpha des couleurs de sommet), puis un maillage transparent à atlas peint (enseigne
// « Crêpes », ardoise, ombre au sol, vapeur, crêpes tenues à la main), mis à jour à chaque image.
// Camion original : aucune marque, aucun logo ; seules inscriptions, l'enseigne peinte et l'ardoise, en français.
import * as THREE from 'three';
import { TRUCK, type Crepes } from '@shared/crepes';
import { groundAt } from '@shared/world';
import type { People } from './people';
import { mparts, MAT, vcMetal, type MP } from './ornements';

const T = TRUCK, NAVY = 0x1f3557, CREAM = 0xeee6d4, RED = 0xb8322c, INOX = 0xb9bcbf, TYRE = 0x1b1b1d, GLASS = 0x51636e, WARM = 0xffd49a;
const MAX_CREPES = 12, N_STEAM = 6;

// Boîte en coordonnées de la simulation : x0..x1, y0..y1 au sol, z0..z1 en hauteur (rendu en (x, z, -y)).
const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0).translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
const wheel = (x: number, y: number) => new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateZ(Math.PI / 2).translate(x, 0.36, -y);
const hub = (x: number, y: number) => new THREE.CylinderGeometry(0.17, 0.17, 0.26, 8).rotateZ(Math.PI / 2).translate(x, 0.36, -y);

function truckGeo(): THREE.BufferGeometry {
  const P: MP[] = [], add = (g: THREE.BufferGeometry, c: number, m = MAT.paint) => P.push([g, c, m]);
  const xw = T.x0, xe = T.x1, yc = T.cab, yn = T.y1, ys = T.y0, H0 = 0.45, CT = 1.05, HT = 2.2, RF = 2.75;
  const hy0 = yc + 0.5, hy1 = yn - 0.5;                                   // passe-plat : de hy0 à hy1, de CT à HT
  // roues, châssis
  for (const y of [ys + 0.8, yn - 0.95]) for (const x of [xw + 0.12, xe - 0.12]) { add(wheel(x, y), TYRE, 0); add(hub(x, y), INOX, 0.7); }
  add(bx(xw + 0.1, xe - 0.1, ys + 0.1, yn - 0.1, 0.28, H0), 0x2b2d30, 0);
  // caisse : bas marine (et liseré rouge), haut crème ; passe-plat ouvert côté ouest
  add(bx(xe - 0.15, xe, yc, yn, H0, CT), NAVY); add(bx(xe - 0.15, xe, yc, yn, CT, RF), CREAM);
  add(bx(xw, xe, yn - 0.15, yn, H0, CT), NAVY); add(bx(xw, xe, yn - 0.15, yn, CT, RF), CREAM);
  add(bx(xw, xw + 0.15, yc, yn, H0, CT), NAVY);
  add(bx(xw, xw + 0.15, yc, yn, HT, RF), CREAM);
  add(bx(xw, xw + 0.15, yc, hy0, CT, HT), CREAM); add(bx(xw, xw + 0.15, hy1, yn, CT, HT), CREAM);
  for (const [a, b] of [[xw - 0.005, xw + 0.15], [xe - 0.15, xe + 0.005]] as const) add(bx(a, b, yc, yn, CT - 0.06, CT), RED);
  add(bx(xw - 0.005, xe + 0.005, yn - 0.155, yn + 0.005, CT - 0.06, CT), RED);
  add(bx(xw - 0.3, xw + 0.15, hy0, hy1, CT, CT + 0.05), INOX, 0.75);                   // comptoir inox
  add(bx(xw - 0.04, xw + 0.15, hy0 - 0.04, hy1 + 0.04, HT, HT + 0.06), INOX, 0.75);     // cadre haut
  add(bx(xw - 0.05, xe + 0.05, yc - 0.05, yn + 0.05, RF, RF + 0.1), 0xf4f1ea);            // toit
  add(bx(xe - 0.8, xe - 0.4, yn - 1.3, yn - 0.9, RF + 0.1, RF + 0.3), INOX, 0.6);        // cheminée de la hotte
  // intérieur, vu par le passe-plat : paroi claire, plan de travail inox, deux crêpières, plafond lumineux chaud
  add(bx(xe - 0.2, xe - 0.15, yc, yn - 0.15, H0, RF), 0xd8c7a4);
  add(bx(xe - 0.65, xe - 0.15, yc + 0.1, yn - 0.25, H0, 0.98), INOX, 0.7);
  for (const y of [yc + 1.1, yn - 1.2]) add(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16).translate(xe - 0.4, 1.0, -y), 0x222222, 0.4);
  add(bx(xw + 0.3, xe - 0.3, yc + 0.3, yn - 0.4, RF - 0.06, RF - 0.03), WARM, MAT.glow);
  add(bx(xe - 0.18, xe - 0.16, yc + 0.4, yn - 0.6, 1.9, 2.0), WARM, MAT.glow);
  // cabine : bas marine, vitrage, phares, pare-chocs
  add(bx(xw, xe, ys + 0.12, yc, H0, 1.3), NAVY); add(bx(xw, xe, ys + 0.12, yc, 1.25, 1.3), RED);
  add(bx(xw + 0.04, xe - 0.04, ys + 0.35, yc, 1.3, 2.45), CREAM);
  add(bx(xw + 0.12, xe - 0.12, ys + 0.33, ys + 0.36, 1.42, 2.32), GLASS, 0.9);
  for (const x of [xw + 0.03, xe - 0.06]) add(bx(x, x + 0.03, ys + 0.5, yc - 0.25, 1.45, 2.25), GLASS, 0.9);
  add(bx(xw + 0.05, xe - 0.05, ys, ys + 0.14, 0.32, 0.55), 0x2b2d30, 0.2);
  add(bx(xw + 0.6, xe - 0.6, ys + 0.1, ys + 0.13, 0.62, 0.95), 0x30343a, 0.3);
  for (const x of [xw + 0.3, xe - 0.3]) add(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10).rotateX(Math.PI / 2).translate(x, 0.85, -(ys + 0.1)), 0xf1efe6, 0.9);
  // auvent rayé rouge et blanc, relevé au-dessus du passe-plat, et sa guirlande d'ampoules
  const aw = 1.25, za = HT + 0.12, zb = HT - 0.1, th = Math.atan2(za - zb, aw), n = 9, sw = (hy1 - hy0 + 0.3) / n;
  for (let k = 0; k < n; k++) {
    const y0 = hy0 - 0.15 + k * sw, g = new THREE.BoxGeometry(Math.hypot(aw, za - zb), 0.03, sw).rotateZ(th).translate(xw - aw / 2, (za + zb) / 2, -(y0 + sw / 2));
    add(g, k % 2 ? 0xf3efe6 : RED, 0.05);
    add(bx(xw - aw - 0.02, xw - aw + 0.01, y0, y0 + sw, zb - 0.16, zb), k % 2 ? 0xf3efe6 : RED, 0.05);   // lambrequin
  }
  for (const y of [hy0 - 0.1, hy1 + 0.1]) add(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 4).rotateZ(Math.PI / 2 - 0.55).translate(xw - 0.55, 1.75, -y), INOX, 0.8);
  for (let k = 0; k < 8; k++) add(new THREE.SphereGeometry(0.035, 6, 4).translate(xw - aw + 0.05, zb - 0.22, -(hy0 + (k + 0.5) * (hy1 - hy0) / 8)), WARM, MAT.glow);
  // enseigne sur le toit (le texte est sur l'atlas)
  add(bx(xw + 0.5, xw + 0.62, hy0 + 0.1, hy1 - 0.1, RF + 0.1, RF + 0.72), NAVY);
  return mparts(P);
}

// Atlas 512 × 512 : enseigne (0..512 × 0..128), ardoise (0..256 × 128..384), ombre (256..384 × 128..256), vapeur (384..512 × 128..256),
// crêpe (256..384 × 256..384), papier (384..512 × 256..384).
function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  // enseigne peinte à la main
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#1f3557'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#b8322c'; g.font = 'italic bold 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Crêpes', 256, 54);
  g.fillStyle = '#1f3557'; g.font = 'italic 26px Georgia, serif'; g.fillText('bretonnes · galettes', 256, 102);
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const UV = { sign: [0, 0, 512, 128], menu: [0, 128, 256, 384], shadow: [264, 136, 376, 248], steam: [392, 136, 504, 248], crepe: [262, 262, 378, 378], paper: [390, 262, 506, 378] } as const;
const u = (px: number) => px / 512, v = (py: number) => 1 - py / 512;

export interface CrepeView { update(t: number, cam: THREE.Camera, q: Crepes, people: People, shown: number, slotPed: number, slotMe: number): void }

export function buildCrepes(scene: THREE.Scene): CrepeView {
  const g0 = groundAt(T.x, T.y), body = new THREE.Mesh(truckGeo(), vcMetal);
  body.position.y = g0; body.matrixAutoUpdate = false; body.updateMatrix(); scene.add(body);
  // Maillage transparent : quads fixes d'abord, puis crêpes et vapeur réécrites à chaque image
  const nStatic = 4, nCrepeTri = 24, maxV = nStatic * 6 + MAX_CREPES * nCrepeTri * 3 + N_STEAM * 6;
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
  const hy0 = T.cab + 0.6, hy1 = T.y1 - 0.6, zs = 2.75 + 0.16, hs = 0.5;
  quad(V(T.x0 - 0.9, 0.02, T.y0 - 0.5), new THREE.Vector3(T.x1 - T.x0 + 1.7, 0, 0), new THREE.Vector3(0, 0, -(T.y1 - T.y0 + 1.0)), UV.shadow, 1, 0.8);   // ombre au sol
  quad(V(T.x0 + 0.49, zs, hy1), new THREE.Vector3(0, 0, hy1 - hy0), new THREE.Vector3(0, hs, 0), UV.sign, 0.95);                                    // enseigne, côté comptoir
  quad(V(T.x0 + 0.63, zs, hy0), new THREE.Vector3(0, 0, -(hy1 - hy0)), new THREE.Vector3(0, hs, 0), UV.sign, 0.85);                                  // et côté fossé
  quad(V(T.x1 - 0.5, 1.15, T.y1 + 0.01), new THREE.Vector3(-1.0, 0, 0), new THREE.Vector3(0, 1.0, 0), UV.menu, 0.95);                                // ardoise sur le fond
  const fixed = nv;
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ua = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('uv', ua); geo.setAttribute('color', ca);
  const mat = new THREE.MeshBasicMaterial({ map: atlas(), vertexColors: true, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);

  const H = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), C0 = new THREE.Vector3(), C1 = new THREE.Vector3();
  // Crêpe en cornet : pointe en bas dans la main, papier rayé sur la moitié basse, crêpe dorée au-dessus (6 côtés)
  const crepe = (h: THREE.Vector3, k: number) => {
    const s6 = 6, r0 = 0.03, r1 = 0.042, tip = h.y - 0.07, mid = h.y + 0.035, top = h.y + 0.15, lean = 0.02 * Math.sin(k);
    const ring = (rad: number, y: number, a: number, o: THREE.Vector3) => o.set(h.x + Math.cos(a) * rad + lean, y, h.z + Math.sin(a) * rad);
    for (let j = 0; j < s6; j++) {
      const a0 = j / s6 * Math.PI * 2, a1 = (j + 1) / s6 * Math.PI * 2, sh = 0.75 + 0.25 * Math.cos(a0 - 0.8);
      const pu = (x: number) => u(UV.paper[0] + (UV.paper[2] - UV.paper[0]) * x), pv = (y: number) => v(UV.paper[1] + (UV.paper[3] - UV.paper[1]) * y);
      const cu = (x: number) => u(UV.crepe[0] + (UV.crepe[2] - UV.crepe[0]) * x), cv = (y: number) => v(UV.crepe[1] + (UV.crepe[3] - UV.crepe[1]) * y);
      ring(r0, mid, a0, C0); ring(r0, mid, a1, C1);
      vert(h.x + lean * 0.3, tip, h.z, pu(0.5), pv(1), sh, sh, sh); vert(C0.x, C0.y, C0.z, pu(0), pv(0), sh, sh, sh); vert(C1.x, C1.y, C1.z, pu(1), pv(0), sh, sh, sh);
      const b0x = C0.x, b0z = C0.z, b1x = C1.x, b1z = C1.z;
      ring(r1, top + 0.035 * Math.cos(a0 + k), a0, C0); ring(r1, top + 0.035 * Math.cos(a1 + k), a1, C1);   // bord replié en biais
      vert(b0x, mid, b0z, cu(0), cv(1), sh, sh, sh); vert(C1.x, C1.y, C1.z, cu(1), cv(0), sh, sh, sh); vert(b1x, mid, b1z, cu(1), cv(1), sh, sh, sh);
      vert(b0x, mid, b0z, cu(0), cv(1), sh, sh, sh); vert(C0.x, C0.y, C0.z, cu(0), cv(0), sh, sh, sh); vert(C1.x, C1.y, C1.z, cu(1), cv(0), sh, sh, sh);
      vert(h.x + lean, top - 0.01, h.z, cu(0.5), cv(0.5), 0.8, 0.8, 0.8); vert(C1.x, C1.y, C1.z, cu(1), cv(0), 0.8, 0.8, 0.8); vert(C0.x, C0.y, C0.z, cu(0), cv(0), 0.8, 0.8, 0.8);
    }
  };
  return {
    update(t, cam, q, people, shown, slotPed, slotMe) {
      nv = fixed;
      let n = 0;
      for (let i = 0; i < shown && n < MAX_CREPES; i++) if (q.hold[i] > 0 && people.hand(slotPed + i, H)) { crepe(H, i); n++; }
      if (slotMe >= 0 && q.hold[q.n] > 0 && n < MAX_CREPES && people.hand(slotMe, H)) { crepe(H, 99); n++; }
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
