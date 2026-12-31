/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/juice.js: Game-feel juice engine (hit-stop, camera zoom punch,
                 directional shake, impact/fever flash overlay, combo styles,
                 and persistent Cambodian arcade achievements).
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = root.SS = root.SS || {};

  var STORAGE_KEY = 'steav_street_achievements';
  var HIT_STOP_SCALE = 0.08;
  var HIT_STOP_MAX = 0.35;
  var ZOOM_MIN = 0.96;
  var ZOOM_MAX = 1.08;
  var ZOOM_STIFFNESS = 195;
  var ZOOM_DAMPING = 18;
  var SHAKE_MAX = 28;
  var SHAKE_DECAY = 11.5;

  var ACHIEVEMENTS = [
    {
      id: 'first_km',
      title: '1 km Milestone',
      desc: 'Reach 10 rows / 1 km',
      icon: '🏁'
    },
    {
      id: 'far_traveler',
      title: 'Highway Legend',
      desc: 'Reach 50 rows / 5 km',
      icon: '🏆'
    },
    {
      id: 'near_miss_3',
      title: 'Close Call',
      desc: 'Chain a 3x near-miss combo',
      icon: '⚡'
    },
    {
      id: 'fever_mode',
      title: 'FEVER Runner',
      desc: 'Hit a 5x near-miss combo!',
      icon: '🔥'
    },
    {
      id: 'alms_25',
      title: 'Merit Collector',
      desc: 'Collect 25 lifetime Merit Coins',
      icon: '🪙'
    },
    {
      id: 'shield_save',
      title: 'Lotus Blessing',
      desc: 'Survive a hit with the Golden Lotus Shield',
      icon: '🪷'
    },
    {
      id: 'steav_duel',
      title: 'Steav Showdown',
      desc: 'Score 15+ playing as Steav',
      icon: '⚔️'
    },
    {
      id: 'monsoon_walker',
      title: 'Monsoon Survivor',
      desc: 'Reach row 30+ in the rain',
      icon: '🌧️'
    }
  ];

  var ACHIEVEMENT_MAP = {};
  for (var i = 0; i < ACHIEVEMENTS.length; i++) {
    ACHIEVEMENT_MAP[ACHIEVEMENTS[i].id] = ACHIEVEMENTS[i];
  }

  // Transient juice state
  var hitStopRemaining = 0;

  var zoomOffset = 0;
  var zoomVel = 0;

  var shakeMag = 0;
  var shakeDirX = 0;
  var shakeDirY = 0;
  var shakePhase = 0;
  var shakeOutX = 0;
  var shakeOutY = 0;

  var flashColor = '#FFF6D6';
  var flashAlpha = 0;
  var flashDuration = 0.22;
  var flashRemaining = 0;

  var glowPhase = 0;

  // Persistent achievements state
  var unlockedSet = {};

  function clamp(val, min, max) {
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function safeNumber(val, fallback) {
    var n = Number(val);
    return isFinite(n) ? n : (fallback || 0);
  }

  function getStorage() {
    try {
      if (root && root.localStorage) return root.localStorage;
    } catch (_) {
      return null;
    }
    return null;
  }

  function loadAchievements() {
    unlockedSet = {};
    var ls = getStorage();
    if (!ls) return;
    try {
      var raw = ls.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (var j = 0; j < parsed.length; j++) {
          var id = parsed[j];
          if (typeof id === 'string' && ACHIEVEMENT_MAP[id]) {
            unlockedSet[id] = true;
          }
        }
      }
    } catch (_) {
      // Corrupt or blocked storage: start cleanly in memory
    }
  }

  function saveAchievements() {
    var ls = getStorage();
    if (!ls) return;
    try {
      var ids = getUnlockedIds();
      ls.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch (_) {
      // Ignore storage quota/security errors
    }
  }

  // --------------------------------------------------------------------------
  // Hit-Stop (Impact Freeze-Frame)
  // --------------------------------------------------------------------------
  function triggerHitStop(durationSec) {
    var d = clamp(safeNumber(durationSec, 0.05), 0, HIT_STOP_MAX);
    if (d > hitStopRemaining) {
      hitStopRemaining = d;
    }
  }

  function stepHitStop(rawDt) {
    var dt = clamp(safeNumber(rawDt, 0), 0, 0.1);
    if (hitStopRemaining > 0) {
      hitStopRemaining = Math.max(0, hitStopRemaining - dt);
      return {
        simDt: dt * HIT_STOP_SCALE,
        frozen: true
      };
    }
    return {
      simDt: dt,
      frozen: false
    };
  }

  // --------------------------------------------------------------------------
  // Camera Zoom Punch & Directional Shake
  // --------------------------------------------------------------------------
  function punchZoom(amount) {
    var a = clamp(safeNumber(amount, 0.03), -0.06, 0.1);
    zoomOffset = clamp(zoomOffset + a, ZOOM_MIN - 1.0, ZOOM_MAX - 1.0);
    // Give a gentle matching outward impulse so the spring feels lively
    zoomVel = clamp(zoomVel + a * 3.5, -1.2, 1.2);
  }

  function addShake(intensity, dirX, dirY) {
    var power = clamp(safeNumber(intensity, 0), 0, SHAKE_MAX);
    if (power <= 0) return;

    shakeMag = clamp(Math.max(shakeMag, 0) + power, 0, SHAKE_MAX);

    var dx = safeNumber(dirX, 0);
    var dy = safeNumber(dirY, 0);
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > 0.0001) {
      shakeDirX = dx / len;
      shakeDirY = dy / len;
    } else {
      // Pseudo-directional impulse based on current phase when unguided
      shakeDirX = Math.cos(shakePhase * 3.7 + 0.6);
      shakeDirY = Math.sin(shakePhase * 4.3 + 1.1);
    }

    // Immediate first-frame kick offset so consumers querying before update() see impact
    shakeOutX = shakeDirX * shakeMag * 0.65;
    shakeOutY = shakeDirY * shakeMag * 0.65;
  }

  function update(dt) {
    var step = clamp(safeNumber(dt, 0), 0, 0.1);
    if (step <= 0) return;

    glowPhase += step;

    // Damped spring returning zoomOffset -> 0
    if (Math.abs(zoomOffset) > 0.00008 || Math.abs(zoomVel) > 0.0008) {
      var accel = -ZOOM_STIFFNESS * zoomOffset - ZOOM_DAMPING * zoomVel;
      zoomVel += accel * step;
      zoomOffset += zoomVel * step;
      zoomOffset = clamp(zoomOffset, ZOOM_MIN - 1.0, ZOOM_MAX - 1.0);
      if (Math.abs(zoomOffset) <= 0.0001 && Math.abs(zoomVel) <= 0.001) {
        zoomOffset = 0;
        zoomVel = 0;
      }
    } else {
      zoomOffset = 0;
      zoomVel = 0;
    }

    // Directional decaying shake
    if (shakeMag > 0.04) {
      shakePhase += step * 52;
      shakeMag *= Math.exp(-SHAKE_DECAY * step);
      var wave = Math.sin(shakePhase) * 0.72 + Math.cos(shakePhase * 1.93) * 0.28;
      var perpX = -shakeDirY;
      var perpY = shakeDirX;
      var jitter = Math.sin(shakePhase * 1.47 + 0.8) * 0.28;
      shakeOutX = (shakeDirX * wave + perpX * jitter) * shakeMag;
      shakeOutY = (shakeDirY * wave + perpY * jitter) * shakeMag;
      if (shakeMag <= 0.04) {
        shakeMag = 0;
        shakeOutX = 0;
        shakeOutY = 0;
      }
    } else {
      shakeMag = 0;
      shakeOutX = 0;
      shakeOutY = 0;
    }

    // Screen flash decay
    if (flashRemaining > 0) {
      flashRemaining = Math.max(0, flashRemaining - step);
    }
  }

  function getZoom() {
    return clamp(1.0 + zoomOffset, ZOOM_MIN, ZOOM_MAX);
  }

  function getShakeOffset() {
    return {
      x: shakeOutX,
      y: shakeOutY
    };
  }

  // --------------------------------------------------------------------------
  // Impact / Fever Flash Overlay
  // --------------------------------------------------------------------------
  function triggerFlash(color, alpha, duration) {
    var col = (typeof color === 'string' && color.length > 0) ? color : '#FFF6D6';
    var a = clamp(safeNumber(alpha, 0.35), 0, 1);
    var d = clamp(safeNumber(duration, 0.22), 0.02, 2.0);

    var currentStrength = flashRemaining > 0 && flashDuration > 0
      ? flashAlpha * (flashRemaining / flashDuration)
      : 0;

    if (a >= currentStrength * 0.85 || flashRemaining <= 0) {
      flashColor = col;
      flashAlpha = a;
      flashDuration = d;
      flashRemaining = d;
    }
  }

  function drawFlash(ctx, width, height) {
    if (!ctx || flashRemaining <= 0 || flashAlpha <= 0 || flashDuration <= 0) {
      return;
    }
    var ratio = clamp(flashRemaining / flashDuration, 0, 1);
    // Smooth ease-out fade for crisp punch without harsh cutoff
    var currentAlpha = clamp(flashAlpha * ratio * Math.sqrt(ratio), 0, 1);
    if (currentAlpha <= 0.002) return;

    var w = safeNumber(width, 0);
    var h = safeNumber(height, 0);
    if (w <= 0 || h <= 0) return;

    if (typeof ctx.save === 'function') ctx.save();
    if (typeof ctx.globalAlpha === 'number') ctx.globalAlpha = currentAlpha;
    ctx.fillStyle = flashColor;
    if (typeof ctx.fillRect === 'function') ctx.fillRect(0, 0, w, h);
    if (typeof ctx.restore === 'function') ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Combo Color & Fever Helpers
  // --------------------------------------------------------------------------
  function getComboStyle(combo) {
    var c = Math.max(0, Math.floor(safeNumber(combo, 0)));
    if (c <= 1) {
      return {
        color: '#FBF4E4',
        label: '',
        isFever: false,
        glowAlpha: 0
      };
    }
    if (c === 2) {
      return {
        color: '#F7C957',
        label: 'x2 NICE!',
        isFever: false,
        glowAlpha: 0.25
      };
    }
    if (c === 3) {
      return {
        color: '#F2A33C',
        label: 'x3 SLICK!',
        isFever: false,
        glowAlpha: 0.42
      };
    }
    if (c === 4) {
      return {
        color: '#F07138',
        label: 'x4 HOT!',
        isFever: false,
        glowAlpha: 0.62
      };
    }
    // 5+: Vibrant vermilion-gold lotus FEVER glow!
    var pulse = 0.5 + 0.5 * Math.sin(glowPhase * 9.5);
    return {
      color: pulse > 0.55 ? '#FFE066' : '#FF5A36',
      label: 'x' + c + ' FEVER!',
      isFever: true,
      glowAlpha: clamp(0.76 + pulse * 0.22, 0, 1)
    };
  }

  // --------------------------------------------------------------------------
  // Achievements System
  // --------------------------------------------------------------------------
  function checkCondition(id, stats) {
    var score = Math.max(
      safeNumber(stats.score, 0),
      safeNumber(stats.maxRow, 0),
      safeNumber(stats.bestRow, 0),
      safeNumber(stats.row, 0)
    );
    var combo = Math.max(
      safeNumber(stats.maxCombo, 0),
      safeNumber(stats.bestCombo, 0),
      safeNumber(stats.combo, 0)
    );
    var coins = Math.max(
      safeNumber(stats.totalCoins, 0),
      safeNumber(stats.lifetimeCoins, 0),
      safeNumber(stats.coins, 0)
    );
    var shieldSaves = safeNumber(stats.shieldSaves, 0) + (stats.shieldSaved === true ? 1 : 0);
    var charId = stats.charId || stats.characterId || stats.character || '';
    var weatherId = typeof stats.weather === 'string'
      ? stats.weather
      : (stats.weather && typeof stats.weather.id === 'string' ? stats.weather.id : (stats.weatherId || ''));
    var inRain = weatherId === 'monsoon' || safeNumber(stats.rainIntensity, 0) > 0.25 || Boolean(stats.isRaining);
    var currentRow = Math.max(
      safeNumber(stats.row, 0),
      safeNumber(stats.score, 0),
      safeNumber(stats.maxRow, 0)
    );
    var maxMonsoonRow = safeNumber(stats.maxMonsoonRow, 0);

    switch (id) {
      case 'first_km':
        return score >= 10;
      case 'far_traveler':
        return score >= 50;
      case 'near_miss_3':
        return combo >= 3;
      case 'fever_mode':
        return combo >= 5;
      case 'alms_25':
        return coins >= 25;
      case 'shield_save':
        return shieldSaves >= 1;
      case 'steav_duel':
        return charId === 'steav' && score >= 15;
      case 'monsoon_walker':
        return maxMonsoonRow >= 30 || (inRain && currentRow >= 30);
      default:
        return false;
    }
  }

  function evaluateAchievements(stats) {
    var s = stats || {};
    var newlyUnlocked = [];
    var changed = false;

    for (var j = 0; j < ACHIEVEMENTS.length; j++) {
      var ach = ACHIEVEMENTS[j];
      if (unlockedSet[ach.id]) continue;
      if (checkCondition(ach.id, s)) {
        unlockedSet[ach.id] = true;
        changed = true;
        newlyUnlocked.push({
          id: ach.id,
          title: ach.title,
          desc: ach.desc,
          icon: ach.icon
        });
      }
    }

    if (changed) {
      saveAchievements();
    }

    return newlyUnlocked;
  }

  function getUnlockedIds() {
    var out = [];
    for (var j = 0; j < ACHIEVEMENTS.length; j++) {
      if (unlockedSet[ACHIEVEMENTS[j].id]) {
        out.push(ACHIEVEMENTS[j].id);
      }
    }
    return out;
  }

  function getAllAchievements() {
    var out = [];
    for (var j = 0; j < ACHIEVEMENTS.length; j++) {
      var ach = ACHIEVEMENTS[j];
      out.push({
        id: ach.id,
        title: ach.title,
        desc: ach.desc,
        icon: ach.icon,
        unlocked: Boolean(unlockedSet[ach.id])
      });
    }
    return out;
  }

  function getUnlockedCount() {
    var count = 0;
    for (var j = 0; j < ACHIEVEMENTS.length; j++) {
      if (unlockedSet[ACHIEVEMENTS[j].id]) count++;
    }
    return count;
  }

  function resetTransient() {
    hitStopRemaining = 0;
    zoomOffset = 0;
    zoomVel = 0;
    shakeMag = 0;
    shakeDirX = 0;
    shakeDirY = 0;
    shakeOutX = 0;
    shakeOutY = 0;
    flashAlpha = 0;
    flashRemaining = 0;
  }

  // Hydrate persisted achievements immediately on load
  loadAchievements();

  SS.juice = {
    STORAGE_KEY: STORAGE_KEY,
    ACHIEVEMENTS: ACHIEVEMENTS,
    triggerHitStop: triggerHitStop,
    stepHitStop: stepHitStop,
    punchZoom: punchZoom,
    addShake: addShake,
    update: update,
    getZoom: getZoom,
    getShakeOffset: getShakeOffset,
    triggerFlash: triggerFlash,
    drawFlash: drawFlash,
    getComboStyle: getComboStyle,
    evaluateAchievements: evaluateAchievements,
    getUnlockedIds: getUnlockedIds,
    getAllAchievements: getAllAchievements,
    getUnlockedCount: getUnlockedCount,
    resetTransient: resetTransient
  };
})(typeof window !== 'undefined' ? window : globalThis);
