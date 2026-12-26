# Danmaku for Twitch — Chat Overlay

A Chrome extension that displays Twitch chat as scrolling overlays on the video player — danmaku-style.

## Features

- **Five animation modes**: Scroll, Reverse, Drift (slow vertical wobble), Pop & fade, Slide up
- **Auto renderer**: new installs try WebGPU and fall back to DOM when unavailable. Existing renderer choices are preserved.
- **Dense WebGPU chat**: up to 48 rows and 300 active messages, with animated usernames, emotes, and badges
- **Dynamic mode**: ramps message throughput and animation speed during bursts or sustained fast chat, while buffering brief lane congestion
- **Configurable region** with on-player drag handles — define exactly where chat appears; scales correctly across windowed, theater, and fullscreen
- **In-region toolbar** (hover the chat area on the player) for quick rows / font-size adjustments and a settings shortcut
- **@mention highlighting**: messages mentioning your username are visually distinguished
- **Color-adaptive username effects**: Flow, Ember, and Glitch preserve Twitch colors while offering same-hue, nearby-hue, and opposite-hue pairings; Personalized mode gives every chatter a consistent treatment across viewing sessions
- **Pause on hover**: animations freeze when you mouse over the chat region
- **Live preview** with mock chat messages and a diagnostics panel showing drop statistics
- **Emote and badge support**: Twitch native, BetterTTV, FrankerFaceZ, and 7TV emotes rendered inline; optional subscriber/moderator badges
- **Write from the player** (off by default): press T while watching to open Twitch's own chat input over the video, without opening the sidebar
- **Player controls toggle**: quick enable/disable button in the Twitch player controls bar
- **Fullscreen-ready**: overlay reparents into the fullscreen element automatically
- **Auto-save** of all settings; nothing leaves your device
- **Gentle feedback request** after repeated successful use; eligibility and dismissal are stored only on your device

## Installation

### Chrome Web Store

