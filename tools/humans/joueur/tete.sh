#!/bin/bash
# Une tête, d'un bout à l'autre (T1466) : tete.sh <rang> <étapes> ; les lettres et le mode d'emploi sont dans LISEZMOI.md.
#   a ajuste   m mesures (porte à ±3 %)   e écrit   f forme   t trace   c cuit   p coupe et poils   k calque   v captures   w photo | rendu (à garder pour soi)   z poids   l livre
# Variables : TRAVAIL (dossier de travail), PHOTOS, ICT, MPFB_DATA, RESSEMBLE_OUTIL, PYTHON, NAVIGATEUR ; VERROU (facultatif) : fichier pris le temps d'une étape lourde ; CAMERA_BUT (cm, champ).
set -eo pipefail
r=$((10#$1)); n=$(printf 'j%02d' $r); J=$(cd "$(dirname "$0")" && pwd); W=$(cd "$J/../../.." && pwd); : "${TRAVAIL:?}" "${PYTHON:?}"; cd "$TRAVAIL"
export PYTHONPATH=$J PYTHONDONTWRITEBYTECODE=1; l=page/d/l; mkdir -p out/cap plein livre $l
P() { nice -n 19 $PYTHON "$J/$1" "${@:2}"; }
# sans verrou, deux cuissons ensemble dépassent la mémoire
V() { if [ -n "$VERROU" ]; then flock "$VERROU" nice -n 19 $PYTHON "$J/$1" "${@:2}"; else P "$@"; fi; }
vues=$($PYTHON -c "import json;print(*json.load(open('sujet-$r.json'))['vues'])" 2>/dev/null || true)
etape() {
 case $1 in
  a) P ressemble.py ajuste $r ;;
  m) P mesures.py $r $n-forme.npz | tee mesures-$r.txt; awk '{for(i=2;i<=NF;i++) if ($i=="%" && ($(i-1)>3 || $(i-1)<-3)) {h++; print "hors porte :",$0}} END {print h+0,"mesure(s) hors de ±3 %"}' mesures-$r.txt ;;
  e) P ressemble.py ecrit $r ;;
  f) V forme.py $n out/forme-$n.jpg | tail -1 ;;
  t) P ressemble.py trace $r ;;
  c) V cuit.py $n plein | tail -1; rm -f $n-larme.npz $n-voile.npz ;;
  p) V coupes.py $n plein $l out/coupe-$n.jpg 2>&1 | tail -3 ;;
  k) V calque.py $n $l; P calque.py reglages $l ;;
  v) q=$(P vues.py poses $r $vues); cp "$J/page/index.html" page/; cd "$W"
     NODE_PATH=client/node_modules client/node_modules/.bin/esbuild "$J/page/maquette.js" --bundle --minify --outfile="$TRAVAIL/page/maquette.js" --log-level=error
     nice -n 19 node "$J/capture.mjs" "$TRAVAIL/page" "$TRAVAIL/out/cap" "$q"; cd "$TRAVAIL"; P vues.py planche $r planche-$r.jpg ;;
  w) P vues.py paire $r 1.9 $vues ;;
  z) P vues.py poids $r $l | tee poids-$r.txt ;;
  l) cp $l/$n-* $l/joueurs.json livre/ ;;
  *) echo "étape inconnue : $1"; return 1 ;;
 esac
}
for e in $(grep -o . <<< "$2"); do d=$(date +%s); etape $e; echo "$n $e $(( $(date +%s)-d )) s" | tee -a temps; done
