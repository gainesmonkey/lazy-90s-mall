// CABINET #06: LATE FEE COLLECTOR (16-Bit Paperboy Tribute)
// Timber rides a 1994 BMX down Sunrise Estates, dodging sprinklers, skateboards,
// parked minivans, and barking dogs while chucking bright Red Overdue VHS Notices
// into customer Mailboxes (+150), Front Porches (+75), and Front Windows (+50 gag)!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.latefee = (function () {
  const LAWN_RIGHT = 266;
  const SIDEWALK_LEFT = 266;
  const SIDEWALK_RIGHT = 318;
  const ROAD_LEFT = 318;
  const ROAD_RIGHT = 648;

  const PLAYER_MIN_X = 282;
  const PLAYER_MAX_X = 626;
  const PLAYER_BASE_Y = 360;

  let playerX = 420;
  let playerY = PLAYER_BASE_Y;
  let playerVx = 0;
  let targetX = null;
  let invulnTimer = 0;
  let throwCooldown = 0;
  let throwAnim = 0;
  let wheelPhase = 0;

  let scrollY = 0;
  let roadSpeed = 145;
  let housesSpawned = 0;
  let housesGoal = 9;
  let housesPassed = 0;
  let mailboxesHit = 0;
  let nextHouseDist = 80;
  let obstacleTimer = 1.1;
  let pickupTimer = 4.2;
  let waveBannerTimer = 0;

  let houses = [];
  let notices = [];
  let obstacles = [];
  let pickups = [];
  let roadsideTrees = [];

  const HOUSE_STYLES = [
    { wall: "#e8d6b3", trim: "#ffffff", roof: "#8c3b2b", door: "#2e5a88" },
    { wall: "#bdd6e6", trim: "#f5f7fa", roof: "#3a465c", door: "#9e2a2b" },
    { wall: "#d4e6be", trim: "#fffdf2", roof: "#5c4a38", door: "#b36b19" },
    { wall: "#f0c9b8", trim: "#ffffff", roof: "#6e324b", door: "#236b64" },
  ];

  function setupBlock(wave) {
    houses = [];
    notices = [];
    obstacles = [];
    pickups = [];
    housesSpawned = 0;
    housesPassed = 0;
    housesGoal = 7 + wave * 2;
    nextHouseDist = 40;
    obstacleTimer = 1.0;
    pickupTimer = 3.5;
    waveBannerTimer = 1.7;
    roadSpeed = Math.min(250, 142 + (wave - 1) * 18);

    roadsideTrees = [];
    for (let y = -40; y < 520; y += 92) {
      roadsideTrees.push({
        y,
        x: ROAD_RIGHT + 44 + (Math.random() - 0.5) * 28,
        size: 24 + Math.random() * 10,
        lamp: Math.random() < 0.35,
      });
    }
  }

  function init(api) {
    playerX = 415;
    playerY = PLAYER_BASE_Y;
    playerVx = 0;
    targetX = null;
    invulnTimer = 0;
    throwCooldown = 0;
    throwAnim = 0;
    wheelPhase = 0;
    scrollY = 0;
    mailboxesHit = 0;
    setupBlock(api ? api.getWave() : 1);
  }

  function chuckNotice(api) {
    if (throwCooldown > 0) return;
    throwCooldown = 0.24;
    throwAnim = 0.2;
    notices.push({
      x: playerX - 14,
      y: playerY - 26,
      vx: -420,
      vy: -24,
      z: 22,
      vz: 145,
      rot: 0,
      active: true,
      landedTimer: 0,
    });
    api.sfx.slide();
    api.spawnParticles(playerX - 18, playerY - 24, "#ff4d6d", 5);
  }

  function spawnHouse() {
    const style = HOUSE_STYLES[housesSpawned % HOUSE_STYLES.length];
    housesSpawned += 1;
    houses.push({
      id: housesSpawned,
      y: -175,
      h: 138,
      style,
      mailboxYOffset: 88,
      mailboxHit: false,
      porchHit: false,
      windowBroken: false,
      windowGagTimer: 0,
      counted: false,
      hasDriveway: housesSpawned % 2 === 0,
    });
  }

  function spawnObstacle(api) {
    const wave = api.getWave();
    const roll = Math.random();

    if (roll < 0.27) {
      // Lawn sprinkler spraying across sidewalk edge
      obstacles.push({
        kind: "sprinkler",
        x: SIDEWALK_LEFT + 14,
        y: -40,
        vx: 0,
        vyMul: 1.0,
        phase: Math.random() * Math.PI * 2,
        hit: false,
      });
    } else if (roll < 0.54) {
      // Parked 1994 Minivan along left or right road curb
      const leftCurb = Math.random() < 0.52;
      const vxPos = leftCurb ? ROAD_LEFT + 44 : ROAD_RIGHT - 44;
      // Avoid overlapping another minivan nearby
      if (obstacles.some((o) => o.kind === "minivan" && o.y < 140)) return;
      obstacles.push({
        kind: "minivan",
        x: vxPos,
        y: -95,
        w: 58,
        h: 106,
        color: leftCurb ? "#2a8c82" : "#7a4932",
        woodPanel: !leftCurb,
        vx: 0,
        vyMul: 1.0,
        hit: false,
      });
    } else if (roll < 0.78) {
      // Rogue 90s Skateboarder rolling down sidewalk/road
      const startX = SIDEWALK_LEFT + 28 + Math.random() * 240;
      const drift = (Math.random() < 0.5 ? -1 : 1) * (28 + wave * 6);
      obstacles.push({
        kind: "skateboard",
        x: startX,
        y: -48,
        vx: drift,
        vyMul: 1.38,
        rider: Math.random() < 0.5 ? "teen" : "grunge",
        hit: false,
      });
    } else {
      // Barking neighborhood dog trotting out from left lawn onto street
      obstacles.push({
        kind: "dog",
        x: LAWN_RIGHT - 18,
        y: -30 + Math.random() * 70,
        vx: 72 + wave * 9,
        vyMul: 0.72,
        phase: Math.random() * Math.PI * 2,
        hit: false,
      });
    }
  }

  function spawnVhsPickup() {
    pickups.push({
      x: SIDEWALK_LEFT + 34 + Math.random() * 250,
      y: -30,
      bob: Math.random() * Math.PI * 2,
    });
  }

  function crashPlayer(reason, api) {
    if (invulnTimer > 0) return;
    invulnTimer = 1.8;
    targetX = null;
    api.spawnParticles(playerX, playerY - 12, "#ff9f1c", 16);
    const dead = api.loseLife(reason);
    if (!dead) {
      // Clear immediate hazards around player so respawn is fair
      obstacles = obstacles.filter((o) => Math.hypot(o.x - playerX, o.y - playerY) > 120);
      playerX = Math.max(ROAD_LEFT + 90, Math.min(ROAD_RIGHT - 90, playerX));
    }
  }

  function update(dt, api) {
    if (invulnTimer > 0) invulnTimer -= dt;
    if (throwCooldown > 0) throwCooldown -= dt;
    if (throwAnim > 0) throwAnim -= dt;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;

    // Forward speed modulation with Up/Down
    let curSpeed = roadSpeed;
    if (api.input.up) curSpeed = roadSpeed * 1.32;
    else if (api.input.down) curSpeed = roadSpeed * 0.72;

    scrollY += curSpeed * dt;
    wheelPhase += curSpeed * dt * 0.14;

    // Horizontal BMX steering
    const steerSpeed = 275;
    playerVx = 0;
    if (api.input.left) {
      targetX = null;
      playerVx = -steerSpeed;
    } else if (api.input.right) {
      targetX = null;
      playerVx = steerSpeed;
    } else if (targetX !== null) {
      const diff = targetX - playerX;
      if (Math.abs(diff) < 6) {
        targetX = null;
      } else {
        playerVx = Math.sign(diff) * Math.min(steerSpeed, Math.abs(diff) * 7);
      }
    }
    playerX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, playerX + playerVx * dt));

    // Slight vertical shift with Up/Down pedal feel
    const desiredY = api.input.up ? PLAYER_BASE_Y - 26 : api.input.down ? PLAYER_BASE_Y + 24 : PLAYER_BASE_Y;
    playerY += (desiredY - playerY) * Math.min(1, dt * 6);

    // Spawn houses along left suburban block
    nextHouseDist -= curSpeed * dt;
    if (nextHouseDist <= 0 && housesSpawned < housesGoal) {
      spawnHouse();
      nextHouseDist = 205;
    }

    // Spawn obstacles
    obstacleTimer -= dt;
    if (obstacleTimer <= 0) {
      spawnObstacle(api);
      obstacleTimer = Math.max(0.62, 1.55 - api.getWave() * 0.11 + Math.random() * 0.45);
    }

    // Spawn occasional bonus VHS on road/sidewalk
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnVhsPickup();
      pickupTimer = 5.2 + Math.random() * 3.0;
    }

    // Scroll right-side scenery
    roadsideTrees.forEach((tr) => {
      tr.y += curSpeed * dt;
      if (tr.y > api.H + 55) tr.y = -55;
    });

    // Update Houses
    for (let i = houses.length - 1; i >= 0; i--) {
      const h = houses[i];
      h.y += curSpeed * dt;
      if (h.windowGagTimer > 0) h.windowGagTimer -= dt;
      if (!h.counted && h.y > api.H + 10) {
        h.counted = true;
        housesPassed += 1;
      }
      if (h.y > api.H + 170) houses.splice(i, 1);
    }

    // Update Thrown Overdue Notices
    for (let i = notices.length - 1; i >= 0; i--) {
      const n = notices[i];
      if (!n.active) {
        n.y += curSpeed * dt;
        n.landedTimer -= dt;
        if (n.landedTimer <= 0 || n.y > api.H + 40) notices.splice(i, 1);
        continue;
      }

      n.x += n.vx * dt;
      n.y += (n.vy + curSpeed * 0.35) * dt;
      n.z += n.vz * dt;
      n.vz -= 420 * dt;
      n.rot += dt * 16;

      // Check collisions with passing houses (Mailbox, Porch, Front Window)
      let hitSomething = false;
      for (let hi = 0; hi < houses.length; hi++) {
        const h = houses[hi];
        const mbX = LAWN_RIGHT - 12;
        const mbY = h.y + h.mailboxYOffset;

        // 1. Mailbox Bullseye (+150)
        if (!h.mailboxHit && Math.abs(n.x - mbX) < 22 && Math.abs(n.y - mbY) < 24) {
          h.mailboxHit = true;
          mailboxesHit += 1;
          api.addScore(150);
          api.sfx.bonus();
          api.spawnParticles(mbX, mbY, "#ffd24c", 14);
          api.addPopup(mbX + 18, mbY - 16, "+150 MAILBOX!", "#ffd24c");
          notices.splice(i, 1);
          hitSomething = true;
          break;
        }

        // 2. Front Porch Drop (+75)
        const porchX1 = 166, porchX2 = 228;
        const porchY1 = h.y + 44, porchY2 = h.y + 106;
        if (!h.porchHit && n.z < 28 && n.x >= porchX1 && n.x <= porchX2 && n.y >= porchY1 && n.y <= porchY2) {
          h.porchHit = true;
          n.active = false;
          n.z = 0;
          n.landedTimer = 2.4;
          api.addScore(75);
          api.sfx.hit();
          api.spawnParticles(n.x, n.y, "#18e0c8", 9);
          api.addPopup(n.x + 12, n.y - 16, "+75 PORCH!", "#18e0c8");
          hitSomething = true;
          break;
        }

        // 3. Broken Window Gag (+50)
        const winX1 = 68, winX2 = 164;
        const winY1 = h.y + 26, winY2 = h.y + 112;
        if (!h.windowBroken && n.x >= winX1 && n.x <= winX2 && n.y >= winY1 && n.y <= winY2) {
          h.windowBroken = true;
          h.windowGagTimer = 2.6;
          api.addScore(50);
          api.sfx.hit();
          api.spawnParticles(n.x, n.y, "#bfefff", 16);
          api.addPopup(n.x + 18, n.y - 12, "+50 CRASH! GAG!", "#ff9f1c");
          notices.splice(i, 1);
          hitSomething = true;
          break;
        }
      }

      if (hitSomething) continue;

      // Ground landing on lawn
      if (n.z <= 0) {
        n.z = 0;
        n.active = false;
        n.landedTimer = 1.6;
      } else if (n.x < -25) {
        notices.splice(i, 1);
      }
    }

    // Update Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y += curSpeed * dt;
      p.bob += dt * 7;
      if (Math.hypot(p.x - playerX, p.y - (playerY - 12)) < 32) {
        api.addScore(100);
        api.sfx.bonus();
        api.spawnParticles(p.x, p.y, "#4ef2b8", 12);
        api.addPopup(p.x, p.y - 18, "+100 VHS FOUND!", "#4ef2b8");
        pickups.splice(i, 1);
        continue;
      }
      if (p.y > api.H + 30) pickups.splice(i, 1);
    }

    // Update Obstacles & Collisions
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += curSpeed * o.vyMul * dt;
      o.x += o.vx * dt;
      if (o.phase !== undefined) o.phase += dt * 7;

      if (o.kind === "skateboard") {
        if (o.x < SIDEWALK_LEFT + 12 || o.x > ROAD_RIGHT - 18) o.vx = -o.vx;
      }

      // Collision check against Timber's BMX hitbox
      if (invulnTimer <= 0 && !o.hit) {
        const px = playerX;
        const py = playerY - 10;
        if (o.kind === "minivan") {
          if (Math.abs(px - o.x) < o.w / 2 + 13 && Math.abs(py - o.y) < o.h / 2 + 16) {
            o.hit = true;
            crashPlayer("SMASHED A 1994 MINIVAN!", api);
          }
        } else if (o.kind === "sprinkler") {
          const sprayReach = 32 + Math.sin(o.phase) * 26;
          if (px >= o.x - 10 && px <= o.x + sprayReach && Math.abs(py - o.y) < 18) {
            o.hit = true;
            crashPlayer("SOAKED BY SPRINKLER!", api);
          }
        } else if (o.kind === "skateboard") {
          if (Math.hypot(px - o.x, py - o.y) < 24) {
            o.hit = true;
            crashPlayer("CLIPPED A SKATEBOARD!", api);
          }
        } else if (o.kind === "dog") {
          if (Math.hypot(px - o.x, py - o.y) < 24) {
            o.hit = true;
            crashPlayer("CHASED BY BARKING DOG!", api);
          }
        }
      }

      if (o.y > api.H + 120 || o.x > api.W + 60) obstacles.splice(i, 1);
    }

    // Check Block / Wave Clear
    if (housesSpawned >= housesGoal && houses.length === 0) {
      const nextWave = api.getWave() + 1;
      api.setWave(nextWave);
      api.addScore(250);
      api.sfx.wave();
      api.addPopup(api.W / 2, 180, `BLOCK ${nextWave} - FASTER ROUTE! +250`, "#ffd24c");
      api.spawnParticles(api.W / 2, 195, "#ffd24c", 20);
      setupBlock(nextWave);
    }
  }

  function drawStreet(ctx, api) {
    // 1. Mowed green 16-bit suburban lawn (left)
    const stripeH = 34;
    const offset = scrollY % (stripeH * 2);
    for (let y = -stripeH * 2; y < api.H + stripeH * 2; y += stripeH) {
      const idx = Math.floor((y + scrollY) / stripeH);
      ctx.fillStyle = idx % 2 === 0 ? "#4ba843" : "#3f9438";
      ctx.fillRect(0, y + (offset % stripeH) - stripeH, LAWN_RIGHT, stripeH);
    }

    // Picket Fence along lawn border
    const fenceX = LAWN_RIGHT - 28;
    ctx.fillStyle = "#d9e3d5";
    ctx.fillRect(fenceX, 0, 5, api.H);
    const postStep = 24;
    const postOff = scrollY % postStep;
    for (let y = -postStep; y < api.H + postStep; y += postStep) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fenceX - 2, y + postOff, 8, 12);
      ctx.fillStyle = "#95a890";
      ctx.fillRect(fenceX - 2, y + postOff + 10, 8, 2);
    }

    // 2. Concrete Sidewalk
    ctx.fillStyle = "#cfd6d9";
    ctx.fillRect(SIDEWALK_LEFT, 0, SIDEWALK_RIGHT - SIDEWALK_LEFT, api.H);
    ctx.fillStyle = "#a3aeb5";
    ctx.fillRect(SIDEWALK_RIGHT - 5, 0, 5, api.H);
    const slabStep = 44;
    const slabOff = scrollY % slabStep;
    ctx.fillStyle = "#9ea9b0";
    for (let y = -slabStep; y < api.H + slabStep; y += slabStep) {
      ctx.fillRect(SIDEWALK_LEFT, y + slabOff, SIDEWALK_RIGHT - SIDEWALK_LEFT, 2);
    }

    // 3. Asphalt Road
    ctx.fillStyle = "#313647";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, api.H);
    // Curb shadows
    ctx.fillStyle = "#222633";
    ctx.fillRect(ROAD_LEFT, 0, 10, api.H);
    ctx.fillRect(ROAD_RIGHT - 10, 0, 10, api.H);

    // Subtle 16-bit road speckle / grain
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    const grainOff = scrollY % 60;
    for (let y = -60; y < api.H + 60; y += 60) {
      ctx.fillRect(ROAD_LEFT + 60, y + grainOff, 6, 4);
      ctx.fillRect(ROAD_LEFT + 190, y + grainOff + 25, 8, 4);
      ctx.fillRect(ROAD_LEFT + 260, y + grainOff + 42, 5, 3);
    }

    // Dashed Yellow Center Line
    const dashStep = 56;
    const dashOff = scrollY % dashStep;
    const centerX = (ROAD_LEFT + ROAD_RIGHT) / 2;
    ctx.fillStyle = "#ffd24c";
    for (let y = -dashStep; y < api.H + dashStep; y += dashStep) {
      ctx.fillRect(centerX - 3, y + dashOff, 6, 28);
    }

    // 4. Right Parkway Lawn + Curb
    ctx.fillStyle = "#b5bec4";
    ctx.fillRect(ROAD_RIGHT, 0, 10, api.H);
    ctx.fillStyle = "#3b8c36";
    ctx.fillRect(ROAD_RIGHT + 10, 0, api.W - (ROAD_RIGHT + 10), api.H);

    // Right side trees & streetlamps
    roadsideTrees.forEach((tr) => {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(tr.x + 6, tr.y + 8, tr.size, tr.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#225c24";
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3ca842";
      ctx.beginPath();
      ctx.arc(tr.x - 5, tr.y - 5, tr.size * 0.68, 0, Math.PI * 2);
      ctx.fill();
      if (tr.lamp) {
        ctx.fillStyle = "#8d99ae";
        ctx.fillRect(ROAD_RIGHT + 14, tr.y - 3, 22, 5);
        ctx.fillStyle = "#fff1a8";
        ctx.fillRect(ROAD_RIGHT + 8, tr.y - 5, 8, 9);
      }
    });
  }

  function drawHouses(ctx, api) {
    houses.forEach((h) => {
      const y = h.y;
      // Driveway if present
      if (h.hasDriveway) {
        ctx.fillStyle = "#aeb5ba";
        ctx.fillRect(160, y + 118, LAWN_RIGHT - 160, 34);
        ctx.fillStyle = "#8b9399";
        ctx.fillRect(160, y + 118, LAWN_RIGHT - 160, 3);
      }

      // Stone walkway from porch to sidewalk
      ctx.fillStyle = "#c4beb0";
      ctx.fillRect(195, y + 66, LAWN_RIGHT - 195, 22);
      ctx.fillStyle = "#9e9687";
      for (let sx = 204; sx < LAWN_RIGHT - 6; sx += 18) {
        ctx.fillRect(sx, y + 66, 2, 22);
      }

      // House shadow
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(18, y + 14, 174, 114);

      // House body
      ctx.fillStyle = h.style.wall;
      ctx.fillRect(12, y + 10, 168, 110);
      ctx.strokeStyle = "#26221e";
      ctx.lineWidth = 2;
      ctx.strokeRect(12, y + 10, 168, 110);

      // Front Porch (+75 Target!)
      ctx.fillStyle = h.porchHit ? "#70d6c2" : "#b89b72";
      ctx.fillRect(172, y + 46, 52, 58);
      ctx.strokeStyle = "#4d3a22";
      ctx.lineWidth = 2;
      ctx.strokeRect(172, y + 46, 52, 58);
      // Welcome mat
      ctx.fillStyle = h.porchHit ? "#18e0c8" : "#8c4a27";
      ctx.fillRect(184, y + 63, 28, 24);
      ctx.fillStyle = "#fff5d6";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(h.porchHit ? "PAID" : "PORCH", 198, y + 78);

      // Front Door
      ctx.fillStyle = h.style.door;
      ctx.fillRect(166, y + 62, 10, 26);

      // Shingled Roof (16-bit layered overhang)
      ctx.fillStyle = h.style.roof;
      ctx.fillRect(8, y + 4, 152, 120);
      // Roof ridge highlight
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(72, y + 6, 8, 116);
      // Roof shingles lines
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      for (let ry = y + 16; ry < y + 120; ry += 14) {
        ctx.fillRect(10, ry, 148, 2);
      }

      // Breakable Front Bay Window (+50 gag)
      const wx = 118, wy = y + 32, ww = 42, wh = 26;
      if (h.windowBroken) {
        ctx.fillStyle = "#161a24";
        ctx.fillRect(wx, wy, ww, wh);
        // Jagged glass shards
        ctx.fillStyle = "#bfefff";
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 12, wy + 8);
        ctx.lineTo(wx + 6, wy + wh);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(wx + ww, wy);
        ctx.lineTo(wx + ww - 10, wy + 12);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
        ctx.fill();
        if (h.windowGagTimer > 0 && api.imgs.dad && api.imgs.dad.complete) {
          api.drawSprite(api.imgs.dad, wx + ww / 2, wy + wh + 6, 36);
        }
      } else {
        ctx.fillStyle = "#66c7f4";
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = "#c9f1ff";
        ctx.fillRect(wx + 4, wy + 4, 10, 6);
        ctx.strokeStyle = h.style.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
      }

      // Curbside Mailbox (+150 Bullseye!)
      const mbX = LAWN_RIGHT - 12;
      const mbY = y + h.mailboxYOffset;
      // Post
      ctx.fillStyle = "#5c3a1d";
      ctx.fillRect(mbX - 3, mbY + 2, 6, 16);
      // Mailbox body
      ctx.fillStyle = h.mailboxHit ? "#ffd24c" : "#2e54a8";
      ctx.fillRect(mbX - 11, mbY - 10, 22, 14);
      ctx.strokeStyle = "#101930";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mbX - 11, mbY - 10, 22, 14);
      // Red Flag (flips up when hit!)
      ctx.fillStyle = "#ff3b5c";
      if (h.mailboxHit) {
        ctx.fillRect(mbX + 6, mbY - 22, 4, 14);
        ctx.fillRect(mbX + 6, mbY - 22, 9, 5);
      } else {
        ctx.fillRect(mbX + 2, mbY - 6, 11, 4);
      }
      // Target highlight ring on un-hit mailbox
      if (!h.mailboxHit) {
        ctx.strokeStyle = "rgba(255, 210, 76, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mbX - 14, mbY - 13, 28, 20);
      }
    });
  }

  function drawObstacles(ctx, api, t) {
    // Bonus VHS pickups
    pickups.forEach((p) => {
      const bob = Math.sin(p.bob) * 3;
      ctx.fillStyle = "rgba(24,224,200,0.3)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.fill();
      api.drawSprite(api.imgs.vhsRewind, p.x, p.y + 10 + bob, 26);
    });

    obstacles.forEach((o) => {
      if (o.kind === "minivan") {
        const x = o.x - o.w / 2;
        const y = o.y - o.h / 2;
        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.42)";
        ctx.fillRect(x + 5, y + 6, o.w, o.h);
        // Body
        ctx.fillStyle = o.color;
        ctx.fillRect(x, y, o.w, o.h);
        // 90s wood paneling stripes
        if (o.woodPanel) {
          ctx.fillStyle = "#b8793e";
          ctx.fillRect(x + 2, y + 16, 6, o.h - 32);
          ctx.fillRect(x + o.w - 8, y + 16, 6, o.h - 32);
        }
        // Roof & windshields
        ctx.fillStyle = "#223042";
        ctx.fillRect(x + 7, y + 16, o.w - 14, 18);
        ctx.fillRect(x + 8, y + o.h - 24, o.w - 16, 14);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(x + 8, y + 36, o.w - 16, o.h - 62);
        // Roof rack bars
        ctx.fillStyle = "#1a1f2b";
        ctx.fillRect(x + 12, y + 42, o.w - 24, 3);
        ctx.fillRect(x + 12, y + 64, o.w - 24, 3);
        // Tail lights & headlights
        ctx.fillStyle = "#ff4d6d";
        ctx.fillRect(x + 5, y + o.h - 4, 12, 4);
        ctx.fillRect(x + o.w - 17, y + o.h - 4, 12, 4);
        ctx.fillStyle = "#fff1a8";
        ctx.fillRect(x + 5, y, 12, 4);
        ctx.fillRect(x + o.w - 17, y, 12, 4);
        ctx.strokeStyle = "#12151f";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, o.w, o.h);
      } else if (o.kind === "sprinkler") {
        // Metal sprinkler base
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(o.x - 8, o.y - 4, 16, 8);
        ctx.fillStyle = "#364156";
        ctx.fillRect(o.x - 3, o.y - 6, 6, 12);
        // Oscillating water arc
        const sprayReach = 32 + Math.sin(o.phase) * 26;
        ctx.strokeStyle = "rgba(92, 225, 255, 0.85)";
        ctx.lineWidth = 3;
        for (let s = -1; s <= 1; s++) {
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.quadraticCurveTo(o.x + sprayReach * 0.5, o.y + s * 10 - 12, o.x + sprayReach, o.y + s * 9);
          ctx.stroke();
        }
        ctx.fillStyle = "#d9faff";
        ctx.beginPath();
        ctx.arc(o.x + sprayReach, o.y + Math.sin(t * 25) * 4, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.kind === "skateboard") {
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 8, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Neon deck
        ctx.fillStyle = "#ff4dc4";
        ctx.fillRect(o.x - 7, o.y - 12, 14, 24);
        ctx.fillStyle = "#18e0c8";
        ctx.fillRect(o.x - 4, o.y - 8, 8, 16);
        // Wheels
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(o.x - 9, o.y - 9, 3, 5);
        ctx.fillRect(o.x + 6, o.y - 9, 3, 5);
        ctx.fillRect(o.x - 9, o.y + 4, 3, 5);
        ctx.fillRect(o.x + 6, o.y + 4, 3, 5);
        api.drawSprite(api.imgs[o.rider], o.x, o.y + 4, 48);
      } else if (o.kind === "dog") {
        const trot = Math.sin(o.phase * 2) * 3;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 10, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 16-bit brown barking dog
        ctx.fillStyle = "#a6632d";
        ctx.fillRect(o.x - 13, o.y - 6 + trot * 0.4, 24, 13);
        ctx.fillStyle = "#c47d3d";
        ctx.fillRect(o.x + 8, o.y - 10 + trot * 0.4, 11, 11);
        // Ears & tail
        ctx.fillStyle = "#5c3314";
        ctx.fillRect(o.x + 9, o.y - 11, 4, 6);
        ctx.fillRect(o.x - 16, o.y - 8 + trot, 4, 5);
        // Legs
        ctx.fillStyle = "#7a441a";
        ctx.fillRect(o.x - 10, o.y + 5, 4, 6 + trot * 0.5);
        ctx.fillRect(o.x + 6, o.y + 5, 4, 6 - trot * 0.5);
        // Bark bubble
        if (Math.floor(t * 5) % 2 === 0) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(o.x + 4, o.y - 26, 28, 12);
          ctx.fillStyle = "#d92638";
          ctx.font = "bold 9px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("ARF!", o.x + 18, o.y - 17);
        }
      }
    });
  }

  function drawNotices(ctx) {
    notices.forEach((n) => {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      ctx.ellipse(n.x, n.y + 4, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright Red Overdue VHS Notice flyer
      ctx.save();
      ctx.translate(n.x, n.y - n.z);
      ctx.rotate(n.rot);
      ctx.fillStyle = "#ff2442";
      ctx.fillRect(-11, -7, 22, 14);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-11, -7, 22, 14);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-8, -2, 16, 4);
      ctx.restore();
    });
  }

  function drawPlayer(ctx, api, t) {
    if (invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) return;

    const tilt = Math.max(-0.18, Math.min(0.18, playerVx / 1400));
    ctx.save();
    ctx.translate(playerX, playerY);

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(tilt);

    // 1994 BMX Bike (back wheel, neon teal frame, front wheel, chrome handlebars)
    ctx.fillStyle = "#161924";
    ctx.fillRect(-4, -22, 8, 16); // Front tire
    ctx.fillRect(-4, 0, 8, 16);   // Rear tire
    // Spinning rim glint
    ctx.fillStyle = Math.floor(wheelPhase) % 2 === 0 ? "#cbd5e1" : "#64748b";
    ctx.fillRect(-2, -18, 4, 8);
    ctx.fillRect(-2, 4, 4, 8);
    // Neon 90s BMX frame
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(-3, -10, 6, 18);
    // Handlebars
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-15, -16, 30, 4);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(-17, -17, 5, 6);
    ctx.fillRect(12, -17, 5, 6);

    ctx.restore();

    // Timber riding the BMX
    const bob = Math.sin(wheelPhase * 0.9) * 1.6;
    const armTilt = throwAnim > 0 ? -0.18 : tilt * 0.8;
    api.drawSprite(api.imgs.timber, playerX, playerY + 4 + bob, 64, true, armTilt);

    // Little red notice held in hand when throwing
    if (throwAnim > 0) {
      ctx.fillStyle = "#ff2442";
      ctx.fillRect(playerX - 24, playerY - 34, 14, 9);
    }
  }

  function drawHud(ctx, api, running) {
    // Top 16-bit route banner bar
    ctx.fillStyle = "rgba(14, 18, 36, 0.86)";
    ctx.fillRect(0, 0, api.W, 38);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 36, api.W, 2);

    ctx.font = "bold 13px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd24c";
    ctx.fillText(`SUNRISE ESTATES - BLOCK ${api.getWave()}`, 14, 23);

    ctx.textAlign = "center";
    ctx.fillStyle = "#18e0c8";
    const remaining = Math.max(0, housesGoal - housesPassed);
    ctx.fillText(`HOUSES LEFT: ${remaining}  |  MAILBOXES: ${mailboxesHit}`, api.W / 2 + 20, 23);

    ctx.textAlign = "right";
    ctx.fillStyle = "#ff8fa3";
    ctx.fillText("TOSS: ACTION / TAP LEFT", api.W - 14, 23);

    if (running && waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(14, 18, 36, 0.78)";
      ctx.fillRect(api.W / 2 - 175, 190, 350, 40);
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 175, 190, 350, 40);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 15px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`BLOCK ${api.getWave()} - CHUCK OVERDUE NOTICES!`, api.W / 2, 215);
    }
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    drawStreet(ctx, api);
    drawHouses(ctx, api);
    drawObstacles(ctx, api, t);
    drawNotices(ctx);
    drawPlayer(ctx, api, t);
    drawHud(ctx, api, running);
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      chuckNotice(api);
    }
  }

  function onPointerDown(x, y, api) {
    if (x < 292) {
      chuckNotice(api);
    } else {
      targetX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, x));
    }
  }

  return {
    hint: "Desktop: Arrows + Space to chuck notices | Mobile/Tablet: Tap left houses to toss, tap street or D-Pad to steer BMX!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
