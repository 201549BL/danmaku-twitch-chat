#!/usr/bin/env bash
# Copy the extension's content scripts, styles, locales and texture into
# docs/extension/ so the GitHub Pages demo runs the real extension code.
# GitHub Pages serves only docs/ and does not follow symlinks, hence the copy.
#
# Usage: ./scripts/sync-site-extension.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

python3 - <<'PY'
import json, pathlib, shutil

root = pathlib.Path('.')
out = root / 'docs' / 'extension'
manifest = json.loads((root / 'manifest.json').read_text())
content = manifest['content_scripts'][0]

if out.exists():
    shutil.rmtree(out)

files = content['js'] + content['css'] + ['assets/text-effects/ember.webp']
files += [str(path) for path in sorted((root / '_locales').glob('*/messages.json'))]
for name in files:
    target = out / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / name, target)

(out / 'manifest.json').write_text(json.dumps({
    'version': manifest['version'],
    'js': content['js'],
    'css': content['css'],
}, indent=2) + '\n')

print(f"docs/extension: synced {len(files)} files from {manifest['version']}")
PY
