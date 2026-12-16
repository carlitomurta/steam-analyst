#!/usr/bin/env bash
set -euo pipefail

# uvx resolves uv next to its own executable. Ship both for the chat function.
version=0.12.3
arch=$(uname -m)
case "$arch" in
  x86_64) sha=600cf9a742aca00d292673b16b5acffaa7b8c269a364ad0c2e79498dcb1fe101 ;;
  aarch64) sha=bb66cb52e7b1823aed1183630d8d8e5c958840d584a4c55ec10a4cfc168dcca2 ;;
  *) echo "Unsupported Linux architecture: $arch" >&2; exit 1 ;;
esac
release="uv-$arch-unknown-linux-gnu"
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
curl --retry 3 --max-time 90 -fsSL "https://github.com/astral-sh/uv/releases/download/$version/$release.tar.gz" -o "$archive"
echo "$sha  $archive" | sha256sum -c -
mkdir -p bin
tar -xzf "$archive" -C bin --strip-components=1 "$release/uv" "$release/uvx"
bin/uvx --version
