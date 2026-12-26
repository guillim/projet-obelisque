// T550 : une voiture (le vrai stepCar) qui suit un trajet dans les vrais lieux en chaîne, avec leurs vrais paquets et le vrai moteur des
// zones. Sert à t550-portes.test.mjs. L'horloge est simulée : IPS images par seconde, et un prix en ms par étape du chantier.
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { DEFAULT_CAR, ecartV, heurt, makeCar, rayonV, stepCar } from '@shared/car';
import { partPermise, surBarriere } from '@shared/portes';
import { stepClosures } from '@shared/world';
import { nomPaquet, zoneOuverte, ZONES } from '@shared/zones';
import * as Z from '../src/zones/zones';

const { brancherZones, etatZones, imageZones, pasZones } = Z, portesFermees = () => Z.portesFermees();

export const DT = 1 / 60;
export const H = { t: 100, images: 75, prix: 0.1, cout: 0, reseau: 0.5, ips: 30, enVol: 0, frein: true, demandes: [] };
export const zone = nom => etatZones().find(z => z.nom === nom);
/** Étapes du chantier de chaque paquet (le compte de ses `yield`, à peu près) : le prix de chacune fait durer le chantier `H.images` images. */
const ETAPES = { royale: 2490, tuileries: 5230, tronchet: 1510, haussmann: 770, havre: 2380, augustin: 1240 };
const prix = () => { const z = etatZones().find(q => q.etat === 'chantier'); return z ? 4 * H.images / ETAPES[z.nom] : 0.1; };
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
/** À appeler dans beforeAll, `vi` de l'essai. */
export function brancher(vi) {
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/', addEventListener() {} });
  const packs = new Map(ZONES.map(z => [nomPaquet(z), readFileSync(new URL('../public/zones/' + nomPaquet(z), import.meta.url), 'latin1')]));
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(), pret = H.t + H.reseau; H.demandes.push(nom); H.enVol++; while (H.t < pret) await new Promise(r => setImmediate(r)); H.enVol--; return new Response(packs.get(nom)); });
  vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  vi.spyOn(performance, 'now').mockImplementation(() => { H.cout += H.prix; return H.t * 1000 + H.cout; });
  const scene = new THREE.Scene();
  for (const nom of ['sol', 'bordure', 'peinture', 't38-vitres', 'ajoure', 'bois-arbre', 'nappe-eau', 'eau-bassin', 'vcFlat', 'vcFlatP', 'vcFlat-efface', 'mur-royale', 'zinc']) {
    const mat = new THREE.MeshBasicMaterial(); mat.name = nom; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  }
  H.camera = new THREE.PerspectiveCamera();
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera: H.camera, veille() {} });
}
let n = 0;
export async function pas(s, permis = true, ferme = false) {
  H.t += DT; pasZones(H.t, s.x, s.y, s.vx, s.vy, permis, ferme, 0); H.camera.position.set(s.x, 2.9, -s.y);
  if (++n % Math.round(60 / H.ips) === 0) { H.cout = 0; H.prix = prix(); imageZones(false); }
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
/** Suit `points` à la vitesse v ; relève les chocs qui comptent, la vitesse la plus basse à moins de 25 m de la porte et le nombre de lieux
 *  chargés à la fois. Les deux lignes de `H.frein` sont celles de jeu/pas.ts. */
export async function rouler(s, points, v, { porte, config = DEFAULT_CAR, apres = () => {} }) {
  const r = { chocs: [], vmin: Infinity, lieux: 0 }; let i = 0;
  for (let p = 0; p < 60 * 60 && i < points.length; p++) {
    const [tx, ty] = points[i], dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    if (d < Math.max(4, v * 0.25)) { i++; continue; }
    let e = Math.atan2(dy, dx) - s.h; e = Math.atan2(Math.sin(e), Math.cos(e));
    // en virage serré, on lève le pied
    const veut = Math.min(v, Math.abs(e) > 0.35 ? 9 : v), k = Math.max(-1, Math.min(1, (veut - s.vf) * 0.8));
    if (H.frein) { const f = partPermise(s.x, s.y, s.vx, s.vy, ecartV(s) + rayonV(s), portesFermees(), DT); s.vx *= f; s.vy *= f; }
    stepCar(s, { steer: Math.max(-1, Math.min(1, e * 2.5)), throttle: Math.max(0, k), brake: Math.max(0, -k), handbrake: false }, config, DT);
    if (s.hit > 0 && !(H.frein && surBarriere(heurt.x, heurt.y, portesFermees()))) r.chocs.push({ v: +s.hit.toFixed(1), x: +heurt.x.toFixed(1), y: +heurt.y.toFixed(1) });
    const p = Math.hypot(s.x - porte[0], s.y - porte[1]); if (p < 25) r.vmin = Math.min(r.vmin, Math.hypot(s.vx, s.vy));
    r.lieux = Math.max(r.lieux, etatZones().filter(z => z.etat !== 'repos' && z.etat !== 'echec').length); apres(s, r); await pas(s);
  }
  r.arrive = i === points.length; return r;
}
