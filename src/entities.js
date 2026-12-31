/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/entities.js: Factory constructors & fair Crossy Road collision helpers.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = root.SS = root.SS || {};

  var nextEntityId = 1;
  function allocId(prefix) {
    return prefix + '_' + (nextEntityId++);
  }

  SS.createPlayer = function (charId, startRow, startCol) {
    var cfg = SS.CONFIG || { START_ROW: 1, START_COL: 5, HOP_DURATION: 0.145 };
    var charDef = SS.getCharacter ? SS.getCharacter(charId) : {
      id: charId || 'monk',
      spriteKey: charId || 'monk',
      hopDuration: cfg.HOP_DURATION,
      facing: 'left'
    };
    var row = (typeof startRow === 'number') ? startRow : cfg.START_ROW;
    var col = (typeof startCol === 'number') ? startCol : cfg.START_COL;

    return {
      id: allocId('player'),
      charId: charDef.id,
      spriteKey: charDef.spriteKey,
      row: row,
      col: col,
      visualRow: row,
      visualCol: col,
      fromRow: row,
      fromCol: col,
      toRow: row,
      toCol: col,
      z: 0,
      facing: charDef.facing || 'left',
      hopping: false,
      hopProgress: 0,
      hopDuration: charDef.hopDuration || cfg.HOP_DURATION,
      squash: 1,
      dead: false,
      deathReason: null,
      culpritSprite: null,
      idleTime: 0,
      idleRatio: 0,
      warnedIdle: false,
      onRaft: false,
      ridingRaftId: null,
      hopCount: 0,
      lastMoveDir: 'up',
      dustColor: charDef.dustColor || '#F2C14E',
      hopPitch: charDef.hopPitch || 1.0
    };
  };

  SS.createVehicle = function (typeKey, row, x, dir, speed, customId) {
    var def = SS.getVehicleType ? SS.getVehicleType(typeKey) : {
      key: typeKey || 'tuktuk',
      spriteKey: typeKey || 'tuktuk',
      width: 1.1,
      visualScale: 1.0,
      baseSpeed: 2.0,
      hornKind: 'tuktuk',
      rattle: 0.5,
      wheelDust: true,
      reasonKey: 'hit_tuktuk',
      crashMessage: 'Bonked by a vehicle!'
    };
    var moveDir = (dir >= 0) ? 1 : -1;
    var moveSpeed = (typeof speed === 'number') ? speed : def.baseSpeed;
    var posX = (typeof x === 'number') ? x : 0;
    var phaseSeed = (nextEntityId * 1.7) % (Math.PI * 2);

    return {
      id: customId || allocId('veh'),
      typeKey: def.key,
      spriteKey: def.spriteKey,
      row: row,
      x: posX,
      col: posX,
      dir: moveDir,
      facing: moveDir < 0 ? 'left' : 'right',
      speed: moveSpeed,
      baseSpeed: moveSpeed,
      currentSpeed: moveSpeed,
      speedRatio: 1.0,
      width: def.width,
      visualScale: def.visualScale,
      hornKind: def.hornKind,
      hornCooldown: 0,
      honkFlash: 0,
      nearMissed: false,
      rattle: def.rattle || 0.5,
      rattlePhase: phaseSeed,
      wheelPhase: (nextEntityId * 0.9) % (Math.PI * 2),
      animPhase: phaseSeed,
      suspensionY: 0,
      pitch: 0,
      wheelDust: def.wheelDust !== false,
      wheelPuffTimer: 0.1 + ((nextEntityId * 0.07) % 0.25),
      reasonKey: def.reasonKey,
      crashMessage: def.crashMessage,
      isSweeper: false
    };
  };

  SS.createRaft = function (row, x, widthTiles, dir, speed, style, customId) {
    var moveDir = (dir >= 0) ? 1 : -1;
    var posX = (typeof x === 'number') ? x : 5;
    var w = (typeof widthTiles === 'number') ? widthTiles : 2.8;

    return {
      id: customId || allocId('raft'),
      row: row,
      x: posX,
      col: posX,
      width: w,
      dir: moveDir,
      facing: moveDir < 0 ? 'left' : 'right',
      speed: (typeof speed === 'number') ? speed : 1.15,
      style: style || ((row % 2 === 0) ? 'bamboo' : 'sampan'),
      bobPhase: (nextEntityId * 1.3) % (Math.PI * 2)
    };
  };

  /**
   * Forgiving Crossy Road AABB vehicle collision check.
   * Uses player's visual coordinates so mid-hop dodges feel crisp & truthful.
   */
  SS.checkVehicleCollision = function (player, vehicles, options) {
    if (!player || !vehicles || vehicles.length === 0) return null;
    if (player.dead) return null;

    var opts = options || {};
    var playerRow = (typeof player.visualRow === 'number') ? player.visualRow : player.row;
    var playerCol = (typeof player.visualCol === 'number') ? player.visualCol : player.col;
    var playerHalfW = (typeof opts.playerHalfW === 'number') ? opts.playerHalfW : 0.19;
    var rowTol = (typeof opts.rowTol === 'number') ? opts.rowTol : 0.32;
    var maxJumpZ = (typeof opts.maxJumpZ === 'number') ? opts.maxJumpZ : 0.72;

    if ((player.z || 0) > maxJumpZ) return null;

    for (var i = 0; i < vehicles.length; i++) {
      var v = vehicles[i];
      if (!v) continue;
      if (Math.abs(playerRow - v.row) > rowTol) continue;

      var vWidth = v.width || 1.1;
      var edgeForgive = Math.min(0.20, vWidth * 0.18);
      var vehHalfW = Math.max(0.26, vWidth * 0.5 - edgeForgive);
      var vX = (typeof v.x === 'number') ? v.x : v.col;

      if (Math.abs(playerCol - vX) < (playerHalfW + vehHalfW)) {
        return v;
      }
    }
    return null;
  };

  /**
   * Near-miss detector: returns first vehicle passing thrillingly close
   * without colliding (marks v.nearMissed = true so each pass triggers once).
   */
  SS.checkNearMiss = function (player, vehicles, options) {
    if (!player || !vehicles || vehicles.length === 0 || player.dead) return null;

    var opts = options || {};
    var cfg = SS.CONFIG || {};
    var playerRow = (typeof player.visualRow === 'number') ? player.visualRow : player.row;
    var playerCol = (typeof player.visualCol === 'number') ? player.visualCol : player.col;
    var playerHalfW = (typeof opts.playerHalfW === 'number') ? opts.playerHalfW : 0.22;
    var rowTol = (typeof opts.rowTol === 'number') ? opts.rowTol : 0.42;
    var extraDist = (typeof opts.extraDist === 'number') ? opts.extraDist : (cfg.NEAR_MISS_DIST_X || 0.56);
    var mark = opts.mark !== false;

    for (var i = 0; i < vehicles.length; i++) {
      var v = vehicles[i];
      if (!v || v.nearMissed) continue;
      if (Math.abs(playerRow - v.row) > rowTol) continue;

      var vWidth = v.width || 1.1;
      var edgeForgive = Math.min(0.14, vWidth * 0.14);
      var vehHalfW = Math.max(0.28, vWidth * 0.5 - edgeForgive);
      var collideDist = playerHalfW + vehHalfW;
      var vX = (typeof v.x === 'number') ? v.x : v.col;
      var dist = Math.abs(playerCol - vX);

      // Must be close, NOT colliding, and moving past or right next to player
      if (dist >= collideDist && dist <= collideDist + extraDist) {
        if (mark) v.nearMissed = true;
        return v;
      }
    }
    return null;
  };

  /**
   * Returns the raft supporting the player (or null if splash!).
   */
  SS.findRaftUnder = function (player, rafts, margin) {
    if (!player || !rafts || rafts.length === 0) return null;
    var playerCol = (typeof player.visualCol === 'number') ? player.visualCol : player.col;
    var pad = (typeof margin === 'number') ? margin : 0.22;

    for (var i = 0; i < rafts.length; i++) {
      var r = rafts[i];
      if (!r) continue;
      var rX = (typeof r.x === 'number') ? r.x : r.col;
      var halfW = (r.width || 2.6) * 0.5;
      if (Math.abs(playerCol - rX) <= halfW + pad) {
        return r;
      }
    }
    return null;
  };

  /**
   * Checks whether a prop blocks movement.
   */
  SS.isPropBlocking = function (prop) {
    if (!prop) return false;
    if (typeof prop.blocking === 'boolean') return prop.blocking;
    var def = SS.getPropType ? SS.getPropType(prop.type || prop.spriteKey) : null;
    return def ? Boolean(def.blocking) : false;
  };

  /**
   * Power-up pickup factory ('shield' | 'magnet' | 'slowmo').
   */
  SS.createPowerup = function (typeKey, row, col, customId) {
    var table = SS.POWERUP_TYPES || {};
    var key = table[typeKey] ? typeKey : 'shield';
    var def = table[key] || {
      key: key,
      label: key,
      shortLabel: key,
      icon: 'assets/sprites/icons/powerup_' + key + '.png',
      color: '#FFD15C',
      duration: 0
    };
    return {
      id: customId || allocId('pw'),
      type: key,
      typeKey: key,
      key: key,
      label: def.label,
      shortLabel: def.shortLabel,
      icon: def.icon,
      color: def.color,
      row: row,
      col: col,
      collected: false,
      bobOffset: (nextEntityId * 1.13) % (Math.PI * 2)
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
