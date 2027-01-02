"""Les salons de thé et les marchands de thé posés tout seuls (T1052). Contrat : `garnitures.py`. On s'assoit dans le salon ; chez le marchand on achète debout, devant le mur de boîtes."""
from garnir_asiatique import etaler
from garnitures import SOL, rampes, salle

COMMERCES = {'salonthe': 'salon', 'the': 'marchand'}
SAUF = {'civette': 'cave à cigares', 'wa-glace': 'glacier'}

# façade et dessus du comptoir, murs nus, lambris, sol, lampe
MARCHAND = (('acajou', 'sombre', 'c-petrole', ('sombre', 1.0), 'chene', 'lampe-laiton'), ('peint', 'c-marbre', 'c-creme', ('vert', 1.0), 'carreau', 'opaline'), ('chene', 'sombre', 'c-sauge', ('sombre', 1.0), 'sombre', 'lampe-laiton'), ('acajou', 'c-marbre', 'c-creme', ('sombre', 1.0), 'carreau', 'franges'))
SALON = (('peint', 'c-marbre', 'c-rose', ('vert', 1.0), 'carreau', 'opaline'), ('chene', 'c-marbre', 'c-creme', ('c-creme', 1.0), 'chene', 'franges'), ('peint', 'chene', 'c-sauge', ('c-creme', 1.0), 'sombre', 'franges'), ('acajou', 'c-marbre', 'c-petrole', ('sombre', 1.0), 'carreau', 'opaline'))
# en vitrine chez le marchand, puis sur les comptoirs, du plus parlant au moins
VITRINES = (('meuble-vrac', 'etage', 'caisse-the', 'table-degustation'), ('etage', 'table-degustation', 'meuble-vrac', 'caisse-the'), ('caisse-the', 'meuble-vrac', 'table-degustation', 'etage'), ('table-degustation', 'etage', 'caisse-the', 'meuble-vrac'))
VENTE = (('balance', 'samovar', 'bocaux-the', 'pile-sombre', 'coffrets'), ('bocaux-the', 'pile-pastel', 'balance', 'coffrets', 'samovar'), ('samovar', 'pile-sombre', 'balance', 'bocaux-the', 'coffrets'), ('pile-sombre', 'balance', 'coffrets', 'samovar', 'bocaux-the'))
GATEAUX = (('vitrine-gateaux', 'macarons', 'coffrets', 'gateau-fraise', 'pile-pastel'), ('gateau-fraise', 'vitrine-gateaux', 'cloche', 'coffrets', 'macarons'), ('vitrine-gateaux', 'samovar', 'cloche', 'macarons', 'coffrets'), ('macarons', 'vitrine-gateaux', 'pile-pastel', 'gateau-fraise', 'coffrets'))
SERVICES = (('the-porcelaine', 'gueridon'), ('presentoir', 'table-nappe'), ('gouter', 'gueridon'), ('the-porcelaine', 'table-nappe'))
SIEGES = (('chaise-medaillon', 'fauteuil'), ('fauteuil', 'pouf'), ('chaise-medaillon', 'chaise-medaillon'), ('pouf', 'chaise-medaillon'))
LARGE = {'meuble-vrac': 0.48, 'etage': 0.42, 'caisse-the': 0.27, 'table-degustation': 0.33, 'balance': 0.27, 'samovar': 0.21, 'bocaux-the': 0.23, 'pile-sombre': 0.2, 'pile-pastel': 0.2, 'coffrets': 0.3, 'vitrine-gateaux': 0.47, 'gateau-fraise': 0.18, 'cloche': 0.18, 'macarons': 0.16, 'theier': 0.24, 'camomille': 0.24, 'assiettes': 0.4, 'etagere-boites': 0.5}


