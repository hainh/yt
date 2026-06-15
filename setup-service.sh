#!/bin/bash
# Setup systemd service for YouTube Playlist server
# Run this on your Ubuntu server from the project directory

set -e

SERVICE_NAME="yt-playlist"
PROJECT_DIR="$(pwd)"
USER_NAME="$(whoami)"
NODE_BIN="$(which node)"

echo "==> Creating systemd service: $SERVICE_NAME"

sudo tee /etc/systemd/system/$SERVICE_NAME.service > /dev/null <<EOF
[Unit]
Description=YouTube Playlist Server
After=network.target

[Service]
Type=simple
User=$USER_NAME
WorkingDirectory=$PROJECT_DIR
ExecStart=$NODE_BIN $PROJECT_DIR/dist/index.js
Restart=on-failure
RestartSec=5
Environment=NODE_ENV=production
Environment=PATH=/usr/local/bin:/usr/bin:/bin:$HOME/.local/bin

[Install]
WantedBy=multi-user.target
EOF

echo "==> Enabling service..."
sudo systemctl daemon-reload
sudo systemctl enable $SERVICE_NAME

echo "==> Starting service..."
sudo systemctl start $SERVICE_NAME

echo ""
echo "Done! Service '$SERVICE_NAME' is running."
echo "Commands:"
echo "  sudo systemctl status $SERVICE_NAME"
echo "  sudo systemctl restart $SERVICE_NAME"
echo "  sudo systemctl stop $SERVICE_NAME"
echo "  journalctl -u $SERVICE_NAME -f"