[Danmaku for Twitch](https://chromewebstore.google.com/detail/bapmefpfibkpmbcokkbmgjcjphdnkhch?utm_source=item-share-cb)

## Usage

1. Navigate to any Twitch channel (e.g. `twitch.tv/somechannel`).
2. Chat messages appear as scrolling overlays on the video.
3. **Use the toggle button** in the player controls (bottom-right) to quickly enable/disable the overlay. Right-click or shift-click for settings.
4. **Write in chat from the player** by turning on **Chat → Write from the player**. Press T or use the chat button in the player controls to open the input, Enter to send, and Escape or a click on the video to close it.
5. **Hover the chat region** on the player to reveal the toolbar (rows ±, size ±, settings gear) and drag handles for resizing or moving the region.
6. Click the gear icon to open the full settings panel. Clicking the extension's toolbar icon also opens the panel on the active Twitch tab.

## Settings

Settings auto-save. Appearance changes apply as new messages appear. Use **Overlay** for text and placement, **Motion** for timing and pause behavior, **Chat** for usernames and favorites, and **More** for limits, diagnostics, help, and reset.

Drag the toolbar on the video to move chat and the edges to resize it. For presets and exact percentages, expand **Placement**. Hover over, focus, or tap an info icon or the dropped-message count for an explanation. Use the arrow keys to switch between focused tabs. Escape dismisses help, returns from the username editor, or closes settings.

| Setting | Description |
|---|---|
| Enable overlay | Master on/off |
| Fullscreen only | Hide overlay outside fullscreen |
| Renderer (More) | Auto tries WebGPU with DOM fallback. DOM and WebGPU can also be selected manually. Auto is the default for new installs. |
| Usernames | Show names for everyone, favorite chatters only, or nobody |
| Animated usernames | Open **Chat → Animated usernames**. Hover over or focus a style, effect, or color pairing to try it on the sample names. On touch screens, tap the info icon beside a heading to compare choices. |
| Fixed effect and color pairing | Open a menu to see each option's description. Hover or use the arrow keys to preview it. Press Escape to cancel. Browsers with system menus show the descriptions behind an info icon instead. |
| Show effects for | Apply effects to favorites or all chatters. DOM reduces effects to favorites during busy chat; WebGPU preserves the selected scope. |
| Favorite chatters | Prioritize listed usernames and selected badge roles when chat gets busy |
| Show badges | Display subscriber, moderator, etc. badges |
| Write from the player | Off by default. Press T on a live channel to write in Twitch's own chat input over the video. Keeps an extra Twitch chat page loaded so it opens right away. |
| Pause on hover | Freeze animations when hovering the chat region |
| Adapt to busy chat | Turn this on in **Motion** to show more messages and shorten their time on screen automatically when chat gets busy. |
| Highlight @mentions | Your Twitch username; messages mentioning you are highlighted |
| Font | Choose any font installed on your device; font names remain local |
| Font size | Reference pixel size at a 720p player; scales with the player |
| Rows | Number of message lanes, up to 48 with WebGPU or 10 with DOM. Rows may overlap; overlapping guides turn red. |
| Region top / height | Where the chat band sits on the player, as % |
| Opacity | Message transparency |
| Motion preview | Hover over **Adapt to busy chat** or focus its switch with the keyboard to preview peak speed, even when adaptation is off. Move away or tab out to return to normal speed. The play/pause button controls only the preview. |
| Animation mode | Scroll / Reverse / Drift / Pop & fade / Slide up. In supported menus, hover or use the arrow keys to try a style before choosing it. |
| Duration | Scroll-style modes traversal time (seconds) |
| Lifetime | Stationary modes (pop & fade, slide up) on-screen duration |
| Active messages (More) | Up to 300 with WebGPU or 100 with DOM. Defaults to 50. |
| Messages per second | The base limit is up to 120 with WebGPU or 20 with DOM. During busy chat the limits are 120 and 30 respectively. The badge on the video shows the increase in this limit (Rate), or how much faster messages move when the limit cannot increase (Speed). How many messages fit also depends on available rows. |
| Max msg length | Truncate long messages |

## Privacy

See [`PRIVACY.md`](PRIVACY.md). Short version: the extension does not collect, transmit, or store any user data on remote servers. Settings live in `chrome.storage.local`.

## Known limitations

- Relies on Twitch's chat DOM structure. If Twitch ships major DOM changes the extension may need a selector update.
- On live streams, chat is read from a hidden popout iframe to avoid interfering with the main chat panel. If Twitch changes the popout URL structure, the extension falls back to the main page chat.
- **Write from the player** shows only the chat input. Channel points, chat settings, and replies to a message still need Twitch's chat panel. Escape keeps fullscreen open only in Chromium browsers.
- GPU startup, device, or media failures switch to DOM. DOM limits apply during fallback without overwriting your chosen settings.

## Development

Vanilla JavaScript with no build step. Edit files in `src/` and click "Reload" on the extension in `chrome://extensions`.

### Project structure

```
danmaku-twitch-chat/
├── manifest.json
├── PRIVACY.md
├── src/
│   ├── content/             # injected on Twitch pages
│   │   ├── index.js
│   │   ├── twitch-detector.js
│   │   ├── chat-observer.js
│   │   ├── renderer.js
│   │   ├── message-presentation.js
│   │   ├── gpu-presentation.js
│   │   ├── gpu-worker.js
│   │   ├── gpu-scene.js
│   │   ├── gpu-media.js
│   │   ├── overlay.js
│   │   ├── region-editor.js
│   │   ├── tooltip.js
│   │   ├── mock-chat.js
│   │   ├── motion-preview.js
│   │   ├── settings-panel.js
│   │   ├── quick-chat.js
│   │   ├── player-toggle.js
│   │   ├── overlay.css
│   │   └── settings-panel.css
│   ├── background/
│   │   └── service-worker.js
│   └── shared/
│       ├── constants.js
│       ├── engagement.js
│       ├── i18n.js
│       ├── release-notes.js
│       ├── translation-feedback.js
│       └── settings.js
├── _locales/              # Chrome-native UI translations
└── assets/
    ├── icon.svg             # source
    ├── icon-16.png
    ├── icon-48.png
    └── icon-128.png
```

## Publishing to the Chrome Web Store

### Build the upload zip

Include only the files the extension needs at runtime:

```bash
zip -r danmaku-twitch-chat.zip manifest.json src/ _locales/ \
  assets/icon-16.png assets/icon-48.png assets/icon-128.png \
  assets/text-effects/ember.webp
```

Store screenshots, promo artwork, design sources, and unused textures are intentionally omitted. Exclude these in any case: `.git/`, `.claude/`, `.gitignore`, `README.md`, `PRIVACY.md`, `*.zip`.

### Regenerating icons

If you edit `assets/icon.svg`, regenerate the PNGs:

```bash
npx -y svgexport assets/icon.svg assets/icon-16.png  16:16
npx -y svgexport assets/icon.svg assets/icon-48.png  48:48
npx -y svgexport assets/icon.svg assets/icon-128.png 128:128
```

## License

MIT
