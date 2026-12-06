// CABINET #06: LATE FEE COLLECTOR - SKATEBOARD EDITION (32-Bit Paperboy Tribute)
// Barefoot flannel-chimp Timber carves a 1994 neon skateboard down Sunrise Estates,
// dodging sprinklers, rogue skaters, parked minivans, and barking dogs while chucking
// Red Overdue VHS Notices into Mailboxes (+150), Front Porches (+75), and Bay Windows (+50 gag)!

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
  let wheelPhase = 0;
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
      wallShade: "#c7ae82",
      trim: "#fffdf7",
      roof: "#943b2c",
      roofDark: "#632218",
      roofLight: "#b85542",
      door: "#265585",
      shrub: "#2c7a38",
      flower: "#ff5c8a",
    },
    {
      wall: "#c2dbe8",
      wallShade: "#94b5c9",
      trim: "#f8fafc",
      roof: "#3b4963",
      roofDark: "#242e42",
      roofLight: "#55688a",
      door: "#a82832",
      shrub: "#246e36",
      flower: "#ffd24c",
    },
    {
      wall: "#d6e8bf",
      wallShade: "#a8c28c",
      trim: "#fffef5",
      roof: "#664f3b",
      roofDark: "#453324",
      roofLight: "#876a52",
      door: "#bd6d19",
      shrub: "#2f853c",
      flower: "#ff7b54",
    },
    {
      wall: "#f2ccb8",
      wallShade: "#cfa088",
      trim: "#ffffff",
      roof: "#75334e",
      roofDark: "#4d1d31",
      roofLight: "#994b6b",
      door: "#1f6e67",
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
    wheelPhase = 0;
    carveDustCooldown = 0;
    scrollY = 0;
    mailboxesHit = 0;
    setupBlock(api ? api.getWave() : 1);
  }

  function chuckNotice(api) {
    if (throwCooldown > 0) return;
    throwCooldown = 0.24;
    throwAnim = 0.24;
    notices.push({
      x: playerX - 20,
      y: playerY - 38,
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
    api.spawnParticles(playerX - 22, playerY - 40, "#ff4d6d", 6);
    api.spawnParticles(playerX - 18, playerY - 36, "#ffd24c", 4);
    // Ollie pop dust & tail-scrape sparks beneath skateboard
    spawnSkatePuff(playerX + 4, playerY + 4, "dust", 5);
    spawnSkatePuff(playerX + 6, playerY + 6, "spark", 5);
  }

  function spawnHouse() {
    const style = HOUSE_STYLES[housesSpawned % HOUSE_STYLES.length];
    housesSpawned += 1;
    houses.push({
      id: housesSpawned,
      y: -178,
      h: 138,
      style,
      mailboxYOffset: 88,
      mailboxHit: false,
      porchHit: false,
      windowBroken: false,
      windowGagTimer: 0,
      counted: false,
      hasDriveway: housesSpawned % 2 === 0,
      houseNum: 1990 + housesSpawned * 2,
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
    if (throwAnim > 0) throwAnim -= dt;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;
    if (carveDustCooldown > 0) carveDustCooldown -= dt;

    // Forward speed modulation with Up/Down tuck & brake
    let curSpeed = roadSpeed;
    if (api.input.up) curSpeed = roadSpeed * 1.32;
    else if (api.input.down) curSpeed = roadSpeed * 0.72;

    scrollY += curSpeed * dt;
    wheelPhase += curSpeed * dt * 0.14;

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
    const desiredTilt = Math.max(-0.22, Math.min(0.22, playerVx / 1150));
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

      n.trail.push({ x: n.x, y: n.y - n.z });
      if (n.trail.length > 6) n.trail.shift();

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
      if (o.phase !== undefined) o.phase += dt * 7;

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
          const sprayReach = 32 + Math.sin(o.phase) * 26;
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
    // 1. Sunlit 32-bit mowed suburban lawn (left)
    const stripeH = 34;
    const offset = scrollY % (stripeH * 2);
    for (let y = -stripeH * 2; y < api.H + stripeH * 2; y += stripeH) {
      const idx = Math.floor((y + scrollY) / stripeH);
      const sy = y + (offset % stripeH) - stripeH;
      const g = ctx.createLinearGradient(0, sy, LAWN_RIGHT, sy);
      if (idx % 2 === 0) {
        g.addColorStop(0, "#3b9135");
        g.addColorStop(0.55, "#52b849");
        g.addColorStop(1, "#449e3c");
      } else {
        g.addColorStop(0, "#327d2d");
        g.addColorStop(0.55, "#45a13d");
        g.addColorStop(1, "#398a32");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, sy, LAWN_RIGHT, stripeH);
    }
    // Subtle sunlit grass highlight flecks
    ctx.fillStyle = "rgba(235, 255, 168, 0.14)";
    const grassOff = scrollY % 52;
    for (let y = -52; y < api.H + 52; y += 52) {
      ctx.fillRect(46, y + grassOff, 4, 2);
      ctx.fillRect(198, y + grassOff + 22, 5, 2);
      ctx.fillRect(226, y + grassOff + 38, 4, 2);
    }

    // Beveled Picket Fence with cast shadow along lawn border
    const fenceX = LAWN_RIGHT - 28;
    ctx.fillStyle = "rgba(12, 42, 16, 0.34)";
    ctx.fillRect(fenceX + 5, 0, 7, api.H);
    ctx.fillStyle = "#c8d4c5";
    ctx.fillRect(fenceX, 0, 6, api.H);
    ctx.fillStyle = "#eef5ec";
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

    // 2. Beveled 32-bit Concrete Sidewalk
    const swGrad = ctx.createLinearGradient(SIDEWALK_LEFT, 0, SIDEWALK_RIGHT, 0);
    swGrad.addColorStop(0, "#dde4e8");
    swGrad.addColorStop(0.78, "#cbd3d9");
    swGrad.addColorStop(0.92, "#eef3f6");
    swGrad.addColorStop(1, "#9aa6b0");
    ctx.fillStyle = swGrad;
    ctx.fillRect(SIDEWALK_LEFT, 0, SIDEWALK_RIGHT - SIDEWALK_LEFT, api.H);

    // Sidewalk slab joints with bevel highlight
    const slabStep = 44;
    const slabOff = scrollY % slabStep;
    for (let y = -slabStep; y < api.H + slabStep; y += slabStep) {
      const sy = y + slabOff;
      ctx.fillStyle = "#8b98a3";
      ctx.fillRect(SIDEWALK_LEFT, sy, SIDEWALK_RIGHT - SIDEWALK_LEFT, 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(SIDEWALK_LEFT, sy + 2, SIDEWALK_RIGHT - SIDEWALK_LEFT - 4, 1);
    }

    // 3. Rich 32-bit Asphalt Road
    const roadGrad = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    roadGrad.addColorStop(0, "#232738");
    roadGrad.addColorStop(0.08, "#32384d");
    roadGrad.addColorStop(0.5, "#3a4159");
    roadGrad.addColorStop(0.92, "#30364a");
    roadGrad.addColorStop(1, "#202433");
    ctx.fillStyle = roadGrad;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, api.H);

    // Deep curb gutter cast shadows
    ctx.fillStyle = "rgba(9, 11, 20, 0.52)";
    ctx.fillRect(ROAD_LEFT, 0, 12, api.H);
    ctx.fillRect(ROAD_RIGHT - 10, 0, 10, api.H);

    // Subtle white shoulder lines
    ctx.fillStyle = "rgba(235, 242, 255, 0.36)";
    ctx.fillRect(ROAD_LEFT + 14, 0, 3, api.H);
    ctx.fillRect(ROAD_RIGHT - 17, 0, 3, api.H);

    // Storm drain grates along curb
    roadDrains.forEach((dr) => {
      const gx = dr.leftSide ? ROAD_LEFT + 3 : ROAD_RIGHT - 15;
      ctx.fillStyle = "#171a26";
      ctx.fillRect(gx, dr.y, 12, 26);
      ctx.fillStyle = "#4c5570";
      for (let gy = dr.y + 3; gy < dr.y + 24; gy += 5) {
        ctx.fillRect(gx + 2, gy, 8, 2);
      }
    });

    // Subtle asphalt aggregate speckles & tar seams
    const grainOff = scrollY % 64;
    for (let y = -64; y < api.H + 64; y += 64) {
      ctx.fillStyle = "rgba(255,255,255,0.05)";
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
    parkGrad.addColorStop(1, "#245e22");
    ctx.fillStyle = parkGrad;
    ctx.fillRect(ROAD_RIGHT + 11, 0, api.W - (ROAD_RIGHT + 11), api.H);

    // Right side 32-bit layered trees & warm glowing streetlamps
    roadsideTrees.forEach((tr) => {
      // Cast shadow onto grass & road edge
      ctx.fillStyle = "rgba(8, 20, 10, 0.36)";
      ctx.beginPath();
      ctx.ellipse(tr.x + 8, tr.y + 10, tr.size * 1.05, tr.size * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep outer foliage
      ctx.fillStyle = "#1a4d1e";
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
      ctx.fillStyle = "#52c456";
      ctx.beginPath();
      ctx.arc(tr.x - 7, tr.y - 8, tr.size * 0.44, 0, Math.PI * 2);
      ctx.fill();

      if (tr.lamp) {
        // Warm golden streetlamp light pool spilling onto right lane
        const pulse = 0.22 + Math.sin(t * 4 + tr.y * 0.05) * 0.04;
        const lg = ctx.createRadialGradient(ROAD_RIGHT + 2, tr.y, 4, ROAD_RIGHT - 18, tr.y, 58);
        lg.addColorStop(0, `rgba(255, 232, 138, ${pulse})`);
        lg.addColorStop(1, "rgba(255, 232, 138, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(ROAD_RIGHT - 12, tr.y, 58, 0, Math.PI * 2);
        ctx.fill();

        // Metallic lamp arm & glowing housing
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

      // Beveled Concrete Driveway if present
      if (h.hasDriveway) {
        const dGrad = ctx.createLinearGradient(160, y + 118, 160, y + 152);
        dGrad.addColorStop(0, "#9ba3aa");
        dGrad.addColorStop(0.12, "#bcc3c9");
        dGrad.addColorStop(0.9, "#a7afb5");
        dGrad.addColorStop(1, "#7c848c");
        ctx.fillStyle = dGrad;
        ctx.fillRect(160, y + 118, LAWN_RIGHT - 160, 34);
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(160, y + 120, LAWN_RIGHT - 160, 2);
        // Subtle 90s driveway tire tracks
        ctx.fillStyle = "rgba(40,46,56,0.12)";
        ctx.fillRect(172, y + 126, LAWN_RIGHT - 180, 4);
        ctx.fillRect(172, y + 140, LAWN_RIGHT - 180, 4);
      }

      // Beveled Stone Walkway from porch to sidewalk
      ctx.fillStyle = "rgba(18, 46, 18, 0.25)";
      ctx.fillRect(195, y + 88, LAWN_RIGHT - 195, 4);
      const walkGrad = ctx.createLinearGradient(195, y + 66, 195, y + 88);
      walkGrad.addColorStop(0, "#ded8c8");
      walkGrad.addColorStop(1, "#b5ae9e");
      ctx.fillStyle = walkGrad;
      ctx.fillRect(195, y + 66, LAWN_RIGHT - 195, 22);
      for (let sx = 204; sx < LAWN_RIGHT - 6; sx += 18) {
        ctx.fillStyle = "#8a8272";
        ctx.fillRect(sx, y + 66, 2, 22);
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.fillRect(sx + 2, y + 67, 1, 20);
      }

      // Lush 32-bit Ornamental Shrubs & Flowers along foundation
      [y + 18, y + 108].forEach((sy) => {
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath();
        ctx.ellipse(186, sy + 5, 13, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#194d22";
        ctx.beginPath();
        ctx.arc(184, sy + 2, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.style.shrub;
        ctx.beginPath();
        ctx.arc(182, sy, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.style.flower;
        ctx.fillRect(179, sy - 3, 3, 3);
        ctx.fillRect(185, sy + 1, 3, 3);
      });

      // Angled House Cast Shadow onto lawn
      ctx.fillStyle = "rgba(10, 26, 14, 0.38)";
      ctx.fillRect(20, y + 16, 176, 116);

      // Beveled House Body with clapboard siding lines
      const wallGrad = ctx.createLinearGradient(12, y + 10, 180, y + 10);
      wallGrad.addColorStop(0, h.style.wallShade);
      wallGrad.addColorStop(0.75, h.style.wall);
      wallGrad.addColorStop(1, h.style.wallShade);
      ctx.fillStyle = wallGrad;
      ctx.fillRect(12, y + 10, 168, 110);
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      for (let sl = y + 18; sl < y + 118; sl += 9) {
        ctx.fillRect(14, sl, 164, 1);
      }
      ctx.strokeStyle = "#26221e";
      ctx.lineWidth = 2;
      ctx.strokeRect(12, y + 10, 168, 110);

      // Front Porch (+75 Target!) with wood plank deck, steps & warm bevel
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.fillRect(175, y + 50, 54, 58);
      const porchGrad = ctx.createLinearGradient(172, y + 46, 224, y + 46);
      if (h.porchHit) {
        porchGrad.addColorStop(0, "#4ec4ad");
        porchGrad.addColorStop(1, "#82edd8");
      } else {
        porchGrad.addColorStop(0, "#9e7d54");
        porchGrad.addColorStop(0.85, "#c9a87a");
        porchGrad.addColorStop(1, "#e3c598");
      }
      ctx.fillStyle = porchGrad;
      ctx.fillRect(172, y + 46, 52, 58);
      // Deck plank lines
      ctx.fillStyle = "rgba(62, 42, 18, 0.22)";
      for (let py = y + 53; py < y + 102; py += 8) {
        ctx.fillRect(174, py, 48, 1);
      }
      ctx.strokeStyle = "#4a351d";
      ctx.lineWidth = 2;
      ctx.strokeRect(172, y + 46, 52, 58);
      // Porch corner pillars
      ctx.fillStyle = h.style.trim;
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

      // Front Door with brass knob
      ctx.fillStyle = h.style.door;
      ctx.fillRect(166, y + 62, 10, 26);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(172, y + 74, 2, 3);

      // Architectural 32-bit Shingled Roof with ridge beam & chimney
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(12, y + 8, 152, 120);
      const roofGrad = ctx.createLinearGradient(8, y + 4, 160, y + 4);
      roofGrad.addColorStop(0, h.style.roofDark);
      roofGrad.addColorStop(0.45, h.style.roof);
      roofGrad.addColorStop(0.5, h.style.roofLight);
      roofGrad.addColorStop(0.56, h.style.roof);
      roofGrad.addColorStop(1, h.style.roofDark);
      ctx.fillStyle = roofGrad;
      ctx.fillRect(8, y + 4, 152, 120);

      // Shingle rows with offset notches
      for (let ry = y + 14; ry < y + 120; ry += 12) {
        ctx.fillStyle = "rgba(0,0,0,0.24)";
        ctx.fillRect(10, ry, 148, 2);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(10, ry + 2, 148, 1);
      }
      // Ridge cap beam
      ctx.fillStyle = h.style.roofLight;
      ctx.fillRect(79, y + 4, 8, 120);
      ctx.fillStyle = "rgba(255,255,255,0.24)";
      ctx.fillRect(80, y + 4, 3, 120);
      ctx.strokeStyle = "#1f1512";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, y + 4, 152, 120);

      // Brick Chimney on roof
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(36, y + 22, 22, 20);
      ctx.fillStyle = "#8c332b";
      ctx.fillRect(32, y + 18, 22, 20);
      ctx.fillStyle = "#3b1714";
      ctx.fillRect(36, y + 22, 14, 12);
      ctx.strokeStyle = "#d9c7b8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(32, y + 18, 22, 20);

      // Breakable Sunlit / Warm Glowing Front Bay Window (+50 gag)
      const wx = 114;
      const wy = y + 30;
      const ww = 44;
      const wh = 28;
      // Window frame shadow
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.fillRect(wx + 2, wy + 2, ww + 2, wh + 2);

      if (h.windowBroken) {
        ctx.fillStyle = "#141824";
        ctx.fillRect(wx, wy, ww, wh);
        // Jagged glass shards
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
        // Warm glowing sunlit interior glass gradient
        const winGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        winGrad.addColorStop(0, "#fff5b8");
        winGrad.addColorStop(0.45, "#ffd06b");
        winGrad.addColorStop(1, "#5ec5f2");
        ctx.fillStyle = winGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Warm glow halo spilling off bay window
        ctx.fillStyle = "rgba(255, 228, 130, 0.16)";
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

        // Diagonal specular reflection
        ctx.fillStyle = "rgba(255,255,255,0.58)";
        ctx.beginPath();
        ctx.moveTo(wx + 4, wy + 3);
        ctx.lineTo(wx + 16, wy + 3);
        ctx.lineTo(wx + 8, wy + 16);
        ctx.lineTo(wx + 4, wy + 12);
        ctx.closePath();
        ctx.fill();

        // Crisp beveled window mullions & sill
        ctx.strokeStyle = h.style.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.fillStyle = h.style.trim;
        ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
      }

      // Curbside 32-bit Mailbox (+150 Bullseye!)
      const mbX = LAWN_RIGHT - 12;
      const mbY = y + h.mailboxYOffset;

      // Cast shadow onto sidewalk edge
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(mbX + 5, mbY + 16, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Beveled wooden post
      ctx.fillStyle = "#4d2f16";
      ctx.fillRect(mbX - 3, mbY + 2, 6, 16);
      ctx.fillStyle = "#7a4e26";
      ctx.fillRect(mbX - 3, mbY + 2, 2, 16);

      // Metallic rounded-top mailbox body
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

      // Red Flag (flips up proudly when hit!)
      ctx.fillStyle = "#ff2e51";
      if (h.mailboxHit) {
        ctx.fillRect(mbX + 6, mbY - 22, 4, 14);
        ctx.fillRect(mbX + 6, mbY - 22, 10, 5);
        ctx.fillStyle = "#ff9eb0";
        ctx.fillRect(mbX + 7, mbY - 21, 7, 2);
      } else {
        ctx.fillRect(mbX + 2, mbY - 6, 11, 4);
      }

      // Pulsing golden target brackets on un-hit mailbox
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
        ctx.fillStyle = "rgba(6, 8, 16, 0.52)";
        ctx.fillRect(x + 6, y + 7, o.w, o.h);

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
        ctx.fillRect(x, y, o.w, o.h);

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
        glassGrad.addColorStop(0.5, "#3a5a78");
        glassGrad.addColorStop(1, "#182433");
        ctx.fillStyle = glassGrad;
        ctx.fillRect(x + 7, y + 15, o.w - 14, 19);
        ctx.fillRect(x + 8, y + o.h - 24, o.w - 16, 14);
        // Specular windshield reflection
        ctx.fillStyle = "rgba(204, 240, 255, 0.38)";
        ctx.fillRect(x + 11, y + 18, 12, 4);
        ctx.fillRect(x + 12, y + o.h - 21, 10, 3);

        // Beveled roof highlight panel
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(x + 9, y + 37, o.w - 18, o.h - 64);
        // Roof luggage rack rails & crossbars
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
        ctx.strokeRect(x, y, o.w, o.h);
      } else if (o.kind === "sprinkler") {
        const sprayReach = 32 + Math.sin(o.phase) * 26;
        // Wet pavement splash zone
        ctx.fillStyle = "rgba(28, 72, 108, 0.28)";
        ctx.beginPath();
        ctx.ellipse(o.x + sprayReach * 0.72, o.y + 2, sprayReach * 0.45, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Brass/chrome sprinkler base
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(o.x - 7, o.y - 2, 16, 8);
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(o.x - 8, o.y - 4, 16, 8);
        ctx.fillStyle = "#fff3b0";
        ctx.fillRect(o.x - 7, o.y - 3, 14, 2);
        ctx.fillStyle = "#364156";
        ctx.fillRect(o.x - 3, o.y - 6, 6, 12);

        // Layered sparkling water arcs
        for (let s = -1; s <= 1; s++) {
          ctx.strokeStyle = "rgba(66, 214, 255, 0.85)";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.quadraticCurveTo(o.x + sprayReach * 0.5, o.y + s * 10 - 13, o.x + sprayReach, o.y + s * 9);
          ctx.stroke();

          ctx.strokeStyle = "rgba(235, 252, 255, 0.75)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.fillStyle = "#e6fcff";
        ctx.beginPath();
        ctx.arc(o.x + sprayReach, o.y + Math.sin(t * 25) * 4, 5.5, 0, Math.PI * 2);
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
        const trot = Math.sin(o.phase * 2) * 3.5;
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath();
        ctx.ellipse(o.x + 1, o.y + 11, 16, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 32-bit shaded barking dog
        ctx.fillStyle = "#8c4f20";
        ctx.fillRect(o.x - 13, o.y - 6 + trot * 0.4, 24, 13);
        ctx.fillStyle = "#bd7435";
        ctx.fillRect(o.x - 12, o.y - 6 + trot * 0.4, 22, 6);
        // Head & snout
        ctx.fillStyle = "#c9803e";
        ctx.fillRect(o.x + 7, o.y - 11 + trot * 0.4, 12, 11);
        ctx.fillStyle = "#24160c";
        ctx.fillRect(o.x + 17, o.y - 7 + trot * 0.4, 3, 3); // Nose
        ctx.fillRect(o.x + 13, o.y - 9 + trot * 0.4, 2, 2); // Eye
        // Red collar
        ctx.fillStyle = "#ff2e51";
        ctx.fillRect(o.x + 6, o.y - 4 + trot * 0.4, 3, 9);
        // Ears & wagging tail
        ctx.fillStyle = "#5c3012";
        ctx.fillRect(o.x + 8, o.y - 12 + trot * 0.3, 4, 6);
        ctx.fillRect(o.x - 16, o.y - 9 + trot, 4, 5);
        // Animated legs
        ctx.fillStyle = "#6e3b15";
        ctx.fillRect(o.x - 10, o.y + 5, 4, 6 + trot * 0.5);
        ctx.fillRect(o.x - 3, o.y + 5, 4, 6 - trot * 0.5);
        ctx.fillRect(o.x + 6, o.y + 5, 4, 6 - trot * 0.5);
        // Comic ARF! bubble
        if (Math.floor(t * 5) % 2 === 0) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(o.x + 4, o.y - 29, 32, 14);
          ctx.strokeStyle = "#181a24";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(o.x + 4, o.y - 29, 32, 14);
          ctx.fillStyle = "#e0243d";
          ctx.font = "bold 9px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("ARF!", o.x + 20, o.y - 19);
        }
      }
    });
  }

  function drawNotices(ctx) {
    notices.forEach((n) => {
      // Motion ribbon trail while airborne
      if (n.active && n.trail && n.trail.length > 1) {
        ctx.strokeStyle = "rgba(255, 77, 109, 0.48)";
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
      ctx.fillStyle = "#ff4d6d";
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

    // Rhythmic sidewalk pump bobble + brief ollie hop when tossing an Overdue Notice
    const pumpBob = Math.sin(wheelPhase * 0.85) * 2.2;
    const throwRatio = Math.max(0, throwAnim / 0.24);
    const ollieLift = throwRatio > 0 ? Math.sin(throwRatio * Math.PI) * 13 : 0;
    const recoilTilt = throwRatio > 0 ? -Math.sin(throwRatio * Math.PI) * 0.16 : 0;
    const totalTilt = carveTilt + recoilTilt + Math.sin(wheelPhase * 0.42) * 0.025;

    // Crisp soft oval shadow on the pavement (tightens subtly during ollie pop!)
    const shadowScale = 1 - ollieLift * 0.015;
    const shadowGrad = ctx.createRadialGradient(playerX + 2, playerY + 8, 4, playerX + 2, playerY + 8, 28 * shadowScale);
    shadowGrad.addColorStop(0, "rgba(8, 10, 20, 0.56)");
    shadowGrad.addColorStop(0.65, "rgba(8, 10, 20, 0.28)");
    shadowGrad.addColorStop(1, "rgba(8, 10, 20, 0)");
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(playerX + 2, playerY + 8, 28 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle neon urethane speed lines behind skateboard when carving or boosting
    if (api.input.up || Math.abs(playerVx) > 130) {
      ctx.save();
      ctx.strokeStyle = api.input.up ? "rgba(24, 224, 200, 0.65)" : "rgba(255, 77, 196, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playerX - 10, playerY + 4);
      ctx.lineTo(playerX - 10 - carveTilt * 24, playerY + 22);
      ctx.moveTo(playerX + 12, playerY + 8);
      ctx.lineTo(playerX + 12 - carveTilt * 24, playerY + 26);
      ctx.stroke();
      ctx.restore();
    }

    // Render brand-new 32-bit skateboarding Timber (~84px tall, facing up-left ready to chuck!)
    const skateSprite =
      api.imgs.timberSkate && api.imgs.timberSkate.complete && api.imgs.timberSkate.naturalWidth
        ? api.imgs.timberSkate
        : api.imgs.timber;
    const spriteBottomY = playerY + 12 + pumpBob - ollieLift;
    api.drawSprite(skateSprite, playerX, spriteBottomY, 84, false, totalTilt);

    // Quick crimson-gold toss arc flash when flicking an Overdue Notice
    if (throwAnim > 0.08) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 210, 76, 0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(playerX - 14, spriteBottomY - 54, 24, Math.PI * 0.85, Math.PI * 1.45);
      ctx.stroke();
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
