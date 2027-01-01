/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/config.js: Shared namespace, constants, palette, characters,
                  vehicles, props, and biome definitions.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = root.SS = root.SS || {};

  SS.CONFIG = {
    COLS: 11,                // Total visible columns (0 and 10 are roadside borders)
    PLAYABLE_MIN_COL: 1,     // Leftmost playable column
    PLAYABLE_MAX_COL: 9,     // Rightmost playable column
    START_ROW: 1,            // Starting safe courtyard row
    START_COL: 5,            // Center playable column

    TILE_W: 78,              // Logical tile width (px at scale 1)
    TILE_H: 56,              // Logical tile height (px at scale 1)

    HOP_DURATION: 0.145,     // Seconds per tile hop
    HOP_HEIGHT: 0.48,        // Peak parabolic arc height in tile units
    BUFFER_MAX: 2,           // Max buffered directional inputs during a hop
    BUFFER_WINDOW: 0.24,     // Seconds before buffered input expires

    FIXED_STEP: 1 / 60,      // Fixed simulation step (sec)
    MAX_DT: 0.05,            // Clamp frame delta to prevent spiral jumps

    IDLE_TIMEOUT_SEC: 12.5,  // Seconds before sweeper warning/trigger
    IDLE_WARN_RATIO: 0.72,   // Ratio at which warning horn & red edge pulse start

    CAMERA_LERP: 7.5,        // Smooth camera follow speed
    CAMERA_LEAD_ROWS: 2.2,   // Desired rows ahead of player in view
    CAMERA_DRIFT_START_ROW: 4,
    CAMERA_DRIFT_BASE: 0.14, // Gentle forward camera pressure (rows/sec)
    CAMERA_MAX_LAG_ROWS: 4.5,// Distance behind camera that triggers 'swept'
    VIEW_ROWS_BEHIND: 4,     // Rows rendered/kept active behind cameraRow
    VIEW_ROWS_AHEAD: 18,     // Rows rendered/pre-generated ahead of cameraRow

    WORLD_MIN_COL: -3.4,     // Wrap boundary left for vehicles/rafts
    WORLD_MAX_COL: 13.4,     // Wrap boundary right for vehicles/rafts
    SPAWN_MARGIN: 2.6,       // Extra off-screen spawn margin

    NEAR_MISS_DIST_X: 0.56,  // Extra X distance beyond hitbox that counts as close
    NEAR_MISS_COOLDOWN: 0.6, // Min seconds between near-miss popups
    HORN_MIN_INTERVAL: 1.8,  // Ambient/reactive horn throttling

    MILESTONE_EVERY: 10,     // KM milestone stone interval in rows

    SCORING: {
      POINTS_PER_ROW: 1,
      POINTS_PER_COIN: 2,
      FEVER_COIN_MULT: 2,
      COMBO_POINTS_PER_LEVEL: 3, // e.g. x2 close = +6, x5 FEVER = +15
      MILESTONE_BONUS: 10,       // +10 every 1 km (10 rows)
      SHIELD_SAVE_BONUS: 5
    },

    COMBO_DECAY_SEC: 3.4,    // Seconds before near-miss combo decays
    FEVER_COMBO: 5,          // Near-miss combo required for FEVER mode
    SHIELD_INVULN_SEC: 1.3,  // Brief invulnerability after shield absorbs hit
    MAGNET_DURATION_SEC: 8.0,
    MAGNET_RADIUS_TILES: 3.5,
    SLOWMO_DURATION_SEC: 5.5,
    SLOWMO_SCALE: 0.58,      // Uniform smooth traffic slowdown multiplier

    MAX_VFX_QUEUE: 64,       // Safety cap on pending VFX events
    VFX_STALE_SEC: 2.5,      // Prune unconsumed VFX older than this

    STORAGE_KEYS: {
      bestScore: 'steav_street_best_score_v1',
      totalCoins: 'steav_street_total_coins_v1',
      selectedCharacter: 'steav_street_character_v1',
      muted: 'steav_street_muted',
      musicMuted: 'steav_street_music_muted',
      playerId: 'steav_street_player_id_v1',
      playerName: 'steav_street_player_name_v1',
      visits: 'steav_street_visits_v1',
      firstSeen: 'steav_street_first_seen_v1',
      playerStats: 'steav_street_player_stats_v1'
    }
  };

  SS.PALETTE = {
    cream: '#FBF4E4',
    creamWarm: '#F3E5C8',
    ink: '#2D221C',
    gold: '#E6A82E',
    goldBright: '#FFD15C',
    vermilion: '#C94A38',
    vermilionDark: '#983224',
    laterite: '#C77B55',
    lateriteDark: '#A55E3D',
    paddy: '#6FA856',
    paddyDark: '#5C9146',
    paddyLight: '#85BF67',
    sandstone: '#E5CFA3',
    sandstoneDark: '#C9AE7E',
    asphalt: '#4A4D57',
    asphaltDark: '#3B3E47',
    asphaltLine: '#F2C14E',
    canalBlue: '#4E9AB5',
    canalDeep: '#3E7CA6',
    lotusPink: '#E57A96',
    bamboo: '#B98C4E',
    shadow: 'rgba(45, 34, 28, 0.28)'
  };

  SS.CHARACTERS = [
    {
      id: 'monk',
      name: 'Buddhist Monk',
      shortName: 'Monk',
      spriteKey: 'monk',
      unlock: 0,
      tag: 'Balanced & Calm',
      flavor: 'Golden saffron grace through rush hour.',
      hopPitch: 1.0,
      hopDuration: 0.145,
      dustColor: '#F2C14E',
      accentColor: '#E6A82E',
      facing: 'left'
    },
    {
      id: 'stray_dog',
      name: 'Stray Street Dog',
      shortName: 'Street Dog',
      spriteKey: 'stray_dog',
      unlock: 0,
      tag: 'Agile Hopper',
      flavor: 'Quick paws & sharp neighborhood instincts.',
      hopPitch: 1.28,
      hopDuration: 0.132,
      dustColor: '#E8D4B4',
      accentColor: '#C77B55',
      facing: 'left'
    },
    {
      id: 'steav',
      name: 'Steav',
      shortName: 'Steav',
      sprite: 'youngster_samurai',
      spriteKey: 'youngster_samurai',
      unlock: 0,
      tag: 'Samurai Moto',
      flavor: 'Speeding Honda Dream with a gleaming katana!',
      hopPitch: 1.08,
      hopDuration: 0.134,
      dustColor: '#E56B4E',
      accentColor: '#C94A38',
      facing: 'left'
    }
  ];

  SS.VEHICLE_TYPES = {
    tuktuk: {
      key: 'tuktuk',
      label: 'TukTuk',
      spriteKey: 'tuktuk',
      width: 1.05,          // Hitbox width in tile units
      visualScale: 1.02,
      baseSpeed: 1.45,
      minSpeed: 1.15,
      maxSpeed: 2.55,
      hornKind: 'tuktuk',
      weight: 30,
      gapMin: 3.4,
      gapMax: 5.8,
      rattle: 1.0,
      wheelDust: true,
      facing: 'left',
      accentColor: '#E6A82E',
      reasonKey: 'hit_tuktuk',
      crashMessage: 'Bonked by a TukTuk!'
    },
    romork: {
      key: 'romork',
      label: 'Romork',
      spriteKey: 'romork',
      width: 1.75,
      visualScale: 1.08,
      baseSpeed: 1.4,
      minSpeed: 1.1,
      maxSpeed: 2.35,
      hornKind: 'tuktuk',
      weight: 22,
      gapMin: 3.8,
      gapMax: 6.4,
      rattle: 0.85,
      wheelDust: true,
      facing: 'left',
      accentColor: '#C94A38',
      reasonKey: 'hit_romork',
      crashMessage: 'Clippety-clapped by a Romork!'
    },
    camry: {
      key: 'camry',
      label: 'Camry 2000',
      spriteKey: 'camry',
      width: 1.45,
      visualScale: 1.06,
      baseSpeed: 2.2,
      minSpeed: 1.75,
      maxSpeed: 3.65,
      hornKind: 'camry',
      weight: 24,
      gapMin: 4.1,
      gapMax: 6.8,
      rattle: 0.25,
      wheelDust: true,
      facing: 'left',
      accentColor: '#4A4D57',
      reasonKey: 'hit_camry',
      crashMessage: 'Out-swerved by the Camry 2000!'
    },
    truck: {
      key: 'truck',
      label: 'Cargo Truck',
      spriteKey: 'truck',
      width: 1.95,
      visualScale: 1.18,
      baseSpeed: 1.2,
      minSpeed: 0.95,
      maxSpeed: 1.95,
      hornKind: 'truck',
      weight: 16,
      gapMin: 4.4,
      gapMax: 7.0,
      rattle: 1.35,
      wheelDust: true,
      facing: 'left',
      accentColor: '#3E7CA6',
      reasonKey: 'hit_truck',
      crashMessage: 'Flattened by the Blue Cargo Truck!'
    },
    honda_dream: {
      key: 'honda_dream',
      label: 'Honda Dream 125',
      spriteKey: 'honda_dream',
      width: 0.92,
      visualScale: 0.96,
      baseSpeed: 2.5,
      minSpeed: 1.95,
      maxSpeed: 3.9,
      hornKind: 'moto',
      weight: 26,
      gapMin: 3.5,
      gapMax: 6.0,
      rattle: 0.65,
      wheelDust: true,
      facing: 'left',
      accentColor: '#C94A38',
      reasonKey: 'hit_honda_dream',
      crashMessage: 'Zipped by a Honda Dream 125!'
    },
    youngster_samurai: {
      key: 'youngster_samurai',
      label: 'Samurai Moto',
      spriteKey: 'youngster_samurai',
      width: 1.0,
      visualScale: 1.02,
      baseSpeed: 3.05,
      minSpeed: 2.45,
      maxSpeed: 4.45,
      hornKind: 'samurai',
      weight: 15,
      gapMin: 4.5,
      gapMax: 7.2,
      rattle: 0.95,
      wheelDust: true,
      facing: 'left',
      accentColor: '#E6A82E',
      reasonKey: 'hit_youngster_samurai',
      crashMessage: 'Chopped by Steav on a Honda Dream!'
    }
  };

  SS.PROP_TYPES = {
    palm_trees: {
      key: 'palm_trees',
      label: 'Sugar Palm Trees',
      spriteKey: 'palm_trees',
      fallbackKeys: ['palm_tree_tall', 'palm_tree_short', 'palm_trees'],
      blocking: true,
      scale: 1.18,
      decorative: false
    },
    spirit_house: {
      key: 'spirit_house',
      label: 'Spirit House',
      spriteKey: 'spirit_house',
      fallbackKeys: ['spirit_house'],
      blocking: true,
      scale: 1.04,
      decorative: false
    },
    km_stone: {
      key: 'km_stone',
      label: 'Kilometer Stone',
      spriteKey: 'km_stone',
      fallbackKeys: ['km_stone'],
      blocking: false,
      scale: 0.78,
      decorative: true
    },
    cafe_set: {
      key: 'cafe_set',
      label: 'Street Cafe Set',
      spriteKey: 'cafe_set',
      fallbackKeys: ['cafe_set'],
      blocking: true,
      scale: 0.92,
      decorative: false
    },
    food_cart: {
      key: 'food_cart',
      label: 'Street Food Cart',
      spriteKey: 'food_cart',
      fallbackKeys: ['food_cart'],
      blocking: true,
      scale: 1.04,
      decorative: false
    },
    stray_dog: {
      key: 'stray_dog',
      label: 'Sleepy Street Dog',
      spriteKey: 'stray_dog',
      fallbackKeys: ['stray_dog'],
      blocking: false,
      scale: 0.78,
      decorative: true
    },
    barrier_cone: {
      key: 'barrier_cone',
      label: 'Road Barrier & Cone',
      spriteKey: 'barrier_cone',
      fallbackKeys: ['barrier_cone'],
      blocking: true,
      scale: 0.88,
      decorative: false
    }
  };

  SS.BIOMES = {
    phnom_penh: {
      id: 'phnom_penh',
      name: 'Phnom Penh',
      shortName: 'Phnom Penh',
      accent: '#C94A38',
      safeTypes: ['safe_pagoda', 'safe_grass'],
      vehicles: ['tuktuk', 'camry', 'honda_dream', 'romork', 'youngster_samurai'],
      borderProps: ['food_cart', 'cafe_set', 'spirit_house', 'palm_trees', 'barrier_cone'],
      safeProps: ['cafe_set', 'food_cart', 'spirit_house', 'barrier_cone', 'stray_dog'],
      waterChance: 0.14,
      minRoadRun: 1,
      maxRoadRun: 4,
      coinRate: 0.44,
      speedMult: 1.0,
      crosswalkChance: 0.3
    },
    highway: {
      id: 'highway',
      name: 'National Highway',
      shortName: 'Highway',
      accent: '#C77B55',
      safeTypes: ['safe_dirt'],
      vehicles: ['truck', 'camry', 'romork', 'honda_dream', 'youngster_samurai', 'tuktuk'],
      borderProps: ['barrier_cone', 'palm_trees', 'stray_dog', 'spirit_house'],
      safeProps: ['barrier_cone', 'palm_trees', 'stray_dog', 'food_cart'],
      waterChance: 0.1,
      minRoadRun: 2,
      maxRoadRun: 5,
      coinRate: 0.42,
      speedMult: 1.12,
      crosswalkChance: 0.12
    },
    countryside: {
      id: 'countryside',
      name: 'Rice Paddies',
      shortName: 'Countryside',
      accent: '#5C9146',
      safeTypes: ['safe_grass', 'safe_dirt'],
      vehicles: ['tuktuk', 'romork', 'honda_dream', 'truck'],
      borderProps: ['palm_trees', 'spirit_house', 'stray_dog', 'cafe_set'],
      safeProps: ['palm_trees', 'stray_dog', 'spirit_house', 'cafe_set'],
      waterChance: 0.36,
      minRoadRun: 1,
      maxRoadRun: 3,
      coinRate: 0.5,
      speedMult: 0.96,
      crosswalkChance: 0.1
    },
    pagoda: {
      id: 'pagoda',
      name: 'Golden Pagoda',
      shortName: 'Pagoda',
      accent: '#E6A82E',
      safeTypes: ['safe_pagoda', 'safe_grass'],
      vehicles: ['tuktuk', 'honda_dream', 'romork', 'camry'],
      borderProps: ['spirit_house', 'palm_trees', 'food_cart', 'cafe_set'],
      safeProps: ['spirit_house', 'palm_trees', 'cafe_set', 'stray_dog'],
      waterChance: 0.24,
      minRoadRun: 1,
      maxRoadRun: 3,
      coinRate: 0.58,
      speedMult: 0.94,
      crosswalkChance: 0.35
    }
  };

  SS.BIOME_ORDER = ['phnom_penh', 'highway', 'countryside', 'pagoda'];

  SS.POWERUP_TYPES = {
    shield: {
      key: 'shield',
      label: 'Golden Lotus Shield',
      shortLabel: 'Shield',
      icon: 'assets/sprites/icons/powerup_shield.png',
      color: '#FFD15C',
      duration: 0
    },
    magnet: {
      key: 'magnet',
      label: 'Iced Coffee Charm',
      shortLabel: 'Magnet',
      icon: 'assets/sprites/icons/powerup_magnet.png',
      color: '#E57A96',
      duration: 8.0,
      radius: 3.5
    },
    slowmo: {
      key: 'slowmo',
      label: 'Temple Bell Slow-Mo',
      shortLabel: 'Slow-Mo',
      icon: 'assets/sprites/icons/powerup_slowmo.png',
      color: '#4E9AB5',
      duration: 5.5,
      speedScale: 0.58
    }
  };

  SS.POWERUP_ORDER = ['shield', 'magnet', 'slowmo'];

  SS.DEATH_MESSAGES = {
    hit_tuktuk: { text: 'Bonked by a TukTuk!', culpritSprite: 'tuktuk' },
    hit_romork: { text: 'Clipped by a Romork trailer!', culpritSprite: 'romork' },
    hit_camry: { text: 'Out-swerved by the Camry 2000!', culpritSprite: 'camry' },
    hit_truck: { text: 'Flattened by the Cargo Truck!', culpritSprite: 'truck' },
    hit_honda_dream: { text: 'Zipped by a Honda Dream 125!', culpritSprite: 'honda_dream' },
    hit_youngster_samurai: { text: 'Chopped by Steav on a Honda Dream!', culpritSprite: 'youngster_samurai' },
    hit_steav_mirror: { text: 'Out-dueled by another Steav!', culpritSprite: 'youngster_samurai' },
    water: { text: 'Splash in the Lotus Canal!', culpritSprite: null },
    swept: { text: 'Too slow! Left behind!', culpritSprite: 'youngster_samurai' }
  };

  SS.getCharacter = function (id) {
    for (var i = 0; i < SS.CHARACTERS.length; i++) {
      if (SS.CHARACTERS[i].id === id) return SS.CHARACTERS[i];
    }
    return SS.CHARACTERS[0];
  };

  SS.getVehicleType = function (key) {
    return SS.VEHICLE_TYPES[key] || SS.VEHICLE_TYPES.tuktuk;
  };

  SS.getPropType = function (key) {
    return SS.PROP_TYPES[key] || null;
  };

  SS.getBiome = function (id) {
    return SS.BIOMES[id] || SS.BIOMES.phnom_penh;
  };

  SS.getDeathInfo = function (reasonKey, charId) {
    if (reasonKey === 'hit_youngster_samurai' && charId === 'steav') {
      return SS.DEATH_MESSAGES.hit_steav_mirror;
    }
    return SS.DEATH_MESSAGES[reasonKey] || {
      text: 'Flattened on Steav Street!',
      culpritSprite: null
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
