// T608 : la Madeleine et ses quatre voisines, trois chargées (docs/lieux/rues-liaison.md). Vrai catalogue, vrais paquets, vrai moteur.
// Les quatre voisines jouées ensemble (`vignon` au catalogue depuis T715).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { stepClosures } from '@shared/world';
import { AIRES, CARREFOURS, CHARGES_MAX, PAIRE, porteEntre, porteProche, PORTES, versAire, zoneOuverte, ZONES } from '@shared/zones';
import { REGLES } from '../src/zones/cycle';
import { etatZones, imageZones, pasZones } from '../src/zones/zones';
import { brancher, H } from './t550-conduite.mjs';
import { CARREFOUR, defautsCarrefour, defautsChaine, sousCarrefour } from './lieu/chaine.mjs';
import { controler, preparer } from './lieu/regles.mjs';
import { charger } from './lieu/monde.mjs';

const DT = 1 / 60, rang = n => ZONES.findIndex(z => z.nom === n);
const M = rang('madeleine'), VOISINES = ['royale', 'tronchet', 'malesherbes', 'vignon'].map(rang);
const nom = k => ZONES[k].nom, chargee = k => !['repos', 'echec'].includes(etatZones()[k].etat);
/** T1201 : la table des zones lue une fois, non une fois par zone, à chaque image. */
const chargees = () => etatZones().map(z => z.etat !== 'repos' && z.etat !== 'echec');
beforeAll(() => { brancher(vi); H.images = 75; });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Ce que l'essai relève. `retenu` : la plus longue attente continue (s) devant une porte close ; `cedees` : [voisine, distance de sa porte]
 *  à chaque zone rendue au carrefour. */
/** Quelque chose de mobile dans le seul lieu de rang `k` (une case par rang, `jeu/zones-mobiles.ts`). */
const seul = k => ZONES.map((_, j) => j === k ? 1 : 0);
let J, n = 0, mobiles = [];
const neuf = () => { J = { max: 0, retenu: 0, attente: 0, cedees: [], trous: [], rallumes: 0 }; };
const porteDe = (k, s) => PORTES[porteProche(porteEntre(M, k), s.x, s.y)];
const loin = (k, s) => Math.hypot(porteDe(k, s).x - s.x, porteDe(k, s).y - s.y);
function voirRallume(k, d) {
  const restent = new Set(ZONES.filter((_, q) => q !== k && etatZones()[q].vue).flatMap(z => z.remplace));
  const noms = [...ZONES[k].remplace.filter(n => n.startsWith('zone-madeleine-')), ...(d < 140 ? H.scene.children.filter(o => o.userData.annexe === nom(k) && !/porte-/.test(o.name)).map(o => o.name) : [])];
  for (const n of noms) { const o = H.scene.getObjectByName(n); if (!o || restent.has(n)) continue; J.rallumes++; if (!o.visible) J.trous.push(n); }
}
async function pas(s, ferme = false) {
  const tot = chargees(), avant = VOISINES.map(k => tot[k]);
  H.t += DT; pasZones(H.t, s.x, s.y, s.vx, s.vy, true, ferme, mobiles); H.camera.position.set(s.x, 2.9, -s.y);
  if (++n % 2 === 0) { H.cout = 0; const z = etatZones().find(q => q.etat === 'chantier'); H.prix = z ? 4 * H.images / 2000 : 0.1; imageZones(false); }
  stepClosures([], DT);
  if (H.enVol > 0 || etatZones().some(z => z.etat === 'charge')) for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r));
  if (ferme) return;
  // avant l'image suivante : ce que la voisine partie cachait à la Madeleine est déjà rallumé (ses bouts fermés, sa vue lointaine en annexe)
  const la = chargees();
  VOISINES.forEach((k, i) => { if (avant[i] && !la[k]) { J.cedees.push([nom(k), loin(k, s), mobiles[k] ?? 0]); voirRallume(k, loin(k, s)); } });
  J.max = Math.max(J.max, la.filter(Boolean).length);
}
/** Marche ou roule droit vers chaque point ; l'aire, seule à l'arrêter (barrière dressée : l'aire d'au-delà n'est pas inscrite). */
async function aller(s, points, v) {
  const P = { x: 0, y: 0 };
  for (const [x, y] of points) for (let i = 0; Math.hypot(x - s.x, y - s.y) > Math.max(0.5, v * DT); i++) {
    if (i > 60 * (60 + 900 / v)) throw new Error(`bloqué en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y}) : ${ZONES.map((z, k) => `${z.nom} ${etatZones()[k].etat}`)}`);
    const d = Math.hypot(x - s.x, y - s.y), a = Math.min(d, v * DT); s.vx = (x - s.x) / d * v; s.vy = (y - s.y) / d * v; s.x += (x - s.x) / d * a; s.y += (y - s.y) / d * a;
    if (versAire(s.x, s.y, 0.4, P, AIRES)) { s.x = P.x; s.y = P.y; J.attente += DT; J.retenu = Math.max(J.retenu, J.attente); } else J.attente = 0;
    await pas(s);
  }
}
async function rester(s, secondes) { s.vx = s.vy = 0; for (let i = 0; i < secondes / DT; i++) await pas(s); }
/** Tout ferme, puis le joueur arrive à pied de la rue Royale sur la place. */
async function depart(reseau = 1.5) {
  const s = { x: -60, y: -100, vx: 0, vy: 0 }; mobiles = []; neuf(); H.reseau = 0.1; for (let i = 0; i < 20; i++) await pas(s, true);
  for (const [x, y, z] of [[0, 150, 'royale'], [3, 425, 'madeleine']]) { s.x = x; s.y = y; for (let i = 0; !zoneOuverte(z) || i < 90; i++) { if (i > 3600) throw new Error(`${z} ne s'ouvre pas`); await pas(s); } }
  await aller(s, [[0, 443], [0, 500]], 6); neuf(); H.reseau = reseau; H.demandes.length = 0; return s;
}
/** Chaque rue, depuis le milieu de la place, et retour : au-delà de sa porte, puis on revient. */
const CENTRE = [0, 560];
const RUES = [['tronchet', [[0, 645], [0, 740]]], ['vignon', [[45, 655], [57, 667.4], [90, 667.4]]], ['malesherbes', [[-45, 512], [-75, 522], [-125, 563]]], ['royale', [[0, 480], [0, 380]]]];
const tour = async (s, v, ordre = RUES) => { for (const [n, points] of ordre) { await aller(s, points, v); expect(zoneOuverte(n), n).toBe(true); await aller(s, [...points].reverse().slice(1).concat([CENTRE]), v); } };
// les textures des paquets, annexes à part (la règle `budget-textures` ; chaque annexe a son plafond de 4 Mio, `budget-annexes`)
const textures = k => controler(preparer(k.cat, k.paquet), ['budget-textures'])['budget-textures'].valeur;
const demandes = n => H.demandes.filter(d => new RegExp(`^${n}-v`).test(d)).length;

