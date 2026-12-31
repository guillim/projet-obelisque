// T654 : passer une porte de la chaîne en voiture, dans les deux sens, avec le vrai moteur des zones, les vrais paquets et le vrai stepCar
// (banc de t550-conduite.mjs). Réutilisable pour toute porte : un trajet se décrit en mètres depuis la porte (`s` le long de sa normale,
// `d` à droite), sur la partie libre de la chaussée. L'essai qui l'importe a déjà branché le banc (`brancher`).
import { CHARGES_MAX, zoneOuverte, ZONES } from '@shared/zones';
import { DT, H, pas, poser, rouler } from './t550-conduite.mjs';
import { DEFAULT_WALKER, stepWalker } from '@shared/walker';
import { etatZones } from '../src/zones/zones';

const LEVANT = 0.248;
/** De la place au boulevard Haussmann puis à `opera` : les lieux à ouvrir avant ceux de la rue La Fayette (points de t550-trajets.mjs). */
const bd = u => [u * Math.cos(LEVANT) + 2 * Math.sin(LEVANT), 1022.5 + u * Math.sin(LEVANT)];
export const JUSQU_A_OPERA = [[0, 150, 'royale'], [3, 425, 'madeleine'], [0, 640, 'tronchet'], [0, 940, 'haussmann'], [...bd(190), 'opera'], [...bd(390), 'opera', 26]];
/** Entrer dans le lieu `nom` par sa porte (20 m après : posé plus loin d'un coup, il ne se charge pas), puis s'arrêter 26 s à `s` m : le temps
 *  que le lieu d'avant se ferme (deux lieux chargés au plus). Deux étapes de chaîne. */
export const halte = (nom, s, d = 0) => [[...depuis(nom, 20, 0), nom], [...depuis(nom, s, d), nom, 26]];
/** Le lieu `nom` du catalogue ; une porte de `portesEntre` (lieu/passage.mjs, T720b) passe telle quelle. */
export const cat = nom => { if (typeof nom === 'object') return nom; const z = ZONES.find(q => q.nom === nom); if (!z) throw new Error(`lieu absent du catalogue : ${nom}`); return z; };
/** Un point à `s` m après la porte du lieu `nom` et `d` m à droite de sa normale, en mètres du jeu. */
export const depuis = (nom, s, d) => { const c = cat(nom); return [c.x + c.nx * s + c.ny * d, c.y + c.ny * s - c.nx * d]; };
/** T655 : la distance de (x, y) à la plus proche façade DESSINÉE d'une vue lointaine de la porte du lieu `nom` (`loin-<nom>-*` du parent,
 *  `repli-*` du lieu : volumes en couleurs de sommet et murs, sans le sol ni les feuillages) et le nom de son maillage : [m, nom] ; Infinity si
 *  aucune n'est dessinée. Les sommets sont pris là où la matrice du maillage les dessine (B1017) : pendant le chantier d'un lieu ses maillages
 *  sont visibles deux images à l'échelle 1e-5, à l'origine (envoi des tampons), donc pas près de la voiture. */
