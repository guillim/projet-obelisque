// T550 : une voiture (le vrai stepCar) qui suit un trajet dans les vrais lieux en chaîne, avec leurs vrais paquets et le vrai moteur des
// zones. Sert à t550-portes-banc.mjs, t652-banc.mjs, porte-voiture.mjs et aux essais de raccord. L'horloge est simulée : IPS images par seconde, et un prix en ms par étape du chantier.
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { DEFAULT_CAR, ecartV, heurt, makeCar, rayonV, stepCar } from '@shared/car';
import { partPermise, surBarriere } from '@shared/portes';
import { stepClosures } from '@shared/world';
import { nomPaquet, paquetAnnexe, zoneOuverte, ZONES } from '@shared/zones';
import * as Z from '../src/zones/zones';

const { brancherZones, etatZones, imageZones, pasZones } = Z, portesFermees = () => Z.portesFermees();

export const DT = 1 / 60;
export const H = { t: 100, images: 75, prix: 0.1, cout: 0, reseau: 0.5, ips: 30, enVol: 0, frein: true, roule: true, demandes: [], mobiles: [], niveau: Infinity, etapes: 0 };
export const zone = nom => etatZones().find(z => z.nom === nom);
/** Étapes du chantier de chaque paquet (le compte de ses `yield`, à peu près) : le prix de chacune fait durer le chantier `H.images` images. */
const ETAPES = { royale: 2114, madeleine: 2190, tuileries: 5230, tronchet: 1174, haussmann: 1980, opera: 2065, havre: 2516, augustin: 1421, garnier: 2350, fayette: 1639, malesherbes: 2300, vignon: 2258, pepiniere: 2428, mathurins: 1960,
  // T708 : `havre`, `augustin` et `pepiniere` comptées avec leurs annexes, une étape par image, en remontant la chaîne
  // T711 : `tronchet` recompté au chantier même (1 510 datait d'un paquet plus ancien) : 14 textures, 45 maillages et la grille en font une centaine, le reste sont des essais pour placer 150 passants,
  // par huit, au hasard (1 205 à 1 727 pas selon la graine pour le paquet v20) : ôter trois voitures garées a changé le tirage, pas le travail. Avec l'ancien compte, son chantier durait 98 images au lieu de 75
  // T695 : comptées une étape par image (`imageZones(true)`), le lieu seul au catalogue ; la même mesure donne 2 270 à `garnier`
  champs: 3765, rondpoint: 3389, elysees: 1101, georgev: 1092, etoile: 1677, rivoli: 2071, vendome: 2103,
  // même mesure à la fusion du 27 déc. (elle redonne 2 270, 2 103 et 1 677 à `garnier`, `vendome` et `etoile`)
  // T710 : `opera`, `fayette` et la rue de Maubeuge recomptées sur leurs paquets refaits, une étape par image, en remontant la chaîne (surtout des tirages pour placer les passants) ;
  // l'ancien paquet de `maubeuge4` en comptait 1 038, pas 1 416 : son chantier durait 55 images au banc au lieu de 75
  // B1049 : `fayette` et ces cinq-là recomptées de la même façon après leur reconstruction
  peletier: 2101, maubeuge1: 2241, maubeuge2: 1857, maubeuge3: 2504, maubeuge4: 1379,
  // T924 : comptée une étape par image, depuis `garnier`, la chaîne remontée ; trois mesures égales
  // T1034 : les passants évitent les deux-roues garés, ce qui change le tirage des places (pas le prix d'un chantier : 34 à 40 ms de `peuplerPas` pour
  // `opera` avec ou sans) ; `royale`, `tronchet`, `opera`, `fayette` et `maubeuge2` à `4` recomptées au chantier même, au compte le plus fréquent
  // T941 : recomptée de même sur la v11 (1 673 en v8), et `montmartre` derrière elle ; trois mesures égales pour `montmartre`, une pour `capucines`
  capucines: 1735, montmartre: 1130 };
