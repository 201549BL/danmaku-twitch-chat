#!/usr/bin/env bash
# Renders the promo images from the live site demo, so they show the real
# extension: the Web Store's marquee and small tile, and the site's share image.
# Each layout in scripts/promo/ embeds docs/index.html and crops it to the
# player. Needs Google Chrome and Node 22+; run from anywhere, takes about a minute.
#
#   ./scripts/make-promos.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
port=8719
work="$(mktemp -d)"
trap 'kill "$server" 2>/dev/null; wait "$server" 2>/dev/null || true; rm -rf "$work"' EXIT

python3 -m http.server "$port" -d "$root" >/dev/null 2>&1 &
server=$!
sleep 1

# name:width:height:output. Rendered at 2x, then scaled down for sharp text.
promos=(
  "marquee:1400:560:assets/promo-marquee.jpg"
  "small:440:280:assets/promo-small.jpg"
  "share:1200:630:docs/assets/share.png"
)
for promo in "${promos[@]}"; do
  IFS=: read -r name width height output <<<"$promo"
  # Chat needs real time to build up on the demo before the capture. One at a
  # time: parallel headless Chromes sometimes skip drawing the scene.
  node "$root/scripts/promo/capture.mjs" "http://localhost:$port/scripts/promo/$name.html" \
    "$width" "$height" "$work/$name.png" 20 2
  case "$output" in
    *.jpg) sips -z "$height" "$width" -s format jpeg -s formatOptions 90 "$work/$name.png" --out "$root/$output" >/dev/null ;;
    *) sips -z "$height" "$width" "$work/$name.png" --out "$root/$output" >/dev/null ;;
  esac
  echo "wrote $output"
done
