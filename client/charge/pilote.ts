/* Page de charge (T1100) : la mesure. La vraie partie du jeu tourne, seul, à la caméra de
   jeu ; on lui ajoute une charge à la fois et on regarde l'heure de chaque image. */
import { PR_MAX, PR_MIN, camera, canvas, crowdShown, pixelRatio, renderer, resize, scene, walker, wPrev, world } from '../src/jeu/monde';
import { begin, calerPlaces, pret, setGardeOn, shadowsOn } from '../src/jeu/boucle';
import { started, setAbri, setFootYaw, setVerrou } from '../src/jeu/etat';
import { imposerVue } from '../src/jeu/rendu';
import { VUES, mediane } from '../src/jeu/banc-parcours';
import { GEL } from '../src/zones/cycle';
import { HD_N, hdAttendFinesse, hdEtat, hdFini } from '../src/hd';
import { prochesEtat } from '../src/people';
import { foot } from '../src/tuning';
import {
  Echantillon, IGNORE, MESURE, MINUTES_CHALEUR, MONTEES, PAUSE, PLAFOND,
  axeDe, chargeChaleur, depart, mesurer, rame, suite, type Fin, type Mesure, type Montee, type Palier,
} from './paliers';
import { construire, type Charge } from './charges';
import { COURT, appareil, brancher, carnet, ecran, iphone, type Demande } from './ecran';
import { TITRES, dire } from './resultat';
import { pompe } from './trame';

declare const __BUILD__: string;

const T = COURT ? { ignore: 200, mesure: 500, pause: 2000, minute: 2000 } : { ignore: IGNORE, mesure: MESURE, pause: PAUSE, minute: 60_000 };
/** Le jeu règle sa finesse au début d'une partie : on attend que plus rien ne bouge (ms), sans dépasser `REGLAGE_MAX`. */
const CALME = 8000, REGLAGE_MAX = 60_000;

class Arret extends Error { constructor(readonly fin: Fin) { super(fin); } }

// ——— attendre, en pouvant être coupé ———
let rompre: ((e: Arret) => void) | null = null, surImage: ((t: number) => void) | null = null;
function attendre<R>(f: (ok: (r: R) => void) => void): Promise<R> {
  return new Promise<R>((ok, non) => { rompre = non; f(ok); }).finally(() => { rompre = null; surImage = null; });
}
const dormir = (ms: number) => attendre<void>((ok) => { window.setTimeout(ok, ms); });
/** Appelle `f` après chaque image du jeu, jusqu'à ce qu'elle rende vrai. */
const images = (f: (t: number) => boolean) => attendre<void>((ok) => { surImage = (t) => { if (f(t)) { surImage = null; ok(); } }; });
pompe.apres = (t) => surImage?.(t);

// ——— ce qui est en cours, pour le noter quoi qu'il arrive ———
let actif = false, quoi: Montee | 'chaleur' | null = null, coupe: Fin | null = null;
/** Stop, arrière-plan, carte graphique reprise : le carnet s'écrit tout de suite, la page peut disparaître juste après. */
function couper(fin: Fin): void {
  if (!actif || coupe) return;
  coupe = fin;
  if (quoi) { if (fin === 'contexte') carnet.perdre(quoi, fin); else carnet.finir(quoi, fin); quoi = null; }
  rompre?.(new Arret(fin));
}
const verifierCoupe = () => { if (coupe) throw new Arret(coupe); };
document.addEventListener('visibilitychange', () => { if (document.hidden) couper('fond'); });
window.addEventListener('pagehide', () => couper('fond'));
canvas.addEventListener('webglcontextlost', () => couper('contexte'));

// ——— la scène ———
let charges: Record<Montee, Charge> | null = null;
const paquets = () => { const h = hdEtat(), p = prochesEtat(); return `${h.etat} ${h.poses.length} ${h.ciel} ${p.etat} ${p.modeles.length} ${hdFini()}`; };
const direPaquets = () => {
  const h = hdEtat(), p = prochesEtat();
  return `photos ${h.etat} ${h.poses.length}/${HD_N}, ciel photo ${h.ciel ? 'oui' : 'non'}, personnes ${p.etat} ${p.modeles.length} modèles${shadowsOn ? '' : ', ombres coupées par le jeu (remises pour la montée « Ombres »)'}`;
};
/** La vue « Au niveau des yeux » du banc du jeu, sans avancer. */
function tenirVue(): void {
  const p = VUES[0].pose(0), cx = Math.cos(p.h), cy = Math.sin(p.h);
  pompe.avant = () => { Object.assign(walker, p, { vx: 0, vy: 0 }); Object.assign(wPrev, { x: p.x, y: p.y, h: p.h }); setFootYaw(p.h); };
  imposerVue(() => {
    camera.position.set(p.x - cx * foot.camDist, foot.camHeight, -(p.y - cy * foot.camDist));
    camera.lookAt(p.x + cx * 2, 1.5, -(p.y + cy * 2));
  });
}
const pixels = () => { const gl = renderer.getContext(); return gl.drawingBufferWidth * gl.drawingBufferHeight; };
const debout = () => innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches;
async function paysage(): Promise<void> {
  if (!debout()) return;
  ecran.attente('Tournez le téléphone en paysage', 'La mesure reprend toute seule. Si l’écran ne tourne pas, coupez le verrouillage de rotation.');
  while (debout()) await dormir(200);
  await dormir(600);
}

