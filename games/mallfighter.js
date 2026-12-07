// CABINET #12: MALL FIGHTER II: LATE FEE EDITION (CAPCOM SF2 16-BIT PIXEL ART EDITION)
// Sunrise Plaza Mall Center Court - Authentic 1991 Capcom Street Fighter II CPS-1 Arcade Fighter
// Playable Hero: TIMBER (Video Store Clerk) with Signature FLANNEL WHIP! vs 4 1994 Mall Challengers
// Registers on window.LAZY_GAMES.mallfighter following the exact arcade-shell.js cartridge contract.

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.mallfighter = (function () {
  "use strict";

  const STAGE_W = 960;
  const GROUND_OFFSET = 54;
  const GRAVITY = 1580;
  const ROUND_SECONDS = 99;
  const MAX_HP = 100;
  const MAX_SUPER = 100;

  // =========================================================================
  // 1991 CAPCOM CPS-1 PIXEL-ART SPRITE & STAGE ASSET LOADER
  // =========================================================================
  const ASSET_URLS = {
    stage: "./assets/fighter/stage_mall_sf2.jpg",
    timber_idle: "./assets/fighter/sprites_sf2/timber_idle.png",
    timber_punch: "./assets/fighter/sprites_sf2/timber_punch.png",
    timber_kick: "./assets/fighter/sprites_sf2/timber_kick.png",
    timber_hadouken: "./assets/fighter/sprites_sf2/timber_hadouken.png",
    timber_whip: "./assets/fighter/sprites_sf2/timber_whip.png",
    opp_beanie: "./assets/fighter/sprites_sf2/opp_beanie.png",
    opp_security: "./assets/fighter/sprites_sf2/opp_security.png",
    opp_goth: "./assets/fighter/sprites_sf2/opp_goth.png",
    opp_pager: "./assets/fighter/sprites_sf2/opp_pager.png",
  };

  // Exact pixel-art anchor metadata measured from tight-cropped transparent PNGs
  // heightPx: rendered height on 760x480 canvas (~178px authentic SF2 scale)
  // anchorX: fraction of image width aligned to fighter world X (facing RIGHT)
  const SPRITE_SPEC = {
    timber_idle:     { heightPx: 178, anchorX: 0.46 },
    timber_punch:    { heightPx: 179, anchorX: 0.36 },
    timber_kick:     { heightPx: 192, anchorX: 0.37 },
    timber_hadouken: { heightPx: 168, anchorX: 0.40 },
    timber_whip:     { heightPx: 180, anchorX: 0.21 }, // Back/stance anchor -> flannel snaps ~220px forward!
    opp_beanie:      { heightPx: 180, anchorX: 0.41 },
    opp_security:    { heightPx: 186, anchorX: 0.44 },
    opp_goth:        { heightPx: 186, anchorX: 0.48 },
    opp_pager:       { heightPx: 184, anchorX: 0.47 },
  };

  // Exact square head-crop boxes (source pixels) for SF2 gold-framed HUD portraits
  const PORTRAIT_CROP = {
    timber:   { key: "timber_idle",  sx: 76,  sy: 4,  sw: 136, sh: 136 },
    brenda:   { key: "opp_beanie",   sx: 26,  sy: 2,  sw: 160, sh: 160 },
    paul:     { key: "opp_security", sx: 86,  sy: 2,  sw: 156, sh: 156 },
    raven:    { key: "opp_goth",     sx: 118, sy: 4,  sw: 172, sh: 172 },
    chad:     { key: "opp_pager",    sx: 92,  sy: 2,  sw: 152, sh: 152 },
  };

  const OPP_SPRITE_KEY = {
    brenda: "opp_beanie",
    paul: "opp_security",
    raven: "opp_goth",
    chad: "opp_pager",
  };

  const ASSETS = {};
  const WHITE_SILHOUETTES = {};
  let assetsLoadedCount = 0;
  const assetsTotalCount = Object.keys(ASSET_URLS).length;

  function loadAssets() {
    Object.keys(ASSET_URLS).forEach((key) => {
      const img = new Image();
      img.onload = () => {
        img._ready = true;
        assetsLoadedCount += 1;
      };
      img.onerror = () => {
        img._failed = true;
      };
      img.src = ASSET_URLS[key];
      ASSETS[key] = img;
    });
  }
  loadAssets();

  function getReadyImage(key) {
    const img = ASSETS[key];
    return img && img._ready && img.naturalWidth > 0 ? img : null;
  }

  function getWhiteSilhouette(key, img) {
    if (WHITE_SILHOUETTES[key]) return WHITE_SILHOUETTES[key];
    try {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, c.width, c.height);
      WHITE_SILHOUETTES[key] = c;
      return c;
    } catch (_) {
      return null;
    }
  }

  // =========================================================================
  // 1991 CAPCOM CPS-1 / QSOUND-STYLE WEB AUDIO ENGINE & STAGE FIGHT BGM
  // =========================================================================
  let audioCtx = null;
  let soundEnabled = true;
  let musicEnabled = true;

  // Master mastering bus & cached DSP resources (initialized once per AudioContext)
  let masterBus = null;
  let sfxBus = null;
  let bgmBus = null;
  let roomSend = null;
  let compressorNode = null;
  let noiseBufWhite = null;
  let noiseBufPink = null;
  let softClipCurve = null;
  let heavyClipCurve = null;

  function makeSaturationCurve(drive, asym) {
    const samples = 2048;
    const curve = new Float32Array(samples);
    const k = drive || 3.5;
    const bias = asym || 0;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh((x + bias) * k) / Math.tanh(k + Math.abs(bias));
    }
    return curve;
  }

  function buildNoiseBuffers(ac) {
    const sr = ac.sampleRate || 44100;
    const len = Math.floor(sr * 1.5);

    const wBuf = ac.createBuffer(1, len, sr);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    noiseBufWhite = wBuf;

    // Paul Kellet pink-tilted noise for warm arcade punch & rumble
    const pBuf = ac.createBuffer(1, len, sr);
    const pData = pBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
      b6 = white * 0.115926;
      pData[i] = Math.max(-1, Math.min(1, pink));
    }
    noiseBufPink = pBuf;
  }

  function initMasteringBus(ac) {
    if (masterBus) return;
    softClipCurve = makeSaturationCurve(3.6, 0.02);
    heavyClipCurve = makeSaturationCurve(9.2, 0.06);
    buildNoiseBuffers(ac);

    sfxBus = ac.createGain();
    sfxBus.gain.value = 1.0;

    bgmBus = ac.createGain();
    bgmBus.gain.value = 0.24;

    // Arcade cabinet EQ warmth + CPS-1 presence bite + warm CRT speaker rolloff
    const cabWarmth = ac.createBiquadFilter();
    cabWarmth.type = "lowshelf";
    cabWarmth.frequency.value = 155;
    cabWarmth.gain.value = 3.6;

    const cabPresence = ac.createBiquadFilter();
    cabPresence.type = "peaking";
    cabPresence.frequency.value = 2650;
    cabPresence.Q.value = 1.05;
    cabPresence.gain.value = 2.4;

    const cabAir = ac.createBiquadFilter();
    cabAir.type = "lowpass";
    cabAir.frequency.value = 12400;
    cabAir.Q.value = 0.7;

    // Subtle clean single-tap arcade room reflection (zero feedback -> zero comb-filter buzz)
    roomSend = ac.createGain();
    roomSend.gain.value = 1.0;
    const roomDelay = ac.createDelay(0.15);
    roomDelay.delayTime.value = 0.036;
    const roomFilter = ac.createBiquadFilter();
    roomFilter.type = "lowpass";
    roomFilter.frequency.value = 2100;
    const roomWet = ac.createGain();
    roomWet.gain.value = 0.11;

    roomSend.connect(roomDelay);
    roomDelay.connect(roomFilter);
    roomFilter.connect(roomWet);
    roomWet.connect(cabWarmth);

    // Smooth dedicated lowpass on BGM bus so music sits warmly under punchy SFX with zero harsh buzz
    const bgmSmooth = ac.createBiquadFilter();
    bgmSmooth.type = "lowpass";
    bgmSmooth.frequency.value = 2600;
    bgmSmooth.Q.value = 0.65;

    // Punchy arcade dynamics glue compressor
    compressorNode = ac.createDynamicsCompressor();
    compressorNode.threshold.value = -13;
    compressorNode.knee.value = 12;
    compressorNode.ratio.value = 6.0;
    compressorNode.attack.value = 0.003;
    compressorNode.release.value = 0.13;

    masterBus = ac.createGain();
    masterBus.gain.value = soundEnabled ? 0.9 : 0.0001;

    sfxBus.connect(cabWarmth);
    bgmBus.connect(bgmSmooth);
    bgmSmooth.connect(compressorNode);
    cabWarmth.connect(cabPresence);
    cabPresence.connect(cabAir);
    cabAir.connect(compressorNode);
    compressorNode.connect(masterBus);
    masterBus.connect(ac.destination);
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (!masterBus) initMasteringBus(audioCtx);
      if (audioCtx.state === "suspended") {
        const p = audioCtx.resume();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function clampFreq(ac, f) {
    const nyq = ((ac && ac.sampleRate) || 44100) * 0.46;
    return Math.max(22, Math.min(nyq, f || 440));
  }

  function connectOutput(ac, node, opts) {
    const dest = (opts && opts.bus) || sfxBus || ac.destination;
    let tail = node;
    if (opts && opts.shaper) {
      const ws = ac.createWaveShaper();
      ws.curve = opts.shaper === "heavy" ? heavyClipCurve : softClipCurve;
      ws.oversample = "2x";
      tail.connect(ws);
      tail = ws;
    }
    tail.connect(dest);
    if (opts && opts.room && roomSend) {
      const sendG = ac.createGain();
      sendG.gain.value = opts.room;
      tail.connect(sendG);
      sendG.connect(roomSend);
    }
  }

  function playTone(freq, dur, type, vol, slideTo, delay, detune, opts) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const o = opts || {};
      const now = ac.currentTime + (delay || 0);
      const d = Math.max(0.012, dur || 0.08);
      const osc = ac.createOscillator();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(clampFreq(ac, freq), now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(clampFreq(ac, slideTo), now + d);
      }
      if (detune) osc.detune.setValueAtTime(detune, now);

      let head = osc;
      if (o.filterFreq) {
        const flt = ac.createBiquadFilter();
        flt.type = o.filterType || "lowpass";
        flt.frequency.setValueAtTime(clampFreq(ac, o.filterFreq), now);
        if (o.filterEndFreq) {
          flt.frequency.exponentialRampToValueAtTime(clampFreq(ac, o.filterEndFreq), now + d);
        }
        flt.Q.setValueAtTime(o.filterQ || 1.0, now);
        head.connect(flt);
        head = flt;
      }

      const g = ac.createGain();
      const peak = Math.max(0.001, vol || 0.1);
      const atk = Math.min(d * 0.45, o.attack || 0.003);
      if (atk > 0.001) {
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(peak, now + atk);
      } else {
        g.gain.setValueAtTime(peak, now);
      }
      if (o.sustainUntil && o.sustainUntil < d) {
        g.gain.setValueAtTime(peak, now + o.sustainUntil);
      }
      g.gain.exponentialRampToValueAtTime(0.0008, now + d);

      head.connect(g);
      connectOutput(ac, g, o);
      osc.start(now);
      osc.stop(now + d + 0.02);
    } catch (_) {}
  }

  function playNoise(dur, vol, filterFreq, filterType, delay, qVal, opts) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const o = opts || {};
      const now = ac.currentTime + (delay || 0);
      const d = Math.max(0.012, dur || 0.08);
      const buf = o.pink && noiseBufPink ? noiseBufPink : noiseBufWhite;
      if (!buf) return;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ac.createBiquadFilter();
      filter.type = filterType || "bandpass";
      filter.frequency.setValueAtTime(clampFreq(ac, filterFreq || 1200), now);
      if (o.endFilterFreq) {
        filter.frequency.exponentialRampToValueAtTime(clampFreq(ac, o.endFilterFreq), now + d);
      }
      filter.Q.setValueAtTime(qVal || 1.2, now);

      const g = ac.createGain();
      const peak = Math.max(0.001, vol || 0.14);
      const atk = Math.min(d * 0.4, o.attack || 0.002);
      if (atk > 0.001) {
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(peak, now + atk);
      } else {
        g.gain.setValueAtTime(peak, now);
      }
      g.gain.exponentialRampToValueAtTime(0.0008, now + d);

      src.connect(filter);
      filter.connect(g);
      connectOutput(ac, g, o);
      const offset = Math.random() * Math.max(0.1, buf.duration - 0.25);
      src.start(now, offset);
      src.stop(now + d + 0.02);
    } catch (_) {}
  }

  // Authentic 2-operator Yamaha YM2151 / Capcom CPS-1 FM voice
  function playFM(cfg) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime + (cfg.delay || 0);
      const d = Math.max(0.015, cfg.dur || 0.14);
      const carrier = ac.createOscillator();
      const mod = ac.createOscillator();
      const modGain = ac.createGain();
      const env = ac.createGain();

      carrier.type = cfg.carrierType || "sine";
      mod.type = cfg.modType || "sine";

      const cStart = clampFreq(ac, cfg.freq || 220);
      const cEnd = cfg.endFreq ? clampFreq(ac, cfg.endFreq) : cStart;
      carrier.frequency.setValueAtTime(cStart, now);
      if (cfg.endFreq) carrier.frequency.exponentialRampToValueAtTime(cEnd, now + d);
      if (cfg.detune) carrier.detune.setValueAtTime(cfg.detune, now);

      const mStart = clampFreq(ac, cfg.modFreq || cStart * (cfg.ratio || 2.0));
      mod.frequency.setValueAtTime(mStart, now);
      if (cfg.modEndFreq) {
        mod.frequency.exponentialRampToValueAtTime(clampFreq(ac, cfg.modEndFreq), now + d);
      } else if (cfg.endFreq && cfg.ratio) {
        mod.frequency.exponentialRampToValueAtTime(clampFreq(ac, cEnd * cfg.ratio), now + d);
      }

      const depth = Math.max(1, cfg.modDepth || 220);
      modGain.gain.setValueAtTime(depth, now);
      modGain.gain.exponentialRampToValueAtTime(Math.max(1, cfg.modEndDepth || depth * 0.12), now + d);

      const peak = Math.max(0.001, cfg.vol || 0.14);
      const atk = Math.min(d * 0.35, cfg.attack || 0.004);
      env.gain.setValueAtTime(0.0008, now);
      env.gain.linearRampToValueAtTime(peak, now + atk);
      if (cfg.sustainUntil && cfg.sustainUntil < d) {
        env.gain.setValueAtTime(peak * 0.86, now + cfg.sustainUntil);
      }
      env.gain.exponentialRampToValueAtTime(0.0008, now + d);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);

      let outNode = env;
      if (cfg.filterFreq) {
        const flt = ac.createBiquadFilter();
        flt.type = cfg.filterType || "lowpass";
        flt.frequency.setValueAtTime(clampFreq(ac, cfg.filterFreq), now);
        if (cfg.filterEndFreq) {
          flt.frequency.exponentialRampToValueAtTime(clampFreq(ac, cfg.filterEndFreq), now + d);
        }
        flt.Q.setValueAtTime(cfg.filterQ || 1.0, now);
        env.connect(flt);
        outNode = flt;
      }

      connectOutput(ac, outNode, cfg);
      mod.start(now);
      carrier.start(now);
      mod.stop(now + d + 0.02);
      carrier.stop(now + d + 0.02);
    } catch (_) {}
  }

  // -------------------------------------------------------------------------
  // SIGNATURE 1991 CAPCOM SF2 / QSOUND SFX LIBRARY
  // -------------------------------------------------------------------------
  const sfxPunch = () => {
    // Tight sub-thump (170Hz -> 55Hz) + sharp bandpass slap (1.4kHz, 45ms) + soft-clip crunch
    playTone(170, 0.085, "sine", 0.34, 55, 0, 0, { shaper: "soft", room: 0.22 });
    playTone(185, 0.055, "triangle", 0.20, 62, 0, 0, { shaper: "soft" });
    playNoise(0.045, 0.34, 1400, "bandpass", 0, 1.35, { shaper: "soft", room: 0.25 });
    playNoise(0.026, 0.18, 2800, "highpass", 0, 0.9);
    playTone(420, 0.024, "square", 0.10, 130, 0, 0, { shaper: "soft" });
  };

  const sfxKick = () => {
    // Deep SF2 chest-slamming kick drop + mid-wide crack + body resonance
    playTone(155, 0.135, "sine", 0.42, 36, 0, 0, { shaper: "heavy", room: 0.32 });
    playTone(175, 0.095, "sawtooth", 0.18, 44, 0, 0, { filterFreq: 680, shaper: "soft" });
    playNoise(0.095, 0.34, 1150, "bandpass", 0, 0.95, { pink: true, endFilterFreq: 520, shaper: "soft", room: 0.3 });
    playNoise(0.042, 0.26, 2200, "bandpass", 0.004, 1.2, { shaper: "soft" });
    playTone(260, 0.055, "triangle", 0.18, 72, 0, 0, { shaper: "soft" });
  };

  const sfxHeavyHit = () => {
    // Huge chest-slamming sub drop (150Hz -> 34Hz through overdrive) + wide crack (900Hz-2.5kHz) + body resonance!
    playTone(150, 0.19, "sine", 0.48, 34, 0, 0, { shaper: "heavy", room: 0.42 });
    playTone(160, 0.14, "sawtooth", 0.22, 38, 0, 0, { filterFreq: 540, shaper: "heavy" });
    playFM({
      freq: 215,
      endFreq: 52,
      ratio: 1.5,
      modDepth: 260,
      dur: 0.15,
      vol: 0.24,
      shaper: "soft",
      room: 0.35,
    });
    playNoise(0.13, 0.38, 1250, "bandpass", 0, 0.85, { pink: true, endFilterFreq: 620, shaper: "heavy", room: 0.36 });
    playNoise(0.075, 0.30, 2450, "bandpass", 0.005, 1.1, { endFilterFreq: 1050, shaper: "soft", room: 0.28 });
    playTone(540, 0.038, "square", 0.13, 140, 0, 0, { shaper: "soft" });
  };

  const sfxWhoosh = () => {
    // Filtered air-cut sweep (bandpass noise 1800Hz -> 420Hz)
    playNoise(0.095, 0.18, 1800, "bandpass", 0, 1.75, { endFilterFreq: 420, attack: 0.012, room: 0.14 });
    playNoise(0.075, 0.10, 900, "bandpass", 0.01, 1.1, { pink: true, endFilterFreq: 310, attack: 0.01 });
    playTone(300, 0.068, "triangle", 0.055, 125, 0.006);
  };

  const sfxBlock = () => {
    // Classic Capcom SF2 tight metallic CLACK-THUD (1.1kHz + 2.4kHz resonant impulse + dull thump)
    playTone(1100, 0.052, "triangle", 0.24, 960, 0, 0, { shaper: "soft", room: 0.22 });
    playTone(2400, 0.044, "sine", 0.21, 2120, 0, 0, { room: 0.24 });
    playFM({
      freq: 1120,
      endFreq: 860,
      modFreq: 2420,
      modDepth: 580,
      dur: 0.048,
      vol: 0.16,
      room: 0.2,
    });
    playNoise(0.024, 0.22, 3200, "highpass", 0, 1.0, { shaper: "soft" });
    playTone(185, 0.068, "sine", 0.26, 72, 0.004, 0, { shaper: "soft" });
  };

  const sfxWhipWhoosh = () => {
    // Two-part locker-room towel/flannel whip:
    // Part 1 (0..62ms): Rapid fabric air-rip sweep (500Hz -> 2800Hz bandpass noise)
    playNoise(0.068, 0.22, 500, "bandpass", 0, 1.5, { endFilterFreq: 2800, attack: 0.012, room: 0.18 });
    playTone(250, 0.058, "sawtooth", 0.07, 680, 0, 0, { filterFreq: 1400, filterType: "bandpass" });
    // Part 2 (60ms): Razor-sharp supersonic CRACK (20ms HPF white noise + 3.6kHz transient pop + mid slap!)
    playNoise(0.022, 0.50, 3400, "highpass", 0.058, 0.85, { attack: 0.001, shaper: "soft", room: 0.45 });
    playTone(3600, 0.020, "sine", 0.30, 820, 0.058, 0, { attack: 0.001, shaper: "soft", room: 0.38 });
    playNoise(0.052, 0.34, 1450, "bandpass", 0.060, 1.25, { endFilterFreq: 760, shaper: "heavy", room: 0.35 });
    playTone(175, 0.088, "sine", 0.26, 48, 0.058, 0, { shaper: "soft", room: 0.25 });
  };

  const sfxWhipCrack = () => {
    // Clean Flannel Whip impact crack: razor-sharp 20ms supersonic HPF snap + 3.6kHz pop + stinging welt slap!
    playNoise(0.022, 0.54, 3500, "highpass", 0, 0.8, { attack: 0.001, shaper: "soft", room: 0.52 });
    playTone(3600, 0.022, "square", 0.24, 680, 0, 0, { attack: 0.001, shaper: "soft", room: 0.42 });
    playNoise(0.078, 0.40, 1280, "bandpass", 0.004, 1.1, { endFilterFreq: 580, shaper: "heavy", room: 0.40 });
    playTone(152, 0.145, "sine", 0.44, 36, 0.003, 0, { shaper: "heavy", room: 0.36 });
  };

  const sfxHadouken = () => {
    // VHS REWIND WAVE: Dual-detuned FM synth energy charge + high-speed VCR rewind whir + plasma release whoosh!
    playFM({
      freq: 215,
      endFreq: 660,
      ratio: 2.0,
      modDepth: 360,
      dur: 0.24,
      vol: 0.20,
      detune: -9,
      shaper: "soft",
      room: 0.32,
    });
    playFM({
      freq: 222,
      endFreq: 675,
      ratio: 2.0,
      modDepth: 380,
      dur: 0.26,
      vol: 0.18,
      detune: 11,
      delay: 0.02,
      shaper: "soft",
      room: 0.32,
    });
    // High-speed VCR tape rewind whir (motor flutter + gear harmonics)
    const ac = ensureAudio();
    if (ac) {
      try {
        const now = ac.currentTime;
        const whir = ac.createOscillator();
        const lfo = ac.createOscillator();
        const lfoG = ac.createGain();
        const g = ac.createGain();
        whir.type = "triangle";
        whir.frequency.setValueAtTime(1650, now);
        whir.frequency.exponentialRampToValueAtTime(3050, now + 0.11);
        whir.frequency.exponentialRampToValueAtTime(1480, now + 0.24);
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(48, now);
        lfoG.gain.setValueAtTime(220, now);
        lfo.connect(lfoG);
        lfoG.connect(whir.frequency);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);
        whir.connect(g);
        connectOutput(ac, g, { room: 0.22 });
        lfo.start(now);
        whir.start(now);
        lfo.stop(now + 0.27);
        whir.stop(now + 0.27);
      } catch (_) {}
    }
    // Plasma release whoosh + low energy punch
    playNoise(0.24, 0.26, 620, "bandpass", 0.04, 1.35, { endFilterFreq: 2500, attack: 0.03, shaper: "soft", room: 0.35 });
    playTone(145, 0.16, "sine", 0.26, 56, 0.04, 0, { shaper: "soft" });
  };

  const sfxSuperBeam = () => {
    // MEGA LATE-FEE BEAM:
    // Part 1: Dramatic SF2 Super-Flash freeze chime (shimmering high octave FM chime burst!)
    const flashNotes = [1567.98, 2093.0, 2637.02, 3135.96, 4186.01];
    flashNotes.forEach((f, idx) => {
      playFM({
        freq: f,
        ratio: 2.0,
        modDepth: f * 0.45,
        dur: 0.34,
        vol: 0.14 - idx * 0.012,
        delay: idx * 0.024,
        attack: 0.002,
        room: 0.55,
      });
    });
    // Freeze-time sub impact
    playTone(130, 0.18, "sine", 0.38, 36, 0, 0, { shaper: "heavy", room: 0.4 });
    // Part 2 (145ms): Roaring bass-heavy plasma beam sweep!
    playTone(96, 0.58, "sine", 0.46, 42, 0.14, 0, { shaper: "heavy", sustainUntil: 0.36, room: 0.45 });
    playTone(110, 0.56, "sawtooth", 0.22, 64, 0.14, -8, {
      filterFreq: 420,
      filterEndFreq: 1600,
      shaper: "heavy",
      sustainUntil: 0.34,
    });
    [220, 330, 440, 660].forEach((f, idx) => {
      playFM({
        freq: f,
        endFreq: f * 1.45,
        ratio: 1.5,
        modDepth: 280,
        dur: 0.52,
        vol: 0.11,
        delay: 0.15 + idx * 0.025,
        detune: (idx - 1.5) * 10,
        sustainUntil: 0.3,
        shaper: "soft",
        room: 0.38,
      });
    });
    playNoise(0.56, 0.34, 480, "bandpass", 0.15, 1.2, {
      pink: true,
      endFilterFreq: 2500,
      attack: 0.04,
      shaper: "heavy",
      room: 0.45,
    });
    playNoise(0.46, 0.22, 2400, "bandpass", 0.22, 1.5, { endFilterFreq: 750, shaper: "soft", room: 0.35 });
  };

  const sfxSqueak = () => {
    // Beanie Baby Hunter: Authentic rubber plushie pitch-bent squeak-chirp (1400Hz -> 2200Hz -> 1200Hz)
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc1 = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const bp = ac.createBiquadFilter();
      const g = ac.createGain();

      osc1.type = "sine";
      osc2.type = "triangle";

      osc1.frequency.setValueAtTime(1400, now);
      osc1.frequency.exponentialRampToValueAtTime(2200, now + 0.055);
      osc1.frequency.exponentialRampToValueAtTime(1200, now + 0.145);

      osc2.frequency.setValueAtTime(2800, now);
      osc2.frequency.exponentialRampToValueAtTime(4400, now + 0.055);
      osc2.frequency.exponentialRampToValueAtTime(2400, now + 0.145);

      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1850, now);
      bp.Q.setValueAtTime(2.6, now);

      const g2 = ac.createGain();
      g2.gain.value = 0.28;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.015);
      g.gain.setValueAtTime(0.24, now + 0.075);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.155);

      osc1.connect(bp);
      osc2.connect(g2);
      g2.connect(bp);
      bp.connect(g);
      connectOutput(ac, g, { room: 0.22 });

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.17);
      osc2.stop(now + 0.17);
    } catch (_) {}
    // Tiny rubber reed air puff
    playNoise(0.09, 0.08, 2600, "bandpass", 0.01, 3.0);
  };

  const sfxWhistle = () => {
    // Mall Security: Dual-frequency amplitude-modulated pea-whistle trill (2750Hz + 2920Hz fluttered at 34Hz!)
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const dur = 0.30;
      const o1 = ac.createOscillator();
      const o2 = ac.createOscillator();
      const mix = ac.createGain();
      const amGain = ac.createGain();
      const lfo = ac.createOscillator();
      const lfoDepth = ac.createGain();
      const env = ac.createGain();

      o1.type = "sine";
      o2.type = "sine";
      o1.frequency.setValueAtTime(2750, now);
      o1.frequency.linearRampToValueAtTime(2810, now + 0.07);
      o1.frequency.linearRampToValueAtTime(2720, now + dur);

      o2.frequency.setValueAtTime(2920, now);
      o2.frequency.linearRampToValueAtTime(2985, now + 0.07);
      o2.frequency.linearRampToValueAtTime(2890, now + dur);

      mix.gain.value = 0.55;
      // 34Hz pea-trill amplitude modulation around 0.65 +/- 0.34
      amGain.gain.setValueAtTime(0.66, now);
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(34, now);
      lfoDepth.gain.setValueAtTime(0.34, now);
      lfo.connect(lfoDepth);
      lfoDepth.connect(amGain.gain);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.018);
      env.gain.setValueAtTime(0.22, now + dur - 0.05);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      o1.connect(mix);
      o2.connect(mix);
      mix.connect(amGain);
      amGain.connect(env);
      connectOutput(ac, env, { room: 0.38 });

      o1.start(now);
      o2.start(now);
      lfo.start(now);
      o1.stop(now + dur + 0.02);
      o2.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    } catch (_) {}
    // High breathy air rush inside the metal pea whistle
    playNoise(0.28, 0.10, 3600, "bandpass", 0.005, 2.8, { attack: 0.02, room: 0.25 });
  };

  const sfxVinyl = () => {
    // 90s Mall Goth: Metallic wallet-chain jingle + classic turntable vinyl record scratch sweep!
    const chainFreqs = [3420, 4580, 5410, 6280, 4920];
    chainFreqs.forEach((f, idx) => {
      playFM({
        freq: f,
        ratio: 1.414,
        modDepth: f * 0.6,
        dur: 0.065,
        vol: 0.095,
        delay: idx * 0.022,
        attack: 0.001,
        room: 0.30,
      });
    });
    // Turntable vinyl "wika-wika" record scratch sweep
    const ac = ensureAudio();
    if (ac) {
      try {
        const now = ac.currentTime + 0.03;
        const osc = ac.createOscillator();
        const flt = ac.createBiquadFilter();
        const g = ac.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.075);
        osc.frequency.exponentialRampToValueAtTime(1320, now + 0.145);
        osc.frequency.exponentialRampToValueAtTime(290, now + 0.24);

        flt.type = "bandpass";
        flt.frequency.setValueAtTime(1350, now);
        flt.frequency.exponentialRampToValueAtTime(680, now + 0.075);
        flt.frequency.exponentialRampToValueAtTime(2100, now + 0.145);
        flt.frequency.exponentialRampToValueAtTime(720, now + 0.24);
        flt.Q.setValueAtTime(2.4, now);

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.014);
        g.gain.setValueAtTime(0.22, now + 0.16);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);

        osc.connect(flt);
        flt.connect(g);
        connectOutput(ac, g, { shaper: "soft", room: 0.26 });
        osc.start(now);
        osc.stop(now + 0.27);
      } catch (_) {}
    }
    playNoise(0.21, 0.16, 1700, "bandpass", 0.035, 2.2, { endFilterFreq: 680, shaper: "soft" });
  };

  const sfxDialup = () => {
    // Pager Bro: Crisp 1994 numeric pager BEEP-BEEP-BEEP (2400Hz) + authentic 56k dual-tone modem handshake screech!
    [0, 0.068, 0.136].forEach((d) => {
      playTone(2400, 0.044, "square", 0.16, null, d, 0, { filterFreq: 5400, room: 0.18 });
      playTone(2400, 0.044, "sine", 0.12, null, d);
    });
    // 56k V.34 / V.90 handshake screech: 2100Hz answer tone + dual-tone FM carrier screech + data-burst static
    playTone(2100, 0.11, "sine", 0.13, 2100, 0.20, 0, { room: 0.2 });
    playFM({
      freq: 1800,
      endFreq: 2400,
      modFreq: 1200,
      modEndFreq: 960,
      modDepth: 840,
      dur: 0.24,
      vol: 0.15,
      delay: 0.26,
      shaper: "soft",
      room: 0.22,
    });
    playFM({
      freq: 1200,
      endFreq: 2250,
      modFreq: 2400,
      modDepth: 650,
      dur: 0.22,
      vol: 0.12,
      delay: 0.29,
      shaper: "soft",
    });
    playNoise(0.22, 0.20, 1950, "bandpass", 0.30, 1.4, { endFilterFreq: 2700, shaper: "soft", room: 0.22 });
  };

  const sfxRoundStart = () => {
    // Metallic arcade boxing/fighting gong-chime (double ring!)
    [0, 0.155].forEach((d, strikeIdx) => {
      const gainScale = strikeIdx === 0 ? 1.0 : 0.85;
      playFM({
        freq: 1046.5,
        endFreq: 1032,
        ratio: 1.414,
        modDepth: 420,
        dur: 0.42,
        vol: 0.18 * gainScale,
        delay: d,
        room: 0.48,
      });
      playTone(523.25, 0.36, "triangle", 0.14 * gainScale, 518, d, 0, { room: 0.4 });
      playTone(2093.0, 0.26, "sine", 0.10 * gainScale, 2075, d, 0, { room: 0.45 });
      playTone(2793.8, 0.18, "sine", 0.065 * gainScale, 2770, d);
      playNoise(0.018, 0.18 * gainScale, 3600, "highpass", d, 1.0);
    });
  };

  const sfxFight = () => {
    // Hype Capcom arcade synth-brass stab on FIGHT! + gated snare punch
    const chord = [
      { f: 392.0, d: 0.0, dur: 0.11 },
      { f: 523.25, d: 0.075, dur: 0.18 },
      { f: 659.25, d: 0.145, dur: 0.32 },
      { f: 783.99, d: 0.145, dur: 0.34 },
      { f: 1046.5, d: 0.145, dur: 0.32 },
    ];
    chord.forEach((n, idx) => {
      playFM({
        freq: n.f,
        ratio: 2.0,
        modDepth: n.f * 0.7,
        dur: n.dur,
        vol: idx >= 2 ? 0.13 : 0.16,
        delay: n.d,
        detune: idx % 2 === 0 ? -6 : 6,
        sustainUntil: n.dur * 0.55,
        shaper: "soft",
        room: 0.38,
      });
    });
    // Hype drum slam on FIGHT!
    playTone(145, 0.14, "sine", 0.34, 42, 0.145, 0, { shaper: "heavy", room: 0.3 });
    playNoise(0.11, 0.24, 1850, "bandpass", 0.145, 1.1, { shaper: "soft", room: 0.35 });
  };

  const sfxKO = () => {
    // Iconic Street Fighter II 3-tap decaying echo slam (0ms, 190ms, 380ms low-passed thunder impact!)
    [0, 0.19, 0.38].forEach((d, i) => {
      const scale = i === 0 ? 1.0 : i === 1 ? 0.64 : 0.38;
      playTone(148 - i * 16, 0.36, "sine", 0.52 * scale, 26, d, 0, { shaper: "heavy", room: 0.55 });
      playTone(195 - i * 20, 0.24, "sawtooth", 0.24 * scale, 34, d, 0, {
        filterFreq: 480 - i * 70,
        shaper: "heavy",
        room: 0.45,
      });
      playNoise(0.28, 0.44 * scale, 560 - i * 85, "lowpass", d, 0.85, {
        pink: true,
        endFilterFreq: 190,
        shaper: "heavy",
        room: 0.55,
      });
      if (i === 0) {
        playNoise(0.075, 0.34, 1900, "bandpass", 0, 1.0, { shaper: "soft", room: 0.45 });
      }
    });
  };

  const sfxVictory = () => {
    // Crisp 16-bit Capcom FM brass victory fanfare riff!
    const riff = [
      { f: 392.0, d: 0.00, dur: 0.09, v: 0.15 }, // G4
      { f: 523.25, d: 0.095, dur: 0.09, v: 0.16 }, // C5
      { f: 659.25, d: 0.19, dur: 0.09, v: 0.16 }, // E5
      { f: 783.99, d: 0.285, dur: 0.16, v: 0.18 }, // G5
      { f: 659.25, d: 0.455, dur: 0.09, v: 0.15 }, // E5
      { f: 783.99, d: 0.55, dur: 0.11, v: 0.16 }, // G5
      { f: 1046.5, d: 0.67, dur: 0.52, v: 0.20 }, // C6 triumphant hold!
    ];
    riff.forEach((n) => {
      playFM({
        freq: n.f,
        ratio: 2.0,
        modDepth: n.f * 0.65,
        dur: n.dur,
        vol: n.v,
        delay: n.d,
        detune: -5,
        sustainUntil: n.dur * 0.6,
        shaper: "soft",
        room: 0.38,
      });
      playTone(n.f, n.dur, "sawtooth", n.v * 0.42, null, n.d, 7, {
        filterFreq: 2800,
        filterEndFreq: 1100,
        sustainUntil: n.dur * 0.55,
      });
    });
    // Triumphant final chord harmony + slap bass root + crash shimmer
    [523.25, 659.25, 783.99].forEach((hf) => {
      playFM({
        freq: hf,
        ratio: 2.0,
        modDepth: hf * 0.45,
        dur: 0.50,
        vol: 0.11,
        delay: 0.67,
        sustainUntil: 0.32,
        room: 0.42,
      });
    });
    playFM({ freq: 130.81, ratio: 2.0, modDepth: 220, dur: 0.50, vol: 0.24, delay: 0.67, shaper: "soft" });
    playTone(135, 0.13, "sine", 0.30, 42, 0.67, 0, { shaper: "heavy" });
    playNoise(0.38, 0.16, 6800, "highpass", 0.67, 0.8, { room: 0.4 });
  };

  const sfxVsGong = () => {
    // Dramatic Capcom VS screen bronze gong slam
    playTone(115, 0.42, "sine", 0.40, 50, 0, 0, { shaper: "heavy", room: 0.52 });
    playFM({ freq: 220, endFreq: 185, ratio: 1.414, modDepth: 340, dur: 0.46, vol: 0.20, room: 0.52 });
    playFM({ freq: 330, endFreq: 310, ratio: 2.71, modDepth: 280, dur: 0.36, vol: 0.12, delay: 0.01, room: 0.48 });
    playNoise(0.26, 0.26, 780, "lowpass", 0, 0.9, { pink: true, endFilterFreq: 260, shaper: "soft", room: 0.45 });
  };

  const sfxJump = () => {
    playTone(185, 0.12, "triangle", 0.15, 510, 0, 0, { shaper: "soft" });
    playTone(220, 0.08, "square", 0.065, 580, 0.01, 0, { filterFreq: 1800 });
    playNoise(0.045, 0.08, 1200, "bandpass", 0, 1.4, { endFilterFreq: 2400 });
  };

  const sfxUppercut = () => {
    // Rising Capcom Shoryuken roar!
    playFM({
      freq: 195,
      endFreq: 940,
      ratio: 1.5,
      modDepth: 420,
      dur: 0.24,
      vol: 0.22,
      shaper: "soft",
      room: 0.36,
    });
    playTone(160, 0.12, "sine", 0.30, 54, 0, 0, { shaper: "heavy" });
    playNoise(0.18, 0.24, 720, "bandpass", 0.01, 1.35, { endFilterFreq: 3200, shaper: "soft", room: 0.34 });
  };

  const fSfx = {
    whoosh: sfxWhoosh,
    whipWhoosh: sfxWhipWhoosh,
    whipCrack: sfxWhipCrack,
    punch: sfxPunch,
    punchHit: sfxPunch,
    kick: sfxKick,
    kickHit: sfxKick,
    heavyHit: sfxHeavyHit,
    block: sfxBlock,
    jump: sfxJump,
    uppercut: sfxUppercut,
    hadouken: sfxHadouken,
    vhsWave: sfxHadouken,
    superBeam: sfxSuperBeam,
    megaBeam: sfxSuperBeam,
    ko: sfxKO,
    roundStart: sfxRoundStart,
    roundBell: sfxRoundStart,
    fight: sfxFight,
    squeak: sfxSqueak,
    beanieSqueak: sfxSqueak,
    whistle: sfxWhistle,
    vinyl: sfxVinyl,
    vinylSpin: sfxVinyl,
    dialup: sfxDialup,
    victory: sfxVictory,
    vsGong: sfxVsGong,
  };

  // =========================================================================
  // DRIVING 1994 CAPCOM-STYLE STAGE FIGHT BGM SEQUENCER (138 BPM, C MINOR)
  // 16-bit FM Slap Bass + Punchy Synth Drums + Heroic SF2 Mall-Atrium Brass
  // =========================================================================
  const BGM_BPM = 138;
  const BGM_STEP_SEC = 60 / BGM_BPM / 4; // 16th-note grid (~0.1087s)
  const BGM_STEPS = 64; // 4 driving bars

  // MIDI note to Hz helper
  function midiHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // 64-step FM slap-bass pattern (0 = rest; octaves jump in classic 1991 Capcom style)
  const BGM_BASS = [
    // Bar 1: Cm driving gallop
    36, 0, 48, 36,  36, 0, 48, 39,  41, 0, 43, 0,  46, 0, 43, 39,
    // Bar 2: Ab -> Bb heroic lift
    32, 0, 44, 32,  32, 0, 44, 34,  34, 0, 46, 34,  43, 0, 41, 39,
    // Bar 3: Cm -> Fm power groove
    36, 0, 48, 36,  43, 0, 39, 36,  41, 0, 53, 41,  48, 0, 44, 41,
    // Bar 4: G7 tension turnaround back to Cm
    43, 0, 31, 43,  46, 0, 47, 0,  43, 41, 39, 38,  34, 0, 35, 0,
  ];

  // 64-step Heroic SF2 Ken/Ryu-inspired Mall-Atrium Brass Lead ([midi, stepsDur])
  const BGM_LEAD = {
    0:  [67, 2],  2: [72, 2],  4: [75, 3],  7: [74, 1],
    8:  [72, 2], 10: [70, 2], 12: [72, 3], 15: [67, 1],
    16: [68, 3], 19: [72, 1], 20: [75, 2], 22: [74, 2],
    24: [70, 3], 27: [72, 1], 28: [74, 4],
    32: [72, 2], 34: [75, 2], 36: [79, 3], 39: [77, 1],
    40: [75, 2], 42: [74, 2], 44: [72, 4],
    48: [74, 2], 50: [75, 2], 52: [74, 2], 54: [72, 2],
    56: [71, 3], 59: [74, 1], 60: [79, 2], 62: [74, 2],
  };

  // Syncopated 16-bit synth-brass power chord stabs
  const BGM_STABS = {
    0:  [48, 55, 60],
    6:  [48, 55, 63],
    16: [44, 51, 56],
    24: [46, 53, 58],
    32: [48, 55, 60],
    40: [41, 48, 53],
    48: [43, 50, 55],
    58: [43, 50, 59],
  };

  const bgm = {
    playing: false,
    timerId: null,
    step: 0,
    nextTime: 0,
  };

  function scheduleBgmKick(ac, t) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(124, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.095);
    g.gain.setValueAtTime(0.58, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  function scheduleBgmSnare(ac, t, accent) {
    const scale = accent || 1.0;
    const osc = ac.createOscillator();
    const og = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(205, t);
    osc.frequency.exponentialRampToValueAtTime(98, t + 0.075);
    og.gain.setValueAtTime(0.28 * scale, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(og);
    og.connect(bgmBus);
    osc.start(t);
    osc.stop(t + 0.095);

    if (noiseBufWhite) {
      const src = ac.createBufferSource();
      src.buffer = noiseBufWhite;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1950, t);
      bp.Q.setValueAtTime(1.1, t);
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.32 * scale, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(bgmBus);
      src.start(t, (t * 7.3) % 1.1);
      src.stop(t + 0.125);
    }
  }

  function scheduleBgmHat(ac, t, open) {
    if (!noiseBufWhite) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBufWhite;
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7800, t);
    const g = ac.createGain();
    const dur = open ? 0.085 : 0.032;
    g.gain.setValueAtTime(open ? 0.14 : 0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(bgmBus);
    src.start(t, (t * 11.7) % 1.1);
    src.stop(t + dur + 0.01);
  }

  function scheduleBgmBass(ac, t, midi) {
    const f = midiHz(midi);
    const dur = BGM_STEP_SEC * 0.88;
    const osc = ac.createOscillator();
    const sub = ac.createOscillator();
    const flt = ac.createBiquadFilter();
    const env = ac.createGain();
    osc.type = "triangle";
    sub.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    sub.frequency.setValueAtTime(f * 0.5, t);
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(680, t);
    flt.frequency.exponentialRampToValueAtTime(260, t + dur);
    flt.Q.setValueAtTime(0.7, t);
    const subG = ac.createGain();
    subG.gain.value = 0.45;
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.28, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(flt);
    sub.connect(subG);
    subG.connect(flt);
    flt.connect(env);
    env.connect(bgmBus);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.015);
    sub.stop(t + dur + 0.015);
  }

  function scheduleBgmBrassLead(ac, t, midi, stepsDur) {
    const f = midiHz(midi);
    const dur = Math.max(0.08, BGM_STEP_SEC * stepsDur * 0.90);
    const o1 = ac.createOscillator();
    const o2 = ac.createOscillator();
    const flt = ac.createBiquadFilter();
    const env = ac.createGain();

    o1.type = "triangle";
    o2.type = "sawtooth";
    o1.frequency.setValueAtTime(f, t);
    o2.frequency.setValueAtTime(f, t);
    o1.detune.setValueAtTime(-4, t);
    o2.detune.setValueAtTime(4, t);

    const g2 = ac.createGain();
    g2.gain.value = 0.28;

    flt.type = "lowpass";
    flt.frequency.setValueAtTime(1750, t);
    flt.frequency.exponentialRampToValueAtTime(860, t + dur);
    flt.Q.setValueAtTime(0.75, t);

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.15, t + 0.015);
    env.gain.setValueAtTime(0.12, t + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    o1.connect(flt);
    o2.connect(g2);
    g2.connect(flt);
    flt.connect(env);
    env.connect(bgmBus);

    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.02);
    o2.stop(t + dur + 0.02);
  }

  function scheduleBgmStab(ac, t, notes) {
    const dur = BGM_STEP_SEC * 1.35;
    notes.forEach((m, idx) => {
      const osc = ac.createOscillator();
      const flt = ac.createBiquadFilter();
      const env = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(midiHz(m), t);
      osc.detune.setValueAtTime((idx - 1) * 4, t);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(1450, t);
      flt.frequency.exponentialRampToValueAtTime(620, t + dur);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.065, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(flt);
      flt.connect(env);
      env.connect(bgmBus);
      osc.start(t);
      osc.stop(t + dur + 0.015);
    });
  }

  function scheduleBgmStep(ac, step, t) {
    const barStep = step % 16;
    // Kick drum: driving rock/arcade pattern
    if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14 || (step === 60)) {
      scheduleBgmKick(ac, t);
    }
    // Gated 1991 arcade snare on 2 & 4 + Bar 4 fill
    if (barStep === 4 || barStep === 12) {
      scheduleBgmSnare(ac, t, 1.0);
    } else if (step === 61 || step === 62 || step === 63) {
      scheduleBgmSnare(ac, t, 0.72 + (step - 61) * 0.14);
    }
    // Crisp 16th hi-hats with open offbeat accents
    if (barStep % 2 === 0 || barStep === 15) {
      scheduleBgmHat(ac, t, barStep === 2 || barStep === 10);
    }
    // Slap bass
    const bassMidi = BGM_BASS[step];
    if (bassMidi) scheduleBgmBass(ac, t, bassMidi);
    // Heroic SF2 brass lead
    const lead = BGM_LEAD[step];
    if (lead) scheduleBgmBrassLead(ac, t, lead[0], lead[1]);
    // Power-chord brass stabs
    const stab = BGM_STABS[step];
    if (stab) scheduleBgmStab(ac, t, stab);
  }

  function bgmSchedulerTick() {
    if (!bgm.playing) return;
    if (!soundEnabled || !musicEnabled || (typeof document !== "undefined" && document.hidden)) {
      stopBgm();
      return;
    }
    const ac = audioCtx;
    if (!ac || ac.state !== "running" || !bgmBus) return;
    try {
      const lookahead = 0.14;
      if (bgm.nextTime < ac.currentTime - 0.12) {
        bgm.nextTime = ac.currentTime + 0.03;
      }
      while (bgm.nextTime < ac.currentTime + lookahead) {
        scheduleBgmStep(ac, bgm.step, bgm.nextTime);
        bgm.nextTime += BGM_STEP_SEC;
        bgm.step = (bgm.step + 1) % BGM_STEPS;
      }
    } catch (_) {}
  }

  function startBgm() {
    if (!soundEnabled || !musicEnabled) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ac = ensureAudio();
    if (!ac || !bgmBus) return;
    try {
      bgmBus.gain.cancelScheduledValues(ac.currentTime);
      bgmBus.gain.setTargetAtTime(0.24, ac.currentTime, 0.03);
    } catch (_) {}
    if (bgm.playing) return;
    bgm.playing = true;
    bgm.nextTime = ac.currentTime + 0.04;
    bgm.timerId = setInterval(bgmSchedulerTick, 35);
    bgmSchedulerTick();
  }

  function stopBgm(resetPhrase) {
    if (bgm.timerId) {
      clearInterval(bgm.timerId);
      bgm.timerId = null;
    }
    bgm.playing = false;
    if (resetPhrase) bgm.step = 0;
    if (audioCtx && bgmBus) {
      try {
        bgmBus.gain.cancelScheduledValues(audioCtx.currentTime);
        bgmBus.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.025);
      } catch (_) {}
    }
  }

  function syncBgmWithPhase(phase) {
    const shouldPlay = Boolean(soundEnabled && musicEnabled && phase === "fight" && !(typeof document !== "undefined" && document.hidden));
    if (shouldPlay) {
      if (audioCtx && audioCtx.state === "running") {
        startBgm();
      }
    } else if (bgm.playing) {
      stopBgm(phase === "vs" || phase === "roundIntro");
    }
  }

  let cabinetActive = false;

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopBgm(false);
      else if (cabinetActive && state && state.phase === "fight") syncBgmWithPhase("fight");
    });
  }

  // =========================================================================
  // 4 HILARIOUS 1994 MALL LADDER OPPONENTS + TIMBER PROFILE
  // =========================================================================
  const TIMBER_META = {
    id: "timber",
    name: "TIMBER",
    subtitle: "VIDEO STORE CLERK • FLANNEL WHIP MASTER",
    quote: "BE KIND, REWIND — OR TASTE THE BUFFALO PLAID!",
    portraitBg: "#0d3556",
    accent: "#18e0c8",
  };

  const OPPONENTS = [
    {
      id: "brenda",
      stageNum: 1,
      name: "BEANIE BABY HUNTER",
      shortName: "BRENDA '94",
      subtitle: "STAGE 1 (EASY) • SUBURBAN TY COLLECTOR",
      specialName: "PLUSHIE BARRAGE",
      quote: "OUTTA MY WAY! KB-ISH TOYS JUST GOT A PRINCESS DI BEAR!",
      portraitBg: "#3d1857",
      accent: "#ff4fb8",
      maxHp: 82,
      ai: {
        thinkMin: 0.44,
        thinkMax: 0.74,
        blockChance: 0.10,
        specialChance: 0.16,
        aggression: 0.36,
        speed: 155,
        damageScale: 0.58,
      },
    },
    {
      id: "raven",
      stageNum: 2,
      name: "90s MALL GOTH",
      shortName: "RAVEN",
      subtitle: "STAGE 2 (MEDIUM) • HOT-TOPIC PHANTOM",
      specialName: "DARK VINYL DISC",
      quote: "YOUR LATE FEES ARE MEANINGLESS IN THIS NEON ABYSS.",
      portraitBg: "#261036",
      accent: "#c084fc",
      maxHp: 98,
      ai: {
        thinkMin: 0.25,
        thinkMax: 0.44,
        blockChance: 0.26,
        specialChance: 0.26,
        aggression: 0.56,
        speed: 196,
        damageScale: 0.85,
      },
    },
    {
      id: "chad",
      stageNum: 3,
      name: "PAGER BRO",
      shortName: "CHAD '94",
      subtitle: "STAGE 3 (HARD) • 56K MALL TYCOON",
      specialName: "90s DIAL-UP SLAM",
      quote: "911 PAGE ME LATER, CHIMP - MY BRICK PHONE COSTS $3,000!",
      portraitBg: "#4a121b",
      accent: "#ff6b35",
      maxHp: 112,
      ai: {
        thinkMin: 0.17,
        thinkMax: 0.32,
        blockChance: 0.40,
        specialChance: 0.34,
        aggression: 0.70,
        speed: 222,
        damageScale: 1.00,
      },
    },
    {
      id: "paul",
      stageNum: 4,
      name: "MALL SECURITY",
      shortName: "CHIEF PAUL",
      subtitle: "FINAL BOSS • HEAD OF SUNRISE PLAZA SECURITY",
      specialName: "WHISTLE SONIC BLAST",
      quote: "NO SKATEBOARDING! NO LOITERING! SHOW ME YOUR RECEIPT!",
      portraitBg: "#1a2b44",
      accent: "#ffd24c",
      maxHp: 126,
      ai: {
        thinkMin: 0.12,
        thinkMax: 0.25,
        blockChance: 0.50,
        specialChance: 0.38,
        aggression: 0.78,
        speed: 232,
        damageScale: 1.10,
      },
    },
  ];

  // =========================================================================
  // MOVE DATA DEFINITIONS (TIGHT SF2 FRAME TIMING + NEW FLANNEL WHIP!)
  // =========================================================================
  const MOVES = {
    punch: {
      name: "JAB",
      startup: 0.06,
      active: 0.09,
      recovery: 0.14,
      damage: 8,
      reach: 96,
      heightOffset: -102,
      boxH: 48,
      knockback: 185,
      launchY: 0,
      hitstop: 0.048,
      superGain: 9,
      heavy: false,
      sfx: "punchHit",
    },
    kick: {
      name: "HIGH KICK",
      startup: 0.09,
      active: 0.12,
      recovery: 0.18,
      damage: 12,
      reach: 108,
      heightOffset: -94,
      boxH: 54,
      knockback: 255,
      launchY: 0,
      hitstop: 0.06,
      superGain: 12,
      heavy: true,
      sfx: "kickHit",
    },
    lowKick: {
      name: "LOW SWEEP",
      startup: 0.09,
      active: 0.11,
      recovery: 0.20,
      damage: 11,
      reach: 102,
      heightOffset: -34,
      boxH: 38,
      knockback: 225,
      launchY: -185,
      hitstop: 0.06,
      superGain: 12,
      heavy: true,
      sfx: "kickHit",
    },
    // TIMBER'S SIGNATURE MID-RANGE MOVE: FLANNEL WHIP!
    flannelWhip: {
      name: "FLANNEL WHIP!",
      startup: 0.08,
      active: 0.20,
      recovery: 0.22,
      damage: 18,
      reach: 270, // Snaps his buffalo-plaid flannel ~200+ px across mid-range!
      heightOffset: -106,
      boxH: 64,
      knockback: 315,
      launchY: -135,
      hitstop: 0.072,
      superGain: 16,
      heavy: true,
      whip: true,
      sfx: "whipCrack",
    },
    uppercut: {
      name: "UPPERCUT",
      startup: 0.08,
      active: 0.16,
      recovery: 0.26,
      damage: 17,
      reach: 94,
      heightOffset: -124,
      boxH: 88,
      knockback: 215,
      launchY: -475,
      hitstop: 0.074,
      superGain: 16,
      heavy: true,
      antiAir: true,
      sfx: "heavyHit",
    },
    airKick: {
      name: "JUMP KICK",
      startup: 0.06,
      active: 0.20,
      recovery: 0.14,
      damage: 12,
      reach: 96,
      heightOffset: -64,
      boxH: 56,
      knockback: 215,
      launchY: 0,
      hitstop: 0.056,
      superGain: 11,
      heavy: true,
      sfx: "kickHit",
    },
    dashAttack: {
      name: "CART RUSH",
      startup: 0.11,
      active: 0.22,
      recovery: 0.24,
      damage: 13,
      reach: 98,
      heightOffset: -90,
      boxH: 64,
      knockback: 270,
      launchY: -165,
      hitstop: 0.065,
      superGain: 10,
      heavy: true,
      sfx: "heavyHit",
    },
    special: {
      name: "SPECIAL",
      startup: 0.13,
      active: 0.12,
      recovery: 0.26,
      damage: 14,
      reach: 70,
      heightOffset: -92,
      boxH: 52,
      knockback: 240,
      launchY: 0,
      hitstop: 0.065,
      superGain: 8,
      heavy: true,
      projectile: true,
      sfx: "heavyHit",
    },
    superBeam: {
      name: "MEGA LATE-FEE BEAM",
      startup: 0.20,
      active: 0.44,
      recovery: 0.34,
      damage: 28,
      reach: 450,
      heightOffset: -102,
      boxH: 82,
      knockback: 390,
      launchY: -280,
      hitstop: 0.088,
      superGain: 0,
      heavy: true,
      beam: true,
      sfx: "heavyHit",
    },
  };

  // =========================================================================
  // GAME STATE
  // =========================================================================
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
  };

  // Seed deterministic 16-bit fountain sparkle points (normalized to stage_mall_sf2.jpg!)
  const FOUNTAIN_SPARKLES = Array.from({ length: 28 }, (_, i) => ({
    u: 0.43 + ((i * 37) % 140) / 1000, // central fountain span (0.43 .. 0.57 of stage width)
    v: 0.42 + ((i * 53) % 210) / 1000, // 3 fountain tiers down to cyan basin (0.42 .. 0.63)
    phase: i * 0.73,
    speed: 4.5 + (i % 5) * 1.3,
    size: i % 3 === 0 ? 4 : 2,
  }));

  let state = null;

  function makeFighter(isPlayer, x, facing, oppIndex) {
    const opp = isPlayer ? null : OPPONENTS[oppIndex];
    const startMaxHp = isPlayer ? MAX_HP : (opp.maxHp || MAX_HP);
    return {
      isPlayer,
      id: isPlayer ? "timber" : opp.id,
      name: isPlayer ? TIMBER_META.name : opp.name,
      shortName: isPlayer ? "TIMBER" : opp.shortName,
      x,
      y: 0, // 0 = grounded, negative = airborne
      vx: 0,
      vy: 0,
      facing, // 1 = right, -1 = left
      maxHp: startMaxHp,
      hp: startMaxHp,
      redHp: startMaxHp,
      superMeter: 0,
      state: "idle", // idle, walk, crouch, jump, block, attack, hurt, knockdown, victory, defeat
      stateTimer: 0,
      moveId: null,
      moveElapsed: 0,
      moveHitDone: false,
      moveSpawned: false,
      beamHitTicks: 0,
      hurtTimer: 0,
      hitFlash: 0,
      blockFlash: 0,
      comboCount: 0,
      comboTimer: 0,
      comboLabel: "",
      specialCooldown: 0,
      aiTimer: 0.35,
      aiIntent: "idle",
      aiMoveDir: 0,
      aiBlockTimer: 0,
      opp,
    };
  }

  function createInitialState(startStageIdx, keepScore) {
    const idx = Math.max(0, Math.min(OPPONENTS.length - 1, startStageIdx || 0));
    const prevScore = keepScore && state ? state.score : 0;
    return {
      stageIndex: idx,
      round: 1,
      p1Wins: 0,
      p2Wins: 0,
      timer: ROUND_SECONDS,
      score: prevScore,
      phase: "vs", // vs, roundIntro, fight, koSlowMo, roundEnd, stageClear, gameOver, champion
      phaseTimer: 2.3,
      bannerText: "",
      bannerSub: "",
      bannerColor: "#ffd24c",
      hitStop: 0,
      slowMoTimer: 0,
      superFlashTimer: 0,
      shakeTimer: 0,
      shakeMag: 0,
      camX: 100,
      clock: 0,
      crowdExcitement: 0,
      p1: makeFighter(true, 320, 1, idx),
      p2: makeFighter(false, 640, -1, idx),
      projectiles: [],
      sparks: [],
      popups: [],
      confetti: [],
      koWinner: null,
      matchResult: null,
      endReported: false,
    };
  }

  function resetRound(s) {
    const p1Super = Math.min(MAX_SUPER, s.p1.superMeter);
    const p2Super = Math.min(MAX_SUPER, s.p2.superMeter * 0.5);
    s.p1 = makeFighter(true, 320, 1, s.stageIndex);
    s.p2 = makeFighter(false, 640, -1, s.stageIndex);
    s.p1.superMeter = p1Super;
    s.p2.superMeter = p2Super;
    s.timer = ROUND_SECONDS;
    s.projectiles = [];
    s.sparks = [];
    s.koWinner = null;
    s.slowMoTimer = 0;
    s.hitStop = 0;
    s.phase = "roundIntro";
    s.phaseTimer = 1.85;
    s.bannerText = `ROUND ${s.round}`;
    s.bannerSub = `STAGE ${s.stageIndex + 1}: ${OPPONENTS[s.stageIndex].name}`;
    s.bannerColor = "#ffd24c";
    stopBgm(true);
    fSfx.roundBell();
  }

  // =========================================================================
  // 16-BIT PIXEL HIT-SPARKS, SONIC WHIP STARS & POPUPS
  // =========================================================================
  function spawnHitSparks(s, x, y, type, facing) {
    const count = type === "super" ? 24 : type === "whip" ? 20 : type === "heavy" ? 16 : type === "block" ? 12 : 10;
    const colors =
      type === "block"
        ? ["#38bdf8", "#e0f2fe", "#0ea5e9", "#ffffff"]
        : type === "whip"
          ? ["#ffffff", "#fff275", "#ffd24c", "#ff3b5c"]
          : type === "super"
            ? ["#18e0c8", "#ffd24c", "#ffffff", "#ff4fb8"]
            : ["#ffd24c", "#ff7b00", "#ffffff", "#ff2a55"];

    // 16-bit radial pixel burst flash
    s.sparks.push({
      kind: "starburst",
      x,
      y,
      r: type === "super" ? 44 : type === "whip" ? 38 : type === "heavy" ? 34 : 24,
      color: type === "block" ? "#38bdf8" : type === "whip" ? "#fff275" : "#ffd24c",
      core: "#ffffff",
      life: 0.16,
      maxLife: 0.16,
    });

    // Expanding pixel ring
    s.sparks.push({
      kind: "ring",
      x,
      y,
      r: 10,
      maxR: type === "super" ? 68 : type === "whip" ? 56 : type === "heavy" ? 48 : 32,
      color: type === "block" ? "#38bdf8" : type === "whip" ? "#fff275" : "#ffd24c",
      life: 0.22,
      maxLife: 0.22,
    });

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 120 + Math.random() * (type === "super" || type === "whip" ? 360 : 250);
      s.sparks.push({
        kind: type === "block" ? "shard" : "spark",
        x,
        y,
        vx: Math.cos(a) * spd + (facing || 0) * 65,
        vy: Math.sin(a) * spd - 40,
        size: Math.round(4 + Math.random() * (type === "heavy" || type === "super" || type === "whip" ? 5 : 3)),
        color: colors[i % colors.length],
        life: 0.20 + Math.random() * 0.20,
        maxLife: 0.40,
      });
    }
  }

  function spawnWhipSonicBurst(s, tipX, tipY, facing) {
    // Signature sonic crack yellow/white pixel star burst at the flannel tip!
    s.sparks.push({
      kind: "starburst",
      x: tipX,
      y: tipY,
      r: 36,
      color: "#ffd24c",
      core: "#ffffff",
      life: 0.18,
      maxLife: 0.18,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const spd = 140 + (i % 3) * 85;
      s.sparks.push({
        kind: "spark",
        x: tipX,
        y: tipY,
        vx: Math.cos(a) * spd + facing * 70,
        vy: Math.sin(a) * spd,
        size: i % 2 === 0 ? 6 : 4,
        color: i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#fff275" : "#ff4d6d",
        life: 0.18 + (i % 4) * 0.04,
        maxLife: 0.34,
      });
    }
  }

  function spawnDust(s, x, y, count) {
    for (let i = 0; i < (count || 6); i++) {
      s.sparks.push({
        kind: "dust",
        x: x + (Math.random() - 0.5) * 28,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 95,
        vy: -25 - Math.random() * 55,
        size: 4 + Math.round(Math.random() * 5),
        color: "rgba(235, 228, 215, 0.78)",
        life: 0.26 + Math.random() * 0.18,
        maxLife: 0.44,
      });
    }
  }

  function addFloatText(s, x, y, text, color, scale) {
    s.popups.push({
      x,
      y,
      text,
      color: color || "#ffd24c",
      scale: scale || 1,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  // =========================================================================
  // COMBAT ACTIONS & PROJECTILES
  // =========================================================================
  function canAct(f) {
    return (
      f.state === "idle" ||
      f.state === "walk" ||
      f.state === "crouch" ||
      f.state === "block" ||
      f.state === "jump"
    );
  }

  function startAttack(s, f, moveId) {
    if (!canAct(f)) return false;
    const isAir = f.y < -4;

    if (moveId === "flannelWhip") {
      if (!f.isPlayer) return false;
      if (isAir) {
        moveId = "airKick";
        fSfx.whoosh();
      } else {
        fSfx.whipWhoosh();
        f.vx = f.facing * 45;
        s.shakeTimer = Math.max(s.shakeTimer, 0.09);
        s.shakeMag = Math.max(s.shakeMag, 3);
        addFloatText(s, f.x + f.facing * 95, -182, "FLANNEL WHIP!", "#ffd24c", 1.32);
      }
    } else if (moveId === "special") {
      if (f.specialCooldown > 0 || isAir) return false;
      if (f.isPlayer && f.superMeter >= MAX_SUPER) {
        moveId = "superBeam";
        f.superMeter = 0;
        s.superFlashTimer = 0.28;
        s.hitStop = 0.12;
        s.shakeTimer = 0.35;
        s.shakeMag = 7;
        s.crowdExcitement = 1.6;
        fSfx.megaBeam();
        addFloatText(s, f.x, -196, "MEGA LATE-FEE BEAM!!", "#18e0c8", 1.35);
      } else {
        f.specialCooldown = f.isPlayer ? 0.65 : 1.05;
        if (f.isPlayer) {
          fSfx.vhsWave();
          addFloatText(s, f.x, -186, "VHS REWIND WAVE!", "#38bdf8", 1.1);
        } else {
          const oppId = f.id;
          if (oppId === "brenda") fSfx.beanieSqueak();
          else if (oppId === "paul") fSfx.whistle();
          else if (oppId === "raven") fSfx.vinylSpin();
          else if (oppId === "chad") fSfx.dialup();
          addFloatText(s, f.x, -186, `${f.opp.specialName}!`, f.opp.accent, 1.08);
        }
      }
    } else if (isAir) {
      moveId = "airKick";
      fSfx.whoosh();
    } else if (moveId === "uppercut") {
      f.vy = -520;
      f.vx = f.facing * 120;
      fSfx.uppercut();
      if (f.isPlayer) addFloatText(s, f.x, -185, "REWIND UPPERCUT!", "#ffd24c", 1.08);
    } else if (moveId === "dashAttack") {
      f.vx = f.facing * 390;
      fSfx.whoosh();
    } else {
      fSfx.whoosh();
    }

    f.state = "attack";
    f.moveId = moveId;
    f.moveElapsed = 0;
    f.moveHitDone = false;
    f.moveSpawned = false;
    f.beamHitTicks = 0;
    return true;
  }

  function spawnSpecialProjectile(s, f) {
    const dir = f.facing;
    const px = f.x + dir * 64;
    if (f.isPlayer) {
      // TIMBER: Electric-Blue Capcom Hadouken VHS Rewind Wave!
      s.projectiles.push({
        owner: "p1",
        kind: "vhs",
        x: px,
        y: -96,
        vx: dir * 440,
        vy: 0,
        dir,
        r: 26,
        damage: 14,
        knockback: 235,
        life: 2.2,
        spin: 0,
        trail: [],
      });
      return;
    }

    const scale = f.opp ? f.opp.ai.damageScale : 1;
    if (f.id === "brenda") {
      // STAGE 1: PLUSHIE BARRAGE (2 spinning Beanie Baby bears with red TY heart tags!)
      const bearColors = ["#a855f7", "#ef4444", "#14b8a6"];
      for (let i = 0; i < 2; i++) {
        s.projectiles.push({
          owner: "p2",
          kind: "beanie",
          x: px - dir * i * 18,
          y: -108 - i * 16,
          vx: dir * (315 + i * 55),
          vy: -130 - i * 50,
          gravity: 440,
          dir,
          r: 18,
          damage: Math.round(9 * scale),
          knockback: 180,
          life: 2.3,
          spin: i * 1.4,
          color: bearColors[(Math.floor(s.clock * 10) + i) % bearColors.length],
          trail: [],
        });
      }
    } else if (f.id === "paul") {
      // STAGE 2: WHISTLE SONIC BLAST (expanding golden sonic rings!)
      s.projectiles.push({
        owner: "p2",
        kind: "whistle",
        x: px,
        y: -124,
        vx: dir * 380,
        vy: 0,
        dir,
        r: 26,
        damage: Math.round(13 * scale),
        knockback: 255,
        life: 2.0,
        spin: 0,
        trail: [],
      });
    } else if (f.id === "raven") {
      // STAGE 3: DARK VINYL DISC (boomerang vinyl record!)
      s.projectiles.push({
        owner: "p2",
        kind: "vinyl",
        x: px,
        y: -98,
        vx: dir * 425,
        vy: 0,
        dir,
        r: 21,
        damage: Math.round(13 * scale),
        knockback: 225,
        life: 2.6,
        age: 0,
        returning: false,
        hitOnOut: false,
        hitOnBack: false,
        spin: 0,
        trail: [],
      });
    } else if (f.id === "chad") {
      // STAGE 4 BOSS: 90s DIAL-UP SLAM (ground electric modem shockwave!)
      s.shakeTimer = 0.25;
      s.shakeMag = 6;
      spawnDust(s, f.x + dir * 38, 0, 10);
      s.projectiles.push({
        owner: "p2",
        kind: "dialup",
        x: px,
        y: -32,
        vx: dir * 470,
        vy: 0,
        dir,
        r: 28,
        damage: Math.round(16 * scale),
        knockback: 295,
        life: 2.0,
        spin: 0,
        trail: [],
      });
    }
  }

  function isBlocking(defender, attackerX) {
    if (defender.y < -4) return false;
    if (defender.state === "attack" || defender.state === "hurt" || defender.state === "knockdown") return false;
    const awayDir = attackerX > defender.x ? -1 : 1;
    if (defender.isPlayer) {
      const holdingLeft = keys.left || (state._apiInput && state._apiInput.left);
      const holdingRight = keys.right || (state._apiInput && state._apiInput.right);
      return (awayDir === -1 && holdingLeft) || (awayDir === 1 && holdingRight);
    } else {
      return defender.aiBlockTimer > 0;
    }
  }

  function applyHit(s, attacker, defender, spec, impactX, impactY, api) {
    const blocked = isBlocking(defender, attacker.x);
    const dmgScale = !attacker.isPlayer && attacker.opp ? attacker.opp.ai.damageScale : 1;
    const rawDamage = Math.max(1, Math.round(spec.damage * dmgScale));

    if (blocked) {
      const chip = Math.max(1, Math.round(rawDamage * 0.2));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = "block";
      defender.stateTimer = 0.2;
      defender.blockFlash = 0.2;
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * (spec.knockback * 0.45);
      defender.superMeter = Math.min(MAX_SUPER, defender.superMeter + 8);
      attacker.superMeter = Math.min(MAX_SUPER, attacker.superMeter + 5);
      s.hitStop = Math.max(s.hitStop, 0.044);
      fSfx.block();
      spawnHitSparks(s, impactX, impactY, "block", attacker.facing);
      addFloatText(s, defender.x, -178, "BLOCKED!", "#38bdf8", 0.95);
      return;
    }

    // Clean hit!
    defender.hp = Math.max(0, defender.hp - rawDamage);
    defender.hitFlash = 0.16;
    const pushDir = defender.x >= attacker.x ? 1 : -1;
    defender.vx = pushDir * spec.knockback;
    if (spec.launchY && spec.launchY < 0) {
      defender.vy = spec.launchY;
      defender.state = "knockdown";
      defender.hurtTimer = 0.46;
    } else {
      defender.state = "hurt";
      defender.hurtTimer = spec.heavy ? 0.30 : 0.21;
    }

    // Combo tracking & Super Meter
    attacker.comboCount += 1;
    attacker.comboTimer = 1.35;
    attacker.superMeter = Math.min(MAX_SUPER, attacker.superMeter + (spec.superGain || 10));
    defender.superMeter = Math.min(MAX_SUPER, defender.superMeter + 6);

    if (attacker.isPlayer) {
      const pts = rawDamage * 25 + (attacker.comboCount > 1 ? attacker.comboCount * 120 : 0);
      s.score += pts;
      if (api && api.addScore) api.addScore(pts);
    }

    // Hit-stop, screen shake & crowd hype!
    s.hitStop = Math.max(s.hitStop, spec.hitstop || 0.055);
    s.shakeTimer = spec.heavy ? 0.19 : 0.09;
    s.shakeMag = spec.beam ? 8 : spec.whip ? 6.5 : spec.heavy ? 5.5 : 3;
    s.crowdExcitement = Math.min(1.8, s.crowdExcitement + (spec.heavy ? 0.7 : 0.3));

    const sparkKind = spec.beam ? "super" : spec.whip ? "whip" : spec.heavy ? "heavy" : "light";
    spawnHitSparks(s, impactX, impactY, sparkKind, attacker.facing);

    if (fSfx[spec.sfx]) fSfx[spec.sfx]();
    else fSfx.punchHit();

    if (attacker.comboCount >= 2) {
      const label =
        attacker.comboCount >= 4
          ? `${attacker.comboCount} HIT LATE-FEE FURY!`
          : `${attacker.comboCount} HIT COMBO!`;
      attacker.comboLabel = label;
      addFloatText(s, defender.x, -196, `${attacker.comboCount} HIT!`, "#ffd24c", 1.22);
    } else if (spec.whip) {
      addFloatText(s, defender.x, -186, `CRACK! -${rawDamage}`, "#fff275", 1.12);
    } else if (spec.heavy) {
      addFloatText(s, defender.x, -182, `-${rawDamage}`, "#ff4d6d", 1.0);
    }

    if (defender.hp <= 0) {
      triggerKO(s, attacker, defender, api);
    }
  }

  function triggerKO(s, winner, loser, api) {
    if (s.phase !== "fight") return;
    loser.hp = 0;
    loser.state = "knockdown";
    loser.vy = -390;
    loser.vx = (loser.x >= winner.x ? 1 : -1) * 330;
    s.koWinner = winner.isPlayer ? "p1" : "p2";
    s.phase = "koSlowMo";
    s.slowMoTimer = 1.25;
    s.phaseTimer = 1.25;
    s.hitStop = 0.095;
    s.shakeTimer = 0.44;
    s.shakeMag = 9;
    s.crowdExcitement = 2.2;
    s.bannerText = "K.O.!";
    s.bannerSub = winner.isPlayer ? "TIMBER DELIVERS THE LATE FEE!" : `${winner.shortName} TAKES THE ROUND!`;
    s.bannerColor = "#ff3b5c";
    stopBgm(false);
    fSfx.ko();
    if (api && api.triggerFlash) api.triggerFlash(0.35);
  }

  function finishRound(s, winnerKey, reason, api) {
    stopBgm(false);
    const p1Won = winnerKey === "p1";
    const perfect = p1Won && s.p1.hp >= MAX_HP;
    if (p1Won) {
      s.p1Wins += 1;
      s.p1.state = "victory";
      s.p2.state = "defeat";
      const timeBonus = Math.ceil(s.timer) * 20;
      const perfBonus = perfect ? 2500 : 0;
      const bonus = 500 + timeBonus + perfBonus;
      s.score += bonus;
      if (api && api.addScore) api.addScore(bonus);
      fSfx.victory();
    } else {
      s.p2Wins += 1;
      s.p2.state = "victory";
      s.p1.state = "defeat";
      if (api && api.sfx && api.sfx.miss) api.sfx.miss();
    }

    s.phase = "roundEnd";
    s.phaseTimer = 2.55;
    if (perfect) {
      s.bannerText = "PERFECT!";
      s.bannerSub = "TIMBER WINS! (+2,500 PERFECT BONUS)";
      s.bannerColor = "#18e0c8";
    } else if (reason === "time") {
      s.bannerText = "TIME OVER!";
      s.bannerSub = p1Won ? "TIMBER WINS BY DECISION!" : `${s.p2.shortName} WINS BY DECISION!`;
      s.bannerColor = "#ffd24c";
    } else {
      s.bannerText = p1Won ? "TIMBER WINS!" : `${s.p2.shortName} WINS!`;
      s.bannerSub = p1Won ? `ROUND ${s.round} CLEAR` : "SHAKE IT OFF, TIMBER!";
      s.bannerColor = p1Won ? "#ffd24c" : "#ff4d6d";
    }
  }

  // =========================================================================
  // SMART-BUT-FAIR ESCALATING AI
  // =========================================================================
  function updateAI(s, dt) {
    const ai = s.p2;
    const target = s.p1;
    const cfg = ai.opp.ai;

    if (ai.aiBlockTimer > 0) ai.aiBlockTimer = Math.max(0, ai.aiBlockTimer - dt);

    const dist = Math.abs(target.x - ai.x);
    const incomingProj = s.projectiles.find(
      (p) => p.owner === "p1" && Math.abs(p.x - ai.x) < 165 && Math.sign(p.vx) === Math.sign(ai.x - p.x)
    );
    const whipDanger = target.state === "attack" && target.moveId === "flannelWhip" && dist < 265;

    if (canAct(ai) && ai.y >= -2 && ai.aiBlockTimer <= 0) {
      if ((target.state === "attack" && dist < 130) || whipDanger || incomingProj) {
        if (Math.random() < cfg.blockChance * dt * 8.5) {
          ai.aiBlockTimer = 0.26 + Math.random() * 0.22;
          ai.aiIntent = "block";
          ai.aiMoveDir = 0;
          return;
        }
        if (incomingProj && Math.random() < cfg.aggression * dt * 4.2) {
          ai.vy = -590;
          ai.vx = ai.facing * 180;
          ai.state = "jump";
          fSfx.jump();
          return;
        }
      }
    }

    ai.aiTimer -= dt;
    if (ai.aiTimer <= 0 && canAct(ai)) {
      ai.aiTimer = cfg.thinkMin + Math.random() * (cfg.thinkMax - cfg.thinkMin);
      const roll = Math.random();

      if (dist > 240) {
        if (ai.specialCooldown <= 0 && roll < cfg.specialChance + 0.14) {
          startAttack(s, ai, "special");
        } else if (ai.id === "brenda" && roll < 0.52) {
          startAttack(s, ai, "dashAttack");
        } else if (roll < 0.85) {
          ai.aiIntent = "approach";
        } else {
          ai.aiIntent = "idle";
        }
      } else if (dist > 120) {
        if (ai.specialCooldown <= 0 && roll < cfg.specialChance) {
          startAttack(s, ai, "special");
        } else if (ai.id === "brenda" && roll < 0.45) {
          startAttack(s, ai, "dashAttack");
        } else if (target.y < -35 && (ai.id === "chad" || ai.id === "paul") && roll < 0.45) {
          startAttack(s, ai, "uppercut");
        } else if (roll < cfg.aggression) {
          ai.aiIntent = "approach";
        } else if (roll < cfg.aggression + 0.18) {
          ai.aiIntent = "retreat";
        } else {
          ai.aiIntent = "idle";
        }
      } else {
        if (target.y < -30 && roll < 0.38) {
          startAttack(s, ai, "uppercut");
        } else if (roll < 0.34) {
          startAttack(s, ai, "punch");
        } else if (roll < 0.62) {
          startAttack(s, ai, "kick");
        } else if (roll < 0.78) {
          startAttack(s, ai, "lowKick");
        } else if (ai.specialCooldown <= 0 && roll < 0.88) {
          startAttack(s, ai, "special");
        } else {
          ai.aiIntent = "retreat";
        }
      }
    }

    if (canAct(ai) && ai.y >= -2) {
      if (ai.aiBlockTimer > 0) {
        ai.state = "block";
        ai.vx = 0;
      } else if (ai.aiIntent === "approach") {
        ai.vx = ai.facing * cfg.speed;
        ai.state = "walk";
      } else if (ai.aiIntent === "retreat") {
        ai.vx = -ai.facing * (cfg.speed * 0.78);
        ai.state = "walk";
      } else {
        ai.vx = 0;
        ai.state = "idle";
      }
    }
  }

  // =========================================================================
  // FIGHTER PHYSICS & HITBOX RESOLUTION
  // =========================================================================
  function updateFighter(s, f, other, dt, api) {
    f.stateTimer += dt;
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
    if (f.blockFlash > 0) f.blockFlash = Math.max(0, f.blockFlash - dt);
    if (f.specialCooldown > 0) f.specialCooldown = Math.max(0, f.specialCooldown - dt);

    // SF2 Lagging Red Damage Bar smoothly catches up to yellow HP
    if (f.redHp > f.hp) {
      f.redHp = Math.max(f.hp, f.redHp - (26 + (f.redHp - f.hp) * 1.6) * dt);
    } else {
      f.redHp = f.hp;
    }

    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) {
        f.comboCount = 0;
        f.comboLabel = "";
      }
    }

    // Auto-face opponent when grounded & neutral
    if (f.y >= -2 && canAct(f) && s.phase === "fight") {
      if (Math.abs(other.x - f.x) > 8) {
        f.facing = other.x > f.x ? 1 : -1;
      }
    }

    // Player movement controls
    if (f.isPlayer && s.phase === "fight" && canAct(f)) {
      const inLeft = keys.left || (api && api.input && api.input.left);
      const inRight = keys.right || (api && api.input && api.input.right);
      const inDown = keys.down || (api && api.input && api.input.down);
      const inUp = keys.up || (api && api.input && api.input.up);

      if (f.y >= -2) {
        if (inUp) {
          f.vy = -610;
          f.vx = inRight ? 235 : inLeft ? -235 : 0;
          f.state = "jump";
          spawnDust(s, f.x, 0, 5);
          fSfx.jump();
        } else if (inDown) {
          f.vx = 0;
          f.state = "crouch";
        } else if (inLeft && !inRight) {
          const isBack = f.facing === 1;
          f.vx = isBack ? -195 : -250;
          f.state = "walk";
        } else if (inRight && !inLeft) {
          const isBack = f.facing === -1;
          f.vx = isBack ? 195 : 250;
          f.state = "walk";
        } else {
          f.vx = 0;
          f.state = "idle";
        }
      }
    }

    // Attack state machine
    if (f.state === "attack") {
      const m = MOVES[f.moveId] || MOVES.punch;
      f.moveElapsed += dt;

      if (f.y >= -2 && f.moveId !== "dashAttack") {
        f.vx *= Math.pow(0.04, dt);
      }

      // Spawn sonic whip crack star burst on active frame!
      if (m.whip && !f.moveSpawned && f.moveElapsed >= m.startup) {
        f.moveSpawned = true;
        spawnWhipSonicBurst(s, f.x + f.facing * 265, f.y - 112, f.facing);
      }

      // Spawn projectile on active frame
      if (m.projectile && !f.moveSpawned && f.moveElapsed >= m.startup) {
        f.moveSpawned = true;
        spawnSpecialProjectile(s, f);
      }

      // Multi-hit beam check for Timber's MEGA LATE-FEE BEAM
      if (m.beam && f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
        const tick = Math.floor((f.moveElapsed - m.startup) / 0.11);
        if (tick >= f.beamHitTicks && other.hp > 0) {
          const dx = (other.x - f.x) * f.facing;
          if (dx > 10 && dx < m.reach && other.y > -165) {
            f.beamHitTicks = tick + 1;
            const hitSpec = {
              damage: 9,
              knockback: 185,
              launchY: tick >= 2 ? -320 : 0,
              hitstop: 0.055,
              superGain: 0,
              heavy: true,
              beam: true,
              sfx: "heavyHit",
            };
            applyHit(s, f, other, hitSpec, other.x - f.facing * 22, other.y - 102, api);
          }
        }
      }

      // Standard melee + FLANNEL WHIP hitbox check
      if (!m.projectile && !m.beam && !f.moveHitDone && f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
        const hitX = f.x + f.facing * (m.reach * 0.56);
        const halfW = m.reach * 0.52;
        const hitY = f.y + m.heightOffset;
        const halfH = m.boxH * 0.5;

        const oppCenterY = other.y - (other.state === "crouch" ? 62 : 90);
        const oppHalfW = 36;
        const oppHalfH = other.state === "crouch" ? 56 : 84;

        if (
          Math.abs(hitX - other.x) < halfW + oppHalfW &&
          Math.abs(hitY - oppCenterY) < halfH + oppHalfH &&
          other.hp > 0
        ) {
          f.moveHitDone = true;
          const impX = m.whip ? other.x - f.facing * 18 : (hitX + other.x) * 0.5;
          const impY = (hitY + oppCenterY) * 0.5;
          applyHit(s, f, other, m, impX, impY, api);
        }
      }

      if (f.moveElapsed >= m.startup + m.active + m.recovery) {
        f.state = f.y < -2 ? "jump" : "idle";
        f.moveId = null;
      }
    } else if (f.state === "hurt" || f.state === "knockdown") {
      f.hurtTimer -= dt;
      if (f.y >= -2) f.vx *= Math.pow(0.015, dt);
      if (f.hurtTimer <= 0 && f.y >= -2 && f.hp > 0) {
        f.state = "idle";
        f.vx = 0;
      }
    } else if (f.state === "block") {
      f.vx *= Math.pow(0.01, dt);
      if (f.stateTimer > 0.22) f.state = "idle";
    } else if (f.state === "victory" || f.state === "defeat") {
      f.vx *= Math.pow(0.01, dt);
    }

    // Integrate physics
    f.x += f.vx * dt;
    if (f.y < 0 || f.vy < 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
        spawnDust(s, f.x, 0, 5);
        if (f.state === "jump" || (f.state === "attack" && f.moveId === "airKick")) {
          f.state = "idle";
          f.moveId = null;
        }
      }
    }

    // Clamp to arena walls
    f.x = Math.max(76, Math.min(STAGE_W - 76, f.x));
  }

  function resolvePushbox(p1, p2) {
    if (Math.abs(p1.y - p2.y) > 105) return;
    const minSep = 74;
    const dx = p2.x - p1.x;
    const absDx = Math.abs(dx);
    if (absDx < minSep) {
      const push = (minSep - absDx) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      p1.x = Math.max(76, Math.min(STAGE_W - 76, p1.x - dir * push));
      p2.x = Math.max(76, Math.min(STAGE_W - 76, p2.x + dir * push));
    }
  }

  function updateProjectiles(s, dt, api) {
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const p = s.projectiles[i];
      p.life -= dt;
      p.spin += dt * 15;
      p.age = (p.age || 0) + dt;

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 8) p.trail.shift();

      if (p.kind === "beanie" && p.gravity) {
        p.vy += p.gravity * dt;
        if (p.y > -20) {
          p.y = -20;
          p.vy = -Math.abs(p.vy) * 0.55;
        }
      } else if (p.kind === "vinyl") {
        if (!p.returning && p.age > 0.72) p.returning = true;
        if (p.returning) {
          p.vx -= p.dir * 1250 * dt;
          if (Math.abs(p.vx) > 460) p.vx = -p.dir * 460;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || p.x < -50 || p.x > STAGE_W + 50) {
        s.projectiles.splice(i, 1);
        continue;
      }

      // Projectile vs Projectile clash!
      let clashed = false;
      for (let j = i - 1; j >= 0; j--) {
        const q = s.projectiles[j];
        if (q.owner !== p.owner && Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r) {
          spawnHitSparks(s, (p.x + q.x) * 0.5, (p.y + q.y) * 0.5, "block", 0);
          fSfx.block();
          addFloatText(s, (p.x + q.x) * 0.5, p.y - 28, "CLASH!", "#18e0c8", 0.95);
          s.projectiles.splice(i, 1);
          s.projectiles.splice(j, 1);
          i--;
          clashed = true;
          break;
        }
      }
      if (clashed) continue;

      const attacker = p.owner === "p1" ? s.p1 : s.p2;
      const defender = p.owner === "p1" ? s.p2 : s.p1;
      const defCy = defender.y - (defender.state === "crouch" ? 62 : 92);
      const defHalfH = defender.state === "crouch" ? 54 : 82;

      const canHitVinyl = p.kind !== "vinyl" || (!p.returning && !p.hitOnOut) || (p.returning && !p.hitOnBack);
      if (
        canHitVinyl &&
        defender.hp > 0 &&
        Math.abs(p.x - defender.x) < p.r + 32 &&
        Math.abs(p.y - defCy) < p.r + defHalfH
      ) {
        applyHit(
          s,
          attacker,
          defender,
          {
            damage: p.damage,
            knockback: p.knockback,
            launchY: p.kind === "dialup" ? -240 : 0,
            hitstop: 0.055,
            superGain: 10,
            heavy: true,
            sfx: p.kind === "beanie" ? "beanieSqueak" : "heavyHit",
          },
          p.x,
          p.y,
          api
        );
        if (p.kind === "vinyl") {
          if (!p.returning) p.hitOnOut = true;
          else p.hitOnBack = true;
        } else {
          s.projectiles.splice(i, 1);
        }
      }
    }
  }

  // =========================================================================
  // MAIN UPDATE LOOP
  // =========================================================================
  function update(dt, api) {
    if (!state) state = createInitialState(0, false);
    const s = state;
    s._apiInput = api ? api.input : null;

    const realDt = Math.min(0.05, dt || 0.016);
    s.clock += realDt;
    if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - realDt);
    if (s.superFlashTimer > 0) s.superFlashTimer = Math.max(0, s.superFlashTimer - realDt);
    if (s.crowdExcitement > 0) s.crowdExcitement = Math.max(0, s.crowdExcitement - realDt * 0.7);

    // Sparks & floating popups
    for (let i = s.sparks.length - 1; i >= 0; i--) {
      const sp = s.sparks[i];
      sp.life -= realDt;
      if (sp.kind === "ring") {
        sp.r += (sp.maxR - sp.r) * Math.min(1, realDt * 18);
      } else if (sp.kind !== "starburst") {
        sp.x += sp.vx * realDt;
        sp.y += sp.vy * realDt;
        if (sp.kind !== "dust") sp.vy += 440 * realDt;
      }
      if (sp.life <= 0) s.sparks.splice(i, 1);
    }
    for (let i = s.popups.length - 1; i >= 0; i--) {
      const p = s.popups[i];
      p.y -= 38 * realDt;
      p.life -= realDt;
      if (p.life <= 0) s.popups.splice(i, 1);
    }
    for (let i = s.confetti.length - 1; i >= 0; i--) {
      const c = s.confetti[i];
      c.x += c.vx * realDt;
      c.y += c.vy * realDt;
      c.rot += c.vr * realDt;
      if (c.y > 500) {
        c.y = -10;
        c.x = Math.random() * (api ? api.W : 760);
      }
    }

    if (s.hitStop > 0) {
      s.hitStop = Math.max(0, s.hitStop - realDt);
      return;
    }

    const simDt = s.phase === "koSlowMo" ? realDt * 0.24 : realDt;

    if (s.phase === "vs") {
      s.phaseTimer -= realDt;
      if (s.phaseTimer <= 0) {
        resetRound(s);
      }
      return;
    }

    if (s.phase === "roundIntro") {
      s.phaseTimer -= realDt;
      if (s.phaseTimer <= 0.65 && s.bannerText !== "FIGHT!") {
        s.bannerText = "FIGHT!";
        s.bannerSub = "";
        s.bannerColor = "#18e0c8";
        fSfx.fight();
      }
      if (s.phaseTimer <= 0) {
        s.phase = "fight";
        s.bannerText = "";
        s.bannerSub = "";
        startBgm();
      }
      updateCamera(s, api, realDt);
      return;
    }

    syncBgmWithPhase(s.phase);

    if (s.phase === "fight") {
      s.timer = Math.max(0, s.timer - simDt);
      if (s.timer <= 0) {
        finishRound(s, s.p1.hp >= s.p2.hp ? "p1" : "p2", "time", api);
      } else {
        updateAI(s, simDt);
        updateFighter(s, s.p1, s.p2, simDt, api);
        updateFighter(s, s.p2, s.p1, simDt, api);
        resolvePushbox(s.p1, s.p2);
        updateProjectiles(s, simDt, api);
      }
    } else if (s.phase === "koSlowMo") {
      s.phaseTimer -= realDt;
      updateFighter(s, s.p1, s.p2, simDt, api);
      updateFighter(s, s.p2, s.p1, simDt, api);
      if (s.phaseTimer <= 0) {
        finishRound(s, s.koWinner || "p1", "ko", api);
      }
    } else if (s.phase === "roundEnd") {
      s.phaseTimer -= realDt;
      updateFighter(s, s.p1, s.p2, realDt, api);
      updateFighter(s, s.p2, s.p1, realDt, api);
      if (s.phaseTimer <= 0) {
        if (s.p1Wins >= 2) {
          const stageClearPts = 1000 * (s.stageIndex + 1);
          s.score += stageClearPts;
          if (api && api.addScore) api.addScore(stageClearPts);
          if (s.stageIndex + 1 >= OPPONENTS.length) {
            s.phase = "champion";
            s.bannerText = "SUNRISE PLAZA CHAMPION!";
            s.bannerSub = `FINAL SCORE: ${s.score} PTS • ALL LATE FEES COLLECTED!`;
            s.bannerColor = "#ffd24c";
            s.confetti = Array.from({ length: 65 }, () => ({
              x: Math.random() * (api ? api.W : 760),
              y: Math.random() * 320 - 120,
              vx: (Math.random() - 0.5) * 60,
              vy: 70 + Math.random() * 110,
              rot: Math.random() * 6,
              vr: (Math.random() - 0.5) * 8,
              color: ["#ffd24c", "#18e0c8", "#ff4fb8", "#ff595e", "#a855f7"][Math.floor(Math.random() * 5)],
              w: 6 + Math.random() * 5,
            }));
            fSfx.victory();
          } else {
            s.stageIndex += 1;
            s.round = 1;
            s.p1Wins = 0;
            s.p2Wins = 0;
            s.p1 = makeFighter(true, 320, 1, s.stageIndex);
            s.p2 = makeFighter(false, 640, -1, s.stageIndex);
            s.phase = "vs";
            s.phaseTimer = 2.6;
            if (api && api.setWave) api.setWave(s.stageIndex + 1);
            fSfx.vsGong();
          }
        } else if (s.p2Wins >= 2) {
          s.phase = "gameOver";
          s.bannerText = "GAME OVER";
          s.bannerSub = `DEFEATED BY ${s.p2.name} • PRESS SPACE / CLICK TO REMATCH`;
          s.bannerColor = "#ff4d6d";
          if (!s.endReported) {
            s.endReported = true;
            if (api && api.gameOver) api.gameOver(`DEFEATED BY ${s.p2.shortName}!`);
          }
        } else {
          s.round += 1;
          resetRound(s);
        }
      }
    }

    updateCamera(s, api, realDt);
  }

  function updateCamera(s, api, dt) {
    const W = (api && api.W) || 760;
    const mid = (s.p1.x + s.p2.x) * 0.5;
    const targetCam = Math.max(0, Math.min(STAGE_W - W, mid - W * 0.5));
    s.camX += (targetCam - s.camX) * Math.min(1, dt * 7);
  }

  // =========================================================================
  // DRAWING: AUTHENTIC 1991 CAPCOM SF2 SUNRISE PLAZA MALL STAGE + PARALLAX
  // =========================================================================
  function drawBackground(ctx, s, W, H) {
    const stageImg = getReadyImage("stage");
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (stageImg) {
      // Scale stage_mall_sf2.jpg (1376x768) full-bleed with horizontal SF2 camera parallax!
      const drawW = 920;
      const drawH = Math.round(drawW * (stageImg.naturalHeight / stageImg.naturalWidth)); // ~514px
      const maxPan = Math.max(0, drawW - W); // 160px of authentic horizontal pan!
      const camRatio = Math.max(0, Math.min(1, s.camX / Math.max(1, STAGE_W - W)));
      const bgX = Math.round(-camRatio * maxPan);
      const bgY = Math.round(H - drawH + 10); // Aligns terrazzo floor cleanly at GROUND_Y (~434px)

      ctx.drawImage(stageImg, bgX, bgY, drawW, drawH);

      // Subtle animated 16-bit pixel sparkles over the central Sunrise Plaza fountain water!
      for (let i = 0; i < FOUNTAIN_SPARKLES.length; i++) {
        const sp = FOUNTAIN_SPARKLES[i];
        const wave = Math.sin(s.clock * sp.speed + sp.phase);
        if (wave < 0.22) continue;
        const px = Math.round(bgX + sp.u * drawW);
        const py = Math.round(bgY + sp.v * drawH + Math.sin(s.clock * 3.5 + sp.phase) * 2);
        ctx.fillStyle = wave > 0.78 ? "#ffffff" : "#7df9ff";
        ctx.fillRect(px, py, sp.size, sp.size);
        if (wave > 0.84) {
          // 16-bit cross glint pixel
          ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
          ctx.fillRect(px - 2, py + 1, sp.size + 4, 1);
          ctx.fillRect(px + 1, py - 2, 1, sp.size + 4);
        }
      }

      // Subtle top vignette behind HUD so yellow SF2 health bars pop cleanly
      const hudShade = ctx.createLinearGradient(0, 0, 0, 82);
      hudShade.addColorStop(0, "rgba(6, 10, 24, 0.56)");
      hudShade.addColorStop(1, "rgba(6, 10, 24, 0)");
      ctx.fillStyle = hudShade;
      ctx.fillRect(0, 0, W, 82);
    } else {
      // Graceful loading backdrop while stage_mall_sf2.jpg decodes
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#102840");
      grad.addColorStop(0.7, "#243554");
      grad.addColorStop(1, "#c7bba8");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // =========================================================================
  // DRAWING: CRISP 16-BIT CAPCOM SF2 SPRITE FIGHTERS (TIMBER + 4 CHALLENGERS)
  // =========================================================================
  function drawFighterShadow(ctx, f, camX, floorY) {
    const sx = Math.round(f.x - camX);
    const airScale = Math.max(0.42, 1 + f.y / 300);
    const isWhip = f.isPlayer && f.state === "attack" && f.moveId === "flannelWhip";
    const isDown = f.state === "defeat" || (f.state === "knockdown" && f.y >= -4);
    const rx = (isDown ? 64 : isWhip ? 58 : 44) * airScale;
    const ry = (isDown ? 10 : 11) * airScale;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 22, 0.52)";
    ctx.beginPath();
    ctx.ellipse(sx, floorY + 5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function selectSpriteKey(f) {
    if (!f.isPlayer) {
      return OPP_SPRITE_KEY[f.id] || "opp_beanie";
    }
    if (f.state === "attack") {
      const m = MOVES[f.moveId] || MOVES.punch;
      const inAction = f.moveElapsed >= m.startup * 0.45 && f.moveElapsed <= m.startup + m.active + m.recovery * 0.55;
      if (f.moveId === "flannelWhip") {
        return f.moveElapsed >= m.startup * 0.35 ? "timber_whip" : "timber_idle";
      }
      if (f.moveId === "special" || f.moveId === "superBeam") {
        return "timber_hadouken";
      }
      if (f.moveId === "kick" || f.moveId === "airKick" || f.moveId === "lowKick") {
        return inAction ? "timber_kick" : "timber_idle";
      }
      if (f.moveId === "punch" || f.moveId === "uppercut" || f.moveId === "dashAttack") {
        return inAction ? "timber_punch" : "timber_idle";
      }
    }
    if (f.state === "jump") return "timber_kick";
    return "timber_idle";
  }

  function drawFighter(ctx, s, f, floorY) {
    const sx = Math.round(f.x - s.camX);
    const sy = Math.round(floorY + 8 + f.y);
    const spKey = selectSpriteKey(f);
    const img = getReadyImage(spKey);
    const spec = SPRITE_SPEC[spKey] || { heightPx: 178, anchorX: 0.48 };

    // Compute authentic Capcom SF2 motion juice transforms!
    let scaleX = 1;
    let scaleY = 1;
    let offX = 0;
    let offY = 0;
    let rot = 0;
    let activeAttack = false;

    if (f.state === "idle") {
      // Crisp 16-bit martial-arts breathing rhythm
      const breath = Math.sin(s.clock * 7.2 + (f.isPlayer ? 0 : 1.7));
      scaleY = 1 + breath * 0.018;
      scaleX = 1 - breath * 0.012;
    } else if (f.state === "walk") {
      const stride = Math.sin(s.clock * 15);
      offY = -Math.abs(stride) * 6;
      rot = stride * 0.045;
    } else if (f.state === "crouch") {
      scaleY = 0.77;
      scaleX = 1.11;
    } else if (f.state === "jump") {
      scaleY = f.vy < 0 ? 1.05 : 0.96;
      rot = Math.max(-0.22, Math.min(0.22, f.vy * 0.00028));
    } else if (f.state === "block") {
      rot = -0.09;
      offX = -8;
      scaleX = 0.96;
      scaleY = 0.98;
    } else if (f.state === "hurt") {
      rot = -0.18;
      offX = -10 + Math.sin(s.clock * 55) * 4;
      scaleY = 0.96;
    } else if (f.state === "knockdown") {
      if (f.y < -6) {
        rot = -0.68 - Math.min(0.65, Math.abs(f.y) * 0.0035);
        offY = -22;
      } else {
        rot = -Math.PI * 0.46;
        offY = -8;
        offX = -18;
      }
    } else if (f.state === "defeat") {
      rot = -Math.PI * 0.48;
      offY = -6;
      offX = -20;
    } else if (f.state === "victory") {
      const hop = Math.abs(Math.sin(s.clock * 6.5));
      offY = -hop * 14;
      scaleY = 1 + hop * 0.04;
    } else if (f.state === "attack") {
      const m = MOVES[f.moveId] || MOVES.punch;
      activeAttack = f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active + 0.05;
      if (f.moveId === "flannelWhip") {
        // Dramatic snap recoil & stretch!
        if (activeAttack) {
          offX = 12;
          scaleX = 1.04;
          scaleY = 0.98;
        } else if (f.moveElapsed < m.startup) {
          offX = -12;
          rot = -0.07;
        }
      } else if (f.moveId === "uppercut") {
        rot = activeAttack ? -0.26 : 0.08;
        offX = activeAttack ? 14 : -4;
        scaleY = activeAttack ? 1.07 : 0.94;
      } else if (f.moveId === "lowKick") {
        scaleY = 0.78;
        scaleX = 1.1;
        rot = activeAttack ? 0.14 : 0;
        offX = activeAttack ? 16 : 0;
      } else if (f.moveId === "special" || f.moveId === "superBeam") {
        offX = activeAttack ? 14 : -10;
        rot = activeAttack ? 0.06 : -0.08;
      } else if (!f.isPlayer) {
        // Opponents get crisp SF2 attack lunges & prop swings!
        offX = activeAttack ? 28 : -8;
        rot = activeAttack ? 0.13 : -0.06;
        scaleX = activeAttack ? 1.06 : 0.97;
      } else {
        offX = activeAttack ? 12 : -5;
        rot = activeAttack ? 0.05 : -0.04;
      }
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(sx, sy);
    ctx.scale(f.facing, 1);

    // Super-Ready electric cyan/gold aura around Timber when Super Meter is MAX!
    if (f.isPlayer && f.superMeter >= MAX_SUPER) {
      ctx.save();
      const pulse = 0.35 + Math.sin(s.clock * 16) * 0.18;
      ctx.strokeStyle = `rgba(24, 224, 200, ${pulse + 0.25})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -90, 52, 92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 210, 76, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -90, 58, 98, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Apply pose juice transform around fighter feet origin (0, 0)
    ctx.save();
    ctx.translate(offX, offY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    if (img) {
      const drawH = spec.heightPx;
      const drawW = Math.round(drawH * (img.naturalWidth / img.naturalHeight));
      const dx = Math.round(-drawW * spec.anchorX);
      const dy = -drawH;

      ctx.drawImage(img, dx, dy, drawW, drawH);

      // Crisp pixel-silhouette white hit-flash on damage!
      if (f.hitFlash > 0) {
        const whiteImg = getWhiteSilhouette(spKey, img);
        if (whiteImg) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.88, f.hitFlash * 5.2);
          ctx.drawImage(whiteImg, dx, dy, drawW, drawH);
          ctx.restore();
        }
      }
    } else {
      // Minimal loading fallback box
      ctx.fillStyle = f.isPlayer ? "#dc2626" : "#a855f7";
      ctx.fillRect(-26, -150, 52, 150);
    }

    ctx.restore(); // end sprite transform

    // Active attack pixel-art motion smears (Uppercut cyan arc, Opponent strike crescent, Hadouken palm charge)
    if (f.state === "attack" && activeAttack) {
      if (f.moveId === "uppercut") {
        ctx.save();
        ctx.strokeStyle = "#18e0c8";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(24, -108, 66, -1.55, 0.25);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(24, -108, 60, -1.45, 0.1);
        ctx.stroke();
        ctx.restore();
      } else if (f.moveId === "flannelWhip") {
        // Crisp 16-bit sonic speed streaks along the snapped flannel + crack rays!
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.fillRect(118, -124, 134, 3);
        ctx.fillStyle = "rgba(255, 242, 117, 0.65)";
        ctx.fillRect(138, -108, 112, 2);
        ctx.restore();
      } else if (!f.isPlayer && (f.moveId === "punch" || f.moveId === "kick" || f.moveId === "dashAttack")) {
        // Crisp SF2 16-bit attack swipe arc for Challengers
        ctx.save();
        ctx.strokeStyle = f.opp ? f.opp.accent : "#ffd24c";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(46, -102, 42, -0.95, 0.85);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(50, -102, 36, -0.75, 0.65);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Electric-cyan 16-bit guard shield aura when blocking!
    if (f.state === "block" || f.blockFlash > 0) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 5;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(26, -92, 54, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(30, -92, 48, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting 16-bit pixel dizzy stars if defeated / KO'd
    if (f.state === "defeat") {
      for (let i = 0; i < 4; i++) {
        const a = s.clock * 5.2 + i * (Math.PI * 0.5);
        const dx = Math.round(-78 + Math.cos(a) * 26);
        const dy = Math.round(-56 + Math.sin(a) * 9);
        ctx.fillStyle = i % 2 === 0 ? "#ffd24c" : "#ffffff";
        ctx.fillRect(dx - 3, dy - 3, 6, 6);
        ctx.fillRect(dx - 5, dy - 1, 10, 2);
        ctx.fillRect(dx - 1, dy - 5, 2, 10);
      }
    }

    ctx.restore();

    // Draw Timber's MEGA LATE-FEE BEAM full-court energy wave!
    if (f.state === "attack" && f.moveId === "superBeam") {
      const m = MOVES.superBeam;
      if (f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
        const bx = sx + f.facing * 72;
        const by = sy - 102;
        const beamLen = 450;
        const pulse = 1 + Math.sin(s.clock * 45) * 0.16;
        ctx.save();
        ctx.shadowColor = "#18e0c8";
        ctx.shadowBlur = 22;
        ctx.fillStyle = "rgba(24, 224, 200, 0.84)";
        ctx.fillRect(f.facing === 1 ? bx : bx - beamLen, by - 36 * pulse, beamLen, 72 * pulse);
        ctx.fillStyle = "rgba(56, 189, 248, 0.94)";
        ctx.fillRect(f.facing === 1 ? bx : bx - beamLen, by - 22 * pulse, beamLen, 44 * pulse);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(f.facing === 1 ? bx : bx - beamLen, by - 10 * pulse, beamLen, 20 * pulse);
        ctx.strokeStyle = "#ffd24c";
        ctx.lineWidth = 3;
        for (let r = 0; r < 6; r++) {
          const rx = bx + f.facing * ((s.clock * 920 + r * 76) % beamLen);
          ctx.beginPath();
          ctx.ellipse(rx, by, 9, 34 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // DRAWING: 16-BIT HADOUKEN VHS WAVE + CHALLENGER SIGNATURE PROJECTILES
  // =========================================================================
  function drawProjectiles(ctx, s, floorY) {
    s.projectiles.forEach((p) => {
      const sx = Math.round(p.x - s.camX);
      const sy = Math.round(floorY + 8 + p.y);

      // Ground shadow under projectile
      ctx.fillStyle = "rgba(8, 12, 22, 0.34)";
      ctx.beginPath();
      ctx.ellipse(sx, floorY + 6, p.r * 0.9, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pixel motion trails
      p.trail.forEach((t, idx) => {
        const alpha = ((idx + 1) / (p.trail.length + 1)) * 0.5;
        ctx.fillStyle =
          p.kind === "vhs"
            ? `rgba(56, 189, 248, ${alpha})`
            : p.kind === "vinyl"
              ? `rgba(192, 132, 252, ${alpha})`
              : p.kind === "dialup"
                ? `rgba(255, 190, 50, ${alpha})`
                : `rgba(255, 79, 184, ${alpha})`;
        const sz = Math.round(p.r * (0.45 + idx * 0.09));
        ctx.fillRect(Math.round(t.x - s.camX - sz * 0.5), Math.round(floorY + 8 + t.y - sz * 0.5), sz, sz);
      });

      ctx.save();
      ctx.translate(sx, sy);

      if (p.kind === "vhs") {
        // Authentic Electric-Blue Capcom Hadouken Energy Wave with Pixel VHS Core!
        ctx.scale(p.dir, 1);
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 18;
        // Comet flame tail
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-42, -24);
        ctx.lineTo(-26, -8);
        ctx.lineTo(-48, 0);
        ctx.lineTo(-26, 8);
        ctx.lineTo(-42, 24);
        ctx.closePath();
        ctx.fill();
        // Outer electric-cyan Hadouken orb
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(4, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        // White-hot plasma ring
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(8, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        // Spinning pixel VHS cassette inside the Hadouken!
        ctx.save();
        ctx.translate(4, 0);
        ctx.rotate(p.spin * 0.8);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(-13, -8, 26, 16);
        ctx.strokeStyle = "#18e0c8";
        ctx.lineWidth = 2;
        ctx.strokeRect(-13, -8, 26, 16);
        ctx.fillStyle = "#ffd24c";
        ctx.fillRect(-9, -6, 18, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-8, 1, 5, 5);
        ctx.fillRect(3, 1, 5, 5);
        ctx.restore();
      } else if (p.kind === "beanie") {
        // Spinning Beanie Baby Bear with iconic Red TY Heart Tag!
        ctx.rotate(p.spin);
        ctx.fillStyle = p.color || "#a855f7";
        ctx.beginPath();
        ctx.arc(-8, -9, 5.5, 0, Math.PI * 2);
        ctx.arc(8, -9, 5.5, 0, Math.PI * 2);
        ctx.arc(0, -2, 11.5, 0, Math.PI * 2);
        ctx.arc(0, 9, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111";
        ctx.fillRect(-4, -5, 3, 3);
        ctx.fillRect(2, -5, 3, 3);
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        // Iconic Red TY Heart Tag
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(13, -13, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 7px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("TY", 13, -10.5);
      } else if (p.kind === "whistle") {
        // Officer Paul's Expanding Whistle Sonic Blast Rings!
        ctx.shadowColor = "#ffd24c";
        ctx.shadowBlur = 12;
        for (let r = 0; r < 3; r++) {
          ctx.strokeStyle = r === 0 ? "#ffffff" : "#ffd24c";
          ctx.lineWidth = 4 - r * 0.8;
          ctx.beginPath();
          ctx.arc(-p.dir * r * 10, 0, 14 + r * 9, -0.95, 0.95, p.dir < 0);
          ctx.stroke();
        }
      } else if (p.kind === "vinyl") {
        // Raven's Boomerang Dark Vinyl Disc!
        ctx.shadowColor = "#c084fc";
        ctx.shadowBlur = 14;
        ctx.rotate(p.spin * 1.4);
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.24)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#a855f7";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "dialup") {
        // Chad's 90s Dial-Up Slam Ground Electric Shockwave!
        ctx.shadowColor = "#ff9f1c";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff9f1c";
        ctx.beginPath();
        ctx.moveTo(-24, 20);
        ctx.lineTo(-11, -26);
        ctx.lineTo(0, -8);
        ctx.lineTo(13, -32);
        ctx.lineTo(26, 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.moveTo(-13, 18);
        ctx.lineTo(0, -16);
        ctx.lineTo(13, 18);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    });
  }

  // =========================================================================
  // DRAWING: AUTHENTIC CAPCOM SF2 CHAMPIONSHIP EDITION HUD + REAL PORTRAITS
  // =========================================================================
  function drawPixelPortrait(ctx, x, y, size, fighterId, bgCol, flipX) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Metallic bevel backdrop
    const bgGrad = ctx.createLinearGradient(x, y, x, y + size);
    bgGrad.addColorStop(0, bgCol || "#1e293b");
    bgGrad.addColorStop(1, "#090c18");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(x, y, size, size);

    // Draw cropped real SF2 pixel-art face!
    const crop = PORTRAIT_CROP[fighterId];
    const img = crop ? getReadyImage(crop.key) : null;
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, size - 4, size - 4);
      ctx.clip();
      if (flipX) {
        ctx.translate(x + size, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 2, 2, size - 4, size - 4);
      } else {
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x + 2, y + 2, size - 4, size - 4);
      }
      ctx.restore();
    }

    // Authentic SF2 Gold + Dark Metallic Outer Frame
    ctx.strokeStyle = "#090b14";
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 1, y - 1, size + 2, size + 2);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, size, size);
    ctx.strokeStyle = "#fff8cc";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
    ctx.restore();
  }

  function drawHUD(ctx, s, W, H) {
    const barW = 260;
    const barH = 22;
    const barY = 17;
    const centerX = W * 0.5;
    const p1BarX = centerX - 36 - barW;
    const p2BarX = centerX + 36;

    // Real Cropped Pixel-Art Fighter Portraits in Gold Frames
    drawPixelPortrait(ctx, p1BarX - 48, 10, 44, "timber", TIMBER_META.portraitBg, false);
    drawPixelPortrait(ctx, p2BarX + barW + 4, 10, 44, s.p2.id, s.p2.opp.portraitBg, true);

    // Metallic Outer Bezel for Both Health Bars
    ctx.save();
    [p1BarX, p2BarX].forEach((bx) => {
      ctx.fillStyle = "#090b16";
      ctx.fillRect(bx - 3, barY - 3, barW + 6, barH + 6);
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(bx, barY, barW, barH);
    });

    // P1 Health Bar (drains inward toward fiery K.O box!)
    const p1RedW = (s.p1.redHp / MAX_HP) * barW;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(p1BarX + (barW - p1RedW), barY, p1RedW, barH);

    const p1HpW = (s.p1.hp / MAX_HP) * barW;
    const hpGrad = ctx.createLinearGradient(0, barY, 0, barY + barH);
    hpGrad.addColorStop(0, "#fff89a");
    hpGrad.addColorStop(0.45, "#ffd24c");
    hpGrad.addColorStop(1, "#e58e09");
    ctx.fillStyle = hpGrad;
    ctx.fillRect(p1BarX + (barW - p1HpW), barY, p1HpW, barH);
    // Crisp specular highlight line across top of yellow HP bar
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(p1BarX + (barW - p1HpW), barY + 2, p1HpW, 3);

    // P2 Health Bar (drains inward toward fiery K.O box!)
    const p2Max = s.p2.maxHp || MAX_HP;
    const p2RedW = (s.p2.redHp / p2Max) * barW;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(p2BarX, barY, p2RedW, barH);

    const p2HpW = (s.p2.hp / p2Max) * barW;
    ctx.fillStyle = hpGrad;
    ctx.fillRect(p2BarX, barY, p2HpW, barH);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(p2BarX, barY + 2, p2HpW, 3);

    // Metallic White/Silver/Gold SF2 Border Frames
    [p1BarX, p2BarX].forEach((bx) => {
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, barY, barW, barH);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 2, barY - 2, barW + 4, barH + 4);
    });

    // Fiery SF2 Championship Edition Center K.O Emblem + Chunky Arcade Pixel Timer!
    const koGrad = ctx.createLinearGradient(0, 10, 0, 42);
    koGrad.addColorStop(0, "#dc2626");
    koGrad.addColorStop(0.55, "#991b1b");
    koGrad.addColorStop(1, "#450a0a");
    ctx.fillStyle = "#090b16";
    ctx.fillRect(centerX - 33, 9, 66, 35);
    ctx.fillStyle = koGrad;
    ctx.fillRect(centerX - 30, 12, 60, 29);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(centerX - 30, 12, 60, 29);

    ctx.textAlign = "center";
    ctx.font = "italic 900 20px Impact, 'Arial Black', Consolas, sans-serif";
    ctx.fillStyle = "#000000";
    ctx.fillText("K.O", centerX + 1.5, 34.5);
    ctx.fillStyle = "#fff275";
    ctx.fillText("K.O", centerX, 33);

    // Chunky SF2 Golden Pixel Timer
    const secs = String(Math.ceil(s.timer)).padStart(2, "0");
    ctx.font = "900 28px Impact, 'Arial Black', Consolas, monospace";
    ctx.fillStyle = "#000000";
    ctx.fillText(secs, centerX + 2.5, 70);
    ctx.fillText(secs, centerX - 1.5, 68);
    ctx.fillStyle = s.timer <= 15 ? "#ff4d6d" : "#ffd24c";
    ctx.fillText(secs, centerX, 68);
    ctx.restore();

    // Fighter Names & Best-of-3 Round Win Stars
    ctx.save();
    ctx.font = "italic 900 14px Impact, 'Arial Black', Consolas, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#000000";
    ctx.fillText("TIMBER", p1BarX + 2, 56);
    ctx.fillStyle = "#18e0c8";
    ctx.fillText("TIMBER", p1BarX, 54);

    ctx.textAlign = "right";
    ctx.fillStyle = "#000000";
    ctx.fillText(s.p2.name, p2BarX + barW + 2, 56);
    ctx.fillStyle = s.p2.opp.accent;
    ctx.fillText(s.p2.name, p2BarX + barW, 54);

    // Round Win Stars (Best of 3)
    for (let i = 0; i < 2; i++) {
      const won1 = i < s.p1Wins;
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = "#000";
      ctx.fillText(won1 ? "★" : "☆", centerX - 41 - i * 18, 57);
      ctx.fillStyle = won1 ? "#ffd24c" : "rgba(255,255,255,0.3)";
      ctx.fillText(won1 ? "★" : "☆", centerX - 42 - i * 18, 56);

      const won2 = i < s.p2Wins;
      ctx.textAlign = "left";
      ctx.fillStyle = "#000";
      ctx.fillText(won2 ? "★" : "☆", centerX + 43 + i * 18, 57);
      ctx.fillStyle = won2 ? "#ffd24c" : "rgba(255,255,255,0.3)";
      ctx.fillText(won2 ? "★" : "☆", centerX + 42 + i * 18, 56);
    }

    // Top Score & Stage Strip
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#000";
    ctx.fillText(`SCORE ${String(s.score).padStart(6, "0")}`, p1BarX - 47, 70);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(`SCORE ${String(s.score).padStart(6, "0")}`, p1BarX - 48, 69);

    ctx.textAlign = "right";
    ctx.fillStyle = "#000";
    ctx.fillText(`STAGE ${s.stageIndex + 1}/4 • RD ${s.round}`, p2BarX + barW + 48, 70);
    ctx.fillStyle = "#ffd24c";
    ctx.fillText(`STAGE ${s.stageIndex + 1}/4 • RD ${s.round}`, p2BarX + barW + 47, 69);
    ctx.restore();

    // Floating Slanted SF2 Combo Counter!
    if (s.p1.comboCount >= 2 && s.p1.comboTimer > 0) {
      ctx.save();
      ctx.font = "italic 900 24px Impact, Consolas, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#000";
      ctx.fillText(`${s.p1.comboCount} HIT COMBO!`, 24, 118);
      ctx.fillStyle = "#ffd24c";
      ctx.fillText(`${s.p1.comboCount} HIT COMBO!`, 22, 116);
      ctx.restore();
    }
    if (s.p2.comboCount >= 2 && s.p2.comboTimer > 0) {
      ctx.save();
      ctx.font = "italic 900 22px Impact, Consolas, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#000";
      ctx.fillText(`${s.p2.comboCount} HIT!`, W - 20, 118);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillText(`${s.p2.comboCount} HIT!`, W - 22, 116);
      ctx.restore();
    }

    // Bottom SUPER / REWIND METER + Crisp Arcade Legend
    const meterW = 224;
    const meterH = 13;
    const meterX = 18;
    const meterY = H - 30;
    const isFull = s.p1.superMeter >= MAX_SUPER;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 26, 0.86)";
    ctx.fillRect(meterX - 5, meterY - 14, meterW + 10, 30);
    ctx.fillStyle = "#172038";
    ctx.fillRect(meterX, meterY, meterW, meterH);

    const fillW = (s.p1.superMeter / MAX_SUPER) * meterW;
    const supGrad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
    supGrad.addColorStop(0, "#0284c7");
    supGrad.addColorStop(0.6, "#18e0c8");
    supGrad.addColorStop(1, isFull ? "#ffd24c" : "#38bdf8");
    ctx.fillStyle = supGrad;
    ctx.fillRect(meterX, meterY, fillW, meterH);

    ctx.strokeStyle = isFull && Math.sin(s.clock * 18) > 0 ? "#ffd24c" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(meterX, meterY, meterW, meterH);

    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = isFull ? "#ffd24c" : "#7dd3fc";
    ctx.fillText(
      isFull ? "★ MAX! [L/SPACE] MEGA LATE-FEE BEAM!" : "REWIND SUPER METER",
      meterX,
      meterY - 3
    );

    // Compact On-Screen Arcade Legend highlighting FLANNEL WHIP!
    ctx.fillStyle = "rgba(8, 12, 26, 0.84)";
    ctx.fillRect(W - 494, H - 30, 480, 22);
    ctx.strokeStyle = "rgba(255, 210, 76, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(W - 494, H - 30, 480, 22);
    ctx.textAlign = "right";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("[J] PUNCH  [K] KICK  [F/U/↓+K] FLANNEL WHIP!  [↓+J] UPPER  [L/SPC] VHS WAVE", W - 22, H - 15);
    ctx.restore();
  }

  // =========================================================================
  // DRAWING: AUTHENTIC SF2 VS CHALLENGER SCREEN & SLANTED ANNOUNCER BANNERS
  // =========================================================================
  function drawVsScreen(ctx, s, W, H) {
    const opp = OPPONENTS[s.stageIndex];
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = "#090b18";
    ctx.fillRect(0, 0, W, H);

    // Electric speed lines
    for (let i = 0; i < 18; i++) {
      const ly = (i * 31 + s.clock * 180) % H;
      ctx.fillStyle = i % 2 === 0 ? "rgba(24, 224, 200, 0.14)" : "rgba(255, 79, 184, 0.14)";
      ctx.fillRect(0, ly, W, 4);
    }

    // Left P1 Panel (Timber)
    ctx.fillStyle = "rgba(13, 53, 86, 0.9)";
    ctx.beginPath();
    ctx.moveTo(0, 50);
    ctx.lineTo(W * 0.52, 50);
    ctx.lineTo(W * 0.44, H - 56);
    ctx.lineTo(0, H - 56);
    ctx.closePath();
    ctx.fill();

    // Right P2 Panel (Challenger)
    ctx.fillStyle = opp.portraitBg;
    ctx.beginPath();
    ctx.moveTo(W * 0.54, 50);
    ctx.lineTo(W, 50);
    ctx.lineTo(W, H - 56);
    ctx.lineTo(W * 0.46, H - 56);
    ctx.closePath();
    ctx.fill();

    // Large crisp SF2 Pixel-Art Fighter Previews!
    const tImg = getReadyImage("timber_idle");
    if (tImg) {
      const th = 265;
      const tw = Math.round(th * (tImg.naturalWidth / tImg.naturalHeight));
      ctx.drawImage(tImg, Math.round(175 - tw * 0.5), H - 62 - th, tw, th);
    }
    const oImg = getReadyImage(OPP_SPRITE_KEY[opp.id]);
    if (oImg) {
      const oh = 278;
      const ow = Math.round(oh * (oImg.naturalWidth / oImg.naturalHeight));
      ctx.save();
      ctx.translate(W - 175, H - 62);
      ctx.scale(-1, 1);
      ctx.drawImage(oImg, Math.round(-ow * 0.5), -oh, ow, oh);
      ctx.restore();
    }

    // Stage Header
    ctx.fillStyle = "#ffd24c";
    ctx.font = "900 18px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`SUNRISE PLAZA MALL • STAGE ${opp.stageNum} OF 4`, W * 0.5, 33);

    // Glowing VS Lightning Emblem
    ctx.save();
    ctx.shadowColor = "#ff4fb8";
    ctx.shadowBlur = 18;
    ctx.font = "italic 900 72px Impact, Consolas, sans-serif";
    ctx.fillStyle = "#000";
    ctx.fillText("VS", W * 0.5 + 4, H * 0.5 + 18);
    ctx.fillStyle = "#ffd24c";
    ctx.fillText("VS", W * 0.5, H * 0.5 + 14);
    ctx.restore();

    // Nameplates
    ctx.textAlign = "left";
    ctx.fillStyle = "#000";
    ctx.font = "italic 900 26px Impact, Consolas, sans-serif";
    ctx.fillText("TIMBER", 26, 94);
    ctx.fillStyle = "#18e0c8";
    ctx.fillText("TIMBER", 24, 92);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(TIMBER_META.subtitle, 24, 110);

    ctx.textAlign = "right";
    ctx.fillStyle = "#000";
    ctx.font = "italic 900 26px Impact, Consolas, sans-serif";
    ctx.fillText(opp.name, W - 22, 94);
    ctx.fillStyle = opp.accent;
    ctx.fillText(opp.name, W - 24, 92);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(`${opp.shortName} • ${opp.subtitle}`, W - 24, 110);

    // Bottom Trash-Talk Taunt Bar
    ctx.fillStyle = "#111428";
    ctx.fillRect(0, H - 56, W, 56);
    ctx.strokeStyle = opp.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H - 56);
    ctx.lineTo(W, H - 56);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "italic bold 13px Consolas, monospace";
    ctx.fillText(`"${opp.quote}"`, W * 0.5, H - 30);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText("GET READY! (PRESS ANY ATTACK OR CLICK TO START IMMEDIATELY)", W * 0.5, H - 11);
    ctx.restore();
  }

  function drawBanner(ctx, s, W, H) {
    if (!s.bannerText) return;
    ctx.save();
    ctx.fillStyle = "rgba(8, 10, 22, 0.78)";
    ctx.fillRect(0, H * 0.35, W, 112);
    ctx.strokeStyle = s.bannerColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.35);
    ctx.lineTo(W, H * 0.35);
    ctx.moveTo(0, H * 0.35 + 112);
    ctx.lineTo(W, H * 0.35 + 112);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "italic 900 48px Impact, 'Arial Black', Consolas, sans-serif";
    ctx.fillStyle = "#000000";
    ctx.fillText(s.bannerText, W * 0.5 + 4, H * 0.35 + 62);
    ctx.fillStyle = s.bannerColor;
    ctx.fillText(s.bannerText, W * 0.5, H * 0.35 + 58);

    if (s.bannerSub) {
      ctx.font = "bold 14px Consolas, monospace";
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(s.bannerSub, W * 0.5, H * 0.35 + 90);
    }
    ctx.restore();
  }

  // =========================================================================
  // MAIN DRAW ENTRYPOINT
  // =========================================================================
  function draw(ctx, api) {
    if (!state) state = createInitialState(0, false);
    const s = state;
    const W = (api && api.W) || 760;
    const H = (api && api.H) || 480;
    const floorY = H - GROUND_OFFSET;

    if (s.phase === "vs") {
      drawVsScreen(ctx, s, W, H);
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (s.shakeTimer > 0) {
      const m = s.shakeMag || 4;
      ctx.translate(Math.round((Math.random() - 0.5) * m * 2), Math.round((Math.random() - 0.5) * m * 2));
    }

    // 1. Authentic 16-bit SF2 Sunrise Plaza Mall Stage + Animated Fountain Sparkles
    drawBackground(ctx, s, W, H);

    // Super flash cinematic dim
    if (s.superFlashTimer > 0) {
      ctx.fillStyle = `rgba(6, 12, 34, ${Math.min(0.65, s.superFlashTimer * 2.6)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Ground shadows directly under feet on terrazzo floor
    drawFighterShadow(ctx, s.p1, s.camX, floorY);
    drawFighterShadow(ctx, s.p2, s.camX, floorY);

    // 3. Fighters (attacker drawn on top!)
    if (s.p1.state === "attack") {
      drawFighter(ctx, s, s.p2, floorY);
      drawFighter(ctx, s, s.p1, floorY);
    } else {
      drawFighter(ctx, s, s.p1, floorY);
      drawFighter(ctx, s, s.p2, floorY);
    }

    // 4. Projectiles
    drawProjectiles(ctx, s, floorY);

    // 5. 16-Bit Radial Pixel Hit-Sparks, Sonic Starbursts, Rings & Dust
    s.sparks.forEach((sp) => {
      const alpha = Math.max(0, sp.life / sp.maxLife);
      const sx = Math.round(sp.x - s.camX);
      const sy = Math.round(floorY + 8 + sp.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (sp.kind === "starburst") {
        // Authentic 16-bit SF2 spiky radial pixel burst!
        const rad = sp.r * (0.65 + (1 - alpha) * 0.65);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          const rr = k % 2 === 0 ? rad : rad * 0.42;
          const px = sx + Math.cos(ang) * rr;
          const py = sy + Math.sin(ang) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = sp.core || "#ffffff";
        ctx.fillRect(Math.round(sx - rad * 0.25), Math.round(sy - rad * 0.25), Math.round(rad * 0.5), Math.round(rad * 0.5));
      } else if (sp.kind === "ring") {
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sp.kind === "dust") {
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sx - sp.size * 0.5), Math.round(sy - sp.size * 0.5), sp.size, sp.size);
      } else {
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sx - sp.size * 0.5), Math.round(sy - sp.size * 0.5), sp.size, sp.size);
      }
      ctx.restore();
    });

    // 6. Bold Slanted Arcade Combat Popups (FLANNEL WHIP!, COMBO!, CRACK!)
    s.popups.forEach((p) => {
      const alpha = Math.min(1, p.life * 2.1);
      const sx = Math.max(90, Math.min(W - 90, Math.round(p.x - s.camX)));
      const sy = Math.max(92, Math.round(floorY + 8 + p.y));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `italic 900 ${Math.round(16 * p.scale)}px Impact, 'Arial Black', Consolas, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(p.text, sx + 2, sy + 2);
      ctx.fillText(p.text, sx - 1, sy - 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
      ctx.restore();
    });

    // 7. Victory Confetti
    if (s.confetti.length > 0) {
      s.confetti.forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -3, c.w, 6);
        ctx.restore();
      });
    }

    // 8. Authentic SF2 Top HUD & Bottom Super Meter
    drawHUD(ctx, s, W, H);

    // 9. Announcer Banner
    drawBanner(ctx, s, W, H);

    if (s.phase === "champion" || s.phase === "gameOver") {
      ctx.save();
      ctx.fillStyle = "#18e0c8";
      ctx.font = "bold 14px Consolas, monospace";
      ctx.textAlign = "center";
      const rank = s.score >= 16000 ? "S+ VIDEO LEGEND" : s.score >= 11000 ? "A+ REWIND MASTER" : "B+ CLERK CHAMP";
      if (s.phase === "champion") {
        ctx.fillText(`ARCADE RANK: ${rank}  •  PRESS SPACE OR CLICK TO PLAY AGAIN`, W * 0.5, H * 0.35 + 136);
      } else {
        ctx.fillText("PRESS SPACE / ENTER OR CLICK TO REMATCH THIS STAGE", W * 0.5, H * 0.35 + 136);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // INPUT HANDLERS (DESKTOP KEYBOARD + TOUCH / POINTER + FLANNEL WHIP!)
  // =========================================================================
  function init(api) {
    cabinetActive = true;
    keys.left = keys.right = keys.up = keys.down = false;
    stopBgm(true);
    state = createInitialState(0, false);
    if (api && api.setWave) api.setWave(1);
    if (api && api.setLives) api.setLives(2);
    fSfx.vsGong();
  }

  function cleanup() {
    cabinetActive = false;
    keys.left = keys.right = keys.up = keys.down = false;
    stopBgm(true);
  }

  function selectStage(stageIdx, api) {
    cabinetActive = true;
    keys.left = keys.right = keys.up = keys.down = false;
    stopBgm(true);
    state = createInitialState(stageIdx, false);
    if (api && api.setWave) api.setWave(state.stageIndex + 1);
    fSfx.vsGong();
  }

  function onKeyDown(rawKey, api) {
    if (!state) state = createInitialState(0, false);
    ensureAudio();
    if (state.phase === "fight") startBgm();
    const k = String(rawKey || "").toLowerCase();

    if (k === "arrowleft" || k === "a") keys.left = true;
    if (k === "arrowright" || k === "d") keys.right = true;
    if (k === "arrowup" || k === "w") keys.up = true;
    if (k === "arrowdown" || k === "s") keys.down = true;

    if (state.phase === "vs") {
      if (["j", "z", "k", "x", "l", "c", "f", "u", " ", "enter"].includes(k)) {
        resetRound(state);
      }
      return;
    }
    if (state.phase === "gameOver") {
      if ([" ", "enter", "j", "z", "f"].includes(k)) {
        selectStage(state.stageIndex, api);
      }
      return;
    }
    if (state.phase === "champion") {
      if ([" ", "enter", "j", "z", "f"].includes(k)) {
        init(api);
      }
      return;
    }

    if (state.phase !== "fight") return;

    const holdingDown = keys.down || (api && api.input && api.input.down);
    if (k === "f" || k === "u") {
      // TIMBER SIGNATURE MOVE: FLANNEL WHIP!
      startAttack(state, state.p1, "flannelWhip");
    } else if (k === "j" || k === "z") {
      startAttack(state, state.p1, holdingDown ? "uppercut" : "punch");
    } else if (k === "k" || k === "x") {
      // Down + Kick also triggers FLANNEL WHIP!
      startAttack(state, state.p1, holdingDown ? "flannelWhip" : "kick");
    } else if (k === "l" || k === "c" || k === " ") {
      startAttack(state, state.p1, "special");
    }
  }

  function onKeyUp(rawKey) {
    const k = String(rawKey || "").toLowerCase();
    if (k === "arrowleft" || k === "a") keys.left = false;
    if (k === "arrowright" || k === "d") keys.right = false;
    if (k === "arrowup" || k === "w") keys.up = false;
    if (k === "arrowdown" || k === "s") keys.down = false;
  }

  function onPointerDown(x, y, api) {
    if (!state) state = createInitialState(0, false);
    ensureAudio();
    if (state.phase === "fight") startBgm();
    const W = (api && api.W) || 760;

    if (state.phase === "vs") {
      resetRound(state);
      return;
    }
    if (state.phase === "gameOver") {
      selectStage(state.stageIndex, api);
      return;
    }
    if (state.phase === "champion") {
      init(api);
      return;
    }
    if (state.phase !== "fight") return;

    if (x < W * 0.25) {
      keys.left = true;
    } else if (x > W * 0.72) {
      startAttack(state, state.p1, y < 220 ? "special" : "flannelWhip");
    } else {
      startAttack(state, state.p1, y < 190 ? "uppercut" : "punch");
    }
  }

  function onPointerUp() {
    keys.left = false;
    keys.right = false;
  }

  return {
    hint: "A/D or Arrows Move (Hold Away=Block) • W/Up Jump • S/Down Crouch • J/Z Punch (Down+J Uppercut) • K/X Kick • F/U or Down+K FLANNEL WHIP • L/C/Space VHS Wave",
    init,
    cleanup,
    update,
    draw,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerUp,
    // Staging & harness helpers
    selectStage,
    setSoundEnabled: (val) => {
      soundEnabled = Boolean(val);
      if (masterBus && audioCtx) {
        try {
          masterBus.gain.setTargetAtTime(soundEnabled ? 0.9 : 0.0001, audioCtx.currentTime, 0.02);
        } catch (_) {}
      }
      if (!soundEnabled) {
        stopBgm(false);
      } else if (state && state.phase === "fight" && musicEnabled) {
        startBgm();
      }
    },
    isSoundEnabled: () => soundEnabled,
    setMusicEnabled: (val) => {
      musicEnabled = Boolean(val);
      if (!musicEnabled) {
        stopBgm(false);
      } else if (soundEnabled && state && state.phase === "fight") {
        startBgm();
      }
    },
    isMusicEnabled: () => musicEnabled,
    sfx: fSfx,
    getAudioStatus: () => ({
      soundEnabled,
      musicEnabled,
      bgmPlaying: bgm.playing,
      ctxState: audioCtx ? audioCtx.state : "uninitialized",
      hasMasterBus: Boolean(masterBus),
      hasCompressor: Boolean(compressorNode),
      hasNoiseCache: Boolean(noiseBufWhite && noiseBufPink),
    }),
    isAssetsReady: () => assetsLoadedCount >= assetsTotalCount,
    getAssetStatus: () => ({ loaded: assetsLoadedCount, total: assetsTotalCount }),
    // Useful for staging QA verification
    forceFightNow: () => {
      if (!state) state = createInitialState(0, false);
      if (state.phase === "vs") resetRound(state);
      state.phase = "fight";
      state.phaseTimer = 0;
      state.bannerText = "";
      state.bannerSub = "";
      if (soundEnabled && musicEnabled) startBgm();
    },
    triggerMove: (moveId) => {
      if (!state || state.phase !== "fight") return false;
      return startAttack(state, state.p1, moveId);
    },
    getState: () => {
      if (!state) return { stageIndex: 0, stageCount: OPPONENTS.length, score: 0, round: 1, phase: "vs", opponentName: OPPONENTS[0].name };
      const opp = OPPONENTS[state.stageIndex];
      return {
        stageIndex: state.stageIndex,
        stageCount: OPPONENTS.length,
        score: state.score,
        round: state.round,
        p1Wins: state.p1Wins,
        p2Wins: state.p2Wins,
        p1Hp: state.p1.hp,
        p2Hp: state.p2.hp,
        p1Super: state.p1.superMeter,
        p1Move: state.p1.moveId,
        phase: state.phase,
        opponentName: opp.name,
        opponentShort: opp.shortName,
      };
    },
    OPPONENTS,
  };
})();
