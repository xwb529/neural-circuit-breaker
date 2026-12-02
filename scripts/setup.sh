#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null
command -v python3 >/dev/null
if [ ! -x .foundry/bin/forge ]; then
  mkdir -p .foundry/bin
  curl --proto '=https' --tlsv1.2 -fsSL \
    https://raw.githubusercontent.com/foundry-rs/foundry/v1.9.0/foundryup/foundryup \
    -o .foundry/bin/foundryup
  FOUNDRY_DIR="$PWD/.foundry" bash .foundry/bin/foundryup --install v1.9.0
fi
npm ci --ignore-scripts
.foundry/bin/forge build
