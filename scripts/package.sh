#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
target="NetPulse-${version}"
mkdir -p release
stage=$(mktemp -d "release/stage.XXXXXX")
mkdir "$stage/$target"
mkdir "$stage/$target/docs"
cp docs/dashboard.jpg docs/night.jpg "$stage/$target/docs/"
cp -R dist README.md THIRD_PARTY.txt package.json server.js engine.js recorder.js "$stage/$target/"
test -s "$stage/$target/dist/index.html"
(
  cd "$stage"
  zip -qr "$target.zip" "$target"
  unzip -tq "$target.zip"
)
mv "$stage/$target.zip" release/
# Only remove the staging directory allocated above.
rm -r -- "$stage"
echo "Created release/$target.zip"
