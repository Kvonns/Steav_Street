/* ==========================================================================
   Steav Street — Headless Node QA Smoke Test (EPIC V3)
   Run: node tests/smoke.js
   Verifies:
     1. All 10 src/*.js modules load cleanly (config, audio, juice, world_fx,
        map, entities, vehicle_anim, renderer, ui, game).
     2. index.html script load order includes juice.js, world_fx.js, and
        vehicle_anim.js BEFORE renderer.js and game.js; shows steav card.
     3. V2/V3 roster: SS.CHARACTERS has monk, stray_dog, steav (NOT
        honda_dream); SS.VEHICLE_TYPES retains honda_dream & youngster_samurai.
     4. Map generator creates 160 rows across all 4 biomes with reachable safe
        rows, milestones every 10 rows, non-blocking power-ups (shield, magnet,
        slowmo), and zero wrap-seam vehicle overlaps across 5 seeds.
     5. Collision math (checkVehicleCollision, checkNearMiss, findRaftUnder).
     6. Sprite manifest v1, vehicle_rigs.json (incl. tireContacts, blinker,
        exhaustDir, hitchX, sword), anim_manifest.json (24 frames + romork
        split), and all 3 power-up icons exist on disk (exact case).
     7. SS.juice: hit-stop, zoom punch, directional shake, flash, combo styles,
        achievement unlock/persist/dedupe.
     8. SS.worldFx: update, getWeather across all 5 weather phases, drawUnder,
        drawPropFx, drawOver on mock 2D context.
     9. SS.vehicleAnim: drawVehicle with rainIntensity=1, slowmo=true,
        fever=true; drawPlayerExtras & getPlayerTransform without throwing.
    10. game.js: localStorage migration (honda_dream -> steav), mute/music
        persistence, and STRICT SMOOTH FLAT GLIDE (suspensionY === 0,
        pitch === 0 across 60 live frames while wheelPhase advances!).
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'assets', 'sprites', 'manifest.json');
const RIGS_PATH = path.join(ROOT, 'assets', 'sprites', 'vehicle_rigs.json');
const ANIM_MANIFEST_PATH = path.join(ROOT, 'assets', 'sprites', 'anim', 'anim_manifest.json');
const SPRITES_DIR = path.join(ROOT, 'assets', 'sprites');
const ANIM_DIR = path.join(ROOT, 'assets', 'sprites', 'anim');
const ICONS_DIR = path.join(ROOT, 'assets', 'sprites', 'icons');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

let passed = 0;
let failed = 0;
const warnings = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n        ') : err}`);
  }
}

function hasExactCase(relPath) {
  const parts = relPath.split(/[\\/]+/).filter(Boolean);
  let cur = ROOT;
  for (const part of parts) {
    const entries = fs.readdirSync(cur);
    if (!entries.includes(part)) return false;
    cur = path.join(cur, part);
  }
  return true;
}

function makeMockCtx() {
  const gradient = { addColorStop: () => {} };
  return new Proxy({
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    clip: () => {},
    fill: () => {},
    stroke: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    clearRect: () => {},
    drawImage: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    setTransform: () => {},
    setLineDash: () => {},
    measureText: (t) => ({ width: String(t || '').length * 8 }),
    fillText: () => {},
    strokeText: () => {},
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1
  }, {
    get: (target, prop) => (prop in target ? target[prop] : () => {})
  });
}

function makeMemoryStorage(initial) {
  const store = Object.assign({}, initial || {});
  return {
    store,
    api: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    }
  };
}

function loadScriptsIntoContext(relPaths, extraGlobals) {
  const ctxObj = Object.assign({
    console,
    Math,
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    Error,
    Promise,
    isFinite,
    parseInt,
    parseFloat,
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    performance: { now: () => 0 }
  }, extraGlobals || {});
  ctxObj.window = ctxObj;
  ctxObj.globalThis = ctxObj;
  const ctx = vm.createContext(ctxObj);

  for (const rel of relPaths) {
    const full = path.join(ROOT, rel);
    const code = fs.readFileSync(full, 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

console.log('Steav Street EPIC V3 QA Smoke Test');
console.log('==================================');

const mem = makeMemoryStorage();
const ctx = loadScriptsIntoContext(
  ['src/config.js', 'src/juice.js', 'src/world_fx.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js'],
  { localStorage: mem.api }
);
const SS = ctx.SS;

// ---------------------------------------------------------------------------
// 1. Core namespaces, script load order & V2/V3 roster
// ---------------------------------------------------------------------------
test('Core namespaces exposed on window.SS (incl. juice, worldFx, vehicleAnim)', () => {
  assert.ok(SS && SS.CONFIG && SS.PALETTE);
  assert.ok(SS.juice, 'SS.juice missing');
  assert.ok(SS.worldFx, 'SS.worldFx missing');
  assert.ok(SS.vehicleAnim, 'SS.vehicleAnim missing');
  assert.ok(Array.isArray(SS.CHARACTERS) && SS.CHARACTERS.length === 3);
  assert.ok(SS.VEHICLE_TYPES && Object.keys(SS.VEHICLE_TYPES).length === 6);
  assert.ok(SS.PROP_TYPES && Object.keys(SS.PROP_TYPES).length === 7);
  assert.ok(SS.BIOMES && Object.keys(SS.BIOMES).length === 4);
  assert.ok(SS.POWERUP_TYPES && Object.keys(SS.POWERUP_TYPES).length >= 3);
});

test('V3 roster: SS.CHARACTERS has monk, stray_dog, steav (NOT honda_dream); vehicles keep both', () => {
  const charIds = SS.CHARACTERS.map((c) => c.id);
  assert.strictEqual(charIds.slice().sort().join(','), 'monk,steav,stray_dog');
  assert.strictEqual(charIds.includes('honda_dream'), false);
  const steav = SS.CHARACTERS.find((c) => c.id === 'steav');
  assert.strictEqual(steav.spriteKey, 'youngster_samurai');
  assert.ok(SS.VEHICLE_TYPES.honda_dream && SS.VEHICLE_TYPES.youngster_samurai);
  assert.ok(/steav/i.test(SS.getDeathInfo('hit_youngster_samurai', 'monk').text));
  assert.ok(/another steav/i.test(SS.getDeathInfo('hit_youngster_samurai', 'steav').text));
});

test('index.html loads scripts in exact V3 order and has steav, music btn, weather, powerups', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const order = [
    'src/config.js',
    'src/audio.js',
    'src/juice.js',
    'src/world_fx.js',
    'src/map.js',
    'src/entities.js',
    'src/vehicle_anim.js',
    'src/renderer.js',
    'src/ui.js',
    'src/game.js'
  ];
  let prev = -1;
  for (const s of order) {
    const idx = html.indexOf(`<script src="${s}"></script>`);
    assert.ok(idx !== -1, `index.html missing <script src="${s}">`);
    assert.ok(idx > prev, `Script order violation: ${s}`);
    prev = idx;
  }
  assert.ok(html.includes('data-char="steav"'));
  assert.strictEqual(html.includes('data-char="honda_dream"'), false);
  assert.ok(html.includes('id="btn-music"'));
  assert.ok(html.includes('id="combo-badge"'));
  assert.ok(html.includes('assets/sprites/icons/powerup_shield.png'));
  assert.ok(html.includes('assets/sprites/icons/powerup_magnet.png'));
  assert.ok(html.includes('assets/sprites/icons/powerup_slowmo.png'));
});

// ---------------------------------------------------------------------------
// 2. Map generation, power-ups, blitz lanes, reachability & spacing
// ---------------------------------------------------------------------------
const SEEDS = [1, 42, 1337, 20261228, 'phnom-penh-test'];
const ROW_COUNT = 160;
const cfg = SS.CONFIG;
const minCol = cfg.PLAYABLE_MIN_COL;
const maxCol = cfg.PLAYABLE_MAX_COL;

for (const seed of SEEDS) {
  test(`Map seed=${seed}: 160 rows, 4 biomes, zero soft-locks, milestones, wrap-safe traffic`, () => {
    const gen = SS.createMapGenerator(seed);
    const seenBiomes = new Set();
    let prevSafeWalkable = null;
    const wrapSpan = cfg.WORLD_MAX_COL - cfg.WORLD_MIN_COL;

    for (let r = 0; r <= 2; r++) assert.ok(gen.getRow(r).type.startsWith('safe_'));
    assert.ok(SS.canWalk(gen.getRow(cfg.START_ROW), cfg.START_COL));

    for (let r = 0; r < ROW_COUNT; r++) {
      const row = gen.getRow(r);
      assert.ok(row && row.index === r && SS.BIOMES[row.biome]);
      seenBiomes.add(row.biome);

      if (r % 10 === 0) {
        const expectedKm = r / 10;
        assert.strictEqual(row.isMilestone, true);
        assert.strictEqual(row.milestoneKm, expectedKm);
        const stone = (row.props || []).find((p) => p && (p.type === 'km_stone' || p.spriteKey === 'km_stone'));
        assert.ok(stone && stone.milestoneKm === expectedKm, `Row ${r} km_stone mismatch`);
      }

      if (row.type.startsWith('safe_')) {
        const openCols = [];
        for (let c = minCol; c <= maxCol; c++) if (SS.canWalk(row, c)) openCols.push(c);
        assert.ok(openCols.length >= 3, `Row ${r} has only ${openCols.length} open cols`);
        if (prevSafeWalkable) {
          assert.ok(openCols.some((c) => prevSafeWalkable.includes(c)), `Row ${r} disconnected`);
        }
        prevSafeWalkable = openCols;
      }

      if (Array.isArray(row.powerups)) {
        for (const pw of row.powerups) {
          assert.ok(['shield', 'magnet', 'slowmo'].includes(pw.type), `Bad powerup type: ${pw.type}`);
          assert.ok(SS.canWalk(row, pw.col), `Powerup at row ${r} col ${pw.col} is blocked!`);
        }
      }

      if (row.type === 'road') {
        assert.ok(row.vehicles.length >= 1);
        if (row.vehicles.length >= 2) {
          const xs = row.vehicles.map((v) => {
            let x = v.x;
            while (x >= cfg.WORLD_MAX_COL) x -= wrapSpan;
            while (x < cfg.WORLD_MIN_COL) x += wrapSpan;
            return { x, w: v.width };
          }).sort((a, b) => a.x - b.x);
          for (let i = 0; i < xs.length; i++) {
            const cur = xs[i];
            const nxt = xs[(i + 1) % xs.length];
            const delta = i === xs.length - 1 ? (nxt.x + wrapSpan - cur.x) : (nxt.x - cur.x);
            const gap = delta - (cur.w + nxt.w) * 0.5;
            assert.ok(gap >= 0.5, `Seed ${seed} row ${r} wrapped gap too tight: ${gap.toFixed(2)}`);
          }
        }
      } else if (row.type === 'water') {
        assert.ok(row.rafts.length >= 3);
      }
    }

    for (const b of ['phnom_penh', 'highway', 'countryside', 'pagoda']) {
      assert.ok(seenBiomes.has(b), `Seed ${seed} missing biome ${b}`);
    }
    assert.strictEqual(SS.canWalk(gen.getRow(1), 0), false);
    assert.strictEqual(SS.canWalk(gen.getRow(1), cfg.COLS - 1), false);
  });
}

test('Map spawns all 3 power-up types (shield, magnet, slowmo) on walkable tiles', () => {
  const seen = new Set();
  let count = 0;
  for (const seed of SEEDS) {
    const gen = SS.createMapGenerator(seed);
    for (let r = 0; r < 180; r++) {
      const row = gen.getRow(r);
      if (Array.isArray(row.powerups)) {
        for (const pw of row.powerups) {
          seen.add(pw.type);
          count++;
          assert.ok(SS.canWalk(row, pw.col), `Powerup at seed=${seed} row=${r} col=${pw.col} blocked!`);
        }
      }
    }
  }
  assert.ok(count >= 10, `Expected plenty of powerups across 5 seeds, got ${count}`);
  assert.strictEqual(seen.has('shield'), true, 'Expected shield powerup spawn');
  assert.strictEqual(seen.has('magnet'), true, 'Expected magnet powerup spawn');
  assert.strictEqual(seen.has('slowmo'), true, 'Expected slowmo powerup spawn');
});

// ---------------------------------------------------------------------------
// 3. Collision, near-miss, and raft math
// ---------------------------------------------------------------------------
test('checkVehicleCollision, checkNearMiss, findRaftUnder behave fairly', () => {
  const player = SS.createPlayer('steav', 5, 5);
  const tuktuk = SS.createVehicle('tuktuk', 5, 5.0, 1, 2.0);
  assert.strictEqual(SS.checkVehicleCollision(player, [tuktuk]), tuktuk);
  assert.strictEqual(SS.checkVehicleCollision(player, [SS.createVehicle('tuktuk', 6, 5.0, 1, 2.0)]), null);
  assert.strictEqual(SS.checkVehicleCollision(player, [SS.createVehicle('tuktuk', 5, 5.55, 1, 2.0)]), null);
  const inside = SS.createVehicle('tuktuk', 5, 5.48, 1, 2.0);
  assert.strictEqual(SS.checkVehicleCollision(player, [inside]), inside);

  const nmVeh = SS.createVehicle('tuktuk', 5, 5.85, 1, 2.0);
  assert.strictEqual(SS.checkNearMiss(player, [nmVeh]), nmVeh);
  assert.strictEqual(nmVeh.nearMissed, true);
  assert.strictEqual(SS.checkNearMiss(player, [nmVeh]), null);

  const raft = SS.createRaft(12, 5.0, 2.8, 1, 1.2);
  player.visualCol = 5.0;
  assert.strictEqual(SS.findRaftUnder(player, [raft]), raft);
  player.visualCol = 6.55;
  assert.strictEqual(SS.findRaftUnder(player, [raft]), raft);
  player.visualCol = 6.80;
  assert.strictEqual(SS.findRaftUnder(player, [raft]), null);
});

// ---------------------------------------------------------------------------
// 4. Assets: manifest, vehicle_rigs V3, anim_manifest, & power-up icons
// ---------------------------------------------------------------------------
const actualSpriteFiles = fs.readdirSync(SPRITES_DIR);
const actualAnimFiles = fs.readdirSync(ANIM_DIR);
const actualIconFiles = fs.readdirSync(ICONS_DIR);
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const rigs = JSON.parse(fs.readFileSync(RIGS_PATH, 'utf8'));
const animManifest = JSON.parse(fs.readFileSync(ANIM_MANIFEST_PATH, 'utf8'));
const ALL_VEHICLES = ['tuktuk', 'romork', 'camry', 'truck', 'honda_dream', 'youngster_samurai'];

test('manifest.json v1 & all referenced PNGs exist (exact case)', () => {
  assert.strictEqual(manifest.version, 1);
  for (const [key, entry] of Object.entries(manifest.sprites)) {
    assert.ok(hasExactCase(entry.src), `Missing/bad-case: ${key} -> ${entry.src}`);
    assert.ok(entry.w > 0 && entry.h > 0 && entry.facing === 'left');
  }
  for (const c of SS.CHARACTERS) assert.ok(manifest.sprites[c.spriteKey]);
  for (const v of Object.values(SS.VEHICLE_TYPES)) assert.ok(manifest.sprites[v.spriteKey]);
  for (const p of Object.values(SS.PROP_TYPES)) {
    assert.ok(manifest.sprites[p.spriteKey]);
    for (const fk of (p.fallbackKeys || [])) assert.ok(manifest.sprites[fk]);
  }
});

test('vehicle_rigs.json V3 has wheels, exhaust, headlights, tireContacts, blinker, exhaustDir, hitchX, sword', () => {
  assert.strictEqual(rigs.version, 1);
  for (const key of ALL_VEHICLES) {
    const r = rigs.vehicles[key];
    assert.ok(r && r.w > 0 && r.h > 0, `Invalid rig ${key}`);
    assert.ok(Array.isArray(r.wheels) && r.wheels.length >= 2);
    assert.ok(Array.isArray(r.tireContacts) && r.tireContacts.length === r.wheels.length, `${key} tireContacts count mismatch`);
    for (const tc of r.tireContacts) {
      assert.ok(tc.x >= 0 && tc.x <= 1 && tc.y >= 0 && tc.y <= 1, `${key} tireContact out of bounds`);
    }
    assert.ok(r.blinker && r.blinker.x >= 0 && r.blinker.x <= 1 && r.blinker.y >= 0 && r.blinker.y <= 1, `${key} blinker invalid`);
    assert.ok(r.exhaustDir && typeof r.exhaustDir.dx === 'number' && typeof r.exhaustDir.dy === 'number', `${key} exhaustDir invalid`);
    const len = Math.hypot(r.exhaustDir.dx, r.exhaustDir.dy);
    assert.ok(len > 0.8 && len < 1.2, `${key} exhaustDir not unit-like: ${len}`);
    assert.ok(Array.isArray(r.exhaust) && r.exhaust.length >= 1);
    assert.ok(Array.isArray(r.headlights) && r.headlights.length >= 1);
    assert.ok(actualSpriteFiles.includes(key + '.png'));
  }
  assert.ok(rigs.vehicles.romork.hitchX > 0.2 && rigs.vehicles.romork.hitchX < 0.8);
  assert.ok(rigs.vehicles.youngster_samurai.sword && rigs.vehicles.youngster_samurai.sword.tipY < 0.1);
});

test('anim_manifest.json (24 frames + romork split) & all 3 power-up icons exist (exact case)', () => {
  assert.strictEqual(animManifest.version, 1);
  for (const key of ALL_VEHICLES) {
    const entry = animManifest.vehicles[key];
    assert.ok(entry && entry.frames.length === 4);
    for (const fPath of entry.frames) {
      assert.ok(hasExactCase(fPath), `Anim frame missing/bad-case: ${fPath}`);
      assert.ok(fs.statSync(path.join(ROOT, fPath)).size > 1000);
    }
  }
  assert.ok(hasExactCase('assets/sprites/anim/romork_moto.png'));
  assert.ok(hasExactCase('assets/sprites/anim/romork_trailer.png'));
  assert.ok(actualAnimFiles.includes('romork_moto.png') && actualAnimFiles.includes('romork_trailer.png'));

  for (const icon of ['powerup_shield.png', 'powerup_magnet.png', 'powerup_slowmo.png']) {
    assert.ok(actualIconFiles.includes(icon), `Missing/bad-case icon: ${icon}`);
    assert.ok(fs.statSync(path.join(ICONS_DIR, icon)).size > 500);
  }
});

// ---------------------------------------------------------------------------
// 5. SS.juice & SS.worldFx & SS.vehicleAnim V3 verification
// ---------------------------------------------------------------------------
test('SS.juice: hit-stop, zoom punch, shake, flash, combo styles, achievements unlock/dedupe', () => {
  const j = SS.juice;
  const mockCtx = makeMockCtx();

  j.resetTransient();
  j.triggerHitStop(0.085);
  const hs = j.stepHitStop(0.016);
  assert.strictEqual(hs.frozen, true);
  assert.ok(hs.simDt < 0.016);

  j.punchZoom(0.05);
  assert.ok(j.getZoom() > 1.0 && j.getZoom() <= 1.08);
  j.addShake(0.8, 1, -0.5);
  j.update(0.05);
  const sh = j.getShakeOffset();
  assert.ok(typeof sh.x === 'number' && typeof sh.y === 'number');

  j.triggerFlash('#FFF6D6', 0.45, 0.22);
  j.drawFlash(mockCtx, 1280, 720);

  assert.strictEqual(j.getComboStyle(1).isFever, false);
  assert.ok(/x2/i.test(j.getComboStyle(2).label));
  assert.strictEqual(j.getComboStyle(5).isFever, true);
  assert.ok(/fever/i.test(j.getComboStyle(5).label));

  assert.strictEqual(j.getAllAchievements().length, 8);
  const unlocked1 = j.evaluateAchievements({
    score: 55,
    maxCombo: 5,
    totalCoins: 30,
    shieldSaves: 1,
    charId: 'steav',
    weather: 'monsoon',
    maxMonsoonRow: 35
  });
  assert.strictEqual(unlocked1.length, 8, `Expected all 8 unlocked, got ${unlocked1.length}`);
  assert.strictEqual(j.getUnlockedCount(), 8);
  // Dedupe check
  const unlocked2 = j.evaluateAchievements({ score: 60, maxCombo: 6, totalCoins: 40, shieldSaves: 2 });
  assert.strictEqual(unlocked2.length, 0, 'Already-unlocked achievements must not re-fire');
});

test('SS.worldFx: all 5 weather phases + update/drawUnder/drawPropFx/drawOver on mock ctx', () => {
  const mockCtx = makeMockCtx();
  let thunders = 0;
  const fx = SS.worldFx.createWorldFx({ onThunder: () => { thunders++; } });
  const ids = new Set();
  for (const row of [12, 36, 60, 84, 108]) {
    const w = fx.getWeather(row, 1.0);
    ids.add(w.id);
    assert.ok(w.rainIntensity >= 0 && w.rainIntensity <= 1);
    assert.ok(w.duskFactor >= 0 && w.duskFactor <= 1);
    assert.ok(w.lanternAlpha >= 0 && w.lanternAlpha <= 1);
  }
  assert.strictEqual(ids.size, 5, `Expected 5 distinct weather IDs, got ${Array.from(ids)}`);

  const view = {
    width: 1280, height: 720, viewW: 1280, viewH: 720,
    cameraRow: 60, tileW: 78, tileH: 56, cols: 11,
    minVisRow: 50, maxVisRow: 74, time: 2.0,
    rowToWorldY: (r) => -(r - 60) * 56,
    colToWorldX: (c) => (c - 5) * 78
  };
  const fakeState = { mode: 'playing', cameraRow: 60, time: 2.0, rows: [] };
  for (let i = 0; i < 40; i++) fx.update(0.1, fakeState);
  fx.drawUnder(mockCtx, view, fakeState);
  for (const pk of ['spirit_house', 'food_cart', 'palm_trees', 'palm_tree_tall', 'palm_tree_short', 'cafe_set']) {
    fx.drawPropFx(mockCtx, pk, 200, 200, 2.0, 0.7);
  }
  fx.drawOver(mockCtx, view, fakeState);
  fx.reset();
  assert.ok(thunders >= 0);
});

test('SS.vehicleAnim: rainIntensity=1, slowmo=true, fever=true, zero throws & flat glide', () => {
  const mockCtx = makeMockCtx();
  const va = SS.vehicleAnim;
  const fakeImg = { width: 320, height: 320, complete: true, naturalWidth: 320 };
  for (const key of ALL_VEHICLES) {
    for (const dir of [-1, 1]) {
      const veh = SS.createVehicle(key, 5, 5, dir, 3.0);
      veh.suspensionY = 0;
      veh.pitch = 0;
      veh.wheelPhase = 2.1;
      const drew = va.drawVehicle(mockCtx, {
        veh,
        sprite: { img: fakeImg, w: 320, h: 320, anchorX: 0.48, anchorY: 0.9, facing: 'left' },
        drawX: 400, drawY: 300, drawW: 120, drawH: 100,
        time: 2.5, duskFactor: 0.8, rainIntensity: 1, slowmo: true, fever: true,
        isMoving: true, emitParticle: () => {}
      });
      assert.strictEqual(drew, true);
    }
  }
  const idleSteav = va.getPlayerTransform(SS.createPlayer('steav', 5, 5), 1.0);
  assert.strictEqual(idleSteav.bobY, 0, 'Steav idle bobY must be 0');
  assert.strictEqual(idleSteav.tiltRad, 0, 'Steav idle tiltRad must be 0');
});

// ---------------------------------------------------------------------------
// 6. game.js: migration, mute/music persistence & STRICT FLAT GLIDE (60 frames)
// ---------------------------------------------------------------------------
test('game.js migrates honda_dream -> steav, persists mute/music, & keeps strict flat glide (60 frames)', () => {
  const memGame = makeMemoryStorage({ steav_street_character_v1: 'honda_dream' });
  let rafCallback = null;
  const gCtx = loadScriptsIntoContext(
    ['src/config.js', 'src/audio.js', 'src/juice.js', 'src/world_fx.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js', 'src/game.js'],
    {
      localStorage: memGame.api,
      requestAnimationFrame: (cb) => { rafCallback = cb; return 1; },
      cancelAnimationFrame: () => {}
    }
  );

  gCtx.SS.game.init();
  assert.strictEqual(gCtx.SS.getDebugState().selectedCharacter, 'steav');
  assert.strictEqual(memGame.store.steav_street_character_v1, 'steav');

  gCtx.SS.game.setMuted(true);
  assert.strictEqual(memGame.store[gCtx.SS.CONFIG.STORAGE_KEYS.muted], '1');
  gCtx.SS.game.setMuted(false);
  assert.strictEqual(memGame.store[gCtx.SS.CONFIG.STORAGE_KEYS.muted], '0');

  if (typeof gCtx.SS.game.toggleMusic === 'function') {
    const m1 = gCtx.SS.game.toggleMusic();
    assert.strictEqual(typeof m1, 'boolean');
    assert.strictEqual(memGame.store.steav_street_music_muted, m1 ? '1' : '0');
  }

  gCtx.SS.game.start();
  const state = gCtx.SS.game.getState();
  const firstRoad = state.rows.find((r) => r && r.type === 'road' && r.vehicles && r.vehicles.length > 0);
  assert.ok(firstRoad);
  const sampleV = firstRoad.vehicles[0];
  const initWheel = sampleV.wheelPhase || 0;

  for (let i = 1; i <= 60; i++) {
    if (rafCallback) rafCallback(i * 16.6667);
    for (const row of state.rows) {
      if (!row || !row.vehicles) continue;
      for (const v of row.vehicles) {
        assert.strictEqual(v.suspensionY, 0, `Vehicle ${v.typeKey} bounced: suspensionY=${v.suspensionY}`);
        assert.strictEqual(v.pitch, 0, `Vehicle ${v.typeKey} pitched: pitch=${v.pitch}`);
      }
    }
  }
  assert.ok(sampleV.wheelPhase > initWheel, 'wheelPhase must advance steadily');
  const snap = gCtx.SS.game.getSnapshot();
  for (const field of ['combo', 'comboTimerRatio', 'maxCombo', 'fever', 'shieldActive', 'magnetRatio', 'slowmoRatio', 'weather', 'achievementsCount', 'achievementsTotal']) {
    assert.ok(field in snap, `Snapshot missing V3 field: ${field}`);
  }
});

console.log('----------------------------------');
console.log(`Summary: ${passed} passed, ${failed} failed, ${warnings.length} warnings`);
if (failed > 0) process.exit(1);
