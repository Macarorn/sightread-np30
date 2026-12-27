#!/usr/bin/env bash
# One-shot installer for a Linux home server (tested target: Linux Mint).
#   curl -fsSL https://raw.githubusercontent.com/Macarorn/sightread-np30/main/deploy/install.sh | bash
#   ... | bash -s -- --tailscale     # also set up HTTPS + access from anywhere
set -euo pipefail

RAW="https://raw.githubusercontent.com/Macarorn/sightread-np30/main"
DIR="${SIGHTREAD_DIR:-$HOME/sightread}"
WITH_TAILSCALE=0
for arg in "$@"; do [ "$arg" = "--tailscale" ] && WITH_TAILSCALE=1; done

if ! command -v docker >/dev/null 2>&1; then
  echo ">> Installing Docker..."
  sudo apt-get update
  sudo apt-get install -y docker.io docker-compose-v2 || sudo apt-get install -y docker.io docker-compose
  sudo systemctl enable --now docker
fi

if sudo docker compose version >/dev/null 2>&1; then
  COMPOSE="sudo docker compose"
else
  COMPOSE="sudo docker-compose"
fi

echo ">> Downloading config to $DIR"
mkdir -p "$DIR"
curl -fsSL "$RAW/docker-compose.yml" -o "$DIR/docker-compose.yml"
mkdir -p "$DIR/midi"
cd "$DIR"

echo ">> Pulling and starting Sightread (first time downloads ~600 MB)..."
$COMPOSE pull sightread
$COMPOSE up -d

IP="$(hostname -I | awk '{print $1}')"
echo
echo "Sightread is running:  http://$IP:8080   (on the server: http://localhost:8080)"
echo "NOTE: MIDI (your NP-30) only works over HTTPS or localhost. Use --tailscale (see docs/DEPLOY.md)."

if [ "$WITH_TAILSCALE" = 1 ]; then
  echo ">> Setting up Tailscale..."
  command -v tailscale >/dev/null 2>&1 || curl -fsSL https://tailscale.com/install.sh | sh
  sudo tailscale up
  sudo tailscale serve --bg 8080
  echo
  sudo tailscale serve status
fi
