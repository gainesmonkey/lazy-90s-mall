// CABINET #07: FOOD COURT RAMPAGE - JOLT COLA EDITION (32-Bit Midway Rampage Tribute)
// Giant muscular flannel-chimp Timber climbs & demolishes 3 multi-story 1994 Sunrise Plaza
// Food Court storefronts (PRETZEL KING, ORANGE SPLASH, CORN DOG HUT), snacks ONLY on
// Giant Soft Pretzels & 1994 Soda Cans, scares panicking mall shoppers with a goofy roar,
// and swats Mall Security toy helicopters firing foam darts!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.rampage = (function () {
  const FLOOR_Y = 420;
  const BUILDING_TOP_BASE = 148;
  const ROWS = 4;
  const COLS = 3;
  const BLDG_W = 188;
  const BLDG_H = FLOOR_Y - BUILDING_TOP_BASE; // 272
  const CELL_W = Math.floor((BLDG_W - 20) / COLS); // 56
  const CELL_H = Math.floor((BLDG_H - 36) / ROWS); // 59

  const IMPACT_WORDS = ["SMASH!", "CRUNCH!", "BAM!", "POW!", "KRASH!"];
  const ROAR_WORDS = ["ROAAR!", "BOO!", "RAWR!"];
  const SCARE_WORDS = ["EEK!", "WHOA!", "YIKES!", "RUN!"];

  const STORE_DEFS = [
    {
      name: "PRETZEL KING",
      x: 56,
      style: "brick",
      wall1: "#d9933b",
      wall2: "#995816",
      wallDark: "#5e3208",
      mortar: "rgba(62, 30, 8, 0.36)",
      trim: "#ffd24c",
      neonGlow: "#ffb703",
      awning1: "#d62839",
      awning2: "#fff2cc",
      signBg: "#4a0c14",
      signFg: "#ffe36e",
      badge: "pretzel",
    },
    {
      name: "ORANGE SPLASH",
      x: 286,
      style: "tile",
      wall1: "#f7872a",
      wall2: "#c24d0e",
      wallDark: "#7a2c04",
      mortar: "rgba(255, 240, 200, 0.28)",
      trim: "#18f0d8",
      neonGlow: "#18e0c8",
      awning1: "#14b8a6",
      awning2: "#ffffff",
      signBg: "#073d3a",
      signFg: "#fff07c",
      badge: "orange",
    },
    {
      name: "CORN DOG HUT",
      x: 516,
      style: "diner",
      wall1: "#e8b931",
      wall2: "#b07c10",
      wallDark: "#694505",
      mortar: "rgba(92, 46, 6, 0.3)",
      trim: "#ff3b6b",
      neonGlow: "#ff4dc4",
      awning1: "#cc1932",
      awning2: "#ffd24c",
      signBg: "#450d1a",
      signFg: "#fff4a3",
      badge: "corndog",
    },
  ];

  let player = {
    x: 380,
    y: FLOOR_Y,
    facing: 1,
    climbing: false,
    moving: false,
    punchTimer: 0,
    punchDur: 0.26,
    punchCooldown: 0,
    punchWord: "SMASH!",
    punchArm: 1,
    punchTargetX: 430,
    punchTargetY: FLOOR_Y - 52,
    punchHit: false,
    roarTimer: 0,
    roarWord: "ROAAR!",
    snackTimer: 0,
    snackKind: null,
    joltTimer: 0,
    invulnTimer: 0,
    health: 100,
    climbPhase: 0,
    climbDustTimer: 0,
    tapX: null,
    tapY: null,
    tapPunchOnArrive: false,
  };

  let buildings = [];
  let choppers = [];
  let darts = [];
  let patrons = [];
  let smashWaves = [];
  let debris = [];
  let dustClouds = [];
  let chopperSpawnTimer = 2.0;
  let waveBannerTimer = 0;

  function spawnDebris(x, y, kind, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = kind === "glass" ? 80 + Math.random() * 180 : 60 + Math.random() * 160;
      debris.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === "brick" ? 130 : 95),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        w: kind === "brick" ? 7 + Math.random() * 6 : 5 + Math.random() * 5,
        h: kind === "brick" ? 4 + Math.random() * 4 : 4 + Math.random() * 5,
        kind,
        color,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
      });
    }
  }

  function spawnDustCloud(x, y, count, big) {
    for (let i = 0; i < count; i++) {
      dustClouds.push({
        x: x + (Math.random() - 0.5) * (big ? 58 : 22),
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * (big ? 54 : 26),
        vy: -(18 + Math.random() * (big ? 44 : 22)),
        r: big ? 14 + Math.random() * 14 : 6 + Math.random() * 6,
        grow: big ? 26 : 12,
        life: big ? 0.6 + Math.random() * 0.45 : 0.32 + Math.random() * 0.2,
        maxLife: big ? 1.05 : 0.52,
        tint: big ? "232, 220, 200" : "240, 232, 215",
      });
    }
  }

  function buildStorefronts(wave) {
    buildings = STORE_DEFS.map((def, idx) => {
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const itemRoll = Math.random();
          let item = null;
          // Timber ONLY snacks on 1994 Soda Cans (Jolt Cola) and Giant Soft Pretzels!
          if (itemRoll < 0.26) item = "jolt";
          else if (itemRoll < 0.56) item = "pretzel";

          const maxHp = wave >= 2 && (r === 0 || (r + c + idx) % 3 === 0) ? 2 : 1;
          cells.push({
            r,
            c,
            hp: maxHp,
            maxHp,
            smashed: false,
            item,
            itemTaken: false,
            hitFlash: 0,
          });
        }
      }
      return {
        idx,
        def,
        x: def.x,
        y: BUILDING_TOP_BASE,
        w: BLDG_W,
        h: BLDG_H,
        cells,
        state: "standing", // standing | collapsing | rubble
        collapseY: 0,
        collapseShake: 0,
        smokeTimer: 0,
      };
    });
  }

  function spawnPatrons() {
    patrons = [];
    const kinds = ["teen", "dad", "grunge"];
    for (let i = 0; i < 6; i++) {
      const spd = 42 + Math.random() * 48;
      patrons.push({
        x: 60 + Math.random() * 640,
        vx: (Math.random() < 0.5 ? -1 : 1) * spd,
        baseSpeed: spd,
        kind: kinds[i % kinds.length],
        phase: Math.random() * Math.PI * 2,
        scaredTimer: 0,
        scareCooldown: 0,
        scareWord: "EEK!",
      });
    }
  }

  function init(api) {
    player = {
      x: 380,
      y: FLOOR_Y,
      facing: 1,
      climbing: false,
      moving: false,
      punchTimer: 0,
      punchDur: 0.26,
      punchCooldown: 0,
      punchWord: "SMASH!",
      punchArm: 1,
      punchTargetX: 430,
      punchTargetY: FLOOR_Y - 52,
      punchHit: false,
      roarTimer: 0,
      roarWord: "ROAAR!",
      snackTimer: 0,
      snackKind: null,
      joltTimer: 0,
      invulnTimer: 0,
      health: 100,
      climbPhase: 0,
      climbDustTimer: 0,
      tapX: null,
      tapY: null,
      tapPunchOnArrive: false,
    };
    choppers = [];
    darts = [];
    smashWaves = [];
    debris = [];
    dustClouds = [];
    chopperSpawnTimer = 1.6;
    waveBannerTimer = 1.7;
    buildStorefronts(api ? api.getWave() : 1);
    spawnPatrons();
  }

  function getCellRect(b, cell) {
    const cx = b.x + 10 + cell.c * CELL_W;
    const cy = b.y + 34 + cell.r * CELL_H + b.collapseY;
    return { x: cx + 4, y: cy + 4, w: CELL_W - 8, h: CELL_H - 10 };
  }

  function getBuildingUnder(x, y) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.state !== "standing") continue;
      if (x >= b.x - 16 && x <= b.x + b.w + 16 && y >= b.y + 10 && y <= FLOOR_Y + 4) {
        return b;
      }
    }
    return null;
  }

  function collectItem(cell, rx, ry, api) {
    if (!cell.item || cell.itemTaken) return;
    cell.itemTaken = true;
    player.snackTimer = 0.46;
    player.snackKind = cell.item;
    if (cell.item === "jolt") {
      player.joltTimer = 7.5;
      player.health = Math.min(100, player.health + 20);
      api.addScore(150);
      api.sfx.bonus();
      api.spawnParticles(rx, ry, "#ffe600", 16);
      api.spawnParticles(rx, ry, "#18e0c8", 10);
      api.addPopup(rx, ry - 14, "1994 SODA CAN! +150 JOLT!", "#ffe600");
    } else if (cell.item === "pretzel") {
      player.health = Math.min(100, player.health + 24);
      api.addScore(120);
      api.sfx.bonus();
      api.spawnParticles(rx, ry, "#ffb84d", 14);
      api.spawnParticles(rx, ry, "#fff4d6", 6);
      api.addPopup(rx, ry - 14, "+120 GIANT PRETZEL +HP!", "#ffd24c");
    }
  }

  function scareNearbyPatrons(api, radius) {
    // Strictly comedic! Timber NEVER eats shoppers; he scares them away with a goofy roar/wave for +100 SCARED!
    if (player.y < FLOOR_Y - 72) return false;
    let scaredAny = false;
    for (let i = 0; i < patrons.length; i++) {
      const p = patrons[i];
      if (p.scareCooldown > 0) continue;
      if (Math.abs(p.x - player.x) <= radius) {
        scaredAny = true;
        p.scaredTimer = 1.75;
        p.scareCooldown = 4.2;
        p.scareWord = SCARE_WORDS[Math.floor(Math.random() * SCARE_WORDS.length)];
        const fleeDir = p.x >= player.x ? 1 : -1;
        p.vx = fleeDir * 215;
        api.addScore(100);
        api.sfx.bonus();
        api.spawnParticles(p.x, FLOOR_Y - 22, "#ffd24c", 10);
        api.spawnParticles(p.x, FLOOR_Y - 14, "#18e0c8", 6);
        api.addPopup(p.x, FLOOR_Y - 46, "+100 SCARED!", "#ffd24c");
      }
    }
    if (scaredAny) {
      player.roarTimer = 0.48;
      player.roarWord = ROAR_WORDS[Math.floor(Math.random() * ROAR_WORDS.length)];
    }
    return scaredAny;
  }

  function checkBuildingCollapse(b, api) {
    if (b.state !== "standing") return;
    const smashed = b.cells.filter((c) => c.smashed).length;
    if (smashed >= 9) {
      b.state = "collapsing";
      b.collapseShake = 1.0;
      api.addScore(500);
      api.sfx.wave();
      api.triggerFlash(0.36);
      api.addPopup(b.x + b.w / 2, b.y + 78, `${b.def.name} DEMOLISHED! +500`, "#ffd24c");
      api.spawnParticles(b.x + b.w / 2, b.y + 130, b.def.wall1, 24);
      api.spawnParticles(b.x + b.w / 2, b.y + 160, "#ffd24c", 16);
      spawnDebris(b.x + b.w / 2, b.y + 90, "brick", b.def.wall1, 18);
      spawnDebris(b.x + b.w / 2, b.y + 140, "glass", "#bfefff", 14);
      spawnDustCloud(b.x + b.w / 2, FLOOR_Y - 14, 14, true);
    }
  }

  function doPunch(api) {
    if (player.punchCooldown > 0) return;
    const joltBoost = player.joltTimer > 0;
    player.punchCooldown = joltBoost ? 0.17 : 0.25;
    player.punchDur = joltBoost ? 0.21 : 0.26;
    player.punchTimer = player.punchDur;
    player.punchArm = -player.punchArm;
    player.punchWord = IMPACT_WORDS[Math.floor(Math.random() * IMPACT_WORDS.length)];
    player.punchTargetX = player.x + player.facing * 58;
    player.punchTargetY = player.y - 52;
    player.punchHit = false;

    const fistX = player.x + player.facing * 52;
    const fistY = player.y - 52;
    smashWaves.push({
      x: fistX,
      y: fistY,
      r: 12,
      maxR: joltBoost ? 58 : 44,
      life: 0.24,
      maxLife: 0.24,
      color: joltBoost ? "#ffe600" : "#ff4dc4",
      innerColor: joltBoost ? "#18f0d8" : "#ffd24c",
      word: player.punchWord,
      rot: (Math.random() - 0.5) * 0.5,
      hitBurst: false,
    });
    api.sfx.hit();

    // 1. Check if swatting a Mall Security toy helicopter
    let swattedChopper = false;
    for (let i = choppers.length - 1; i >= 0; i--) {
      const ch = choppers[i];
      if (Math.hypot(ch.x - player.x, ch.y - (player.y - 48)) < 78) {
        player.punchTargetX = ch.x;
        player.punchTargetY = ch.y;
        player.punchHit = true;
        if (Math.abs(ch.x - player.x) > 6) player.facing = ch.x >= player.x ? 1 : -1;
        api.addScore(200);
        api.sfx.bonus();
        api.spawnParticles(ch.x, ch.y, "#ff4d6d", 16);
        api.spawnParticles(ch.x, ch.y, "#ffd24c", 12);
        spawnDebris(ch.x, ch.y, "brick", "#1e3a8a", 8);
        spawnDebris(ch.x, ch.y, "glass", "#67e8f9", 6);
        api.addPopup(ch.x, ch.y - 16, "+200 CHOPPER SWATTED!", "#18e0c8");
        choppers.splice(i, 1);
        swattedChopper = true;
        smashWaves[smashWaves.length - 1].x = ch.x;
        smashWaves[smashWaves.length - 1].y = ch.y;
        smashWaves[smashWaves.length - 1].hitBurst = true;
      }
    }

    // 2. Find closest reachable building cell to punch or grab snack from
    let bestB = null;
    let bestCell = null;
    let bestDist = 82;
    const reachX = player.x + player.facing * 18;
    const reachY = player.y - 48;

    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      if (b.state !== "standing") continue;
      for (let ci = 0; ci < b.cells.length; ci++) {
        const cell = b.cells[ci];
        if (cell.smashed && (!cell.item || cell.itemTaken)) continue;
        const rect = getCellRect(b, cell);
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        const d = Math.hypot(cx - reachX, cy - reachY);
        if (d < bestDist) {
          bestDist = d;
          bestB = b;
          bestCell = cell;
        }
      }
    }

    if (bestB && bestCell) {
      const rect = getCellRect(bestB, bestCell);
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      player.punchTargetX = cx;
      player.punchTargetY = cy;
      player.punchHit = true;
      if (Math.abs(cx - player.x) > 8) player.facing = cx >= player.x ? 1 : -1;
      const latestWave = smashWaves[smashWaves.length - 1];
      latestWave.x = cx;
      latestWave.y = cy;
      latestWave.hitBurst = true;

      if (bestCell.smashed) {
        collectItem(bestCell, cx, cy, api);
      } else {
        bestCell.hp -= joltBoost ? 2 : 1;
        bestCell.hitFlash = 0.16;
        if (bestCell.hp <= 0) {
          bestCell.smashed = true;
          api.addScore(90);
          api.spawnParticles(cx, cy, "#bfefff", 10);
          api.spawnParticles(cx, cy, bestB.def.wall1, 8);
          spawnDebris(cx, cy, "glass", "#c8f4ff", 10);
          spawnDebris(cx, cy, "brick", bestB.def.wall1, 7);
          spawnDustCloud(cx, cy, 4, false);
          if (bestCell.item && !bestCell.itemTaken) {
            if (joltBoost) collectItem(bestCell, cx, cy, api);
          }
          checkBuildingCollapse(bestB, api);
        } else {
          api.addScore(40);
          api.spawnParticles(cx, cy, "#ffffff", 6);
          spawnDebris(cx, cy, "glass", "#d6f8ff", 5);
          spawnDustCloud(cx, cy, 2, false);
        }
      }
    } else if (!swattedChopper) {
      // Goofy roar/wave to scare nearby panicking mall shoppers (strictly comedic, no eating!)
      const scared = scareNearbyPatrons(api, 96);
      if (!scared) api.sfx.step();
    } else {
      scareNearbyPatrons(api, 82);
    }
  }

  function spawnChopper(api) {
    const wave = api.getWave();
    if (choppers.length >= Math.min(4, 1 + Math.ceil(wave * 0.75))) return;
    const fromLeft = Math.random() < 0.5;
    choppers.push({
      x: fromLeft ? -36 : api.W + 36,
      y: 78 + Math.random() * 170,
      vx: (fromLeft ? 1 : -1) * (76 + wave * 12),
      hoverY: 78 + Math.random() * 170,
      phase: Math.random() * Math.PI * 2,
      fireTimer: 1.5 + Math.random() * 1.4,
      aimTimer: 0,
    });
  }

  function hurtPlayer(api) {
    if (player.invulnTimer > 0) return;
    player.invulnTimer = 0.95;
    player.health -= 22;
    api.triggerFlash(0.18);
    api.sfx.miss();
    api.spawnParticles(player.x, player.y - 46, "#ff9f1c", 12);
    api.addPopup(player.x, player.y - 82, "FOAM DART! -22 HP", "#ff4d6d");

    if (player.health <= 0) {
      player.health = 100;
      player.joltTimer = 0;
      player.x = 380;
      player.y = FLOOR_Y;
      player.climbing = false;
      player.tapX = null;
      player.tapY = null;
      darts = [];
      api.loseLife("CAFFEINE CRASH!");
    }
  }

  function update(dt, api) {
    if (player.punchTimer > 0) player.punchTimer = Math.max(0, player.punchTimer - dt);
    if (player.punchCooldown > 0) player.punchCooldown = Math.max(0, player.punchCooldown - dt);
    if (player.roarTimer > 0) player.roarTimer = Math.max(0, player.roarTimer - dt);
    if (player.snackTimer > 0) player.snackTimer = Math.max(0, player.snackTimer - dt);
    if (player.joltTimer > 0) player.joltTimer = Math.max(0, player.joltTimer - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.climbDustTimer > 0) player.climbDustTimer = Math.max(0, player.climbDustTimer - dt);
    if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);

    // Hold-friendly punch for keyboard Space & mobile/tablet ACTION button
    if (api.input.action && player.punchCooldown <= 0) {
      doPunch(api);
    }

    // Movement (Keyboard / D-Pad or Canvas Tap Target)
    const speed = player.joltTimer > 0 ? 275 : 185;
    let dx = 0;
    let dy = 0;

    if (api.input.left || api.input.right || api.input.up || api.input.down) {
      player.tapX = null;
      player.tapY = null;
      player.tapPunchOnArrive = false;
      if (api.input.left) dx -= 1;
      if (api.input.right) dx += 1;
      if (api.input.up) dy -= 1;
      if (api.input.down) dy += 1;
    } else if (player.tapX !== null && player.tapY !== null) {
      const tx = player.tapX - player.x;
      const ty = player.tapY - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 14) {
        player.tapX = null;
        player.tapY = null;
        if (player.tapPunchOnArrive) {
          player.tapPunchOnArrive = false;
          doPunch(api);
        }
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }

    if (dx < -0.1) player.facing = -1;
    else if (dx > 0.1) player.facing = 1;

    let nextX = Math.max(36, Math.min(api.W - 36, player.x + dx * speed * dt));
    let nextY = player.y + dy * speed * dt;

    const bldgAtNext = getBuildingUnder(nextX, Math.min(nextY, FLOOR_Y));
    if (bldgAtNext) {
      nextY = Math.max(BUILDING_TOP_BASE + 36, Math.min(FLOOR_Y, nextY));
      player.climbing = nextY < FLOOR_Y - 4;
    } else {
      if (nextY < FLOOR_Y) {
        nextY = Math.min(FLOOR_Y, player.y + 340 * dt);
      } else {
        nextY = FLOOR_Y;
      }
      player.climbing = false;
    }

    const moved = Math.abs(nextX - player.x) > 0.25 || Math.abs(nextY - player.y) > 0.25;
    player.moving = moved;
    if (moved) {
      player.climbPhase += dt * (player.joltTimer > 0 ? 19 : 12.5);
      if (player.climbing && player.climbDustTimer <= 0) {
        spawnDustCloud(player.x + Math.sin(player.climbPhase) * 16, player.y - 32, 1, false);
        player.climbDustTimer = 0.16;
      }
    }
    player.x = nextX;
    player.y = nextY;

    // Auto-grab exposed goodies in smashed windows when climbing right past them
    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      if (b.state !== "standing") continue;
      for (let ci = 0; ci < b.cells.length; ci++) {
        const cell = b.cells[ci];
        if (cell.hitFlash > 0) cell.hitFlash -= dt;
        if (cell.smashed && cell.item && !cell.itemTaken) {
          const rect = getCellRect(b, cell);
          const cx = rect.x + rect.w / 2;
          const cy = rect.y + rect.h / 2;
          if (Math.hypot(cx - player.x, cy - (player.y - 44)) < 44) {
            collectItem(cell, cx, cy, api);
          }
        }
      }
    }

    // Update Collapsing Storefronts & Rubble Smoke
    buildings.forEach((b) => {
      if (b.state === "collapsing") {
        b.collapseY += 150 * dt;
        if (Math.random() < 0.55) {
          spawnDustCloud(b.x + Math.random() * b.w, FLOOR_Y - 12, 2, true);
        }
        if (Math.random() < 0.45) {
          spawnDebris(b.x + Math.random() * b.w, b.y + b.collapseY + 40, "brick", b.def.wall1, 2);
          api.spawnParticles(b.x + Math.random() * b.w, FLOOR_Y - 12, b.def.wall1, 3);
        }
        if (b.collapseY >= BLDG_H - 22) {
          b.collapseY = BLDG_H - 22;
          b.state = "rubble";
          spawnDustCloud(b.x + b.w / 2, FLOOR_Y - 16, 10, true);
        }
      } else if (b.state === "rubble") {
        b.smokeTimer -= dt;
        if (b.smokeTimer <= 0) {
          b.smokeTimer = 0.45 + Math.random() * 0.4;
          spawnDustCloud(b.x + 28 + Math.random() * (b.w - 56), FLOOR_Y - 22, 1, false);
        }
      }
    });

    // Update Smash Shockwaves
    for (let i = smashWaves.length - 1; i >= 0; i--) {
      const sw = smashWaves[i];
      sw.life -= dt;
      sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 16);
      if (sw.life <= 0) smashWaves.splice(i, 1);
    }

    // Update Flying Glass & Brick Debris
    for (let i = debris.length - 1; i >= 0; i--) {
      const db = debris[i];
      db.x += db.vx * dt;
      db.y += db.vy * dt;
      db.vy += 460 * dt;
      db.rot += db.vrot * dt;
      db.life -= dt;
      if (db.y > FLOOR_Y + 6) {
        db.y = FLOOR_Y + 6;
        db.vy *= -0.35;
        db.vx *= 0.65;
      }
      if (db.life <= 0) debris.splice(i, 1);
    }

    // Update Volumetric Dust Clouds
    for (let i = dustClouds.length - 1; i >= 0; i--) {
      const dc = dustClouds[i];
      dc.x += dc.vx * dt;
      dc.y += dc.vy * dt;
      dc.r += dc.grow * dt;
      dc.life -= dt;
      if (dc.life <= 0) dustClouds.splice(i, 1);
    }

    // Update Panicking Food Court Patrons (strictly comedic flee when startled by Timber!)
    if (!player.climbing && player.moving) {
      scareNearbyPatrons(api, 44);
    }
    patrons.forEach((p) => {
      if (p.scareCooldown > 0) p.scareCooldown = Math.max(0, p.scareCooldown - dt);
      if (p.scaredTimer > 0) {
        p.scaredTimer = Math.max(0, p.scaredTimer - dt);
        p.phase += dt * 24;
        if (Math.random() < 0.25) {
          spawnDustCloud(p.x, FLOOR_Y + 2, 1, false);
        }
        if (p.scaredTimer <= 0) {
          p.vx = (p.vx >= 0 ? 1 : -1) * p.baseSpeed;
        }
      } else {
        p.phase += dt * 12;
      }
      p.x += p.vx * dt;
      if (p.x < 26) { p.x = 26; p.vx = Math.abs(p.vx); }
      if (p.x > api.W - 26) { p.x = api.W - 26; p.vx = -Math.abs(p.vx); }
    });

    // Spawn & Update Mall Security Toy Helicopters
    chopperSpawnTimer -= dt;
    if (chopperSpawnTimer <= 0) {
      spawnChopper(api);
      chopperSpawnTimer = Math.max(1.8, 3.8 - api.getWave() * 0.25);
    }

    for (let i = choppers.length - 1; i >= 0; i--) {
      const ch = choppers[i];
      ch.phase += dt * 5;
      ch.x += ch.vx * dt;
      ch.y = ch.hoverY + Math.sin(ch.phase) * 14;

      if (ch.x < 36 && ch.vx < 0) ch.vx = Math.abs(ch.vx);
      if (ch.x > api.W - 36 && ch.vx > 0) ch.vx = -Math.abs(ch.vx);

      ch.fireTimer -= dt;
      if (ch.fireTimer <= 0.45 && ch.aimTimer <= 0) {
        ch.aimTimer = 0.45;
      }
      if (ch.aimTimer > 0) ch.aimTimer -= dt;
      if (ch.fireTimer <= 0) {
        ch.fireTimer = Math.max(1.4, 2.9 - api.getWave() * 0.18 + Math.random() * 0.8);
        const angle = Math.atan2((player.y - 46) - ch.y, player.x - ch.x);
        const dSpd = 215 + api.getWave() * 18;
        darts.push({
          x: ch.x,
          y: ch.y + 8,
          vx: Math.cos(angle) * dSpd,
          vy: Math.sin(angle) * dSpd,
          angle,
        });
        api.sfx.shoot();
      }
    }

    // Update Foam Darts
    for (let i = darts.length - 1; i >= 0; i--) {
      const d = darts[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (Math.hypot(d.x - player.x, d.y - (player.y - 46)) < 29) {
        darts.splice(i, 1);
        hurtPlayer(api);
        continue;
      }
      if (d.x < -20 || d.x > api.W + 20 || d.y < -20 || d.y > api.H + 20) {
        darts.splice(i, 1);
      }
    }

    // Check All 3 Storefronts Demolished -> Next Wave
    if (buildings.every((b) => b.state === "rubble")) {
      const nextWave = api.getWave() + 1;
      api.setWave(nextWave);
      api.addScore(400);
      api.sfx.wave();
      player.health = Math.min(100, player.health + 35);
      choppers = [];
      darts = [];
      api.addPopup(api.W / 2, 180, `WAVE ${nextWave} - REOPENING FOOD COURT! +400`, "#ffd24c");
      api.spawnParticles(api.W / 2, 200, "#ffe600", 24);
      buildStorefronts(nextWave);
      waveBannerTimer = 1.7;
    }
  }

  function drawMallBackdrop(ctx, api, t) {
    // 1. Full 760x460 32-bit Food Court Skylight Atrium Backdrop
    const bg = api.imgs.foodcourtBg;
    if (bg && bg.complete && bg.naturalWidth) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, 0, 0, api.W, api.H);
      ctx.restore();

      // Subtle atmospheric depth wash so the 3 foreground storefronts & giant Timber pop crisply
      const atm = ctx.createLinearGradient(0, 38, 0, FLOOR_Y);
      atm.addColorStop(0, "rgba(18, 12, 42, 0.14)");
      atm.addColorStop(0.5, "rgba(20, 12, 38, 0.30)");
      atm.addColorStop(1, "rgba(16, 10, 30, 0.42)");
      ctx.fillStyle = atm;
      ctx.fillRect(0, 38, api.W, FLOOR_Y - 38);

      // Soft warm golden skylight sunbeams drifting across upper atrium
      ctx.save();
      const beamShift = Math.sin(t * 0.7) * 18;
      const beamGrad = ctx.createLinearGradient(0, 40, 0, 260);
      beamGrad.addColorStop(0, "rgba(255, 214, 120, 0.14)");
      beamGrad.addColorStop(1, "rgba(255, 214, 120, 0)");
      ctx.fillStyle = beamGrad;
      for (let i = 0; i < 3; i++) {
        const bx = 135 + i * 240 + beamShift;
        ctx.beginPath();
        ctx.moveTo(bx - 22, 40);
        ctx.lineTo(bx + 26, 40);
        ctx.lineTo(bx + 74, 260);
        ctx.lineTo(bx - 12, 260);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Fallback gradient sky if image is still loading
      const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sky.addColorStop(0, "#1d1445");
      sky.addColorStop(0.45, "#42206b");
      sky.addColorStop(0.85, "#783164");
      sky.addColorStop(1, "#331c3d");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, api.W, FLOOR_Y);
    }

    // 2. Foreground Polished 1994 Terrazzo Walkway Floor Band (blends over bottom 40px)
    const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, api.H);
    floorGrad.addColorStop(0, "rgba(38, 32, 54, 0.88)");
    floorGrad.addColorStop(0.4, "rgba(28, 24, 44, 0.92)");
    floorGrad.addColorStop(1, "rgba(18, 16, 30, 0.96)");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, FLOOR_Y, api.W, api.H - FLOOR_Y);

    // Subtle glossy terrazzo tile perspective lines
    ctx.strokeStyle = "rgba(255, 210, 76, 0.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= api.W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y);
      ctx.lineTo(x + (x - api.W / 2) * 0.14, api.H);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(24, 224, 200, 0.14)";
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y + 18);
    ctx.lineTo(api.W, FLOOR_Y + 18);
    ctx.stroke();

    // Beveled Brass & Neon Concourse Floor Curb Trim
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, FLOOR_Y - 3, api.W, 3);
    ctx.fillStyle = "#fff5b8";
    ctx.fillRect(0, FLOOR_Y - 3, api.W, 1);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, FLOOR_Y, api.W, 3);
  }

  function drawItemIcon(ctx, api, item, cx, cy, t) {
    const bob = Math.sin(t * 9 + cx) * 2.5;
    if (item === "jolt") {
      // Electric Yellow/Red Jolt Cola Can with crackling halo!
      const halo = ctx.createRadialGradient(cx, cy + bob, 3, cx, cy + bob, 18);
      halo.addColorStop(0, "rgba(255, 230, 0, 0.65)");
      halo.addColorStop(0.6, "rgba(24, 224, 200, 0.25)");
      halo.addColorStop(1, "rgba(255, 230, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 18, 0, Math.PI * 2);
      ctx.fill();

      const canGrad = ctx.createLinearGradient(cx - 8, cy, cx + 8, cy);
      canGrad.addColorStop(0, "#990f1d");
      canGrad.addColorStop(0.35, "#ff3347");
      canGrad.addColorStop(0.7, "#d91629");
      canGrad.addColorStop(1, "#7a0c17");
      ctx.fillStyle = canGrad;
      ctx.fillRect(cx - 8, cy - 12 + bob, 16, 22);
      // Aluminum rims
      ctx.fillStyle = "#e2ebf5";
      ctx.fillRect(cx - 8, cy - 14 + bob, 16, 3);
      ctx.fillRect(cx - 8, cy + 9 + bob, 16, 3);
      // Electric yellow lightning bolt
      ctx.fillStyle = "#ffe600";
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 9 + bob);
      ctx.lineTo(cx - 4, cy + 1 + bob);
      ctx.lineTo(cx, cy + 1 + bob);
      ctx.lineTo(cx - 2, cy + 8 + bob);
      ctx.lineTo(cx + 5, cy - 2 + bob);
      ctx.lineTo(cx + 1, cy - 2 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (item === "pretzel") {
      // Giant Golden Glazed Soft Pretzel
      ctx.strokeStyle = "#8a4a0c";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#e68e2e";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#ffd178";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + 3 + bob, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      // Salt crystals
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 8, cy - 5 + bob, 2.5, 2.5);
      ctx.fillRect(cx + 4, cy - 4 + bob, 2.5, 2.5);
      ctx.fillRect(cx - 1, cy + 6 + bob, 2.5, 2.5);
    }
  }

  function drawStoreTexture(ctx, b, topY, drawH) {
    const x = b.x;
    const w = b.w;
    if (b.def.style === "brick") {
      // 32-bit beveled brick masonry courses (PRETZEL KING)
      const rowH = 12;
      const brickW = 24;
      for (let ry = topY + 30; ry < topY + drawH; ry += rowH) {
        const rowIdx = Math.floor((ry - topY) / rowH);
        const shift = (rowIdx % 2) * (brickW / 2);
        ctx.fillStyle = b.def.mortar;
        ctx.fillRect(x + 2, ry, w - 4, 1.5);
        for (let bx = x - shift; bx < x + w; bx += brickW) {
          if (bx > x + 2 && bx < x + w - 2) {
            ctx.fillStyle = b.def.mortar;
            ctx.fillRect(bx, ry, 1.5, rowH);
            ctx.fillStyle = "rgba(255, 235, 190, 0.12)";
            ctx.fillRect(bx + 2, ry + 2, brickW - 5, 2);
          }
        }
      }
      // Corner stone quoins
      ctx.fillStyle = "rgba(255, 224, 150, 0.22)";
      for (let qy = topY + 36; qy < topY + drawH - 12; qy += 24) {
        ctx.fillRect(x + 2, qy, 7, 10);
        ctx.fillRect(x + w - 9, qy, 7, 10);
      }
    } else if (b.def.style === "tile") {
      // Glossy 90s retro citrus ceramic tile grid (ORANGE SPLASH)
      const tile = 16;
      for (let ry = topY + 30; ry < topY + drawH; ry += tile) {
        ctx.fillStyle = b.def.mortar;
        ctx.fillRect(x + 2, ry, w - 4, 1);
        for (let tx = x + 4; tx < x + w - 4; tx += tile) {
          ctx.fillStyle = b.def.mortar;
          ctx.fillRect(tx, ry, 1, tile);
          ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
          ctx.fillRect(tx + 2, ry + 2, tile - 5, 3);
        }
      }
      // Teal retro accent stripe bands between floors
      ctx.fillStyle = "rgba(24, 240, 216, 0.35)";
      for (let r = 1; r < ROWS; r++) {
        ctx.fillRect(x + 2, topY + 33 + r * CELL_H - 3, w - 4, 3);
      }
    } else {
      // Bold carnival wood/diner paneling + checkered trim band (CORN DOG HUT)
      for (let px = x + 6; px < x + w - 4; px += 14) {
        ctx.fillStyle = b.def.mortar;
        ctx.fillRect(px, topY + 30, 2, drawH - 30);
        ctx.fillStyle = "rgba(255, 248, 200, 0.14)";
        ctx.fillRect(px + 2, topY + 30, 2, drawH - 30);
      }
      // Checkered diner band between floors
      for (let r = 1; r < ROWS; r++) {
        const by = topY + 32 + r * CELL_H - 4;
        for (let cx = x + 2, ci = 0; cx < x + w - 4; cx += 10, ci++) {
          ctx.fillStyle = ci % 2 === 0 ? "#c91c30" : "#fff5cc";
          ctx.fillRect(cx, by, Math.min(10, x + w - 2 - cx), 5);
        }
      }
    }
  }

  function drawBuildings(ctx, api, t) {
    buildings.forEach((b) => {
      if (b.state === "rubble") {
        // Dramatic smoking pile of demolished storefront rubble + broken marquee piece
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(b.x + b.w / 2, FLOOR_Y + 3, b.w * 0.56, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        const rubGrad = ctx.createLinearGradient(b.x, FLOOR_Y - 34, b.x, FLOOR_Y);
        rubGrad.addColorStop(0, "#5c504d");
        rubGrad.addColorStop(1, "#262024");
        ctx.fillStyle = rubGrad;
        ctx.beginPath();
        ctx.moveTo(b.x - 6, FLOOR_Y);
        ctx.lineTo(b.x + 24, FLOOR_Y - 26);
        ctx.lineTo(b.x + 62, FLOOR_Y - 19);
        ctx.lineTo(b.x + 98, FLOOR_Y - 34);
        ctx.lineTo(b.x + 144, FLOOR_Y - 22);
        ctx.lineTo(b.x + b.w + 6, FLOOR_Y);
        ctx.closePath();
        ctx.fill();

        // Scattered broken brick chunks & tilted neon sign shard
        ctx.fillStyle = b.def.wall1;
        ctx.fillRect(b.x + 28, FLOOR_Y - 14, 22, 9);
        ctx.fillStyle = b.def.wall2;
        ctx.fillRect(b.x + 108, FLOOR_Y - 18, 28, 11);

        ctx.save();
        ctx.translate(b.x + b.w / 2, FLOOR_Y - 22);
        ctx.rotate(-0.14);
        ctx.fillStyle = b.def.signBg;
        ctx.fillRect(-38, -7, 76, 14);
        ctx.strokeStyle = b.def.trim;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-38, -7, 76, 14);
        ctx.restore();

        ctx.fillStyle = "#08060f";
        ctx.font = "bold 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("DEMOLISHED!", b.x + b.w / 2 + 1, FLOOR_Y - 39);
        ctx.fillStyle = b.def.trim;
        ctx.fillText("DEMOLISHED!", b.x + b.w / 2, FLOOR_Y - 40);
        return;
      }

      const shakeX = b.state === "collapsing" ? (Math.random() - 0.5) * 11 : 0;
      const topY = b.y + b.collapseY;
      const drawH = FLOOR_Y - topY;
      if (drawH <= 4) return;

      ctx.save();
      ctx.beginPath();
      ctx.rect(b.x - 22, 40, b.w + 44, FLOOR_Y - 40);
      ctx.clip();
      ctx.translate(shakeX, 0);

      // Deep cast drop-shadow behind storefront
      ctx.fillStyle = "rgba(6, 4, 14, 0.52)";
      ctx.fillRect(b.x + 8, topY + 8, b.w, drawH);

      // Beveled 32-bit gradient wall body
      const wallGrad = ctx.createLinearGradient(b.x, topY, b.x + b.w, topY);
      wallGrad.addColorStop(0, b.def.wall1);
      wallGrad.addColorStop(0.14, b.def.wall1);
      wallGrad.addColorStop(0.76, b.def.wall2);
      wallGrad.addColorStop(1, b.def.wallDark);
      ctx.fillStyle = wallGrad;
      ctx.fillRect(b.x, topY, b.w, drawH);

      // Rich brick / ceramic tile / diner panel texture
      drawStoreTexture(ctx, b, topY, drawH);

      // Left edge bevel highlight + right edge deep shade
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(b.x + 1, topY + 18, 3, drawH - 18);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(b.x + b.w - 4, topY + 18, 4, drawH - 18);

      // Cast shadow beneath awning
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(b.x, topY + 30, b.w, 6);

      // 3D Scalloped Striped Retro Awning under roof marquee
      const stripeW = 16;
      for (let sx = 0; sx < b.w; sx += stripeW) {
        const sw = Math.min(stripeW, b.w - sx);
        const isPrimary = (sx / stripeW) % 2 === 0;
        ctx.fillStyle = isPrimary ? b.def.awning1 : b.def.awning2;
        ctx.fillRect(b.x + sx, topY + 18, sw, 11);
        // Scalloped bottom valence tab
        ctx.beginPath();
        ctx.arc(b.x + sx + sw / 2, topY + 29, sw / 2, 0, Math.PI);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(b.x, topY + 18, b.w, 3);

      // Glowing 32-bit Neon Marquee Roof Sign!
      const signX = b.x - 6;
      const signY = topY - 14;
      const signW = b.w + 12;
      const signH = 32;

      // Outer neon bloom
      const neonPulse = 0.28 + Math.sin(t * 6 + b.idx * 2) * 0.1;
      ctx.fillStyle = b.def.neonGlow;
      ctx.globalAlpha = neonPulse;
      ctx.fillRect(signX - 4, signY - 4, signW + 8, signH + 8);
      ctx.globalAlpha = 1;

      // Recessed sign box
      const signGrad = ctx.createLinearGradient(signX, signY, signX, signY + signH);
      signGrad.addColorStop(0, b.def.signBg);
      signGrad.addColorStop(1, "#120917");
      ctx.fillStyle = signGrad;
      ctx.fillRect(signX, signY, signW, signH);

      // Double neon border tube
      ctx.strokeStyle = b.def.trim;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(signX, signY, signW, signH);
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(signX + 3, signY + 3, signW - 6, signH - 6);

      // Animated chase marquee bulbs along top & bottom of sign
      const bulbStep = 14;
      const chaseIdx = Math.floor(t * 10);
      for (let bx = signX + 8, bi = 0; bx <= signX + signW - 8; bx += bulbStep, bi++) {
        const lit = (bi + chaseIdx) % 3 === 0;
        ctx.fillStyle = lit ? "#ffffff" : b.def.trim;
        ctx.fillRect(bx - 1.5, signY - 1.5, 3, 3);
        ctx.fillRect(bx - 1.5, signY + signH - 1.5, 3, 3);
      }

      // Glowing marquee text with arcade drop shadow
      ctx.font = "bold 13px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#080410";
      ctx.fillText(b.def.name, b.x + b.w / 2 + 1.5, topY + 8.5);
      ctx.fillStyle = b.def.signFg;
      ctx.fillText(b.def.name, b.x + b.w / 2, topY + 7);

      // Storefront structural outline
      ctx.strokeStyle = "#181024";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, topY + 18, b.w, drawH - 18);

      // Draw all 12 Window Cells
      b.cells.forEach((cell) => {
        const rect = getCellRect(b, cell);
        // Recessed window sill & shadow
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.fillRect(rect.x - 2, rect.y + rect.h, rect.w + 4, 4);

        if (cell.smashed) {
          // Deep dark smashed interior cavity
          const cavGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
          cavGrad.addColorStop(0, "#0b0814");
          cavGrad.addColorStop(1, "#1c152e");
          ctx.fillStyle = cavGrad;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

          // Jagged shattered frame & hanging glass fangs
          ctx.fillStyle = b.def.wallDark;
          ctx.fillRect(rect.x, rect.y, 7, 5);
          ctx.fillRect(rect.x + rect.w - 8, rect.y + rect.h - 6, 8, 6);
          ctx.fillStyle = "rgba(191, 239, 255, 0.72)";
          ctx.beginPath();
          ctx.moveTo(rect.x + 2, rect.y + 2);
          ctx.lineTo(rect.x + 10, rect.y + 2);
          ctx.lineTo(rect.x + 5, rect.y + 10);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(rect.x + rect.w - 2, rect.y + 2);
          ctx.lineTo(rect.x + rect.w - 11, rect.y + 2);
          ctx.lineTo(rect.x + rect.w - 4, rect.y + 11);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = "#2b213b";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

          if (cell.item && !cell.itemTaken) {
            drawItemIcon(ctx, api, cell.item, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, t);
          }
        } else {
          // Intact / Cracked 32-bit Mall Window
          const wGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
          if (cell.hitFlash > 0) {
            wGrad.addColorStop(0, "#ffffff");
            wGrad.addColorStop(1, "#fff1a8");
          } else if (cell.maxHp > 1 && cell.hp === 2) {
            wGrad.addColorStop(0, "#a8fbff");
            wGrad.addColorStop(0.5, "#3eb8d9");
            wGrad.addColorStop(1, "#195a82");
          } else {
            wGrad.addColorStop(0, "#ccf2ff");
            wGrad.addColorStop(0.5, "#60bce8");
            wGrad.addColorStop(1, "#266ea6");
          }
          ctx.fillStyle = wGrad;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

          // Subtle hint glow of Jolt Cola behind window glass
          if (cell.item === "jolt") {
            ctx.fillStyle = "rgba(255, 230, 0, 0.34)";
            ctx.fillRect(rect.x + rect.w / 2 - 5, rect.y + rect.h / 2 - 7, 10, 14);
          }

          // Diagonal 32-bit glass reflection streaks
          ctx.fillStyle = "rgba(255,255,255,0.48)";
          ctx.beginPath();
          ctx.moveTo(rect.x + 4, rect.y + 4);
          ctx.lineTo(rect.x + 17, rect.y + 4);
          ctx.lineTo(rect.x + 7, rect.y + 18);
          ctx.lineTo(rect.x + 4, rect.y + 14);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.28)";
          ctx.fillRect(rect.x + rect.w - 11, rect.y + rect.h - 9, 7, 4);

          // Spiderweb cracks if 2-HP window took 1 hit
          if (cell.maxHp > 1 && cell.hp === 1) {
            ctx.strokeStyle = "#121a2b";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(rect.x + 6, rect.y + 4);
            ctx.lineTo(rect.x + rect.w * 0.48, rect.y + rect.h * 0.5);
            ctx.lineTo(rect.x + rect.w - 5, rect.y + rect.h - 4);
            ctx.moveTo(rect.x + rect.w * 0.48, rect.y + rect.h * 0.5);
            ctx.lineTo(rect.x + rect.w - 7, rect.y + 8);
            ctx.moveTo(rect.x + rect.w * 0.48, rect.y + rect.h * 0.5);
            ctx.lineTo(rect.x + 8, rect.y + rect.h - 6);
            ctx.stroke();
          }

          // Beveled window frame & reinforced corner rivets
          ctx.strokeStyle = cell.maxHp > 1 ? "#ffd24c" : "#1c2436";
          ctx.lineWidth = 2;
          ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
          if (cell.maxHp > 1) {
            ctx.fillStyle = "#fff4b0";
            ctx.fillRect(rect.x + 2, rect.y + 2, 3, 3);
            ctx.fillRect(rect.x + rect.w - 5, rect.y + 2, 3, 3);
            ctx.fillRect(rect.x + 2, rect.y + rect.h - 5, 3, 3);
            ctx.fillRect(rect.x + rect.w - 5, rect.y + rect.h - 5, 3, 3);
          }
        }
      });

      // Structural integrity bar along base
      const smashedCount = b.cells.filter((c) => c.smashed).length;
      const pct = Math.max(0, 1 - smashedCount / 9);
      ctx.fillStyle = "#101220";
      ctx.fillRect(b.x + 14, FLOOR_Y - 11, b.w - 28, 8);
      ctx.fillStyle = pct > 0.45 ? "#18f0d8" : "#ff3b5c";
      ctx.fillRect(b.x + 15, FLOOR_Y - 10, (b.w - 30) * pct, 6);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 14, FLOOR_Y - 11, b.w - 28, 8);

      ctx.restore();
    });
  }

  function drawPatrons(ctx, api) {
    patrons.forEach((p) => {
      const scared = p.scaredTimer > 0;
      const hop = Math.abs(Math.sin(p.phase)) * (scared ? 9.5 : 4);
      const tilt = scared ? Math.sin(p.phase * 1.4) * 0.22 : 0;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(p.x, FLOOR_Y + 4, scared ? 9 : 11, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      api.drawSprite(api.imgs[p.kind], p.x, FLOOR_Y + 6 - hop, 36, p.vx < 0, tilt);

      if (scared) {
        // Cartoon panic sweat drops + comedic shout bubble (strictly comedic flee!)
        const dir = p.vx >= 0 ? -1 : 1;
        ctx.fillStyle = "#67e8f9";
        ctx.fillRect(p.x + dir * 13, FLOOR_Y - 34 - hop, 3, 5);
        ctx.fillRect(p.x + dir * 18, FLOOR_Y - 28 - hop, 2.5, 4);

        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#12091c";
        ctx.fillText(p.scareWord, p.x + 1, FLOOR_Y - 38 - hop);
        ctx.fillStyle = "#ffe600";
        ctx.fillText(p.scareWord, p.x, FLOOR_Y - 39 - hop);
      }
    });
  }

  function drawDebrisAndDust(ctx) {
    // Volumetric dust plumes
    dustClouds.forEach((dc) => {
      const a = Math.max(0, (dc.life / dc.maxLife) * 0.58);
      ctx.fillStyle = `rgba(${dc.tint}, ${a})`;
      ctx.beginPath();
      ctx.arc(dc.x, dc.y, dc.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Tumbling glass shards & brick chunks
    debris.forEach((db) => {
      const a = Math.max(0, Math.min(1, (db.life / db.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(db.x, db.y);
      ctx.rotate(db.rot);
      if (db.kind === "glass") {
        ctx.fillStyle = db.color;
        ctx.beginPath();
        ctx.moveTo(-db.w * 0.6, -db.h * 0.4);
        ctx.lineTo(db.w * 0.6, 0);
        ctx.lineTo(-db.w * 0.2, db.h * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = db.color;
        ctx.fillRect(-db.w / 2, -db.h / 2, db.w, db.h);
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(-db.w / 2, -db.h / 2, db.w, 1.5);
        ctx.strokeStyle = "#2b160c";
        ctx.lineWidth = 1;
        ctx.strokeRect(-db.w / 2, -db.h / 2, db.w, db.h);
      }
      ctx.restore();
    });
  }

  function drawChoppersAndDarts(ctx, t) {
    // Mall Security Toy Helicopters (32-bit shaded)
    choppers.forEach((ch) => {
      const dir = ch.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(ch.x, ch.y);

      // Aiming telegraph laser line before firing foam dart
      if (ch.aimTimer > 0 && Math.floor(t * 22) % 2 === 0) {
        ctx.strokeStyle = "rgba(255, 136, 0, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo((player.x - ch.x) * 0.36, (player.y - 46 - ch.y) * 0.36);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.scale(dir, 1);

      // Tail boom & spinning tail rotor
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-31, -3, 21, 6);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(-31, -3, 21, 2);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-33, -9 + (Math.floor(t * 24) % 2) * 4, 4, 12);

      // Landing skids
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-14, 12, 28, 3);
      ctx.fillRect(-8, 7, 3, 6);
      ctx.fillRect(6, 7, 3, 6);

      // Beveled Security Chopper Body
      const bodyGrad = ctx.createLinearGradient(-14, -9, -14, 8);
      bodyGrad.addColorStop(0, "#3b82f6");
      bodyGrad.addColorStop(0.5, "#1e3a8a");
      bodyGrad.addColorStop(1, "#0f1e4d");
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(-14, -9, 28, 17);
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(-13, -1, 26, 4);

      // Glossy cockpit bubble
      ctx.fillStyle = "#67e8f9";
      ctx.fillRect(4, -7, 10, 9);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(6, -6, 5, 2);

      // Flashing red/blue security strobe with glow halo
      const strobeRed = Math.floor(t * 10) % 2 === 0;
      ctx.fillStyle = strobeRed ? "rgba(255, 36, 66, 0.35)" : "rgba(56, 189, 248, 0.35)";
      ctx.beginPath();
      ctx.arc(-1, -11, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = strobeRed ? "#ff2442" : "#38bdf8";
      ctx.fillRect(-4, -13, 6, 4);

      // Spinning main rotor motion blur
      const rotorW = 28 + (Math.floor(t * 30) % 2) * 16;
      ctx.fillStyle = "rgba(226, 232, 240, 0.8)";
      ctx.fillRect(-rotorW / 2, -16, rotorW, 3);
      ctx.fillStyle = "#475569";
      ctx.fillRect(-2, -15, 4, 6);

      ctx.restore();
    });

    // Bright Orange Nerf-style Foam Darts
    darts.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.fillStyle = "rgba(255, 123, 0, 0.32)";
      ctx.fillRect(-14, -5, 24, 10);
      ctx.fillStyle = "#ff7b00";
      ctx.fillRect(-9, -3, 14, 6);
      ctx.fillStyle = "#ffb84d";
      ctx.fillRect(-9, -3, 14, 2);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(3, -3.5, 6, 7);
      ctx.strokeStyle = "#2b1200";
      ctx.lineWidth = 1;
      ctx.strokeRect(-9, -3, 18, 6);
      ctx.restore();
    });
  }

  function drawComicStar(ctx, cx, cy, spikes, outerR, innerR, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rot + (i * Math.PI) / spikes;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawTimberScaled(ctx, img, cx, bottomY, drawH, flipX, scaleX, scaleY, tilt) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const scale = drawH / img.naturalHeight;
    const drawW = img.naturalWidth * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, bottomY);
    if (tilt) ctx.rotate(tilt);
    ctx.scale((flipX ? -1 : 1) * (scaleX || 1), scaleY || 1);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  function drawPlaidCuff(ctx, x, y, w, h) {
    // Crisp pixel-art red-and-navy plaid flannel rolled sleeve cuff matching Timber's shirt!
    ctx.fillStyle = "#140a05";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#d91e2a";
    ctx.fillRect(x, y, w, h);

    // Navy plaid crossbars
    ctx.fillStyle = "#1a2b56";
    ctx.fillRect(x, y + Math.floor(h * 0.28), w, Math.max(3, Math.floor(h * 0.24)));
    ctx.fillRect(x + Math.floor(w * 0.35), y, Math.max(3, Math.floor(w * 0.3)), h);

    // Dark crimson depth & steel-blue plaid highlight thread
    ctx.fillStyle = "#9e1222";
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillStyle = "#46689e";
    ctx.fillRect(x + Math.floor(w * 0.45), y, 2, h);
    ctx.fillRect(x, y + Math.floor(h * 0.36), w, 2);

    // Rolled cuff rim highlight
    ctx.fillStyle = "#ff5c66";
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
  }

  function drawClimbingGripAccent(ctx, highHandX, highHandY, lowHandX, lowHandY, moving, t) {
    // Crisp Midway/Nintendo gripping paw highlight & ledge grab pressure lines on Timber's active climbing hands!
    ctx.save();
    // Subtle dark ledge grip shadow under high gripping fingers
    ctx.fillStyle = "rgba(12, 8, 22, 0.45)";
    ctx.fillRect(highHandX - 9, highHandY + 4, 18, 4);

    // Animated curled pixel fingertips gripping onto the window sill/brick ledge
    ctx.fillStyle = "#140a05";
    ctx.fillRect(highHandX - 7, highHandY - 3, 14, 7);
    ctx.fillStyle = "#f6be8e";
    ctx.fillRect(highHandX - 5, highHandY - 2, 3, 4);
    ctx.fillRect(highHandX - 1, highHandY - 2, 3, 4);
    ctx.fillRect(highHandX + 3, highHandY - 2, 3, 4);

    // Bracing lower hand grip accent
    ctx.fillStyle = "rgba(255, 244, 190, 0.55)";
    ctx.fillRect(lowHandX - 4, lowHandY - 1, 8, 2);

    // Crisp Nintendo-style pixel grip sparkles & kinetic motion ticks when actively climbing!
    if (moving) {
      const pulse = Math.floor(t * 18) % 2 === 0;
      ctx.fillStyle = pulse ? "#fff7b0" : "#5ef7ff";
      ctx.fillRect(highHandX - 1, highHandY - 11, 2, 6);
      ctx.fillRect(highHandX - 4, highHandY - 9, 8, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(highHandX + 9, highHandY - 5, 3, 2);
      ctx.fillRect(highHandX - 12, highHandY - 5, 3, 2);
    }
    ctx.restore();
  }

  function drawSwingingPunchArm(ctx, shoulderX, shoulderY, targetX, targetY, prog, facing, jolt, hitBurst) {
    // 4-Stage Midway Punch Cycle:
    // 0.00-0.20: Wind-up pullback
    // 0.20-0.52: Explosive forward extension shooting out toward the storefront window
    // 0.52-0.64: Full-extension impact hold + comic fist pop
    // 0.64-1.00: Elastic recoil back into stance
    let ext = 0;
    let fistScale = 1;
    let showSwoosh = false;

    if (prog < 0.20) {
      const w = prog / 0.20;
      ext = -0.28 * Math.sin(w * (Math.PI / 2));
      fistScale = 0.94;
    } else if (prog < 0.52) {
      const s = (prog - 0.20) / 0.32;
      ext = -0.28 + 1.28 * (1 - Math.pow(1 - s, 3));
      fistScale = 1.0 + 0.26 * s;
      showSwoosh = true;
    } else if (prog < 0.64) {
      const h = (prog - 0.52) / 0.12;
      ext = 1.0 + Math.sin(h * Math.PI) * 0.08;
      fistScale = 1.26 - 0.06 * h;
      showSwoosh = true;
    } else {
      const r = (prog - 0.64) / 0.36;
      ext = (1 - r * r) * 1.0;
      fistScale = 1.2 - 0.24 * r;
    }

    // Direction toward target window/chopper (clamped cleanly to facing hemisphere)
    let dx = targetX - shoulderX;
    let dy = targetY - shoulderY;
    if (dx * facing < 18) dx = facing * 48;
    const rawDist = Math.hypot(dx, dy);
    const maxReach = Math.max(52, Math.min(78, rawDist));
    const ang = Math.atan2(dy, dx);
    const curReach = Math.max(14, 20 + ext * (maxReach - 20));

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(ang);

    // Comic punch-swing motion swoosh arcs behind the flying fist!
    if (showSwoosh && ext > 0.22) {
      const swAlpha = Math.max(0.2, 1 - Math.abs(prog - 0.44) * 3.0);
      ctx.save();
      ctx.globalAlpha = swAlpha;
      ctx.strokeStyle = jolt ? "#ffe600" : "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.quadraticCurveTo(curReach * 0.55, -20, curReach - 4, -10);
      ctx.moveTo(8, 15);
      ctx.quadraticCurveTo(curReach * 0.55, 20, curReach - 4, 10);
      ctx.stroke();

      ctx.strokeStyle = jolt ? "#18f0d8" : "#ff4dc4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -20);
      ctx.lineTo(curReach - 12, -16);
      ctx.moveTo(4, 20);
      ctx.lineTo(curReach - 12, 16);
      ctx.stroke();
      ctx.restore();
    }

    // 1) Red-and-navy plaid flannel rolled cuff anchored right on Timber's shoulder
    const cuffX = ext < 0 ? ext * 14 - 5 : -5;
    drawPlaidCuff(ctx, cuffX, -8, 14, 16);

    // 2) Extending muscular tapered furry chimpanzee forearm (curved bicep -> wrist)!
    const armX = cuffX + 12;
    const armLen = Math.max(10, curReach - armX - 5);
    ctx.fillStyle = "#140a05";
    ctx.beginPath();
    ctx.moveTo(armX - 1, -9);
    ctx.lineTo(armX + armLen * 0.55, -10);
    ctx.lineTo(armX + armLen + 2, -7);
    ctx.lineTo(armX + armLen + 2, 7);
    ctx.lineTo(armX + armLen * 0.55, 10);
    ctx.lineTo(armX - 1, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#763c14";
    ctx.beginPath();
    ctx.moveTo(armX, -7);
    ctx.lineTo(armX + armLen * 0.55, -8);
    ctx.lineTo(armX + armLen + 1, -5);
    ctx.lineTo(armX + armLen + 1, 5);
    ctx.lineTo(armX + armLen * 0.55, 8);
    ctx.lineTo(armX, 7);
    ctx.closePath();
    ctx.fill();

    // Warm fur top highlight & deep underside shadow
    ctx.fillStyle = "#9e5822";
    ctx.fillRect(armX + 1, -6, armLen - 1, 3);
    ctx.fillStyle = "#4b240c";
    ctx.fillRect(armX + 1, 3, armLen - 1, 3);

    // Jagged pixel fur tufts sticking off forearm
    ctx.fillStyle = "#763c14";
    ctx.fillRect(armX + Math.floor(armLen * 0.35), -10, 4, 3);
    ctx.fillRect(armX + Math.floor(armLen * 0.62), 7, 4, 3);

    // 3) Giant Clenched Pixel Fist smashing outward!
    ctx.save();
    ctx.translate(armX + armLen + 4, 0);
    ctx.scale(fistScale, fistScale);

    // Impact glow flash behind knuckles on peak smash!
    if (prog >= 0.32 && prog <= 0.66) {
      const fHalo = ctx.createRadialGradient(4, 0, 2, 4, 0, hitBurst ? 24 : 16);
      fHalo.addColorStop(0, "rgba(255, 255, 230, 0.94)");
      fHalo.addColorStop(0.55, jolt ? "rgba(255, 230, 0, 0.58)" : "rgba(255, 77, 196, 0.48)");
      fHalo.addColorStop(1, "rgba(255, 230, 0, 0)");
      ctx.fillStyle = fHalo;
      ctx.beginPath();
      ctx.arc(4, 0, hitBurst ? 24 : 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer black pixel fist outline (chunky rounded-corner arcade silhouette)
    ctx.fillStyle = "#140a05";
    ctx.fillRect(-5, -11, 20, 22);
    ctx.fillRect(-3, -13, 16, 26);
    // Main warm peach-tan clenched chimp fist body
    ctx.fillStyle = "#df9766";
    ctx.fillRect(-3, -10, 16, 20);
    // Top knuckle highlight
    ctx.fillStyle = "#f6be8e";
    ctx.fillRect(-2, -10, 14, 5);
    // Bottom palm shadow
    ctx.fillStyle = "#a65f39";
    ctx.fillRect(-2, 5, 14, 5);

    // 4 distinct clenched pixel knuckle blocks along the striking front edge
    ctx.fillStyle = "#140a05";
    ctx.fillRect(6, -10, 2, 20);
    ctx.fillRect(6, -5, 7, 2);
    ctx.fillRect(6, 0, 7, 2);
    ctx.fillRect(6, 5, 7, 2);
    ctx.fillStyle = "#ffe0bd";
    ctx.fillRect(9, -9, 3, 3);
    ctx.fillRect(9, -3, 3, 2);
    ctx.fillRect(9, 2, 3, 2);

    // Tucked clenched thumb across side of fist
    ctx.fillStyle = "#140a05";
    ctx.fillRect(-3, 6, 12, 7);
    ctx.fillStyle = "#df9766";
    ctx.fillRect(-1, 7, 8, 4);
    ctx.fillStyle = "#f6be8e";
    ctx.fillRect(0, 7, 5, 2);

    // Crackling electric lightning sparks on fist during Jolt Rush!
    if (jolt) {
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13, -10);
      ctx.lineTo(19, -4);
      ctx.lineTo(14, 2);
      ctx.lineTo(20, 9);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawGoofyRoarEffect(ctx, headX, headY, facing, prog, word) {
    const a = Math.max(0, 1 - prog);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.4);

    // Expanding goofy comic soundwave arcs from Timber's mouth
    for (let i = 0; i < 3; i++) {
      const r = 12 + prog * 34 + i * 9;
      ctx.strokeStyle = i % 2 === 0 ? "#ffe600" : "#18f0d8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (facing > 0) {
        ctx.arc(headX + 10, headY, r, -0.55, 0.55);
      } else {
        ctx.arc(headX - 10, headY, r, Math.PI - 0.55, Math.PI + 0.55);
      }
      ctx.stroke();
    }

    // Playful comic shout caption
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#14081c";
    ctx.fillText(word, headX + facing * 34 + 1.5, headY - 14 - prog * 10 + 1.5);
    ctx.fillStyle = "#ffe600";
    ctx.fillText(word, headX + facing * 34, headY - 14 - prog * 10);
    ctx.restore();
  }

  function drawSnackEffect(ctx, headX, headY, prog, kind) {
    const a = Math.max(0, 1 - prog);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.3);
    const label = kind === "jolt" ? "GULP! FIZZ!" : "CRUNCH! YUM!";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#14081c";
    ctx.fillText(label, headX + 1.5, headY - 22 - prog * 16 + 1.5);
    ctx.fillStyle = kind === "jolt" ? "#5ef7ff" : "#ffd24c";
    ctx.fillText(label, headX, headY - 22 - prog * 16);

    // Tiny flying snack crumbs or 1994 soda fizz bubbles
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI * 0.85 + i * 0.42;
      const dist = 10 + prog * 26;
      const sx = headX + Math.cos(ang) * dist;
      const sy = headY - 6 + Math.sin(ang) * dist;
      ctx.fillStyle = kind === "jolt" ? (i % 2 === 0 ? "#ffe600" : "#5ef7ff") : (i % 2 === 0 ? "#e68e2e" : "#ffffff");
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
    ctx.restore();
  }

  function drawPlayer(ctx, api, t) {
    if (player.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0) return;

    const jolt = player.joltTimer > 0;

    // 1) Crisp Nintendo/Midway 2-Frame Climbing & Stomp Squash/Stretch Animation!
    const climbFrame = Math.floor(player.climbPhase / 1.75) % 2; // 0 or 1 alternating grab!
    const climbDir = climbFrame === 0 ? -1 : 1;
    const climbShimmyX = player.climbing
      ? (player.moving ? climbDir * 4.5 + Math.sin(player.climbPhase) * 2.2 : Math.sin(t * 3.4) * 1.2)
      : 0;
    const climbBobY = player.climbing
      ? (player.moving ? (climbFrame === 0 ? 4.5 : 1.0) : Math.sin(t * 4) * 1.4)
      : (player.moving ? Math.abs(Math.sin(player.climbPhase)) * 5.0 : Math.sin(t * 4.2) * 1.2);
    const climbTilt = player.climbing
      ? (player.moving ? climbDir * 0.085 : Math.sin(t * 3) * 0.025)
      : (player.moving ? Math.sin(player.climbPhase) * 0.065 : Math.sin(t * 2.8) * 0.015);

    // Distinct 2-frame squash & stretch while climbing or stomping
    let bodyScaleX = 1;
    let bodyScaleY = 1;
    if (player.climbing) {
      if (player.moving) {
        bodyScaleX = climbFrame === 0 ? 0.94 : 1.06;
        bodyScaleY = climbFrame === 0 ? 1.06 : 0.94;
      } else {
        bodyScaleX = 1 + Math.sin(t * 4) * 0.025;
        bodyScaleY = 1 - Math.sin(t * 4) * 0.025;
      }
    } else if (player.moving) {
      const stepPop = Math.sin(player.climbPhase * 2);
      bodyScaleX = 1 - stepPop * 0.045;
      bodyScaleY = 1 + stepPop * 0.045;
    }

    // 2) Real Swinging Punch Lunge + Torso Twist (Wind-up -> Extension -> Recoil!)
    let punchLungeX = 0;
    let punchTilt = 0;
    let punchScale = 1;
    let punchProg = 0;
    const isPunching = player.punchTimer > 0;
    if (isPunching) {
      punchProg = Math.max(0, Math.min(1, 1 - player.punchTimer / player.punchDur));
      if (punchProg < 0.20) {
        // Quick explosive wind-up pullback
        const w = punchProg / 0.20;
        punchLungeX = -player.facing * 8 * w;
        punchTilt = -player.facing * 0.16 * w;
        punchScale = 1 + 0.03 * w;
        bodyScaleX *= 1 - 0.05 * w;
        bodyScaleY *= 1 + 0.04 * w;
      } else if (punchProg < 0.64) {
        // Full punch forward thrust & impact squash
        const impactPhase = Math.sin(((punchProg - 0.20) / 0.44) * Math.PI);
        punchLungeX = player.facing * 14 * (0.45 + 0.55 * impactPhase);
        punchTilt = player.facing * 0.2 * (0.45 + 0.55 * impactPhase);
        punchScale = 1 + 0.07 * impactPhase;
        bodyScaleX *= 1 + 0.07 * impactPhase;
        bodyScaleY *= 1 - 0.05 * impactPhase;
      } else {
        // Elastic recoil back to stance
        const rec = 1 - (punchProg - 0.64) / 0.36;
        punchLungeX = player.facing * 6 * rec;
        punchTilt = player.facing * 0.09 * rec;
        punchScale = 1 + 0.02 * rec;
      }
    }

    // Goofy roar/wave comedic bounce when scaring mall shoppers
    let roarBounce = 0;
    if (player.roarTimer > 0) {
      const rp = 1 - player.roarTimer / 0.48;
      roarBounce = Math.sin(rp * Math.PI) * 5;
      bodyScaleX *= 1 + Math.sin(rp * Math.PI) * 0.06;
      bodyScaleY *= 1 + Math.sin(rp * Math.PI) * 0.06;
    }

    const drawX = player.x + climbShimmyX + punchLungeX;
    const drawBottomY = player.y + 6 - climbBobY - roarBounce;
    const totalTilt = climbTilt + punchTilt;

    // 3) Crackling Electric Jolt Cola Power-Up Aura!
    if (jolt) {
      const auraR = 56 + Math.sin(t * 26) * 6;
      const aura = ctx.createRadialGradient(drawX, drawBottomY - 48, 12, drawX, drawBottomY - 48, auraR);
      aura.addColorStop(0, "rgba(255, 245, 140, 0.72)");
      aura.addColorStop(0.45, "rgba(255, 210, 40, 0.36)");
      aura.addColorStop(0.75, "rgba(24, 240, 216, 0.24)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(drawX, drawBottomY - 48, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Multi-segment jagged neon lightning bolts arcing around giant Timber
      for (let b = 0; b < 5; b++) {
        const baseA = t * 11 + b * 1.25;
        let lx = drawX + Math.cos(baseA) * 30;
        let ly = drawBottomY - 48 + Math.sin(baseA) * 38;
        ctx.strokeStyle = b % 2 === 0 ? "#ffe600" : "#5ef7ff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        for (let seg = 0; seg < 3; seg++) {
          lx += (Math.random() - 0.5) * 18 + Math.cos(baseA) * 6;
          ly += (Math.random() - 0.5) * 18 + Math.sin(baseA) * 6;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
    }

    // Ground or wall shadow
    if (!player.climbing) {
      const shGrad = ctx.createRadialGradient(drawX, FLOOR_Y + 4, 6, drawX, FLOOR_Y + 4, 38);
      shGrad.addColorStop(0, "rgba(0,0,0,0.56)");
      shGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(drawX, FLOOR_Y + 4, 38, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(drawX + 4, drawBottomY - 42, 30, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4) Giant 32-bit Muscular Timber Body (~96px tall with Nintendo 2-frame climbing flip & squash/stretch!)
    // Note: timber_rampage.png naturally faces LEFT with its left paw reaching HIGH up!
    // When climbing up/down walls, alternating flipX on climbFrame makes his real left & right paws
    // alternate gripping higher & higher up the storefront ledges!
    const rampSprite =
      api.imgs.timberRampage && api.imgs.timberRampage.complete && api.imgs.timberRampage.naturalWidth
        ? api.imgs.timberRampage
        : api.imgs.timber;
    const drawH = 96 * punchScale;
    let flipX;
    if (player.climbing && !isPunching) {
      flipX = climbFrame === 1;
    } else {
      flipX = rampSprite === api.imgs.timberRampage ? player.facing > 0 : player.facing < 0;
    }
    drawTimberScaled(ctx, rampSprite, drawX, drawBottomY, drawH, flipX, bodyScaleX, bodyScaleY, totalTilt);

    // 5) Gripping Ledge Paw Accents & Sparkles during 2-frame wall climbing
    if (player.climbing && !isPunching) {
      const highSide = flipX ? 1 : -1;
      const highHandX = drawX + highSide * 29;
      const highHandY = drawBottomY - 87;
      const lowHandX = drawX - highSide * 26;
      const lowHandY = drawBottomY - 56;
      drawClimbingGripAccent(ctx, highHandX, highHandY, lowHandX, lowHandY, player.moving, t);
    }

    // 6) Real Swinging Punch Arm (extending furry forearm + red-and-navy plaid flannel cuff + giant pixel fist!)
    if (isPunching) {
      const shoulderOffsetY = player.punchArm > 0 ? -60 : -54;
      const shoulderX = drawX + player.facing * 12;
      const shoulderY = drawBottomY + shoulderOffsetY;
      drawSwingingPunchArm(
        ctx,
        shoulderX,
        shoulderY,
        player.punchTargetX,
        player.punchTargetY,
        punchProg,
        player.facing,
        jolt,
        player.punchHit
      );
    }

    // 7) Goofy Roar/Wave effect when scaring mall shoppers (+100 SCARED!)
    if (player.roarTimer > 0) {
      const rp = 1 - player.roarTimer / 0.48;
      drawGoofyRoarEffect(ctx, drawX, drawBottomY - 76, player.facing, rp, player.roarWord);
    }

    // 8) Happy Pretzel / 1994 Soda Can snack effect!
    if (player.snackTimer > 0) {
      const sp = 1 - player.snackTimer / 0.46;
      drawSnackEffect(ctx, drawX, drawBottomY - 78, sp, player.snackKind);
    }

    // 9) Radial Neon Comic Impact Star & Shockwaves!
    smashWaves.forEach((sw) => {
      const ratio = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);

      // Outer neon shockwave ring
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();

      // Inner bright shockwave ring
      ctx.strokeStyle = sw.innerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Jagged multi-point radial comic impact star!
      const starOuter = (sw.hitBurst ? 30 : 21) * (0.65 + (1 - ratio) * 0.55);
      const starInner = starOuter * 0.45;
      drawComicStar(ctx, sw.x, sw.y, 9, starOuter, starInner, sw.rot);
      ctx.fillStyle = sw.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#180a1f";
      ctx.stroke();

      drawComicStar(ctx, sw.x, sw.y, 9, starOuter * 0.64, starInner * 0.58, sw.rot + 0.18);
      ctx.fillStyle = "#fff7b0";
      ctx.fill();

      // Bold comic impact caption ("SMASH!" / "CRUNCH!" / "BAM!")
      if (ratio > 0.2) {
        ctx.font = "bold 12px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#14081c";
        ctx.fillText(sw.word, sw.x + 1.5, sw.y - starOuter * 0.62 + 1.5);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(sw.word, sw.x, sw.y - starOuter * 0.62);
      }

      ctx.restore();
    });
  }

  function drawHud(ctx, api, running) {
    // Crisp 32-bit Neo Geo top HUD bar
    const hudGrad = ctx.createLinearGradient(0, 0, 0, 40);
    hudGrad.addColorStop(0, "rgba(20, 14, 44, 0.94)");
    hudGrad.addColorStop(1, "rgba(10, 8, 26, 0.92)");
    ctx.fillStyle = hudGrad;
    ctx.fillRect(0, 0, api.W, 40);

    ctx.fillStyle = "#ff4dc4";
    ctx.fillRect(0, 38, api.W, 2);
    ctx.fillStyle = "rgba(24, 240, 216, 0.55)";
    ctx.fillRect(0, 36, api.W, 2);

    // Caffeine / Stamina Health Bar
    ctx.textAlign = "left";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillStyle = "#080412";
    ctx.fillText("JOLT HP", 15, 24);
    ctx.fillStyle = "#ffe600";
    ctx.fillText("JOLT HP", 14, 23);

    const barX = 76;
    const barY = 12;
    const barW = 152;
    const barH = 15;
    ctx.fillStyle = "#161830";
    ctx.fillRect(barX, barY, barW, barH);
    const fillW = Math.max(0, (barW - 4) * (player.health / 100));
    const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    if (player.joltTimer > 0) {
      hpGrad.addColorStop(0, "#ffe600");
      hpGrad.addColorStop(1, "#18f0d8");
    } else if (player.health > 40) {
      hpGrad.addColorStop(0, "#18e0c8");
      hpGrad.addColorStop(1, "#4ef2b8");
    } else {
      hpGrad.addColorStop(0, "#ff2442");
      hpGrad.addColorStop(1, "#ff8c42");
    }
    ctx.fillStyle = hpGrad;
    ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(barX + 2, barY + 2, fillW, 3);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // Standing storefronts counter
    const standing = buildings.filter((b) => b.state !== "rubble").length;
    ctx.textAlign = "center";
    ctx.font = "bold 13px Consolas, monospace";
    const statusTxt =
      player.joltTimer > 0
        ? `JOLT RUSH! ${Math.ceil(player.joltTimer)}s  |  STORES LEFT: ${standing}`
        : `FOOD COURT RAMPAGE  |  STORES LEFT: ${standing}`;
    ctx.fillStyle = "#080412";
    ctx.fillText(statusTxt, api.W / 2 + 25.5, 24.5);
    ctx.fillStyle = player.joltTimer > 0 ? "#ffe600" : "#5ef7e4";
    ctx.fillText(statusTxt, api.W / 2 + 24, 23);

    ctx.textAlign = "right";
    ctx.font = "bold 13px Consolas, monospace";
    ctx.fillStyle = "#080412";
    ctx.fillText(`WAVE ${api.getWave()}`, api.W - 12.5, 24.5);
    ctx.fillStyle = "#ffd24c";
    ctx.fillText(`WAVE ${api.getWave()}`, api.W - 14, 23);

    if (running && waveBannerTimer > 0) {
      const bx = api.W / 2 - 200;
      const by = 192;
      const bw = 400;
      const bh = 46;
      ctx.fillStyle = "rgba(14, 10, 32, 0.9)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.strokeStyle = "#ff4dc4";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      ctx.font = "bold 15px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#080412";
      ctx.fillText(`WAVE ${api.getWave()} - DEMOLISH ALL 3 STOREFRONTS!`, api.W / 2 + 1.5, by + 29.5);
      ctx.fillStyle = "#ffe600";
      ctx.fillText(`WAVE ${api.getWave()} - DEMOLISH ALL 3 STOREFRONTS!`, api.W / 2, by + 28);
    }
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    drawMallBackdrop(ctx, api, t);
    drawBuildings(ctx, api, t);
    drawPatrons(ctx, api);
    drawDebrisAndDust(ctx);
    drawPlayer(ctx, api, t);
    drawChoppersAndDarts(ctx, t);
    drawHud(ctx, api, running);
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      doPunch(api);
    }
  }

  function onPointerDown(x, y, api) {
    const targetY = Math.max(BUILDING_TOP_BASE + 40, Math.min(FLOOR_Y, y + 36));
    const targetX = Math.max(36, Math.min(api.W - 36, x));
    if (x < player.x - 6) player.facing = -1;
    else if (x > player.x + 6) player.facing = 1;

    if (Math.hypot(targetX - player.x, targetY - player.y) < 72) {
      doPunch(api);
    } else {
      player.tapX = targetX;
      player.tapY = targetY;
      player.tapPunchOnArrive = true;
    }
  }

  return {
    hint: "Desktop: Arrows climb/walk + Space punch | Mobile/Tablet: Tap windows to climb & smash, or use D-Pad + ACTION!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
