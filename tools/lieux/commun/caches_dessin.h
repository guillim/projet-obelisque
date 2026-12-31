/* T717 : ce que partagent caches.c et caches_epreuve.c, un tampon de profondeur logiciel qui ne travaille que là où il peut encore apprendre quelque chose.
   Un triangle déjà vu n'a plus rien à prouver : une vue où aucun triangle encore jamais vu ne tombe est sautée, et dans les autres on ne dessine que les
   tuiles qu'ils touchent. Dans ces tuiles tous les triangles passent, dans le même ordre et avec les mêmes flottants : le résultat est celui du dessin entier.
   `vu` est un fichier partagé par les parts : on n'y écrit que des 1, l'ordre des parts ne compte donc pas.
   Avec -DTOUT (essai_calculs.py) rien n'est sauté : le témoin.
   À définir avant : LARGE, HAUT (pixels), FOYER (pixels), MILIEU_X, MILIEU_Y. */
#include <fcntl.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>
#define PRES 0.25f
#define TUILE 16
#define TX ((LARGE + TUILE - 1) / TUILE)
#define TY ((HAUT + TUILE - 1) / TUILE)
#define BLOC 16
static float *T, *N, *Z, *S; static int *Q, *vu, *reste, n, restants; static float bords[4]; static unsigned char utile[TY][TX];

