// Couloir ferroviaire léger Saint-Lazare → Pont-Cardinet (PR 3) : faisceau de voies, portiques caténaires,
// Pont de l'Europe, tranchée & tunnel des Batignolles, quai provisoire Pont-Cardinet et rame croisée voie 3.
// 2 appels de dessin sur `vcFlat` (0 nouveau programme shader), monté avec `lazare` et affiché à l'approche/trajet.
import * as THREE from 'three';
import { COULOIR, LAZARE_O, RAME_V2, lazareMonde } from '@shared/train';
import { R, Tas, type V } from './foire-geo';
import { vcFlat } from './outils';

export interface CouloirDecors {
  couloir: THREE.Mesh;
  rameCroisee: THREE.Mesh;
}

const BALLAST = 0x625f5a;
const RAIL = 0x8a9098;
const ACIER_PONT = 0x45505c;
const ACIER_CLAIR = 0x76828e;
const PIERRE = 0xd6ccb8;
const PIERRE_OMBRE = 0xb8ae9a;
const ZINC = 0x5c6876;
const TUNNEL_MUR = 0x26282d;
const TUNNEL_VOUTE = 0x1e2024;
const LAMPE_CHAUDE = 0xffe49c;
const QUAI_BETON = 0xbcb9b2;
const JAUNE_QUAI = 0xe8c434;
const BLEU_PANNEAU = 0x1e4c84;
const RAME_ARGENT = 0xdce0e6;
const RAME_CARMIN = 0xac2636;
const VITRE_SOMBRE = 0x2e3f50;
const PHARE = 0xfff6d8;

const UX: V = [LAZARE_O.ca, 0, -LAZARE_O.sa];
const UY: V = [-LAZARE_O.sa, 0, -LAZARE_O.ca];
const UZ: V = [0, 1, 0];
const mul = (v: V, k: number): V => [v[0] * k, v[1] * k, v[2] * k];

function pt(lx: number, ly: number, z: number): V {
  const { x, y } = lazareMonde(lx, ly);
  return R(x, y, z);
}

function bloc(t: Tas, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, hex: number, dessous = true): void {
  if (x1 - x0 <= 0.01 || y1 - y0 <= 0.01 || z1 - z0 <= 0.01) return;
  const c = pt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  t.boite(c, mul(UX, (x1 - x0) / 2), mul(UZ, (z1 - z0) / 2), mul(UY, (y1 - y0) / 2), hex, dessous);
}