describe('le catalogue réel', () => {
  it('la Madeleine nomme ses quatre voisines, chacune à une porte d\'elle ; aucune n\'est refusée', () => {
    expect(ZONES[M].carrefour).toEqual(['royale', 'tronchet', 'malesherbes', 'vignon']);
    expect(CARREFOURS[M]).toEqual(VOISINES);
    // la porte de la rue Tronchet est à 163 m de celle du boulevard, celle de la rue de Sèze à 64 m de Tronchet : le carrefour les permet
    expect(defautsChaine(ZONES.filter(z => z.nom !== 'vignon'), () => true).filter(d => /210 m/.test(d) && /^madeleine|tronchet|malesherbes/.test(d))).toEqual([]);
    expect(PAIRE[porteEntre(M, rang('vignon'))].length).toBe(1);
  });
  it('ce que chaque carrefour dessine, sa zone et trois voisines au plus, tient sa somme', async () => {
    const lus = new Map(); const lire = async n => lus.get(n) ?? lus.set(n, await charger(n)).get(n);
    for (const h of ZONES.filter(z => z.carrefour?.some(n => ZONES.some(q => q.nom === n)) && z.nom !== 'vignon')) {
      const v = h.carrefour.filter(n => n !== 'vignon' && ZONES.some(q => q.nom === n));
      for (let ote = -1; ote < (v.length >= CHARGES_MAX ? v.length : 0); ote++) {
        const groupe = [h.nom, ...v.filter((_, i) => i !== ote)].slice(0, CHARGES_MAX), mesures = {};
        for (const n of groupe) { const k = await lire(n), autres = groupe.filter(q => q !== n).map(q => ZONES[rang(q)]);
          const r = controler(preparer(k.cat, sousCarrefour(k.cat, k.paquet, autres)), ['budget-appels', 'budget-triangles']);
          mesures[n] = { appels: r['budget-appels'].valeur, triangles: r['budget-triangles'].valeur, textures: textures(k) }; }
        expect(defautsCarrefour({ nom: h.nom, carrefour: groupe.slice(1) }, mesures), groupe.join()).toEqual([]);
      }
    }
    // témoin : sans retirer ce que les voisines remplacent, la Madeleine dépasse
    const brut = {}; for (const n of ['madeleine', 'royale', 'tronchet', 'malesherbes']) { const k = await lire(n), r = controler(preparer(k.cat, k.paquet), ['budget-appels', 'budget-triangles']); brut[n] = { appels: r['budget-appels'].valeur, triangles: r['budget-triangles'].valeur, textures: textures(k) }; }
    expect(defautsCarrefour({ nom: 'madeleine', carrefour: ['royale', 'tronchet', 'malesherbes'] }, brut).join()).toContain(`appels`);
    expect(CARREFOUR.appels).toBe(130);
  }, 120_000);
});

