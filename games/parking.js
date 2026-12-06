// CABINET #04: MALL PARKING LOT DASH (32-Bit Frogger Tribute)
// Hop Timber across 5 bustling 1994 parking lot lanes and a median sidewalk safe zone
// to reach all 5 glowing Sunrise Plaza Entrance Doors before the 9:00 PM gate drops!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.parking = (function () {
  // 8 Rows from top (0 = Entrance Doors) to bottom (7 = Start Curb)
  const ROW_Y = [68, 118, 162, 206, 250, 296, 342, 396];
  const DOOR_XS = [100, 240, 380, 520, 660];
  const DOOR_HALF_W = 36;
  const HOP_X_STEP = 56;

  // 5 Traffic Lanes (rows 1, 2, 3 above median; rows 5, 6 below median)
  const LANE_SPECS = [
    { row: 1, dir: 1, baseSpeed: 165, kind: "convertible", width: 74, count: 3, gap: 255, msg: "CLIPPED BY TEAL CONVERTIBLE!" },
    { row: 2, dir: -1, baseSpeed: 122, kind: "security", width: 70, count: 3, gap: 255, msg: "BUSTED BY MALL SECURITY!" },
    { row: 3, dir: 1, baseSpeed: 138, kind: "carts", width: 78, count: 3, gap: 250, msg: "SMASHED BY RUNAWAY CARTS!" },
    { row: 5, dir: -1, baseSpeed: 108, kind: "minivan", width: 98, count: 3, gap: 265, msg: "BUMPED BY 1994 MINIVAN!" },
    { row: 6, dir: 1, baseSpeed: 94, kind: "minivan_mix", width: 88, count: 3, gap: 260, msg: "WATCH FOR PARKING TRAFFIC!" },
  ];

  // Rich 32-bit 1994 minivan metallic palettes
  const VAN_PALETTES = [
    { hi: "#b84b62", mid: "#7c2438", dark: "#47111e", trim: "#f2c9d2" }, // Burgundy Pearl
    { hi: "#4a7eb0", mid: "#22456b", dark: "#12263d", trim: "#c5dff7" }, // Midnight Blue
    { hi: "#458c6c", mid: "#265c44", dark: "#123324", trim: "#c2edd9" }, // Hunter Forest Green
    { hi: "#87639e", mid: "#5c3d6e", dark: "#342042", trim: "#e0ccf0" }, // Plum Metallic
  ];

  // Deterministic asphalt speckles so road texture looks crisp and never shimmers
  const ASPHALT_SPECKLES = [];
  for (let i = 0; i < 190; i++) {
    const sx = (i * 97 + (i % 7) * 23) % 760;
    const isUpper = i % 2 === 0;
    const sy = isUpper ? 96 + ((i * 53) % 130) : 274 + ((i * 41) % 92);
    ASPHALT_SPECKLES.push({
      x: sx,
      y: sy,
      w: 1 + (i % 3),
      h: 1 + ((i + 1) % 2),
      light: i % 3 === 0,
    });
  }

  // State
  let timber = null;
  let vehicles = [];
  let dustPuffs = [];
  let doorsFilled = [false, false, false, false, false];
  let gateTimer = 38;
  let gateMax = 38;
  let highestRowReached = 7;
  let medianQuarter = null;
  let holdRepeatTimer = 0;

  function maxTimeForWave(w) {
    return Math.max(22, 40 - (w - 1) * 3);
  }

  function spawnDustPuff(x, y, count, boost) {
    const n = count || 5;
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
      const spd = (boost || 28) + Math.random() * 24;
      dustPuffs.push({
        x: x + Math.cos(ang) * 4,
        y: y + Math.sin(ang) * 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.42 - 8,
        r: 2.5 + Math.random() * 2.5,
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
      });
    }
  }

  function resetTimber(resetTimer) {
    timber = {
      row: 7,
      x: 380,
      y: ROW_Y[7],
      fromX: 380,
      fromY: ROW_Y[7],
      toX: 380,
      toY: ROW_Y[7],
      hopT: 1,
      hopDirX: 0,
      hopDirY: -1,
      landSquash: 0,
      facing: -1, // -1 left (native sprite facing), 1 right (flipped)
      invuln: 0.75,
    };
    highestRowReached = 7;
    if (resetTimer) {
      gateTimer = gateMax;
    }
  }

  function spawnQuarter() {
    medianQuarter = {
      x: 130 + Math.random() * 500,
      y: ROW_Y[4],
      active: true,
    };
  }

  function buildVehicles(wave) {
    vehicles = [];
    const speedMult = 1 + (wave - 1) * 0.14;
    LANE_SPECS.forEach((spec, laneIdx) => {
      const span = 760 + 190;
      const spacing = span / spec.count;
      const offset = Math.random() * spacing;
      for (let i = 0; i < spec.count; i++) {
        let kind = spec.kind;
        let width = spec.width;
        if (kind === "minivan_mix") {
          kind = i % 2 === 0 ? "minivan" : "security";
          width = kind === "minivan" ? 98 : 70;
        }
        vehicles.push({
          row: spec.row,
          y: ROW_Y[spec.row],
          x: -95 + ((offset + i * spacing) % span),
          dir: spec.dir,
          speed: spec.baseSpeed * speedMult * (0.94 + (laneIdx % 2) * 0.08),
          kind,
          width,
          palette: VAN_PALETTES[(i + laneIdx) % VAN_PALETTES.length],
          msg: spec.msg,
          phase: Math.random() * Math.PI * 2,
          wheelSpin: Math.random() * 10,
        });
      }
    });
  }

  function init(api) {
    doorsFilled = [false, false, false, false, false];
    dustPuffs = [];
    gateMax = maxTimeForWave(api.getWave());
    gateTimer = gateMax;
    holdRepeatTimer = 0;
    buildVehicles(api.getWave());
    spawnQuarter();
    resetTimber(true);
  }

  function tryHop(dx, dRow, api) {
    if (!timber || timber.hopT < 0.72) return;
    const nextRow = timber.row + dRow;
    let nextX = timber.x + dx * HOP_X_STEP;
    nextX = Math.max(44, Math.min(api.W - 44, nextX));

    if (nextRow > 7 || nextRow < 0) return;

    // Entering Row 0 (Sunrise Plaza Entrance Doors): must align with an OPEN door
    if (nextRow === 0) {
      let matchedDoor = -1;
      for (let i = 0; i < DOOR_XS.length; i++) {
        if (Math.abs(timber.x - DOOR_XS[i]) <= DOOR_HALF_W + 14) {
          matchedDoor = i;
          break;
        }
      }
      if (matchedDoor === -1 || doorsFilled[matchedDoor]) {
        api.sfx.step();
        api.addPopup(
          timber.x,
          ROW_Y[1] - 24,
          matchedDoor === -1 ? "AIM FOR AN OPEN DOOR!" : "DOOR ALREADY FULL!",
          "#ff9f1c"
        );
        return;
      }
      nextX = DOOR_XS[matchedDoor];
    }

    // Subtle takeoff dust puff
    spawnDustPuff(timber.x, timber.y + 11, 3, 18);

    timber.fromX = timber.x;
    timber.fromY = timber.y;
    timber.row = nextRow;
    timber.toX = nextX;
    timber.toY = ROW_Y[nextRow];
    timber.hopT = 0;
    timber.hopDirX = dx;
    timber.hopDirY = dRow;
    timber.landSquash = 0;
    if (dx !== 0) timber.facing = dx;
    api.sfx.jump();

    // Classic Frogger forward progress bonus
    if (nextRow < highestRowReached && nextRow > 0) {
      highestRowReached = nextRow;
      api.addScore(10);
    }
  }

  function completeDoor(doorIdx, api) {
    doorsFilled[doorIdx] = true;
    const timeBonus = Math.floor(gateTimer) * 5;
    const pts = 200 + timeBonus;
    api.addScore(pts);
    api.sfx.bonus();
    api.addPopup(DOOR_XS[doorIdx], 52, `+${pts} MADE IT INSIDE!`, "#4ef2b8");
    api.spawnParticles(DOOR_XS[doorIdx], 64, "#ffd24c", 16);
    api.spawnParticles(DOOR_XS[doorIdx], 64, "#4ef2b8", 12);

    // Check if all 5 Sunrise Plaza doors are filled -> Wave Clear!
    if (doorsFilled.every(Boolean)) {
      const nextW = api.getWave() + 1;
      api.addScore(500);
      api.setWave(nextW);
      api.sfx.wave();
      api.addPopup(api.W / 2, 185, `+500 ALL 5 DOORS! WAVE ${nextW}`, "#ffd24c");
      api.spawnParticles(api.W / 2, 160, "#ffd24c", 28);
      doorsFilled = [false, false, false, false, false];
      gateMax = maxTimeForWave(nextW);
      buildVehicles(nextW);
      spawnQuarter();
    } else if (!medianQuarter || !medianQuarter.active) {
      if (Math.random() < 0.65) spawnQuarter();
    }
    resetTimber(true);
  }

  function update(dt, api) {
    if (!timber) init(api);
    if (timber.invuln > 0) timber.invuln -= dt;
    if (timber.landSquash > 0) timber.landSquash = Math.max(0, timber.landSquash - dt * 5.2);

    // Update landing & takeoff dust puffs
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const pf = dustPuffs[i];
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.vx *= 0.92;
      pf.r += dt * 7;
      pf.life -= dt;
      if (pf.life <= 0) dustPuffs.splice(i, 1);
    }

    // 9:00 PM Gate Countdown
    gateTimer -= dt;
    if (gateTimer <= 0) {
      gateTimer = gateMax;
      resetTimber(true);
      api.loseLife("9:00 PM MALL GATE DROPPED!");
      return;
    }

    // Smooth hold-to-hop support for keyboard/D-Pad
    const inp = api.input;
    if (inp.up || inp.down || inp.left || inp.right) {
      holdRepeatTimer -= dt;
      if (holdRepeatTimer <= 0) {
        if (inp.up) tryHop(0, -1, api);
        else if (inp.down) tryHop(0, 1, api);
        else if (inp.left) tryHop(-1, 0, api);
        else if (inp.right) tryHop(1, 0, api);
        holdRepeatTimer = 0.17;
      }
    } else {
      holdRepeatTimer = 0.16;
    }

    // Hop interpolation with crisp Nintendo landing squash & dust puff
    if (timber.hopT < 1) {
      timber.hopT = Math.min(1, timber.hopT + dt * 9.0);
      const t = timber.hopT;
      // Smooth ease-out-in motion along ground
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      timber.x = timber.fromX + (timber.toX - timber.fromX) * ease;
      timber.y = timber.fromY + (timber.toY - timber.fromY) * ease;

      if (timber.hopT >= 1) {
        timber.x = timber.toX;
        timber.y = timber.toY;
        timber.landSquash = 1;
        spawnDustPuff(timber.x, timber.y + 12, 6, 36);

        // Arrived at Entrance Door!
        if (timber.row === 0) {
          let doorIdx = 0;
          let bestD = Infinity;
          for (let i = 0; i < DOOR_XS.length; i++) {
            const d = Math.abs(timber.x - DOOR_XS[i]);
            if (d < bestD) { bestD = d; doorIdx = i; }
          }
          completeDoor(doorIdx, api);
          return;
        }
      }
    }

    // Median Bonus Quarter
    if (medianQuarter && medianQuarter.active && timber.row === 4) {
      if (Math.abs(timber.x - medianQuarter.x) < 28) {
        medianQuarter.active = false;
        api.addScore(150);
        api.sfx.coin();
        api.addPopup(medianQuarter.x, ROW_Y[4] - 24, "+150 LOT QUARTER!", "#ffd24c");
        api.spawnParticles(medianQuarter.x, ROW_Y[4], "#ffd24c", 14);
      }
    }

    // Move vehicles & check collisions
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      v.x += v.dir * v.speed * dt;
      v.wheelSpin += v.speed * dt * 0.16;
      if (v.dir > 0 && v.x > api.W + 95) v.x = -95;
      if (v.dir < 0 && v.x < -95) v.x = api.W + 95;

      if (timber.invuln <= 0 && Math.abs(timber.y - v.y) < 18) {
        const halfHit = v.width / 2 - 6;
        if (Math.abs(timber.x - v.x) < halfHit + 12) {
          api.spawnParticles(timber.x, timber.y, "#ff4d6d", 16);
          api.spawnParticles(timber.x, timber.y, "#ffd24c", 10);
          resetTimber(true);
          api.loseLife(v.msg);
          return;
        }
      }
    }
  }

  function drawMallFacade(ctx, api, t) {
    // 32-bit 1994 Sunrise Plaza Mall Exterior Roof & Stucco/Brick Wall
    const wall = ctx.createLinearGradient(0, 0, 0, 94);
    wall.addColorStop(0, "#151b33");
    wall.addColorStop(0.35, "#242e52");
    wall.addColorStop(0.85, "#2f3a63");
    wall.addColorStop(1, "#1a203b");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, api.W, 94);

    // Subtle 32-bit architectural stone/tile blocks on facade
    ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
    for (let by = 38; by < 92; by += 14) {
      const off = ((by / 14) % 2) * 20;
      for (let bx = off; bx < api.W; bx += 40) {
        ctx.fillRect(bx + 1, by + 1, 37, 11);
      }
    }

    // Glowing 1994 Neon Teal & Hot-Coral Tube Trim with soft bloom
    ctx.fillStyle = "rgba(24, 224, 200, 0.22)";
    ctx.fillRect(0, 23, api.W, 10);
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(0, 26, api.W, 3.5);
    ctx.fillStyle = "#c4fff8";
    ctx.fillRect(0, 26.5, api.W, 1);

    ctx.fillStyle = "rgba(255, 77, 109, 0.2)";
    ctx.fillRect(0, 29, api.W, 8);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 31, api.W, 3);
    ctx.fillStyle = "#ffc2ce";
    ctx.fillRect(0, 31.5, api.W, 1);

    // Beveled Backlit Marquee Header
    const mqGrad = ctx.createLinearGradient(200, 2, 200, 24);
    mqGrad.addColorStop(0, "#161f3d");
    mqGrad.addColorStop(1, "#090d1c");
    ctx.fillStyle = mqGrad;
    ctx.fillRect(198, 2, 364, 22);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(198, 2, 364, 22);
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(200, 3, 360, 6);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SUNRISE PLAZA MALL - CLOSES 9:00 PM", api.W / 2, 17);

    // 5 Glowing 32-Bit Entrance Doors
    const gateClosingRatio = gateTimer < 6 ? Math.min(1, (6 - gateTimer) / 6) : 0;
    for (let i = 0; i < DOOR_XS.length; i++) {
      const dx = DOOR_XS[i];
      const filled = doorsFilled[i];
      const left = dx - DOOR_HALF_W;
      const top = 38;
      const w = DOOR_HALF_W * 2;
      const h = 54;

      // Warm awning shadow & metallic doorframe
      ctx.fillStyle = "#0a0f1f";
      ctx.fillRect(left - 5, top - 3, w + 10, h + 5);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(left - 4, top - 2, w + 8, 3);

      // Glowing mall interior behind glass doors
      const glow = ctx.createLinearGradient(0, top, 0, top + h);
      if (filled) {
        glow.addColorStop(0, "#0f473c");
        glow.addColorStop(0.55, "#1f9c82");
        glow.addColorStop(1, "#7affdf");
      } else {
        glow.addColorStop(0, "#153d63");
        glow.addColorStop(0.55, "#42859c");
        glow.addColorStop(1, "#ffe07d");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(left, top, w, h);

      // Diagonal glass specular reflection
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.moveTo(left + 6, top + 2);
      ctx.lineTo(left + 20, top + 2);
      ctx.lineTo(left + 8, top + h - 4);
      ctx.lineTo(left + 2, top + h - 4);
      ctx.closePath();
      ctx.fill();

      // Sliding aluminum glass door mullions
      ctx.strokeStyle = "rgba(235, 248, 255, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left + 2, top + 2, w / 2 - 3, h - 4);
      ctx.strokeRect(left + w / 2 + 1, top + 2, w / 2 - 3, h - 4);

      if (filled) {
        // Safe Timber icon inside door!
        api.drawSprite(api.imgs.timber, dx, top + h - 3, 38);
        ctx.fillStyle = "#082920";
        ctx.fillRect(left + 10, top + 4, w - 20, 13);
        ctx.strokeStyle = "#4ef2b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(left + 10, top + 4, w - 20, 13);
        ctx.fillStyle = "#4ef2b8";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("SAFE!", dx, top + 14);
      } else {
        // Pulsing OPEN neon sign
        ctx.fillStyle = "#0b1326";
        ctx.fillRect(left + 12, top + 5, w - 24, 13);
        const neonOn = Math.floor(t * 4 + i) % 2 === 0;
        ctx.strokeStyle = neonOn ? "#18e0c8" : "#ffd24c";
        ctx.lineWidth = 1;
        ctx.strokeRect(left + 12, top + 5, w - 24, 13);
        ctx.fillStyle = neonOn ? "#7afff0" : "#ffe680";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("OPEN", dx, top + 15);

        // Rolling ribbed metal security gate descending in final 6 seconds
        if (gateClosingRatio > 0) {
          const gateH = Math.floor(h * gateClosingRatio);
          const gGrad = ctx.createLinearGradient(left, top, left + w, top);
          gGrad.addColorStop(0, "#334155");
          gGrad.addColorStop(0.5, "#64748b");
          gGrad.addColorStop(1, "#334155");
          ctx.fillStyle = gGrad;
          ctx.fillRect(left, top, w, gateH);
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1;
          for (let gy = top + 5; gy < top + gateH; gy += 6) {
            ctx.beginPath();
            ctx.moveTo(left, gy);
            ctx.lineTo(left + w, gy);
            ctx.stroke();
          }
          ctx.fillStyle = "#ffd24c";
          ctx.fillRect(left, top + gateH - 3, w, 3);
        }
      }
    }
  }

  function drawRoadAndSidewalks(ctx, api, t) {
    // 1. Upper Textured 32-Bit Asphalt (Lanes 1-3: y 94..228)
    const upRoad = ctx.createLinearGradient(0, 94, 0, 228);
    upRoad.addColorStop(0, "#151926");
    upRoad.addColorStop(0.12, "#23283b");
    upRoad.addColorStop(0.5, "#282e42");
    upRoad.addColorStop(0.88, "#212638");
    upRoad.addColorStop(1, "#141824");
    ctx.fillStyle = upRoad;
    ctx.fillRect(0, 94, api.W, 134);

    // 2. Lower Textured 32-Bit Asphalt (Lanes 5-6: y 272..368)
    const lowRoad = ctx.createLinearGradient(0, 272, 0, 368);
    lowRoad.addColorStop(0, "#141824");
    lowRoad.addColorStop(0.15, "#23293c");
    lowRoad.addColorStop(0.55, "#293045");
    lowRoad.addColorStop(0.88, "#212738");
    lowRoad.addColorStop(1, "#141824");
    ctx.fillStyle = lowRoad;
    ctx.fillRect(0, 272, api.W, 96);

    // Subtle dark tire-wear tracks along each traffic lane
    ctx.fillStyle = "rgba(8, 10, 18, 0.22)";
    [118, 162, 206, 296, 342].forEach((ly) => {
      ctx.fillRect(0, ly - 10, api.W, 5);
      ctx.fillRect(0, ly + 5, api.W, 5);
    });

    // Crisp asphalt aggregate speckles
    for (let i = 0; i < ASPHALT_SPECKLES.length; i++) {
      const sp = ASPHALT_SPECKLES[i];
      ctx.fillStyle = sp.light ? "rgba(210, 224, 255, 0.08)" : "rgba(6, 8, 14, 0.24)";
      ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
    }

    // Warm light spill from Sunrise Plaza doors onto upper asphalt & zebra crosswalks
    DOOR_XS.forEach((dx, i) => {
      const warm = ctx.createRadialGradient(dx, 94, 4, dx, 104, 48);
      warm.addColorStop(0, doorsFilled[i] ? "rgba(78, 242, 184, 0.26)" : "rgba(255, 222, 118, 0.26)");
      warm.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = warm;
      ctx.fillRect(dx - 50, 94, 100, 44);

      // Painted crosswalk zebra bars
      ctx.fillStyle = "rgba(235, 242, 255, 0.22)";
      for (let zx = dx - 26; zx <= dx + 18; zx += 11) {
        ctx.fillRect(zx, 96, 7, 11);
      }
    });

    // Subtle painted angled parking stall edge markings along curb edges
    ctx.save();
    ctx.strokeStyle = "rgba(255, 214, 92, 0.28)";
    ctx.lineWidth = 2;
    for (let x = 22; x < api.W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 224);
      ctx.lineTo(x + 12, 212);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, 276);
      ctx.lineTo(x - 12, 288);
      ctx.stroke();
    }
    ctx.restore();

    // Dashed golden-yellow lane dividers with highlight bevel
    [140, 184, 319].forEach((ly) => {
      for (let x = 14; x < api.W; x += 48) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(x + 1, ly, 25, 4);
        ctx.fillStyle = "#d9a932";
        ctx.fillRect(x, ly - 1.5, 24, 3.5);
        ctx.fillStyle = "#fff1a8";
        ctx.fillRect(x + 1, ly - 1.5, 22, 1);
      }
    });

    // 3. 32-Bit Median Sidewalk Safe Zone (Row 4: y 228..272)
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.fillRect(0, 272, api.W, 5);
    const medGrad = ctx.createLinearGradient(0, 228, 0, 272);
    medGrad.addColorStop(0, "#75809c");
    medGrad.addColorStop(0.5, "#5e6882");
    medGrad.addColorStop(1, "#485169");
    ctx.fillStyle = medGrad;
    ctx.fillRect(0, 228, api.W, 44);

    // Yellow painted safety curbing with 32-bit bevel
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, 228, api.W, 4);
    ctx.fillStyle = "#fff4bd";
    ctx.fillRect(0, 228, api.W, 1.5);
    ctx.fillStyle = "#d99b1e";
    ctx.fillRect(0, 268, api.W, 4);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, 268, api.W, 2);

    // Concrete sidewalk slab joints with specular highlight
    for (let x = 40; x < api.W; x += 64) {
      ctx.fillStyle = "rgba(18, 22, 36, 0.42)";
      ctx.fillRect(x, 232, 2, 36);
      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      ctx.fillRect(x + 2, 232, 1, 36);
    }

    // 32-bit Mall Planter Islands + Warm Lamp Posts on Median
    [48, 712].forEach((px) => {
      // Brick planter border
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.beginPath();
      ctx.arc(px + 2, 252, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8c4235";
      ctx.beginPath();
      ctx.arc(px, 250, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b5614e";
      ctx.beginPath();
      ctx.arc(px - 1, 249, 13.5, 0, Math.PI * 2);
      ctx.fill();
      // Layered foliage
      ctx.fillStyle = "#194d2f";
      ctx.beginPath();
      ctx.arc(px, 250, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2d8a55";
      ctx.beginPath();
      ctx.arc(px - 2, 248, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5ef29e";
      ctx.beginPath();
      ctx.arc(px - 4, 246, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Tiny 90s blossoms
      ctx.fillStyle = "#ff6699";
      ctx.fillRect(px + 2, 247, 3, 3);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(px - 5, 252, 3, 3);
    });

    // Warm subtle lamp pools on median
    [210, 550].forEach((lx) => {
      const lp = ctx.createRadialGradient(lx, 250, 3, lx, 250, 46);
      lp.addColorStop(0, "rgba(255, 234, 156, 0.22)");
      lp.addColorStop(1, "rgba(255, 234, 156, 0)");
      ctx.fillStyle = lp;
      ctx.beginPath();
      ctx.arc(lx, 250, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(lx, 250, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff5bd";
      ctx.beginPath();
      ctx.arc(lx, 250, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Median safe label
    ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SAFE MEDIAN ISLAND", api.W / 2, 254);

    // 4. Bottom Starting Parking Deck with Painted Angled Parking Stripes (y 368..460)
    const botAsphalt = ctx.createLinearGradient(0, 368, 0, 424);
    botAsphalt.addColorStop(0, "#31394f");
    botAsphalt.addColorStop(0.4, "#272e42");
    botAsphalt.addColorStop(1, "#1d2233");
    ctx.fillStyle = botAsphalt;
    ctx.fillRect(0, 368, api.W, 56);

    // Hot-coral curb lip separating traffic from starting bays
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 368, api.W, 4);
    ctx.fillStyle = "#ffb8c6";
    ctx.fillRect(0, 368, api.W, 1.2);

    // Painted Angled 1994 Parking Stripes & Concrete Wheel-Stop Bumpers
    ctx.save();
    for (let x = 28; x < api.W + 30; x += 68) {
      // Cast line shadow
      ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 2, 375);
      ctx.lineTo(x - 18, 421);
      ctx.stroke();

      // Painted golden-yellow angled stall stripe
      ctx.strokeStyle = "rgba(255, 212, 82, 0.72)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 374);
      ctx.lineTo(x - 20, 420);
      ctx.stroke();

      // Concrete parking wheel-stop bumper inside each bay
      if (x + 34 < api.W) {
        const bx = x + 16;
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(bx + 1, 412, 26, 6);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(bx, 410, 26, 6);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(bx, 410, 26, 2);
      }
    }
    ctx.restore();

    // Dark HUD footer dock
    ctx.fillStyle = "#161c2e";
    ctx.fillRect(0, 424, api.W, 36);
    ctx.fillStyle = "#2f3b5c";
    ctx.fillRect(0, 424, api.W, 2);

    // 9:00 PM Gate Countdown Clock Bar (bottom strip)
    const ratio = Math.max(0, Math.min(1, gateTimer / gateMax));
    const secs = Math.ceil(gateTimer);
    const elapsedMin = Math.min(5, Math.floor((1 - ratio) * 5));
    const clockStr = elapsedMin >= 5 ? "9:00 PM" : `8:5${5 + elapsedMin} PM`;
    const urgent = gateTimer < 8;

    ctx.fillStyle = "#0b1021";
    ctx.fillRect(16, 430, api.W - 32, 22);
    ctx.strokeStyle = urgent ? "#ff4d6d" : "#4b5d8f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 430, api.W - 32, 22);

    // Fill bar with subtle gloss
    const barW = Math.floor((api.W - 292) * ratio);
    ctx.fillStyle = urgent
      ? Math.floor(t * 8) % 2 === 0
        ? "#ff4d6d"
        : "#ff9f1c"
      : ratio < 0.45
      ? "#ffd24c"
      : "#18e0c8";
    ctx.fillRect(190, 434, barW, 14);
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(190, 434, barW, 4);

    ctx.fillStyle = urgent ? "#ff4d6d" : "#ffd24c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`9PM GATE: ${secs}s LEFT`, 26, 445);
    ctx.textAlign = "right";
    ctx.fillStyle = urgent ? "#ff4d6d" : "#18e0c8";
    ctx.fillText(clockStr, api.W - 26, 445);
  }

  function drawSpinningWheels(ctx, positions, wheelW, wheelH, spin) {
    const treadOff = Math.floor(spin) % 5;
    positions.forEach(([wx, wy]) => {
      ctx.fillStyle = "#090b10";
      ctx.beginPath();
      ctx.roundRect(wx, wy, wheelW, wheelH, 2);
      ctx.fill();
      // Spinning tread highlights
      ctx.fillStyle = "#3a4256";
      for (let tx = wx + treadOff; tx < wx + wheelW - 1; tx += 5) {
        ctx.fillRect(tx, wy + 1, 2, wheelH - 2);
      }
      // Metallic hub glint on edge
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(wx + wheelW / 2 - 2, wy + (wy < 0 ? 0.5 : wheelH - 1.5), 4, 1);
    });
  }

  function drawHeadlightCones(ctx, frontX, topY, botY, length, spread) {
    const cone = ctx.createLinearGradient(frontX, 0, frontX + length, 0);
    cone.addColorStop(0, "rgba(255, 245, 176, 0.38)");
    cone.addColorStop(0.5, "rgba(255, 238, 145, 0.14)");
    cone.addColorStop(1, "rgba(255, 238, 145, 0)");
    ctx.fillStyle = cone;

    [topY, botY].forEach((ly) => {
      ctx.beginPath();
      ctx.moveTo(frontX - 1, ly - 2.5);
      ctx.lineTo(frontX + length, ly - spread);
      ctx.lineTo(frontX + length, ly + spread);
      ctx.lineTo(frontX - 1, ly + 2.5);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawTaillightGlow(ctx, rearX, topY, botY) {
    [topY, botY].forEach((ly) => {
      const tg = ctx.createRadialGradient(rearX - 2, ly, 1, rearX - 4, ly, 11);
      tg.addColorStop(0, "rgba(255, 42, 85, 0.65)");
      tg.addColorStop(1, "rgba(255, 42, 85, 0)");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(rearX - 4, ly, 11, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawVehicle(ctx, v, t) {
    ctx.save();
    ctx.translate(v.x, v.y);
    if (v.dir < 0) ctx.scale(-1, 1); // Always draw facing RIGHT, mirror if moving LEFT

    const hw = v.width / 2;

    if (v.kind === "minivan") {
      const p = v.palette;
      // Glowing warm headlight cones & crimson taillight bloom
      drawHeadlightCones(ctx, hw, -8.5, 8.5, 46, 11);
      drawTaillightGlow(ctx, -hw, -8.5, 8.5);

      // Soft angled cast shadow
      ctx.fillStyle = "rgba(4, 6, 14, 0.52)";
      ctx.beginPath();
      ctx.roundRect(-hw + 3, -12, v.width + 2, 31, 6);
      ctx.fill();

      // Spinning wheels
      drawSpinningWheels(
        ctx,
        [
          [-hw + 12, -17.5],
          [hw - 29, -17.5],
          [-hw + 12, 12.5],
          [hw - 29, 12.5],
        ],
        16,
        5,
        v.wheelSpin
      );

      // Side mirrors
      ctx.fillStyle = p.dark;
      ctx.fillRect(hw - 24, -17, 5, 4);
      ctx.fillRect(hw - 24, 13, 5, 4);

      // 32-bit Bevel-Shaded Minivan Body
      const bodyGrad = ctx.createLinearGradient(0, -14, 0, 14);
      bodyGrad.addColorStop(0, p.hi);
      bodyGrad.addColorStop(0.24, p.mid);
      bodyGrad.addColorStop(0.76, p.mid);
      bodyGrad.addColorStop(1, p.dark);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-hw, -14, v.width, 28, [4, 7, 7, 4]);
      ctx.fill();

      // Iconic 1994 Faux Wood-Grain Side Paneling with oak grain & chrome molding
      const woodLen = v.width - 20;
      [-13.5, 9.5].forEach((wy) => {
        ctx.fillStyle = "#a36329";
        ctx.fillRect(-hw + 6, wy, woodLen, 4);
        ctx.fillStyle = "#c98744";
        ctx.fillRect(-hw + 6, wy + 1, woodLen, 1.6);
        ctx.fillStyle = "#6e3d13";
        ctx.fillRect(-hw + 12, wy + 2.5, woodLen * 0.4, 0.8);
        ctx.fillRect(-hw + 44, wy + 0.6, woodLen * 0.3, 0.8);
      });
      // Chrome side molding trim
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-hw + 6, -9.2, woodLen, 1.2);
      ctx.fillRect(-hw + 6, 8.2, woodLen, 1.2);

      // Beveled Roof Panel & Chrome Roof Luggage Rack
      const roofGrad = ctx.createLinearGradient(0, -9, 0, 9);
      roofGrad.addColorStop(0, p.trim);
      roofGrad.addColorStop(0.2, p.hi);
      roofGrad.addColorStop(0.85, p.mid);
      roofGrad.addColorStop(1, p.dark);
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.roundRect(-hw + 10, -8.5, v.width - 37, 17, 3);
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-hw + 14, -6.5, v.width - 45, 13);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(-hw + 26, -6.5, 2, 13);
      ctx.fillRect(-hw + 46, -6.5, 2, 13);

      // Reflective Front & Rear Glass Windshields
      const glassGrad = ctx.createLinearGradient(hw - 25, -10, hw - 11, 10);
      glassGrad.addColorStop(0, "#1c334d");
      glassGrad.addColorStop(0.45, "#5eb8e8");
      glassGrad.addColorStop(0.7, "#b8ecff");
      glassGrad.addColorStop(1, "#1b334f");
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(hw - 25, -10.5, 13, 21, [2, 4, 4, 2]);
      ctx.fill();
      // Diagonal glass glare streak
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.moveTo(hw - 22, -9.5);
      ctx.lineTo(hw - 17, -9.5);
      ctx.lineTo(hw - 21, 5);
      ctx.lineTo(hw - 24, 5);
      ctx.closePath();
      ctx.fill();

      // Rear tinted glass
      ctx.fillStyle = "#223b57";
      ctx.fillRect(-hw + 3, -9.5, 5, 19);
      ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
      ctx.fillRect(-hw + 4, -7.5, 2, 7);

      // Chrome front & rear bumpers
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(hw - 2, -12, 2.5, 24);
      ctx.fillRect(-hw - 0.5, -12, 2, 24);

      // Glowing Headlights & Red Taillights
      ctx.fillStyle = "#fff8b8";
      ctx.fillRect(hw - 3.5, -11, 4, 5.5);
      ctx.fillRect(hw - 3.5, 5.5, 4, 5.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(hw - 2, -10, 2, 3.5);
      ctx.fillRect(hw - 2, 6.5, 2, 3.5);

      ctx.fillStyle = "#ff2a55";
      ctx.fillRect(-hw - 1, -11, 3.5, 5.5);
      ctx.fillRect(-hw - 1, 5.5, 3.5, 5.5);
      ctx.fillStyle = "#ff99ad";
      ctx.fillRect(-hw - 0.5, -10, 1.5, 3.5);
      ctx.fillRect(-hw - 0.5, 6.5, 1.5, 3.5);

      // Crisp 32-bit outline
      ctx.strokeStyle = "#0b0e18";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-hw, -14, v.width, 28, [4, 7, 7, 4]);
      ctx.stroke();
    } else if (v.kind === "convertible") {
      // Gleaming 32-Bit Teal Sports Convertible!
      drawHeadlightCones(ctx, hw, -7.5, 7.5, 48, 10);
      drawTaillightGlow(ctx, -hw, -7.5, 7.5);

      // Cast shadow
      ctx.fillStyle = "rgba(4, 6, 14, 0.5)";
      ctx.beginPath();
      ctx.roundRect(-hw + 3, -10, v.width + 2, 27, 7);
      ctx.fill();

      // Spinning sport wheels
      drawSpinningWheels(
        ctx,
        [
          [-hw + 9, -15.5],
          [hw - 24, -15.5],
          [-hw + 9, 11.5],
          [hw - 24, 11.5],
        ],
        15,
        4.5,
        v.wheelSpin * 1.25
      );

      // Sculpted Metallic Teal Chassis
      const tealGrad = ctx.createLinearGradient(0, -12, 0, 12);
      tealGrad.addColorStop(0, "#7afff0");
      tealGrad.addColorStop(0.22, "#14b8a6");
      tealGrad.addColorStop(0.74, "#0d9488");
      tealGrad.addColorStop(1, "#074d48");
      ctx.fillStyle = tealGrad;
      ctx.beginPath();
      ctx.roundRect(-hw, -12, v.width, 24, [5, 10, 10, 5]);
      ctx.fill();

      // Twin 90s racing stripes & hood specular highlight
      ctx.fillStyle = "rgba(220, 255, 250, 0.7)";
      ctx.fillRect(-hw + 6, -3, v.width - 11, 2);
      ctx.fillRect(-hw + 6, 1, v.width - 11, 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.fillRect(hw - 18, -9, 12, 4);

      // Open Tan Leather Interior, Bucket Seats & 90s Driver
      ctx.fillStyle = "#7a5330";
      ctx.beginPath();
      ctx.roundRect(-hw + 12, -9.5, 28, 19, 3);
      ctx.fill();
      ctx.fillStyle = "#c99b6d";
      ctx.fillRect(-hw + 14, -8, 10, 7); // Left seat
      ctx.fillRect(-hw + 14, 1, 10, 7);  // Right seat
      // Dashboard & steering wheel
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-hw + 34, -8.5, 5, 17);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-hw + 32, -4.5, 3, 0, Math.PI * 2);
      ctx.stroke();
      // Driver head, wind-blown hair & golden shades
      ctx.fillStyle = "#f2c197";
      ctx.beginPath();
      ctx.arc(-hw + 24, -4.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3b2314";
      ctx.beginPath();
      ctx.arc(-hw + 22.5, -4.5, 4, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
      ctx.fillStyle = "#111827";
      ctx.fillRect(-hw + 26, -7, 2.5, 5);

      // Angled Reflective Glass Windshield
      const wGrad = ctx.createLinearGradient(hw - 26, -10, hw - 18, 10);
      wGrad.addColorStop(0, "#7dd3fc");
      wGrad.addColorStop(0.5, "#e0f7ff");
      wGrad.addColorStop(1, "#38bdf8");
      ctx.fillStyle = wGrad;
      ctx.fillRect(hw - 25, -10, 7, 20);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(hw - 25, -10, 7, 20);

      // Aerodynamic Rear Wing Spoiler
      ctx.fillStyle = "#084c47";
      ctx.fillRect(-hw + 1, -12, 6, 24);
      ctx.fillStyle = "#5eead4";
      ctx.fillRect(-hw + 2, -11, 2, 22);

      // Headlights & Taillights
      ctx.fillStyle = "#fffde0";
      ctx.fillRect(hw - 3.5, -9.5, 4, 4.5);
      ctx.fillRect(hw - 3.5, 5, 4, 4.5);
      ctx.fillStyle = "#ff2a55";
      ctx.fillRect(-hw - 1, -9.5, 3, 4.5);
      ctx.fillRect(-hw - 1, 5, 3, 4.5);

      ctx.strokeStyle = "#082927";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-hw, -12, v.width, 24, [5, 10, 10, 5]);
      ctx.stroke();
    } else if (v.kind === "security") {
      // 32-Bit Mall Security Golf Cart with Flashing Red/Blue Light-Bar!
      drawHeadlightCones(ctx, hw, -7.5, 7.5, 38, 9);
      drawTaillightGlow(ctx, -hw, -7.5, 7.5);

      // Soft ground shadow
      ctx.fillStyle = "rgba(4, 6, 14, 0.48)";
      ctx.beginPath();
      ctx.roundRect(-hw + 3, -11, v.width + 2, 28, 6);
      ctx.fill();

      // Spinning cart wheels
      drawSpinningWheels(
        ctx,
        [
          [-hw + 8, -16],
          [hw - 20, -16],
          [-hw + 8, 12],
          [hw - 20, 12],
        ],
        12,
        4,
        v.wheelSpin * 1.15
      );

      // Beveled Glossy White Chassis
      const cartGrad = ctx.createLinearGradient(0, -13, 0, 13);
      cartGrad.addColorStop(0, "#ffffff");
      cartGrad.addColorStop(0.5, "#e2e8f0");
      cartGrad.addColorStop(1, "#94a3b8");
      ctx.fillStyle = cartGrad;
      ctx.beginPath();
      ctx.roundRect(-hw, -13, v.width, 26, 5);
      ctx.fill();

      // Royal Blue SECURITY side stripes & gold badge accent
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(-hw + 3, -12, v.width - 7, 3.5);
      ctx.fillRect(-hw + 3, 8.5, v.width - 7, 3.5);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-hw + 3, -8.5, v.width - 7, 1.2);
      ctx.fillRect(-hw + 3, 7.3, v.width - 7, 1.2);

      // Front tinted Plexiglas windshield
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(hw - 16, -9.5, 5, 19);
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(hw - 15, -8, 2, 8);

      // Beveled Roof Canopy with 4 corner metal posts
      const roofG = ctx.createLinearGradient(0, -10, 0, 10);
      roofG.addColorStop(0, "#f8fafc");
      roofG.addColorStop(0.6, "#cbd5e1");
      roofG.addColorStop(1, "#94a3b8");
      ctx.fillStyle = roofG;
      ctx.beginPath();
      ctx.roundRect(-hw + 7, -10, v.width - 23, 20, 3);
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Gold badge star in center of roof
      ctx.fillStyle = "#eab308";
      ctx.beginPath();
      ctx.arc(-14, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(-15, -1, 2, 2);

      // Dual Flashing Red / Blue Rooftop Light-Bar!
      const redPhase = Math.floor(t * 14 + v.phase) % 2 === 0;
      const barX = 1;
      // Alternating neon strobe pools across asphalt
      const redHalo = ctx.createRadialGradient(barX, -6, 2, barX, -6, redPhase ? 26 : 10);
      redHalo.addColorStop(0, redPhase ? "rgba(255, 42, 85, 0.52)" : "rgba(255, 42, 85, 0.14)");
      redHalo.addColorStop(1, "rgba(255, 42, 85, 0)");
      ctx.fillStyle = redHalo;
      ctx.beginPath();
      ctx.arc(barX, -6, 26, 0, Math.PI * 2);
      ctx.fill();

      const blueHalo = ctx.createRadialGradient(barX, 6, 2, barX, 6, !redPhase ? 26 : 10);
      blueHalo.addColorStop(0, !redPhase ? "rgba(56, 189, 248, 0.56)" : "rgba(56, 189, 248, 0.14)");
      blueHalo.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = blueHalo;
      ctx.beginPath();
      ctx.arc(barX, 6, 26, 0, Math.PI * 2);
      ctx.fill();

      // Light-bar metallic mount & dual lenses
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(barX - 3, -9.5, 6, 19);
      ctx.fillStyle = redPhase ? "#ff2a55" : "#881337";
      ctx.fillRect(barX - 2.5, -8.5, 5, 7);
      ctx.fillStyle = !redPhase ? "#38bdf8" : "#1e3a8a";
      ctx.fillRect(barX - 2.5, 1.5, 5, 7);
      // Bright white hot core on active bulb
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(barX - 1.5, redPhase ? -6.5 : 3.5, 3, 3);

      // Headlights & Taillights
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(hw - 3, -9.5, 3.5, 4.5);
      ctx.fillRect(hw - 3, 5, 3.5, 4.5);
      ctx.fillStyle = "#ff2a55";
      ctx.fillRect(-hw - 1, -9.5, 3, 4.5);
      ctx.fillRect(-hw - 1, 5, 3, 4.5);

      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-hw, -13, v.width, 26, 5);
      ctx.stroke();
    } else {
      // Detailed Metallic Shopping Cart Train (3 nested 32-bit wire carts!)
      const rattle = Math.sin(t * 26 + v.phase) * 1.4;
      ctx.translate(0, rattle);

      // Ground cast shadow under train
      ctx.fillStyle = "rgba(4, 6, 14, 0.42)";
      ctx.beginPath();
      ctx.roundRect(-hw + 3, -9, v.width + 2, 24, 4);
      ctx.fill();

      const cartCount = 3;
      const stepX = 20;
      for (let c = 0; c < cartCount; c++) {
        const cx = -hw + 16 + c * stepX;

        // Spinning rubber caster wheels tucked underneath corners
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(cx - 11, -12, 4, 2.5);
        ctx.fillRect(cx + 8, -12, 4, 2.5);
        ctx.fillRect(cx - 11, 9.5, 4, 2.5);
        ctx.fillRect(cx + 8, 9.5, 4, 2.5);

        // Semi-transparent metallic interior with subtle chrome gradient
        const basketG = ctx.createLinearGradient(cx - 14, -10, cx + 14, 10);
        basketG.addColorStop(0, "rgba(226, 232, 240, 0.36)");
        basketG.addColorStop(0.5, "rgba(148, 163, 184, 0.2)");
        basketG.addColorStop(1, "rgba(241, 245, 249, 0.4)");
        ctx.fillStyle = basketG;
        ctx.beginPath();
        ctx.moveTo(cx - 14, -10.5);
        ctx.lineTo(cx + 15, -8.5);
        ctx.lineTo(cx + 15, 8.5);
        ctx.lineTo(cx - 14, 10.5);
        ctx.closePath();
        ctx.fill();

        // Fine chrome wire mesh grid
        ctx.strokeStyle = "rgba(203, 213, 225, 0.72)";
        ctx.lineWidth = 1;
        for (let gx = cx - 9; gx <= cx + 11; gx += 5) {
          ctx.beginPath();
          ctx.moveTo(gx, -9.5);
          ctx.lineTo(gx, 9.5);
          ctx.stroke();
        }
        [-4.5, 0, 4.5].forEach((gy) => {
          ctx.beginPath();
          ctx.moveTo(cx - 14, gy);
          ctx.lineTo(cx + 15, gy);
          ctx.stroke();
        });

        // Thick beveled chrome top rim
        ctx.strokeStyle = "#f1f5f9";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 14, -10.5);
        ctx.lineTo(cx + 15, -8.5);
        ctx.lineTo(cx + 15, 8.5);
        ctx.lineTo(cx - 14, 10.5);
        ctx.closePath();
        ctx.stroke();

        // Red plastic child-seat flap & ergonomic push handle
        ctx.fillStyle = "#b91c1c";
        ctx.fillRect(cx - 13, -8, 5, 16);
        ctx.fillStyle = "#ff4d6d";
        ctx.fillRect(cx - 17, -11.5, 4.5, 23);
        ctx.fillStyle = "#ffc2ce";
        ctx.fillRect(cx - 16.5, -10, 1.5, 20);
      }

      // Dynamic motion streaks trailing runaway carts
      ctx.strokeStyle = "rgba(226, 242, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw - 4, -7);
      ctx.lineTo(-hw - 19, -7);
      ctx.moveTo(-hw - 6, 0);
      ctx.lineTo(-hw - 15, 0);
      ctx.moveTo(-hw - 4, 7);
      ctx.lineTo(-hw - 18, 7);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawDustPuffs(ctx) {
    for (let i = 0; i < dustPuffs.length; i++) {
      const pf = dustPuffs[i];
      const alpha = Math.max(0, (pf.life / pf.maxLife) * 0.65);
      ctx.fillStyle = `rgba(226, 232, 245, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTimber(ctx, api, t) {
    if (!timber) return;
    const blink = timber.invuln > 0 && Math.floor(t * 18) % 2 === 0;
    if (blink) return;

    const isHopping = timber.hopT < 1;
    const hopSin = isHopping ? Math.sin(timber.hopT * Math.PI) : 0;
    const hopArc = hopSin * 20;

    // Nintendo-style squash & stretch!
    let scaleX = 1;
    let scaleY = 1;
    let idleBob = 0;

    if (isHopping) {
      // Takeoff stretch -> apex float -> pre-land anticipation
      const stretch = hopSin * 0.22;
      scaleX = 1 - stretch * 0.72;
      scaleY = 1 + stretch;
    } else if (timber.landSquash > 0) {
      // Crisp elastic landing squash & spring back
      const sq = Math.sin(timber.landSquash * Math.PI) * 0.24;
      scaleX = 1 + sq;
      scaleY = 1 - sq * 0.85;
    } else {
      // Subtle lively breathing idle pulse while waiting on curb/median
      const breath = Math.sin(t * 7.5);
      scaleX = 1 + breath * 0.03;
      scaleY = 1 - breath * 0.03;
      idleBob = Math.abs(breath) * 1.4;
    }

    // Dynamic hop lean tilt
    let tilt = 0;
    if (isHopping) {
      if (timber.hopDirX !== 0) {
        tilt = timber.hopDirX * 0.17 * hopSin;
      } else {
        tilt = (timber.facing > 0 ? 1 : -1) * 0.09 * Math.sin(timber.hopT * Math.PI * 2);
      }
    }

    // Hop shadow separating underneath on pavement (shrinks & fades as Timber rises)
    const shadowScale = Math.max(0.52, 1 - hopSin * 0.42);
    const shadowAlpha = Math.max(0.22, 0.52 - hopSin * 0.24);
    ctx.fillStyle = `rgba(4, 6, 14, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(timber.x, timber.y + 12, 17 * shadowScale, 5.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw api.imgs.timber with squash-and-stretch + directional facing flip
    const img = api.imgs.timber;
    const drawH = 44;
    const footY = timber.y + 14 - hopArc - idleBob;
    const flipX = timber.facing > 0; // Native timber.png faces left, so flip when moving right

    if (img && img.complete && img.naturalWidth) {
      const ratio = drawH / img.naturalHeight;
      const drawW = img.naturalWidth * ratio;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // Anchor pivot at Timber's feet so squash-and-stretch grounds cleanly!
      ctx.translate(timber.x, footY);
      if (tilt) ctx.rotate(tilt);
      ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    } else {
      api.drawSprite(img, timber.x, footY, drawH, flipX, tilt);
    }
  }

  function draw(ctx, api) {
    const t = api.getTime();
    drawMallFacade(ctx, api, t);
    drawRoadAndSidewalks(ctx, api, t);

    // Bonus Median Quarter with 32-bit glint
    if (medianQuarter && medianQuarter.active) {
      const qx = medianQuarter.x;
      const qy = medianQuarter.y + Math.sin(t * 7) * 2.8;
      // Warm glow halo
      const qGlow = ctx.createRadialGradient(qx, qy, 2, qx, qy, 17);
      qGlow.addColorStop(0, "rgba(255, 210, 76, 0.48)");
      qGlow.addColorStop(1, "rgba(255, 210, 76, 0)");
      ctx.fillStyle = qGlow;
      ctx.beginPath();
      ctx.arc(qx, qy, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(qx, medianQuarter.y + 11, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const spinW = Math.max(0.42, Math.abs(Math.cos(t * 4.2)));
      ctx.save();
      ctx.translate(qx, qy);
      ctx.scale(spinW, 1);
      ctx.fillStyle = "#ffd24c";
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff8c4";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#5c3b00";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("25c", 0, 3);
      ctx.restore();
    }

    // Draw Vehicles
    vehicles.forEach((v) => drawVehicle(ctx, v, t));

    // Draw Hop Dust Puffs & Animated Timber
    drawDustPuffs(ctx);
    drawTimber(ctx, api, t);
  }

  function onKeyDown(key, api) {
    holdRepeatTimer = 0.22;
    if (key === "ArrowUp" || key === "w" || key === "W" || key === " " || key === "Enter") {
      tryHop(0, -1, api);
    } else if (key === "ArrowDown" || key === "s" || key === "S") {
      tryHop(0, 1, api);
    } else if (key === "ArrowLeft" || key === "a" || key === "A") {
      tryHop(-1, 0, api);
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      tryHop(1, 0, api);
    }
  }

  function onPointerDown(x, y, api) {
    if (!timber) return;
    const dx = x - timber.x;
    const dy = y - timber.y;
    if (Math.abs(dy) >= Math.abs(dx) * 0.8) {
      tryHop(0, dy < 0 ? -1 : 1, api);
    } else {
      tryHop(dx < 0 ? -1 : 1, 0, api);
    }
  }

  return {
    hint: "Desktop: Arrows/WASD Hop Lanes | Mobile/Tablet: Tap Above/Below/Left/Right of Timber, or use D-Pad!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
