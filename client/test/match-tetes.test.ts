// T1451 : les têtes détaillées du match, sur de petites têtes fabriquées ici. Places et programmes vivants à chaque instant (Paris, entrée, match, retour),
// chargement, repli quand la tête n'est pas prête, lumière du match rendue telle quelle, trois têtes au plus.
import './faux-page';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
// @ts-expect-error module Node, absent des types du client
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { ALLURES } from '../src/match/allures';
import { nombres } from '../src/match/corps';
import { PAR_BRIN } from '../src/match/tetes-corps';
import { combien, touffes } from '../src/match/tetes-pousse';
import { chargerPaquet } from './banc-tenue';

const faux = vi.hoisted(() => ({ cartes: 0, demandes: [] as string[], casse: false }));
vi.mock('../src/decor/parc', async vrai => {
  const P = await vrai<typeof import('../src/decor/parc')>();
  const duDisque = async (_s: AbortSignal, avance: (n: number) => void) => { const t = readFileSync(new URL(`../public/match/${P.PARC.FICHIER}`, import.meta.url), 'latin1'); avance(t.length); return P.lireParc(t); };
  return { chargerParc: duDisque, monterParc: P.monterParc };
});
vi.mock('../src/net', async vrai => ({ ...await vrai<typeof import('../src/net')>(), sendState: () => {}, sendRelease: () => {}, claim: async () => true }));
// les cartes : comptées, sans carte graphique
vi.mock('../src/hd', async vrai => ({ ...await vrai<typeof import('../src/hd')>(), lireKtx2: () => ({}),
  hdEnvoyer: () => { faux.cartes++; return { t: new THREE.Texture(), fin: Promise.resolve() }; }, hdLiberer: () => { faux.cartes--; } }));

await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu'), etat = await import('../src/jeu/etat');
const { sauter, butSous } = await import('../src/jeu/teleport-plan'), { hoteMatch, quitterMatch } = await import('../src/jeu/match-entree'), { HOTE } = await import('../src/jeu/teleport');
const { PARC, lieux } = await import('../src/jeu/carte-plan'), { OMBRE_CENTRE } = await import('../src/soleil'), { inscrire, avecTrame } = await import('../src/decor/devant');
const T = await import('../src/match/tetes'), { leMatch } = await import('../src/jeu/match-etat'), { TETE_U, BRINS } = await import('../src/match/tetes-nuances'), { PROGRAMMES_TETES } = await import('../src/match/programmes');

Object.defineProperty(document, 'baseURI', { value: 'http://127.0.0.1/', configurable: true });
// la fausse carte graphique dit oui aux cartes compressées
const sait = M.renderer.extensions.has.bind(M.renderer.extensions); M.renderer.extensions.has = ((n: string) => n === 'WEBGL_compressed_texture_astc' || sait(n as never)) as never;