/** Une fois par chargement : le jeu part, règle sa finesse, puis on l'y laisse et on construit les charges. */
async function preparer(): Promise<Record<Montee, Charge>> {
  if (charges) return charges;
  while (!pret) await dormir(200);
  await paysage();
  if (!started) begin(null);
  GEL.banc = true; setVerrou(true); setAbri(true); setGardeOn(true); tenirVue();
  ecran.mesure('Préparation', 'Le jeu règle sa finesse, comme au début d’une partie.');
  const signature = () => `${pixelRatio} ${shadowsOn} ${crowdShown} ${paquets()}`;
  const complets = () => hdFini() || (hdAttendFinesse() && pixelRatio <= PR_MIN);
  let vue = '', depuis = 0, debut = 0;
  await images((t) => {
    debut ||= t;
    const s = signature();
    if (s !== vue) { vue = s; depuis = t; }
    const calme = t - depuis, voulu = pixelRatio >= PR_MAX ? CALME / 2 : CALME;
    return (complets() && calme >= voulu) || t - debut >= REGLAGE_MAX;
  });
  calerPlaces(); setGardeOn(false);
  await paysage();
  const c = construire(renderer, scene, camera, resize, PLAFOND.appels, PLAFOND.ombres);
  // un peu de chaque, une fois : programmes et tampons sont prêts avant qu'on compte
  c.triangles.montrer(1); c.appels.montrer(Math.min(96, c.appels.max)); c.ombres.montrer(Math.min(8, c.ombres.max));
  let n = 0;
  await images(() => ++n >= 90);
  for (const m of MONTEES) c[m].montrer(0);
  return (charges = c);
}

// ——— un palier ———
type Mesuree = Mesure & Pick<Palier, 'triangles' | 'appels' | 'pixels'> & { bloque: boolean };
async function unPalier(ignore = T.ignore, duree = T.mesure): Promise<Mesuree> {
  for (;;) {
    verifierCoupe();
    await paysage();
    const l = innerWidth, h = innerHeight, e = new Echantillon(ignore, duree), tris: number[] = [], appels: number[] = [];
    let bouge = false;
    await images((t) => {
      if (innerWidth !== l || innerHeight !== h) { bouge = true; return true; }
      const avant = e.durees.length, fini = e.image(t);
      // la carte d'ombre et l'image, comptées par Three.js depuis le début de ce rendu
      if (e.durees.length > avant) { tris.push(renderer.info.render.triangles); appels.push(renderer.info.render.calls); }
      return fini;
    });
    // l'écran a tourné ou la barre de Safari a bougé : ce palier se refait
    if (bouge) { await dormir(500); continue; }
    return { ...mesurer(e.durees), triangles: tris.length ? mediane(tris) : 0, appels: appels.length ? mediane(appels) : 0, pixels: pixels(), bloque: e.bloque };
  }
}

const vite = (m: Mesure) => m.ips.toFixed(0);
/** La scène normale tient-elle 60 ? Rend vrai s'il faut mesurer alors que non. */
async function verifier(): Promise<boolean> {
  for (;;) {
    await paysage();
    ecran.mesure('Vérification', 'Le jeu seul tient-il 60 images par seconde ?');
    const vus = [await unPalier()];
    if (rame(vus[0])) vus.push(await unPalier());
    const d = depart(vus), der = vus[vus.length - 1];
    if (d === 'ok') return false;
    pompe.tenu = true;
    const r = await attendre<'reessayer' | 'quandMeme'>((ok) => {
      void ecran.probleme(d === 'economie'
        ? `Il est bloqué à ${vite(der)} images par seconde. C’est presque toujours le mode économie d’énergie : coupez-le dans Réglages, Batterie, puis réessayez.`
        : `Il fait ${vite(der)} images par seconde, avec ${Math.round(der.lentes * 100)} % d’images lentes. Coupez le mode économie d’énergie (Réglages, Batterie), laissez refroidir le téléphone, puis réessayez.`).then(ok);
    });
    pompe.tenu = false;
    if (r === 'quandMeme') return true;
  }
}

async function refroidir(apres: string): Promise<void> {
  pompe.tenu = true;
  try {
    for (let s = Math.round(T.pause / 1000); s > 0; s--) {
      ecran.mesure('Pause', `Le téléphone refroidit, encore ${s} s. Ensuite : ${apres}.`);
      await dormir(1000);
    }
  } finally { pompe.tenu = false; }
}

