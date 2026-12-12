#!/usr/bin/env bash
# install-app.sh: installs Gaia.app into ~/Applications, running Gaia from this checkout. Run forge's setup.sh first, which installs
# Bun and the workspace's dependencies.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

export PATH="${BUN_INSTALL:-$HOME/.bun}/bin:$PATH"
if ! command -v bun >/dev/null 2>&1; then
  printf "  bun not found: run apps/forge/setup.sh first, then re-run ./install-app.sh\n" >&2
  exit 1
fi

cd "$HERE"
exec bun run install-app
