// Effets de dérapage : fumée de pneus (sprites recyclés) et traces au sol (quads instanciés en tampon circulaire).
import * as THREE from 'three';

const SMOKE = 36, MARKS = 320;

export interface Effects { skid(x: number, y: number, h: number, strength: number, now: number): void; puff(x: number, y: number, now: number): void; update(now: number): void }

export function buildEffects(scene: THREE.Scene): Effects {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(235,232,228,0.9)'); gr.addColorStop(0.5, 'rgba(225,222,218,0.35)'); gr.addColorStop(1, 'rgba(220,218,214,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const puffs = Array.from({ length: SMOKE }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp);
    return { sp, t0: -1e9, x: 0, z: 0, vx: 0, vz: 0, s: 1, low: false };
  });
  // Traces : petits rectangles sombres posés à plat, orientés selon le cap
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 0.24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17151a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MARKS);
  marks.frustumCulled = false; marks.count = 0; scene.add(marks);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let pn = 0, mn = 0, lastPuff = 0, lx = 1e9, ly = 1e9;

  return {
    // Appelé à chaque pas quand la voiture du joueur glisse ; (x, y, h) = position et cap de la voiture.
    skid(x, y, h, strength, now) {
      const cx = Math.cos(h), cy = Math.sin(h);
      if (Math.hypot(x - lx, y - ly) > 0.55) {
        lx = x; ly = y; q.setFromAxisAngle(up, h);
        for (const side of [0.8, -0.8]) {
          p.set(x - cx * 1.3 - cy * side, 0.035, -(y - cy * 1.3 + cx * side)); m4.compose(p, q, one);
          marks.setMatrixAt(mn % MARKS, m4); mn++;
        }
        marks.count = Math.min(mn, MARKS); marks.instanceMatrix.needsUpdate = true;
      }
      if (now - lastPuff > 45 && strength > 0.35) {
        lastPuff = now; const f = puffs[pn++ % SMOKE], side = pn % 2 ? 0.8 : -0.8;
        f.t0 = now; f.low = false; f.x = x - cx * 1.4 - cy * side; f.z = -(y - cy * 1.4 + cx * side); f.vx = (Math.random() - 0.5) * 0.8; f.vz = (Math.random() - 0.5) * 0.8; f.s = 0.7 + Math.random() * 0.5 + strength * 0.6;
      }
    },
    // Petite bouffée au ras du sol (main qui claque le pavé) : un seul sprite recyclé, bref
    puff(x, y, now) { const f = puffs[pn++ % SMOKE]; f.t0 = now; f.low = true; f.x = x; f.z = -y; f.vx = f.vz = 0; f.s = 0.26; },
    update(now) {
      for (const f of puffs) {
        const a = (now - f.t0) / (f.low ? 320 : 900);
        if (a < 0 || a >= 1) { f.sp.visible = false; continue; }
        f.sp.visible = true; f.sp.position.set(f.x + f.vx * a, f.low ? 0.1 + a * 0.16 : 0.35 + a * 1.1, f.z + f.vz * a);
        const sc = f.s * (0.8 + a * 2.4); f.sp.scale.set(sc, sc, 1); f.sp.material.opacity = 0.55 * (1 - a) * (1 - a);
      }
    },
  };
}
