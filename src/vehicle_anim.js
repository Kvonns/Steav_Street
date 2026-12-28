/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/vehicle_anim.js: Dynamic vehicle & character motion engine.
   Classic <script> attaching window.SS.vehicleAnim.

   Provides:
     - loadRigs(url)         -> Promise (with pixel-sane hardcoded fallbacks)
     - loadAnimManifest(url) -> Promise (optional 4-frame sheets + split romork)
     - drawVehicle(ctx, opts)
     - drawPlayerExtras(ctx, opts)
     - getPlayerTransform(player, time)
     - hasRig(key), hasAnimFrames(key), isReady()
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = (root.SS = root.SS || {});

  // ---------------------------------------------------------------------------
  // Hardcoded pixel-sane fallback rigs (all original PNGs face "left")
  // Overridden seamlessly when assets/sprites/vehicle_rigs.json loads.
  // ---------------------------------------------------------------------------
  var DEFAULT_RIGS = {
    tuktuk: {
      w: 361,
      h: 380,
      wheels: [
        { cx: 0.115, cy: 0.885, rx: 0.082, ry: 0.095, angleDeg: -10, style: 'spoke', hubColor: '#C4C8CE', rimColor: '#3E424A', spokes: 6 },
        { cx: 0.825, cy: 0.755, rx: 0.085, ry: 0.098, angleDeg: -10, style: 'rim', hubColor: '#B8BCC4', rimColor: '#3E424A', spokes: 5 }
      ],
      exhaust: [{ x: 0.90, y: 0.81, strength: 0.95 }],
      headlights: [
        { x: 0.06, y: 0.57, r: 0.032 },
        { x: 0.25, y: 0.62, r: 0.042 },
        { x: 0.09, y: 0.68, r: 0.030 }
      ],
      taillights: [{ x: 0.96, y: 0.62, r: 0.030 }],
      windshield: { x1: 0.08, y1: 0.34, x2: 0.36, y2: 0.55 },
      suspension: { ampY: 1.65, freq: 8.6, pitchDeg: 1.35 }
    },
    romork: {
      w: 380,
      h: 332,
      wheels: [
        { cx: 0.075, cy: 0.895, rx: 0.068, ry: 0.090, angleDeg: -10, style: 'spoke', hubColor: '#C6CAD2', rimColor: '#3B3F47', spokes: 6 },
        { cx: 0.355, cy: 0.790, rx: 0.064, ry: 0.086, angleDeg: -10, style: 'spoke', hubColor: '#C6CAD2', rimColor: '#3B3F47', spokes: 6 },
        { cx: 0.810, cy: 0.700, rx: 0.078, ry: 0.096, angleDeg: -10, style: 'rim', hubColor: '#B4B9C2', rimColor: '#3A3E46', spokes: 6 }
      ],
      exhaust: [{ x: 0.43, y: 0.80, strength: 0.85 }],
      headlights: [
        { x: 0.095, y: 0.71, r: 0.036 },
        { x: 0.110, y: 0.62, r: 0.026 }
      ],
      taillights: [{ x: 0.965, y: 0.575, r: 0.028 }],
      hitchX: 0.42,
      suspension: { ampY: 1.35, freq: 7.4, pitchDeg: 0.95 }
    },
    camry: {
      w: 380,
      h: 220,
      wheels: [
        { cx: 0.425, cy: 0.840, rx: 0.064, ry: 0.132, angleDeg: -8, style: 'rim', hubColor: '#D6DADE', rimColor: '#454952', spokes: 5 },
        { cx: 0.835, cy: 0.580, rx: 0.060, ry: 0.122, angleDeg: -8, style: 'rim', hubColor: '#D6DADE', rimColor: '#454952', spokes: 5 }
      ],
      exhaust: [{ x: 0.95, y: 0.46, strength: 0.52 }],
      headlights: [
        { x: 0.045, y: 0.59, r: 0.040 },
        { x: 0.255, y: 0.755, r: 0.052 }
      ],
      taillights: [{ x: 0.965, y: 0.31, r: 0.038 }],
      windshield: { x1: 0.23, y1: 0.18, x2: 0.53, y2: 0.52 },
      suspension: { ampY: 0.72, freq: 5.0, pitchDeg: 0.65 }
    },
    truck: {
      w: 380,
      h: 302,
      wheels: [
        { cx: 0.415, cy: 0.885, rx: 0.072, ry: 0.108, angleDeg: -10, style: 'lug', hubColor: '#AEB4BC', rimColor: '#363A42', spokes: 6 },
        { cx: 0.790, cy: 0.710, rx: 0.076, ry: 0.110, angleDeg: -10, style: 'lug', hubColor: '#AEB4BC', rimColor: '#363A42', spokes: 6 }
      ],
      exhaust: [{ x: 0.93, y: 0.57, strength: 1.35 }],
      headlights: [
        { x: 0.065, y: 0.76, r: 0.040 },
        { x: 0.250, y: 0.83, r: 0.046 }
      ],
      taillights: [{ x: 0.960, y: 0.49, r: 0.032 }],
      windshield: { x1: 0.06, y1: 0.41, x2: 0.32, y2: 0.69 },
      suspension: { ampY: 1.85, freq: 5.8, pitchDeg: 1.05 }
    },
    honda_dream: {
      w: 323,
      h: 312,
      wheels: [
        { cx: 0.155, cy: 0.800, rx: 0.122, ry: 0.162, angleDeg: -12, style: 'spoke', hubColor: '#DCDFE4', rimColor: '#41454E', spokes: 8 },
        { cx: 0.815, cy: 0.560, rx: 0.116, ry: 0.156, angleDeg: -12, style: 'spoke', hubColor: '#DCDFE4', rimColor: '#41454E', spokes: 8 }
      ],
      exhaust: [{ x: 0.96, y: 0.48, strength: 0.62 }],
      headlights: [{ x: 0.275, y: 0.255, r: 0.055 }],
      taillights: [{ x: 0.97, y: 0.345, r: 0.036 }],
      suspension: { ampY: 1.25, freq: 11.2, pitchDeg: 1.55 }
    },
    youngster_samurai: {
      w: 279,
      h: 380,
      wheels: [
        { cx: 0.160, cy: 0.855, rx: 0.130, ry: 0.118, angleDeg: -12, style: 'spoke', hubColor: '#DCDFE4', rimColor: '#41454E', spokes: 8 },
        { cx: 0.825, cy: 0.665, rx: 0.126, ry: 0.112, angleDeg: -12, style: 'spoke', hubColor: '#DCDFE4', rimColor: '#41454E', spokes: 8 }
      ],
      exhaust: [{ x: 0.96, y: 0.57, strength: 0.72 }],
      headlights: [{ x: 0.295, y: 0.475, r: 0.048 }],
      taillights: [{ x: 0.97, y: 0.475, r: 0.032 }],
      sword: { pivotX: 0.275, pivotY: 0.265, tipX: 0.495, tipY: 0.015 },
      suspension: { ampY: 1.55, freq: 12.6, pitchDeg: 2.35 }
    }
  };

  // Personality tuning per vehicle type
  var VEHICLE_FEEL = {
    tuktuk: {
      coneLen: 1.05,
      coneSpread: 0.34,
      streaks: false,
      exhaustInterval: 0.28,
      exhaustColor: '#E6D9C3',
      exhaustR: 4.8,
      wheelSpinScale: 1.05,
      wobbleAmp: 0.014,
      wobbleFreq: 7.2
    },
    romork: {
      coneLen: 1.00,
      coneSpread: 0.30,
      streaks: false,
      exhaustInterval: 0.32,
      exhaustColor: '#E2D8C7',
      exhaustR: 4.4,
      wheelSpinScale: 0.95,
      wobbleAmp: 0.008,
      wobbleFreq: 5.5
    },
    camry: {
      coneLen: 1.28,
      coneSpread: 0.38,
      streaks: true,
      streakCount: 3,
      exhaustInterval: 0.46,
      exhaustColor: '#EBE8E0',
      exhaustR: 3.8,
      wheelSpinScale: 1.12,
      wobbleAmp: 0.003,
      wobbleFreq: 3.6
    },
    truck: {
      coneLen: 1.22,
      coneSpread: 0.42,
      streaks: false,
      exhaustInterval: 0.22,
      exhaustColor: '#8B8780',
      exhaustR: 7.2,
      wheelSpinScale: 0.72,
      wobbleAmp: 0.011,
      wobbleFreq: 4.6
    },
    honda_dream: {
      coneLen: 1.10,
      coneSpread: 0.28,
      streaks: true,
      streakCount: 2,
      exhaustInterval: 0.30,
      exhaustColor: '#EAE4DA',
      exhaustR: 3.4,
      wheelSpinScale: 1.48,
      wobbleAmp: 0.009,
      wobbleFreq: 9.8
    },
    youngster_samurai: {
      coneLen: 1.16,
      coneSpread: 0.30,
      streaks: true,
      streakCount: 4,
      exhaustInterval: 0.24,
      exhaustColor: '#EBD9C4',
      exhaustR: 3.8,
      wheelSpinScale: 1.62,
      wobbleAmp: 0.016,
      wobbleFreq: 11.4
    }
  };

  // ---------------------------------------------------------------------------
  // Internal State
  // ---------------------------------------------------------------------------
  var rigs = cloneObj(DEFAULT_RIGS);
  var rigsLoaded = false;
  var manifestLoaded = false;
  var rigsPromise = null;
  var manifestPromise = null;

  // animFrames[key] = { frames: [Image...], fps, w, h, anchorX, anchorY, facing, ready: bool }
  var animFrames = {};
  // splitParts.romork = { moto: { img, w, h, anchorX, anchorY }, trailer: { img, w, h, anchorX, anchorY }, hitchX, ready: bool }
  var splitParts = {};

  // Rate-limit maps for exhaust/dust particles (auto-pruned)
  var lastEmitByVeh = Object.create(null);
  var lastPlayerEmit = 0;
  var emitSweepCounter = 0;

  // ---------------------------------------------------------------------------
  // Small pure utilities
  // ---------------------------------------------------------------------------
  function cloneObj(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      var arr = new Array(obj.length);
      for (var i = 0; i < obj.length; i++) arr[i] = cloneObj(obj[i]);
      return arr;
    }
    var out = {};
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) {
        out[k] = cloneObj(obj[k]);
      }
    }
    return out;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hashId(str) {
    var s = String(str == null ? '0' : str);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) | 0;
    }
    return ((h >>> 0) % 10000) / 10000;
  }

  function canFetch() {
    return typeof root.fetch === 'function';
  }

  function createImageLoader(src) {
    return new Promise(function (resolve) {
      if (typeof Image === 'undefined' || !src) {
        resolve(null);
        return;
      }
      var img = new Image();
      var done = false;
      function finish(result) {
        if (done) return;
        done = true;
        resolve(result);
      }
      img.onload = function () {
        finish(img);
      };
      img.onerror = function () {
        finish(null);
      };
      try {
        img.src = src;
        if (img.complete && img.naturalWidth > 0) {
          finish(img);
        }
      } catch (e) {
        finish(null);
      }
    });
  }

  function isImgReady(img) {
    if (!img) return false;
    if (typeof img.complete === 'boolean') {
      return img.complete && (img.naturalWidth === undefined || img.naturalWidth > 0);
    }
    return true; // Mock image objects in headless tests
  }

  function setSmoothQuality(ctx) {
    try {
      if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    } catch (e) {
      /* ignore readonly/mock ctx props */
    }
  }

  function drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
    var step = Math.PI / spikes;
    ctx.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var r = (i % 2 === 0) ? outerR : innerR;
      var ang = i * step - Math.PI * 0.5;
      var x = cx + Math.cos(ang) * r;
      var y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function safeEllipse(ctx, x, y, rx, ry, rot) {
    if (typeof ctx.ellipse === 'function') {
      ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot || 0, 0, Math.PI * 2);
    } else if (typeof ctx.arc === 'function') {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.scale(Math.max(0.5, rx), Math.max(0.5, ry));
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.restore();
    }
  }

  function mergeRig(base, incoming) {
    var out = cloneObj(base || {});
    if (!incoming || typeof incoming !== 'object') return out;
    for (var k in incoming) {
      if (Object.prototype.hasOwnProperty.call(incoming, k) && incoming[k] != null) {
        out[k] = cloneObj(incoming[k]);
      }
    }
    return out;
  }

  function pruneEmitCache(now) {
    emitSweepCounter++;
    if (emitSweepCounter < 240) return;
    emitSweepCounter = 0;
    for (var k in lastEmitByVeh) {
      if (now - lastEmitByVeh[k] > 8.0) {
        delete lastEmitByVeh[k];
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Asset Loaders (graceful degradation on file:// or missing files)
  // ---------------------------------------------------------------------------
  function loadRigs(url) {
    var rigUrl = url || 'assets/sprites/vehicle_rigs.json';
    if (rigsPromise && !url) return rigsPromise;

    var p = new Promise(function (resolve) {
      if (!canFetch()) {
        rigsLoaded = true;
        resolve(rigs);
        return;
      }
      root
        .fetch(rigUrl)
        .then(function (res) {
          if (!res || !res.ok) throw new Error('rig fetch failed');
          return res.json();
        })
        .then(function (json) {
          if (json && json.vehicles && typeof json.vehicles === 'object') {
            for (var key in json.vehicles) {
              if (Object.prototype.hasOwnProperty.call(json.vehicles, key)) {
                rigs[key] = mergeRig(DEFAULT_RIGS[key], json.vehicles[key]);
              }
            }
          }
          rigsLoaded = true;
          resolve(rigs);
        })
        .catch(function () {
          rigsLoaded = true;
          resolve(rigs);
        });
    });

    if (!url) rigsPromise = p;
    return p;
  }

  function normalizePartSpec(spec, fallbackHitch) {
    if (!spec) return null;
    if (typeof spec === 'string') {
      return { src: spec, anchorX: null, anchorY: null, w: null, h: null, hitchX: fallbackHitch };
    }
    return {
      src: spec.src || spec.path || spec.url || null,
      anchorX: typeof spec.anchorX === 'number' ? spec.anchorX : null,
      anchorY: typeof spec.anchorY === 'number' ? spec.anchorY : null,
      w: typeof spec.w === 'number' ? spec.w : null,
      h: typeof spec.h === 'number' ? spec.h : null,
      facing: spec.facing || 'left'
    };
  }

  function loadAnimManifest(url) {
    var manifestUrl = url || 'assets/sprites/anim/anim_manifest.json';
    if (manifestPromise && !url) return manifestPromise;

    var p = new Promise(function (resolve) {
      if (!canFetch()) {
        manifestLoaded = true;
        resolve(null);
        return;
      }
      root
        .fetch(manifestUrl)
        .then(function (res) {
          if (!res || !res.ok) throw new Error('anim manifest fetch failed');
          return res.json();
        })
        .then(function (json) {
          if (!json || typeof json !== 'object') {
            manifestLoaded = true;
            resolve(null);
            return;
          }

          var tasks = [];

          // 1. Multi-frame animated sheets (0..3)
          if (json.vehicles && typeof json.vehicles === 'object') {
            Object.keys(json.vehicles).forEach(function (key) {
              var entry = json.vehicles[key];
              if (!entry || !Array.isArray(entry.frames) || entry.frames.length === 0) return;
              var frameTasks = entry.frames.map(function (frameSrc) {
                return createImageLoader(frameSrc);
              });
              tasks.push(
                Promise.all(frameTasks).then(function (imgs) {
                  var allOk = imgs.length > 0 && imgs.every(function (im) { return Boolean(im); });
                  if (allOk) {
                    animFrames[key] = {
                      frames: imgs,
                      fps: typeof entry.fps === 'number' ? entry.fps : 10,
                      w: typeof entry.w === 'number' ? entry.w : null,
                      h: typeof entry.h === 'number' ? entry.h : null,
                      anchorX: typeof entry.anchorX === 'number' ? entry.anchorX : null,
                      anchorY: typeof entry.anchorY === 'number' ? entry.anchorY : null,
                      facing: entry.facing || 'left',
                      ready: true
                    };
                  }
                })
              );
            });
          }

          // 2. Articulated split parts (romork_moto + romork_trailer)
          if (json.split && json.split.romork) {
            var rSplit = json.split.romork;
            var motoSpec = normalizePartSpec(rSplit.moto, rSplit.hitchX);
            var trailerSpec = normalizePartSpec(rSplit.trailer, rSplit.hitchX);
            if (motoSpec && motoSpec.src && trailerSpec && trailerSpec.src) {
              tasks.push(
                Promise.all([createImageLoader(motoSpec.src), createImageLoader(trailerSpec.src)]).then(function (res) {
                  if (res[0] && res[1]) {
                    var baseRig = rigs.romork || DEFAULT_RIGS.romork;
                    splitParts.romork = {
                      moto: {
                        img: res[0],
                        w: motoSpec.w || res[0].naturalWidth || baseRig.w,
                        h: motoSpec.h || res[0].naturalHeight || baseRig.h,
                        anchorX: motoSpec.anchorX,
                        anchorY: motoSpec.anchorY,
                        facing: motoSpec.facing
                      },
                      trailer: {
                        img: res[1],
                        w: trailerSpec.w || res[1].naturalWidth || baseRig.w,
                        h: trailerSpec.h || res[1].naturalHeight || baseRig.h,
                        anchorX: trailerSpec.anchorX,
                        anchorY: trailerSpec.anchorY,
                        facing: trailerSpec.facing
                      },
                      hitchX: typeof rSplit.hitchX === 'number'
                        ? rSplit.hitchX
                        : (typeof baseRig.hitchX === 'number' ? baseRig.hitchX : 0.42),
                      ready: true
                    };
                  }
                })
              );
            }
          }

          Promise.all(tasks).then(function () {
            manifestLoaded = true;
            resolve(json);
          });
        })
        .catch(function () {
          manifestLoaded = true;
          resolve(null);
        });
    });

    if (!url) manifestPromise = p;
    return p;
  }

  // ---------------------------------------------------------------------------
  // Layer Helpers (drawn in local sprite space OR world space as noted)
  // ---------------------------------------------------------------------------
  function drawHeadlightCones(ctx, rig, feel, lx, ly, drawW, drawH, duskFactor, honkFlash, isMoving, time, seed) {
    if (!rig || !Array.isArray(rig.headlights) || rig.headlights.length === 0) return;
    if (typeof ctx.createLinearGradient !== 'function') return;

    var baseAlpha = 0.11 + duskFactor * 0.34 + honkFlash * 0.28;
    if (!isMoving) baseAlpha *= 0.65;
    if (baseAlpha <= 0.02) return;

    var flicker = 0.94 + 0.06 * Math.sin(time * 21 + seed * 17.3);
    var coneLen = drawW * (feel.coneLen || 1.05) * (0.72 + duskFactor * 0.45 + honkFlash * 0.25);
    var spread = drawH * (feel.coneSpread || 0.34) * (0.85 + duskFactor * 0.25);

    ctx.save();
    // In local unflipped sprite space, vehicle faces LEFT (-X)
    for (var i = 0; i < rig.headlights.length; i++) {
      var hl = rig.headlights[i];
      var hx = lx + hl.x * drawW;
      var hy = ly + hl.y * drawH;
      var a = clamp(baseAlpha * flicker * (i === 0 ? 1.0 : 0.72), 0, 0.62);

      var grad = ctx.createLinearGradient(hx, hy, hx - coneLen, hy + spread * 0.28);
      grad.addColorStop(0, 'rgba(255, 240, 178, ' + a.toFixed(3) + ')');
      grad.addColorStop(0.45, 'rgba(255, 224, 132, ' + (a * 0.42).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(255, 210, 110, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy - Math.max(3, hl.r * drawH * 0.35));
      ctx.lineTo(hx - coneLen, hy - spread * 0.42 + spread * 0.22);
      ctx.lineTo(hx - coneLen, hy + spread * 0.72 + spread * 0.14);
      ctx.lineTo(hx + 2, hy + Math.max(3, hl.r * drawH * 0.35));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSpeedStreaks(ctx, typeKey, feel, lx, ly, drawW, drawH, speed, speedRatio, time, seed) {
    if (!feel || !feel.streaks) return;
    if (speed < 1.8 && speedRatio < 1.05) return;

    var count = feel.streakCount || 3;
    var intensity = clamp((speed - 1.5) / 3.0 + (speedRatio - 0.95) * 0.45, 0.18, 0.85);
    var tailX = lx + drawW * 0.92;
    var strokeBase = typeKey === 'youngster_samurai' ? '255, 232, 168' : '255, 248, 228';

    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 0; i < count; i++) {
      var laneFrac = (i + 0.5) / count;
      var sy = ly + drawH * (0.28 + laneFrac * 0.46);
      var cycle = ((time * (6.2 + i * 1.1) + seed * 9.1 + i * 0.37) % 1);
      var len = drawW * (0.22 + 0.28 * (1 - cycle)) * (0.7 + intensity * 0.5);
      var sx = tailX + cycle * drawW * 0.45;
      var alpha = intensity * (1 - cycle) * 0.52;
      if (alpha <= 0.02) continue;

      ctx.strokeStyle = 'rgba(' + strokeBase + ', ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = typeKey === 'youngster_samurai' ? 2.2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy - len * 0.06);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHonkRing(ctx, rig, lx, ly, drawW, drawH, honkFlash) {
    if (honkFlash <= 0.02) return;
    var hl = (rig && rig.headlights && rig.headlights[0]) || { x: 0.14, y: 0.55 };
    var cx = lx + hl.x * drawW - 6;
    var cy = ly + hl.y * drawH - 6;
    var prog = 1 - clamp(honkFlash, 0, 1);
    var r = 10 + prog * drawW * 0.42;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 230, 110, ' + (honkFlash * 0.85).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1.5, 4.2 * honkFlash);
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 224, ' + (honkFlash * 0.65).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1, 2.5 * honkFlash);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.66, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();
    ctx.restore();
  }

  function drawSpinningWheels(ctx, rig, lx, ly, drawW, drawH, wheelPhase, hasBakedFrames) {
    if (!rig || !Array.isArray(rig.wheels) || rig.wheels.length === 0) return;

    for (var i = 0; i < rig.wheels.length; i++) {
      var w = rig.wheels[i];
      var cx = lx + w.cx * drawW;
      var cy = ly + w.cy * drawH;
      var rx = Math.max(3, w.rx * drawW);
      var ry = Math.max(3, w.ry * drawH);
      var tiltRad = ((w.angleDeg || 0) * Math.PI) / 180;
      var spokes = w.spokes || (w.style === 'spoke' ? 6 : 5);
      // Local space faces LEFT (-X), so counter-clockwise spin rolls visually forward!
      var rot = -wheelPhase * (w.style === 'lug' ? 0.92 : 1.0);

      ctx.save();
      ctx.translate(cx, cy);
      if (tiltRad) ctx.rotate(tiltRad);

      if (hasBakedFrames) {
        // Subtle specular rim glint over baked pixel animation frames so motion shimmers
        var glintAng = rot * 1.25;
        var gx = Math.cos(glintAng) * rx * 0.42;
        var gy = Math.sin(glintAng) * ry * 0.42;
        ctx.fillStyle = 'rgba(255, 252, 232, 0.42)';
        ctx.beginPath();
        safeEllipse(ctx, gx, gy, Math.max(1.5, rx * 0.22), Math.max(1.2, ry * 0.14), glintAng);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 248, 220, 0.22)';
        ctx.lineWidth = Math.max(1.0, Math.min(rx, ry) * 0.14);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(rx, ry) * 0.52, glintAng - 0.55, glintAng + 0.55);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Full procedural isometric spinning wheel overlay when using base PNG
      var rimRx = rx * 0.62;
      var rimRy = ry * 0.62;

      // Subtle inner dark tire sheen
      ctx.fillStyle = 'rgba(24, 24, 28, 0.28)';
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, rimRx * 1.08, rimRy * 1.08, 0);
      ctx.fill();

      // Rotating tire tread notches on outer ring
      ctx.strokeStyle = 'rgba(18, 18, 22, 0.42)';
      ctx.lineWidth = Math.max(1.2, Math.min(rx, ry) * 0.18);
      for (var t = 0; t < 4; t++) {
        var ta = rot + (t * Math.PI) / 2;
        var tx = Math.cos(ta) * rx * 0.84;
        var ty = Math.sin(ta) * ry * 0.84;
        ctx.beginPath();
        ctx.moveTo(tx * 0.90, ty * 0.90);
        ctx.lineTo(tx * 1.04, ty * 1.04);
        ctx.stroke();
      }

      if (w.style === 'spoke') {
        ctx.strokeStyle = w.hubColor || '#E4E7EC';
        ctx.lineWidth = Math.max(1.0, Math.min(rx, ry) * 0.14);
        ctx.lineCap = 'round';
        for (var s = 0; s < spokes; s++) {
          var sa = rot + (s * Math.PI * 2) / spokes;
          var sx = Math.cos(sa) * rimRx * 0.95;
          var sy = Math.sin(sa) * rimRy * 0.95;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      } else if (w.style === 'lug') {
        // Heavy truck cargo lug bolts + crosshair dish
        ctx.strokeStyle = 'rgba(42, 46, 54, 0.55)';
        ctx.lineWidth = Math.max(1.2, Math.min(rx, ry) * 0.16);
        for (var l = 0; l < 2; l++) {
          var la = rot + l * Math.PI * 0.5;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(la) * rimRx * 0.72, -Math.sin(la) * rimRy * 0.72);
          ctx.lineTo(Math.cos(la) * rimRx * 0.72, Math.sin(la) * rimRy * 0.72);
          ctx.stroke();
        }
        ctx.fillStyle = w.hubColor || '#CFD4DC';
        for (var b = 0; b < spokes; b++) {
          var ba = rot + (b * Math.PI * 2) / spokes;
          ctx.beginPath();
          safeEllipse(ctx, Math.cos(ba) * rimRx * 0.55, Math.sin(ba) * rimRy * 0.55, Math.max(1.1, rx * 0.11), Math.max(1.1, ry * 0.11), 0);
          ctx.fill();
        }
      } else {
        // Classic Camry / TukTuk / Romork alloy rim blades
        ctx.strokeStyle = w.rimColor || '#3B3F47';
        ctx.lineWidth = Math.max(1.3, Math.min(rx, ry) * 0.18);
        for (var a = 0; a < spokes; a++) {
          var aa = rot + (a * Math.PI * 2) / spokes;
          ctx.beginPath();
          ctx.moveTo(Math.cos(aa) * rimRx * 0.24, Math.sin(aa) * rimRy * 0.24);
          ctx.lineTo(Math.cos(aa) * rimRx * 0.92, Math.sin(aa) * rimRy * 0.92);
          ctx.stroke();
        }
        // Subtle bright swept blade glint
        var hAng = rot;
        ctx.fillStyle = 'rgba(255, 252, 236, 0.55)';
        ctx.beginPath();
        safeEllipse(ctx, Math.cos(hAng) * rimRx * 0.48, Math.sin(hAng) * rimRy * 0.48, Math.max(1.4, rx * 0.18), Math.max(1.2, ry * 0.14), hAng);
        ctx.fill();
      }

      // Crisp center hub cap dot
      ctx.fillStyle = w.hubColor || '#D8DCE2';
      ctx.beginPath();
      safeEllipse(ctx, 0, 0, Math.max(1.6, rx * 0.20), Math.max(1.6, ry * 0.20), 0);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawWindshieldSheen(ctx, rig, lx, ly, drawW, drawH, time, seed) {
    if (!rig || !rig.windshield) return;
    var ws = rig.windshield;
    var x1 = lx + ws.x1 * drawW;
    var y1 = ly + ws.y1 * drawH;
    var w = Math.max(6, (ws.x2 - ws.x1) * drawW);
    var h = Math.max(6, (ws.y2 - ws.y1) * drawH);

    // Sweeps every ~3.2s, pauses between glints so it feels refined & natural
    var cycle = ((time * 0.34 + seed * 5.7) % 1.0);
    if (cycle > 0.36) return;
    var u = cycle / 0.36; // 0 -> 1 glide across glass

    ctx.save();
    if (typeof ctx.clip === 'function') {
      ctx.beginPath();
      ctx.rect(x1, y1, w, h);
      ctx.clip();
    }
    var bandX = x1 - w * 0.4 + u * (w * 1.8);
    var bandW = Math.max(5, w * 0.24);
    ctx.fillStyle = 'rgba(255, 253, 240, 0.34)';
    ctx.beginPath();
    ctx.moveTo(bandX, y1 + h + 2);
    ctx.lineTo(bandX + bandW * 0.55, y1 + h + 2);
    ctx.lineTo(bandX + bandW * 1.45, y1 - 2);
    ctx.lineTo(bandX + bandW * 0.90, y1 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLightsGlow(ctx, rig, lx, ly, drawW, drawH, duskFactor, honkFlash, speedRatio, time, seed) {
    if (!rig) return;
    var hasRadGrad = typeof ctx.createRadialGradient === 'function';

    // Warm headlamp bulb flares
    if (Array.isArray(rig.headlights)) {
      var hAlpha = clamp(0.18 + duskFactor * 0.52 + honkFlash * 0.42, 0, 0.92);
      if (hAlpha > 0.04) {
        for (var i = 0; i < rig.headlights.length; i++) {
          var hl = rig.headlights[i];
          var hx = lx + hl.x * drawW;
          var hy = ly + hl.y * drawH;
          var hr = Math.max(4, hl.r * Math.min(drawW, drawH) * (1.2 + duskFactor * 0.65 + honkFlash * 0.5));
          if (hasRadGrad) {
            var hg = ctx.createRadialGradient(hx, hy, 1, hx, hy, hr);
            hg.addColorStop(0, 'rgba(255, 250, 214, ' + hAlpha.toFixed(3) + ')');
            hg.addColorStop(0.5, 'rgba(255, 224, 132, ' + (hAlpha * 0.45).toFixed(3) + ')');
            hg.addColorStop(1, 'rgba(255, 210, 96, 0)');
            ctx.fillStyle = hg;
          } else {
            ctx.fillStyle = 'rgba(255, 240, 178, ' + (hAlpha * 0.5).toFixed(3) + ')';
          }
          ctx.beginPath();
          ctx.arc(hx, hy, hr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Warm tail-light brake glow pulses
    if (Array.isArray(rig.taillights)) {
      var braking = speedRatio < 0.97 ? (0.97 - speedRatio) * 6.5 : 0;
      var pulse = 0.8 + 0.2 * Math.sin(time * 5.2 + seed * 11.4);
      var tAlpha = clamp((0.22 + duskFactor * 0.45 + braking) * pulse, 0.14, 0.88);
      for (var j = 0; j < rig.taillights.length; j++) {
        var tl = rig.taillights[j];
        var tx = lx + tl.x * drawW;
        var ty = ly + tl.y * drawH;
        var tr = Math.max(4, tl.r * Math.min(drawW, drawH) * (1.35 + duskFactor * 0.55 + braking * 0.35));
        if (hasRadGrad) {
          var tg = ctx.createRadialGradient(tx, ty, 1, tx, ty, tr);
          tg.addColorStop(0, 'rgba(255, 96, 72, ' + tAlpha.toFixed(3) + ')');
          tg.addColorStop(0.5, 'rgba(220, 48, 36, ' + (tAlpha * 0.45).toFixed(3) + ')');
          tg.addColorStop(1, 'rgba(200, 32, 24, 0)');
          ctx.fillStyle = tg;
        } else {
          ctx.fillStyle = 'rgba(255, 86, 60, ' + (tAlpha * 0.5).toFixed(3) + ')';
        }
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSwordGlint(ctx, rig, lx, ly, drawW, drawH, time, seed, boost) {
    if (!rig || !rig.sword) return;
    var sw = rig.sword;
    var px = lx + sw.pivotX * drawW;
    var py = ly + sw.pivotY * drawH;
    var tx = lx + sw.tipX * drawW;
    var ty = ly + sw.tipY * drawH;

    var cycle = ((time * 0.95 + seed * 3.1) % 1.0);
    var pos = clamp(cycle * 1.45, 0, 1);
    var gx = lerp(px, tx, pos);
    var gy = lerp(py, ty, pos);
    var strength = (boost || 0) + (cycle < 0.72 ? Math.sin((cycle / 0.72) * Math.PI) : 0);

    ctx.save();
    // Subtle blade edge sheen line
    ctx.strokeStyle = 'rgba(240, 250, 255, ' + clamp(0.28 + strength * 0.45, 0, 0.85).toFixed(3) + ')';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lerp(px, tx, 0.18), lerp(py, ty, 0.18));
    ctx.lineTo(tx, ty);
    ctx.stroke();

    // Sliding bright glint spark along the blade
    if (strength > 0.12) {
      var sr = (4.5 + strength * 4.5);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + clamp(strength * 0.92, 0, 1).toFixed(3) + ')';
      drawStarShape(ctx, gx, gy, 4, sr, sr * 0.28);
      ctx.fill();
    }

    // Crisp constant tip twinkle when boosted or on peaks
    var twinkle = Math.max(0, Math.sin(time * 7.8 + seed * 9.0));
    if (twinkle > 0.55 || boost > 0.2) {
      var tr = 3.5 + (twinkle - 0.55) * 9.5 + (boost || 0) * 5;
      ctx.fillStyle = 'rgba(255, 246, 198, ' + clamp(0.65 + (boost || 0) * 0.35, 0, 1).toFixed(3) + ')';
      drawStarShape(ctx, tx, ty, 4, tr, tr * 0.26);
      ctx.fill();
    }
    ctx.restore();
  }

  function maybeEmitExhaust(emitParticle, veh, rig, feel, drawX, drawY, drawW, drawH, anchorX, anchorY, dir, flip, time, isMoving, bounceY) {
    if (typeof emitParticle !== 'function' || !isMoving || !rig || !Array.isArray(rig.exhaust)) return;
    var id = veh.id != null ? String(veh.id) : (veh.typeKey + '_' + (veh.row || 0));
    var interval = feel.exhaustInterval || 0.30;
    var last = lastEmitByVeh[id];
    if (last != null && time - last < interval) return;
    // Also tolerate clock resets gracefully
    if (last != null && time < last) lastEmitByVeh[id] = time;
    lastEmitByVeh[id] = time;
    pruneEmitCache(time);

    var lx = -drawW * anchorX;
    var ly = -drawH * anchorY;
    var exSign = flip ? -1 : 1;

    for (var i = 0; i < rig.exhaust.length; i++) {
      var ex = rig.exhaust[i];
      var strength = ex.strength || 1.0;
      var localX = lx + ex.x * drawW;
      var localY = ly + ex.y * drawH;
      var wx = drawX + localX * exSign;
      var wy = drawY + bounceY + localY;

      emitParticle({
        kind: 'exhaust',
        x: wx,
        y: wy,
        vx: -dir * (18 + Math.random() * 14) * Math.min(1.4, strength),
        vy: -(8 + Math.random() * 10),
        r: (feel.exhaustR || 4.5) * (0.75 + strength * 0.3),
        color: feel.exhaustColor || '#E6D9C3',
        alpha: clamp(0.45 * strength, 0.24, 0.65),
        life: 0.38 + Math.random() * 0.22,
        row: veh.row,
        col: (veh.x != null ? veh.x : 0) - dir * 0.55,
        dir: dir,
        vehicleType: veh.typeKey || 'tuktuk'
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Primary Vehicle Renderer
  // ---------------------------------------------------------------------------
  function drawVehicle(ctx, opts) {
    if (!ctx || !opts || !opts.sprite || !opts.sprite.img) return false;
    var veh = opts.veh || {};
    var sprite = opts.sprite;
    var typeKey = veh.typeKey || veh.spriteKey || 'tuktuk';
    var rig = rigs[typeKey] || DEFAULT_RIGS[typeKey] || DEFAULT_RIGS.tuktuk;
    var feel = VEHICLE_FEEL[typeKey] || VEHICLE_FEEL.tuktuk;

    var drawX = typeof opts.drawX === 'number' ? opts.drawX : 0;
    var drawY = typeof opts.drawY === 'number' ? opts.drawY : 0;
    var drawW = typeof opts.drawW === 'number' ? opts.drawW : (sprite.w || 96);
    var drawH = typeof opts.drawH === 'number' ? opts.drawH : (sprite.h || 72);
    var time = typeof opts.time === 'number' ? opts.time : 0;
    var duskFactor = clamp(typeof opts.duskFactor === 'number' ? opts.duskFactor : 0, 0, 1);
    var isMoving = opts.isMoving !== false;
    var seed = hashId(veh.id != null ? veh.id : (typeKey + '_' + (veh.row || 0)));

    var dir = (veh.dir != null ? veh.dir : (veh.direction != null ? veh.direction : -1)) >= 0 ? 1 : -1;
    var baseFacing = sprite.facing || 'left';
    var flip = (dir > 0 && baseFacing === 'left') || (dir < 0 && baseFacing === 'right');

    var speed = Math.abs(typeof veh.speed === 'number' ? veh.speed : 2.0);
    var speedRatio = typeof veh.speedRatio === 'number' ? veh.speedRatio : 1.0;
    var honkFlash = clamp(typeof veh.honkFlash === 'number' ? veh.honkFlash : 0, 0, 1);

    // Derive continuous phases gracefully if caller/engine doesn't supply them
    var wheelPhase = typeof veh.wheelPhase === 'number'
      ? veh.wheelPhase
      : (isMoving ? time * (3.6 + speed * 2.15) * (feel.wheelSpinScale || 1.0) : 0);
    var animPhase = typeof veh.animPhase === 'number'
      ? veh.animPhase
      : time * ((rig.suspension && rig.suspension.freq) || 7.0) + seed * Math.PI * 2;

    // Determine whether multi-frame sprite sheet is ready for this vehicle
    var animEntry = animFrames[typeKey];
    var hasBaked = Boolean(animEntry && animEntry.ready && animEntry.frames && animEntry.frames.length > 0);

    var bodyImg = sprite.img;
    var anchorX = typeof sprite.anchorX === 'number' ? sprite.anchorX : (typeof rig.anchorX === 'number' ? rig.anchorX : 0.5);
    var anchorY = typeof sprite.anchorY === 'number' ? sprite.anchorY : (typeof rig.anchorY === 'number' ? rig.anchorY : 0.9);
    var bodyDrawW = drawW;
    var bodyDrawH = drawH;
    var bodyAnchorX = anchorX;
    var bodyAnchorY = anchorY;

    if (hasBaked) {
      var frameCount = animEntry.frames.length;
      var fps = animEntry.fps || 10;
      var rawIdx = isMoving
        ? (typeof veh.wheelPhase === 'number' ? Math.floor(Math.abs(veh.wheelPhase) * 0.95) : Math.floor(time * fps + seed * frameCount))
        : 0;
      var frameIdx = ((rawIdx % frameCount) + frameCount) % frameCount;
      var candidate = animEntry.frames[frameIdx];
      if (isImgReady(candidate)) {
        bodyImg = candidate;
        // Scale padded animated canvas proportionally so baked sprites keep exact 1:1 size
        // while rig overlays (wheels, lights, windshield, sword) stay locked to base rect!
        var baseW = (typeof sprite.w === 'number' && sprite.w > 0) ? sprite.w : (rig.w || 0);
        var baseH = (typeof sprite.h === 'number' && sprite.h > 0) ? sprite.h : (rig.h || 0);
        if (animEntry.w && baseW > 0) bodyDrawW = drawW * (animEntry.w / baseW);
        if (animEntry.h && baseH > 0) bodyDrawH = drawH * (animEntry.h / baseH);
        if (typeof animEntry.anchorX === 'number') bodyAnchorX = animEntry.anchorX;
        if (typeof animEntry.anchorY === 'number') bodyAnchorY = animEntry.anchorY;
      } else {
        hasBaked = false;
      }
    }

    // Smooth grounded glide along the street: wheels stay planted flat on the asphalt (zero bounce/pitch lift!)
    var totalBounceY = 0;
    var pitchRad = 0;

    var lx = -drawW * anchorX;
    var ly = -drawH * anchorY;

    ctx.save();
    setSmoothQuality(ctx);
    ctx.translate(drawX, drawY);
    if (flip) ctx.scale(-1, 1);

    // Layer 1: Soft headlight beam cones extending forward (-X in local facing-left space)
    drawHeadlightCones(ctx, rig, feel, lx, ly, drawW, drawH, duskFactor, honkFlash, isMoving, time, seed);

    // Layer 2: Speed streaks trailing behind fast vehicles (+X in local facing-left space)
    if (isMoving) {
      drawSpeedStreaks(ctx, typeKey, feel, lx, ly, drawW, drawH, speed, speedRatio, time, seed);
    }

    // Layer 3: Honk ring burst around front nose (no vertical jump)
    if (honkFlash > 0.01) {
      drawHonkRing(ctx, rig, lx, ly, drawW, drawH, honkFlash);
    }

    // Layer 4: Vehicle Body (prefer grounded 4-frame animated sheet; articulated split only if sheet missing)
    var romorkSplit = (typeKey === 'romork' && !hasBaked) ? splitParts.romork : null;
    if (romorkSplit && romorkSplit.ready && isImgReady(romorkSplit.moto.img) && isImgReady(romorkSplit.trailer.img)) {
      var drawSplitPart = function (part) {
        if (part.w && part.h && rig.w && rig.h && (Math.abs(part.w - rig.w) > 2 || Math.abs(part.h - rig.h) > 2)) {
          var pw = (part.w / rig.w) * drawW;
          var ph = (part.h / rig.h) * drawH;
          var pax = typeof part.anchorX === 'number' ? part.anchorX : anchorX;
          var pay = typeof part.anchorY === 'number' ? part.anchorY : anchorY;
          ctx.drawImage(part.img, -pw * pax, -ph * pay, pw, ph);
        } else {
          ctx.drawImage(part.img, lx, ly, drawW, drawH);
        }
      };

      // Rear canopy trailer grounded flat
      drawSplitPart(romorkSplit.trailer);
      // Front pulling moto grounded flat
      drawSplitPart(romorkSplit.moto);
    } else {
      // Single animated frame or base sprite (preserves exact scale for padded anim sheets)
      ctx.drawImage(bodyImg, -bodyDrawW * bodyAnchorX, -bodyDrawH * bodyAnchorY, bodyDrawW, bodyDrawH);
    }

    // Layer 5: Spinning isometric wheels (full procedural OR subtle shimmer on baked frames)
    drawSpinningWheels(ctx, rig, lx, ly, drawW, drawH, wheelPhase, hasBaked);

    // Layer 6: Windshield specular sheen sweep (camry, truck, tuktuk)
    drawWindshieldSheen(ctx, rig, lx, ly, drawW, drawH, time, seed);

    // Layer 7: Warm headlamp bulb flares & brake tail-light glows
    drawLightsGlow(ctx, rig, lx, ly, drawW, drawH, duskFactor, honkFlash, speedRatio, time, seed);

    // Layer 8: Steav / youngster_samurai signature katana highlight & spark!
    if (typeKey === 'youngster_samurai') {
      drawSwordGlint(ctx, rig, lx, ly, drawW, drawH, time, seed, honkFlash * 0.6);
    }

    ctx.restore();

    // Layer 9: Throttled exhaust puffs in world coordinates
    maybeEmitExhaust(opts.emitParticle, veh, rig, feel, drawX, drawY, drawW, drawH, anchorX, anchorY, dir, flip, time, isMoving, totalBounceY);

    return true;
  }

  // ---------------------------------------------------------------------------
  // Playable Character Pose & Extras (Monk, Stray Dog, Steav)
  // ---------------------------------------------------------------------------
  function getPlayerTransform(player, time) {
    var t = typeof time === 'number' ? time : 0;
    var p = player || {};
    var charId = p.charId || p.spriteKey || 'monk';
    var isSteav = charId === 'steav' || p.spriteKey === 'youngster_samurai' || charId === 'youngster_samurai';
    var isDog = charId === 'stray_dog' || p.spriteKey === 'stray_dog';
    var hopP = typeof p.hopProgress === 'number' ? p.hopProgress : 0;
    var isHopping = hopP > 0.001 && hopP < 0.999;
    var facingRight = p.facing === 'right';
    var facingSign = facingRight ? 1 : -1;

    var scaleX = 1;
    var scaleY = 1;
    var tiltRad = 0;
    var bobY = 0;
    var frameIndex = 0;

    if (p.dead) {
      if (p.deathReason === 'water') {
        return { tiltRad: 0, scaleX: 1.06, scaleY: 0.62, bobY: 12, frameIndex: 0 };
      }
      return { tiltRad: 0, scaleX: 1.36, scaleY: 0.34, bobY: 4, frameIndex: 0 };
    }

    var hopSin = isHopping ? Math.sin(hopP * Math.PI) : 0;

    if (isSteav) {
      // Tires planted when idle; fun mini-wheelie only while hopping through the air!
      bobY = isHopping ? -hopSin * 2.0 : 0;
      if (isHopping) {
        // Lift front wheel into travel direction! (facing left => positive CW lifts left/front side up)
        tiltRad = -facingSign * hopSin * 0.23;
        scaleY = 1 + hopSin * 0.08;
        scaleX = 1 - hopSin * 0.05;
        frameIndex = Math.floor(hopP * 4) % 4;
      } else {
        tiltRad = 0;
        frameIndex = Math.floor(t * 6) % 4;
      }
    } else if (isDog) {
      // Perky tail-wagging trot & springy hop!
      bobY = isHopping ? 0 : Math.abs(Math.sin(t * 6.4)) * -2.8;
      if (isHopping) {
        tiltRad = facingSign * (0.14 * Math.sin(hopP * Math.PI));
        scaleY = 1 + hopSin * 0.16;
        scaleX = 1 - hopSin * 0.10;
        frameIndex = Math.floor(hopP * 4) % 4;
      } else {
        tiltRad = Math.sin(t * 8.2) * 0.045;
      }
    } else {
      // Monk: serene breathing bob & graceful sway
      bobY = isHopping ? 0 : Math.sin(t * 4.2) * 2.1;
      if (isHopping) {
        tiltRad = facingSign * (0.075 * hopSin);
        scaleY = 1 + hopSin * 0.11;
        scaleX = 1 - hopSin * 0.07;
      } else {
        tiltRad = Math.sin(t * 2.6) * 0.025;
      }
    }

    // Respect engine squash/stretch cleanly if supplied
    if (typeof p.squash === 'number' && Math.abs(p.squash - 1) > 0.004) {
      var sq = clamp(p.squash, 0.55, 1.45);
      scaleY = sq;
      scaleX = clamp(1 / Math.sqrt(sq), 0.72, 1.38);
    }

    return {
      tiltRad: tiltRad,
      scaleX: scaleX,
      scaleY: scaleY,
      bobY: bobY,
      frameIndex: frameIndex
    };
  }

  function drawPlayerExtras(ctx, opts) {
    if (!ctx || !opts) return;
    var p = opts.player || {};
    if (p.dead) return;

    var charId = p.charId || p.spriteKey || 'monk';
    var isSteav = charId === 'steav' || p.spriteKey === 'youngster_samurai' || charId === 'youngster_samurai';
    var isDog = charId === 'stray_dog' || p.spriteKey === 'stray_dog';
    var time = typeof opts.time === 'number' ? opts.time : 0;
    var duskFactor = clamp(typeof opts.duskFactor === 'number' ? opts.duskFactor : 0, 0, 1);
    var drawX = typeof opts.drawX === 'number' ? opts.drawX : 0;
    var drawY = typeof opts.drawY === 'number' ? opts.drawY : 0;
    var drawW = typeof opts.drawW === 'number' ? opts.drawW : 64;
    var drawH = typeof opts.drawH === 'number' ? opts.drawH : 84;
    var hopP = typeof opts.hopProgress === 'number' ? opts.hopProgress : (p.hopProgress || 0);
    var isHopping = typeof opts.isHopping === 'boolean' ? opts.isHopping : (hopP > 0.001 && hopP < 0.999);
    var facing = opts.facing || p.facing || 'left';
    var flip = facing === 'right';
    var tilt = typeof opts.tilt === 'number' ? opts.tilt : 0;
    var scaleX = typeof opts.scaleX === 'number' ? opts.scaleX : 1;
    var scaleY = typeof opts.scaleY === 'number' ? opts.scaleY : 1;
    var sprite = opts.sprite || {};
    var anchorX = typeof sprite.anchorX === 'number' ? sprite.anchorX : 0.45;
    var anchorY = typeof sprite.anchorY === 'number' ? sprite.anchorY : 0.92;
    var emitParticle = opts.emitParticle;

    ctx.save();
    ctx.translate(drawX, drawY);
    if (tilt) ctx.rotate(tilt);
    ctx.scale((flip ? -1 : 1) * scaleX, scaleY);
    var lx = -drawW * anchorX;
    var ly = -drawH * anchorY;

    if (isSteav) {
      var rig = rigs.youngster_samurai || DEFAULT_RIGS.youngster_samurai;
      var feel = VEHICLE_FEEL.youngster_samurai;
      var wheelPhase = time * (isHopping ? 18.5 : 8.0);

      // Subtle headlight glow ahead of Steav's Honda Dream
      drawHeadlightCones(ctx, rig, feel, lx, ly, drawW, drawH, duskFactor * 0.85 + 0.15, isHopping ? 0.25 : 0, true, time, 0.42);

      // Speed streaks while hopping!
      if (isHopping) {
        drawSpeedStreaks(ctx, 'youngster_samurai', feel, lx, ly, drawW, drawH, 4.4, 1.35, time, 0.12);
      }

      // Rotating spoked wheels
      drawSpinningWheels(ctx, rig, lx, ly, drawW, drawH, wheelPhase, false);

      // Gleaming katana highlight sweep
      drawSwordGlint(ctx, rig, lx, ly, drawW, drawH, time, 0.35, isHopping ? 0.95 : 0.15);

      // Dramatic comic katana *SHING!* slash arc mid-hop!
      if (isHopping && hopP > 0.10 && hopP < 0.82) {
        var arcT = (hopP - 0.10) / 0.72;
        var arcAlpha = Math.sin(arcT * Math.PI);
        var sw = rig.sword || { pivotX: 0.275, pivotY: 0.265, tipX: 0.495, tipY: 0.015 };
        var scx = lx + sw.pivotX * drawW - 6;
        var scy = ly + sw.pivotY * drawH - 2;
        var arcR = Math.max(drawW, drawH) * 0.44;
        var startAng = -Math.PI * 0.92 + arcT * 0.55;
        var endAng = startAng + Math.PI * 0.52;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 252, 232, ' + (arcAlpha * 0.92).toFixed(3) + ')';
        ctx.lineWidth = 4.6 * arcAlpha + 1.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(scx, scy, arcR, startAng, endAng);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(235, 198, 72, ' + (arcAlpha * 0.65).toFixed(3) + ')';
        ctx.lineWidth = 2.0 * arcAlpha;
        ctx.beginPath();
        ctx.arc(scx, scy, arcR + 4, startAng + 0.12, endAng - 0.05);
        ctx.stroke();
        ctx.restore();
      }

      // Throttled exhaust / dust puff on hop
      if (isHopping && typeof emitParticle === 'function' && (time - lastPlayerEmit > 0.09 || time < lastPlayerEmit)) {
        lastPlayerEmit = time;
        emitParticle({
          kind: 'exhaust',
          x: drawX + (flip ? -1 : 1) * drawW * 0.46,
          y: drawY - drawH * 0.22,
          vx: (flip ? -1 : 1) * 28,
          vy: -12,
          r: 3.8,
          color: '#EBD9C4',
          alpha: 0.48,
          life: 0.34,
          row: p.visualRow != null ? p.visualRow : p.row,
          col: p.visualCol != null ? p.visualCol : p.col
        });
      }
    } else if (isDog) {
      // Playful wagging tail highlight + bouncy hop dust puff
      var wag = Math.sin(time * (isHopping ? 26 : 12)) * 5.5;
      ctx.save();
      ctx.strokeStyle = '#C99F64';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx + drawW * 0.80, ly + drawH * 0.56);
      ctx.quadraticCurveTo(lx + drawW * 0.94, ly + drawH * 0.44 + wag * 0.5, lx + drawW * 0.98, ly + drawH * 0.34 + wag);
      ctx.stroke();
      ctx.restore();

      if (isHopping && hopP < 0.25 && typeof emitParticle === 'function' && (time - lastPlayerEmit > 0.14 || time < lastPlayerEmit)) {
        lastPlayerEmit = time;
        emitParticle({
          kind: 'dust',
          x: drawX,
          y: drawY - 2,
          vx: (flip ? -1 : 1) * 14,
          vy: -6,
          r: 4.0,
          color: '#E8D4B4',
          alpha: 0.42,
          life: 0.32,
          row: p.visualRow != null ? p.visualRow : p.row,
          col: p.visualCol != null ? p.visualCol : p.col
        });
      }
    } else {
      // Buddhist Monk: warm saffron aura glow + serene dust shimmer
      var auraAlpha = 0.16 + duskFactor * 0.22 + (isHopping ? 0.10 : 0);
      var auraPulse = 0.88 + 0.12 * Math.sin(time * 3.8);
      var gx = lx + drawW * 0.5;
      var gy = ly + drawH * 0.55;
      var gr = Math.max(drawW, drawH) * 0.58 * auraPulse;
      if (typeof ctx.createRadialGradient === 'function') {
        var grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, 'rgba(255, 206, 92, ' + auraAlpha.toFixed(3) + ')');
        grad.addColorStop(0.6, 'rgba(242, 168, 52, ' + (auraAlpha * 0.38).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(242, 168, 52, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Public API Export
  // ---------------------------------------------------------------------------
  SS.vehicleAnim = {
    loadRigs: loadRigs,
    loadAnimManifest: loadAnimManifest,
    drawVehicle: drawVehicle,
    drawPlayerExtras: drawPlayerExtras,
    getPlayerTransform: getPlayerTransform,
    hasRig: function (key) {
      return Boolean(key && rigs[key]);
    },
    hasAnimFrames: function (key) {
      return Boolean(key && animFrames[key] && animFrames[key].ready && animFrames[key].frames.length > 0);
    },
    hasSplitRomork: function () {
      return Boolean(splitParts.romork && splitParts.romork.ready);
    },
    isReady: function () {
      return Boolean(rigs && rigs.tuktuk);
    },
    isRigsLoaded: function () {
      return rigsLoaded;
    },
    isManifestLoaded: function () {
      return manifestLoaded;
    },
    getRig: function (key) {
      return key && rigs[key] ? cloneObj(rigs[key]) : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