def garnir(P):
    import metier_salonthe as M
    L, v, salon = P.L, P.v, P.genre == 'salon'; k = v % 4; facade, dessus, ton, lambris, sol, lampe = (SALON if salon else MARCHAND)[k]; p0, p1 = P.porte or (L / 2, L / 2); long = {q: b - a for q, (a, b) in M.MURS.items()}
    w = min(3.4, max(1.5, L * 0.42), L - 0.8) if salon else min(4.6, max(1.6, L * 0.55), L - 0.8); bar = P.comptoir(w, 0.4); m = sum(bar) / 2
    # le mur du comptoir, puis la plus grande place qui reste : le papier peint et son miroir au salon, le mur de boîtes qui continue chez le marchand
    def pan(nom, x, y, vers):
        l = min(long[nom], y - x); a = min(max(vers - l / 2, x), y - l); a = x if a - x < 0.7 else y - l if y - a - l < 0.7 else a; return (a, a + l, nom, (long[nom] - l) / 2)
    murs = [pan('vaisselier' if salon and (k % 2 == 0 or L < 5.2) else 'papier' if salon else 'boites', 0.06, L - 0.06, m)]; libres = P.libres([murs[0][:2]], 0.06)
    for x, y in sorted(libres, key=lambda q: q[0] - q[1])[:1]:
        if y - x > (2.0 if salon else 2.6): murs.append(pan(({'vaisselier': 'papier', 'papier': 'vaisselier'}[murs[0][2]]) if salon else ('boites', 'vaisselier')[k == 1], x, y, (x + y) / 2)); libres = P.libres([u[:2] for u in murs], 0.06)
    # le papier peint loin du comptoir a sa banquette
    bancs = [(u[0] + 0.05, u[1] - 0.05) for u in murs if u[2] == 'papier' and u[1] - u[0] > 1.9 and (u[1] < bar[0] + 0.05 or u[0] > bar[1] - 0.05)]
    bouts = 0; coins = sorted(P.libres([(p0 - 0.06, p1 + 0.06)] if P.porte else [], 0.16), key=lambda q: q[0] - q[1])
    if salon:
        i = 0
        for x, y in coins:
            if y - x < 0.62: continue
            if y - x < 1.25: P.met(('plante-haute', 'chevalet')[(v + bouts) % 2], (x + y) / 2, -0.7, SOL); bouts += 1; continue
            nb = max(1, int((y - x + 0.1) // 1.9)); pas = (y - x) / nb
            for j in range(nb):
                service, table = SERVICES[(k + i) % 4]; g, d = SIEGES[(k + i) % 4]; s = x + pas * (j + 0.5); h = 1 if (i + v) % 2 else -1; seul = pas < 1.8; s -= 0.3 * h if seul else 0; dd = -0.64 - 0.05 * (i % 2)
                if not P.met(table, s, dd, SOL, 5 - 10 * (i % 2)): break
                P.met(lampe, s, -0.8, M.LAMPE); [P.met(q, s + (0.66 if q == 'fauteuil' else 0.62) * t, dd + 0.03 * t, SOL, -98 * t) for t, q in ((-1, g), (1, d)) if not seul or t == h]; P.met(service, s, dd, M.T); service == 'gouter' and P.met('bouquet', s - 0.02, dd - 0.19, M.T); i += 1
    else:
        i = 0
        for x, y in coins:
            def met(n, s): P.met(n, s, -0.55 if n != 'caisse-the' else -0.6, SOL, 0) and n == 'table-degustation' and P.met('the-vert', s, -0.55, SOL + 0.933)
            if y - x < 0.62: continue
            if y - x < 1.1 and bouts: P.met('chevalet-vrac', (x + y) / 2, -0.7, SOL); continue
            bouts += 1
            n = max(1, int((y - x) // 0.95)); etaler(P, [*VITRINES[k][i:], *VITRINES[k][:i]], x, y, LARGE, met, 0.12, P.sens, n); i = (i + n) % 4
        for s in ((0.28, 0.72) if L < 7 else (0.17, 0.5, 0.83)): (p0 - 0.25 < L * s < p1 + 0.25) or P.met(lampe, L * s, -0.8, M.LAMPE)
    etaler(P, (GATEAUX if salon else VENTE)[k], bar[0] + 0.05, bar[1] - 0.05, LARGE, lambda n, s: P.met(n, s, -1.83, M.C), sens=P.sens)
    images = (('assiettes', 'theier', 'camomille'), ('camomille', 'assiettes', 'theier'))[k % 2] if salon else (('theier', 'camomille'), ('etagere-boites', 'theier'))[k % 2]
    for x, y in libres: etaler(P, images if x < m else images[::-1], x + 0.08, y - 0.08, LARGE, lambda n, s: P.met(n, s, M.FOND if n == 'etagere-boites' else M.PLAT, 1.7 if n == 'etagere-boites' else 1.97), 0.2)
    return M, lambda A: salle(A, M.salle, bar, facade, dessus, tuple(murs), ton, lambris, sol, bancs), rampes(L, (-0.8, 1.88, 0.9, 1.9), (-1.35, 2.3, 0.85, 1.7), (-2.45, 2.6, 0.75, 2.4)), None
