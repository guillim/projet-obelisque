/* T663 : contre-épreuve de caches.c. Dessine le décor depuis des caméras libres (x, y, z, cap, site), à la finesse d'un téléphone, et note chaque triangle
   qui gagne au moins un pixel.   caches_epreuve <triangles f32x9> <cameras f32x5> <part> <parts> <vus, lus et complétés> ; lancé par caches.py. */
#define LARGE 1688
#define HAUT 780
#define FOYER 720.0f
#define MILIEU_X (LARGE / 2)
#define MILIEU_Y (HAUT / 2)
#include "caches_dessin.h"

typedef struct { float o[3], f[3], r[3], u[3]; } Camera;
static int vue(int i, const Camera *c, float P[8][3]) {
  float *t = T + 9 * i, C[3][3], a[3], b[3], q[3]; const float *o = c->o, *f = c->f, *r = c->r, *u = c->u;
  for (int j = 0; j < 3; j++) { a[j] = t[3 + j] - t[j]; b[j] = t[6 + j] - t[j]; }
  q[0] = a[1] * b[2] - a[2] * b[1]; q[1] = a[2] * b[0] - a[0] * b[2]; q[2] = a[0] * b[1] - a[1] * b[0];
  if (q[0] * (o[0] - t[0]) + q[1] * (o[1] - t[1]) + q[2] * (o[2] - t[2]) <= 0) return 0;
  for (int j = 0; j < 3; j++) { float d[3] = {t[3 * j] - o[0], t[3 * j + 1] - o[1], t[3 * j + 2] - o[2]}; C[j][0] = d[0] * r[0] + d[1] * r[1]; C[j][1] = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; C[j][2] = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; }
  return couper(C, P);
}
int main(int c, char **v) {
  if (c < 6) return 2;
  int m, part = atoi(v[3]), parts = atoi(v[4]); float *E = lire(v[2], &m, 20); ouvrir(v[1], v[5]);
  for (int e = part; e < m; e += parts) {
    float *o = E + 5 * e, cy = cosf(o[3]), sy = sinf(o[3]), cp = cosf(o[4]), sp = sinf(o[4]), P[8][3]; int la = 0, np;
    Camera k = {{o[0], o[1], o[2]}, {cp * cy, cp * sy, sp}, {sy, -cy, 0}, {-sp * cy, -sp * sy, cp}};
    memset(utile, 0, sizeof utile); trier();
    for (int j = 0; j < restants; j++) if ((np = vue(reste[j], &k, P))) la |= peindre(P, np, -1);
#ifndef TOUT
    if (!la) continue;
#endif
    vider(); cadrer();
    for (int b = 0; b * BLOC < n; b++) {
      float *s = S + 4 * b, d[3] = {s[0] - o[0], s[1] - o[1], s[2] - o[2]};
      if (dehors(b, d[0] * k.r[0] + d[1] * k.r[1], d[0] * k.u[0] + d[1] * k.u[1] + d[2] * k.u[2], d[0] * k.f[0] + d[1] * k.f[1] + d[2] * k.f[2])) continue;
      for (int i = b * BLOC; i < n && i < (b + 1) * BLOC; i++) if ((np = vue(i, &k, P))) peindre(P, np, i);
    }
    noter();
  }
  return 0;
}
