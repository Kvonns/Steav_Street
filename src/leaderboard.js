/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/leaderboard.js: Zero-dependency Supabase PostgREST leaderboard client
   with per-player deduplication, v1/v2 column compatibility, and graceful
   localStorage fallback (works offline & on file://).
   Attaches window.SS.leaderboard.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = (root.SS = root.SS || {});

  var STORAGE_LOCAL_BOARD = 'steav_street_local_leaderboard_v1';
  var STORAGE_PLAYER_NAME = 'steav_street_player_name_v1';
  var MAX_NAME_LEN = 16;
  var MAX_SCORE = 50000;
  var VALID_CHARS = { monk: true, stray_dog: true, steav: true };
  var lastSubmittedRunKey = null;

  function getConfig() {
    var raw = SS.SUPABASE_CONFIG || {};
    var url = typeof raw.url === 'string'
      ? raw.url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '')
      : '';
    var anonKey = typeof raw.anonKey === 'string' ? raw.anonKey.trim() : '';
    var table = typeof raw.table === 'string' && raw.table.trim()
      ? raw.table.trim()
      : 'leaderboard_scores';
    var limit = Math.max(5, Math.min(50, Math.floor(Number(raw.limit) || 15)));
    return { url: url, anonKey: anonKey, table: table, limit: limit };
  }

  function isConfigured() {
    var c = getConfig();
    if (!c.url || !c.anonKey) return false;
    if (c.url.indexOf('https://') !== 0 && c.url.indexOf('http://') !== 0) return false;
    if (c.url.indexOf('your-project') !== -1) return false;
    return true;
  }

  function canFetch() {
    return typeof root.fetch === 'function';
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
      if (root.localStorage) root.localStorage.setItem(key, String(val));
    } catch (_) {
      /* ignore storage errors */
    }
  }

  function sanitizeName(raw) {
    var s = String(raw == null ? '' : raw);
    // Strip control chars & HTML-significant symbols, collapse whitespace
    s = s.replace(/[\u0000-\u001F\u007F<>'"`]/g, '');
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > MAX_NAME_LEN) s = s.slice(0, MAX_NAME_LEN).trim();
    return s;
  }

  function sanitizePlayerId(raw) {
    if (raw == null) return '';
    var s = String(raw).trim().replace(/[^A-Za-z0-9_-]/g, '');
    if (s.length > 64) s = s.slice(0, 64);
    return s;
  }

  function sanitizeEntry(input) {
    var raw = input || {};
    var name = sanitizeName(raw.player_name != null ? raw.player_name : raw.name);
    if (!name) name = 'Traveler';

    var score = Math.floor(Number(raw.score) || 0);
    score = Math.max(0, Math.min(MAX_SCORE, score));

    var maxCombo = Math.floor(Number(raw.max_combo != null ? raw.max_combo : raw.maxCombo) || 0);
    maxCombo = Math.max(0, Math.min(100, maxCombo));

    var coins = Math.floor(Number(raw.coins) || 0);
    coins = Math.max(0, Math.min(5000, coins));

    var distanceRowsRaw = raw.distance_rows != null ? raw.distance_rows : raw.distanceRows;
    var hasDistanceRows = distanceRowsRaw != null && isFinite(Number(distanceRowsRaw));
    var distanceRows = hasDistanceRows
      ? Math.max(0, Math.min(5000, Math.floor(Number(distanceRowsRaw))))
      : 0;

    var distRaw = Number(raw.distance_km != null ? raw.distance_km : (raw.km != null ? raw.km : score / 10));
    var distanceKm = Math.round(Math.max(0, Math.min(250, isFinite(distRaw) ? distRaw : 0)) * 10) / 10;

    var ch = String(raw.character || raw.charId || 'monk').toLowerCase();
    if (ch === 'honda_dream') ch = 'steav';
    if (!VALID_CHARS[ch]) ch = 'monk';

    var playerId = sanitizePlayerId(raw.player_id != null ? raw.player_id : raw.playerId);

    return {
      player_id: playerId,
      player_name: name,
      score: score,
      max_combo: maxCombo,
      coins: coins,
      distance_km: distanceKm,
      distance_rows: distanceRows,
      character: ch
    };
  }

  function toV1Payload(clean) {
    return {
      player_name: clean.player_name,
      score: clean.score,
      max_combo: clean.max_combo,
      coins: clean.coins,
      distance_km: clean.distance_km,
      character: clean.character
    };
  }

  function toV2Payload(clean) {
    var payload = toV1Payload(clean);
    if (clean.player_id) payload.player_id = clean.player_id;
    payload.distance_rows = clean.distance_rows;
    return payload;
  }

  function getActiveIdentity() {
    var profile = SS.playerProfile;
    var playerId = '';
    var nickname = '';
    if (profile) {
      try {
        if (typeof profile.getPlayerId === 'function') {
          playerId = sanitizePlayerId(profile.getPlayerId());
        }
        if (typeof profile.getNickname === 'function') {
          nickname = sanitizeName(profile.getNickname());
        }
      } catch (_) {
        /* ignore profile errors */
      }
    }
    if (!nickname) nickname = getPlayerName();
    return {
      playerId: playerId,
      nameKey: nickname.toLowerCase().trim()
    };
  }

  function getPlayerKey(entry) {
    if (!entry) return '';
    var pid = sanitizePlayerId(entry.player_id);
    if (pid) return 'id:' + pid;
    return 'name:' + sanitizeName(entry.player_name).toLowerCase().trim();
  }

  function isEntrySelf(entry, identity) {
    if (!entry || !identity) return false;
    var entryPid = sanitizePlayerId(entry.player_id);
    if (entryPid && identity.playerId) {
      return entryPid === identity.playerId;
    }
    if (identity.nameKey) {
      return sanitizeName(entry.player_name).toLowerCase().trim() === identity.nameKey;
    }
    return false;
  }

  function cloneWithSelf(entry, identity) {
    var copy = {};
    for (var k in entry) {
      if (Object.prototype.hasOwnProperty.call(entry, k)) {
        copy[k] = entry[k];
      }
    }
    copy.isSelf = isEntrySelf(entry, identity);
    return copy;
  }

  function tagSelf(entries) {
    var identity = getActiveIdentity();
    var list = Array.isArray(entries) ? entries : [];
    return list.map(function (entry) {
      return cloneWithSelf(entry, identity);
    });
  }

  function getPlayerName() {
    return sanitizeName(safeGet(STORAGE_PLAYER_NAME) || '');
  }

  function setPlayerName(name) {
    var clean = sanitizeName(name);
    safeSet(STORAGE_PLAYER_NAME, clean);
    return clean;
  }

  function readLocalEntries() {
    var raw = safeGet(STORAGE_LOCAL_BOARD);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function sortEntries(list) {
    return list.slice().sort(function (a, b) {
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      var ta = a.created_at ? Date.parse(a.created_at) : 0;
      var tb = b.created_at ? Date.parse(b.created_at) : 0;
      return ta - tb;
    });
  }

  function dedupeByPlayer(entries) {
    var sorted = sortEntries(Array.isArray(entries) ? entries : []);
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < sorted.length; i++) {
      var entry = sorted[i];
      if (!entry || typeof entry !== 'object') continue;
      var key = getPlayerKey(entry);
      if (!key) {
        out.push(entry);
        continue;
      }
      if (!seen[key]) {
        seen[key] = true;
        out.push(entry);
      }
    }
    return out;
  }

  function findBestScoreForPlayer(entries, targetKey) {
    if (!targetKey) return 0;
    var best = 0;
    for (var i = 0; i < entries.length; i++) {
      if (getPlayerKey(entries[i]) === targetKey) {
        var s = Number(entries[i].score) || 0;
        if (s > best) best = s;
      }
    }
    return best;
  }

  function findRankForPlayer(dedupedList, targetKey, recordId) {
    for (var i = 0; i < dedupedList.length; i++) {
      if (recordId && dedupedList[i].id === recordId) return i + 1;
      if (targetKey && getPlayerKey(dedupedList[i]) === targetKey) return i + 1;
    }
    return -1;
  }

  function getLocalTop(limit) {
    var cap = Math.max(1, Math.floor(Number(limit) || getConfig().limit));
    return tagSelf(dedupeByPlayer(readLocalEntries()).slice(0, cap));
  }

  function saveLocalEntry(cleanEntry) {
    var existing = readLocalEntries();
    var targetKey = getPlayerKey(cleanEntry);
    var prevBest = findBestScoreForPlayer(existing, targetKey);
    var isPersonalBest = cleanEntry.score > 0 && cleanEntry.score > prevBest;

    var record = {
      id: 'local_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      player_id: cleanEntry.player_id || null,
      player_name: cleanEntry.player_name,
      score: cleanEntry.score,
      max_combo: cleanEntry.max_combo,
      coins: cleanEntry.coins,
      distance_km: cleanEntry.distance_km,
      distance_rows: cleanEntry.distance_rows,
      character: cleanEntry.character,
      created_at: new Date().toISOString()
    };

    var merged = sortEntries(existing.concat([record])).slice(0, 60);
    safeSet(STORAGE_LOCAL_BOARD, JSON.stringify(merged));

    var deduped = dedupeByPlayer(merged);
    var rank = findRankForPlayer(deduped, targetKey, record.id);
    return { entry: record, rank: rank, isPersonalBest: isPersonalBest };
  }

  function buildHeaders(cfg, extra) {
    var h = {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json'
    };
    // Only send Authorization Bearer for legacy JWT anon keys (eyJ...).
    // New sb_publishable_ keys go in the apikey header only (sending them as Bearer causes 401).
    if (cfg.anonKey.indexOf('eyJ') === 0) {
      h.Authorization = 'Bearer ' + cfg.anonKey;
    }
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
      }
    }
    return h;
  }

  function makeRunKey(clean, runId) {
    if (runId != null && runId !== '') return String(runId);
    return [clean.player_id, clean.player_name, clean.score, clean.coins, clean.max_combo, clean.character].join('|');
  }

  function isUnknownV2ColumnError(status, text) {
    var txt = String(text || '');
    var looksLikeSchemaError = status === 400 || txt.indexOf('PGRST204') !== -1;
    var mentionsV2Col = txt.indexOf('player_id') !== -1 || txt.indexOf('distance_rows') !== -1;
    return looksLikeSchemaError && mentionsV2Col;
  }

  function fetchTop(limit) {
    var cfg = getConfig();
    var cap = Math.max(1, Math.min(50, Math.floor(Number(limit) || cfg.limit)));
    var fetchLimit = Math.min(100, cap * 4);

    if (!isConfigured() || !canFetch()) {
      return Promise.resolve({
        source: 'local',
        configured: isConfigured(),
        entries: getLocalTop(cap),
        error: null
      });
    }

    // select=* keeps GET compatible with both v1 and v2 Supabase tables
    var endpoint =
      cfg.url +
      '/rest/v1/' +
      encodeURIComponent(cfg.table) +
      '?select=*' +
      '&order=score.desc,created_at.asc' +
      '&limit=' +
      fetchLimit;

    return root
      .fetch(endpoint, {
        method: 'GET',
        headers: buildHeaders(cfg)
      })
      .then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (rows) {
        var entries = Array.isArray(rows) ? rows : [];
        return {
          source: 'supabase',
          configured: true,
          entries: tagSelf(dedupeByPlayer(entries).slice(0, cap)),
          error: null
        };
      })
      .catch(function (err) {
        return {
          source: 'local',
          configured: true,
          entries: getLocalTop(cap),
          error: err && err.message ? err.message : 'Network error'
        };
      });
  }

  function estimateRank(cfg, score) {
    if (!isConfigured() || !canFetch()) return Promise.resolve(-1);
    var countUrl =
      cfg.url +
      '/rest/v1/' +
      encodeURIComponent(cfg.table) +
      '?select=id&score=gt.' +
      encodeURIComponent(String(score));
    return root
      .fetch(countUrl, {
        method: 'HEAD',
        headers: buildHeaders(cfg, { Prefer: 'count=exact' })
      })
      .then(function (res) {
        if (!res.ok) return -1;
        var range = res.headers && res.headers.get ? res.headers.get('content-range') : '';
        if (!range) return -1;
        var parts = range.split('/');
        var total = Number(parts[1]);
        return isFinite(total) ? total + 1 : -1;
      })
      .catch(function () {
        return -1;
      });
  }

  function postScore(cfg, endpoint, payload, allowV1Fallback, v1Payload) {
    return root
      .fetch(endpoint, {
        method: 'POST',
        headers: buildHeaders(cfg, { Prefer: 'return=representation' }),
        body: JSON.stringify(payload)
      })
      .then(function (res) {
        if (res.ok) {
          return res.json().catch(function () { return [payload]; });
        }
        return res.text().then(function (txt) {
          if (allowV1Fallback && isUnknownV2ColumnError(res.status, txt)) {
            return postScore(cfg, endpoint, v1Payload, false, v1Payload);
          }
          throw new Error(txt || ('HTTP ' + res.status));
        });
      });
  }

  function submitScore(rawEntry, options) {
    var opts = options || {};
    var clean = sanitizeEntry(rawEntry);

    // Automatically attach active player_id when available
    if (!clean.player_id && SS.playerProfile && typeof SS.playerProfile.getPlayerId === 'function') {
      try {
        clean.player_id = sanitizePlayerId(SS.playerProfile.getPlayerId());
      } catch (_) {
        /* ignore profile errors */
      }
    }

    if (clean.score <= 0) {
      return Promise.resolve({
        ok: false,
        source: isConfigured() ? 'supabase' : 'local',
        isPersonalBest: false,
        rank: -1,
        error: 'Score must be greater than 0.'
      });
    }

    var runKey = makeRunKey(clean, opts.runId);
    if (!opts.allowDuplicate && runKey === lastSubmittedRunKey) {
      return Promise.resolve({
        ok: false,
        duplicate: true,
        source: isConfigured() ? 'supabase' : 'local',
        isPersonalBest: false,
        rank: -1,
        error: 'Score already submitted!'
      });
    }

    setPlayerName(clean.player_name);

    // Always keep a copy on the local board too so offline views stay rich
    var localRes = saveLocalEntry(clean);
    var isPersonalBest = opts.isPersonalBest != null ? Boolean(opts.isPersonalBest) : localRes.isPersonalBest;

    if (!isConfigured() || !canFetch()) {
      lastSubmittedRunKey = runKey;
      return Promise.resolve({
        ok: true,
        source: 'local',
        configured: isConfigured(),
        entry: cloneWithSelf(localRes.entry, getActiveIdentity()),
        rank: localRes.rank,
        isPersonalBest: isPersonalBest,
        error: null
      });
    }

    var cfg = getConfig();
    var endpoint = cfg.url + '/rest/v1/' + encodeURIComponent(cfg.table);
    var v2Payload = toV2Payload(clean);
    var v1Payload = toV1Payload(clean);

    return postScore(cfg, endpoint, v2Payload, true, v1Payload)
      .then(function (inserted) {
        lastSubmittedRunKey = runKey;
        var saved = Array.isArray(inserted) && inserted[0] ? inserted[0] : v2Payload;
        return estimateRank(cfg, clean.score).then(function (rank) {
          return {
            ok: true,
            source: 'supabase',
            configured: true,
            entry: cloneWithSelf(saved, getActiveIdentity()),
            rank: rank,
            isPersonalBest: isPersonalBest,
            error: null
          };
        });
      })
      .catch(function (err) {
        // Keep local copy saved and inform user politely
        return {
          ok: true,
          source: 'local',
          configured: true,
          entry: cloneWithSelf(localRes.entry, getActiveIdentity()),
          rank: localRes.rank,
          isPersonalBest: isPersonalBest,
          error: 'Saved locally (offline: ' + (err && err.message ? err.message.slice(0, 60) : 'network') + ')'
        };
      });
  }

  function resetRunLock() {
    lastSubmittedRunKey = null;
  }

  SS.leaderboard = {
    isConfigured: isConfigured,
    sanitizeName: sanitizeName,
    getPlayerName: getPlayerName,
    setPlayerName: setPlayerName,
    getLocalTop: getLocalTop,
    fetchTop: fetchTop,
    submitScore: submitScore,
    resetRunLock: resetRunLock,
    dedupeByPlayer: dedupeByPlayer,
    tagSelf: tagSelf,
    MAX_NAME_LEN: MAX_NAME_LEN,
    MAX_SCORE: MAX_SCORE
  };
})(typeof window !== 'undefined' ? window : globalThis);
