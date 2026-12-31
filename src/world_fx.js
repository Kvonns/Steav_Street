/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/world_fx.js: Dynamic Cambodian weather, festivals, wildlife,
                    atmospheric storytelling & prop micro-FX.
   Classic <script> attaching window.SS.worldFx.
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = (root.SS = root.SS || {});

  var CYCLE_LEN = 120; // Rows per full atmospheric cycle (5 x 24 rows)

  var WEATHER_PHASES = [
    {
      id: 'clear_morning',
      label: 'Clear Morning',
      rainIntensity: 0.0,
      duskFactor: 0.0,
      lanternAlpha: 0.0,
      festivalAlpha: 0.0,
      tintR: 255,
      tintG: 245,
      tintB: 222,
      tintA: 0.03
    },
    {
      id: 'golden_hour',
      label: 'Golden Hour',
      rainIntensity: 0.0,
      duskFactor: 0.14,
      lanternAlpha: 0.08,
      festivalAlpha: 0.12,
      tintR: 255,
      tintG: 196,
      tintB: 108,
      tintA: 0.09
    },
    {
      id: 'monsoon',
      label: 'Monsoon',
      rainIntensity: 1.0,
      duskFactor: 0.36,
      lanternAlpha: 0.0,
      festivalAlpha: 0.0,
      tintR: 62,
      tintG: 86,
      tintB: 118,
      tintA: 0.14
    },
    {
      id: 'sunset_festival',
      label: 'Sunset Festival',
      rainIntensity: 0.0,
      duskFactor: 0.42,
      lanternAlpha: 0.58,
      festivalAlpha: 1.0,
      tintR: 238,
      tintG: 122,
      tintB: 78,
      tintA: 0.12
    },
    {
      id: 'lantern_night',
      label: 'Lantern Night',
      rainIntensity: 0.0,
      duskFactor: 0.86,
      lanternAlpha: 1.0,
      festivalAlpha: 0.72,
      tintR: 38,
      tintG: 50,
      tintB: 96,
      tintA: 0.21
    }
  ];

  var WEATHER_IDS = WEATHER_PHASES.map(function (p) { return p.id; });

  var PETAL_COLORS = ['#F49CB5', '#E87CA3', '#FCD2DF', '#F7B7C8'];
  var BUNTING_COLORS = ['#C94A38', '#FFD15C', '#E87CA3', '#F29938', '#FFF2CC'];

  var RAIN_COUNT = 84;
  var LANTERN_COUNT = 16;
  var FIREFLY_COUNT = 24;
  var PETAL_COUNT = 22;
  var MOTE_COUNT = 18;
  var EGRET_COUNT = 4;
  var SHADOW_BIRD_COUNT = 3;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    var x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function hash2(a, b) {
    var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function hash3(a, b, c) {
    var n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453123;
    return n - Math.floor(n);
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

  // Compute smooth atmospheric weather state from row & time.
  // Each phase owns a 24-row band inside CYCLE_LEN (120 rows):
  //   0..24   clear_morning
  //   24..48  golden_hour
  //   48..72  monsoon
  //   72..96  sunset_festival
  //   96..120 lantern_night
  // With smooth 6-row crossfades centered across each boundary.
  function computeWeatherBase(row, time) {
    var r = typeof row === 'number' && isFinite(row) ? row : 0;
    var t = typeof time === 'number' && isFinite(time) ? time : 0;
    var count = WEATHER_PHASES.length;
    var wrapped = ((r % CYCLE_LEN) + CYCLE_LEN) % CYCLE_LEN;
    var u = wrapped / CYCLE_LEN; // 0..1
    var segLen = 1 / count;      // 0.20
    var bandIdx = Math.floor(u / segLen) % count;
    var local = (u - bandIdx * segLen) / segLen; // 0..1 inside band
    var halfBlend = 0.25; // 25% of band = 6 rows each side of boundary

    var cur = WEATHER_PHASES[bandIdx];
    var a = cur;
    var b = cur;
    var f = 0;

    if (local < halfBlend) {
      a = WEATHER_PHASES[(bandIdx + count - 1) % count];
      b = cur;
      f = smoothstep(0.5 + (local / halfBlend) * 0.5);
    } else if (local > 1 - halfBlend) {
      a = cur;
      b = WEATHER_PHASES[(bandIdx + 1) % count];
      f = smoothstep(((local - (1 - halfBlend)) / halfBlend) * 0.5);
    }

    // Subtle organic breathing on rain & tint so skies feel alive
    var breathe = 1 + Math.sin(t * 0.35) * 0.04;
    var rainVal = clamp(lerp(a.rainIntensity, b.rainIntensity, f) * (lerp(a.rainIntensity, b.rainIntensity, f) > 0.1 ? breathe : 1), 0, 1);

    return {
      id: cur.id,
      label: cur.label,
      rainIntensity: rainVal,
      duskFactor: clamp(lerp(a.duskFactor, b.duskFactor, f), 0, 1),
      lanternAlpha: clamp(lerp(a.lanternAlpha, b.lanternAlpha, f), 0, 1),
      festivalAlpha: clamp(lerp(a.festivalAlpha, b.festivalAlpha, f), 0, 1),
      lightningAlpha: 0,
      tintR: Math.round(lerp(a.tintR, b.tintR, f)),
      tintG: Math.round(lerp(a.tintG, b.tintG, f)),
      tintB: Math.round(lerp(a.tintB, b.tintB, f)),
      tintA: clamp(lerp(a.tintA, b.tintA, f), 0, 0.45)
    };
  }

  // --- Safe Canvas Helpers (graceful on minimal Node mock contexts) ---
  function safeEllipse(ctx, x, y, rx, ry, rot) {
    if (typeof ctx.ellipse === 'function') {
      ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
    } else if (typeof ctx.arc === 'function') {
      ctx.arc(x, y, Math.max(0.1, (rx + ry) * 0.5), 0, Math.PI * 2);
    }
  }

  function safeQuad(ctx, cx, cy, x, y) {
    if (typeof ctx.quadraticCurveTo === 'function') {
      ctx.quadraticCurveTo(cx, cy, x, y);
    } else if (typeof ctx.lineTo === 'function') {
      ctx.lineTo(x, y);
    }
  }

  function drawSoftGlow(ctx, x, y, radius, r, g, b, alpha) {
    if (!ctx || alpha <= 0.004 || radius <= 0.5) return;
    ctx.save();
    if (typeof ctx.createRadialGradient === 'function') {
      var grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(alpha, 0, 1).toFixed(3) + ')');
      grad.addColorStop(0.45, 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(alpha * 0.42, 0, 1).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      ctx.fillStyle = grad;
    } else {
      ctx.globalAlpha = clamp(alpha * 0.55, 0, 1);
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function createWorldFx(options) {
    var opts = options || {};
    var onThunder = typeof opts.onThunder === 'function' ? opts.onThunder : null;

    var elapsed = 0;
    var lastCameraRow = 0;
    var lastMode = 'title';
    var lastBiome = 'phnom_penh';
    var titleDriftTime = 0;

    // Lightning/thunder state
    var thunderCooldown = 4.2 + Math.random() * 4.5;
    var lightningTimer = 0;
    var lightningDuration = 0.65;
    var lightningPeak = 0.38;
    var lightningAlpha = 0;

    // Reusable pools (normalized screen space 0..1 where helpful for instant resize resilience)
    var rain = [];
    var lanterns = [];
    var fireflies = [];
    var petals = [];
    var motes = [];
    var egrets = [];
    var shadowBirds = [];

    function seedRainItem(p, scatterY) {
      p.x = Math.random() * 1.24 - 0.08;
      p.y = scatterY ? Math.random() : (-0.08 - Math.random() * 0.28);
      p.len = 0.022 + Math.random() * 0.028; // fraction of screen height
      p.speed = 1.05 + Math.random() * 0.58;
      p.alpha = 0.16 + Math.random() * 0.26;
      p.width = Math.random() < 0.24 ? 1.8 : 1.1;
      p.splashAt = 0.72 + Math.random() * 0.26;
      p.splashAge = 1;
      return p;
    }

    function seedLantern(p, scatterY) {
      // Favor outer sky shoulders gently, with a few drifting high across the top
      var band = Math.random();
      if (band < 0.38) {
        p.x = 0.04 + Math.random() * 0.22;
      } else if (band < 0.76) {
        p.x = 0.74 + Math.random() * 0.22;
      } else {
        p.x = 0.28 + Math.random() * 0.44;
      }
      p.y = scatterY ? (0.04 + Math.random() * 0.88) : (1.04 + Math.random() * 0.18);
      p.vy = 0.026 + Math.random() * 0.024;
      p.swayAmp = 0.008 + Math.random() * 0.012;
      p.swayFreq = 0.7 + Math.random() * 0.8;
      p.phase = Math.random() * Math.PI * 2;
      p.scale = 0.65 + Math.random() * 0.65;
      p.flicker = Math.random() * Math.PI * 2;
      return p;
    }

    function seedFirefly(p) {
      // Stay cleanly along left/right margins so center lanes remain crisp
      var leftSide = Math.random() < 0.5;
      p.x = leftSide ? (0.03 + Math.random() * 0.22) : (0.75 + Math.random() * 0.22);
      p.y = 0.12 + Math.random() * 0.78;
      p.vx = (Math.random() - 0.5) * 0.018;
      p.vy = (Math.random() - 0.5) * 0.014;
      p.phase = Math.random() * Math.PI * 2;
      p.blinkSpeed = 1.6 + Math.random() * 2.2;
      p.size = 1.6 + Math.random() * 1.9;
      p.homeLeft = leftSide;
      return p;
    }

    function seedPetal(p, scatter) {
      p.x = scatter ? Math.random() : (Math.random() < 0.6 ? (1.03 + Math.random() * 0.12) : Math.random());
      p.y = scatter ? Math.random() : (-0.05 - Math.random() * 0.15);
      p.vx = -0.028 - Math.random() * 0.028;
      p.vy = 0.038 + Math.random() * 0.034;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 2.8;
      p.sway = Math.random() * Math.PI * 2;
      p.size = 2.6 + Math.random() * 2.6;
      p.color = PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)];
      return p;
    }

    function seedMote(p) {
      p.x = Math.random();
      p.y = Math.random();
      p.vx = -0.006 + (Math.random() - 0.5) * 0.010;
      p.vy = -0.008 - Math.random() * 0.008;
      p.phase = Math.random() * Math.PI * 2;
      p.size = 1.2 + Math.random() * 1.9;
      p.alpha = 0.20 + Math.random() * 0.30;
      return p;
    }

    function seedEgret(p, delay) {
      var fromLeft = Math.random() < 0.55;
      p.x = fromLeft ? -0.08 - (delay || 0) * 0.22 : 1.08 + (delay || 0) * 0.22;
      p.y = 0.08 + Math.random() * 0.26;
      p.dir = fromLeft ? 1 : -1;
      p.vx = (0.048 + Math.random() * 0.032) * p.dir;
      p.vy = (Math.random() - 0.5) * 0.012;
      p.flapPhase = Math.random() * Math.PI * 2;
      p.flapRate = 4.5 + Math.random() * 2.0;
      p.scale = 0.8 + Math.random() * 0.48;
      p.wait = delay || 0;
      return p;
    }

    function seedShadowBird(p, stagger) {
      p.u = (stagger || Math.random()) * 1.4 - 0.2;
      p.v = Math.random();
      p.speed = 0.055 + Math.random() * 0.035;
      p.rx = 22 + Math.random() * 16;
      p.ry = 9 + Math.random() * 6;
      p.phase = Math.random() * Math.PI * 2;
      return p;
    }

    function initPools() {
      var i;
      rain.length = 0;
      for (i = 0; i < RAIN_COUNT; i++) rain.push(seedRainItem({}, true));

      lanterns.length = 0;
      for (i = 0; i < LANTERN_COUNT; i++) lanterns.push(seedLantern({}, true));

      fireflies.length = 0;
      for (i = 0; i < FIREFLY_COUNT; i++) fireflies.push(seedFirefly({}));

      petals.length = 0;
      for (i = 0; i < PETAL_COUNT; i++) petals.push(seedPetal({}, true));

      motes.length = 0;
      for (i = 0; i < MOTE_COUNT; i++) motes.push(seedMote({}));

      egrets.length = 0;
      for (i = 0; i < EGRET_COUNT; i++) egrets.push(seedEgret({}, i * 2.8));

      shadowBirds.length = 0;
      for (i = 0; i < SHADOW_BIRD_COUNT; i++) shadowBirds.push(seedShadowBird({}, i * 0.45));
    }

    function reset() {
      elapsed = 0;
      titleDriftTime = 0;
      lastCameraRow = 0;
      thunderCooldown = 4.2 + Math.random() * 4.5;
      lightningTimer = 0;
      lightningAlpha = 0;
      initPools();
    }

    initPools();

    function getWeather(row, time) {
      var r = typeof row === 'number' && isFinite(row) ? row : lastCameraRow;
      var t = typeof time === 'number' && isFinite(time) ? time : elapsed;
      var w = computeWeatherBase(r, t);
      w.lightningAlpha = lightningAlpha;
      return w;
    }

    function computeLightningAlpha(progress) {
      // Crisp double-flicker distant monsoon flash
      if (progress < 0 || progress >= 1) return 0;
      if (progress < 0.14) {
        return Math.sin((progress / 0.14) * Math.PI * 0.5) * lightningPeak;
      }
      if (progress < 0.34) {
        return lerp(lightningPeak, lightningPeak * 0.18, (progress - 0.14) / 0.20);
      }
      if (progress < 0.46) {
        return lerp(lightningPeak * 0.18, lightningPeak * 0.62, (progress - 0.34) / 0.12);
      }
      var fade = (progress - 0.46) / 0.54;
      return lightningPeak * 0.62 * (1 - fade) * (1 - fade);
    }

    function update(dt, state) {
      var step = typeof dt === 'number' && isFinite(dt) ? clamp(dt, 0, 0.08) : 0.016;
      var isPaused = state && state.mode === 'paused';
      if (isPaused) return;

      elapsed += step;

      if (state) {
        if (typeof state.mode === 'string') lastMode = state.mode;
        if (typeof state.cameraRow === 'number' && isFinite(state.cameraRow)) {
          lastCameraRow = state.cameraRow;
        }
        if (typeof state.biome === 'string') {
          lastBiome = state.biome;
        } else {
          var centerRow = resolveRow(state, Math.round(lastCameraRow));
          if (centerRow && typeof centerRow.biome === 'string') {
            lastBiome = centerRow.biome;
          }
        }
      }

      if (lastMode === 'title') {
        titleDriftTime += step;
      }

      var effectiveRow = lastMode === 'title' ? (lastCameraRow + (titleDriftTime * 0.85) % CYCLE_LEN) : lastCameraRow;
      var w = computeWeatherBase(effectiveRow, elapsed);

      // Update distant monsoon lightning & thunder callback
      if (lightningTimer > 0) {
        lightningTimer -= step;
        var prog = 1 - Math.max(0, lightningTimer) / lightningDuration;
        lightningAlpha = computeLightningAlpha(prog);
        if (lightningTimer <= 0) {
          lightningTimer = 0;
          lightningAlpha = 0;
        }
      } else if (w.rainIntensity > 0.35) {
        thunderCooldown -= step * (0.65 + 0.5 * w.rainIntensity);
        if (thunderCooldown <= 0) {
          lightningDuration = 0.58 + Math.random() * 0.25;
          lightningPeak = 0.28 + Math.random() * 0.16;
          lightningTimer = lightningDuration;
          lightningAlpha = computeLightningAlpha(0.05);
          thunderCooldown = 6.2 + Math.random() * 5.8;

          var cb = onThunder || (state && typeof state.onThunder === 'function' ? state.onThunder : null);
          if (cb) {
            try { cb(lightningPeak); } catch (e) { /* swallow consumer callback errors */ }
          }
        }
      } else {
        lightningAlpha = Math.max(0, lightningAlpha - step * 2.5);
      }

      var i, p;

      // Rain pool
      if (w.rainIntensity > 0.01) {
        var windX = -0.22 - 0.12 * w.rainIntensity;
        for (i = 0; i < rain.length; i++) {
          p = rain[i];
          p.x += windX * p.speed * step;
          p.y += 1.28 * p.speed * step;
          if (p.y >= p.splashAt && p.splashAge >= 1) {
            p.splashAge = 0;
          }
          if (p.splashAge < 1) {
            p.splashAge += step * 4.5;
          }
          if (p.y > 1.08 || p.x < -0.18) {
            seedRainItem(p, false);
          }
        }
      }

      // Khom Loy sky lanterns
      if (w.lanternAlpha > 0.01) {
        for (i = 0; i < lanterns.length; i++) {
          p = lanterns[i];
          p.y -= p.vy * step;
          p.flicker += step * 4.2;
          if (p.y < -0.10) {
            seedLantern(p, false);
          }
        }
      }

      // Fireflies
      var fireflyActive = w.duskFactor > 0.22 || lastBiome === 'countryside' || lastBiome === 'pagoda';
      if (fireflyActive) {
        for (i = 0; i < fireflies.length; i++) {
          p = fireflies[i];
          p.phase += step * p.blinkSpeed;
          p.x += (p.vx + Math.sin(elapsed * 0.7 + p.phase) * 0.008) * step;
          p.y += (p.vy + Math.cos(elapsed * 0.55 + p.phase) * 0.006) * step;
          var minX = p.homeLeft ? 0.02 : 0.73;
          var maxX = p.homeLeft ? 0.27 : 0.98;
          if (p.x < minX) p.vx = Math.abs(p.vx) + 0.002;
          if (p.x > maxX) p.vx = -Math.abs(p.vx) - 0.002;
          if (p.y < 0.08) p.vy = Math.abs(p.vy) + 0.002;
          if (p.y > 0.92) p.vy = -Math.abs(p.vy) - 0.002;
        }
      }

      // Lotus petals & golden dust motes
      if (w.rainIntensity < 0.65 && w.duskFactor < 0.65) {
        for (i = 0; i < petals.length; i++) {
          p = petals[i];
          p.sway += step * 2.1;
          p.x += (p.vx + Math.sin(p.sway) * 0.014) * step;
          p.y += p.vy * step;
          p.rot += p.vRot * step;
          if (p.y > 1.06 || p.x < -0.06) {
            seedPetal(p, false);
          }
        }
        for (i = 0; i < motes.length; i++) {
          p = motes[i];
          p.phase += step * 1.4;
          p.x += p.vx * step;
          p.y += p.vy * step;
          if (p.y < -0.03) p.y = 1.03;
          if (p.x < -0.03) p.x = 1.03;
          if (p.x > 1.03) p.x = -0.03;
        }
      }

      // Gliding white egrets
      for (i = 0; i < egrets.length; i++) {
        p = egrets[i];
        if (p.wait > 0) {
          p.wait -= step;
          continue;
        }
        p.x += p.vx * step;
        p.y += (p.vy + Math.sin(elapsed * 0.9 + p.flapPhase * 0.25) * 0.006) * step;
        p.flapPhase += step * p.flapRate;
        if ((p.dir > 0 && p.x > 1.14) || (p.dir < 0 && p.x < -0.14)) {
          seedEgret(p, 1.5 + Math.random() * 4.5);
        }
      }

      // Ground bird shadows across paddies
      for (i = 0; i < shadowBirds.length; i++) {
        p = shadowBirds[i];
        p.u += p.speed * step;
        p.phase += step * 3.0;
        if (p.u > 1.35) {
          seedShadowBird(p, 0);
          p.u = -0.35 - Math.random() * 0.25;
        }
      }
    }

    // Ground-level world-space decals drawn after ground lanes and before Y-sorted actors
    function drawUnder(ctx, view, state) {
      if (!ctx) return;
      var v = view || {};
      var cameraRow = typeof v.cameraRow === 'number' ? v.cameraRow : (state && typeof state.cameraRow === 'number' ? state.cameraRow : lastCameraRow);
      var time = typeof v.time === 'number' ? v.time : elapsed;
      var tileW = typeof v.tileW === 'number' ? v.tileW : ((SS.CONFIG && SS.CONFIG.TILE_W) || 78);
      var tileH = typeof v.tileH === 'number' ? v.tileH : ((SS.CONFIG && SS.CONFIG.TILE_H) || 56);
      var cols = typeof v.cols === 'number' ? v.cols : ((SS.CONFIG && SS.CONFIG.COLS) || 11);
      var minVisRow = typeof v.minVisRow === 'number' ? v.minVisRow : Math.max(0, Math.floor(cameraRow) - 4);
      var maxVisRow = typeof v.maxVisRow === 'number' ? v.maxVisRow : Math.ceil(cameraRow) + 14;
      var rowToY = typeof v.rowToWorldY === 'function'
        ? v.rowToWorldY
        : function (r) { return (cameraRow - r) * tileH; };
      var colToX = typeof v.colToWorldX === 'function'
        ? v.colToWorldX
        : function (c) { return (c - (cols - 1) * 0.5) * tileW; };

      var w = getWeather(cameraRow, time);
      var rainInt = w.rainIntensity;
      var dusk = w.duskFactor;

      // 1. Monsoon puddles & expanding raindrop ripple rings
      if (rainInt > 0.06) {
        for (var r = minVisRow; r <= maxVisRow; r++) {
          var row = resolveRow(state, r);
          if (!row) continue;

          if (row.type === 'road') {
            var yCenter = rowToY(r);
            var puddleCount = 2 + (hash2(r, 91) > 0.55 ? 1 : 0);
            for (var pi = 0; pi < puddleCount; pi++) {
              var pCol = 1.2 + hash2(r * 13, pi * 7 + 3) * (cols - 3.4);
              var px = colToX(pCol);
              var py = yCenter + (hash2(r * 5, pi * 11) - 0.5) * tileH * 0.36;
              var rx = 20 + hash2(r, pi * 17 + 1) * 20;
              var ry = 6.5 + hash2(r, pi * 23 + 2) * 4.5;

              ctx.save();
              ctx.globalAlpha = clamp(rainInt * 0.34, 0, 0.38);
              ctx.fillStyle = dusk > 0.45 ? '#3D5678' : '#7FA5BE';
              ctx.beginPath();
              safeEllipse(ctx, px, py, rx, ry, 0);
              ctx.fill();

              // Crisp inner sky shimmer highlight
              ctx.globalAlpha = clamp(rainInt * 0.24, 0, 0.28);
              ctx.fillStyle = lightningAlpha > 0.05 ? '#F0F7FF' : '#C9E2EE';
              ctx.beginPath();
              safeEllipse(ctx, px - rx * 0.14, py - ry * 0.16, rx * 0.56, ry * 0.42, 0);
              ctx.fill();

              // Expanding raindrop ripple ring inside each puddle
              var rp = (time * 1.45 + hash2(r * 3, pi * 29)) % 1;
              ctx.globalAlpha = clamp((1 - rp) * rainInt * 0.48, 0, 0.5);
              ctx.strokeStyle = '#E4F4FC';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              safeEllipse(ctx, px + (hash2(r, pi + 41) - 0.5) * rx * 0.5, py, 2 + rp * rx * 0.72, 1 + rp * ry * 0.72, 0);
              ctx.stroke();
              ctx.restore();
            }
          } else if (row.type === 'water') {
            // Subtle raindrop hits on lotus canals
            var wyCenter = rowToY(r);
            for (var wi = 0; wi < 3; wi++) {
              var wPhase = (time * 1.8 + hash3(r, wi, 7)) % 1;
              var wCol = 0.8 + hash3(r, wi, 19) * (cols - 2.2);
              var wx = colToX(wCol);
              var wy = wyCenter + (hash3(r, wi, 31) - 0.5) * tileH * 0.52;
              ctx.save();
              ctx.globalAlpha = clamp((1 - wPhase) * rainInt * 0.42, 0, 0.42);
              ctx.strokeStyle = '#DFF5FC';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              safeEllipse(ctx, wx, wy, 2 + wPhase * 13, 1 + wPhase * 6.5, 0);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // 2. Soft drifting bird/egret ground shadows over countryside & open rows
      var shadowAlphaBase = clamp((1 - dusk * 0.78) * (1 - rainInt * 0.65) * 0.14, 0, 0.16);
      if (shadowAlphaBase > 0.02) {
        var worldHalfW = cols * tileW * 0.55;
        for (var si = 0; si < shadowBirds.length; si++) {
          var sb = shadowBirds[si];
          var targetRow = Math.floor(cameraRow + 2 + si * 5.3);
          var sRow = resolveRow(state, targetRow);
          if (!sRow) continue;
          if (sRow.biome !== 'countryside' && sRow.type !== 'safe_grass' && sRow.type !== 'water') {
            continue;
          }
          var sx = lerp(-worldHalfW, worldHalfW, clamp(sb.u, -0.4, 1.4));
          var sy = rowToY(targetRow) + Math.sin(sb.phase * 0.4) * 14;
          var wingSpan = sb.rx * (0.85 + 0.15 * Math.sin(sb.phase));

          ctx.save();
          ctx.globalAlpha = shadowAlphaBase;
          ctx.fillStyle = '#2D221C';
          ctx.beginPath();
          safeEllipse(ctx, sx, sy, wingSpan, sb.ry, -0.18);
          ctx.fill();
          ctx.beginPath();
          safeEllipse(ctx, sx + 4, sy - 6, wingSpan * 0.52, sb.ry * 0.45, 0.32);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // World-space micro-FX attached to Cambodian roadside props (bottom-center anchor x, y)
    function drawPropFx(ctx, propKey, x, y, time, dusk) {
      if (!ctx || !propKey) return;
      var t = typeof time === 'number' && isFinite(time) ? time : elapsed;
      var d = typeof dusk === 'number' && isFinite(dusk) ? clamp(dusk, 0, 1) : 0;

      if (propKey === 'spirit_house') {
        // Warm shimmering shrine candle core
        var flicker = 0.84 + 0.16 * Math.sin(t * 9.5 + x * 0.13);
        drawSoftGlow(ctx, x, y - 46, 26 + d * 24, 255, 198, 92, (0.18 + d * 0.34) * flicker);

        // Tiny glowing candle flame speck
        ctx.save();
        ctx.fillStyle = '#FFF0B8';
        ctx.globalAlpha = (0.7 + d * 0.25) * flicker;
        ctx.beginPath();
        ctx.arc(x, y - 44, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // 3 incense ember dots at offering dish
        for (var ei = -1; ei <= 1; ei++) {
          var emberPulse = 0.7 + 0.3 * Math.sin(t * 7.2 + ei * 2.1 + x);
          ctx.fillStyle = '#FF7E3A';
          ctx.globalAlpha = clamp(emberPulse * (0.65 + d * 0.3), 0, 1);
          ctx.fillRect(x + ei * 3 - 0.8, y - 27, 1.8, 1.8);
        }

        // Delicate curling incense smoke wisps rising upward
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.6;
        for (var wi = 0; wi < 3; wi++) {
          var cycle = (t * 0.42 + wi * 0.33 + (x * 0.017) % 1) % 1;
          var baseX = x + (wi - 1) * 3;
          var startY = y - 28 - cycle * 12;
          var drift1 = Math.sin(t * 1.9 + wi * 2.2 + x * 0.05) * (6 + cycle * 10);
          var drift2 = drift1 + 4 + cycle * 14;
          var topY = startY - 26 - cycle * 20;
          var smokeAlpha = Math.sin(cycle * Math.PI) * (0.34 - d * 0.05);

          ctx.globalAlpha = clamp(smokeAlpha, 0, 0.36);
          ctx.strokeStyle = '#F7F1E6';
          ctx.beginPath();
          ctx.moveTo(baseX, startY);
          safeQuad(ctx, baseX + drift1, startY - 14, baseX + drift2, topY);
          ctx.stroke();
        }
        ctx.restore();
      } else if (propKey === 'food_cart') {
        // Warm cozy glowing bulb under the colorful umbrella
        var bulbFlicker = 0.9 + 0.1 * Math.sin(t * 6.0 + x * 0.21);
        drawSoftGlow(ctx, x - 2, y - 58, 22 + d * 28, 255, 214, 128, (0.14 + d * 0.38) * bulbFlicker);

        ctx.save();
        ctx.fillStyle = '#FFF5CC';
        ctx.globalAlpha = clamp((0.55 + d * 0.4) * bulbFlicker, 0, 1);
        ctx.beginPath();
        ctx.arc(x - 2, y - 58, 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Warm rising steam curls from the street-food noodle pot
        ctx.strokeStyle = '#FFFBF0';
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.0;
        for (var si = 0; si < 3; si++) {
          var sCycle = (t * 0.58 + si * 0.33 + (y * 0.013) % 1) % 1;
          var sx = x + (si - 1) * 7;
          var sy = y - 36 - sCycle * 8;
          var sway = Math.sin(t * 2.6 + si * 1.9 + x * 0.08) * (4 + sCycle * 7);
          var sAlpha = Math.sin(sCycle * Math.PI) * 0.36;

          ctx.globalAlpha = clamp(sAlpha, 0, 0.38);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          safeQuad(ctx, sx + sway, sy - 11, sx - sway * 0.4 + 3, sy - 24 - sCycle * 10);
          ctx.stroke();
        }
        ctx.restore();
      } else if (propKey === 'palm_trees' || propKey === 'palm_tree_tall' || propKey === 'palm_tree_short') {
        // Subtle sunlit pollen/leaf sparkles near palm crown
        var crownY = propKey === 'palm_tree_tall' ? y - 122 : propKey === 'palm_tree_short' ? y - 96 : y - 110;
        var sparkleAlpha = clamp((1 - d * 0.55) * 0.55, 0.12, 0.55);
        ctx.save();
        for (var pi = 0; pi < 3; pi++) {
          var ph = t * 0.9 + pi * 2.1 + x * 0.07;
          var px = x + Math.sin(ph) * (18 + pi * 7);
          var py = crownY + Math.cos(ph * 0.8) * 10 + ((t * 8 + pi * 9) % 18);
          var blink = 0.45 + 0.55 * Math.sin(t * 3.4 + pi * 1.7);
          ctx.globalAlpha = sparkleAlpha * blink;
          ctx.fillStyle = pi === 1 ? '#D6EC9C' : '#FFE899';
          ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
        }
        ctx.restore();
      } else if (propKey === 'cafe_set' && d > 0.22) {
        // Tiny warm evening table lamp glow
        drawSoftGlow(ctx, x, y - 24, 18 + d * 18, 255, 200, 110, d * 0.22);
      }
    }

    // Helper: Festive Cambodian temple bunting & glowing string bulbs on LEFT/RIGHT screen shoulders only
    function drawFestivalBunting(ctx, viewW, viewH, alpha, time, dusk) {
      if (alpha <= 0.02) return;
      var spanW = Math.min(viewW * 0.25, 240);
      var dropY = Math.min(viewH * 0.16, 112);

      for (var side = 0; side < 2; side++) {
        var isRight = side === 1;
        var x0 = isRight ? viewW + 8 : -8;
        var x1 = isRight ? viewW - spanW : spanW;
        var y0 = 18;
        var y1 = dropY * 0.44;
        var cx = isRight ? (viewW - spanW * 0.46) : (spanW * 0.46);
        var cy = dropY + Math.sin(time * 1.2 + side) * 3.5;

        ctx.save();
        ctx.globalAlpha = clamp(alpha * 0.9, 0, 0.95);

        // Dark ink cord
        ctx.strokeStyle = '#2D221C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        safeQuad(ctx, cx, cy, x1, y1);
        ctx.stroke();

        // Sample 6 points along quadratic curve for pennants & warm glowing bulbs
        var count = 6;
        for (var i = 1; i <= count; i++) {
          var u = i / (count + 0.5);
          var inv = 1 - u;
          var px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
          var py = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
          var sway = Math.sin(time * 2.4 + i * 0.9 + side * 2) * 2.2;

          if (i % 2 === 1) {
            // Crisp triangular temple bunting pennant
            ctx.fillStyle = BUNTING_COLORS[(i + side) % BUNTING_COLORS.length];
            ctx.strokeStyle = '#2D221C';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(px - 6, py);
            ctx.lineTo(px + 6, py);
            ctx.lineTo(px + sway, py + 15);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Glowing festive lantern bulb
            var flicker = 0.85 + 0.15 * Math.sin(time * 5.2 + i * 1.7 + side);
            drawSoftGlow(ctx, px, py + 5, 16 + dusk * 12, 255, 206, 102, alpha * (0.28 + dusk * 0.25) * flicker);
            ctx.fillStyle = '#FFF0B8';
            ctx.strokeStyle = '#2D221C';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(px, py + 5, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // Screen-space atmospheric foreground layer (keeps center playable lanes 100% readable!)
    function drawOver(ctx, view, state) {
      if (!ctx) return;
      var v = view || {};
      var viewW = v.width || v.viewW || 800;
      var viewH = v.height || v.viewH || 600;
      var cameraRow = typeof v.cameraRow === 'number' ? v.cameraRow : (state && typeof state.cameraRow === 'number' ? state.cameraRow : lastCameraRow);
      var time = typeof v.time === 'number' ? v.time : elapsed;

      var w = getWeather(cameraRow, time);
      var i, p;

      // 1. Subtle distant lightning illumination (soft edge glow, never blinds playable lane!)
      if (w.lightningAlpha > 0.01) {
        ctx.save();
        if (typeof ctx.createLinearGradient === 'function') {
          var lGrad = ctx.createLinearGradient(0, 0, 0, viewH);
          lGrad.addColorStop(0, 'rgba(220, 236, 255, ' + clamp(w.lightningAlpha * 0.85, 0, 0.45).toFixed(3) + ')');
          lGrad.addColorStop(0.55, 'rgba(220, 236, 255, ' + clamp(w.lightningAlpha * 0.28, 0, 0.18).toFixed(3) + ')');
          lGrad.addColorStop(1, 'rgba(220, 236, 255, 0)');
          ctx.fillStyle = lGrad;
        } else {
          ctx.fillStyle = 'rgba(220, 236, 255, ' + clamp(w.lightningAlpha * 0.45, 0, 0.28).toFixed(3) + ')';
        }
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      // 2. Gliding white egrets (crisp minimal V-silhouette pixel birds across upper sky)
      var egretAlpha = clamp((1 - w.duskFactor * 0.72) * (1 - w.rainIntensity * 0.55) * 0.88, 0, 0.9);
      if (egretAlpha > 0.12) {
        ctx.save();
        ctx.strokeStyle = '#FFFDF7';
        ctx.lineCap = 'round';
        for (i = 0; i < egrets.length; i++) {
          p = egrets[i];
          if (p.wait > 0) continue;
          var ex = p.x * viewW;
          var ey = p.y * viewH;
          var span = 11 * p.scale;
          var flap = Math.sin(p.flapPhase) * 6.5 * p.scale;

          // Subtle ink shadow under wing for contrast on bright morning sky
          ctx.globalAlpha = egretAlpha * 0.35;
          ctx.strokeStyle = '#2D221C';
          ctx.lineWidth = 3.2 * p.scale;
          ctx.beginPath();
          ctx.moveTo(ex - span, ey + flap + 1.5);
          safeQuad(ctx, ex - span * 0.35, ey - flap * 0.35 + 1.5, ex, ey + 2.5);
          safeQuad(ctx, ex + span * 0.35, ey - flap * 0.35 + 1.5, ex + span, ey + flap + 1.5);
          ctx.stroke();

          ctx.globalAlpha = egretAlpha;
          ctx.strokeStyle = '#FFFDF7';
          ctx.lineWidth = 2.0 * p.scale;
          ctx.beginPath();
          ctx.moveTo(ex - span, ey + flap);
          safeQuad(ctx, ex - span * 0.35, ey - flap * 0.35, ex, ey + 1);
          safeQuad(ctx, ex + span * 0.35, ey - flap * 0.35, ex + span, ey + flap);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Morning / Golden-hour pink lotus petals & sunlit dust motes
      var calmAlpha = clamp((1 - w.rainIntensity * 1.4) * (1 - w.duskFactor * 1.25), 0, 1);
      if (calmAlpha > 0.05) {
        ctx.save();
        for (i = 0; i < motes.length; i++) {
          p = motes[i];
          var ma = p.alpha * calmAlpha * (0.65 + 0.35 * Math.sin(p.phase));
          if (ma <= 0.02) continue;
          ctx.globalAlpha = ma;
          ctx.fillStyle = w.duskFactor > 0.06 ? '#FFE291' : '#FFF7DC';
          ctx.beginPath();
          ctx.arc(p.x * viewW, p.y * viewH, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        for (i = 0; i < petals.length; i++) {
          p = petals[i];
          ctx.save();
          ctx.globalAlpha = clamp(calmAlpha * 0.78, 0, 0.82);
          ctx.translate(p.x * viewW, p.y * viewH);
          if (typeof ctx.rotate === 'function') ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          safeEllipse(ctx, 0, 0, p.size * 1.35, p.size * 0.65, 0);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Twinkling golden fireflies (drifting on outer shoulders during dusk / countryside)
      var ffVis = clamp(Math.max(w.duskFactor, (lastBiome === 'countryside' || lastBiome === 'pagoda') ? 0.38 : 0) * (1 - w.rainIntensity * 0.85), 0, 1);
      if (ffVis > 0.08) {
        for (i = 0; i < fireflies.length; i++) {
          p = fireflies[i];
          var twinkle = Math.max(0, Math.sin(p.phase));
          twinkle = twinkle * twinkle;
          var fa = ffVis * twinkle;
          if (fa < 0.06) continue;
          var fx = p.x * viewW;
          var fy = p.y * viewH;
          drawSoftGlow(ctx, fx, fy, 10 + p.size * 3.5, 255, 224, 102, fa * 0.55);
          ctx.save();
          ctx.globalAlpha = fa;
          ctx.fillStyle = '#FFF5B8';
          ctx.beginPath();
          ctx.arc(fx, fy, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. Floating Khom Loy sky lanterns rising gently (sunset_festival & lantern_night)
      if (w.lanternAlpha > 0.03) {
        for (i = 0; i < lanterns.length; i++) {
          p = lanterns[i];
          var lx = (p.x + Math.sin(time * p.swayFreq + p.phase) * p.swayAmp) * viewW;
          var ly = p.y * viewH;
          var ls = p.scale;
          var lFlick = 0.88 + 0.12 * Math.sin(p.flicker);
          var la = clamp(w.lanternAlpha * (0.58 + 0.32 * ls), 0, 0.92);

          drawSoftGlow(ctx, lx, ly, 26 * ls, 255, 178, 72, la * 0.36 * lFlick);

          ctx.save();
          ctx.globalAlpha = la;
          ctx.translate(lx, ly);
          // Paper lantern body (warm saffron-gold rounded silhouette)
          ctx.fillStyle = '#FFBE55';
          ctx.strokeStyle = 'rgba(45, 34, 28, 0.45)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          safeEllipse(ctx, 0, 0, 6.2 * ls, 8.2 * ls, 0);
          ctx.fill();
          ctx.stroke();

          // Bright warm inner flame core near base
          ctx.fillStyle = '#FFF6C8';
          ctx.beginPath();
          ctx.arc(0, 2.2 * ls, 2.6 * ls * lFlick, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 6. Crisp angled Cambodian monsoon rain streaks
      if (w.rainIntensity > 0.02) {
        var activeCount = Math.min(rain.length, Math.max(8, Math.floor(rain.length * w.rainIntensity)));
        ctx.save();
        ctx.lineCap = 'round';
        for (i = 0; i < activeCount; i++) {
          p = rain[i];
          var rx = p.x * viewW;
          var ry = p.y * viewH;
          var dx = -p.len * viewH * 0.24;
          var dy = p.len * viewH;
          ctx.globalAlpha = clamp(p.alpha * w.rainIntensity, 0, 0.48);
          ctx.strokeStyle = lightningAlpha > 0.06 ? '#F2F8FF' : '#D5E9F6';
          ctx.lineWidth = p.width;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + dx, ry + dy);
          ctx.stroke();

          // Tiny raindrop foreground splash tick
          if (p.splashAge < 0.9) {
            var sp = p.splashAge;
            ctx.globalAlpha = clamp((1 - sp) * 0.30 * w.rainIntensity, 0, 0.32);
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(rx - 2 - sp * 4, p.splashAt * viewH - sp * 2);
            ctx.lineTo(rx + 2 + sp * 4, p.splashAt * viewH - sp * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 7. Festive temple bunting & warm lantern strings framing screen shoulders
      if (w.festivalAlpha > 0.04) {
        drawFestivalBunting(ctx, viewW, viewH, w.festivalAlpha, time, w.duskFactor);
      }
    }

    return {
      update: update,
      getWeather: getWeather,
      drawUnder: drawUnder,
      drawOver: drawOver,
      drawPropFx: drawPropFx,
      reset: reset,
      setOnThunder: function (cb) {
        onThunder = typeof cb === 'function' ? cb : null;
      }
    };
  }

  SS.worldFx = {
    createWorldFx: createWorldFx,
    getWeather: computeWeatherBase,
    WEATHER_IDS: WEATHER_IDS,
    CYCLE_LEN: CYCLE_LEN
  };
})(typeof window !== 'undefined' ? window : globalThis);
