// Ce qu'on voit des policiers de la Butte (T1252) : casquette, POLICE au dos, « ? » et « ! », menottes, carton d'amende et
// fondu. Cinq maillages instanciés d'une même matière, faits au premier démarrage, cachés sinon. Aucun insigne, aucune arme.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { box, colored, cyl } from '../decor/outils';
import { B } from '../personnages/squelette';
import type { Habit } from '../personnages/caracteres/allure';
import { camera, people, scene, SLOT_ME, SLOT_PED } from './monde';
import { t, type Cle } from './langue';
import type { Chasse } from './police-chasse';

/** Tenue sombre générique, sur un même corps pour que casquette et dos tombent juste. */
export const HABIT: Habit = { corps: 0, profil: 0, coiffure: 0, haut: [0.012, 0.018, 0.04], bas: [0.006, 0.007, 0.012], motif: 0 };
const NUIT = 0x101828, BLANC = 0xf2f2ee, JAUNE = 0xffd21f, METAL = 0xc9ced6;

// Lettres de 3 points sur 5, lignes de haut en bas
const LETTRES = ['111101111100100', '111101101101111', '100100100100111', '111010010010111', '111100100100111', '111100111100111'];
/** Plaque sombre et « POLICE » en blanc, lisible de derrière (l'avant du corps est +x, la droite de qui le suit est +z). */
function dos(): THREE.BufferGeometry {
  const P = 0.0125, parts: [THREE.BufferGeometry, number][] = [[box(0.012, 7 * P, 25 * P), NUIT]];
  LETTRES.forEach((l, n) => { for (let j = 0; j < 15; j++) if (l[j] === '1') parts.push([box(0.006, P, P, -0.008, (2 - (j / 3 | 0)) * P, (n * 4 + j % 3 - 11) * P), BLANC]); });
  return colored(parts);
}
const casquette = () => colored([[cyl(0.098, 0.112, 0.07, 12), NUIT], [box(0.09, 0.012, 0.13, 0.13, -0.03), NUIT], [cyl(0.113, 0.113, 0.018, 12, 0, -0.026), BLANC]]);
const question = () => colored([
  [box(0.2, 0.06, 0.04, 0, 0.42), JAUNE], [box(0.06, 0.1, 0.04, -0.09, 0.36), JAUNE], [box(0.06, 0.16, 0.04, 0.09, 0.32), JAUNE],
  [box(0.11, 0.06, 0.04, 0.04, 0.23), JAUNE], [box(0.06, 0.09, 0.04, 0, 0.17), JAUNE], [box(0.07, 0.07, 0.04, 0, 0.04), JAUNE]]);
const exclamation = () => colored([[box(0.09, 0.28, 0.04, 0, 0.31), JAUNE], [box(0.09, 0.08, 0.04, 0, 0.05), JAUNE]]);

interface Habits { dos: THREE.InstancedMesh; kepi: THREE.InstancedMesh; q: THREE.InstancedMesh; e: THREE.InstancedMesh; anneaux: THREE.InstancedMesh; tous: THREE.InstancedMesh[] }
let h: Habits | null = null;
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), repos = new THREE.Vector3(), axe = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1),
  quat = new THREE.Quaternion(), HAUT = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), RIEN = new THREE.Matrix4().makeScale(0, 0, 0);

