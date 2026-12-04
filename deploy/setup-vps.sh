#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/los-cerezos-games}"
DATA_DIR="${DATA_DIR:-/var/lib/los-cerezos-games}"
PORT="${PORT:-4173}"
PUBLIC_ORIGIN="${PUBLIC_ORIGIN:-https://slopopopiya.fun}"
SERVICE_NAME="los-cerezos-games"

echo "==> Проверка Node.js"
NODE_BIN="$(command -v node)"
echo "    Node: $NODE_BIN ($($NODE_BIN -v))"

echo "==> Папка данных: $DATA_DIR"
mkdir -p "$DATA_DIR"

echo "==> Проверка манифестов игр"
cd "$APP_DIR"
"$NODE_BIN" scripts/check-games.mjs

echo "==> Установка systemd-сервиса /etc/systemd/system/${SERVICE_NAME}.service"
cat >/etc/systemd/system/${SERVICE_NAME}.service <<EOF
[Unit]
Description=Los Cerezos Games (slopopopiya.fun)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}
Environment=PORT=${PORT}
Environment=HOST=127.0.0.1
Environment=DATA_DIR=${DATA_DIR}
Environment=PUBLIC_ORIGIN=${PUBLIC_ORIGIN}
ExecStart=${NODE_BIN} server.mjs
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now "${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"
sleep 1

echo "==> Проверка /api/health"
curl -sf "http://127.0.0.1:${PORT}/api/health"
echo ""
echo "==> Готово! Сервис ${SERVICE_NAME} запущен на 127.0.0.1:${PORT}"
