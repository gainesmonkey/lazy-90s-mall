// CABINET #11: SUNRISE PLAZA PINBALL '94 (Realistic Three.js WebGL 3D Williams/Bally Pinball Table)
// Staging Prototype — isolated cartridge compatible with window.LAZY_GAMES arcade-shell contract
// AND direct full-DPI WebGL 3D mounting via mount3D(canvas, opts).

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.pinball = (function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. TABLE DIMENSIONS & PHYSICS CONSTANTS (Logical 760 x 480 space — PRESERVED!)
  // ---------------------------------------------------------------------------
  const BASE_W = 760;
  const BASE_H = 480;

  // Center playfield bounds (456px wide backlit cabinet box)
  const CAB_LEFT = 152;
  const CAB_RIGHT = 608;
  const CAB_TOP = 6;
  const CAB_BOTTOM = 474;

  // Inner metallic walls
  const PF_LEFT = 158;
  const PF_RIGHT = 602;
  const PLUNGER_DIV_X = 570;   // Divider between main playfield and plunger lane
  const MAIN_RIGHT = PLUNGER_DIV_X;
  const CENTER_X = 364;        // Exact horizontal center of main playfield (158..570)

  // Top elliptical arch geometry (spans full 158..602 width)
  const ARCH_CX = 380;
  const ARCH_CY = 126;
  const ARCH_RX = 222;
  const ARCH_RY = 112;         // Top apex at y = 14

  // Ball & Physics tuning (exact crisp 8-substep tuning preserved)
  const BALL_R = 8.5;
  const GRAVITY = 565;         // Snappy pinball table slope gravity (px/s^2)
  const MAX_SPEED = 1120;      // Prevents tunneling & runaway energy
  const SUBSTEPS = 8;          // 8 deterministic sub-steps per frame
  const AIR_DRAG = 0.9995;     // Minimal rolling friction per substep

  // Flipper geometry (centered symmetrically on CENTER_X = 364)
  const FLIP_L_X = 286;
  const FLIP_R_X = 442;
  const FLIP_Y = 424;
  const FLIP_LEN = 64;
  const FLIP_BASE_R = 7.5;
  const FLIP_TIP_R = 5.0;
  const FLIP_REST_DEG = 25;    // Downward rest angle
  const FLIP_UP_DEG = -30;     // Upward fired angle
  const FLIP_UP_SPEED = 23.5;  // Crisp solenoid snap (rad/s)
  const FLIP_DN_SPEED = 14.5;  // Spring return (rad/s)

  // Plunger lane coordinates
  const PLUNGER_LANE_X = 586;  // Center of 570..602 lane (32px wide)
  const PLUNGER_REST_Y = 436;  // Resting plunger top plate
  const PLUNGER_MAX_PULL = 28; // Visual spring compression distance

  // Center Court Fountain Scoop
  const FOUNTAIN = { x: CENTER_X, y: 132, r: 17.5 };

  // 3D World Coordinate Mapping (Authentic Williams/Bally Widebody Proportions)
  const SX = 0.045;
  const SZ = 0.056;
  const BALL_R_3D = 0.45;
  const DECK_W = 20.0;         // x: -10.0 .. +10.0
  const DECK_Z_MIN = -13.6;    // top arch edge
  const DECK_Z_MAX = 16.6;     // bottom apron edge
  const DECK_L = DECK_Z_MAX - DECK_Z_MIN; // 30.2 units
  const DECK_Z_CENTER = (DECK_Z_MIN + DECK_Z_MAX) * 0.5; // +1.5

  function toX(px) { return (px - 380) * SX; }
  function toZ(py) { return (py - 240) * SZ; }
  function fromX(wx) { return wx / SX + 380; }
  function fromZ(wz) { return wz / SZ + 240; }

  // Elevated 3D Acrylic Ramp + Dual-Rail Chrome Wire Habitrail Control Points
  // Defined in [physicsX, physicsY, worldElevationAboveDeck]
  const RAMP_WAYPOINTS = [
    [548, 250, BALL_R_3D + 0.02], // t=0.00: Steel entrance flap on right orbit lane
    [548, 210, 0.95],             // t=0.10: Climbing translucent cyan acrylic ramp
    [545, 160, 1.85],             // t=0.20: Rising past right bumper bank
    [526, 104, 2.75],             // t=0.30: Sweeping high over upper-right arch
    [474,  62, 3.35],             // t=0.40: Upper curve overlooking M-A-L-L
    [392,  46, 3.55],             // t=0.50: Apex transition into Chrome Wire Habitrail!
    [296,  54, 3.35],             // t=0.60: Gliding across upper-left on twin chrome wires
    [224,  92, 2.95],             // t=0.70: Banking over left VHS spinner
    [194, 158, 2.35],             // t=0.80: Descending gracefully over Food Court targets
    [198, 244, 1.55],             // t=0.90: Dropping along left wall toward inlane
    [201, 308, 0.85],             // t=0.96: Final curve above left inlane
    [201, 336, BALL_R_3D + 0.04], // t=1.00: Smooth drop onto left inlane -> Left Flipper!
  ];

  // ---------------------------------------------------------------------------
  // 2. STATIC TABLE GEOMETRY CONSTRUCTION (Watertight walls, arch, guides)
  // ---------------------------------------------------------------------------
  const staticSegments = [];   // { x1, y1, x2, y2, rest, tag, nx, ny }
  const staticPosts = [];      // { x, y, r, color, rest, tag }
  const archPoints = [];

  function addSeg(x1, y1, x2, y2, rest, tag) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    staticSegments.push({
      x1, y1, x2, y2,
      rest: rest !== undefined ? rest : 0.48,
      tag: tag || "wall",
      nx: -dy / len,
      ny: dx / len,
    });
  }

  function addPost(x, y, r, color, rest, tag) {
    staticPosts.push({
      x, y, r,
      color: color || "#ffd24c",
      rest: rest !== undefined ? rest : 0.72,
      tag: tag || "post",
    });
  }

  (function buildTableGeometry() {
    // 1) Smooth top elliptical arch from left shoulder (158, 126) over apex (380, 14) to right shoulder (602, 126)
    const archSteps = 30;
    for (let i = 0; i <= archSteps; i++) {
      const a = Math.PI + (Math.PI * i) / archSteps;
      archPoints.push({
        x: ARCH_CX + Math.cos(a) * ARCH_RX,
        y: ARCH_CY + Math.sin(a) * ARCH_RY,
      });
    }
    for (let i = 0; i < archSteps; i++) {
      const p1 = archPoints[i];
      const p2 = archPoints[i + 1];
      addSeg(p1.x, p1.y, p2.x, p2.y, 0.14, "arch");
    }

    // 2) Outer vertical walls
    addSeg(PF_LEFT, 126, PF_LEFT, 396, 0.45, "wall");
    addSeg(PF_RIGHT, 126, PF_RIGHT, 468, 0.35, "plunger_wall");
    addSeg(PLUNGER_DIV_X, 468, PF_RIGHT, 468, 0.25, "plunger_floor");

    // 3) Plunger inner divider wall (stops at y=118 so ball exits smoothly over arch!)
    addSeg(PLUNGER_DIV_X, 118, PLUNGER_DIV_X, 468, 0.42, "divider");
    addPost(PLUNGER_DIV_X, 118, 4.5, "#18e0c8", 0.55, "post");

    // 4) Lower Apron walls leading outlane drains cleanly toward bottom center outhole
    addSeg(PF_LEFT, 396, 286, 474, 0.32, "apron");
    addSeg(MAIN_RIGHT, 396, 442, 474, 0.32, "apron");

    // 5) Left & Right Inlane / Outlane divider rails + Protective Rubberized Outlane Guard Posts
    addSeg(186, 308, 186, 376, 0.45, "lane_wall");
    addSeg(186, 376, FLIP_L_X, FLIP_Y, 0.30, "inlane_guide");
    addPost(186, 308, 5.0, "#ff4d9a", 0.80, "lane_post");
    addPost(186, 376, 4.0, "#e2e8f0", 0.45, "post");

    addSeg(542, 308, 542, 376, 0.45, "lane_wall");
    addSeg(542, 376, FLIP_R_X, FLIP_Y, 0.30, "inlane_guide");
    addPost(542, 308, 5.0, "#18e0c8", 0.80, "lane_post");
    addPost(542, 376, 4.0, "#e2e8f0", 0.45, "post");

    // Protective Rubberized Outlane Guard Posts at top-outer corners of L/R outlane entrances
    // Narrows outlane mouth to ~20.7px (vs 17px ball) so glancing side-balls deflect into safe inlanes
    // while genuine bad-angle shots still drain cleanly and Kickback launches cleanly into playfield!
    addPost(160.5, 290, 5.5, "#ff3b9a", 0.86, "outlane_guard");
    addPost(567.5, 290, 5.5, "#18e0c8", 0.86, "outlane_guard");

    // 6) Left Triangular Slingshot
    addSeg(216, 302, 264, 386, 0.95, "sling_left");
    addSeg(216, 302, 216, 358, 0.55, "sling_side");
    addSeg(216, 358, 264, 386, 0.55, "sling_side");
    addPost(216, 302, 5.5, "#ff3b9a", 0.78, "sling_post");
    addPost(216, 358, 5.5, "#ff3b9a", 0.70, "sling_post");
    addPost(264, 386, 5.5, "#ffd24c", 0.78, "sling_post");

    // 7) Right Triangular Slingshot
    addSeg(512, 302, 464, 386, 0.95, "sling_right");
    addSeg(512, 302, 512, 358, 0.55, "sling_side");
    addSeg(512, 358, 464, 386, 0.55, "sling_side");
    addPost(512, 302, 5.5, "#18e0c8", 0.78, "sling_post");
    addPost(512, 358, 5.5, "#18e0c8", 0.70, "sling_post");
    addPost(464, 386, 5.5, "#ffd24c", 0.78, "sling_post");

    // 8) Upper M-A-L-L Rollover Lane Divider Fins
    const mallXs = [296, 330, 364, 398, 432];
    mallXs.forEach((mx, idx) => {
      const topY = idx === 0 || idx === 4 ? 72 : 64;
      const botY = 100;
      addSeg(mx, topY, mx, botY, 0.55, "mall_fin");
      addPost(mx, topY, 4.2, "#ffd24c", 0.68, "mall_post");
      addPost(mx, botY, 4.2, "#18e0c8", 0.68, "mall_post");
    });

    // 9) Left Wall Backing behind Food Court Drop Targets (PRETZEL, SODA, PIZZA)
    addSeg(164, 160, 184, 268, 0.52, "target_back");
    addPost(164, 160, 4.5, "#ff9f1c", 0.75, "post");
    addPost(184, 268, 4.5, "#ff9f1c", 0.75, "post");
    addSeg(PF_LEFT, 126, 164, 160, 0.45, "wall");
    addSeg(184, 268, PF_LEFT, 290, 0.56, "wall");

    // 10) Right-Side Arcade Orbit / Mall Ramp Inner Guide Rail
    addSeg(526, 258, 526, 174, 0.46, "orbit_rail");
    addSeg(526, 174, 504, 122, 0.42, "orbit_rail");
    addSeg(504, 122, 474, 96, 0.38, "orbit_rail");
    addPost(526, 258, 5.5, "#18e0c8", 0.78, "orbit_post");
    addPost(474, 96, 5.0, "#ffd24c", 0.70, "orbit_post");

    // Upper-left & mid-right mini rubber rebound posts
    addPost(224, 134, 6.5, "#c084fc", 0.88, "rubber_post");
    addPost(496, 246, 6.5, "#ff4d9a", 0.88, "rubber_post");
  })();

  // One-way upper arch gate (blocks ball from re-entering plunger lane from left)
  const ONE_WAY_GATE = { x1: PLUNGER_DIV_X, y1: 66, x2: PLUNGER_DIV_X, y2: 118 };

  // ---------------------------------------------------------------------------
  // 3. AUTHENTIC 1994 WILLIAMS/BALLY DCS WEB AUDIO ENGINE + TABLE GROOVE
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  let audioBus = null; // { sfxBus, musicBus, masterGain, compressor, cabinetRes, airShelf, shaper, noise }
  let localMuted = false;
  let musicEnabled = true;

  // Musical combo tracker for Pop Bumpers
  let bumperComboStep = 0;
  let lastBumperHitAudioTime = -10;
  const BUMPER_SCALE_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19];

  // Background 1994 synth-funk sequencer state
  let musicStepIdx = 0;
  let musicStepAccum = 0;

  function isMuted(api) {
    if (localMuted) return true;
    if (api && typeof api.isMuted === "function" && api.isMuted()) return true;
    return false;
  }

  function makeSoftClipCurve(drive) {
    const n = 2048;
    const curve = new Float32Array(n);
    const k = drive || 1.35;
    const norm = Math.tanh(k) || 1;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * k) / norm;
    }
    return curve;
  }

  function buildCachedNoiseBuffers(ctxA) {
    const sr = ctxA.sampleRate || 44100;

    // 1) Crisp white noise buffer (1.2s)
    const whiteLen = Math.max(1, Math.floor(sr * 1.2));
    const white = ctxA.createBuffer(1, whiteLen, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      wd[i] = Math.random() * 2 - 1;
    }

    // 2) Warm pink-filtered noise buffer (1.2s) for wooden cabinet knocks & snare
    const pinkLen = Math.max(1, Math.floor(sr * 1.2));
    const pink = ctxA.createBuffer(1, pinkLen, sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }

    // 3) Bright high-transient metallic noise buffer (0.4s) for wire habitrail & steel hits
    const metalLen = Math.max(1, Math.floor(sr * 0.4));
    const metallic = ctxA.createBuffer(1, metalLen, sr);
    const md = metallic.getChannelData(0);
    for (let i = 0; i < metalLen; i++) {
      const t = i / sr;
      const ring =
        Math.sin(2 * Math.PI * 2680 * t) * 0.35 +
        Math.sin(2 * Math.PI * 4190 * t) * 0.30 +
        Math.sin(2 * Math.PI * 6310 * t) * 0.20;
      md[i] = ring * 0.6 + (Math.random() * 2 - 1) * 0.4;
    }

    return { white, pink, metallic };
  }

  function ensureAudio() {
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (!audioBus && audioCtx) {
        const sfxBus = audioCtx.createGain();
        sfxBus.gain.value = 0.96;

        const musicBus = audioCtx.createGain();
        musicBus.gain.value = 0.24;

        // Warm wooden 1994 Williams cabinet body resonance (~145Hz)
        const cabinetRes = audioCtx.createBiquadFilter();
        cabinetRes.type = "peaking";
        cabinetRes.frequency.value = 145;
        cabinetRes.Q.value = 1.1;
        cabinetRes.gain.value = 3.8;

        // Crisp chrome-and-bell high-end sheen
        const airShelf = audioCtx.createBiquadFilter();
        airShelf.type = "highshelf";
        airShelf.frequency.value = 4600;
        airShelf.gain.value = 1.8;

        // Subtle analog DCS soft-clipper waveshaper
        const shaper = audioCtx.createWaveShaper();
        shaper.curve = makeSoftClipCurve(1.38);
        shaper.oversample = "2x";

        // Tight arcade DynamicsCompressor mastering bus
        const compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.16;

        const masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.92;

        // Routing: SFX -> Cabinet Warmth -> Air -> SoftClip -> Compressor -> Master -> Out
        sfxBus.connect(cabinetRes);
        cabinetRes.connect(airShelf);
        airShelf.connect(shaper);
        shaper.connect(compressor);

        // Music ducks naturally behind heavy solenoid hits via shared mastering compressor
        musicBus.connect(compressor);

        compressor.connect(masterGain);
        masterGain.connect(audioCtx.destination);

        audioBus = {
          sfxBus,
          musicBus,
          cabinetRes,
          airShelf,
          shaper,
          compressor,
          masterGain,
          noise: buildCachedNoiseBuffers(audioCtx),
        };
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playTone(freq, dur, type, vol, slideTo, delay, opts) {
    try {
      const ctxA = ensureAudio();
      if (!ctxA || !audioBus) return;
      const o = opts || {};
      const t0 = ctxA.currentTime + (delay || 0);
      const safeDur = Math.max(0.012, dur || 0.08);
      const osc = ctxA.createOscillator();
      const g = ctxA.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + safeDur);
      }

      const peak = Math.max(0.001, vol || 0.08);
      const atk = o.attack || 0.0025;
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + Math.min(atk, safeDur * 0.35));
      g.gain.exponentialRampToValueAtTime(0.0006, t0 + safeDur);

      const dest = o.bus || audioBus.sfxBus;
      if (o.filterHz) {
        const flt = ctxA.createBiquadFilter();
        flt.type = o.filterType || "lowpass";
        flt.frequency.setValueAtTime(o.filterHz, t0);
        if (o.filterEndHz) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.filterEndHz), t0 + safeDur);
        }
        if (o.Q) flt.Q.value = o.Q;
        osc.connect(flt);
        flt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + safeDur + 0.015);
    } catch (_) {}
  }

  function playNoise(dur, vol, filterHz, delay, opts) {
    try {
      const ctxA = ensureAudio();
      if (!ctxA || !audioBus) return;
      const o = opts || {};
      const t0 = ctxA.currentTime + (delay || 0);
      const safeDur = Math.max(0.008, dur || 0.04);
      const bufName = o.buf || "white";
      const buf = audioBus.noise[bufName] || audioBus.noise.white;

      const src = ctxA.createBufferSource();
      src.buffer = buf;
      // Randomize start offset slightly so rapid mechanical clicks never phase-cancel identically
      const maxOff = Math.max(0, buf.duration - safeDur - 0.02);
      const offset = maxOff > 0.01 ? Math.random() * maxOff : 0;

      const filter = ctxA.createBiquadFilter();
      filter.type = o.filterType || (filterHz ? "bandpass" : "lowpass");
      filter.frequency.setValueAtTime(filterHz || 1400, t0);
      if (o.filterEndHz) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, o.filterEndHz), t0 + safeDur);
      }
      if (o.Q) filter.Q.value = o.Q;

      const g = ctxA.createGain();
      const peak = Math.max(0.001, vol || 0.09);
      g.gain.setValueAtTime(peak, t0);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);

      src.connect(filter);
      filter.connect(g);
      g.connect(o.bus || audioBus.sfxBus);
      src.start(t0, offset, safeDur + 0.01);
    } catch (_) {}
  }

  // Classic 2-operator FM voice (sparkling 1994 Williams DCS bells, chimes & brass stabs!)
  function playFM(carrierHz, modRatio, modIndex, dur, vol, delay, opts) {
    try {
      const ctxA = ensureAudio();
      if (!ctxA || !audioBus) return;
      const o = opts || {};
      const t0 = ctxA.currentTime + (delay || 0);
      const safeDur = Math.max(0.02, dur || 0.16);

      const carrier = ctxA.createOscillator();
      const mod = ctxA.createOscillator();
      const modGain = ctxA.createGain();
      const outGain = ctxA.createGain();

      carrier.type = o.carrierType || "sine";
      mod.type = o.modType || "sine";
      carrier.frequency.setValueAtTime(Math.max(30, carrierHz), t0);
      mod.frequency.setValueAtTime(Math.max(20, carrierHz * (modRatio || 2.0)), t0);
      if (o.slideTo) {
        carrier.frequency.exponentialRampToValueAtTime(Math.max(30, o.slideTo), t0 + safeDur);
        mod.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo * (modRatio || 2.0)), t0 + safeDur);
      }

      const depth = carrierHz * (modIndex || 1.2);
      modGain.gain.setValueAtTime(depth, t0);
      modGain.gain.exponentialRampToValueAtTime(Math.max(1, depth * 0.08), t0 + safeDur * 0.85);

      const peak = Math.max(0.001, vol || 0.08);
      outGain.gain.setValueAtTime(0.0005, t0);
      outGain.gain.linearRampToValueAtTime(peak, t0 + 0.003);
      outGain.gain.exponentialRampToValueAtTime(0.0006, t0 + safeDur);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(outGain);
      outGain.connect(o.bus || audioBus.sfxBus);

      carrier.start(t0);
      mod.start(t0);
      carrier.stop(t0 + safeDur + 0.015);
      mod.stop(t0 + safeDur + 0.015);
    } catch (_) {}
  }

  const pinSfx = {
    // Heavy electromechanical Williams coil CLUNK-THWACK (105Hz -> 42Hz + 14ms crisp mechanical stop click)
    flipperUp(api) {
      if (isMuted(api)) return;
      // 1) Solenoid coil thump inside wooden cabinet
      playTone(105, 0.075, "triangle", 0.24, 42, 0, { filterHz: 320, filterType: "lowpass" });
      playTone(215, 0.036, "sawtooth", 0.08, 78, 0, { filterHz: 620, filterType: "lowpass" });
      playNoise(0.024, 0.11, 520, 0, { buf: "pink", filterType: "bandpass", Q: 1.2 });
      // 2) Crisp 14ms end-stop mechanical THWACK click
      playNoise(0.022, 0.15, 2550, 0.014, { buf: "white", filterType: "bandpass", Q: 1.8 });
      playTone(430, 0.022, "triangle", 0.09, 145, 0.014);
    },

    // Distinct lighter downward return-spring click
    flipperDown(api) {
      if (isMuted(api)) return;
      playTone(94, 0.038, "sine", 0.075, 48, 0);
      playNoise(0.016, 0.065, 1950, 0.005, { buf: "white", filterType: "bandpass", Q: 2.2 });
      playTone(320, 0.014, "triangle", 0.035, 180, 0.006);
    },

    // Deep wooden-deck solenoid THUMP + sparkling arcade bell chimes stepping up musically during rapid combos!
    bumper(api, idx) {
      if (isMuted(api)) return;
      const now = gameTime;
      if (now - lastBumperHitAudioTime < 0.85) {
        bumperComboStep = Math.min(BUMPER_SCALE_SEMITONES.length - 1, bumperComboStep + 1);
      } else {
        bumperComboStep = 0;
      }
      lastBumperHitAudioTime = now;

      const basePitches = [659.25, 783.99, 880.0]; // E5, G5, A5 per bumper
      const baseHz = basePitches[(idx || 0) % basePitches.length];
      const semi = BUMPER_SCALE_SEMITONES[bumperComboStep];
      const bellHz = baseHz * Math.pow(2, semi / 12);

      // Deep wooden-deck solenoid THUMP
      playTone(142, 0.082, "triangle", 0.25, 44, 0, { filterHz: 360 });
      playTone(260, 0.034, "sine", 0.12, 85, 0);
      playNoise(0.028, 0.13, 880, 0, { buf: "pink", filterType: "bandpass", Q: 1.3 });

      // Bright sparkling arcade bell chime (FM bell + harmonic overtone)
      playFM(bellHz, 2.756, 1.35, 0.18, 0.11, 0.004);
      playTone(bellHz * 2.0, 0.11, "sine", 0.045, bellHz * 1.99, 0.008);
      if (api && api.sfx && !audioCtx && api.sfx.hit) api.sfx.hit();
    },

    // Tight rubber-band SNAP-TWANG + crisp coil pop
    slingshot(api) {
      if (isMuted(api)) return;
      // Coil punch
      playTone(126, 0.068, "triangle", 0.20, 48, 0, { filterHz: 380 });
      // Tight rubber-band SNAP-TWANG pitch bend
      playTone(195, 0.045, "sawtooth", 0.11, 470, 0.003, { filterHz: 1550, Q: 3.0 });
      playTone(460, 0.065, "triangle", 0.085, 255, 0.038, { filterHz: 1400 });
      playNoise(0.036, 0.13, 1650, 0.004, { buf: "white", filterType: "bandpass", Q: 2.0 });
    },

    // Rubberized Outlane Guard Post lively rubber rebound
    postBounce(api, intensity) {
      if (isMuted(api)) return;
      const lvl = Math.min(1, Math.max(0.3, (intensity || 160) / 360));
      playTone(175, 0.048, "triangle", 0.11 * lvl, 290, 0, { filterHz: 950 });
      playNoise(0.02, 0.065 * lvl, 1300, 0, { buf: "pink", filterType: "bandpass", Q: 1.8 });
    },

    // Crisp hollow plastic CLACK-DROP + confirmation chime
    dropTarget(api, count) {
      if (isMuted(api)) return;
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      const f = notes[Math.min(2, Math.max(0, (count || 1) - 1))] || 659.25;
      // Hollow plastic CLACK
      playNoise(0.028, 0.15, 2350, 0, { buf: "white", filterType: "bandpass", Q: 2.8 });
      playTone(390, 0.042, "triangle", 0.14, 190, 0, { filterHz: 1100 });
      // Drop-latch mechanical settle click (+28ms)
      playNoise(0.018, 0.09, 1450, 0.028, { buf: "pink", filterType: "bandpass", Q: 2.0 });
      playTone(165, 0.032, "sine", 0.08, 72, 0.028);
      // Musical arcade confirmation chime
      playFM(f, 2.0, 0.9, 0.16, 0.095, 0.012);
    },

    // Ascending chord fanfare when clearing PRETZEL -> SODA -> PIZZA!
    targetsCleared(api) {
      if (isMuted(api)) return;
      const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      chord.forEach((f, i) => {
        playFM(f, 2.0, 1.1, 0.24, 0.09, i * 0.055);
        playTone(f * 0.5, 0.18, "triangle", 0.055, null, i * 0.055);
      });
    },
    targetSweep(api) {
      pinSfx.targetsCleared(api);
    },

    // Exciting ascending synth WHOOSH up the translucent acrylic ramp!
    rampEnter(api, combo) {
      if (isMuted(api)) return;
      const c = Math.min(5, Math.max(1, combo || 1));
      const base = 290 + (c - 1) * 58;
      // Swept acrylic air WHOOSH
      playNoise(0.46, 0.12, 520, 0, {
        buf: "white",
        filterType: "bandpass",
        filterEndHz: 3900,
        Q: 2.4,
      });
      // Dual ascending 1994 DCS synth sweep
      playTone(base, 0.48, "sawtooth", 0.095, base * 3.1, 0, { filterHz: 1600, filterEndHz: 4200 });
      playTone(base * 1.5, 0.44, "triangle", 0.085, base * 3.6, 0.04);
      // Sparkly climbing arpeggio pings
      [1, 1.25, 1.5, 2.0].forEach((mult, idx) => {
        playFM(base * 1.5 * mult, 2.0, 0.85, 0.13, 0.065, 0.05 + idx * 0.07);
      });
    },
    rampClimb(api, combo) {
      pinSfx.rampEnter(api, combo);
    },

    // Soft rhythmic metallic steel-on-wire rolling ticks along the 4-wire chrome habitrail!
    habitrailRoll(api, progress) {
      if (isMuted(api)) return;
      const p = Math.max(0, Math.min(1, progress || 0.5));
      const freq = 2750 + p * 680 + (Math.random() - 0.5) * 180;
      playTone(freq, 0.022, "sine", 0.026, freq * 0.94, 0);
      playNoise(0.012, 0.032, 4200, 0, { buf: "metallic", filterType: "bandpass", Q: 4.5 });
    },

    // Crisp metallic steel CLINK when ball drops off wire habitrail onto left inlane!
    habitrailDrop(api) {
      if (isMuted(api)) return;
      // Steel-on-steel crisp CLINK (inharmonic metallic partials)
      playFM(1840, 1.61, 1.4, 0.14, 0.11, 0);
      playTone(2960, 0.11, "sine", 0.075, 2890, 0.002);
      playTone(4480, 0.075, "sine", 0.045, 4390, 0.004);
      playNoise(0.028, 0.11, 3600, 0, { buf: "metallic", filterType: "bandpass", Q: 3.5 });
      // Wooden deck drop thock
      playTone(170, 0.055, "triangle", 0.12, 68, 0.01);
    },

    // Subtle mechanical spring tension ticks while pulling plunger back
    plungerTick(api, pullNorm) {
      if (isMuted(api)) return;
      const p = Math.max(0, Math.min(1, pullNorm || 0));
      const f = 320 + p * 260;
      playNoise(0.012, 0.055, 2200 + p * 1200, 0, { buf: "metallic", filterType: "bandpass", Q: 3.2 });
      playTone(f, 0.024, "triangle", 0.045, f * 0.78, 0);
    },
    plungerPull(api, pullNorm) {
      pinSfx.plungerTick(api, pullNorm);
    },

    // Authentic coiled spring BOING-THWACK release!
    plungerLaunch(api, power) {
      if (isMuted(api)) return;
      const pw = Math.max(0.2, Math.min(1, power || 0.7));
      // 1) Woody plunger rubber-tip THWACK
      playTone(148, 0.075, "triangle", 0.22, 52, 0, { filterHz: 420 });
      playNoise(0.034, 0.14, 1550, 0, { buf: "pink", filterType: "bandpass", Q: 1.5 });
      // 2) Coiled steel spring BOING harmonic
      const springHz = 145 + pw * 125;
      playFM(springHz, 2.38, 1.65, 0.24, 0.11, 0.008, { slideTo: springHz * 1.65 });
      playTone(springHz * 1.5, 0.19, "sawtooth", 0.07, springHz * 2.9, 0.01, { filterHz: 1800 });
      // 3) Shooter lane launch rail whoosh
      playNoise(0.14, 0.075, 1100, 0.015, { buf: "white", filterType: "bandpass", filterEndHz: 2900, Q: 1.8 });
    },
    plungerRelease(api, power) {
      pinSfx.plungerLaunch(api, power);
    },

    // Punchy Williams left-outlane KICKBACK solenoid fire + rising sci-fi save chime!
    kickback(api) {
      if (isMuted(api)) return;
      // Heavy high-power kickback solenoid slam
      playTone(118, 0.11, "triangle", 0.28, 36, 0, { filterHz: 340 });
      playNoise(0.048, 0.18, 1350, 0, { buf: "pink", filterType: "bandpass", Q: 1.2 });
      playNoise(0.032, 0.14, 3200, 0.012, { buf: "metallic", filterType: "bandpass", Q: 2.2 });
      // Dramatic rising laser-solenoid + sci-fi save chord!
      playTone(260, 0.28, "sawtooth", 0.11, 1280, 0.012, { filterHz: 1400, filterEndHz: 4800 });
      [659.25, 830.61, 987.77, 1318.51].forEach((f, i) => {
        playFM(f, 2.0, 1.15, 0.22, 0.095, 0.04 + i * 0.048);
      });
    },

    // Rising sci-fi Ball Save chime
    ballSave(api) {
      if (isMuted(api)) return;
      playTone(220, 0.24, "triangle", 0.11, 440, 0);
      [440, 554.37, 659.25, 880, 1318.51].forEach((f, i) => {
        playFM(f, 2.0, 1.0, 0.22, 0.085, i * 0.052);
      });
    },

    // Classic 1994 Williams SIREN SWEEP + triumphant FM arcade MULTIBALL fanfare!
    multiball(api) {
      if (isMuted(api)) return;
      // 1) Classic 1994 Williams dual-oscillator rising/falling siren sweep
      playTone(420, 0.24, "sawtooth", 0.10, 1180, 0, { filterHz: 2400 });
      playTone(1180, 0.22, "sawtooth", 0.09, 540, 0.24, { filterHz: 2400 });
      playTone(540, 0.24, "sawtooth", 0.10, 1480, 0.46, { filterHz: 2800 });
      // 2) Triumphant FM Arcade Brass/Bell Fanfare!
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98];
      fanfare.forEach((f, i) => {
        const d = 0.18 + i * 0.072;
        playFM(f, 1.0, 1.8, 0.22, 0.10, d);
        playTone(f * 0.5, 0.18, "sawtooth", 0.055, null, d, { filterHz: 1400 });
      });
      if (api && api.sfx && !audioCtx && api.sfx.wave) api.sfx.wave();
    },

    rollover(api, idx) {
      if (isMuted(api)) return;
      const notes = [659.25, 783.99, 880.0, 1046.5];
      const f = notes[(idx || 0) % 4];
      playFM(f, 2.0, 0.75, 0.12, 0.085, 0);
      playNoise(0.012, 0.04, 3400, 0, { buf: "metallic", filterType: "bandpass", Q: 3.0 });
    },

    multUp(api) {
      if (isMuted(api)) return;
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
        playFM(f, 2.0, 1.1, 0.20, 0.095, i * 0.055);
      });
    },

    orbit(api, combo) {
      if (isMuted(api)) return;
      const base = 350 + Math.min(4, combo || 1) * 65;
      playTone(base, 0.28, "sawtooth", 0.08, base * 2.4, 0, { filterHz: 1800, filterEndHz: 3600 });
      playFM(base * 1.5, 2.0, 0.9, 0.22, 0.07, 0.05, { slideTo: base * 2.8 });
    },

    fountainCapture(api) {
      if (isMuted(api)) return;
      // Scoop drop clunk + sparkling water chimes
      playTone(130, 0.07, "triangle", 0.16, 52, 0);
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        playFM(f, 2.5, 0.9, 0.15, 0.075, 0.02 + i * 0.045);
      });
    },

    nudge(api) {
      if (isMuted(api)) return;
      playTone(86, 0.13, "triangle", 0.24, 34, 0, { filterHz: 260 });
      playNoise(0.085, 0.16, 380, 0, { buf: "pink", filterType: "lowpass" });
    },

    tilt(api) {
      if (isMuted(api)) return;
      playTone(210, 0.48, "sawtooth", 0.15, 52, 0, { filterHz: 900 });
      playTone(148, 0.48, "square", 0.10, 40, 0.06, { filterHz: 700 });
      playNoise(0.12, 0.12, 500, 0, { buf: "pink", filterType: "lowpass" });
    },

    drain(api) {
      if (isMuted(api)) return;
      // Outhole trough drop + classic descending Williams synth sigh
      playTone(125, 0.08, "triangle", 0.15, 48, 0);
      playTone(293.66, 0.26, "sawtooth", 0.095, 110, 0.02, { filterHz: 1100, filterEndHz: 320 });
      playTone(220.0, 0.34, "triangle", 0.09, 73.42, 0.10);
    },

    gate(api) {
      if (isMuted(api)) return;
      playTone(1280, 0.045, "triangle", 0.045, 920, 0);
      playNoise(0.015, 0.045, 3800, 0, { buf: "metallic", filterType: "bandpass", Q: 4.0 });
    },
  };

  // Subtle 1994 Williams/Bally Synth-Funk Background Groove (switches to high-energy tempo during MULTIBALL!)
  const GROOVE_BASS_NORMAL = [
    73.42, 0, 73.42, 87.31,  0, 110.0, 98.0, 0,
    73.42, 0, 110.0, 130.81, 0, 110.0, 98.0, 87.31,
  ]; // Funky D Dorian slap-synth bassline
  const GROOVE_CHORD_NORMAL = [
    293.66, 0, 0, 0,  0, 0, 349.23, 0,
    0, 0, 329.63, 0,  0, 0, 261.63, 0,
  ];
  const GROOVE_BASS_MB = [
    73.42, 146.83, 73.42, 146.83,  87.31, 174.61, 98.0, 196.0,
    110.0, 220.0,  98.0,  196.0,   87.31, 174.61, 130.81, 146.83,
  ]; // High-energy driving octave synth-bass for MULTIBALL!
  const GROOVE_ARP_MB = [
    587.33, 698.46, 880.0, 1046.5,  880.0, 698.46, 587.33, 523.25,
    659.25, 783.99, 987.77, 1174.66, 987.77, 880.0, 783.99, 698.46,
  ];

  function updateMusic(dt, api) {
    if (!musicEnabled || isMuted(api) || tilted || !audioCtx || !audioBus) return;
    if (audioCtx.state !== "running") return;
    if (balls.length === 0 || lastLivesSnap <= 0) return;

    const isMultiball = balls.length > 1 || multiballFlash > 0;
    const bpm = isMultiball ? 144 : 118;
    const stepDur = 60 / bpm / 4; // 16th-note pulse

    musicStepAccum += dt;
    if (musicStepAccum < stepDur) return;
    musicStepAccum = musicStepAccum % stepDur;

    const step = musicStepIdx % 16;
    musicStepIdx = (musicStepIdx + 1) % 16;

    const bus = audioBus.musicBus;

    if (isMultiball) {
      // High-energy Multiball driving octave synth bass + FM arcade arp + punchy drums!
      const bNote = GROOVE_BASS_MB[step];
      if (bNote) {
        playTone(bNote, stepDur * 0.88, "sawtooth", 0.20, null, 0, {
          bus,
          filterHz: 680,
          filterEndHz: 260,
          Q: 2.2,
        });
      }
      const aNote = GROOVE_ARP_MB[step];
      if (aNote && (step % 2 === 0 || step % 4 === 3)) {
        playFM(aNote, 2.0, 0.75, stepDur * 0.78, 0.085, 0, { bus });
      }
      // Four-on-the-floor kick + snappy backbeat snare + fast hi-hats
      if (step % 4 === 0) {
        playTone(115, 0.08, "sine", 0.22, 42, 0, { bus });
      }
      if (step === 4 || step === 12) {
        playNoise(0.065, 0.14, 1750, 0, { bus, buf: "pink", filterType: "bandpass", Q: 1.1 });
      }
      if (step % 2 === 1) {
        playNoise(0.022, 0.07, 7200, 0, { bus, buf: "white", filterType: "highpass" });
      }
    } else {
      // Subtle, bouncy, non-fatiguing 1994 synth-funk Williams table groove
      const bNote = GROOVE_BASS_NORMAL[step];
      if (bNote) {
        playTone(bNote, stepDur * 0.92, "sawtooth", 0.15, null, 0, {
          bus,
          filterHz: 520,
          filterEndHz: 210,
          Q: 1.8,
        });
      }
      const cNote = GROOVE_CHORD_NORMAL[step];
      if (cNote) {
        // Warm 90s FM electric-piano / mall-synth stab
        playFM(cNote, 2.0, 0.55, stepDur * 1.45, 0.075, 0, { bus });
        playFM(cNote * 1.5, 2.0, 0.45, stepDur * 1.35, 0.045, 0, { bus });
      }
      // Light pocket funk groove percussion
      if (step === 0 || step === 10) {
        playTone(102, 0.075, "sine", 0.15, 42, 0, { bus });
      }
      if (step === 4 || step === 12) {
        playNoise(0.045, 0.085, 1950, 0, { bus, buf: "pink", filterType: "bandpass", Q: 1.4 });
      }
      if (step % 2 === 0) {
        playNoise(0.016, 0.036, 7600, 0, { bus, buf: "white", filterType: "highpass" });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. GAME STATE
  // ---------------------------------------------------------------------------
  let balls = [];
  let bumpers = [];
  let dropTargets = [];
  let mallLanes = [];
  let localParticles = [];
  let shockwaves = [];

  // Flipper runtime state
  let leftFlip = { angle: 0, prevAngle: 0, omega: 0, pressed: false };
  let rightFlip = { angle: 0, prevAngle: 0, omega: 0, pressed: false };

  // Plunger runtime state
  let plungerPull = 0;
  let plungerHeld = false;
  let plungerClickAccum = 0;
  let oneWayGateFlash = 0;

  // Table rules / mission state
  let multiplier = 1;
  const MULT_TIERS = [1, 2, 3, 5];
  let multTierIdx = 0;
  let multiballLit = false;
  let multiballQueue = 0;
  let multiballSpawnTimer = 0;
  let multiballFlash = 0;
  let ballSaveTimer = 0;
  let ballBonus = 0;
  let orbitCombo = 0;
  let orbitComboTimer = 0;
  let orbitLightTimer = 0;
  let rampChaseTimer = 0;
  let spinnerAngle = 0;
  let spinnerVel = 0;

  // Left Outlane Williams KICKBACK Saver state (starts LIT on every ball!)
  let kickbackLit = true;
  let kickbackFireAnim = 0;
  let kickbackCooldown = 0;

  // Sling & lane visual flashes
  let leftSlingFlash = 0;
  let rightSlingFlash = 0;
  let leftInlaneFlash = 0;
  let rightInlaneFlash = 0;
  let leftOutlaneFlash = 0;
  let rightOutlaneFlash = 0;
  let leftGuardFlash = 0;
  let rightGuardFlash = 0;
  let fountainWave = 0;
  let fountainGlow = 0;

  // Nudge & Tilt
  let nudgeTimestamps = [];
  let nudgeCooldown = 0;
  let tilted = false;
  let tableShakeX = 0;
  let tableShakeY = 0;
  let tableShakeTimer = 0;

  // Stats
  let stats = { bumpers: 0, targets: 0, orbits: 0, multiballs: 0 };

  // DMD State (rendered onto live 3D Backbox Amber Plasma DMD!)
  let dmdText = "SUNRISE PLAZA '94";
  let dmdSub = "HOLD SPACE / DOWN TO LAUNCH";
  let dmdColor = "#ff9f1c";
  let dmdTimer = 0;
  let dmdScroll = 0;
  let gameTime = 0;
  let ballNumber = 1;
  let lastScoreSnap = 0;
  let lastLivesSnap = 3;

  // Input tracking
  const heldKeys = new Set();
  const activePointers = new Map();
  let prevApiInput = { left: false, right: false, down: false, action: false, up: false };
  let prevLeftCmd = false;
  let prevRightCmd = false;

  // Camera View Modes (switchable with C key or HUD button)
  const CAMERA_PRESETS = [
    {
      id: "classic",
      label: "CLASSIC 3D",
      pos: [0, 23.0, 33.8],
      look: [0, 1.4, -2.2],
      fov: 42,
    },
    {
      id: "action",
      label: "ACTION LOW",
      pos: [0, 15.2, 29.8],
      look: [0, 1.9, -2.8],
      fov: 45,
    },
    {
      id: "overhead",
      label: "OVERHEAD",
      pos: [0, 39.2, 12.0],
      look: [0, 0.0, 0.8],
      fov: 38,
    },
  ];
  let cameraModeIdx = 0;

  // Pure-JS Catmull-Rom spline evaluator (works identically even if Three.js curve isn't built yet)
  function sampleRampWorld(t) {
    const clamped = Math.max(0, Math.min(1, t));
    if (threeCtx && threeCtx.rampCurve) {
      const v = threeCtx.rampCurve.getPointAt(clamped);
      return { wx: v.x, wy: v.y, wz: v.z };
    }
    const pts = RAMP_WAYPOINTS;
    const scaled = clamped * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(scaled));
    const f = scaled - i;
    const p0 = pts[i];
    const p1 = pts[i + 1];
    return {
      wx: toX(p0[0] + (p1[0] - p0[0]) * f),
      wy: p0[2] + (p1[2] - p0[2]) * f,
      wz: toZ(p0[1] + (p1[1] - p0[1]) * f),
    };
  }

  // ---------------------------------------------------------------------------
  // 5. HELPERS: DMD, PARTICLES, SCORING, SPAWNING
  // ---------------------------------------------------------------------------
  function setDMD(main, sub, color, dur) {
    dmdText = main;
    dmdSub = sub || "";
    dmdColor = color || "#ff9f1c";
    dmdTimer = dur !== undefined ? dur : 2.2;
  }

  function addTableScore(api, basePts, popupX, popupY, label, color, zElev) {
    const pts = Math.round(basePts * multiplier);
    ballBonus += Math.round(basePts * 0.25);
    if (api && api.addScore) api.addScore(pts);
    if (api && api.addPopup && popupX !== undefined) {
      api.addPopup(popupX, popupY, label || `+${pts}`, color || "#ffd24c", zElev || 0.6);
    }
    return pts;
  }

  function spawnSparkBurst(x, y, color, count, speed, zElev) {
    const n = count || 10;
    const spd = speed || 150;
    const baseElev = zElev !== undefined ? zElev : 0.45;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5;
      const v = spd * (0.45 + Math.random() * 0.85);
      localParticles.push({
        x, y,
        zElev: baseElev,
        vzElev: 3.5 + Math.random() * 4.5,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: color || "#ffd24c",
        size: 1.8 + Math.random() * 2.2,
        life: 0.28 + Math.random() * 0.26,
        maxLife: 0.54,
      });
    }
  }

  function spawnShockwave(x, y, color, maxR) {
    shockwaves.push({
      x, y,
      r: 8,
      maxR: maxR || 44,
      color: color || "#18e0c8",
      life: 0.30,
      maxLife: 0.30,
    });
  }

  function createBall(x, y, vx, vy, inPlunger) {
    return {
      x, y,
      vx: vx || 0,
      vy: vy || 0,
      zElev: 0,
      onRamp: false,
      rampT: 0,
      rampSpeed: 0.45,
      rampCooldown: 0,
      habitrailTickAccum: 0,
      inPlunger: Boolean(inPlunger),
      capturedTimer: 0,
      fountainCooldown: 0,
      orbitCooldown: 0,
      spinnerCooldown: 0,
      inlaneCooldown: 0,
      stuckTimer: 0,
      trail: [],
    };
  }

  function spawnPlungerBall(autoLaunch) {
    const b = createBall(PLUNGER_LANE_X, PLUNGER_REST_Y - BALL_R - 1, 0, 0, true);
    if (autoLaunch) {
      b.vy = -(860 + Math.random() * 110);
      b.vx = 0;
    }
    balls.push(b);
    return b;
  }

  function resetDropTargets() {
    dropTargets = [
      { id: 0, label: "PRETZEL", x1: 172, y1: 166, x2: 178, y2: 194, down: false, sink: 0, flash: 0, color: "#ffd24c" },
      { id: 1, label: "SODA",    x1: 179, y1: 200, x2: 185, y2: 228, down: false, sink: 0, flash: 0, color: "#18e0c8" },
      { id: 2, label: "PIZZA",   x1: 186, y1: 234, x2: 192, y2: 262, down: false, sink: 0, flash: 0, color: "#ff4d6d" },
    ];
  }

  function resetTable(api) {
    balls = [];
    localParticles = [];
    shockwaves = [];

    bumpers = [
      { id: 0, x: 302, y: 198, r: 21, label: "REWIND",   color: "#ff3b9a", glow: "#ff99cc", hit: 0 },
      { id: 1, x: 426, y: 198, r: 21, label: "LATE FEE", color: "#18e0c8", glow: "#99fff3", hit: 0 },
      { id: 2, x: 364, y: 258, r: 21, label: "$3.99",    color: "#ffd24c", glow: "#fff0b3", hit: 0 },
    ];

    resetDropTargets();

    mallLanes = [
      { letter: "M", x: 313, y: 86, lit: false, cooldown: 0, flash: 0 },
      { letter: "A", x: 347, y: 82, lit: false, cooldown: 0, flash: 0 },
      { letter: "L", x: 381, y: 82, lit: false, cooldown: 0, flash: 0 },
      { letter: "L", x: 415, y: 86, lit: false, cooldown: 0, flash: 0 },
    ];

    leftFlip = {
      angle: (FLIP_REST_DEG * Math.PI) / 180,
      prevAngle: (FLIP_REST_DEG * Math.PI) / 180,
      omega: 0,
      pressed: false,
    };
    rightFlip = {
      angle: Math.PI - (FLIP_REST_DEG * Math.PI) / 180,
      prevAngle: Math.PI - (FLIP_REST_DEG * Math.PI) / 180,
      omega: 0,
      pressed: false,
    };

    plungerPull = 0;
    plungerHeld = false;
    plungerClickAccum = 0;
    oneWayGateFlash = 0;

    multTierIdx = 0;
    multiplier = MULT_TIERS[0];
    multiballLit = false;
    multiballQueue = 0;
    multiballSpawnTimer = 0;
    multiballFlash = 0;
    ballSaveTimer = 0;
    ballBonus = 0;
    orbitCombo = 0;
    orbitComboTimer = 0;
    orbitLightTimer = 0;
    rampChaseTimer = 0;
    spinnerAngle = 0;
    spinnerVel = 0;

    kickbackLit = true;
    kickbackFireAnim = 0;
    kickbackCooldown = 0;

    leftSlingFlash = 0;
    rightSlingFlash = 0;
    leftInlaneFlash = 0;
    rightInlaneFlash = 0;
    leftOutlaneFlash = 0;
    rightOutlaneFlash = 0;
    leftGuardFlash = 0;
    rightGuardFlash = 0;
    fountainWave = 0;
    fountainGlow = 0;
    bumperComboStep = 0;
    lastBumperHitAudioTime = -10;
    musicStepIdx = 0;
    musicStepAccum = 0;

    nudgeTimestamps = [];
    nudgeCooldown = 0;
    tilted = false;
    tableShakeX = 0;
    tableShakeY = 0;
    tableShakeTimer = 0;

    stats = { bumpers: 0, targets: 0, orbits: 0, multiballs: 0 };
    ballNumber = 1;
    heldKeys.clear();
    activePointers.clear();
    prevLeftCmd = false;
    prevRightCmd = false;

    if (api && api.setWave) api.setWave(1);
    spawnPlungerBall(false);
    setDMD("SUNRISE PLAZA '94", "HOLD SPACE / DOWN TO LAUNCH", "#ffd24c", 99);
  }

  function hasBallInPlunger() {
    for (let i = 0; i < balls.length; i++) {
      if (balls[i].inPlunger && balls[i].y > 320) return true;
    }
    return false;
  }

  function shiftMallLanes(dir) {
    if (dir < 0) {
      const first = mallLanes[0].lit;
      for (let i = 0; i < 3; i++) mallLanes[i].lit = mallLanes[i + 1].lit;
      mallLanes[3].lit = first;
    } else {
      const last = mallLanes[3].lit;
      for (let i = 3; i > 0; i--) mallLanes[i].lit = mallLanes[i - 1].lit;
      mallLanes[0].lit = last;
    }
  }

  function triggerNudge(api) {
    if (tilted || nudgeCooldown > 0) return;
    const activePlayBalls = balls.filter((b) => !b.inPlunger && !b.onRamp && b.capturedTimer <= 0);
    if (activePlayBalls.length === 0) return;

    nudgeCooldown = 0.28;
    const now = gameTime;
    nudgeTimestamps = nudgeTimestamps.filter((t) => now - t <= 6.0);
    nudgeTimestamps.push(now);

    tableShakeTimer = 0.20;
    tableShakeX = (Math.random() - 0.5) * 9;
    tableShakeY = -5;

    if (nudgeTimestamps.length >= 3) {
      tilted = true;
      ballSaveTimer = 0;
      ballBonus = 0;
      pinSfx.tilt(api);
      setDMD("TILT!!", "FLIPPERS LOCKED - BONUS LOST", "#ff4d6d", 5.0);
      if (api && api.triggerFlash) api.triggerFlash(0.32);
      if (api && api.addPopup) api.addPopup(CENTER_X, 260, "TILT!!", "#ff4d6d", 1.2);
      return;
    }

    pinSfx.nudge(api);
    activePlayBalls.forEach((b) => {
      b.vy -= 115 + Math.random() * 35;
      b.vx += (Math.random() - 0.5) * 140;
      b.stuckTimer = 0;
    });

    if (nudgeTimestamps.length === 2) {
      setDMD("DANGER! WARNING!", "1 MORE NUDGE = TILT!", "#ff4d6d", 2.0);
      if (api && api.addPopup) api.addPopup(CENTER_X, 270, "DANGER!", "#ff9f1c", 1.0);
    } else {
      setDMD("TABLE NUDGE!", "WATCH THE TILT BOB!", "#ffd24c", 1.3);
    }
  }

  function releasePlunger(api) {
    if (plungerPull <= 0.04) {
      plungerPull = 0;
      return;
    }
    const power = Math.max(0.22, plungerPull);
    let launched = false;
    balls.forEach((b) => {
      if (b.inPlunger && b.y > 350) {
        const speed = 640 + power * 435 + (Math.random() - 0.5) * 28;
        b.vy = -speed;
        b.vx = 0;
        launched = true;
      }
    });
    if (launched) {
      pinSfx.plungerLaunch(api, power);
      spawnSparkBurst(PLUNGER_LANE_X, PLUNGER_REST_Y - 6, "#18e0c8", 8, 120);
      setDMD("LAUNCHED!", "SHOOT RAMP, TARGETS & FOUNTAIN!", "#18e0c8", 1.8);
    }
    plungerPull = 0;
  }

  // ---------------------------------------------------------------------------
  // 6. COLLISION MATH (EXACT PRESERVED 8-SUBSTEP SOLVER)
  // ---------------------------------------------------------------------------
  function closestPointOnSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-8) return { x: x1, y: y1, t: 0 };
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return { x: x1 + t * dx, y: y1 + t * dy, t };
  }

  function collideBallSegment(ball, x1, y1, x2, y2, restitution, extraKick) {
    const cp = closestPointOnSeg(ball.x, ball.y, x1, y1, x2, y2);
    const dx = ball.x - cp.x;
    const dy = ball.y - cp.y;
    const distSq = dx * dx + dy * dy;
    if (distSq >= BALL_R * BALL_R || distSq < 1e-10) return null;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;

    const overlap = BALL_R - dist + 0.05;
    ball.x += nx * overlap;
    ball.y += ny * overlap;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const impulse = -(1 + restitution) * vn;
      ball.vx += impulse * nx;
      ball.vy += impulse * ny;
    }

    if (extraKick && extraKick > 0) {
      const outVn = ball.vx * nx + ball.vy * ny;
      if (outVn < extraKick) {
        ball.vx += (extraKick - outVn) * nx;
        ball.vy += (extraKick - outVn) * ny;
      }
    }

    return { cx: cp.x, cy: cp.y, nx, ny, impact: -vn };
  }

  function collideBallCircle(ball, cx, cy, cr, restitution, minKick) {
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const minDist = BALL_R + cr;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist || distSq < 1e-10) return null;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;

    const overlap = minDist - dist + 0.06;
    ball.x += nx * overlap;
    ball.y += ny * overlap;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const imp = -(1 + restitution) * vn;
      ball.vx += imp * nx;
      ball.vy += imp * ny;
    }
    if (minKick && minKick > 0) {
      const newVn = ball.vx * nx + ball.vy * ny;
      if (newVn < minKick) {
        ball.vx += (minKick - newVn) * nx;
        ball.vy += (minKick - newVn) * ny;
      }
    }
    return { nx, ny, impact: -vn };
  }

  function collideBallFlipper(ball, pivotX, pivotY, flip, isLeft) {
    const tipX = pivotX + Math.cos(flip.angle) * FLIP_LEN;
    const tipY = pivotY + Math.sin(flip.angle) * FLIP_LEN;

    const cp = closestPointOnSeg(ball.x, ball.y, pivotX, pivotY, tipX, tipY);
    const flipR = FLIP_BASE_R + (FLIP_TIP_R - FLIP_BASE_R) * cp.t;
    const minDist = BALL_R + flipR;

    const dx = ball.x - cp.x;
    const dy = ball.y - cp.y;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist || distSq < 1e-10) return false;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;

    const overlap = minDist - dist + 0.08;
    ball.x += nx * overlap;
    ball.y += ny * overlap;

    const rx = cp.x - pivotX;
    const ry = cp.y - pivotY;
    const leverDist = Math.hypot(rx, ry);
    const surfVx = -flip.omega * ry;
    const surfVy = flip.omega * rx;

    const relVx = ball.vx - surfVx;
    const relVy = ball.vy - surfVy;
    const relVn = relVx * nx + relVy * ny;

    const isSwingingUp = isLeft ? flip.omega < -1.0 : flip.omega > 1.0;

    if (relVn < 0) {
      const rest = isSwingingUp ? 0.56 : 0.28;
      const j = -(1 + rest) * relVn;
      ball.vx += j * nx;
      ball.vy += j * ny;

      const tx = -ny;
      const ty = nx;
      const relVt = relVx * tx + relVy * ty;
      const fric = isSwingingUp ? 0.24 : 0.14;
      ball.vx -= relVt * fric * tx;
      ball.vy -= relVt * fric * ty;
    }

    if (isSwingingUp && ny < 0.2) {
      const leverage = 0.45 + 0.72 * Math.min(1, leverDist / FLIP_LEN);
      const boost = Math.min(340, Math.abs(flip.omega) * 12.5 * leverage);
      ball.vx += nx * boost * 0.55;
      ball.vy += ny * boost * 0.85;
      const spd = Math.hypot(ball.vx, ball.vy);
      const minShot = 440 + 260 * (leverDist / FLIP_LEN);
      if (spd < minShot && ball.vy < -60) {
        const scale = minShot / Math.max(1, spd);
        ball.vx *= scale;
        ball.vy *= scale;
      }
      ball.stuckTimer = 0;
    }

    return true;
  }

  function collideBallsPair(a, b) {
    if (a.capturedTimer > 0 || b.capturedTimer > 0) return;
    if (a.onRamp || b.onRamp) return; // Elevated ramp balls pass safely over playfield balls!
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = BALL_R * 2;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = (minDist - dist) * 0.5 + 0.04;
    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;

    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const imp = -(1 + 0.82) * vn * 0.5;
      a.vx -= imp * nx;
      a.vy -= imp * ny;
      b.vx += imp * nx;
      b.vy += imp * ny;
    }
  }

  // ---------------------------------------------------------------------------
  // 7. PHYSICS & GAMEPLAY UPDATE (8 sub-steps per frame + 3D Ramp Spline)
  // ---------------------------------------------------------------------------
  function resolveCommands(api) {
    const inp = (api && api.input) || {};

    if (prevApiInput.left && !inp.left) {
      heldKeys.delete("ArrowLeft"); heldKeys.delete("a"); heldKeys.delete("A");
    }
    if (prevApiInput.right && !inp.right) {
      heldKeys.delete("ArrowRight"); heldKeys.delete("d"); heldKeys.delete("D");
    }
    if (prevApiInput.down && !inp.down) {
      heldKeys.delete("ArrowDown"); heldKeys.delete("s"); heldKeys.delete("S");
    }
    if (prevApiInput.action && !inp.action) {
      heldKeys.delete(" ");
    }
    prevApiInput = {
      left: Boolean(inp.left),
      right: Boolean(inp.right),
      down: Boolean(inp.down),
      action: Boolean(inp.action),
      up: Boolean(inp.up),
    };

    let ptrLeft = false;
    let ptrRight = false;
    let ptrPlunger = false;
    activePointers.forEach((p) => {
      if (p.role === "left") ptrLeft = true;
      if (p.role === "right") ptrRight = true;
      if (p.role === "plunger") ptrPlunger = true;
    });

    const leftCmd =
      !tilted &&
      (Boolean(inp.left) ||
        heldKeys.has("ArrowLeft") ||
        heldKeys.has("a") ||
        heldKeys.has("A") ||
        heldKeys.has("z") ||
        heldKeys.has("Z") ||
        heldKeys.has("ShiftLeft") ||
        ptrLeft);

    const rightCmd =
      !tilted &&
      (Boolean(inp.right) ||
        heldKeys.has("ArrowRight") ||
        heldKeys.has("d") ||
        heldKeys.has("D") ||
        heldKeys.has("/") ||
        heldKeys.has("ShiftRight") ||
        ptrRight);

    const plungerCmd =
      Boolean(inp.down) ||
      Boolean(inp.action) ||
      heldKeys.has(" ") ||
      heldKeys.has("ArrowDown") ||
      heldKeys.has("s") ||
      heldKeys.has("S") ||
      ptrPlunger;

    return { leftCmd, rightCmd, plungerCmd };
  }

  function update(dt, api) {
    const safeDt = Math.min(0.033, Math.max(0.001, dt || 0.016));
    gameTime += safeDt;
    fountainWave += safeDt * 3.8;
    dmdScroll += safeDt * 45;

    if (api && api.getScore) lastScoreSnap = api.getScore();
    if (api && api.getLives) lastLivesSnap = api.getLives();

    // Timers & visual decay
    if (dmdTimer > 0) {
      dmdTimer -= safeDt;
      if (dmdTimer <= 0) {
        if (tilted) {
          setDMD("TILT!!", "WAIT FOR BALL DRAIN", "#ff4d6d", 99);
        } else if (balls.length > 1) {
          setDMD("MULTIBALL!!", `${balls.length} BALLS ACTIVE - ${multiplier}X!`, "#ff3b9a", 99);
        } else if (multiballLit) {
          setDMD("FOUNTAIN LOCK LIT!", "SHOOT CENTER FOUNTAIN!", "#18e0c8", 99);
        } else if (hasBallInPlunger()) {
          setDMD(`BALL ${ballNumber} READY`, "HOLD SPACE / DOWN TO LAUNCH", "#ffd24c", 99);
        } else {
          setDMD("SUNRISE PLAZA '94", `TABLE MULTIPLIER: ${multiplier}X`, "#ff9f1c", 99);
        }
      }
    }

    if (nudgeCooldown > 0) nudgeCooldown -= safeDt;
    if (tableShakeTimer > 0) {
      tableShakeTimer -= safeDt;
      if (tableShakeTimer <= 0) { tableShakeX = 0; tableShakeY = 0; }
    }
    if (ballSaveTimer > 0 && !hasBallInPlunger()) {
      ballSaveTimer = Math.max(0, ballSaveTimer - safeDt);
    }
    if (multiballFlash > 0) multiballFlash = Math.max(0, multiballFlash - safeDt);
    if (orbitComboTimer > 0) {
      orbitComboTimer -= safeDt;
      if (orbitComboTimer <= 0) orbitCombo = 0;
    }
    if (orbitLightTimer > 0) orbitLightTimer = Math.max(0, orbitLightTimer - safeDt);
    if (rampChaseTimer > 0) rampChaseTimer = Math.max(0, rampChaseTimer - safeDt);
    if (oneWayGateFlash > 0) oneWayGateFlash = Math.max(0, oneWayGateFlash - safeDt);
    if (leftSlingFlash > 0) leftSlingFlash = Math.max(0, leftSlingFlash - safeDt);
    if (rightSlingFlash > 0) rightSlingFlash = Math.max(0, rightSlingFlash - safeDt);
    if (leftInlaneFlash > 0) leftInlaneFlash = Math.max(0, leftInlaneFlash - safeDt);
    if (rightInlaneFlash > 0) rightInlaneFlash = Math.max(0, rightInlaneFlash - safeDt);
    if (leftOutlaneFlash > 0) leftOutlaneFlash = Math.max(0, leftOutlaneFlash - safeDt);
    if (rightOutlaneFlash > 0) rightOutlaneFlash = Math.max(0, rightOutlaneFlash - safeDt);
    if (leftGuardFlash > 0) leftGuardFlash = Math.max(0, leftGuardFlash - safeDt);
    if (rightGuardFlash > 0) rightGuardFlash = Math.max(0, rightGuardFlash - safeDt);
    if (kickbackFireAnim > 0) kickbackFireAnim = Math.max(0, kickbackFireAnim - safeDt);
    if (kickbackCooldown > 0) kickbackCooldown = Math.max(0, kickbackCooldown - safeDt);
    if (fountainGlow > 0) fountainGlow = Math.max(0, fountainGlow - safeDt);

    // Subtle 1994 Arcade Pinball Background Groove (speeds up in Multiball!)
    updateMusic(safeDt, api);

    if (spinnerVel > 0) {
      spinnerAngle += spinnerVel * safeDt;
      spinnerVel = Math.max(0, spinnerVel - 18 * safeDt);
    }

    bumpers.forEach((b) => { if (b.hit > 0) b.hit = Math.max(0, b.hit - safeDt); });
    dropTargets.forEach((t) => {
      if (t.flash > 0) t.flash = Math.max(0, t.flash - safeDt);
      const targetSink = t.down ? 1 : 0;
      t.sink += (targetSink - t.sink) * Math.min(1, safeDt * 18);
    });
    mallLanes.forEach((l) => {
      if (l.cooldown > 0) l.cooldown = Math.max(0, l.cooldown - safeDt);
      if (l.flash > 0) l.flash = Math.max(0, l.flash - safeDt);
    });

    // Staggered Multiball Ball Spawning from Center Court Fountain
    if (multiballQueue > 0) {
      multiballSpawnTimer -= safeDt;
      if (multiballSpawnTimer <= 0) {
        multiballQueue -= 1;
        multiballSpawnTimer = 0.42;
        const side = multiballQueue % 2 === 0 ? -1 : 1;
        const nb = createBall(
          FOUNTAIN.x + side * 6,
          FOUNTAIN.y + 8,
          side * (165 + Math.random() * 85),
          225 + Math.random() * 65,
          false
        );
        nb.fountainCooldown = 1.4;
        balls.push(nb);
        fountainGlow = 0.75;
        spawnShockwave(FOUNTAIN.x, FOUNTAIN.y, "#ff3b9a", 58);
        spawnSparkBurst(FOUNTAIN.x, FOUNTAIN.y, "#18e0c8", 16, 210, 0.9);
        pinSfx.bumper(api, multiballQueue);
      }
    }

    // Resolve Controls
    const { leftCmd, rightCmd, plungerCmd } = resolveCommands(api);

    if (leftCmd && !prevLeftCmd) {
      pinSfx.flipperUp(api);
      shiftMallLanes(-1);
    } else if (!leftCmd && prevLeftCmd) {
      pinSfx.flipperDown(api);
    }
    if (rightCmd && !prevRightCmd) {
      pinSfx.flipperUp(api);
      shiftMallLanes(1);
    } else if (!rightCmd && prevRightCmd) {
      pinSfx.flipperDown(api);
    }
    prevLeftCmd = leftCmd;
    prevRightCmd = rightCmd;

    leftFlip.pressed = leftCmd;
    rightFlip.pressed = rightCmd;

    // Plunger Pull & Release
    const ballWaiting = hasBallInPlunger();
    if (plungerCmd && ballWaiting) {
      plungerHeld = true;
      plungerPull = Math.min(1, plungerPull + safeDt * 1.18);
      plungerClickAccum += safeDt;
      if (plungerClickAccum > 0.11 && plungerPull < 0.99) {
        plungerClickAccum = 0;
        pinSfx.plungerTick(api, plungerPull);
      }
    } else if (plungerHeld && !plungerCmd) {
      plungerHeld = false;
      releasePlunger(api);
    } else if (!ballWaiting && plungerPull > 0) {
      plungerPull = Math.max(0, plungerPull - safeDt * 6);
      plungerHeld = false;
    }

    // -------------------------------------------------------------------------
    // SUB-STEP PHYSICS LOOP (8 substeps/frame)
    // -------------------------------------------------------------------------
    const subDt = safeDt / SUBSTEPS;
    const leftRestRad = (FLIP_REST_DEG * Math.PI) / 180;
    const leftUpRad = (FLIP_UP_DEG * Math.PI) / 180;
    const rightRestRad = Math.PI - (FLIP_REST_DEG * Math.PI) / 180;
    const rightUpRad = Math.PI - (FLIP_UP_DEG * Math.PI) / 180;

    for (let step = 0; step < SUBSTEPS; step++) {
      // 1) Advance Flippers smoothly & compute exact angular velocity omega
      leftFlip.prevAngle = leftFlip.angle;
      const lTarget = leftFlip.pressed ? leftUpRad : leftRestRad;
      const lRate = leftFlip.pressed ? FLIP_UP_SPEED : FLIP_DN_SPEED;
      const lDiff = lTarget - leftFlip.angle;
      const lMax = lRate * subDt;
      if (Math.abs(lDiff) <= lMax) leftFlip.angle = lTarget;
      else leftFlip.angle += Math.sign(lDiff) * lMax;
      leftFlip.omega = (leftFlip.angle - leftFlip.prevAngle) / subDt;

      rightFlip.prevAngle = rightFlip.angle;
      const rTarget = rightFlip.pressed ? rightUpRad : rightRestRad;
      const rRate = rightFlip.pressed ? FLIP_UP_SPEED : FLIP_DN_SPEED;
      const rDiff = rTarget - rightFlip.angle;
      const rMax = rRate * subDt;
      if (Math.abs(rDiff) <= rMax) rightFlip.angle = rTarget;
      else rightFlip.angle += Math.sign(rDiff) * rMax;
      rightFlip.omega = (rightFlip.angle - rightFlip.prevAngle) / subDt;

      // 2) Update each ball
      for (let bi = 0; bi < balls.length; bi++) {
        const b = balls[bi];

        if (b.fountainCooldown > 0) b.fountainCooldown = Math.max(0, b.fountainCooldown - subDt);
        if (b.orbitCooldown > 0) b.orbitCooldown = Math.max(0, b.orbitCooldown - subDt);
        if (b.rampCooldown > 0) b.rampCooldown = Math.max(0, b.rampCooldown - subDt);
        if (b.spinnerCooldown > 0) b.spinnerCooldown = Math.max(0, b.spinnerCooldown - subDt);
        if (b.inlaneCooldown > 0) b.inlaneCooldown = Math.max(0, b.inlaneCooldown - subDt);

        // --- REAL 3D ELEVATED ACRYLIC RAMP + CHROME WIRE HABITRAIL TRAVEL ---
        if (b.onRamp) {
          // Slight slowdown climbing up (t < 0.45), gravity acceleration gliding down habitrail (t > 0.55)
          const slopeFactor = b.rampT < 0.46 ? 0.88 : (b.rampT > 0.56 ? 1.24 : 1.0);
          b.rampT += b.rampSpeed * slopeFactor * subDt;
          if (b.rampT >= 1.0) {
            // Smooth exit drop from Chrome Wire Habitrail into Left Inlane!
            b.onRamp = false;
            b.rampT = 0;
            b.zElev = 0;
            b.rampCooldown = 1.6;
            b.inlaneCooldown = 0.45;
            b.x = 201;
            b.y = 336;
            b.vx = 0;
            b.vy = 218;
            leftInlaneFlash = 0.65;
            pinSfx.habitrailDrop(api);
            spawnSparkBurst(201, 336, "#18e0c8", 12, 145, 0.5);
          } else {
            const pt = sampleRampWorld(b.rampT);
            b.x = fromX(pt.wx);
            b.y = fromZ(pt.wz);
            b.zElev = Math.max(0, pt.wy - BALL_R_3D);
            b.vx = 0;
            b.vy = 0;
            // Rhythmic metallic steel-on-wire rolling ticks along the 4-wire chrome habitrail!
            if (b.rampT >= 0.48 && b.rampT < 0.985) {
              const progress = (b.rampT - 0.48) / 0.505;
              const tickInterval = 0.088 - progress * 0.032; // Accelerates subtly downhill
              b.habitrailTickAccum = (b.habitrailTickAccum || 0) + subDt;
              if (b.habitrailTickAccum >= tickInterval) {
                b.habitrailTickAccum = 0;
                pinSfx.habitrailRoll(api, progress);
              }
            }
          }
          continue;
        }

        // Captured in Center Court Fountain Scoop?
        if (b.capturedTimer > 0) {
          b.capturedTimer -= subDt;
          const spinA = gameTime * 14;
          b.x = FOUNTAIN.x + Math.cos(spinA) * 3.5;
          b.y = FOUNTAIN.y + Math.sin(spinA) * 3.5;
          b.zElev = 0.25 + Math.sin(gameTime * 22) * 0.1;
          b.vx = 0;
          b.vy = 0;
          if (b.capturedTimer <= 0) {
            const ejectSide = Math.random() < 0.5 ? -1 : 1;
            b.vx = ejectSide * (175 + Math.random() * 65);
            b.vy = 210 + Math.random() * 55;
            b.zElev = 0;
            b.fountainCooldown = 1.4;
            fountainGlow = 0.65;
            spawnShockwave(FOUNTAIN.x, FOUNTAIN.y, "#18e0c8", 52);
            pinSfx.bumper(api, 1);
          }
          continue;
        }

        b.zElev = 0;

        // Apply Gravity & subtle rolling drag
        b.vy += GRAVITY * subDt;
        b.vx *= AIR_DRAG;
        b.vy *= AIR_DRAG;

        // Speed cap
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > MAX_SPEED) {
          const s = MAX_SPEED / spd;
          b.vx *= s;
          b.vy *= s;
        }

        // Integrate position
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Plunger head floor support inside shooter lane
        if (b.x > PLUNGER_DIV_X) {
          const plateY = PLUNGER_REST_Y + plungerPull * PLUNGER_MAX_PULL;
          if (b.y + BALL_R > plateY) {
            b.y = plateY - BALL_R;
            if (b.vy > 0) b.vy = -b.vy * 0.18;
            b.vx *= 0.85;
          }
          if (b.x < PLUNGER_DIV_X + BALL_R && b.y > 118) {
            b.x = PLUNGER_DIV_X + BALL_R;
            if (b.vx < 0) b.vx = -b.vx * 0.3;
          }
          if (b.x > PF_RIGHT - BALL_R && b.y > 120) {
            b.x = PF_RIGHT - BALL_R;
            if (b.vx > 0) b.vx = -b.vx * 0.3;
          }
        }

        // Detect exit from plunger lane into main playfield (triggers 8s BALL SAVE!)
        if (b.inPlunger && b.x < PLUNGER_DIV_X - BALL_R - 2) {
          b.inPlunger = false;
          oneWayGateFlash = 0.35;
          pinSfx.gate(api);
          if (balls.length === 1 && !tilted) {
            ballSaveTimer = 8.0;
          }
        }

        // One-Way Upper Arch Gate
        if (!b.inPlunger && b.y >= ONE_WAY_GATE.y1 && b.y <= ONE_WAY_GATE.y2 + BALL_R) {
          if (b.x + BALL_R > PLUNGER_DIV_X && b.vx > 0) {
            b.x = PLUNGER_DIV_X - BALL_R - 0.1;
            b.vx = -Math.abs(b.vx) * 0.55 - 35;
            oneWayGateFlash = 0.25;
            pinSfx.gate(api);
          }
        }

        // Static Walls & Slingshots (with 12.5° upward-biased kick vectors so slingshots never laser into opposite outlane!)
        for (let si = 0; si < staticSegments.length; si++) {
          const seg = staticSegments[si];
          const isLeftSling = seg.tag === "sling_left";
          const isRightSling = seg.tag === "sling_right";
          const hit = collideBallSegment(b, seg.x1, seg.y1, seg.x2, seg.y2, seg.rest, 0);
          if (hit && (isLeftSling || isRightSling)) {
            const onActiveFace = isLeftSling ? hit.nx > 0.2 : hit.nx < -0.2;
            if (onActiveFace) {
              // Rotate outward normal ~12.5 degrees upward (away from opposite outlane!)
              const biasRad = (isLeftSling ? -12.5 : 12.5) * (Math.PI / 180);
              const cB = Math.cos(biasRad);
              const sB = Math.sin(biasRad);
              const kx = hit.nx * cB - hit.ny * sB;
              const ky = hit.nx * sB + hit.ny * cB;
              const kickSpd = Math.max(455, Math.min(620, Math.hypot(b.vx, b.vy) * 0.92));
              b.vx = kx * kickSpd;
              b.vy = ky * kickSpd;
            }
            if (hit.impact > 35) {
              if (isLeftSling) leftSlingFlash = 0.24;
              else rightSlingFlash = 0.24;
              if (!tilted) {
                addTableScore(api, 100, hit.cx, hit.cy - 10, `+${100 * multiplier}`, isLeftSling ? "#ff3b9a" : "#18e0c8", 0.7);
              }
              spawnSparkBurst(hit.cx, hit.cy, isLeftSling ? "#ff3b9a" : "#18e0c8", 10, 175, 0.5);
              pinSfx.slingshot(api);
            }
          }
        }

        // Static Posts (including Protective Rubberized Outlane Guard Posts!)
        for (let pi = 0; pi < staticPosts.length; pi++) {
          const p = staticPosts[pi];
          const isGuard = p.tag === "outlane_guard";
          const kick = p.tag === "rubber_post" ? 310 : (isGuard ? 205 : 0);
          const hit = collideBallCircle(b, p.x, p.y, p.r, p.rest, kick);
          if (hit && p.tag === "rubber_post" && hit.impact > 40) {
            if (!tilted) addTableScore(api, 50, p.x, p.y - 12, `+${50 * multiplier}`, p.color, 0.6);
            spawnSparkBurst(p.x, p.y, p.color, 6, 120, 0.5);
            pinSfx.postBounce(api, hit.impact);
          } else if (hit && isGuard && hit.impact > 30) {
            if (p.x < CENTER_X) leftGuardFlash = 0.28;
            else rightGuardFlash = 0.28;
            spawnSparkBurst(p.x, p.y, p.color, 7, 130, 0.55);
            pinSfx.postBounce(api, hit.impact);
          }
        }

        // 3 Glowing VHS Pop Bumpers
        for (let i = 0; i < bumpers.length; i++) {
          const bmp = bumpers[i];
          const hit = collideBallCircle(b, bmp.x, bmp.y, bmp.r, 0.95, 515);
          if (hit) {
            bmp.hit = 0.26;
            stats.bumpers += 1;
            if (!tilted) {
              const pts = addTableScore(api, 250, bmp.x, bmp.y - 26, `${bmp.label} +${250 * multiplier}`, bmp.color, 1.3);
              if (dmdTimer <= 0.6) {
                setDMD(`${bmp.label} BUMPER!`, `+${pts} PTS (${multiplier}X)`, bmp.color, 1.3);
              }
            }
            spawnShockwave(bmp.x, bmp.y, bmp.color, 48);
            spawnSparkBurst(bmp.x + hit.nx * bmp.r, bmp.y + hit.ny * bmp.r, bmp.color, 14, 195, 0.8);
            pinSfx.bumper(api, i);
          }
        }

        // 3 Food Court Drop Targets (PRETZEL, SODA, PIZZA)
        for (let ti = 0; ti < dropTargets.length; ti++) {
          const t = dropTargets[ti];
          if (t.down) continue;
          const hit = collideBallSegment(b, t.x1, t.y1, t.x2, t.y2, 0.85, 290);
          if (hit) {
            t.down = true;
            t.flash = 0.45;
            stats.targets += 1;
            const downCount = dropTargets.filter((dtItem) => dtItem.down).length;
            spawnSparkBurst(hit.cx, hit.cy, t.color, 14, 185, 0.7);
            spawnShockwave(hit.cx, hit.cy, t.color, 34);
            pinSfx.dropTarget(api, downCount);

            if (!tilted) {
              const pts = addTableScore(api, 400, hit.cx + 22, hit.cy - 8, `${t.label}! +${400 * multiplier}`, t.color, 0.9);
              if (downCount >= 3) {
                pinSfx.targetsCleared(api);
                const relitKickback = !kickbackLit;
                kickbackLit = true;
                if (relitKickback) {
                  leftOutlaneFlash = 0.9;
                  spawnSparkBurst(172, 344, "#18e0c8", 14, 155, 0.7);
                  if (api && api.addPopup) api.addPopup(182, 322, "KICKBACK RELIT!", "#18e0c8", 1.1);
                }
                if (balls.length > 1) {
                  const jp = addTableScore(api, 2500, CENTER_X, 220, `FOOD COURT JACKPOT +${2500 * multiplier}`, "#ffd24c", 1.5);
                  setDMD("FOOD COURT JACKPOT!", relitKickback ? `KICKBACK RELIT! +${jp} PTS!` : `+${jp} PTS! TARGETS RESET!`, "#ffd24c", 2.4);
                  resetDropTargets();
                } else {
                  multiballLit = true;
                  const bonus = addTableScore(api, 1000, CENTER_X, 170, `FOUNTAIN LOCK LIT!`, "#18e0c8", 1.4);
                  setDMD(
                    "FOUNTAIN MULTIBALL LIT!",
                    relitKickback ? `KICKBACK RELIT! SHOOT FOUNTAIN (+${bonus})` : `SHOOT CENTER FOUNTAIN (+${bonus})`,
                    "#18e0c8",
                    3.2
                  );
                  spawnShockwave(FOUNTAIN.x, FOUNTAIN.y, "#18e0c8", 68);
                }
              } else {
                setDMD(`${t.label} HIT!`, `${downCount}/3 FOOD COURT TARGETS (+${pts})`, t.color, 1.7);
              }
            }
          }
        }

        // Flippers (swept angular-velocity impulse)
        collideBallFlipper(b, FLIP_L_X, FLIP_Y, leftFlip, true);
        collideBallFlipper(b, FLIP_R_X, FLIP_Y, rightFlip, false);

        // --- SENSORS & TRIGGERS ---
        // A) Upper Rollover Lanes (M-A-L-L)
        for (let li = 0; li < mallLanes.length; li++) {
          const lane = mallLanes[li];
          if (lane.cooldown <= 0 && Math.abs(b.x - lane.x) < 12 && Math.abs(b.y - lane.y) < 12) {
            lane.cooldown = 0.55;
            lane.flash = 0.45;
            const wasLit = lane.lit;
            lane.lit = true;
            pinSfx.rollover(api, li);
            spawnSparkBurst(lane.x, lane.y, "#ffd24c", 7, 110, 0.5);

            if (!tilted) {
              addTableScore(api, wasLit ? 100 : 200, lane.x, lane.y - 10, `${lane.letter}!`, "#ffd24c", 0.8);
              if (mallLanes.every((ml) => ml.lit)) {
                pinSfx.multUp(api);
                if (multTierIdx < MULT_TIERS.length - 1) {
                  multTierIdx += 1;
                  multiplier = MULT_TIERS[multTierIdx];
                  if (api && api.setWave) api.setWave(multiplier);
                  setDMD(`M-A-L-L COMPLETE!`, `TABLE MULTIPLIER NOW ${multiplier}X!!`, "#4ef2b8", 2.6);
                  if (api && api.addPopup) api.addPopup(CENTER_X, 106, `M-A-L-L ${multiplier}X!`, "#4ef2b8", 1.3);
                } else {
                  const mx = addTableScore(api, 500, CENTER_X, 106, `MAX 5X BONUS +2500!`, "#ffd24c", 1.3);
                  setDMD("MAX 5X MALL BONUS!", `+${mx} SUPER BONUS!`, "#ffd24c", 2.4);
                }
                mallLanes.forEach((ml) => { ml.lit = false; ml.flash = 0.75; });
              }
            }
          }
        }

        // B) Center Court Fountain Lock / Scoop
        if (b.fountainCooldown <= 0 && !b.inPlunger) {
          const df = Math.hypot(b.x - FOUNTAIN.x, b.y - FOUNTAIN.y);
          if (df < FOUNTAIN.r - 1) {
            b.capturedTimer = 0.46;
            b.vx = 0;
            b.vy = 0;
            fountainGlow = 0.95;
            spawnShockwave(FOUNTAIN.x, FOUNTAIN.y, "#18e0c8", 56);
            spawnSparkBurst(FOUNTAIN.x, FOUNTAIN.y, "#7ef9ff", 16, 175, 0.8);

            if (!tilted && multiballLit && balls.length < 3) {
              multiballLit = false;
              const toSpawn = Math.max(1, 3 - balls.length);
              multiballQueue += toSpawn;
              multiballSpawnTimer = 0.52;
              multiballFlash = 2.8;
              ballSaveTimer = Math.max(ballSaveTimer, 8.0);
              stats.multiballs += 1;
              resetDropTargets();
              pinSfx.multiball(api);
              const mbPts = addTableScore(api, 1500, FOUNTAIN.x, FOUNTAIN.y - 22, `MULTIBALL!! +${1500 * multiplier}`, "#ff3b9a", 1.6);
              setDMD("MULTIBALL!!", `3-BALL FOUNTAIN FRENZY! +${mbPts}`, "#ff3b9a", 3.6);
              if (api && api.triggerFlash) api.triggerFlash(0.26);
            } else {
              pinSfx.fountainCapture(api);
              if (!tilted) {
                const fPts = addTableScore(api, 500, FOUNTAIN.x, FOUNTAIN.y - 18, `FOUNTAIN +${500 * multiplier}`, "#18e0c8", 1.2);
                const leftTargets = dropTargets.filter((t) => !t.down).length;
                setDMD("CENTER FOUNTAIN!", leftTargets > 0 ? `HIT ${leftTargets} MORE FOOD TARGETS (+${fPts})` : `+${fPts} SPLASH BONUS!`, "#18e0c8", 1.9);
              }
            }
          }
        }

        // C) ELEVATED 3D ACRYLIC RAMP GATE (vy < -260 locks onto 3D Ramp + Chrome Habitrail!)
        if (b.rampCooldown <= 0 && !b.inPlunger && b.x > 526 && b.x < PLUNGER_DIV_X && b.y > 218 && b.y < 262 && b.vy < -260) {
          b.onRamp = true;
          b.rampT = 0.0;
          b.habitrailTickAccum = 0;
          b.rampSpeed = Math.min(0.62, Math.max(0.42, Math.abs(b.vy) / 1180));
          b.orbitCooldown = 1.8;
          orbitCombo = Math.min(5, orbitCombo + 1);
          orbitComboTimer = 10.5;
          orbitLightTimer = 2.4;
          rampChaseTimer = 2.6;
          stats.orbits += 1;
          pinSfx.rampEnter(api, orbitCombo);
          spawnSparkBurst(548, 240, "#18e0c8", 14, 175, 0.8);
          if (!tilted) {
            const baseRamp = 1500 * orbitCombo;
            const rPts = addTableScore(
              api,
              baseRamp,
              520,
              190,
              orbitCombo > 1 ? `RAMP COMBO x${orbitCombo}! +${baseRamp * multiplier}` : `SKYLINE RAMP +${baseRamp * multiplier}`,
              "#18e0c8",
              2.1
            );
            setDMD(
              orbitCombo > 1 ? `RAMP COMBO x${orbitCombo}!!` : "SKYLINE ACRYLIC RAMP!",
              `+${rPts} PTS -> WIRE HABITRAIL!`,
              "#18e0c8",
              2.4
            );
          }
          continue;
        }

        // C2) Lower-Speed Right Orbit Fallback (if ball slips past gate slower than -260)
        if (b.orbitCooldown <= 0 && !b.inPlunger && b.x > 528 && b.x < PLUNGER_DIV_X && Math.abs(b.y - 188) < 16 && b.vy < -90) {
          b.orbitCooldown = 1.25;
          orbitCombo = Math.min(5, orbitCombo + 1);
          orbitComboTimer = 9.5;
          orbitLightTimer = 1.2;
          stats.orbits += 1;
          b.vy = Math.min(b.vy, -560);
          pinSfx.orbit(api, orbitCombo);
          spawnSparkBurst(548, 180, "#18e0c8", 12, 160, 0.6);
          if (!tilted) {
            const baseOrbit = 750 * orbitCombo;
            const oPts = addTableScore(api, baseOrbit, 510, 170, `ARCADE ORBIT +${baseOrbit * multiplier}`, "#18e0c8", 1.1);
            setDMD("ARCADE ORBIT!", `+${oPts} PTS AROUND THE MALL!`, "#18e0c8", 2.0);
          }
        }

        // D) Left Orbit VHS Spinner
        if (b.spinnerCooldown <= 0 && !b.inPlunger && b.x > PF_LEFT && b.x < 214 && Math.abs(b.y - 134) < 14 && Math.abs(b.vy) > 120) {
          b.spinnerCooldown = 0.65;
          spinnerVel = Math.min(48, Math.abs(b.vy) * 0.08);
          pinSfx.rollover(api, 2);
          if (!tilted) {
            addTableScore(api, 300, 194, 126, `VHS SPINNER +${300 * multiplier}`, "#c084fc", 1.0);
          }
        }

        // E) Inlane & Outlane Rollover Switches
        if (b.inlaneCooldown <= 0 && !b.inPlunger && Math.abs(b.y - 344) < 12) {
          if (b.x > 186 && b.x < 216) {
            b.inlaneCooldown = 0.9;
            leftInlaneFlash = 0.45;
            pinSfx.rollover(api, 0);
            if (!tilted) addTableScore(api, 150, 200, 336, `INLANE +${150 * multiplier}`, "#4ef2b8", 0.6);
          } else if (b.x > 512 && b.x < 542) {
            b.inlaneCooldown = 0.9;
            rightInlaneFlash = 0.45;
            pinSfx.rollover(api, 3);
            if (!tilted) addTableScore(api, 150, 527, 336, `INLANE +${150 * multiplier}`, "#4ef2b8", 0.6);
          } else if (b.x > PF_LEFT && b.x < 186) {
            b.inlaneCooldown = 0.9;
            leftOutlaneFlash = 0.65;
            if (!kickbackLit || tilted) {
              pinSfx.rollover(api, 1);
              if (!tilted) addTableScore(api, 250, 172, 336, `OUTLANE!`, "#ff4d6d", 0.6);
            }
          } else if (b.x > 542 && b.x < MAIN_RIGHT) {
            b.inlaneCooldown = 0.9;
            rightOutlaneFlash = 0.65;
            pinSfx.rollover(api, 1);
            if (!tilted) addTableScore(api, 250, 556, 336, `OUTLANE!`, "#ff4d6d", 0.6);
          }
        }

        // F) Classic Williams Left Outlane KICKBACK Solenoid Saver!
        if (
          kickbackLit &&
          !tilted &&
          kickbackCooldown <= 0 &&
          !b.inPlunger &&
          !b.onRamp &&
          b.x > PF_LEFT &&
          b.x < 186 &&
          b.y >= 348 &&
          b.y <= 398 &&
          b.vy > -35
        ) {
          kickbackLit = false;
          kickbackFireAnim = 0.45;
          kickbackCooldown = 0.65;
          leftOutlaneFlash = 0.95;
          b.x = 171.8;
          b.y = Math.min(b.y, 372);
          b.vx = 0;
          b.vy = -(930 + Math.random() * 45);
          b.inlaneCooldown = 0.7;
          b.stuckTimer = 0;

          tableShakeTimer = Math.max(tableShakeTimer, 0.14);
          tableShakeX = -5;
          tableShakeY = -4;
          pinSfx.kickback(api);
          if (api && api.triggerFlash) api.triggerFlash(0.24);
          const kbPts = addTableScore(api, 500, 184, 332, `KICKBACK! +${500 * multiplier}`, "#18e0c8", 1.25);
          setDMD("KICKBACK SAVED!", `+${kbPts} BONUS - CLEAR FOOD TARGETS TO RELIGHT`, "#18e0c8", 2.8);
          spawnSparkBurst(172, 374, "#18e0c8", 18, 225, 0.7);
          spawnSparkBurst(172, 374, "#ff3b9a", 12, 185, 0.6);
          spawnShockwave(172, 374, "#18e0c8", 58);
        }

        // Safety outer playfield clamp
        if (b.x < PF_LEFT + BALL_R) { b.x = PF_LEFT + BALL_R; if (b.vx < 0) b.vx = -b.vx * 0.4; }
        if (b.x > PF_RIGHT - BALL_R) { b.x = PF_RIGHT - BALL_R; if (b.vx > 0) b.vx = -b.vx * 0.4; }
        if (b.y < 14 + BALL_R) { b.y = 14 + BALL_R; if (b.vy < 0) b.vy = -b.vy * 0.4; }
      }

      // 3) Ball-vs-Ball collisions during Multiball!
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          collideBallsPair(balls[i], balls[j]);
        }
      }
    }

    // Post-substep: Ball Trails, Unstuck Watchdog, & Drain Detection
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];

      b.trail.push({ x: b.x, y: b.y, zElev: b.zElev });
      if (b.trail.length > 9) b.trail.shift();

      if (!b.inPlunger && !b.onRamp && b.capturedTimer <= 0) {
        const speed = Math.hypot(b.vx, b.vy);
        const nearHeldFlipper =
          (leftFlip.pressed && Math.hypot(b.x - (FLIP_L_X + 26), b.y - FLIP_Y) < 42) ||
          (rightFlip.pressed && Math.hypot(b.x - (FLIP_R_X - 26), b.y - FLIP_Y) < 42);
        if (speed < 20 && !nearHeldFlipper) {
          b.stuckTimer += safeDt;
          if (b.stuckTimer > 2.0) {
            b.stuckTimer = 0;
            b.vy = -275;
            b.vx = (CENTER_X - b.x) * 1.2 + (Math.random() - 0.5) * 90;
            spawnSparkBurst(b.x, b.y, "#ffd24c", 8, 120, 0.5);
            setDMD("AUTO BALL FREE!", "BALL RELEASED BACK TO PLAY", "#ffd24c", 1.4);
          }
        } else {
          b.stuckTimer = 0;
        }
      } else {
        b.stuckTimer = 0;
      }

      // Drain Check
      if (!b.inPlunger && !b.onRamp && b.y > CAB_BOTTOM + BALL_R + 6) {
        balls.splice(i, 1);

        if (balls.length > 0 || multiballQueue > 0) {
          pinSfx.flipperDown(api);
          continue;
        }

        if (ballSaveTimer > 0 && !tilted) {
          ballSaveTimer = 0;
          pinSfx.ballSave(api);
          setDMD("BALL SAVED!!", "AUTO-RELAUNCHING!", "#4ef2b8", 2.2);
          if (api && api.addPopup) api.addPopup(CENTER_X, 340, "BALL SAVED!", "#4ef2b8", 1.2);
          spawnPlungerBall(true);
          continue;
        }

        pinSfx.drain(api);

        if (!tilted && ballBonus > 0 && api && api.addScore) {
          const totalBonus = Math.round(ballBonus * multiplier);
          api.addScore(totalBonus);
          if (api.addPopup) api.addPopup(CENTER_X, 310, `END BONUS +${totalBonus}`, "#ffd24c", 1.1);
        }

        const isOver = api && api.loseLife ? api.loseLife(tilted ? "TILT DRAIN!" : "BALL DRAINED!") : false;
        if (!isOver) {
          ballNumber += 1;
          tilted = false;
          nudgeTimestamps = [];
          multTierIdx = 0;
          multiplier = MULT_TIERS[0];
          ballBonus = 0;
          orbitCombo = 0;
          ballSaveTimer = 0;
          kickbackLit = true;
          kickbackFireAnim = 0;
          kickbackCooldown = 0;
          bumperComboStep = 0;
          if (api && api.setWave) api.setWave(1);
          spawnPlungerBall(false);
          setDMD(`BALL ${ballNumber} READY`, "KICKBACK LIT! HOLD SPACE TO LAUNCH", "#ffd24c", 99);
        } else {
          setDMD("GAME OVER", "INSERT QUARTER FOR NEW GAME", "#ff4d6d", 99);
        }
      }
    }

    // Update 3D spark particles & shockwaves
    for (let i = localParticles.length - 1; i >= 0; i--) {
      const p = localParticles[i];
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.vy += 120 * safeDt;
      p.zElev = Math.max(0.08, p.zElev + p.vzElev * safeDt);
      p.vzElev -= 14.0 * safeDt;
      p.life -= safeDt;
      if (p.life <= 0) localParticles.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= safeDt;
      const pct = 1 - s.life / s.maxLife;
      s.r = 8 + (s.maxR - 8) * pct;
      if (s.life <= 0) shockwaves.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. REALISTIC THREE.JS WEBGL 3D WILLIAMS/BALLY PINBALL ENGINE
  // ---------------------------------------------------------------------------
  let threeCtx = null;

  function makeCanvasTexture(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  function createFallbackDeckTexture() {
    return makeCanvasTexture(768, 1376, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#1c2860");
      bg.addColorStop(0.45, "#22164a");
      bg.addColorStop(0.82, "#191234");
      bg.addColorStop(1, "#0c1224");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // Warm maple lanes
      g.fillStyle = "#e6c38d";
      g.fillRect(w * 0.92, 0, w * 0.08, h);
      // Center emblem
      const rg = g.createRadialGradient(w * 0.48, h * 0.65, 20, w * 0.48, h * 0.65, 220);
      rg.addColorStop(0, "#ff9f1c");
      rg.addColorStop(0.5, "#ff3b9a");
      rg.addColorStop(1, "rgba(24,224,200,0)");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(w * 0.48, h * 0.65, 220, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffd24c";
      g.font = "bold 46px Consolas, monospace";
      g.textAlign = "center";
      g.fillText("SUNRISE PLAZA '94", w * 0.48, h * 0.66);
    });
  }

  function createBumperCapTexture(label, primaryHex, glowHex) {
    return makeCanvasTexture(256, 256, (g, w, h) => {
      const cx = w / 2, cy = h / 2;
      const grad = g.createRadialGradient(cx - 18, cy - 18, 8, cx, cy, 128);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.28, glowHex);
      grad.addColorStop(0.75, primaryHex);
      grad.addColorStop(1, "#180a2e");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Williams/Bally 90s starburst ring
      g.save();
      g.translate(cx, cy);
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 6;
      g.beginPath();
      g.arc(0, 0, 108, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = "rgba(18, 9, 36, 0.82)";
      g.beginPath();
      g.arc(0, 0, 86, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = primaryHex;
      g.lineWidth = 4;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        g.beginPath();
        g.moveTo(Math.cos(a) * 86, Math.sin(a) * 86);
        g.lineTo(Math.cos(a) * 106, Math.sin(a) * 106);
        g.stroke();
      }
      g.restore();

      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#000000";
      g.font = "900 42px Impact, Arial Black, sans-serif";
      g.fillText(label, cx + 3, cy + 5);
      g.fillStyle = "#ffffff";
      g.fillText(label, cx, cy + 2);
    });
  }

  function createDropTargetTexture(label, hex) {
    return makeCanvasTexture(256, 128, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.22, hex);
      grad.addColorStop(1, "#2a123b");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 8;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = "#0b0718";
      g.font = "900 44px Impact, Arial Black, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(label, w / 2 + 2, h / 2 + 4);
      g.fillStyle = "#ffffff";
      g.fillText(label, w / 2, h / 2 + 1);
    });
  }

  function createSlingPlasticTexture(primaryHex, subLabel) {
    return makeCanvasTexture(256, 256, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#1c0e3d");
      bg.addColorStop(0.5, primaryHex);
      bg.addColorStop(1, "#ffd24c");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // 90s mall lightning stripes
      g.strokeStyle = "rgba(255,255,255,0.65)";
      g.lineWidth = 10;
      for (let i = -2; i < 6; i++) {
        g.beginPath();
        g.moveTo(i * 60, 0);
        g.lineTo(i * 60 + 90, h);
        g.stroke();
      }
      g.fillStyle = "rgba(10, 6, 28, 0.72)";
      g.fillRect(14, h * 0.36, w - 28, h * 0.28);
      g.fillStyle = "#ffffff";
      g.font = "900 28px Impact, Arial Black, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(subLabel, w / 2, h / 2);
    });
  }

  function createApronTexture() {
    return makeCanvasTexture(1024, 256, (g, w, h) => {
      // Dark hammered metallic apron finish
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#192038");
      grad.addColorStop(0.5, "#0d1122");
      grad.addColorStop(1, "#060812");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Metallic sparkle grain
      for (let i = 0; i < 1600; i++) {
        const sx = Math.random() * w;
        const sy = Math.random() * h;
        const a = Math.random() * 0.22;
        g.fillStyle = `rgba(180,220,255,${a})`;
        g.fillRect(sx, sy, 2, 2);
      }

      // Neon gold & teal pinstripe framing
      g.strokeStyle = "#ffd24c";
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = "#18e0c8";
      g.lineWidth = 3;
      g.strokeRect(24, 24, w - 48, h - 48);

      // Left instruction card ("SUNRISE PLAZA '94")
      g.fillStyle = "rgba(15, 22, 46, 0.92)";
      g.fillRect(48, 46, 300, 164);
      g.strokeStyle = "#ff3b9a";
      g.lineWidth = 4;
      g.strokeRect(48, 46, 300, 164);
      g.fillStyle = "#ffd24c";
      g.font = "900 28px Impact, sans-serif";
      g.textAlign = "center";
      g.fillText("SUNRISE PLAZA '94", 198, 92);
      g.fillStyle = "#18e0c8";
      g.font = "bold 17px Consolas, monospace";
      g.fillText("HIT 3 FOOD TARGETS", 198, 130);
      g.fillText("LIGHT FOUNTAIN MULTIBALL!", 198, 156);
      g.fillStyle = "#f472b6";
      g.fillText("SHOOT RIGHT ACRYLIC RAMP!", 198, 184);

      // Right card ("L.A.Z.Y. ENTERTAINMENT")
      g.fillStyle = "rgba(15, 22, 46, 0.92)";
      g.fillRect(w - 348, 46, 300, 164);
      g.strokeStyle = "#18e0c8";
      g.lineWidth = 4;
      g.strokeRect(w - 348, 46, 300, 164);
      g.fillStyle = "#ff3b9a";
      g.font = "900 26px Impact, sans-serif";
      g.fillText("L.A.Z.Y. ENT. ARCADE", w - 198, 92);
      g.fillStyle = "#ffd24c";
      g.font = "bold 17px Consolas, monospace";
      g.fillText("SPELL M-A-L-L FOR 5X", w - 198, 130);
      g.fillStyle = "#4ef2b8";
      g.fillText("LEFT KICKBACK & BALL SAVE", w - 198, 158);
      g.fillStyle = "#cbd5e1";
      g.fillText("3 BALLS • CABINET #11", w - 198, 186);

      // Center illuminated badge
      g.fillStyle = "#ff3b9a";
      g.font = "900 32px Impact, sans-serif";
      g.fillText("PINBALL '94", w / 2, 138);
    });
  }

  function createInsertTexture(text, bgHex, fgHex) {
    return makeCanvasTexture(128, 128, (g, w, h) => {
      const cx = w / 2, cy = h / 2;
      const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 60);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.5, bgHex);
      grad.addColorStop(1, "#121024");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, 60, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = fgHex || "#0a0818";
      g.font = "900 34px Impact, Arial Black, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, cx, cy + 2);
    });
  }

  // Procedural Neon Arcade Studio Environment Map (makes chrome gleam authentically!)
  function createArcadeEnvMap(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b081b);

    // Overhead bright studio softbox panels (gives crisp white specular highlights on chrome balls)
    const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const box1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), softboxMat);
    box1.position.set(0, 16, 4);
    box1.rotation.x = Math.PI / 2;
    envScene.add(box1);

    const box2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), new THREE.MeshBasicMaterial({ color: 0xe6f7ff }));
    box2.position.set(-14, 12, -2);
    box2.lookAt(0, 0, 0);
    envScene.add(box2);

    // Vibrant 1994 arcade neon tubes reflected in the chrome steel & acrylic
    const neonStrips = [
      { pos: [-16, 6, 0],  rotY: Math.PI / 2,  col: 0xff3b9a, w: 24, h: 1.6 },
      { pos: [ 16, 6, 0],  rotY: -Math.PI / 2, col: 0x18e0c8, w: 24, h: 1.6 },
      { pos: [  0, 10, -16], rotY: 0,          col: 0xffb830, w: 22, h: 2.2 },
      { pos: [  0, 8,  18], rotY: Math.PI,     col: 0x7ef9ff, w: 20, h: 1.8 },
      { pos: [ 10, 14, -8], rotY: -Math.PI / 4, col: 0xc084fc, w: 12, h: 1.2 },
    ];
    neonStrips.forEach((s) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(s.w, s.h),
        new THREE.MeshBasicMaterial({ color: s.col, side: THREE.DoubleSide })
      );
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      m.rotation.y = s.rotY;
      envScene.add(m);
    });

    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return envRT.texture;
  }

  // Build custom 3D U-channel Acrylic Ramp Geometry along a CatmullRomCurve3
  function buildAcrylicRampGeometry(curve, segments, halfW, wallH) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const up = new THREE.Vector3(0, 1, 0);

    // 4-point cross section per ring: 0=leftTop, 1=leftBot, 2=rightBot, 3=rightTop
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up);
      if (right.lengthSq() < 1e-5) right.set(1, 0, 0);
      right.normalize();

      const floorY = pt.y - BALL_R_3D * 0.92;
      const topY = floorY + wallH;

      const pLT = new THREE.Vector3(pt.x - right.x * halfW, topY,   pt.z - right.z * halfW);
      const pLB = new THREE.Vector3(pt.x - right.x * halfW, floorY, pt.z - right.z * halfW);
      const pRB = new THREE.Vector3(pt.x + right.x * halfW, floorY, pt.z + right.z * halfW);
      const pRT = new THREE.Vector3(pt.x + right.x * halfW, topY,   pt.z + right.z * halfW);

      const ringPts = [pLT, pLB, pRB, pRT];
      const ringNrm = [
        right.clone().negate(),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, 1, 0),
        right.clone(),
      ];

      for (let k = 0; k < 4; k++) {
        positions.push(ringPts[k].x, ringPts[k].y, ringPts[k].z);
        normals.push(ringNrm[k].x, ringNrm[k].y, ringNrm[k].z);
        uvs.push(k / 3, u * 6);
      }

      if (i < segments) {
        const base = i * 4;
        const next = (i + 1) * 4;
        for (let k = 0; k < 3; k++) {
          const a = base + k;
          const b = base + k + 1;
          const c = next + k;
          const d = next + k + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Build offset 3D curve for ramp neon rails & 4-wire chrome habitrail
  function buildOffsetCurve(baseCurve, tStart, tEnd, samples, latOffset, yOffset) {
    const pts = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= samples; i++) {
      const t = tStart + ((tEnd - tStart) * i) / samples;
      const p = baseCurve.getPointAt(t);
      const tan = baseCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up);
      if (right.lengthSq() < 1e-5) right.set(1, 0, 0);
      right.normalize();
      pts.push(new THREE.Vector3(
        p.x + right.x * latOffset,
        p.y + yOffset,
        p.z + right.z * latOffset
      ));
    }
    return new THREE.CatmullRomCurve3(pts);
  }

  // Build authentic Williams tapered 3D mechanical flipper bat mesh (origin at pivot, pointing +X)
  function createFlipperAssembly(rubberColorHex) {
    const group = new THREE.Group();
    const len3D = FLIP_LEN * ((SX + SZ) * 0.5) * 0.99; // ~3.20 units
    const rBase = FLIP_BASE_R * SX * 1.12;             // ~0.38
    const rTip = FLIP_TIP_R * SX * 1.14;               // ~0.26

    function makeBatShape(pad) {
      const rb = rBase + pad;
      const rt = rTip + pad;
      const s = new THREE.Shape();
      // Left semicircle around pivot (0,0)
      s.absarc(0, 0, rb, Math.PI * 0.5, Math.PI * 1.5, false);
      // Tapered bottom edge to tip (len3D, 0)
      s.lineTo(len3D, -rt);
      // Right semicircle around tip
      s.absarc(len3D, 0, rt, -Math.PI * 0.5, Math.PI * 0.5, false);
      s.lineTo(0, rb);
      return s;
    }

    // Thick rubber ring outer shell (red-orange / neon Williams rubber)
    const rubberGeo = new THREE.ExtrudeGeometry(makeBatShape(0.085), {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
      curveSegments: 16,
    });
    rubberGeo.rotateX(Math.PI / 2);
    const rubberMat = new THREE.MeshStandardMaterial({
      color: rubberColorHex,
      roughness: 0.52,
      metalness: 0.05,
      emissive: rubberColorHex,
      emissiveIntensity: 0.14,
    });
    const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat);
    rubberMesh.position.y = 0.58;
    rubberMesh.castShadow = true;
    rubberMesh.receiveShadow = true;
    group.add(rubberMesh);

    // Classic glossy white Williams plastic inner bat body (slightly taller than rubber ring)
    const batGeo = new THREE.ExtrudeGeometry(makeBatShape(-0.02), {
      depth: 0.54,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 3,
      curveSegments: 16,
    });
    batGeo.rotateX(Math.PI / 2);
    const batMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.15,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const batMesh = new THREE.Mesh(batGeo, batMat);
    batMesh.position.y = 0.65;
    batMesh.castShadow = true;
    batMesh.receiveShadow = true;
    group.add(batMesh);

    // Recessed center lightning ridge
    const ridgeGeo = new THREE.BoxGeometry(len3D * 0.72, 0.08, 0.12);
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: rubberColorHex,
      emissive: rubberColorHex,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.set(len3D * 0.48, 0.70, 0);
    group.add(ridge);

    // Chrome pivot bolt cap
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.96, roughness: 0.08 })
    );
    bolt.position.set(0, 0.72, 0);
    group.add(bolt);

    return { group, batMat, rubberMat, baseLen: len3D };
  }

  // Initialize Complete 3D Pinball Scene on a given WebGL <canvas>
  function initThreeScene(canvas, width, height) {
    if (typeof window.THREE === "undefined") return null;
    const THREE = window.THREE;

    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width || 960, height || 700, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060412);
    scene.fog = new THREE.FogExp2(0x070516, 0.0085);

    const envTex = createArcadeEnvMap(renderer);
    scene.environment = envTex;

    const aspect = (width || 960) / Math.max(1, height || 700);
    const preset = CAMERA_PRESETS[cameraModeIdx];
    const camera = new THREE.PerspectiveCamera(preset.fov, aspect, 0.5, 160);
    camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
    camera.lookAt(preset.look[0], preset.look[1], preset.look[2]);

    const camCurPos = new THREE.Vector3(preset.pos[0], preset.pos[1], preset.pos[2]);
    const camCurLook = new THREE.Vector3(preset.look[0], preset.look[1], preset.look[2]);
    let camCurFov = preset.fov;

    // Root table group (for subtle cabinet nudge shake!)
    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    // -------------------------------------------------------------------------
    // A. LIGHTING RIG (Arcade Overhead + Neon Rim + Dynamic Gameplay PointLights)
    // -------------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight(0xa6c8ff, 0x241042, 0.68);
    scene.add(hemiLight);

    const mainDir = new THREE.DirectionalLight(0xfff4e6, 1.55);
    mainDir.position.set(6, 32, 16);
    mainDir.castShadow = true;
    mainDir.shadow.mapSize.width = 2048;
    mainDir.shadow.mapSize.height = 2048;
    mainDir.shadow.camera.near = 6;
    mainDir.shadow.camera.far = 70;
    mainDir.shadow.camera.left = -16;
    mainDir.shadow.camera.right = 16;
    mainDir.shadow.camera.top = 20;
    mainDir.shadow.camera.bottom = -20;
    mainDir.shadow.bias = -0.0005;
    scene.add(mainDir);

    const cyanRim = new THREE.DirectionalLight(0x18e0c8, 0.52);
    cyanRim.position.set(18, 14, -10);
    scene.add(cyanRim);

    const pinkRim = new THREE.DirectionalLight(0xff3b9a, 0.45);
    pinkRim.position.set(-18, 12, -6);
    scene.add(pinkRim);

    // Backbox marquee spill light onto upper playfield
    const backboxLight = new THREE.PointLight(0xffb84d, 1.8, 28, 1.4);
    backboxLight.position.set(0, 9.5, -11.5);
    tableGroup.add(backboxLight);

    // Ramp travelling accent light
    const rampTravelLight = new THREE.PointLight(0x18e0c8, 0.0, 12, 1.5);
    rampTravelLight.position.set(toX(548), 2.5, toZ(200));
    tableGroup.add(rampTravelLight);

    // Slingshot flash lights
    const leftSlingLight = new THREE.PointLight(0xff3b9a, 0.35, 9, 1.6);
    leftSlingLight.position.set(toX(234), 1.4, toZ(344));
    tableGroup.add(leftSlingLight);

    const rightSlingLight = new THREE.PointLight(0x18e0c8, 0.35, 9, 1.6);
    rightSlingLight.position.set(toX(494), 1.4, toZ(344));
    tableGroup.add(rightSlingLight);

    // Shared High-Reflectance Metallic Materials
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.97,
      roughness: 0.06,
      envMapIntensity: 1.85,
    });

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4f2,
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.4,
    });

    const goldMetalMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      metalness: 0.90,
      roughness: 0.16,
      envMapIntensity: 1.5,
    });

    const cabinetWoodMat = new THREE.MeshStandardMaterial({
      color: 0x100c1e,
      roughness: 0.42,
      metalness: 0.12,
    });

    // -------------------------------------------------------------------------
    // B. GLOSSY LACQUERED PLAYFIELD DECK (Mapped with ./playfield_deck_94.jpg!)
    // -------------------------------------------------------------------------
    const fallbackDeckTex = createFallbackDeckTexture();
    const deckMat = new THREE.MeshPhysicalMaterial({
      map: fallbackDeckTex,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.85,
    });

    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      "./assets/pinball/playfield_deck_94.jpg",
      (loadedTex) => {
        if (THREE.SRGBColorSpace) loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        deckMat.map = loadedTex;
        deckMat.needsUpdate = true;
      },
      undefined,
      () => { /* keep clean procedural fallback */ }
    );

    const deckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(DECK_W, 0.7, DECK_L),
      [cabinetWoodMat, cabinetWoodMat, deckMat, cabinetWoodMat, cabinetWoodMat, cabinetWoodMat]
    );
    deckMesh.position.set(0, -0.35, DECK_Z_CENTER);
    deckMesh.receiveShadow = true;
    tableGroup.add(deckMesh);

    // -------------------------------------------------------------------------
    // C. 3D CABINET WALLS, NEON SIDE-RAIL LED STRIPS, LOCKDOWN BAR, APRON & GLASS
    // -------------------------------------------------------------------------
    const wallH = 4.6;
    const wallThick = 1.1;

    // Left & Right wooden cabinet inner/outer walls
    const leftCabWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, DECK_L + 1.8), cabinetWoodMat);
    leftCabWall.position.set(-DECK_W * 0.5 - wallThick * 0.5, wallH * 0.5 - 0.7, DECK_Z_CENTER + 0.1);
    leftCabWall.castShadow = true;
    leftCabWall.receiveShadow = true;
    tableGroup.add(leftCabWall);

    const rightCabWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, DECK_L + 1.8), cabinetWoodMat);
    rightCabWall.position.set(DECK_W * 0.5 + wallThick * 0.5, wallH * 0.5 - 0.7, DECK_Z_CENTER + 0.1);
    rightCabWall.castShadow = true;
    rightCabWall.receiveShadow = true;
    tableGroup.add(rightCabWall);

    // Brushed Steel Top Side Rails (classic Williams chrome armor)
    const leftSideRail = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, DECK_L + 1.8), brushedSteelMat);
    leftSideRail.position.set(-DECK_W * 0.5 - wallThick * 0.5, wallH - 0.62, DECK_Z_CENTER + 0.1);
    tableGroup.add(leftSideRail);

    const rightSideRail = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, DECK_L + 1.8), brushedSteelMat);
    rightSideRail.position.set(DECK_W * 0.5 + wallThick * 0.5, wallH - 0.62, DECK_Z_CENTER + 0.1);
    tableGroup.add(rightSideRail);

    // Glowing Inner Neon LED Side-Rail Strips (Magenta Left, Cyan/Teal Right)
    const leftLedMat = new THREE.MeshStandardMaterial({
      color: 0xff3b9a,
      emissive: 0xff3b9a,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const rightLedMat = new THREE.MeshStandardMaterial({
      color: 0x18e0c8,
      emissive: 0x18e0c8,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const leftLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, DECK_L - 0.6), leftLedMat);
    leftLedStrip.position.set(-DECK_W * 0.5 + 0.05, 1.35, DECK_Z_CENTER);
    tableGroup.add(leftLedStrip);

    const rightLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, DECK_L - 0.6), rightLedMat);
    rightLedStrip.position.set(DECK_W * 0.5 - 0.05, 1.35, DECK_Z_CENTER);
    tableGroup.add(rightLedStrip);

    // Rear Upper Backwall behind arch
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(DECK_W + wallThick * 2, wallH + 0.8, 1.2), cabinetWoodMat);
    backWall.position.set(0, (wallH + 0.8) * 0.5 - 0.7, DECK_Z_MIN - 0.6);
    tableGroup.add(backWall);

    // Brushed Steel Lockdown Bar at bottom front
    const lockdownBar = new THREE.Mesh(
      new THREE.BoxGeometry(DECK_W + wallThick * 2 + 0.2, 1.15, 1.75),
      brushedSteelMat
    );
    lockdownBar.position.set(0, wallH - 1.15, DECK_Z_MAX + 0.85);
    lockdownBar.castShadow = true;
    tableGroup.add(lockdownBar);

    const frontCabinetFace = new THREE.Mesh(
      new THREE.BoxGeometry(DECK_W + wallThick * 2, wallH - 0.8, 1.2),
      cabinetWoodMat
    );
    frontCabinetFace.position.set(0, (wallH - 0.8) * 0.5 - 1.2, DECK_Z_MAX + 0.65);
    tableGroup.add(frontCabinetFace);

    // Sloped Dark Metallic Lower Apron with Illuminated Decals (positioned cleanly below flippers)
    const apronTex = createApronTexture();
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronTex,
      emissiveMap: apronTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.22,
      roughness: 0.30,
      metalness: 0.55,
      envMapIntensity: 1.2,
    });
    const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(DECK_W - 0.3, 0.42, 3.1), apronMat);
    apronMesh.position.set(0, 0.56, DECK_Z_MAX - 1.48);
    apronMesh.rotation.x = 0.14;
    apronMesh.receiveShadow = true;
    apronMesh.castShadow = true;
    tableGroup.add(apronMesh);

    // Subtle Tempered Playfield Glass Reflection Layer
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8f4ff,
      transparent: true,
      opacity: 0.045,
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      envMapIntensity: 1.6,
    });
    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(DECK_W, DECK_L), glassMat);
    glassPane.rotation.x = -Math.PI / 2;
    glassPane.position.set(0, wallH - 0.72, DECK_Z_CENTER);
    tableGroup.add(glassPane);

    // -------------------------------------------------------------------------
    // D. RAISED GLOWING 3D BACKBOX (Backlit Marquee + Live Amber Plasma DMD!)
    // -------------------------------------------------------------------------
    const backboxGroup = new THREE.Group();
    backboxGroup.position.set(0, 3.6, DECK_Z_MIN - 1.15);
    tableGroup.add(backboxGroup);

    // Backbox Cabinet Housing
    const bbHousing = new THREE.Mesh(new THREE.BoxGeometry(DECK_W + 2.4, 13.8, 2.8), cabinetWoodMat);
    bbHousing.position.set(0, 6.2, -1.2);
    backboxGroup.add(bbHousing);

    // Chrome Trim Bezel around Backbox
    const bbTrim = new THREE.Mesh(new THREE.BoxGeometry(DECK_W + 2.55, 14.0, 0.35), brushedSteelMat);
    bbTrim.position.set(0, 6.2, 0.12);
    backboxGroup.add(bbTrim);

    // Backlit Marquee Translite (cropped cleanly to central art strip of marquee_pinball.jpg!)
    const marqueeFallback = makeCanvasTexture(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, "#1c0b3a");
      gr.addColorStop(0.5, "#7c186e");
      gr.addColorStop(1, "#ff9f1c");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ffd24c";
      g.font = "900 72px Impact, sans-serif";
      g.textAlign = "center";
      g.fillText("SUNRISE PLAZA PINBALL '94", w / 2, h / 2 + 20);
    });
    const marqueeMat = new THREE.MeshStandardMaterial({
      map: marqueeFallback,
      emissiveMap: marqueeFallback,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.12,
      metalness: 0.05,
    });
    texLoader.load(
      "./assets/marquees/pinball.jpg",
      (mTex) => {
        if (THREE.SRGBColorSpace) mTex.colorSpace = THREE.SRGBColorSpace;
        // Crop vertical UV cleanly to avoid blurred top/bottom letterbox bars!
        mTex.repeat.set(1, 0.56);
        mTex.offset.set(0, 0.22);
        mTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        marqueeMat.map = mTex;
        marqueeMat.emissiveMap = mTex;
        marqueeMat.needsUpdate = true;
      },
      undefined,
      () => {}
    );
    const marqueePlane = new THREE.Mesh(new THREE.PlaneGeometry(DECK_W + 1.2, 9.2), marqueeMat);
    marqueePlane.position.set(0, 8.2, 0.34);
    backboxGroup.add(marqueePlane);

    // Speaker & DMD Lower Panel (classic 1994 Williams WPC speaker grille + Amber DMD!)
    const spkPanel = new THREE.Mesh(
      new THREE.BoxGeometry(DECK_W + 1.2, 3.4, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x0b0a14, roughness: 0.65, metalness: 0.35 })
    );
    spkPanel.position.set(0, 1.55, 0.22);
    backboxGroup.add(spkPanel);

    // Left & Right Circular Speaker Grilles
    const spkTex = makeCanvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = "#080910";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#334155";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(w / 2, h / 2, 58, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#1e293b";
      for (let r = 8; r <= 50; r += 10) {
        const count = Math.max(6, Math.round(r * 0.7));
        for (let k = 0; k < count; k++) {
          const a = (Math.PI * 2 * k) / count;
          g.beginPath();
          g.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 2.5, 0, Math.PI * 2);
          g.fill();
        }
      }
    });
    const spkMat = new THREE.MeshStandardMaterial({ map: spkTex, roughness: 0.5, metalness: 0.4 });
    [-8.4, 8.4].forEach((sx) => {
      const spk = new THREE.Mesh(new THREE.CircleGeometry(1.32, 24), spkMat);
      spk.position.set(sx, 1.55, 0.40);
      backboxGroup.add(spk);
    });

    // Live Dynamic 3D Amber Plasma Dot-Matrix Display (DMD) CanvasTexture!
    const dmdCanvas = document.createElement("canvas");
    dmdCanvas.width = 512;
    dmdCanvas.height = 128;
    const dmdCtx = dmdCanvas.getContext("2d");
    const dmdTex = new THREE.CanvasTexture(dmdCanvas);
    if (THREE.SRGBColorSpace) dmdTex.colorSpace = THREE.SRGBColorSpace;
    const dmdMat = new THREE.MeshBasicMaterial({ map: dmdTex });
    const dmdFrame = new THREE.Mesh(
      new THREE.BoxGeometry(12.6, 2.75, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x3b2312, roughness: 0.4, metalness: 0.6 })
    );
    dmdFrame.position.set(0, 1.55, 0.36);
    backboxGroup.add(dmdFrame);

    const dmdScreen = new THREE.Mesh(new THREE.PlaneGeometry(12.1, 2.35), dmdMat);
    dmdScreen.position.set(0, 1.55, 0.46);
    backboxGroup.add(dmdScreen);

    // -------------------------------------------------------------------------
    // E. STATIC PLAYFIELD STEEL WALLS, GUIDES, ARCH, POSTS & ONE-WAY GATE
    // -------------------------------------------------------------------------
    const wallGeoCache = new THREE.Group();
    tableGroup.add(wallGeoCache);

    staticSegments.forEach((seg) => {
      if (seg.tag === "sling_left" || seg.tag === "sling_right" || seg.tag === "sling_side") return;
      if (seg.tag === "plunger_floor") return;

      const x1 = toX(seg.x1), z1 = toZ(seg.y1);
      const x2 = toX(seg.x2), z2 = toZ(seg.y2);
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) return;

      let h = 0.88;
      let thick = 0.16;
      let mat = brushedSteelMat;
      if (seg.tag === "mall_fin") { h = 0.72; thick = 0.18; mat = goldMetalMat; }
      else if (seg.tag === "orbit_rail") { h = 0.95; thick = 0.18; mat = chromeMat; }
      else if (seg.tag === "inlane_guide" || seg.tag === "lane_wall") { h = 0.74; thick = 0.15; mat = chromeMat; }
      else if (seg.tag === "apron") { h = 0.78; thick = 0.22; mat = brushedSteelMat; }
      else if (seg.tag === "arch") { h = 1.05; thick = 0.22; mat = brushedSteelMat; }

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), mat);
      mesh.position.set((x1 + x2) * 0.5, h * 0.5, (z1 + z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wallGeoCache.add(mesh);

      // Subtle glowing top neon rim on key guide rails
      if (seg.tag === "orbit_rail" || seg.tag === "inlane_guide" || seg.tag === "apron") {
        const trimCol = seg.tag === "orbit_rail" ? 0x18e0c8 : (seg.tag === "apron" ? 0xff3b9a : 0x7ef9ff);
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.07, thick + 0.04),
          new THREE.MeshStandardMaterial({ color: trimCol, emissive: trimCol, emissiveIntensity: 0.9 })
        );
        trim.position.set((x1 + x2) * 0.5, h + 0.03, (z1 + z2) * 0.5);
        trim.rotation.y = -Math.atan2(dz, dx);
        wallGeoCache.add(trim);
      }
    });

    // One-Way Arch Gate Wire (3D angled chrome wire flap)
    const gateWireMat = new THREE.MeshStandardMaterial({
      color: 0x18e0c8,
      emissive: 0x18e0c8,
      emissiveIntensity: 0.65,
      metalness: 0.9,
      roughness: 0.12,
    });
    const gateLen = toZ(ONE_WAY_GATE.y2) - toZ(ONE_WAY_GATE.y1);
    const oneWayGateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, gateLen, 8), gateWireMat);
    oneWayGateMesh.rotation.x = Math.PI / 2;
    oneWayGateMesh.position.set(toX(ONE_WAY_GATE.x1), 0.72, (toZ(ONE_WAY_GATE.y1) + toZ(ONE_WAY_GATE.y2)) * 0.5);
    tableGroup.add(oneWayGateMesh);

    // 3D Chrome Acorn Posts + Rubber Rings (1:1 aligned with staticPosts physics!)
    const postCapGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const guardPostVisuals = { left: null, right: null };
    staticPosts.forEach((p) => {
      const isGuard = p.tag === "outlane_guard";
      const r3 = isGuard ? p.r * SX : Math.max(0.18, p.r * SX * 1.05);
      const col = new THREE.Color(p.color);
      const postGrp = new THREE.Group();
      postGrp.position.set(toX(p.x), 0, toZ(p.y));

      // Chrome vertical shaft
      const shaftH = isGuard ? 1.18 : 1.05;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.58, r3 * 0.68, shaftH, 14), chromeMat);
      shaft.position.y = shaftH * 0.5;
      shaft.castShadow = true;
      postGrp.add(shaft);

      if (isGuard) {
        // Chunky dual-ring Williams protective rubber bumper sleeve (exact outer radius = r3!)
        const sleeveMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.65,
          roughness: 0.42,
        });
        const tubeR = r3 * 0.34;
        const majR = Math.max(0.05, r3 - tubeR);
        [0.34, 0.66].forEach((yy) => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(majR, tubeR, 12, 20), sleeveMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = yy;
          ring.castShadow = true;
          postGrp.add(ring);
        });
        // Base flange ring on deck
        const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 1.04, r3 * 1.12, 0.08, 18), brushedSteelMat);
        baseRing.position.y = 0.04;
        postGrp.add(baseRing);
        if (p.x < CENTER_X) guardPostVisuals.left = { grp: postGrp, mat: sleeveMat };
        else guardPostVisuals.right = { grp: postGrp, mat: sleeveMat };
      } else {
        // Colored rubber bumper sleeve
        const sleeve = new THREE.Mesh(
          new THREE.TorusGeometry(r3 * 0.78, r3 * 0.34, 10, 18),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.45 })
        );
        sleeve.rotation.x = Math.PI / 2;
        sleeve.position.y = 0.44;
        postGrp.add(sleeve);
      }

      // Chrome acorn nut on top
      const cap = new THREE.Mesh(postCapGeo, chromeMat);
      cap.scale.setScalar(r3 * (isGuard ? 4.2 : 3.8));
      cap.position.y = shaftH;
      postGrp.add(cap);

      tableGroup.add(postGrp);
    });

    // -------------------------------------------------------------------------
    // F. REAL ELEVATED 3D ACRYLIC RAMP + DUAL-RAIL CHROME WIRE HABITRAIL
    // -------------------------------------------------------------------------
    const rampWorldPts = RAMP_WAYPOINTS.map((wp) => new THREE.Vector3(toX(wp[0]), wp[2], toZ(wp[1])));
    const rampCurve = new THREE.CatmullRomCurve3(rampWorldPts, false, "catmullrom", 0.35);

    // Sub-curve 1: Elevated Translucent Cyan/Teal Acrylic Ramp (t = 0.0 .. 0.52)
    const acrylicPts = [];
    for (let i = 0; i <= 32; i++) {
      acrylicPts.push(rampCurve.getPointAt((i / 32) * 0.52));
    }
    const acrylicCurve = new THREE.CatmullRomCurve3(acrylicPts);

    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: 0x18e0c8,
      emissive: 0x0a5e6d,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.46,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const acrylicRampMesh = new THREE.Mesh(
      buildAcrylicRampGeometry(acrylicCurve, 44, 0.72, 0.78),
      acrylicMat
    );
    acrylicRampMesh.renderOrder = 2;
    tableGroup.add(acrylicRampMesh);

    // Neon Glowing Edge Rails along both rims of the Acrylic Ramp
    const rampEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x7ef9ff,
      emissive: 0x18e0c8,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    [-0.72, 0.72].forEach((lat) => {
      const edgeCurve = buildOffsetCurve(rampCurve, 0.0, 0.52, 36, lat, 0.42);
      const edgeMesh = new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 44, 0.065, 8, false), rampEdgeMat);
      tableGroup.add(edgeMesh);
    });

    // Brushed Steel Ramp Entry Flap + Illuminated Arch Sign at Gate (t=0)
    const entryFlap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 0.85), brushedSteelMat);
    entryFlap.position.set(toX(548), 0.06, toZ(254));
    entryFlap.rotation.x = 0.12;
    tableGroup.add(entryFlap);

    const gateArchL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10), chromeMat);
    gateArchL.position.set(toX(532), 0.95, toZ(246));
    tableGroup.add(gateArchL);
    const gateArchR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10), chromeMat);
    gateArchR.position.set(toX(564), 0.95, toZ(246));
    tableGroup.add(gateArchR);

    const rampSignTex = makeCanvasTexture(256, 64, (g, w, h) => {
      g.fillStyle = "#100826";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#18e0c8";
      g.lineWidth = 6;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = "#ffd24c";
      g.font = "900 30px Impact, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("SKYLINE RAMP", w / 2, h / 2 + 2);
    });
    const rampSignMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.48, 0.12),
      new THREE.MeshStandardMaterial({
        map: rampSignTex,
        emissiveMap: rampSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    rampSignMesh.position.set(toX(548), 1.95, toZ(246));
    tableGroup.add(rampSignMesh);

    // Chasing LED Arrows embedded along the Acrylic Ramp!
    const rampLeds = [];
    for (let i = 0; i < 8; i++) {
      const u = 0.06 + i * 0.056;
      const pt = rampCurve.getPointAt(u);
      const tan = rampCurve.getTangentAt(u).normalize();
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x18e0c8,
        emissive: 0x18e0c8,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 3), ledMat);
      led.position.set(pt.x, pt.y - 0.32, pt.z);
      // Orient cone flat along ramp tangent
      const lookTarget = pt.clone().add(tan);
      led.lookAt(lookTarget.x, pt.y - 0.32 + tan.y, lookTarget.z);
      led.rotateX(Math.PI / 2);
      tableGroup.add(led);
      rampLeds.push({ mesh: led, mat: ledMat, u });
    }

    // Sub-curve 2: Gleaming 4-Wire Chrome Habitrail (t = 0.48 .. 1.00)
    const wireSpecs = [
      { lat: -0.25, yOff: -0.34, rad: 0.068 }, // Lower-left ball track rail
      { lat:  0.25, yOff: -0.34, rad: 0.068 }, // Lower-right ball track rail
      { lat: -0.49, yOff:  0.12, rad: 0.056 }, // Upper-left chrome guardrail
      { lat:  0.49, yOff:  0.12, rad: 0.056 }, // Upper-right chrome guardrail
    ];
    wireSpecs.forEach((ws) => {
      const wCurve = buildOffsetCurve(rampCurve, 0.48, 1.00, 48, ws.lat, ws.yOff);
      const wMesh = new THREE.Mesh(new THREE.TubeGeometry(wCurve, 64, ws.rad, 10, false), chromeMat);
      wMesh.castShadow = true;
      tableGroup.add(wMesh);
    });

    // Chrome U-Yoke Cross-Ribs binding the 4 habitrail wires together!
    const upVec = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= 10; i++) {
      const t = 0.50 + (i / 10) * 0.48;
      const p = rampCurve.getPointAt(t);
      const tan = rampCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();

      const yokePts = [
        p.clone().addScaledVector(right, -0.50).add(new THREE.Vector3(0,  0.12, 0)),
        p.clone().addScaledVector(right, -0.32).add(new THREE.Vector3(0, -0.36, 0)),
        p.clone().addScaledVector(right,  0.32).add(new THREE.Vector3(0, -0.36, 0)),
        p.clone().addScaledVector(right,  0.50).add(new THREE.Vector3(0,  0.12, 0)),
      ];
      const yokeCurve = new THREE.CatmullRomCurve3(yokePts);
      const yoke = new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 12, 0.045, 6, false), chromeMat);
      tableGroup.add(yoke);
    }

    // 3D Chrome Support Stanchions anchoring Acrylic Ramp & Habitrail down to the deck
    [0.14, 0.28, 0.44, 0.62, 0.78, 0.92].forEach((tSup) => {
      const p = rampCurve.getPointAt(tSup);
      const h = Math.max(0.4, p.y - 0.36);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, h, 10), chromeMat);
      post.position.set(p.x, h * 0.5, p.z);
      post.castShadow = true;
      tableGroup.add(post);

      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.08, 12), brushedSteelMat);
      flange.position.set(p.x, 0.04, p.z);
      tableGroup.add(flange);
    });

    // -------------------------------------------------------------------------
    // G. 3D GLOWING POP-BUMPER MUSHROOMS (REWIND, LATE FEE, $3.99)
    // -------------------------------------------------------------------------
    const bumperVisuals = bumpers.map((bmp) => {
      const grp = new THREE.Group();
      grp.position.set(toX(bmp.x), 0, toZ(bmp.y));
      const r3 = bmp.r * 0.049; // ~1.03 units
      const col = new THREE.Color(bmp.color);

      // Recessed glowing deck halo ring
      const haloMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.48,
      });
      const halo = new THREE.Mesh(new THREE.RingGeometry(r3 * 0.92, r3 * 1.24, 28), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.025;
      grp.add(halo);

      // Chrome trigger ring skirt (bounces on hit!)
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.94, r3 * 1.04, 0.22, 24), chromeMat);
      skirt.position.y = 0.24;
      skirt.castShadow = true;
      grp.add(skirt);

      // Lit translucent neon body column
      const bodyMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        transparent: true,
        opacity: 0.92,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.62, r3 * 0.78, 0.72, 20), bodyMat);
      body.position.y = 0.68;
      body.castShadow = true;
      grp.add(body);

      // Beveled domed mushroom cap with cleanly oriented horizontal painted label disc!
      const capTex = createBumperCapTexture(bmp.label, bmp.color, bmp.glow);
      const capMat = new THREE.MeshPhysicalMaterial({
        map: capTex,
        emissiveMap: capTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.55,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const capRim = new THREE.Mesh(
        new THREE.CylinderGeometry(r3 * 1.02, r3 * 0.94, 0.28, 28),
        bodyMat
      );
      capRim.position.y = 1.14;
      capRim.castShadow = true;
      grp.add(capRim);

      // Dedicated top label face rotated flat horizontally so text reads straight toward the player!
      const capTopDisc = new THREE.Mesh(new THREE.CircleGeometry(r3 * 1.01, 28), capMat);
      capTopDisc.rotation.x = -Math.PI / 2;
      capTopDisc.position.y = 1.29;
      grp.add(capTopDisc);

      // Chrome center cap screw (offset slightly to top rim so it doesn't cover label center!)
      const screw = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 8), chromeMat);
      screw.scale.set(1, 0.55, 1);
      screw.position.set(0, 1.31, -r3 * 0.52);
      grp.add(screw);

      // Real dynamic PointLight illuminating surrounding glossy deck on hit!
      const pLight = new THREE.PointLight(col, 0.75, 10.5, 1.5);
      pLight.position.set(0, 1.65, 0);
      grp.add(pLight);

      tableGroup.add(grp);
      return { grp, skirt, bodyMat, capMat, haloMat, pLight, baseColor: col };
    });

    // -------------------------------------------------------------------------
    // H. 3D MECHANICAL BAT FLIPPERS (Left & Right)
    // -------------------------------------------------------------------------
    const leftFlipVis = createFlipperAssembly(0xff3b6b);
    leftFlipVis.group.position.set(toX(FLIP_L_X), 0, toZ(FLIP_Y));
    tableGroup.add(leftFlipVis.group);

    const rightFlipVis = createFlipperAssembly(0xff5522);
    rightFlipVis.group.position.set(toX(FLIP_R_X), 0, toZ(FLIP_Y));
    tableGroup.add(rightFlipVis.group);

    // -------------------------------------------------------------------------
    // I. 3D RUBBER-BANDED SLINGSHOTS (Left & Right)
    // -------------------------------------------------------------------------
    function createSlingshot3D(verts, hexColor, label) {
      const grp = new THREE.Group();
      const col = new THREE.Color(hexColor);
      const v3 = verts.map(([px, py]) => new THREE.Vector3(toX(px), 0, toZ(py)));

      // Beveled triangular painted plastic topper hovering at y=0.92
      const shape = new THREE.Shape();
      shape.moveTo(v3[0].x, -v3[0].z);
      shape.lineTo(v3[1].x, -v3[1].z);
      shape.lineTo(v3[2].x, -v3[2].z);
      shape.closePath();

      const topGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.05,
        bevelSegments: 2,
      });
      topGeo.rotateX(-Math.PI / 2);
      // Normalize ExtrudeGeometry UVs cleanly into 0..1 so slingshot artwork maps crisp & centered!
      topGeo.computeBoundingBox();
      const bb = topGeo.boundingBox;
      const posAttr = topGeo.attributes.position;
      const uvAttr = topGeo.attributes.uv;
      const spanX = Math.max(0.01, bb.max.x - bb.min.x);
      const spanZ = Math.max(0.01, bb.max.z - bb.min.z);
      for (let i = 0; i < posAttr.count; i++) {
        uvAttr.setXY(
          i,
          (posAttr.getX(i) - bb.min.x) / spanX,
          1 - (posAttr.getZ(i) - bb.min.z) / spanZ
        );
      }
      uvAttr.needsUpdate = true;

      const topMat = new THREE.MeshPhysicalMaterial({
        map: createSlingPlasticTexture(hexColor, label),
        emissive: col,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        clearcoat: 0.9,
      });
      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.y = 0.88;
      topMesh.castShadow = true;
      grp.add(topMesh);

      // Stretched glowing 3D rubber band wrapping the 3 slingshot posts!
      const bandPts = [
        new THREE.Vector3(v3[0].x, 0.45, v3[0].z),
        new THREE.Vector3(v3[1].x, 0.45, v3[1].z),
        new THREE.Vector3(v3[2].x, 0.45, v3[2].z),
      ];
      const bandCurve = new THREE.CatmullRomCurve3(bandPts, true, "catmullrom", 0.05);
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      const bandMesh = new THREE.Mesh(new THREE.TubeGeometry(bandCurve, 28, 0.13, 8, true), bandMat);
      bandMesh.castShadow = true;
      grp.add(bandMesh);

      tableGroup.add(grp);
      return { grp, topMat, bandMat, bandMesh, baseColor: col };
    }

    const leftSlingVis = createSlingshot3D([[216, 302], [216, 358], [264, 386]], "#ff3b9a", "SLING");
    const rightSlingVis = createSlingshot3D([[512, 302], [512, 358], [464, 386]], "#18e0c8", "KICK");

    // -------------------------------------------------------------------------
    // J. 3D SINKING FOOD COURT DROP TARGETS (PRETZEL, SODA, PIZZA)
    // -------------------------------------------------------------------------
    const dropTargetVisuals = dropTargets.map((t) => {
      const x1 = toX(t.x1), z1 = toZ(t.y1);
      const x2 = toX(t.x2), z2 = toZ(t.y2);
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const angleY = -Math.atan2(z2 - z1, x2 - x1);

      // Dark recessed slot in the deck
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.16, 0.06, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x06040d, roughness: 0.9 })
      );
      slot.position.set(mx, 0.015, mz);
      slot.rotation.y = angleY;
      tableGroup.add(slot);

      // Sinking 3D target blade with vibrant label texture
      const tex = createDropTargetTexture(t.label, t.color);
      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        emissive: new THREE.Color(t.color),
        emissiveIntensity: 0.35,
        roughness: 0.2,
        clearcoat: 0.85,
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 0.16), mat);
      blade.position.set(mx, 0.52, mz);
      blade.rotation.y = angleY;
      blade.castShadow = true;
      tableGroup.add(blade);

      // Glowing status indicator LED right beside target on deck
      const ledMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(t.color),
        emissive: new THREE.Color(t.color),
        emissiveIntensity: 0.9,
      });
      const led = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 16), ledMat);
      led.position.set(mx + 0.72, 0.025, mz);
      tableGroup.add(led);

      return { blade, mat, ledMat, baseColor: new THREE.Color(t.color) };
    });

    // -------------------------------------------------------------------------
    // K. 3D CENTER COURT FOUNTAIN MULTIBALL SCOOP + ANIMATED WATER PARTICLES
    // -------------------------------------------------------------------------
    const fountainGrp = new THREE.Group();
    fountainGrp.position.set(toX(FOUNTAIN.x), 0, toZ(FOUNTAIN.y));
    tableGroup.add(fountainGrp);

    const fRad = FOUNTAIN.r * 0.052; // ~0.91
    const fountainRimMat = new THREE.MeshPhysicalMaterial({
      color: 0x18e0c8,
      emissive: 0x0b5263,
      emissiveIntensity: 0.5,
      roughness: 0.2,
      clearcoat: 0.9,
    });
    const outerBasin = new THREE.Mesh(new THREE.TorusGeometry(fRad, 0.18, 12, 28), fountainRimMat);
    outerBasin.rotation.x = Math.PI / 2;
    outerBasin.position.y = 0.22;
    outerBasin.castShadow = true;
    fountainGrp.add(outerBasin);

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38f9ff,
      emissive: 0x18e0c8,
      emissiveIntensity: 1.2,
      roughness: 0.08,
      transparent: true,
      opacity: 0.85,
    });
    const waterPool = new THREE.Mesh(new THREE.CircleGeometry(fRad * 0.9, 24), waterMat);
    waterPool.rotation.x = -Math.PI / 2;
    waterPool.position.y = 0.16;
    fountainGrp.add(waterPool);

    // Sculpted upper fountain tier (elevated slightly on rear rim so ball enters scoop cleanly!)
    const upperTier = new THREE.Mesh(new THREE.TorusGeometry(fRad * 0.45, 0.09, 10, 20), goldMetalMat);
    upperTier.rotation.x = Math.PI / 2;
    upperTier.position.set(0, 0.55, -0.35);
    fountainGrp.add(upperTier);

    // Fountain dynamic strobe PointLight
    const fountainLight = new THREE.PointLight(0x18e0c8, 1.35, 14, 1.4);
    fountainLight.position.set(0, 2.2, 0);
    fountainGrp.add(fountainLight);

    // Animated 3D glowing water fountain particles
    const waterDrops = [];
    const dropGeo = new THREE.SphereGeometry(0.085, 8, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x99ffff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      fountainGrp.add(m);
      waterDrops.push({
        mesh: m,
        phase: (i / 16) * Math.PI * 2,
        angle: (i / 16) * Math.PI * 2 * 3,
      });
    }

    // -------------------------------------------------------------------------
    // L. 3D LEFT ORBIT VHS SPINNER & COILED CHROME SPRING PLUNGER
    // -------------------------------------------------------------------------
    const spinnerGrp = new THREE.Group();
    spinnerGrp.position.set(toX(186), 0.92, toZ(134));
    tableGroup.add(spinnerGrp);

    // Wire axle posts
    [-0.55, 0.55].forEach((ox) => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.98, 8), chromeMat);
      st.position.set(ox, -0.45, 0);
      spinnerGrp.add(st);
    });
    const spinnerAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), chromeMat);
    spinnerAxle.rotation.z = Math.PI / 2;
    spinnerGrp.add(spinnerAxle);

    const spinnerBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.56, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 0.8,
        roughness: 0.25,
      })
    );
    spinnerGrp.add(spinnerBlade);

    // Real 3D Coiled Chrome Spring Plunger in Shooter Lane!
    const plungerGrp = new THREE.Group();
    tableGroup.add(plungerGrp);

    const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.4, 12), chromeMat);
    plungerRod.rotation.x = Math.PI / 2;
    plungerGrp.add(plungerRod);

    const plungerTipMat = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: 0xff3b9a,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });
    const plungerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.34, 16), plungerTipMat);
    plungerTip.rotation.x = Math.PI / 2;
    plungerTip.castShadow = true;
    plungerGrp.add(plungerTip);

    // Helical 3D Chrome Coil Spring (scales dynamically along Z when pulled!)
    const helixPts = [];
    const turns = 8;
    const hSteps = 80;
    for (let i = 0; i <= hSteps; i++) {
      const f = i / hSteps;
      const a = f * turns * Math.PI * 2;
      helixPts.push(new THREE.Vector3(Math.cos(a) * 0.26, Math.sin(a) * 0.26, f * 2.0));
    }
    const helixCurve = new THREE.CatmullRomCurve3(helixPts);
    const plungerSpring = new THREE.Mesh(new THREE.TubeGeometry(helixCurve, 72, 0.048, 8, false), chromeMat);
    plungerGrp.add(plungerSpring);

    // Protruding Chrome Shooter Pull-Knob outside bottom-right cabinet face
    const shooterKnob = new THREE.Group();
    const knobShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 12), chromeMat);
    knobShaft.rotation.x = Math.PI / 2;
    shooterKnob.add(knobShaft);
    const knobHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), chromeMat);
    knobHead.position.z = 1.15;
    shooterKnob.add(knobHead);
    shooterKnob.position.set(toX(PLUNGER_LANE_X), 0.72, DECK_Z_MAX + 1.6);
    tableGroup.add(shooterKnob);

    // -------------------------------------------------------------------------
    // M. RECESSED GLOWING PLAYFIELD LED INSERTS (M-A-L-L, MULTIBALL, SAVE, 2X/3X/5X)
    // -------------------------------------------------------------------------
    function makeDeckInsert(px, py, radius, label, bgHex, fgHex) {
      const tex = createInsertTexture(label, bgHex, fgHex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(bgHex),
        emissiveIntensity: 0.45,
        roughness: 0.12,
        transparent: true,
        opacity: 0.94,
      });
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(toX(px), 0.024, toZ(py));
      tableGroup.add(mesh);
      return { mesh, mat, baseColor: new THREE.Color(bgHex) };
    }

    const mallInserts = mallLanes.map((ml) => makeDeckInsert(ml.x, ml.y, 0.48, ml.letter, "#ffd24c", "#14091f"));
    const ballSaveInsert = makeDeckInsert(CENTER_X, 405, 0.56, "SAVE", "#4ef2b8", "#05191c");
    const multBadgeInsert = makeDeckInsert(CENTER_X, 376, 0.64, "2X", "#ffd24c", "#14091f");
    const multiballInsert = makeDeckInsert(CENTER_X, 165, 0.60, "LOCK", "#ff3b9a", "#ffffff");
    const jackpotInsert = makeDeckInsert(CENTER_X, 294, 0.54, "JACKPOT", "#18e0c8", "#051822");

    const laneInserts = {
      lOut: makeDeckInsert(172, 344, 0.42, "KICK", "#18e0c8", "#04141c"),
      lIn:  makeDeckInsert(201, 344, 0.34, "IN",   "#4ef2b8", "#06191a"),
      rIn:  makeDeckInsert(527, 344, 0.34, "IN",   "#4ef2b8", "#06191a"),
      rOut: makeDeckInsert(556, 344, 0.34, "OUT",  "#ff4d6d", "#ffffff"),
    };

    // 3D Left Outlane KICKBACK Solenoid Plunger + Red/Cyan Status Beacon!
    const kickbackGroup = new THREE.Group();
    const kbX = toX(172);
    const kbRestZ = toZ(392);
    kickbackGroup.position.set(kbX, 0, kbRestZ);
    tableGroup.add(kickbackGroup);

    // Brushed steel housing collar on the deck at bottom of left outlane
    const kbCollar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.52), brushedSteelMat);
    kbCollar.position.set(0, 0.22, 0.45);
    kbCollar.castShadow = true;
    kickbackGroup.add(kbCollar);

    // Moving 3D solenoid plunger shaft + glowing red/cyan rubber kicker tip
    const kbPlungerGrp = new THREE.Group();
    kickbackGroup.add(kbPlungerGrp);

    const kbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.35, 12), chromeMat);
    kbShaft.rotation.x = Math.PI / 2;
    kbShaft.position.set(0, 0.38, 0.32);
    kbPlungerGrp.add(kbShaft);

    const kbTipMat = new THREE.MeshStandardMaterial({
      color: 0xff3b6b,
      emissive: 0x18e0c8,
      emissiveIntensity: 1.4,
      roughness: 0.32,
    });
    const kbTip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.26, 16), kbTipMat);
    kbTip.rotation.x = Math.PI / 2;
    kbTip.position.set(0, 0.38, -0.34);
    kbTip.castShadow = true;
    kbPlungerGrp.add(kbTip);

    // Mini coil spring around the kickback shaft
    const kbSpringPts = [];
    for (let i = 0; i <= 36; i++) {
      const f = i / 36;
      const a = f * 5 * Math.PI * 2;
      kbSpringPts.push(new THREE.Vector3(Math.cos(a) * 0.16, 0.38 + Math.sin(a) * 0.16, -0.18 + f * 0.72));
    }
    const kbSpring = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kbSpringPts), 32, 0.032, 6, false),
      chromeMat
    );
    kbPlungerGrp.add(kbSpring);

    // Dedicated glowing red/cyan PointLight over the Left Outlane KICKBACK insert!
    const kickbackLight = new THREE.PointLight(0x18e0c8, 1.2, 7.5, 1.6);
    kickbackLight.position.set(kbX, 1.25, toZ(356));
    tableGroup.add(kickbackLight);

    // -------------------------------------------------------------------------
    // N. 3D CHROME STEEL PINBALLS + 3D SPARK PARTICLE POOL + SHOCKWAVE RINGS
    // -------------------------------------------------------------------------
    const ballGeo = new THREE.SphereGeometry(BALL_R_3D, 32, 24);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.97,
      roughness: 0.05,
      envMapIntensity: 2.0,
    });
    const ballPool = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(ballGeo, ballMat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.visible = false;
      tableGroup.add(m);

      // Subtle glowing aura trail ring under active ball on ramp / multiball
      const trailHalo = new THREE.Mesh(
        new THREE.SphereGeometry(BALL_R_3D * 0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: 0.32 })
      );
      trailHalo.visible = false;
      tableGroup.add(trailHalo);

      ballPool.push({ mesh: m, trailHalo });
    }

    // 3D Spark Particle Pool (up to 90 bright glowing sparks flying off hard impacts!)
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sparkPool = [];
    for (let i = 0; i < 90; i++) {
      const sm = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.95 })
      );
      sm.visible = false;
      tableGroup.add(sm);
      sparkPool.push(sm);
    }

    // 3D Shockwave Ring Pool
    const waveGeo = new THREE.RingGeometry(0.84, 1.0, 28);
    const wavePool = [];
    for (let i = 0; i < 12; i++) {
      const wm = new THREE.Mesh(
        waveGeo,
        new THREE.MeshBasicMaterial({ color: 0x18e0c8, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      );
      wm.rotation.x = -Math.PI / 2;
      wm.visible = false;
      tableGroup.add(wm);
      wavePool.push(wm);
    }

    // Helper: Redraw Live 3D Amber Plasma DMD CanvasTexture
    let lastDmdStamp = -1;
    function updateDMDTexture() {
      // Refresh at ~24Hz to stay razor crisp with tiny CPU footprint
      const stamp = Math.floor(gameTime * 24);
      if (stamp === lastDmdStamp) return;
      lastDmdStamp = stamp;

      const g = dmdCtx;
      const w = dmdCanvas.width;
      const h = dmdCanvas.height;

      // Deep dark amber-black plasma glass
      g.fillStyle = "#0e0501";
      g.fillRect(0, 0, w, h);

      // Authentic dot-matrix plasma grid
      g.fillStyle = "rgba(255, 130, 25, 0.08)";
      for (let gx = 4; gx < w; gx += 8) {
        for (let gy = 4; gy < h; gy += 8) {
          g.fillRect(gx, gy, 4, 4);
        }
      }

      // Top telemetry row: SCORE | BALL | MULT
      const curBall = Math.min(3, Math.max(1, 4 - lastLivesSnap));
      g.fillStyle = "#ff9f1c";
      g.font = "bold 22px Consolas, monospace";
      g.textAlign = "left";
      g.fillText(`SCORE ${String(lastScoreSnap).padStart(7, "0")}`, 18, 28);
      g.textAlign = "right";
      g.fillStyle = multiplier > 1 ? "#4ef2b8" : "#ffd24c";
      g.fillText(`BALL ${curBall}/3  ${multiplier}X`, w - 18, 28);

      // Divider dots
      g.fillStyle = "rgba(255, 159, 28, 0.35)";
      g.fillRect(14, 38, w - 28, 2);

      // Main glowing callout
      const pulse = 0.88 + 0.12 * Math.sin(gameTime * 11);
      g.save();
      g.globalAlpha = pulse;
      g.textAlign = "center";
      g.shadowColor = dmdColor;
      g.shadowBlur = 12;
      g.fillStyle = dmdColor;
      g.font = "900 34px Consolas, monospace";
      g.fillText(dmdText.slice(0, 24), w / 2, 78);

      g.shadowBlur = 6;
      g.fillStyle = "#ffdfb3";
      g.font = "bold 20px Consolas, monospace";
      g.fillText(dmdSub.slice(0, 36), w / 2, 112);
      g.restore();

      dmdTex.needsUpdate = true;
    }

    // Main 3D Frame Sync & Render
    function render3D(running) {
      // 1) Smooth Camera Lerp between Classic 3D / Action Low / Overhead
      const targetPreset = CAMERA_PRESETS[cameraModeIdx];
      const lerpAmt = 0.11;
      camCurPos.x += (targetPreset.pos[0] - camCurPos.x) * lerpAmt;
      camCurPos.y += (targetPreset.pos[1] - camCurPos.y) * lerpAmt;
      camCurPos.z += (targetPreset.pos[2] - camCurPos.z) * lerpAmt;
      camCurLook.x += (targetPreset.look[0] - camCurLook.x) * lerpAmt;
      camCurLook.y += (targetPreset.look[1] - camCurLook.y) * lerpAmt;
      camCurLook.z += (targetPreset.look[2] - camCurLook.z) * lerpAmt;
      camCurFov += (targetPreset.fov - camCurFov) * lerpAmt;

      if (Math.abs(camera.fov - camCurFov) > 0.05) {
        camera.fov = camCurFov;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(camCurPos);
      camera.lookAt(camCurLook);

      // Table nudge / tilt shake
      if (tableShakeTimer > 0) {
        const s = tableShakeTimer / 0.20;
        tableGroup.position.set(tableShakeX * 0.05 * s, 0, tableShakeY * 0.05 * s);
      } else {
        tableGroup.position.set(0, 0, 0);
      }

      // 2) Sync Cabinet Side LED Strips & Multiball / Tilt Mood Lighting
      const isMb = balls.length > 1 || multiballFlash > 0;
      if (tilted) {
        leftLedMat.color.setHex(0xff1e42);
        leftLedMat.emissive.setHex(0xff1e42);
        leftLedMat.emissiveIntensity = 1.6 + Math.sin(gameTime * 16) * 0.8;
        rightLedMat.color.setHex(0xff1e42);
        rightLedMat.emissive.setHex(0xff1e42);
        rightLedMat.emissiveIntensity = leftLedMat.emissiveIntensity;
        mainDir.intensity = 0.72;
      } else if (isMb) {
        const strobe = Math.sin(gameTime * 18) > 0;
        leftLedMat.color.setHex(strobe ? 0xffd24c : 0xff3b9a);
        leftLedMat.emissive.setHex(strobe ? 0xffd24c : 0xff3b9a);
        leftLedMat.emissiveIntensity = 3.2;
        rightLedMat.color.setHex(strobe ? 0x18e0c8 : 0xffd24c);
        rightLedMat.emissive.setHex(strobe ? 0x18e0c8 : 0xffd24c);
        rightLedMat.emissiveIntensity = 3.2;
        mainDir.intensity = 1.65;
      } else {
        leftLedMat.color.setHex(0xff3b9a);
        leftLedMat.emissive.setHex(0xff3b9a);
        leftLedMat.emissiveIntensity = 2.0 + Math.sin(gameTime * 3.5) * 0.3;
        rightLedMat.color.setHex(0x18e0c8);
        rightLedMat.emissive.setHex(0x18e0c8);
        rightLedMat.emissiveIntensity = 2.0 + Math.cos(gameTime * 3.5) * 0.3;
        mainDir.intensity = 1.55;
      }

      // 3) Sync 3D Chrome Balls & Ramp Travelling Light
      let activeRampBall = null;
      for (let i = 0; i < ballPool.length; i++) {
        const slot = ballPool[i];
        if (i < balls.length) {
          const b = balls[i];
          const wx = toX(b.x);
          const wz = toZ(b.y);
          const wy = BALL_R_3D + (b.zElev || 0);
          slot.mesh.position.set(wx, wy, wz);
          slot.mesh.visible = true;

          // Subtle motion glow trailing slightly behind high-speed or ramp balls
          if (b.trail.length > 2) {
            const tp = b.trail[Math.max(0, b.trail.length - 3)];
            slot.trailHalo.position.set(toX(tp.x), BALL_R_3D + (tp.zElev || 0), toZ(tp.y));
            slot.trailHalo.material.color.setHex(b.onRamp ? 0x18e0c8 : (balls.length > 1 ? 0xff3b9a : 0x7ef9ff));
            slot.trailHalo.visible = true;
          } else {
            slot.trailHalo.visible = false;
          }

          if (b.onRamp) activeRampBall = { wx, wy, wz, t: b.rampT };
        } else {
          slot.mesh.visible = false;
          slot.trailHalo.visible = false;
        }
      }

      if (activeRampBall) {
        rampTravelLight.position.set(activeRampBall.wx, activeRampBall.wy + 0.9, activeRampBall.wz);
        rampTravelLight.intensity = 4.2;
      } else if (rampChaseTimer > 0) {
        rampTravelLight.intensity = rampChaseTimer * 1.4;
      } else {
        rampTravelLight.intensity = 0;
      }

      // Chasing Acrylic Ramp LEDs
      const chaseIdx = Math.floor(gameTime * (rampChaseTimer > 0 ? 18 : 6)) % rampLeds.length;
      rampLeds.forEach((led, idx) => {
        const hot = rampChaseTimer > 0 || idx === chaseIdx;
        led.mat.emissiveIntensity = tilted ? 0.1 : (hot ? (rampChaseTimer > 0 ? 3.2 : 2.1) : 0.35);
        led.mat.color.setHex(rampChaseTimer > 0 && idx === chaseIdx ? 0xffd24c : 0x18e0c8);
        led.mat.emissive.setHex(rampChaseTimer > 0 && idx === chaseIdx ? 0xffd24c : 0x18e0c8);
      });
      acrylicMat.emissiveIntensity = rampChaseTimer > 0 ? 1.15 : 0.45;
      rampEdgeMat.emissiveIntensity = rampChaseTimer > 0 ? 3.0 : 1.5;

      // 4) Sync 3D Mechanical Bat Flippers (exact 1:1 physics angle!)
      function syncFlipperMesh(vis, flipAngle) {
        const dx3 = Math.cos(flipAngle) * FLIP_LEN * SX;
        const dz3 = Math.sin(flipAngle) * FLIP_LEN * SZ;
        const angle3D = -Math.atan2(dz3, dx3);
        const len3D = Math.hypot(dx3, dz3);
        vis.group.rotation.y = angle3D;
        vis.group.scale.x = len3D / vis.baseLen;
        vis.batMat.color.setHex(tilted ? 0x64748b : 0xf8fafc);
      }
      syncFlipperMesh(leftFlipVis, leftFlip.angle);
      syncFlipperMesh(rightFlipVis, rightFlip.angle);

      // 5) Sync 3D Pop Bumpers (physical bounce + real PointLight flash!)
      bumpers.forEach((bmp, i) => {
        const v = bumperVisuals[i];
        const hitNorm = bmp.hit / 0.26; // 0..1
        const s = 1 + hitNorm * 0.16;
        v.grp.scale.set(s, 1 + hitNorm * 0.12, s);
        v.skirt.position.y = 0.24 - hitNorm * 0.10;
        v.bodyMat.emissiveIntensity = tilted ? 0.15 : (1.1 + hitNorm * 3.8);
        v.capMat.emissiveIntensity = tilted ? 0.1 : (0.45 + hitNorm * 1.4);
        v.haloMat.opacity = tilted ? 0.08 : (0.35 + hitNorm * 0.65);
        v.pLight.intensity = tilted ? 0.1 : (0.75 + hitNorm * 6.2);
      });

      // 6) Sync 3D Slingshots
      const lS = leftSlingFlash / 0.24;
      leftSlingVis.bandMat.emissiveIntensity = 0.5 + lS * 3.5;
      leftSlingVis.topMat.emissiveIntensity = 0.28 + lS * 1.6;
      leftSlingVis.bandMesh.scale.set(1 + lS * 0.05, 1, 1 + lS * 0.05);
      leftSlingLight.intensity = 0.35 + lS * 4.5;

      const rS = rightSlingFlash / 0.24;
      rightSlingVis.bandMat.emissiveIntensity = 0.5 + rS * 3.5;
      rightSlingVis.topMat.emissiveIntensity = 0.28 + rS * 1.6;
      rightSlingVis.bandMesh.scale.set(1 + rS * 0.05, 1, 1 + rS * 0.05);
      rightSlingLight.intensity = 0.35 + rS * 4.5;

      // 7) Sync 3D Sinking Food Court Drop Targets
      dropTargets.forEach((t, i) => {
        const dv = dropTargetVisuals[i];
        dv.blade.position.y = 0.52 - t.sink * 0.98;
        dv.mat.emissiveIntensity = t.flash > 0 ? 2.4 : (t.down ? 0.1 : 0.45);
        dv.ledMat.color.setHex(t.down ? 0x4ef2b8 : parseInt(t.color.slice(1), 16));
        dv.ledMat.emissive.setHex(t.down ? 0x4ef2b8 : parseInt(t.color.slice(1), 16));
        dv.ledMat.emissiveIntensity = t.down ? 2.2 : 0.65;
      });

      // 8) Sync 3D Center Court Fountain + Animated Water Particles
      const fPulse = multiballLit ? (0.5 + 0.5 * Math.sin(gameTime * 14)) : fountainGlow;
      fountainLight.color.setHex(multiballLit && Math.sin(gameTime * 12) > 0 ? 0xff3b9a : 0x18e0c8);
      fountainLight.intensity = tilted ? 0.2 : (1.2 + fPulse * 4.8);
      waterMat.emissiveIntensity = tilted ? 0.2 : (1.1 + fPulse * 2.2);
      fountainRimMat.emissive.setHex(multiballLit ? 0xff3b9a : 0x0b5263);
      fountainRimMat.emissiveIntensity = multiballLit ? 1.8 : 0.55;

      waterDrops.forEach((wd) => {
        const cycle = ((gameTime * 1.65 + wd.phase) % 1);
        const h = Math.sin(cycle * Math.PI) * (multiballLit ? 1.85 : 1.15);
        const r = cycle * fRad * 0.78;
        wd.mesh.position.set(Math.cos(wd.angle) * r, 0.22 + h, -0.25 + Math.sin(wd.angle) * r);
        wd.mesh.scale.setScalar(1.0 - cycle * 0.45);
      });

      // 9) Sync VHS Spinner & Coiled Chrome Spring Plunger
      spinnerBlade.rotation.x = spinnerAngle;
      gateWireMat.emissiveIntensity = 0.6 + oneWayGateFlash * 4.5;

      const plateZ = toZ(PLUNGER_REST_Y + plungerPull * PLUNGER_MAX_PULL);
      const laneX = toX(PLUNGER_LANE_X);
      const bottomZ = toZ(468);
      const springLen = Math.max(0.28, bottomZ - plateZ);

      plungerTip.position.set(laneX, BALL_R_3D, plateZ + 0.16);
      plungerRod.position.set(laneX, BALL_R_3D, plateZ + 1.25);
      plungerSpring.position.set(laneX, BALL_R_3D, plateZ + 0.24);
      plungerSpring.scale.set(1, 1, springLen / 2.0);
      plungerTipMat.emissiveIntensity = 0.25 + plungerPull * 2.2;
      shooterKnob.position.z = DECK_Z_MAX + 1.45 + plungerPull * 1.4;

      // 10) Sync Recessed Playfield LED Inserts
      mallLanes.forEach((ml, i) => {
        const ins = mallInserts[i];
        const lit = !tilted && (ml.lit || ml.flash > 0);
        ins.mat.emissiveIntensity = lit ? 2.4 : 0.2;
      });
      const saveLit = ballSaveTimer > 0 && !tilted && (ballSaveTimer > 2.5 || Math.sin(gameTime * 20) > 0);
      ballSaveInsert.mat.emissiveIntensity = saveLit ? 2.8 : 0.15;
      multBadgeInsert.mat.emissiveIntensity = !tilted && multiplier > 1 ? 2.2 : 0.22;
      multiballInsert.mat.emissiveIntensity = !tilted && multiballLit && Math.sin(gameTime * 14) > 0 ? 3.0 : 0.25;
      jackpotInsert.mat.emissiveIntensity = !tilted && balls.length > 1 ? (1.4 + Math.sin(gameTime * 16) * 1.2) : 0.3;

      // Sync Left Outlane KICKBACK LED Insert (glowing red/cyan alternating pulse when LIT!) & 3D Solenoid Plunger!
      if (kickbackFireAnim > 0) {
        const kickPct = Math.sin((kickbackFireAnim / 0.45) * Math.PI);
        kbPlungerGrp.position.z = -kickPct * 1.45;
        laneInserts.lOut.mat.emissive.setHex(0xffffff);
        laneInserts.lOut.mat.emissiveIntensity = 3.8;
        kbTipMat.emissive.setHex(0x18e0c8);
        kbTipMat.emissiveIntensity = 3.5;
        kickbackLight.color.setHex(0x18e0c8);
        kickbackLight.intensity = 4.6;
      } else if (kickbackLit && !tilted) {
        kbPlungerGrp.position.z = 0;
        const kbAlt = Math.sin(gameTime * 6.5) > 0;
        const kbCol = kbAlt ? 0x18e0c8 : 0xff3b6b;
        laneInserts.lOut.mat.emissive.setHex(kbCol);
        laneInserts.lOut.mat.emissiveIntensity = 2.0 + Math.abs(Math.sin(gameTime * 6.5)) * 1.1;
        kbTipMat.emissive.setHex(kbCol);
        kbTipMat.emissiveIntensity = 1.4;
        kickbackLight.color.setHex(kbCol);
        kickbackLight.intensity = 1.45;
      } else {
        kbPlungerGrp.position.z = 0;
        laneInserts.lOut.mat.emissive.setHex(0xff4d6d);
        laneInserts.lOut.mat.emissiveIntensity = leftOutlaneFlash > 0 ? 2.6 : 0.16;
        kbTipMat.emissive.setHex(0x334155);
        kbTipMat.emissiveIntensity = 0.15;
        kickbackLight.intensity = leftOutlaneFlash > 0 ? 1.8 : 0.0;
      }

      // Sync Protective Rubberized Outlane Guard Post impact flashes
      if (guardPostVisuals.left) {
        guardPostVisuals.left.mat.emissiveIntensity = tilted ? 0.15 : (0.65 + (leftGuardFlash / 0.28) * 3.0);
      }
      if (guardPostVisuals.right) {
        guardPostVisuals.right.mat.emissiveIntensity = tilted ? 0.15 : (0.65 + (rightGuardFlash / 0.28) * 3.0);
      }

      laneInserts.lIn.mat.emissiveIntensity = leftInlaneFlash > 0 ? 2.6 : 0.2;
      laneInserts.rIn.mat.emissiveIntensity = rightInlaneFlash > 0 ? 2.6 : 0.2;
      laneInserts.rOut.mat.emissiveIntensity = rightOutlaneFlash > 0 ? 2.6 : 0.2;

      // 11) Sync 3D Spark Particles & Shockwaves
      for (let i = 0; i < sparkPool.length; i++) {
        const sm = sparkPool[i];
        if (i < localParticles.length) {
          const p = localParticles[i];
          sm.position.set(toX(p.x), p.zElev, toZ(p.y));
          sm.material.color.set(p.color);
          sm.material.opacity = Math.max(0, p.life / p.maxLife);
          sm.scale.setScalar(0.6 + (p.life / p.maxLife) * 0.9);
          sm.visible = true;
        } else {
          sm.visible = false;
        }
      }

      for (let i = 0; i < wavePool.length; i++) {
        const wm = wavePool[i];
        if (i < shockwaves.length) {
          const sw = shockwaves[i];
          wm.position.set(toX(sw.x), 0.06, toZ(sw.y));
          const rad3 = sw.r * SX;
          wm.scale.set(rad3, rad3, 1);
          wm.material.color.set(sw.color);
          wm.material.opacity = Math.max(0, (sw.life / sw.maxLife) * 0.85);
          wm.visible = true;
        } else {
          wm.visible = false;
        }
      }

      // 12) Update Live 3D Amber DMD
      updateDMDTexture();

      // 13) Render WebGL Frame!
      renderer.render(scene, camera);
    }

    function resize(w, h) {
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function projectToScreen(px, py, zElev, viewW, viewH) {
      const v = new THREE.Vector3(toX(px), (zElev || 0.6), toZ(py));
      v.project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * viewW,
        y: (-v.y * 0.5 + 0.5) * viewH,
        visible: v.z < 1,
      };
    }

    return {
      renderer,
      scene,
      camera,
      rampCurve,
      render3D,
      resize,
      projectToScreen,
    };
  }

  // Mount directly to a dedicated full-DPI WebGL 3D <canvas> (used by preview-pinball.html)
  function mount3D(glCanvas, opts) {
    const w = (opts && opts.width) || glCanvas.width || 960;
    const h = (opts && opts.height) || glCanvas.height || 700;
    threeCtx = initThreeScene(glCanvas, w, h);
    return Boolean(threeCtx);
  }

  function resize3D(w, h) {
    if (threeCtx && threeCtx.resize) threeCtx.resize(w, h);
  }

  function render3D(running) {
    if (threeCtx && threeCtx.render3D) threeCtx.render3D(running);
  }

  function projectToScreen(px, py, zElev, viewW, viewH) {
    if (threeCtx && threeCtx.projectToScreen) {
      return threeCtx.projectToScreen(px, py, zElev, viewW, viewH);
    }
    return { x: (px / BASE_W) * viewW, y: (py / BASE_H) * viewH, visible: true };
  }

  // Fallback / arcade-shell 2D draw() compatibility: lazily boots an offscreen WebGL canvas and blits it!
  let offscreenGLCanvas = null;
  function draw(ctx, api, running) {
    const W = (api && api.W) || BASE_W;
    const H = (api && api.H) || BASE_H;

    if (!threeCtx && typeof window.THREE !== "undefined") {
      offscreenGLCanvas = document.createElement("canvas");
      offscreenGLCanvas.width = W;
      offscreenGLCanvas.height = H;
      threeCtx = initThreeScene(offscreenGLCanvas, W, H);
    }

    if (threeCtx) {
      threeCtx.render3D(running);
      if (ctx && offscreenGLCanvas) {
        ctx.drawImage(offscreenGLCanvas, 0, 0, W, H);
      }
      return;
    }

    // Ultra-safe text fallback if Three.js failed to load
    if (ctx) {
      ctx.fillStyle = "#080618";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 18px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("SUNRISE PLAZA PINBALL '94 — LOADING 3D ENGINE...", W / 2, H / 2);
    }
  }

  // ---------------------------------------------------------------------------
  // 9. CAMERA CONTROLS & INPUT HANDLERS (Desktop Keyboard + Simultaneous Multi-Touch)
  // ---------------------------------------------------------------------------
  function cycleCamera() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_PRESETS.length;
    const label = CAMERA_PRESETS[cameraModeIdx].label;
    setDMD(`CAM: ${label}`, "PRESS C TO SWITCH VIEW", "#18e0c8", 1.5);
    return CAMERA_PRESETS[cameraModeIdx];
  }

  function setCameraMode(idx) {
    if (typeof idx === "number" && idx >= 0 && idx < CAMERA_PRESETS.length) {
      cameraModeIdx = idx;
    }
    return CAMERA_PRESETS[cameraModeIdx];
  }

  function getCameraMode() {
    return CAMERA_PRESETS[cameraModeIdx];
  }

  function normalizeKey(key, code) {
    if (code === "ShiftLeft" || key === "ShiftLeft") return "ShiftLeft";
    if (code === "ShiftRight" || key === "ShiftRight") return "ShiftRight";
    return key;
  }

  function onKeyDown(key, api, code) {
    ensureAudio();
    const k = normalizeKey(key, code);
    const alreadyHeld = heldKeys.has(k);
    heldKeys.add(k);

    if (!alreadyHeld && (k === "ArrowUp" || k === "w" || k === "W")) {
      triggerNudge(api);
    }
    if (!alreadyHeld && (k === "c" || k === "C")) {
      cycleCamera();
      if (api && typeof api.onCameraChange === "function") {
        api.onCameraChange(CAMERA_PRESETS[cameraModeIdx]);
      }
    }
  }

  function onKeyUp(key, api, code) {
    const k = normalizeKey(key, code);
    heldKeys.delete(k);
    if (key === "Shift") {
      heldKeys.delete("ShiftLeft");
      heldKeys.delete("ShiftRight");
    }
  }

  function onPointerDown(x, y, api, pointerId) {
    ensureAudio();
    const pid = pointerId !== undefined ? pointerId : "mouse";
    const W = (api && api.W) || BASE_W;
    const H = (api && api.H) || BASE_H;
    const normX = x / Math.max(1, W);
    const normY = y / Math.max(1, H);

    // Bottom-right corner taps pull plunger when a ball is waiting in the shooter lane
    if (normX >= 0.72 && normY >= 0.54 && hasBallInPlunger()) {
      activePointers.set(pid, { role: "plunger", startY: normY });
      return;
    }

    const role = normX < 0.5 ? "left" : "right";
    activePointers.set(pid, { role, startY: normY });
  }

  function onPointerUp(x, y, api, pointerId) {
    const pid = pointerId !== undefined ? pointerId : "mouse";
    const info = activePointers.get(pid);
    activePointers.delete(pid);
    if (info && info.role === "plunger") {
      plungerHeld = false;
      releasePlunger(api);
    }
  }

  function setMuted(m) {
    localMuted = Boolean(m);
    if (audioBus && audioBus.masterGain && audioCtx) {
      audioBus.masterGain.gain.setTargetAtTime(localMuted ? 0 : 0.92, audioCtx.currentTime, 0.02);
    }
  }

  function setMusicEnabled(enabled) {
    musicEnabled = Boolean(enabled);
    if (musicEnabled) ensureAudio();
    if (audioBus && audioBus.musicBus && audioCtx) {
      audioBus.musicBus.gain.setTargetAtTime(musicEnabled ? 0.24 : 0, audioCtx.currentTime, 0.03);
    }
    return musicEnabled;
  }

  function isMusicEnabled() {
    return musicEnabled;
  }

  function cleanup() {
    heldKeys.clear();
    activePointers.clear();
    plungerHeld = false;
    plungerPull = 0;
    if (audioBus && audioBus.musicBus && audioCtx) {
      try {
        audioBus.musicBus.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
      } catch (_) {}
    }
  }

  function getState() {
    return {
      multiplier,
      ballNumber,
      activeBalls: balls.length,
      multiballLit,
      kickbackLit,
      musicEnabled,
      tilted,
      ballSaveTimer,
      plungerPull,
      cameraMode: CAMERA_PRESETS[cameraModeIdx],
      ballsOnRamp: balls.filter((b) => b.onRamp).length,
      stats: Object.assign({}, stats),
    };
  }

  // Test / verification helpers (do not affect normal gameplay)
  function _debugTriggerRamp(api) {
    let b = balls.find((x) => !x.inPlunger);
    if (!b) {
      b = balls[0] || spawnPlungerBall(false);
      b.inPlunger = false;
    }
    b.x = 548;
    b.y = 248;
    b.vx = 0;
    b.vy = -520;
    b.onRamp = false;
    b.rampCooldown = 0;
    update(0.016, api);
  }

  function _debugTriggerMultiball(api) {
    multiballLit = true;
    let b = balls[0] || spawnPlungerBall(false);
    b.inPlunger = false;
    b.x = FOUNTAIN.x;
    b.y = FOUNTAIN.y;
    b.fountainCooldown = 0;
    update(0.016, api);
  }

  function _debugTriggerKickback(api) {
    kickbackLit = true;
    kickbackCooldown = 0;
    let b = balls[0] || spawnPlungerBall(false);
    b.inPlunger = false;
    b.onRamp = false;
    b.capturedTimer = 0;
    b.x = 172;
    b.y = 354;
    b.vx = 0;
    b.vy = 180;
    update(0.016, api);
    return {
      kickbackLit,
      kickbackFireAnim,
      ballPos: { x: b.x, y: b.y, vx: b.vx, vy: b.vy },
      dmdText,
    };
  }

  function _debugTestAudio(api) {
    ensureAudio();
    const calls = [
      ["flipperUp", () => pinSfx.flipperUp(api)],
      ["flipperDown", () => pinSfx.flipperDown(api)],
      ["bumper0", () => pinSfx.bumper(api, 0)],
      ["bumper1", () => pinSfx.bumper(api, 1)],
      ["bumper2", () => pinSfx.bumper(api, 2)],
      ["slingshot", () => pinSfx.slingshot(api)],
      ["postBounce", () => pinSfx.postBounce(api, 220)],
      ["dropTarget", () => pinSfx.dropTarget(api, 1)],
      ["targetsCleared", () => pinSfx.targetsCleared(api)],
      ["rampEnter", () => pinSfx.rampEnter(api, 2)],
      ["habitrailRoll", () => pinSfx.habitrailRoll(api, 0.5)],
      ["habitrailDrop", () => pinSfx.habitrailDrop(api)],
      ["plungerTick", () => pinSfx.plungerTick(api, 0.6)],
      ["plungerLaunch", () => pinSfx.plungerLaunch(api, 0.85)],
      ["kickback", () => pinSfx.kickback(api)],
      ["ballSave", () => pinSfx.ballSave(api)],
      ["multiball", () => pinSfx.multiball(api)],
      ["rollover", () => pinSfx.rollover(api, 0)],
      ["multUp", () => pinSfx.multUp(api)],
      ["orbit", () => pinSfx.orbit(api, 1)],
      ["fountainCapture", () => pinSfx.fountainCapture(api)],
      ["nudge", () => pinSfx.nudge(api)],
      ["tilt", () => pinSfx.tilt(api)],
      ["drain", () => pinSfx.drain(api)],
      ["gate", () => pinSfx.gate(api)],
    ];
    const results = [];
    calls.forEach(([name, fn]) => {
      fn();
      results.push(name);
    });
    return {
      called: results,
      hasAudioCtx: Boolean(audioCtx),
      hasMasteringBus: Boolean(audioBus && audioBus.compressor && audioBus.shaper && audioBus.cabinetRes && audioBus.noise),
      cachedNoiseKeys: audioBus && audioBus.noise ? Object.keys(audioBus.noise) : [],
    };
  }

  function _debugGetOutlaneMeta() {
    const guards = staticPosts.filter((p) => p.tag === "outlane_guard").map((p) => ({
      x: p.x,
      y: p.y,
      r: p.r,
      worldX: toX(p.x),
      worldZ: toZ(p.y),
    }));
    const dividers = staticPosts.filter((p) => p.tag === "lane_post").map((p) => ({
      x: p.x,
      y: p.y,
      r: p.r,
      worldX: toX(p.x),
      worldZ: toZ(p.y),
    }));
    return {
      guards,
      dividers,
      kickbackLit,
      ball: balls[0] ? { x: balls[0].x, y: balls[0].y, vx: balls[0].vx, vy: balls[0].vy } : null,
    };
  }

  return {
    hint: "Flippers: ←/A/Z/L-Shift & →/D///R-Shift | Plunger: Space/↓ | Nudge: ↑/W | Camera: C | Touch: L/R Halves",
    init(api) {
      resetTable(api);
    },
    mount3D,
    resize3D,
    render3D,
    projectToScreen,
    cycleCamera,
    setCameraMode,
    getCameraMode,
    update,
    draw,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerUp,
    setMuted,
    setMusicEnabled,
    isMusicEnabled,
    cleanup,
    getState,
    _debugTriggerRamp,
    _debugTriggerMultiball,
    _debugTriggerKickback,
    _debugTestAudio,
    _debugGetOutlaneMeta,
  };
})();
