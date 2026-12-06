// CABINET #07: FOOD COURT RAMPAGE - JOLT COLA EDITION (16-Bit Rampage Tribute)
// Climb & smash 3 multi-story 1994 Sunrise Plaza Food Court storefronts (PRETZEL KING,
// ORANGE SPLASH, CORN DOG HUT), grab Jolt Cola cans & Giant Soft Pretzels,
// and swat Mall Security toy helicopters firing foam darts!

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

  const STORE_DEFS = [
    {
      name: "PRETZEL KING",
      x: 56,
      wall1: "#d99b43",
      wall2: "#9e6219",
      trim: "#ffd24c",
      awning1: "#d62839",
      awning2: "#fff2cc",
      signBg: "#5c1118",
      signFg: "#ffd24c",
      badge: "pretzel",
    },
    {
      name: "ORANGE SPLASH",
      x: 286,
      wall1: "#f58529",
      wall2: "#c25010",
      trim: "#18e0c8",
      awning1: "#18bfa8",
      awning2: "#ffffff",
      signBg: "#0b4f4a",
      signFg: "#ffe066",
      badge: "orange",
    },
    {
      name: "CORN DOG HUT",
      x: 516,
      wall1: "#e6b830",
      wall2: "#b07d12",
      trim: "#ff3b5c",
      awning1: "#c91c30",
      awning2: "#ffd24c",
      signBg: "#4a1219",
      signFg: "#fff099",
      badge: "corndog",
    },
  ];

  let player = {
    x: 380,
    y: FLOOR_Y,
    facing: 1,
    climbing: false,
    punchTimer: 0,
    punchCooldown: 0,
    joltTimer: 0,
    invulnTimer: 0,
    health: 100,
    climbPhase: 0,
    tapX: null,
    tapY: null,
    tapPunchOnArrive: false,
  };

  let buildings = [];
  let choppers = [];
  let darts = [];
  let patrons = [];
  let smashWaves = [];
  let chopperSpawnTimer = 2.0;
  let waveBannerTimer = 0;

  function buildStorefronts(wave) {
    buildings = STORE_DEFS.map((def, idx) => {
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const itemRoll = Math.random();
          let item = null;
          if (itemRoll < 0.22) item = "jolt";
          else if (itemRoll < 0.48) item = "pretzel";
          else if (itemRoll < 0.62) item = "vhs";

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
      };
    });
  }

  function spawnPatrons() {
    patrons = [];
    const kinds = ["teen", "dad", "grunge"];
    for (let i = 0; i < 6; i++) {
      patrons.push({
        x: 60 + Math.random() * 640,
        vx: (Math.random() < 0.5 ? -1 : 1) * (42 + Math.random() * 48),
        kind: kinds[i % kinds.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function init(api) {
    player = {
      x: 380,
      y: FLOOR_Y,
      facing: 1,
      climbing: false,
      punchTimer: 0,
      punchCooldown: 0,
      joltTimer: 0,
      invulnTimer: 0,
      health: 100,
      climbPhase: 0,
      tapX: null,
      tapY: null,
      tapPunchOnArrive: false,
    };
    choppers = [];
    darts = [];
    smashWaves = [];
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
    if (cell.item === "jolt") {
      player.joltTimer = 7.5;
      player.health = Math.min(100, player.health + 20);
      api.addScore(150);
      api.sfx.bonus();
      api.spawnParticles(rx, ry, "#ffe600", 16);
      api.addPopup(rx, ry - 14, "JOLT RUSH! +150", "#ffe600");
    } else if (cell.item === "pretzel") {
      player.health = Math.min(100, player.health + 24);
      api.addScore(120);
      api.sfx.bonus();
      api.spawnParticles(rx, ry, "#ffb84d", 12);
      api.addPopup(rx, ry - 14, "+120 PRETZEL +HP!", "#ffd24c");
    } else if (cell.item === "vhs") {
      api.addScore(100);
      api.sfx.bonus();
      api.spawnParticles(rx, ry, "#18e0c8", 12);
      api.addPopup(rx, ry - 14, "+100 BONUS VHS!", "#18e0c8");
    }
  }

  function checkBuildingCollapse(b, api) {
    if (b.state !== "standing") return;
    const smashed = b.cells.filter((c) => c.smashed).length;
    if (smashed >= 9) {
      b.state = "collapsing";
      b.collapseShake = 0.9;
      api.addScore(500);
      api.sfx.wave();
      api.triggerFlash(0.32);
      api.addPopup(b.x + b.w / 2, b.y + 80, `${b.def.name} DEMOLISHED! +500`, "#ffd24c");
      api.spawnParticles(b.x + b.w / 2, b.y + 130, b.def.wall1, 24);
      api.spawnParticles(b.x + b.w / 2, b.y + 160, "#ffd24c", 16);
    }
  }

  function doPunch(api) {
    if (player.punchCooldown > 0) return;
    const joltBoost = player.joltTimer > 0;
    player.punchCooldown = joltBoost ? 0.16 : 0.25;
    player.punchTimer = 0.18;

    const fistX = player.x + player.facing * 26;
    const fistY = player.y - 44;
    smashWaves.push({ x: fistX, y: fistY, r: 10, maxR: joltBoost ? 46 : 36, life: 0.2, color: joltBoost ? "#ffe600" : "#ffd24c" });
    api.sfx.hit();

    // 1. Check if swatting a Mall Security toy helicopter
    let swattedChopper = false;
    for (let i = choppers.length - 1; i >= 0; i--) {
      const ch = choppers[i];
      if (Math.hypot(ch.x - player.x, ch.y - (player.y - 46)) < 74) {
        api.addScore(200);
        api.sfx.bonus();
        api.spawnParticles(ch.x, ch.y, "#ff4d6d", 16);
        api.spawnParticles(ch.x, ch.y, "#ffd24c", 10);
        api.addPopup(ch.x, ch.y - 16, "+200 CHOPPER SWATTED!", "#18e0c8");
        choppers.splice(i, 1);
        swattedChopper = true;
      }
    }

    // 2. Find closest reachable building cell to punch or grab item from
    let bestB = null;
    let bestCell = null;
    let bestDist = 76;
    const reachX = player.x + player.facing * 12;
    const reachY = player.y - 44;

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

      if (bestCell.smashed) {
        collectItem(bestCell, cx, cy, api);
      } else {
        bestCell.hp -= joltBoost ? 2 : 1;
        bestCell.hitFlash = 0.14;
        if (bestCell.hp <= 0) {
          bestCell.smashed = true;
          api.addScore(90);
          api.spawnParticles(cx, cy, "#bfefff", 10);
          api.spawnParticles(cx, cy, bestB.def.wall1, 8);
          if (bestCell.item && !bestCell.itemTaken) {
            // Auto-collect if Jolt Rush is active, otherwise reveal inside window (or grab on next touch/punch)
            if (joltBoost) collectItem(bestCell, cx, cy, api);
          }
          checkBuildingCollapse(bestB, api);
        } else {
          api.addScore(40);
          api.spawnParticles(cx, cy, "#ffffff", 6);
        }
      }
    } else if (!swattedChopper) {
      api.sfx.step();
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
    api.spawnParticles(player.x, player.y - 44, "#ff9f1c", 12);
    api.addPopup(player.x, player.y - 78, "FOAM DART! -22 HP", "#ff4d6d");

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
    if (player.punchTimer > 0) player.punchTimer -= dt;
    if (player.punchCooldown > 0) player.punchCooldown -= dt;
    if (player.joltTimer > 0) player.joltTimer -= dt;
    if (player.invulnTimer > 0) player.invulnTimer -= dt;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;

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
      // Gravity drops Timber smoothly down to the food court floor if not on a standing building
      if (nextY < FLOOR_Y) {
        nextY = Math.min(FLOOR_Y, player.y + 340 * dt);
      } else {
        nextY = FLOOR_Y;
      }
      player.climbing = false;
    }

    if (Math.abs(nextX - player.x) > 0.3 || Math.abs(nextY - player.y) > 0.3) {
      player.climbPhase += dt * (player.joltTimer > 0 ? 18 : 11);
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
          if (Math.hypot(cx - player.x, cy - (player.y - 42)) < 42) {
            collectItem(cell, cx, cy, api);
          }
        }
      }
    }

    // Update Collapsing Storefronts
    buildings.forEach((b) => {
      if (b.state === "collapsing") {
        b.collapseY += 155 * dt;
        if (Math.random() < 0.45) {
          api.spawnParticles(b.x + Math.random() * b.w, FLOOR_Y - 12, b.def.wall1, 3);
        }
        if (b.collapseY >= BLDG_H - 22) {
          b.collapseY = BLDG_H - 22;
          b.state = "rubble";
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

    // Update Panicking Food Court Patrons
    patrons.forEach((p) => {
      p.x += p.vx * dt;
      p.phase += dt * 12;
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

      // Patrol bounce within screen
      if (ch.x < 36 && ch.vx < 0) ch.vx = Math.abs(ch.vx);
      if (ch.x > api.W - 36 && ch.vx > 0) ch.vx = -Math.abs(ch.vx);

      // Telegraph & Fire Foam Dart
      ch.fireTimer -= dt;
      if (ch.fireTimer <= 0.45 && ch.aimTimer <= 0) {
        ch.aimTimer = 0.45;
      }
      if (ch.aimTimer > 0) ch.aimTimer -= dt;
      if (ch.fireTimer <= 0) {
        ch.fireTimer = Math.max(1.4, 2.9 - api.getWave() * 0.18 + Math.random() * 0.8);
        const angle = Math.atan2((player.y - 44) - ch.y, player.x - ch.x);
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
      if (Math.hypot(d.x - player.x, d.y - (player.y - 44)) < 28) {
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
    // 1994 Sunset Mall Atrium Glass Skylight
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#1d1445");
    sky.addColorStop(0.45, "#42206b");
    sky.addColorStop(0.85, "#783164");
    sky.addColorStop(1, "#331c3d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, api.W, FLOOR_Y);

    // Skylight steel arches & sunlit glass panes
    ctx.strokeStyle = "rgba(255, 210, 76, 0.22)";
    ctx.lineWidth = 3;
    for (let x = 0; x <= api.W; x += 95) {
      ctx.beginPath();
      ctx.moveTo(x, 38);
      ctx.lineTo(x, FLOOR_Y);
      ctx.stroke();
    }
    for (let y = 62; y < 220; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(api.W, y);
      ctx.stroke();
    }

    // Hanging 90s Mall Geometric Banners
    const bannerColors = ["#18e0c8", "#ff4dc4", "#ffd24c"];
    for (let i = 0; i < 5; i++) {
      const bx = 95 + i * 145;
      ctx.fillStyle = bannerColors[i % bannerColors.length];
      ctx.beginPath();
      ctx.moveTo(bx - 16, 40);
      ctx.lineTo(bx + 16, 40);
      ctx.lineTo(bx, 76);
      ctx.closePath();
      ctx.fill();
    }

    // Potted Indoor Mall Palms in gaps
    [22, 265, 495, 738].forEach((px) => {
      ctx.fillStyle = "#8a4b2a";
      ctx.fillRect(px - 10, FLOOR_Y - 22, 20, 22);
      ctx.fillStyle = "#2b7a3d";
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.ellipse(px + a * 7, FLOOR_Y - 30 - Math.abs(a) * 2, 12, 5, a * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Checkered 1994 Terrazzo Food Court Floor
    const tileW = 28;
    const tileH = 14;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < Math.ceil(api.W / tileW); c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#e6dec8" : "#2d6b66";
        ctx.fillRect(c * tileW, FLOOR_Y + r * tileH, tileW, tileH);
      }
    }
    // Brass Mall Floor Trim
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, FLOOR_Y - 3, api.W, 4);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, FLOOR_Y + 1, api.W, 3);

    // Subtle neon pulse on atrium rim
    ctx.fillStyle = Math.floor(t * 4) % 2 === 0 ? "#18e0c8" : "#ff4dc4";
    ctx.fillRect(0, 38, api.W, 2);
  }

  function drawItemIcon(ctx, api, item, cx, cy, t) {
    const bob = Math.sin(t * 9 + cx) * 2.5;
    if (item === "jolt") {
      // Electric Yellow/Red Jolt Cola Can!
      ctx.fillStyle = "rgba(255, 230, 0, 0.35)";
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e6192e";
      ctx.fillRect(cx - 8, cy - 12 + bob, 16, 22);
      ctx.fillStyle = "#d9e2ec";
      ctx.fillRect(cx - 8, cy - 14 + bob, 16, 3);
      ctx.fillRect(cx - 8, cy + 9 + bob, 16, 3);
      // Yellow lightning bolt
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
      // Giant Golden Soft Pretzel
      ctx.strokeStyle = "#d9822b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 2 + bob, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#f7b552";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + 3 + bob, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      // Salt crystals
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 8, cy - 5 + bob, 2, 2);
      ctx.fillRect(cx + 4, cy - 4 + bob, 2, 2);
      ctx.fillRect(cx - 1, cy + 6 + bob, 2, 2);
    } else if (item === "vhs") {
      api.drawSprite(api.imgs.vhsFresh, cx, cy + 11 + bob, 22);
    }
  }

  function drawBuildings(ctx, api, t) {
    buildings.forEach((b) => {
      if (b.state === "rubble") {
        // Smoking pile of demolished storefront rubble
        ctx.fillStyle = "#3b3533";
        ctx.beginPath();
        ctx.moveTo(b.x - 4, FLOOR_Y);
        ctx.lineTo(b.x + 28, FLOOR_Y - 26);
        ctx.lineTo(b.x + 76, FLOOR_Y - 18);
        ctx.lineTo(b.x + 122, FLOOR_Y - 30);
        ctx.lineTo(b.x + b.w + 4, FLOOR_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = b.def.wall2;
        ctx.fillRect(b.x + 30, FLOOR_Y - 14, 24, 10);
        ctx.fillRect(b.x + 106, FLOOR_Y - 18, 28, 12);
        ctx.fillStyle = b.def.trim;
        ctx.font = "bold 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("DEMOLISHED!", b.x + b.w / 2, FLOOR_Y - 36);
        return;
      }

      const shakeX = b.state === "collapsing" ? (Math.random() - 0.5) * 8 : 0;
      const topY = b.y + b.collapseY;
      const drawH = FLOOR_Y - topY;
      if (drawH <= 4) return;

      ctx.save();
      ctx.beginPath();
      ctx.rect(b.x - 16, 40, b.w + 32, FLOOR_Y - 40);
      ctx.clip();
      ctx.translate(shakeX, 0);

      // Building facade shadow & gradient wall
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(b.x + 6, topY + 6, b.w, drawH);

      const wallGrad = ctx.createLinearGradient(b.x, topY, b.x + b.w, topY);
      wallGrad.addColorStop(0, b.def.wall1);
      wallGrad.addColorStop(0.75, b.def.wall2);
      wallGrad.addColorStop(1, "#4a2a14");
      ctx.fillStyle = wallGrad;
      ctx.fillRect(b.x, topY, b.w, drawH);

      // Horizontal floor divider trim
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      for (let r = 1; r < ROWS; r++) {
        ctx.fillRect(b.x + 4, topY + 34 + r * CELL_H - 3, b.w - 8, 4);
      }

      // Striped Retro Awning under roof sign
      const stripeW = 16;
      for (let sx = 0; sx < b.w; sx += stripeW) {
        ctx.fillStyle = (sx / stripeW) % 2 === 0 ? b.def.awning1 : b.def.awning2;
        ctx.fillRect(b.x + sx, topY + 18, Math.min(stripeW, b.w - sx), 12);
      }

      // Roof Storefront Marquee Sign
      ctx.fillStyle = b.def.signBg;
      ctx.fillRect(b.x - 4, topY - 12, b.w + 8, 30);
      ctx.strokeStyle = b.def.trim;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(b.x - 4, topY - 12, b.w + 8, 30);
      ctx.fillStyle = b.def.signFg;
      ctx.font = "bold 13px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(b.def.name, b.x + b.w / 2, topY + 8);

      // Storefront structural outline
      ctx.strokeStyle = "#1b1424";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, topY + 18, b.w, drawH - 18);

      // Draw all 12 Window Cells
      b.cells.forEach((cell) => {
        const rect = getCellRect(b, cell);
        if (cell.smashed) {
          // Dark smashed interior cavity
          ctx.fillStyle = "#120f1c";
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          // Jagged shattered edges
          ctx.fillStyle = b.def.wall2;
          ctx.fillRect(rect.x, rect.y, 7, 5);
          ctx.fillRect(rect.x + rect.w - 8, rect.y + rect.h - 6, 8, 6);
          ctx.strokeStyle = "#2b213b";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

          if (cell.item && !cell.itemTaken) {
            drawItemIcon(ctx, api, cell.item, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, t);
          }
        } else {
          // Intact / Cracked Mall Window
          const wGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
          if (cell.hitFlash > 0) {
            wGrad.addColorStop(0, "#ffffff");
            wGrad.addColorStop(1, "#fff1a8");
          } else if (cell.maxHp > 1 && cell.hp === 2) {
            // Reinforced teal-steel window
            wGrad.addColorStop(0, "#8ff7ff");
            wGrad.addColorStop(1, "#21749c");
          } else {
            wGrad.addColorStop(0, "#a8e6ff");
            wGrad.addColorStop(1, "#358bc4");
          }
          ctx.fillStyle = wGrad;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

          // Subtle hint silhouette of Jolt/Pretzel behind window glass
          if (cell.item === "jolt") {
            ctx.fillStyle = "rgba(255, 230, 0, 0.28)";
            ctx.fillRect(rect.x + rect.w / 2 - 5, rect.y + rect.h / 2 - 7, 10, 14);
          }

          // Glass diagonal glare
          ctx.fillStyle = "rgba(255,255,255,0.4)";
          ctx.fillRect(rect.x + 5, rect.y + 5, 12, 4);
          ctx.fillRect(rect.x + 5, rect.y + 11, 7, 3);

          // Cracks if 2-HP window took 1 hit
          if (cell.maxHp > 1 && cell.hp === 1) {
            ctx.strokeStyle = "#172030";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(rect.x + 6, rect.y + 4);
            ctx.lineTo(rect.x + rect.w * 0.5, rect.y + rect.h * 0.55);
            ctx.lineTo(rect.x + rect.w - 6, rect.y + rect.h - 4);
            ctx.stroke();
          }

          ctx.strokeStyle = cell.maxHp > 1 ? "#ffd24c" : "#1c2436";
          ctx.lineWidth = 2;
          ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        }
      });

      // Damage bar under building on floor
      const smashedCount = b.cells.filter((c) => c.smashed).length;
      const pct = Math.max(0, 1 - smashedCount / 9);
      ctx.fillStyle = "#141624";
      ctx.fillRect(b.x + 14, FLOOR_Y - 10, b.w - 28, 7);
      ctx.fillStyle = pct > 0.45 ? "#18e0c8" : "#ff4d6d";
      ctx.fillRect(b.x + 15, FLOOR_Y - 9, (b.w - 30) * pct, 5);

      ctx.restore();
    });
  }

  function drawPatrons(ctx, api) {
    patrons.forEach((p) => {
      const hop = Math.abs(Math.sin(p.phase)) * 4;
      api.drawSprite(api.imgs[p.kind], p.x, FLOOR_Y + 6 - hop, 36, p.vx < 0);
    });
  }

  function drawChoppersAndDarts(ctx, t) {
    // Mall Security Toy Helicopters
    choppers.forEach((ch) => {
      const dir = ch.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(ch.x, ch.y);

      // Aiming telegraph dot before firing foam dart
      if (ch.aimTimer > 0 && Math.floor(t * 20) % 2 === 0) {
        ctx.strokeStyle = "rgba(255, 136, 0, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo((player.x - ch.x) * 0.3, (player.y - 44 - ch.y) * 0.3);
        ctx.stroke();
      }

      ctx.scale(dir, 1);

      // Tail boom & tail rotor
      ctx.fillStyle = "#334155";
      ctx.fillRect(-30, -3, 20, 6);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-32, -9 + (Math.floor(t * 24) % 2) * 4, 4, 12);

      // Skids
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(-14, 12, 28, 3);
      ctx.fillRect(-8, 7, 3, 6);
      ctx.fillRect(6, 7, 3, 6);

      // Security Chopper Body
      ctx.fillStyle = "#1e3a8a";
      ctx.fillRect(-14, -9, 28, 17);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-12, -2, 24, 5);
      // Cockpit bubble
      ctx.fillStyle = "#67e8f9";
      ctx.fillRect(4, -7, 10, 9);
      // Flashing red/blue security dome light
      ctx.fillStyle = Math.floor(t * 10) % 2 === 0 ? "#ff2442" : "#38bdf8";
      ctx.fillRect(-4, -13, 6, 4);

      // Spinning main rotor blur
      const rotorW = 24 + (Math.floor(t * 30) % 2) * 14;
      ctx.fillStyle = "#cbd5e1";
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
      ctx.fillStyle = "#ff7b00";
      ctx.fillRect(-9, -3, 14, 6);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(3, -3.5, 6, 7);
      ctx.strokeStyle = "#2b1200";
      ctx.lineWidth = 1;
      ctx.strokeRect(-9, -3, 18, 6);
      ctx.restore();
    });
  }

  function drawPlayer(ctx, api, t) {
    if (player.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0) return;

    const jolt = player.joltTimer > 0;
    const bob = Math.sin(player.climbPhase) * (player.climbing ? 3.5 : 2.5);
    const tilt = player.punchTimer > 0 ? player.facing * 0.14 : Math.sin(player.climbPhase) * 0.05;

    // Electric Jolt Cola Caffeinated Aura
    if (jolt) {
      const auraR = 46 + Math.sin(t * 24) * 5;
      const g = ctx.createRadialGradient(player.x, player.y - 44, 10, player.x, player.y - 44, auraR);
      g.addColorStop(0, "rgba(255, 230, 0, 0.55)");
      g.addColorStop(0.6, "rgba(24, 224, 200, 0.25)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(player.x, player.y - 44, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Crackling 16-bit lightning sparks
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 2;
      for (let s = 0; s < 3; s++) {
        const a = t * 14 + s * 2.1;
        const sx = player.x + Math.cos(a) * 32;
        const sy = player.y - 44 + Math.sin(a) * 36;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (Math.random() - 0.5) * 14, sy + (Math.random() - 0.5) * 14);
        ctx.stroke();
      }
    }

    // Ground shadow if on floor
    if (!player.climbing) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(player.x, FLOOR_Y + 4, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Giant 90s Mall-Monster Timber (oversized 92px!)
    api.drawSprite(api.imgs.timber, player.x, player.y + 4 + bob, 92, player.facing < 0, tilt);

    // Giant Animated Punching Fist Smash!
    if (player.punchTimer > 0) {
      const fx = player.x + player.facing * 34;
      const fy = player.y - 46;
      ctx.fillStyle = jolt ? "#ffe600" : "#ffd24c";
      ctx.beginPath();
      ctx.arc(fx, fy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3d1e00";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("BAM!", fx, fy - 18);
    }

    // Smash Shockwave Rings
    smashWaves.forEach((sw) => {
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.max(0, sw.life * 5);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }

  function drawHud(ctx, api, running) {
    ctx.fillStyle = "rgba(14, 14, 34, 0.88)";
    ctx.fillRect(0, 0, api.W, 38);

    // Caffeine / Stamina Health Bar
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffe600";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText("JOLT HP", 14, 23);

    const barX = 76, barY = 12, barW = 148, barH = 14;
    ctx.fillStyle = "#1c1f36";
    ctx.fillRect(barX, barY, barW, barH);
    const hpColor = player.joltTimer > 0 ? "#ffe600" : player.health > 40 ? "#4ef2b8" : "#ff4d6d";
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX + 2, barY + 2, Math.max(0, (barW - 4) * (player.health / 100)), barH - 4);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // Standing storefronts counter
    const standing = buildings.filter((b) => b.state !== "rubble").length;
    ctx.textAlign = "center";
    ctx.fillStyle = player.joltTimer > 0 ? "#ffe600" : "#18e0c8";
    ctx.font = "bold 13px Consolas, monospace";
    ctx.fillText(
      player.joltTimer > 0
        ? `JOLT RUSH! ${Math.ceil(player.joltTimer)}s  |  STORES LEFT: ${standing}`
        : `FOOD COURT RAMPAGE  |  STORES LEFT: ${standing}`,
      api.W / 2 + 24,
      23
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(`WAVE ${api.getWave()}`, api.W - 14, 23);

    if (running && waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(18, 12, 36, 0.8)";
      ctx.fillRect(api.W / 2 - 195, 195, 390, 40);
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 195, 195, 390, 40);
      ctx.fillStyle = "#ffe600";
      ctx.font = "bold 15px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${api.getWave()} - DEMOLISH ALL 3 STOREFRONTS!`, api.W / 2, 220);
    }
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    drawMallBackdrop(ctx, api, t);
    drawBuildings(ctx, api, t);
    drawPatrons(ctx, api);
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

    // If tapping close to Timber or directly on a nearby chopper, punch immediately!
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
