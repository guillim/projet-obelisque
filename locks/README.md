# Verrous (locks)

Un fichier par tâche en cours : `locks/<ID>.md` (par exemple `locks/T15.md`). Il existe tant que la tâche est `doing` dans `PLAN.md` ; il est supprimé dans le commit qui la passe à `done` ou `blocked`.

Format :

```
tâche: T15
agent: builder-T15
session: <session_id ou « local »>
début: 2026-12-17T10:00Z
fichiers: shared/world.ts, shared/traffic.ts, client/src/scene.ts, client/src/main.ts
notes: une ligne si besoin
```

`fichiers` liste tous les fichiers (ou dossiers) que la tâche modifiera. Deux verrous actifs ne doivent jamais lister le même fichier. `PLAN.md`, `PROGRESS.md`, `CLAUDE.md` et `qa/` ne se listent pas : chacun n'y touche que sa propre ligne / ses propres captures (préfixe de l'ID).

Verrou spécial `locks/checks.md` : pris pendant toute la suite Playwright (`shots`, `cast`, `anim`, `multi`), parce qu'elle lance un serveur sur un port fixe, fait `pkill -f server.mjs` et écrit dans `qa/`. Un seul agent à la fois. Il n'est pas commité (voir `.gitignore`) : il protège les agents du même checkout. **Il contient le nom de l'agent qui l'a pris ; on ne remplace jamais un `checks.md` qui porte un autre nom : on attend qu'il disparaisse (ou qu'il ait plus de 20 min), en vérifiant toutes les 30 s.** Deux suites Playwright en même temps donnent des captures tronquées et des délais dépassés.

Un verrou de tâche de plus de 24 h sans commit sur ses fichiers est périmé : on peut le reprendre en le réécrivant à son nom et en le notant dans le journal de `PLAN.md`.
