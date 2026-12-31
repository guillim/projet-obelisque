/* T570 : quels triangles voit-on d'au moins un des yeux ? Tampon de profondeur logiciel, quatre vues de 90 degrés par œil, faces avant seules comme dans le jeu.
   caches <triangles> <yeux> <part> <parts> <vus, lus et complétés> ; lancé par caches.py. */
#ifndef R
#define R 400
#endif
/* T663 : FOC (demi-focale, en parts de R) et HORIZON règlent le champ ; POINTS garde aussi un triangle dont un point passe l'épreuve de profondeur sans couvrir de centre de pixel. */
#ifndef FOC
#define FOC 0.5f
#endif
#ifndef HORIZON
#define HORIZON 0.62f
#endif
#define LARGE R
#define HAUT R
#define FOYER (R * FOC)
#define MILIEU_X (R / 2)
#define MILIEU_Y (R * HORIZON)
#include "caches_dessin.h"

static int face(int i, const float *o) { const float *q = N + 4 * i; return !(q[0] * o[0] + q[1] * o[1] + q[2] * o[2] <= q[3]); }
static int vue(int i, const float *o, float dx, float dy, float P[8][3]) {
  float *t = T + 9 * i, C[3][3];
  for (int j = 0; j < 3; j++) { float x = t[3 * j] - o[0], y = t[3 * j + 1] - o[1]; C[j][2] = x * dx + y * dy; C[j][0] = x * dy - y * dx; C[j][1] = t[3 * j + 2] - o[2]; }
  return couper(C, P);
}
/* Le point k du triangle i (trois sommets, trois milieux, le centre, rentrés de 3 %) : son pixel et 1 / profondeur, ou 0 hors de l'image. */
static int point(int i, int k, const float *o, float dx, float dy, int *I, float *W) {
  float *t = T + 9 * i, G[3] = {(t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, (t[2] + t[5] + t[8]) / 3}, M[3];
  for (int g = 0; g < 3; g++) { float m = k == 6 ? G[g] : k < 3 ? t[3 * k + g] : (t[3 * (k - 3) + g] + t[3 * ((k - 2) % 3) + g]) / 2; M[g] = m + 0.03f * (G[g] - m); }
  float x = M[0] - o[0], y = M[1] - o[1], z = x * dx + y * dy; if (z < PRES) return 0;
  *W = 1 / z; int X = (int)floorf(MILIEU_X + FOYER * (x * dy - y * dx) * *W), Y = (int)floorf(MILIEU_Y - FOYER * (M[2] - o[2]) * *W);
  *I = Y * R + X; return X >= 0 && X < R && Y >= 0 && Y < R;
}
int main(int c, char **v) {
  if (c < 6) return 2;
  int m, part = atoi(v[3]), parts = atoi(v[4]); float *E = lire(v[2], &m, 12); ouvrir(v[1], v[5]);
  for (int i = 0; i < n; i++) {
    float *t = T + 9 * i, *q = N + 4 * i, a[3], b[3];
    for (int j = 0; j < 3; j++) { a[j] = t[3 + j] - t[j]; b[j] = t[6 + j] - t[j]; }
    q[0] = a[1] * b[2] - a[2] * b[1]; q[1] = a[2] * b[0] - a[0] * b[2]; q[2] = a[0] * b[1] - a[1] * b[0]; q[3] = q[0] * t[0] + q[1] * t[1] + q[2] * t[2];
  }
  /* les yeux dans un ordre dispersé : presque tout est vu dès les premiers, les suivants n'ont plus que le reste à chercher */
  int saut = m * 0.618; for (int a, b, r; ; saut++) { for (a = m, b = saut; b; r = a % b, a = b, b = r); if (a == 1) break; }
  for (int e = part; e < m; e += parts) {
    float *o = E + 3 * ((long)e * saut % m), P[8][3]; trier();
    for (int d = 0; d < 4; d++) {
      float dx = d == 0 ? 1 : d == 2 ? -1 : 0, dy = d == 1 ? 1 : d == 3 ? -1 : 0; int la = 0, np;
      memset(utile, 0, sizeof utile);
      for (int j = 0; j < restants; j++) if (!vu[reste[j]] && face(reste[j], o) && (np = vue(reste[j], o, dx, dy, P))) {
        la |= peindre(P, np, -1);
#ifdef POINTS
        int I; float W; for (int k = 0; k < 7; k++) if (point(reste[j], k, o, dx, dy, &I, &W)) la = utile[I / R / TUILE][I % R / TUILE] = 1;
#endif
      }
#ifndef TOUT
      if (!la) continue;
#endif
      vider(); cadrer();
      for (int b = 0; b * BLOC < n; b++) {
        float *s = S + 4 * b, x = s[0] - o[0], y = s[1] - o[1]; if (dehors(b, x * dy - y * dx, s[2] - o[2], x * dx + y * dy)) continue;
        for (int i = b * BLOC; i < n && i < (b + 1) * BLOC; i++) if (face(i, o) && (np = vue(i, o, dx, dy, P))) peindre(P, np, i);
      }
      noter();
#ifdef POINTS
      for (int j = 0; j < restants; j++) {
        int i = reste[j], I; float W; if (vu[i] || !face(i, o)) continue;
        for (int k = 0; k < 7 && !vu[i]; k++) if (point(i, k, o, dx, dy, &I, &W) && W * 1.005f >= Z[I]) vu[i] = 1;
      }
#endif
    }
  }
  return 0;
}
