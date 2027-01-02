// T1493 : la page de la copie d'essai de la matière (`cuit-essai.ts`). Une barre de trois boutons (état, mesure, chiffres), l'arrivée rue
// Royale au départ de la partie, et la mesure de deux vues fixes du tronçon, la même dans les deux états, à la finesse la plus fine.
// Construction normale : rien de ce fichier n'est dans la page.
import { choisirEssai, ESSAI, essaiAllume, essaiPose, garderMesure, noterEssai, veillerArret } from './cuit-essai';
import { camera, PR_MAX, pixelRatio, renderer, scene, walker, wPrev } from './jeu/monde';
import { setAbri, setCamH, setFootYaw, setVerrou, started } from './jeu/etat';
import { imposerVue } from './jeu/rendu';
import { forcerFinesse, setGardeOn } from './jeu/boucle';
import { ouvrirRapport, rapportOuvert } from './jeu/rapport';
import { sauterVers } from './jeu/teleport';
import { etatZones } from './jeu/zones';
import { hdFini } from './hd';

/** Sur le trottoir ouest, au début du tronçon, tourné vers le nord (la Madeleine). */
const DEPART = { t: 'Rue Royale', x: -9.5, y: 249, h: Math.PI / 2, porte: true, loin: 4 };
/** Deux vues du tronçon : caméra et point visé (x, hauteur, nord). La façade remplit l'écran dans la première. */
const VUES = [
  { nom: 'façade', x: -6, y: 262, h: Math.PI, c: [-6, 2.2, 262], v: [-14, 4, 266] },
  { nom: 'enfilade', x: -9.5, y: 248, h: Math.PI / 2, c: [-9.5, 2.6, 247], v: [-6, 4, 285] },
] as const;
const POSE_MS = 1500, MESURE_MS = 5000, LOTS = 10, PAR_LOT = 4;

const image = (): Promise<number> => new Promise(o => requestAnimationFrame(o));
const pause = (ms: number): Promise<void> => new Promise(o => setTimeout(o, ms));
const milieu = (l: number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1];
const ouverte = (): boolean => etatZones().some(z => z.nom === 'royale' && z.etat === 'ouverte' || z.nom === 'royale' && z.etat === 'dedans');

async function arriver(): Promise<boolean> {
  for (let i = 0; i < 20; i++) {
    const r = await sauterVers(DEPART);
    if (r === 'ok') return true;
    if (r !== 'refus') { noterEssai(`arrivée rue Royale ratée : ${r.quoi}, ${r.technique}`); return false; }
    await pause(500);
  }
  noterEssai('arrivée rue Royale refusée'); return false;
}

/** Une vue : cadence réelle pendant 5 s, puis le coût d'un dessin forcé (la relecture d'un point attend la carte graphique), qui dit la
 *  marge quand la cadence reste collée à celle de l'écran. */
async function mesurer(v: (typeof VUES)[number]): Promise<string> {
  Object.assign(walker, { x: v.x, y: v.y, h: v.h, vx: 0, vy: 0 }); Object.assign(wPrev, { x: v.x, y: v.y, h: v.h }); setFootYaw(v.h);
  imposerVue(() => {
    camera.position.set(v.c[0], v.c[1], -v.c[2]); camera.lookAt(v.v[0], v.v[1], -v.v[2]);
    if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
  });
  let t = await image(); const t0 = t;
  while (t - t0 < POSE_MS) t = await image();
  const ms: number[] = [], debut = t;
  while (t - debut < MESURE_MS) { const n = await image(); ms.push(n - t); t = n; }
  const gl = renderer.getContext(), point = new Uint8Array(4), couts: number[] = [];
  for (let i = 0; i < LOTS; i++) {
    await image();
    const a = performance.now();
    for (let k = 0; k < PAR_LOT; k++) { renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point); }
    couts.push((performance.now() - a) / PAR_LOT);
  }
  const tri = [...ms].sort((a, b) => a - b), lentes = tri.slice(tri.length - Math.max(1, Math.round(tri.length / 100)));
  return `${v.nom} ${Math.round(1000 * ms.length / ms.reduce((a, b) => a + b, 0))} i/s, médiane ${milieu(ms).toFixed(0)} ms, 1 % lent ${(lentes.reduce((a, b) => a + b, 0) / lentes.length).toFixed(0)} ms, dessin forcé ${milieu(couts).toFixed(1)} ms, ${renderer.info.render.calls} dessins, ${renderer.info.render.triangles} triangles`;
}

