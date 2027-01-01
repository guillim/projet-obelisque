// T1440 : le guide du Grand Prix dans la page (route et règles : jeu/guide-plan.ts), lancé par l'offre des premiers pas (jeu/debut.ts),
// qui lui prête sa boîte. La ligne porte un cap (où partir quand les chevrons sont dans le dos) ; des chevrons orange sur la chaussée, un seul maillage (un appel de rendu), créé quand on accepte et rendu à la
// fin : exception à la règle « rien ne naît en jeu », pour un guide que presque personne ne revoit. Rien n'est alloué par pas.
import * as THREE from 'three';
import { COURSE, TOUTES_CABINES } from '@shared/passage';
import { groundAt } from '@shared/world';
import { ZONES, zoneOuverte } from '@shared/zones';
import { net } from '../net';
import { CHEVRONS, creerGuide, routeNeuve, tracer, type LigneGuide, type VuGuide } from './guide-plan';
import { t } from './langue';
import { camera, cars, DT, scene, walker } from './monde';
import { driving, mode } from './voiture';
import { attenteZones } from './zones';
import { etatZone } from '../zones/zones';
import { monde } from './passage';

const C = TOUTES_CABINES[COURSE], LIEU = ZONES.findIndex(z => z.nom === C.hote!.lieu);
/** La cabine du Grand Prix peut-elle être atteinte ? Lieu ouvert, ou que rien n'empêche de charger (serveur, finesse, `?zones=0`, panne). */
export function grandPrixOuvert(): boolean {
  if (LIEU < 0) return false;
  if (zoneOuverte(ZONES[LIEU].nom)) return true;
  return attenteZones() === '' && (!net.online || net.niveauZones >= (ZONES[LIEU].proto ?? 0)) && etatZone(LIEU) !== 'echec';
}

/** Demi-longueur et demi-largeur d'un chevron, épaisseur de sa branche (m), hauteur sur le sol. */
const L = 1.4, W = 1.7, E = 1.4, HAUT = 0.07;
// pointe, aile gauche, aile droite : devant puis derrière (le long du sens, puis en travers)
const FORME = [[L, 0], [-L + E, W], [-L + E, -W], [L - E, 0], [-L, W], [-L, -W]];
const FACES = [0, 1, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2];

export function chevrons() {
  const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(CHEVRONS * FORME.length * 3), 3);
  geo.setAttribute('position', pos);
  geo.setIndex(Array.from({ length: CHEVRONS }, (_, i) => FACES.map(k => i * FORME.length + k)).flat());
  const mat = new THREE.MeshBasicMaterial({ color: 0xffa62b, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'guide-chevrons'; mesh.frustumCulled = false; scene.add(mesh);
  return { geo, pos, mat, mesh };
}

export function lancerGuide(boite: HTMLElement, bouton: HTMLElement, fin: () => void) {
  const etat = creerGuide(), route = routeNeuve(), dessin = chevrons(), texte = boite.querySelector('span')!;
  const vu: VuGuide = { dt: DT, auVolant: false, occupe: false, peut: true, entre: false, sansFleche: false };
  // `pose` : les chevrons déjà écrits ; `dite` et `metres` : le texte déjà écrit
  const pose = new Float32Array(CHEVRONS * 4);
  let posees = -1, dite: LigneGuide | null = null, metres = -1, tour = 0, cap = NaN;
  const fleche = document.createElement('i');
  fleche.id = 'debutCap'; fleche.textContent = '▲'; fleche.setAttribute('aria-hidden', 'true'); boite.prepend(fleche);

  // le cap vers le prochain chevron, vu de la caméra, par crans de 15°
  const tourner = (x: number, y: number): void => {
    const e = camera.matrixWorld.elements, porte = route.n === 0;
    const a = Math.atan2(e[10], -e[8]) - Math.atan2((porte ? C.y : route.fleches[1]) - y, (porte ? C.x : route.fleches[0]) - x);
    const cran = (Math.round(a * 12 / Math.PI) + 24) % 24;
    if (cran !== cap) { cap = cran; fleche.style.transform = `rotate(${cran * 15}deg)`; }
  };

  const ecrire = (): void => {
    let pareil = route.n === posees;
    for (let i = 0; pareil && i < route.n * 4; i++) pareil = Math.abs(route.fleches[i] - pose[i]) < 0.05;
    if (pareil) return;
    posees = route.n; pose.set(route.fleches);
    const a = dessin.pos.array as Float32Array;
    for (let i = 0; i < route.n; i++) {
      const x = pose[i * 4], y = pose[i * 4 + 1], cx = pose[i * 4 + 2], cy = pose[i * 4 + 3], h = groundAt(x, y) + HAUT;
      for (let k = 0; k < FORME.length; k++) {
        const [u, v] = FORME[k], j = (i * FORME.length + k) * 3;
        a[j] = x + cx * u - cy * v; a[j + 1] = h; a[j + 2] = -(y + cy * u + cx * v);
      }
    }
    dessin.geo.setDrawRange(0, route.n * FACES.length);
    dessin.pos.needsUpdate = true;
  };
  const finir = (): void => {
    scene.remove(dessin.mesh); dessin.geo.dispose(); dessin.mat.dispose();
    boite.classList.remove('on'); boite.remove(); fin();
  };
  bouton.textContent = t('guideArreter');

  return {
    arreter(): void { etat.arreter(); finir(); },
    /** Un pas de jeu ; `occupe` : autre chose tient l'écran. */
    pas(occupe: boolean): void {
      const auVolant = mode === 'car', x = auVolant ? cars[driving].s.x : walker.x, y = auVolant ? cars[driving].s.y : walker.y;
      vu.auVolant = auVolant; vu.occupe = occupe;
      vu.entre = monde !== 'jour';
      // la route est retracée quatre fois par seconde
      if (!occupe && tour-- <= 0) { tour = 15; tracer(x, y, route); ecrire(); vu.peut = grandPrixOuvert(); tourner(x, y); }
      vu.sansFleche = route.n === 0;
      const l = etat.pas(vu, route.reste);
      if (etat.fini) { finir(); return; }
      dessin.mesh.visible = l !== null && l !== 'indispo' && route.n > 0;
      boite.classList.toggle('on', l !== null);
      if (l === null) return;
      const m = l === 'route' || l === 'loin' ? Math.round(route.reste / 10) * 10 : 0;
      if (l === dite && m === metres) return;
      dite = l; metres = m;
      texte.textContent = l === 'route' ? t('guideRoute', { m }) : l === 'loin' ? t('guideLoin', { m }) : l === 'gare' ? t('guideGare', { bouton: t('entrer') })
        : l === 'porte' ? t('guidePorte', { bouton: t('entrer') }) : t('guideIndispo');
    },
  };
}