// ---- une petite tête : des anneaux empilés, [hauteur, rayon] en cm
type Anneaux = [number, number][];
function tour(l: Anneaux, n: number) {
  const pos: number[] = [], nor: number[] = [], tan: number[] = [], uv: number[] = [], ind: number[] = [];
  l.forEach(([y, r], j) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pos.push(Math.sin(a) * r, y, Math.cos(a) * r * 0.8); nor.push(Math.sin(a), 0, Math.cos(a)); tan.push(Math.cos(a), 0, -Math.sin(a)); uv.push(i / n, j / l.length); } });
  for (let j = 0; j < l.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ind.push(a, b, a + n, b, b + n, a + n); }
  return { pos, nor, tan, uv, ind, n: pos.length / 3 };
}
const un = (n: number, ...v: number[]): number[] => Array.from({ length: n }, () => v).flat();
function paquet(doc: object, t: Record<string, [genre: 'f4' | 'u2' | 'u1', pas: number, v: number[]]>, cartes: string[] = []): Uint8Array {
  const TY = { f4: Float32Array, u2: Uint16Array, u1: Uint8Array }, tableaux: Record<string, unknown> = {}, morceaux: Uint8Array[] = []; let o = 0;
  for (const k in t) { const [g, pas, v] = t[k], b = new Uint8Array(new TY[g](v).buffer), p = new Uint8Array(Math.ceil(b.length / 4) * 4); p.set(b); tableaux[k] = [o, v.length, g, pas, 1]; morceaux.push(p); o += p.length; }
  let j = JSON.stringify({ ...doc, tableaux, cartes: Object.fromEntries(cartes.map(k => [k, [0, 0]])) }); while (new TextEncoder().encode(j).length % 4) j += ' ';
  const e = new TextEncoder().encode(j), r = new Uint8Array(8 + e.length + o); r.set(new TextEncoder().encode('TET1')); new DataView(r.buffer).setUint32(4, e.length, true); r.set(e, 8); let q = 8 + e.length; for (const m of morceaux) { r.set(m, q); q += m.length; }
  const z = deflateSync(r) as Uint8Array, s = new Uint8Array(4 + z.length); new DataView(s.buffer).setUint32(0, r.length, true); s.set(z, 4);
  return new TextEncoder().encode(btoa(Array.from(s, c => String.fromCharCode(c)).join('')));
}
const H = tour([[-30, 17], [-24, 15], [-18, 8], [-12, 6], [-8, 6], [-4, 8], [0, 9], [4, 9], [8, 8], [12, 3]], 24), C = tour([[-40, 19], [-34, 19], [-28, 18], [-22, 17], [-18, 11], [-15, 8], [-12, 7]], 24);
const brins = (n: number): Record<'F' | 'W' | 'P' | 'N' | 'G', ['f4' | 'u2', number, number[]]> => ({ F: ['u2', 1, un(n, 1)], W: ['f4', 2, un(n, 0.3, 0.3)], P: ['f4', 12, un(n, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.4, 0, 0, 0.6)], N: ['f4', 3, un(n, 0, 0, 1)], G: ['f4', 4, un(n, 1, 0.5, 0.5, 0)] });
const famille = { pas: 2, n: 8, large: 1 }, de = (k: string) => Object.fromEntries(Object.entries(brins(8)).map(([x, v]) => [k + x, v]));
// une famille qui pousse : un guide par sommet du crâne, droit devant, et une densité partout pleine, sauf sur la moitié gauche de la carte
const semis = (k: string) => ({ [k + 'I']: ['u2', 1, [0, ...un(H.n - 1, 1)]], [k + 'P']: ['f4', 9, un(H.n, 0, 0, 0.5, 0, 0, 1, 0, 0, 1.5)], [k + 'D0']: ['u1', 4, un(4, 0, 0, 255, 255)] }) as const;
const pousse = { par: 0.5, epais: [0.003, 0.004], lg: [1, 1], jit: 0, lift: 0, frise: [0.05, 2], meche: [0, 0, 0] }, poil = { teinte: [0.1, 0.1, 0.1], pointe: [0.1, 0.1, 0.1], brille: 1, epais: 0.5, racine: 1 };
const joueur = (forme: string, teinte: string, ras?: number) => ({ forme, teinte, relief: 'x', iris: 'x', gain: [0.5, 0.6, 0.7], ton: [0.2, 0.1, 0.05], peau: { diffus: 1, huile: 1, force: 1 }, oeil: { pupille: 0.3, intensite: 1 }, poils: { barbe: poil, cheveux: { ...poil, ras }, cils: poil } });
const tete = (brins: object, poils: object, propres: string[] = []) => paquet({ globes: [[3, 3, 6, 1.2], [-3, 3, 6, 1.2]], brins },
  { pos: ['f4', 3, H.pos], coupe: ['f4', 1, un(H.n, 0.1)], libre: ['f4', 3, H.nor], cuit: ['f4', 3, un(H.n, 1, 0, 0)], retI: ['u2', 1, []], retN: ['f4', 3, []], oeilP: ['f4', 3, un(3, 0, 3, 7)], oeilN: ['f4', 3, un(3, 0, 0, 1)], oeilC: ['f4', 2, un(3, 1, 0)], ...poils }, ['calque0', 'calque1', ...propres]);