if (ESSAI) {
  // tout avertissement va dans le rapport : échec d'image, nuanceur, WebGL
  for (const k of ['warn', 'error'] as const) { const avant = console[k].bind(console); console[k] = (...a: unknown[]) => { noterEssai(a.map(String).join(' ')); avant(...a); }; }
  renderer.domElement.addEventListener('webglcontextlost', () => noterEssai('contexte WebGL perdu'));
  veillerArret();

  const barre = document.createElement('div'); barre.id = 'essai';
  barre.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(4px + var(--st));z-index:38;display:flex;flex-direction:column;align-items:center;gap:4px;touch-action:none';
  const rang = document.createElement('div'); rang.style.cssText = 'display:flex;gap:6px';
  const mot = document.createElement('div'); mot.style.cssText = 'padding:2px 8px;border-radius:8px;background:var(--ink);color:#fff;font:600 11px system-ui,sans-serif;display:none;text-align:center';
  const bouton = (id: string, f: () => void): HTMLButtonElement => {
    const b = document.createElement('button'); b.id = id;
    b.style.cssText = 'min-height:36px;padding:0 10px;border-radius:10px;border:2px solid #fff;background:var(--ink);color:#fff;font:700 12px system-ui,sans-serif;touch-action:manipulation;white-space:nowrap';
    b.addEventListener('click', f); b.addEventListener('pointerdown', e => e.stopPropagation()); rang.appendChild(b); return b;
  };
  const dire = (t: string) => { mot.textContent = t; mot.style.display = t ? 'block' : 'none'; };
  let occupe = false;
  const on = essaiAllume();
  bouton('essaiEtat', () => choisirEssai(!on)).textContent = on ? 'MATIÈRE : OUI (toucher : éteindre)' : 'ÉTEINT (toucher : matière)';
  bouton('essaiMesure', () => void lancer()).textContent = 'MESURER';
  bouton('essaiChiffres', () => ouvrirRapport()).textContent = 'CHIFFRES';
  barre.append(rang, mot); document.body.appendChild(barre);

  async function lancer(): Promise<void> {
    if (occupe) return;
    if (!started) { dire('Toucher JOUER d\'abord'); return; }
    occupe = true;
    const finesse = pixelRatio;
    let pris = false;
    try {
      dire('Arrivée rue Royale…'); if (!await arriver()) { dire('Arrivée ratée : voir CHIFFRES'); return; }
      pris = true; setVerrou(true); setAbri(true);
      dire('Chargement des images…');
      for (let i = 0; i < 90 && !(ouverte() && hdFini() && (!on || essaiPose())); i++) await pause(500);
      const attendu = ouverte() && (!on || essaiPose());
      if (!attendu) noterEssai(`mesure faite sans ${ouverte() ? 'la matière posée' : 'le lieu ouvert'}`);
      setGardeOn(false); forcerFinesse(PR_MAX);
      const l: string[] = [];
      for (const v of VUES) { dire(`Mesure : ${v.nom} (ne pas toucher)`); l.push(await mesurer(v)); }
      garderMesure(on, `${attendu ? '' : '(INCOMPLÈTE) '}finesse x${PR_MAX} tenue (x${finesse.toFixed(3)} en jeu avant) ; ${l.join(' ; ')}`);
      dire(''); ouvrirRapport();
    } catch (e) {
      noterEssai(`mesure interrompue : ${String(e)}`); dire('Mesure interrompue : voir CHIFFRES');
    } finally {
      imposerVue(null);
      if (pris) { setGardeOn(true); forcerFinesse(finesse); setVerrou(false); setAbri(false); Object.assign(walker, { x: DEPART.x, y: DEPART.y, h: DEPART.h }), Object.assign(wPrev, { x: DEPART.x, y: DEPART.y, h: DEPART.h }), setFootYaw(DEPART.h), setCamH(DEPART.h); }
      occupe = false;
    }
  }

  // au départ de la partie, on se retrouve rue Royale sans rien faire
  const guet = setInterval(() => {
    if (!started || occupe) return;
    clearInterval(guet); occupe = true; dire('Arrivée rue Royale…');
    void arriver().then(ok => { dire(ok ? '' : 'Arrivée ratée : voir CHIFFRES'); occupe = false; });
  }, 300);
  // le rapport ouvert couvre la page
  setInterval(() => { barre.style.visibility = rapportOuvert() ? 'hidden' : 'visible'; }, 300);
}