static void *lire(const char *nom, int *nb, int taille) {
  FILE *f = fopen(nom, "rb"); if (!f || fread(nb, 4, 1, f) != 1) exit(1);
  void *v = malloc((size_t)*nb * taille); if (fread(v, taille, *nb, f) != (size_t)*nb) exit(1);
  fclose(f); return v;
}
static void ouvrir(const char *triangles, const char *vus) {
  T = lire(triangles, &n, 36); N = malloc((size_t)n * 16); Z = malloc(LARGE * HAUT * 4); Q = malloc(LARGE * HAUT * 4); reste = malloc((size_t)n * 4);
  int d = open(vus, O_RDWR); vu = mmap(0, (size_t)n * 4, PROT_READ | PROT_WRITE, MAP_SHARED, d, 0); if (d < 0 || vu == MAP_FAILED) exit(1);
  for (int i = 0; i < n; i++) if (!vu[i]) reste[restants++] = i;
  S = malloc((size_t)(n / BLOC + 1) * 16);                                      /* une boule (centre, rayon) autour de chaque suite de BLOC triangles */
  for (int b = 0; b * BLOC < n; b++) {
    float *t = T + 9 * b * BLOC, *s = S + 4 * b, d = 0; int m = 3 * (n - b * BLOC < BLOC ? n - b * BLOC : BLOC);
    for (int g = 0; g < 3; g++) { float u = t[g], w = t[g]; for (int j = 1; j < m; j++) { u = fminf(u, t[3 * j + g]); w = fmaxf(w, t[3 * j + g]); } s[g] = (u + w) / 2; }
    for (int j = 0; j < m; j++) { float x = t[3 * j] - s[0], y = t[3 * j + 1] - s[1], z = t[3 * j + 2] - s[2]; d = fmaxf(d, x * x + y * y + z * z); }
    s[3] = sqrtf(d) * 1.001f + 0.01f;
  }
}
/* Les bords des tuiles utiles, vus de l'œil, en tangentes (gauche, droite, bas, haut), avec deux pixels de marge. */
static void cadrer(void) {
  int h0 = TX, h1 = -1, v0 = TY, v1 = -1;
  for (int v = 0; v < TY; v++) for (int h = 0; h < TX; h++) if (utile[v][h]) { if (h < h0) h0 = h; if (h > h1) h1 = h; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  bords[0] = (h0 * TUILE - 2 - MILIEU_X) / (FOYER); bords[1] = ((h1 + 1) * TUILE + 2 - MILIEU_X) / (FOYER); bords[2] = (MILIEU_Y - (v1 + 1) * TUILE - 2) / (FOYER); bords[3] = (MILIEU_Y - v0 * TUILE + 2) / (FOYER);
}
/* Le bloc b (centre à droite `x`, en haut `y`, devant `z`) tombe tout entier derrière l'œil ou hors de ces bords : aucun de ses triangles n'y peindrait rien. */
static int dehors(int b, float x, float y, float z) {
#ifdef TOUT
  return 0;
#endif
  float r = S[4 * b + 3], *k = bords; if (z + r < PRES) return 1;
#define HORS(a, k) ((a) > r * sqrtf(1 + (k) * (k)))
  return HORS(k[0] * z - x, k[0]) || HORS(x - k[1] * z, k[1]) || HORS(k[2] * z - y, k[2]) || HORS(y - k[3] * z, k[3]);
}
static void trier(void) {
#ifdef TOUT
  return;
#endif
  int k = 0; for (int j = 0; j < restants; j++) if (!vu[reste[j]]) reste[k++] = reste[j]; restants = k;
}

/* Le triangle vu de l'œil (droite, haut, devant), coupé au plan proche : nombre de sommets, 0 s'il est derrière. */
static int couper(float C[3][3], float P[8][3]) {
  int np = 0; if (C[0][2] < PRES && C[1][2] < PRES && C[2][2] < PRES) return 0;
  for (int j = 0; j < 3; j++) {
    float *a = C[j], *b = C[(j + 1) % 3];
    if (a[2] >= PRES) memcpy(P[np++], a, 12);
    if ((a[2] >= PRES) != (b[2] >= PRES)) { float s = (PRES - a[2]) / (b[2] - a[2]); for (int g = 0; g < 3; g++) P[np][g] = a[g] + s * (b[g] - a[g]); np++; }
  }
  return np;
}
/* i >= 0 : dessine le triangle i dans les tuiles utiles ; i < 0 : note les tuiles qu'il touche. Rend 1 si l'une au moins est à l'écran. */
static int peindre(float P[8][3], int np, int i) {
  int la = 0;
  for (int j = 1; j + 1 < np; j++) {
    float X[3], Y[3], W[3], *p[3] = {P[0], P[j], P[j + 1]};
    for (int g = 0; g < 3; g++) { W[g] = 1 / p[g][2]; X[g] = MILIEU_X + FOYER * p[g][0] * W[g]; Y[g] = MILIEU_Y - FOYER * p[g][1] * W[g]; }
    float a = Y[1] - Y[2], b = X[2] - X[1], c = Y[2] - Y[0], d = X[0] - X[2], A = a * (X[0] - X[2]) + b * (Y[0] - Y[2]); if (fabsf(A) < 1e-7f) continue;
    float x0 = fminf(X[0], fminf(X[1], X[2])), x1 = fmaxf(X[0], fmaxf(X[1], X[2])), y0 = fminf(Y[0], fminf(Y[1], Y[2])), y1 = fmaxf(Y[0], fmaxf(Y[1], Y[2]));
    if (x1 < 0 || x0 >= LARGE || y1 < 0 || y0 >= HAUT) continue;
    int a0 = x0 < 0 ? 0 : (int)x0, a1 = x1 >= LARGE ? LARGE - 1 : (int)x1, b0 = y0 < 0 ? 0 : (int)y0, b1 = y1 >= HAUT ? HAUT - 1 : (int)y1;
    la = 1;
    for (int v = b0 / TUILE; v <= b1 / TUILE; v++) {
      if (i < 0) { memset(&utile[v][a0 / TUILE], 1, a1 / TUILE - a0 / TUILE + 1); continue; }
      int ya = v * TUILE < b0 ? b0 : v * TUILE, yb = v * TUILE + TUILE - 1 > b1 ? b1 : v * TUILE + TUILE - 1;
      for (int h = a0 / TUILE; h <= a1 / TUILE; h++) {
        if (!utile[v][h]) continue;
        int xa = h * TUILE < a0 ? a0 : h * TUILE, xb = h * TUILE + TUILE - 1 > a1 ? a1 : h * TUILE + TUILE - 1;
        for (int y = ya; y <= yb; y++) {
          float dy = y + 0.5f - Y[2], bu = b * dy, bw = d * dy, *z0 = Z + y * LARGE; int *q0 = Q + y * LARGE;
          for (int x = xa; x <= xb; x++) {
            float dx = x + 0.5f - X[2], u = (a * dx + bu) / A, w = (c * dx + bw) / A, z = 1 - u - w, D = u * W[0] + w * W[1] + z * W[2];
            int ici = !(u < 0) & !(w < 0) & !(z < 0) & (D > z0[x]);
            z0[x] = ici ? D : z0[x]; q0[x] = ici ? i : q0[x];
          }
        }
      }
    }
  }
  return la;
}
static void vider(void) {
#ifdef TOUT
  memset(utile, 1, sizeof utile);
#endif
  for (int v = 0; v < TY; v++) for (int h = 0; h < TX; h++) if (utile[v][h])
    for (int y = v * TUILE; y < HAUT && y < (v + 1) * TUILE; y++) { int l = (h + 1) * TUILE > LARGE ? LARGE - h * TUILE : TUILE; memset(Z + y * LARGE + h * TUILE, 0, l * 4); memset(Q + y * LARGE + h * TUILE, 255, l * 4); }
}
static void noter(void) {
#ifdef SEUIL
  /* B1066 : un triangle n'est vu que s'il couvre plus de SEUIL pixels d'une même image. */
  static int *compte; if (!compte) compte = calloc(n + 1, sizeof(int));
#endif
  for (int v = 0; v < TY; v++) for (int h = 0; h < TX; h++) if (utile[v][h])
    for (int y = v * TUILE; y < HAUT && y < (v + 1) * TUILE; y++) for (int x = h * TUILE; x < LARGE && x < (h + 1) * TUILE; x++) { int q = Q[y * LARGE + x]; 
#ifdef SEUIL
      if (q >= 0 && !vu[q] && ++compte[q] > SEUIL) vu[q] = 1; }
  for (int j = 0; j < restants; j++) compte[reste[j]] = 0;
#else
      if (q >= 0 && !vu[q]) vu[q] = 1; }
#endif
}