/** Construit le couloir ferroviaire (1 maillage `vcFlat`) et la rame croisée (1 maillage `vcFlat`). */
export function* monterCouloir(): Generator<void, CouloirDecors, void> {
  const zV = RAME_V2.zRail - 0.14; // 2,78 m (ballast)
  const zQ = 3.70;
  const y0 = COULOIR.yDebut;
  const yFin = COULOIR.cardinetY1;

  const t = new Tas();

  // 1) Plateforme ballast + 4 voies parallèles (voies 1, 2, 3, 4) de y = 114 à y = 595 m
  bloc(t, -24, y0, 12, yFin, zV - 0.2, zV, BALLAST, false);
  const voies = [-18.4, RAME_V2.xVoie, RAME_V2.xVoieCroisee, 4.4];
  for (const vx of voies) {
    for (const rx of [-0.72, 0.72]) {
      bloc(t, vx + rx - 0.06, y0, vx + rx + 0.06, yFin, zV, zV + 0.16, RAIL, false);
    }
    // Fil de contact caténaire 25 kV
    bloc(t, vx - 0.03, y0, vx + 0.03, COULOIR.tunnelY0, zV + 4.9, zV + 4.96, ACIER_CLAIR, false);
  }

  // Portiques caténaires métalliques tous les 42 m (hors pont et tunnel)
  for (let py = 135; py < COULOIR.tunnelY0 - 8; py += 42) {
    if (py > COULOIR.pontY0 - 10 && py < COULOIR.pontY1 + 10) continue;
    bloc(t, -22.2, py - 0.22, -21.6, py + 0.22, zV, zV + 7.2, ACIER_CLAIR, false);
    bloc(t, 10.6, py - 0.22, 11.2, py + 0.22, zV, zV + 7.2, ACIER_CLAIR, false);
    bloc(t, -22.2, py - 0.18, 11.2, py + 0.18, zV + 6.5, zV + 7.0, ACIER_CLAIR);
  }

  // Signaux lumineux de bloc le long de la voie 2
  for (const sy of [180, 340, 430]) {
    bloc(t, -12.0, sy - 0.08, -11.8, sy + 0.08, zV, zV + 4.1, ACIER_PONT, false);
    bloc(t, -12.15, sy - 0.16, -11.65, sy + 0.16, zV + 3.2, zV + 4.2, TUNNEL_MUR);
    bloc(t, -12.02, sy - 0.18, -11.78, sy - 0.14, zV + 3.6, zV + 3.84, 0x3ee880, false);
  }

  yield;

  // 2) Pont de l'Europe (y = 225..275 m) : piles pierre, tablier acier riveté, parapets et candélabres
  const p0 = COULOIR.pontY0;
  const p1 = COULOIR.pontY1;
  const zTab0 = zV + 6.4;
  const zTab1 = zV + 8.0;
  // Piles de pierre entre faisceaux de voies
  for (const px of [-22.5, -13.8, -0.4, 11.0]) {
    bloc(t, px - 0.85, p0 + 1, px + 0.85, p1 - 1, zV, zTab0, PIERRE_OMBRE, false);
  }
  // Tablier métallique + poutres latérales bleutées + garde-corps
  bloc(t, -26, p0, 15, p1, zTab0, zTab1, ACIER_PONT);
  for (const py of [p0, p1 - 1.2]) {
    bloc(t, -26, py, 15, py + 1.2, zTab1, zTab1 + 1.6, ACIER_PONT);
    bloc(t, -26, py + 0.1, 15, py + 1.1, zTab1 + 1.6, zTab1 + 1.85, ACIER_CLAIR);
  }
  // Traverses métalliques apparentes sous le tablier
  for (let gy = p0 + 4; gy < p1 - 2; gy += 8) {
    bloc(t, -24, gy - 0.3, 13, gy + 0.3, zTab0 - 0.55, zTab0, ACIER_CLAIR);
  }

  // 3) Tranchée des Batignolles (y = 285..435 m) : murs de soutènement pierre + immeubles haussmanniens au-dessus
  const tr0 = COULOIR.trancheeY0;
  const tr1 = COULOIR.trancheeY1;
  bloc(t, -25.5, y0, -23.2, tr1, zV, zV + 7.8, PIERRE_OMBRE, false);
  bloc(t, 11.5, y0, 13.8, tr1, zV, zV + 7.8, PIERRE_OMBRE, false);
  // Contreforts le long de la tranchée
  for (let cy = tr0; cy < tr1; cy += 16) {
    bloc(t, -23.4, cy - 0.6, -22.6, cy + 0.6, zV, zV + 7.6, PIERRE, false);
    bloc(t, 10.9, cy - 0.6, 11.7, cy + 0.6, zV, zV + 7.6, PIERRE, false);
  }
  // Immeubles parisiens surplombant la tranchée (pierre de taille + toits zinc mansardés)
  for (let iy = tr0; iy < tr1 - 10; iy += 24) {
    const h = 11 + ((iy * 7) % 5);
    const col = (iy / 24) % 2 === 0 ? PIERRE : 0xcfc4ae;
    // Côté ouest
    bloc(t, -36, iy + 0.4, -24.0, iy + 23.4, zV + 7.8, zV + 7.8 + h, col, false);
    bloc(t, -35.5, iy + 0.6, -24.4, iy + 23.2, zV + 7.8 + h, zV + 10.4 + h, ZINC, false);
    // Côté est
    bloc(t, 12.2, iy + 0.4, 24.5, iy + 23.4, zV + 7.8, zV + 7.8 + h, col, false);
    bloc(t, 12.6, iy + 0.6, 24.0, iy + 23.2, zV + 7.8 + h, zV + 10.4 + h, ZINC, false);
  }

  yield;

  // 4) Tunnel des Batignolles (y = 435..525 m) : portails pierre, voûte sombre, niches lumineuses chaudes
  const tu0 = COULOIR.tunnelY0;
  const tu1 = COULOIR.tunnelY1;
  // Portails entrée & sortie en pierre
  for (const ty of [tu0, tu1 - 1.8]) {
    bloc(t, -24.5, ty, -14.2, ty + 1.8, zV, zV + 11.5, PIERRE, false);
    bloc(t, 2.2, ty, 12.5, ty + 1.8, zV, zV + 11.5, PIERRE, false);
    bloc(t, -24.5, ty, 12.5, ty + 1.8, zV + 6.4, zV + 11.5, PIERRE);
  }
  // Parois et voûte du tunnel autour des voies 2 & 3
  bloc(t, -15.4, tu0 + 1.6, -13.8, tu1 - 1.6, zV, zV + 6.6, TUNNEL_MUR, false);
  bloc(t, 1.8, tu0 + 1.6, 3.4, tu1 - 1.6, zV, zV + 6.6, TUNNEL_MUR, false);
  bloc(t, -15.4, tu0 + 1.6, 3.4, tu1 - 1.6, zV + 6.2, zV + 7.2, TUNNEL_VOUTE);
  // Appliques chaudes régulières sur les parois du tunnel
  for (let ly = tu0 + 8; ly < tu1 - 6; ly += 14) {
    bloc(t, -13.8, ly - 0.5, -13.65, ly + 0.5, zV + 3.8, zV + 4.15, LAMPE_CHAUDE, false);
    bloc(t, 1.65, ly - 0.5, 1.8, ly + 0.5, zV + 3.8, zV + 4.15, LAMPE_CHAUDE, false);
  }

  // 5) Quai provisoire Pont-Cardinet (y = 525..595 m) : quai haut, bande jaune, abri moderne, panneau bleu
  const c0 = COULOIR.cardinetY0;
  const c1 = COULOIR.cardinetY1;
  bloc(t, -17.2, c0, -11.2, c1, zV, zQ, QUAI_BETON, false);
  bloc(t, -11.65, c0 + 1, -11.22, c1 - 1, zQ, zQ + 0.02, JAUNE_QUAI, false);
  // Abri de quai contemporain + poteaux
  bloc(t, -16.8, c0 + 8, -11.8, c1 - 8, zQ + 3.4, zQ + 3.68, ACIER_CLAIR);
  for (let ky = c0 + 12; ky < c1 - 10; ky += 14) {
    bloc(t, -14.4, ky - 0.14, -14.1, ky + 0.14, zQ, zQ + 3.4, ACIER_PONT, false);
    // Panneau bleu « Pont-Cardinet »
    bloc(t, -14.6, ky - 1.4, -13.9, ky + 1.4, zQ + 2.4, zQ + 3.0, BLEU_PANNEAU);
  }
  // Mur de tranchée au-delà du quai Pont-Cardinet
  bloc(t, -18.5, c0, -17.2, c1, zV, zV + 7.5, PIERRE_OMBRE, false);
  bloc(t, 8.5, c0, 10.2, c1, zV, zV + 7.5, PIERRE_OMBRE, false);

  const couloir = new THREE.Mesh(t.geo(), vcFlat);
  couloir.name = 'zone-lazare-train-couloir';
  couloir.matrixAutoUpdate = false;
  couloir.visible = false;
  couloir.userData.mobile = true;
  couloir.frustumCulled = false;

  // 6) Rame croisée en sens inverse sur la voie 3 (3 voitures argent / carmin)
  const rc = new Tas();
  const xC = RAME_V2.xVoieCroisee;
  const hw = RAME_V2.hw;
  const ry0 = RAME_V2.y0;
  const ry1 = ry0 + RAME_V2.longueur;
  const zP = RAME_V2.zPlancher;
  const zT = RAME_V2.zToit;
  bloc(rc, xC - hw + 0.18, ry0 + 0.5, xC + hw - 0.18, ry1 - 0.5, RAME_V2.zRail, zP, 0x2a2d32, false);
  bloc(rc, xC - hw, ry0, xC + hw, ry1, zP, zT, RAME_ARGENT);
  bloc(rc, xC - hw - 0.02, ry0 + 0.2, xC + hw + 0.02, ry1 - 0.2, zP + 0.68, zP + 1.12, RAME_CARMIN, false);
  bloc(rc, xC - hw - 0.02, ry0 + 1.4, xC + hw + 0.02, ry1 - 1.4, zP + 1.24, zP + 2.18, VITRE_SOMBRE, false);
  // Phares blancs face sud (vers notre rame à l'aller) et face nord (au retour)
  for (const fx of [-0.95, 0.95]) {
    bloc(rc, xC + fx - 0.22, ry0 - 0.04, xC + fx + 0.22, ry0 + 0.02, zP + 0.36, zP + 0.60, PHARE, false);
    bloc(rc, xC + fx - 0.22, ry1 - 0.02, xC + fx + 0.22, ry1 + 0.04, zP + 0.36, zP + 0.60, PHARE, false);
  }

  const rameCroisee = new THREE.Mesh(rc.geo(), vcFlat);
  rameCroisee.name = 'zone-lazare-train-croisee';
  rameCroisee.matrixAutoUpdate = false;
  rameCroisee.visible = false;
  rameCroisee.userData.mobile = true;
  rameCroisee.frustumCulled = false;

  return { couloir, rameCroisee };
}
