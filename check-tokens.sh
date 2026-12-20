#!/bin/sh
set -eu
cd "$(dirname "$0")"
sha256sum -c ruve-assets.sha256
python3 vendor/ruve/check.py
node scripts/brand.mjs
