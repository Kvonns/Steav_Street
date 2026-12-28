/* ==========================================================================
   Steav Street — Headless Node QA Smoke Test (V2 Mega Swarm)
   Run: node tests/smoke.js
   Verifies:
     1. config.js, map.js, entities.js, vehicle_anim.js load cleanly.
     2. Map generator creates 160 rows across all biomes without throwing.
     3. Every safe row has reachable walkable columns connected from previous
        safe row (zero soft-locks across 5 seeds).
     4. Milestone rows (0, 10, 20, 30...) have milestoneKm & km_stone prop.
     5. Road vehicle spacing & water raft spacing have zero wrap-seam overlap.
     6. Collision math (checkVehicleCollision, checkNearMiss, findRaftUnder).
     7. Sprite manifest v1 & exact-case disk existence for all characters,
        vehicles, props, fallback keys, and death culprits.
     8. index.html loads src/vehicle_anim.js BEFORE src/renderer.js and lists
        steav (no honda_dream selectable card).
     9. SS.CHARACTERS has monk, stray_dog, steav (sprite youngster_samurai)
        and NOT honda_dream; SS.VEHICLE_TYPES STILL has honda_dream &
        youngster_samurai.
    10. localStorage migration from 'honda_dream' -> 'steav' works cleanly.
    11. assets/sprites/vehicle_rigs.json has all 6 vehicles with valid
        normalized wheel ellipses, exhausts, headlights, romork.hitchX, and
        youngster_samurai.sword.
    12. assets/sprites/anim/anim_manifest.json has 4 valid PNG frames for all
        6 vehicles + romork_moto.png & romork_trailer.png on disk (exact case).
    13. SS.vehicleAnim initializes & executes drawVehicle, drawPlayerExtras,
        and getPlayerTransform on a mock 2D context without throwing.
    14. Vehicle simulation advances wheelPhase, animPhase, suspensionY, pitch,
        and speedRatio smoothly without introducing wrap-seam overlaps.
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

function warn(msg) {
  warnings.push(msg);
  console.warn(`  WARN  ${msg}`);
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

console.log('Steav Street V2 QA Smoke Test');
console.log('=============================');

const ctx = loadScriptsIntoContext(['src/config.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js']);
const SS = ctx.SS;

// ---------------------------------------------------------------------------
// 1. Core namespaces & V2 character / vehicle roster
// ---------------------------------------------------------------------------
test('Core namespaces exposed on window.SS (incl. vehicleAnim)', () => {
  assert.ok(SS, 'window.SS missing');
  assert.ok(SS.CONFIG, 'SS.CONFIG missing');
  assert.ok(SS.PALETTE, 'SS.PALETTE missing');
  assert.ok(SS.vehicleAnim, 'SS.vehicleAnim missing');
  assert.ok(Array.isArray(SS.CHARACTERS) && SS.CHARACTERS.length === 3, 'Expected 3 SS.CHARACTERS');
  assert.ok(SS.VEHICLE_TYPES && Object.keys(SS.VEHICLE_TYPES).length === 6, 'Expected 6 SS.VEHICLE_TYPES');
  assert.ok(SS.PROP_TYPES && Object.keys(SS.PROP_TYPES).length === 7, 'Expected 7 SS.PROP_TYPES');
  assert.ok(SS.BIOMES && Object.keys(SS.BIOMES).length === 4, 'Expected 4 SS.BIOMES');
});

test('V2 roster: SS.CHARACTERS has monk, stray_dog, steav (NOT honda_dream); SS.VEHICLE_TYPES retains both', () => {
  const charIds = SS.CHARACTERS.map((c) => c.id);
  assert.strictEqual(charIds.slice().sort().join(','), 'monk,steav,stray_dog');
  assert.strictEqual(charIds.includes('honda_dream'), false, 'honda_dream must NOT be in SS.CHARACTERS');
  const steav = SS.CHARACTERS.find((c) => c.id === 'steav');
  assert.strictEqual(steav.spriteKey, 'youngster_samurai', 'steav must use youngster_samurai spriteKey');

  assert.ok(SS.VEHICLE_TYPES.honda_dream, 'honda_dream must remain in SS.VEHICLE_TYPES');
  assert.ok(SS.VEHICLE_TYPES.youngster_samurai, 'youngster_samurai must remain in SS.VEHICLE_TYPES');

  const normalDeath = SS.getDeathInfo('hit_youngster_samurai', 'monk');
  const mirrorDeath = SS.getDeathInfo('hit_youngster_samurai', 'steav');
  assert.ok(/steav/i.test(normalDeath.text), `Expected Steav mention in death text, got: ${normalDeath.text}`);
  assert.ok(/another steav/i.test(mirrorDeath.text), `Expected mirror Steav copy, got: ${mirrorDeath.text}`);
});

test('index.html loads src/vehicle_anim.js BEFORE src/renderer.js and shows steav card', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const animIdx = html.indexOf('<script src="src/vehicle_anim.js"></script>');
  const rendIdx = html.indexOf('<script src="src/renderer.js"></script>');
  assert.ok(animIdx !== -1, 'index.html missing src/vehicle_anim.js script tag');
  assert.ok(rendIdx !== -1, 'index.html missing src/renderer.js script tag');
  assert.ok(animIdx < rendIdx, 'src/vehicle_anim.js MUST load before src/renderer.js');

  assert.ok(html.includes('data-char="steav"'), 'index.html missing data-char="steav" card');
  assert.strictEqual(html.includes('data-char="honda_dream"'), false, 'index.html must not contain honda_dream char card');
  assert.ok(html.includes('assets/sprites/youngster_samurai.png'), 'index.html missing Steav sprite thumbnail');
});

// ---------------------------------------------------------------------------
// 2. Map generation across 5 seeds, biomes, reachability, milestones & spacing
// ---------------------------------------------------------------------------
const SEEDS = [1, 42, 1337, 20261228, 'phnom-penh-test'];
const ROW_COUNT = 160;
const cfg = SS.CONFIG;
const minCol = cfg.PLAYABLE_MIN_COL;
const maxCol = cfg.PLAYABLE_MAX_COL;

for (const seed of SEEDS) {
  test(`Map seed=${seed}: generates ${ROW_COUNT} rows across all 4 biomes`, () => {
    const gen = SS.createMapGenerator(seed);
    const seenBiomes = new Set();
    const seenTypes = new Set();
    for (let r = 0; r < ROW_COUNT; r++) {
      const row = gen.getRow(r);
      assert.ok(row && row.index === r);
      assert.ok(SS.BIOMES[row.biome]);
      seenBiomes.add(row.biome);
      seenTypes.add(row.type);
    }
    for (const b of ['phnom_penh', 'highway', 'countryside', 'pagoda']) {
      assert.ok(seenBiomes.has(b), `Seed ${seed} missing biome ${b}`);
    }
    for (const t of ['road', 'safe_pagoda', 'safe_grass', 'safe_dirt']) {
      assert.ok(seenTypes.has(t), `Seed ${seed} missing row type ${t}`);
    }
  });

  test(`Map seed=${seed}: safe rows reachable & connected (zero soft-locks)`, () => {
    const gen = SS.createMapGenerator(seed);
    let prevSafeWalkable = null;
    for (let r = 0; r <= 2; r++) {
      assert.ok(gen.getRow(r).type.startsWith('safe_'));
    }
    assert.ok(SS.canWalk(gen.getRow(cfg.START_ROW), cfg.START_COL));

    for (let r = 0; r < ROW_COUNT; r++) {
      const row = gen.getRow(r);
      if (!row.type.startsWith('safe_')) continue;
      const openCols = [];
      for (let c = minCol; c <= maxCol; c++) {
        if (SS.canWalk(row, c)) openCols.push(c);
      }
      assert.ok(openCols.length >= 3, `Row ${r} has only ${openCols.length} open cols`);
      if (prevSafeWalkable) {
        const aligned = openCols.filter((c) => prevSafeWalkable.includes(c));
        assert.ok(aligned.length >= 1, `Row ${r} disconnected from previous safe row`);
      }
      prevSafeWalkable = openCols;
    }
    assert.strictEqual(SS.canWalk(gen.getRow(1), 0), false);
    assert.strictEqual(SS.canWalk(gen.getRow(1), cfg.COLS - 1), false);
  });

  test(`Map seed=${seed}: milestones (0, 10, 20, ...) have milestoneKm & km_stone`, () => {
    const gen = SS.createMapGenerator(seed);
    for (let r = 0; r < ROW_COUNT; r += 10) {
      const row = gen.getRow(r);
      const expectedKm = r / 10;
      assert.strictEqual(row.isMilestone, true);
      assert.strictEqual(row.milestoneKm, expectedKm);
      const stone = (row.props || []).find((p) => p && (p.type === 'km_stone' || p.spriteKey === 'km_stone'));
      assert.ok(stone && stone.milestoneKm === expectedKm, `Row ${r} km_stone mismatch`);
    }
  });

  test(`Map seed=${seed}: road vehicles & water rafts have passable gaps and no wrap-around overlap`, () => {
    const gen = SS.createMapGenerator(seed);
    const wrapSpan = cfg.WORLD_MAX_COL - cfg.WORLD_MIN_COL;
    for (let r = 0; r < ROW_COUNT; r++) {
      const row = gen.getRow(r);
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
  });
}

// ---------------------------------------------------------------------------
// 3. Collision, near-miss, and raft math
// ---------------------------------------------------------------------------
test('checkVehicleCollision, checkNearMiss, findRaftUnder behave fairly', () => {
  const player = SS.createPlayer('steav', 5, 5);
  const tuktuk = SS.createVehicle('tuktuk', 5, 5.0, 1, 2.0);
  assert.strictEqual(SS.checkVehicleCollision(player, [tuktuk]), tuktuk);
  assert.strictEqual(SS.checkVehicleCollision(player, [SS.createVehicle('tuktuk', 6, 5.0, 1, 2.0)]), null);
  assert.strictEqual(SS.checkVehicleCollision(player, [SS.createVehicle('tuktuk', 5, 5.65, 1, 2.0)]), null);
  const inside = SS.createVehicle('tuktuk', 5, 5.55, 1, 2.0);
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
// 4. Sprite manifest, vehicle_rigs.json, anim_manifest.json & exact-case disk
// ---------------------------------------------------------------------------
const actualSpriteFiles = fs.readdirSync(SPRITES_DIR);
const actualAnimFiles = fs.readdirSync(ANIM_DIR);
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const rigs = JSON.parse(fs.readFileSync(RIGS_PATH, 'utf8'));
const animManifest = JSON.parse(fs.readFileSync(ANIM_MANIFEST_PATH, 'utf8'));

const ALL_VEHICLES = ['tuktuk', 'romork', 'camry', 'truck', 'honda_dream', 'youngster_samurai'];

test('manifest.json v1 & all referenced CHARACTERS/VEHICLE_TYPES/PROP_TYPES PNGs exist (exact case)', () => {
  assert.strictEqual(manifest.version, 1);
  for (const [key, entry] of Object.entries(manifest.sprites)) {
    assert.ok(hasExactCase(entry.src), `Missing/bad-case sprite file for ${key}: ${entry.src}`);
    assert.ok(entry.w > 0 && entry.h > 0 && entry.facing === 'left');
  }
  for (const c of SS.CHARACTERS) {
    assert.ok(manifest.sprites[c.spriteKey], `CHARACTER ${c.id} missing manifest key ${c.spriteKey}`);
  }
  for (const [k, v] of Object.entries(SS.VEHICLE_TYPES)) {
    assert.ok(manifest.sprites[v.spriteKey], `VEHICLE ${k} missing manifest key ${v.spriteKey}`);
  }
  for (const [k, p] of Object.entries(SS.PROP_TYPES)) {
    assert.ok(manifest.sprites[p.spriteKey], `PROP ${k} missing manifest key ${p.spriteKey}`);
    for (const fk of (p.fallbackKeys || [])) {
      assert.ok(manifest.sprites[fk], `PROP fallback ${k}:${fk} missing manifest key`);
    }
  }
});

test('vehicle_rigs.json has all 6 vehicles with valid normalized landmarks, hitchX & sword', () => {
  assert.strictEqual(rigs.version, 1);
  for (const key of ALL_VEHICLES) {
    const r = rigs.vehicles[key];
    assert.ok(r, `Missing rig for ${key}`);
    assert.ok(r.w > 0 && r.h > 0, `Invalid dims for rig ${key}`);
    assert.ok(Array.isArray(r.wheels) && r.wheels.length >= 2, `${key} needs >= 2 wheels`);
    for (const wh of r.wheels) {
      assert.ok(wh.cx > 0 && wh.cx < 1 && wh.cy > 0 && wh.cy < 1, `${key} wheel center out of range`);
      assert.ok(wh.rx > 0 && wh.rx < 0.3 && wh.ry > 0 && wh.ry < 0.3, `${key} wheel radii out of range`);
    }
    assert.ok(Array.isArray(r.exhaust) && r.exhaust.length >= 1, `${key} missing exhaust`);
    for (const ex of r.exhaust) {
      assert.ok(ex.x >= 0 && ex.x <= 1 && ex.y >= 0 && ex.y <= 1, `${key} exhaust out of range`);
    }
    assert.ok(Array.isArray(r.headlights) && r.headlights.length >= 1, `${key} missing headlights`);
    for (const hl of r.headlights) {
      assert.ok(hl.x >= 0 && hl.x <= 1 && hl.y >= 0 && hl.y <= 1 && hl.r > 0, `${key} headlight invalid`);
    }
    assert.ok(actualSpriteFiles.includes(key + '.png'), `Base PNG missing for ${key}`);
  }
  const romorkHitch = rigs.vehicles.romork.hitchX;
  assert.ok(typeof romorkHitch === 'number' && romorkHitch > 0.2 && romorkHitch < 0.8, `Invalid romork.hitchX: ${romorkHitch}`);
  const sword = rigs.vehicles.youngster_samurai.sword;
  assert.ok(sword && sword.pivotX >= 0 && sword.pivotX <= 1 && sword.pivotY >= 0 && sword.pivotY <= 1, 'Invalid sword pivot');
  assert.ok(sword.tipX >= 0 && sword.tipX <= 1 && sword.tipY >= 0 && sword.tipY <= 1, 'Invalid sword tip');
});

test('anim_manifest.json has 4 valid PNG frames for all 6 vehicles + romork_moto/trailer on disk (exact case)', () => {
  assert.strictEqual(animManifest.version, 1);
  for (const key of ALL_VEHICLES) {
    const entry = animManifest.vehicles[key];
    assert.ok(entry, `Missing anim manifest entry for ${key}`);
    assert.ok(Array.isArray(entry.frames) && entry.frames.length === 4, `${key} expected 4 frames`);
    assert.ok(entry.fps > 0 && entry.w > 0 && entry.h > 0, `${key} invalid anim metadata`);
    for (const fPath of entry.frames) {
      assert.ok(hasExactCase(fPath), `Anim frame missing/bad-case: ${fPath}`);
      const size = fs.statSync(path.join(ROOT, fPath)).size;
      assert.ok(size > 1000, `Anim frame unexpectedly tiny (${size}B): ${fPath}`);
    }
  }
  const split = animManifest.split && animManifest.split.romork;
  assert.ok(split && split.moto && split.trailer, 'Missing romork split entries in anim_manifest.json');
  assert.ok(hasExactCase(split.moto.src), `Missing/bad-case ${split.moto.src}`);
  assert.ok(hasExactCase(split.trailer.src), `Missing/bad-case ${split.trailer.src}`);
  assert.ok(actualAnimFiles.includes('romork_moto.png') && actualAnimFiles.includes('romork_trailer.png'));
});

// ---------------------------------------------------------------------------
// 5. SS.vehicleAnim mock 2D context smoke test
// ---------------------------------------------------------------------------
test('SS.vehicleAnim runs drawVehicle, drawPlayerExtras, and getPlayerTransform without throwing', () => {
  const mockCtx = makeMockCtx();
  const va = SS.vehicleAnim;
  assert.strictEqual(typeof va.drawVehicle, 'function');
  assert.strictEqual(typeof va.drawPlayerExtras, 'function');
  assert.strictEqual(typeof va.getPlayerTransform, 'function');

  const fakeImg = { width: 320, height: 320, complete: true, naturalWidth: 320 };
  let particlesEmitted = 0;

  for (const key of ALL_VEHICLES) {
    for (const dir of [-1, 1]) {
      const veh = SS.createVehicle(key, 5, 5, dir, 3.0);
      veh.wheelPhase = 1.7;
      veh.animPhase = 2.3;
      veh.suspensionY = -1.2;
      veh.pitch = 0.03;
      veh.honkFlash = 0.6;
      const sprite = { img: fakeImg, w: 320, h: 320, anchorX: 0.48, anchorY: 0.9, facing: 'left' };
      const drew = va.drawVehicle(mockCtx, {
        veh,
        sprite,
        drawX: 400,
        drawY: 300,
        drawW: 120,
        drawH: 100,
        time: 1.5,
        duskFactor: 0.6,
        isMoving: true,
        emitParticle: () => { particlesEmitted++; }
      });
      assert.strictEqual(drew, true, `drawVehicle returned false for ${key} dir=${dir}`);
    }
  }

  for (const charId of ['monk', 'stray_dog', 'steav']) {
    const p = SS.createPlayer(charId, 5, 5);
    p.hopping = true;
    p.hopProgress = 0.45;
    p.z = 0.4;
    const tf = va.getPlayerTransform(p, 2.0);
    assert.ok(typeof tf.tiltRad === 'number' && typeof tf.scaleX === 'number' && typeof tf.scaleY === 'number');
    va.drawPlayerExtras(mockCtx, {
      player: p,
      sprite: { img: fakeImg, w: 280, h: 380, anchorX: 0.45, anchorY: 0.92, facing: 'left' },
      drawX: 400,
      drawY: 300,
      drawW: 90,
      drawH: 110,
      tilt: tf.tiltRad,
      scaleX: tf.scaleX,
      scaleY: tf.scaleY,
      time: 2.0,
      duskFactor: 0.5,
      facing: 'right',
      hopProgress: 0.45,
      isHopping: true,
      emitParticle: () => { particlesEmitted++; }
    });
  }
  assert.ok(particlesEmitted >= 0);
});

// ---------------------------------------------------------------------------
// 6. game.js: localStorage migration, mute persistence & smooth vehicle motion
// ---------------------------------------------------------------------------
test('game.js migrates localStorage honda_dream -> steav, persists mute, & animates vehicles smoothly', () => {
  const store = { steav_street_character_v1: 'honda_dream' };
  const ls = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  let rafCallback = null;
  const gCtx = loadScriptsIntoContext(
    ['src/config.js', 'src/audio.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js', 'src/game.js'],
    {
      localStorage: ls,
      requestAnimationFrame: (cb) => { rafCallback = cb; return 1; },
      cancelAnimationFrame: () => {}
    }
  );

  gCtx.SS.game.init();
  const dbg0 = gCtx.SS.getDebugState();
  assert.strictEqual(dbg0.selectedCharacter, 'steav', 'Saved honda_dream should migrate to steav');
  assert.strictEqual(store.steav_street_character_v1, 'steav', 'Migrated steav should persist back to localStorage');

  // Mute round-trip uses '1'/'0' matching src/audio.js
  gCtx.SS.game.setMuted(true);
  assert.strictEqual(store[gCtx.SS.CONFIG.STORAGE_KEYS.muted], '1', 'Mute key must save as "1"');
  gCtx.SS.game.setMuted(false);
  assert.strictEqual(store[gCtx.SS.CONFIG.STORAGE_KEYS.muted], '0', 'Unmute key must save as "0"');

  // Advance simulation ~30 frames on title screen & verify smooth vehicle motion fields + zero overlap
  gCtx.SS.game.start();
  const state = gCtx.SS.game.getState();
  const roadRow = state.rows.find((r) => r && r.type === 'road' && r.vehicles && r.vehicles.length > 0);
  assert.ok(roadRow, 'Expected at least one road row');
  const v = roadRow.vehicles[0];
  const initWheel = v.wheelPhase || 0;
  const initAnim = v.animPhase || 0;
  const initX = v.x;

  for (let i = 1; i <= 30; i++) {
    if (rafCallback) rafCallback(i * 16.6667);
  }

  assert.ok(v.wheelPhase > initWheel, `wheelPhase should advance (${initWheel} -> ${v.wheelPhase})`);
  assert.ok(v.animPhase > initAnim, `animPhase should advance (${initAnim} -> ${v.animPhase})`);
  assert.ok(v.x !== initX, 'vehicle x should advance');
  assert.ok(typeof v.suspensionY === 'number' && isFinite(v.suspensionY));
  assert.ok(typeof v.pitch === 'number' && isFinite(v.pitch));
  assert.ok(typeof v.speedRatio === 'number' && v.speedRatio > 0.8 && v.speedRatio < 1.25, `Unexpected speedRatio: ${v.speedRatio}`);

  // Confirm live wrap-seam spacing still clean after 30 frames of wave modulation
  const wrapSpan = gCtx.SS.CONFIG.WORLD_MAX_COL - gCtx.SS.CONFIG.WORLD_MIN_COL;
  for (const row of state.rows) {
    if (!row || row.type !== 'road' || row.vehicles.length < 2) continue;
    const xs = row.vehicles.map((veh) => {
      let x = veh.x;
      while (x >= gCtx.SS.CONFIG.WORLD_MAX_COL) x -= wrapSpan;
      while (x < gCtx.SS.CONFIG.WORLD_MIN_COL) x += wrapSpan;
      return { x, w: veh.width };
    }).sort((a, b) => a.x - b.x);
    for (let i = 0; i < xs.length; i++) {
      const cur = xs[i];
      const nxt = xs[(i + 1) % xs.length];
      const delta = i === xs.length - 1 ? (nxt.x + wrapSpan - cur.x) : (nxt.x - cur.x);
      const gap = delta - (cur.w + nxt.w) * 0.5;
      assert.ok(gap >= 0.4, `Live row ${row.index} overlap after motion: gap=${gap.toFixed(2)}`);
    }
  }
});

console.log('-----------------------------');
console.log(`Summary: ${passed} passed, ${failed} failed, ${warnings.length} warnings`);
if (failed > 0) process.exit(1);
