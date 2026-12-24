// Bords ouest et est : chevaux de Marly, chaussée de l'avenue, grilles du jardin, mur des Tuileries.
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { OSM_HORSES } from '@shared/map-data';
import { box, canvasTex, colored, lam, T, vcSmoothP } from './outils';
import { aile, groupe, marly, morceau, paire, proche } from './chevaux';
import { ombreMur, PIERRE_SOLEIL_JOUR, SH } from '../soleil';
import { ombrer } from '../facades';
import { grimeMaterial, setSoot } from '../saison';
import { ombrerPlaques, plaquesOmbre } from './verdure';
import type { Decor } from './contexte';

/** T250 — grille du jardin : hauteur, part du haut (fer de lance et bague) et lignes de la texture qui lui reviennent. */
export const GRILLE = { haut: 3.4, tete: 0.5, rangs: 80, lignes: 128 } as const;
/** Le plan de la grille, en deux bandes : la tête lit les `rangs` lignes du haut de la texture, les barreaux le reste. */
export function grilleGeo(l: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(l, GRILLE.haut, 1, 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 2; i < 4; i++) { p.setY(i, GRILLE.haut / 2 - GRILLE.tete); uv.setY(i, 1 - GRILLE.rangs / GRILLE.lignes); }
  return g;
}
/** Ouest et est : chevaux, avenue, grilles du jardin, mur des Tuileries. */
export function bords(d: Decor): void {
  const { add, inst } = d;
  // --- Ouest et est : chevaux cabrés sur piédestaux ; chaussée de l'avenue (son décor et l'arc au bout : lointain.ts) ---
  // T210, T230 : groupes sculptés (`chevaux.ts`) sur le piédestal de toujours. Un maillage par paire, les deux groupes en
  // pendants (l'un est le miroir de l'autre, l'avant du cheval vers l'extérieur de la paire), et un second pour le niveau
  // lointain : un seul des deux est dessiné, selon la distance du joueur au milieu de la paire. Le piédestal seul d'abord ;
  // les figures sont maillées dans les travaux différés, avant le préchauffage, un morceau par tâche.
  const un = [new THREE.Matrix4()];
  for (const [nom, fig, ms, pendant] of [['marly', marly, OSM_HORSES.map(([x, y]) => T(x - 1.2, 0, -y, Math.PI / 2)), [false, true]], ['ailes', aile, OSM_HORSES.map(([x, y]) => T(-x + 1.2, 0, -y, -Math.PI / 2)), [true, false]]] as const) {
    const nu = paire(groupe(), [...ms], [...pendant]), pres = inst(nu, vcSmoothP, un), loin = inst(nu, vcSmoothP, un), p = new THREE.Vector3(), c = new THREE.Vector3();
    for (const m of ms) c.add(p.setFromMatrixPosition(m).multiplyScalar(1 / ms.length));
    pres.name = 't230-' + nom; loin.name = 't230-' + nom + '-loin'; loin.visible = false;
    const poser = (im: THREE.InstancedMesh, morceaux: THREE.BufferGeometry[]) => { im.geometry = paire(groupe(morceaux), [...ms], [...pendant]); im.computeBoundingSphere(); };
    let gros: THREE.BufferGeometry;
    d.differe.push(() => { gros = morceau(fig(), 'gros'); }, () => { poser(pres, [gros, morceau(fig(), 'fin')]); }, () => { poser(loin, [morceau(fig(), 'loin')]); nu.dispose(); });
    d.lods.push((px, py) => { const dx = px - c.x, dy = py + c.z; pres.visible = proche(pres.visible, Math.sqrt(dx * dx + dy * dy)); loin.visible = !pres.visible; });
  }
  // T146 : dans le plan du sol (0), comme la chaussée de la place qu'elle prolonge (2 cm plus haut, les roues du trafic y entraient)
  add(new THREE.PlaneGeometry(600, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), -WORLD.halfW - 300, 0, 0);

  // --- Grilles du jardin, à l'est et à l'ouest ---
  // T250 : les pointes étaient de gros cônes jaune mat (15 cm de large, 32 cm de haut, 2,6 cm par texel). Même texture de
  // 64 × 128, autrement employée : deux barreaux par répétition (8 mm par texel en largeur) et les `GRILLE.rangs` lignes du haut
  // pour les `GRILLE.tete` m du haut de la grille (6 mm par texel : fer de lance, bague), le reste étiré sur les barreaux, qui
  // ne varient pas en hauteur. Fer de lance élancé (6 cm × 21 cm), doré à deux pans (un au soleil, un à l'ombre) avec un filet
  // clair sur l'arête : le métal est peint, le matériau n'est pas éclairé. Deux triangles de plus par côté.
  const fence = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const R = GRILLE.rangs;
    for (let i = 0; i < 2; i++) { const x = i * 32 + 16;
      g.fillStyle = '#1f2a26'; g.fillRect(x - 2, 44, 4, h - 44);
      const lame = (sg: number) => { g.beginPath(); g.moveTo(x, 2); g.bezierCurveTo(x + sg * 1.2, 10, x + sg * 4.6, 20, x + sg * 3.4, 27); g.bezierCurveTo(x + sg * 2.6, 32, x + sg * 1.4, 35, x + sg * 1.3, 38); g.lineTo(x, 38); g.closePath(); g.fill(); };
      g.fillStyle = '#f8d977'; lame(-1); g.fillStyle = '#b98a2a'; lame(1);
      g.fillStyle = '#fff3c4'; g.fillRect(x - 0.7, 7, 0.9, 26);
      g.fillStyle = '#d6a636'; g.beginPath(); g.ellipse(x, 41.5, 2.7, 2.8, 0, 0, 6.2832); g.fill(); }
    g.fillStyle = '#1f2a26'; g.fillRect(0, R + 4, w, 2); g.fillRect(0, h - 5, w, 2); });
  fence.wrapS = THREE.RepeatWrapping;
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 0.53);
  for (const sz of [-1, 1]) add(grilleGeo(sideL), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2);
  // mur de soutènement des Tuileries : coulures grises sous le chaperon, pied verdi (T16 D-5) ; T111 : appareil déréglé (B199)
  // T159 : une boîte nue de 4,4 m à joints marqués se lisait comme un mur de parpaings. Socle, pilastres peu saillants tous les
  // 12 m environ, chaperon plus épais et plus saillant avec la ligne d'ombre qu'il porte sur le mur (cuite pour le soleil de
  // `soleil.ts`, comme les ombres des façades), joints adoucis. Tout reste dans ce maillage ; la verdure qui retombe du haut de la
  // terrasse est faite d'images d'arbres (T232, `verdure.ts`).
  const { chaperon: ch, pilastre: pi, socle: so, haut: H } = MUR_TUILERIES, hb = H - ombreChaperon(), pas = sideL / Math.round(sideL / pi.pas);
  const pierre = 0xc4c3bc, sombre = ombrer(pierre, ombreMur(NL_MUR, PIERRE_SOLEIL_JOUR));
  // T232 : l'ombre de chaque touffe de verdure, cuite dans les couleurs d'une plaque à 3 cm de la face (`verdure.ts`)
  const plaques = plaquesOmbre(hb), nPlaques = plaques.reduce((q, g) => q + g.index!.count, 0);
  const mur = colored([...[-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, hb, sideL, 0.8, hb / 2, sz * sideZ), pierre], [box(1.6, H - hb, sideL, 0.8, (H + hb) / 2, sz * sideZ), sombre],
    [box(1.6 + ch.saillie + 0.15, ch.ep, sideL, 0.8 + (0.15 - ch.saillie) / 2, H + ch.ep / 2, sz * sideZ), 0xb8b7b0], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xd0cfc8],
    [box(so.saillie + 0.1, so.h, sideL, (0.1 - so.saillie) / 2, so.h / 2, sz * sideZ), 0xbcbbb4],
    ...Array.from({ length: Math.round(sideL / pi.pas) - 1 }, (_, k): [THREE.BufferGeometry, number] => [box(pi.saillie + 0.1, H, pi.l, (0.1 - pi.saillie) / 2, H / 2, sz * (EDGE.gateHalf + (k + 1) * pas)), 0xcdccc5]),
    [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xcccbc4]]), ...plaques.map((g): [THREE.BufferGeometry, number] => [g, pierre])]);
  ombrerPlaques(mur, nPlaques, pierre, sombre);
  add(setSoot(mur, 0.3, 2), grimeMaterial({ vertexColors: true, flatShading: true }, [H], 0.5, 'mur', 0.3, MUR_TUILERIES.joints, true), WORLD.halfW + 0.3, 0, 0).name = 'd5-mur';
}

/** Mur des Tuileries (T159) : hauteur du mur sous le chaperon ; chaperon (épaisseur, saillie devant le mur) ; pilastres (pas visé,
 *  largeur, saillie) ; socle ; force des joints de l'appareil (0,55 jusque-là : un quadrillage de parpaings). */
export const MUR_TUILERIES = { haut: 4.325, chaperon: { ep: 0.45, saillie: 0.38 }, pilastre: { pas: 12, l: 1.4, saillie: 0.3 }, socle: { h: 0.7, saillie: 0.12 }, joints: '0.34' };
/** Cosinus entre la normale du mur (il regarde l'ouest) et le soleil. */
export const NL_MUR = SH.dx / Math.hypot(SH.dx, SH.dy) * Math.cos(Math.atan(1 / SH.k));
/** Hauteur de l'ombre que le chaperon porte sur le mur : sa saillie d devant un mur tourné vers l'ouest tombe de d / (k · dx). */
export function ombreChaperon(): number { return MUR_TUILERIES.chaperon.saillie / (SH.k * SH.dx); }
