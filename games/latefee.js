// CABINET #06: LATE FEE COLLECTOR - SKATEBOARD EDITION (32-Bit Paperboy Tribute)
// Barefoot flannel-chimp Timber carves a 1994 neon skateboard down Sunrise Estates,
// kicking off the asphalt, dodging spinning sprinklers, rogue skaters, parked minivans,
// and running barking dogs while chucking Red Overdue VHS Notices into Mailboxes (+150),
// Front Porches (+75), and Bay Windows (+50 gag)!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.latefee = (function () {
  const LAWN_RIGHT = 266;
  const SIDEWALK_LEFT = 266;
  const SIDEWALK_RIGHT = 318;
  const ROAD_LEFT = 318;
  const ROAD_RIGHT = 648;

  const PLAYER_MIN_X = 282;
  const PLAYER_MAX_X = 626;
  const PLAYER_BASE_Y = 362;

  let playerX = 420;
  let playerY = PLAYER_BASE_Y;
  let playerVx = 0;
  let carveTilt = 0;
  let targetX = null;
  let invulnTimer = 0;
  let throwCooldown = 0;
  let throwAnim = 0;
  let ollieSquash = 0;
  let wheelPhase = 0;
  let pushCycle = 0;
  let pushDustDone = false;
  let carveDustCooldown = 0;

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
  let skatePuffs = [];
  let roadDrains = [];

  const HOUSE_STYLES = [
    {
      wall: "#ecd9b5",
      wallShade: "#c4aa7e",
      trim: "#fffdf7",
      roof: "#943b2c",
      roofDark: "#5e2016",
      roofLight: "#bf5b47",
      door: "#265585",
      garage: "#f0e7d8",
      garageTrim: "#b5a68f",
      shrub: "#2c7a38",
      flower: "#ff5c8a",
    },
    {
      wall: "#c2dbe8",
      wallShade: "#8faec2",
      trim: "#f8fafc",
      roof: "#3b4963",
      roofDark: "#222b3d",
      roofLight: "#5b6f94",
      door: "#a82832",
      garage: "#e8eef2",
      garageTrim: "#9cb0bd",
      shrub: "#246e36",
      flower: "#ffd24c",
    },
    {
      wall: "#d6e8bf",
      wallShade: "#a3bd86",
      trim: "#fffef5",
      roof: "#664f3b",
      roofDark: "#402f20",
      roofLight: "#8c6e54",
      door: "#bd6d19",
      garage: "#ebe6d5",
      garageTrim: "#a89f87",
      shrub: "#2f853c",
      flower: "#ff7b54",
    },
    {
      wall: "#f2ccb8",
      wallShade: "#c99a82",
      trim: "#ffffff",
      roof: "#75334e",
      roofDark: "#4a1b2e",
      roofLight: "#9e4f70",
      door: "#1f6e67",
      garage: "#f5eae4",
      garageTrim: "#bda598",
      shrub: "#2a7838",
      flower: "#7ce8ff",
    },
  ];

  function spawnSkatePuff(x, y, kind, count) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 42;
      skatePuffs.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 4,
        vx: spread + (kind === "spark" ? (Math.random() - 0.5) * 70 : 0),
        vy: kind === "spark" ? 30 + Math.random() * 65 : 55 + Math.random() * 55,
        r: kind === "spark" ? 2 + Math.random() * 2.2 : 4 + Math.random() * 4.5,
        life: kind === "spark" ? 0.24 + Math.random() * 0.16 : 0.28 + Math.random() * 0.2,
        maxLife: 0.4,
        kind,
        color:
          kind === "spark"
            ? Math.random() < 0.5
              ? "#ffd24c"
              : "#18e0c8"
            : "rgba(232, 236, 245, 0.72)",
      });
    }
  }

  function setupBlock(wave) {
    houses = [];
    notices = [];
    obstacles = [];
    pickups = [];
    skatePuffs = [];
    housesSpawned = 0;
    housesPassed = 0;
    housesGoal = 7 + wave * 2;
    nextHouseDist = 40;
    obstacleTimer = 1.0;
    pickupTimer = 3.5;
    waveBannerTimer = 1.7;
    roadSpeed = Math.min(250, 142 + (wave - 1) * 18);

    roadsideTrees = [];
    for (let y = -40; y < 540; y += 88) {
      roadsideTrees.push({
        y,
        x: ROAD_RIGHT + 48 + (Math.random() - 0.5) * 26,
        size: 25 + Math.random() * 10,
        lamp: Math.random() < 0.4,
      });
    }

    roadDrains = [];
    for (let y = 30; y < 540; y += 170) {
      roadDrains.push({ y, leftSide: y % 340 === 30 });
    }
  }

  function init(api) {
    playerX = 415;
    playerY = PLAYER_BASE_Y;
    playerVx = 0;
    carveTilt = 0;
    targetX = null;
    invulnTimer = 0;
    throwCooldown = 0;
    throwAnim = 0;
    ollieSquash = 0;
    wheelPhase = 0;
    pushCycle = 0;
    pushDustDone = false;
    carveDustCooldown = 0;
    scrollY = 0;
    mailboxesHit = 0;
    setupBlock(api ? api.getWave() : 1);
  }

  function chuckNotice(api) {
    if (throwCooldown > 0) return;
    throwCooldown = 0.24;
    throwAnim = 0.30;
    notices.push({
      x: playerX - 24,
      y: playerY - 40,
      vx: -420,
      vy: -24,
      z: 26,
      vz: 148,
      rot: 0,
      active: true,
      landedTimer: 0,
      trail: [],
    });
    api.sfx.slide();
    api.spawnParticles(playerX - 24, playerY - 42, "#ff4d6d", 6);
    api.spawnParticles(playerX - 20, playerY - 38, "#ffd24c", 4);
    // Kick-tail ollie pop dust & tail-scrape sparks beneath skateboard
    spawnSkatePuff(playerX + 6, playerY + 6, "dust", 6);
    spawnSkatePuff(playerX + 8, playerY + 8, "spark", 6);
  }

  function spawnHouse() {
    const style = HOUSE_STYLES[housesSpawned % HOUSE_STYLES.length];
    housesSpawned += 1;
    houses.push({
      id: housesSpawned,
      y: -186,
      h: 152,
      style,
      mailboxYOffset: 88,
      mailboxHit: false,
      porchHit: false,
      windowBroken: false,
      windowGagTimer: 0,
      counted: false,
      hasGarage: true,
      hasDoubleBay: housesSpawned % 2 === 0,
      houseNum: 1990 + housesSpawned * 2,
      lampPhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnObstacle(api) {
    const wave = api.getWave();
    const roll = Math.random();

    if (roll < 0.27) {
      // Spinning lawn sprinkler spraying animated droplets across sidewalk edge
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
      if (obstacles.some((o) => o.kind === "minivan" && o.y < 140)) return;
      obstacles.push({
        kind: "minivan",
        x: vxPos,
        y: -95,
        w: 58,
        h: 106,
        color: leftCurb ? "#248f85" : "#7d452e",
        colorDark: leftCurb ? "#155c56" : "#4d2718",
        colorLight: leftCurb ? "#47bdb1" : "#a86649",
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
      // Running barking neighborhood dog trotting out from left lawn onto street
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
    api.spawnParticles(playerX, playerY - 16, "#ff9f1c", 18);
    spawnSkatePuff(playerX, playerY + 4, "dust", 8);
    const dead = api.loseLife(reason);
    if (!dead) {
      obstacles = obstacles.filter((o) => Math.hypot(o.x - playerX, o.y - playerY) > 120);
      playerX = Math.max(ROAD_LEFT + 90, Math.min(ROAD_RIGHT - 90, playerX));
    }
  }

  function update(dt, api) {
    if (invulnTimer > 0) invulnTimer -= dt;
    if (throwCooldown > 0) throwCooldown -= dt;
    if (throwAnim > 0) {
      const prevThrow = throwAnim;
      throwAnim = Math.max(0, throwAnim - dt);
      // Trigger crisp landing squash + dust puff when kick-tail ollie touches down!
      if (prevThrow > 0 && throwAnim === 0) {
        ollieSquash = 1.0;
        spawnSkatePuff(playerX, playerY + 8, "dust", 4);
      }
    }
    if (ollieSquash > 0) ollieSquash = Math.max(0, ollieSquash - dt * 5.8);
    if (waveBannerTimer > 0) waveBannerTimer -= dt;
    if (carveDustCooldown > 0) carveDustCooldown -= dt;

    // Forward speed modulation with Up/Down tuck & brake
    let curSpeed = roadSpeed;
    if (api.input.up) curSpeed = roadSpeed * 1.32;
    else if (api.input.down) curSpeed = roadSpeed * 0.72;

    scrollY += curSpeed * dt;
    wheelPhase += curSpeed * dt * 0.14;

    // Animated kicking/pushing foot cycle (faster when accelerating, calmer when braking)
    const pushRate = api.input.up ? 1.05 : api.input.down ? 0.35 : 0.72;
    pushCycle = (pushCycle + dt * pushRate) % 1.0;
    if (pushCycle > 0.14 && pushCycle < 0.24 && throwAnim <= 0 && !pushDustDone) {
      pushDustDone = true;
      spawnSkatePuff(playerX + 18, playerY + 12, "dust", 3);
    } else if (pushCycle > 0.5) {
      pushDustDone = false;
    }

    // Horizontal Skateboard carving
    const steerSpeed = 280;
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

    // Smooth carving tilt interpolation
    const desiredTilt = Math.max(-0.24, Math.min(0.24, playerVx / 1080));
    carveTilt += (desiredTilt - carveTilt) * Math.min(1, dt * 14);

    // Emit crisp skate carve dust/spark puffs when carving hard or tucking fast
    if ((Math.abs(playerVx) > 160 || api.input.up) && carveDustCooldown <= 0) {
      spawnSkatePuff(
        playerX - Math.sign(playerVx || 1) * 6,
        playerY + 6,
        Math.abs(playerVx) > 220 ? "spark" : "dust",
        2
      );
      carveDustCooldown = 0.08;
    }

    // Slight vertical shift with Up/Down speed crouch
    const desiredY = api.input.up ? PLAYER_BASE_Y - 26 : api.input.down ? PLAYER_BASE_Y + 24 : PLAYER_BASE_Y;
    playerY += (desiredY - playerY) * Math.min(1, dt * 6);

    // Update local skate puffs
    for (let i = skatePuffs.length - 1; i >= 0; i--) {
      const pf = skatePuffs[i];
      pf.x += pf.vx * dt;
      pf.y += (pf.vy + curSpeed * 0.45) * dt;
      pf.life -= dt;
      if (pf.kind === "dust") pf.r += dt * 10;
      if (pf.life <= 0) skatePuffs.splice(i, 1);
    }

    // Spawn houses along left suburban block
    nextHouseDist -= curSpeed * dt;
    if (nextHouseDist <= 0 && housesSpawned < housesGoal) {
      spawnHouse();
      nextHouseDist = 212;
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

    // Scroll right-side scenery & storm drains
    roadsideTrees.forEach((tr) => {
      tr.y += curSpeed * dt;
      if (tr.y > api.H + 55) tr.y = -55;
    });
    roadDrains.forEach((dr) => {
      dr.y += curSpeed * dt;
      if (dr.y > api.H + 40) dr.y = -40;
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
      if (h.y > api.H + 185) houses.splice(i, 1);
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

      n.trail.push({ x: n.x, y: n.y - n.z });
      if (n.trail.length > 7) n.trail.shift();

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
        const porchX1 = 166;
        const porchX2 = 228;
        const porchY1 = h.y + 44;
        const porchY2 = h.y + 106;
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
        const winX1 = 68;
        const winX2 = 164;
        const winY1 = h.y + 26;
        const winY2 = h.y + 112;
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
      if (Math.hypot(p.x - playerX, p.y - (playerY - 12)) < 34) {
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
      if (o.phase !== undefined) o.phase += dt * 7.5;

      if (o.kind === "skateboard") {
        if (o.x < SIDEWALK_LEFT + 12 || o.x > ROAD_RIGHT - 18) o.vx = -o.vx;
      }

      // Collision check against Timber's skateboard hitbox
      if (invulnTimer <= 0 && !o.hit) {
        const px = playerX;
        const py = playerY - 10;
        if (o.kind === "minivan") {
          if (Math.abs(px - o.x) < o.w / 2 + 13 && Math.abs(py - o.y) < o.h / 2 + 16) {
            o.hit = true;
            crashPlayer("SMASHED A 1994 MINIVAN!", api);
          }
        } else if (o.kind === "sprinkler") {
          const sprayReach = 34 + Math.sin(o.phase) * 26;
          if (px >= o.x - 10 && px <= o.x + sprayReach && Math.abs(py - o.y) < 18) {
            o.hit = true;
            crashPlayer("SOAKED BY SPRINKLER!", api);
          }
        } else if (o.kind === "skateboard") {
          if (Math.hypot(px - o.x, py - o.y) < 24) {
            o.hit = true;
            crashPlayer("CLIPPED A SKATER!", api);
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

  function drawStreet(ctx, api, t) {
    // 1. Sunlit 32-bit mowed suburban lawn with smooth directional depth shading
    const stripeH = 34;
    const offset = scrollY % (stripeH * 2);
    for (let y = -stripeH * 2; y < api.H + stripeH * 2; y += stripeH) {
      const idx = Math.floor((y + scrollY) / stripeH);
      const sy = y + (offset % stripeH) - stripeH;
      const g = ctx.createLinearGradient(0, sy, LAWN_RIGHT, sy);
      if (idx % 2 === 0) {
        g.addColorStop(0, "#317a2c");
        g.addColorStop(0.55, "#52b849");
        g.addColorStop(0.92, "#46a33e");
        g.addColorStop(1, "#2f6e2a");
      } else {
        g.addColorStop(0, "#296925");
        g.addColorStop(0.55, "#46a13e");
        g.addColorStop(0.92, "#3b8c34");
        g.addColorStop(1, "#265c22");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, sy, LAWN_RIGHT, stripeH);
    }
    // Sunlit grass highlight flecks
    ctx.fillStyle = "rgba(235, 255, 168, 0.16)";
    const grassOff = scrollY % 52;
    for (let y = -52; y < api.H + 52; y += 52) {
      ctx.fillRect(46, y + grassOff, 4, 2);
      ctx.fillRect(198, y + grassOff + 22, 5, 2);
      ctx.fillRect(226, y + grassOff + 38, 4, 2);
    }

    // Beveled Picket Fence with smooth cast shadow along lawn border
    const fenceX = LAWN_RIGHT - 28;
    const fenceShadow = ctx.createLinearGradient(fenceX + 4, 0, fenceX + 16, 0);
    fenceShadow.addColorStop(0, "rgba(10, 36, 14, 0.42)");
    fenceShadow.addColorStop(1, "rgba(10, 36, 14, 0)");
    ctx.fillStyle = fenceShadow;
    ctx.fillRect(fenceX + 4, 0, 12, api.H);

    ctx.fillStyle = "#c8d4c5";
    ctx.fillRect(fenceX, 0, 6, api.H);
    ctx.fillStyle = "#f2f8f0";
    ctx.fillRect(fenceX, 0, 2, api.H);
    const postStep = 24;
    const postOff = scrollY % postStep;
    for (let y = -postStep; y < api.H + postStep; y += postStep) {
      const py = y + postOff;
      ctx.fillStyle = "rgba(12, 42, 16, 0.28)";
      ctx.fillRect(fenceX + 5, py + 3, 6, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fenceX - 2, py, 9, 12);
      ctx.fillStyle = "#cfd9cc";
      ctx.fillRect(fenceX + 4, py, 3, 12);
      ctx.fillStyle = "#8da188";
      ctx.fillRect(fenceX - 2, py + 10, 9, 2);
    }

    // 2. Beveled 32-bit Concrete Sidewalk with smooth curb drop-off
    const swGrad = ctx.createLinearGradient(SIDEWALK_LEFT, 0, SIDEWALK_RIGHT, 0);
    swGrad.addColorStop(0, "#d4dce2");
    swGrad.addColorStop(0.15, "#e6ecf0");
    swGrad.addColorStop(0.82, "#cdd6dc");
    swGrad.addColorStop(0.93, "#f0f5f8");
    swGrad.addColorStop(1, "#8d99a3");
    ctx.fillStyle = swGrad;
    ctx.fillRect(SIDEWALK_LEFT, 0, SIDEWALK_RIGHT - SIDEWALK_LEFT, api.H);

    // Sidewalk slab joints with bevel highlight
    const slabStep = 44;
    const slabOff = scrollY % slabStep;
    for (let y = -slabStep; y < api.H + slabStep; y += slabStep) {
      const sy = y + slabOff;
      ctx.fillStyle = "#82909c";
      ctx.fillRect(SIDEWALK_LEFT, sy, SIDEWALK_RIGHT - SIDEWALK_LEFT, 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fillRect(SIDEWALK_LEFT, sy + 2, SIDEWALK_RIGHT - SIDEWALK_LEFT - 4, 1);
    }

    // 3. Rich 32-bit Crowned Asphalt Road with smoother depth shading
    const roadGrad = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    roadGrad.addColorStop(0, "#1c2030");
    roadGrad.addColorStop(0.08, "#2e344a");
    roadGrad.addColorStop(0.35, "#3b425c");
    roadGrad.addColorStop(0.5, "#424a66");
    roadGrad.addColorStop(0.68, "#383f58");
    roadGrad.addColorStop(0.92, "#2c3246");
    roadGrad.addColorStop(1, "#191c29");
    ctx.fillStyle = roadGrad;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, api.H);

    // Smooth ambient occlusion curb gutter shadows
    const leftGutter = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_LEFT + 22, 0);
    leftGutter.addColorStop(0, "rgba(7, 9, 18, 0.62)");
    leftGutter.addColorStop(1, "rgba(7, 9, 18, 0)");
    ctx.fillStyle = leftGutter;
    ctx.fillRect(ROAD_LEFT, 0, 22, api.H);

    const rightGutter = ctx.createLinearGradient(ROAD_RIGHT - 18, 0, ROAD_RIGHT, 0);
    rightGutter.addColorStop(0, "rgba(7, 9, 18, 0)");
    rightGutter.addColorStop(1, "rgba(7, 9, 18, 0.56)");
    ctx.fillStyle = rightGutter;
    ctx.fillRect(ROAD_RIGHT - 18, 0, 18, api.H);

    // Subtle worn lane tire-track shading
    ctx.fillStyle = "rgba(10, 12, 22, 0.14)";
    ctx.fillRect(ROAD_LEFT + 58, 0, 24, api.H);
    ctx.fillRect(ROAD_LEFT + 114, 0, 24, api.H);
    ctx.fillRect(ROAD_RIGHT - 138, 0, 24, api.H);
    ctx.fillRect(ROAD_RIGHT - 82, 0, 24, api.H);

    // White shoulder lines
    ctx.fillStyle = "rgba(235, 242, 255, 0.4)";
    ctx.fillRect(ROAD_LEFT + 14, 0, 3, api.H);
    ctx.fillRect(ROAD_RIGHT - 17, 0, 3, api.H);

    // Storm drain grates along curb
    roadDrains.forEach((dr) => {
      const gx = dr.leftSide ? ROAD_LEFT + 3 : ROAD_RIGHT - 15;
      ctx.fillStyle = "#141724";
      ctx.fillRect(gx, dr.y, 12, 26);
      ctx.fillStyle = "#525c78";
      for (let gy = dr.y + 3; gy < dr.y + 24; gy += 5) {
        ctx.fillRect(gx + 2, gy, 8, 2);
      }
    });

    // Subtle asphalt aggregate speckles & tar seams
    const grainOff = scrollY % 64;
    for (let y = -64; y < api.H + 64; y += 64) {
      ctx.fillStyle = "rgba(255,255,255,0.055)";
      ctx.fillRect(ROAD_LEFT + 54, y + grainOff, 5, 3);
      ctx.fillRect(ROAD_LEFT + 188, y + grainOff + 24, 7, 3);
      ctx.fillRect(ROAD_LEFT + 258, y + grainOff + 44, 5, 3);
      ctx.fillStyle = "rgba(12,14,22,0.22)";
      ctx.fillRect(ROAD_LEFT + 92, y + grainOff + 14, 18, 2);
      ctx.fillRect(ROAD_LEFT + 210, y + grainOff + 50, 14, 2);
    }

    // Glowing Sunlit Dashed Yellow Center Line
    const dashStep = 56;
    const dashOff = scrollY % dashStep;
    const centerX = (ROAD_LEFT + ROAD_RIGHT) / 2;
    for (let y = -dashStep; y < api.H + dashStep; y += dashStep) {
      const dy = y + dashOff;
      ctx.fillStyle = "rgba(255, 198, 42, 0.16)";
      ctx.fillRect(centerX - 6, dy - 2, 12, 32);
      ctx.fillStyle = "#e6a817";
      ctx.fillRect(centerX - 3, dy, 6, 28);
      ctx.fillStyle = "#ffe573";
      ctx.fillRect(centerX - 2, dy + 1, 3, 25);
    }

    // 4. Right Parkway Curb + Sunlit Grass
    const rightCurbGrad = ctx.createLinearGradient(ROAD_RIGHT, 0, ROAD_RIGHT + 11, 0);
    rightCurbGrad.addColorStop(0, "#dfe6eb");
    rightCurbGrad.addColorStop(0.6, "#b2bcc4");
    rightCurbGrad.addColorStop(1, "#7d8891");
    ctx.fillStyle = rightCurbGrad;
    ctx.fillRect(ROAD_RIGHT, 0, 11, api.H);

    const parkGrad = ctx.createLinearGradient(ROAD_RIGHT + 11, 0, api.W, 0);
    parkGrad.addColorStop(0, "#3b9135");
    parkGrad.addColorStop(0.5, "#32802e");
    parkGrad.addColorStop(1, "#225720");
    ctx.fillStyle = parkGrad;
    ctx.fillRect(ROAD_RIGHT + 11, 0, api.W - (ROAD_RIGHT + 11), api.H);

    // Right side 32-bit layered trees & warm glowing streetlamps
    roadsideTrees.forEach((tr) => {
      // Soft cast shadow onto grass & road edge
      ctx.fillStyle = "rgba(8, 20, 10, 0.36)";
      ctx.beginPath();
      ctx.ellipse(tr.x + 8, tr.y + 10, tr.size * 1.05, tr.size * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep outer foliage
      ctx.fillStyle = "#18471c";
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.size, 0, Math.PI * 2);
      ctx.fill();

      // Mid canopy clusters
      ctx.fillStyle = "#2d7d32";
      ctx.beginPath();
      ctx.arc(tr.x - 4, tr.y - 4, tr.size * 0.76, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tr.x + 6, tr.y - 2, tr.size * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit crown highlight
      ctx.fillStyle = "#56cc5a";
      ctx.beginPath();
      ctx.arc(tr.x - 7, tr.y - 8, tr.size * 0.44, 0, Math.PI * 2);
      ctx.fill();

      if (tr.lamp) {
        const pulse = 0.24 + Math.sin(t * 4 + tr.y * 0.05) * 0.04;
        const lg = ctx.createRadialGradient(ROAD_RIGHT + 2, tr.y, 4, ROAD_RIGHT - 18, tr.y, 60);
        lg.addColorStop(0, `rgba(255, 232, 138, ${pulse})`);
        lg.addColorStop(1, "rgba(255, 232, 138, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(ROAD_RIGHT - 12, tr.y, 60, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#5a6578";
        ctx.fillRect(ROAD_RIGHT + 14, tr.y - 3, 24, 6);
        ctx.fillStyle = "#b8c4d9";
        ctx.fillRect(ROAD_RIGHT + 14, tr.y - 3, 24, 2);
        ctx.fillStyle = "#fff5b8";
        ctx.fillRect(ROAD_RIGHT + 7, tr.y - 5, 9, 10);
        ctx.strokeStyle = "#2b3242";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ROAD_RIGHT + 7, tr.y - 5, 9, 10);
      }
    });
  }

  function drawHouses(ctx, api, t) {
    houses.forEach((h) => {
      const y = h.y;

      // 1. Beveled Concrete Driveway & Attached 32-Bit Garage Wing
      if (h.hasGarage) {
        const dTop = y + 114;
        const dH = 40;
        // Soft driveway edge shadow
        ctx.fillStyle = "rgba(14, 38, 16, 0.28)";
        ctx.fillRect(156, dTop + dH, LAWN_RIGHT - 156, 4);

        const dGrad = ctx.createLinearGradient(156, dTop, 156, dTop + dH);
        dGrad.addColorStop(0, "#97a0a8");
        dGrad.addColorStop(0.12, "#c2c9cf");
        dGrad.addColorStop(0.86, "#adb6bd");
        dGrad.addColorStop(1, "#7b848c");
        ctx.fillStyle = dGrad;
        ctx.fillRect(156, dTop, LAWN_RIGHT - 156, dH);

        // Expansion joints & specular concrete bevel
        ctx.fillStyle = "rgba(255,255,255,0.34)";
        ctx.fillRect(156, dTop + 2, LAWN_RIGHT - 156, 2);
        ctx.fillStyle = "rgba(40,46,56,0.22)";
        ctx.fillRect(212, dTop, 2, dH);
        // Subtle 90s tire tracks on driveway
        ctx.fillStyle = "rgba(38,44,54,0.12)";
        ctx.fillRect(172, dTop + 8, LAWN_RIGHT - 178, 5);
        ctx.fillRect(172, dTop + 25, LAWN_RIGHT - 178, 5);

        // Attached Garage Wing Wall + Detailed Sectional Garage Door!
        ctx.fillStyle = "rgba(10, 24, 14, 0.36)";
        ctx.fillRect(22, dTop + 2, 158, dH + 4);

        const garWall = ctx.createLinearGradient(14, dTop - 2, 174, dTop - 2);
        garWall.addColorStop(0, h.style.wallShade);
        garWall.addColorStop(0.75, h.style.wall);
        garWall.addColorStop(1, h.style.wallShade);
        ctx.fillStyle = garWall;
        ctx.fillRect(14, dTop - 2, 160, dH + 2);
        ctx.strokeStyle = "#26221e";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(14, dTop - 2, 160, dH + 2);

        // Garage Roof Overhang Trim
        const garRoof = ctx.createLinearGradient(10, dTop - 4, 156, dTop - 4);
        garRoof.addColorStop(0, h.style.roofDark);
        garRoof.addColorStop(0.5, h.style.roof);
        garRoof.addColorStop(1, h.style.roofDark);
        ctx.fillStyle = garRoof;
        ctx.fillRect(10, dTop - 4, 146, dH + 6);
        // Mini shingle lines on garage roof
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        for (let gry = dTop + 4; gry < dTop + dH; gry += 10) {
          ctx.fillRect(12, gry, 142, 2);
        }
        ctx.strokeStyle = "#1f1512";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(10, dTop - 4, 146, dH + 6);

        // Detailed Sectional Garage Door facing the driveway (right side of garage wing)
        const gdX = 156;
        const gdY = dTop + 3;
        const gdW = 16;
        const gdH = dH - 7;
        // Recessed shadow frame
        ctx.fillStyle = "#242830";
        ctx.fillRect(gdX - 1, gdY - 1, gdW + 2, gdH + 2);
        // Sectional panels with subtle bevel gradient
        const gdGrad = ctx.createLinearGradient(gdX, gdY, gdX + gdW, gdY);
        gdGrad.addColorStop(0, h.style.garageTrim);
        gdGrad.addColorStop(0.35, h.style.garage);
        gdGrad.addColorStop(1, h.style.garageTrim);
        ctx.fillStyle = gdGrad;
        ctx.fillRect(gdX, gdY, gdW, gdH);

        // Horizontal sectional panel seams & embossed panels
        const panels = h.hasDoubleBay ? 4 : 3;
        const pH = gdH / panels;
        for (let pi = 0; pi < panels; pi++) {
          const py = gdY + pi * pH;
          ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
          ctx.fillRect(gdX, py, gdW, 1.5);
          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.fillRect(gdX + 2, py + 2, gdW - 4, pH - 4);
          ctx.strokeStyle = "rgba(0, 0, 0, 0.16)";
          ctx.lineWidth = 1;
          ctx.strokeRect(gdX + 2.5, py + 2.5, gdW - 5, pH - 5);
        }
        // Top frosted garage glass window panes on outer edge
        ctx.fillStyle = "#9ad9f5";
        ctx.fillRect(gdX + gdW - 5, gdY + 3, 3.5, 6);
        ctx.fillRect(gdX + gdW - 5, gdY + gdH - 9, 3.5, 6);
        // Metallic garage door handle
        ctx.fillStyle = "#475569";
        ctx.fillRect(gdX + 3, gdY + gdH / 2 - 2.5, 3, 5);
      }

      // 2. Beveled Stone Walkway from porch to sidewalk
      ctx.fillStyle = "rgba(18, 46, 18, 0.28)";
      ctx.fillRect(195, y + 88, LAWN_RIGHT - 195, 4);
      const walkGrad = ctx.createLinearGradient(195, y + 66, 195, y + 88);
      walkGrad.addColorStop(0, "#e3ddd0");
      walkGrad.addColorStop(1, "#b5ae9e");
      ctx.fillStyle = walkGrad;
      ctx.fillRect(195, y + 66, LAWN_RIGHT - 195, 22);
      for (let sx = 204; sx < LAWN_RIGHT - 6; sx += 18) {
        ctx.fillStyle = "#8a8272";
        ctx.fillRect(sx, y + 66, 2, 22);
        ctx.fillStyle = "rgba(255,255,255,0.48)";
        ctx.fillRect(sx + 2, y + 67, 1, 20);
      }

      // 3. Lush 32-bit Ornamental Shrubs & Flowers along foundation
      [y + 18, y + 106].forEach((sy) => {
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(187, sy + 5, 13, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#174720";
        ctx.beginPath();
        ctx.arc(184, sy + 2, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.style.shrub;
        ctx.beginPath();
        ctx.arc(182, sy, 8.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#52b85e";
        ctx.beginPath();
        ctx.arc(179, sy - 3, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.style.flower;
        ctx.fillRect(179, sy - 3, 3, 3);
        ctx.fillRect(185, sy + 1, 3, 3);
      });

      // 4. Angled Multi-Layer House Cast Shadow onto lawn
      ctx.fillStyle = "rgba(10, 26, 14, 0.42)";
      ctx.fillRect(20, y + 16, 178, 108);

      // Beveled House Body with clapboard siding & corner trim boards
      const wallGrad = ctx.createLinearGradient(12, y + 10, 180, y + 10);
      wallGrad.addColorStop(0, h.style.wallShade);
      wallGrad.addColorStop(0.72, h.style.wall);
      wallGrad.addColorStop(1, h.style.wallShade);
      ctx.fillStyle = wallGrad;
      ctx.fillRect(12, y + 10, 168, 106);
      ctx.fillStyle = "rgba(0,0,0,0.09)";
      for (let sl = y + 18; sl < y + 114; sl += 8) {
        ctx.fillRect(14, sl, 164, 1.2);
      }
      // White corner trim posts
      ctx.fillStyle = h.style.trim;
      ctx.fillRect(174, y + 10, 5, 106);
      ctx.strokeStyle = "#26221e";
      ctx.lineWidth = 2;
      ctx.strokeRect(12, y + 10, 168, 106);

      // 5. Front Porch (+75 Target!) with wood plank deck, steps, railings & warm glowing porch light!
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(175, y + 50, 56, 58);
      const porchGrad = ctx.createLinearGradient(172, y + 46, 224, y + 46);
      if (h.porchHit) {
        porchGrad.addColorStop(0, "#4ec4ad");
        porchGrad.addColorStop(1, "#82edd8");
      } else {
        porchGrad.addColorStop(0, "#96734a");
        porchGrad.addColorStop(0.82, "#cca97a");
        porchGrad.addColorStop(1, "#e6c89c");
      }
      ctx.fillStyle = porchGrad;
      ctx.fillRect(172, y + 46, 52, 58);

      // Deck plank lines & front entry steps
      ctx.fillStyle = "rgba(62, 42, 18, 0.24)";
      for (let py = y + 53; py < y + 102; py += 7) {
        ctx.fillRect(174, py, 48, 1);
      }
      // Porch steps stepping down to stone walkway
      ctx.fillStyle = "#b59164";
      ctx.fillRect(224, y + 65, 6, 24);
      ctx.fillStyle = "#dfc194";
      ctx.fillRect(224, y + 65, 2, 24);

      ctx.strokeStyle = "#4a351d";
      ctx.lineWidth = 2;
      ctx.strokeRect(172, y + 46, 52, 58);

      // White porch railings & corner pillars
      ctx.fillStyle = h.style.trim;
      ctx.fillRect(172, y + 46, 52, 3);
      ctx.fillRect(172, y + 101, 52, 3);
      ctx.fillRect(218, y + 46, 6, 6);
      ctx.fillRect(218, y + 98, 6, 6);

      // Welcome mat
      ctx.fillStyle = h.porchHit ? "#18e0c8" : "#8c4320";
      ctx.fillRect(182, y + 63, 30, 24);
      ctx.strokeStyle = "#f2d6a2";
      ctx.lineWidth = 1;
      ctx.strokeRect(184, y + 65, 26, 20);
      ctx.fillStyle = "#fff8e1";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(h.porchHit ? "PAID" : "PORCH", 197, y + 78);

      // Front Door with brass knob & house address plaque
      ctx.fillStyle = h.style.door;
      ctx.fillRect(166, y + 62, 10, 26);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(172, y + 74, 2, 3);
      // Tiny address plaque on wall beside porch
      ctx.fillStyle = "#1e2436";
      ctx.fillRect(164, y + 91, 14, 9);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 6px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(h.houseNum).slice(-2), 171, y + 98);

      // Warm Glowing Porch Light Sconce casting golden light pool over the porch!
      const lampX = 177;
      const lampY = y + 55;
      const lampFlicker = 0.34 + Math.sin(t * 5.2 + h.lampPhase) * 0.05;
      const porchLight = ctx.createRadialGradient(lampX, lampY, 2, lampX + 12, lampY + 12, 42);
      porchLight.addColorStop(0, `rgba(255, 238, 150, ${lampFlicker + 0.14})`);
      porchLight.addColorStop(0.45, `rgba(255, 206, 94, ${lampFlicker * 0.6})`);
      porchLight.addColorStop(1, "rgba(255, 196, 74, 0)");
      ctx.fillStyle = porchLight;
      ctx.beginPath();
      ctx.arc(lampX + 12, lampY + 12, 42, 0, Math.PI * 2);
      ctx.fill();

      // Brass lantern sconce fixture
      ctx.fillStyle = "#5c4218";
      ctx.fillRect(lampX - 4, lampY - 4, 8, 8);
      ctx.fillStyle = "#fff6b3";
      ctx.fillRect(lampX - 2.5, lampY - 2.5, 5, 5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(lampX - 1, lampY - 1, 2, 2);

      // 6. Multi-Layer Architectural 32-Bit Shingled Roof with overhanging eave shadow
      // Eave shadow cast onto house siding & porch roof edge
      ctx.fillStyle = "rgba(8, 12, 20, 0.34)";
      ctx.fillRect(12, y + 7, 156, 114);

      const roofGrad = ctx.createLinearGradient(8, y + 3, 162, y + 3);
      roofGrad.addColorStop(0, h.style.roofDark);
      roofGrad.addColorStop(0.42, h.style.roof);
      roofGrad.addColorStop(0.5, h.style.roofLight);
      roofGrad.addColorStop(0.58, h.style.roof);
      roofGrad.addColorStop(1, h.style.roofDark);
      ctx.fillStyle = roofGrad;
      ctx.fillRect(8, y + 3, 154, 114);

      // Staggered Individual Shingle Rows with tab dividers & sunlit edges
      for (let row = 0; row < 10; row++) {
        const ry = y + 9 + row * 10.5;
        ctx.fillStyle = "rgba(0,0,0,0.26)";
        ctx.fillRect(10, ry + 8, 150, 2);
        ctx.fillStyle = "rgba(255,255,255,0.1)";
        ctx.fillRect(10, ry, 150, 1.2);
        // Individual staggered shingle tab seams
        const tabOff = (row % 2) * 8;
        ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
        for (let sx = 16 + tabOff; sx < 158; sx += 16) {
          ctx.fillRect(sx, ry, 1.5, 9);
        }
      }

      // Highlighted Ridge Cap Beam with individual ridge tiles
      ctx.fillStyle = h.style.roofLight;
      ctx.fillRect(80, y + 3, 9, 114);
      ctx.fillStyle = "rgba(255,255,255,0.26)";
      ctx.fillRect(81, y + 3, 3, 114);
      ctx.fillStyle = "rgba(0,0,0,0.24)";
      for (let rty = y + 11; rty < y + 115; rty += 11) {
        ctx.fillRect(80, rty, 9, 1.5);
      }

      // Crisp Gutter & Roof Outline
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(159, y + 3, 3, 114);
      ctx.strokeStyle = "#1f1512";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, y + 3, 154, 114);

      // Detailed Brick Chimney with mortar & stone cap
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.fillRect(36, y + 21, 24, 21);
      ctx.fillStyle = "#8c332b";
      ctx.fillRect(31, y + 16, 24, 21);
      ctx.fillStyle = "#b85446";
      ctx.fillRect(32, y + 17, 22, 4);
      ctx.fillStyle = "#331411";
      ctx.fillRect(36, y + 21, 14, 11);
      ctx.strokeStyle = "#e2d4c5";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(31, y + 16, 24, 21);

      // 7. Breakable Sunlit / Warm Glowing Front Bay Window (+50 gag)
      const wx = 114;
      const wy = y + 28;
      const ww = 44;
      const wh = 28;
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(wx + 2, wy + 2, ww + 2, wh + 2);

      if (h.windowBroken) {
        ctx.fillStyle = "#141824";
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = "#c9f5ff";
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 13, wy + 8);
        ctx.lineTo(wx + 6, wy + wh);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(wx + ww, wy);
        ctx.lineTo(wx + ww - 11, wy + 13);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = h.style.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
        if (h.windowGagTimer > 0 && api.imgs.dad && api.imgs.dad.complete) {
          api.drawSprite(api.imgs.dad, wx + ww / 2, wy + wh + 6, 36);
        }
      } else {
        const winGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        winGrad.addColorStop(0, "#fff5b8");
        winGrad.addColorStop(0.45, "#ffd06b");
        winGrad.addColorStop(1, "#5ec5f2");
        ctx.fillStyle = winGrad;
        ctx.fillRect(wx, wy, ww, wh);

        ctx.fillStyle = "rgba(255, 228, 130, 0.16)";
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath();
        ctx.moveTo(wx + 4, wy + 3);
        ctx.lineTo(wx + 16, wy + 3);
        ctx.lineTo(wx + 8, wy + 16);
        ctx.lineTo(wx + 4, wy + 12);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = h.style.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.fillStyle = h.style.trim;
        ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
      }

      // 8. Curbside 32-bit Mailbox (+150 Bullseye!)
      const mbX = LAWN_RIGHT - 12;
      const mbY = y + h.mailboxYOffset;

      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(mbX + 5, mbY + 16, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4d2f16";
      ctx.fillRect(mbX - 3, mbY + 2, 6, 16);
      ctx.fillStyle = "#7a4e26";
      ctx.fillRect(mbX - 3, mbY + 2, 2, 16);

      const mbGrad = ctx.createLinearGradient(mbX - 11, mbY - 11, mbX - 11, mbY + 4);
      if (h.mailboxHit) {
        mbGrad.addColorStop(0, "#fff2a6");
        mbGrad.addColorStop(0.5, "#ffd24c");
        mbGrad.addColorStop(1, "#c78d14");
      } else {
        mbGrad.addColorStop(0, "#5c8df5");
        mbGrad.addColorStop(0.45, "#2b54b0");
        mbGrad.addColorStop(1, "#18316e");
      }
      ctx.fillStyle = mbGrad;
      ctx.fillRect(mbX - 11, mbY - 10, 22, 14);
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.fillRect(mbX - 10, mbY - 9, 20, 3);
      ctx.strokeStyle = "#0e1529";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mbX - 11, mbY - 10, 22, 14);

      ctx.fillStyle = "#ff2e51";
      if (h.mailboxHit) {
        ctx.fillRect(mbX + 6, mbY - 22, 4, 14);
        ctx.fillRect(mbX + 6, mbY - 22, 10, 5);
        ctx.fillStyle = "#ff9eb0";
        ctx.fillRect(mbX + 7, mbY - 21, 7, 2);
      } else {
        ctx.fillRect(mbX + 2, mbY - 6, 11, 4);
      }

      if (!h.mailboxHit) {
        const pulse = 0.55 + Math.sin(t * 7 + h.id) * 0.3;
        ctx.strokeStyle = `rgba(255, 218, 92, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(mbX - 14, mbY - 13, 28, 20);
      }
    });
  }

  function drawObstacles(ctx, api, t) {
    // Bonus VHS pickups with glowing 32-bit aura
    pickups.forEach((p) => {
      const bob = Math.sin(p.bob) * 3.5;
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 24);
      glow.addColorStop(0, "rgba(78, 242, 184, 0.55)");
      glow.addColorStop(0.6, "rgba(24, 224, 200, 0.18)");
      glow.addColorStop(1, "rgba(24, 224, 200, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      api.drawSprite(api.imgs.vhsRewind, p.x, p.y + 10 + bob, 28);
    });

    obstacles.forEach((o) => {
      if (o.kind === "minivan") {
        const x = o.x - o.w / 2;
        const y = o.y - o.h / 2;

        // Warm headlight glow beams ahead of van
        const hl = ctx.createLinearGradient(x, y, x, y - 34);
        hl.addColorStop(0, "rgba(255, 244, 178, 0.28)");
        hl.addColorStop(1, "rgba(255, 244, 178, 0)");
        ctx.fillStyle = hl;
        ctx.fillRect(x + 2, y - 34, o.w - 4, 34);

        // Deep cast ground shadow
        ctx.fillStyle = "rgba(6, 8, 16, 0.54)";
        ctx.beginPath();
        ctx.roundRect(x + 6, y + 7, o.w, o.h, 6);
        ctx.fill();

        // Side mirrors
        ctx.fillStyle = o.colorDark;
        ctx.fillRect(x - 4, y + 20, 5, 8);
        ctx.fillRect(x + o.w - 1, y + 20, 5, 8);

        // Metallic 32-bit body gradient
        const bodyGrad = ctx.createLinearGradient(x, y, x + o.w, y);
        bodyGrad.addColorStop(0, o.colorDark);
        bodyGrad.addColorStop(0.22, o.colorLight);
        bodyGrad.addColorStop(0.55, o.color);
        bodyGrad.addColorStop(1, o.colorDark);
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, o.w, o.h, 6);
        ctx.fill();

        // 1994 woodgrain side paneling with chrome trim
        if (o.woodPanel) {
          ctx.fillStyle = "#c48441";
          ctx.fillRect(x + 2, y + 16, 6, o.h - 32);
          ctx.fillRect(x + o.w - 8, y + 16, 6, o.h - 32);
          ctx.fillStyle = "#e8c48e";
          ctx.fillRect(x + 2, y + 16, 1.5, o.h - 32);
          ctx.fillRect(x + o.w - 3.5, y + 16, 1.5, o.h - 32);
        }

        // Front & rear tinted windshields with sky glare
        const glassGrad = ctx.createLinearGradient(x + 7, y + 16, x + o.w - 7, y + 34);
        glassGrad.addColorStop(0, "#1c2b3d");
        glassGrad.addColorStop(0.5, "#46769e");
        glassGrad.addColorStop(1, "#182433");
        ctx.fillStyle = glassGrad;
        ctx.fillRect(x + 7, y + 15, o.w - 14, 19);
        ctx.fillRect(x + 8, y + o.h - 24, o.w - 16, 14);
        ctx.fillStyle = "rgba(204, 240, 255, 0.44)";
        ctx.fillRect(x + 11, y + 18, 12, 4);
        ctx.fillRect(x + 12, y + o.h - 21, 10, 3);

        // Beveled roof highlight panel & luggage rack
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(x + 9, y + 37, o.w - 18, o.h - 64);
        ctx.fillStyle = "#161b26";
        ctx.fillRect(x + 11, y + 40, 3, o.h - 70);
        ctx.fillRect(x + o.w - 14, y + 40, 3, o.h - 70);
        ctx.fillRect(x + 11, y + 46, o.w - 22, 3);
        ctx.fillRect(x + 11, y + 66, o.w - 22, 3);

        // Chrome bumpers
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(x + 3, y - 1, o.w - 6, 3);
        ctx.fillRect(x + 3, y + o.h - 2, o.w - 6, 3);

        // Bright red taillights & warm headlights
        ctx.fillStyle = "#ff3b5c";
        ctx.fillRect(x + 5, y + o.h - 5, 12, 4);
        ctx.fillRect(x + o.w - 17, y + o.h - 5, 12, 4);
        ctx.fillStyle = "#fff5b3";
        ctx.fillRect(x + 5, y + 1, 12, 4);
        ctx.fillRect(x + o.w - 17, y + 1, 12, 4);

        ctx.strokeStyle = "#10141f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, o.w, o.h, 6);
        ctx.stroke();
      } else if (o.kind === "sprinkler") {
        // 32-Bit Spinning Sprinkler with Animated Water-Spray Droplets & Splash Ripples!
        const sprayReach = 34 + Math.sin(o.phase) * 26;
        const spinAng = t * 14 + o.phase;

        // Wet sidewalk puddle + animated concentric splash ripples
        ctx.fillStyle = "rgba(24, 86, 130, 0.30)";
        ctx.beginPath();
        ctx.ellipse(o.x + sprayReach * 0.7, o.y + 2, sprayReach * 0.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        const ripplePhase = (t * 2.8 + o.phase) % 1;
        ctx.strokeStyle = `rgba(186, 244, 255, ${0.65 * (1 - ripplePhase)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(
          o.x + sprayReach,
          o.y + 1,
          5 + ripplePhase * 15,
          3 + ripplePhase * 7,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Brass base & spinning metallic rotor arms
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath();
        ctx.ellipse(o.x + 1, o.y + 3, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d99b1e";
        ctx.beginPath();
        ctx.arc(o.x, o.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff3b0";
        ctx.beginPath();
        ctx.arc(o.x - 1.5, o.y - 1.5, 4, 0, Math.PI * 2);
        ctx.fill();

        // Rotating 3-blade brass spray rotor
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(spinAng);
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2.4;
        for (let b = 0; b < 3; b++) {
          const ba = (b * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ba) * 8, Math.sin(ba) * 8);
          ctx.stroke();
        }
        ctx.fillStyle = "#334155";
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Layered sparkling water arcs
        for (let s = -1; s <= 1; s++) {
          ctx.strokeStyle = "rgba(56, 214, 255, 0.78)";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.quadraticCurveTo(o.x + sprayReach * 0.5, o.y + s * 11 - 14, o.x + sprayReach, o.y + s * 9);
          ctx.stroke();

          ctx.strokeStyle = "rgba(235, 252, 255, 0.72)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Animated flying spinning water-spray droplets along the arcs & radial rotor spray!
        for (let d = 0; d < 10; d++) {
          const prog = (t * 2.6 + d * 0.1 + o.phase * 0.15) % 1;
          const lane = (d % 3) - 1;
          const dx = o.x + sprayReach * prog;
          const arcLift = Math.sin(prog * Math.PI) * 14;
          const dy = o.y + lane * (9 * prog) - arcLift + Math.sin(t * 22 + d) * 1.6;
          const dr = 1.6 + Math.sin(prog * Math.PI) * 2.2;
          ctx.fillStyle = d % 2 === 0 ? "rgba(186, 248, 255, 0.92)" : "rgba(56, 214, 255, 0.88)";
          ctx.beginPath();
          ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          ctx.fill();
        }

        // Radial misty droplets flung from spinning head
        for (let rd = 0; rd < 5; rd++) {
          const rAng = spinAng + (rd * Math.PI * 2) / 5;
          const rDist = 10 + ((t * 48 + rd * 7) % 16);
          ctx.fillStyle = "rgba(224, 252, 255, 0.78)";
          ctx.beginPath();
          ctx.arc(o.x + Math.cos(rAng) * rDist, o.y + Math.sin(rAng) * rDist * 0.75, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bright splash crest
        ctx.fillStyle = "#ebfdff";
        ctx.beginPath();
        ctx.arc(o.x + sprayReach, o.y + Math.sin(t * 26) * 3.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.kind === "skateboard") {
        // Cast shadow
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.beginPath();
        ctx.ellipse(o.x + 2, o.y + 10, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Beveled 90s neon deck
        ctx.fillStyle = "#ff4dc4";
        ctx.fillRect(o.x - 7, o.y - 12, 14, 24);
        ctx.fillStyle = "#18e0c8";
        ctx.fillRect(o.x - 4, o.y - 9, 8, 18);
        ctx.strokeStyle = "#1a1526";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(o.x - 7, o.y - 12, 14, 24);
        // Urethane wheels
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(o.x - 10, o.y - 9, 3, 5);
        ctx.fillRect(o.x + 7, o.y - 9, 3, 5);
        ctx.fillRect(o.x - 10, o.y + 4, 3, 5);
        ctx.fillRect(o.x + 7, o.y + 4, 3, 5);
        api.drawSprite(api.imgs[o.rider], o.x, o.y + 4, 48, o.vx < 0, o.vx * 0.002);
      } else if (o.kind === "dog") {
        // Animated Running & Barking 32-Bit Neighborhood Dog!
        const runCycle = o.phase * 2.6;
        const bodyBounce = Math.abs(Math.sin(runCycle)) * -3.5;
        const bodyPitch = Math.cos(runCycle) * 0.08;
        const barking = Math.floor(t * 5 + o.phase) % 2 === 0;

        // Ground shadow stretching slightly with stride
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath();
        ctx.ellipse(o.x + 1, o.y + 12, 17 + Math.sin(runCycle) * 2, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tiny dust flicks behind galloping paws
        ctx.fillStyle = "rgba(220, 224, 232, 0.45)";
        ctx.beginPath();
        ctx.arc(o.x - 16 - ((t * 36) % 10), o.y + 10, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(o.x, o.y + bodyBounce);
        ctx.rotate(bodyPitch);

        // Articulated leg helper (back pair darker, front pair lighter)
        const drawLeg = (hipX, hipY, ang, col, pawCol) => {
          ctx.save();
          ctx.translate(hipX, hipY);
          ctx.rotate(ang);
          ctx.fillStyle = col;
          ctx.fillRect(-2, 0, 4.5, 9);
          ctx.fillStyle = pawCol;
          ctx.fillRect(-1.5, 7.5, 5.5, 3);
          ctx.restore();
        };

        const rearSwing = Math.sin(runCycle) * 0.72;
        const frontSwing = Math.sin(runCycle + Math.PI * 0.85) * 0.75;

        // Far-side running legs (back layer)
        drawLeg(-8, 4, -rearSwing, "#542a0e", "#3d1d08");
        drawLeg(5, 4, -frontSwing, "#542a0e", "#3d1d08");

        // Wagging tail
        ctx.save();
        ctx.translate(-12, -4);
        ctx.rotate(-0.5 + Math.sin(t * 24 + o.phase) * 0.55);
        ctx.fillStyle = "#6e3814";
        ctx.fillRect(-7, -2, 8, 4);
        ctx.restore();

        // Shaded 32-bit torso
        ctx.fillStyle = "#8c4f20";
        ctx.beginPath();
        ctx.roundRect(-13, -7, 25, 14, 5);
        ctx.fill();
        ctx.fillStyle = "#c97d38";
        ctx.beginPath();
        ctx.roundRect(-12, -7, 23, 7, 4);
        ctx.fill();
        ctx.fillStyle = "#e3a15b";
        ctx.fillRect(-8, -5.5, 14, 2.5);

        // Near-side running legs (front layer)
        drawLeg(-9, 4, rearSwing, "#7a4219", "#c9894b");
        drawLeg(6, 4, frontSwing, "#7a4219", "#c9894b");

        // Red collar with gold tag
        ctx.fillStyle = "#ff2e51";
        ctx.fillRect(6, -6, 3.5, 11);
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(8, 3, 2.5, 2.5);

        // Expressive Head, Snout & Animated Barking Jaw
        ctx.fillStyle = "#cf843e";
        ctx.beginPath();
        ctx.roundRect(7, -12, 13, 10, 3);
        ctx.fill();
        // Snout & black nose
        ctx.fillStyle = "#e39d56";
        ctx.fillRect(17, -9, 5, 5);
        ctx.fillStyle = "#1c1108";
        ctx.fillRect(20, -9, 3, 3);
        // Eye
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(13, -10, 3, 3);
        ctx.fillStyle = "#140b05";
        ctx.fillRect(14.5, -9.5, 1.8, 2);
        // Animated open barking lower jaw
        if (barking) {
          ctx.fillStyle = "#7a1c28";
          ctx.fillRect(15, -4, 6, 3.5);
          ctx.fillStyle = "#b5692b";
          ctx.fillRect(15, -1, 6, 2.5);
        } else {
          ctx.fillStyle = "#b5692b";
          ctx.fillRect(15, -4, 6, 2.5);
        }

        // Flopping ear synced with run bounce
        ctx.save();
        ctx.translate(10, -11);
        ctx.rotate(Math.sin(runCycle) * 0.25);
        ctx.fillStyle = "#5c3012";
        ctx.fillRect(-2, 0, 5, 7);
        ctx.restore();

        ctx.restore();

        // Comic ARF! bubble synced with open-jaw bark
        if (barking) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(o.x + 6, o.y - 31, 34, 14);
          ctx.strokeStyle = "#181a24";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(o.x + 6, o.y - 31, 34, 14);
          ctx.fillStyle = "#e0243d";
          ctx.font = "bold 9px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("ARF!", o.x + 23, o.y - 21);
        }
      }
    });
  }

  function drawNotices(ctx) {
    notices.forEach((n) => {
      // Motion ribbon trail while airborne
      if (n.active && n.trail && n.trail.length > 1) {
        ctx.strokeStyle = "rgba(255, 77, 109, 0.52)";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(n.trail[0].x, n.trail[0].y);
        for (let k = 1; k < n.trail.length; k++) {
          ctx.lineTo(n.trail[k].x, n.trail[k].y);
        }
        ctx.stroke();
      }

      // Ground shadow scaled slightly with altitude
      const shadowScale = Math.max(0.55, 1 - n.z / 95);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(n.x, n.y + 4, 11 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright 32-bit Red Overdue VHS Notice flyer
      ctx.save();
      ctx.translate(n.x, n.y - n.z);
      ctx.rotate(n.rot);
      ctx.fillStyle = "#e61938";
      ctx.fillRect(-11, -7, 22, 14);
      ctx.fillStyle = "#ff5c77";
      ctx.fillRect(-11, -7, 22, 5);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-11, -7, 22, 14);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-8, -2, 16, 4);
      ctx.restore();
    });
  }

  function drawSkatePuffs(ctx) {
    skatePuffs.forEach((pf) => {
      const alpha = Math.max(0, pf.life / pf.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pf.color;
      if (pf.kind === "spark") {
        ctx.fillRect(pf.x - pf.r * 0.6, pf.y - pf.r * 0.6, pf.r * 1.4, pf.r * 2.2);
      } else {
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawPlayer(ctx, api, t) {
    drawSkatePuffs(ctx);

    if (invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) return;

    // 1. Kick-tail Ollie Pop kinematics (on notice toss!)
    const throwProg = throwAnim > 0 ? 1 - throwAnim / 0.30 : 0; // 0 -> 1 across throw
    const isOllie = throwAnim > 0;
    const ollieSin = isOllie ? Math.sin(throwProg * Math.PI) : 0;
    const ollieLift = ollieSin * 17;
    // Nose pops UP sharply on takeoff, flattens at apex, snaps down on landing
    const olliePitch = isOllie ? Math.sin(throwProg * Math.PI * 2) * 0.16 - ollieSin * 0.12 : 0;

    // 2. Animated Kicking / Pushing Foot Cycle (active when cruising on pavement)
    const pushing = !isOllie && pushCycle < 0.38;
    const pushT = pushing ? pushCycle / 0.38 : 0; // 0..1 during push stroke
    const pushSin = pushing ? Math.sin(pushT * Math.PI) : 0;
    const pushDip = pushSin * 3.2;

    // 3. Rhythmic Carving Body Sway & Squash-and-Stretch
    const pumpBob = Math.sin(wheelPhase * 0.95) * 2.4 + pushDip;
    const bodySwayX = Math.sin(wheelPhase * 0.48) * 2.2 + carveTilt * 8;
    const crouchY = api.input.up ? 3.5 : api.input.down ? -1.5 : 0;

    let scaleX = 1 + Math.sin(wheelPhase * 0.95) * 0.025;
    let scaleY = 1 - Math.sin(wheelPhase * 0.95) * 0.025;
    if (api.input.up) {
      scaleX *= 1.04;
      scaleY *= 0.94;
    }
    if (isOllie) {
      scaleX *= 1 - ollieSin * 0.08;
      scaleY *= 1 + ollieSin * 0.1;
    } else if (ollieSquash > 0) {
      const sq = Math.sin(ollieSquash * Math.PI) * 0.14;
      scaleX *= 1 + sq;
      scaleY *= 1 - sq * 0.85;
    }

    const totalTilt =
      carveTilt +
      olliePitch +
      (pushing ? -pushSin * 0.08 : 0) +
      Math.sin(wheelPhase * 0.45) * 0.035;

    const px = playerX + bodySwayX;
    const spriteBottomY = playerY + 12 + pumpBob + crouchY - ollieLift;

    // 4. Soft Oval Ground Shadow on pavement (separates & shrinks during kick-tail ollie pop!)
    const shadowScale = Math.max(0.62, 1 - ollieLift * 0.022);
    const shadowAlpha = Math.max(0.24, 0.56 - ollieLift * 0.014);
    const shadowGrad = ctx.createRadialGradient(
      playerX + 2,
      playerY + 9,
      4,
      playerX + 2,
      playerY + 9,
      30 * shadowScale
    );
    shadowGrad.addColorStop(0, `rgba(8, 10, 20, ${shadowAlpha})`);
    shadowGrad.addColorStop(0.65, `rgba(8, 10, 20, ${shadowAlpha * 0.45})`);
    shadowGrad.addColorStop(1, "rgba(8, 10, 20, 0)");
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(playerX + 2, playerY + 9, 30 * shadowScale, 10.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Dynamic Wheel Motion-Blur Lines & Spinning Urethane Wheel Glints
    const speedIntensity = api.input.up ? 1.45 : api.input.down ? 0.55 : 1.0;
    const blurLen = (16 + Math.abs(playerVx) * 0.05) * speedIntensity;
    const wheelSpots = [
      { wx: px - 17, wy: spriteBottomY - 12 }, // Front-left wheel
      { wx: px + 11, wy: spriteBottomY - 2 },  // Rear-right wheel
    ];
    ctx.save();
    wheelSpots.forEach((ws, wi) => {
      const trailGrad = ctx.createLinearGradient(ws.wx, ws.wy, ws.wx - carveTilt * 28, ws.wy + blurLen + 10);
      trailGrad.addColorStop(0, api.input.up ? "rgba(24, 224, 200, 0.72)" : "rgba(255, 210, 76, 0.52)");
      trailGrad.addColorStop(0.5, "rgba(255, 77, 196, 0.34)");
      trailGrad.addColorStop(1, "rgba(255, 77, 196, 0)");
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = api.input.up ? 3 : 2.2;
      ctx.beginPath();
      ctx.moveTo(ws.wx, ws.wy);
      ctx.lineTo(ws.wx - carveTilt * 26, ws.wy + blurLen + (wi === 1 ? 5 : 0));
      ctx.stroke();

      // Secondary crisp white motion-blur speed streak
      ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ws.wx + 2.5, ws.wy + 2);
      ctx.lineTo(ws.wx + 2.5 - carveTilt * 20, ws.wy + blurLen * 0.7);
      ctx.stroke();

      // Spinning wheel rim highlight glint
      const glintY = Math.sin(wheelPhase * 3.5 + wi * 2) * 2.2;
      ctx.fillStyle = "#7afff0";
      ctx.fillRect(ws.wx - 1.5, ws.wy - 2 + glintY, 3, 2);
    });
    ctx.restore();

    // 6. Animated Kicking / Pushing Bare Chimp Foot & Cuffed Jean Leg (extends off rear tail!)
    if (pushing) {
      // Foot sweeps from deck -> down onto pavement -> pushes backward -> lifts back to tail
      const kickBackX = 16 + Math.sin(pushT * Math.PI) * 14 + (pushT > 0.35 ? (pushT - 0.35) * 14 : 0);
      const kickDownY = -12 + Math.sin(pushT * Math.PI) * 16;
      const footX = px + kickBackX;
      const footY = spriteBottomY + kickDownY;

      ctx.save();
      // Contact shadow under pushing foot
      ctx.fillStyle = "rgba(6, 8, 16, 0.36)";
      ctx.beginPath();
      ctx.ellipse(footX + 2, playerY + 12, 8 * pushSin, 3.5 * pushSin, 0, 0, Math.PI * 2);
      ctx.fill();

      // Denim leg & rolled cuff connecting Timber's right knee to pushing foot
      ctx.strokeStyle = "#26599c";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px + 9, spriteBottomY - 26);
      ctx.lineTo(footX - 3, footY - 4);
      ctx.stroke();

      // Light-blue rolled jean cuff
      ctx.strokeStyle = "#7ab4eb";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(footX - 6, footY - 8);
      ctx.lineTo(footX - 3, footY - 4);
      ctx.stroke();

      // Furry brown ankle + bare chimp foot pushing off asphalt!
      ctx.fillStyle = "#6e3819";
      ctx.beginPath();
      ctx.arc(footX - 1, footY - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e3a67b";
      ctx.beginPath();
      ctx.ellipse(footX + 3, footY + 1, 7, 3.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#241106";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Render 32-bit Skateboarding Timber (`api.imgs.timberSkate`) with live squash/stretch & carve tilt!
    const skateSprite =
      api.imgs.timberSkate && api.imgs.timberSkate.complete && api.imgs.timberSkate.naturalWidth
        ? api.imgs.timberSkate
        : api.imgs.timber;
    const drawH = 84;
    if (skateSprite && skateSprite.complete && skateSprite.naturalWidth) {
      const ratio = drawH / skateSprite.naturalHeight;
      const drawW = skateSprite.naturalWidth * ratio;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, spriteBottomY);
      ctx.rotate(totalTilt);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(skateSprite, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    } else {
      api.drawSprite(skateSprite, px, spriteBottomY, drawH, false, totalTilt);
    }

    // 8. Visibly Animated Throwing Arm & Fluttering Rolled Red Overdue Notice!
    const shoulderX = px - 14;
    const shoulderY = spriteBottomY - 54;
    if (isOllie) {
      // Dynamic whip-throw arc: windup -> snappy forward-left release -> follow-through
      const armAng = -2.35 + throwProg * 2.15;
      const elbowX = shoulderX + Math.cos(armAng) * 14;
      const elbowY = shoulderY + Math.sin(armAng) * 14;
      const handX = shoulderX + Math.cos(armAng - 0.15) * 26;
      const handY = shoulderY + Math.sin(armAng - 0.15) * 26;

      ctx.save();
      // Flannel plaid sleeve cuff
      ctx.strokeStyle = "#c91e32";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();
      ctx.strokeStyle = "#1c335e";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Furry brown forearm + outstretched chimp hand
      ctx.strokeStyle = "#6e3819";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.fillStyle = "#e3a67b";
      ctx.beginPath();
      ctx.arc(handX, handY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#241106";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Fluttering Rolled Red Overdue Notice whipping out of Timber's hand during release!
      if (throwProg < 0.58) {
        const flutter = Math.sin(t * 48) * 0.25;
        ctx.save();
        ctx.translate(handX - 3, handY - 2);
        ctx.rotate(armAng + flutter);
        ctx.fillStyle = "#e61938";
        ctx.fillRect(-10, -4.5, 20, 9);
        ctx.fillStyle = "#ff6b84";
        ctx.fillRect(-10, -4.5, 20, 3);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-10, -4.5, 20, 9);
        // Fluttering gold late-fee ribbon band
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(-2, -4.5, 4, 9);
        ctx.restore();
      }

      // Bold crimson-gold throw swoosh arc
      const swooshAlpha = Math.max(0, 1 - throwProg * 1.15);
      ctx.strokeStyle = `rgba(255, 210, 76, ${swooshAlpha * 0.88})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(shoulderX, shoulderY, 27, Math.PI * 0.72, Math.PI * 1.48);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 77, 109, ${swooshAlpha * 0.72})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shoulderX - 2, shoulderY, 32, Math.PI * 0.8, Math.PI * 1.38);
      ctx.stroke();
      ctx.restore();
    } else {
      // Subtle animated wind-flutter on the rolled red Overdue Notice Timber holds while skating!
      const nx = px - 25 + Math.sin(wheelPhase * 0.9) * 1.2;
      const ny = spriteBottomY - 68 + Math.cos(wheelPhase * 0.9) * 1.4;
      const flutter = Math.sin(t * 16) * 0.14;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(-0.55 + flutter);
      ctx.fillStyle = "rgba(255, 77, 109, 0.85)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -4 + Math.sin(t * 22) * 2);
      ctx.lineTo(-7, 4 + Math.cos(t * 22) * 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-4, -1.5, 4, 3);
      ctx.restore();
    }
  }

  function drawHud(ctx, api, running) {
    // Crisp 32-bit Neo Geo top HUD bar with bevel gradient & neon trim
    const hudGrad = ctx.createLinearGradient(0, 0, 0, 40);
    hudGrad.addColorStop(0, "rgba(18, 24, 48, 0.94)");
    hudGrad.addColorStop(1, "rgba(10, 14, 30, 0.92)");
    ctx.fillStyle = hudGrad;
    ctx.fillRect(0, 0, api.W, 40);

    // Neon dual underline trim
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 38, api.W, 2);
    ctx.fillStyle = "rgba(24, 224, 200, 0.55)";
    ctx.fillRect(0, 36, api.W, 2);

    const drawShadowText = (txt, x, y, color, align, font) => {
      ctx.font = font || "bold 13px Consolas, monospace";
      ctx.textAlign = align || "left";
      ctx.fillStyle = "#060812";
      ctx.fillText(txt, x + 1.5, y + 1.5);
      ctx.fillStyle = color;
      ctx.fillText(txt, x, y);
    };

    drawShadowText(`SUNRISE ESTATES - BLOCK ${api.getWave()}`, 14, 24, "#ffd24c", "left");

    // Center block status pill
    const remaining = Math.max(0, housesGoal - housesPassed);
    ctx.fillStyle = "rgba(24, 224, 200, 0.12)";
    ctx.fillRect(api.W / 2 - 118, 7, 266, 24);
    ctx.strokeStyle = "rgba(24, 224, 200, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(api.W / 2 - 118, 7, 266, 24);
    drawShadowText(
      `HOUSES: ${remaining}  |  MAILBOXES: ${mailboxesHit}`,
      api.W / 2 + 15,
      23,
      "#5ef7e4",
      "center",
      "bold 12px Consolas, monospace"
    );

    drawShadowText("TOSS: ACTION / TAP LEFT", api.W - 14, 24, "#ff9eb0", "right", "bold 12px Consolas, monospace");

    if (running && waveBannerTimer > 0) {
      const bx = api.W / 2 - 190;
      const by = 186;
      const bw = 380;
      const bh = 46;
      ctx.fillStyle = "rgba(10, 14, 30, 0.88)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.strokeStyle = "#18e0c8";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      drawShadowText(
        `BLOCK ${api.getWave()} - SKATE & CHUCK OVERDUE NOTICES!`,
        api.W / 2,
        by + 28,
        "#ffd24c",
        "center",
        "bold 14px Consolas, monospace"
      );
    }
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    drawStreet(ctx, api, t);
    drawHouses(ctx, api, t);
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
    hint: "Desktop: Arrows + Space to chuck notices | Mobile/Tablet: Tap left houses to toss, tap street or D-Pad to carve your skateboard!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
