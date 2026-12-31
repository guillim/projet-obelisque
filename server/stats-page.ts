// La page des chiffres (T970), servie par `GET /stats` : elle demande la clé, l'envoie en en-tête (jamais dans l'adresse) et
// écrit les chiffres par `textContent` seulement. Lisible sur un iPhone, debout comme couché.
export const PAGE_STATS = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><title>Joueurs, Projet Obélisque</title>
<style>
body{margin:0;padding:12px max(8px,env(safe-area-inset-right)) 24px max(8px,env(safe-area-inset-left));font:13px/1.35 -apple-system,system-ui,sans-serif;background:#fff8ea;color:#2a2233}
h1{font-size:18px;margin:0 0 8px}
form{display:flex;gap:8px;flex-wrap:wrap}
input,button{font:inherit;font-size:16px;min-height:44px;border-radius:10px;border:2px solid #2a2233;padding:0 12px}
input{flex:1;min-width:180px;background:#fff}
button{background:#2a2233;color:#fff;font-weight:600}
table{border-collapse:collapse;width:100%;max-width:720px;margin-top:10px;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:4px 3px;border-bottom:1px solid #e3d5bb;white-space:nowrap}
th{font-size:11px;vertical-align:bottom;white-space:normal}
th:first-child,td:first-child{text-align:left}
tr.tot td{font-weight:700;border-bottom:2px solid #2a2233}
p{max-width:720px;margin:10px 0 0;font-size:12px}
</style></head><body>
<h1>Joueurs, 30 derniers jours</h1>
<form id="f"><input id="cle" type="password" autocomplete="current-password" placeholder="Clé" aria-label="Clé" required><button>Voir</button></form>
<p id="msg" role="status"></p>
<table id="t" hidden><thead><tr><th>Jour</th><th>Joueurs</th><th>Nou&shy;veaux</th><th>Reve&shy;nus</th><th>Visites</th><th>Durée moy.</th><th>Solo</th><th>Multi</th></tr></thead><tbody></tbody></table>
<p>Joueurs : téléphones différents dans le jour (nouveaux + revenus). Visites : parties lancées. Durée moyenne : temps à l'écran par visite. Sur la ligne « 30 jours », Joueurs additionne les jours : la même personne compte une fois par jour.</p>
<script>
const msg = document.getElementById('msg'), t = document.getElementById('t'), corps = t.tBodies[0];
const duree = s => s < 60 ? Math.round(s) + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60) % 60).padStart(2, '0');
function ligne(nom, j, classe) {
  const tr = corps.insertRow(); if (classe) tr.className = classe;
  const v = j.solo + j.multi;
  for (const x of [nom, j.nouveaux + j.revenus, j.nouveaux, j.revenus, v, v ? duree(j.secondes / v) : '-', j.solo, j.multi]) tr.insertCell().textContent = String(x);
}
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault(); msg.textContent = 'Lecture… (le serveur met parfois une minute à se réveiller)';
  try {
    const r = await fetch('/stats/donnees', { headers: { 'x-stats-cle': document.getElementById('cle').value.trim() }, cache: 'no-store' });
    if (!r.ok) { msg.textContent = r.status === 401 ? 'Clé refusée.' : r.status === 429 ? 'Trop d’essais, attends un peu.' : 'La base ne répond pas, réessaie dans un instant.'; return; }
    const jours = (await r.json()).jours, tot = { nouveaux: 0, revenus: 0, solo: 0, multi: 0, secondes: 0 };
    for (const j of jours) for (const k in tot) tot[k] += j[k];
    corps.textContent = '';
    ligne('30 jours', tot, 'tot');
    for (const j of jours) ligne(j.jour.slice(8) + '/' + j.jour.slice(5, 7), j);
    t.hidden = false; msg.textContent = '';
  } catch { msg.textContent = 'Pas de réponse, réessaie.'; }
});
</script></body></html>
`;
