/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/game.js: Main loop, state machine, buffered input, parabolic hops,
                traffic/raft simulation, VFX events, persistence & APIs.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = root.SS = root.SS || {};
  var cfg = SS.CONFIG || {};

  function safeStorageGet(key, fallback) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      var val = localStorage.getItem(key);
      return (val === null || val === undefined) ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, String(value));
    } catch (_) {
      /* ignore quota / private mode */
    }
  }

  function loadPersisted() {
    var keys = cfg.STORAGE_KEYS || {};
    var best = parseInt(safeStorageGet(keys.bestScore || 'steav_street_best_score_v1', '0'), 10);
    var coins = parseInt(safeStorageGet(keys.totalCoins || 'steav_street_total_coins_v1', '0'), 10);
    var charKey = keys.selectedCharacter || 'steav_street_character_v1';
    var charId = safeStorageGet(charKey, 'monk');
    var mutedRaw = safeStorageGet(keys.muted || 'steav_street_muted', '0');

    if (!isFinite(best) || best < 0) best = 0;
    if (!isFinite(coins) || coins < 0) coins = 0;

    // Migrate retired playable 'honda_dream' character cleanly to 'steav'
    if (charId === 'honda_dream') {
      charId = 'steav';
      safeStorageSet(charKey, 'steav');
    }
    var validChar = false;
    var chars = SS.CHARACTERS || [];
    for (var i = 0; i < chars.length; i++) {
      if (chars[i].id === charId) { validChar = true; break; }
    }
    if (!validChar) charId = 'monk';

    return {
      bestScore: best,
      totalCoins: coins,
      selectedCharacter: charId,
      muted: mutedRaw === '1' || mutedRaw === 'true'
    };
  }

  var persisted = loadPersisted();

  var state = {
    mode: 'title',                 // 'title' | 'playing' | 'paused' | 'gameover'
    time: 0,
    runTime: 0,
    cameraRow: 3.2,
    maxRow: cfg.START_ROW || 1,
    score: 0,
    runCoins: 0,
    coins: 0,                      // Alias of runCoins for renderer convenience
    bestScore: persisted.bestScore,
    totalCoins: persisted.totalCoins,
    selectedCharacter: persisted.selectedCharacter,
    isNewBest: false,
    newBestCelebrated: false,
    biomeId: 'phnom_penh',
    biomeName: 'Phnom Penh',
    km: 0,
    lastMilestoneKm: 0,
    nearMissCooldown: 0,
    hornCooldown: 0,
    shake: 0,
    sweeperSpawned: false,
    deathInfo: { text: '', culpritSprite: null, reason: null },
    player: null,
    map: null,
    rows: [],                      // Convenience reference to generated row array
    getRow: null,
    vfx: [],
    inputQueue: [],
    muted: persisted.muted,
    paused: false
  };

  var canvas = null;
  var renderer = null;
  var ui = null;
  var rafId = null;
  var lastFrameMs = 0;
  var accumulator = 0;
  var uiSyncTimer = 0;
  var initialized = false;
  var keysBound = false;

  function emitVfx(type, row, col, extra) {
    var ev = {
      type: type,
      row: row,
      col: col,
      time: state.time
    };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) {
          ev[k] = extra[k];
        }
      }
    }
    state.vfx.push(ev);
    if (state.vfx.length > (cfg.MAX_VFX_QUEUE || 64)) {
      state.vfx.splice(0, state.vfx.length - (cfg.MAX_VFX_QUEUE || 64));
    }
  }

  function pruneStaleVfx() {
    var maxAge = cfg.VFX_STALE_SEC || 2.5;
    if (state.vfx.length === 0) return;
    var cutoff = state.time - maxAge;
    while (state.vfx.length > 0 && state.vfx[0].time < cutoff) {
      state.vfx.shift();
    }
  }

  function audioCall(methodName) {
    var audio = SS.audio;
    if (!audio || typeof audio[methodName] !== 'function') return undefined;
    var args = Array.prototype.slice.call(arguments, 1);
    try {
      return audio[methodName].apply(audio, args);
    } catch (_) {
      return undefined;
    }
  }

  function buildSnapshot() {
    var biome = SS.getBiome(state.biomeId);
    var charDef = SS.getCharacter(state.selectedCharacter);
    var player = state.player || {};
    var reason = player.deathReason || state.deathInfo.reason || null;
    var deathInfo = reason ? SS.getDeathInfo(reason, player.charId || state.selectedCharacter) : { text: '', culpritSprite: null };
    var muted = (SS.audio && typeof SS.audio.isMuted === 'function')
      ? Boolean(SS.audio.isMuted())
      : state.muted;

    return {
      mode: state.mode,
      score: state.score,
      bestScore: state.bestScore,
      runCoins: state.runCoins,
      coins: state.runCoins,
      totalCoins: state.totalCoins,
      km: state.km,
      biomeId: state.biomeId,
      biome: biome.name,
      biomeName: biome.name,
      biomeShort: biome.shortName,
      biomeAccent: biome.accent,
      selectedCharacter: state.selectedCharacter,
      characterName: charDef.name,
      characters: SS.CHARACTERS,
      isNewBest: state.isNewBest,
      deathReason: reason,
      reasonText: deathInfo.text,
      culpritSprite: deathInfo.culpritSprite,
      idleRatio: player.idleRatio || 0,
      muted: muted,
      paused: state.mode === 'paused'
    };
  }

  function syncUi() {
    if (ui && typeof ui.sync === 'function') {
      try {
        ui.sync(buildSnapshot());
      } catch (_) {
        /* keep loop alive even if UI throws */
      }
    }
  }

  function showToast(text, kind) {
    if (ui && typeof ui.showToast === 'function') {
      try {
        ui.showToast(text, kind || 'info');
      } catch (_) {
        /* ignore */
      }
    }
  }

  function resetWorld(targetMode) {
    var seed = Date.now() ^ Math.floor(Math.random() * 0xFFFFFF);
    state.map = SS.createMapGenerator(seed);
    state.rows = state.map.getRowsArray();
    state.getRow = state.map.getRow;

    var startRow = cfg.START_ROW || 1;
    var startCol = cfg.START_COL || 5;
    state.player = SS.createPlayer(state.selectedCharacter, startRow, startCol);
    state.maxRow = startRow;
    state.score = 0;
    state.runCoins = 0;
    state.coins = 0;
    state.runTime = 0;
    state.cameraRow = (targetMode === 'title') ? 3.5 : (startRow + 1.8);
    state.isNewBest = false;
    state.newBestCelebrated = false;
    state.biomeId = state.map.getBiomeForRow(startRow);
    state.biomeName = SS.getBiome(state.biomeId).name;
    state.km = 0;
    state.lastMilestoneKm = 0;
    state.nearMissCooldown = 0;
    state.hornCooldown = 0;
    state.shake = 0;
    state.sweeperSpawned = false;
    state.deathInfo = { text: '', culpritSprite: null, reason: null };
    state.vfx = [];
    state.inputQueue = [];
    state.mode = targetMode;
    state.paused = false;

    // Pre-generate visible rows ahead
    state.map.getRow(startRow + (cfg.VIEW_ROWS_AHEAD || 18));
    syncUi();
  }

  function updateBiomeAndMilestone(rowIdx) {
    var newBiomeId = state.map.getBiomeForRow(rowIdx);
    if (newBiomeId !== state.biomeId) {
      state.biomeId = newBiomeId;
      state.biomeName = SS.getBiome(newBiomeId).name;
    }

    var step = cfg.MILESTONE_EVERY || 10;
    if (rowIdx > 0 && rowIdx % step === 0) {
      var km = rowIdx / step;
      if (km > state.lastMilestoneKm) {
        state.lastMilestoneKm = km;
        state.km = km;
        audioCall('playMilestone');
        emitVfx('milestone', rowIdx, state.player.col, {
          text: km + ' km!',
          color: SS.PALETTE.goldBright
        });
        showToast(km + ' km — ' + state.biomeName + '!', 'milestone');
      }
    }
  }

  function collectCoinsAt(rowObj, col) {
    if (!rowObj || !rowObj.coins || rowObj.coins.length === 0) return;
    for (var i = 0; i < rowObj.coins.length; i++) {
      var coin = rowObj.coins[i];
      if (!coin || coin.collected) continue;
      if (Math.abs(coin.col - col) <= 0.56) {
        coin.collected = true;
        var val = coin.value || 1;
        state.runCoins += val;
        state.coins = state.runCoins;
        state.totalCoins += val;
        safeStorageSet(cfg.STORAGE_KEYS.totalCoins, state.totalCoins);
        audioCall('playCoin');
        emitVfx('coin', rowObj.index, coin.col, {
          text: '+' + val,
          color: SS.PALETTE.goldBright
        });
        syncUi();
      }
    }
  }

  function triggerGameOver(reasonKey) {
    var player = state.player;
    if (!player || player.dead) return;

    player.dead = true;
    player.deathReason = reasonKey;
    var info = SS.getDeathInfo(reasonKey, player.charId || state.selectedCharacter);
    player.culpritSprite = info.culpritSprite;
    state.deathInfo = {
      reason: reasonKey,
      text: info.text,
      culpritSprite: info.culpritSprite
    };
    state.mode = 'gameover';
    state.paused = false;
    state.inputQueue = [];

    // Update best score
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      state.isNewBest = true;
      safeStorageSet(cfg.STORAGE_KEYS.bestScore, state.bestScore);
    }

    if (reasonKey === 'water') {
      state.shake = 0.55;
      audioCall('playSplash');
      emitVfx('splash', player.visualRow, player.visualCol, {
        color: SS.PALETTE.canalBlue
      });
    } else {
      state.shake = 1.0;
      audioCall('playCrash');
      emitVfx('crash', player.visualRow, player.visualCol, {
        color: SS.PALETTE.vermilion,
        text: 'BONK!'
      });
    }

    audioCall('setAmbient', false);
    syncUi();
  }

  function tryExecuteHop(dir) {
    var player = state.player;
    if (!player || player.dead || player.hopping) return false;

    var dRow = 0;
    var dCol = 0;
    if (dir === 'up') dRow = 1;
    else if (dir === 'down') dRow = -1;
    else if (dir === 'left') dCol = -1;
    else if (dir === 'right') dCol = 1;
    else return false;

    // Facing follows horizontal movement
    if (dir === 'left') player.facing = 'left';
    else if (dir === 'right') player.facing = 'right';

    var baseCol = Math.round(player.col);
    var targetRow = player.row + dRow;
    var targetCol = baseCol + dCol;

    // Clamp minimum row relative to camera so you cannot wander back infinitely
    var minAllowedRow = Math.max(0, Math.floor(state.cameraRow - (cfg.CAMERA_MAX_LAG_ROWS || 4.1)));
    if (targetRow < minAllowedRow) return false;

    // Check bounds & blocking props
    var destRowObj = state.map.getRow(targetRow);
    if (!destRowObj || !SS.canWalk(destRowObj, targetCol)) {
      // Cute blocked bump juice
      player.squash = 0.84;
      audioCall('playClick');
      return false;
    }

    player.hopping = true;
    player.hopProgress = 0;
    player.fromRow = player.row;
    player.fromCol = player.col;
    player.toRow = targetRow;
    player.toCol = targetCol;
    player.lastMoveDir = dir;
    player.onRaft = false;
    player.ridingRaftId = null;
    player.squash = 1.2;
    player.hopCount++;

    audioCall('playHop', player.charId);
    emitVfx('hop', player.visualRow, player.visualCol, {
      color: player.dustColor
    });
    return true;
  }

  function finishHop() {
    var player = state.player;
    player.hopping = false;
    player.hopProgress = 0;
    player.row = player.toRow;
    player.col = player.toCol;
    player.visualRow = player.row;
    player.visualCol = player.col;
    player.z = 0;
    player.squash = 0.78; // landing squish!

    var currentRow = state.map.getRow(player.row);
    if (!currentRow) return;

    // Forward progress & scoring
    if (player.row > state.maxRow) {
      state.maxRow = player.row;
      state.score = Math.max(0, state.maxRow - (cfg.START_ROW || 1));
      state.km = Math.round((state.score / (cfg.MILESTONE_EVERY || 10)) * 10) / 10;
      player.idleTime = 0;
      player.idleRatio = 0;
      player.warnedIdle = false;
      state.sweeperSpawned = false;

      if (state.score > state.bestScore) {
        if (!state.newBestCelebrated && state.bestScore > 0) {
          state.newBestCelebrated = true;
          emitVfx('highscore', player.row, player.col, {
            text: 'NEW BEST!',
            color: SS.PALETTE.goldBright
          });
          showToast('NEW BEST! ' + state.score, 'best');
          audioCall('playHighScore');
        }
        state.bestScore = state.score;
        state.isNewBest = true;
        safeStorageSet(cfg.STORAGE_KEYS.bestScore, state.bestScore);
      }

      updateBiomeAndMilestone(player.row);
      syncUi();
    } else if (player.row === state.maxRow) {
      // Side hops buy a tiny breathing window without letting players camp
      player.idleTime = Math.max(0, player.idleTime - 0.35);
    }

    // Coin pickup check
    collectCoinsAt(currentRow, player.col);

    // Water landing check
    if (currentRow.type === 'water') {
      var raft = SS.findRaftUnder(player, currentRow.rafts, 0.24);
      if (raft) {
        player.onRaft = true;
        player.ridingRaftId = raft.id;
      } else {
        triggerGameOver('water');
      }
    } else {
      player.onRaft = false;
      player.ridingRaftId = null;
    }
  }

  var VEHICLE_MOTION_PROFILES = {
    truck: { waveAmp: 0, waveFreq: 1.4, suspAmp: 0, suspFreq: 6.2, pitchAmp: 0 },
    tuktuk: { waveAmp: 0, waveFreq: 1.9, suspAmp: 0, suspFreq: 10.5, pitchAmp: 0 },
    romork: { waveAmp: 0, waveFreq: 1.65, suspAmp: 0, suspFreq: 8.4, pitchAmp: 0 },
    camry: { waveAmp: 0, waveFreq: 1.35, suspAmp: 0, suspFreq: 7.5, pitchAmp: 0 },
    honda_dream: { waveAmp: 0, waveFreq: 2.3, suspAmp: 0, suspFreq: 13.0, pitchAmp: 0 },
    youngster_samurai: { waveAmp: 0, waveFreq: 2.6, suspAmp: 0, suspFreq: 14.0, pitchAmp: 0 }
  };

  function updateMovingRows(dt) {
    var minRow = Math.max(0, Math.floor(state.cameraRow - (cfg.VIEW_ROWS_BEHIND || 4) - 2));
    var maxRow = Math.ceil(state.cameraRow + (cfg.VIEW_ROWS_AHEAD || 18));
    var wrapMin = cfg.WORLD_MIN_COL || -3.4;
    var wrapMax = cfg.WORLD_MAX_COL || 13.4;
    var wrapSpan = wrapMax - wrapMin;

    // Ensure rows ahead exist
    state.map.getRow(maxRow);

    for (var r = minRow; r <= maxRow; r++) {
      var rowObj = state.map.getRow(r);
      if (!rowObj) continue;

      if (rowObj.vehicles && rowObj.vehicles.length > 0) {
        // Shared per-lane wave modulation keeps traffic cadence organic WITHOUT causing overlaps
        var laneSeed = rowObj.index * 0.91;
        for (var i = 0; i < rowObj.vehicles.length; i++) {
          var v = rowObj.vehicles[i];
          var prof = VEHICLE_MOTION_PROFILES[v.typeKey] || VEHICLE_MOTION_PROFILES.tuktuk;
          var baseSpd = (typeof v.baseSpeed === 'number' && v.baseSpeed > 0) ? v.baseSpeed : v.speed;
          v.baseSpeed = baseSpd;

          // Smooth steady glide along the street (tires planted, constant cruise speed)
          var curSpd = baseSpd;
          v.currentSpeed = curSpd;
          v.speedRatio = 1.0;

          v.x += v.dir * curSpd * dt;
          v.col = v.x;

          // Continuous smooth animation phases synced to exact distance traveled
          v.wheelPhase = (v.wheelPhase || 0) + Math.abs(curSpd) * dt * 4.8;
          v.animPhase = (v.animPhase || 0) + dt * prof.suspFreq;
          v.rattlePhase = (v.rattlePhase || 0) + dt * (12 + curSpd * 3);

          // Grounded glide: zero vertical bounce or chassis pitch lifting wheels off the road
          v.suspensionY = 0;
          v.pitch = 0;

          if (v.honkFlash > 0) v.honkFlash = Math.max(0, v.honkFlash - dt * 2.6);
          if (v.hornCooldown > 0) v.hornCooldown -= dt;

          // Wrap around when leaving screen (sweepers exit naturally)
          if (!v.isSweeper) {
            if (v.dir > 0 && v.x > wrapMax) {
              v.x -= wrapSpan;
              v.col = v.x;
              v.nearMissed = false;
            } else if (v.dir < 0 && v.x < wrapMin) {
              v.x += wrapSpan;
              v.col = v.x;
              v.nearMissed = false;
            }
          }
        }
      }
      if (rowObj.type === 'water' && rowObj.rafts) {
        for (var j = 0; j < rowObj.rafts.length; j++) {
          var rf = rowObj.rafts[j];
          rf.x += rf.dir * rf.speed * dt;
          rf.col = rf.x;
          rf.bobPhase += dt * 2.4;

          if (rf.dir > 0 && rf.x > wrapMax + 1.0) {
            rf.x -= (wrapSpan + 2.0);
            rf.col = rf.x;
          } else if (rf.dir < 0 && rf.x < wrapMin - 1.0) {
            rf.x += (wrapSpan + 2.0);
            rf.col = rf.x;
          }
        }
      }
    }
  }

  function spawnIdleSweeper() {
    if (state.sweeperSpawned || !state.player) return;
    state.sweeperSpawned = true;
    var rowObj = state.map.getRow(state.player.row);
    if (!rowObj) return;

    var dir = (Math.random() < 0.5) ? 1 : -1;
    var spawnX = (dir > 0) ? (cfg.WORLD_MIN_COL - 0.5) : (cfg.WORLD_MAX_COL + 0.5);
    var sweeper = SS.createVehicle('youngster_samurai', rowObj.index, spawnX, dir, 13.5);
    sweeper.isSweeper = true;
    sweeper.honkFlash = 1.0;
    sweeper.reasonKey = 'swept';
    rowObj.vehicles = rowObj.vehicles || [];
    rowObj.vehicles.push(sweeper);
    audioCall('playHorn', 'samurai');
    emitVfx('nearmiss', rowObj.index, state.player.visualCol, {
      text: 'HURRY!',
      color: SS.PALETTE.vermilion
    });
  }

  function stepPlaying(dt) {
    var player = state.player;
    state.runTime += dt;

    if (state.nearMissCooldown > 0) state.nearMissCooldown -= dt;
    if (state.hornCooldown > 0) state.hornCooldown -= dt;

    // 1. Update traffic & rafts
    updateMovingRows(dt);

    // 2. Smooth player squash recovery
    player.squash += (1 - player.squash) * Math.min(1, dt * 15);

    // 3. Process hop physics
    if (player.hopping) {
      player.hopProgress += dt / (player.hopDuration || cfg.HOP_DURATION);
      if (player.hopProgress >= 1) {
        finishHop();
      } else {
        var p = player.hopProgress;
        // Slight ease-out gives super crisp Crossy Road responsiveness
        var eased = 1 - Math.pow(1 - p, 2);
        player.visualRow = player.fromRow + (player.toRow - player.fromRow) * eased;
        player.visualCol = player.fromCol + (player.toCol - player.fromCol) * eased;
        player.z = Math.sin(p * Math.PI) * (cfg.HOP_HEIGHT || 0.48);

        // Grab coins smoothly while hopping through
        collectCoinsAt(state.map.getRow(Math.round(player.visualRow)), player.visualCol);
      }
    } else {
      // Carry player with raft if standing on water
      var curRow = state.map.getRow(player.row);
      if (curRow && curRow.type === 'water' && !player.dead) {
        var raft = SS.findRaftUnder(player, curRow.rafts, 0.28);
        if (raft) {
          player.onRaft = true;
          player.ridingRaftId = raft.id;
          player.col += raft.dir * raft.speed * dt;
          player.visualCol = player.col;
          player.visualRow = player.row;
          collectCoinsAt(curRow, player.col);

          // Carried off screen bounds = splash!
          if (player.col < 0.25 || player.col > (cfg.COLS - 1.25)) {
            triggerGameOver('water');
            return;
          }
        } else {
          triggerGameOver('water');
          return;
        }
      }

      // Consume buffered directional input immediately on landing
      while (!player.hopping && state.inputQueue.length > 0 && !player.dead) {
        var nextInput = state.inputQueue.shift();
        if (state.time - nextInput.time > (cfg.BUFFER_WINDOW || 0.24)) continue;
        tryExecuteHop(nextInput.dir);
      }
    }

    if (player.dead) return;

    // 4. Vehicle collision & near-miss checks across adjacent rows
    var checkMin = Math.max(0, Math.floor(player.visualRow) - 1);
    var checkMax = Math.ceil(player.visualRow) + 1;
    var nearbyVehicles = [];
    for (var r = checkMin; r <= checkMax; r++) {
      var rObj = state.map.getRow(r);
      if (rObj && rObj.vehicles && rObj.vehicles.length) {
        for (var vi = 0; vi < rObj.vehicles.length; vi++) {
          nearbyVehicles.push(rObj.vehicles[vi]);
        }
      }
    }

    var hit = SS.checkVehicleCollision(player, nearbyVehicles);
    if (hit) {
      triggerGameOver(hit.isSweeper ? 'swept' : hit.reasonKey);
      return;
    }

    if (state.nearMissCooldown <= 0) {
      var closeVeh = SS.checkNearMiss(player, nearbyVehicles);
      if (closeVeh) {
        closeVeh.honkFlash = 1.0;
        state.nearMissCooldown = cfg.NEAR_MISS_COOLDOWN || 0.6;
        emitVfx('nearmiss', player.visualRow, player.visualCol, {
          text: 'CLOSE!',
          color: SS.PALETTE.goldBright
        });
        audioCall('playNearMiss');
        if (state.hornCooldown <= 0) {
          state.hornCooldown = cfg.HORN_MIN_INTERVAL || 1.8;
          audioCall('playHorn', closeVeh.hornKind);
        }
      }
    }

    // 5. Idle danger & gentle camera drift
    player.idleTime += dt;
    var timeout = cfg.IDLE_TIMEOUT_SEC || 9.5;
    player.idleRatio = Math.min(1, player.idleTime / timeout);

    if (player.idleRatio >= (cfg.IDLE_WARN_RATIO || 0.7) && !player.warnedIdle) {
      player.warnedIdle = true;
      audioCall('playHorn', 'samurai');
    }

    if (player.idleRatio >= 1.0 && !state.sweeperSpawned) {
      spawnIdleSweeper();
    }

    // Camera chases player smoothly & adds light forward tension after row 3
    var lead = cfg.CAMERA_LEAD_ROWS || 2.2;
    var targetCam = player.visualRow + lead;
    if (state.maxRow >= (cfg.CAMERA_DRIFT_START_ROW || 3)) {
      var drift = (cfg.CAMERA_DRIFT_BASE || 0.22) + Math.min(0.4, state.maxRow * 0.0022);
      state.cameraRow += drift * dt;
    }
    if (targetCam > state.cameraRow) {
      var camSmooth = 1 - Math.exp(-(cfg.CAMERA_LERP || 7.5) * dt);
      state.cameraRow += (targetCam - state.cameraRow) * camSmooth;
    }

    // Camera swept past player?
    if (state.cameraRow - player.visualRow > (cfg.CAMERA_MAX_LAG_ROWS || 4.1) + lead) {
      triggerGameOver('swept');
      return;
    }

    // Keep far-behind idle sweeper from sticking around forever
    if (state.sweeperSpawned) {
      var pRowObj = state.map.getRow(player.row);
      if (pRowObj && pRowObj.vehicles) {
        pRowObj.vehicles = pRowObj.vehicles.filter(function (v) {
          return !v.isSweeper || (v.x > cfg.WORLD_MIN_COL - 3 && v.x < cfg.WORLD_MAX_COL + 3);
        });
      }
    }
  }

  function stepSimulation(dt) {
    state.time += dt;
    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 2.8);
    }

    if (state.mode === 'title') {
      // Live animated Phnom Penh scene behind title screen!
      updateMovingRows(dt);
      if (state.player) {
        state.player.squash += (1 - state.player.squash) * Math.min(1, dt * 10);
      }
    } else if (state.mode === 'playing') {
      stepPlaying(dt);
    } else if (state.mode === 'gameover') {
      // Let traffic keep rolling gently for living world feel
      updateMovingRows(dt * 0.65);
    }

    pruneStaleVfx();
  }

  function frame(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    var rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    var dt = Math.min(cfg.MAX_DT || 0.05, Math.max(0, rawDt));

    if (state.mode !== 'paused') {
      var fixed = cfg.FIXED_STEP || (1 / 60);
      accumulator += dt;
      while (accumulator >= fixed) {
        stepSimulation(fixed);
        accumulator -= fixed;
      }
    }

    if (renderer && typeof renderer.render === 'function') {
      try {
        renderer.render(state, state.mode === 'paused' ? 0 : dt);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[SteavStreet] Render error:', err);
        }
      }
    }

    uiSyncTimer += dt;
    if (uiSyncTimer >= 0.1) {
      uiSyncTimer = 0;
      if (state.mode === 'playing') syncUi();
    }

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(frame);
    }
  }

  function handleResize() {
    if (!canvas || !renderer || typeof renderer.resize !== 'function') return;
    var w = root.innerWidth || canvas.clientWidth || 960;
    var h = root.innerHeight || canvas.clientHeight || 640;
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    renderer.resize(w, h, dpr);
  }

  function bindKeyboard() {
    if (keysBound || typeof root.addEventListener !== 'function') return;
    keysBound = true;

    root.addEventListener('keydown', function (e) {
      var code = e.code || '';
      var key = e.key || '';

      if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
        e.preventDefault();
      }

      if (code === 'KeyM' || key === 'm' || key === 'M') {
        api.toggleMute();
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (state.mode === 'playing' || state.mode === 'paused') {
          api.togglePause();
        }
        return;
      }

      if (state.mode === 'title') {
        if (code === 'Space' || code === 'Enter') {
          api.start();
        } else if (code === 'ArrowLeft' || code === 'KeyA') {
          cycleCharacter(-1);
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          cycleCharacter(1);
        }
        return;
      }

      if (state.mode === 'gameover') {
        if (code === 'Space' || code === 'Enter' || code === 'KeyR') {
          api.restart();
        }
        return;
      }

      if (state.mode === 'playing') {
        // Ignore held key auto-repeat for crisp deliberate hops
        if (e.repeat) return;
        if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') api.move('up');
        else if (code === 'ArrowDown' || code === 'KeyS') api.move('down');
        else if (code === 'ArrowLeft' || code === 'KeyA') api.move('left');
        else if (code === 'ArrowRight' || code === 'KeyD') api.move('right');
      }
    });
  }

  function cycleCharacter(delta) {
    var list = SS.CHARACTERS;
    if (!list || list.length === 0) return;
    var idx = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.selectedCharacter) { idx = i; break; }
    }
    var nextIdx = (idx + delta + list.length) % list.length;
    api.selectCharacter(list[nextIdx].id);
  }

  var api = {
    init: function () {
      if (initialized) return api;
      initialized = true;

      if (typeof document !== 'undefined') {
        canvas = document.getElementById('game-canvas');
      }

      if (canvas && typeof SS.createRenderer === 'function') {
        renderer = SS.createRenderer(canvas);
        handleResize();
        if (typeof root.addEventListener === 'function') {
          root.addEventListener('resize', handleResize);
        }
        if (typeof renderer.loadSprites === 'function') {
          renderer.loadSprites('assets/sprites/manifest.json').catch(function () {
            /* renderer falls back gracefully */
          });
        }
      }

      audioCall('init');
      if (SS.audio && typeof SS.audio.isMuted === 'function') {
        state.muted = Boolean(SS.audio.isMuted());
      } else if (state.muted) {
        audioCall('setMuted', true);
      }

      if (typeof SS.createUI === 'function') {
        ui = SS.createUI({
          onPlay: function () { api.start(); },
          onRestart: function () { api.restart(); },
          onPauseToggle: function () { api.togglePause(); },
          onSelectCharacter: function (charId) { api.selectCharacter(charId); },
          onMuteToggle: function () { api.toggleMute(); },
          onMove: function (dir) { api.move(dir); }
        });
        if (ui && typeof ui.bindTouchControls === 'function') {
          ui.bindTouchControls();
        }
      }

      resetWorld('title');
      bindKeyboard();

      if (typeof requestAnimationFrame === 'function' && !rafId) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(frame);
      }

      return api;
    },

    start: function () {
      audioCall('unlock');
      audioCall('playClick');
      resetWorld('playing');
      audioCall('setAmbient', true);
      syncUi();
    },

    restart: function () {
      audioCall('unlock');
      audioCall('playClick');
      resetWorld('playing');
      audioCall('setAmbient', true);
      syncUi();
    },

    togglePause: function () {
      if (state.mode === 'playing') {
        state.mode = 'paused';
        state.paused = true;
        audioCall('playClick');
        audioCall('setAmbient', false);
        syncUi();
      } else if (state.mode === 'paused') {
        state.mode = 'playing';
        state.paused = false;
        lastFrameMs = 0;
        audioCall('playClick');
        audioCall('setAmbient', true);
        syncUi();
      }
    },

    pause: function () {
      if (state.mode === 'playing') api.togglePause();
    },

    resume: function () {
      if (state.mode === 'paused') api.togglePause();
    },

    move: function (dir) {
      audioCall('unlock');
      if (state.mode !== 'playing') return false;
      var player = state.player;
      if (!player || player.dead) return false;

      if (!player.hopping) {
        return tryExecuteHop(dir);
      }

      // Buffer directional input while mid-hop
      if (state.inputQueue.length < (cfg.BUFFER_MAX || 2)) {
        state.inputQueue.push({ dir: dir, time: state.time });
      } else {
        state.inputQueue[state.inputQueue.length - 1] = { dir: dir, time: state.time };
      }
      return true;
    },

    selectCharacter: function (charId) {
      var normalizedId = (charId === 'honda_dream') ? 'steav' : charId;
      var charDef = SS.getCharacter(normalizedId);
      if (!charDef) return;
      state.selectedCharacter = charDef.id;
      safeStorageSet(cfg.STORAGE_KEYS.selectedCharacter, charDef.id);
      audioCall('unlock');
      audioCall('playClick');
      audioCall('playHop', charDef.id);

      if (state.player && (state.mode === 'title' || state.mode === 'gameover')) {
        state.player.charId = charDef.id;
        state.player.spriteKey = charDef.spriteKey;
        state.player.hopDuration = charDef.hopDuration || cfg.HOP_DURATION;
        state.player.dustColor = charDef.dustColor || '#F2C14E';
        state.player.hopPitch = charDef.hopPitch || 1.0;
        state.player.squash = 1.24;
      }
      syncUi();
    },

    toggleMute: function () {
      audioCall('unlock');
      var res = audioCall('toggleMute');
      state.muted = (typeof res === 'boolean') ? res : !state.muted;
      safeStorageSet(cfg.STORAGE_KEYS.muted, state.muted ? '1' : '0');
      syncUi();
      return state.muted;
    },

    setMuted: function (muted) {
      var want = Boolean(muted);
      if (SS.audio && typeof SS.audio.setMuted === 'function') {
        audioCall('setMuted', want);
        state.muted = want;
      } else {
        var current = (SS.audio && typeof SS.audio.isMuted === 'function')
          ? Boolean(SS.audio.isMuted())
          : state.muted;
        if (current !== want) {
          api.toggleMute();
          return state.muted;
        }
        state.muted = want;
      }
      safeStorageSet(cfg.STORAGE_KEYS.muted, want ? '1' : '0');
      syncUi();
      return state.muted;
    },

    getState: function () {
      return state;
    },

    getSnapshot: buildSnapshot
  };

  SS.game = api;

  SS.getDebugState = function () {
    var p = state.player || {};
    var muted = (SS.audio && typeof SS.audio.isMuted === 'function')
      ? Boolean(SS.audio.isMuted())
      : state.muted;
    return {
      mode: state.mode,
      paused: state.mode === 'paused',
      score: state.score,
      bestScore: state.bestScore,
      coins: state.runCoins,
      totalCoins: state.totalCoins,
      selectedCharacter: state.selectedCharacter,
      km: state.km,
      biome: state.biomeId,
      row: p.row,
      col: p.col,
      visualRow: p.visualRow,
      visualCol: p.visualCol,
      z: p.z,
      facing: p.facing,
      hopping: Boolean(p.hopping),
      onRaft: Boolean(p.onRaft),
      dead: Boolean(p.dead),
      deathReason: p.deathReason || null,
      idleRatio: p.idleRatio || 0,
      cameraRow: state.cameraRow,
      maxRow: state.maxRow,
      rowCount: state.rows ? state.rows.length : 0,
      vfxCount: state.vfx.length,
      muted: muted,
      rafRunning: Boolean(rafId)
    };
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { api.init(); });
    } else {
      api.init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
