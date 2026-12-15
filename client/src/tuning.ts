// Panneau de réglages : curseurs pour la conduite et la caméra, export JSON.
import { CAR_RANGES, DEFAULT_CAR, type CarConfig } from '@shared/car';

export interface CamConfig { dist: number; height: number; lookAhead: number; stiffness: number; fov: number; fovBoost: number }
export const DEFAULT_CAM: CamConfig = { dist: 8.6, height: 3.7, lookAhead: 5, stiffness: 4.5, fov: 60, fovBoost: 14 };
const CAM_RANGES: Record<keyof CamConfig, [number, number, number]> = {
  dist: [4, 18, 0.2], height: [1.5, 10, 0.1], lookAhead: [0, 14, 0.5], stiffness: [1, 12, 0.5], fov: [40, 85, 1], fovBoost: [0, 30, 1],
};

const LABELS: Record<string, string> = {
  maxSpeed: 'Vitesse max (m/s)', accel: 'Accélération', brake: 'Freinage', reverseAccel: 'Accélération arrière', maxReverse: 'Vitesse arrière max',
  drag: 'Résistance de l\'air', rolling: 'Frein moteur', wheelbase: 'Empattement', steerMax: 'Braquage max', steerFalloff: 'Braquage à haute vitesse',
  steerResponse: 'Réactivité du volant', grip: 'Adhérence', gripHandbrake: 'Adhérence en drift', slideStart: 'Seuil de glisse', slideGrip: 'Adhérence en glisse',
  handbrakeDrag: 'Frein du drift', restitution: 'Rebond aux chocs',
  dist: 'Distance caméra', height: 'Hauteur caméra', lookAhead: 'Regard vers l\'avant', stiffness: 'Raideur caméra', fov: 'Champ de vision', fovBoost: 'Effet de vitesse',
};

const KEY = 'obelisque.tuning.v1';
export const car: CarConfig = { ...DEFAULT_CAR };
export const cam: CamConfig = { ...DEFAULT_CAM };

function load(): void {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return;
    const o = JSON.parse(raw);
    for (const k in car) if (typeof o.car?.[k] === 'number') (car as unknown as Record<string, number>)[k] = o.car[k];
    for (const k in cam) if (typeof o.cam?.[k] === 'number') (cam as unknown as Record<string, number>)[k] = o.cam[k];
  } catch { /* stockage indisponible : valeurs par défaut */ }
}
function save(): void { try { localStorage.setItem(KEY, JSON.stringify({ car, cam })); } catch { /* ignoré */ } }

export function initTuning(): void {
  load();
  const panel = document.getElementById('panel')!, rows = document.getElementById('pRows')!;
  const out = document.getElementById('pOut') as HTMLTextAreaElement;
  const build = () => {
    rows.innerHTML = '';
    const section = (title: string, obj: Record<string, number>, ranges: Record<string, [number, number, number]>) => {
      const h = document.createElement('h3'); h.textContent = title; rows.appendChild(h);
      for (const k of Object.keys(obj)) {
        const [min, max, step] = ranges[k];
        const row = document.createElement('div'); row.className = 'row';
        const label = document.createElement('label'); const name = document.createElement('span'); name.textContent = LABELS[k] ?? k;
        const val = document.createElement('b'); val.textContent = String(obj[k]); label.append(name, val);
        const r = document.createElement('input'); r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(obj[k]);
        r.addEventListener('input', () => { obj[k] = parseFloat(r.value); val.textContent = r.value; save(); });
        row.append(label, r); rows.appendChild(row);
      }
    };
    section('Conduite', car as unknown as Record<string, number>, CAR_RANGES);
    section('Caméra', cam as unknown as Record<string, number>, CAM_RANGES);
  };
  build();
  document.getElementById('gear')!.addEventListener('click', () => panel.classList.toggle('open'));
  document.getElementById('pClose')!.addEventListener('click', () => panel.classList.remove('open'));
  document.getElementById('pReset')!.addEventListener('click', () => { Object.assign(car, DEFAULT_CAR); Object.assign(cam, DEFAULT_CAM); save(); build(); });
  document.getElementById('pCopy')!.addEventListener('click', async e => {
    const txt = JSON.stringify({ car, cam });
    const btn = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copié ✓'; }
    catch { out.style.display = 'block'; out.value = txt; out.focus(); out.select(); btn.textContent = 'Sélectionne et copie ↓'; }
    setTimeout(() => { btn.textContent = 'Copier les réglages'; }, 2500);
  });
  addEventListener('keydown', e => { if (e.code === 'KeyT') panel.classList.toggle('open'); });
}
