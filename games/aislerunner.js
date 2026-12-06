// CABINET #08: AISLE RUNNER 1994 (32-Bit Neo Geo / Capcom Pac-Man Tribute)
// Illuminated 1994 Video Store shelf maze with beveled oak VHS racks, neon trim, spinning gold Quarters,
// pulsing electric Jolt Cola power-ups, squash-and-stretch Timber, and lively chasing 90s customers.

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

  // Rich 90s video-store VHS spine colors (paired with subtle highlight shades)
  const VHS_PALETTE = [
    { body: "#e63946", hi: "#ff7582", lbl: "#fff5f5" },
    { body: "#14b8a6", hi: "#5eead4", lbl: "#f0fdfa" },
    { body: "#eab308", hi: "#fef08a", lbl: "#1e1b4b" },
    { body: "#f97316", hi: "#fdba74", lbl: "#fffbeb" },
    { body: "#9333ea", hi: "#d8b4fe", lbl: "#faf5ff" },
    { body: "#2563eb", hi: "#93c5fd", lbl: "#eff6ff" },
    { body: "#ec4899", hi: "#f9a8d4", lbl: "#fdf2f8" },
    { body: "#22c55e", hi: "#86efac", lbl: "#052e16" },
  ];

  const CARPET_FLECKS = ["#18e0c8", "#ff4da6", "#ffd24c", "#7c3aed", "#38bdf8"];

  let grid = [];
  let dotsLeft = 0;
  let totalDots = 0;
  let timber = null;
  let customers = [];
  let dustPuffs = [];
  let timberTrail = [];
  let trailAccum = 0;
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

  function spawnDust(x, y, vx, vy, count, color) {
    for (let i = 0; i < count; i++) {
      dustPuffs.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: vx + (Math.random() - 0.5) * 28,
        vy: vy + (Math.random() - 0.5) * 24,
        r: 2.5 + Math.random() * 3.5,
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
        color: color || "rgba(218, 232, 255, 0.72)",
      });
    }
    if (dustPuffs.length > 60) {
      dustPuffs.splice(0, dustPuffs.length - 60);
    }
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
      turnKick: 0,
      moving: false,
      stepDustTimer: 0,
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

    dustPuffs = [];
    timberTrail = [];
    trailAccum = 0;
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

    if (timber.turnKick > 0) timber.turnKick = Math.max(0, timber.turnKick - dt * 4.5);

    const col = posToCol(timber.x);
    const row = posToRow(timber.y);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);
    const prevDir = timber.dir;

    // Instant 180-degree reversal
    if (timber.wantDir !== "none" && timber.wantDir === OPPOSITE[timber.dir]) {
      const oldD = DIRS[timber.dir];
      timber.dir = timber.wantDir;
      timber.turnKick = 1.0;
      spawnDust(
        timber.x,
        timber.y + 11,
        oldD.dx * 42,
        oldD.dy * 42 - 8,
        5,
        frightTimer > 0 ? "rgba(78, 242, 184, 0.8)" : "rgba(226, 232, 240, 0.72)"
      );
    }

    // Smooth cornering forgiveness when close to tile center
    if (timber.wantDir !== "none" && timber.wantDir !== timber.dir) {
      const wd = DIRS[timber.wantDir];
      const nearX = Math.abs(timber.x - cx) <= 8;
      const nearY = Math.abs(timber.y - cy) <= 8;
      if (nearX && nearY && isWalkableForTimber(col + wd.dx, row + wd.dy)) {
        const oldD = DIRS[timber.dir];
        timber.x = cx;
        timber.y = cy;
        timber.dir = timber.wantDir;
        timber.turnKick = 0.85;
        spawnDust(
          timber.x,
          timber.y + 11,
          oldD.dx * 34,
          oldD.dy * 34 - 6,
          4,
          frightTimer > 0 ? "rgba(78, 242, 184, 0.8)" : "rgba(255, 224, 130, 0.7)"
        );
      }
    }

    const d = DIRS[timber.dir];
    timber.moving = false;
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
        timber.walkPhase += dt * (frightTimer > 0 ? 17 : 14);
        timber.moving = true;

        timber.stepDustTimer -= dt;
        if (timber.stepDustTimer <= 0) {
          timber.stepDustTimer = frightTimer > 0 ? 0.08 : 0.16;
          spawnDust(
            timber.x - d.dx * 8,
            timber.y + 12,
            -d.dx * 22,
            -d.dy * 22 - 4,
            1,
            frightTimer > 0 ? "rgba(78, 242, 184, 0.65)" : "rgba(186, 205, 232, 0.48)"
          );
        }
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

    if (prevDir !== timber.dir && d.dx !== 0) {
      timber.facingLeft = d.dx < 0;
    }

    wrapHorizontal(timber);

    // Afterimage trail during Jolt Cola power-up rush
    if (frightTimer > 0) {
      trailAccum += dt;
      if (trailAccum >= 0.038) {
        trailAccum = 0;
        timberTrail.push({
          x: timber.x,
          y: timber.y,
          facingLeft: timber.facingLeft,
          dir: timber.dir,
          life: 0.24,
          maxLife: 0.24,
        });
        if (timberTrail.length > 6) timberTrail.shift();
      }
    }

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
          api.spawnParticles(tileCenterX(tc), tileCenterY(tr), "#ffd24c", 5);
        } else if (ch === "O") {
          grid[tr][tc] = " ";
          dotsLeft -= 1;
          api.addScore(50);
          frightMax = Math.max(4.5, 8.0 - (api.getWave() - 1) * 0.45);
          frightTimer = frightMax;
          comboCount = 0;
          timberTrail = [];
          api.sfx.bonus();
          api.addPopup(tileCenterX(tc), tileCenterY(tr) - 18, "JOLT COLA POWER!", "#4ef2b8");
          api.spawnParticles(tileCenterX(tc), tileCenterY(tr), "#4ef2b8", 18);
          api.spawnParticles(tileCenterX(tc), tileCenterY(tr), "#ffd24c", 8);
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
        api.spawnParticles(bonusVhs.x, bonusVhs.y, "#ffd24c", 18);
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
      c.bob += dt * (frightTimer > 0 && c.state === "roam" ? 15 : 11);

      if (c.state === "pen") {
        c.releaseTimer -= dt;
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

  function updateFx(dt) {
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const p = dustPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.r += dt * 4.5;
      p.life -= dt;
      if (p.life <= 0) dustPuffs.splice(i, 1);
    }

    for (let i = timberTrail.length - 1; i >= 0; i--) {
      timberTrail[i].life -= dt;
      if (timberTrail[i].life <= 0) timberTrail.splice(i, 1);
    }
  }

  function update(dt, api) {
    updateFx(dt);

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

  // 32-bit Neo Geo sprite renderer with squash-and-stretch, tilt, flip, and alpha
  function drawSpriteAnimated(ctx, img, cx, bottomY, drawH, flipX, scaleX, scaleY, tilt, alpha) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const scale = drawH / img.naturalHeight;
    const drawW = img.naturalWidth * scale;
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, bottomY);
    if (tilt) ctx.rotate(tilt);
    ctx.scale((flipX ? -1 : 1) * (scaleX || 1), scaleY || 1);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  function drawCarpetFloor(ctx, api, t) {
    // Deep ambient 1994 Video Store backdrop
    const bgGrad = ctx.createLinearGradient(0, 50, 0, api.H);
    bgGrad.addColorStop(0, "#0b0d21");
    bgGrad.addColorStop(0.5, "#10132e");
    bgGrad.addColorStop(1, "#090b1a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 50, api.W, api.H - 50);

    // Patterned 32-bit arcade carpet tiles across maze
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = OX + c * TILE;
        const y = OY + r * TILE;
        const checker = (r + c) % 2 === 0;
        ctx.fillStyle = checker ? "#111532" : "#0e1129";
        ctx.fillRect(x, y, TILE, TILE);

        // Subtle beveled carpet tile seams
        ctx.fillStyle = "rgba(120, 140, 220, 0.05)";
        ctx.fillRect(x, y, TILE, 1);
        ctx.fillRect(x, y, 1, TILE);
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.fillRect(x, y + TILE - 1, TILE, 1);
        ctx.fillRect(x + TILE - 1, y, 1, TILE);

        // Deterministic 90s neon arcade carpet confetti flecks
        const hash = (c * 31 + r * 17) % 19;
        const f1 = CARPET_FLECKS[hash % CARPET_FLECKS.length];
        const f2 = CARPET_FLECKS[(hash + 2) % CARPET_FLECKS.length];
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = f1;
        ctx.fillRect(x + 6 + (hash % 7), y + 7 + ((hash * 3) % 8), 3, 2);
        ctx.fillStyle = f2;
        ctx.fillRect(x + 20 + (hash % 8), y + 21 + ((hash * 5) % 8), 2, 3);
        if ((r * 3 + c * 5) % 4 === 0) {
          ctx.fillStyle = "#ff4da6";
          ctx.fillRect(x + 15, y + 14, 4, 1);
        }
        ctx.globalAlpha = 1;
      }
    }

    // Soft overhead fluorescent / neon floor reflection pools in the 4 Jolt corners + center
    const poolPulse = 0.85 + Math.sin(t * 3.2) * 0.15;
    const pools = [
      { x: tileCenterX(1), y: tileCenterY(1), color: `rgba(78, 242, 184, ${0.11 * poolPulse})`, r: 44 },
      { x: tileCenterX(17), y: tileCenterY(1), color: `rgba(78, 242, 184, ${0.11 * poolPulse})`, r: 44 },
      { x: tileCenterX(1), y: tileCenterY(9), color: `rgba(78, 242, 184, ${0.11 * poolPulse})`, r: 44 },
      { x: tileCenterX(17), y: tileCenterY(9), color: `rgba(78, 242, 184, ${0.11 * poolPulse})`, r: 44 },
      { x: tileCenterX(9), y: tileCenterY(7), color: "rgba(255, 210, 76, 0.08)", r: 54 },
    ];
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      g.addColorStop(0, p.color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cast soft 3D drop shadows on carpet adjacent to every VHS shelf wall
    ctx.fillStyle = "rgba(3, 5, 14, 0.42)";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== "#") continue;
        const x = OX + c * TILE;
        const y = OY + r * TILE;
        if (r + 1 < ROWS && grid[r + 1][c] !== "#") {
          ctx.fillRect(x + 2, y + TILE, TILE, 5);
        }
        if (c + 1 < COLS && grid[r][c + 1] !== "#") {
          ctx.fillRect(x + TILE, y + 3, 4, TILE);
        }
      }
    }
  }

  function drawShelfTile(ctx, col, row, x, y, t) {
    // 32-bit 3D beveled oak VHS rack
    const topOpen = cellAt(col, row - 1) !== "#";
    const botOpen = cellAt(col, row + 1) !== "#";
    const leftOpen = cellAt(col - 1, row) !== "#";
    const rightOpen = cellAt(col + 1, row) !== "#";

    // Outer oak casing base
    ctx.fillStyle = "#3b2314";
    ctx.fillRect(x, y, TILE, TILE);

    // Top 3D beveled warm oak plank cap
    const woodGrad = ctx.createLinearGradient(x, y + 1, x, y + 11);
    woodGrad.addColorStop(0, "#9c663b");
    woodGrad.addColorStop(0.45, "#784927");
    woodGrad.addColorStop(1, "#4e2e17");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(x + 1, y + 1, TILE - 2, 9);

    // Subtle oak grain pixels
    ctx.fillStyle = "rgba(255, 224, 184, 0.2)";
    ctx.fillRect(x + 3, y + 2, TILE - 6, 1);
    ctx.fillStyle = "rgba(42, 20, 8, 0.45)";
    ctx.fillRect(x + 5, y + 5, 10, 1);
    ctx.fillRect(x + 20, y + 7, 9, 1);

    // Recessed dark interior VHS shelf bay
    ctx.fillStyle = "#161124";
    ctx.fillRect(x + 3, y + 10, TILE - 6, TILE - 13);

    // Middle oak divider ledge
    ctx.fillStyle = "#6c4223";
    ctx.fillRect(x + 3, y + 21, TILE - 6, 3);
    ctx.fillStyle = "#915d34";
    ctx.fillRect(x + 3, y + 21, TILE - 6, 1);

    // Detailed multi-colored 90s VHS tape spines (upper + lower rows)
    const seed = col * 7 + row * 13;
    for (let s = 0; s < 5; s++) {
      const tx = x + 4 + s * 6;
      const pTop = VHS_PALETTE[(seed + s * 2) % VHS_PALETTE.length];
      const topH = 8 + ((seed + s) % 3); // slight height variation
      const topY = 21 - topH;

      // Upper row VHS spine
      ctx.fillStyle = pTop.body;
      ctx.fillRect(tx, y + topY, 5, topH);
      ctx.fillStyle = pTop.hi;
      ctx.fillRect(tx, y + topY, 1, topH);
      ctx.fillStyle = pTop.lbl;
      ctx.fillRect(tx + 1, y + topY + 2, 3, 2);

      // Lower row VHS spine
      const pBot = VHS_PALETTE[(seed + s * 3 + 3) % VHS_PALETTE.length];
      const botH = 7 + ((seed + s * 2) % 3);
      const botY = 33 - botH;
      ctx.fillStyle = pBot.body;
      ctx.fillRect(tx, y + botY, 5, botH);
      ctx.fillStyle = pBot.hi;
      ctx.fillRect(tx, y + botY, 1, botH);
      ctx.fillStyle = pBot.lbl;
      ctx.fillRect(tx + 1, y + botY + 2, 3, 2);
    }

    // Bottom beveled oak baseboard lip
    ctx.fillStyle = "#5c371c";
    ctx.fillRect(x + 1, y + TILE - 3, TILE - 2, 2);

    // Exposed outer edges: glowing 90s teal (horizontal) + hot magenta (vertical) neon tube trim
    const pulse = 0.8 + Math.sin(t * 3.4 + col * 0.35 + row * 0.2) * 0.2;

    if (topOpen) {
      ctx.fillStyle = `rgba(24, 224, 200, ${0.32 * pulse})`;
      ctx.fillRect(x, y - 1, TILE, 5);
      ctx.fillStyle = `rgba(24, 224, 200, ${0.95 * pulse})`;
      ctx.fillRect(x, y, TILE, 2.5);
      ctx.fillStyle = "rgba(225, 255, 250, 0.85)";
      ctx.fillRect(x + 1, y, TILE - 2, 1);
    }
    if (botOpen) {
      ctx.fillStyle = `rgba(24, 224, 200, ${0.3 * pulse})`;
      ctx.fillRect(x, y + TILE - 4, TILE, 5);
      ctx.fillStyle = `rgba(24, 224, 200, ${0.95 * pulse})`;
      ctx.fillRect(x, y + TILE - 2.5, TILE, 2.5);
      ctx.fillStyle = "rgba(225, 255, 250, 0.78)";
      ctx.fillRect(x + 1, y + TILE - 2, TILE - 2, 1);
    }
    if (leftOpen) {
      ctx.fillStyle = `rgba(255, 77, 166, ${0.32 * pulse})`;
      ctx.fillRect(x - 1, y, 5, TILE);
      ctx.fillStyle = `rgba(255, 77, 166, ${0.95 * pulse})`;
      ctx.fillRect(x, y, 2.5, TILE);
      ctx.fillStyle = "rgba(255, 225, 242, 0.8)";
      ctx.fillRect(x, y + 1, 1, TILE - 2);
    }
    if (rightOpen) {
      ctx.fillStyle = `rgba(255, 77, 166, ${0.32 * pulse})`;
      ctx.fillRect(x + TILE - 4, y, 5, TILE);
      ctx.fillStyle = `rgba(255, 77, 166, ${0.95 * pulse})`;
      ctx.fillRect(x + TILE - 2.5, y, 2.5, TILE);
      ctx.fillStyle = "rgba(255, 225, 242, 0.8)";
      ctx.fillRect(x + TILE - 2, y + 1, 1, TILE - 2);
    }

    // Bright specular neon corner caps where horizontal & vertical edges meet
    ctx.fillStyle = "#ffffff";
    if (topOpen && leftOpen) ctx.fillRect(x, y, 2.5, 2.5);
    if (topOpen && rightOpen) ctx.fillRect(x + TILE - 2.5, y, 2.5, 2.5);
    if (botOpen && leftOpen) ctx.fillRect(x, y + TILE - 2.5, 2.5, 2.5);
    if (botOpen && rightOpen) ctx.fillRect(x + TILE - 2.5, y + TILE - 2.5, 2.5, 2.5);
  }

  function drawJoltCan(ctx, cx, cy, t) {
    const pulse = 1 + Math.sin(t * 7.5) * 0.14;
    const hover = Math.sin(t * 5.2 + cx * 0.05) * 2.2;

    ctx.save();
    ctx.translate(cx, cy + hover);

    // Multi-layered pulsing electric neon aura
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 18 * pulse);
    aura.addColorStop(0, "rgba(78, 242, 184, 0.55)");
    aura.addColorStop(0.55, "rgba(24, 224, 200, 0.22)");
    aura.addColorStop(1, "rgba(24, 224, 200, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing electric shock ring
    ctx.strokeStyle = `rgba(78, 242, 184, ${0.5 + Math.sin(t * 9) * 0.35})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting mini electric sparks
    for (let i = 0; i < 3; i++) {
      const a = t * 5.5 + i * ((Math.PI * 2) / 3);
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#ffd24c";
      ctx.fillRect(Math.cos(a) * 13 - 1, Math.sin(a) * 10 - 1, 2.5, 2.5);
    }

    ctx.rotate(Math.sin(t * 4.5 + cx) * 0.09);

    // 32-bit dark pixel outline + metallic shaded crimson cylinder
    ctx.fillStyle = "#090d1a";
    ctx.fillRect(-8, -12, 16, 24);

    const canGrad = ctx.createLinearGradient(-7, 0, 7, 0);
    canGrad.addColorStop(0, "#7f1d1d");
    canGrad.addColorStop(0.28, "#ef4444");
    canGrad.addColorStop(0.45, "#fca5a5");
    canGrad.addColorStop(0.68, "#dc2626");
    canGrad.addColorStop(1, "#7f1d1d");
    ctx.fillStyle = canGrad;
    ctx.fillRect(-7, -9, 14, 18);

    // Glossy silver top & bottom rims
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-7, -11, 14, 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-5, -11, 6, 1.5);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-6, 9, 12, 2);

    // Electrified golden lightning bolt emblem
    ctx.fillStyle = "#ffd24c";
    ctx.beginPath();
    ctx.moveTo(1.5, -7);
    ctx.lineTo(-4, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 8);
    ctx.lineTo(4.5, -1);
    ctx.lineTo(0.8, -1);
    ctx.closePath();
    ctx.fill();

    // White electric core inside lightning bolt
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-1, -2, 2, 4);

    ctx.restore();
  }

  function drawQuarter(ctx, cx, cy, t, col, row) {
    const phase = t * 4.4 + col * 0.55 + row * 0.72;
    const cosP = Math.cos(phase);
    const spin = Math.abs(cosP);
    const rx = Math.max(1.8, 6.2 * spin);
    const ry = 6.2;
    const rimShift = cosP >= 0 ? 1.6 : -1.6;

    // Subtle warm floor glow underneath coin
    ctx.fillStyle = "rgba(255, 210, 76, 0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // 3D metallic thickness rim (shifts with rotation)
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.ellipse(cx + rimShift * (1 - spin * 0.5), cy + 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright gold coin face with gradient
    const faceGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    faceGrad.addColorStop(0, "#fff3a1");
    faceGrad.addColorStop(0.45, "#ffd24c");
    faceGrad.addColorStop(1, "#d97706");
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner milled quarter ring
    if (rx > 3.2) {
      ctx.strokeStyle = "rgba(146, 64, 14, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Specular star shine glint when face catches light
    if (spin > 0.72) {
      const glintAlpha = (spin - 0.72) / 0.28;
      ctx.fillStyle = `rgba(255, 255, 255, ${glintAlpha})`;
      ctx.fillRect(cx - 1, cy - 5, 2, 4);
      ctx.fillRect(cx - 2.5, cy - 3.5, 5, 1.5);
    }
  }

  function drawTopHud(ctx, api, t) {
    // Sleek 32-bit Capcom / Neo Geo arcade header bar (0..50)
    const barGrad = ctx.createLinearGradient(0, 0, 0, 50);
    barGrad.addColorStop(0, "#20174a");
    barGrad.addColorStop(0.55, "#131032");
    barGrad.addColorStop(1, "#0b0920");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, api.W, 50);

    // Top chrome hairline & bottom neon magenta/cyan strip
    ctx.fillStyle = "rgba(24, 224, 200, 0.45)";
    ctx.fillRect(0, 0, api.W, 1.5);
    ctx.fillStyle = "rgba(255, 77, 166, 0.28)";
    ctx.fillRect(0, 46, api.W, 5);
    ctx.fillStyle = "#ff4da6";
    ctx.fillRect(0, 48, api.W, 2);

    // Left panel: Store Title & Quarters Counter
    ctx.fillStyle = "rgba(10, 14, 34, 0.78)";
    ctx.fillRect(10, 6, 224, 37);
    ctx.strokeStyle = "rgba(24, 224, 200, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 6, 224, 37);

    ctx.textAlign = "left";
    ctx.fillStyle = "#080b1c";
    ctx.font = "bold 14px Consolas, monospace";
    ctx.fillText("VIDEO PALACE '94", 21, 23);
    ctx.fillStyle = "#ffd24c";
    ctx.fillText("VIDEO PALACE '94", 20, 22);

    // Mini gold quarter icon + counter
    ctx.fillStyle = "#ffd24c";
    ctx.beginPath();
    ctx.arc(26, 34, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff9db";
    ctx.fillRect(25, 31, 2, 2);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(`QUARTERS LEFT: ${dotsLeft}`, 36, 38);

    // Center panel: Jolt Cola Rush Energy Gauge or Wave Marquee
    ctx.fillStyle = "rgba(10, 14, 34, 0.82)";
    ctx.fillRect(246, 6, 268, 37);
    ctx.strokeStyle = frightTimer > 0 ? "#4ef2b8" : "rgba(255, 77, 166, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(246, 6, 268, 37);

    ctx.textAlign = "center";
    if (frightTimer > 0) {
      const pct = Math.max(0, Math.min(1, frightTimer / frightMax));
      const blink = frightTimer < 2.0 && Math.floor(t * 10) % 2 === 0;

      // Segmented electric energy bar
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(260, 12, 240, 12);
      const fillW = Math.floor(236 * pct);
      const rushGrad = ctx.createLinearGradient(262, 0, 498, 0);
      rushGrad.addColorStop(0, blink ? "#ffffff" : "#18e0c8");
      rushGrad.addColorStop(0.5, blink ? "#ffd24c" : "#4ef2b8");
      rushGrad.addColorStop(1, "#ffd24c");
      ctx.fillStyle = rushGrad;
      ctx.fillRect(262, 14, fillW, 8);

      // Segment tick lines
      ctx.fillStyle = "rgba(10, 14, 34, 0.6)";
      for (let sx = 282; sx < 498; sx += 20) {
        ctx.fillRect(sx, 14, 2, 8);
      }

      ctx.strokeStyle = blink ? "#ffd24c" : "#4ef2b8";
      ctx.lineWidth = 1;
      ctx.strokeRect(260, 12, 240, 12);

      ctx.fillStyle = blink ? "#ffd24c" : "#4ef2b8";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.fillText("JOLT COLA RUSH - TAG CUSTOMERS!", 380, 38);
    } else {
      ctx.fillStyle = "#18e0c8";
      ctx.font = "bold 13px Consolas, monospace";
      ctx.fillText(`AISLE WAVE ${api.getWave()}`, 380, 22);
      ctx.fillStyle = "#f9a8d4";
      ctx.font = "11px Consolas, monospace";
      ctx.fillText("GRAB CORNER JOLT COLA TO TAG!", 380, 37);
    }

    // Right panel: Warp & Combo Badge
    ctx.fillStyle = "rgba(10, 14, 34, 0.78)";
    ctx.fillRect(526, 6, 224, 37);
    ctx.strokeStyle = "rgba(255, 210, 76, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(526, 6, 224, 37);

    ctx.textAlign = "right";
    ctx.fillStyle = "#ff9f1c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText("WARP TUNNEL: ROW 6 << >>", api.W - 20, 22);
    ctx.fillStyle = "#4ef2b8";
    ctx.fillText("TAG COMBO: +200 / +400 / +600", api.W - 20, 37);
  }

  function draw(ctx, api) {
    const t = api.getTime();

    drawCarpetFloor(ctx, api, t);
    drawTopHud(ctx, api, t);

    // Side Warp Tunnel Glowing Portals (Row 5)
    const warpY = tileCenterY(5);
    const warpPulse = 0.55 + Math.sin(t * 6) * 0.35;
    const leftGrad = ctx.createLinearGradient(0, 0, OX, 0);
    leftGrad.addColorStop(0, `rgba(24, 224, 200, ${0.42 * warpPulse})`);
    leftGrad.addColorStop(1, "rgba(24, 224, 200, 0.04)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(2, OY + 5 * TILE + 2, OX - 2, TILE - 4);

    const rightGrad = ctx.createLinearGradient(OX + COLS * TILE, 0, api.W, 0);
    rightGrad.addColorStop(0, "rgba(24, 224, 200, 0.04)");
    rightGrad.addColorStop(1, `rgba(24, 224, 200, ${0.42 * warpPulse})`);
    ctx.fillStyle = rightGrad;
    ctx.fillRect(OX + COLS * TILE, OY + 5 * TILE + 2, OX - 2, TILE - 4);

    const arrowShift = Math.sin(t * 8) * 3;
    ctx.fillStyle = "#18e0c8";
    ctx.font = "bold 13px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("<<", 19 - arrowShift, warpY + 4);
    ctx.fillText(">>", api.W - 19 + arrowShift, warpY + 4);

    // Draw Maze Tiles & Collectibles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        const x = OX + c * TILE;
        const y = OY + r * TILE;
        if (ch === "#") {
          drawShelfTile(ctx, c, r, x, y, t);
        } else if (ch === "-") {
          // Glowing Neon Staff Laser Gate
          const scan = 0.65 + Math.sin(t * 10) * 0.35;
          ctx.fillStyle = `rgba(255, 77, 166, ${0.28 * scan})`;
          ctx.fillRect(x, y + 11, TILE, 14);
          ctx.fillStyle = "#ff4da6";
          ctx.fillRect(x + 2, y + 15, TILE - 4, 6);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x + 4, y + 17, TILE - 8, 2);
        } else if (ch === "G") {
          // Illuminated Checkout Bay Floor Tile
          ctx.fillStyle = (c % 2 === 0) ? "rgba(56, 189, 248, 0.16)" : "rgba(24, 224, 200, 0.1)";
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        } else if (ch === ".") {
          drawQuarter(ctx, x + TILE / 2, y + TILE / 2, t, c, r);
        } else if (ch === "O") {
          drawJoltCan(ctx, x + TILE / 2, y + TILE / 2, t);
        }
      }
    }

    // Checkout Bay Neon Plate
    ctx.fillStyle = "rgba(8, 12, 28, 0.72)";
    ctx.fillRect(tileCenterX(9) - 34, OY + 6 * TILE - 12, 68, 11);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("CHECKOUT", tileCenterX(9), OY + 6 * TILE - 3);

    // Bonus VHS pickup with radial spotlight & sparkle
    if (bonusVhs) {
      const bob = Math.sin(t * 7) * 3;
      const pulse = 1 + Math.sin(t * 9) * 0.12;
      const vAura = ctx.createRadialGradient(bonusVhs.x, bonusVhs.y, 2, bonusVhs.x, bonusVhs.y, 22 * pulse);
      vAura.addColorStop(0, "rgba(255, 210, 76, 0.6)");
      vAura.addColorStop(1, "rgba(255, 210, 76, 0)");
      ctx.fillStyle = vAura;
      ctx.beginPath();
      ctx.arc(bonusVhs.x, bonusVhs.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      api.drawSprite(api.imgs.vhsFresh, bonusVhs.x, bonusVhs.y + 12 + bob, 28, false, Math.sin(t * 5) * 0.08);
    }

    // Dust puffs behind Timber
    for (let i = 0; i < dustPuffs.length; i++) {
      const p = dustPuffs[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.75;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Customers with lively squash-and-stretch walking bobbles & panic glow
    const frightBlink = frightTimer > 0 && frightTimer < 2.0 && Math.floor(t * 10) % 2 === 0;
    customers.forEach((c) => {
      if (c.state === "returning") {
        // Gleaming PAID receipt zipping back to checkout
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(Math.sin(t * 20) * 0.18);
        ctx.fillStyle = "rgba(78, 242, 184, 0.35)";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4ef2b8";
        ctx.fillRect(-9, -11, 18, 22);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-9, -11, 18, 22);
        ctx.fillStyle = "#0b0f24";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("$$", 0, 3);
        ctx.restore();
        return;
      }

      const scared = frightTimer > 0 && c.state === "roam";
      const stride = Math.sin(c.bob);
      const lift = Math.abs(stride) * -3.4;
      const sx = scared ? 1 + Math.sin(t * 28 + c.bob) * 0.08 : 1 - Math.abs(stride) * 0.05;
      const sy = scared ? 1 - Math.sin(t * 28 + c.bob) * 0.08 : 1 + Math.abs(stride) * 0.07;
      const waddleTilt = scared ? Math.sin(t * 26 + c.bob) * 0.13 : stride * 0.07;

      // Ground shadow + personality / panic aura ring
      if (scared) {
        const pGlow = ctx.createRadialGradient(c.x, c.y + 4, 2, c.x, c.y + 4, 22);
        pGlow.addColorStop(0, frightBlink ? "rgba(255, 255, 255, 0.72)" : "rgba(56, 189, 248, 0.75)");
        pGlow.addColorStop(0.6, frightBlink ? "rgba(255, 210, 76, 0.35)" : "rgba(37, 99, 235, 0.35)");
        pGlow.addColorStop(1, "rgba(37, 99, 235, 0)");
        ctx.fillStyle = pGlow;
        ctx.beginPath();
        ctx.arc(c.x, c.y + 4, 22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 13, 13, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = c.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 13, 14, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Draw lively customer sprite (sprites naturally face right)
      const flip = c.dir === "left";
      drawSpriteAnimated(
        ctx,
        api.imgs[c.kind],
        c.x,
        c.y + 15 + lift,
        37,
        flip,
        sx,
        sy,
        waddleTilt,
        1
      );

      // Pulsing electric-blue panic overlay & badge when scared
      if (scared) {
        ctx.save();
        const panicPulse = 0.52 + Math.sin(t * 16 + c.bob) * 0.18;
        ctx.fillStyle = frightBlink
          ? `rgba(255, 255, 255, ${panicPulse})`
          : `rgba(37, 99, 235, ${panicPulse})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 2 + lift, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = frightBlink ? "#ffd24c" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp "TAG!" panic badge + exclamation sparks
        ctx.fillStyle = "#081024";
        ctx.fillRect(c.x - 15, c.y - 28 + lift, 30, 11);
        ctx.strokeStyle = frightBlink ? "#ffd24c" : "#38bdf8";
        ctx.lineWidth = 1;
        ctx.strokeRect(c.x - 15, c.y - 28 + lift, 30, 11);
        ctx.fillStyle = frightBlink ? "#ffd24c" : "#ffffff";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("TAG!", c.x, c.y - 19 + lift);
        ctx.restore();
      }
    });

    // Draw Timber with Capcom squash-and-stretch, directional lean/flip, and power-up rush aura + afterimage trail
    if (timber) {
      const rush = frightTimer > 0;

      // Afterimage trail during power-up rush
      if (rush && timberTrail.length > 0) {
        for (let i = 0; i < timberTrail.length; i++) {
          const tr = timberTrail[i];
          const ratio = Math.max(0, tr.life / tr.maxLife);
          // Electric cyan glow ghost
          ctx.fillStyle = `rgba(78, 242, 184, ${ratio * 0.24})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 15, 0, Math.PI * 2);
          ctx.fill();
          drawSpriteAnimated(
            ctx,
            api.imgs.timber,
            tr.x,
            tr.y + 16,
            39,
            !tr.facingLeft,
            1.02,
            0.98,
            0,
            ratio * 0.36
          );
        }
      }

      // Ground shadow + golden spotlight / pulsing electric power-up ring
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.beginPath();
      ctx.ellipse(timber.x, timber.y + 13, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (rush) {
        const ringPulse = 1 + Math.sin(t * 14) * 0.12;
        const elecGlow = ctx.createRadialGradient(timber.x, timber.y, 4, timber.x, timber.y, 26 * ringPulse);
        elecGlow.addColorStop(0, "rgba(78, 242, 184, 0.42)");
        elecGlow.addColorStop(0.65, "rgba(24, 224, 200, 0.22)");
        elecGlow.addColorStop(1, "rgba(24, 224, 200, 0)");
        ctx.fillStyle = elecGlow;
        ctx.beginPath();
        ctx.arc(timber.x, timber.y, 26 * ringPulse, 0, Math.PI * 2);
        ctx.fill();

        // Spinning glowing electric ring around Timber
        ctx.save();
        ctx.translate(timber.x, timber.y + 11);
        ctx.strokeStyle = frightBlink ? "#ffd24c" : "#4ef2b8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 19 * ringPulse, 8 * ringPulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Rotating electric spark nodes on ring
        for (let k = 0; k < 2; k++) {
          const ang = t * 10 + k * Math.PI;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(Math.cos(ang) * 19 * ringPulse - 1.5, Math.sin(ang) * 8 * ringPulse - 1.5, 3, 3);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(255, 210, 76, 0.26)";
        ctx.beginPath();
        ctx.ellipse(timber.x, timber.y + 12, 16, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Energetic stride squash-and-stretch + directional lean into every turn
      const strideSin = Math.sin(timber.walkPhase);
      const hop = timber.moving ? Math.abs(strideSin) * -4.2 : Math.sin(t * 4) * 0.8;
      const stretch = timber.moving ? Math.abs(strideSin) * 0.09 : 0;
      const kickSquash = timber.turnKick * 0.14;
      const scaleX = 1 - stretch + kickSquash;
      const scaleY = 1 + stretch - kickSquash * 0.8;

      let dirTilt = 0;
      if (timber.dir === "left") dirTilt = -0.11;
      else if (timber.dir === "right") dirTilt = 0.11;
      else if (timber.dir === "up") dirTilt = (timber.facingLeft ? 0.09 : -0.09) + strideSin * 0.06;
      else if (timber.dir === "down") dirTilt = (timber.facingLeft ? -0.09 : 0.09) + strideSin * 0.06;

      // timber.png naturally faces LEFT, so flipX = !timber.facingLeft faces right cleanly
      drawSpriteAnimated(
        ctx,
        api.imgs.timber,
        timber.x,
        timber.y + 16 + hop,
        41,
        !timber.facingLeft,
        scaleX,
        scaleY,
        dirTilt,
        1
      );

      // Sleek directional chevron showing buffered next turn
      if (timber.wantDir !== "none" && timber.wantDir !== timber.dir) {
        const wd = DIRS[timber.wantDir];
        const px = timber.x + wd.dx * 21;
        const py = timber.y + wd.dy * 21;
        ctx.fillStyle = "#ffd24c";
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Ready banner
    if (readyTimer > 0) {
      ctx.fillStyle = "rgba(10, 12, 26, 0.84)";
      ctx.fillRect(api.W / 2 - 122, 214, 244, 38);
      ctx.strokeStyle = "#18e0c8";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 122, 214, 244, 38);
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
