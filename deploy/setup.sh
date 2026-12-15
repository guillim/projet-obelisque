#!/usr/bin/env bash
# Installe et lance le jeu sur un serveur Ubuntu neuf (à exécuter en root).
# HTTPS automatique via Caddy sur l'adresse <IP>.sslip.io, sans nom de domaine à acheter.
set -euo pipefail
REPO="${REPO:-https://github.com/guillim/projet-obelisque}"
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs git debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy
[ -d /opt/obelisque ] && git -C /opt/obelisque pull || git clone "$REPO" /opt/obelisque
cd /opt/obelisque/client && npm ci && npm run build
cd /opt/obelisque/server && npm ci && npm run build
cat > /etc/systemd/system/obelisque.service <<'U'
[Unit]
Description=Projet Obelisque
After=network.target
[Service]
WorkingDirectory=/opt/obelisque/server
Environment=PORT=2567 CLIENT_DIST=/opt/obelisque/client/dist
ExecStart=/usr/bin/node dist/server.mjs
Restart=always
User=nobody
[Install]
WantedBy=multi-user.target
U
IP=$(curl -fsS https://api.ipify.org)
printf '%s.sslip.io {\n  reverse_proxy localhost:2567\n}\n' "${IP//./-}" > /etc/caddy/Caddyfile
systemctl daemon-reload && systemctl enable --now obelisque && systemctl restart caddy
echo "Jeu en ligne : https://${IP//./-}.sslip.io"