const FICHIERS: Record<string, Uint8Array> = {
  joueurs: paquet({ joueurs: { 2: joueur('q', 'x'), 9: joueur('p', 'x'), 18: joueur('p', 'x', 0.9), 20: joueur('q', 'x'), 21: joueur('p', 'y') } }, {}),
  commun: paquet({ visage: H.ind.length / 2, visageL: H.ind.length / 2 }, { uv: ['f4', 2, H.uv], ind: ['u2', 1, H.ind], indL: ['u2', 1, H.ind], indO: ['u2', 1, H.ind], sommet: ['u1', 1, [0, ...un(H.n - 1, 1)]], oeilI: ['u2', 1, [0, 1, 2]], mPos: ['f4', 3, C.pos], mNor: ['f4', 3, C.nor], mTan: ['f4', 3, C.tan], mUv: ['f4', 2, C.uv], mLibre: ['f4', 3, C.nor], mCuit: ['f4', 3, un(C.n, 1, 0, 0)], mInd: ['u2', 1, C.ind] }, ['blanc', 'maille']),
  'forme-p': tete({ barbe: famille, cheveux: famille, cheveux2: famille }, { ...de('barbe'), ...de('cheveux'), ...de('cheveux2') }, ['blanc']),
  'forme-q': tete({ cheveux: { pas: 2, large: 1, ...pousse }, cils: { pas: 2, large: 1, n: 2 } }, { ...semis('cheveux'), cilsR: ['f4', 3, un(2, 3, 3, 7)], cilsP: ['f4', 9, un(2, 0, 0, 0.1, 0, 0, 0.2, 0, 0, 0.3)], cilsN: ['f4', 3, un(2, 0, 0, 1)], cilsG: ['f4', 2, un(2, 1, 0.5)] }),
  'teinte-x': paquet({}, {}, ['teinte0', 'teinte1']), 'teinte-y': paquet({}, {}, ['teinte0', 'teinte1']), 'relief-x': paquet({}, {}, ['relief0', 'relief1']), 'iris-x': paquet({}, {}, ['iris']),
};
const reseau = globalThis.fetch;
globalThis.fetch = (async (u: string, ...r: never[]) => { const n = /tete-(.*)-v\d+\.txt/.exec(String(u))?.[1]; if (!n) return reseau(u, ...r); faux.demandes.push(n); if (!leMatch()) throw new Error('demandé hors du match'); return faux.casse ? new Response('', { status: 404 }) : new Response(FICHIERS[n] as BodyInit); }) as never;

// ---- la boucle du jeu, et le plus grand nombre de programmes vus vivants depuis la dernière remise à zéro
const r = M.renderer, vivants = (): number => r.info.programs!.length; let now = 10_000, pic = 0;
const voir = (): void => { pic = Math.max(pic, vivants()); }, compile = r.compile.bind(r); r.compile = ((...a: Parameters<typeof compile>) => { const x = compile(...a); voir(); return x; }) as never;
const boucle = (): void => { etat.setNowMs(now += 1000 / 60); step(); render(1, 1 / 60); voir(); };
globalThis.requestAnimationFrame = ((f: () => void) => setTimeout(() => { boucle(); f(); }, 0)) as never;
const but = () => butSous({ e: PARC.p[0], n: PARC.p[1], x: 0, y: 0, k: 1, L: lieux([]), poses: [{ nom: PARC, x: 0, y: 0, w: 0, c: 1, r: [0, 0] }] }, [], 0)!, entrer = () => sauter(hoteMatch(HOTE, () => {}), but());
const pause = (ms: number): Promise<void> => new Promise(f => setTimeout(f, ms));
async function attendre(f: () => boolean): Promise<void> { const t = performance.now(); while (!f()) { if (performance.now() - t > 60_000) throw new Error('trop long : ' + JSON.stringify(T.etatTetes())); boucle(); await pause(0); } }

