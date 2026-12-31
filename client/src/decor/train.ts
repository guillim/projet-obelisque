// Rame banlieue visitable à pied (voie 2 de `lazare`, PR 2) : 3 voitures « boa » à intérieur complet, portes coulissantes
// animées et voyants d'état. Tout en couleurs de sommets sur les matériaux existants (`vcFlat`, 0 nouveau programme shader).
import * as THREE from 'three';
import { LAZARE_O, PORTES_Y, RAME_V2, type RepereGare } from '@shared/train';
import { R, Tas, type V } from './foire-geo';
import { vcFlat } from './outils';

export interface OptionsRame {
  nomZone?: string;
  o?: RepereGare;
  xVoie?: number;
  y0?: number;
  zPlancher?: number;
  zToit?: number;
  zRail?: number;
  portesY?: readonly number[];
}

export interface RameDecors {
  mailles: THREE.Mesh[];
  mobiles: THREE.Mesh[];
  /** Caisse + intérieur + bogies + cabine. */
  caisse: THREE.Mesh;
  /** Trois vantaux sud des doubles portes coulissantes côté quai. */
  vantauxSud: THREE.Mesh;
  /** Trois vantaux nord des doubles portes coulissantes côté quai. */
  vantauxNord: THREE.Mesh;
  /** Voyants lumineux au-dessus des portes (vert ouvert, orange/rouge fermeture). */
  voyants: THREE.Mesh;
  /** Matériau cloné des voyants (même programme shader, couleur animée). */
  matVoyants: THREE.MeshBasicMaterial;
}

const CAISSE_BLANC = 0xecedf0;
const BANDE_AZUR = 0x2076bc;
const BAS_CAISSE = 0x2a2d32;
const TOIT_GRIS = 0xa4aab2;
const SOL_INT = 0x5c636d;
const SOL_ALLEE = 0x4b525c;
const JAUNE_SEUIL = 0xe8c434;
const PAROI_INT = 0xe6e8ec;
const PLAFOND = 0xf4f5f7;
const LED_CLAIR = 0xfff8e6;
const SIEGE_BLEU = 0x1e5c8e;
const SIEGE_ACCENT = 0x2884b8;
const SIEGE_CADRE = 0x2d323a;
const INOX = 0xd2d8de;
const SOUFFLET = 0x2c2f36;
const CABINE_PUPITRE = 0x262b33;
const VITRE_TEINTE = 0x3b4e60;
const PORTE_GRIS = 0xc6cdd6;
const GIROUETTE_AMBRE = 0xfcce4e;
const PHARE_BLANC = 0xfff8e0;
const FEU_ROUGE = 0xe03430;

const UZ: V = [0, 1, 0];
const mul = (v: V, k: number): V => [v[0] * k, v[1] * k, v[2] * k];