describe('le tour de la Madeleine', () => {
  for (const v of [6, 14, 20]) it(`à ${v} m/s, réseau de 1,5 s : chaque rue et retour, quatre lieux au plus, moins de 2 s aux barrières`, async () => {
    const s = await depart(); await tour(s, v); await tour(s, v);
    console.log(`${v} m/s : attente ${J.retenu.toFixed(2)} s, ${J.cedees.length} cessions, max ${J.max}`);
    expect(J.max).toBe(CHARGES_MAX); expect(J.retenu).toBeLessThan(2);
    // une voisine n'est rendue qu'à plus de CEDE m de sa porte
    expect(J.cedees.filter(([, d]) => d <= REGLES.CEDE)).toEqual([]);
    expect(J.cedees.length).toBeGreaterThan(0);
  }, 180_000);
  it('à 60 m/s : chaque rue s\'ouvre, quatre lieux au plus, l\'attente reste bornée', async () => {
    const s = await depart(); await tour(s, 60);
    console.log(`60 m/s : attente ${J.retenu.toFixed(2)} s, max ${J.max}`);
    expect(J.max).toBeLessThanOrEqual(CHARGES_MAX); expect(J.retenu).toBeLessThan(6);
  }, 180_000);
  it('réseau de 8 s : on attend devant une barrière, puis on passe ; jamais cinq lieux', async () => {
    const s = await depart(8); await tour(s, 14);
    console.log(`8 s : attente ${J.retenu.toFixed(2)} s`);
    expect(J.max).toBeLessThanOrEqual(CHARGES_MAX); expect(J.retenu).toBeGreaterThan(0); expect(J.retenu).toBeLessThan(12);
  }, 240_000);
  it('la voisine rendue : sa vue lointaine revient dans le même pas, pas de trou de ciel', async () => {
    const s = await depart(); let rallumes = 0;
    // quelqu'un reste rue de Sèze : c'est alors la rue Tronchet, dont la Madeleine dessine la vue lointaine, qui cède à la rue Royale
    await tour(s, 14, RUES.slice(0, 2)); mobiles = seul(rang('vignon')); neuf();
    for (let i = 0; i < 2; i++) { await tour(s, 14, [RUES[2], RUES[3], RUES[0]]); }
    rallumes = J.rallumes;
    expect(J.cedees.map(([q]) => q)).toContain('tronchet');
    expect(J.trous).toEqual([]); expect(rallumes).toBeGreaterThan(0);
  }, 180_000);
  it('une voiture laissée dans une voisine : elle n\'est jamais rendue', async () => {
    const s = await depart(); await aller(s, RUES[3][1], 6); await aller(s, [[0, 480], CENTRE], 6);
    const k = rang('royale'); expect(chargee(k)).toBe(true); neuf(); mobiles = seul(k);
    await tour(s, 14, RUES.slice(0, 3));
    expect(chargee(k)).toBe(true); expect(J.cedees.filter(([q]) => q === 'royale')).toEqual([]); expect(J.cedees.length).toBeGreaterThan(0);
    // témoin : la voiture partie, elle cède sa place
    neuf(); mobiles = []; await tour(s, 14, RUES.slice(0, 3)); await tour(s, 14, RUES.slice(0, 3));
    expect(J.cedees.map(([q]) => q)).toContain('royale');
  }, 240_000);
  for (const v of [6, 20, 60]) it(`faire la navette entre les portes de la rue Royale et de la rue de Sèze à ${v} m/s : les voisines ne se chassent pas tour à tour`, async () => {
    const s = await depart(); await tour(s, 14); await rester(s, 3); H.demandes.length = 0; neuf(); const t0 = H.t;
    for (let i = 0; i < 8; i++) await aller(s, [[5, 500], [50, 648]], v);
    // T506 : au plus une cession par quart de minute (REPENTIR), plus la première
    console.log(`navette ${v} m/s : ${J.cedees.length} cessions en ${(H.t - t0).toFixed(0)} s`);
    expect(J.cedees.length).toBeLessThanOrEqual(1 + Math.floor((H.t - t0) / 15));
    expect(J.max).toBeLessThanOrEqual(CHARGES_MAX);
  }, 180_000);
});
