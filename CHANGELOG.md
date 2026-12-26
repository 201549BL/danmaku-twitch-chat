# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.10.0] - 2026-12-26

### Added
- Added an optional chat box on the player, so you can write in chat without opening the sidebar. Turn on Write from the player in the Chat settings, then press T while watching or use the new button in the player controls. Enter sends and Esc closes it, also in fullscreen. Emote menus from Twitch and BetterTTV open in it.

## [1.9.1] - 2026-12-21

### Fixed
- Fixed off-center labels on the settings tabs and buttons on Twitch.
- Fixed the busy-chat badge staying hidden when Messages per second is set high. It now shows the speed boost when the rate cannot increase, and sustained fast chat counts as busy at any limit.

## [1.9.0] - 2026-12-14

### Added
- Linked the extension website from the extensions page and the toolbar icon menu.
- Added help icons for settings and an explanation on the dropped-message counter.
- Added live previews for username styles, effects, and colors on hover or keyboard focus.
- Added descriptions inside settings dropdowns so you can compare options before selecting one.
- Added a live motion preview. Hover over or focus the Adapt to busy chat switch to try its fastest pace.

### Changed
- Organized settings into four tabs and tucked placement presets and sliders into a single row.
- Gave animated usernames a dedicated view with a live preview and only the options for the chosen style.
- Refreshed the player controls and row guides. The draggable toolbar now sits outside the chat rows when space allows.
- The Rate badge now measures the boost against the active renderer's base limit and hides when the limit cannot increase.

## [1.8.3] - 2026-11-30

### Changed
- Refreshed the extension icon with a softer purple gradient.

## [1.8.2] - 2026-10-22

### Fixed
- Fixed blocked or unreadable emotes disabling WebGPU and forcing the entire overlay to DOM. Only affected messages now use the DOM renderer.

## [1.8.1] - 2026-10-21

### Fixed
- Fixed BetterTTV SVG emoji causing WebGPU to fall back to the DOM renderer and its ten-row limit.
- Fixed AVIF emotes causing WebGPU to fall back to the DOM renderer and its ten-row limit.
- Fixed busy chat keeping WebGPU startup on the DOM renderer and limiting the overlay to ten rows until the renderer was toggled.

## [1.8.0] - 2026-10-20

### Added
- Added WebGPU, a new way to display chat that uses your graphics card to help keep messages moving smoothly when chat gets busy. To try it, open **Settings > Advanced > Renderer** and choose **WebGPU**.
- With WebGPU, you can show up to 300 messages at once and keep username animations on, alongside emotes and badges. You can use up to 48 rows and allow up to 120 new messages per second.
- Added **Auto**, which uses WebGPU when supported and switches to the original renderer when needed. New installs use Auto. Existing users keep their current renderer setting.

### Improved
- Username outlines and shadows stay visible when busy chat temporarily turns off animations.
- Reduced pauses when lots of messages and username animations appear at once.
- WebGPU keeps your chosen username animations running during busy chat.
- You can choose how many rows to show, even if they overlap. Overlapping row guides turn red.
- Messages keep moving when you resize the width of the video player.
- Fixed some animated emotes playing too fast, missing spaces after animated usernames, and waiting messages using outdated appearance settings.

## [1.7.0] - 2026-08-29

### Added
- Added a first-run welcome page with a one-click recovery flow for Twitch tabs that were open before installation.
- Added a dismissible review and feedback request after several successful viewing sessions.
- Added an always-available Help & feedback section to the settings panel.
- Added Japanese, Simplified Chinese, and Traditional Chinese localization across the extension interface.
- Added one-time, version-aware release highlights and an always-available What's new section in settings.
- Added a full changelog link to the What's new section.
- Added locale-specific one-time and permanent callouts plus a correction form for improving new translations.

### Changed
- Reworked the store summary and description around the core fullscreen viewing benefit.
- Reduced release packages by excluding store artwork and other non-runtime assets.
- Expanded onboarding with visual instructions for opening settings from Chrome or the Twitch player.

## [1.6.0] - 2026-08-29

### Added
- Added an installed-font selector for overlay messages; font names are read locally and never uploaded.

## [1.5.2] - 2026-08-26

### Fixed
- Player toggle now follows Twitch's visible controls ribbon when hidden or replaced player controls remain in the page after ads, navigation, or delayed initialization.

## [1.5.1] - 2026-08-23

### Changed
- Renamed the extension to Danmaku for Twitch — Chat Overlay and sharpened its store summary around modern emotes, busy-chat readability, and local-only settings.

## [1.5.0] - 2026-08-23

### Added
- Added three distinct color-adaptive username effects—Flow, Ember, and Glitch—with selectable same-hue, nearby-hue, and opposite-hue pairings.
- Added Personalized mode, which deterministically assigns each username a consistent weighted effect and color pairing.
- Personalized mode can be narrowed to preferred effects and color pairings while retaining the simple all-options default.
- Added unseen-option tracking so future catalog additions can display a New badge without confusing deliberately excluded options with new ones.
- Added favorite-only and everyone scopes for username effects, with favorite-only as the default.

