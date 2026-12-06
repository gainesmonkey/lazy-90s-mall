// CABINET #08: AISLE RUNNER 1994 (16-Bit Pac-Man Tribute)
// Neon-trimmed 1994 Video Store shelf maze!
// Timber gobbles dropped Quarters (+10) & 4 corner Jolt Cola Power-Ups while dodging 3 roaming 90s customers.

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.aislerunner = (function () {
  const COLS = 19;
  const ROWS = 11;
  const TILE = 36;
  const OX = Math.floor((760 - COLS * TILE) / 2); // 38
  const OY = 54;

  // 19x11 symmetric video store shelf maze (0 dead ends, full wrap tunnel on row 5)
  // '#' = VHS shelf, '.' = Quarter, 'O' = Jolt Cola, '-' = Checkout bay gate, 'G' = Customer spawn, 'P' = Timber start
  const MAZE_TEMPLATE = [
    "###################",
    "#O.......#.......O#",
    "#.##.###.#.###.##.#",
    "#.................#",
    "#.##.#.##-##.#.##.#",
    " ....#.#GGG#.#.... ",
    "#.##.#.#####.#.##.#",
    "#........P........#",
    "#.##.###.#.###.##.#",
    "#O.......#.......O#",
    "###################",
  ];

  const DIRS = {
    none: { dx: 0, dy: 0 },
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
  };
  const DIR_NAMES = ["up", "down", "left", "right"];
  const OPPOSITE = { up: "down", down: "up", left: "right", right: "left", none: "none" };

  const SHELF_COLORS = ["#e63946", "#18e0c8", "#ffd24c", "#ff7b00", "#a855f7", "#38bdf8", "#4ef2b8"];

  let grid = [];
  let dotsLeft = 0;
  let totalDots = 0;
  let timber = null;
  let customers = [];
  let frightTimer = 0;
  let frightMax = 7.5;
  let comboCount = 0;
  let readyTimer = 0;
  let bonusVhs = null;
  let bonusSpawned = false;
  let waveClearTimer = 0;

  function tileCenterX(col) { return OX + col * TILE + TILE / 2; }
  function tileCenterY(row) { return OY + row * TILE + TILE / 2; }
  function posToCol(x) { return Math.floor((x - OX) / TILE); }
  function posToRow(y) { return Math.floor((y - OY) / TILE); }

  function cellAt(col, row) {
    if (row < 0 || row >= ROWS) return "#";
    if (col < 0 || col >= COLS) return row === 5 ? " " : "#";
    return grid[row][col];
  }

  function isWalkableForTimber(col, row) {
    const ch = cellAt(col, row);
    return ch !== "#" && ch !== "-" && ch !== "G";
  }

  function isWalkableForCustomer(col, row, allowGate) {
    const ch = cellAt(col, row);
    if (ch === "#") return false;
    if (ch === "-" && !allowGate) return false;
    return true;
  }

  function resetPositions(wave) {
    timber = {
      x: tileCenterX(9),
      y: tileCenterY(7),
      dir: "left",
      wantDir: "left",
      facingLeft: true,
      speed: 136 + Math.min(28, (wave - 1) * 5),
      walkPhase: 0,
    };

    const baseSpd = 96 + Math.min(44, (wave - 1) * 8);
    customers = [
      {
        kind: "teen",
        name: "TEEN",
        x: tileCenterX(9),
        y: tileCenterY(5),
        homeCol: 9,
        homeRow: 5,
        dir: "up",
        speed: baseSpd + 6,
        state: "pen",
        releaseTimer: 0.4,
        respawnTimer: 0,
        bob: 0,
        accent: "#ff4d6d",
      },
      {
        kind: "dad",
        name: "DAD",
        x: tileCenterX(8),
        y: tileCenterY(5),
        homeCol: 8,
        homeRow: 5,
        dir: "right",
        speed: baseSpd,
        state: "pen",
        releaseTimer: 2.3,
        respawnTimer: 0,
        bob: 2.1,
        accent: "#ffd24c",
      },
      {
        kind: "grunge",
        name: "GRUNGE",
        x: tileCenterX(10),
        y: tileCenterY(5),
        homeCol: 10,
        homeRow: 5,
        dir: "left",
        speed: baseSpd - 3,
        state: "pen",
        releaseTimer: 4.2,
        respawnTimer: 0,
        bob: 4.2,
        accent: "#18e0c8",
      },
    ];

    frightTimer = 0;
    comboCount = 0;
    readyTimer = 0.85;
  }

  function buildMaze(wave) {
    grid = [];
    dotsLeft = 0;
    for (let r = 0; r < ROWS; r++) {
      const rowArr = [];
      for (let c = 0; c < COLS; c++) {
        const ch = MAZE_TEMPLATE[r][c];
        rowArr.push(ch);
        if (ch === "." || ch === "O") dotsLeft += 1;
      }
      grid.push(rowArr);
    }
    totalDots = dotsLeft;
    bonusVhs = null;
    bonusSpawned = false;
    waveClearTimer = 0;
    resetPositions(wave);
  }

  function init(api) {
    buildMaze(api ? api.getWave() : 1);
  }

  function readInputDirection(api) {
    if (api.input.up) timber.wantDir = "up";
    else if (api.input.down) timber.wantDir = "down";
    else if (api.input.left) timber.wantDir = "left";
    else if (api.input.right) timber.wantDir = "right";
  }

  function wrapHorizontal(ent) {
    const leftEdge = OX - TILE * 0.45;
    const rightEdge = OX + COLS * TILE + TILE * 0.45;
    if (ent.x < leftEdge) ent.x = rightEdge;
    else if (ent.x > rightEdge) ent.x = leftEdge;
  }

  function updateTimber(dt, api) {
    readInputDirection(api);

    const col = posToCol(timber.x);
    const row = posToRow(timber.y);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);

    // Instant 180-degree reversal
    if (timber.wantDir !== "none" && timber.wantDir === OPPOSITE[timber.dir]) {
      timber.dir = timber.wantDir;
    }

    // Smooth cornering forgiveness when close to tile center
    if (timber.wantDir !== "none" && timber.wantDir !== timber.dir) {
      const wd = DIRS[timber.wantDir];
      const nearX = Math.abs(timber.x - cx) <= 8;
      const nearY = Math.abs(timber.y - cy) <= 8;
      if (nearX && nearY && isWalkableForTimber(col + wd.dx, row + wd.dy)) {
        timber.x = cx;
        timber.y = cy;
        timber.dir = timber.wantDir;
      }
    }

    const d = DIRS[timber.dir];
    if (d.dx !== 0 || d.dy !== 0) {
      const step = timber.speed * dt;
      const nextX = timber.x + d.dx * step;
      const nextY = timber.y + d.dy * step;

      // Align perpendicular axis gently so Timber glides dead-center in aisles
      if (d.dx !== 0) timber.y += (cy - timber.y) * Math.min(1, dt * 16);
      if (d.dy !== 0) timber.x += (cx - timber.x) * Math.min(1, dt * 16);

      // Check wall ahead past center of current tile
      const nextCol = col + d.dx;
      const nextRow = row + d.dy;
      const canAdvance = isWalkableForTimber(nextCol, nextRow);

      if (canAdvance) {
        timber.x = nextX;
        timber.y = nextY;
        timber.walkPhase += dt * 12;
      } else {
        // Stop cleanly at tile center without clipping into shelf
        if ((d.dx > 0 && nextX > cx) || (d.dx < 0 && nextX < cx)) timber.x = cx;
        else timber.x = nextX;
        if ((d.dy > 0 && nextY > cy) || (d.dy < 0 && nextY < cy)) timber.y = cy;
        else timber.y = nextY;
      }

      if (d.dx < 0) timber.facingLeft = true;
      else if (d.dx > 0) timber.facingLeft = false;
    }

    wrapHorizontal(timber);

    // Collect quarter or Jolt Cola at current tile
    const tc = posToCol(timber.x);
    const tr = posToRow(timber.y);
    if (tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS) {
      const ch = grid[tr][tc];
      const distToCenter = Math.hypot(timber.x - tileCenterX(tc), timber.y - tileCenterY(tr));
      if (distToCenter < 16) {
        if (ch === ".") {
          grid[tr][tc] = " ";
          dotsLeft -= 1;
          api.addScore(10);
          api.sfx.step();
          api.spawnParticles(tileCenterX(tc), tileCenterY(tr), "#ffd24c", 4);
        } else if (ch === "O") {
          grid[tr][tc] = " ";
          dotsLeft -= 1;
          api.addScore(50);
          frightMax = Math.max(4.5, 8.0 - (api.getWave() - 1) * 0.45);
          frightTimer = frightMax;
          comboCount = 0;
          api.sfx.bonus();
          api.addPopup(tileCenterX(tc), tileCenterY(tr) - 18, "JOLT COLA POWER!", "#4ef2b8");
          api.spawnParticles(tileCenterX(tc), tileCenterY(tr), "#4ef2b8", 16);
          // Reverse roaming customers immediately
          customers.forEach((c) => {
            if (c.state === "roam") c.dir = OPPOSITE[c.dir] || c.dir;
          });
        }
      }
    }

    // Spawn mid-wave bonus VHS
    if (!bonusSpawned && dotsLeft <= Math.floor(totalDots * 0.5)) {
      bonusSpawned = true;
      bonusVhs = { x: tileCenterX(9), y: tileCenterY(7), timer: 11.0 };
      api.addPopup(tileCenterX(9), tileCenterY(7) - 24, "BONUS VHS DROPPED!", "#ff9f1c");
    }

    if (bonusVhs) {
      bonusVhs.timer -= dt;
      if (Math.hypot(timber.x - bonusVhs.x, timber.y - bonusVhs.y) < 22) {
        api.addScore(300);
        api.sfx.wave();
        api.addPopup(bonusVhs.x, bonusVhs.y - 20, "+300 BONUS VHS!", "#ffd24c");
        api.spawnParticles(bonusVhs.x, bonusVhs.y, "#ffd24c", 16);
        bonusVhs = null;
      } else if (bonusVhs.timer <= 0) {
        bonusVhs = null;
      }
    }

    // Wave cleared!
    if (dotsLeft <= 0 && waveClearTimer <= 0) {
      waveClearTimer = 1.4;
      api.addScore(500);
      api.sfx.wave();
      api.addPopup(api.W / 2, 220, "AISLES CLEARED! +500", "#ffd24c");
      api.spawnParticles(api.W / 2, 220, "#18e0c8", 24);
    }
  }

  function chooseCustomerDir(c, col, row) {
    const frightened = frightTimer > 0;
    const rev = OPPOSITE[c.dir];
    const valid = [];

    for (let i = 0; i < DIR_NAMES.length; i++) {
      const dn = DIR_NAMES[i];
      const d = DIRS[dn];
      if (isWalkableForCustomer(col + d.dx, row + d.dy, false)) {
        valid.push(dn);
      }
    }
    if (valid.length === 0) return rev;
    const choices = valid.length > 1 ? valid.filter((dn) => dn !== rev) : valid;

    if (frightened) {
      // Run away from Timber with slight randomness
      if (Math.random() < 0.35) return choices[Math.floor(Math.random() * choices.length)];
      let best = choices[0];
      let bestDist = -1;
      for (let i = 0; i < choices.length; i++) {
        const d = DIRS[choices[i]];
        const nx = tileCenterX(col + d.dx);
        const ny = tileCenterY(row + d.dy);
        const dist = Math.hypot(nx - timber.x, ny - timber.y);
        if (dist > bestDist) { bestDist = dist; best = choices[i]; }
      }
      return best;
    }

    // Target selection by customer personality
    let tx = timber.x;
    let ty = timber.y;
    if (c.kind === "dad") {
      const td = DIRS[timber.dir];
      tx = timber.x + td.dx * TILE * 3;
      ty = timber.y + td.dy * TILE * 3;
    } else if (c.kind === "grunge") {
      // Flanker / unpredictable mall wanderer
      if (Math.random() < 0.35) {
        return choices[Math.floor(Math.random() * choices.length)];
      }
      tx = timber.x - DIRS[timber.dir].dx * TILE * 2;
      ty = timber.y - DIRS[timber.dir].dy * TILE * 2;
    }

    let best = choices[0];
    let bestDist = Infinity;
    for (let i = 0; i < choices.length; i++) {
      const d = DIRS[choices[i]];
      const nx = tileCenterX(col + d.dx);
      const ny = tileCenterY(row + d.dy);
      const dist = Math.hypot(nx - tx, ny - ty);
      if (dist < bestDist) { bestDist = dist; best = choices[i]; }
    }
    return best;
  }

  function updateCustomers(dt, api) {
    const exitX = tileCenterX(9);
    const exitY = tileCenterY(3);
    const penY = tileCenterY(5);

    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      c.bob += dt * 10;

      if (c.state === "pen") {
        c.releaseTimer -= dt;
        // Bob inside checkout bay until released
        if (c.releaseTimer <= 0) {
          c.state = "exiting";
        }
        continue;
      }

      if (c.state === "exiting") {
        const spd = 88;
        if (Math.abs(c.x - exitX) > 3) {
          c.x += Math.sign(exitX - c.x) * Math.min(Math.abs(exitX - c.x), spd * dt);
        } else {
          c.x = exitX;
          c.y -= spd * dt;
          if (c.y <= exitY) {
            c.y = exitY;
            c.state = "roam";
            c.dir = Math.random() < 0.5 ? "left" : "right";
            c.lastTileKey = "9,3";
          }
        }
        continue;
      }

      if (c.state === "returning") {
        // Zoom back to checkout bay as floating "PAID" receipt
        const dx = exitX - c.x;
        const dy = penY - c.y;
        const dist = Math.hypot(dx, dy);
        const spd = 250;
        if (dist <= spd * dt + 4) {
          c.x = tileCenterX(c.homeCol);
          c.y = tileCenterY(c.homeRow);
          c.state = "pen";
          c.releaseTimer = 2.0;
        } else {
          c.x += (dx / dist) * spd * dt;
          c.y += (dy / dist) * spd * dt;
        }
        continue;
      }

      // Roaming maze movement
      const frightened = frightTimer > 0;
      const spd = frightened ? c.speed * 0.64 : c.speed;
      const col = posToCol(c.x);
      const row = posToRow(c.y);
      const cx = tileCenterX(col);
      const cy = tileCenterY(row);
      const tileKey = col + "," + row;

      // Decide turn at each tile center once per tile
      if (Math.abs(c.x - cx) <= 4 && Math.abs(c.y - cy) <= 4 && c.lastTileKey !== tileKey) {
        c.x = cx;
        c.y = cy;
        c.dir = chooseCustomerDir(c, col, row);
        c.lastTileKey = tileKey;
      }

      const d = DIRS[c.dir];
      const nextCol = col + d.dx;
      const nextRow = row + d.dy;
      if (isWalkableForCustomer(nextCol, nextRow, false)) {
        c.x += d.dx * spd * dt;
        c.y += d.dy * spd * dt;
        if (d.dx !== 0) c.y += (cy - c.y) * Math.min(1, dt * 14);
        if (d.dy !== 0) c.x += (cx - c.x) * Math.min(1, dt * 14);
      } else {
        c.x = cx;
        c.y = cy;
        c.dir = chooseCustomerDir(c, col, row);
        c.lastTileKey = tileKey;
      }

      wrapHorizontal(c);

      // Check Timber collision
      const dist = Math.hypot(c.x - timber.x, c.y - timber.y);
      if (dist < 22) {
        if (frightened) {
          comboCount += 1;
          const pts = 200 * comboCount;
          api.addScore(pts);
          api.sfx.bonus();
          api.addPopup(c.x, c.y - 22, `+${pts} LATE FEE PAID!`, "#4ef2b8");
          api.spawnParticles(c.x, c.y, "#38bdf8", 18);
          c.state = "returning";
        } else {
          api.spawnParticles(timber.x, timber.y, "#ff4d6d", 18);
          const dead = api.loseLife("CAUGHT BY LATE CUSTOMER!");
          if (!dead) resetPositions(api.getWave());
          return;
        }
      }
    }
  }

  function update(dt, api) {
    if (waveClearTimer > 0) {
      waveClearTimer -= dt;
      if (waveClearTimer <= 0) {
        const nextWave = api.getWave() + 1;
        api.setWave(nextWave);
        buildMaze(nextWave);
      }
      return;
    }

    if (readyTimer > 0) {
      readyTimer -= dt;
      readInputDirection(api);
      return;
    }

    if (frightTimer > 0) {
      frightTimer = Math.max(0, frightTimer - dt);
    }

    updateTimber(dt, api);
    if (waveClearTimer <= 0) updateCustomers(dt, api);
  }

  function drawShelfTile(ctx, col, row, x, y, t) {
    // 16-bit Video Store VHS Rack tile
    ctx.fillStyle = "#1c1738";
    ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);

    // Top beveled wood/neon cap
    ctx.fillStyle = "#2f2459";
    ctx.fillRect(x + 2, y + 2, TILE - 4, 8);

    // Mini colorful VHS tape spines along the shelf
    const seed = (col * 7 + row * 13) % SHELF_COLORS.length;
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = SHELF_COLORS[(seed + s * 2) % SHELF_COLORS.length];
      ctx.fillRect(x + 4 + s * 6, y + 12, 4, 10);
      ctx.fillStyle = SHELF_COLORS[(seed + s * 3 + 1) % SHELF_COLORS.length];
      ctx.fillRect(x + 4 + s * 6, y + 24, 4, 8);
    }

    // Neon trim only on exposed outer edges for authentic Pac-Man maze clarity
    const pulse = 0.78 + Math.sin(t * 3 + col * 0.3) * 0.22;
    ctx.fillStyle = `rgba(24, 224, 200, ${pulse})`;
    if (cellAt(col, row - 1) !== "#") ctx.fillRect(x, y, TILE, 3);
    if (cellAt(col, row + 1) !== "#") ctx.fillRect(x, y + TILE - 3, TILE, 3);
    ctx.fillStyle = `rgba(255, 77, 166, ${pulse})`;
    if (cellAt(col - 1, row) !== "#") ctx.fillRect(x, y, 3, TILE);
    if (cellAt(col + 1, row) !== "#") ctx.fillRect(x + TILE - 3, y, 3, TILE);
  }

  function drawJoltCan(ctx, cx, cy, t) {
    const pulse = 1 + Math.sin(t * 8) * 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    // Glowing neon aura
    ctx.fillStyle = "rgba(78, 242, 184, 0.24)";
    ctx.beginPath();
    ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 16-bit Jolt Cola can
    ctx.fillStyle = "#111827";
    ctx.fillRect(-7, -10, 14, 20);
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-6, -8, 12, 16);
    // Silver rim
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-6, -10, 12, 3);
    ctx.fillRect(-5, 8, 10, 2);
    // Lightning bolt stripe
    ctx.fillStyle = "#ffd24c";
    ctx.beginPath();
    ctx.moveTo(1, -6);
    ctx.lineTo(-3, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 7);
    ctx.lineTo(4, -1);
    ctx.lineTo(1, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawQuarter(ctx, cx, cy, t, col, row) {
    const spin = Math.abs(Math.cos(t * 4.2 + col * 0.5 + row * 0.7));
    const rx = Math.max(2.2, 5.8 * spin);
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, rx, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd24c";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (spin > 0.55) {
      ctx.fillStyle = "#fff9db";
      ctx.fillRect(cx - 1, cy - 3, 2, 3);
    }
  }

  function draw(ctx, api) {
    const t = api.getTime();

    // 1994 Arcade / Video Store Carpet Floor
    ctx.fillStyle = "#0e1024";
    ctx.fillRect(0, 0, api.W, api.H);

    // Subtle 90s carpet flecks inside maze area
    ctx.fillStyle = "rgba(24, 224, 200, 0.08)";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(OX + c * TILE + 8, OY + r * TILE + 10, 3, 3);
          ctx.fillRect(OX + c * TILE + 22, OY + r * TILE + 24, 2, 2);
        }
      }
    }

    // Top 16-bit Store Marquee Bar (0..50)
    const barGrad = ctx.createLinearGradient(0, 0, 0, 50);
    barGrad.addColorStop(0, "#1f1640");
    barGrad.addColorStop(1, "#120d29");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, api.W, 50);
    ctx.fillStyle = "#ff4da6";
    ctx.fillRect(0, 48, api.W, 2);

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.fillText("VIDEO PALACE AISLES 1994", 18, 22);
    ctx.fillStyle = "#8fb3d9";
    ctx.font = "11px Consolas, monospace";
    ctx.fillText(`QUARTERS LEFT: ${dotsLeft}`, 18, 39);

    // Center Jolt Power Bar or Wave Banner
    ctx.textAlign = "center";
    if (frightTimer > 0) {
      const pct = frightTimer / frightMax;
      ctx.fillStyle = "#162038";
      ctx.fillRect(280, 12, 200, 14);
      ctx.fillStyle = frightTimer < 2 && Math.floor(t * 10) % 2 === 0 ? "#ffffff" : "#4ef2b8";
      ctx.fillRect(282, 14, Math.max(0, 196 * pct), 10);
      ctx.strokeStyle = "#18e0c8";
      ctx.strokeRect(280, 12, 200, 14);
      ctx.fillStyle = "#4ef2b8";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.fillText("JOLT COLA RUSH - TAG CUSTOMERS!", 380, 41);
    } else {
      ctx.fillStyle = "#18e0c8";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.fillText(`AISLE WAVE ${api.getWave()} - GRAB JOLT COLA IN CORNERS!`, 380, 30);
    }

    // Right mini status badge
    ctx.textAlign = "right";
    ctx.fillStyle = "#ff9f1c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText("WARP TUNNEL ROW 6", api.W - 18, 22);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("LATE FEE +200+", api.W - 18, 39);

    // Side Warp Tunnel Indicators
    const warpY = tileCenterY(5);
    ctx.fillStyle = "rgba(24, 224, 200, 0.25)";
    ctx.fillRect(4, OY + 5 * TILE + 2, OX - 4, TILE - 4);
    ctx.fillRect(OX + COLS * TILE, OY + 5 * TILE + 2, OX - 4, TILE - 4);
    ctx.fillStyle = "#18e0c8";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("<<", 20, warpY + 4);
    ctx.fillText(">>", api.W - 20, warpY + 4);

    // Draw Maze Tiles & Collectibles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        const x = OX + c * TILE;
        const y = OY + r * TILE;
        if (ch === "#") {
          drawShelfTile(ctx, c, r, x, y, t);
        } else if (ch === "-") {
          // Neon Staff Gate
          ctx.fillStyle = "rgba(255, 77, 166, 0.25)";
          ctx.fillRect(x, y + 12, TILE, 12);
          ctx.fillStyle = "#ff4da6";
          ctx.fillRect(x + 2, y + 16, TILE - 4, 4);
        } else if (ch === "G") {
          ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
          ctx.fillRect(x, y, TILE, TILE);
        } else if (ch === ".") {
          drawQuarter(ctx, x + TILE / 2, y + TILE / 2, t, c, r);
        } else if (ch === "O") {
          drawJoltCan(ctx, x + TILE / 2, y + TILE / 2, t);
        }
      }
    }

    // Checkout Bay Label
    ctx.fillStyle = "rgba(255,210,76,0.55)";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("CHECKOUT", tileCenterX(9), OY + 6 * TILE - 3);

    // Bonus VHS pickup
    if (bonusVhs) {
      const bob = Math.sin(t * 7) * 3;
      ctx.fillStyle = "rgba(255, 210, 76, 0.28)";
      ctx.beginPath();
      ctx.arc(bonusVhs.x, bonusVhs.y, 16, 0, Math.PI * 2);
      ctx.fill();
      api.drawSprite(api.imgs.vhsFresh, bonusVhs.x, bonusVhs.y + 12 + bob, 26);
    }

    // Draw Customers
    const frightBlink = frightTimer > 0 && frightTimer < 2.0 && Math.floor(t * 10) % 2 === 0;
    customers.forEach((c) => {
      const bob = Math.sin(c.bob) * 2;
      if (c.state === "returning") {
        // Floating neon receipt zipping back to checkout
        ctx.fillStyle = "#4ef2b8";
        ctx.fillRect(c.x - 8, c.y - 10, 16, 20);
        ctx.fillStyle = "#0e1024";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("$$", c.x, c.y + 3);
        return;
      }

      const scared = frightTimer > 0 && c.state === "roam";
      // Ground shadow / colored aura ring
      ctx.fillStyle = scared
        ? (frightBlink ? "rgba(255,255,255,0.65)" : "rgba(56,189,248,0.65)")
        : "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 12, scared ? 17 : 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw pixel sprite
      const flip = c.dir === "left";
      api.drawSprite(api.imgs[c.kind], c.x, c.y + 15 + bob, 36, flip, scared ? Math.sin(t * 25) * 0.1 : 0);

      // Scared electric-blue overlay & pulsing badge so power-up state is unmistakable
      if (scared) {
        ctx.save();
        ctx.fillStyle = frightBlink ? "rgba(255, 255, 255, 0.55)" : "rgba(37, 99, 235, 0.58)";
        ctx.beginPath();
        ctx.arc(c.x, c.y - 1 + bob, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = frightBlink ? "#ffd24c" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Little scared eyes / tag indicator
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("TAG!", c.x, c.y - 18 + bob);
        ctx.restore();
      }
    });

    // Draw Timber
    if (timber) {
      const bob = Math.sin(timber.walkPhase) * 2;
      // Golden spotlight ring under Timber for instant visibility
      ctx.fillStyle = frightTimer > 0 ? "rgba(78, 242, 184, 0.35)" : "rgba(255, 210, 76, 0.28)";
      ctx.beginPath();
      ctx.ellipse(timber.x, timber.y + 12, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const tilt = timber.dir === "up" ? -0.06 : timber.dir === "down" ? 0.06 : 0;
      api.drawSprite(api.imgs.timber, timber.x, timber.y + 16 + bob, 40, timber.facingLeft, tilt);

      // Small arrow showing buffered turn direction
      if (timber.wantDir !== "none" && timber.wantDir !== timber.dir) {
        const wd = DIRS[timber.wantDir];
        ctx.fillStyle = "#ffd24c";
        ctx.beginPath();
        ctx.arc(timber.x + wd.dx * 19, timber.y + wd.dy * 19, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ready banner
    if (readyTimer > 0) {
      ctx.fillStyle = "rgba(10, 12, 22, 0.72)";
      ctx.fillRect(api.W / 2 - 110, 216, 220, 34);
      ctx.strokeStyle = "#ffd24c";
      ctx.strokeRect(api.W / 2 - 110, 216, 220, 34);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 18px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("AISLE RUN READY!", api.W / 2, 239);
    }
  }

  function onKeyDown(key) {
    if (!timber) return;
    if (key === "ArrowUp" || key === "w" || key === "W") timber.wantDir = "up";
    else if (key === "ArrowDown" || key === "s" || key === "S") timber.wantDir = "down";
    else if (key === "ArrowLeft" || key === "a" || key === "A") timber.wantDir = "left";
    else if (key === "ArrowRight" || key === "d" || key === "D") timber.wantDir = "right";
  }

  function onPointerDown(x, y) {
    if (!timber) return;
    const dx = x - timber.x;
    const dy = y - timber.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      timber.wantDir = dx < 0 ? "left" : "right";
    } else {
      timber.wantDir = dy < 0 ? "up" : "down";
    }
  }

  return {
    hint: "Desktop: Arrow Keys / WASD | Mobile/Tablet: D-Pad or Tap Direction to steer Timber through the aisles!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
