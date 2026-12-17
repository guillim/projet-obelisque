// Simplification par régions (tête, mains, pieds, corps) avec bords et ourlets verrouillés, pour deux niveaux de détail.
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
await MeshoptSimplifier.ready;
const dir = process.argv[2], meta = JSON.parse(fs.readFileSync(dir + '/decim.json', 'utf8'));
const buf = fs.readFileSync(dir + '/decim.bin'); let o = 0;
const f32 = n => { const a = new Float32Array(buf.buffer, buf.byteOffset + o, n); o += n * 4; return a; };
const u32 = n => { const a = new Uint32Array(buf.buffer, buf.byteOffset + o, n); o += n * 4; return a; };
const pos = f32(meta.nv * 3), att = f32(meta.nv * 2), out = {};
const regions = meta.regions.map(r => u32(r.n));
const lock = fs.existsSync(dir + '/decim.lock') ? new Uint8Array(fs.readFileSync(dir + '/decim.lock')) : null;   // sommets des ourlets, gardés tels quels
// au loin, les sous-régions des ourlets sont refondues (tete12 → tete) : les ourlets n'y comptent plus
const merged = {}; meta.regions.forEach((r, k) => { const nm = r.name.replace(/\d+$/, ''); (merged[nm] ??= { name: nm, n: 0, hi: r.hi, lo: r.lo, parts: [] }); merged[nm].n += r.n; merged[nm].parts.push(regions[k]); });
const loRegions = Object.values(merged).map(m => { const a = new Uint32Array(m.n); let o2 = 0; for (const q of m.parts) { a.set(q, o2); o2 += q.length; } return [m, a]; });
for (const lod of ['hi', 'lo']) {
  const all = [];
  (lod === 'hi' ? meta.regions.map((r, k) => [r, regions[k]]) : loRegions).forEach(([r, reg]) => {
    const target = Math.max(12, Math.floor(r.n * r[lod] / 3) * 3);
    const [idx, err] = MeshoptSimplifier.simplifyWithAttributes(reg, pos, 3, att, 2, [0.5, 0.5], lod === 'hi' ? lock : null, target, 0.05, ['LockBorder']);
    console.log(lod, r.name, r.n / 3, '→', idx.length / 3, 'err', err.toFixed(4)); all.push(...idx);
  });
  out[lod] = all;
}
fs.writeFileSync(dir + '/decim.out.json', JSON.stringify(out));