### Changed
- Everyone-scope username effects now fall back to favorites when dynamic chat pressure is high, reducing rendering load during busy chat.
- Simplified username-effect settings into Off, Personalized, and Fixed choices, with clearer checkbox-based personalization options and fixed controls shown only when relevant.
- Added a live multi-username preview to the effect settings and placed Personalized as the rightmost mode in the progression.
- Effect and color options now open a viewport-clamped floating preview on hover or keyboard focus, keeping comparisons visible while browsing larger catalogs.
- Settings disclosures now use full-width headers with prominent chevron controls and distinct surfaced backgrounds for open groups and nested options.
- Appearance, Placement, and Motion settings are now collapsed groups, reducing the panel's initial length while keeping Overlay controls immediately available.
- Personalized choices are now snapshotted per installation, so newly shipped effects remain opt-in for existing users.
- Personalized assignment now uses weighted rendezvous selection, minimizing chatter appearance changes when users add or remove an option.
- Removed the username entrance shimmer and enhanced-favorite glow for a calmer, more consistent treatment.
- Increased username-effect highlight contrast and movement speed so favorite treatments remain clearly visible without glow.
- Consolidated overlapping username effects into Off, Flow, Ember, and Glitch, with nearby hues as the default color pairing.

### Fixed
- Packaged username textures now resolve through the extension runtime URL instead of disappearing after content-script injection on Twitch.
- Palette derivation now handles Twitch's CSS `rgb()` and `rgba()` username colors instead of giving live chatters the same fallback accent.
- Busy-chat fallback now stops effects on already-visible ordinary usernames immediately while leaving favorite effects active.
- Username effects now keep the original chatter color as their minimum brightness and use a softer shadow, preventing dark textures and heavy outlines from reducing readability.
- Username effects now use a very dark, subtly color-adaptive SVG morphology border and an even darker lower edge, separating the bright animated fill from video backgrounds.
- Enhanced favorite and role username effects use a flat outline without a hard lower shadow.

## [1.4.2] - 2026-08-21

### Changed
- Reworked the settings panel around a smaller set of everyday controls, with placement tuning, message content, favorites, advanced options, and diagnostics grouped into clear disclosures.
- Replaced the ambiguous username toggles with one choice: show names for everyone, favorite chatters only, or nobody.
- Dynamic mode now reacts to sudden bursts, sustained fast chat, and queue backlog. At peak pressure it can process up to four times the configured message rate and substantially shorten message travel or display time.

### Fixed
- Messages now wait in the queue when all lanes are briefly occupied instead of being removed and immediately dropped.
- Favorite chatter configuration now clearly identifies usernames and badge roles as the people to prioritize during busy chat.

## [1.4.1] - 2026-08-16

### Fixed
- VOD chat animations no longer remain frozen after Twitch replaces its internal video element. The pause watcher now follows the current video and resynchronizes playback state automatically.

## [1.4.0] - 2026-05-23

### Added
- Reply context on live chat. When a message is a reply, the danmaku is prefixed with a small "↳ @user" plus a truncated snippet of the quoted message, so replies have visible context instead of appearing as a bare line. Controlled by a new "Show reply context" toggle in the settings panel (default on), independent of "Show usernames". VOD chat is unchanged for now.

### Fixed
- Region-resize drag no longer "sticks" when the cursor outpaces the shrinking band. Drag now uses pointer capture, so release is detected reliably even if the cursor ends up over Twitch UI or another element.
- Region overlay (handles, toolbar, row guides) no longer flickers as the cursor crosses the resize handles, and a short hover-off delay keeps the overlay from vanishing when briefly moving onto Twitch's player header controls.

## [1.3.0] - 2026-05-16

### Added
- Optional "Favorites only" sub-toggle under "Show usernames" — when on, only highlighted (favorite) chatters get their username and badges shown; everyone else's message renders without a name prefix.
- "Pause with video (VOD)" setting (default on) — on VOD pages, the overlay freezes while the video is paused and resumes when it plays. Live streams are unaffected, since their chat doesn't pause with the player.

### Changed
- "Pause on hover" now defaults to off for new installs (existing users keep their saved setting).
- Default region height shrunk from 35% to 13% so the three default rows sit nearly flush at the top of the player instead of spread across the upper third.

### Fixed
- Single-emote messages no longer appear horizontally squished. Emote and badge images now use `object-fit: contain` and explicitly clear `max-width`, so they can't be distorted by upstream Twitch styling that constrained the image box.

## [1.2.0] - 2026-05-15

### Added
- Highlight favorite chatters by username or badge role. Favorites get a cyan glow and are prioritized over normal chat when the queue or active-message cap is reached.
- Toggle button in the player controls bar to enable/disable the overlay without opening the settings panel.

## [1.1.0] - 2026-05-14

First Chrome Web Store submission.

### Added
- Dynamic mode (rate and scroll-speed adapt when chat is more active than usual).
- Diagnostics surfacing dropped-message counts and reasons in the toolbar and settings panel.
- Channel-change detection via URL polling so the overlay re-initializes when navigating between streams.

### Changed
- Render loop switched to `requestAnimationFrame`; dropped the 80 ms inter-message delay.
- Toolbar icon now opens the floating in-player settings panel directly; the standalone options page was removed.

### Fixed
- Caret jump in text inputs, scroll-distance calculation, dead toolbar icon, leaked listeners on navigation.

## [1.0.0] - 2026-05-14

Initial import of the danmaku-twitch-chat source.
