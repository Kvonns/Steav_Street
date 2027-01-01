(function () {
  "use strict";

  var SS = (window.SS = window.SS || {});

  var DEFAULT_CHARACTERS = [
    { id: "monk", name: "Buddhist Monk", shortName: "Monk", sprite: "monk", tag: "Balanced" },
    { id: "stray_dog", name: "Stray Street Dog", shortName: "Stray Dog", sprite: "stray_dog", tag: "Agile" },
    { id: "steav", name: "Steav", shortName: "Steav", sprite: "youngster_samurai", tag: "Samurai Moto" }
  ];

  var BIOME_LABELS = {
    phnom_penh: "Phnom Penh",
    highway: "Highway",
    countryside: "Countryside",
    pagoda: "Pagoda"
  };

  var WEATHER_LABELS = {
    clear_morning: "Morning",
    golden_hour: "Golden Hr",
    monsoon: "Monsoon",
    sunset_festival: "Sunset",
    lantern_night: "Lanterns",
    clear: "Clear"
  };

  var REASON_MAP = {
    hit_tuktuk: { text: "Bonked by a TukTuk!", sprite: "tuktuk" },
    hit_romork: { text: "Clipped by a Romork trailer!", sprite: "romork" },
    hit_camry: { text: "Out-swerved by the Camry 2000!", sprite: "camry" },
    hit_truck: { text: "Flattened by a Cargo Truck!", sprite: "truck" },
    hit_honda_dream: { text: "Zoomed by a Honda Dream!", sprite: "honda_dream" },
    hit_youngster_samurai: { text: "Chopped by Steav on a Honda Dream!", sprite: "youngster_samurai" },
    water: { text: "Splash in the Lotus Canal!", sprite: null },
    swept: { text: "Too slow! Left behind!", sprite: null }
  };

  var SHORT_NAMES = {
    monk: "Monk",
    stray_dog: "Stray Dog",
    steav: "Steav"
  };

  var DEFAULT_TAGS = {
    monk: "Balanced",
    stray_dog: "Agile",
    steav: "Samurai Moto"
  };

  var FALLBACK_NICKNAMES = [
    "AngkorAce",
    "TukTukKing",
    "MekongDash",
    "PhnomRunner",
    "PalmHopper",
    "LotusStar",
    "DreamRider",
    "SteavFan",
    "KampuStar",
    "AmokHero",
    "RoneatPro",
    "TonleFlash"
  ];

  var WATER_EMBLEM_SVG =
    '<svg viewBox="0 0 48 48" fill="none">' +
    '<circle cx="24" cy="24" r="21" fill="#67A7CF" stroke="#2D221C" stroke-width="3"/>' +
    '<path d="M9 27c4-4 8 4 12 0s8 4 12 0 5 2 6 2" stroke="#FBF4E4" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M12 34c4-3 7 3 11 0s7 3 11 0" stroke="#285472" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="19" cy="17" r="3" fill="#FBF4E4"/>' +
    '<circle cx="29" cy="14" r="2.2" fill="#FBF4E4"/>' +
    "</svg>";

  var SWEPT_EMBLEM_SVG =
    '<svg viewBox="0 0 48 48" fill="none">' +
    '<circle cx="24" cy="24" r="20" fill="#F7C957" stroke="#2D221C" stroke-width="3"/>' +
    '<path d="M24 13v11l7 5" stroke="#2D221C" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M15 9l4 4M33 9l-4 4" stroke="#C94A38" stroke-width="3" stroke-linecap="round"/>' +
    "</svg>";

  var DEFAULT_EMBLEM_SVG =
    '<svg viewBox="0 0 48 48" fill="none">' +
    '<circle cx="24" cy="24" r="20" fill="#E26754" stroke="#2D221C" stroke-width="3"/>' +
    '<path d="M24 13v14M24 33v2" stroke="#FBF4E4" stroke-width="4" stroke-linecap="round"/>' +
    "</svg>";

  function getCharacters() {
    if (Array.isArray(SS.CHARACTERS) && SS.CHARACTERS.length > 0) {
      return SS.CHARACTERS.map(function (c) {
        return {
          id: c.id,
          name: c.name || c.label || c.id,
          shortName: SHORT_NAMES[c.id] || c.shortName || c.name || c.label || c.id,
          sprite: c.sprite || c.spriteKey || c.id,
          tag: c.tag || DEFAULT_TAGS[c.id] || ""
        };
      });
    }
    return DEFAULT_CHARACTERS;
  }

  function unlockAndClick() {
    if (SS.audio) {
      if (typeof SS.audio.unlock === "function") SS.audio.unlock();
      if (typeof SS.audio.playClick === "function") SS.audio.playClick();
    }
  }

  function sanitizeNicknameLocal(raw) {
    if (SS.playerProfile && typeof SS.playerProfile.sanitizeName === "function") {
      return SS.playerProfile.sanitizeName(raw);
    }
    if (SS.leaderboard && typeof SS.leaderboard.sanitizeName === "function") {
      return SS.leaderboard.sanitizeName(raw);
    }
    return String(raw == null ? "" : raw)
      .replace(/[\u0000-\u001F\u007F<>'"`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 16);
  }

  function suggestNickname() {
    if (SS.playerProfile && typeof SS.playerProfile.suggestNickname === "function") {
      var suggested = SS.playerProfile.suggestNickname();
      if (suggested) return suggested;
    }
    return FALLBACK_NICKNAMES[Math.floor(Math.random() * FALLBACK_NICKNAMES.length)];
  }

  function formatKm(snapshot) {
    if (snapshot.km != null && isFinite(snapshot.km)) {
      return Number(snapshot.km).toFixed(1) + " km";
    }
    if (snapshot.distanceKm != null && isFinite(snapshot.distanceKm)) {
      return Number(snapshot.distanceKm).toFixed(1) + " km";
    }
    if (snapshot.distanceRows != null && isFinite(snapshot.distanceRows)) {
      return (Math.max(0, Number(snapshot.distanceRows)) / 10).toFixed(1) + " km";
    }
    if (snapshot.row != null && isFinite(snapshot.row)) {
      return (Math.max(0, Number(snapshot.row)) / 10).toFixed(1) + " km";
    }
    if (snapshot.score != null && isFinite(snapshot.score)) {
      return (Math.max(0, Number(snapshot.score)) / 10).toFixed(1) + " km";
    }
    return "0.0 km";
  }

  function resolveBiome(snapshot) {
    var raw = snapshot.biome || snapshot.biomeId || "phnom_penh";
    if (typeof raw === "object" && raw !== null) {
      var id = raw.id || "phnom_penh";
      return {
        id: id,
        label: raw.name || BIOME_LABELS[id] || "Phnom Penh"
      };
    }
    var key = String(raw).toLowerCase();
    var biomeMeta = SS.BIOMES && SS.BIOMES[key];
    return {
      id: key,
      label: snapshot.biomeName || (biomeMeta && biomeMeta.name) || BIOME_LABELS[key] || "Phnom Penh"
    };
  }

  function resolveWeather(snapshot) {
    var raw = snapshot.weather;
    if (!raw) {
      return { id: "clear_morning", label: "Morning" };
    }
    if (typeof raw === "object") {
      var id = String(raw.id || "clear_morning").toLowerCase();
      return {
        id: id,
        label: raw.label || WEATHER_LABELS[id] || "Clear"
      };
    }
    var key = String(raw).toLowerCase();
    return {
      id: key,
      label: WEATHER_LABELS[key] || raw
    };
  }

  function formatComboLabel(combo, fever) {
    if (SS.juice && typeof SS.juice.getComboStyle === "function") {
      var style = SS.juice.getComboStyle(combo);
      if (style && style.label) return style.label;
    }
    if (fever || combo >= 5) return "x" + combo + " FEVER!";
    if (combo === 4) return "x4 HOT!";
    if (combo === 3) return "x3 SLICK!";
    return "x" + combo + " NICE!";
  }

  function spriteSrc(spriteKey) {
    if (!spriteKey) return "";
    if (spriteKey.indexOf("/") !== -1 || spriteKey.indexOf(".png") !== -1) {
      return spriteKey;
    }
    return "assets/sprites/" + spriteKey + ".png";
  }

  function clamp01(v) {
    var n = Number(v);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  function createUI(callbacks) {
    var cb = callbacks || {};
    var body = document.body;
    var canvas = document.getElementById("game-canvas");

    var el = {
      hudScore: document.getElementById("hud-score"),
      hudBest: document.getElementById("hud-best"),
      hudCoins: document.getElementById("hud-coins"),
      hudKm: document.getElementById("hud-km"),
      hudBiome: document.getElementById("hud-biome"),
      hudWeather: document.getElementById("hud-weather"),
      hudWeatherSep: document.getElementById("hud-weather-sep"),
      btnMusic: document.getElementById("btn-music"),
      btnMute: document.getElementById("btn-mute"),
      btnPause: document.getElementById("btn-pause"),

      comboBadge: document.getElementById("combo-badge"),
      comboText: document.getElementById("combo-text"),
      comboFill: document.getElementById("combo-fill"),
      puShield: document.getElementById("pu-shield"),
      puMagnet: document.getElementById("pu-magnet"),
      puMagnetFill: document.getElementById("pu-magnet-fill"),
      puSlowmo: document.getElementById("pu-slowmo"),
      puSlowmoFill: document.getElementById("pu-slowmo-fill"),

      overlayTitle: document.getElementById("overlay-title"),
      overlayPause: document.getElementById("overlay-pause"),
      overlayGameover: document.getElementById("overlay-gameover"),
      welcomeChip: document.getElementById("welcome-chip"),
      welcomeText: document.getElementById("welcome-text"),
      btnEditNickname: document.getElementById("btn-edit-nickname"),
      titleBestChip: document.getElementById("title-best-chip"),
      titleBestValue: document.getElementById("title-best-value"),
      titleAchValue: document.getElementById("title-ach-value"),
      charPicker: document.getElementById("char-picker"),
      btnPlay: document.getElementById("btn-play"),

      pauseScore: document.getElementById("pause-score"),
      pauseCoins: document.getElementById("pause-coins"),
      pauseKm: document.getElementById("pause-km"),
      btnResume: document.getElementById("btn-resume"),
      btnPauseRestart: document.getElementById("btn-pause-restart"),

      goNewBest: document.getElementById("go-new-best"),
      goCulpritImg: document.getElementById("go-culprit-img"),
      goCulpritEmblem: document.getElementById("go-culprit-emblem"),
      goReason: document.getElementById("go-reason"),
      goScore: document.getElementById("go-score"),
      goBest: document.getElementById("go-best"),
      goCoins: document.getElementById("go-coins"),
      goDist: document.getElementById("go-dist"),
      goMaxCombo: document.getElementById("go-max-combo"),
      goAch: document.getElementById("go-ach"),
      goBreakdown: document.getElementById("go-breakdown"),
      goSaveStatus: document.getElementById("go-save-status"),
      goSaveText: document.getElementById("go-save-text"),
      btnGoRetry: document.getElementById("btn-go-retry"),
      btnGoRename: document.getElementById("btn-go-rename"),
      goCharPicker: document.getElementById("go-char-picker"),
      btnRestart: document.getElementById("btn-restart"),
      btnGoLeaderboard: document.getElementById("btn-go-leaderboard"),

      overlayNickname: document.getElementById("overlay-nickname"),
      nickTitle: document.getElementById("nick-title"),
      nickSubtitle: document.getElementById("nick-subtitle"),
      nickInput: document.getElementById("nick-input"),
      btnNickRandom: document.getElementById("btn-nick-random"),
      nickError: document.getElementById("nick-error"),
      btnNickSave: document.getElementById("btn-nick-save"),
      btnNickCancel: document.getElementById("btn-nick-cancel"),

      btnLeaderboard: document.getElementById("btn-leaderboard"),
      btnTitleLeaderboard: document.getElementById("btn-title-leaderboard"),
      overlayLeaderboard: document.getElementById("overlay-leaderboard"),
      lbSourceBadge: document.getElementById("lb-source-badge"),
      lbList: document.getElementById("lb-list"),
      lbNote: document.getElementById("lb-note"),
      btnLbRefresh: document.getElementById("btn-lb-refresh"),
      btnLbClose: document.getElementById("btn-lb-close"),

      toastLayer: document.getElementById("toast-layer"),
      gameRoot: document.getElementById("game-root")
    };

    var cache = {
      mode: null,
      biome: null,
      weather: null,
      score: null,
      best: null,
      coins: null,
      km: null,
      muted: null,
      musicMuted: null,
      selectedChar: null,
      combo: null,
      fever: null,
      comboRatio: null,
      shieldActive: null,
      magnetRatio: null,
      slowmoRatio: null,
      maxCombo: null,
      achText: null,
      lastMilestoneKey: null,
      lastToastId: null,
      newBestShownForRun: false,
      welcomeText: null,
      breakdownKey: null,
      saveStatusKey: null,
      activePlayerName: ""
    };

    var nickState = {
      open: false,
      reason: "first_play",
      onAfterSave: null
    };

    var touchBound = false;

    function attachSpriteFallback(imgEl, thumbEl) {
      if (!imgEl || !thumbEl) return;
      imgEl.addEventListener("error", function () {
        thumbEl.classList.add("is-fallback");
      });
      imgEl.addEventListener("load", function () {
        thumbEl.classList.remove("is-fallback");
      });
      if (imgEl.complete && imgEl.naturalWidth === 0) {
        thumbEl.classList.add("is-fallback");
      }
    }

    function buildCharacterPickers() {
      var chars = getCharacters();

      if (el.charPicker) {
        el.charPicker.innerHTML = "";
        chars.forEach(function (c, idx) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "char-card" + (idx === 0 ? " is-selected" : "");
          btn.dataset.char = c.id;
          btn.setAttribute("aria-pressed", idx === 0 ? "true" : "false");
          btn.title = c.name;

          var thumb = document.createElement("span");
          thumb.className = "char-thumb";

          var img = document.createElement("img");
          img.src = spriteSrc(c.sprite);
          img.alt = c.name;

          var fb = document.createElement("span");
          fb.className = "char-fallback";
          fb.setAttribute("aria-hidden", "true");
          fb.textContent = c.shortName.charAt(0).toUpperCase();

          attachSpriteFallback(img, thumb);
          thumb.appendChild(img);
          thumb.appendChild(fb);

          var label = document.createElement("span");
          label.className = "char-name";
          label.textContent = c.shortName;

          btn.appendChild(thumb);
          btn.appendChild(label);

          if (c.tag) {
            var tag = document.createElement("span");
            tag.className = "char-tag";
            tag.textContent = c.tag;
            btn.appendChild(tag);
          }

          btn.addEventListener("click", function () {
            unlockAndClick();
            if (typeof cb.onSelectCharacter === "function") {
              cb.onSelectCharacter(c.id);
            }
          });
          el.charPicker.appendChild(btn);
        });
      }

      if (el.goCharPicker) {
        el.goCharPicker.innerHTML = "";
        chars.forEach(function (c) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "go-char-btn";
          btn.dataset.char = c.id;
          btn.setAttribute("aria-pressed", "false");
          btn.title = "Play as " + c.name;

          var img = document.createElement("img");
          img.src = spriteSrc(c.sprite);
          img.alt = "";
          img.addEventListener("error", function () {
            img.style.display = "none";
          });

          var label = document.createElement("span");
          label.textContent = c.shortName;

          btn.appendChild(img);
          btn.appendChild(label);
          btn.addEventListener("click", function () {
            unlockAndClick();
            if (typeof cb.onSelectCharacter === "function") {
              cb.onSelectCharacter(c.id);
            }
          });
          el.goCharPicker.appendChild(btn);
        });
      }
    }

    function updateCulpritVisual(deathReason, explicitSprite) {
      if (!el.goCulpritImg || !el.goCulpritEmblem) return;
      var meta = deathReason ? REASON_MAP[deathReason] : null;
      var key = explicitSprite || (meta ? meta.sprite : null);

      if (!key && deathReason && deathReason.indexOf("hit_") === 0) {
        key = deathReason.slice(4);
      }

      if (key) {
        el.goCulpritEmblem.hidden = true;
        el.goCulpritImg.hidden = false;
        var src = spriteSrc(key);
        if (el.goCulpritImg.getAttribute("src") !== src) {
          el.goCulpritImg.setAttribute("src", src);
        }
        el.goCulpritImg.onerror = function () {
          el.goCulpritImg.hidden = true;
          el.goCulpritEmblem.innerHTML = DEFAULT_EMBLEM_SVG;
          el.goCulpritEmblem.hidden = false;
        };
      } else {
        el.goCulpritImg.hidden = true;
        el.goCulpritEmblem.hidden = false;
        if (deathReason === "water") {
          el.goCulpritEmblem.innerHTML = WATER_EMBLEM_SVG;
        } else if (deathReason === "swept") {
          el.goCulpritEmblem.innerHTML = SWEPT_EMBLEM_SVG;
        } else {
          el.goCulpritEmblem.innerHTML = DEFAULT_EMBLEM_SVG;
        }
      }
    }

    function showToast(text, kind) {
      if (!el.toastLayer || !text) return;
      var toast = document.createElement("div");
      var k = kind || "milestone";
      toast.className = "toast toast-" + k;
      toast.textContent = String(text);

      while (el.toastLayer.children.length >= 2) {
        el.toastLayer.removeChild(el.toastLayer.firstChild);
      }
      el.toastLayer.appendChild(toast);

      var ttl = k === "achievement" ? 3200 : 2400;
      window.setTimeout(function () {
        if (toast.parentNode === el.toastLayer) {
          el.toastLayer.removeChild(toast);
        }
      }, ttl);
    }

    function renderBreakdown(s) {
      if (!el.goBreakdown) return;
      var distPts = s.distanceScore != null ? Math.max(0, Math.floor(Number(s.distanceScore))) : null;
      var coinPts = s.coinBonus != null ? Math.max(0, Math.floor(Number(s.coinBonus))) : 0;
      var comboPts = s.comboBonus != null ? Math.max(0, Math.floor(Number(s.comboBonus))) : 0;
      var milePts = s.milestoneBonus != null ? Math.max(0, Math.floor(Number(s.milestoneBonus))) : 0;
      var shieldPts = s.shieldBonus != null ? Math.max(0, Math.floor(Number(s.shieldBonus))) : 0;

      if (distPts === null && coinPts === 0 && comboPts === 0 && milePts === 0 && shieldPts === 0) {
        el.goBreakdown.hidden = true;
        return;
      }

      var key = [distPts || 0, coinPts, comboPts, milePts, shieldPts].join("|");
      if (cache.breakdownKey === key) return;
      cache.breakdownKey = key;

      el.goBreakdown.innerHTML = "";
      var parts = [
        { label: "Dist", val: distPts || 0 },
        { label: "Coins", val: coinPts },
        { label: "Combos", val: comboPts },
        { label: "KM", val: milePts }
      ];
      if (shieldPts > 0) {
        parts.push({ label: "Shield", val: shieldPts });
      }

      parts.forEach(function (part, idx) {
        if (idx > 0) {
          var sep = document.createElement("span");
          sep.className = "bd-sep";
          sep.setAttribute("aria-hidden", "true");
          sep.textContent = "·";
          el.goBreakdown.appendChild(sep);
        }
        var chip = document.createElement("span");
        chip.className = "bd-chip";
        chip.textContent = part.label + " ";
        var strong = document.createElement("strong");
        strong.textContent = "+" + part.val;
        chip.appendChild(strong);
        el.goBreakdown.appendChild(chip);
      });
      el.goBreakdown.hidden = false;
    }

    function renderSaveStatus(saveStatus, playerName, score) {
      if (!el.goSaveStatus || !el.goSaveText) return;
      var st = saveStatus && typeof saveStatus === "object" ? saveStatus : null;
      var state = (st && st.state) || "idle";
      var name = (st && st.playerName) || playerName || "";
      var rank = st && st.rank > 0 ? Number(st.rank) : 0;
      var source = st && st.source === "supabase" ? "Global" : "Local";
      var msg = (st && st.message) || "";

      var key = [state, name, rank, source, msg, score].join("|");
      if (cache.saveStatusKey === key) return;
      cache.saveStatusKey = key;

      el.goSaveStatus.className = "go-save-status";
      var showRetry = false;
      var text = "";

      if (score <= 0) {
        text = name ? "Playing as " + name + " · Score > 0 to rank" : "Score > 0 to appear on board";
      } else if (state === "saving") {
        el.goSaveStatus.classList.add("is-saving");
        text = "Auto-saving" + (name ? " as " + name : "") + "...";
      } else if (state === "saved") {
        el.goSaveStatus.classList.add("is-ok");
        var place = rank > 0 ? " #" + rank : "";
        text = msg || ("Saved" + place + " " + source + (name ? " as " + name + "!" : "!"));
      } else if (state === "offline" || state === "error") {
        el.goSaveStatus.classList.add(state === "offline" ? "is-offline" : "is-error");
        text = msg || (state === "offline" ? "Saved locally (offline)" : "Could not reach Global board");
        showRetry = true;
      } else {
        text = name ? "Auto-saves as " + name : "Set nickname to save scores";
      }

      el.goSaveText.textContent = text;
      if (el.btnGoRetry) {
        el.btnGoRetry.hidden = !showRetry;
      }
    }

    function sync(snapshot) {
      var s = snapshot || {};
      var mode = s.mode || "title";
      var score = s.score != null ? Math.floor(Number(s.score)) : 0;
      var best =
        s.best != null
          ? Math.floor(Number(s.best))
          : s.bestScore != null
            ? Math.floor(Number(s.bestScore))
            : 0;
      var coins =
        s.coins != null
          ? Math.floor(Number(s.coins))
          : s.runCoins != null
            ? Math.floor(Number(s.runCoins))
            : 0;
      var kmText = formatKm(s);
      var biome = resolveBiome(s);
      var weather = resolveWeather(s);
      var selectedChar = s.selectedCharacter || s.charId || "monk";
      if (selectedChar === "honda_dream") selectedChar = "steav";

      var muted =
        s.muted != null
          ? !!s.muted
          : SS.audio && typeof SS.audio.isMuted === "function"
            ? SS.audio.isMuted()
            : false;

      var musicMuted =
        s.musicMuted != null
          ? !!s.musicMuted
          : SS.audio && typeof SS.audio.isMusicMuted === "function"
            ? SS.audio.isMusicMuted()
            : false;

      var combo = s.combo != null ? Math.floor(Number(s.combo)) : 0;
      var fever = !!s.fever || combo >= 5;
      var comboRatio = s.comboTimerRatio != null ? clamp01(s.comboTimerRatio) : combo >= 2 ? 1 : 0;
      var maxCombo = s.maxCombo != null ? Math.floor(Number(s.maxCombo)) : combo;

      var shieldActive = !!s.shieldActive;
      var magnetRatio = s.magnetRatio != null ? clamp01(s.magnetRatio) : 0;
      var slowmoRatio = s.slowmoRatio != null ? clamp01(s.slowmoRatio) : 0;

      var achCount =
        s.achievementsCount != null
          ? Math.floor(Number(s.achievementsCount))
          : SS.juice && typeof SS.juice.getUnlockedCount === "function"
            ? SS.juice.getUnlockedCount()
            : 0;
      var achTotal =
        s.achievementsTotal != null
          ? Math.floor(Number(s.achievementsTotal))
          : SS.juice && Array.isArray(SS.juice.ACHIEVEMENTS)
            ? SS.juice.ACHIEVEMENTS.length
            : 8;
      var achText = achCount + "/" + achTotal;

      var profile =
        SS.playerProfile && typeof SS.playerProfile.getProfile === "function"
          ? SS.playerProfile.getProfile()
          : null;
      var playerName =
        s.playerName != null
          ? String(s.playerName)
          : profile && profile.nickname
            ? String(profile.nickname)
            : "";
      var hasNickname =
        s.hasNickname != null ? !!s.hasNickname : playerName.length > 0;
      var isReturning =
        s.isReturning != null ? !!s.isReturning : !!(profile && profile.isReturning);
      var visitCount =
        s.visitCount != null
          ? Math.max(1, Math.floor(Number(s.visitCount)))
          : profile && profile.visitCount
            ? Math.max(1, Math.floor(Number(profile.visitCount)))
            : 1;
      cache.activePlayerName = playerName;

      if (el.welcomeChip && el.welcomeText) {
        if (hasNickname && playerName) {
          var wText = isReturning
            ? "Welcome back, " + playerName + "!" + (visitCount >= 2 ? " · Visit #" + visitCount : "")
            : "Playing as " + playerName;
          if (cache.welcomeText !== wText) {
            cache.welcomeText = wText;
            el.welcomeText.textContent = wText;
          }
          el.welcomeChip.hidden = false;
        } else {
          el.welcomeChip.hidden = true;
          cache.welcomeText = null;
        }
      }

      if (cache.mode !== mode) {
        cache.mode = mode;
        body.dataset.mode = mode;

        if (el.overlayTitle) el.overlayTitle.hidden = mode !== "title";
        if (el.overlayPause) el.overlayPause.hidden = mode !== "paused";
        if (el.overlayGameover) el.overlayGameover.hidden = mode !== "gameover";

        if (mode === "playing") {
          cache.newBestShownForRun = false;
          cache.breakdownKey = null;
          cache.saveStatusKey = null;
        }
        if (mode === "title") {
          cache.lastMilestoneKey = null;
        }
      }

      if (cache.biome !== biome.id) {
        cache.biome = biome.id;
        body.dataset.biome = biome.id;
        if (el.hudBiome) el.hudBiome.textContent = biome.label;
      }

      if (cache.weather !== weather.id) {
        cache.weather = weather.id;
        body.dataset.weather = weather.id;
        if (el.hudWeather) el.hudWeather.textContent = weather.label;
        if (el.hudWeatherSep) el.hudWeatherSep.hidden = !weather.label;
      }

      if (cache.score !== score) {
        cache.score = score;
        if (el.hudScore) el.hudScore.textContent = String(score);
        if (el.pauseScore) el.pauseScore.textContent = String(score);
        if (el.goScore) el.goScore.textContent = String(score);
      }

      if (cache.best !== best) {
        cache.best = best;
        if (el.hudBest) el.hudBest.textContent = String(best);
        if (el.goBest) el.goBest.textContent = String(best);
        if (el.titleBestValue) el.titleBestValue.textContent = String(best);
        if (el.titleBestChip) el.titleBestChip.hidden = best <= 0;
      }

      if (cache.coins !== coins) {
        cache.coins = coins;
        if (el.hudCoins) el.hudCoins.textContent = String(coins);
        if (el.pauseCoins) el.pauseCoins.textContent = String(coins);
        if (el.goCoins) el.goCoins.textContent = String(coins);
      }

      if (cache.km !== kmText) {
        cache.km = kmText;
        if (el.hudKm) el.hudKm.textContent = kmText;
        if (el.pauseKm) el.pauseKm.textContent = kmText;
        if (el.goDist) el.goDist.textContent = kmText;
      }

      if (cache.achText !== achText) {
        cache.achText = achText;
        if (el.titleAchValue) el.titleAchValue.textContent = achText;
        if (el.goAch) el.goAch.textContent = achText;
      }

      if (cache.maxCombo !== maxCombo) {
        cache.maxCombo = maxCombo;
        if (el.goMaxCombo) el.goMaxCombo.textContent = maxCombo + "x";
      }

      if (cache.muted !== muted) {
        cache.muted = muted;
        if (el.btnMute) {
          el.btnMute.setAttribute("aria-pressed", muted ? "true" : "false");
          el.btnMute.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
        }
      }

      if (cache.musicMuted !== musicMuted) {
        cache.musicMuted = musicMuted;
        if (el.btnMusic) {
          el.btnMusic.setAttribute("aria-pressed", musicMuted ? "true" : "false");
          el.btnMusic.setAttribute("aria-label", musicMuted ? "Unmute music" : "Mute music");
        }
      }

      if (el.btnPause) {
        el.btnPause.setAttribute("aria-pressed", mode === "paused" ? "true" : "false");
        el.btnPause.setAttribute("aria-label", mode === "paused" ? "Resume game" : "Pause game");
      }

      if (cache.selectedChar !== selectedChar) {
        cache.selectedChar = selectedChar;
        var allCharBtns = document.querySelectorAll("[data-char]");
        for (var i = 0; i < allCharBtns.length; i++) {
          var btn = allCharBtns[i];
          var isSel = btn.dataset.char === selectedChar;
          btn.classList.toggle("is-selected", isSel);
          btn.setAttribute("aria-pressed", isSel ? "true" : "false");
        }
      }

      // Live Combo / FEVER badge
      var showCombo = mode === "playing" && combo >= 2;
      if (el.comboBadge) {
        el.comboBadge.hidden = !showCombo;
        if (showCombo) {
          if (cache.combo !== combo || cache.fever !== fever) {
            cache.combo = combo;
            cache.fever = fever;
            el.comboBadge.classList.toggle("is-fever", fever);
            if (el.comboText) {
              el.comboText.textContent = formatComboLabel(combo, fever);
            }
          }
          var roundedCombo = Math.round(comboRatio * 100);
          if (cache.comboRatio !== roundedCombo) {
            cache.comboRatio = roundedCombo;
            if (el.comboFill) {
              el.comboFill.style.transform = "scaleX(" + (roundedCombo / 100).toFixed(2) + ")";
            }
          }
        } else {
          cache.combo = 0;
          cache.fever = false;
        }
      }

      // Active Power-Up Pills
      if (cache.shieldActive !== shieldActive) {
        cache.shieldActive = shieldActive;
        if (el.puShield) el.puShield.hidden = !shieldActive;
      }

      var magPct = Math.round(magnetRatio * 100);
      if (cache.magnetRatio !== magPct) {
        cache.magnetRatio = magPct;
        if (el.puMagnet) el.puMagnet.hidden = magPct <= 0;
        if (el.puMagnetFill && magPct > 0) {
          el.puMagnetFill.style.transform = "scaleX(" + (magPct / 100).toFixed(2) + ")";
        }
      }

      var slowPct = Math.round(slowmoRatio * 100);
      if (cache.slowmoRatio !== slowPct) {
        cache.slowmoRatio = slowPct;
        if (el.puSlowmo) el.puSlowmo.hidden = slowPct <= 0;
        if (el.puSlowmoFill && slowPct > 0) {
          el.puSlowmoFill.style.transform = "scaleX(" + (slowPct / 100).toFixed(2) + ")";
        }
      }

      if (mode === "gameover") {
        renderBreakdown(s);
        renderSaveStatus(s.saveStatus, playerName, score);

        var isNewBest = !!s.isNewBest;
        if (el.goNewBest) el.goNewBest.hidden = !isNewBest;
        if (isNewBest && !cache.newBestShownForRun) {
          cache.newBestShownForRun = true;
          showToast("NEW BEST: " + score + "!", "best");
        }

        var reasonMeta = s.deathReason ? REASON_MAP[s.deathReason] : null;
        var fallbackReason = reasonMeta && reasonMeta.text;
        if (s.deathReason === "hit_youngster_samurai" && selectedChar === "steav") {
          fallbackReason = "Out-dueled by another Steav!";
        }
        var reasonText = s.reasonText || s.deathMessage || fallbackReason || "Traffic got you!";
        if (el.goReason) el.goReason.textContent = reasonText;
        updateCulpritVisual(s.deathReason, s.culpritSprite);
      }

      // Optional milestone banner trigger from snapshot
      var milestoneVal = s.milestoneText || s.milestone;
      if (milestoneVal != null && milestoneVal !== "" && mode === "playing") {
        var mKey = String(milestoneVal);
        if (mKey !== cache.lastMilestoneKey) {
          cache.lastMilestoneKey = mKey;
          var text =
            typeof milestoneVal === "number"
              ? milestoneVal + " km — " + biome.label + "!"
              : mKey;
          showToast(text, "milestone");
        }
      }

      // Optional direct toast payload from snapshot
      if (s.toast && s.toast.text && s.toast.id !== cache.lastToastId) {
        cache.lastToastId = s.toast.id;
        showToast(s.toast.text, s.toast.kind || "milestone");
      }
    }

    function emitMove(dir) {
      if (SS.audio && typeof SS.audio.unlock === "function") {
        SS.audio.unlock();
      }
      if (typeof cb.onMove === "function") {
        cb.onMove(dir);
      }
    }

    function spawnTapFx(clientX, clientY) {
      var host = el.gameRoot || body;
      if (!host || typeof document === "undefined" || typeof document.createElement !== "function") return;
      if (typeof host.appendChild !== "function") return;
      var fx = document.createElement("div");
      fx.className = "tap-fx";
      if (typeof fx.setAttribute === "function") fx.setAttribute("aria-hidden", "true");
      if (fx.style) {
        fx.style.left = Math.round(clientX) + "px";
        fx.style.top = Math.round(clientY) + "px";
      }
      host.appendChild(fx);
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        window.setTimeout(function () {
          if (fx.parentNode === host && typeof host.removeChild === "function") {
            host.removeChild(fx);
          }
        }, 240);
      }
    }

    function spawnSwipeFx(clientX, clientY, dir) {
      var host = el.gameRoot || body;
      if (!host || typeof document === "undefined" || typeof document.createElement !== "function") return;
      if (typeof host.appendChild !== "function") return;
      var fx = document.createElement("div");
      fx.className = "swipe-fx swipe-fx-" + dir;
      if (typeof fx.setAttribute === "function") fx.setAttribute("aria-hidden", "true");
      if (fx.style) {
        fx.style.left = Math.round(clientX) + "px";
        fx.style.top = Math.round(clientY) + "px";
      }

      var rot = 0;
      if (dir === "right") rot = 90;
      else if (dir === "down") rot = 180;
      else if (dir === "left") rot = -90;

      fx.innerHTML =
        '<svg viewBox="0 0 24 24" style="transform:rotate(' +
        rot +
        'deg)"><path d="M12 5l7 9h-4.5v5h-5v-5H5l7-9z" fill="#F7C957" stroke="#2D221C" stroke-width="2" stroke-linejoin="round"/></svg>';

      host.appendChild(fx);
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        window.setTimeout(function () {
          if (fx.parentNode === host && typeof host.removeChild === "function") {
            host.removeChild(fx);
          }
        }, 260);
      }
    }

    function triggerHaptic(ms) {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate(ms || 8);
        }
      } catch (_) {
        // Ignore unsupported or blocked haptics
      }
    }

    function isModalBlockingSwipe() {
      if (!body || !body.dataset || body.dataset.mode !== "playing") return true;
      if (nickState.open) return true;
      if (el.overlayNickname && !el.overlayNickname.hidden) return true;
      if (el.overlayLeaderboard && !el.overlayLeaderboard.hidden) return true;
      return false;
    }

    function isInteractiveTarget(target) {
      if (!target || typeof target.closest !== "function") return false;
      return !!target.closest("button, input, textarea, select, [role='dialog'], .overlay");
    }

    function resolveSwipeDir(dx, dy, dist) {
      var absX = Math.abs(dx);
      var absY = Math.abs(dy);
      var AXIS_RATIO = 1.18;
      var CLEAR_OVERRIDE_DIST = 42;
      if (absX >= absY * AXIS_RATIO) return dx > 0 ? "right" : "left";
      if (absY >= absX * AXIS_RATIO) return dy > 0 ? "down" : "up";
      if (dist >= CLEAR_OVERRIDE_DIST) {
        return absX >= absY ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      }
      return null;
    }

    function bindTouchControls() {
      if (touchBound) return;
      touchBound = true;

      if (!canvas || typeof canvas.addEventListener !== "function") return;

      var SWIPE_THRESHOLD = 26;
      var TAP_MAX_DIST = 18;
      var TAP_MAX_MS = 450;

      var startX = 0;
      var startY = 0;
      var startAt = 0;
      var maxDist = 0;
      var gestureFired = false;
      var activeTouchId = null;

      function findTouch(list, id) {
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
          if (list[i].identifier === id) return list[i];
        }
        return null;
      }

      canvas.addEventListener(
        "touchstart",
        function (e) {
          if (!e || !e.touches) return;
          // Strictly ignore secondary fingers while primary finger is active
          if (activeTouchId !== null || e.touches.length !== 1) return;
          if (isModalBlockingSwipe() || isInteractiveTarget(e.target)) return;

          var t = e.touches[0];
          activeTouchId = t.identifier;
          startX = t.clientX;
          startY = t.clientY;
          startAt = Date.now();
          maxDist = 0;
          gestureFired = false;
          if (SS.audio && typeof SS.audio.unlock === "function") {
            SS.audio.unlock();
          }
        },
        { passive: true }
      );

      canvas.addEventListener(
        "touchmove",
        function (e) {
          if (isModalBlockingSwipe()) return;
          if (e && typeof e.preventDefault === "function") {
            e.preventDefault();
          }
          if (activeTouchId === null || gestureFired) return;
          var t = findTouch(e.touches, activeTouchId);
          if (!t) return;

          var dx = t.clientX - startX;
          var dy = t.clientY - startY;
          var dist = Math.hypot(dx, dy);
          if (dist > maxDist) maxDist = dist;

          if (dist >= SWIPE_THRESHOLD) {
            var dir = resolveSwipeDir(dx, dy, dist);
            if (dir) {
              // Latch: EXACTLY 1 move per gesture until finger lift!
              gestureFired = true;
              spawnSwipeFx(t.clientX, t.clientY, dir);
              triggerHaptic(8);
              emitMove(dir);
            }
          }
        },
        { passive: false }
      );

      canvas.addEventListener(
        "touchend",
        function (e) {
          if (activeTouchId === null) return;
          var matched = findTouch(e && e.changedTouches, activeTouchId);
          if (!matched) return;

          activeTouchId = null;
          var alreadyFired = gestureFired;
          gestureFired = false;

          if (alreadyFired || isModalBlockingSwipe()) return;

          var dx = matched.clientX - startX;
          var dy = matched.clientY - startY;
          var endDist = Math.hypot(dx, dy);
          var peakDist = Math.max(maxDist, endDist);
          var dt = Date.now() - startAt;

          if (peakDist >= SWIPE_THRESHOLD) {
            // Fast flick lifted before touchmove crossed axis threshold
            var absX = Math.abs(dx);
            var absY = Math.abs(dy);
            var dir =
              resolveSwipeDir(dx, dy, Math.max(endDist, 42)) ||
              (absX >= absY ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "down" : "up"));
            spawnSwipeFx(matched.clientX, matched.clientY, dir);
            triggerHaptic(8);
            emitMove(dir);
          } else if (peakDist < TAP_MAX_DIST && dt < TAP_MAX_MS) {
            // Clean single tap = EXACTLY 1 forward hop
            spawnTapFx(matched.clientX, matched.clientY);
            triggerHaptic(6);
            emitMove("up");
          }
        },
        { passive: true }
      );

      canvas.addEventListener(
        "touchcancel",
        function (e) {
          if (activeTouchId === null) return;
          if (!e || !e.changedTouches || findTouch(e.changedTouches, activeTouchId)) {
            activeTouchId = null;
            gestureFired = false;
          }
        },
        { passive: true }
      );
    }

    function renderLeaderboardRows(result) {
      if (!el.lbList) return;
      var entries = (result && Array.isArray(result.entries)) ? result.entries : [];
      var source = (result && result.source) || "local";
      var configured = result && result.configured;

      if (el.lbSourceBadge) {
        el.lbSourceBadge.textContent = source === "supabase" ? "Global" : "Local Top Scores";
        el.lbSourceBadge.classList.toggle("is-global", source === "supabase");
      }

      if (el.lbNote) {
        if (source === "supabase") {
          el.lbNote.textContent = "Top personal best per traveler.";
        } else if (configured && result && result.error) {
          el.lbNote.textContent = "Showing local scores (offline).";
        } else {
          el.lbNote.textContent = "Showing local top scores.";
        }
      }

      el.lbList.innerHTML = "";
      if (entries.length === 0) {
        var empty = document.createElement("div");
        empty.className = "lb-empty";
        empty.textContent = "No scores yet — hop out there and claim #1!";
        el.lbList.appendChild(empty);
        return;
      }

      entries.forEach(function (entry, idx) {
        var isSelf = !!entry.isSelf;
        var row = document.createElement("div");
        row.className =
          "lb-row" +
          (idx < 3 ? " lb-rank-" + (idx + 1) : "") +
          (isSelf ? " lb-row-self" : "");
        row.setAttribute("role", "listitem");

        var rankEl = document.createElement("span");
        rankEl.className = "lb-rank";
        rankEl.textContent = "#" + (idx + 1);

        var avatar = document.createElement("img");
        avatar.className = "lb-avatar";
        var ch = entry.character || "monk";
        avatar.src = spriteSrc(ch === "steav" ? "youngster_samurai" : ch);
        avatar.alt = "";
        avatar.onerror = function () { avatar.style.visibility = "hidden"; };

        var info = document.createElement("div");
        info.className = "lb-info";

        var nameRow = document.createElement("div");
        nameRow.className = "lb-name-row";
        var nameEl = document.createElement("span");
        nameEl.className = "lb-name";
        nameEl.textContent = String(entry.player_name || "Traveler");
        nameRow.appendChild(nameEl);
        if (isSelf) {
          var youBadge = document.createElement("span");
          youBadge.className = "lb-you-badge";
          youBadge.textContent = "YOU";
          nameRow.appendChild(youBadge);
        }

        var metaEl = document.createElement("span");
        metaEl.className = "lb-meta";
        var kmNum;
        if (entry.distance_km != null && isFinite(entry.distance_km)) {
          kmNum = Number(entry.distance_km).toFixed(1);
        } else if (entry.distance_rows != null && isFinite(entry.distance_rows)) {
          kmNum = (Number(entry.distance_rows) / 10).toFixed(1);
        } else {
          kmNum = (Number(entry.score || 0) / 10).toFixed(1);
        }
        metaEl.textContent = kmNum + " km" + (entry.max_combo >= 2 ? " · " + entry.max_combo + "x" : "");
        info.appendChild(nameRow);
        info.appendChild(metaEl);

        var scoreEl = document.createElement("span");
        scoreEl.className = "lb-score";
        scoreEl.textContent = String(entry.score || 0);

        row.appendChild(rankEl);
        row.appendChild(avatar);
        row.appendChild(info);
        row.appendChild(scoreEl);
        el.lbList.appendChild(row);
      });
    }

    function refreshLeaderboard() {
      if (!el.lbList) return;
      el.lbList.innerHTML = '<div class="lb-empty">Loading rankings...</div>';
      if (!SS.leaderboard || typeof SS.leaderboard.fetchTop !== "function") {
        renderLeaderboardRows({ source: "local", configured: false, entries: [] });
        return;
      }
      SS.leaderboard.fetchTop().then(renderLeaderboardRows);
    }

    function openLeaderboard() {
      if (!el.overlayLeaderboard) return;
      unlockAndClick();
      el.overlayLeaderboard.hidden = false;
      refreshLeaderboard();
    }

    function closeLeaderboard() {
      if (!el.overlayLeaderboard) return;
      el.overlayLeaderboard.hidden = true;
    }

    function promptNickname(opts) {
      if (!el.overlayNickname) return;
      var o = opts || {};
      var reason = o.reason === "edit" ? "edit" : "first_play";
      nickState.open = true;
      nickState.reason = reason;
      nickState.onAfterSave = typeof o.onAfterSave === "function" ? o.onAfterSave : null;

      if (el.nickTitle) {
        el.nickTitle.textContent = reason === "edit" ? "Change Nickname" : "Welcome to Steav Street!";
      }
      if (el.nickSubtitle) {
        el.nickSubtitle.textContent =
          reason === "edit"
            ? "Switch your traveler nickname. Personal bests stay tied to each name."
            : "Enter your nickname so every score & trophy is tied to you.";
      }
      if (el.btnNickSave) {
        el.btnNickSave.textContent = reason === "edit" ? "SAVE NAME" : "LET'S PLAY!";
      }
      if (el.btnNickCancel) {
        el.btnNickCancel.hidden = reason !== "edit";
      }
      if (el.nickError) {
        el.nickError.textContent = "";
      }
      if (el.nickInput) {
        el.nickInput.value = reason === "edit" ? cache.activePlayerName || "" : "";
      }

      el.overlayNickname.hidden = false;
      window.setTimeout(function () {
        if (el.nickInput && typeof el.nickInput.focus === "function") {
          el.nickInput.focus();
          if (typeof el.nickInput.select === "function" && reason === "edit") {
            el.nickInput.select();
          }
        }
      }, 30);
    }

    function closeNicknamePrompt() {
      if (!el.overlayNickname) return;
      nickState.open = false;
      nickState.onAfterSave = null;
      el.overlayNickname.hidden = true;
      if (el.nickError) el.nickError.textContent = "";
    }

    function handleNicknameSave() {
      var raw = el.nickInput ? el.nickInput.value : "";
      var clean = sanitizeNicknameLocal(raw);
      if (!clean) {
        if (el.nickError) el.nickError.textContent = "Please enter a nickname to continue!";
        if (el.nickInput && typeof el.nickInput.focus === "function") el.nickInput.focus();
        return;
      }

      if (SS.audio) {
        if (typeof SS.audio.unlock === "function") SS.audio.unlock();
        if (typeof SS.audio.playWelcome === "function") SS.audio.playWelcome();
      }

      var afterCb = nickState.onAfterSave;
      var wasFirstPlay = nickState.reason === "first_play";

      if (typeof cb.onSaveNickname === "function") {
        cb.onSaveNickname(clean);
      } else {
        if (SS.playerProfile && typeof SS.playerProfile.setNickname === "function") {
          SS.playerProfile.setNickname(clean);
        }
        if (SS.leaderboard && typeof SS.leaderboard.setPlayerName === "function") {
          SS.leaderboard.setPlayerName(clean);
        }
        sync({ playerName: clean, hasNickname: true });
      }

      closeNicknamePrompt();
      showToast(wasFirstPlay ? "Welcome, " + clean + "!" : "Nickname updated: " + clean, "milestone");

      if (typeof afterCb === "function") {
        afterCb(clean);
      }
    }

    function bindButtons() {
      if (el.btnLeaderboard) el.btnLeaderboard.addEventListener("click", openLeaderboard);
      if (el.btnTitleLeaderboard) el.btnTitleLeaderboard.addEventListener("click", openLeaderboard);
      if (el.btnGoLeaderboard) el.btnGoLeaderboard.addEventListener("click", openLeaderboard);
      if (el.btnEditNickname) {
        el.btnEditNickname.addEventListener("click", function () {
          unlockAndClick();
          promptNickname({ reason: "edit" });
        });
      }
      if (el.btnGoRename) {
        el.btnGoRename.addEventListener("click", function () {
          unlockAndClick();
          promptNickname({ reason: "edit" });
        });
      }
      if (el.btnGoRetry) {
        el.btnGoRetry.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onRetrySubmit === "function") {
            cb.onRetrySubmit();
          }
        });
      }
      if (el.btnNickRandom) {
        el.btnNickRandom.addEventListener("click", function () {
          unlockAndClick();
          if (el.nickInput) {
            el.nickInput.value = suggestNickname();
            if (el.nickError) el.nickError.textContent = "";
            if (typeof el.nickInput.focus === "function") el.nickInput.focus();
          }
        });
      }
      if (el.btnNickSave) {
        el.btnNickSave.addEventListener("click", handleNicknameSave);
      }
      if (el.btnNickCancel) {
        el.btnNickCancel.addEventListener("click", function () {
          unlockAndClick();
          closeNicknamePrompt();
        });
      }
      if (el.nickInput) {
        el.nickInput.addEventListener("keydown", function (e) {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            handleNicknameSave();
          } else if (e.key === "Escape" && nickState.reason === "edit") {
            e.preventDefault();
            closeNicknamePrompt();
          }
        });
        el.nickInput.addEventListener("input", function () {
          if (el.nickError && el.nickError.textContent) {
            el.nickError.textContent = "";
          }
        });
      }
      if (el.overlayNickname) {
        el.overlayNickname.addEventListener("click", function (e) {
          if (e.target === el.overlayNickname && nickState.reason === "edit") {
            closeNicknamePrompt();
          }
        });
      }
      if (el.btnLbRefresh) el.btnLbRefresh.addEventListener("click", function () {
        unlockAndClick();
        refreshLeaderboard();
      });
      if (el.btnLbClose) el.btnLbClose.addEventListener("click", function () {
        unlockAndClick();
        closeLeaderboard();
      });
      if (el.overlayLeaderboard) {
        el.overlayLeaderboard.addEventListener("click", function (e) {
          if (e.target === el.overlayLeaderboard) closeLeaderboard();
        });
      }
      window.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        if (el.overlayLeaderboard && !el.overlayLeaderboard.hidden) {
          closeLeaderboard();
          return;
        }
        if (nickState.open && nickState.reason === "edit") {
          closeNicknamePrompt();
        }
      });
      if (el.btnPlay) {
        el.btnPlay.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onPlay === "function") cb.onPlay();
        });
      }

      if (el.btnRestart) {
        el.btnRestart.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onRestart === "function") cb.onRestart();
        });
      }

      if (el.btnPauseRestart) {
        el.btnPauseRestart.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onRestart === "function") cb.onRestart();
        });
      }

      if (el.btnPause) {
        el.btnPause.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onPauseToggle === "function") cb.onPauseToggle();
        });
      }

      if (el.btnResume) {
        el.btnResume.addEventListener("click", function () {
          unlockAndClick();
          if (typeof cb.onPauseToggle === "function") cb.onPauseToggle();
        });
      }

      if (el.btnMusic) {
        el.btnMusic.addEventListener("click", function () {
          if (SS.audio && typeof SS.audio.unlock === "function") {
            SS.audio.unlock();
          }
          if (typeof cb.onMusicToggle === "function") {
            cb.onMusicToggle();
          } else if (SS.audio && typeof SS.audio.toggleMusic === "function") {
            var nowMusicMuted = SS.audio.toggleMusic();
            sync({ musicMuted: nowMusicMuted });
          }
          if (SS.audio && typeof SS.audio.playClick === "function" && !SS.audio.isMuted()) {
            SS.audio.playClick();
          }
        });
      }

      if (el.btnMute) {
        el.btnMute.addEventListener("click", function () {
          if (SS.audio && typeof SS.audio.unlock === "function") {
            SS.audio.unlock();
          }
          if (typeof cb.onMuteToggle === "function") {
            cb.onMuteToggle();
          } else if (SS.audio && typeof SS.audio.toggleMute === "function") {
            var nowMuted = SS.audio.toggleMute();
            sync({ muted: nowMuted });
          }
          if (SS.audio && typeof SS.audio.playClick === "function" && !SS.audio.isMuted()) {
            SS.audio.playClick();
          }
        });
      }
    }

    buildCharacterPickers();
    bindButtons();
    bindTouchControls();

    return {
      sync: sync,
      showToast: showToast,
      bindTouchControls: bindTouchControls,
      openLeaderboard: openLeaderboard,
      closeLeaderboard: closeLeaderboard,
      promptNickname: promptNickname,
      closeNicknamePrompt: closeNicknamePrompt
    };
  }

  SS.createUI = createUI;
})();
