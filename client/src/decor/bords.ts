// Bords ouest et est : chevaux de Marly, chaussée de l'avenue, grilles du jardin, mur des Tuileries.
import { fenetrer } from './fenetre';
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
/** T256 : la boîte sans sa face tournée vers l'est (le jardin des Tuileries, où le joueur ne va pas) ni son dessous, posé sur
 *  le sol ou sur une autre boîte ; `dessous` : le garder (la saillie du chaperon, qu'on voit d'en bas) ; `ouest` : ôter aussi
 *  la face ouest (noyée dans une boîte voisine). */
export function sansDos(g: THREE.BufferGeometry, dessous = false, ouest = false): THREE.BufferGeometry {
  const n = g.attributes.normal, ix = g.index!, garde: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), nx = n.getX(a), ny = n.getY(a);
    if (nx < 0.5 && (dessous || ny > -0.5) && !(ouest && nx < -0.5)) garde.push(a, ix.getX(i + 1), ix.getX(i + 2)); }
  g.setIndex(garde); return g;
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
    const poser = (im: THREE.InstancedMesh, morceaux: THREE.BufferGeometry[]) => { im.geometry = paire(groupe(morceaux), [...ms], [...pendant]); im.computeBoundingSphere(); if (im === pres) fenetrer(im); };   // T391
    let gros: THREE.BufferGeometry;
    d.differe.push(() => { gros = morceau(fig(), 'gros'); }, () => { poser(pres, [gros, morceau(fig(), 'fin')]); }, () => { poser(loin, [morceau(fig(), 'loin')]); nu.dispose(); });
    d.lods.push((px, py) => { const dx = px - c.x, dy = py + c.z; pres.visible = proche(pres.visible, Math.sqrt(dx * dx + dy * dy)); loin.visible = !pres.visible; });
  }
  // T146 : dans le plan du sol (0), comme la chaussée de la place qu'elle prolonge (2 cm plus haut, les roues du trafic y entraient)
  d.fondre('aplats', add(new THREE.PlaneGeometry(600, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), -WORLD.halfW - 300, 0, 0));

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
  // T256 : une seule face, tournée vers la place. Dos à la grille, la caméra est dans le jardin : barreaux et fers de lance
  // barraient tout l'écran devant le joueur. Vue de derrière, la grille n'est plus tracée ; elle revient par la tranche quand
  // la caméra repasse son plan (rien ne saute), son ombre reste au sol.
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4 });
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 0.53);
  for (const sz of [-1, 1]) d.fondre('grille-ouest', add(grilleGeo(sideL), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2));
  // mur de soutènement des Tuileries : coulures grises sous le chaperon, pied verdi (T16 D-5) ; T111 : appareil déréglé (B199)
  // T159 : une boîte nue de 4,4 m à joints marqués se lisait comme un mur de parpaings. Socle, pilastres peu saillants tous les
  // 12 m environ, chaperon plus épais et plus saillant avec la ligne d'ombre qu'il porte sur le mur (cuite pour le soleil de
  // `soleil.ts`, comme les ombres des façades), joints adoucis. Tout reste dans ce maillage ; la verdure qui retombe du haut de la
  // terrasse est faite d'images d'arbres (T232, `verdure.ts`).
  const { chaperon: ch, pilastre: pi, socle: so, haut: H } = MUR_TUILERIES, hb = H - ombreChaperon(), pas = sideL / Math.round(sideL / pi.pas);
  const pierre = 0xc4c3bc, sombre = ombrer(pierre, ombreMur(NL_MUR, PIERRE_SOLEIL_JOUR));
  // T232 : l'ombre de chaque touffe de verdure, cuite dans les couleurs d'une plaque à 3 cm de la face (`verdure.ts`)
  const plaques = plaquesOmbre(hb), nPlaques = plaques.reduce((q, g) => q + g.index!.count, 0);
  // T256 : aucune face tournée vers le jardin, aucun dessous sauf celui de la saillie du chaperon (`sansDos`). Dos au mur, la
  // caméra est derrière lui : sa face est emplissait l'écran, puis le dessous du chaperon le barrait. Les faces qui restent lui
  // tournent alors le dos et ne sont pas tracées : le mur ne cache plus le joueur, et revient par la tranche quand la caméra
  // repasse devant. Le joueur ne va pas derrière le mur. Le chaperon est en deux boîtes : sa saillie, et le reste sans dessous.
  const mur = colored([...[-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[sansDos(box(1.6, hb, sideL, 0.8, hb / 2, sz * sideZ)), pierre], [sansDos(box(1.6, H - hb, sideL, 0.8, (H + hb) / 2, sz * sideZ)), sombre],
    [sansDos(box(ch.saillie, ch.ep, sideL, -ch.saillie / 2, H + ch.ep / 2, sz * sideZ), true), 0xb8b7b0], [sansDos(box(1.75, ch.ep, sideL, 0.875, H + ch.ep / 2, sz * sideZ), false, true), 0xb8b7b0], [sansDos(box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ)), 0xd0cfc8],
    [sansDos(box(so.saillie + 0.1, so.h, sideL, (0.1 - so.saillie) / 2, so.h / 2, sz * sideZ)), 0xbcbbb4],
    ...Array.from({ length: Math.round(sideL / pi.pas) - 1 }, (_, k): [THREE.BufferGeometry, number] => [sansDos(box(pi.saillie + 0.1, H, pi.l, (0.1 - pi.saillie) / 2, H / 2, sz * (EDGE.gateHalf + (k + 1) * pas))), 0xcdccc5]),
    [sansDos(box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2))), 0xcccbc4]]), ...plaques.map((g): [THREE.BufferGeometry, number] => [g, pierre])]);
  ombrerPlaques(mur, nPlaques, pierre, sombre);
  // T256 : ce qui dépasse encore vu de derrière (flancs des pilastres et des piles de la grille, saillie du chaperon) est
  // ramené dans le plan de la face à mesure que la caméra s'enfonce dans le mur (`aplatiMur`), où tout lui tourne le dos. Dans
  // le vertex shader du mur seul : aucun pixel de plus, aucun rejet, aucun programme de plus.
  const murMat = grimeMaterial({ vertexColors: true, flatShading: true }, [H], 0.5, 'mur', 0.3, MUR_TUILERIES.joints, true), avant = murMat.onBeforeCompile, cle = murMat.customProgramCacheKey;
  murMat.onBeforeCompile = (sh, r) => { avant.call(murMat, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + APLATI_VERT); };
  murMat.customProgramCacheKey = () => cle.call(murMat) + '|aplati';
  add(setSoot(mur, 0.3, 2), murMat, MUR_FACE, 0, 0).name = 'd5-mur';
}

