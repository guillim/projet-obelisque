// Le banc d'essai des personnages d'ailleurs (T865a, T867a, T868a, T871a) : un seul personnage, à son poste, sa zone ouverte sur le vrai
// paquet, le joueur qui marche et qui occupe le sol comme dans le jeu.
import { type Conduite, type Entree, entreeVide, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { MONTEE } from '@shared/comportements/caracteres/places';
import { POSTES, RANGS } from '@shared/comportements/caracteres/postes';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { COURSE } from '@shared/comportements/caractere';
import { absenter, makePeds, type PedGo, stepPeds } from '@shared/peds';
import { siegesDe } from '@shared/siege';
import { fermerZone, makeProps, ouvrirZone, staticGap, STATICS } from '@shared/world';
import { nomPaquet, type ZoneSim, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

export const DT = 1 / 60;
const N = 42;
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default' });

export async function zone(nom: string) {
  const cat = ZONES.find(z => z.nom === nom)!;
  const paquet = lirePaquet(await decompresser(deBase64(await textes[`../public/zones/${nomPaquet(cat)}`]())), cat);
  return { paquet, ouvre: () => ouvrirZone(paquet.sim as ZoneSim, cat.porte), ferme: () => fermerZone(nom, cat.porte),
    sieges: () => siegesDe(paquet.sim as ZoneSim, paquet.vie as never, paquet.inst) };
}
export const degage = (x: number, y: number): number => Math.min(...STATICS.map(s => staticGap(s, x, y)));

/** Le personnage `qui` seul à agir (les autres ne font rien), posé à son poste (sa zone doit être ouverte), le joueur à (x, y). */
export function essai(qui: number, x: number, y: number) {
  const q = POSTES[qui], peds = makePeds(N), s = makeCaracteres(POSTES), props = makeProps(), go: (PedGo | null)[] = new Array(N).fill(null);
  const e: Entree = { ...entreeVide(), x, y, cx: x, cy: y }, conduites: Conduite[] = POSTES.map((_, i) => i === qui ? CONDUITES[qui] : () => {});
  for (const r of RANGS) absenter(peds[r]);
  const corps = [{ x, y, fast: false }];
  const b = {
    s, e, c: s.c[qui], q,
    /** Le corps qui le joue. */ get p() { return peds[s.c[qui].rang]; },
    pas(): void {
      go.fill(null); stepCaracteres(s, peds, N, go, e, DT, conduites, props);
      corps[0].x = e.x; corps[0].y = e.y; stepPeds(peds, e.vehicule === 0 ? corps : [], DT, go, props, N);
      e.coupe = false;
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    /** Jusqu'à la condition, au plus `max` s ; rend le temps passé. */
    jusqua(f: () => boolean, max: number, quoi = ''): number {
      for (let n = 0; n <= max / DT; n++) { if (f()) return n * DT; b.pas(); }
      throw new Error(`jamais : ${quoi}`);
    },
    /** Le joueur va tout droit jusque-là, à cette vitesse. */
    marche(tx: number, ty: number, v = 1.5, chaque?: () => void): void {
      for (;;) {
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy); if (d < 0.02) break;
        const k = Math.min(1, v * DT / d); e.x += dx * k; e.y += dy * k; e.cx = e.x; e.cy = e.y; e.h = Math.atan2(dy, dx); e.v = v; e.court = v > COURSE; b.pas(); chaque?.();
      }
      e.v = 0; e.court = false;
    },
    /** Posé ailleurs d'un coup (derrière un écran noir). */
    saute(tx: number, ty: number): void { e.x = e.cx = tx; e.y = e.cy = ty; e.v = 0; e.coupe = true; b.pas(); },
    chezLui: (): boolean => Math.hypot(b.p.st.x - q.x, b.p.st.y - q.y) < 0.5,
  };
  // loin d'abord, il est posé ; puis il sort de terre
  e.x = q.x + 30; e.y = q.y; e.coupe = true; b.pas(); b.run(MONTEE);
  if (s.c[qui].rang < 0) throw new Error('sans place');
  b.saute(x, y);
  return b;
}
