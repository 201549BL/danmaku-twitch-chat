# Danmaku for Twitch — Chat Overlay — agent context

A Chrome MV3 extension that renders Twitch chat as scrolling overlays on the video player. No build step — files in `src/` are loaded directly via the `content_scripts` array in `manifest.json`.

## File layout

- `manifest.json` — MV3 manifest. `version` is the single source of truth for the extension version.
- `src/shared/constants.js` — `DANMAKU_CONSTANTS` (defaults, limits, selectors, highlight badge roles).
- `src/shared/settings.js` — `DanmakuSettings`: persists to `chrome.storage.local`, syncs across contexts.
- `src/content/renderer.js` — lane allocation, animation modes (`scroll` / `reverse` / `drift` / `popFade` / `slideUp`), dynamic-mode pressure smoothing, highlight/favorite logic.
- `src/content/chat-observer.js` + `twitch-detector.js` — DOM scraping of live chat and VOD chat. Selectors live in `DANMAKU_CONSTANTS.SELECTORS`.
- `src/content/settings-panel.js` + `.css` — in-player floating settings UI.
- `src/content/overlay.js`, `region-editor.js`, `player-toggle.js` — overlay container, drag-to-set region, toolbar.
- `src/content/quick-chat.js` — optional chat input on the player (`quickChat`, off by default). It is Twitch's popout chat in an iframe, restyled inside that iframe only. Test it logged in, with BetterTTV or 7TV, and in fullscreen.
- `src/background/service-worker.js` — minimal; just wires the toolbar action.
- `assets/` — extension icons (referenced by `manifest.json`).
- `docs/` — GitHub Pages site. Its demo runs the real extension: `docs/extension/` is a copy of the content scripts made by `scripts/sync-site-extension.sh` (Pages only serves `docs/` and ignores symlinks), and `docs/extension-host.js` stands in for the Chrome APIs. Don't edit `docs/extension/` by hand; `release.sh` re-syncs it. The demo facecam's model, `docs/assets/bobblehead.glb`, is Bop's bobblehead with its sculpted face removed by `scripts/make-facecam-model.py` (run with Blender); `docs/face.js` draws the expressions on it. The Web Store promo tiles (`assets/promo-*.jpg`) and the share image (`docs/assets/share.png`) are screenshots of that demo, made by `scripts/make-promos.sh`; re-run it after changing the demo or the logo.

## Conventions

- No bundler, no imports. Globals are registered in file load order via `content_scripts.js` in `manifest.json`. If you add a new file, append it to that list.
- New user-facing settings go in `DANMAKU_CONSTANTS.DEFAULTS` (with a clamp in `DanmakuSettings.clampValue` if numeric), and get a row in the settings panel template.
- Always add a one-line entry under `## [Unreleased]` in `CHANGELOG.md` for any user-visible change.

## Release flow

The repo is set up so an agent can do everything up to (but not including) the Chrome Web Store upload.

### Agent-handleable

1. Decide the bump from `[Unreleased]` content: feature → minor, fix-only → patch, breaking → major.
2. Run the release script:
   ```
   ./scripts/release.sh <X.Y.Z>
   ```
   This bumps `manifest.json` and moves `[Unreleased]` → `[X.Y.Z] - <today>` in `CHANGELOG.md`. The working tree must be clean before running.
3. Commit and tag (ask the user for approval first — push is destructive-ish):
   ```
   git commit -am "chore: release <X.Y.Z>"
   git tag v<X.Y.Z>
   git push && git push --tags
   ```
4. Build the Web Store zip from the tag:
   ```
   mkdir -p dist
   git archive --format=zip --output=dist/danmaku-<X.Y.Z>.zip \
     v<X.Y.Z> manifest.json src _locales \
     assets/icon-16.png assets/icon-48.png assets/icon-128.png \
     assets/text-effects/ember.webp
   ```
5. Draft GitHub Release notes from the `[<X.Y.Z>]` section of `CHANGELOG.md` (use `gh release create v<X.Y.Z> --notes-file <(...)`).

### User must do manually

- Upload `dist/danmaku-<X.Y.Z>.zip` at the Chrome Web Store dashboard (Package → Upload new package). Requires dashboard login.
- Paste the `[<X.Y.Z>]` CHANGELOG section into the "What's new in this version" field.
- Click "Submit for review".

### Notes

- If `manifest.json`'s `permissions` or `host_permissions` change between releases, expect a longer review and a re-permission prompt for existing users.
- The Web Store rejects packages whose `version` is not strictly greater than the published one — never reuse a version number.
- `dist/` is covered by `*.zip` in `.gitignore`; don't commit built zips.

## Testing

Run the automated suite with `node --test tests/*.test.cjs`. Before releasing, also smoke-test in a real browser on:

- A live stream (chat panel visible).
- A VOD (different DOM path; see `VOD_CHAT_*` selectors).
- Theatre mode and fullscreen.
- Channel switch (URL change without full reload).
- The settings panel: every toggle and slider, the "Test highlights" / "Test dynamic" buttons.
