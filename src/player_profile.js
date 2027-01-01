/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/player_profile.js: Local player identity, returning-visit tracking,
   nickname sanitization, and per-nickname personal record stats.
   Attaches window.SS.playerProfile.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = (root.SS = root.SS || {});

  var STORAGE_KEYS = {
    playerId: 'steav_street_player_id_v1',
    playerName: 'steav_street_player_name_v1',
    visits: 'steav_street_visits_v1',
    firstSeen: 'steav_street_first_seen_v1',
    playerStats: 'steav_street_player_stats_v1'
  };

  var MAX_NAME_LEN = 16;

  var SUGGESTED_NAMES = [
    'AngkorAce',
    'TukTukKing',
    'MekongDash',
    'PhnomRunner',
    'PalmHopper',
    'LotusStar',
    'DreamRider',
    'SteavFan',
    'KampuStar',
    'AmokHero',
    'RoneatPro',
    'TonleFlash'
  ];

  var sessionVisitMarked = false;

  function hasLocalStorage() {
    try {
      return !!root.localStorage;
    } catch (_) {
      return false;
    }
  }

  function safeGet(key) {
    try {
      return root.localStorage ? root.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(key, String(val));
        return true;
      }
    } catch (_) {
      /* ignore storage quota / privacy errors */
    }
    return false;
  }

  function sanitizeName(raw) {
    var s = String(raw == null ? '' : raw);
    // Strip control chars & HTML-significant symbols, collapse whitespace
    s = s.replace(/[\u0000-\u001F\u007F<>'"`]/g, '');
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > MAX_NAME_LEN) s = s.slice(0, MAX_NAME_LEN).trim();
    return s;
  }

  function normalizeName(raw) {
    return sanitizeName(raw).toLowerCase();
  }

  function generatePlayerId() {
    try {
      if (root.crypto && typeof root.crypto.randomUUID === 'function') {
        return root.crypto.randomUUID();
      }
    } catch (_) {
      /* fall through to safe fallback */
    }
    return 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
  }

  function ensurePlayerId() {
    var existing = safeGet(STORAGE_KEYS.playerId);
    if (existing && String(existing).trim()) {
      return String(existing).trim();
    }
    var id = generatePlayerId();
    safeSet(STORAGE_KEYS.playerId, id);
    return id;
  }

  function ensureFirstSeen() {
    var existing = safeGet(STORAGE_KEYS.firstSeen);
    if (existing && String(existing).trim()) {
      return String(existing).trim();
    }
    var iso = new Date().toISOString();
    safeSet(STORAGE_KEYS.firstSeen, iso);
    return iso;
  }

  function readVisitCount() {
    var n = parseInt(safeGet(STORAGE_KEYS.visits), 10);
    return isFinite(n) && n >= 0 ? n : 0;
  }

  function markVisit() {
    var count = readVisitCount();
    if (!sessionVisitMarked) {
      count += 1;
      safeSet(STORAGE_KEYS.visits, String(count));
      sessionVisitMarked = true;
    }
    return count;
  }

  function emptyBucket() {
    return {
      bestScore: 0,
      totalRuns: 0,
      totalCoins: 0,
      bestCombo: 0,
      bestDistanceRows: 0,
      lastCharId: '',
      lastPlayedAt: null
    };
  }

  function sanitizeBucket(raw) {
    var b = raw && typeof raw === 'object' ? raw : {};
    return {
      bestScore: Math.max(0, Math.floor(Number(b.bestScore) || 0)),
      totalRuns: Math.max(0, Math.floor(Number(b.totalRuns) || 0)),
      totalCoins: Math.max(0, Math.floor(Number(b.totalCoins) || 0)),
      bestCombo: Math.max(0, Math.floor(Number(b.bestCombo) || 0)),
      bestDistanceRows: Math.max(0, Math.floor(Number(b.bestDistanceRows) || 0)),
      lastCharId: typeof b.lastCharId === 'string' ? b.lastCharId : '',
      lastPlayedAt: typeof b.lastPlayedAt === 'string' ? b.lastPlayedAt : null
    };
  }

  function readStatsStore() {
    var raw = safeGet(STORAGE_KEYS.playerStats);
    var store = { overall: emptyBucket(), byName: {} };
    if (!raw) return store;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return store;
      }
      if (parsed.byName && typeof parsed.byName === 'object') {
        store.overall = sanitizeBucket(parsed.overall);
        for (var k in parsed.byName) {
          if (Object.prototype.hasOwnProperty.call(parsed.byName, k)) {
            var nk = normalizeName(k);
            if (nk) store.byName[nk] = sanitizeBucket(parsed.byName[k]);
          }
        }
      } else {
        // Support flat map format: { [normalizedName]: { bestScore, totalRuns, ... } }
        var totalRuns = 0;
        var totalCoins = 0;
        var bestScore = 0;
        var lastPlayedAt = null;
        for (var key in parsed) {
          if (!Object.prototype.hasOwnProperty.call(parsed, key)) continue;
          var bucket = sanitizeBucket(parsed[key]);
          var normKey = normalizeName(key);
          if (normKey) {
            store.byName[normKey] = bucket;
            totalRuns += bucket.totalRuns;
            totalCoins += bucket.totalCoins;
            if (bucket.bestScore > bestScore) bestScore = bucket.bestScore;
            if (bucket.lastPlayedAt && (!lastPlayedAt || bucket.lastPlayedAt > lastPlayedAt)) {
              lastPlayedAt = bucket.lastPlayedAt;
            }
          }
        }
        store.overall = {
          bestScore: bestScore,
          totalRuns: totalRuns,
          totalCoins: totalCoins,
          bestCombo: 0,
          bestDistanceRows: 0,
          lastCharId: '',
          lastPlayedAt: lastPlayedAt
        };
      }
    } catch (_) {
      return { overall: emptyBucket(), byName: {} };
    }
    return store;
  }

  function writeStatsStore(store) {
    safeSet(STORAGE_KEYS.playerStats, JSON.stringify(store));
  }

  function getPlayerId() {
    return ensurePlayerId();
  }

  function getNickname() {
    return sanitizeName(safeGet(STORAGE_KEYS.playerName) || '');
  }

  function setNickname(rawName) {
    var clean = sanitizeName(rawName);
    safeSet(STORAGE_KEYS.playerName, clean);
    return clean;
  }

  function hasNickname() {
    return getNickname().length > 0;
  }

  function getActiveBucket(store, nickname) {
    var norm = normalizeName(nickname);
    if (norm) {
      return store.byName[norm] ? sanitizeBucket(store.byName[norm]) : emptyBucket();
    }
    return sanitizeBucket(store.overall);
  }

  function isReturning() {
    var visits = readVisitCount();
    if (visits >= 2) return true;
    var store = readStatsStore();
    return hasNickname() && store.overall.totalRuns > 0;
  }

  function getProfile() {
    var playerId = ensurePlayerId();
    var firstSeen = ensureFirstSeen();
    var visitCount = readVisitCount();
    var nickname = getNickname();
    var store = readStatsStore();
    var active = getActiveBucket(store, nickname);
    var hasNick = nickname.length > 0;
    return {
      playerId: playerId,
      nickname: nickname,
      hasNickname: hasNick,
      isReturning: visitCount >= 2 || (hasNick && store.overall.totalRuns > 0),
      visitCount: visitCount,
      firstSeen: firstSeen,
      bestScore: active.bestScore,
      totalRuns: active.totalRuns,
      totalCoins: active.totalCoins
    };
  }

  function applyRunToBucket(bucket, run, nowIso) {
    var score = Math.max(0, Math.floor(Number(run.score) || 0));
    var coins = Math.max(0, Math.floor(Number(run.coins) || 0));
    var maxCombo = Math.max(0, Math.floor(Number(run.maxCombo) || 0));
    var distanceRows = Math.max(0, Math.floor(Number(run.distanceRows) || 0));
    var charId = typeof run.charId === 'string' ? run.charId : '';

    var prevBest = bucket.bestScore;
    var isNewBest = score > 0 && score > prevBest;
    if (score > bucket.bestScore) bucket.bestScore = score;
    bucket.totalRuns += 1;
    bucket.totalCoins += coins;
    if (maxCombo > bucket.bestCombo) bucket.bestCombo = maxCombo;
    if (distanceRows > bucket.bestDistanceRows) bucket.bestDistanceRows = distanceRows;
    if (charId) bucket.lastCharId = charId;
    bucket.lastPlayedAt = nowIso;

    return {
      isNewPersonalBest: isNewBest,
      prevBest: prevBest,
      bestScore: bucket.bestScore,
      totalRuns: bucket.totalRuns
    };
  }

  function recordRun(runInput) {
    var run = runInput && typeof runInput === 'object' ? runInput : {};
    var nowIso = new Date().toISOString();
    var store = readStatsStore();
    var nickname = getNickname();
    var norm = normalizeName(nickname);

    ensurePlayerId();
    ensureFirstSeen();

    var overallResult = applyRunToBucket(store.overall, run, nowIso);
    var activeResult = overallResult;

    if (norm) {
      var bucket = store.byName[norm] ? sanitizeBucket(store.byName[norm]) : emptyBucket();
      activeResult = applyRunToBucket(bucket, run, nowIso);
      store.byName[norm] = bucket;
    }

    writeStatsStore(store);
    return activeResult;
  }

  function suggestNickname() {
    var idx = Math.floor(Math.random() * SUGGESTED_NAMES.length);
    return SUGGESTED_NAMES[idx] || 'AngkorAce';
  }

  function init() {
    ensurePlayerId();
    ensureFirstSeen();
    markVisit();
    return getProfile();
  }

  SS.playerProfile = {
    init: init,
    hasNickname: hasNickname,
    isReturning: isReturning,
    getPlayerId: getPlayerId,
    getNickname: getNickname,
    setNickname: setNickname,
    recordRun: recordRun,
    getProfile: getProfile,
    suggestNickname: suggestNickname,
    sanitizeName: sanitizeName,
    MAX_NAME_LEN: MAX_NAME_LEN,
    STORAGE_KEYS: STORAGE_KEYS
  };

  // Auto-init harmlessly in browser environments only so Node tests remain deterministic
  if (typeof root.window !== 'undefined' && root.document && hasLocalStorage()) {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
