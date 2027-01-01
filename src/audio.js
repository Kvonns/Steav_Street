(function () {
  "use strict";

  var SS = (window.SS = window.SS || {});
  var STORAGE_KEY = "steav_street_muted";
  var MUSIC_STORAGE_KEY = "steav_street_music_muted";

  // Warm Cambodian roneat-inspired D major pentatonic scale (Hz)
  var PENTATONIC = [
    293.66, // D4
    329.63, // E4
    392.00, // G4
    440.00, // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00  // A5
  ];

  // Classic gentle Khmer-inspired melodic motif (scale indices, -1 = rest)
  var RONEAT_PATTERN_CALM = [0, -1, 2, 3, -1, 4, 3, -1, 2, -1, 0, -1, 3, 2, -1, -1];
  var RONEAT_PATTERN_MAIN = [0, 2, 3, 4, 5, -1, 4, 3, 2, 3, 4, -1, 5, 4, 2, -1];
  var RONEAT_PATTERN_FEVER = [2, 3, 5, 6, 7, 5, 6, 4, 5, 6, 8, 7, 5, 4, 3, 2];

  var state = {
    ctx: null,
    master: null,
    musicBus: null,
    noiseBuffer: null,
    rainNoiseBuffer: null,
    muted: false,
    musicMuted: false,
    musicIntensity: 0,
    musicStep: 0,
    musicTimer: null,
    weatherId: "clear_morning",
    rainGain: null,
    rainSource: null,
    initialized: false,
    ambientOn: false,
    ambientGain: null,
    ambientSource: null,
    ambientLfo: null,
    ambientTimer: null,
    coinCombo: 0,
    lastCoinAt: 0,
    lastHornAt: 0
  };

  function readSavedBool(key) {
    try {
      return window.localStorage.getItem(key) === "1";
    } catch (_) {
      return false;
    }
  }

  function saveBool(key, val) {
    try {
      window.localStorage.setItem(key, val ? "1" : "0");
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }
  }

  function getAudioContextCtor() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function createNoiseBuffer(ctx, durationSec, smoothing) {
    var length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    var prev = 0;
    var k = smoothing != null ? smoothing : 0.35;
    for (var i = 0; i < length; i++) {
      var white = Math.random() * 2 - 1;
      prev = (prev + k * white) / (1 + k);
      data[i] = prev * 1.65;
    }
    return buffer;
  }

  function ensureContext() {
    if (state.ctx) {
      return state.ctx;
    }
    var Ctor = getAudioContextCtor();
    if (!Ctor) {
      return null;
    }
    try {
      var ctx = new Ctor();
      var compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, ctx.currentTime);
      compressor.release.setValueAtTime(0.14, ctx.currentTime);

      var master = ctx.createGain();
      master.gain.setValueAtTime(state.muted ? 0 : 0.72, ctx.currentTime);

      var musicBus = ctx.createGain();
      musicBus.gain.setValueAtTime(state.musicMuted ? 0 : 0.58, ctx.currentTime);

      musicBus.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      state.ctx = ctx;
      state.master = master;
      state.musicBus = musicBus;
      state.noiseBuffer = createNoiseBuffer(ctx, 1.5, 0.35);
      state.rainNoiseBuffer = createNoiseBuffer(ctx, 2.2, 0.18);
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function canPlay() {
    if (state.muted) return false;
    var ctx = state.ctx;
    if (!ctx || ctx.state !== "running") return false;
    return true;
  }

  function canPlayMusic() {
    return canPlay() && !state.musicMuted && !!state.musicBus;
  }

  function playTone(freq, options) {
    var ctx = state.ctx;
    if (!ctx || !state.master) return;
    var opts = options || {};
    var now = ctx.currentTime + (opts.delay || 0);
    var dur = opts.duration || 0.12;
    var gainPeak = opts.gain != null ? opts.gain : 0.18;
    var attack = opts.attack != null ? opts.attack : 0.005;

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = opts.type || "triangle";
    osc.frequency.setValueAtTime(freq, now);
    if (opts.endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts.filterFreq) {
      var filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || "lowpass";
      filter.frequency.setValueAtTime(opts.filterFreq, now);
      if (opts.q != null) filter.Q.setValueAtTime(opts.q, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(opts.dest || state.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playNoise(options) {
    var ctx = state.ctx;
    if (!ctx || !state.master || !state.noiseBuffer) return;
    var opts = options || {};
    var now = ctx.currentTime + (opts.delay || 0);
    var dur = opts.duration || 0.18;
    var gainPeak = opts.gain != null ? opts.gain : 0.2;

    var src = ctx.createBufferSource();
    src.buffer = opts.buffer || state.noiseBuffer;

    var filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || "bandpass";
    filter.frequency.setValueAtTime(opts.filterFreq || 900, now);
    if (opts.endFreq != null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endFreq), now + dur);
    }
    filter.Q.setValueAtTime(opts.q != null ? opts.q : 1.0, now);

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + (opts.attack || 0.008));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(opts.dest || state.master);

    var offset = Math.random() * 0.4;
    src.start(now, offset, dur + 0.02);
  }

  function playRoneatNote(freq, delay, gainLevel, duration, dest) {
    playTone(freq, {
      type: "sine",
      duration: duration || 0.26,
      delay: delay || 0,
      gain: gainLevel != null ? gainLevel : 0.16,
      attack: 0.003,
      dest: dest
    });
    playTone(freq * 2.0, {
      type: "triangle",
      duration: (duration || 0.26) * 0.45,
      delay: delay || 0,
      gain: (gainLevel != null ? gainLevel : 0.16) * 0.24,
      attack: 0.002,
      dest: dest
    });
  }

  function playChingTick(accent, dest) {
    // Tiny metallic Khmer ching finger-cymbal shimmer
    playTone(accent ? 3320 : 2840, {
      type: "triangle",
      endFreq: accent ? 3180 : 2720,
      duration: accent ? 0.11 : 0.055,
      gain: accent ? 0.032 : 0.02,
      attack: 0.001,
      filterType: "highpass",
      filterFreq: 2100,
      dest: dest
    });
  }

  function playGongPulse(freq, gainLevel, duration, dest) {
    playTone(freq, {
      type: "sine",
      duration: duration || 0.9,
      gain: gainLevel != null ? gainLevel : 0.08,
      attack: 0.015,
      dest: dest
    });
    playTone(freq * 1.5, {
      type: "triangle",
      duration: (duration || 0.9) * 0.5,
      gain: (gainLevel != null ? gainLevel : 0.08) * 0.22,
      attack: 0.02,
      dest: dest
    });
  }

  function getMusicStepMs() {
    if (state.musicIntensity >= 2) return 180; // energetic fever!
    if (state.musicIntensity >= 1) return 245; // joyful street trot
    return 370; // calm floating temple courtyard
  }

  function scheduleMusicLoop() {
    if (state.musicTimer) {
      window.clearTimeout(state.musicTimer);
      state.musicTimer = null;
    }
    if (!state.ambientOn || state.muted || state.musicMuted) return;

    var stepMs = getMusicStepMs();
    state.musicTimer = window.setTimeout(function () {
      state.musicTimer = null;
      if (!state.ambientOn) return;
      if (canPlayMusic()) {
        var idx = state.musicStep % 16;
        var pattern =
          state.musicIntensity >= 2
            ? RONEAT_PATTERN_FEVER
            : state.musicIntensity >= 1
              ? RONEAT_PATTERN_MAIN
              : RONEAT_PATTERN_CALM;
        var noteSlot = pattern[idx];
        if (noteSlot >= 0 && noteSlot < PENTATONIC.length) {
          var level = state.musicIntensity >= 2 ? 0.068 : state.musicIntensity >= 1 ? 0.052 : 0.036;
          playRoneatNote(PENTATONIC[noteSlot], 0, level, state.musicIntensity >= 2 ? 0.24 : 0.42, state.musicBus);
          if (state.musicIntensity >= 2 && idx % 4 === 0) {
            playRoneatNote(PENTATONIC[Math.max(0, noteSlot - 2)], 0, 0.04, 0.2, state.musicBus);
          }
        }
        // Soft gong foundation on bar downbeats
        if (idx === 0 || (state.musicIntensity >= 1 && idx === 8)) {
          playGongPulse(idx === 0 ? 146.83 : 196.0, state.musicIntensity >= 2 ? 0.075 : 0.052, 1.05, state.musicBus);
        }
        // Crisp ching finger-cymbal groove during active play & fever
        if (state.musicIntensity >= 1 && idx % 2 === 0) {
          playChingTick(idx % 4 === 0, state.musicBus);
        } else if (state.musicIntensity >= 2 && idx % 2 === 1) {
          playChingTick(false, state.musicBus);
        }
        state.musicStep = (state.musicStep + 1) % 64;
      }
      scheduleMusicLoop();
    }, stepMs);
  }

  function startAmbientNodes() {
    var ctx = state.ctx;
    if (!ctx || !state.master || !state.noiseBuffer) return;

    if (!state.ambientGain) {
      var ambGain = ctx.createGain();
      ambGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      ambGain.connect(state.master);
      state.ambientGain = ambGain;
    }

    if (!state.ambientSource) {
      var src = ctx.createBufferSource();
      src.buffer = state.noiseBuffer;
      src.loop = true;

      var breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = "bandpass";
      breezeFilter.frequency.setValueAtTime(420, ctx.currentTime);
      breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      var lfo = ctx.createOscillator();
      var lfoGain = ctx.createGain();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
      lfoGain.gain.setValueAtTime(140, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(breezeFilter.frequency);
      lfo.start();

      src.connect(breezeFilter);
      breezeFilter.connect(state.ambientGain);
      src.start();
      state.ambientSource = src;
      state.ambientLfo = lfo;
    }

    var now = ctx.currentTime;
    state.ambientGain.gain.cancelScheduledValues(now);
    state.ambientGain.gain.setTargetAtTime(0.036, now, 0.4);

    updateRainBed();
    if (!state.musicTimer) {
      scheduleMusicLoop();
    }
  }

  function updateRainBed() {
    var ctx = state.ctx;
    if (!ctx || !state.master || !state.rainNoiseBuffer) return;
    var isMonsoon = state.weatherId === "monsoon" && state.ambientOn && !state.muted;

    if (!state.rainGain && isMonsoon) {
      var rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      rGain.connect(state.master);
      state.rainGain = rGain;

      var src = ctx.createBufferSource();
      src.buffer = state.rainNoiseBuffer;
      src.loop = true;

      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1850, ctx.currentTime);

      var hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(340, ctx.currentTime);

      src.connect(lp);
      lp.connect(hp);
      hp.connect(rGain);
      src.start();
      state.rainSource = src;
    }

    if (state.rainGain) {
      var now = ctx.currentTime;
      state.rainGain.gain.cancelScheduledValues(now);
      state.rainGain.gain.setTargetAtTime(isMonsoon ? 0.11 : 0.0001, now, 0.5);
    }
  }

  function stopAmbientNodes() {
    if (state.musicTimer) {
      window.clearTimeout(state.musicTimer);
      state.musicTimer = null;
    }
    if (state.ambientTimer) {
      window.clearInterval(state.ambientTimer);
      state.ambientTimer = null;
    }
    if (state.ambientGain && state.ctx) {
      var now = state.ctx.currentTime;
      state.ambientGain.gain.cancelScheduledValues(now);
      state.ambientGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    if (state.rainGain && state.ctx) {
      var rNow = state.ctx.currentTime;
      state.rainGain.gain.cancelScheduledValues(rNow);
      state.rainGain.gain.setTargetAtTime(0.0001, rNow, 0.35);
    }
  }

  var audio = {
    init: function () {
      if (state.initialized) return audio;
      state.initialized = true;
      state.muted = readSavedBool(STORAGE_KEY);
      state.musicMuted = readSavedBool(MUSIC_STORAGE_KEY);
      return audio;
    },

    unlock: function () {
      if (!state.initialized) audio.init();
      var ctx = ensureContext();
      if (!ctx) return false;
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        ctx.resume().then(function () {
          if (state.ambientOn && !state.muted) {
            startAmbientNodes();
          }
        }).catch(function () {});
      } else if (state.ambientOn && !state.muted) {
        startAmbientNodes();
      }
      return true;
    },

    playHop: function (charId) {
      if (!canPlay()) return;
      var id = charId || "monk";
      var jitter = 0.96 + Math.random() * 0.08;

      if (id === "stray_dog") {
        playTone(340 * jitter, {
          type: "triangle",
          endFreq: 560 * jitter,
          duration: 0.055,
          gain: 0.14,
          attack: 0.004
        });
        playTone(490 * jitter, {
          type: "sine",
          endFreq: 310 * jitter,
          duration: 0.05,
          delay: 0.045,
          gain: 0.085,
          attack: 0.003
        });
      } else if (id === "steav") {
        playTone(155 * jitter, {
          type: "sawtooth",
          endFreq: 315 * jitter,
          duration: 0.085,
          gain: 0.095,
          attack: 0.004,
          filterFreq: 980,
          q: 1.9
        });
        playTone(1760 * jitter, {
          type: "triangle",
          endFreq: 2640 * jitter,
          duration: 0.11,
          delay: 0.022,
          gain: 0.065,
          attack: 0.003,
          filterFreq: 4200,
          filterType: "highpass",
          q: 1.2
        });
        playTone(2349 * jitter, {
          type: "sine",
          endFreq: 1980 * jitter,
          duration: 0.095,
          delay: 0.036,
          gain: 0.04,
          attack: 0.002
        });
      } else if (id === "honda_dream") {
        playTone(125 * jitter, {
          type: "sawtooth",
          endFreq: 210 * jitter,
          duration: 0.085,
          gain: 0.09,
          attack: 0.005,
          filterFreq: 680,
          q: 1.8
        });
        playTone(250 * jitter, {
          type: "triangle",
          endFreq: 195 * jitter,
          duration: 0.055,
          delay: 0.03,
          gain: 0.06,
          attack: 0.004
        });
      } else {
        playTone(260 * jitter, {
          type: "sine",
          endFreq: 420 * jitter,
          duration: 0.08,
          gain: 0.16,
          attack: 0.004
        });
        playTone(587.33 * jitter, {
          type: "triangle",
          duration: 0.11,
          delay: 0.015,
          gain: 0.055,
          attack: 0.003
        });
      }
    },

    playCoin: function () {
      if (!canPlay()) return;
      var nowMs = Date.now();
      if (nowMs - state.lastCoinAt < 1400) {
        state.coinCombo = Math.min(4, state.coinCombo + 1);
      } else {
        state.coinCombo = 0;
      }
      state.lastCoinAt = nowMs;

      var baseIdx = Math.min(PENTATONIC.length - 3, 2 + state.coinCombo);
      var f1 = PENTATONIC[baseIdx];
      var f2 = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + 2)];
      playRoneatNote(f1, 0, 0.15, 0.22);
      playRoneatNote(f2, 0.06, 0.17, 0.34);
    },

    playNearMiss: function () {
      if (!canPlay()) return;
      playNoise({
        filterType: "bandpass",
        filterFreq: 520,
        endFreq: 1900,
        q: 1.5,
        duration: 0.16,
        gain: 0.14
      });
      playTone(880, {
        type: "sine",
        endFreq: 1320,
        duration: 0.11,
        delay: 0.04,
        gain: 0.09,
        attack: 0.004
      });
    },

    playCombo: function (combo) {
      if (!canPlay()) return;
      var c = Math.max(1, Math.min(8, Math.floor(Number(combo) || 1)));
      var idx = Math.min(PENTATONIC.length - 2, c);
      var base = PENTATONIC[idx];
      playRoneatNote(base, 0, 0.15, 0.22);
      playRoneatNote(PENTATONIC[Math.min(PENTATONIC.length - 1, idx + 1)], 0.055, 0.16, 0.28);
      if (c >= 4) {
        playChingTick(true);
      }
    },

    playFeverStart: function () {
      if (!canPlay()) return;
      var notes = [440, 587.33, 659.25, 783.99, 880, 1174.66];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.05, 0.16, 0.42);
      }
      playGongPulse(196, 0.16, 1.1);
      playChingTick(true);
    },

    playShieldPickup: function () {
      if (!canPlay()) return;
      playTone(587.33, { type: "sine", endFreq: 880, duration: 0.26, gain: 0.16, attack: 0.01 });
      playTone(880, { type: "triangle", duration: 0.34, delay: 0.08, gain: 0.12, attack: 0.01 });
      playTone(1318.5, { type: "sine", duration: 0.38, delay: 0.14, gain: 0.09, attack: 0.01 });
    },

    playShieldBreak: function () {
      if (!canPlay()) return;
      // Crystalline lotus shatter + protective temple gong save!
      playGongPulse(220, 0.22, 0.95);
      playTone(1760, { type: "triangle", endFreq: 980, duration: 0.18, gain: 0.13, attack: 0.002 });
      playTone(2349, { type: "sine", endFreq: 1320, duration: 0.2, delay: 0.03, gain: 0.1, attack: 0.002 });
      playNoise({
        filterType: "highpass",
        filterFreq: 2400,
        endFreq: 900,
        duration: 0.24,
        gain: 0.16
      });
    },

    playMagnet: function () {
      if (!canPlay()) return;
      playTone(392, { type: "sine", endFreq: 784, duration: 0.18, gain: 0.13, attack: 0.008 });
      playTone(523.25, { type: "triangle", endFreq: 1046.5, duration: 0.2, delay: 0.07, gain: 0.11, attack: 0.008 });
    },

    playSlowMo: function (active) {
      if (!canPlay()) return;
      if (active === false) {
        // Gentle lift back to full speed
        playTone(392, { type: "sine", endFreq: 587.33, duration: 0.28, gain: 0.11, attack: 0.01 });
      } else {
        // Deep resonant temple bell sweep
        playGongPulse(196, 0.2, 1.25);
        playTone(587.33, { type: "sine", endFreq: 293.66, duration: 0.55, gain: 0.13, attack: 0.008 });
      }
    },

    playAchievement: function () {
      if (!canPlay()) return;
      var notes = [392, 493.88, 587.33, 783.99, 880, 1174.66];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.06, 0.15, 0.44);
      }
      playGongPulse(146.83, 0.14, 1.0);
    },

    playWelcome: function () {
      if (!canPlay()) return;
      // Short warm ascending Khmer pentatonic welcoming chime
      var notes = [392.00, 493.88, 587.33, 783.99];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.065, 0.14, 0.36);
      }
      playChingTick(true);
    },

    playThunder: function () {
      if (!canPlay()) return;
      playNoise({
        buffer: state.rainNoiseBuffer || state.noiseBuffer,
        filterType: "lowpass",
        filterFreq: 240,
        endFreq: 75,
        q: 0.8,
        duration: 1.45,
        attack: 0.12,
        gain: 0.22
      });
      playTone(62, {
        type: "sine",
        endFreq: 40,
        duration: 0.9,
        gain: 0.11,
        attack: 0.08
      });
    },

    playHorn: function (kind) {
      if (!canPlay()) return;
      var nowMs = Date.now();
      if (nowMs - state.lastHornAt < 180) return;
      state.lastHornAt = nowMs;

      var k = String(kind || "tuktuk").toLowerCase();
      if (k === "camry") {
        playTone(349.23, { type: "sawtooth", duration: 0.18, gain: 0.085, filterFreq: 1300, q: 1.2 });
        playTone(440.00, { type: "sawtooth", duration: 0.18, gain: 0.075, filterFreq: 1400, q: 1.2 });
      } else if (k === "truck") {
        playTone(138.59, { type: "sawtooth", endFreq: 134, duration: 0.36, gain: 0.13, filterFreq: 640, q: 1.1 });
        playTone(207.65, { type: "sawtooth", endFreq: 201, duration: 0.36, gain: 0.10, filterFreq: 760, q: 1.1 });
      } else if (k === "youngster_samurai" || k === "samurai" || k === "steav") {
        playTone(155, { type: "sawtooth", endFreq: 420, duration: 0.105, gain: 0.12, filterFreq: 1650, q: 2.1 });
        playTone(205, { type: "sawtooth", endFreq: 480, duration: 0.085, delay: 0.08, gain: 0.095, filterFreq: 1750, q: 2.0 });
        playTone(740, { type: "square", duration: 0.065, delay: 0.075, gain: 0.08, filterFreq: 1900 });
        playTone(830, { type: "square", duration: 0.075, delay: 0.155, gain: 0.075, filterFreq: 1950 });
        playTone(2200, { type: "triangle", endFreq: 3100, duration: 0.085, delay: 0.06, gain: 0.038, filterType: "highpass", filterFreq: 1900 });
      } else if (k === "honda_dream" || k === "dream") {
        playTone(145, { type: "sawtooth", endFreq: 290, duration: 0.11, gain: 0.09, filterFreq: 980, q: 1.6 });
        playTone(640, { type: "triangle", duration: 0.06, delay: 0.07, gain: 0.08 });
      } else if (k === "romork") {
        playTone(466, { type: "triangle", duration: 0.075, gain: 0.11 });
        playTone(466, { type: "triangle", duration: 0.095, delay: 0.11, gain: 0.11 });
      } else {
        playTone(622, { type: "square", duration: 0.06, gain: 0.065, filterFreq: 1700 });
        playTone(659, { type: "square", duration: 0.075, delay: 0.095, gain: 0.065, filterFreq: 1700 });
      }
    },

    playHonkFlash: function (kind) {
      if (!canPlay()) return;
      audio.playHorn(kind || "tuktuk");
      playTone(1046, {
        type: "sine",
        endFreq: 1568,
        duration: 0.07,
        gain: 0.055,
        attack: 0.002
      });
    },

    playCrash: function () {
      if (!canPlay()) return;
      playTone(185, {
        type: "triangle",
        endFreq: 52,
        duration: 0.24,
        gain: 0.28,
        attack: 0.004
      });
      playTone(440, {
        type: "square",
        endFreq: 165,
        duration: 0.14,
        delay: 0.015,
        gain: 0.12,
        filterFreq: 1200
      });
      playNoise({
        filterType: "lowpass",
        filterFreq: 1800,
        endFreq: 300,
        duration: 0.22,
        gain: 0.22
      });
      playTone(310, {
        type: "sine",
        endFreq: 190,
        duration: 0.18,
        delay: 0.09,
        gain: 0.12
      });
    },

    playSplash: function () {
      if (!canPlay()) return;
      playNoise({
        filterType: "bandpass",
        filterFreq: 1100,
        endFreq: 340,
        q: 0.8,
        duration: 0.42,
        gain: 0.26
      });
      playTone(210, { type: "sine", endFreq: 390, duration: 0.08, delay: 0.06, gain: 0.09 });
      playTone(270, { type: "sine", endFreq: 520, duration: 0.07, delay: 0.14, gain: 0.08 });
      playTone(320, { type: "sine", endFreq: 610, duration: 0.065, delay: 0.22, gain: 0.065 });
    },

    playMilestone: function () {
      if (!canPlay()) return;
      var notes = [392.00, 493.88, 587.33, 783.99, 880.00];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.075, 0.14, 0.42);
      }
      playGongPulse(196.00, 0.12, 0.75);
    },

    playHighScore: function () {
      if (!canPlay()) return;
      var notes = [440.00, 587.33, 659.25, 783.99, 880.00];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.065, 0.15, 0.48);
      }
    },

    playClick: function () {
      if (!canPlay()) return;
      playTone(540, {
        type: "triangle",
        endFreq: 360,
        duration: 0.055,
        gain: 0.13,
        attack: 0.002
      });
    },

    toggleMute: function () {
      return audio.setMuted(!state.muted);
    },

    setMuted: function (muted) {
      state.muted = !!muted;
      saveBool(STORAGE_KEY, state.muted);
      if (state.master && state.ctx) {
        var now = state.ctx.currentTime;
        state.master.gain.cancelScheduledValues(now);
        state.master.gain.setTargetAtTime(state.muted ? 0 : 0.72, now, 0.02);
      }
      if (state.muted) {
        stopAmbientNodes();
      } else if (state.ambientOn && state.ctx && state.ctx.state === "running") {
        startAmbientNodes();
      }
      return state.muted;
    },

    isMuted: function () {
      return !!state.muted;
    },

    toggleMusic: function () {
      return audio.setMusicMuted(!state.musicMuted);
    },

    setMusicMuted: function (muted) {
      state.musicMuted = !!muted;
      saveBool(MUSIC_STORAGE_KEY, state.musicMuted);
      if (state.musicBus && state.ctx) {
        var now = state.ctx.currentTime;
        state.musicBus.gain.cancelScheduledValues(now);
        state.musicBus.gain.setTargetAtTime(state.musicMuted ? 0 : 0.58, now, 0.04);
      }
      if (state.musicMuted) {
        if (state.musicTimer) {
          window.clearTimeout(state.musicTimer);
          state.musicTimer = null;
        }
      } else if (state.ambientOn && !state.muted && state.ctx && state.ctx.state === "running") {
        scheduleMusicLoop();
      }
      return state.musicMuted;
    },

    isMusicMuted: function () {
      return !!state.musicMuted;
    },

    setMusicIntensity: function (level) {
      var clamped = Math.max(0, Math.min(2, Number(level) || 0));
      state.musicIntensity = clamped;
    },

    setWeather: function (weatherId) {
      var next = String(weatherId || "clear_morning").toLowerCase();
      if (next === state.weatherId) return;
      state.weatherId = next;
      updateRainBed();
    },

    setAmbient: function (on) {
      state.ambientOn = !!on;
      if (state.ambientOn && !state.muted) {
        if (state.ctx && state.ctx.state === "running") {
          startAmbientNodes();
        }
      } else {
        stopAmbientNodes();
      }
    }
  };

  audio.init();
  SS.audio = audio;
})();