// T625 : un lieu sans compte donnait un prix NaN, donc un chantier sans fin : `garnier` n'ouvrait jamais et l'essai ne voyait pas qu'il tenait la seconde place
// T720b : `H.etapes` : le compte admis pour un lieu pas encore compté (`npm run raccord`) ; à 0, l'essai refuse
const prix = () => { const z = etatZones().find(q => q.etat === 'chantier'); if (z && !(ETAPES[z.nom] ?? H.etapes)) throw new Error(`t550-conduite : pas de compte d'étapes pour ${z.nom}`); return z ? 4 * H.images / (ETAPES[z.nom] ?? H.etapes) : 0.1; };
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
/** À appeler dans beforeAll, `vi` de l'essai. */
export function brancher(vi) {
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/', addEventListener() {} });
  // T608 : les annexes aussi (T600), sinon leur porte reste close
  const paquets = ZONES.flatMap(z => [nomPaquet(z), ...(z.annexes ?? []).map(a => nomPaquet(paquetAnnexe(z.nom, a)))]);
  const packs = new Map(paquets.map(n => [n, readFileSync(new URL('../public/zones/' + n, import.meta.url), 'latin1')]));
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(), pret = H.t + H.reseau; H.demandes.push(nom); H.enVol++; while (H.t < pret) await new Promise(r => setImmediate(r)); H.enVol--; return new Response(packs.get(nom)); });
  vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  vi.spyOn(performance, 'now').mockImplementation(() => { H.cout += H.prix; return H.t * 1000 + H.cout; });
  const scene = new THREE.Scene();
  for (const nom of ['sol', 'bordure', 'peinture', 't38-vitres', 'ajoure', 'grille-fer', 'bois-arbre', 'nappe-eau', 'eau-bassin', 'vcFlat', 'vcFlatP', 'vcFlat-efface', 'vcMetal', 't111-quai', 't38-seine', 'mur-royale', 'zinc']) {
    const mat = new THREE.MeshBasicMaterial(); mat.name = nom; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  }
  H.camera = new THREE.PerspectiveCamera(); H.scene = scene;
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera: H.camera, veille() {} });
}
let n = 0;
export async function pas(s, permis = true, ferme = false) {
  H.t += DT; pasZones(H.t, s.x, s.y, s.vx, s.vy, permis, ferme, H.mobiles, H.niveau, H.roule); H.camera.position.set(s.x, 2.9, -s.y);
  if (++n % Math.round(60 / H.ips) === 0) { H.cout = 0; H.prix = prix(); imageZones(false); H.image?.(); }
  stepClosures([], DT); if (H.enVol > 0 || etatZones().some(z => z.etat === 'charge')) await souffler();
}
/** Tout ferme, puis les zones de `noms` s'ouvrent autour de (x, y), voiture arrêtée. */
export async function poser(x, y, h, v, noms) {
  const s = makeCar(-60, -100, 0); for (let i = 0; i < 12; i++) await pas(s, true, true);
  // remonte la chaîne depuis la place jusqu'au lieu de départ
  for (const [px, py, nom, dwell] of noms) { s.x = px; s.y = py; let i = 0; while (!(zoneOuverte(nom) && i > (dwell ?? 1.5) * 60)) { if (i++ > 3600) throw new Error(`${nom} ne s'ouvre pas depuis (${px}, ${py}) : ${etatZones().map(z => z.nom + ' ' + z.etat + ' ' + z.raison)}`); await pas(s); } }
  Object.assign(s, makeCar(x, y, h), { vx: Math.cos(h) * v, vy: Math.sin(h) * v, vf: v }); H.demandes.length = 0;
  return s;
}
/** Suit `points` à la vitesse v (ou à celle du point, son troisième nombre) ; relève les chocs qui comptent, la vitesse la plus basse à moins de 25 m de la porte, le plus fort frein
 *  d'une barrière fermée (1 : aucun) et le nombre de lieux
 *  chargés à la fois. Les deux lignes de `H.frein` sont celles de jeu/pas.ts. */
export async function rouler(s, points, v, { porte, config = DEFAULT_CAR, apres = () => {}, duree = 120 }) {
  const r = { chocs: [], vmin: Infinity, lieux: 0, frein: 1 }; let i = 0;
  for (let p = 0; p < 60 * duree && i < points.length; p++) {
    const [tx, ty] = points[i], dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    if (d < Math.max(4, v * 0.25)) { i++; continue; }
    let e = Math.atan2(dy, dx) - s.h; e = Math.atan2(Math.sin(e), Math.cos(e));
    // en virage serré, on lève le pied
    const veut = Math.min(points[i][2] ?? v, Math.abs(e) > 0.35 ? 9 : v), k = Math.max(-1, Math.min(1, (veut - s.vf) * 0.8));
    if (H.frein) { const f = partPermise(s.x, s.y, s.vx, s.vy, ecartV(s) + rayonV(s), portesFermees(), DT); r.frein = Math.min(r.frein, f); s.vx *= f; s.vy *= f; }
    stepCar(s, { steer: Math.max(-1, Math.min(1, e * 2.5)), throttle: Math.max(0, k), brake: Math.max(0, -k), handbrake: false }, config, DT);
    if (s.hit > 0 && !(H.frein && surBarriere(heurt.x, heurt.y, portesFermees()))) r.chocs.push({ v: +s.hit.toFixed(1), x: +heurt.x.toFixed(1), y: +heurt.y.toFixed(1) });
    const p = Math.hypot(s.x - porte[0], s.y - porte[1]); if (p < 25) r.vmin = Math.min(r.vmin, Math.hypot(s.vx, s.vy));
    r.lieux = Math.max(r.lieux, etatZones().filter(z => z.etat !== 'repos' && z.etat !== 'echec').length); apres(s, r); await pas(s);
  }
  r.arrive = i === points.length; return r;
}
