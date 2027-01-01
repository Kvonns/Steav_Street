/* ==========================================================================
   Steav Street — Headless Node QA Smoke Test (V4 Player Profile & Scoring)
   Run: node tests/smoke.js
   Verifies:
     1. All 13 src/*.js modules present & core namespaces exposed.
     2. index.html loads all 13 scripts in exact V4 order and contains
        #overlay-nickname, #welcome-chip, #go-breakdown, #go-save-status,
        steav card, music btn, combo badge, and all 3 power-up icons.
     3. src/supabase_config.js preserves user's Supabase URL & sb_publishable_ key.
     4. V3 roster: SS.CHARACTERS has monk, stray_dog, steav (NOT honda_dream);
        SS.VEHICLE_TYPES retains honda_dream & youngster_samurai.
     5. Map generator creates 160 rows across all 4 biomes with reachable safe
        rows, milestones every 10 rows, non-blocking power-ups (shield, magnet,
        slowmo), and zero wrap-seam vehicle overlaps across 5 seeds.
     6. Collision math (checkVehicleCollision, checkNearMiss, findRaftUnder).
     7. Sprite manifest v1, vehicle_rigs.json V3, anim_manifest.json (24 frames
        + romork split), and all 3 power-up icons exist on disk (exact case).
     8. SS.juice, SS.worldFx, SS.vehicleAnim behave cleanly on mock 2D ctx.
     9. SS.playerProfile: first vs returning visit, UUID playerId, nickname
        sanitization & rename, per-nickname stats & isNewPersonalBest,
        suggestNickname().
    10. SS.leaderboard: per-player dedupe, isSelf tagging, sb_publishable_
        header (no Authorization: Bearer), v1 fallback on PGRST204, score
        ceiling 50000.
    11. SS.game: rich scoring breakdown sum, nickname gate on first start(),
        auto-submit on game over, strict flat glide (suspensionY === 0 &&
        pitch === 0), and clean reset on restart.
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
const SUPABASE_CONFIG_PATH = path.join(ROOT, 'src', 'supabase_config.js');

let passed = 0;
let failed = 0;
const asyncTests = [];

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

function testAsync(name, fn) {
  asyncTests.push({ name, fn });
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

console.log('Steav Street V4 QA Smoke Test');
console.log('=============================');

const mem = makeMemoryStorage();
const ctx = loadScriptsIntoContext(
  [
    'src/config.js',
    'src/juice.js',
    'src/world_fx.js',
    'src/entities.js',
    'src/map.js',
    'src/vehicle_anim.js',
    'src/player_profile.js',
    'src/supabase_config.js',
    'src/leaderboard.js'
  ],
  { localStorage: mem.api }
);
const SS = ctx.SS;

// ---------------------------------------------------------------------------
// 1. Core namespaces, exact V4 script load order, Supabase config & roster
// ---------------------------------------------------------------------------
test('Core namespaces exposed on window.SS (incl. playerProfile & leaderboard)', () => {
  assert.ok(SS && SS.CONFIG && SS.CONFIG.SCORING && SS.PALETTE);
  assert.ok(SS.juice && SS.worldFx && SS.vehicleAnim);
  assert.ok(SS.playerProfile && SS.leaderboard);
  assert.ok(Array.isArray(SS.CHARACTERS) && SS.CHARACTERS.length === 3);
  assert.ok(SS.VEHICLE_TYPES && Object.keys(SS.VEHICLE_TYPES).length === 6);
  assert.ok(SS.PROP_TYPES && Object.keys(SS.PROP_TYPES).length === 7);
  assert.ok(SS.BIOMES && Object.keys(SS.BIOMES).length === 4);
  assert.ok(SS.POWERUP_TYPES && Object.keys(SS.POWERUP_TYPES).length >= 3);
});

test('index.html loads all 13 scripts in exact V4 order and has V4 profile/scoring DOM', () => {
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
    'src/player_profile.js',
    'src/supabase_config.js',
    'src/leaderboard.js',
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
  for (const id of [
    'overlay-nickname',
    'welcome-chip',
    'go-breakdown',
    'go-save-status',
    'btn-music',
    'combo-badge',
    'btn-go-leaderboard'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing #${id}`);
  }
  assert.ok(html.includes('data-char="steav"'));
  assert.strictEqual(html.includes('data-char="honda_dream"'), false);
  assert.ok(html.includes('assets/sprites/icons/powerup_shield.png'));
  assert.ok(html.includes('assets/sprites/icons/powerup_magnet.png'));
  assert.ok(html.includes('assets/sprites/icons/powerup_slowmo.png'));
});

test('src/supabase_config.js preserves user Supabase URL & sb_publishable_ key', () => {
  const src = fs.readFileSync(SUPABASE_CONFIG_PATH, 'utf8');
  assert.ok(src.includes('jrehsjqkpfjmecdeijbm.supabase.co'), 'Supabase project URL missing/altered');
  assert.ok(src.includes('sb_publishable_'), 'sb_publishable_ key missing/altered');
  assert.strictEqual(SS.leaderboard.isConfigured(), true, 'SS.leaderboard should report isConfigured() === true');
});

test('V3/V4 roster: SS.CHARACTERS has monk, stray_dog, steav (NOT honda_dream); vehicles keep both', () => {
  const charIds = SS.CHARACTERS.map((c) => c.id);
  assert.strictEqual(charIds.slice().sort().join(','), 'monk,steav,stray_dog');
  assert.strictEqual(charIds.includes('honda_dream'), false);
  assert.strictEqual(SS.CHARACTERS.find((c) => c.id === 'steav').spriteKey, 'youngster_samurai');
  assert.ok(SS.VEHICLE_TYPES.honda_dream && SS.VEHICLE_TYPES.youngster_samurai);
  assert.ok(/steav/i.test(SS.getDeathInfo('hit_youngster_samurai', 'monk').text));
  assert.ok(/another steav/i.test(SS.getDeathInfo('hit_youngster_samurai', 'steav').text));
});

// ---------------------------------------------------------------------------
// 2. Map generation, power-ups, reachability & spacing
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
        assert.ok(stone && stone.milestoneKm === expectedKm);
      }
      if (row.type.startsWith('safe_')) {
        const openCols = [];
        for (let c = minCol; c <= maxCol; c++) if (SS.canWalk(row, c)) openCols.push(c);
        assert.ok(openCols.length >= 3);
        if (prevSafeWalkable) assert.ok(openCols.some((c) => prevSafeWalkable.includes(c)));
        prevSafeWalkable = openCols;
      }
      if (Array.isArray(row.powerups)) {
        for (const pw of row.powerups) {
          assert.ok(['shield', 'magnet', 'slowmo'].includes(pw.type));
          assert.ok(SS.canWalk(row, pw.col));
        }
      }
      if (row.type === 'road' && row.vehicles.length >= 2) {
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
          assert.ok(delta - (cur.w + nxt.w) * 0.5 >= 0.5);
        }
      }
    }
    for (const b of ['phnom_penh', 'highway', 'countryside', 'pagoda']) assert.ok(seenBiomes.has(b));
  });
}

test('Map spawns all 3 power-up types (shield, magnet, slowmo) on walkable tiles', () => {
  const seen = new Set();
  for (const seed of SEEDS) {
    const gen = SS.createMapGenerator(seed);
    for (let r = 0; r < 180; r++) {
      const row = gen.getRow(r);
      if (Array.isArray(row.powerups)) for (const pw of row.powerups) seen.add(pw.type);
    }
  }
  assert.ok(seen.has('shield') && seen.has('magnet') && seen.has('slowmo'));
});

// ---------------------------------------------------------------------------
// 3. Collision, near-miss, raft math
// ---------------------------------------------------------------------------
test('checkVehicleCollision, checkNearMiss, findRaftUnder behave fairly', () => {
  const player = SS.createPlayer('steav', 5, 5);
  const tuktuk = SS.createVehicle('tuktuk', 5, 5.0, 1, 2.0);
  // tuktuk width=1.05 -> edgeForgive=0.189, vehHalfW=0.336, playerHalfW=0.19 -> collideDist=0.526
  assert.strictEqual(SS.checkVehicleCollision(player, [tuktuk]), tuktuk, 'Direct hit should collide');
  assert.strictEqual(SS.checkVehicleCollision(player, [SS.createVehicle('tuktuk', 5, 5.65, 1, 2.0)]), null, 'Outer edge graze should be forgiven');
  const inside = SS.createVehicle('tuktuk', 5, 5.45, 1, 2.0);
  assert.strictEqual(SS.checkVehicleCollision(player, [inside]), inside, 'Inside hitbox should collide');

  const nmVeh = SS.createVehicle('tuktuk', 5, 5.85, 1, 2.0);
  assert.strictEqual(SS.checkNearMiss(player, [nmVeh]), nmVeh, 'Near-miss should trigger');
  assert.strictEqual(SS.checkNearMiss(player, [nmVeh]), null, 'Near-miss should not re-trigger');

  const raft = SS.createRaft(12, 5.0, 2.8, 1, 1.2);
  player.visualCol = 6.55;
  assert.strictEqual(SS.findRaftUnder(player, [raft]), raft, 'Slight raft overhang should hold');
  player.visualCol = 6.80;
  assert.strictEqual(SS.findRaftUnder(player, [raft]), null, 'Past raft edge should splash');
});

// ---------------------------------------------------------------------------
// 4. Assets: manifests, rigs V3, anim frames, power-up icons (exact case)
// ---------------------------------------------------------------------------
const actualSpriteFiles = fs.readdirSync(SPRITES_DIR);
const actualAnimFiles = fs.readdirSync(ANIM_DIR);
const actualIconFiles = fs.readdirSync(ICONS_DIR);
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const rigs = JSON.parse(fs.readFileSync(RIGS_PATH, 'utf8'));
const animManifest = JSON.parse(fs.readFileSync(ANIM_MANIFEST_PATH, 'utf8'));
const ALL_VEHICLES = ['tuktuk', 'romork', 'camry', 'truck', 'honda_dream', 'youngster_samurai'];

test('Assets: manifest v1, rigs V3, 24 anim frames + romork split, & 3 power-up icons (exact case)', () => {
  assert.strictEqual(manifest.version, 1);
  for (const [, entry] of Object.entries(manifest.sprites)) assert.ok(hasExactCase(entry.src));
  assert.strictEqual(rigs.version, 1);
  for (const key of ALL_VEHICLES) {
    const r = rigs.vehicles[key];
    assert.ok(r && r.tireContacts.length === r.wheels.length && r.blinker && r.exhaustDir);
    assert.ok(actualSpriteFiles.includes(key + '.png'));
    assert.strictEqual(animManifest.vehicles[key].frames.length, 4);
    for (const f of animManifest.vehicles[key].frames) assert.ok(hasExactCase(f));
  }
  assert.ok(actualAnimFiles.includes('romork_moto.png') && actualAnimFiles.includes('romork_trailer.png'));
  for (const ic of ['powerup_shield.png', 'powerup_magnet.png', 'powerup_slowmo.png']) {
    assert.ok(actualIconFiles.includes(ic));
  }
});

// ---------------------------------------------------------------------------
// 5. SS.juice, SS.worldFx, SS.vehicleAnim
// ---------------------------------------------------------------------------
test('SS.juice, SS.worldFx, SS.vehicleAnim work cleanly on mock 2D ctx', () => {
  const mockCtx = makeMockCtx();
  SS.juice.resetTransient();
  SS.juice.triggerHitStop(0.085);
  assert.strictEqual(SS.juice.stepHitStop(0.016).frozen, true);
  SS.juice.punchZoom(0.05);
  assert.ok(SS.juice.getZoom() > 1.0);
  SS.juice.triggerFlash('#FFF6D6', 0.4, 0.2);
  SS.juice.drawFlash(mockCtx, 800, 600);
  assert.strictEqual(SS.juice.getComboStyle(5).isFever, true);
  assert.strictEqual(SS.juice.getAllAchievements().length, 8);

  const fx = SS.worldFx.createWorldFx();
  const wIds = new Set([12, 36, 60, 84, 108].map((r) => fx.getWeather(r, 1.0).id));
  assert.strictEqual(wIds.size, 5);
  const view = { width: 1280, height: 720, cameraRow: 60, tileW: 78, tileH: 56, cols: 11, minVisRow: 50, maxVisRow: 74, time: 1.0 };
  fx.update(0.1, { mode: 'playing', cameraRow: 60, time: 1.0, rows: [] });
  fx.drawUnder(mockCtx, view, {});
  fx.drawPropFx(mockCtx, 'spirit_house', 100, 100, 1.0, 0.7);
  fx.drawOver(mockCtx, view, {});

  const fakeImg = { width: 320, height: 320, complete: true, naturalWidth: 320 };
  const veh = SS.createVehicle('youngster_samurai', 5, 5, 1, 3.0);
  assert.strictEqual(SS.vehicleAnim.drawVehicle(mockCtx, {
    veh, sprite: { img: fakeImg, w: 320, h: 320, anchorX: 0.45, anchorY: 0.92, facing: 'left' },
    drawX: 400, drawY: 300, drawW: 110, drawH: 130, time: 1.0, duskFactor: 0.7, rainIntensity: 1, slowmo: true, fever: true, isMoving: true
  }), true);
});

// ---------------------------------------------------------------------------
// 6. SS.playerProfile (first vs returning visit, UUID, rename, stats)
// ---------------------------------------------------------------------------
test('SS.playerProfile: first/returning visit, UUID, sanitize/rename, per-nickname stats, suggestNickname', () => {
  const s = makeMemoryStorage();
  const pCtx1 = loadScriptsIntoContext(['src/config.js', 'src/player_profile.js'], { localStorage: s.api });
  const p1 = pCtx1.SS.playerProfile.init();
  assert.ok(p1.playerId && p1.playerId.length >= 8, 'UUID playerId should be generated');
  assert.strictEqual(p1.visitCount, 1);
  assert.strictEqual(p1.isReturning, false);
  assert.strictEqual(p1.hasNickname, false);

  const sug = pCtx1.SS.playerProfile.suggestNickname();
  assert.ok(typeof sug === 'string' && sug.length >= 3 && sug.length <= 16);

  const clean = pCtx1.SS.playerProfile.setNickname('  <Sophea>  "KH"  1234567890 ');
  assert.ok(!/[<>'"`]/.test(clean), `Unsafe chars not stripped: ${clean}`);
  assert.ok(clean.length <= 16, `Nickname too long: ${clean}`);

  pCtx1.SS.playerProfile.setNickname('Sophea');
  const r1 = pCtx1.SS.playerProfile.recordRun({ score: 120, coins: 8, maxCombo: 3, distanceRows: 22, charId: 'steav' });
  assert.strictEqual(r1.isNewPersonalBest, true);
  assert.strictEqual(r1.bestScore, 120);
  const r2 = pCtx1.SS.playerProfile.recordRun({ score: 80, coins: 4, maxCombo: 2, distanceRows: 14, charId: 'monk' });
  assert.strictEqual(r2.isNewPersonalBest, false);
  assert.strictEqual(r2.bestScore, 120);

  // Switch nickname -> fresh personal best for second player name
  pCtx1.SS.playerProfile.setNickname('Dara');
  const r3 = pCtx1.SS.playerProfile.recordRun({ score: 65, coins: 5, maxCombo: 2, distanceRows: 15, charId: 'monk' });
  assert.strictEqual(r3.isNewPersonalBest, true);
  assert.strictEqual(r3.bestScore, 65);

  // Simulate second session visit
  const pCtx2 = loadScriptsIntoContext(['src/config.js', 'src/player_profile.js'], { localStorage: s.api });
  const p2 = pCtx2.SS.playerProfile.init();
  assert.strictEqual(p2.playerId, p1.playerId, 'playerId must persist across sessions');
  assert.strictEqual(p2.visitCount, 2, 'visitCount must increment on new session');
  assert.strictEqual(p2.isReturning, true, 'isReturning must be true on visit >= 2');
  assert.strictEqual(p2.nickname, 'Dara');
});

// ---------------------------------------------------------------------------
// 7. SS.leaderboard (dedupe, isSelf, sb_publishable_ header, PGRST204 fallback, 50000 cap)
// ---------------------------------------------------------------------------
testAsync('SS.leaderboard: dedupeByPlayer, isSelf, sb_publishable_ header, PGRST204 fallback, score 50000', async () => {
  const s = makeMemoryStorage();
  const requests = [];
  let failV2Once = true;
  let currentTestPlayerId = 'me_1';

  const mockFetch = async (url, opts) => {
    requests.push({ url, opts: opts || {} });
    const method = (opts && opts.method) || 'GET';
    if (method === 'POST') {
      const body = JSON.parse(opts.body);
      if (failV2Once && ('player_id' in body || 'distance_rows' in body)) {
        failV2Once = false;
        return {
          ok: false,
          status: 400,
          text: async () => JSON.stringify({ code: 'PGRST204', message: "Could not find the 'player_id' column" })
        };
      }
      return {
        ok: true,
        status: 201,
        json: async () => [body],
        text: async () => JSON.stringify([body])
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => [
        { player_id: currentTestPlayerId, player_name: 'Sophea', score: 4200, max_combo: 6, coins: 20, distance_km: 4.5 },
        { player_id: currentTestPlayerId, player_name: 'Sophea', score: 900, max_combo: 2, coins: 5, distance_km: 1.2 },
        { player_id: 'other_1', player_name: 'Dara', score: 3100, max_combo: 4, coins: 15, distance_km: 3.1 },
        { player_name: 'Dara', score: 500, max_combo: 1, coins: 2, distance_km: 0.8 }
      ]
    };
  };

  const lCtx = loadScriptsIntoContext(
    ['src/config.js', 'src/player_profile.js', 'src/leaderboard.js'],
    {
      localStorage: s.api,
      fetch: mockFetch,
      SS_SUPABASE_CONFIG: undefined
    }
  );
  lCtx.SS.playerProfile.init();
  lCtx.SS.playerProfile.setNickname('Sophea');
  const myId = lCtx.SS.playerProfile.getPlayerId();
  currentTestPlayerId = myId;

  // Configure with sb_publishable_ key (must NOT send Authorization: Bearer!)
  lCtx.SS.SUPABASE_CONFIG = {
    url: 'https://jrehsjqkpfjmecdeijbm.supabase.co/rest/v1/',
    anonKey: 'sb_publishable_testkey123'
  };

  const deduped = lCtx.SS.leaderboard.dedupeByPlayer([
    { player_id: myId, player_name: 'Sophea', score: 100 },
    { player_id: myId, player_name: 'Sophea', score: 4200 },
    { player_id: 'other', player_name: 'Vuthy', score: 500 },
    { player_name: 'vuthy', score: 900 }
  ]);
  assert.strictEqual(deduped.length, 3);
  assert.strictEqual(deduped.find((e) => e.player_id === myId).score, 4200);

  const subRes = await lCtx.SS.leaderboard.submitScore({
    player_id: myId,
    player_name: 'Sophea',
    score: 42000, // well above old 2000 cap, <= 50000
    max_combo: 5,
    coins: 25,
    distance_km: 8.5,
    distance_rows: 85,
    character: 'steav'
  });
  assert.strictEqual(subRes.ok, true, `submitScore failed: ${JSON.stringify(subRes)}`);
  assert.strictEqual(subRes.source, 'supabase', `Expected supabase fallback success after PGRST204, got: ${JSON.stringify(subRes)}`);

  const postReqs = requests.filter((r) => (r.opts.method || 'GET') === 'POST');
  assert.strictEqual(postReqs.length, 2, 'Expected v2 attempt + v1 retry on PGRST204');
  assert.ok(!postReqs[0].url.includes('/rest/v1//rest/v1/'), 'URL /rest/v1/ must be stripped cleanly');
  const hdrs = postReqs[0].opts.headers || {};
  assert.strictEqual(hdrs.Authorization, undefined, 'sb_publishable_ key MUST NOT send Authorization: Bearer');
  assert.strictEqual(hdrs.apikey, 'sb_publishable_testkey123');
  const retryBody = JSON.parse(postReqs[1].opts.body);
  assert.strictEqual('player_id' in retryBody, false, 'v1 retry must omit player_id');
  assert.strictEqual('distance_rows' in retryBody, false, 'v1 retry must omit distance_rows');

  const topRes = await lCtx.SS.leaderboard.fetchTop(10);
  const top = topRes.entries || topRes;
  const selfRow = top.find((e) => e.player_name === 'Sophea');
  assert.ok(selfRow && selfRow.isSelf === true, 'Matching entry must carry isSelf: true');
});

// ---------------------------------------------------------------------------
// 8. SS.game: rich score breakdown, nickname gate, auto-submit & flat glide
// ---------------------------------------------------------------------------
testAsync('SS.game: nickname gate, rich score sum, auto-submit, strict flat glide & restart reset', async () => {
  const s = makeMemoryStorage();
  let promptCalled = 0;
  let submittedPayload = null;
  let rafCallback = null;

  const gCtx = loadScriptsIntoContext(
    [
      'src/config.js',
      'src/audio.js',
      'src/juice.js',
      'src/world_fx.js',
      'src/entities.js',
      'src/map.js',
      'src/vehicle_anim.js',
      'src/player_profile.js',
      'src/leaderboard.js',
      'src/game.js'
    ],
    {
      localStorage: s.api,
      requestAnimationFrame: (cb) => { rafCallback = cb; return 1; },
      cancelAnimationFrame: () => {}
    }
  );

  // Stub UI promptNickname hook & leaderboard submitScore spy
  gCtx.SS.createUI = () => ({
    sync: () => {},
    showToast: () => {},
    bindTouchControls: () => {},
    promptNickname: () => { promptCalled++; }
  });
  gCtx.SS.leaderboard.submitScore = async (payload) => {
    submittedPayload = payload;
    return { ok: true, source: 'remote', rank: 1, isPersonalBest: true };
  };

  gCtx.SS.game.init();
  assert.strictEqual(gCtx.SS.game.start(), false, 'First start() without nickname must be gated');
  assert.strictEqual(promptCalled, 1, 'Expected ui.promptNickname() to be invoked');

  gCtx.SS.game.setNickname('Sophea');
  assert.strictEqual(gCtx.SS.game.start(), true, 'start() after setNickname must succeed');

  const st = gCtx.SS.game.getState();
  // Verify strict flat glide across 30 frames
  for (let i = 1; i <= 30; i++) {
    if (rafCallback) rafCallback(i * 16.6667);
    for (const row of st.rows) {
      if (!row || !row.vehicles) continue;
      for (const v of row.vehicles) {
        assert.strictEqual(v.suspensionY, 0, `Vehicle bounced: ${v.suspensionY}`);
        assert.strictEqual(v.pitch, 0, `Vehicle pitched: ${v.pitch}`);
      }
    }
  }

  // Trigger rich score components directly & confirm exact sum + auto-submit
  st.distanceRows = 12;
  st.distanceScore = 12;
  st.coinBonus = 8;
  st.comboBonus = 9;
  st.milestoneBonus = 10;
  st.shieldBonus = 5;
  st.score = st.distanceScore + st.coinBonus + st.comboBonus + st.milestoneBonus + st.shieldBonus;
  const snap = gCtx.SS.game.getSnapshot();
  assert.strictEqual(snap.score, 44);
  assert.strictEqual(snap.distanceScore + snap.coinBonus + snap.comboBonus + snap.milestoneBonus + snap.shieldBonus, snap.score);

  // Move onto a water row or force collision on next frame to fire triggerGameOver
  const waterPlayer = st.player;
  waterPlayer.row = 12;
  waterPlayer.col = 5;
  waterPlayer.visualRow = 12;
  waterPlayer.visualCol = 5;
  const r12 = st.map.getRow(12);
  r12.type = 'water';
  r12.rafts = [];
  r12.vehicles = [];
  waterPlayer.hopping = false;
  if (rafCallback) rafCallback(31 * 16.6667);
  await Promise.resolve();
  await Promise.resolve();

  assert.strictEqual(gCtx.SS.game.getState().mode, 'gameover');
  assert.ok(submittedPayload, 'Expected automatic submitScore() on gameover');
  assert.strictEqual(submittedPayload.player_name, 'Sophea');
  assert.strictEqual(submittedPayload.score, 44);
  assert.strictEqual(submittedPayload.player_id, gCtx.SS.playerProfile.getPlayerId());

  // Verify restart resets breakdown cleanly
  gCtx.SS.game.restart();
  const rs = gCtx.SS.game.getSnapshot();
  assert.strictEqual(rs.score, 0);
  assert.strictEqual(rs.distanceScore, 0);
  assert.strictEqual(rs.coinBonus, 0);
  assert.strictEqual(rs.comboBonus, 0);
  assert.strictEqual(rs.milestoneBonus, 0);
  assert.strictEqual(rs.shieldBonus, 0);
});

// ---------------------------------------------------------------------------
// 9. V5/V6 Mobile POV & Keyboard-Precise Touch Controls
// ---------------------------------------------------------------------------
test('V5/V6: D-pad removed from HTML/CSS/JS and 1-gesture-1-move touch controls present in ui.js', () => {
  for (const rel of ['index.html', 'styles.css', 'src/ui.js']) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.strictEqual(/touch-controls|\bdpad\b|dpad-btn/.test(content), false, `Found lingering D-pad reference in ${rel}`);
  }
  const uiSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui.js'), 'utf8');
  assert.ok(uiSrc.includes('"touchstart"') || uiSrc.includes("'touchstart'"), 'Missing touchstart listener');
  assert.ok(uiSrc.includes('"touchmove"') || uiSrc.includes("'touchmove'"), 'Missing touchmove listener');
  assert.ok(uiSrc.includes('"touchend"') || uiSrc.includes("'touchend'"), 'Missing touchend listener');
  assert.ok(uiSrc.includes('passive: false'), 'touchmove must use passive: false');
  assert.ok(uiSrc.includes('swipe-fx'), 'Missing tactile .swipe-fx feedback');
  assert.ok(uiSrc.includes('tap-fx'), 'Missing tactile .tap-fx feedback');
  assert.ok(uiSrc.includes('gestureFired'), 'Missing 1-gesture-1-move latch');
  assert.ok(uiSrc.includes('navigator.vibrate'), 'Missing safe navigator.vibrate haptic');
  assert.strictEqual(uiSrc.includes('anchorX = t.clientX'), false, 'Continuous multi-swipe anchor reset must be removed in V6');
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.ok(/Tap forward.*Swipe/i.test(html), 'index.html missing V6 mobile touch hint');
});

test('V6: exhaustive 11-case touch gesture precision suite directly executing src/ui.js listeners', () => {
  const listeners = {};
  let nowMs = 1000;
  const moves = [];
  const overlayState = { leaderboardHidden: true, nicknameHidden: true };

  const makeEl = (id) => ({
    id,
    hidden: id === 'overlay-leaderboard' || id === 'overlay-nickname',
    dataset: {},
    style: {},
    textContent: '',
    innerHTML: '',
    children: [],
    classList: {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false
    },
    setAttribute: () => {},
    getAttribute: () => null,
    appendChild: function (child) { this.children.push(child); return child; },
    removeChild: function (child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) this.children.splice(idx, 1);
    },
    addEventListener: (type, fn) => {
      if (id === 'game-canvas') listeners[type] = fn;
    },
    querySelectorAll: () => [],
    closest: () => null
  });

  const bodyEl = makeEl('body');
  bodyEl.dataset = { mode: 'playing', biome: 'phnom_penh' };
  const canvasEl = makeEl('game-canvas');
  const lbEl = makeEl('overlay-leaderboard');
  const nickEl = makeEl('overlay-nickname');
  const rootEl = makeEl('game-root');

  const fakeDoc = {
    body: bodyEl,
    getElementById: (id) => {
      if (id === 'game-canvas') return canvasEl;
      if (id === 'game-root') return rootEl;
      if (id === 'overlay-leaderboard') return {
        get hidden() { return overlayState.leaderboardHidden; },
        set hidden(v) { overlayState.leaderboardHidden = v; },
        addEventListener: () => {}
      };
      if (id === 'overlay-nickname') return {
        get hidden() { return overlayState.nicknameHidden; },
        set hidden(v) { overlayState.nicknameHidden = v; },
        addEventListener: () => {}
      };
      return null;
    },
    querySelectorAll: () => [],
    createElement: () => makeEl('dyn'),
    addEventListener: () => {}
  };

  class FakeDate extends Date {
    static now() { return nowMs; }
  }

  const uiCtx = loadScriptsIntoContext(['src/config.js', 'src/ui.js'], {
    document: fakeDoc,
    Date: FakeDate,
    navigator: { vibrate: () => true },
    addEventListener: () => {}
  });

  uiCtx.SS.createUI({ onMove: (dir) => moves.push(dir) });
  assert.ok(listeners.touchstart && listeners.touchmove && listeners.touchend && listeners.touchcancel, 'Canvas touch listeners missing');

  const emitTouch = (type, touches, changedTouches, target) => {
    listeners[type]({
      touches: touches || [],
      changedTouches: changedTouches || touches || [],
      target: target || canvasEl,
      preventDefault: () => {}
    });
  };
  const resetMoves = () => { moves.length = 0; };

  // 1. Short tap (0 -> 3px, 80ms) => EXACTLY 1 'up'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 1, clientX: 200, clientY: 500 }]);
  nowMs += 40;
  emitTouch('touchmove', [{ identifier: 1, clientX: 202, clientY: 498 }]);
  nowMs += 40;
  emitTouch('touchend', [], [{ identifier: 1, clientX: 203, clientY: 498 }]);
  assert.strictEqual(moves.join(','), 'up', `Case 1 short tap expected 'up', got [${moves}]`);

  // 2. Tap with slight thumb jitter (0 -> 14px, 120ms) => EXACTLY 1 'up'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 2, clientX: 200, clientY: 500 }]);
  nowMs += 60;
  emitTouch('touchmove', [{ identifier: 2, clientX: 210, clientY: 490 }]); // dist=14.14
  nowMs += 60;
  emitTouch('touchend', [], [{ identifier: 2, clientX: 208, clientY: 495 }]);
  assert.strictEqual(moves.join(','), 'up', `Case 2 jitter tap expected 'up', got [${moves}]`);

  // 3. Small swipe left (0 -> -34px), then drag to -180px & lift => EXACTLY 1 'left'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 3, clientX: 200, clientY: 500 }]);
  nowMs += 30;
  emitTouch('touchmove', [{ identifier: 3, clientX: 166, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 3, clientX: 100, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 3, clientX: 20, clientY: 500 }]);
  emitTouch('touchend', [], [{ identifier: 3, clientX: 20, clientY: 500 }]);
  assert.strictEqual(moves.join(','), 'left', `Case 3 swipe left expected single 'left', got [${moves}]`);

  // 4. Small swipe right (0 -> +34px) => EXACTLY 1 'right'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 4, clientX: 200, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 4, clientX: 234, clientY: 500 }]);
  emitTouch('touchend', [], [{ identifier: 4, clientX: 240, clientY: 500 }]);
  assert.strictEqual(moves.join(','), 'right', `Case 4 swipe right expected single 'right', got [${moves}]`);

  // 5. Small swipe down (0 -> +34px) => EXACTLY 1 'down'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 5, clientX: 200, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 5, clientX: 200, clientY: 534 }]);
  emitTouch('touchend', [], [{ identifier: 5, clientX: 200, clientY: 540 }]);
  assert.strictEqual(moves.join(','), 'down', `Case 5 swipe down expected single 'down', got [${moves}]`);

  // 6. Small swipe up (0 -> -34px) => EXACTLY 1 'up' (NO double hop on touchend!)
  resetMoves();
  emitTouch('touchstart', [{ identifier: 6, clientX: 200, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 6, clientX: 200, clientY: 466 }]);
  emitTouch('touchend', [], [{ identifier: 6, clientX: 200, clientY: 460 }]);
  assert.strictEqual(moves.join(','), 'up', `Case 6 swipe up expected single 'up', got [${moves}]`);

  // 7. Ambiguous 45° start (+22,+22) waits until clearer (+40,+22) => EXACTLY 1 'right'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 7, clientX: 200, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 7, clientX: 222, clientY: 522 }]);
  assert.strictEqual(moves.length, 0, `Case 7 ambiguous 45° should wait, got [${moves}]`);
  emitTouch('touchmove', [{ identifier: 7, clientX: 240, clientY: 522 }]);
  emitTouch('touchend', [], [{ identifier: 7, clientX: 240, clientY: 522 }]);
  assert.strictEqual(moves.join(','), 'right', `Case 7 resolved diagonal expected 'right', got [${moves}]`);

  // 8. Fast flick lifting between move events (maxDist=32 on touchend) => EXACTLY 1 'left'
  resetMoves();
  emitTouch('touchstart', [{ identifier: 8, clientX: 200, clientY: 500 }]);
  nowMs += 20;
  emitTouch('touchend', [], [{ identifier: 8, clientX: 168, clientY: 500 }]);
  assert.strictEqual(moves.join(','), 'left', `Case 8 fast flick expected 'left', got [${moves}]`);

  // 9. Long hold (>500ms, <18px) => 0 moves
  resetMoves();
  emitTouch('touchstart', [{ identifier: 9, clientX: 200, clientY: 500 }]);
  nowMs += 550;
  emitTouch('touchmove', [{ identifier: 9, clientX: 205, clientY: 502 }]);
  emitTouch('touchend', [], [{ identifier: 9, clientX: 205, clientY: 502 }]);
  assert.strictEqual(moves.length, 0, `Case 9 long hold expected 0 moves, got [${moves}]`);

  // 10. Secondary finger ignored while primary finger active
  resetMoves();
  emitTouch('touchstart', [{ identifier: 10, clientX: 200, clientY: 500 }]);
  emitTouch('touchstart', [{ identifier: 11, clientX: 300, clientY: 500 }], [{ identifier: 11, clientX: 300, clientY: 500 }]);
  emitTouch('touchmove', [{ identifier: 11, clientX: 380, clientY: 500 }]);
  emitTouch('touchend', [{ identifier: 10, clientX: 200, clientY: 500 }], [{ identifier: 11, clientX: 380, clientY: 500 }]);
  assert.strictEqual(moves.length, 0, `Case 10 secondary finger should be ignored, got [${moves}]`);
  emitTouch('touchmove', [{ identifier: 10, clientX: 200, clientY: 465 }]);
  emitTouch('touchend', [], [{ identifier: 10, clientX: 200, clientY: 465 }]);
  assert.strictEqual(moves.join(','), 'up', `Case 10 primary finger expected 'up', got [${moves}]`);

  // 11. Touches while mode !== 'playing' or modal open => 0 moves
  resetMoves();
  bodyEl.dataset.mode = 'title';
  emitTouch('touchstart', [{ identifier: 12, clientX: 200, clientY: 500 }]);
  emitTouch('touchend', [], [{ identifier: 12, clientX: 200, clientY: 500 }]);
  bodyEl.dataset.mode = 'playing';
  overlayState.leaderboardHidden = false;
  emitTouch('touchstart', [{ identifier: 13, clientX: 200, clientY: 500 }]);
  emitTouch('touchend', [], [{ identifier: 13, clientX: 200, clientY: 500 }]);
  overlayState.leaderboardHidden = true;
  overlayState.nicknameHidden = false;
  emitTouch('touchstart', [{ identifier: 14, clientX: 200, clientY: 500 }]);
  emitTouch('touchend', [], [{ identifier: 14, clientX: 200, clientY: 500 }]);
  assert.strictEqual(moves.length, 0, `Case 11 non-playing/modal expected 0 moves, got [${moves}]`);

  // Keep lint happy about unused refs
  assert.ok(lbEl && nickEl);
});

test('V6: SS.game buffers rapid mid-hop sequence (up, up, left, up) and executes all 4 exact hops', () => {
  const s = makeMemoryStorage();
  let rafCallback = null;
  const gCtx = loadScriptsIntoContext(
    ['src/config.js', 'src/audio.js', 'src/juice.js', 'src/world_fx.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js', 'src/player_profile.js', 'src/leaderboard.js', 'src/game.js'],
    {
      localStorage: s.api,
      requestAnimationFrame: (cb) => { rafCallback = cb; return 1; },
      cancelAnimationFrame: () => {}
    }
  );
  gCtx.SS.game.init();
  gCtx.SS.game.setNickname('Sophea');
  gCtx.SS.game.start();
  const st = gCtx.SS.game.getState();

  // Clear obstacles/hazards along rows 1..5 so the 4-hop sequence tests pure buffering
  for (let r = 1; r <= 5; r++) {
    const row = st.map.getRow(r);
    row.type = 'safe_grass';
    row.props = [];
    row.vehicles = [];
    row.rafts = [];
  }

  assert.strictEqual(gCtx.SS.game.move('up'), true);
  assert.strictEqual(gCtx.SS.game.move('up'), true);
  assert.strictEqual(gCtx.SS.game.move('left'), true);
  assert.strictEqual(gCtx.SS.game.move('up'), true);

  for (let i = 1; i <= 60; i++) {
    if (rafCallback) rafCallback(i * 16.6667);
  }
  const p = st.player;
  assert.strictEqual(p.row, 4, `Expected final row 4 after (up,up,left,up), got ${p.row}`);
  assert.strictEqual(p.col, 4, `Expected final col 4 after (up,up,left,up), got ${p.col}`);
  assert.strictEqual(st.inputQueue.length, 0, 'Input queue should drain completely');
});

test('V5: renderer desktop POV (1280x720) & close-up mobile portrait POV (390x844) w/ camCol pan', () => {
  const mockCtx = makeMockCtx();
  const fakeCanvas = {
    width: 1280,
    height: 720,
    clientWidth: 1280,
    clientHeight: 720,
    style: {},
    getContext: () => mockCtx
  };
  const rCtx = loadScriptsIntoContext(
    ['src/config.js', 'src/juice.js', 'src/world_fx.js', 'src/entities.js', 'src/map.js', 'src/vehicle_anim.js', 'src/renderer.js'],
    { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 }
  );
  const renderer = rCtx.SS.createRenderer(fakeCanvas);
  const mapGen = rCtx.SS.createMapGenerator(42);
  const player = rCtx.SS.createPlayer('steav', 5, 5);
  const st = {
    mode: 'playing',
    time: 1.0,
    runTime: 1.0,
    cameraRow: 5.0,
    maxRow: 5,
    score: 5,
    coins: 0,
    rows: mapGen.getRowsArray(),
    getRow: mapGen.getRow,
    player,
    vfx: [],
    shake: 0
  };

  // Desktop 1280x720: all 11 columns visible, camCol locked at 5
  renderer.resize(1280, 720, 1);
  renderer.render(st, 0.016);
  const desk = renderer.getWorldMetrics();
  assert.strictEqual(desk.camCol, 5, `Desktop camCol expected 5, got ${desk.camCol}`);
  assert.ok(desk.visibleCols >= 11, `Desktop should fit all 11 cols, got ${desk.visibleCols}`);

  // Mobile portrait 390x844: bold desktop-matched scale (>= 0.80) & ~5-7 visible cols
  renderer.resize(390, 844, 2);
  player.col = 5;
  player.visualCol = 5;
  for (let i = 0; i < 40; i++) renderer.render(st, 0.05);
  const mobMid = renderer.getWorldMetrics();
  assert.ok(mobMid.scale >= 0.80, `Mobile portrait scale too zoomed out: ${mobMid.scale}`);
  assert.ok(mobMid.visibleCols >= 4.8 && mobMid.visibleCols <= 7.2, `Unexpected mobile visibleCols: ${mobMid.visibleCols}`);

  // Track left player (col = 1) -> camCol pans left and clamps safely
  player.col = 1;
  player.visualCol = 1;
  for (let i = 0; i < 60; i++) renderer.render(st, 0.05);
  const mobLeft = renderer.getWorldMetrics();
  assert.ok(mobLeft.camCol < mobMid.camCol - 1.5, `camCol did not pan left (${mobMid.camCol} -> ${mobLeft.camCol})`);
  assert.ok(mobLeft.camCol >= 1.5 && mobLeft.camCol <= 3.5, `Unexpected clamped left camCol: ${mobLeft.camCol}`);

  // Track right player (col = 9) -> camCol pans right and clamps safely
  player.col = 9;
  player.visualCol = 9;
  for (let i = 0; i < 60; i++) renderer.render(st, 0.05);
  const mobRight = renderer.getWorldMetrics();
  assert.ok(mobRight.camCol > mobMid.camCol + 1.5, `camCol did not pan right (${mobMid.camCol} -> ${mobRight.camCol})`);
  assert.ok(mobRight.camCol >= 6.5 && mobRight.camCol <= 8.5, `Unexpected clamped right camCol: ${mobRight.camCol}`);

  // Verify title mode stays cleanly centered at 5
  st.mode = 'title';
  player.col = 1;
  player.visualCol = 1;
  for (let i = 0; i < 80; i++) renderer.render(st, 0.05);
  const mobTitle = renderer.getWorldMetrics();
  assert.ok(Math.abs(mobTitle.camCol - 5) < 0.05, `Title mode camCol should center near 5, got ${mobTitle.camCol}`);
});

(async () => {
  for (const t of asyncTests) {
    try {
      await t.fn();
      passed++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      failed++;
      console.error(`  FAIL  ${t.name}\n        ${err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n        ') : err}`);
    }
  }
  console.log('-----------------------------');
  console.log(`Summary: ${passed} passed, ${failed} failed, 0 warnings`);
  if (failed > 0) process.exit(1);
})();
