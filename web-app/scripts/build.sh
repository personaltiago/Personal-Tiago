#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"
node "$project_root/scripts/build-web-firebase.mjs"
node "$project_root/scripts/update-web-assets.mjs"

rm -rf "$dist_root"

# build-aquarium.mjs bundles worker/index.js (plus aquarium.js/aquarium-payload.js) straight from
# source and writes the final dist/server/index.js — it must run BEFORE the diagnostic patcher,
# not after: patching the raw copy first (the previous order) got silently overwritten by this
# step, since it rebuilds dist/server/index.js from worker/index.js again regardless. Patching
# the post-bundle file instead keeps the stage() instrumentation in what actually ships.
node "$project_root/scripts/build-aquarium.mjs"
node "$project_root/scripts/build-publication-diagnostic.mjs" "$dist_root/server/index.js"

echo "Built $dist_root"
