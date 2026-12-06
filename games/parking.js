// CABINET #04: MALL PARKING LOT DASH (16-Bit Frogger Tribute)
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
    { row: 1, dir: 1, baseSpeed: 165, kind: "convertible", width: 72, count: 3, gap: 255, msg: "CLIPPED BY TEAL CONVERTIBLE!" },
    { row: 2, dir: -1, baseSpeed: 122, kind: "security", width: 68, count: 3, gap: 255, msg: "BUSTED BY MALL SECURITY!" },
    { row: 3, dir: 1, baseSpeed: 138, kind: "carts", width: 74, count: 3, gap: 250, msg: "SMASHED BY RUNAWAY CARTS!" },
    { row: 5, dir: -1, baseSpeed: 108, kind: "minivan", width: 96, count: 3, gap: 265, msg: "BUMPED BY 1994 MINIVAN!" },
    { row: 6, dir: 1, baseSpeed: 94, kind: "minivan_mix", width: 84, count: 3, gap: 260, msg: "WATCH FOR PARKING TRAFFIC!" },
  ];

  const VAN_COLORS = ["#7c2438", "#22456b", "#265c44", "#5c3d6e"];

  // State
  let timber = null;
  let vehicles = [];
  let doorsFilled = [false, false, false, false, false];
  let gateTimer = 38;
  let gateMax = 38;
  let highestRowReached = 7;
  let medianQuarter = null;
  let holdRepeatTimer = 0;

  function maxTimeForWave(w) {
    return Math.max(22, 40 - (w - 1) * 3);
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
      facing: 0, // -1 left, 1 right, 0 up/down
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
      const span = 760 + 180;
      const spacing = span / spec.count;
      const offset = Math.random() * spacing;
      for (let i = 0; i < spec.count; i++) {
        let kind = spec.kind;
        let width = spec.width;
        if (kind === "minivan_mix") {
          kind = i % 2 === 0 ? "minivan" : "security";
          width = kind === "minivan" ? 96 : 68;
        }
        vehicles.push({
          row: spec.row,
          y: ROW_Y[spec.row],
          x: -90 + ((offset + i * spacing) % span),
          dir: spec.dir,
          speed: spec.baseSpeed * speedMult * (0.94 + (laneIdx % 2) * 0.08),
          kind,
          width,
          color: VAN_COLORS[(i + laneIdx) % VAN_COLORS.length],
          msg: spec.msg,
          phase: Math.random() * Math.PI * 2,
        });
      }
    });
  }

  function init(api) {
    doorsFilled = [false, false, false, false, false];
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
        api.addPopup(timber.x, ROW_Y[1] - 24, matchedDoor === -1 ? "AIM FOR AN OPEN DOOR!" : "DOOR ALREADY FULL!", "#ff9f1c");
        return;
      }
      nextX = DOOR_XS[matchedDoor];
    }

    timber.fromX = timber.x;
    timber.fromY = timber.y;
    timber.row = nextRow;
    timber.toX = nextX;
    timber.toY = ROW_Y[nextRow];
    timber.hopT = 0;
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

    // Hop interpolation
    if (timber.hopT < 1) {
      timber.hopT = Math.min(1, timber.hopT + dt * 9.5);
      const t = timber.hopT;
      timber.x = timber.fromX + (timber.toX - timber.fromX) * t;
      timber.y = timber.fromY + (timber.toY - timber.fromY) * t;

      // Arrived at Entrance Door!
      if (timber.hopT >= 1 && timber.row === 0) {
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
      if (v.dir > 0 && v.x > api.W + 90) v.x = -90;
      if (v.dir < 0 && v.x < -90) v.x = api.W + 90;

      if (timber.invuln <= 0 && Math.abs(timber.y - v.y) < 18) {
        const halfHit = v.width / 2 - 5;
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
    // 1994 Sunrise Plaza Mall Exterior Roof & Wall
    const wall = ctx.createLinearGradient(0, 0, 0, 94);
    wall.addColorStop(0, "#1c2340");
    wall.addColorStop(1, "#2a3357");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, api.W, 94);

    // Neon teal & hot-coral 1994 mall trim stripe
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(0, 26, api.W, 4);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 31, api.W, 3);

    // Marquee Header
    ctx.fillStyle = "#0e1326";
    ctx.fillRect(205, 3, 350, 21);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(205, 3, 350, 21);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SUNRISE PLAZA MALL - CLOSES 9:00 PM", api.W / 2, 18);

    // 5 Glowing Entrance Doors
    const gateClosingRatio = gateTimer < 6 ? Math.min(1, (6 - gateTimer) / 6) : 0;
    for (let i = 0; i < DOOR_XS.length; i++) {
      const dx = DOOR_XS[i];
      const filled = doorsFilled[i];
      const left = dx - DOOR_HALF_W;
      const top = 38;
      const w = DOOR_HALF_W * 2;
      const h = 54;

      // Exterior brick frame
      ctx.fillStyle = "#0b1022";
      ctx.fillRect(left - 4, top - 2, w + 8, h + 4);

      // Glowing mall interior behind glass doors
      const glow = ctx.createLinearGradient(0, top, 0, top + h);
      if (filled) {
        glow.addColorStop(0, "#15574a");
        glow.addColorStop(1, "#4ef2b8");
      } else {
        glow.addColorStop(0, "#194f75");
        glow.addColorStop(1, "#ffd24c");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(left, top, w, h);

      // Sliding glass door mullions
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left + 2, top + 2, w / 2 - 3, h - 4);
      ctx.strokeRect(left + w / 2 + 1, top + 2, w / 2 - 3, h - 4);

      if (filled) {
        // Safe Timber icon inside door!
        api.drawSprite(api.imgs.timber, dx, top + h - 4, 38);
        ctx.fillStyle = "#082920";
        ctx.fillRect(left + 10, top + 4, w - 20, 13);
        ctx.fillStyle = "#4ef2b8";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("SAFE!", dx, top + 14);
      } else {
        // Pulsing OPEN neon sign
        ctx.fillStyle = "#0c1428";
        ctx.fillRect(left + 12, top + 5, w - 24, 13);
        ctx.fillStyle = Math.floor(t * 4 + i) % 2 === 0 ? "#18e0c8" : "#ffd24c";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("OPEN", dx, top + 15);

        // Rolling metal security gate descending in final 6 seconds!
        if (gateClosingRatio > 0) {
          const gateH = Math.floor(h * gateClosingRatio);
          ctx.fillStyle = "#475569";
          ctx.fillRect(left, top, w, gateH);
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1;
          for (let gy = top + 6; gy < top + gateH; gy += 6) {
            ctx.beginPath();
            ctx.moveTo(left, gy);
            ctx.lineTo(left + w, gy);
            ctx.stroke();
          }
        }
      }
    }
  }

  function drawRoadAndSidewalks(ctx, api, t) {
    // Upper asphalt (Lanes 1-3: y 94..228)
    ctx.fillStyle = "#1c202e";
    ctx.fillRect(0, 94, api.W, 134);
    // Lower asphalt (Lanes 5-6: y 272..368)
    ctx.fillStyle = "#1c202e";
    ctx.fillRect(0, 272, api.W, 96);

    // Asphalt lane dashed markings
    ctx.fillStyle = "#d9b343";
    [140, 184, 319].forEach((ly) => {
      for (let x = 14; x < api.W; x += 48) {
        ctx.fillRect(x, ly - 1.5, 24, 3);
      }
    });

    // Crosswalk stripes at entry bays
    ctx.fillStyle = "rgba(240, 240, 255, 0.14)";
    DOOR_XS.forEach((dx) => {
      ctx.fillRect(dx - 24, 96, 48, 8);
    });

    // Median Sidewalk Safe Zone (Row 4: y 228..272)
    ctx.fillStyle = "#5b647d";
    ctx.fillRect(0, 228, api.W, 44);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, 228, api.W, 4);
    ctx.fillRect(0, 268, api.W, 4);
    // Concrete sidewalk slab joints
    ctx.strokeStyle = "rgba(20, 26, 40, 0.35)";
    ctx.lineWidth = 1.5;
    for (let x = 40; x < api.W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 232);
      ctx.lineTo(x, 268);
      ctx.stroke();
    }
    // Cute 90s Mall planter islands on median edges
    [48, 712].forEach((px) => {
      ctx.fillStyle = "#2d7a4f";
      ctx.beginPath();
      ctx.arc(px, 250, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4ef2b8";
      ctx.beginPath();
      ctx.arc(px - 3, 247, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Median safe label
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SAFE MEDIAN ISLAND", api.W / 2, 254);

    // Bottom Starting Sidewalk & Parking Bays (y 368..460)
    ctx.fillStyle = "#3a435c";
    ctx.fillRect(0, 368, api.W, 92);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 368, api.W, 4);
    ctx.fillStyle = "#242b3d";
    ctx.fillRect(0, 424, api.W, 36);

    // Parking lot diagonal stripes on lower deck
    ctx.strokeStyle = "rgba(255, 210, 76, 0.35)";
    ctx.lineWidth = 2;
    for (let x = 50; x < api.W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 374);
      ctx.lineTo(x, 422);
      ctx.stroke();
    }

    // 9:00 PM Gate Countdown Clock Bar (bottom strip)
    const ratio = Math.max(0, Math.min(1, gateTimer / gateMax));
    const secs = Math.ceil(gateTimer);
    const elapsedMin = Math.min(5, Math.floor((1 - ratio) * 5));
    const clockStr = elapsedMin >= 5 ? "9:00 PM" : `8:5${5 + elapsedMin} PM`;
    const urgent = gateTimer < 8;

    ctx.fillStyle = "#0e1326";
    ctx.fillRect(16, 430, api.W - 32, 22);
    ctx.strokeStyle = urgent ? "#ff4d6d" : "#4b5d8f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 430, api.W - 32, 22);

    // Fill bar
    const barW = Math.floor((api.W - 292) * ratio);
    ctx.fillStyle = urgent ? (Math.floor(t * 8) % 2 === 0 ? "#ff4d6d" : "#ff9f1c") : ratio < 0.45 ? "#ffd24c" : "#18e0c8";
    ctx.fillRect(190, 434, barW, 14);

    ctx.fillStyle = urgent ? "#ff4d6d" : "#ffd24c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`9PM GATE: ${secs}s LEFT`, 26, 445);
    ctx.textAlign = "right";
    ctx.fillStyle = urgent ? "#ff4d6d" : "#18e0c8";
    ctx.fillText(clockStr, api.W - 26, 445);
  }

  function drawVehicle(ctx, v, t) {
    ctx.save();
    ctx.translate(v.x, v.y);
    if (v.dir < 0) ctx.scale(-1, 1); // Always draw facing RIGHT, mirror if moving LEFT

    const hw = v.width / 2;
    // Soft ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(-hw + 2, -13, v.width, 30);

    if (v.kind === "minivan") {
      // 1994 Wood-Paneled Minivan!
      // Wheels
      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(-hw + 12, -17, 16, 5);
      ctx.fillRect(hw - 28, -17, 16, 5);
      ctx.fillRect(-hw + 12, 12, 16, 5);
      ctx.fillRect(hw - 28, 12, 16, 5);

      // Body
      ctx.fillStyle = v.color;
      ctx.fillRect(-hw, -14, v.width, 28);
      // Iconic 1994 Faux Wood-Grain Side Paneling!
      ctx.fillStyle = "#b57435";
      ctx.fillRect(-hw + 5, -13, v.width - 18, 4);
      ctx.fillRect(-hw + 5, 9, v.width - 18, 4);
      ctx.fillStyle = "#e0b36a";
      ctx.fillRect(-hw + 5, -9, v.width - 18, 1.5);
      ctx.fillRect(-hw + 5, 8, v.width - 18, 1.5);

      // Roof & Roof Rack
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(-hw + 8, -8, v.width - 34, 16);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-hw + 12, -6, v.width - 42, 12);

      // Front Windshield
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(hw - 24, -10, 12, 20);
      // Headlights & Taillights
      ctx.fillStyle = "#fff3a0";
      ctx.fillRect(hw - 3, -11, 4, 6);
      ctx.fillRect(hw - 3, 5, 4, 6);
      // Headlight beam
      ctx.fillStyle = "rgba(255, 245, 160, 0.18)";
      ctx.beginPath();
      ctx.moveTo(hw, -11);
      ctx.lineTo(hw + 26, -18);
      ctx.lineTo(hw + 26, 18);
      ctx.lineTo(hw, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(-hw - 1, -11, 3, 6);
      ctx.fillRect(-hw - 1, 5, 3, 6);
    } else if (v.kind === "convertible") {
      // Sleek 1994 Teal Convertible!
      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(-hw + 8, -15, 14, 4);
      ctx.fillRect(hw - 22, -15, 14, 4);
      ctx.fillRect(-hw + 8, 11, 14, 4);
      ctx.fillRect(hw - 22, 11, 14, 4);

      // Sleek teal chassis
      ctx.fillStyle = "#14b8a6";
      ctx.fillRect(-hw, -12, v.width, 24);
      ctx.fillStyle = "#5eead4";
      ctx.fillRect(-hw + 4, -3, v.width - 8, 6); // 90s center racing stripe

      // Open tan leather interior & pixel driver
      ctx.fillStyle = "#c49a6c";
      ctx.fillRect(-hw + 14, -9, 26, 18);
      ctx.fillStyle = "#3b2314";
      ctx.fillRect(-hw + 20, -6, 8, 6); // driver hair
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-hw + 26, -5, 4, 4); // sunglasses glow

      // Angled windshield & rear spoiler
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(hw - 24, -10, 7, 20);
      ctx.fillStyle = "#0f766e";
      ctx.fillRect(-hw + 2, -11, 5, 22);

      // Bright headlights
      ctx.fillStyle = "#fff9c4";
      ctx.fillRect(hw - 3, -10, 4, 5);
      ctx.fillRect(hw - 3, 5, 4, 5);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(-hw - 1, -10, 3, 5);
      ctx.fillRect(-hw - 1, 5, 3, 5);
    } else if (v.kind === "security") {
      // Flashing Mall Security Golf Cart!
      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(-hw + 8, -16, 12, 4);
      ctx.fillRect(hw - 20, -16, 12, 4);
      ctx.fillRect(-hw + 8, 12, 12, 4);
      ctx.fillRect(hw - 20, 12, 12, 4);

      // White cart chassis with blue SECURITY stripe
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(-hw, -13, v.width, 26);
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(-hw + 3, -12, v.width - 6, 4);
      ctx.fillRect(-hw + 3, 8, v.width - 6, 4);

      // Roof canopy
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-hw + 8, -10, v.width - 22, 20);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-hw + 8, -10, v.width - 22, 20);

      // Flashing Red/Blue Security Strobe Light!
      const redFlash = Math.floor(t * 12 + v.phase) % 2 === 0;
      const beaconCol = redFlash ? "#ff2a55" : "#38bdf8";
      ctx.fillStyle = redFlash ? "rgba(255, 42, 85, 0.28)" : "rgba(56, 189, 248, 0.28)";
      ctx.beginPath();
      ctx.arc(-4, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = beaconCol;
      ctx.fillRect(-8, -4, 8, 8);
      ctx.fillStyle = "#fff";
      ctx.fillRect(-6, -2, 4, 4);

      // Headlights
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(hw - 3, -9, 3, 5);
      ctx.fillRect(hw - 3, 4, 3, 5);
    } else {
      // Runaway Shopping Cart Train (2 nested metallic wire carts!)
      const rattle = Math.sin(t * 24 + v.phase) * 1.4;
      ctx.translate(0, rattle);
      for (let c = 0; c < 2; c++) {
        const cx = -hw + 18 + c * 32;
        // Metal wire basket
        ctx.fillStyle = "rgba(180, 200, 230, 0.25)";
        ctx.fillRect(cx - 16, -10, 32, 20);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 16, -10, 32, 20);
        // Wire grid lines
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        for (let gx = cx - 10; gx <= cx + 10; gx += 6) {
          ctx.beginPath();
          ctx.moveTo(gx, -10);
          ctx.lineTo(gx, 10);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx - 16, 0);
        ctx.lineTo(cx + 16, 0);
        ctx.stroke();
        // Red plastic push handle
        ctx.fillStyle = "#ff4d6d";
        ctx.fillRect(cx - 18, -11, 4, 22);
      }
      // Speed streaks behind runaway carts
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw - 4, -6);
      ctx.lineTo(-hw - 16, -6);
      ctx.moveTo(-hw - 4, 6);
      ctx.lineTo(-hw - 14, 6);
      ctx.stroke();
    }

    ctx.restore();
  }

  function draw(ctx, api) {
    const t = api.getTime();
    drawMallFacade(ctx, api, t);
    drawRoadAndSidewalks(ctx, api, t);

    // Bonus Median Quarter
    if (medianQuarter && medianQuarter.active) {
      const qx = medianQuarter.x;
      const qy = medianQuarter.y + Math.sin(t * 7) * 2.5;
      ctx.fillStyle = "#ffd24c";
      ctx.beginPath();
      ctx.arc(qx, qy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff5b8";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#5c3b00";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("25c", qx, qy + 3);
    }

    // Draw Vehicles
    vehicles.forEach((v) => drawVehicle(ctx, v, t));

    // Draw Timber
    if (timber) {
      const blink = timber.invuln > 0 && Math.floor(t * 18) % 2 === 0;
      if (!blink) {
        const hopArc = timber.hopT < 1 ? Math.sin(timber.hopT * Math.PI) * 14 : 0;
        const tilt = timber.hopT < 1 ? (timber.facing || 1) * 0.1 : 0;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(timber.x, timber.y + 12, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        api.drawSprite(
          api.imgs.timber,
          timber.x,
          timber.y + 14 - hopArc,
          44,
          timber.facing < 0,
          tilt
        );
      }
    }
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