/** Construit la géométrie complète de la rame visitable (caisse + intérieur + vantaux + voyants) dans la gare demandée. */
export function* monterRame(opt?: OptionsRame): Generator<void, RameDecors, void> {
  const nomZone = opt?.nomZone ?? 'lazare';
  const o = opt?.o ?? LAZARE_O;
  const xVoie = opt?.xVoie ?? RAME_V2.xVoie;
  const y0 = opt?.y0 ?? RAME_V2.y0;
  const zPlancher = opt?.zPlancher ?? RAME_V2.zPlancher;
  const zToit = opt?.zToit ?? RAME_V2.zToit;
  const zRail = opt?.zRail ?? RAME_V2.zRail;
  const portesY = opt?.portesY ?? PORTES_Y;
  const { longueur, hw, epParoi, voitures, soufflet, porteDemi } = RAME_V2;

  const UX: V = [o.ca, 0, -o.sa];
  const UY: V = [-o.sa, 0, -o.ca];
  const pt = (lx: number, ly: number, z: number): V => R(o.x + lx * o.ca - ly * o.sa, o.y + lx * o.sa + ly * o.ca, z);
  const blocLocal = (t: Tas, x0: number, yA: number, x1: number, yB: number, z0: number, z1: number, hex: number, dessous = true): void => {
    if (x1 - x0 <= 0.002 || yB - yA <= 0.002 || z1 - z0 <= 0.002) return;
    const c = pt((x0 + x1) / 2, (yA + yB) / 2, (z0 + z1) / 2);
    t.boite(c, mul(UX, (x1 - x0) / 2), mul(UZ, (z1 - z0) / 2), mul(UY, (yB - yA) / 2), hex, dessous);
  };
  const barreV = (t: Tas, lx: number, ly: number, z0: number, z1: number, r = 0.025, hex = INOX): void => {
    t.tube(pt(lx, ly, z0), pt(lx, ly, z1), r, hex, 6);
  };
  const barreH = (t: Tas, x0: number, yA: number, z0: number, x1: number, yB: number, z1: number, r = 0.022, hex = INOX): void => {
    t.tube(pt(x0, yA, z0), pt(x1, yB, z1), r, hex, 5);
  };

  const y1 = y0 + longueur;
  const xO = xVoie - hw;
  const xE = xVoie + hw;
  const xOi = xO + epParoi;
  const xEi = xE - epParoi;
  const lVoit = (longueur - soufflet * (voitures - 1)) / voitures;
  const zBande0 = zPlancher + 0.68;
  const zBande1 = zPlancher + 1.12;
  const zBaie0 = zPlancher + 1.16;
  const zBaie1 = zPlancher + 2.24;
  const zPorteH = zPlancher + 2.28;
  const zPlafond = zToit - 0.14;

  const caisseTas = new Tas();

  // 1) Bogies & bas de caisse sombres sous le plancher (posés sur les rails)
  blocLocal(caisseTas, xO + 0.16, y0 + 0.4, xE - 0.16, y1 - 0.4, zRail, zPlancher - 0.02, BAS_CAISSE, false);

  // 2) Plancher continu « boa » sur les 3 voitures + bande centrale d'allée
  blocLocal(caisseTas, xO + 0.02, y0 + 0.2, xE - 0.02, y1 - 0.2, zPlancher - 0.04, zPlancher, SOL_INT, false);
  blocLocal(caisseTas, xVoie - 0.56, y0 + 1.5, xVoie + 0.56, y1 - 1.5, zPlancher, zPlancher + 0.008, SOL_ALLEE, false);

  // 3) Plafond intérieur & bandeau LED lumineux central + toit extérieur
  blocLocal(caisseTas, xO + 0.04, y0 + 0.2, xE - 0.04, y1 - 0.2, zPlafond, zToit, CAISSE_BLANC);
  blocLocal(caisseTas, xOi + 0.08, y0 + 1.4, xEi - 0.08, y1 - 1.4, zPlafond - 0.02, zPlafond, PLAFOND);
  for (let k = 0; k < voitures; k++) {
    const ya = y0 + k * (lVoit + soufflet);
    const yb = ya + lVoit;
    // Rampe LED chaude au plafond
    blocLocal(caisseTas, xVoie - 0.22, ya + 1.4, xVoie + 0.22, yb - 1.4, zPlafond - 0.05, zPlafond - 0.015, LED_CLAIR);
    // Boîtier climatisation sur le toit
    blocLocal(caisseTas, xVoie - 0.9, ya + 2.2, xVoie + 0.9, yb - 2.2, zToit, zToit + 0.30, TOIT_GRIS, false);
  }
  // Pantographe replié sur la voiture centrale
  const yPan = y0 + longueur * 0.5;
  blocLocal(caisseTas, xVoie - 0.68, yPan - 0.1, xVoie + 0.68, yPan + 0.1, zToit + 0.30, zToit + 0.88, INOX, false);

  yield;

  // 4) Parois latérales (avec vraies ouvertures pour les 3 doubles portes côté quai ET baies vitrées ouvertes)
  for (let k = 0; k < voitures; k++) {
    const ya = y0 + k * (lVoit + soufflet);
    const yb = ya + lVoit;
    const yp = portesY[k];
    const pA = yp - porteDemi;
    const pB = yp + porteDemi;

    // Seuil jaune podotactile au sol devant la porte côté quai
    blocLocal(caisseTas, xO - 0.02, pA + 0.04, xOi + 0.28, pB - 0.04, zPlancher, zPlancher + 0.012, JAUNE_SEUIL, false);
    // Linteau au-dessus de la porte côté quai
    blocLocal(caisseTas, xO, pA - 0.04, xOi, pB + 0.04, zPorteH, zToit, CAISSE_BLANC);
    // Montants encadrant la porte
    blocLocal(caisseTas, xO, pA - 0.16, xOi, pA, zPlancher, zToit, PAROI_INT);
    blocLocal(caisseTas, xO, pB, xOi, pB + 0.16, zPlancher, zToit, PAROI_INT);

    // Tronçons de paroi de chaque voiture (sud de la porte et nord de la porte)
    const segs: [number, number][] = [
      [ya + (k === 0 ? 1.35 : 0.08), pA - 0.16],
      [pB + 0.16, yb - (k === voitures - 1 ? 1.35 : 0.08)],
    ];

    for (const [sa, sb] of segs) {
      if (sb - sa < 0.4) continue;
      // Côté ouest (quai 1-2) et côté est (voie 3) : allège basse + bande azur + linteau haut + montants entre baies
      for (const [xa, xb, ext] of [[xO, xOi, -1], [xEi, xE, 1]] as const) {
        // Allège basse (du plancher au bas de la vitre)
        blocLocal(caisseTas, xa, sa, xb, sb, zPlancher, zBaie0, PAROI_INT);
        // Bande livrée azur à l'extérieur
        const bx0 = ext < 0 ? xa - 0.015 : xb - 0.005;
        const bx1 = ext < 0 ? xa + 0.005 : xb + 0.015;
        blocLocal(caisseTas, bx0, sa, bx1, sb, zBande0, zBande1, BANDE_AZUR, false);
        // Linteau haut au-dessus des fenêtres
        blocLocal(caisseTas, xa, sa, xb, sb, zBaie1, zToit, CAISSE_BLANC);
        // Poteaux de fenêtre tous les ~2,6 m (laisse de vraies baies ouvertes pour voir le quai et la gare !)
        const nBaies = Math.max(1, Math.round((sb - sa) / 2.6));
        const pas = (sb - sa) / nBaies;
        for (let b = 0; b <= nBaies; b++) {
          const py = sa + b * pas;
          blocLocal(caisseTas, xa, Math.max(sa, py - 0.13), xb, Math.min(sb, py + 0.13), zBaie0, zBaie1, CAISSE_BLANC);
        }
      }

      // Banquettes longitudinales modernes des deux côtés (assise + dossier + cadre, allée libre au centre ~1,75 m)
      const bA = sa + 0.35;
      const bB = sb - 0.35;
      if (bB - bA > 0.9) {
        // Côté ouest (face vers +x)
        blocLocal(caisseTas, xOi + 0.02, bA, xOi + 0.44, bB, zPlancher + 0.02, zPlancher + 0.42, SIEGE_CADRE);
        blocLocal(caisseTas, xOi + 0.04, bA + 0.04, xOi + 0.46, bB - 0.04, zPlancher + 0.42, zPlancher + 0.50, SIEGE_BLEU);
        blocLocal(caisseTas, xOi + 0.02, bA + 0.04, xOi + 0.14, bB - 0.04, zPlancher + 0.50, zPlancher + 1.04, SIEGE_ACCENT);
        // Côté est (face vers -x)
        blocLocal(caisseTas, xEi - 0.44, bA, xEi - 0.02, bB, zPlancher + 0.02, zPlancher + 0.42, SIEGE_CADRE);
        blocLocal(caisseTas, xEi - 0.46, bA + 0.04, xEi - 0.04, bB - 0.04, zPlancher + 0.42, zPlancher + 0.50, SIEGE_BLEU);
        blocLocal(caisseTas, xEi - 0.14, bA + 0.04, xEi - 0.02, bB - 0.04, zPlancher + 0.50, zPlancher + 1.04, SIEGE_ACCENT);
        // Main courante horizontale sous plafond au-dessus des banquettes
        barreH(caisseTas, xOi + 0.48, bA, zPlancher + 2.08, xOi + 0.48, bB, zPlancher + 2.08);
        barreH(caisseTas, xEi - 0.48, bA, zPlancher + 2.08, xEi - 0.48, bB, zPlancher + 2.08);
      }
    }

    // Paroi est au droit de la double porte (porte fermée côté voie 3)
    blocLocal(caisseTas, xEi, pA - 0.16, xE, pB + 0.16, zPlancher, zToit, PORTE_GRIS);
    blocLocal(caisseTas, xEi - 0.01, pA + 0.14, xEi + 0.02, pB - 0.14, zBaie0 + 0.08, zBaie1 - 0.06, VITRE_TEINTE);

    // Barres de maintien verticales inox dans la plateforme d'entrée (dégagées du passage central)
    barreV(caisseTas, xEi - 0.55, yp - 0.72, zPlancher, zPlafond);
    barreV(caisseTas, xEi - 0.55, yp + 0.72, zPlancher, zPlafond);

    // Écran d'information voyageurs suspendu au plafond dans la voiture
    blocLocal(caisseTas, xVoie - 0.42, yp - 0.06, xVoie + 0.42, yp + 0.06, zPlafond - 0.44, zPlafond - 0.08, CABINE_PUPITRE);
    blocLocal(caisseTas, xVoie - 0.36, yp - 0.07, xVoie + 0.36, yp + 0.07, zPlafond - 0.38, zPlafond - 0.14, 0x2474b8);

    // Soufflet d'intercirculation « boa » ouvert entre voitures (encadrement sombre, passage libre au centre)
    if (k < voitures - 1) {
      blocLocal(caisseTas, xO + 0.08, yb, xOi + 0.20, yb + soufflet, zPlancher, zToit - 0.08, SOUFFLET);
      blocLocal(caisseTas, xEi - 0.20, yb, xE - 0.08, yb + soufflet, zPlancher, zToit - 0.08, SOUFFLET);
      blocLocal(caisseTas, xO + 0.08, yb, xE - 0.08, yb + soufflet, zPlafond - 0.10, zToit - 0.08, SOUFFLET);
    }
  }

  yield;

  // 5) Cabine de conduite sud (nez vers le quai transversal, vitrée côté passagers + pupitre)
  blocLocal(caisseTas, xO, y0, xE, y0 + 0.24, zPlancher, zBaie0 + 0.04, CAISSE_BLANC);
  blocLocal(caisseTas, xO, y0, xE, y0 + 0.24, zBaie1 + 0.04, zToit, CAISSE_BLANC);
  blocLocal(caisseTas, xO, y0, xO + 0.22, y0 + 1.35, zPlancher, zToit, CAISSE_BLANC);
  blocLocal(caisseTas, xE - 0.22, y0, xE, y0 + 1.35, zPlancher, zToit, CAISSE_BLANC);
  // Pare-brise sombre, girouette ambre, phares blancs
  blocLocal(caisseTas, xO + 0.18, y0 - 0.02, xE - 0.18, y0 + 0.06, zBaie0 + 0.04, zBaie1 + 0.04, VITRE_TEINTE, false);
  blocLocal(caisseTas, xVoie - 0.88, y0 - 0.03, xVoie + 0.88, y0 + 0.02, zToit - 0.46, zToit - 0.22, GIROUETTE_AMBRE, false);
  for (const fx of [-0.98, 0.98]) {
    blocLocal(caisseTas, xVoie + fx - 0.20, y0 - 0.03, xVoie + fx + 0.20, y0 + 0.02, zPlancher + 0.34, zPlancher + 0.56, PHARE_BLANC, false);
  }
  // Cloison cabine vitrée + pupitre conducteur + écran vert
  blocLocal(caisseTas, xOi, y0 + 1.24, xEi, y0 + 1.36, zPlancher, zPlancher + 1.05, CABINE_PUPITRE);
  blocLocal(caisseTas, xOi + 0.2, y0 + 0.32, xEi - 0.2, y0 + 0.96, zPlancher + 0.72, zPlancher + 0.98, CABINE_PUPITRE);
  blocLocal(caisseTas, xVoie - 0.26, y0 + 0.42, xVoie + 0.26, y0 + 0.62, zPlancher + 0.98, zPlancher + 1.18, 0x38d888);

  // 6) Cloison nord (bout de rame vers les voies + feux rouges)
  blocLocal(caisseTas, xO, y1 - 1.35, xE, y1, zPlancher, zToit, CAISSE_BLANC);
  blocLocal(caisseTas, xO + 0.18, y1 - 0.04, xE - 0.18, y1 + 0.02, zBaie0 + 0.04, zBaie1 + 0.04, VITRE_TEINTE, false);
  for (const fx of [-0.98, 0.98]) {
    blocLocal(caisseTas, xVoie + fx - 0.18, y1 - 0.02, xVoie + fx + 0.18, y1 + 0.03, zPlancher + 0.36, zPlancher + 0.54, FEU_ROUGE, false);
  }

  // 7) Vantaux coulissants des 3 doubles portes côté quai (2 maillages mobiles : sud et nord)
  const sudTas = new Tas();
  const nordTas = new Tas();
  for (const yp of portesY) {
    // Vantail sud : [yp - porteDemi .. yp - 0.02]
    blocLocal(sudTas, xO - 0.03, yp - porteDemi + 0.01, xO + 0.06, yp - 0.02, zPlancher + 0.04, zPorteH - 0.02, PORTE_GRIS);
    blocLocal(sudTas, xO - 0.04, yp - porteDemi + 0.02, xO - 0.025, yp - 0.03, zBande0, zBande1, BANDE_AZUR, false);
    blocLocal(sudTas, xO - 0.04, yp - porteDemi + 0.16, xO + 0.07, yp - 0.14, zBaie0 + 0.06, zBaie1 - 0.08, VITRE_TEINTE);
    // Vantail nord : [yp + 0.02 .. yp + porteDemi]
    blocLocal(nordTas, xO - 0.03, yp + 0.02, xO + 0.06, yp + porteDemi - 0.01, zPlancher + 0.04, zPorteH - 0.02, PORTE_GRIS);
    blocLocal(nordTas, xO - 0.04, yp + 0.03, xO - 0.025, yp + porteDemi - 0.02, zBande0, zBande1, BANDE_AZUR, false);
    blocLocal(nordTas, xO - 0.04, yp + 0.14, xO + 0.07, yp + porteDemi - 0.16, zBaie0 + 0.06, zBaie1 - 0.08, VITRE_TEINTE);
  }

  // 8) Voyants lumineux au-dessus des 3 portes (côté extérieur quai + côté intérieur)
  const voyTas = new Tas();
  for (const yp of portesY) {
    blocLocal(voyTas, xO - 0.04, yp - 0.18, xOi + 0.03, yp + 0.18, zPorteH + 0.06, zPorteH + 0.18, 0xffffff, false);
  }

  const matVoyants = new THREE.MeshBasicMaterial({ color: 0x3ee880, vertexColors: true, fog: false });
  matVoyants.name = 'train-voyants';
  matVoyants.userData.devant = false;
  const caisse = new THREE.Mesh(caisseTas.geo(), vcFlat);
  const vantauxSud = new THREE.Mesh(sudTas.geo(), vcFlat);
  const vantauxNord = new THREE.Mesh(nordTas.geo(), vcFlat);
  const voyants = new THREE.Mesh(voyTas.geo(), matVoyants);

  caisse.name = `zone-${nomZone}-train-caisse`;
  vantauxSud.name = `zone-${nomZone}-train-portes-sud`;
  vantauxNord.name = `zone-${nomZone}-train-portes-nord`;
  voyants.name = `zone-${nomZone}-train-voyants`;

  for (const o of [caisse, vantauxSud, vantauxNord, voyants]) {
    o.matrixAutoUpdate = false;
    o.visible = false;
    o.userData.mobile = true;
    o.frustumCulled = false;
  }

  return {
    mailles: [caisse, vantauxSud, vantauxNord, voyants],
    mobiles: [caisse, vantauxSud, vantauxNord, voyants],
    caisse,
    vantauxSud,
    vantauxNord,
    voyants,
    matVoyants,
  };
}
