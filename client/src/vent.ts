// Le vent de la tempête du campement (shared/tempete.ts, jeu/tempete.ts), fait par le code. Modèle : techno.ts — des voix tenues,
// toutes tirées du bruit commun (audio.ts), créées quand on entre à portée ; ensuite AUCUN nœud, seulement des automations ; au-delà
// de 30 m, tout est arrêté et débranché.
// Pour un haut-parleur de téléphone, qui ne rend presque rien sous 200 Hz : ce sont le hurlement et le sable qui portent, pas le
// grondement. Le bruit commun dure une seconde et se répète : chaque voix le lit à sa vitesse (0,61 ; 0,83 ; 1,0), et la boucle ne
// s'entend pas.
import { coupures, sonCommun } from './audio';

/** Portée (m), niveau d'ensemble, niveaux des voix au plus fort, intervalle minimum entre deux claquements (s). */
export const VENT = { portee: 30, volume: 0.9, grondement: 0.25, hurlement: 0.16, second: 0.08, sable: 0.07, claque: 0.2, entreClaques: 0.8 } as const;
interface Voix { bus: GainNode; gr: GainNode; hu: GainNode; huF: BiquadFilterNode; se: GainNode; seF: BiquadFilterNode; sa: GainNode; cl: GainNode; arreter(at: number): void }
let v: Voix | null = null, derniereClaque = -1e9;
coupures.push(() => { if (v) v.bus.gain.value = 0; });

function creer(c: BaseAudioContext, bruit: AudioBuffer): Voix {
  const gain = (x = 0) => { const g = c.createGain(); g.gain.value = x; return g; };
  const filtre = (type: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const source = (vitesse: number) => { const s = c.createBufferSource(); s.buffer = bruit; s.loop = true; s.playbackRate.value = vitesse; return s; };
  const bus = gain(0); bus.connect(c.destination);
  const s1 = source(0.61), s2 = source(0.83), s3 = source(1.0);
  // grondement : passe-bas 220 Hz
  const grF = filtre('lowpass', 220, 0.7), gr = gain(); s1.connect(grF).connect(gr).connect(bus);
  // hurlement : passe-bande étroit qui glisse avec les rafales
  const huF = filtre('bandpass', 350, 6), hu = gain(); s2.connect(huF).connect(hu).connect(bus);
  // second hurlement, à droite, une quinte au-dessus, en retard de 0,8 s
  const seF = filtre('bandpass', 525, 9), seD = c.createDelay(1), se = gain(), seP = c.createStereoPanner(); seD.delayTime.value = 0.8; seP.pan.value = 0.6;
  s3.connect(seF).connect(seD).connect(se).connect(seP).connect(bus);
  // sable sur la toile : passe-haut 3 200 Hz, tremblé à 11 Hz
  const saF = filtre('highpass', 3200, 0.7), saT = gain(0.5), sa = gain(), lfo = c.createOscillator(), lfoG = gain(0.5); lfo.frequency.value = 11;
  lfo.connect(lfoG).connect(saT.gain); s3.connect(saF).connect(saT).connect(sa).connect(bus);
  // claquements des toiles : une voix tenue, muette, qu'on ouvre un instant au sommet d'une rafale (aucun nœud par claquement)
  const clF = filtre('bandpass', 1500, 0.8), cl = gain(); s2.connect(clF).connect(cl).connect(bus);
  const sources: AudioScheduledSourceNode[] = [s1, s2, s3, lfo];
  for (const s of sources) s.start();
  return { bus, gr, hu, huF, se, seF, sa, cl,
    arreter(at) { for (const s of sources) s.stop(at); s1.onended = () => { for (const n of [bus, grF, gr, huF, hu, seF, seD, se, seP, saF, saT, sa, lfoG, clF, cl, ...sources]) n.disconnect(); }; } };
}

/** Une fois par image : vent w et rafale r (0 à 1), d : distance du joueur au camp (m). Rien n'est créé hors de portée ni sans vent. */
export function majVent(w: number, r: number, d: number, son = sonCommun()): void {
  if (!son) return;
  const c = son.ctx, now = c.currentTime;
  if (!v) { if (d > VENT.portee || w < 0.01) return; v = creer(c, son.bruit); }
  if (d > VENT.portee || w < 0.005) { const j = v; j.bus.gain.setTargetAtTime(0, now, 0.1); j.arreter(now + 0.5); v = null; return; }
  const T = 0.15;
  v.bus.gain.setTargetAtTime(VENT.volume, now, T);
  v.gr.gain.setTargetAtTime(VENT.grondement * w, now, T);
  v.hu.gain.setTargetAtTime(VENT.hurlement * w * (0.6 + 0.4 * r), now, T); v.huF.frequency.setTargetAtTime(350 + 550 * r, now, T);
  v.se.gain.setTargetAtTime(VENT.second * w, now, T); v.seF.frequency.setTargetAtTime((350 + 550 * r) * 1.5, now, T);
  v.sa.gain.setTargetAtTime(VENT.sable * w * w, now, T);
  // un claquement au plus toutes les 0,8 s, au sommet d'une rafale, quand le vent est fort
  if (w > 0.6 && r > 0.85 && now - derniereClaque > VENT.entreClaques) {
    derniereClaque = now; const g = v.cl.gain; g.cancelScheduledValues(now); g.setValueAtTime(0.0001, now);
    g.linearRampToValueAtTime(VENT.claque * w, now + 0.01); g.exponentialRampToValueAtTime(0.0001, now + 0.18);
  }
}
export const ventSouffle = () => v !== null;
