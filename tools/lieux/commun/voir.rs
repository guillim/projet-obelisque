// Boucle des triangles de `voisin._voir` (T720). Outil hors ligne : rien de ceci n'entre dans le jeu.
// Compilé par `voir.py` avec rustc seul, sans cargo ni dépendance. Mêmes opérations, dans le même ordre, que `voir.trace_python` :
// l'image rendue est la même au pixel près. Un panic arrête le programme (`-C panic=abort`), il ne traverse jamais l'interface C.

fn petit(t: &[f64]) -> f64 { t[0].min(t[1]).min(t[2]) }
fn grand(t: &[f64]) -> f64 { t[0].max(t[1]).max(t[2]) }

fn tracer(xs: &[f64], ys: &[f64], ws: &[f64], ok: &[u8], larg: usize, haut: usize, qui: &mut [i64]) {
    let mut fond = vec![0.0f64; larg * haut];
    for i in (0..ok.len()).filter(|&i| ok[i] != 0) {
        let (x, y, w) = (&xs[3 * i..3 * i + 3], &ys[3 * i..3 * i + 3], &ws[3 * i..3 * i + 3]);
        // `as i64` coupe vers zéro, comme `int()` de Python
        let (a, b) = (((petit(x) - 0.5) as i64).max(0), ((grand(x) + 0.5) as i64).min(larg as i64 - 1));
        let (c, e) = (((petit(y) - 0.5) as i64).max(0), ((grand(y) + 0.5) as i64).min(haut as i64 - 1));
        let q = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]);
        if q.abs() < 1e-9 || b < a || e < c { continue; }
        let (a, b) = (a as usize, b as usize);
        for l in c as usize..=e as usize {
            let py = l as f64 + 0.5;
            let (z, n) = (&mut fond[l * larg + a..=l * larg + b], &mut qui[l * larg + a..=l * larg + b]);
            for (k, (z, n)) in z.iter_mut().zip(n).enumerate() {
                let px = (a + k) as f64 + 0.5;
                let u = ((y[1] - y[2]) * (px - x[2]) + (x[2] - x[1]) * (py - y[2])) / q;
                let v = ((y[2] - y[0]) * (px - x[2]) + (x[0] - x[2]) * (py - y[2])) / q;
                let r = 1.0 - u - v;
                let p = u * w[0] + v * w[1] + r * w[2];
                if u >= -1e-6 && v >= -1e-6 && r >= -1e-6 && p > *z { *z = p; *n = i as i64; }
            }
        }
    }
}

/// `x`, `y`, `w` : 3 nombres par triangle ; `ok` : 1 octet par triangle ; `qui` : `larg` × `haut` cases, déjà à -1.
///
/// # Safety
/// Les tableaux ont ces tailles, `qui` n'en chevauche aucun (`voir.trace_rust` le vérifie).
#[no_mangle]
pub unsafe extern "C" fn tracer_c(n: usize, x: *const f64, y: *const f64, w: *const f64, ok: *const u8, larg: usize, haut: usize, qui: *mut i64) {
    use std::slice::{from_raw_parts as lire, from_raw_parts_mut as ecrire};
    tracer(lire(x, 3 * n), lire(y, 3 * n), lire(w, 3 * n), lire(ok, n), larg, haut, ecrire(qui, larg * haut));
}