function creer(): Habits {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const faire = (g: THREE.BufferGeometry, n: number, nom: string) => { const m = new THREE.InstancedMesh(g, mat, n); m.name = nom; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
  const d = faire(dos(), 5, 'police-dos'), k = faire(casquette(), 5, 'police-casquette'), q = faire(question(), 5, 'police-soupcon'), e = faire(exclamation(), 5, 'police-alerte');
  const an = faire(colored([[new THREE.TorusGeometry(0.042, 0.011, 6, 14), METAL]]), 2, 'police-menottes');
  return { dos: d, kepi: k, q, e, anneaux: an, tous: [d, k, q, e, an] };
}

/** Morceau posé sur l'os `os` de la personne `slot`, décalé (x, y, z) de sa place au repos. */
function surOs(m: THREE.InstancedMesh, n: number, slot: number, os: number, x: number, y: number, z: number): void {
  if (people.os(slot, os, M, repos)) m.setMatrixAt(n, M.multiply(N.makeTranslation(repos.x + x, repos.y + y, repos.z + z))); else m.setMatrixAt(n, RIEN);
}

export function preparerHabits(): void { h ??= creer(); }
export function cacherHabits(): void { if (h) for (const m of h.tous) m.visible = false; }

/** Après les poses de l'image. */
export function dessinerHabits(c: Chasse, temps: number): void {
  if (!h) return;
  const lacet = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]);
  for (let k = 0; k < 5; k++) {
    const actif = k < c.regle.effectif, slot = actif ? SLOT_PED + c.rangs[k] : -1;
    if (actif && people.habille(slot) >= 0) { surOs(h.dos, k, slot, B.spine_03, -0.135, -0.02, 0); surOs(h.kepi, k, slot, B.head, 0.012, 0.165, 0); } else { h.dos.setMatrixAt(k, RIEN); h.kepi.setMatrixAt(k, RIEN); }
    const signe = actif ? c.signe[k] : 0, s = actif ? c.regle.agents[k].corps : null;
    if (s && signe) {
      // le signe fait face à la caméra, sautille, et descend avec qui se baisse
      a.set(s.x, groundAt(s.x, s.y) + 2.05 - c.bascule[k] * 0.9 + 0.04 * Math.sin(temps * 9), -s.y); M.compose(a, quat.setFromAxisAngle(HAUT, lacet), un);
    }
    h.q.setMatrixAt(k, signe === 1 ? M : RIEN); h.e.setMatrixAt(k, signe === 2 ? M : RIEN);
  }
  for (let j = 0; j < 2; j++) {
    const main = j ? B.hand_l : B.hand_r, bras = j ? B.lowerarm_l : B.lowerarm_r;
    if (c.mains < 0.95 || !people.os(SLOT_ME, bras, M, repos)) { h.anneaux.setMatrixAt(j, RIEN); continue; }
    b.copy(repos).applyMatrix4(M);
    if (!people.os(SLOT_ME, main, M, repos)) { h.anneaux.setMatrixAt(j, RIEN); continue; }
    a.copy(repos).applyMatrix4(M); axe.copy(a).sub(b).normalize();
    h.anneaux.setMatrixAt(j, M.compose(a.addScaledVector(axe, -0.015), quat.setFromUnitVectors(Z, axe), un));
  }
  for (let j = 0; j < h.tous.length; j++) { const m = h.tous[j]; m.visible = true; m.instanceMatrix.needsUpdate = true; }
}

// ------------------------------------------------------------------ carton et fondu (film muet)
let voile: HTMLElement | null = null, carton: HTMLElement | null = null, texte: HTMLElement | null = null;
function page(passer: () => void): void {
  if (voile) return;
  const st = document.createElement('style');
  st.textContent = '#police-voile,#police-carton{position:fixed;inset:0;z-index:40;pointer-events:none}#police-voile{background:#000;opacity:0;transition:opacity .5s}#police-voile.noir{opacity:1}'
    + '#police-carton{display:none;align-items:center;justify-content:center;pointer-events:auto;background:rgba(0,0,0,.45)}#police-carton.vu{display:flex}'
    + '#police-carton p{margin:0;max-width:min(80vw,520px);padding:26px 30px;background:#101010;color:#f3efe2;border:3px double #f3efe2;outline:6px solid #101010;font:700 20px/1.5 Georgia,serif;text-align:center}';
  document.head.append(st);
  voile = document.createElement('div'); voile.id = 'police-voile';
  carton = document.createElement('div'); carton.id = 'police-carton'; texte = document.createElement('p'); carton.append(texte);
  carton.addEventListener('pointerdown', e => { e.preventDefault(); passer(); });
  document.body.append(carton, voile);
}
export function montrerCarton(amende: number, passer: () => void): void { page(passer); texte!.textContent = t(`amende${amende}` as Cle); carton!.classList.add('vu'); }
export function noircir(noir: boolean, passer: () => void): void { page(passer); voile!.classList.toggle('noir', noir); }
export function retirerCarton(): void { carton?.classList.remove('vu'); }