async function monter(m: Montee, rang: string, force: boolean): Promise<void> {
  const c = charges![m];
  let j = carnet.ouvrirMontee(m, force), refaite = false, n = 0;
  quoi = m;
  if (m === 'ombres' && !shadowsOn) world.setShadows(true);
  try {
    for (;;) {
      const s = suite(j);
      if (s.fin === 'base' && !refaite) {
        // le téléphone est encore chaud de la montée d'avant : une pause de plus, une seule fois
        refaite = true; quoi = null;
        await refroidir(TITRES[m]);
        j = carnet.ouvrirMontee(m, force); quoi = m;
        continue;
      }
      if (s.fin !== null) { carnet.finir(m, s.fin); quoi = null; return; }
      const der = j.paliers[j.paliers.length - 1];
      n++;
      ecran.mesure(`${TITRES[m]}, montée ${rang}`, `Palier ${n}.${der ? ` Le précédent : ${dire(m, der, null)}, ${vite(der)} images par seconde.` : ' La scène normale.'}`);
      carnet.avant(m, s.k);
      c.montrer(s.k);
      const { bloque, ...p } = await unPalier();
      const axe = j.axe ?? axeDe(m, m === 'triangles' ? p.triangles : m === 'pixels' ? p.pixels : p.appels,
        m === 'triangles' ? c.triangles : m === 'pixels' ? p.pixels / 100 : c.appels, c.max);
      carnet.apres(m, { ...p, k: s.k, passage: s.passage }, axe);
      if (bloque) { carnet.finir(m, 'bloque'); quoi = null; return; }
    }
  } finally {
    c.montrer(0);
    if (m === 'ombres' && !shadowsOn) world.setShadows(false);
  }
}

async function chauffer(m: Montee): Promise<void> {
  const c = charges![m], k = chargeChaleur(carnet.essai!.montees[m]) ?? 0;
  carnet.ouvrirChaleur(m, k); quoi = 'chaleur';
  if (m === 'ombres' && !shadowsOn) world.setShadows(true);
  c.montrer(k);
  try {
    for (let i = 0; i < MINUTES_CHALEUR; i++) {
      const der = carnet.essai!.chaleur!.minutes[i - 1];
      ecran.mesure(`Chaleur, minute ${i + 1} sur ${MINUTES_CHALEUR}`, der ? `La précédente : ${vite(der)} images par seconde.` : `70 % du seuil « ${TITRES[m]} ».`);
      carnet.avant('chaleur', k);
      const saut = i ? 0 : T.ignore, { bloque, ...p } = await unPalier(saut, T.minute - saut);
      carnet.apres('chaleur', { ...p, k, passage: 1 });
      if (bloque) { carnet.finir('chaleur', 'bloque'); quoi = null; return; }
    }
    carnet.finir('chaleur', 'complet'); quoi = null;
  } finally {
    c.montrer(0);
    if (m === 'ombres' && !shadowsOn) world.setShadows(false);
  }
}

// ——— une demande, du bouton au résultat ———
const AVIS: Partial<Record<Fin, string>> = {
  stop: 'Mesure arrêtée. Voici ce qui était déjà mesuré.',
  fond: 'Mesure arrêtée : la page est passée en arrière-plan ou l’écran s’est éteint. Voici ce qui était déjà mesuré.',
  contexte: 'Safari a repris la carte graphique, sans doute faute de mémoire. La page va se recharger, les mesures sont gardées.',
};
function puce(): string {
  const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
  return String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'inconnue').slice(0, 90);
}
async function executer(d: Demande): Promise<string> {
  await preparer();
  verifierCoupe();
  const force = await verifier();
  if (d.quoi === 'chaleur') { await chauffer(d.montee); return ''; }
  const e = carnet.essai;
  if (!d.reprise || !e || e.build !== __BUILD__) {
    carnet.commencer({
      build: __BUILD__, debut: new Date().toISOString(), appareil: appareil(), iphone, navigateur: navigator.userAgent, carte: puce(),
      finesse: pixelRatio, paquets: direPaquets(), court: COURT,
    });
  }
  const reste = carnet.reste();
  for (const m of reste) {
    if (m !== reste[0]) await refroidir(TITRES[m]);
    await monter(m, `${MONTEES.indexOf(m) + 1} sur ${MONTEES.length}`, force);
    verifierCoupe();
  }
  return 'Mesure terminée. Les chiffres sont gardés sur ce téléphone.';
}

let suivante: Demande | null = null;
async function lancer(d: Demande): Promise<void> {
  if (actif) { suivante = d; return; }
  actif = true; coupe = null; pompe.tenu = false;
  let avis = '';
  try { avis = await executer(d); } catch (e) {
    if (e instanceof Arret) avis = AVIS[e.fin] ?? '';
    else { console.error(e); avis = `La page a un défaut et s’est arrêtée : ${(e as Error).message}`; if (quoi) carnet.finir(quoi, 'stop'); }
  }
  quoi = null; actif = false;
  if (suivante) { const s = suivante; suivante = null; void lancer(s); return; }
  // plus rien à mesurer : le jeu ne dessine plus sous le résultat, le téléphone se repose
  if (charges) pompe.tenu = true;
  ecran.resultat(avis);
}
brancher({ lancer: (d) => { void lancer(d); }, arreter: () => couper('stop') });
