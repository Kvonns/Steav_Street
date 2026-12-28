(function () {
  "use strict";

  var SS = (window.SS = window.SS || {});
  var STORAGE_KEY = "steav_street_muted";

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

  var state = {
    ctx: null,
    master: null,
    noiseBuffer: null,
    muted: false,
    initialized: false,
    ambientOn: false,
    ambientGain: null,
    ambientSource: null,
    ambientTimer: null,
    coinCombo: 0,
    lastCoinAt: 0,
    lastHornAt: 0
  };

  function readSavedMute() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function saveMute(muted) {
    try {
      window.localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }
  }

  function getAudioContextCtor() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function createNoiseBuffer(ctx, durationSec) {
    var length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    // Warm slightly-smoothed noise
    var prev = 0;
    for (var i = 0; i < length; i++) {
      var white = Math.random() * 2 - 1;
      prev = (prev + 0.35 * white) / 1.35;
      data[i] = prev * 1.6;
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

      master.connect(compressor);
      compressor.connect(ctx.destination);

      state.ctx = ctx;
      state.master = master;
      state.noiseBuffer = createNoiseBuffer(ctx, 1.5);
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
    src.buffer = state.noiseBuffer;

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

  function playRoneatNote(freq, delay, gainLevel, duration) {
    // Warm wooden xylophone body + subtle harmonic overtone
    playTone(freq, {
      type: "sine",
      duration: duration || 0.26,
      delay: delay || 0,
      gain: gainLevel != null ? gainLevel : 0.16,
      attack: 0.003
    });
    playTone(freq * 2.0, {
      type: "triangle",
      duration: (duration || 0.26) * 0.45,
      delay: delay || 0,
      gain: (gainLevel != null ? gainLevel : 0.16) * 0.24,
      attack: 0.002
    });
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
    state.ambientGain.gain.setTargetAtTime(0.045, now, 0.35);

    if (!state.ambientTimer) {
      state.ambientTimer = window.setInterval(function () {
        if (!state.ambientOn || !canPlay()) return;
        // Soft distant roneat pulse
        var note = PENTATONIC[Math.floor(Math.random() * 5)];
        playRoneatNote(note, 0, 0.028, 0.65);
        if (Math.random() < 0.42) {
          var second = PENTATONIC[2 + Math.floor(Math.random() * 4)];
          playRoneatNote(second, 0.28, 0.022, 0.55);
        }
      }, 2400);
    }
  }

  function stopAmbientNodes() {
    if (state.ambientTimer) {
      window.clearInterval(state.ambientTimer);
      state.ambientTimer = null;
    }
    if (state.ambientGain && state.ctx) {
      var now = state.ctx.currentTime;
      state.ambientGain.gain.cancelScheduledValues(now);
      state.ambientGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  var audio = {
    init: function () {
      if (state.initialized) return audio;
      state.initialized = true;
      state.muted = readSavedMute();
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
        // Tiny playful bark-blip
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
        // Steav: snappy Honda Dream rev blip + crisp metallic samurai sword shing!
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
        // Soft nimble 125cc moto blip-rev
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
        // Buddhist monk: warm wooden pop + soft golden chime hint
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
      // Quick swoosh + sparkle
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

    playHorn: function (kind) {
      if (!canPlay()) return;
      var nowMs = Date.now();
      if (nowMs - state.lastHornAt < 180) return;
      state.lastHornAt = nowMs;

      var k = String(kind || "tuktuk").toLowerCase();
      if (k === "camry") {
        // Dual chord sedan honk
        playTone(349.23, { type: "sawtooth", duration: 0.18, gain: 0.085, filterFreq: 1300, q: 1.2 });
        playTone(440.00, { type: "sawtooth", duration: 0.18, gain: 0.075, filterFreq: 1400, q: 1.2 });
      } else if (k === "truck") {
        // Deep cargo truck air horn
        playTone(138.59, { type: "sawtooth", endFreq: 134, duration: 0.36, gain: 0.13, filterFreq: 640, q: 1.1 });
        playTone(207.65, { type: "sawtooth", endFreq: 201, duration: 0.36, gain: 0.10, filterFreq: 760, q: 1.1 });
      } else if (k === "youngster_samurai" || k === "samurai" || k === "steav") {
        // Punchy Steav samurai moto: snappy double-rev + sharp horn + sword shimmer!
        playTone(155, { type: "sawtooth", endFreq: 420, duration: 0.105, gain: 0.12, filterFreq: 1650, q: 2.1 });
        playTone(205, { type: "sawtooth", endFreq: 480, duration: 0.085, delay: 0.08, gain: 0.095, filterFreq: 1750, q: 2.0 });
        playTone(740, { type: "square", duration: 0.065, delay: 0.075, gain: 0.08, filterFreq: 1900 });
        playTone(830, { type: "square", duration: 0.075, delay: 0.155, gain: 0.075, filterFreq: 1950 });
        playTone(2200, { type: "triangle", endFreq: 3100, duration: 0.085, delay: 0.06, gain: 0.038, filterType: "highpass", filterFreq: 1900 });
      } else if (k === "honda_dream" || k === "dream") {
        // Quick moto rev-beep
        playTone(145, { type: "sawtooth", endFreq: 290, duration: 0.11, gain: 0.09, filterFreq: 980, q: 1.6 });
        playTone(640, { type: "triangle", duration: 0.06, delay: 0.07, gain: 0.08 });
      } else if (k === "romork") {
        // Mellow double beep
        playTone(466, { type: "triangle", duration: 0.075, gain: 0.11 });
        playTone(466, { type: "triangle", duration: 0.095, delay: 0.11, gain: 0.11 });
      } else {
        // TukTuk cute beep-beep!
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
      // Comedic arcade bonk/thud + crunch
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
      // Tiny springy comedic rim-bonk tail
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
      // Warm celebratory Khmer pentatonic arpeggio
      var notes = [392.00, 493.88, 587.33, 783.99, 880.00];
      for (var i = 0; i < notes.length; i++) {
        playRoneatNote(notes[i], i * 0.075, 0.14, 0.42);
      }
      playTone(196.00, {
        type: "sine",
        duration: 0.75,
        delay: 0.12,
        gain: 0.11,
        attack: 0.02
      });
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
      saveMute(state.muted);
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