const montree = (): number => T.etatTetes()!.montree, sousLaMain = (): THREE.Object3D[] => M.scene.getObjectByName('match-tetes')!.children;
it('le match remplace des programmes de Paris sans jamais en garder plus ; la tête se montre si elle est prête, sinon le plan se joue sans elle', async () => {
  M.world.hater(); inscrire(M.scene); avecTrame(true, () => { r.compile(M.scene, M.camera); }); r.compile(M.scene, M.camera);
  await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true); for (let i = 0; i < 3; i++) boucle();
  const paris = vivants(); pic = 0; expect(await entrer()).toBe('ok');
  // Paris a rendu plus que les têtes ne prennent
  expect(pic).toBeLessThanOrEqual(paris); expect(vivants()).toBeLessThanOrEqual(paris - PROGRAMMES_TETES);
  const stade = vivants(), soleil = M.scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight, b = soleil.shadow.camera;

  // pas prête : le plan commence sans elle, et finit sans elle
  T.coupeTetes(18, true); expect(montree()).toBe(-1);
  await attendre(() => T.etatTetes()!.pretes.includes(18)); T.coupeTetes(18, false); expect(montree()).toBe(-1);
  T.coupeTetes(18, true); expect(montree()).toBe(-1);
  // l'entrée d'abord, puis les attaquants ; trois têtes au plus
  await attendre(() => T.etatTetes()!.pretes.length === 3 && T.etatTetes()!.travail < 0); const e = T.etatTetes()!; expect(e.refus).toEqual([]); expect(e.pretes).toEqual([2, 18, 9]);
  // à la demande, chaque fichier une fois ; les cartes partagées comptées : 2 du commun, 2 par tête, 5 pour les trois, le blanc propre de 18 et de 9
  expect(faux.demandes).toEqual(['joueurs', 'commun', 'forme-q', 'teinte-x', 'relief-x', 'iris-x', 'forme-p', 'forme-p']); expect(faux.cartes).toBe(2 + 3 * 2 + 5 + 2); expect(e.partages).toEqual([['teinte-x', 3], ['relief-x', 3], ['iris-x', 3]]);
  for (const g of sousLaMain()) expect(g.visible).toBe(false);

  // le plan : la tête, son ombre, puis tout revient
  await pause(1100); const boite = [b.left, b.right, b.bottom, b.top, b.near, b.far, soleil.shadow.bias, soleil.shadow.normalBias], porte: THREE.Object3D[] = [], ombre = OMBRE_CENTRE.on; M.scene.traverse(o => { if (o.castShadow && (o as THREE.Mesh).isMesh) porte.push(o); });
  // pendant le plan, la peau du corps prend le ton de la tête ; ensuite le sien
  const teint = vi.spyOn(M.people, 'look'), hale = (): number => (teint.mock.lastCall![4] as { t: Float32Array }).t[9];
  const rang = 18; T.coupeTetes(rang, true); expect(montree()).toBe(rang); const pendant = hale(); expect(pendant).toBeGreaterThan(0); T.imageTetes(0); r.render(M.scene, M.camera); voir();
  expect(sousLaMain().filter(g => g.visible)).toHaveLength(1); expect(b.right - b.left).toBeLessThan(1); expect(TETE_U.uOs.value[0].elements.every(Number.isFinite)).toBe(true);
  // une famille de poils par entrée du fichier ; sans réglage, seule la barbe s'éclaircit vue par la tranche
  const poils = sousLaMain().find(g => g.visible)!.children.map(o => (o as THREE.Mesh).material as THREE.ShaderMaterial).filter(m => m.fragmentShader === BRINS.f); expect([...new Set(poils)].map(m => m.uniforms.uRas.value)).toEqual([1, 0.9, 0.9]);
  // les paupières se ferment et se rouvrent
  let ferme = 0; for (let t = 0; t < 5; t += 1 / 60) { T.imageTetes(t); ferme = Math.max(ferme, TETE_U.uClin.value); } expect(ferme).toBeGreaterThan(0.9);
  T.coupeTetes(-1, true); expect(montree()).toBe(-1); expect(hale()).toBeCloseTo(nombres(rang, ALLURES[rang])[9], 5); expect(Math.abs(hale() - pendant)).toBeGreaterThan(0.05); teint.mockRestore(); expect([b.left, b.right, b.bottom, b.top, b.near, b.far, soleil.shadow.bias, soleil.shadow.normalBias]).toEqual(boite); expect(OMBRE_CENTRE.on).toBe(ombre); for (const o of porte) expect(o.castShadow).toBe(true);

  // une tête voulue en chasse une autre
  const m = leMatch()!; m.nButs = 1; m.buts[0] = 21; m.butsCamp[0] = 1; T.coupeTetes(-1, true); await attendre(() => T.etatTetes()!.pretes.includes(21) && T.etatTetes()!.travail < 0); expect(T.etatTetes()!.pretes).toHaveLength(3); expect(sousLaMain()).toHaveLength(4); expect(T.etatTetes()!.partages).toContainEqual(['teinte-y', 1]);
  for (let i = 0; i < 60; i++) boucle(); expect(vivants()).toBe(stade); expect(pic).toBeLessThanOrEqual(paris);
  const match = vivants(); await quitterMatch(); for (let i = 0; i < 3; i++) boucle();
  expect(T.etatTetes()).toBeNull(); expect(faux.cartes).toBe(0); expect(M.scene.getObjectByName('match-tetes')).toBeUndefined(); expect(vivants()).toBe(paris); expect(pic).toBeLessThanOrEqual(paris);
  if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.MESURE) console.log('programmes vivants : Paris', paris, 'entrée', stade, 'match', match, 'retour', vivants(), 'plus haut', pic);
}, 300_000);

