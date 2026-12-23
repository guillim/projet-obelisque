// Chronomètre du « Tour de l'Obélisque » : un tour = franchir la ligne de départ après
// avoir tourné d'au moins ~un tour complet autour du centre, dans un sens ou dans l'autre.
import * as det from './maths';
import { START_LINE } from './world';

export interface LapState {
  running: boolean; time: number; turned: number; lastAngle: number;
  best: number | null; last: number | null; justFinished: boolean;
}

export function makeLap(): LapState {
  return { running: false, time: 0, turned: 0, lastAngle: 0, best: null, last: null, justFinished: false };
}

export function stepLap(l: LapState, px: number, py: number, x: number, y: number, dt: number): void {
  l.justFinished = false;
  const a = det.atan2(y, x);
  if (l.running) {
    let d = a - l.lastAngle;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    l.turned += d;
    l.time += dt;
  }
  l.lastAngle = a;
  const crossed = (py < START_LINE.y) !== (y < START_LINE.y) && x >= START_LINE.x0 && x <= START_LINE.x1 && px >= START_LINE.x0 - 2;
  if (crossed) {
    if (l.running && Math.abs(l.turned) > Math.PI * 1.9) {
      l.last = l.time;
      if (l.best === null || l.time < l.best) l.best = l.time;
      l.justFinished = true;
    }
    l.running = true; l.time = 0; l.turned = 0;
  }
}

export function fmtTime(t: number | null): string {
  if (t === null) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
