// Le bain de gong de la grande tente (shared/gong.ts : la partition ; jeu/tente.ts : quand il joue). Fait par le code, sans fichier ni
// air existant. Modèle : techno.ts : des voix tenues créées une fois à l'entrée (deux gongs de huit partiels à deux sinus, un bourdon,
// quatre voix de carillon), AUCUN nœud par coup, seulement des automations ; tout est arrêté et débranché à la sortie.
// Pour un haut-parleur de téléphone : les partiels du milieu (250 à 500 Hz) portent l'essentiel, et le bourdon a sa quinte à 294 Hz.
import { BOURDON, CARILLON, carillonsEntre, coupsEntre, GONGS, noteCarillon, PARTIELS, battement, VOLUME_GONG } from '@shared/festival-gong';
import { coupures, sonCommun } from './audio';

export interface Bain {
  /** Un coup du gong g, de force f, à l'instant `at` du contexte. */
  coup(g: number, f: number, at: number): void;
  /** Un passage du carillon à partir de `at`. */
  carillon(at: number): void;
  arreter(at: number): void;
}
/** Les voix, tenues. `dest` reçoit le mélange. */
export function creerBain(c: BaseAudioContext, dest: AudioNode, now: number): Bain {
  const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const osc = (f: number) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; return o; };
  const pan = (p: number) => { const s = c.createStereoPanner(); s.pan.value = p; return s; };
  const mix = gain(1); mix.connect(dest);
  const sources: OscillatorNode[] = [], noeuds: AudioNode[] = [mix];
  // deux gongs : par partiel, deux sinus (le second décalé, à 50 %) dans un gain qui porte l'enveloppe
  const partiels = GONGS.map(G => {
    const p = pan(G.pan); p.connect(mix); noeuds.push(p);
    return PARTIELS.rapport.map(r => {
      const g = gain(), o1 = osc(G.f * r), o2 = osc(G.f * r + battement(r)), m = gain(0.5);
      o1.connect(g); o2.connect(m).connect(g); g.connect(p); sources.push(o1, o2); noeuds.push(g, m); return g;
    });
  });
  // bourdon : entre lentement
  const bg = gain(); bg.connect(mix); noeuds.push(bg);
  BOURDON.f.forEach((f, i) => { const o = osc(f), g = gain(BOURDON.poids[i]); o.connect(g).connect(bg); sources.push(o); noeuds.push(g); });
  bg.gain.setValueAtTime(0, now); bg.gain.setTargetAtTime(BOURDON.niveau, now, BOURDON.entree / 3);
  // carillon : quatre voix prises à tour de rôle, de gauche à droite
  const voix = Array.from({ length: CARILLON.voix }, () => { const o = osc(noteCarillon(0)), g = gain(), p = pan(0); o.connect(g).connect(p).connect(mix); sources.push(o); noeuds.push(g, p); return { o, g, p }; });
  for (const s of sources) s.start(now);
  return {
    coup(gi, f, at) {
      const P = partiels[gi];
      for (let i = 0; i < P.length; i++) {
        const r = PARTIELS.rapport[i], m = PARTIELS.montee[i];
        // on repart de la valeur en cours : jamais de clic
        P[i].gain.setTargetAtTime(PARTIELS.niveau[i] * Math.pow(f, 1 + 0.25 * (r - 1)), at, m / 2.5);
        P[i].gain.setTargetAtTime(0, at + 1.6 * m, PARTIELS.declin[i]);
      }
    },
    carillon(at) {
      for (let k = 0; k < CARILLON.n; k++) {
        const v = voix[k % CARILLON.voix], t = at + k * CARILLON.pas;
        v.o.frequency.setValueAtTime(noteCarillon(k), t); v.p.pan.setValueAtTime(-0.6 + 1.2 * k / (CARILLON.n - 1), t);
        v.g.gain.setTargetAtTime(CARILLON.niveau, t, 0.004); v.g.gain.setTargetAtTime(0, t + 0.012, CARILLON.declin / 3);
      }
    },
    arreter(at) {
      for (const s of sources) s.stop(at);
      sources[0].onended = () => { for (const n of [...noeuds, ...sources]) n.disconnect(); };
    },
  };
}

// --- En jeu : `t` est le temps de la partition (s depuis le début d'`eveil`, négatif avant) ; `actif` : dans la tente.
interface Etat { b: Bain; bus: GainNode }
let jeu: Etat | null = null, suivant = 0, niveauEnCours = -1, inscrit = false;
// la coupure générale (muteAudio) est inscrite au premier bain seulement : les essais qui simulent `audio` n'ont pas `coupures`
const inscrire = () => { if (inscrit) return; inscrit = true; coupures.push(() => { if (jeu) jeu.bus.gain.value = 0; }); };
/** Une fois par image. `niveau` : 0..1, le fondu d'entrée et de sortie. Rien n'est créé hors de la tente. */
export function majGong(actif: boolean, t: number, niveau = 1, son = sonCommun()): void {
  if (!son) return;
  const c = son.ctx, now = c.currentTime;
  if (!actif) {
    if (!jeu) return;
    const j = jeu; j.bus.gain.setTargetAtTime(0, now, 0.15); j.b.arreter(now + 0.8);
    setTimeout(() => j.bus.disconnect(), 1000); jeu = null; niveauEnCours = -1; return;
  }
  if (!jeu) {
    const bus = c.createGain(); bus.gain.value = 0; bus.connect(c.destination);
    inscrire(); jeu = { b: creerBain(c, bus, now), bus }; suivant = t; niveauEnCours = -1;
  }
  const j = jeu;
  if (Math.abs(niveau - niveauEnCours) > 0.004) { niveauEnCours = niveau; j.bus.gain.setTargetAtTime(VOLUME_GONG * niveau, now, 0.25); }
  // page en veille ou son coupé : au retour, on reprend la partition sans rattraper les coups manqués
  const de = Math.max(suivant, t), a = t + 0.3;
  if (a > de) {
    coupsEntre(de, a, (tc, k) => j.b.coup(k.g, k.f, now + (tc - t)));
    carillonsEntre(de, a, tc => j.b.carillon(now + (tc - t)));
    suivant = a;
  }
}
export const bainJoue = () => jeu !== null;