/** Mur des Tuileries (T159) : hauteur du mur sous le chaperon ; chaperon (épaisseur, saillie devant le mur) ; pilastres (pas visé,
 *  largeur, saillie) ; socle ; force des joints de l'appareil (0,55 jusque-là : un quadrillage de parpaings). */
export const MUR_TUILERIES = { haut: 4.325, chaperon: { ep: 0.45, saillie: 0.38 }, pilastre: { pas: 12, l: 1.4, saillie: 0.3 }, socle: { h: 0.7, saillie: 0.12 }, joints: '0.34', aplati: { prof: 1.2, haut: [1.5, 4] } };
/** T256 — abscisse de la face du mur côté place (l'origine de son maillage). */
export const MUR_FACE = WORLD.halfW + 0.3;
/** T256 — part (0 à 1) dont le mur est ramené dans le plan de sa face : 0 tant que la caméra est devant la face, 1 quand elle
 *  est `aplati.prof` m derrière ; rien vu de haut (ballon), fondu entre `aplati.haut[0]` et `[1]` m au-dessus du mur. */
export function aplatiMur(camX: number, camY: number): number {
  const l = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { prof, haut } = MUR_TUILERIES.aplati;
  return l(0, prof, camX - MUR_FACE) * (1 - l(MUR_TUILERIES.haut + haut[0], MUR_TUILERIES.haut + haut[1], camY));
}
/** Le même calcul dans le vertex shader du mur (son maillage n'est ni tourné ni mis à l'échelle : x local 0 = la face). */
export const APLATI_VERT = `
	transformed.x *= 1.0 - smoothstep( 0.0, ${MUR_TUILERIES.aplati.prof.toFixed(3)}, cameraPosition.x - ${MUR_FACE.toFixed(3)} ) * ( 1.0 - smoothstep( ${(MUR_TUILERIES.haut + MUR_TUILERIES.aplati.haut[0]).toFixed(3)}, ${(MUR_TUILERIES.haut + MUR_TUILERIES.aplati.haut[1]).toFixed(3)}, cameraPosition.y ) );`;
/** Cosinus entre la normale du mur (il regarde l'ouest) et le soleil. */
export const NL_MUR = SH.dx / Math.hypot(SH.dx, SH.dy) * Math.cos(Math.atan(1 / SH.k));
/** Hauteur de l'ombre que le chaperon porte sur le mur : sa saillie d devant un mur tourné vers l'ouest tombe de d / (k · dx). */
export function ombreChaperon(): number { return MUR_TUILERIES.chaperon.saillie / (SH.k * SH.dx); }
