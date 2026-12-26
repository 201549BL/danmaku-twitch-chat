const DANMAKU_CONSTANTS = {
  PERSONALIZATION_BASELINE: {
    effects: ['duotoneFlow', 'duotoneEmber', 'duotoneGlitch'],
    palettes: ['monochrome', 'analogous', 'complementary'],
  },

  SELECTORS: {
    PLAYER: '[data-a-target="video-player"]',
    PLAYER_CONTAINER: '.video-player__container',
    // Live chat selectors
    CHAT_CONTAINER: '.chat-scrollable-area__message-container',
    CHAT_LINE: '[data-a-target="chat-line-message"]',
    CHAT_USERNAME: '[data-a-target="chat-message-username"]',
    CHAT_TEXT: '[data-a-target="chat-line-message-body"]',
    CHAT_BADGE: '.chat-badge',
    CHAT_EMOTE: '.chat-image',
    CHAT_INPUT: '[data-a-target="chat-input"]',
    CHAT_STATUS: '.chat-line__status',
    // VOD chat selectors
    VOD_CHAT_CONTAINER: '.video-chat__message-list-wrapper',
    VOD_CHAT_LINE: '.vod-message',
    VOD_CHAT_USERNAME: '[data-a-target="chat-message-username"]',
    VOD_CHAT_TEXT: '.video-chat__message',
  },

  RENDERERS: ['dom', 'webgpu', 'auto'],

  DEFAULTS: {
    renderer: 'auto',
    enabled: true,
    fullscreenOnly: false,
    quickChat: false,
    fontFamily: 'system',
    fontSize: 24,
    rows: 3,
    duration: 10,
    opacity: 0.9,
    maxMessageLength: 160,
    showUsernames: true,
    showUsernamesFavoritesOnly: false,
    usernameEffectStyle: 'signature',
    usernameEffect: 'duotoneFlow',
    usernameEffectPalette: 'analogous',
    usernameEffectScope: 'favorites',
    signatureEffectPool: ['duotoneFlow', 'duotoneEmber', 'duotoneGlitch'],
    signaturePalettePool: ['monochrome', 'analogous', 'complementary'],
    signatureKnownEffects: ['duotoneFlow', 'duotoneEmber', 'duotoneGlitch'],
    signatureKnownPalettes: ['monochrome', 'analogous', 'complementary'],
    showReplyContext: true,
    regionTop: 0,
    regionHeight: 13,
    maxActiveMessages: 50,
    maxMessagesPerSecond: 5,
    animationMode: 'scroll',
    popFadeLifetime: 4,
    showBadges: true,
    pauseOnHover: false,
    pauseOnVideoPause: true,
    highlightUsername: '',
    highlightUsers: '',
    highlightBadges: ['broadcaster', 'moderator', 'vip'],
    dynamicMode: true,
  },

  ANIMATION_MODES: ['scroll', 'reverse', 'drift', 'popFade', 'slideUp'],

  STATIONARY_MODES: ['popFade', 'slideUp'],

  TEXT_EFFECT_STYLES: [
    {
      key: 'original',
      label: 'Off',
      description: 'Use the chatter\'s original Twitch color without animation.',
    },
    {
      key: 'custom',
      label: 'Fixed',
      description: 'Use the same effect and color pairing for every selected chatter.',
    },
    {
      key: 'signature',
      label: 'Personalized',
      description: 'Give each chatter a consistent look based on their username.',
    },
  ],

  TEXT_EFFECTS: [
    {
      key: 'duotoneFlow',
      label: 'Flow',
      description: 'A smooth color sweep across the username.',
    },
    {
      key: 'duotoneEmber',
      label: 'Ember',
      description: 'Rising sparks and organic texture inside the username.',
      texture: 'assets/text-effects/ember.webp',
    },
    {
      key: 'duotoneGlitch',
      label: 'Glitch',
      description: 'Brief displaced color slices over the original username.',
    },
  ],

  TEXT_EFFECT_PALETTES: [
    {
      key: 'monochrome',
      label: 'Same hue',
      description: 'Two lightness levels of the chatter\'s original hue.',
    },
    {
      key: 'analogous',
      label: 'Nearby hues',
      description: 'The original color plus a nearby hue for gentle contrast.',
    },
    {
      key: 'complementary',
      label: 'Opposite hues',
      description: 'The original color plus a softened opposite hue for bold contrast.',
    },
  ],

  TEXT_EFFECT_SCOPES: ['favorites', 'everyone'],

  HIGHLIGHT_BADGE_ROLES: [
    { key: 'broadcaster', label: 'Broadcaster', match: 'broadcaster' },
    { key: 'moderator', label: 'Mod', match: 'moderator' },
    { key: 'vip', label: 'VIP', match: 'vip' },
    { key: 'subscriber', label: 'Sub', match: 'subscriber' },
    { key: 'founder', label: 'Founder', match: 'founder' },
    { key: 'verified', label: 'Verified', match: 'verified' },
    { key: 'staff', label: 'Staff', match: 'staff' },
    { key: 'artist', label: 'Artist', match: 'artist' },
  ],

  LIMITS: {
    minFontSize: 12,
    maxFontSize: 48,
    minRows: 1,
    maxRows: 48,
    minDuration: 3,
    maxDuration: 30,
    minOpacity: 0.1,
    maxOpacity: 1,
    minRegionTop: 0,
    maxRegionTop: 100,
    minRegionHeight: 5,
    maxRegionHeight: 100,
    minPopFadeLifetime: 1,
    maxPopFadeLifetime: 15,
    maxActiveMessages: 300,
    maxMessagesPerSecond: 120,
  },

  DENSITY: {
    dom: { rows: 10, active: 100, rate: 20, burstRate: 30 },
    gpu: { rows: 48, active: 300, rate: 120, burstRate: 120 },
  },

  messageTime(base, stationary, pressure) {
    const reduction = stationary ? 0.45 : 0.55;
    const floor = Math.min(base, stationary ? 1.5 : 2.5);
    return Math.max(floor, base * (1 - reduction * pressure));
  },

  laneGeometry(settings, playerHeight, gpu) {
    const height = Math.max(0, playerHeight);
    const footprint = settings.get('fontSize') * height / this.REFERENCE_PLAYER_HEIGHT * 1.4;
    const top = Math.min(height, settings.get('regionTop') / 100 * height);
    const regionHeight = Math.max(0, Math.min(height - top, settings.get('regionHeight') / 100 * height));
    const count = Math.max(1, Math.min(settings.get('rows'), this.DENSITY[gpu ? 'gpu' : 'dom'].rows));
    const start = Math.min(top, Math.max(0, height - footprint));
    const space = Math.max(0, Math.min(regionHeight, height - start) - footprint);
    const pitch = count > 1 ? space / (count - 1) : 0;
    return { count, footprint, overlapping: count > 1 && pitch < footprint, top: index => start + (count === 1 ? space / 2 : index * pitch) };
  },

  REFERENCE_PLAYER_HEIGHT: 720,

  REGION_PRESETS: {
    top: { regionTop: 0, regionHeight: 35 },
    middle: { regionTop: 33, regionHeight: 34 },
    bottom: { regionTop: 65, regionHeight: 35 },
    full: { regionTop: 0, regionHeight: 100 },
  },
};
