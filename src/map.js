/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/map.js: Deterministic infinite lane & biome generator with strict
               reachability guarantees, milestones, rafts, props & coins.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = root.SS = root.SS || {};

  function hashSeed(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return seed >>> 0;
    var str = String(seed == null ? 'steav-street-kh' : seed);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    var s = hashSeed(seed);
    return function next() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, arr) {
    if (!arr || arr.length === 0) return null;
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffle(rng, arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * Public helper: can the player walk onto column `col` of `rowObj`?
   * Note: water rows return true within playable bounds because players hop
   * onto water tiles to land on moving rafts (drowning is resolved on landing).
   */
  SS.canWalk = function (rowObj, col) {
    var cfg = SS.CONFIG || { COLS: 11, PLAYABLE_MIN_COL: 1, PLAYABLE_MAX_COL: 9 };
    var minCol = cfg.PLAYABLE_MIN_COL;
    var maxCol = cfg.PLAYABLE_MAX_COL;
    if (col < minCol || col > maxCol) return false;
    if (!rowObj || !rowObj.props) return true;

    for (var i = 0; i < rowObj.props.length; i++) {
      var p = rowObj.props[i];
      if (!p) continue;
      var isBlocking = (typeof p.blocking === 'boolean')
        ? p.blocking
        : (SS.isPropBlocking ? SS.isPropBlocking(p) : false);
      if (isBlocking && Math.round(p.col) === Math.round(col)) {
        return false;
      }
    }
    return true;
  };

  SS.createMapGenerator = function (seed) {
    var cfg = SS.CONFIG || {
      COLS: 11,
      PLAYABLE_MIN_COL: 1,
      PLAYABLE_MAX_COL: 9,
      START_COL: 5,
      WORLD_MIN_COL: -3.4,
      WORLD_MAX_COL: 13.4,
      MILESTONE_EVERY: 10
    };

    var minCol = cfg.PLAYABLE_MIN_COL;
    var maxCol = cfg.PLAYABLE_MAX_COL;
    var leftBorder = 0;
    var rightBorder = cfg.COLS - 1;
    var milestoneEvery = cfg.MILESTONE_EVERY || 10;

    var baseSeed = (seed == null) ? Date.now() : seed;
    var rng = createRng(baseSeed);
    var rows = [];
    var coinSeq = 1;
    var propSeq = 1;

    // Generation state for smooth lane rhythm & reachability
    var runType = 'safe'; // 'safe' | 'road' | 'water'
    var runRemaining = 2;
    var lastDir = 1;
    var lastSafeOpenCols = [];
    for (var c = minCol; c <= maxCol; c++) lastSafeOpenCols.push(c);

    function resetState(newSeed) {
      baseSeed = (newSeed == null) ? Date.now() : newSeed;
      rng = createRng(baseSeed);
      rows = [];
      coinSeq = 1;
      propSeq = 1;
      runType = 'safe';
      runRemaining = 2;
      lastDir = 1;
      lastSafeOpenCols = [];
      for (var col = minCol; col <= maxCol; col++) lastSafeOpenCols.push(col);
    }

    function getBiomeIdForRow(index) {
      var order = SS.BIOME_ORDER || ['phnom_penh', 'highway', 'countryside', 'pagoda'];
      var blockSize = 20;
      var idx = Math.floor(Math.max(0, index) / blockSize) % order.length;
      return order[idx];
    }

    function getDifficulty(index) {
      // Smooth asymptotic curve 0 -> 1.0 over ~140 rows, then slow endless edge
      var base = Math.min(1, index / 140);
      var extra = Math.max(0, (index - 140) * 0.0022);
      return Math.min(1.65, base + extra);
    }

    function makeProp(typeKey, col, extra) {
      var def = SS.getPropType ? SS.getPropType(typeKey) : null;
      var prop = {
        id: 'prop_' + (propSeq++),
        type: typeKey,
        spriteKey: def ? def.spriteKey : typeKey,
        fallbackKeys: def && def.fallbackKeys ? def.fallbackKeys.slice() : [typeKey],
        col: col,
        blocking: def ? Boolean(def.blocking) : false,
        scale: def ? def.scale : 1.0,
        variant: Math.floor(rng() * 2) // useful for alternating palm_tree_tall/short
      };
      if (extra) {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) {
            prop[k] = extra[k];
          }
        }
      }
      return prop;
    }

    function makeCoin(col, risk) {
      return {
        id: 'coin_' + (coinSeq++),
        col: col,
        collected: false,
        bobOffset: rng() * Math.PI * 2,
        value: 1,
        isRisk: Boolean(risk)
      };
    }

    function pickVehicleForBiome(biome, index, diff) {
      var pool = (biome && biome.vehicles && biome.vehicles.length)
        ? biome.vehicles
        : ['tuktuk', 'camry', 'honda_dream'];

      // Early game intro keeps the very first road lanes friendlier
      if (index < 8) {
        pool = ['tuktuk', 'honda_dream', 'camry'];
      } else if (index < 14 && pool.indexOf('youngster_samurai') !== -1 && rng() < 0.65) {
        pool = pool.filter(function (k) { return k !== 'youngster_samurai'; });
      }

      var totalWeight = 0;
      var weighted = [];
      for (var i = 0; i < pool.length; i++) {
        var key = pool[i];
        var vDef = SS.getVehicleType ? SS.getVehicleType(key) : { weight: 10 };
        var w = vDef.weight || 10;
        if (key === 'youngster_samurai') {
          w = w * (0.6 + diff * 0.8);
        }
        weighted.push({ key: key, weight: w });
        totalWeight += w;
      }

      var r = rng() * totalWeight;
      var acc = 0;
      for (var j = 0; j < weighted.length; j++) {
        acc += weighted[j].weight;
        if (r <= acc) return weighted[j].key;
      }
      return weighted[0].key;
    }

    function addMilestoneStone(rowObj) {
      var km = rowObj.index / milestoneEvery;
      rowObj.isMilestone = true;
      rowObj.milestoneKm = km;
      rowObj.label = km + ' km';

      var sideCol = ((rowObj.index / milestoneEvery) % 2 === 0) ? leftBorder : rightBorder;
      // Replace any prop already on that exact border column so the stone is crisp
      rowObj.props = rowObj.props.filter(function (p) { return p.col !== sideCol; });
      rowObj.props.push(makeProp('km_stone', sideCol, {
        blocking: false,
        milestoneKm: km,
        label: km + ' km',
        scale: 0.82
      }));
    }

    function decorateBorders(rowObj, biome, density) {
      var borderPool = (biome && biome.borderProps && biome.borderProps.length)
        ? biome.borderProps
        : ['palm_trees', 'spirit_house'];
      var cols = [leftBorder, rightBorder];
      for (var i = 0; i < cols.length; i++) {
        var bc = cols[i];
        var occupied = false;
        for (var j = 0; j < rowObj.props.length; j++) {
          if (rowObj.props[j].col === bc) { occupied = true; break; }
        }
        if (occupied) continue;
        if (rng() < density) {
          var propType = pick(rng, borderPool);
          if (propType) {
            rowObj.props.push(makeProp(propType, bc, { blocking: true }));
          }
        }
      }
    }

    function populateRoadVehicles(rowObj, vTypeKey, dir, speed) {
      var vDef = SS.getVehicleType ? SS.getVehicleType(vTypeKey) : { width: 1.1, gapMin: 2.6, gapMax: 4.4 };
      var spanMin = cfg.WORLD_MIN_COL;
      var spanMax = cfg.WORLD_MAX_COL;
      var span = spanMax - spanMin;

      // Determine balanced count so lanes feel lively without impossible walls
      var minGap = (vDef.gapMin || 2.5) + vDef.width * 0.6;
      var maxGap = (vDef.gapMax || 4.4) + vDef.width * 0.7;
      var x = spanMin + rng() * 1.8;
      var safetyCap = 6;
      var created = 0;

      while (x < spanMax - 0.6 && created < safetyCap) {
        if (SS.createVehicle) {
          rowObj.vehicles.push(SS.createVehicle(vTypeKey, rowObj.index, x, dir, speed));
        }
        created++;
        var gap = minGap + rng() * (maxGap - minGap);
        // Guarantee at least one comfortable passable gap between vehicles
        x += gap;
      }

      // Ensure lane is never empty
      if (rowObj.vehicles.length === 0 && SS.createVehicle) {
        rowObj.vehicles.push(SS.createVehicle(vTypeKey, rowObj.index, spanMin + span * 0.5, dir, speed));
      }

      // Normalize into [spanMin, spanMax) and guarantee passable gap across the wrap seam
      var minClearGap = 1.35;
      function requiredBetween(a, b) {
        return (a.width + b.width) * 0.5 + minClearGap;
      }
      function totalRequired(list) {
        if (list.length <= 1) return 0;
        var sum = 0;
        for (var t = 0; t < list.length; t++) {
          sum += requiredBetween(list[t], list[(t + 1) % list.length]);
        }
        return sum;
      }
      function wrapCoord(val) {
        var v = val;
        while (v >= spanMax) v -= span;
        while (v < spanMin) v += span;
        return v;
      }

      for (var n = 0; n < rowObj.vehicles.length; n++) {
        rowObj.vehicles[n].x = wrapCoord(rowObj.vehicles[n].x);
        rowObj.vehicles[n].col = rowObj.vehicles[n].x;
      }

      rowObj.vehicles.sort(function (a, b) { return a.x - b.x; });

      // Drop trailing vehicles if combined width + min gaps cannot fit around the ring
      while (rowObj.vehicles.length > 1 && totalRequired(rowObj.vehicles) > span) {
        rowObj.vehicles.pop();
      }

      if (rowObj.vehicles.length >= 2) {
        var list = rowObj.vehicles;
        var firstX = list[0].x;
        for (var i = 1; i < list.length; i++) {
          var req = requiredBetween(list[i - 1], list[i]);
          if (list[i].x - list[i - 1].x < req) {
            list[i].x = list[i - 1].x + req;
          }
        }

        // Check seam gap from last vehicle back to first vehicle + span
        var last = list[list.length - 1];
        var wrapReq = requiredBetween(last, list[0]);
        var wrapDist = (firstX + span) - last.x;
        if (wrapDist < wrapReq) {
          var slack = Math.max(0, span - totalRequired(list));
          var perGapSlack = slack / list.length;
          var cursor = firstX;
          for (var j = 0; j < list.length; j++) {
            list[j].x = wrapCoord(cursor);
            list[j].col = list[j].x;
            cursor += requiredBetween(list[j], list[(j + 1) % list.length]) + perGapSlack;
          }
        } else {
          for (var m = 0; m < list.length; m++) {
            list[m].x = wrapCoord(list[m].x);
            list[m].col = list[m].x;
          }
        }
        rowObj.vehicles.sort(function (a, b) { return a.x - b.x; });
      }
    }

    function populateWaterRafts(rowObj, dir, speed, diff) {
      var spanMin = cfg.WORLD_MIN_COL;
      var spanMax = cfg.WORLD_MAX_COL;
      // Wide forgiving rafts early, gently trimmer later
      var raftW = Math.max(2.35, 3.35 - diff * 0.45 + (rng() * 0.45 - 0.15));
      raftW = Math.round(raftW * 100) / 100;
      var gap = Math.max(1.5, Math.min(raftW * 0.95, 2.1 + rng() * 0.95));
      var step = raftW + gap;

      var x = spanMin + rng() * step * 0.65;
      var style = (rowObj.index % 2 === 0) ? 'bamboo' : 'sampan';
      while (x < spanMax + 0.5) {
        if (SS.createRaft) {
          rowObj.rafts.push(SS.createRaft(rowObj.index, x, raftW, dir, speed, style));
        }
        x += step;
      }

      // Ensure at least 3 rafts wrap around smoothly
      if (rowObj.rafts.length < 3 && SS.createRaft) {
        var evenStep = (spanMax - spanMin) / 3;
        rowObj.rafts = [];
        for (var i = 0; i < 3; i++) {
          rowObj.rafts.push(SS.createRaft(rowObj.index, spanMin + i * evenStep + rng() * 0.8, raftW, dir, speed, style));
        }
      }
    }

    function buildStarterRow(index) {
      var biome = SS.getBiome('phnom_penh');
      var rowObj = {
        index: index,
        type: 'safe_pagoda',
        biome: biome.id,
        direction: 0,
        speed: 0,
        vehicleType: null,
        vehicles: [],
        props: [],
        coins: [],
        rafts: [],
        label: index === 0 ? '0 km' : '',
        isMilestone: index === 0,
        milestoneKm: index === 0 ? 0 : null,
        hasCrosswalk: false,
        warningEdge: false,
        difficulty: 0,
        walkableCols: []
      };

      if (index === 0) {
        // Framed southern temple/courtyard backdrop with 0 km stone
        rowObj.props.push(makeProp('palm_trees', leftBorder, { blocking: true }));
        rowObj.props.push(makeProp('km_stone', 2, { blocking: false, milestoneKm: 0, label: '0 km', scale: 0.82 }));
        rowObj.props.push(makeProp('spirit_house', 3, { blocking: true }));
        rowObj.props.push(makeProp('cafe_set', 7, { blocking: true }));
        rowObj.props.push(makeProp('palm_trees', rightBorder, { blocking: true }));
      } else if (index === 1) {
        // Player spawns right at col 5 on a warm inviting courtyard
        rowObj.props.push(makeProp('food_cart', leftBorder, { blocking: true }));
        rowObj.props.push(makeProp('stray_dog', 2, { blocking: false, scale: 0.78 }));
        rowObj.props.push(makeProp('spirit_house', rightBorder, { blocking: true }));
      } else if (index === 2) {
        // Clear launching edge overlooking the first traffic lane
        rowObj.type = 'safe_grass';
        rowObj.props.push(makeProp('palm_trees', leftBorder, { blocking: true }));
        rowObj.props.push(makeProp('cafe_set', rightBorder, { blocking: true }));
        rowObj.coins.push(makeCoin(5, false));
      }

      rowObj.walkableCols = [];
      for (var col = minCol; col <= maxCol; col++) {
        if (SS.canWalk(rowObj, col)) rowObj.walkableCols.push(col);
      }
      lastSafeOpenCols = rowObj.walkableCols.slice();
      return rowObj;
    }

    function buildSafeRow(index, biome, diff) {
      var safeType = pick(rng, biome.safeTypes) || 'safe_grass';
      var rowObj = {
        index: index,
        type: safeType,
        biome: biome.id,
        direction: 0,
        speed: 0,
        vehicleType: null,
        vehicles: [],
        props: [],
        coins: [],
        rafts: [],
        label: '',
        isMilestone: false,
        milestoneKm: null,
        hasCrosswalk: false,
        warningEdge: false,
        difficulty: diff,
        walkableCols: []
      };

      // Guarantee at least 3 walkable cols and at least 2 aligned with prev open cols
      var alignedPool = lastSafeOpenCols.slice();
      if (alignedPool.length === 0) {
        for (var k = minCol; k <= maxCol; k++) alignedPool.push(k);
      }
      alignedPool = shuffle(rng, alignedPool);

      var reserved = {};
      var guaranteedCount = Math.min(alignedPool.length, 2 + (rng() < 0.5 ? 1 : 0));
      for (var g = 0; g < guaranteedCount; g++) {
        reserved[alignedPool[g]] = true;
      }

      // Reserve an extra open column if total reserved < 3
      var allPlayable = [];
      for (var p = minCol; p <= maxCol; p++) allPlayable.push(p);
      var shuffledAll = shuffle(rng, allPlayable);
      for (var e = 0; e < shuffledAll.length; e++) {
        if (Object.keys(reserved).length >= 3) break;
        reserved[shuffledAll[e]] = true;
      }

      // Populate roadside border props richly
      decorateBorders(rowObj, biome, 0.88);

      // Populate playable interior props sparsely (0..2 blocking props, plus optional decorative)
      var propPool = biome.safeProps || ['palm_trees', 'spirit_house', 'stray_dog'];
      var blockedCount = 0;
      var maxBlock = (index < 10) ? 1 : (diff > 0.55 ? 3 : 2);
      var decoCount = 0;

      for (var s = 0; s < shuffledAll.length; s++) {
        var col = shuffledAll[s];
        if (reserved[col]) continue;
        if (rng() > 0.34) continue;

        var chosen = pick(rng, propPool);
        if (!chosen) continue;
        var def = SS.getPropType ? SS.getPropType(chosen) : null;
        var isBlock = def ? Boolean(def.blocking) : false;

        if (isBlock) {
          if (blockedCount >= maxBlock) continue;
          blockedCount++;
          rowObj.props.push(makeProp(chosen, col, { blocking: true }));
        } else {
          if (decoCount >= 1) continue;
          decoCount++;
          rowObj.props.push(makeProp(chosen, col, { blocking: false }));
        }
      }

      // Compute final walkable columns and update reachability memory
      var openCols = [];
      for (var oc = minCol; oc <= maxCol; oc++) {
        if (SS.canWalk(rowObj, oc)) openCols.push(oc);
      }
      // Absolute safety fallback: never allow fewer than 3 open columns
      if (openCols.length < 3) {
        rowObj.props = rowObj.props.filter(function (pr) {
          return pr.col === leftBorder || pr.col === rightBorder || !pr.blocking;
        });
        openCols = allPlayable.slice();
      }
      rowObj.walkableCols = openCols;
      lastSafeOpenCols = openCols.slice();

      // Place golden merit coins on reachable safe columns
      if (rng() < (biome.coinRate || 0.45)) {
        var coinCol = pick(rng, openCols);
        if (coinCol != null) {
          rowObj.coins.push(makeCoin(coinCol, false));
        }
      }

      if (index > 0 && index % milestoneEvery === 0) {
        addMilestoneStone(rowObj);
      }

      return rowObj;
    }

    function buildRoadRow(index, biome, diff) {
      var vTypeKey = pickVehicleForBiome(biome, index, diff);
      var vDef = SS.getVehicleType ? SS.getVehicleType(vTypeKey) : { baseSpeed: 2.0, minSpeed: 1.5, maxSpeed: 3.5 };

      // Alternate direction often for engaging weaving rhythm
      var dir = (rng() < 0.72) ? -lastDir : lastDir;
      lastDir = dir;

      var speedBase = vDef.minSpeed + (vDef.maxSpeed - vDef.minSpeed) * Math.min(1, diff * 0.78 + rng() * 0.28);
      var speed = speedBase * (biome.speedMult || 1.0);
      if (index < 6) speed *= 0.82;
      speed = Math.round(speed * 100) / 100;

      var rowObj = {
        index: index,
        type: 'road',
        biome: biome.id,
        direction: dir,
        speed: speed,
        vehicleType: vTypeKey,
        vehicles: [],
        props: [],
        coins: [],
        rafts: [],
        label: '',
        isMilestone: false,
        milestoneKm: null,
        hasCrosswalk: rng() < (biome.crosswalkChance || 0.2),
        warningEdge: vTypeKey === 'youngster_samurai' || speed >= 3.9,
        difficulty: diff,
        walkableCols: []
      };

      for (var col = minCol; col <= maxCol; col++) {
        rowObj.walkableCols.push(col);
      }

      populateRoadVehicles(rowObj, vTypeKey, dir, speed);
      decorateBorders(rowObj, biome, 0.28);

      // Risk/reward coin tempting players into traffic
      if (rng() < 0.36) {
        var riskCol = minCol + 1 + Math.floor(rng() * (maxCol - minCol - 1));
        rowObj.coins.push(makeCoin(riskCol, true));
      }

      if (index > 0 && index % milestoneEvery === 0) {
        addMilestoneStone(rowObj);
      }

      return rowObj;
    }

    function buildWaterRow(index, biome, diff) {
      var dir = (rng() < 0.8) ? -lastDir : lastDir;
      lastDir = dir;

      var speed = Math.min(2.25, 0.92 + diff * 0.7 + rng() * 0.28);
      speed = Math.round(speed * 100) / 100;

      var rowObj = {
        index: index,
        type: 'water',
        biome: biome.id,
        direction: dir,
        speed: speed,
        vehicleType: null,
        vehicles: [],
        props: [],
        coins: [],
        rafts: [],
        label: '',
        isMilestone: false,
        milestoneKm: null,
        hasCrosswalk: false,
        warningEdge: false,
        difficulty: diff,
        walkableCols: []
      };

      for (var col = minCol; col <= maxCol; col++) {
        rowObj.walkableCols.push(col);
      }

      populateWaterRafts(rowObj, dir, speed, diff);
      decorateBorders(rowObj, biome, 0.52);

      // Occasional bonus coin near center of canal
      if (rng() < 0.25) {
        var cCol = minCol + 2 + Math.floor(rng() * (maxCol - minCol - 3));
        rowObj.coins.push(makeCoin(cCol, true));
      }

      if (index > 0 && index % milestoneEvery === 0) {
        addMilestoneStone(rowObj);
      }

      return rowObj;
    }

    function chooseNextRun(index, biome, diff) {
      if (runType === 'road') {
        // After a road block, usually place a breather safe lane or occasional canal
        if (index >= 14 && rng() < (biome.waterChance || 0.16) * 0.7) {
          runType = 'water';
          runRemaining = (diff > 0.35 && rng() < 0.45) ? 2 : 1;
        } else {
          runType = 'safe';
          runRemaining = 1;
        }
      } else if (runType === 'water') {
        // Always give a safe bank after a water canal
        runType = 'safe';
        runRemaining = 1;
      } else {
        // From a safe lane, choose road or occasional lotus canal
        if (index >= 12 && rng() < (biome.waterChance || 0.16)) {
          runType = 'water';
          runRemaining = (biome.id === 'countryside' && rng() < 0.55) ? 2 : 1;
        } else {
          runType = 'road';
          var minR = biome.minRoadRun || 1;
          var maxR = Math.min(5, (biome.maxRoadRun || 4) + (diff > 0.7 ? 1 : 0));
          if (index < 6) {
            runRemaining = 1; // gentle first crossing
          } else if (index < 12) {
            runRemaining = 1 + Math.floor(rng() * 2);
          } else {
            runRemaining = minR + Math.floor(rng() * (maxR - minR + 1));
          }
        }
      }
    }

    function generateRow(index) {
      if (index <= 2) {
        return buildStarterRow(index);
      }

      var biomeId = getBiomeIdForRow(index);
      var biome = SS.getBiome ? SS.getBiome(biomeId) : SS.BIOMES.phnom_penh;
      var diff = getDifficulty(index);

      if (runRemaining <= 0) {
        chooseNextRun(index, biome, diff);
      }
      runRemaining--;

      if (index === 3) {
        // Guarantee row 3 is an inviting first road lane!
        runType = 'road';
        runRemaining = 0;
        return buildRoadRow(index, biome, diff);
      }

      if (runType === 'water') {
        return buildWaterRow(index, biome, diff);
      }
      if (runType === 'road') {
        return buildRoadRow(index, biome, diff);
      }
      return buildSafeRow(index, biome, diff);
    }

    function getRow(index) {
      if (index < 0) return null;
      while (rows.length <= index) {
        var nextIdx = rows.length;
        rows.push(generateRow(nextIdx));
      }
      return rows[index];
    }

    function getRowsRange(minRow, maxRow) {
      var list = [];
      var start = Math.max(0, Math.floor(minRow));
      var end = Math.max(start, Math.ceil(maxRow));
      for (var i = start; i <= end; i++) {
        list.push(getRow(i));
      }
      return list;
    }

    function getWalkableCols(rowObj) {
      var cols = [];
      for (var col = minCol; col <= maxCol; col++) {
        if (SS.canWalk(rowObj, col)) cols.push(col);
      }
      return cols;
    }

    // Pre-generate initial safe courtyard + opening street view
    getRow(16);

    return {
      getRow: getRow,
      getRowsRange: getRowsRange,
      getBiomeForRow: getBiomeIdForRow,
      canWalk: SS.canWalk,
      getWalkableCols: getWalkableCols,
      reset: resetState,
      getRowsArray: function () { return rows; },
      getSeed: function () { return baseSeed; }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