it('un fichier absent ne se redemande pas et laisse la tête ordinaire', async () => {
  faux.casse = true; faux.demandes.length = 0; const dit = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await entrer()).toBe('ok'); await attendre(() => faux.demandes.length > 0); await pause(200); const n = faux.demandes.length;
  T.coupeTetes(-1, true); await pause(50); expect(faux.demandes).toHaveLength(n); T.coupeTetes(18, true); expect(montree()).toBe(-1); await quitterMatch(); dit.mockRestore();
}, 120_000);

it('les brins non dessinés sont ceux que la nuance aurait écartés, et ceux de l’autre côté du crâne', () => {
  // 3000 poils droits d'un demi-centimètre, tout autour d'une boule, racines et normales ensemble
  const n = 3000, b = new Int16Array(n * PAR_BRIN);
  for (let i = 0; i < n; i++) {
    const y = 1 - 1.4 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.399963, N = [s * Math.cos(a), y, s * Math.sin(a)];
    for (let c = 0; c < 3; c++) { for (let k = 0; k < 4; k++) b[i * PAR_BRIN + 3 * k + c] = N[c] * (9 + k / 6) / 30 * 32767; b[i * PAR_BRIN + 12 + c] = N[c] * 32767; } b[i * PAR_BRIN + 15] = 9000; b[i * PAR_BRIN + 16] = (i * 0.618034 % 1) * 32767;
  }
  let T: ReturnType<typeof touffes> extends Generator<void, infer R> ? R : never = []; const g = touffes(b, null, true); for (let p = g.next(); ; p = g.next()) if (p.done) { T = p.value; break; }
  expect(T.reduce((s, x) => s + x.b.length, 0)).toBe(b.length);
  const part = 0.3, v = [0.6, 0.1, Math.sqrt(1 - 0.37)]; let dessines = 0, cachees = 0;
  for (const x of T) {
    const k = combien(x, v[0], v[1], v[2], part); dessines += k; if (!k) cachees++;
    for (let i = k; i < x.b.length / PAR_BRIN; i++) { const o = i * PAR_BRIN, h = x.b[o + 16] / 32767 * 13.37, face = (x.b[o + 12] * v[0] + x.b[o + 13] * v[1] + x.b[o + 14] * v[2]) / 32767; expect(h - Math.floor(h) > part || face < 0).toBe(true); }
  }
  expect(cachees).toBeGreaterThan(0); expect(dessines).toBeLessThan(n * part); expect(dessines).toBeGreaterThan(n * part * 0.4);
});