const points2 = new WeakMap();
export function facadeLointaine(nom, x, y) {
  const noms = cat(nom).loin ?? new RegExp(`^zone-(${cat(nom).parent}-loin-${nom}|${nom}-repli)-(volumes|mur|mur-dos)$`); let d2 = Infinity, quoi = '';
  H.scene.traverse(o => {
    if (!o.isMesh || !noms.test(o.name) || !(o.layers.mask & 1)) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (!points2.has(o)) { const a = o.geometry.attributes.position, q = new Float32Array(a.count * 2); for (let k = 0; k < a.count; k++) { q[2 * k] = a.getX(k); q[2 * k + 1] = -a.getZ(k); } points2.set(o, q); }
    const q = points2.get(o), m = o.matrix.elements; for (let k = 0; k < q.length; k += 2) { const e = (m[0] * q[k] + m[12] - x) ** 2 + (m[10] * q[k + 1] - m[14] - y) ** 2; if (e < d2) { d2 = e; quoi = o.name; } }
  });
  return [Math.sqrt(d2), quoi];
}
/** T720b : à pied, sans lâcher la flèche, d'un point à l'autre, dans le même moteur ; rend ce que rend `rouler`. Arrêté : 3 s sans avancer. */
async function arpenter(s, points, { apres, allure = DEFAULT_WALKER.speed, duree = 180 }) {
  const r = { chocs: [], vmin: Infinity, lieux: 0, frein: 1 }; let i = 0, cale = 0; H.roule = false;
  for (let p = 0; p < 60 * duree && i < points.length && cale < 3; p++) {
    const dx = points[i][0] - s.x, dy = points[i][1] - s.y, d = Math.hypot(dx, dy); if (d < 1) { i++; continue; }
    stepWalker(s, dx / d, dy / d, { ...DEFAULT_WALKER, speed: allure }, [], DT); cale = Math.hypot(s.vx, s.vy) < 0.5 ? cale + DT : 0;
    r.lieux = Math.max(r.lieux, etatZones().filter(z => z.etat !== 'repos' && z.etat !== 'echec').length); apres(s, r); await pas(s);
  }
  H.roule = true; r.arrive = i === points.length; return r;
}
/** Roule `points` ([s, d] depuis la porte de `nom`, le premier est le départ) à `v` m/s ; `chaine` : les lieux à ouvrir avant, le dernier est
 *  celui du départ. Rend ce que mesure `rouler`, plus `deja` (le lieu d'arrivée était déjà ouvert au départ : l'essai ne dit alors rien du chargement), `ouverte` : à combien de mètres de la porte était la voiture quand le lieu d'arrivée
 *  (`vers`) s'est ouvert (négatif : elle l'avait déjà passée), `attente` : le temps passé sous 1 m/s, et `pres` : la plus petite distance, pendant le trajet,
 *  entre la voiture et une façade dessinée d'une vue lointaine de cette porte (`facadeLointaine`), lue à chaque image après la tranche des
 *  zones (ce que le rendu dessine), `presDe` : son maillage et où était la voiture. Un troisième nombre dans un point : l'allure à y tenir ;
 *  `pied` : en marchant (T720b), à l'allure `allure` (celle de la marche par défaut). `foule` (T822) : les groupes de plus de deux lieux chargés. `fin` : où l'on s'est arrêté ; `trop` : plus de deux lieux chargés
 *  (quatre si l'un est un carrefour), lesquels. */
export async function passer({ nom, vers, chaine, points, v, reseau = 0.5, pied = false, allure, duree, niveau }) {
  const P = points.map(([s, d, w]) => [...depuis(nom, s, d), w]), c = cat(nom), sens = points.at(-1)[0] > points[0][0] ? 1 : -1;
  const h = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), s = await poser(P[0][0], P[0][1], h, v, [...chaine.slice(0, -1), [...depuis(chaine.at(-1), 20, 0), chaine.at(-1)], [P[0][0], P[0][1], chaine.at(-1), 26]]);
  // le niveau du serveur ne change qu'une fois la chaîne ouverte
  if (niveau) H.niveau = niveau;
  H.reseau = reseau; const deja = zoneOuverte(vers);
  let ouverte = null, attente = 0, pres = Infinity, presDe = '', trop = ''; const foule = new Set();
  H.image = () => { const [d, quoi] = facadeLointaine(nom, s.x, s.y); if (d < pres) { pres = d; presDe = `${quoi}, voiture à ${(((s.x - c.x) * c.nx + (s.y - c.y) * c.ny)).toFixed(0)} m de la porte`; } };
  const r = await (pied ? arpenter : rouler)(s, P.slice(1), ...(pied ? [] : [v]), { porte: [c.x, c.y], allure, duree, apres: q => {
    if (ouverte === null && zoneOuverte(vers)) ouverte = -sens * ((q.x - c.x) * c.nx + (q.y - c.y) * c.ny);
    if (Math.hypot(q.vx, q.vy) < 1) attente += 1 / 60;
    const la = etatZones().filter(z => z.etat !== 'repos' && z.etat !== 'echec').map(z => z.nom); if (la.length > 2) foule.add(la.sort().join()); if (la.length > (la.some(n => cat(n).carrefour) ? CHARGES_MAX : 2)) trop = la.join(', ');
  } });
  H.reseau = 0.5; H.image = null;
  return { ...r, deja, ouverte, attente, pres, presDe, trop, foule: [...foule], fin: [s.x, s.y] };
}
