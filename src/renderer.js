/* Steav Street — 2.5D Isometric/Pixel-Art Canvas Renderer
 * Classic <script> attaching window.SS.createRenderer(canvas).
 * Warm Cambodian sunlit palette matching the isometric sprite sheet.
 */
(function () {
  'use strict';

  var SS = (window.SS = window.SS || {});

  var DEFAULT_CONFIG = {
    COLS: 11,
    PLAYABLE_MIN_COL: 1,
    PLAYABLE_MAX_COL: 9,
    TILE_W: 78,
    TILE_H: 56
  };

  var DEFAULT_PALETTE = {
    cream: '#FBF4E4',
    creamDark: '#EFE0C2',
    ink: '#2D221C',
    gold: '#E6A82E',
    goldBright: '#F8D463',
    vermilion: '#C94A38',
    vermilionBright: '#E46A52',
    laterite: '#C77B55',
    lateriteDark: '#A55E3D',
    lateriteLight: '#DC9A73',
    grass: '#6FA856',
    grassAlt: '#649A4C',
    grassDark: '#4D7C39',
    grassLight: '#89C06B',
    asphalt: '#4A4D57',
    asphaltAlt: '#434650',
    asphaltEdge: '#373A42',
    curbLight: '#EAE1CE',
    curbSide: '#B8AD98',
    sandstone: '#D9C39C',
    sandstoneAlt: '#CEB68E',
    sandstoneDark: '#A88E67',
    sandstoneLight: '#EFE0C2',
    water: '#4E9AB5',
    waterDeep: '#3A7F9B',
    waterLight: '#6EBAD1',
    lotusPink: '#E87CA3',
    lotusLight: '#F8BFD4',
    lilyPad: '#5A9B50',
    bamboo: '#D4A859',
    bambooDark: '#9A7234',
    wood: '#9A633A',
    woodDark: '#6A4023',
    skyWarm: '#F6E8C8'
  };

  var FALLBACK_SPRITE_KEYS = [
    'tuktuk',
    'romork',
    'camry',
    'truck',
    'youngster_samurai',
    'honda_dream',
    'monk',
    'food_cart',
    'palm_trees',
    'palm_tree_tall',
    'palm_tree_short',
    'spirit_house',
    'km_stone',
    'cafe_set',
    'stray_dog',
    'barrier_cone',
    'barrier',
    'cone'
  ];

  var DEFAULT_ANCHORS = {
    tuktuk: { anchorX: 0.5, anchorY: 0.94, facing: 'left' },
    romork: { anchorX: 0.5, anchorY: 0.93, facing: 'left' },
    camry: { anchorX: 0.5, anchorY: 0.92, facing: 'left' },
    truck: { anchorX: 0.5, anchorY: 0.92, facing: 'left' },
    youngster_samurai: { anchorX: 0.5, anchorY: 0.95, facing: 'left' },
    honda_dream: { anchorX: 0.5, anchorY: 0.95, facing: 'left' },
    monk: { anchorX: 0.5, anchorY: 0.96, facing: 'left' },
    food_cart: { anchorX: 0.5, anchorY: 0.95, facing: 'left' },
    palm_trees: { anchorX: 0.5, anchorY: 0.96, facing: 'left' },
    palm_tree_tall: { anchorX: 0.5, anchorY: 0.96, facing: 'left' },
    palm_tree_short: { anchorX: 0.5, anchorY: 0.96, facing: 'left' },
    spirit_house: { anchorX: 0.5, anchorY: 0.96, facing: 'left' },
    km_stone: { anchorX: 0.5, anchorY: 0.95, facing: 'left' },
    cafe_set: { anchorX: 0.5, anchorY: 0.94, facing: 'left' },
    stray_dog: { anchorX: 0.5, anchorY: 0.95, facing: 'left' },
    barrier_cone: { anchorX: 0.5, anchorY: 0.94, facing: 'left' },
    barrier: { anchorX: 0.5, anchorY: 0.94, facing: 'left' },
    cone: { anchorX: 0.5, anchorY: 0.95, facing: 'left' }
  };

  // Desired target size relative to TILE_W / TILE_H so every sprite reads clearly on the grid.
  var SPRITE_SIZE_SPEC = {
    // Vehicles
    tuktuk: { targetW: 1.48, maxH: 2.05 },
    romork: { targetW: 2.28, maxH: 2.30 },
    camry: { targetW: 1.90, maxH: 1.80 },
    truck: { targetW: 2.38, maxH: 2.65 },
    honda_dream: { targetW: 1.24, maxH: 1.80 },
    youngster_samurai: { targetW: 1.38, maxH: 2.15 },
    // Characters when played
    player_monk: { targetH: 1.56, maxW: 1.12 },
    player_stray_dog: { targetH: 1.10, maxW: 1.10 },
    player_steav: { targetH: 1.62, maxW: 1.38 },
    player_youngster_samurai: { targetH: 1.62, maxW: 1.38 },
    player_honda_dream: { targetH: 1.52, maxW: 1.32 },
    player_default: { targetH: 1.48, maxW: 1.25 },
    // Props
    palm_trees: { targetW: 1.58, maxH: 2.95 },
    palm_tree_tall: { targetH: 2.95, maxW: 1.55 },
    palm_tree_short: { targetH: 2.35, maxW: 1.45 },
    spirit_house: { targetH: 2.30, maxW: 1.32 },
    km_stone: { targetH: 1.22, maxW: 0.85 },
    cafe_set: { targetW: 1.32, maxH: 1.65 },
    food_cart: { targetW: 1.42, maxH: 2.20 },
    stray_dog: { targetH: 1.05, maxW: 1.05 },
    barrier_cone: { targetW: 1.22, maxH: 1.45 },
    barrier: { targetW: 1.08, maxH: 1.30 },
    cone: { targetH: 0.90, maxW: 0.72 }
  };

  function hash2(a, b) {
    var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function hash3(a, b, c) {
    var n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function getCfg() {
    var cfg = SS.CONFIG || {};
    return {
      COLS: cfg.COLS != null ? cfg.COLS : DEFAULT_CONFIG.COLS,
      PLAYABLE_MIN_COL: cfg.PLAYABLE_MIN_COL != null ? cfg.PLAYABLE_MIN_COL : DEFAULT_CONFIG.PLAYABLE_MIN_COL,
      PLAYABLE_MAX_COL: cfg.PLAYABLE_MAX_COL != null ? cfg.PLAYABLE_MAX_COL : DEFAULT_CONFIG.PLAYABLE_MAX_COL,
      TILE_W: cfg.TILE_W != null ? cfg.TILE_W : DEFAULT_CONFIG.TILE_W,
      TILE_H: cfg.TILE_H != null ? cfg.TILE_H : DEFAULT_CONFIG.TILE_H
    };
  }

  function getPalette() {
    var p = SS.PALETTE || {};
    var out = {};
    var k;
    for (k in DEFAULT_PALETTE) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_PALETTE, k)) {
        out[k] = DEFAULT_PALETTE[k];
      }
    }
    for (k in p) {
      if (Object.prototype.hasOwnProperty.call(p, k) && typeof p[k] === 'string') {
        out[k] = p[k];
      }
    }
    return out;
  }

  function resolveRow(state, idx) {
    if (idx < 0 || !state) return null;
    if (typeof state.getRow === 'function') {
      return state.getRow(idx) || null;
    }
    var rows = state.rows;
    if (!rows) return null;
    if (typeof rows.get === 'function') {
      return rows.get(idx) || null;
    }
    if (Array.isArray(rows)) {
      if (rows[idx] && rows[idx].index === idx) return rows[idx];
      if (rows[idx]) return rows[idx];
      for (var i = 0; i < rows.length; i++) {
        if (rows[i] && rows[i].index === idx) return rows[i];
      }
      return null;
    }
    return rows[idx] || null;
  }

  // Smooth circular time-of-day grading based on cameraRow.
  // Returns { tintR, tintG, tintB, tintA, duskFactor, warmFactor, label }
  function computeAtmosphere(cameraRow) {
    var cycleLen = 96; // rows per full day cycle
    var phase = (((cameraRow || 0) % cycleLen) + cycleLen) % cycleLen;
    var u = phase / cycleLen; // 0..1: morning -> noon -> golden -> sunset -> dusk -> morning

    // Keyframes:
    // 0.00 bright Cambodian morning
    // 0.25 crisp sunlit noon
    // 0.50 warm golden hour
    // 0.68 apricot sunset
    // 0.84 soft lantern dusk (high contrast!)
    // 1.00 morning
    var keys = [
      { t: 0.00, r: 255, g: 244, b: 222, a: 0.03, dusk: 0.0, warm: 0.20 },
      { t: 0.24, r: 255, g: 250, b: 238, a: 0.00, dusk: 0.0, warm: 0.05 },
      { t: 0.48, r: 255, g: 205, b: 120, a: 0.08, dusk: 0.08, warm: 0.65 },
      { t: 0.66, r: 242, g: 138, b: 92,  a: 0.12, dusk: 0.28, warm: 0.90 },
      { t: 0.82, r: 58,  g: 74,  b: 128, a: 0.19, dusk: 0.85, warm: 0.00 },
      { t: 1.00, r: 255, g: 244, b: 222, a: 0.03, dusk: 0.0, warm: 0.20 }
    ];

    var a = keys[0];
    var b = keys[keys.length - 1];
    for (var i = 0; i < keys.length - 1; i++) {
      if (u >= keys[i].t && u <= keys[i + 1].t) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
    var span = Math.max(0.0001, b.t - a.t);
    var f = (u - a.t) / span;
    f = f * f * (3 - 2 * f); // smoothstep

    return {
      r: Math.round(lerp(a.r, b.r, f)),
      g: Math.round(lerp(a.g, b.g, f)),
      b: Math.round(lerp(a.b, b.b, f)),
      a: lerp(a.a, b.a, f),
      dusk: lerp(a.dusk, b.dusk, f),
      warm: lerp(a.warm, b.warm, f)
    };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    var rot = (Math.PI / 2) * 3;
    var step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (var i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  function createRenderer(canvas) {
    if (!canvas) {
      throw new Error('SS.createRenderer requires a valid <canvas> element.');
    }
    var ctx = canvas.getContext('2d');
    var sprites = {};
    var spritesLoaded = false;

    // Viewport & world projection metrics
    var viewW = 800;
    var viewH = 600;
    var dpr = 1;
    var scale = 1;
    var lastEffScale = 1;
    var camCol = (DEFAULT_CONFIG.COLS - 1) * 0.5;
    var originX = 400;
    var originY = 400;

    // Active VFX state (particles, popups, banners, ripples, confetti)
    var particles = [];
    var popups = [];
    var rings = [];
    var milestoneBanner = null;
    var ambientDustTimer = 0;
    var internalShake = 0;
    var lastTime = 0;
    var animTime = 0;
    var drawListPool = [];
    var worldFx = null;
    var lastMode = null;
    var lastRunTime = 0;
    var currentWeather = {
      id: 'clear_morning',
      label: 'Morning',
      rainIntensity: 0,
      duskFactor: 0,
      lanternAlpha: 0,
      festivalAlpha: 0,
      lightningAlpha: 0,
      tintR: 255,
      tintG: 244,
      tintB: 222,
      tintA: 0.03
    };

    function getWorldFx() {
      if (!worldFx && SS.worldFx && typeof SS.worldFx.createWorldFx === 'function') {
        try {
          worldFx = SS.worldFx.createWorldFx({
            onThunder: function () {
              if (SS.audio && typeof SS.audio.playThunder === 'function') {
                try { SS.audio.playThunder(); } catch (_) { /* ignore */ }
              }
            }
          });
        } catch (_) {
          worldFx = null;
        }
      }
      return worldFx;
    }

    function getJuice() {
      return (SS.juice && typeof SS.juice.getZoom === 'function') ? SS.juice : null;
    }

    function configureCrispness() {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (canvas.style) {
        canvas.style.imageRendering = 'auto';
      }
    }

    function resize(width, height, deviceDpr) {
      var cfg = getCfg();
      viewW = Math.max(1, width || canvas.clientWidth || window.innerWidth || 800);
      viewH = Math.max(1, height || canvas.clientHeight || window.innerHeight || 600);
      dpr = clamp(deviceDpr || window.devicePixelRatio || 1, 1, 2.5);

      var physW = Math.round(viewW * dpr);
      var physH = Math.round(viewH * dpr);
      if (canvas.width !== physW || canvas.height !== physH) {
        canvas.width = physW;
        canvas.height = physH;
      }

      var worldW = cfg.COLS * cfg.TILE_W;
      var fitW = viewW / (worldW * 1.015);
      var fitH = viewH / (cfg.TILE_H * 11.4);

      // Desktop-matched bold POV on BOTH mobile portrait (w/ horizontal camera pan) and desktop!
      var isPortrait = viewW / viewH < 0.85;
      if (isPortrait) {
        var portraitTarget = Math.min(
          Math.max(viewW / (cfg.TILE_W * 5.6), fitH * 0.78),
          viewW / (cfg.TILE_W * 5.2),
          1.18
        );
        scale = clamp(portraitTarget, 0.78, 1.25);
      } else {
        // Landscape desktop/tablet: lush readable scale capped so pixel art stays razor crisp.
        scale = Math.min(fitW, Math.max(0.72, Math.min(fitH, 1.52)));
        scale = clamp(scale, 0.34, 1.6);
      }
      lastEffScale = scale;

      var centerCol = (cfg.COLS - 1) * 0.5;
      var halfVisCols = (viewW * 0.5) / (scale * cfg.TILE_W);
      if (halfVisCols >= centerCol + 0.5) {
        camCol = centerCol;
      } else {
        var minCam = Math.max(0, halfVisCols - 0.5);
        var maxCam = Math.min(cfg.COLS - 1, cfg.COLS - 0.5 - halfVisCols);
        camCol = minCam > maxCam ? centerCol : clamp(camCol, minCam, maxCam);
      }

      originX = viewW * 0.5;
      originY = isPortrait ? viewH * 0.66 : viewH * 0.70;
      configureCrispness();
    }

    function colToWorldX(col) {
      var cfg = getCfg();
      return (col - cfg.COLS * 0.5 + 0.5) * cfg.TILE_W;
    }

    function rowToWorldY(row, cameraRow) {
      var cfg = getCfg();
      return -(row - cameraRow) * cfg.TILE_H;
    }

    function worldToScreen(row, col, z, cameraRow) {
      var cfg = getCfg();
      var cam = cameraRow != null ? cameraRow : 0;
      var wx = colToWorldX(col) - colToWorldX(camCol);
      var wy = rowToWorldY(row, cam) - (z || 0) * cfg.TILE_H;
      return {
        x: originX + wx * lastEffScale,
        y: originY + wy * lastEffScale
      };
    }

    function loadSingleSprite(key, entry) {
      return new Promise(function (resolve) {
        var img = new Image();
        var src = entry.src || ('assets/sprites/' + key + '.png');
        var def = DEFAULT_ANCHORS[key] || { anchorX: 0.5, anchorY: 0.94, facing: 'left' };
        var settled = false;

        function finish(ok) {
          if (settled) return;
          settled = true;
          if (ok && img.naturalWidth > 0 && img.naturalHeight > 0) {
            sprites[key] = {
              img: img,
              w: entry.w || img.naturalWidth,
              h: entry.h || img.naturalHeight,
              anchorX: typeof entry.anchorX === 'number' ? entry.anchorX : def.anchorX,
              anchorY: typeof entry.anchorY === 'number' ? entry.anchorY : def.anchorY,
              facing: entry.facing || def.facing
            };
            resolve(true);
          } else {
            resolve(false);
          }
        }

        img.onload = function () { finish(true); };
        img.onerror = function () { finish(false); };
        img.src = src;

        // If already cached/complete synchronously
        if (img.complete && img.naturalWidth > 0) {
          finish(true);
        }
      });
    }

    function loadSprites(manifestUrl) {
      var url = manifestUrl || 'assets/sprites/manifest.json';

      // Kick off vehicle rigs, animated sprite sheets, and power-up icons in parallel (never fails loadSprites).
      var animTasks = [];
      if (SS.vehicleAnim) {
        if (typeof SS.vehicleAnim.loadRigs === 'function') {
          animTasks.push(Promise.resolve(SS.vehicleAnim.loadRigs('assets/sprites/vehicle_rigs.json')).catch(function () { return null; }));
        }
        if (typeof SS.vehicleAnim.loadAnimManifest === 'function') {
          animTasks.push(Promise.resolve(SS.vehicleAnim.loadAnimManifest('assets/sprites/anim/anim_manifest.json')).catch(function () { return null; }));
        }
      }
      var iconKeys = ['shield', 'magnet', 'slowmo'];
      for (var ic = 0; ic < iconKeys.length; ic++) {
        var ik = 'powerup_' + iconKeys[ic];
        animTasks.push(
          loadSingleSprite(ik, {
            src: 'assets/sprites/icons/' + ik + '.png',
            anchorX: 0.5,
            anchorY: 0.5,
            facing: 'left'
          }).catch(function () { return false; })
        );
      }

      function withAnimTasks(mainPromise) {
        if (animTasks.length === 0) return mainPromise;
        return Promise.all([mainPromise].concat(animTasks)).then(function (arr) {
          return arr[0];
        });
      }

      function loadFallbackList() {
        var tasks = [];
        for (var i = 0; i < FALLBACK_SPRITE_KEYS.length; i++) {
          var key = FALLBACK_SPRITE_KEYS[i];
          var def = DEFAULT_ANCHORS[key] || { anchorX: 0.5, anchorY: 0.94, facing: 'left' };
          tasks.push(
            loadSingleSprite(key, {
              src: 'assets/sprites/' + key + '.png',
              anchorX: def.anchorX,
              anchorY: def.anchorY,
              facing: def.facing
            })
          );
        }
        return Promise.all(tasks).then(function (results) {
          spritesLoaded = true;
          var loaded = 0;
          var failed = 0;
          for (var j = 0; j < results.length; j++) {
            if (results[j]) loaded++;
            else failed++;
          }
          return { loaded: loaded, failed: failed, total: results.length, sprites: sprites };
        });
      }

      if (typeof fetch !== 'function') {
        return withAnimTasks(loadFallbackList());
      }

      return withAnimTasks(
        fetch(url)
          .then(function (res) {
            if (!res.ok) throw new Error('Manifest HTTP ' + res.status);
            return res.json();
          })
          .then(function (manifest) {
            var map = (manifest && manifest.sprites) || {};
            var keys = Object.keys(map);
            if (keys.length === 0) {
              return loadFallbackList();
            }
            var tasks = [];
            for (var i = 0; i < keys.length; i++) {
              tasks.push(loadSingleSprite(keys[i], map[keys[i]]));
            }
            return Promise.all(tasks).then(function (results) {
              spritesLoaded = true;
              var loaded = 0;
              var failed = 0;
              for (var j = 0; j < results.length; j++) {
                if (results[j]) loaded++;
                else failed++;
              }
              return { loaded: loaded, failed: failed, total: results.length, sprites: sprites };
            });
          })
          .catch(function () {
            // Typical on file:// protocol — cleanly fall back to direct Image() loading.
            return loadFallbackList();
          })
      );
    }

    function hasSprite(key) {
      return !!(sprites[key] && sprites[key].img);
    }

    // --- VFX Spawners ---
    function spawnDust(row, col, color, count, speedScale, z) {
      var n = count || 5;
      for (var i = 0; i < n; i++) {
        var ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
        var spd = (0.35 + Math.random() * 0.75) * (speedScale || 1);
        particles.push({
          kind: 'puff',
          row: row + Math.sin(ang) * 0.08,
          col: col + Math.cos(ang) * 0.08,
          z: (z || 0.05) + Math.random() * 0.06,
          vr: Math.sin(ang) * spd * 0.35,
          vc: Math.cos(ang) * spd * 0.55,
          vz: 0.4 + Math.random() * 0.7,
          gravity: 1.5,
          r: 4 + Math.random() * 5,
          color: color || '#EADEC6',
          outline: false,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.22
        });
      }
    }

    function spawnSparks(row, col, colors, count, z, spread) {
      var n = count || 10;
      var sp = spread || 1;
      for (var i = 0; i < n; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = (0.8 + Math.random() * 1.9) * sp;
        particles.push({
          kind: i % 3 === 0 ? 'star' : 'spark',
          row: row,
          col: col,
          z: (z || 0.28) + Math.random() * 0.14,
          vr: Math.sin(ang) * spd * 0.42,
          vc: Math.cos(ang) * spd * 0.85,
          vz: 1.1 + Math.random() * 1.8,
          gravity: 4.5,
          r: 3 + Math.random() * 4.5,
          color: colors[i % colors.length],
          outline: true,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.32,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9
        });
      }
    }

    function spawnConfetti(row, col, count) {
      var cols = ['#E6A82E', '#F8D463', '#C94A38', '#E87CA3', '#F8BFD4', '#6FA856', '#FBF4E4'];
      var n = count || 28;
      for (var i = 0; i < n; i++) {
        var isPetal = i % 3 === 0;
        particles.push({
          kind: isPetal ? 'petal' : 'confetti',
          row: row + (Math.random() - 0.5) * 2.5,
          col: col + (Math.random() - 0.5) * 6.5,
          z: 0.8 + Math.random() * 2.2,
          vr: (Math.random() - 0.5) * 0.9,
          vc: (Math.random() - 0.5) * 2.2,
          vz: 1.4 + Math.random() * 2.2,
          gravity: 2.1,
          r: isPetal ? 5 + Math.random() * 4 : 4 + Math.random() * 3.5,
          color: isPetal ? (Math.random() < 0.5 ? '#E87CA3' : '#F8BFD4') : cols[i % cols.length],
          outline: !isPetal,
          life: 0,
          maxLife: 1.2 + Math.random() * 1.1,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7
        });
      }
    }

    function spawnRing(row, col, color, maxR, duration) {
      rings.push({
        row: row,
        col: col,
        color: color || '#FFFFFF',
        r: 8,
        maxR: maxR || 44,
        life: 0,
        maxLife: duration || 0.55
      });
    }

    function spawnPopup(row, col, text, color, size, z) {
      popups.push({
        row: row,
        col: col,
        z: z != null ? z : 0.95,
        text: text,
        color: color || '#F8D463',
        size: size || 22,
        life: 0,
        maxLife: 0.88
      });
    }

    function consumeVfxQueue(state) {
      var queue = state && state.vfx;
      if (!Array.isArray(queue) || queue.length === 0) return;

      for (var i = 0; i < queue.length; i++) {
        var ev = queue[i];
        if (!ev) continue;
        var row = ev.row != null ? ev.row : (state.player ? state.player.visualRow || state.player.row : 0);
        var col = ev.col != null ? ev.col : (state.player ? state.player.visualCol || state.player.col : 5);

        switch (ev.type) {
          case 'hop':
            spawnDust(row, col, ev.color || '#EBD8B5', 5, 0.85, 0.04);
            break;

          case 'coin':
            spawnSparks(row, col, ['#F8D463', '#E6A82E', '#FBF4E4'], 9, 0.36, 0.8);
            spawnRing(row, col, '#F8D463', 34, 0.38);
            spawnPopup(row, col, ev.text || '+1', ev.color || '#F8D463', 20, 0.9);
            break;

          case 'nearmiss':
            spawnSparks(row, col, ['#FBF4E4', '#F8D463', '#E46A52'], 7, 0.45, 0.95);
            spawnPopup(row, col, ev.text || 'CLOSE!', ev.color || '#FFF3B0', 23, 1.15);
            break;

          case 'crash':
            internalShake = Math.max(internalShake, 0.65);
            spawnSparks(row, col, ['#F8D463', '#E46A52', '#C94A38', '#FBF4E4'], 18, 0.35, 1.45);
            spawnDust(row, col, '#EBD8B5', 10, 1.5, 0.14);
            spawnRing(row, col, '#E46A52', 58, 0.46);
            if (ev.text) {
              spawnPopup(row, col, ev.text, ev.color || '#FF7A59', 24, 1.25);
            }
            break;

          case 'splash':
            spawnRing(row, col, '#E6F9FF', 48, 0.62);
            spawnRing(row, col, '#9EE0F2', 32, 0.48);
            spawnSparks(row, col, ['#E6F9FF', '#9EE0F2', '#6EBAD1', '#FBF4E4'], 14, 0.15, 1.1);
            spawnPopup(row, col, ev.text || 'SPLASH!', ev.color || '#A9EAFF', 22, 0.95);
            break;

          case 'milestone':
            // Celebratory golden confetti & floating world ribbon (harmonizes cleanly with UI toast!)
            spawnPopup(row + 0.6, col, ev.text || 'MILESTONE!', ev.color || '#FFD15C', 28, 1.55);
            spawnRing(row, col, '#FFD15C', 64, 0.65);
            spawnConfetti(row, col, 30);
            break;

          case 'highscore':
            spawnConfetti(row, col, 40);
            spawnPopup(row, col, ev.text || 'NEW BEST!', '#F8D463', 28, 1.45);
            break;

          case 'swept':
            internalShake = Math.max(internalShake, 0.45);
            spawnDust(row, col, '#E46A52', 12, 1.6, 0.12);
            spawnPopup(row, col, ev.text || 'TOO SLOW!', '#FF8A70', 24, 1.2);
            break;

          default:
            if (ev.text) {
              spawnPopup(row, col, ev.text, ev.color || '#FBF4E4', 20, 0.95);
            } else {
              spawnDust(row, col, ev.color || '#FBF4E4', 5, 0.9, 0.1);
            }
            break;
        }
      }

      // Drain consumed events cleanly to prevent memory leaks.
      queue.length = 0;
    }

    function updateEffects(dt) {
      if (internalShake > 0) {
        internalShake = Math.max(0, internalShake - dt * 2.4);
      }

      var i;
      for (i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.row += pt.vr * dt;
        pt.col += pt.vc * dt;
        pt.vz -= pt.gravity * dt;
        pt.z += pt.vz * dt;
        if (pt.z < 0) {
          pt.z = 0;
          pt.vz *= -0.25;
          pt.vr *= 0.6;
          pt.vc *= 0.6;
        }
        if (pt.vrot) {
          pt.rot += pt.vrot * dt;
        }
        if (pt.kind === 'petal' || pt.kind === 'confetti') {
          pt.vc += Math.sin(animTime * 4 + i) * 0.35 * dt;
        }
      }

      for (i = popups.length - 1; i >= 0; i--) {
        var pop = popups[i];
        pop.life += dt;
        if (pop.life >= pop.maxLife) {
          popups.splice(i, 1);
          continue;
        }
        pop.z += dt * (pop.life < 0.2 ? 1.55 : 0.65);
      }

      for (i = rings.length - 1; i >= 0; i--) {
        var rg = rings[i];
        rg.life += dt;
        if (rg.life >= rg.maxLife) {
          rings.splice(i, 1);
        }
      }

      if (milestoneBanner) {
        milestoneBanner.life += dt;
        if (milestoneBanner.life >= milestoneBanner.maxLife) {
          milestoneBanner = null;
        }
      }
    }

    // --- Ground Lane Renderers ---
    function drawRoadLane(row, rowIdx, yTop, leftX, fullW, cfg, pal, prevRow, nextRow) {
      var h = cfg.TILE_H;
      var biome = row.biome || 'phnom_penh';
      var isMultiTop = nextRow && nextRow.type === 'road';
      var isMultiBottom = prevRow && prevRow.type === 'road';

      var baseColor = pal.asphalt;
      if (biome === 'countryside') {
        baseColor = rowIdx % 2 === 0 ? '#5C5852' : '#56524D';
      } else if (biome === 'highway') {
        baseColor = rowIdx % 2 === 0 ? '#474A54' : '#43464F';
      } else if (biome === 'pagoda') {
        baseColor = rowIdx % 2 === 0 ? '#51545E' : '#4B4E58';
      } else {
        baseColor = rowIdx % 2 === 0 ? pal.asphalt : pal.asphaltAlt;
      }

      // Main asphalt bed extending edge-to-edge past columns 0 and 10
      ctx.fillStyle = baseColor;
      ctx.fillRect(leftX, yTop - 0.5, fullW, h + 1);

      // Subtle dark tire wear strips
      ctx.fillStyle = 'rgba(30, 26, 26, 0.18)';
      ctx.fillRect(leftX, yTop + h * 0.24, fullW, h * 0.13);
      ctx.fillRect(leftX, yTop + h * 0.64, fullW, h * 0.13);

      // Deterministic asphalt pixel grain & tiny warm dust speckles
      var colSpanStart = Math.floor(leftX / cfg.TILE_W) - 1;
      var colSpanEnd = Math.ceil((leftX + fullW) / cfg.TILE_W) + 1;
      for (var c = colSpanStart; c <= colSpanEnd; c++) {
        var r1 = hash2(rowIdx * 3.1, c * 1.7);
        var r2 = hash2(rowIdx * 7.3, c * 5.1);
        var gx = c * cfg.TILE_W + (r1 - 0.5) * cfg.TILE_W * 0.85;
        var gy = yTop + 8 + r2 * (h - 16);
        ctx.fillStyle = r1 > 0.5 ? 'rgba(255,244,222,0.08)' : 'rgba(25,20,18,0.16)';
        ctx.fillRect(gx, gy, 3, 2);

        if (r2 > 0.72) {
          ctx.fillStyle = biome === 'countryside' ? 'rgba(199,123,85,0.22)' : 'rgba(235,222,200,0.06)';
          ctx.fillRect(gx + 14, gy + (r1 > 0.5 ? 5 : -5), 4, 2);
        }
      }

      // Crosswalk zebra stripes on occasional Phnom Penh / Pagoda crossings (or map flag)
      var showCrosswalk = Boolean(row.hasCrosswalk || row.crosswalk) || ((biome === 'phnom_penh' || biome === 'pagoda') && (rowIdx % 11 === 4));
      if (showCrosswalk) {
        ctx.fillStyle = 'rgba(251, 244, 228, 0.42)';
        var cwX = colToWorldX(Math.floor(cfg.COLS / 2)) - cfg.TILE_W * 0.44;
        var cwW = cfg.TILE_W * 0.88;
        for (var sy = 6; sy < h - 6; sy += 11) {
          ctx.fillRect(cwX, yTop + sy, cwW, 6);
        }
      }

      // Lane dividers (multi-lane road merging feels awesome!)
      if (isMultiTop) {
        // Dashed yellow center divider on alternating seams, crisp cream on others
        var useYellow = (rowIdx % 2 === 0);
        ctx.fillStyle = useYellow ? 'rgba(230, 168, 46, 0.86)' : 'rgba(248, 240, 220, 0.60)';
        var dashStep = 56;
        var dashW = useYellow ? 28 : 22;
        var startDash = Math.floor(leftX / dashStep) * dashStep;
        for (var dx = startDash; dx < leftX + fullW; dx += dashStep) {
          ctx.fillRect(dx, yTop - 1.5, dashW, 3.2);
        }
      } else {
        // Top curb with subtle 3D bevel and Phnom Penh red-white curb paint
        var curbH = 6;
        ctx.fillStyle = pal.curbLight;
        ctx.fillRect(leftX, yTop - 1, fullW, curbH);

        if (biome === 'phnom_penh' || biome === 'pagoda') {
          var segW = 34;
          var segStart = Math.floor(leftX / segW) * segW;
          for (var sx = segStart; sx < leftX + fullW; sx += segW) {
            if (Math.abs(Math.floor(sx / segW)) % 2 === 0) {
              ctx.fillStyle = pal.vermilion;
              ctx.fillRect(sx, yTop - 1, segW, curbH);
            }
          }
        } else if (biome === 'highway') {
          ctx.fillStyle = 'rgba(199, 123, 85, 0.55)';
          ctx.fillRect(leftX, yTop - 1, fullW, curbH);
        }

        // Crisp espresso ink curb lip
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + curbH - 1, fullW, 2);
      }

      if (!isMultiBottom) {
        // Subtle bottom shoulder edge + shadow
        ctx.fillStyle = pal.asphaltEdge;
        ctx.fillRect(leftX, yTop + h - 5, fullW, 5);

        if (biome === 'phnom_penh' || biome === 'pagoda') {
          var bSegW = 34;
          var bStart = Math.floor(leftX / bSegW) * bSegW;
          for (var bx = bStart; bx < leftX + fullW; bx += bSegW) {
            ctx.fillStyle = Math.abs(Math.floor(bx / bSegW)) % 2 === 0 ? pal.vermilion : pal.curbLight;
            ctx.fillRect(bx, yTop + h - 3.5, bSegW, 3.5);
          }
        } else {
          ctx.fillStyle = 'rgba(234, 225, 206, 0.45)';
          ctx.fillRect(leftX, yTop + h - 4, fullW, 2.5);
        }
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + h - 1.5, fullW, 1.5);
      }

      // Fast lane / Blitz warning chevron strip
      var spd = Math.abs(row.speed || 0);
      var isBlitz = Boolean(row.isBlitzLane || row.blitz);
      if (isBlitz) {
        var bDir = row.direction || 1;
        var bPulse = 0.45 + 0.45 * Math.sin(animTime * 9 + rowIdx);
        // Subtle glowing shoulder danger tint along blitz lane edges
        ctx.fillStyle = 'rgba(201, 74, 56, ' + (0.12 + bPulse * 0.14).toFixed(2) + ')';
        ctx.fillRect(leftX, yTop + 1, fullW, 7);
        ctx.fillRect(leftX, yTop + h - 8, fullW, 7);

        // Bold scrolling amber-vermilion chevrons spanning playable corridor
        var bStep = 76;
        var bShift = ((animTime * 54 * bDir) % bStep + bStep) % bStep;
        var bStart = Math.floor(leftX / bStep) * bStep - bStep;
        var bArrowY = yTop + h * 0.5;
        ctx.fillStyle = 'rgba(255, 198, 72, ' + (0.28 + bPulse * 0.34).toFixed(2) + ')';
        for (var bax = bStart; bax < leftX + fullW + bStep; bax += bStep) {
          var acx = bax + bShift;
          ctx.beginPath();
          ctx.moveTo(acx - 7 * bDir, bArrowY - 11);
          ctx.lineTo(acx + 7 * bDir, bArrowY);
          ctx.lineTo(acx - 7 * bDir, bArrowY + 11);
          ctx.lineTo(acx - 1 * bDir, bArrowY);
          ctx.closePath();
          ctx.fill();
        }
      } else if (spd >= 2.8) {
        var dir = row.direction || 1;
        var pulse = 0.25 + 0.25 * Math.sin(animTime * 5 + rowIdx);
        ctx.fillStyle = spd >= 3.8
          ? 'rgba(228, 106, 82, ' + (0.28 + pulse * 0.5).toFixed(2) + ')'
          : 'rgba(230, 168, 46, ' + (0.22 + pulse * 0.4).toFixed(2) + ')';

        var edgeCol = dir > 0 ? 0.2 : cfg.COLS - 1.2;
        var arrowCenterX = colToWorldX(edgeCol);
        var arrowY = yTop + h * 0.5;
        var shift = ((animTime * 28 * dir) % 24);
        for (var k = -1; k <= 1; k++) {
          var ax = arrowCenterX + k * 22 + shift;
          ctx.beginPath();
          ctx.moveTo(ax - 5 * dir, arrowY - 8);
          ctx.lineTo(ax + 5 * dir, arrowY);
          ctx.lineTo(ax - 5 * dir, arrowY + 8);
          ctx.lineTo(ax - 1 * dir, arrowY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Subtle wet asphalt specular sheen during Cambodian monsoon rain
      var rainI = currentWeather && currentWeather.rainIntensity ? currentWeather.rainIntensity : 0;
      if (rainI > 0.2) {
        var sheenA = clamp((rainI - 0.2) * 0.24, 0, 0.2);
        ctx.fillStyle = 'rgba(176, 220, 240, ' + sheenA.toFixed(3) + ')';
        ctx.fillRect(leftX, yTop + 6, fullW, 5);
        ctx.fillStyle = 'rgba(120, 178, 210, ' + (sheenA * 0.7).toFixed(3) + ')';
        ctx.fillRect(leftX, yTop + h * 0.46, fullW, 8);
      }

      // Subtle dashed border markers separating playable lane from sidewalks (cols 0 and 10)
      var leftBorderX = colToWorldX(0.5);
      var rightBorderX = colToWorldX(cfg.COLS - 1.5);
      ctx.fillStyle = 'rgba(251, 244, 228, 0.14)';
      ctx.fillRect(leftBorderX - 1, yTop + 4, 2, h - 8);
      ctx.fillRect(rightBorderX - 1, yTop + 4, 2, h - 8);
    }

    function drawGrassLane(row, rowIdx, yTop, leftX, fullW, cfg, pal, prevRow, nextRow) {
      var h = cfg.TILE_H;
      var base = rowIdx % 2 === 0 ? pal.grass : pal.grassAlt;
      ctx.fillStyle = base;
      ctx.fillRect(leftX, yTop - 0.5, fullW, h + 1);

      // Subtle rice-paddy checkered furrow tone on countryside rows
      var halfCols = Math.floor(cfg.COLS * 0.5);
      var colStart = Math.floor(leftX / cfg.TILE_W) - 1;
      var colEnd = Math.ceil((leftX + fullW) / cfg.TILE_W) + 1;
      for (var c = colStart; c <= colEnd; c++) {
        var tx = c * cfg.TILE_W - cfg.TILE_W * 0.5;
        var gridCol = c + halfCols;
        if ((c + rowIdx) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 250, 210, 0.05)';
          ctx.fillRect(tx, yTop, cfg.TILE_W, h);
        }
        // Subtle darker outer border strip for columns 0 & 10 (and beyond)
        if (gridCol < cfg.PLAYABLE_MIN_COL || gridCol > cfg.PLAYABLE_MAX_COL) {
          ctx.fillStyle = 'rgba(45, 76, 36, 0.12)';
          ctx.fillRect(tx, yTop, cfg.TILE_W, h);
        }

        // Pixel grass tufts & occasional tiny wildflowers
        var h1 = hash2(rowIdx * 5.7, c * 3.1);
        var h2 = hash2(rowIdx * 2.9, c * 8.3);
        var tuftX = tx + 10 + h1 * (cfg.TILE_W - 22);
        var tuftY = yTop + 12 + h2 * (h - 22);

        if (h1 > 0.25) {
          ctx.fillStyle = pal.grassLight;
          ctx.fillRect(tuftX, tuftY, 3, 6);
          ctx.fillRect(tuftX + 4, tuftY - 2, 3, 8);
          ctx.fillRect(tuftX + 8, tuftY + 1, 3, 5);
          ctx.fillStyle = pal.grassDark;
          ctx.fillRect(tuftX, tuftY + 5, 11, 2);
        }

        if (h2 > 0.78) {
          var fx = tx + 14 + h2 * (cfg.TILE_W - 28);
          var fy = yTop + 14 + h1 * (h - 28);
          ctx.fillStyle = h1 > 0.5 ? '#FFF3B0' : '#F8BFD4';
          ctx.fillRect(fx, fy, 4, 4);
          ctx.fillStyle = '#E6A82E';
          ctx.fillRect(fx + 1, fy + 1, 2, 2);
        }
      }

      // Sunlit top highlight strip if transitioning from road or water
      if (nextRow && (nextRow.type === 'road' || nextRow.type === 'water')) {
        ctx.fillStyle = pal.grassLight;
        ctx.fillRect(leftX, yTop, fullW, 4);
      }

      // Crisp 2.5D lip bevel overlooking road/water below
      if (!prevRow || prevRow.type !== 'safe_grass') {
        ctx.fillStyle = pal.grassDark;
        ctx.fillRect(leftX, yTop + h - 5, fullW, 5);
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + h - 1.5, fullW, 1.5);
      }
    }

    function drawDirtLane(row, rowIdx, yTop, leftX, fullW, cfg, pal, prevRow, nextRow) {
      var h = cfg.TILE_H;
      ctx.fillStyle = rowIdx % 2 === 0 ? pal.laterite : '#BC714D';
      ctx.fillRect(leftX, yTop - 0.5, fullW, h + 1);

      // Soft dusty tire ruts across red laterite earth
      ctx.fillStyle = 'rgba(130, 68, 42, 0.17)';
      ctx.fillRect(leftX, yTop + h * 0.28, fullW, 7);
      ctx.fillRect(leftX, yTop + h * 0.65, fullW, 7);

      var halfColsD = Math.floor(cfg.COLS * 0.5);
      var colStart = Math.floor(leftX / cfg.TILE_W) - 1;
      var colEnd = Math.ceil((leftX + fullW) / cfg.TILE_W) + 1;
      for (var c = colStart; c <= colEnd; c++) {
        var tx = c * cfg.TILE_W - cfg.TILE_W * 0.5;
        var gridColD = c + halfColsD;
        if (gridColD < cfg.PLAYABLE_MIN_COL || gridColD > cfg.PLAYABLE_MAX_COL) {
          ctx.fillStyle = 'rgba(110, 56, 32, 0.12)';
          ctx.fillRect(tx, yTop, cfg.TILE_W, h);
        }
        var h1 = hash2(rowIdx * 4.3, c * 2.9);
        var h2 = hash2(rowIdx * 9.1, c * 4.7);

        // Warm sand patch
        if (h1 > 0.4) {
          ctx.fillStyle = 'rgba(235, 178, 128, 0.22)';
          ctx.fillRect(tx + h2 * 30, yTop + 10 + h1 * 20, 22, 10);
        }
        // Pebbles
        var px = tx + 8 + h2 * (cfg.TILE_W - 18);
        var py = yTop + 8 + h1 * (h - 16);
        ctx.fillStyle = pal.lateriteDark;
        ctx.fillRect(px, py, 5, 3);
        ctx.fillStyle = pal.lateriteLight;
        ctx.fillRect(px + 1, py - 1, 3, 2);

        if (h1 > 0.65) {
          ctx.fillStyle = pal.lateriteDark;
          ctx.fillRect(px + 18, py + (h2 > 0.5 ? 8 : -8), 4, 3);
        }
      }

      if (nextRow && nextRow.type !== 'safe_dirt') {
        ctx.fillStyle = pal.lateriteLight;
        ctx.fillRect(leftX, yTop, fullW, 3.5);
      }

      if (!prevRow || prevRow.type !== 'safe_dirt') {
        ctx.fillStyle = pal.lateriteDark;
        ctx.fillRect(leftX, yTop + h - 5, fullW, 5);
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + h - 1.5, fullW, 1.5);
      }
    }

    function drawPagodaLane(row, rowIdx, yTop, leftX, fullW, cfg, pal, prevRow, nextRow) {
      var h = cfg.TILE_H;
      ctx.fillStyle = rowIdx % 2 === 0 ? pal.sandstone : pal.sandstoneAlt;
      ctx.fillRect(leftX, yTop - 0.5, fullW, h + 1);

      var tileStep = cfg.TILE_W;
      var colStart = Math.floor(leftX / tileStep) - 1;
      var colEnd = Math.ceil((leftX + fullW) / tileStep) + 1;
      var stagger = (rowIdx % 2) * (tileStep * 0.5);

      // Subtle temple edge frame outside playable columns
      var halfColsP = Math.floor(cfg.COLS * 0.5);
      for (var c = colStart; c <= colEnd; c++) {
        var tx = c * tileStep - tileStep * 0.5 + stagger;
        var gridColP = c + halfColsP;
        if (gridColP < cfg.PLAYABLE_MIN_COL || gridColP > cfg.PLAYABLE_MAX_COL) {
          ctx.fillStyle = 'rgba(130, 102, 68, 0.10)';
          ctx.fillRect(c * tileStep - tileStep * 0.5, yTop, tileStep, h);
        }
        // Masonry tile border
        ctx.strokeStyle = 'rgba(130, 102, 68, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx, yTop + 1, tileStep, h - 2);

        // Cream sunlight highlight on top-left corner of stone slab
        ctx.fillStyle = 'rgba(255, 248, 232, 0.34)';
        ctx.fillRect(tx + 2, yTop + 2, tileStep - 4, 2.5);

        // Carved Angkor diamond motif in center of tile
        if (Math.abs(c + rowIdx) % 2 === 0) {
          var cx = tx + tileStep * 0.5;
          var cy = yTop + h * 0.5;
          ctx.fillStyle = 'rgba(168, 142, 103, 0.28)';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 8);
          ctx.lineTo(cx + 12, cy);
          ctx.lineTo(cx, cy + 8);
          ctx.lineTo(cx - 12, cy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Subtle golden temple border trim facing roads/water
      if (nextRow && nextRow.type !== 'safe_pagoda') {
        ctx.fillStyle = pal.gold;
        ctx.fillRect(leftX, yTop, fullW, 4);
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + 4, fullW, 1.5);
      }
      if (!prevRow || prevRow.type !== 'safe_pagoda') {
        ctx.fillStyle = pal.sandstoneDark;
        ctx.fillRect(leftX, yTop + h - 6, fullW, 6);
        ctx.fillStyle = pal.gold;
        ctx.fillRect(leftX, yTop + h - 6, fullW, 2);
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop + h - 1.5, fullW, 1.5);
      }
    }

    function drawWaterLane(row, rowIdx, yTop, leftX, fullW, cfg, pal, prevRow, nextRow) {
      var h = cfg.TILE_H;
      var dir = row.direction || 1;
      var waterSpd = Math.max(0.4, Math.abs(row.speed || 1.2));

      // Base canal blue-teal
      ctx.fillStyle = rowIdx % 2 === 0 ? pal.water : '#4893AE';
      ctx.fillRect(leftX, yTop - 0.5, fullW, h + 1);

      // Deep top bank shadow if land is directly above
      var hasBankTop = !nextRow || nextRow.type !== 'water';
      if (hasBankTop) {
        ctx.fillStyle = pal.waterDeep;
        ctx.fillRect(leftX, yTop, fullW, 9);
        // Stone retaining lip
        ctx.fillStyle = 'rgba(232, 248, 255, 0.38)';
        var foamOff = (animTime * 18 * dir) % 44;
        for (var fx = Math.floor(leftX / 44) * 44; fx < leftX + fullW; fx += 44) {
          ctx.fillRect(fx + foamOff, yTop + 8, 18, 2.5);
        }
        ctx.fillStyle = pal.ink;
        ctx.fillRect(leftX, yTop - 1, fullW, 2);
      }

      // Shimmering animated teal ripples drifting with current
      var rippleStep = 110;
      var drift = ((animTime * 22 * waterSpd * dir) % rippleStep + rippleStep) % rippleStep;
      var rxStart = Math.floor(leftX / rippleStep) * rippleStep - rippleStep;
      for (var rx = rxStart; rx < leftX + fullW + rippleStep; rx += rippleStep) {
        var idx = Math.round(rx / rippleStep);
        var ry = yTop + 14 + hash2(rowIdx * 3.7, idx) * (h - 24);
        var rw = 18 + hash2(rowIdx * 5.2, idx) * 20;
        ctx.fillStyle = 'rgba(182, 232, 245, 0.42)';
        ctx.fillRect(rx + drift, ry, rw, 3);
        ctx.fillStyle = 'rgba(58, 127, 155, 0.34)';
        ctx.fillRect(rx + drift + 4, ry + 3, rw * 0.7, 2);
      }

      // Subtle floating lotus blossoms & lily pads mostly near side borders (0 & 10)
      var decorCols = [0, 10];
      for (var d = 0; d < decorCols.length; d++) {
        var dc = decorCols[d];
        var seed = hash2(rowIdx * 11.3, dc);
        if (seed > 0.35) {
          var bob = Math.sin(animTime * 2.2 + rowIdx + d) * 2;
          var lx = colToWorldX(dc) + (seed - 0.6) * 24;
          var ly = yTop + h * 0.52 + bob;
          drawLotusAndPad(lx, ly, seed > 0.68, pal);
        }
      }

      // Bottom edge retaining lip if transitioning to land below
      if (!prevRow || prevRow.type !== 'water') {
        ctx.fillStyle = pal.waterDeep;
        ctx.fillRect(leftX, yTop + h - 4, fullW, 4);
      }
    }

    function drawLotusAndPad(x, y, withFlower, pal) {
      // Lily pad
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, 0, 0.28, Math.PI * 2 - 0.28);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.lilyPad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 7.2, 0, 0.28, Math.PI * 2 - 0.28);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      if (withFlower) {
        // Charming pink lotus blossom
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.ellipse(-2, -3, 8.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pal.lotusPink;
        ctx.beginPath();
        ctx.ellipse(-6, -3, 4.5, 3.2, -0.4, 0, Math.PI * 2);
        ctx.ellipse(2, -3, 4.5, 3.2, 0.4, 0, Math.PI * 2);
        ctx.ellipse(-2, -5.5, 4.2, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pal.lotusLight;
        ctx.beginPath();
        ctx.ellipse(-2, -4, 3.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pal.goldBright;
        ctx.fillRect(-3, -5, 2.5, 2.5);
      }
      ctx.restore();
    }

    // --- Raft / Sampan Renderer ---
    function drawRaft(raft, row, yCenter, cfg, pal, playerOnThis) {
      var widthTiles = raft.widthTiles || raft.width || 2.1;
      var w = widthTiles * cfg.TILE_W * 0.94;
      var h = cfg.TILE_H * 0.68;
      var xCenter = colToWorldX(raft.x);
      var dir = raft.dir || raft.direction || row.direction || 1;
      var bobPhase = typeof raft.bobPhase === 'number' ? raft.bobPhase : (row.index * 1.4 + raft.x * 0.7);
      var bob = Math.sin(animTime * 3.1 + bobPhase) * 1.6 + (playerOnThis ? 2.8 : 0);
      var x = xCenter - w * 0.5;
      var y = yCenter - h * 0.5 + bob;

      // Water wake ripples trailing behind the raft
      ctx.fillStyle = 'rgba(230, 249, 255, 0.36)';
      var wakeX = dir > 0 ? x - 16 : x + w + 2;
      var wakePulse = Math.sin(animTime * 7 + raft.x) * 3;
      ctx.fillRect(wakeX + wakePulse * 0.4, y + 6, 14, 3);
      ctx.fillRect(wakeX - dir * 7 + wakePulse * 0.3, y + h - 10, 12, 3);

      // Soft submerged water shadow
      ctx.fillStyle = 'rgba(24, 56, 70, 0.34)';
      roundRectPath(ctx, x - 1, y + 8, w + 2, h, 8);
      ctx.fill();

      var isSampan = raft.style ? (raft.style === 'sampan') : (widthTiles >= 2.4);

      if (isSampan) {
        // Wooden Cambodian sampan boat deck with warm side thickness
        ctx.fillStyle = pal.woodDark;
        roundRectPath(ctx, x, y + 5, w, h, 10);
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = pal.wood;
        roundRectPath(ctx, x, y, w, h - 2, 10);
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Inner warm planked deck
        ctx.fillStyle = '#C9965E';
        roundRectPath(ctx, x + 6, y + 5, w - 12, h - 12, 6);
        ctx.fill();

        // Plank seams
        ctx.fillStyle = pal.woodDark;
        for (var px = x + 22; px < x + w - 14; px += 18) {
          ctx.fillRect(px, y + 5, 2, h - 12);
        }
        // Subtle painted Khmer trim accent at bow/stern
        ctx.fillStyle = pal.vermilion;
        ctx.fillRect(x + 6, y + 9, 4, h - 20);
        ctx.fillRect(x + w - 10, y + 9, 4, h - 20);
      } else {
        // Lashed bamboo raft
        var poles = 4;
        var poleH = (h - 2) / poles;
        ctx.fillStyle = pal.bambooDark;
        roundRectPath(ctx, x, y + 5, w, h - 2, 6);
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        for (var p = 0; p < poles; p++) {
          var py = y + p * poleH;
          ctx.fillStyle = p % 2 === 0 ? pal.bamboo : '#C99B4E';
          roundRectPath(ctx, x + 1, py, w - 2, poleH + 0.5, 4);
          ctx.fill();
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Sunlit bamboo ridge highlight
          ctx.fillStyle = 'rgba(255, 245, 210, 0.36)';
          ctx.fillRect(x + 5, py + 2, w - 10, 2);

          // Bamboo nodes
          ctx.fillStyle = pal.bambooDark;
          for (var nx = x + 28; nx < x + w - 20; nx += 32) {
            ctx.fillRect(nx, py + 1, 2, poleH - 1.5);
          }
        }

        // Cross lashing cords
        ctx.fillStyle = pal.woodDark;
        var lash1 = x + w * 0.22;
        var lash2 = x + w * 0.78;
        ctx.fillRect(lash1, y - 1, 5, h + 1);
        ctx.fillRect(lash2, y - 1, 5, h + 1);
      }
    }

    // --- Shadow Helpers ---
    function drawEllipseShadow(x, y, rx, ry, alpha) {
      ctx.save();
      ctx.fillStyle = 'rgba(45, 34, 28, ' + clamp(alpha, 0, 0.55).toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(4, rx), Math.max(2.5, ry), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // --- Merit Coin Renderer ---
    function drawCoin(coin, yCenter, pal) {
      var x = colToWorldX(coin.col);
      var bobOff = typeof coin.bobOffset === 'number' ? coin.bobOffset : (coin.col * 0.9 + (coin.row || 0) * 0.5);
      var phase = animTime * 4.2 + bobOff;
      var bob = Math.sin(phase) * 4.5;
      var spin = Math.cos(phase * 0.9);
      var scaleX = 0.28 + Math.abs(spin) * 0.72;

      // Ground golden glow halo
      var glowAlpha = 0.22 + 0.12 * Math.sin(phase * 1.4);
      ctx.fillStyle = 'rgba(248, 212, 99, ' + glowAlpha.toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(x, yCenter + 2, 16, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Contact shadow
      drawEllipseShadow(x, yCenter + 3, 9 + bob * 0.35, 4.5, 0.24 - bob * 0.01);

      // Spinning coin disc
      ctx.save();
      ctx.translate(x, yCenter - 14 + bob);
      ctx.scale(scaleX, 1);

      // Thick edge coin side
      ctx.fillStyle = '#B87D16';
      ctx.beginPath();
      ctx.arc(0, 2, 11.5, 0, Math.PI * 2);
      ctx.fill();

      // Espresso outline + face
      ctx.fillStyle = pal.gold;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.6 / Math.max(0.55, scaleX);
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner bright rim & diamond motif
      ctx.fillStyle = pal.goldBright;
      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#C98A1A';
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();

      // Glint highlight
      ctx.fillStyle = '#FFF9DF';
      ctx.beginPath();
      ctx.arc(-3.2, -3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // --- Sprite Drawing Helper ---
    function computeSpriteDrawSize(sprite, specKey, cfg) {
      var spec = SPRITE_SIZE_SPEC[specKey] || SPRITE_SIZE_SPEC.player_default;
      var aspect = sprite.w / Math.max(1, sprite.h);
      var drawW, drawH;

      if (spec.targetW != null) {
        drawW = spec.targetW * cfg.TILE_W;
        drawH = drawW / aspect;
        if (spec.maxH != null && drawH > spec.maxH * cfg.TILE_H) {
          drawH = spec.maxH * cfg.TILE_H;
          drawW = drawH * aspect;
        }
      } else {
        drawH = (spec.targetH || 1.45) * cfg.TILE_H;
        drawW = drawH * aspect;
        if (spec.maxW != null && drawW > spec.maxW * cfg.TILE_W) {
          drawW = spec.maxW * cfg.TILE_W;
          drawH = drawW / aspect;
        }
      }
      return { w: drawW, h: drawH };
    }

    function drawSpriteImage(spriteKey, specKey, x, y, targetFacing, cfg, opts) {
      var sprite = sprites[spriteKey];
      if (!sprite || !sprite.img) return false;

      var size = computeSpriteDrawSize(sprite, specKey, cfg);
      var extraScaleX = (opts && opts.scaleX) || 1;
      var extraScaleY = (opts && opts.scaleY) || 1;
      var tilt = (opts && opts.tilt) || 0;
      var alpha = (opts && opts.alpha != null) ? opts.alpha : 1;
      var flip = targetFacing && sprite.facing && targetFacing !== sprite.facing;

      ctx.save();
      ctx.translate(x, y);
      if (alpha < 1) ctx.globalAlpha *= alpha;
      if (tilt) ctx.rotate(tilt);
      ctx.scale((flip ? -1 : 1) * extraScaleX, extraScaleY);

      var dx = -size.w * sprite.anchorX;
      var dy = -size.h * sprite.anchorY;
      ctx.drawImage(sprite.img, dx, dy, size.w, size.h);
      ctx.restore();
      return true;
    }

    // --- Crisp Voxel Fallback Art (when sprite missing/loading) ---
    function drawFallbackBox(x, y, w, h, d, topCol, leftCol, rightCol, outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = leftCol;
      ctx.fillRect(x - w * 0.5, y - h, w, h);
      ctx.strokeRect(x - w * 0.5, y - h, w, h);

      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y - h);
      ctx.lineTo(x - w * 0.5 + d * 0.5, y - h - d * 0.45);
      ctx.lineTo(x + w * 0.5 + d * 0.5, y - h - d * 0.45);
      ctx.lineTo(x + w * 0.5, y - h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = rightCol;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y - h);
      ctx.lineTo(x + w * 0.5 + d * 0.5, y - h - d * 0.45);
      ctx.lineTo(x + w * 0.5 + d * 0.5, y - d * 0.45);
      ctx.lineTo(x + w * 0.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    function drawFallbackEntity(typeKey, x, y, facing, cfg, pal) {
      ctx.save();
      ctx.translate(x, y);
      if (facing === 'right') ctx.scale(-1, 1);

      var ink = pal.ink;
      switch (typeKey) {
        case 'monk':
          drawFallbackBox(0, -6, 20, 26, 12, '#F7A942', '#E27A22', '#C25F14', ink);
          drawFallbackBox(0, -32, 16, 16, 10, '#F6CEAC', '#E4B188', '#C9966D', ink);
          ctx.fillStyle = '#332C28';
          ctx.beginPath();
          ctx.arc(-8, -19, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case 'stray_dog':
          drawFallbackBox(0, -5, 28, 15, 12, '#D8B27A', '#C2975D', '#A07640', ink);
          drawFallbackBox(-10, -18, 14, 13, 10, '#E4C28E', '#C99F64', '#A57B44', ink);
          break;
        case 'tuktuk':
          drawFallbackBox(0, -8, 62, 34, 24, '#F8C43A', '#E6A82E', '#C94A38', ink);
          drawFallbackBox(0, -40, 58, 10, 22, '#6A5B48', '#4E4133', '#3E3328', ink);
          break;
        case 'romork':
          drawFallbackBox(12, -8, 68, 30, 24, '#D9C89E', '#3D6FA8', '#C94A38', ink);
          drawFallbackBox(-32, -8, 28, 18, 12, '#4A4D57', '#2D221C', '#6A6E7A', ink);
          break;
        case 'camry':
          drawFallbackBox(0, -7, 88, 20, 26, '#E8D5A8', '#D6BF89', '#B9A16B', ink);
          drawFallbackBox(4, -25, 48, 14, 20, '#F0E1B9', '#A8C7D6', '#89AABB', ink);
          break;
        case 'truck':
          drawFallbackBox(-32, -9, 38, 36, 28, '#5CA4D6', '#3E84BA', '#2D6794', ink);
          drawFallbackBox(18, -11, 78, 36, 28, '#C9A46E', '#9A6C3D', '#794F28', ink);
          break;
        case 'honda_dream':
        case 'youngster_samurai':
        case 'steav':
          drawFallbackBox(0, -6, 46, 22, 12, '#4C4C52', '#2D221C', '#6A6A72', ink);
          if (typeKey === 'youngster_samurai' || typeKey === 'steav') {
            drawFallbackBox(2, -28, 16, 22, 10, '#C94A38', '#333640', '#1E2026', ink);
            drawFallbackBox(2, -46, 13, 12, 9, '#F4C6A0', '#E0A880', '#C48E68', ink);
          }
          break;
        case 'palm_trees':
        case 'palm_tree_tall':
        case 'palm_tree_short':
          var th = typeKey === 'palm_tree_short' ? 58 : 78;
          drawFallbackBox(0, 0, 12, th, 8, '#8E623A', '#6E4726', '#56351A', ink);
          ctx.fillStyle = '#4C8B3E';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, -th, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case 'spirit_house':
          drawFallbackBox(0, 0, 26, 30, 16, '#E6A82E', '#C98A1A', '#A66D12', ink);
          drawFallbackBox(0, -30, 36, 26, 20, '#F8D463', '#E6A82E', '#C94A38', ink);
          break;
        case 'km_stone':
          drawFallbackBox(0, 0, 28, 34, 14, '#FBF4E4', '#E8DFCC', '#D0C6B2', ink);
          drawFallbackBox(0, -32, 28, 12, 14, '#E46A52', '#C94A38', '#A53626', ink);
          break;
        case 'cafe_set':
          drawFallbackBox(0, -6, 34, 22, 20, '#4E94D4', '#3978B2', '#2B5F8F', ink);
          break;
        case 'food_cart':
          drawFallbackBox(0, -6, 48, 34, 22, '#D4E4EA', '#B4C4CA', '#94A4AA', ink);
          ctx.fillStyle = '#E6A82E';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(-8, -58, 22, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        default:
          drawFallbackBox(0, 0, 36, 24, 16, '#E46A52', '#C94A38', '#FBF4E4', ink);
          break;
      }
      ctx.restore();
    }

    // --- Headlight / Lantern Dusk Glow ---
    function drawDuskGlow(x, y, radius, r, g, b, alpha) {
      if (alpha <= 0.01) return;
      var grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
      grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- Prop Label Badge (km_stone) ---
    function drawMilestoneBadge(x, y, kmValue, pal) {
      var label = (typeof kmValue === 'number' ? (kmValue + ' km') : String(kmValue));
      ctx.save();
      ctx.font = '800 11.5px "Fredoka", "Trebuchet MS", system-ui, sans-serif';
      var tw = ctx.measureText(label).width;
      var bw = Math.max(40, tw + 12);
      var bh = 19;
      var bx = x - bw * 0.5;
      var by = y - 80;

      // Little crisp comic pill
      ctx.fillStyle = pal.ink;
      roundRectPath(ctx, bx + 2, by + 2, bw, bh, 5);
      ctx.fill();

      ctx.fillStyle = pal.cream;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      roundRectPath(ctx, bx, by, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      // Vermilion top strip
      ctx.fillStyle = pal.vermilion;
      ctx.fillRect(bx + 2, by + 2, bw - 4, 4);

      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, by + bh * 0.5 + 1.5);
      ctx.restore();
    }

    // --- Power-Up Pickup Renderer (shield, magnet, slowmo) ---
    function drawPowerup(pu, yCenter, pal) {
      var kind = pu.type || pu.kind || 'shield';
      var x = colToWorldX(pu.col);
      var phase = animTime * 3.8 + (pu.col || 0) * 1.1;
      var bob = Math.sin(phase) * 5.2;
      var pulse = 0.5 + 0.5 * Math.sin(phase * 1.6);

      var glowColor = kind === 'slowmo'
        ? 'rgba(92, 210, 232, ' + (0.26 + pulse * 0.16).toFixed(2) + ')'
        : kind === 'magnet'
          ? 'rgba(228, 106, 82, ' + (0.26 + pulse * 0.16).toFixed(2) + ')'
          : 'rgba(248, 212, 99, ' + (0.30 + pulse * 0.18).toFixed(2) + ')';

      // Ground halo ring + contact shadow
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.ellipse(x, yCenter + 2, 21 + pulse * 3, 11 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = kind === 'slowmo' ? '#7CE4F5' : kind === 'magnet' ? '#F27D65' : '#FFD15C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(x, yCenter + 2, 16 + pulse * 4, 8.5 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawEllipseShadow(x, yCenter + 3, 11, 5.2, 0.24);

      var iconSprite = sprites['powerup_' + kind];
      ctx.save();
      ctx.translate(x, yCenter - 19 + bob);
      var hoverScale = 1 + Math.sin(phase * 1.3) * 0.06;
      ctx.scale(hoverScale, hoverScale);

      // Soft radial aura behind icon
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      if (iconSprite && iconSprite.img) {
        ctx.drawImage(iconSprite.img, -20, -20, 40, 40);
      } else if (kind === 'shield') {
        // Golden Angkor Lotus Shield fallback
        ctx.fillStyle = pal.gold;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(13, -9);
        ctx.lineTo(11, 5);
        ctx.lineTo(0, 15);
        ctx.lineTo(-11, 5);
        ctx.lineTo(-13, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.lotusPink;
        ctx.beginPath();
        ctx.arc(0, -1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF9DF';
        ctx.beginPath();
        ctx.arc(-2, -3, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'magnet') {
        // Vermilion & Blue horseshoe magnet fallback
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(0, -1, 10.5, Math.PI, 0, true);
        ctx.stroke();

        ctx.lineWidth = 5;
        ctx.strokeStyle = pal.vermilion;
        ctx.beginPath();
        ctx.arc(0, -1, 10.5, Math.PI, Math.PI * 0.5, true);
        ctx.stroke();
        ctx.strokeStyle = '#3E7CA6';
        ctx.beginPath();
        ctx.arc(0, -1, 10.5, Math.PI * 0.5, 0, true);
        ctx.stroke();

        ctx.fillStyle = pal.cream;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-13, -7, 6, 7);
        ctx.strokeRect(-13, -7, 6, 7);
        ctx.fillRect(7, -7, 6, 7);
        ctx.strokeRect(7, -7, 6, 7);
      } else {
        // Golden Temple Bell Slow-Mo fallback
        ctx.fillStyle = pal.gold;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-11, 8);
        ctx.quadraticCurveTo(-10, -11, 0, -12);
        ctx.quadraticCurveTo(10, -11, 11, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#6CE1F2';
        ctx.beginPath();
        ctx.arc(0, 10, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // --- Active Player Power-Up & Fever Auras ---
    // Pass layer='under' for ground rings (fever, magnet, slowmo) or 'over' for the translucent shield bubble.
    function drawPlayerAuras(x, groundY, bodyY, state, pl, pal, phase, layer) {
      if (pl && pl.dead) return;
      var drawUnder = !layer || layer === 'under';
      var drawOver = !layer || layer === 'over';
      var shieldOn = Boolean(state.shieldActive || (pl && pl.shieldActive));
      var magnetRatio = clamp(state.magnetRatio || 0, 0, 1);
      var slowmoRatio = clamp(state.slowmoRatio || 0, 0, 1);
      var feverOn = Boolean(state.fever || (state.combo || 0) >= 5);

      if (drawUnder && feverOn) {
        var fp = 0.5 + 0.5 * Math.sin(animTime * 11);
        ctx.save();
        ctx.fillStyle = 'rgba(255, 196, 56, ' + (0.20 + fp * 0.14).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(x, groundY + 1, 34 + fp * 8, 16 + fp * 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(228, 106, 82, ' + (0.55 + fp * 0.35).toFixed(2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, groundY + 1, 29 + fp * 6, 13 + fp * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (drawUnder && magnetRatio > 0) {
        ctx.save();
        for (var mw = 0; mw < 2; mw++) {
          var mt = ((animTime * 1.6 + mw * 0.5) % 1);
          ctx.globalAlpha = (1 - mt) * 0.55 * (0.4 + magnetRatio * 0.6);
          ctx.strokeStyle = '#FFD15C';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(x, groundY + 2, 18 + mt * 48, 9 + mt * 24, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (drawUnder && slowmoRatio > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(108, 225, 242, ' + (0.45 + 0.25 * Math.sin(animTime * 6)).toFixed(2) + ')';
        ctx.lineWidth = 2.6;
        if (typeof ctx.setLineDash === 'function') {
          ctx.setLineDash([8, 6]);
        }
        ctx.beginPath();
        ctx.ellipse(x, groundY + 2, 31, 15, animTime * 0.8 * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        if (typeof ctx.setLineDash === 'function') {
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      if (drawOver && shieldOn) {
        var sp = 0.5 + 0.5 * Math.sin(animTime * 5.2);
        var bY = (bodyY != null ? bodyY : groundY) - 34;
        ctx.save();
        // Soft golden lotus bubble wrapping cleanly over the player
        ctx.fillStyle = 'rgba(255, 226, 128, ' + (0.14 + sp * 0.08).toFixed(2) + ')';
        ctx.strokeStyle = 'rgba(255, 214, 92, ' + (0.76 + sp * 0.22).toFixed(2) + ')';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(x, bY, 34, 42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glossy top-left rim highlight arc
        ctx.strokeStyle = 'rgba(255, 250, 232, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x - 10, bY - 12, 16, Math.PI * 1.05, Math.PI * 1.55);
        ctx.stroke();

        // 4 orbiting mini lotus petals
        for (var lp = 0; lp < 4; lp++) {
          var ang = animTime * 2.8 + (lp * Math.PI * 2) / 4;
          var pxOrb = x + Math.cos(ang) * 35;
          var pyOrb = bY + Math.sin(ang) * 14;
          ctx.fillStyle = lp % 2 === 0 ? pal.lotusLight : pal.goldBright;
          ctx.beginPath();
          ctx.ellipse(pxOrb, pyOrb, 5, 3, ang, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      void phase;
    }

    // --- Pick Prop Sprite Key (alternates palm_tree_tall / palm_tree_short) ---
    function resolvePropSpriteKey(prop, rowIdx) {
      var type = prop.spriteKey || prop.type || 'barrier_cone';
      if (type === 'palm_trees') {
        var hasTall = hasSprite('palm_tree_tall');
        var hasShort = hasSprite('palm_tree_short');
        if (hasTall && hasShort) {
          var r = hash2(rowIdx * 3.3, (prop.col || 0) * 7.1);
          if (hasSprite('palm_trees') && r > 0.72) return 'palm_trees';
          if (typeof prop.variant === 'number') {
            return prop.variant % 2 === 0 ? 'palm_tree_tall' : 'palm_tree_short';
          }
          return r > 0.36 ? 'palm_tree_tall' : 'palm_tree_short';
        }
      }
      if (type === 'barrier_cone') {
        if (!hasSprite('barrier_cone')) {
          if (hasSprite('barrier')) return 'barrier';
          if (hasSprite('cone')) return 'cone';
        }
      }
      return type;
    }

    // --- Main Frame Render ---
    function render(state, dtInput) {
      var cfg = getCfg();
      var pal = getPalette();

      var now = (state && typeof state.time === 'number') ? state.time : (performance.now() * 0.001);
      var dt = typeof dtInput === 'number'
        ? clamp(dtInput, 0, 0.08)
        : clamp(now - (lastTime || now), 0, 0.08);
      lastTime = now;
      animTime += dt;

      if (!state) return;

      // Consume queued VFX events & step active particles
      consumeVfxQueue(state);
      updateEffects(dt);

      var cameraRow = typeof state.cameraRow === 'number' ? state.cameraRow : 0;

      // Step worldFx dynamic weather / lanterns / rain / egrets
      var fx = getWorldFx();
      if (fx) {
        if (lastMode && state.mode !== lastMode && (state.mode === 'playing' || state.mode === 'title') && (state.runTime || 0) < 0.05) {
          if (typeof fx.reset === 'function') fx.reset();
        } else if ((state.runTime || 0) < lastRunTime - 0.5) {
          if (typeof fx.reset === 'function') fx.reset();
        }
        if (typeof fx.update === 'function') {
          fx.update(dt, state);
        }
      }
      lastMode = state.mode;
      lastRunTime = state.runTime || 0;

      var fallbackAtmos = computeAtmosphere(cameraRow);
      var weather = (fx && typeof fx.getWeather === 'function') ? fx.getWeather(cameraRow, animTime) : null;
      if (weather && typeof weather === 'object') {
        currentWeather = weather;
      } else {
        currentWeather = {
          id: fallbackAtmos.dusk > 0.5 ? 'lantern_night' : fallbackAtmos.warm > 0.5 ? 'golden_hour' : 'clear_morning',
          label: fallbackAtmos.dusk > 0.5 ? 'Dusk' : fallbackAtmos.warm > 0.5 ? 'Golden Hour' : 'Morning',
          rainIntensity: 0,
          duskFactor: fallbackAtmos.dusk,
          lanternAlpha: fallbackAtmos.dusk > 0.4 ? fallbackAtmos.dusk * 0.7 : 0,
          festivalAlpha: 0,
          lightningAlpha: 0,
          tintR: fallbackAtmos.r,
          tintG: fallbackAtmos.g,
          tintB: fallbackAtmos.b,
          tintA: fallbackAtmos.a
        };
      }

      var atmos = {
        r: currentWeather.tintR != null ? currentWeather.tintR : fallbackAtmos.r,
        g: currentWeather.tintG != null ? currentWeather.tintG : fallbackAtmos.g,
        b: currentWeather.tintB != null ? currentWeather.tintB : fallbackAtmos.b,
        a: currentWeather.tintA != null ? currentWeather.tintA : fallbackAtmos.a,
        dusk: currentWeather.duskFactor != null ? currentWeather.duskFactor : fallbackAtmos.dusk,
        warm: fallbackAtmos.warm
      };

      // Camera zoom punch from SS.juice (clamped gently so playfield stays readable)
      var juice = getJuice();
      var zoomPunch = juice ? clamp(juice.getZoom() || 1, 0.94, 1.12) : 1;
      var effScale = scale * zoomPunch;
      lastEffScale = effScale;

      var player = state.player || null;
      var playerRow = player ? (player.visualRow != null ? player.visualRow : player.row) : -99;
      var playerCol = player ? (player.visualCol != null ? player.visualCol : player.col) : 5;
      var playerOnRaftObj = player && player.onRaft ? player.onRaft : null;

      // Smooth horizontal camera pan (zero change on wide desktop where all 11 columns fit!)
      var centerCol = (cfg.COLS - 1) * 0.5;
      var halfVisCols = (viewW * 0.5) / (effScale * cfg.TILE_W);
      var targetCamCol = centerCol;
      if (halfVisCols < centerCol + 0.5) {
        var minCamCol = Math.max(0, halfVisCols - 0.5);
        var maxCamCol = Math.min(cfg.COLS - 1, cfg.COLS - 0.5 - halfVisCols);
        if (minCamCol > maxCamCol) {
          targetCamCol = centerCol;
        } else if (state.mode === 'title') {
          targetCamCol = clamp(centerCol, minCamCol, maxCamCol);
        } else {
          targetCamCol = clamp(playerCol, minCamCol, maxCamCol);
        }
      }
      if (Math.abs(targetCamCol - camCol) > 4.5 || dt <= 0) {
        camCol = targetCamCol;
      } else {
        camCol += (targetCamCol - camCol) * (1 - Math.exp(-10 * dt));
      }
      var camWorldX = colToWorldX(camCol);
      var camOffsetX = -camWorldX;

      // Compute visible world range covering 100% of canvas height & width (centered on camCol!)
      var halfVisWorldW = (viewW * 0.5) / effScale + cfg.TILE_W * 2.5;
      var leftWorldX = camWorldX - halfVisWorldW;
      var fullWorldW = halfVisWorldW * 2;

      var topWorldY = -originY / effScale - cfg.TILE_H * 2.5;
      var botWorldY = (viewH - originY) / effScale + cfg.TILE_H * 2.5;
      var minVisRow = Math.max(0, Math.floor(cameraRow - botWorldY / cfg.TILE_H) - 1);
      var maxVisRow = Math.ceil(cameraRow - topWorldY / cfg.TILE_H) + 3;

      // Screen shake (external + internal crash kick + directional SS.juice shake)
      var shakePower = Math.max(state.shake || 0, internalShake);
      var shakeX = 0;
      var shakeY = 0;
      if (shakePower > 0.002) {
        var mag = Math.min(18, shakePower * 16);
        shakeX = (Math.random() - 0.5) * 2 * mag;
        shakeY = (Math.random() - 0.5) * 2 * mag;
      }
      if (juice && typeof juice.getShakeOffset === 'function') {
        var jShake = juice.getShakeOffset();
        if (jShake) {
          shakeX += jShake.x || 0;
          shakeY += jShake.y || 0;
        }
      }

      // Build shared view object for worldFx
      var fxView = {
        width: viewW,
        height: viewH,
        leftX: leftWorldX,
        rightX: leftWorldX + fullWorldW,
        fullW: fullWorldW,
        topY: topWorldY,
        botY: botWorldY,
        scale: effScale,
        originX: originX,
        originY: originY,
        cameraRow: cameraRow,
        camCol: camCol,
        minRow: minVisRow,
        maxRow: maxVisRow,
        minVisRow: minVisRow,
        maxVisRow: maxVisRow,
        cols: cfg.COLS,
        tileW: cfg.TILE_W,
        tileH: cfg.TILE_H,
        time: animTime,
        weather: currentWeather,
        colToWorldX: colToWorldX,
        rowToWorldY: function (rowIndex) { return rowToWorldY(rowIndex, cameraRow); }
      };

      // Reset transform & paint base warm background (for row < 0 edge if visible)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = pal.grassDark;
      ctx.fillRect(0, 0, viewW, viewH);

      // Enter camera world transform with smooth zoom punch & horizontal camera follow
      ctx.save();
      ctx.translate(originX + shakeX, originY + shakeY);
      ctx.scale(effScale, effScale);
      ctx.translate(camOffsetX, 0);

      // Ensure crisp smooth sub-pixel rendering for gliding vehicles & player
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      var vAnim = SS.vehicleAnim && typeof SS.vehicleAnim.drawVehicle === 'function' ? SS.vehicleAnim : null;
      var animEmitParticle = function (p) {
        if (!p || state.mode === 'paused' || particles.length > 160) return;
        var pRow = typeof p.row === 'number' ? p.row : cameraRow;
        var pCol = typeof p.col === 'number' ? p.col : (cfg.COLS * 0.5);
        var pZ = 0.08;
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          pCol = p.x / cfg.TILE_W + cfg.COLS * 0.5 - 0.5;
          pZ = clamp((rowToWorldY(pRow, cameraRow) + 13 - p.y) / cfg.TILE_H, 0.02, 1.4);
        }
        var pDir = typeof p.dir === 'number' ? p.dir : -1;
        var isExhaust = p.kind === 'exhaust';
        var isSpray = p.kind === 'spray';
        particles.push({
          kind: (isExhaust || isSpray) ? 'puff' : (p.kind || 'puff'),
          row: pRow + (isExhaust ? 0.02 : isSpray ? 0.01 : 0.05),
          col: pCol,
          z: isSpray ? Math.min(pZ, 0.14) : pZ,
          vr: typeof p.vy === 'number' ? (-p.vy / cfg.TILE_H) * 0.12 : 0,
          vc: typeof p.vx === 'number' ? (p.vx / cfg.TILE_W) * 0.85 : (-pDir * (isSpray ? 0.65 : 0.45)),
          vz: isSpray ? (0.48 + Math.random() * 0.34) : isExhaust ? (0.52 + Math.random() * 0.25) : (0.35 + Math.random() * 0.35),
          gravity: isSpray ? 2.4 : isExhaust ? -0.15 : 1.1,
          r: p.r || (isSpray ? 3.2 : isExhaust ? 4.5 : 4.0),
          color: p.color || (isSpray ? 'rgba(196, 232, 248, 0.72)' : isExhaust ? 'rgba(232, 224, 210, 0.72)' : '#EBD8B5'),
          outline: false,
          life: 0,
          maxLife: p.life || (isSpray ? 0.30 : isExhaust ? 0.46 : 0.36)
        });
      };

      // Spawn subtle ambient wheel dust behind moving vehicles (skip when vehicleAnim emits exhaust puffs)
      ambientDustTimer += dt;
      var emitWheelDust = !vAnim && ambientDustTimer >= 0.095;
      if (ambientDustTimer >= 0.095) ambientDustTimer = 0;

      // 1. Draw all ground lanes back-to-front (highest row index to lowest)
      for (var r = maxVisRow; r >= minVisRow; r--) {
        var row = resolveRow(state, r);
        if (!row) {
          // Safe green backdrop if rows before/after haven't generated yet
          var fallYTop = rowToWorldY(r, cameraRow) - cfg.TILE_H * 0.5;
          ctx.fillStyle = r % 2 === 0 ? pal.grass : pal.grassAlt;
          ctx.fillRect(leftWorldX, fallYTop - 0.5, fullWorldW, cfg.TILE_H + 1);
          continue;
        }
        var prevRow = resolveRow(state, r - 1);
        var nextRow = resolveRow(state, r + 1);
        var yTop = rowToWorldY(r, cameraRow) - cfg.TILE_H * 0.5;

        switch (row.type) {
          case 'road':
            drawRoadLane(row, r, yTop, leftWorldX, fullWorldW, cfg, pal, prevRow, nextRow);
            break;
          case 'safe_dirt':
            drawDirtLane(row, r, yTop, leftWorldX, fullWorldW, cfg, pal, prevRow, nextRow);
            break;
          case 'safe_pagoda':
            drawPagodaLane(row, r, yTop, leftWorldX, fullWorldW, cfg, pal, prevRow, nextRow);
            break;
          case 'water':
            drawWaterLane(row, r, yTop, leftWorldX, fullWorldW, cfg, pal, prevRow, nextRow);
            break;
          default:
            drawGrassLane(row, r, yTop, leftWorldX, fullWorldW, cfg, pal, prevRow, nextRow);
            break;
        }
      }

      // 1b. World FX ground-level layer (monsoon puddles, ripples, gliding egret shadows)
      if (fx && typeof fx.drawUnder === 'function') {
        fx.drawUnder(ctx, fxView, state);
      }

      // 2. Draw floor decals: rafts, water ripple rings, ground contact shadows, coins & power-ups
      drawListPool.length = 0;

      for (var r2 = maxVisRow; r2 >= minVisRow; r2--) {
        var row2 = resolveRow(state, r2);
        if (!row2) continue;
        var yCenter = rowToWorldY(r2, cameraRow);

        // Rafts (flat beneath standing characters)
        if (row2.type === 'water' && Array.isArray(row2.rafts)) {
          for (var rf = 0; rf < row2.rafts.length; rf++) {
            var raft = row2.rafts[rf];
            if (!raft) continue;
            var onThis = Boolean(
              player && (
                (player.ridingRaftId != null && raft.id === player.ridingRaftId) ||
                (playerOnRaftObj === raft) ||
                (Math.round(playerRow) === r2 && player.onRaft === true && Math.abs(playerCol - raft.x) <= (raft.widthTiles || raft.width || 2) * 0.55)
              )
            );
            drawRaft(raft, row2, yCenter, cfg, pal, onThis);
          }
        }

        // Standing props collected for Y-sorted pass + contact shadow now
        if (Array.isArray(row2.props)) {
          for (var p = 0; p < row2.props.length; p++) {
            var prop = row2.props[p];
            if (!prop) continue;
            var px = colToWorldX(prop.col);
            var py = yCenter + 12;
            var pKey = resolvePropSpriteKey(prop, r2);
            var shRx = pKey === 'km_stone' ? 18 : pKey === 'palm_trees' ? 38 : pKey === 'food_cart' ? 38 : 28;
            var shRy = pKey === 'km_stone' ? 8 : 13;
            drawEllipseShadow(px, py + 2, shRx, shRy, 0.25);

            drawListPool.push({
              kind: 'prop',
              sortY: py,
              x: px,
              y: py,
              spriteKey: pKey,
              prop: prop,
              row: row2
            });
          }
        }

        // Vehicles collected for Y-sorted pass + grounded wheel-contact shadows now
        if (Array.isArray(row2.vehicles)) {
          for (var v = 0; v < row2.vehicles.length; v++) {
            var veh = row2.vehicles[v];
            if (!veh) continue;
            var vKey = veh.spriteKey || veh.typeKey || veh.type || 'tuktuk';
            var vx = colToWorldX(veh.x);
            var vy = yCenter + 12;
            var vDir = (veh.dir || veh.direction || row2.direction || -1) >= 0 ? 1 : -1;
            var vFacing = vDir > 0 ? 'right' : 'left';
            var shW = vKey === 'truck' ? 76 : vKey === 'romork' ? 72 : vKey === 'camry' ? 60 : vKey === 'tuktuk' ? 46 : 36;
            var vSp = sprites[vKey];
            var vRig = (vAnim && typeof vAnim.getRig === 'function') ? vAnim.getRig(vKey) : null;

            if (vSp && vSp.img && vRig && Array.isArray(vRig.wheels) && vRig.wheels.length > 0) {
              var vSz = computeSpriteDrawSize(vSp, vKey, cfg);
              var vAx = typeof vSp.anchorX === 'number' ? vSp.anchorX : 0.5;
              var vAy = typeof vSp.anchorY === 'number' ? vSp.anchorY : 0.9;
              var vFlip = (vFacing !== (vSp.facing || 'left')) ? -1 : 1;
              var vLx = -vSz.w * vAx;
              var vLy = -vSz.h * vAy;

              // Diagonal under-chassis soft shadow connecting front & rear tire contact points
              var tcList = (Array.isArray(vRig.tireContacts) && vRig.tireContacts.length >= vRig.wheels.length)
                ? vRig.tireContacts
                : null;
              var w0 = vRig.wheels[0];
              var wN = vRig.wheels[vRig.wheels.length - 1];
              var x0 = vx + (vLx + (tcList ? tcList[0].x : w0.cx) * vSz.w) * vFlip;
              var y0 = vy + vLy + (tcList ? tcList[0].y : (w0.cy + w0.ry * 0.72)) * vSz.h;
              var lastTcIdx = vRig.wheels.length - 1;
              var xN = vx + (vLx + (tcList ? tcList[lastTcIdx].x : wN.cx) * vSz.w) * vFlip;
              var yN = vy + vLy + (tcList ? tcList[lastTcIdx].y : (wN.cy + wN.ry * 0.72)) * vSz.h;

              ctx.save();
              ctx.strokeStyle = 'rgba(45, 34, 28, 0.24)';
              ctx.lineCap = 'round';
              ctx.lineWidth = Math.max(10, vSz.h * 0.14);
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(xN, yN);
              ctx.stroke();
              ctx.restore();

              // Crisp dark contact oval flush right beneath each tire's exact contact pixel
              for (var wi = 0; wi < vRig.wheels.length; wi++) {
                var wh = vRig.wheels[wi];
                var tc = tcList ? tcList[wi] : null;
                var wxPos = vx + (vLx + (tc ? tc.x : wh.cx) * vSz.w) * vFlip;
                var wyPos = vy + vLy + (tc ? tc.y : (wh.cy + wh.ry * 0.80)) * vSz.h;
                drawEllipseShadow(wxPos, wyPos, Math.max(7, wh.rx * vSz.w * 1.15), Math.max(3.2, wh.ry * vSz.h * 0.34), 0.38);
              }
            } else {
              drawEllipseShadow(vx, vy - 1, shW * 0.85, 11, 0.26);
            }

            // Subtle dusk headlight beam on the ground ahead of moving vehicles (vehicleAnim draws calibrated cones!)
            if (!vAnim && atmos.dusk > 0.16) {
              drawDuskGlow(vx + vDir * (shW + 22), vy - 8, 54, 255, 224, 150, atmos.dusk * 0.24);
            }

            // Subtle dusty wheel puff behind moving vehicles
            if (emitWheelDust && vx > leftWorldX + 40 && vx < leftWorldX + fullWorldW - 40) {
              if (Math.random() < 0.26 && state.mode !== 'paused') {
                spawnDust(
                  r2 + 0.08,
                  veh.x - vDir * (vKey === 'truck' ? 1.05 : vKey === 'romork' ? 0.95 : 0.55),
                  row2.biome === 'highway' ? '#DCA885' : '#DDD6C8',
                  1,
                  0.45,
                  0.04
                );
              }
            }

            drawListPool.push({
              kind: 'vehicle',
              sortY: vy,
              x: vx,
              y: vy,
              spriteKey: vKey,
              facing: vFacing,
              dir: vDir,
              veh: veh,
              row: row2
            });
          }
        }

        // Golden merit coins (rendered on floor/gentle bob before standing actors)
        if (Array.isArray(row2.coins)) {
          for (var c = 0; c < row2.coins.length; c++) {
            var coin = row2.coins[c];
            if (!coin || coin.collected) continue;
            drawCoin(coin, yCenter + 4, pal);
          }
        }

        // Power-up pickups (shield, magnet, slowmo)
        var rowPowerups = row2.powerups || (row2.powerUp ? [row2.powerUp] : row2.pickup ? [row2.pickup] : null);
        if (Array.isArray(rowPowerups)) {
          for (var pui = 0; pui < rowPowerups.length; pui++) {
            var pu = rowPowerups[pui];
            if (!pu || pu.collected) continue;
            drawPowerup(pu, yCenter + 4, pal);
          }
        }
      }

      // Draw expanding splash/coin/crash rings on the ground plane
      for (var ri = 0; ri < rings.length; ri++) {
        var rg = rings[ri];
        var rt = rg.life / rg.maxLife;
        var rxPos = colToWorldX(rg.col);
        var ryPos = rowToWorldY(rg.row, cameraRow) + 6;
        var rad = lerp(rg.r, rg.maxR, 1 - (1 - rt) * (1 - rt));
        ctx.save();
        ctx.globalAlpha = 1 - rt;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = lerp(4, 1.2, rt);
        ctx.beginPath();
        ctx.ellipse(rxPos, ryPos, rad, rad * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Add player shadow & push player into depth-sorted draw list
      if (player) {
        var pX = colToWorldX(playerCol);
        var pGroundY = rowToWorldY(playerRow, cameraRow) + 12;
        var pZ = (player.z || 0) * cfg.TILE_H;
        var pShadowScale = clamp(1 - (player.z || 0) * 0.65, 0.45, 1.0);
        if (!(player.dead && player.deathReason === 'water')) {
          drawEllipseShadow(pX, pGroundY + 2, 22 * pShadowScale, 9.5 * pShadowScale, 0.30 * pShadowScale);
        }

        drawListPool.push({
          kind: 'player',
          sortY: pGroundY + 0.5,
          x: pX,
          y: pGroundY - pZ,
          player: player
        });
      }

      // 3. Painter's algorithm Y-sort across ALL standing objects (props, vehicles, player)
      drawListPool.sort(function (a, b) {
        return a.sortY - b.sortY;
      });

      for (var di = 0; di < drawListPool.length; di++) {
        var item = drawListPool[di];

        if (item.kind === 'prop') {
          var pSpriteKey = item.spriteKey;
          var pFacing = item.prop.facing || 'left';
          var drewProp = drawSpriteImage(pSpriteKey, pSpriteKey, item.x, item.y, pFacing, cfg);
          if (!drewProp) {
            drawFallbackEntity(pSpriteKey, item.x, item.y, pFacing, cfg, pal);
          }

          // Warm golden lantern shimmer on spirit houses during dusk
          if (pSpriteKey === 'spirit_house' && atmos.dusk > 0.14) {
            var flicker = 0.85 + 0.15 * Math.sin(animTime * 9 + item.x);
            drawDuskGlow(item.x, item.y - 46, 52, 255, 198, 92, atmos.dusk * 0.38 * flicker);
          }

          // WorldFX prop atmospheric accents (incense wisps, food cart steam, palm pollen)
          if (fx && typeof fx.drawPropFx === 'function') {
            fx.drawPropFx(ctx, pSpriteKey, item.x, item.y, animTime, atmos.dusk);
          }

          // Milestone golden halo glow around kilometer stones (> 0 km)
          if (pSpriteKey === 'km_stone' && item.row && item.row.milestoneKm != null && item.row.milestoneKm > 0) {
            var mGlow = 0.18 + 0.10 * Math.sin(animTime * 3.2 + item.row.index);
            drawDuskGlow(item.x, item.y - 34, 44, 255, 212, 92, mGlow);
          }

          // Crisp milestone sign text right above roadside km_stone
          if (pSpriteKey === 'km_stone' && item.row && item.row.milestoneKm != null) {
            drawMilestoneBadge(item.x, item.y, item.row.milestoneKm, pal);
          } else if (item.prop.milestoneKm != null) {
            drawMilestoneBadge(item.x, item.y, item.prop.milestoneKm, pal);
          }
        } else if (item.kind === 'vehicle') {
          var vehKey = item.spriteKey;
          var vehSprite = sprites[vehKey];
          var drewVeh = false;

          if (vAnim && vehSprite && vehSprite.img) {
            var vehSize = computeSpriteDrawSize(vehSprite, vehKey, cfg);
            drewVeh = vAnim.drawVehicle(ctx, {
              veh: item.veh,
              sprite: vehSprite,
              drawX: item.x,
              drawY: item.y,
              drawW: vehSize.w,
              drawH: vehSize.h,
              time: animTime,
              duskFactor: atmos.dusk,
              rainIntensity: currentWeather.rainIntensity || 0,
              fever: Boolean(state.fever || (state.combo || 0) >= 5),
              slowmo: (state.slowmoRatio || 0) > 0,
              isMoving: state.mode !== 'paused',
              emitParticle: animEmitParticle
            });
          } else {
            drewVeh = drawSpriteImage(vehKey, vehKey, item.x, item.y, item.facing, cfg);
          }

          if (!drewVeh) {
            drawFallbackEntity(vehKey, item.x, item.y, item.facing, cfg, pal);
          }
        } else if (item.kind === 'player') {
          var pl = item.player;
          var plSpriteKey = pl.spriteKey || (pl.charId === 'steav' ? 'youngster_samurai' : pl.charId) || 'monk';
          var plSpecKey = 'player_' + (pl.charId || plSpriteKey);
          if (!SPRITE_SIZE_SPEC[plSpecKey]) {
            plSpecKey = 'player_' + plSpriteKey;
          }
          if (!SPRITE_SIZE_SPEC[plSpecKey]) plSpecKey = 'player_default';

          var hopP = pl.hopProgress || 0;
          var isHopping = hopP > 0.001 && hopP < 0.999;
          var idleBob = (!isHopping && !pl.dead) ? Math.sin(animTime * 4.4) * 2.1 : 0;

          var sx = 1;
          var sy = 1;
          var tilt = 0;
          var alpha = 1;
          var plOffsetY = idleBob;

          if (vAnim && typeof vAnim.getPlayerTransform === 'function') {
            var pxf = vAnim.getPlayerTransform(pl, animTime);
            if (pxf) {
              if (typeof pxf.scaleX === 'number') sx = pxf.scaleX;
              if (typeof pxf.scaleY === 'number') sy = pxf.scaleY;
              if (typeof pxf.tiltRad === 'number') tilt = pxf.tiltRad;
              if (typeof pxf.bobY === 'number') plOffsetY = pxf.bobY;
            }
          } else if (pl.squash != null && Math.abs(pl.squash - 1) > 0.002) {
            // Engine squash is a vertical scale multiplier around neutral 1.0 (e.g. 1.2 stretch, 0.78 squish)
            sy = clamp(pl.squash, 0.55, 1.45);
            sx = clamp(1 / Math.sqrt(sy), 0.74, 1.36);
            if (isHopping) {
              tilt = (pl.facing === 'right' ? 0.08 : -0.08) * Math.sin(hopP * Math.PI);
            }
          } else if (isHopping) {
            var stretch = Math.sin(hopP * Math.PI);
            sy = 1 + stretch * 0.12;
            sx = 1 - stretch * 0.08;
            tilt = (pl.facing === 'right' ? 0.08 : -0.08) * Math.sin(hopP * Math.PI);
          }

          if (pl.dead) {
            if (pl.deathReason === 'water') {
              sy = 0.62;
              sx = 1.06;
              alpha = 0.72;
              plOffsetY = 12;
            } else {
              // Comedic Crossy Road splat!
              sy = 0.34;
              sx = 1.36;
              plOffsetY = 4;
            }
          }

          var plFacing = pl.facing || 'left';
          var plSprite = sprites[plSpriteKey];
          var plSize = (plSprite && plSprite.img) ? computeSpriteDrawSize(plSprite, plSpecKey, cfg) : { w: cfg.TILE_W * 1.1, h: cfg.TILE_H * 1.5 };

          // Active player ground auras (Fever flame, Magnet waves, Slow-Mo ring) drawn beneath sprite
          drawPlayerAuras(item.x, item.y + pZ, item.y + plOffsetY, state, pl, pal, animTime, 'under');

          var drewPl = drawSpriteImage(plSpriteKey, plSpecKey, item.x, item.y + plOffsetY, plFacing, cfg, {
            scaleX: sx,
            scaleY: sy,
            tilt: tilt,
            alpha: alpha
          });
          if (!drewPl) {
            ctx.save();
            ctx.translate(item.x, item.y + plOffsetY);
            ctx.scale(sx, sy);
            drawFallbackEntity(plSpriteKey, 0, 0, plFacing, cfg, pal);
            ctx.restore();
          }

          // Translucent Golden Lotus Shield bubble hugging cleanly OVER the player
          drawPlayerAuras(item.x, item.y + pZ, item.y + plOffsetY, state, pl, pal, animTime, 'over');

          // Character motion flair (Steav wheelie sparks/katana slash, Monk saffron glow, Dog wag/dust)
          if (vAnim && typeof vAnim.drawPlayerExtras === 'function' && !pl.dead) {
            vAnim.drawPlayerExtras(ctx, {
              player: pl,
              sprite: plSprite || { img: null, w: 1, h: 1, anchorX: 0.5, anchorY: 0.95, facing: 'left' },
              drawX: item.x,
              drawY: item.y + plOffsetY,
              drawW: plSize.w,
              drawH: plSize.h,
              tilt: tilt,
              scaleX: sx,
              scaleY: sy,
              time: animTime,
              duskFactor: atmos.dusk,
              emitParticle: animEmitParticle,
              facing: plFacing,
              hopProgress: hopP,
              isHopping: isHopping
            });
          }

          // Comedic dizzy stars spinning over knocked-out player
          if (pl.dead && pl.deathReason !== 'water') {
            for (var s = 0; s < 3; s++) {
              var ang = animTime * 4.5 + (s * Math.PI * 2) / 3;
              var stX = item.x + Math.cos(ang) * 20;
              var stY = item.y - 26 + Math.sin(ang) * 6;
              ctx.fillStyle = pal.goldBright;
              ctx.strokeStyle = pal.ink;
              ctx.lineWidth = 1.5;
              drawStar(ctx, stX, stY, 4, 6, 2.5);
              ctx.fill();
              ctx.stroke();
            }
          }
        }
      }

      // 4. Particles (dust puffs, sparks, confetti, lotus petals)
      for (var pi = 0; pi < particles.length; pi++) {
        var pt = particles[pi];
        var t = pt.life / pt.maxLife;
        var pxPos = colToWorldX(pt.col);
        var pyPos = rowToWorldY(pt.row, cameraRow) - pt.z * cfg.TILE_H;
        var ptAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;

        ctx.save();
        ctx.globalAlpha = clamp(ptAlpha, 0, 1);
        ctx.translate(pxPos, pyPos);
        if (pt.rot) ctx.rotate(pt.rot);

        if (pt.kind === 'puff') {
          var pr = pt.r * (0.7 + t * 1.15);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, pr, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === 'star') {
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.4;
          drawStar(ctx, 0, 0, 4, pt.r * 1.45, pt.r * 0.55);
          ctx.fill();
          ctx.stroke();
        } else if (pt.kind === 'petal') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.r * 1.25, pt.r * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pt.color;
          if (pt.outline) {
            ctx.strokeStyle = pal.ink;
            ctx.lineWidth = 1.3;
          }
          ctx.fillRect(-pt.r * 0.65, -pt.r * 0.5, pt.r * 1.3, pt.r);
          if (pt.outline) {
            ctx.strokeRect(-pt.r * 0.65, -pt.r * 0.5, pt.r * 1.3, pt.r);
          }
        }
        ctx.restore();
      }

      // 5. Floating popups (+1, CLOSE!, SPLASH!, NEW BEST!)
      for (var poi = 0; poi < popups.length; poi++) {
        var pop = popups[poi];
        var pot = pop.life / pop.maxLife;
        var popX = colToWorldX(pop.col);
        var popY = rowToWorldY(pop.row, cameraRow) - pop.z * cfg.TILE_H;
        var bounceScale = pot < 0.16 ? lerp(0.5, 1.2, pot / 0.16) : pot < 0.30 ? lerp(1.2, 1.0, (pot - 0.16) / 0.14) : 1.0;
        var popAlpha = pot < 0.65 ? 1 : (1 - pot) / 0.35;

        ctx.save();
        ctx.globalAlpha = clamp(popAlpha, 0, 1);
        ctx.translate(popX, popY);
        ctx.scale(bounceScale, bounceScale);
        ctx.font = '900 ' + pop.size + 'px "Fredoka", "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 5;
        ctx.strokeText(pop.text, 0, 0);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, 0, 0);
        ctx.restore();
      }

      // Exit world transform into screen-space overlays
      ctx.restore();

      // 6. Gentle time-of-day atmospheric color grading (keeps contrast always crisp!)
      if (atmos.a > 0.005) {
        ctx.fillStyle = 'rgba(' + atmos.r + ',' + atmos.g + ',' + atmos.b + ',' + atmos.a.toFixed(3) + ')';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Subtle warm sunlit corner framing vignette
      var vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.52,
        Math.min(viewW, viewH) * 0.36,
        viewW * 0.5,
        viewH * 0.52,
        Math.max(viewW, viewH) * 0.72
      );
      vig.addColorStop(0, 'rgba(45, 34, 28, 0)');
      vig.addColorStop(1, 'rgba(45, 34, 28, ' + (0.14 + atmos.dusk * 0.12).toFixed(3) + ')');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);

      // 6b. WorldFX foreground atmospheric layer (rain, sky lanterns, fireflies, petals, bunting, egrets)
      if (fx && typeof fx.drawOver === 'function') {
        fx.drawOver(ctx, fxView, state);
      }

      // 6c. Screen flash overlay from SS.juice (shield-save / crash / fever!)
      if (juice && typeof juice.drawFlash === 'function') {
        juice.drawFlash(ctx, viewW, viewH);
      }

      // 7. Pulsing red idle-timeout edge warning when player stalls (> 0.65)
      if (state.mode === 'playing' && player && !player.dead && (player.idleRatio || 0) > 0.65) {
        var intensity = clamp(((player.idleRatio || 0) - 0.65) / 0.35, 0, 1);
        var pulse = 0.55 + 0.45 * Math.sin(animTime * (7 + intensity * 7));
        var edgeAlpha = intensity * pulse * 0.42;
        var warn = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.5,
          Math.min(viewW, viewH) * 0.30,
          viewW * 0.5,
          viewH * 0.5,
          Math.max(viewW, viewH) * 0.68
        );
        warn.addColorStop(0, 'rgba(201, 74, 56, 0)');
        warn.addColorStop(1, 'rgba(201, 74, 56, ' + edgeAlpha.toFixed(3) + ')');
        ctx.fillStyle = warn;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // 8. Celebratory milestone banner pulse (drawn subtly in upper-mid screen)
      if (milestoneBanner) {
        var mt = milestoneBanner.life / milestoneBanner.maxLife;
        var slideY = mt < 0.15 ? lerp(-40, 0, mt / 0.15) : mt > 0.8 ? lerp(0, -30, (mt - 0.8) / 0.2) : 0;
        var mAlpha = mt < 0.15 ? mt / 0.15 : mt > 0.8 ? (1 - mt) / 0.2 : 1;
        var mScale = mt < 0.12 ? lerp(0.8, 1.06, mt / 0.12) : mt < 0.22 ? lerp(1.06, 1.0, (mt - 0.12) / 0.1) : 1;

        ctx.save();
        ctx.globalAlpha = clamp(mAlpha, 0, 1);
        ctx.translate(viewW * 0.5, Math.max(88, viewH * 0.19) + slideY);
        ctx.scale(mScale, mScale);

        ctx.font = '900 28px "Fredoka", "Trebuchet MS", system-ui, sans-serif';
        var bTextW = ctx.measureText(milestoneBanner.text).width;
        var boxW = Math.max(150, bTextW + 40);
        var boxH = 48;

        // Hard voxel comic drop shadow
        ctx.fillStyle = pal.ink;
        roundRectPath(ctx, -boxW * 0.5 + 4, -boxH * 0.5 + 4, boxW, boxH, 12);
        ctx.fill();

        ctx.fillStyle = pal.gold;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 3.2;
        roundRectPath(ctx, -boxW * 0.5, -boxH * 0.5, boxW, boxH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(milestoneBanner.text, 0, 1);
        ctx.restore();
      }
    }

    // Initial size sync
    resize(canvas.clientWidth || window.innerWidth || 800, canvas.clientHeight || window.innerHeight || 600, window.devicePixelRatio || 1);

    return {
      loadSprites: loadSprites,
      resize: resize,
      render: render,
      hasSprite: hasSprite,
      worldToScreen: worldToScreen,
      getWorldMetrics: function () {
        var cfg = getCfg();
        return {
          cols: cfg.COLS,
          tileW: cfg.TILE_W,
          tileH: cfg.TILE_H,
          scale: scale,
          effScale: lastEffScale,
          originX: originX,
          originY: originY,
          camCol: camCol,
          width: viewW,
          height: viewH,
          viewW: viewW,
          viewH: viewH,
          visibleCols: viewW / (lastEffScale * cfg.TILE_W),
          spritesLoaded: spritesLoaded
        };
      },
      sprites: sprites
    };
  }

  SS.createRenderer = createRenderer;
})();
