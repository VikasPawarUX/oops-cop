#!/bin/sh
# Makes poki/oops-cops-v<version>.zip: the finished game, without the test hook. Upload it at https://inspector.poki.dev/
# The version is the one players see in the settings, in index.html. Zips of other versions are kept.
set -e
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*id="version">v\([0-9.]*\)<.*/\1/p' index.html)
[ -n "$version" ] || { echo "no version in index.html" >&2; exit 1; }
zip="oops-cops-v$version.zip"
mkdir -p poki; rm -rf poki/game "poki/$zip"
npx vite build --outDir poki/game --emptyOutDir
if grep -rqE "__drive|localhost|127\.0\.0\.1" poki/game; then echo "test code still in the build" >&2; exit 1; fi
cd poki/game && zip -qr -X "../$zip" . -x '.*' && cd ../.. && ls -lh "poki/$zip"
